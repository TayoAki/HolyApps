/**
 * Daily live seconds per user (ACC-03 fair use) and the one free trial conversation (ACT-05).
 * In memory per instance; move to Redis or Postgres when running several instances.
 */
export class UsageLedger {
  private readonly live = new Map<string, { day: string; sec: number }>();
  private readonly trials = new Map<string, { sessionId: string; learnerTurns: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  private today() {
    return new Date(this.now()).toISOString().slice(0, 10);
  }

  liveSec(userId: string): number {
    const e = this.live.get(userId);
    return e && e.day === this.today() ? e.sec : 0;
  }

  addLive(userId: string, sec: number) {
    const day = this.today();
    const e = this.live.get(userId);
    this.live.set(userId, { day, sec: (e && e.day === day ? e.sec : 0) + Math.max(0, sec) });
  }

  /** A trial counts as used once it has a learner turn, so a failed start doesn't burn it. */
  trialUsed(userId: string): boolean {
    const t = this.trials.get(userId);
    return !!t && t.learnerTurns > 0;
  }

  startTrial(userId: string, sessionId: string) {
    this.trials.set(userId, { sessionId, learnerTurns: 0 });
  }

  trialTurn(userId: string, sessionId: string) {
    const t = this.trials.get(userId);
    if (t && t.sessionId === sessionId) t.learnerTurns++;
  }

  deleteUser(userId: string) {
    this.live.delete(userId);
    this.trials.delete(userId);
  }
}
