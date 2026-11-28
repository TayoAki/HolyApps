import { rm } from 'node:fs/promises';
import {
  analyzeEvents,
  ArrangeError,
  buildLevels,
  keyLabel,
  modelFromMidi,
  modelFromMusicXML,
  readMidi,
  readMusicXML,
  readMxl,
  toMidi,
  toMusicXML,
  type SongModel,
} from '../arranger/index.js';
import type { AccessService } from '../access/plans.js';
import { decodeForTranscription, rms, sha256 } from '../audio/ffmpeg.js';
import { newId } from '../auth/token.js';
import type { Config } from '../config.js';
import type { CreateSongResponse, LevelFile, SongFailure, SongKind, SongMeta, SongStatus, SongStatusResponse, UnlockKind } from '../contract.js';
import { MESSAGES } from '../errors.js';
import { errInfo, userTag, type Logger } from '../log.js';
import { sendJobPush } from '../push/expo.js';
import type { BlobStore } from '../store/blobs.js';
import type { SongRow, Store, UserRow } from '../store/db.js';
import type { NoteTranscriber } from '../transcribe/basicPitch.js';

/** In-process FIFO with a concurrency limit (spec: concurrency 2; BullMQ + Redis when it grows). */
export class JobQueue {
  private readonly waiting: string[] = [];
  private running = 0;
  constructor(
    private readonly concurrency: number,
    private readonly worker: (id: string) => Promise<void>,
  ) {}
  push(id: string) {
    if (!this.waiting.includes(id)) this.waiting.push(id);
    this.pump();
  }
  position(id: string): number | null {
    const i = this.waiting.indexOf(id);
    return i < 0 ? null : i + 1;
  }
  get size() {
    return this.waiting.length + this.running;
  }
  private pump() {
    while (this.running < this.concurrency && this.waiting.length) {
      const id = this.waiting.shift()!;
      this.running++;
      void this.worker(id).finally(() => {
        this.running--;
        this.pump();
      });
    }
  }
}

const STAGE_PROGRESS: Record<SongStatus, number> = { queued: 0, decoding: 0.06, listening: 0.1, beat: 0.8, melody: 0.86, chords: 0.9, levels: 0.94, ready: 1, failed: 1 };

const FILE_NAMES = /^(model\.json|level-[1-4]\.(musicxml|mid))$/;

export type CreateInput = {
  user: UserRow;
  kind: SongKind;
  unlock: UnlockKind;
  unlockToken?: string;
  title: string;
  artist: string;
  startMs: number | null;
  endMs: number | null;
  durationSec: number;
  filePath: string;
  fileExt: string;
  melodyTrack: number | null;
  part: number | null;
  pushToken: string | null;
  devPlus: boolean;
};

/**
 * ADD-06 pipeline: queue → ffmpeg decode and trim → Basic Pitch → arranger → MusicXML, MIDI and
 * song-model.json to storage → ready. MIDI and MusicXML skip the audio steps. Note events are
 * cached by the SHA-256 of the trimmed audio, so the same clip is never transcribed twice.
 * Uploaded audio is deleted AUDIO_RETENTION_HOURS (24) after the song is ready.
 */
export class SongService {
  private readonly queue: JobQueue;
  /** Seconds of processing per second of audio, learned as songs finish. */
  private secPerAudioSec: number;

  constructor(
    private readonly d: {
      config: Config;
      store: Store;
      blobs: BlobStore;
      transcriber: NoteTranscriber;
      access: AccessService;
      log: Logger;
      ffmpeg: string;
      now?: () => number;
      fetch?: typeof fetch;
    },
  ) {
    this.queue = new JobQueue(d.config.jobs.concurrency, (id) => this.process(id));
    this.secPerAudioSec = 0.2;
  }

  private get now() {
    return (this.d.now ?? Date.now)();
  }

  setBackendSpeed(backend: string | null) {
    this.secPerAudioSec = backend === 'tensorflow' ? 0.05 : backend === 'wasm' ? 0.14 : 1.3;
  }

  get queueSize() {
    return this.queue.size;
  }

  private estimate(kind: SongKind, durationSec: number, ahead: number): number {
    const own = kind === 'midi' || kind === 'musicxml' ? 1 : 2 + durationSec * this.secPerAudioSec;
    return Math.max(1, Math.round(own + ahead * (3 + 30 * this.secPerAudioSec)));
  }

  async create(input: CreateInput): Promise<CreateSongResponse> {
    const id = newId('sng');
    await this.d.access.reserve(input.user, input.unlock, input.unlockToken, id, input.devPlus);
    const key = `uploads/${id}/source${input.fileExt}`;
    await this.d.blobs.putFile(key, input.filePath);
    const part = input.endMs !== null && input.startMs !== null ? (input.endMs - input.startMs) / 1000 : input.durationSec;
    const estimateSec = this.estimate(input.kind, part, this.queue.size);
    await this.d.store.createSong(
      {
        id,
        userId: input.user.id,
        kind: input.kind,
        title: input.title,
        artist: input.artist,
        unlock: input.unlock,
        unlockToken: input.unlockToken ?? null,
        startMs: input.startMs,
        endMs: input.endMs,
        audioKey: key,
        estimateSec,
        melodyTrack: input.melodyTrack,
        part: input.part,
        pushToken: input.pushToken,
      },
      this.now,
    );
    await this.d.store.updateSong(id, { durationSec: part }, this.now);
    this.queue.push(id);
    this.d.log.info('song.created', { songId: id, uid: userTag(input.user.id), kind: input.kind, unlock: input.unlock, seconds: Math.round(part) });
    return { songId: id, status: 'queued', estimateSec };
  }

  /** "Try again" (ADD-06) for a failed song whose source file is still on the server. */
  async retry(song: SongRow, user: UserRow, devPlus: boolean): Promise<boolean> {
    if (song.status !== 'failed' || !song.audioKey || !(await this.d.blobs.localPath(song.audioKey))) return false;
    await this.d.access.reserve(user, song.unlock, song.unlockToken ?? undefined, song.id, devPlus);
    await this.d.store.updateSong(song.id, { status: 'queued', progress: 0, errorCode: null, errorMessage: null }, this.now);
    this.queue.push(song.id);
    return true;
  }

  toStatus(s: SongRow): SongStatusResponse {
    const base = `/v1/songs/${s.id}/files`;
    const position = this.queue.position(s.id);
    const remaining = s.status === 'ready' || s.status === 'failed' ? 0 : Math.max(1, Math.round(s.estimateSec * (1 - s.progress)));
    return {
      songId: s.id,
      status: s.status,
      progress: Math.round(s.progress * 1000) / 1000,
      estimateSec: remaining,
      ...(position ? { queuePosition: position } : {}),
      ...(s.status === 'failed' ? { error: { code: (s.errorCode as SongFailure) ?? 'internal', message: s.errorMessage ?? MESSAGES.internal } } : {}),
      ...(s.metaJson ? { meta: JSON.parse(s.metaJson) as SongMeta } : {}),
      ...(s.modelKey ? { model: { url: `${base}/model.json` } } : {}),
      ...(s.levelsJson ? { levels: JSON.parse(s.levelsJson) as LevelFile[] } : {}),
      unlock: s.unlock,
      ...(s.audioDeleteAt ? { audioDeleteAt: new Date(s.audioDeleteAt).toISOString() } : {}),
      consumedUnlock: s.consumed,
      createdAt: new Date(s.createdAt).toISOString(),
      updatedAt: new Date(s.updatedAt).toISOString(),
    };
  }

  async file(song: SongRow, name: string): Promise<Buffer | null> {
    if (!FILE_NAMES.test(name) || song.status !== 'ready') return null;
    return this.d.blobs.get(`songs/${song.id}/${name}`);
  }

  async remove(song: SongRow): Promise<void> {
    await this.d.blobs.deletePrefix(`songs/${song.id}`);
    await this.d.blobs.deletePrefix(`uploads/${song.id}`);
    await this.d.store.updateSong(song.id, { deletedAt: this.now, audioKey: null, modelKey: null, levelsJson: null }, this.now);
  }

  /** Songs left mid-way by a restart go back in the queue when their file is still here. */
  async recover(): Promise<void> {
    for (const s of await this.d.store.unfinishedSongs()) {
      if (s.audioKey && (await this.d.blobs.localPath(s.audioKey))) this.queue.push(s.id);
      else await this.fail(s, 'internal', MESSAGES.restarted);
    }
  }

  /** ACC-03: deletes uploaded audio once its retention time has passed. Returns how many were deleted. */
  async sweepAudio(): Promise<number> {
    const due = await this.d.store.songsWithExpiredAudio(this.now);
    for (const s of due) {
      await this.d.blobs.deletePrefix(`uploads/${s.id}`);
      await this.d.store.updateSong(s.id, { audioKey: null }, this.now);
    }
    if (due.length) this.d.log.info('audio.deleted', { count: due.length });
    return due.length;
  }

  private async stage(id: string, status: SongStatus, progress = STAGE_PROGRESS[status]) {
    await this.d.store.updateSong(id, { status, progress }, this.now);
  }

  private async fail(s: SongRow, code: SongFailure, message: string) {
    await this.d.store.updateSong(
      s.id,
      { status: 'failed', progress: 1, errorCode: code, errorMessage: message, consumed: false, audioDeleteAt: s.audioKey ? this.now + this.d.config.jobs.audioRetentionMs : null },
      this.now,
    );
    await this.d.access.release(s);
    if (s.pushToken) void sendJobPush({ token: s.pushToken, jobId: s.id, outcome: 'failed', noteTitle: s.title, log: this.d.log, ...(this.d.config.expoAccessToken ? { accessToken: this.d.config.expoAccessToken } : {}), ...(this.d.fetch ? { fetch: this.d.fetch } : {}) });
  }

  private async process(id: string): Promise<void> {
    const song = await this.d.store.getSong(id);
    if (!song || song.deletedAt) return;
    const started = Date.now();
    try {
      const model = await this.arrange(song);
      await this.stage(id, 'levels');
      const levels = buildLevels(model);
      const files: LevelFile[] = [];
      const base = `/v1/songs/${id}/files`;
      for (const l of levels) {
        const meta = { title: song.title, composer: song.artist || undefined, arranger: `Keyleaf · Level ${l.level}`, rights: 'Arranged with Keyleaf for personal practice' };
        await this.d.blobs.put(`songs/${id}/level-${l.level}.musicxml`, toMusicXML(l, meta));
        await this.d.blobs.put(`songs/${id}/level-${l.level}.mid`, toMidi(l, { title: song.title }));
        files.push({ level: l.level, musicxmlUrl: `${base}/level-${l.level}.musicxml`, midiUrl: `${base}/level-${l.level}.mid`, difficulty: l.difficulty, measures: l.measures });
      }
      await this.d.blobs.put(`songs/${id}/model.json`, JSON.stringify(model));
      const meta: SongMeta = {
        title: song.title,
        artist: song.artist,
        durationSec: Math.round((song.durationSec ?? 0) * 10) / 10,
        tempoBpm: Math.round(model.bpm),
        timeSig: `${model.timeSig.beats}/${model.timeSig.beatType}`,
        key: keyLabel(model.key),
        confidence: model.confidence,
        sourceKind: song.kind,
      };
      const isAudio = song.kind === 'audio' || song.kind === 'recording';
      if (!isAudio && song.audioKey) await this.d.blobs.deletePrefix(`uploads/${id}`);
      const fresh = await this.d.store.getSong(id);
      if (!fresh || fresh.deletedAt) return;
      await this.d.store.updateSong(
        id,
        {
          status: 'ready',
          progress: 1,
          metaJson: JSON.stringify(meta),
          levelsJson: JSON.stringify(files),
          modelKey: `songs/${id}/model.json`,
          consumed: true,
          audioKey: isAudio ? song.audioKey : null,
          audioDeleteAt: isAudio ? this.now + this.d.config.jobs.audioRetentionMs : null,
        },
        this.now,
      );
      await this.d.access.consume(song);
      const secs = (Date.now() - started) / 1000;
      if (isAudio && song.durationSec) this.secPerAudioSec = 0.7 * this.secPerAudioSec + 0.3 * (secs / Math.max(5, song.durationSec));
      this.d.log.info('song.ready', { songId: id, seconds: Math.round(secs * 10) / 10, confidence: model.confidence, measures: model.measures });
      if (song.pushToken) void sendJobPush({ token: song.pushToken, jobId: id, outcome: 'done', noteTitle: song.title, log: this.d.log, ...(this.d.config.expoAccessToken ? { accessToken: this.d.config.expoAccessToken } : {}), ...(this.d.fetch ? { fetch: this.d.fetch } : {}) });
    } catch (err) {
      if (err instanceof ArrangeError) {
        const code: SongFailure = err.code;
        const message = code === 'no_music' ? MESSAGES.noMusic : code === 'too_noisy' ? MESSAGES.tooNoisy : err.message || MESSAGES.badFile;
        this.d.log.info('song.failed', { songId: id, code });
        await this.fail(song, code, message);
      } else {
        this.d.log.error('song.error', { songId: id, ...errInfo(err) });
        await this.fail(song, 'internal', MESSAGES.internal);
      }
    }
  }

  private async arrange(song: SongRow): Promise<SongModel> {
    const id = song.id;
    if (!song.audioKey) throw new ArrangeError('bad_file', 'The uploaded file is no longer on the server. Add the song again.');
    if (song.kind === 'midi') {
      await this.stage(id, 'decoding');
      const bytes = await this.d.blobs.get(song.audioKey);
      if (!bytes) throw new ArrangeError('bad_file', MESSAGES.badFile);
      const p = readMidi(bytes);
      await this.stage(id, 'melody');
      return modelFromMidi(p, song.melodyTrack !== null && p.tracks[song.melodyTrack] ? { melodyTrack: song.melodyTrack } : {});
    }
    if (song.kind === 'musicxml') {
      await this.stage(id, 'decoding');
      const bytes = await this.d.blobs.get(song.audioKey);
      if (!bytes) throw new ArrangeError('bad_file', MESSAGES.badFile);
      const zipped = bytes[0] === 0x50 && bytes[1] === 0x4b;
      const xml = zipped ? await readMxl(bytes) : bytes.toString('utf8');
      const p = readMusicXML(xml);
      await this.stage(id, 'melody');
      return modelFromMusicXML(p, song.part !== null ? { part: song.part } : {});
    }
    // Audio: decode, transcribe (cached by hash), arrange.
    await this.stage(id, 'decoding');
    const path = await this.d.blobs.localPath(song.audioKey);
    if (!path) throw new ArrangeError('bad_file', MESSAGES.badFile);
    const samples = await decodeForTranscription(this.d.ffmpeg, path, song.startMs, song.endMs);
    if (samples.length < 22050 * 2 || rms(samples) < 0.002) throw new ArrangeError('no_music', MESSAGES.noMusic);
    const hash = sha256(samples);
    await this.d.store.updateSong(id, { audioHash: hash }, this.now);
    const cacheKey = `cache/notes/${hash}.json`;
    const cached = await this.d.blobs.get(cacheKey);
    let events;
    await this.stage(id, 'listening');
    if (cached) events = JSON.parse(cached.toString('utf8'));
    else {
      let last = 0;
      events = await this.d.transcriber.transcribe(samples, (f) => {
        if (f - last < 0.05 && f < 1) return;
        last = f;
        void this.d.store.updateSong(id, { progress: 0.1 + 0.68 * f }, this.now);
      });
      await this.d.blobs.put(cacheKey, JSON.stringify(events));
    }
    await this.stage(id, 'beat');
    const model = analyzeEvents(events, { source: song.kind });
    await this.stage(id, 'melody');
    await this.stage(id, 'chords');
    return model;
  }

  async cleanupTmp(path: string) {
    await rm(path, { recursive: true, force: true }).catch(() => undefined);
  }
}
