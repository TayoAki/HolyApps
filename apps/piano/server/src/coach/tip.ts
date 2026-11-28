import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { BarStat, CoachNext, CoachTipRequest, CoachTipResponse } from '../contract.js';
import type { AiBudget } from '../llm/budget.js';
import type { LlmClient } from '../llm/client.js';
import { errInfo, type Logger } from '../log.js';
import type { Store } from '../store/db.js';

const NEXT: CoachNext[] = ['loop', 'slower', 'level_up', 'next_section', 'other_hand'];

export const TipSchema = z.object({
  tip: z.string().min(8).max(160),
  focus: z.object({ from: z.number().int().min(1), to: z.number().int().min(1) }),
  next: z.enum(NEXT as [CoachNext, ...CoachNext[]]),
});

/** Bars that cost the player most: waits, misses and lateness, worst run of up to 4 bars. */
export function weakestBars(bars: BarStat[]): { from: number; to: number } | null {
  if (!bars.length) return null;
  const cost = (b: BarStat) => (b.expected ? (b.expected - b.hit) / b.expected : 0) * 2 + b.waitsOver2s * 0.7 + b.wrong * 0.5 + Math.min(1, Math.max(0, b.meanLateMs - 250) / 600);
  const sorted = [...bars].sort((a, b) => a.measure - b.measure);
  let best: { from: number; to: number; c: number } | null = null;
  for (let i = 0; i < sorted.length; i++) {
    let c = 0;
    for (let j = i; j < Math.min(sorted.length, i + 4); j++) {
      c += cost(sorted[j]!);
      const run = { from: sorted[i]!.measure, to: sorted[j]!.measure, c: c / Math.sqrt(j - i + 1) };
      if (!best || run.c > best.c) best = run;
    }
  }
  return best && best.c > 0.15 ? { from: best.from, to: best.to } : null;
}

const pct = (n: number) => Math.round(n);

/** Rule-based tip from the same statistics: used offline, past the budget, or when the model fails. */
export function templateTip(req: CoachTipRequest): CoachTipResponse {
  const expected = req.bars.reduce((s, b) => s + b.expected, 0);
  const hit = req.bars.reduce((s, b) => s + b.hit, 0);
  const acc = expected ? hit / expected : 1;
  const weak = weakestBars(req.bars);
  const first = req.bars.length ? Math.min(...req.bars.map((b) => b.measure)) : 1;
  const last = req.bars.length ? Math.max(...req.bars.map((b) => b.measure)) : 1;
  const heard = req.input === 'mic' ? 'heard' : 'hit';
  if (weak && acc < 0.97) {
    const slower = Math.max(40, Math.min(req.tempoPct, 70) - 10);
    const bars = weak.from === weak.to ? `Bar ${weak.from}` : `Bars ${weak.from} to ${weak.to}`;
    return {
      tip: `${bars} slowed you down most. Loop ${weak.from === weak.to ? 'it' : 'them'} at ${pct(slower)}% twice, then try the whole line.`,
      focus: weak,
      next: 'loop',
      source: 'template',
    };
  }
  if (acc >= 0.95 && req.tempoPct < 100) {
    return { tip: `Clean run: ${hit} of ${expected} notes ${heard}. Try it again at ${pct(Math.min(100, req.tempoPct + 10))}%.`, focus: { from: first, to: last }, next: 'next_section', source: 'template' };
  }
  if (acc >= 0.95) {
    return { tip: `You played this part at full speed with ${hit} of ${expected} notes ${heard}. Ready for the next level?`, focus: { from: first, to: last }, next: 'level_up', source: 'template' };
  }
  return { tip: `Good work. Play it once more slowly and keep your eyes one note ahead.`, focus: { from: first, to: last }, next: 'slower', source: 'template' };
}

const SYSTEM = `You are a friendly, honest piano teacher. Reply with one short sentence or two (under 160 characters) that tells the player exactly what to practise next, based only on the statistics.
How to choose:
- If a few bars hold most of the misses or long waits, name them and suggest looping them at a tempo 10 to 20 points below the current tempo, for example "Bars 9 to 12 slowed you down most. Loop them at 60% twice, then try the whole line."
- If every note was hit and the tempo is under 100%, suggest the next tempo step (current + 10%).
- If every note was hit at 100%, suggest trying the next level.
Rules: use bar numbers and percentages from the data; no exclamation marks; no praise inflation; never mention a wrong note unless "wrong" counts are given (microphone input never has wrong-note data).
"focus" is the bar range to work on. "next" is the main next step.`;

export class CoachService {
  constructor(
    private readonly llm: LlmClient,
    private readonly budget: AiBudget,
    private readonly store: Store,
    private readonly log: Logger,
  ) {}

  async tip(req: CoachTipRequest): Promise<CoachTipResponse> {
    const fallback = templateTip(req);
    // Short sessions get the template (spec: only sessions over 60 seconds call the model).
    if (req.minutes < 1 || !req.bars.length || !this.llm.configured) return fallback;
    const hash = createHash('sha256').update(JSON.stringify({ ...req, songId: undefined })).digest('hex');
    const cached = await this.store.getCoachCache(hash);
    if (cached) return JSON.parse(cached) as CoachTipResponse;
    if (!(await this.budget.allows())) return fallback;
    const stats = {
      level: req.level,
      mode: req.mode,
      input: req.input,
      hands: req.hands,
      tempoPct: req.tempoPct,
      minutes: Math.round(req.minutes * 10) / 10,
      bars: req.bars.slice(0, 64).map((b) => (req.input === 'mic' ? { ...b, wrong: undefined } : b)),
    };
    try {
      const out = await this.llm.completeJson({
        name: 'coach_tip',
        schema: TipSchema,
        maxTokens: 120,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: JSON.stringify(stats) },
        ],
        quality: (v) => {
          const issues: string[] = [];
          const bars = new Set(req.bars.map((b) => b.measure));
          if (!bars.has(v.focus.from) || !bars.has(v.focus.to) || v.focus.to < v.focus.from) issues.push('focus must use bar numbers from the data, from <= to');
          if (req.input === 'mic' && /wrong note|played [A-G]\b/i.test(v.tip)) issues.push('microphone input has no wrong-note data');
          return issues;
        },
        onUsage: (u) => void this.budget.record('coach_tip', u.model, u.inTokens, u.outTokens).catch(() => undefined),
      });
      const res: CoachTipResponse = { tip: out.tip.trim(), focus: out.focus, next: out.next, source: 'model' };
      await this.store.putCoachCache(hash, JSON.stringify(res), Date.now());
      return res;
    } catch (err) {
      this.log.warn('coach.fallback', errInfo(err));
      return fallback;
    }
  }
}
