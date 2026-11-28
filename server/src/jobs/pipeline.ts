import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { JobErrorCode, JobStage, TranscriptSegment } from '../contract.js';
import type { Config } from '../config.js';
import { planChunks } from '../audio/chunks.js';
import { cutChunk, FfmpegError, normalizeAudio, probe } from '../audio/ffmpeg.js';
import { countWords, filterHallucinations, mergeChunkTranscripts, type ChunkTranscript } from '../audio/merge.js';
import { assembleAnalysis, detectScripture, makeCards, writeNotes, type AnalysisInput } from '../analysis/sermon.js';
import { JobError, MESSAGES } from '../errors.js';
import { LlmError, type LlmClient } from '../llm/client.js';
import { errInfo, userTag, type Logger } from '../log.js';
import type { LinkResolvers } from '../links/resolvers.js';
import type { FetchLike } from '../links/safeFetch.js';
import { sendJobPush } from '../push/expo.js';
import { TranscriberError, transcriptionPrompt, whisperLanguage, type Transcriber } from '../transcribe/transcriber.js';
import type { AudioUsageLedger } from '../access/limits.js';
import type { Estimator } from './progress.js';
import { mapLimit } from './queue.js';
import type { JobRecord, JobStore } from './store.js';

export type PipelineDeps = {
  config: Config;
  store: JobStore;
  estimator: Estimator;
  transcriber: Transcriber;
  llm: LlmClient;
  links: LinkResolvers;
  usage: AudioUsageLedger;
  log: Logger;
  fetch: FetchLike;
};

export const jobDir = (root: string, jobId: string) => join(root, jobId);

/** Hard ceiling for one job, whatever its length. */
const JOB_TIMEOUT_MS = 90 * 60_000;

export class JobPipeline {
  constructor(private readonly d: PipelineDeps) {}

  private async setStage(job: JobRecord, stage: JobStage, extra: Partial<JobRecord> = {}): Promise<void> {
    const now = Date.now();
    const prev = job.stage;
    const elapsed = (now - job.stageStartedAt) / 1000;
    if (prev === 'fetching') this.d.estimator.observe('fetchSec', elapsed);
    if (prev === 'writing_notes') this.d.estimator.observe('notesSec', elapsed);
    if (prev === 'making_cards') this.d.estimator.observe('cardsSec', elapsed);
    Object.assign(job, { stage, stageStartedAt: now, stageFraction: undefined, ...extra });
    await this.d.store.update(job.id, { stage, stageStartedAt: now, stageFraction: undefined, ...extra });
    this.d.log.info('job.stage', { jobId: job.id, stage, ms: Math.round(elapsed * 1000) });
  }

  private fractionUpdater(job: JobRecord) {
    let last = 0;
    return (fraction: number) => {
      if (Date.now() - last < 500 && fraction < 1) return;
      last = Date.now();
      job.stageFraction = fraction;
      void this.d.store.update(job.id, { stageFraction: fraction });
    };
  }

  async run(jobId: string): Promise<void> {
    const job = await this.d.store.get(jobId);
    if (!job) return;
    const { config, log } = this.d;
    const dir = jobDir(config.jobs.tmpDir, job.id);
    const signal = AbortSignal.timeout(JOB_TIMEOUT_MS);
    const started = Date.now();
    let haveTranscript = false;
    let outcome: 'done' | 'failed' = 'failed';
    let resultTitle: string | undefined;

    try {
      await mkdir(dir, { recursive: true });

      // ---- fetching (links only)
      let inputPath = job.input.filePath;
      if (job.kind === 'link') {
        await this.setStage(job, 'fetching');
        const media = await this.d.links.fetchMedia(new URL(job.input.url!), {
          dir,
          maxBytes: config.jobs.maxUploadBytes,
          maxDurationSec: config.jobs.maxAudioSec + (job.input.trimStartMs ?? 0) / 1000,
          signal,
          onProgress: this.fractionUpdater(job),
          fetch: this.d.fetch,
          log,
        });
        inputPath = media.path;
      }
      if (!inputPath) throw new JobError('server_error', MESSAGES.serverError);

      // ---- preparing: probe, trim, normalise, split
      await this.setStage(job, 'preparing');
      const info = await probe(config.ffmpeg, inputPath).catch((err: unknown) => {
        throw this.unreadable(job, err);
      });
      if (!info.hasAudio) throw this.unreadable(job, new Error('no audio stream'));
      const startSec = (job.input.trimStartMs ?? 0) / 1000;
      if (info.durationSec > 0 && startSec >= info.durationSec) {
        throw new JobError('too_short', 'The start time is after the end of the recording.');
      }
      const endSec = job.input.trimEndMs !== undefined ? Math.min(job.input.trimEndMs / 1000, info.durationSec || Infinity) : info.durationSec;
      const expectedSec = endSec > 0 ? endSec - startSec : 0;
      this.checkDuration(expectedSec);
      if (expectedSec > 0) {
        job.audioSec = expectedSec;
        await this.d.store.update(job.id, { audioSec: expectedSec });
      }

      const normPath = join(dir, 'normalized.mp3');
      const prepStarted = Date.now();
      const { silences } = await normalizeAudio(config.ffmpeg, {
        input: inputPath,
        output: normPath,
        ...(startSec > 0 ? { startSec } : {}),
        ...(job.input.trimEndMs !== undefined ? { durationSec: endSec - startSec } : {}),
        bitrateKbps: config.transcribe.bitrateKbps,
        expectedSec,
        onProgress: this.fractionUpdater(job),
        timeoutMs: 20 * 60_000,
      }).catch((err: unknown) => {
        throw this.unreadable(job, err);
      });
      // The original upload/download is no longer needed.
      await rm(inputPath, { force: true });
      const norm = await probe(config.ffmpeg, normPath);
      const durationSec = norm.durationSec;
      this.checkDuration(durationSec);
      if (expectedSec > 30) this.d.estimator.observe('prepSecPerAudioSec', (Date.now() - prepStarted) / 1000 / expectedSec);

      // Weekly audio cap: reserved at upload when the duration was known, otherwise now.
      if (!this.d.usage.reserve(job.userId, job.id, durationSec, config.access.maxAudioSecPerWeek)) {
        throw new JobError('rate_limited', weeklyCapMessage(config.access.maxAudioSecPerWeek));
      }

      const plan = planChunks(durationSec, { chunkSec: config.transcribe.chunkSec, overlapSec: config.transcribe.overlapSec, silences });
      const chunkPaths = plan.map((c) => join(dir, `chunk-${String(c.index).padStart(3, '0')}.mp3`));
      for (const [i, c] of plan.entries()) await cutChunk(config.ffmpeg, normPath, chunkPaths[i]!, c.startSec, c.endSec);

      // ---- transcribing
      await this.setStage(job, 'transcribing', { audioSec: durationSec, chunksTotal: plan.length, chunksDone: 0 });
      const language = whisperLanguage(job.input.language);
      const prompt = transcriptionPrompt(job.input.language, job.input.title);
      let done = 0;
      const transcribeStarted = Date.now();
      const chunks: ChunkTranscript[] = await mapLimit(plan, config.transcribe.parallel, async (c, i) => {
        const r = await this.d.transcriber.transcribeFile(chunkPaths[i]!, {
          ...(language ? { language } : {}),
          ...(prompt ? { prompt } : {}),
          signal,
        });
        done++;
        job.chunksDone = done;
        void this.d.store.update(job.id, { chunksDone: done });
        return { startMs: c.startSec * 1000, endMs: c.endSec * 1000, segments: filterHallucinations(r.segments) };
      });
      const rounds = Math.ceil(plan.length / config.transcribe.parallel);
      this.d.estimator.observe('transcribeSecPerAudioSec', (Date.now() - transcribeStarted) / 1000 / (Math.min(durationSec, config.transcribe.chunkSec) * rounds));

      // Privacy: the audio is deleted as soon as transcription is done.
      await rm(dir, { recursive: true, force: true });

      const offsetMs = job.input.trimStartMs ?? 0;
      const transcript: TranscriptSegment[] = mergeChunkTranscripts(chunks).map((s) => ({
        startMs: s.startMs + offsetMs,
        endMs: s.endMs + offsetMs,
        text: s.text,
      }));
      const words = countWords(transcript);
      const minutes = Math.max(1, durationSec / 60);
      if (words < 15 || words / minutes < 5) {
        throw new JobError('no_speech', "We couldn't hear any speech in this recording. Check that the microphone picked up the speaker, then try again.");
      }
      const durationMs = Math.round(durationSec * 1000);
      job.transcript = transcript;
      job.durationMs = durationMs;
      await this.d.store.update(job.id, { transcript, durationMs });
      haveTranscript = true;

      // ---- finding_scripture → writing_notes → making_cards
      const input: AnalysisInput = {
        source: { kind: 'transcript', segments: transcript },
        translation: job.input.translation,
        language: job.input.language,
        marks: job.input.marks,
        ...(job.input.title ? { title: job.input.title } : {}),
        ...(job.input.preacher ? { preacher: job.input.preacher } : {}),
      };
      await this.setStage(job, 'finding_scripture');
      const detected = detectScripture(input.source);

      await this.setStage(job, 'writing_notes');
      const notes = await writeNotes(this.d.llm, input, detected, signal);

      await this.setStage(job, 'making_cards');
      const cards = await makeCards(this.d.llm, input, notes, signal);
      const result = assembleAnalysis(input, notes, cards, detected);
      resultTitle = result.title;

      await this.setStage(job, 'done', { result });
      outcome = 'done';
      log.info('job.done', {
        jobId: job.id,
        uid: userTag(job.userId),
        ms: Date.now() - started,
        audioSec: Math.round(durationSec),
        segments: transcript.length,
        refs: result.scripture.length,
        cards: result.flashcards.length,
      });
    } catch (err) {
      const failure = this.toJobError(err, job.stage, haveTranscript);
      if (!haveTranscript) this.d.usage.release(job.userId, job.id);
      const progress = this.d.estimator.progressNow(job, Date.now());
      await this.d.store.update(job.id, {
        stage: 'failed',
        stageStartedAt: Date.now(),
        error: { code: failure.code, message: failure.message },
        failedAtProgress: progress,
      });
      log.warn('job.failed', { jobId: job.id, uid: userTag(job.userId), stage: job.stage, code: failure.code, ...errInfo(failure.cause ?? err) });
    } finally {
      this.d.estimator.forget(job.id);
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      if (job.input.pushToken) {
        const noteTitle = job.input.noteTitle ?? job.input.title ?? resultTitle;
        await sendJobPush({
          token: job.input.pushToken,
          jobId: job.id,
          outcome,
          ...(noteTitle ? { noteTitle } : {}),
          ...(config.expoAccessToken ? { accessToken: config.expoAccessToken } : {}),
          log,
          fetch: this.d.fetch,
        });
      }
    }
  }

  private checkDuration(sec: number): void {
    const { minAudioSec, maxAudioSec } = this.d.config.jobs;
    if (sec > maxAudioSec) {
      throw new JobError('too_long', `This recording is longer than ${Math.round(maxAudioSec / 60)} minutes. Trim it to the sermon and try again.`);
    }
    if (sec > 0 && sec < minAudioSec) {
      throw new JobError('too_short', `This recording is shorter than ${minAudioSec} seconds. Record a little more of the message and try again.`);
    }
  }

  private unreadable(job: JobRecord, err: unknown): JobError {
    return job.kind === 'link'
      ? new JobError('unsupported_link', "That link didn't lead to audio we can read. Paste a direct audio link or your church's podcast feed.", err)
      : new JobError('server_error', "We couldn't read this audio file. Try exporting it again as M4A or MP3.", err);
  }

  private toJobError(err: unknown, stage: JobStage, haveTranscript: boolean): JobError {
    if (err instanceof JobError) return err;
    if (err instanceof LlmError || (haveTranscript && stage !== 'done')) {
      return new JobError('analysis_failed', MESSAGES.analysisFailed, err);
    }
    if (err instanceof TranscriberError || stage === 'transcribing') {
      return new JobError('transcription_failed', MESSAGES.transcriptionFailed, err);
    }
    if (err instanceof FfmpegError) return new JobError('server_error', MESSAGES.serverError, err);
    if (err instanceof Error && err.name === 'TimeoutError') {
      return new JobError(haveTranscript ? 'analysis_failed' : ('transcription_failed' satisfies JobErrorCode), 'This took too long to process. Please try again.', err);
    }
    return new JobError('server_error', MESSAGES.serverError, err);
  }
}

export function weeklyCapMessage(capSec: number): string {
  const hours = Math.round((capSec / 3600) * 10) / 10;
  return `You've reached this week's limit of ${hours} hours of audio. It frees up as older recordings pass seven days.`;
}
