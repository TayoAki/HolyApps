import { z } from 'zod';
import type { ScriptureRef, StudyRequest, StudyResponse } from '../contract.js';
import { parseRefString } from '../bible/parser.js';
import { formatRef, refKey, refsOverlap } from '../bible/validate.js';
import type { LlmClient } from '../llm/client.js';
import { fence, studySystemPrompt } from '../llm/prompts.js';
import { StudyResponseSchema } from '../schemas.js';

const StudyDraftSchema = z.object({
  title: z.string().trim().min(1).max(160),
  context: z.string().trim().min(1).max(2000),
  meaning: z.string().trim().min(1).max(4000),
  keyWords: z.array(z.object({ word: z.string().trim().min(1).max(80), note: z.string().trim().min(1).max(500) })).max(8),
  crossReferences: z.array(z.object({ ref: z.string().trim().max(80), note: z.string().trim().max(500) })).max(8),
  application: z.string().trim().min(1).max(2000),
  reflectionQuestions: z.array(z.string().trim().min(1).max(400)).min(1).max(6),
  prayer: z.string().trim().min(1).max(1500),
});
type StudyDraft = z.infer<typeof StudyDraftSchema>;

export function studyQuality(d: StudyDraft): string[] {
  const bad = d.crossReferences.map((c) => c.ref).filter((r) => !parseRefString(r));
  const issues: string[] = [];
  if (bad.length) issues.push(`These cross-references are not valid Bible references: ${bad.join(', ')}. Correct or remove them.`);
  if (d.crossReferences.length < 2) issues.push('Give 2-5 cross-references.');
  if (d.reflectionQuestions.length !== 3) issues.push('Give exactly 3 reflection questions.');
  return issues;
}

export class StudyService {
  constructor(private readonly llm: LlmClient) {}

  /** `ref` must already be validated by the caller. */
  async study(req: StudyRequest & { ref: ScriptureRef }): Promise<StudyResponse> {
    const language = req.language ?? 'en';
    const draft = await this.llm.completeJson({
      name: 'passage_study',
      schema: StudyDraftSchema,
      messages: [
        { role: 'system', content: studySystemPrompt(language) },
        {
          role: 'user',
          content: `Write a study of ${formatRef(req.ref)} (${req.translation}).\n<passage>\n${fence(req.passageText)}\n</passage>`,
        },
      ],
      maxTokens: 3000,
      quality: studyQuality,
    });

    const seen = new Set<string>();
    const crossReferences: StudyResponse['crossReferences'] = [];
    for (const c of draft.crossReferences) {
      const ref = parseRefString(c.ref);
      if (!ref || refsOverlap(ref, req.ref) || seen.has(refKey(ref))) continue;
      seen.add(refKey(ref));
      crossReferences.push({ ref, note: c.note });
    }
    return StudyResponseSchema.parse({
      title: draft.title,
      context: draft.context,
      meaning: draft.meaning,
      keyWords: draft.keyWords.slice(0, 6),
      crossReferences: crossReferences.slice(0, 6),
      application: draft.application,
      reflectionQuestions: draft.reflectionQuestions.slice(0, 5),
      prayer: draft.prayer,
      format: 'sections',
    });
  }
}
