import { z } from 'zod';
import type { ChatRequest, ChatResponse, ScriptureRef } from '../contract.js';
import { extractRefs, parseRefString } from '../bible/parser.js';
import { dedupeRefs, formatRef, validateRef } from '../bible/validate.js';
import type { LlmClient } from '../llm/client.js';
import { chatSystemPrompt, fence } from '../llm/prompts.js';
import { errInfo, type Logger } from '../log.js';
import { crisisResources, detectCrisis, fallbackCrisisReply, mentionsResources } from './safety.js';

const ChatDraftSchema = z.object({
  reply: z.string().trim().min(1).max(6000),
  references: z.array(z.string().trim().max(80)).max(20),
  followUps: z.array(z.string().trim().max(200)).max(5),
  crisis: z.boolean(),
});

const MAX_TRANSCRIPT_CHARS = 60_000;
const MAX_HISTORY = 20;

function contextBlock(req: ChatRequest): string {
  const ctx = req.context;
  if (ctx.kind === 'sermon') {
    const transcript = ctx.transcript ? fence(ctx.transcript).slice(0, MAX_TRANSCRIPT_CHARS) : '';
    return [
      'The user is asking about a sermon they heard. Base your answers on it first. If the sermon does not address the question, say so briefly, then answer from the Bible more generally.',
      '<sermon>',
      `Title: ${fence(ctx.title)}`,
      `Summary: ${fence(ctx.summary)}`,
      transcript ? `Transcript${ctx.transcript && ctx.transcript.length > MAX_TRANSCRIPT_CHARS ? ' (beginning only)' : ''}:\n${transcript}` : '',
      '</sermon>',
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (ctx.kind === 'passage') {
    const ref = validateRef(ctx.ref);
    return [
      `The user is reading ${ref ? formatRef(ref) : 'a Bible passage'} (${req.translation}). Help them understand it.`,
      '<passage>',
      fence(ctx.text).slice(0, 20_000),
      '</passage>',
    ].join('\n');
  }
  return '';
}

export class ChatService {
  constructor(
    private readonly llm: LlmClient,
    private readonly log: Logger,
  ) {}

  async reply(req: ChatRequest): Promise<ChatResponse> {
    const language = req.language ?? 'en';
    const recentUser = req.messages.filter((m) => m.role === 'user').slice(-3).map((m) => m.content);
    const keywordCrisis = detectCrisis(recentUser);

    let system = chatSystemPrompt({
      language,
      translation: req.translation,
      ...(req.tradition ? { tradition: req.tradition } : {}),
      context: contextBlock(req),
    });
    if (keywordCrisis) {
      system +=
        '\n\nIMPORTANT: the latest messages suggest the user may be in crisis. Follow the safety rule: respond with care first, include the support resources, ask whether they are safe, set crisis to true and leave followUps empty.';
    }
    const recent = req.messages.slice(-MAX_HISTORY);
    // Some providers require the conversation to start with a user turn.
    while (recent.length > 1 && recent[0]!.role !== 'user') recent.shift();
    const history = recent.map((m) => ({ role: m.role, content: m.content }));
    const messages = [{ role: 'system' as const, content: system }, ...history];

    let draft: z.infer<typeof ChatDraftSchema>;
    try {
      draft = await this.llm.completeJson({ name: 'chat_reply', schema: ChatDraftSchema, messages, maxTokens: 1500 });
    } catch (err) {
      if (keywordCrisis) {
        this.log.warn('chat.crisis_fallback', errInfo(err));
        return { reply: fallbackCrisisReply(keywordCrisis, language), verses: [], followUps: [], safety: true };
      }
      throw err;
    }

    const crisis = keywordCrisis !== null || draft.crisis;
    let reply = draft.reply;
    if (crisis && !mentionsResources(reply)) reply = `${reply}\n\n${crisisResources(keywordCrisis, language)}`;

    const verses: ScriptureRef[] = dedupeRefs([
      ...draft.references.map((r) => parseRefString(r)).filter((r): r is ScriptureRef => r !== null),
      ...extractRefs(reply),
    ]).slice(0, 12);
    const followUps = crisis
      ? []
      : draft.followUps.map((f) => f.trim()).filter((f) => f.length > 0 && f.length <= 120).slice(0, 3);
    if (crisis) this.log.info('chat.crisis', { keyword: keywordCrisis ?? 'model' });
    return { reply, verses, followUps, ...(crisis ? { safety: true } : {}) };
  }
}
