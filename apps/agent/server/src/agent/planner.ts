import { z } from 'zod';
import type { Config } from '../config.js';
import type { Locale } from '../contract.js';
import type { FileRow, UserRow } from '../db/store.js';
import { completeJson, type ModelClient } from '../llm/client.js';
import { templatePlan, type TemplateDef } from '../templates/catalog.js';
import { PLANNER_SYSTEM, plannerUser } from './prompts.js';
import type { StoredPlan } from './tools.js';

export const PlanJsonSchema = z.object({
  title: z.string().min(1).max(80),
  steps: z
    .array(
      z.object({
        title: z.string().min(1).max(90),
        kind: z.enum(['search', 'read', 'analyze', 'write', 'render', 'ask']),
        count: z.number().min(0).max(50),
        source: z.enum(['web', 'file']).nullable(),
      }),
    )
    .max(8),
  outputs: z.array(z.object({ kind: z.enum(['pdf', 'docx', 'xlsx', 'pptx', 'md', 'csv']), name: z.string().min(1).max(80) })).max(4),
  clarify: z.array(z.object({ question: z.string().min(3).max(160), options: z.array(z.string().min(1).max(40)).min(2).max(4) })).max(2),
  language: z.enum(['en', 'zh-Hans']),
  refusal: z.object({ reason: z.string().min(3).max(300), suggestions: z.array(z.string().min(3).max(200)).max(3) }).nullable(),
});
export type PlanJson = z.infer<typeof PlanJsonSchema>;

export type PlanOutcome = { plan: StoredPlan; refusal: { reason: string; suggestions: string[] } | null; costUsd: number; instant: boolean };

const EXT_FIX: Record<string, string> = { pdf: 'pdf', docx: 'docx', xlsx: 'xlsx', pptx: 'pptx', md: 'md', csv: 'csv' };

/** Normalises a model plan: ids, file extensions that match the kind, 3-7 steps. */
export function normalizePlan(p: PlanJson): StoredPlan {
  const outputs = p.outputs.map((o) => {
    const base = o.name.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Result';
    return { kind: o.kind, name: `${base}.${EXT_FIX[o.kind]}` };
  });
  const seen = new Set<string>();
  const unique = outputs.filter((o) => (seen.has(o.name.toLowerCase()) ? false : (seen.add(o.name.toLowerCase()), true)));
  return {
    title: p.title.trim(),
    steps: p.steps.slice(0, 7).map((s, i) => ({ id: `s${i + 1}`, title: s.title.trim(), kind: s.kind, count: s.count, source: s.source })),
    outputs: unique,
    clarify: p.clarify.slice(0, 2).map((c, i) => ({ id: `q${i + 1}`, question: c.question, options: c.options })),
    language: p.language,
  };
}

export class Planner {
  constructor(
    private readonly deps: { config: Config; model: ModelClient },
  ) {}

  async plan(opts: {
    user: UserRow;
    prompt: string;
    inputs: FileRow[];
    links: string[];
    locale: Locale;
    outputLanguage: 'auto' | Locale;
    template?: TemplateDef | null;
    templatePrompt?: string | null;
    signal?: AbortSignal;
  }): Promise<PlanOutcome> {
    const t = opts.template;
    const fixed = t ? templatePlan(t, opts.locale) : null;
    // Starter templates used unchanged plan instantly (and for free).
    if (t && fixed && opts.templatePrompt !== undefined && opts.templatePrompt !== null && opts.prompt.trim() === opts.templatePrompt.trim()) {
      return { plan: { ...fixed, clarify: [], language: opts.outputLanguage === 'auto' ? opts.locale : opts.outputLanguage }, refusal: null, costUsd: 0, instant: true };
    }
    const { value, costUsd } = await completeJson(this.deps.model, {
      ctx: { purpose: 'plan', userId: opts.user.id },
      models: [this.deps.config.llm.models.plan],
      name: 'task_plan',
      // The plan sheet must appear in about 3 s: a short plan doesn't need medium-effort thinking.
      reasoningEffort: this.deps.config.llm.planReasoningEffort,
      schema: PlanJsonSchema,
      messages: [
        { role: 'system', content: PLANNER_SYSTEM },
        {
          role: 'user',
          content: plannerUser({
            prompt: opts.prompt,
            inputs: opts.inputs.map((f) => ({ id: f.id, name: f.name, kind: f.kind, pages: f.pages })),
            links: opts.links,
            outputLanguage: opts.outputLanguage,
            locale: opts.locale,
            workType: opts.user.work_type,
            templateHint: t ? t.en.title : null,
          }),
        },
      ],
      maxTokens: 1200,
      quality: (p) => {
        if (p.refusal) return [];
        const issues: string[] = [];
        if (p.steps.length < 3 || p.steps.length > 7) issues.push('Use 3 to 7 steps.');
        if (!p.outputs.length) issues.push('List at least one output file.');
        return issues;
      },
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
    const plan = normalizePlan(value);
    if (!value.refusal && !plan.outputs.length) plan.outputs = [{ kind: 'pdf', name: 'Result.pdf' }];
    return { plan, refusal: value.refusal, costUsd, instant: false };
  }
}
