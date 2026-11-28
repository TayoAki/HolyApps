import type { CoachTipRequest, CoachTipResponse } from '@/src/api/contract';

import { weakestRun } from './engine';

/** PRAC-05 offline coach line from the same statistics the server's model gets (same rules as the server template). */
export function templateTipLocal(req: CoachTipRequest): CoachTipResponse {
  const expected = req.bars.reduce((s, b) => s + b.expected, 0);
  const hit = req.bars.reduce((s, b) => s + b.hit, 0);
  const acc = expected ? hit / expected : 1;
  const weak = weakestRun(req.bars);
  const first = req.bars.length ? Math.min(...req.bars.map((b) => b.measure)) : 1;
  const last = req.bars.length ? Math.max(...req.bars.map((b) => b.measure)) : 1;
  const heard = req.input === 'mic' ? 'heard' : 'hit';
  if (weak && acc < 0.97) {
    const slower = Math.max(40, Math.min(req.tempoPct, 70) - 10);
    const bars = weak.from === weak.to ? `Bar ${weak.from}` : `Bars ${weak.from} to ${weak.to}`;
    return { tip: `${bars} slowed you down most. Loop ${weak.from === weak.to ? 'it' : 'them'} at ${slower}% twice, then try the whole line.`, focus: weak, next: 'loop', source: 'template' };
  }
  if (acc >= 0.95 && req.tempoPct < 100) return { tip: `Clean run: ${hit} of ${expected} notes ${heard}. Try it again at ${Math.min(100, req.tempoPct + 10)}%.`, focus: { from: first, to: last }, next: 'next_section', source: 'template' };
  if (acc >= 0.95) return { tip: `You played this part at full speed with ${hit} of ${expected} notes ${heard}. Ready for the next level?`, focus: { from: first, to: last }, next: 'level_up', source: 'template' };
  return { tip: 'Good work. Play it once more slowly and keep your eyes one note ahead.', focus: { from: first, to: last }, next: 'slower', source: 'template' };
}
