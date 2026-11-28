import { useEffect, useState } from 'react';

import type { BarStat } from '@/src/api/contract';
import type { Level } from '@/src/arranger';
import { bump, getDb, useDbVersion } from '@/src/db/client';
import { isoDate, startOfDay, uid } from '@/src/lib/util';

export type SessionRecord = {
  id: string;
  songId: string;
  level: Level;
  mode: 'wait' | 'play';
  input: string;
  hands: string;
  tempoPct: number;
  fromMeasure: number;
  toMeasure: number;
  startedAt: number;
  seconds: number;
  stars: number;
  accuracy: number;
  notesExpected: number;
  notesHit: number;
  bars: BarStat[];
  tip: string | null;
};

export async function addSession(s: Omit<SessionRecord, 'id'>): Promise<string> {
  const db = await getDb();
  const id = uid();
  await db.runAsync(
    `INSERT INTO sessions (id, song_id, level, mode, input, hands, tempo_pct, from_measure, to_measure, started_at, seconds, stars, accuracy, notes_expected, notes_hit, bars_json, tip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, s.songId, s.level, s.mode, s.input, s.hands, s.tempoPct, s.fromMeasure, s.toMeasure, s.startedAt, s.seconds, s.stars, s.accuracy, s.notesExpected, s.notesHit, JSON.stringify(s.bars), s.tip,
  );
  bump();
  return id;
}

export async function setSessionTip(id: string, tip: string) {
  const db = await getDb();
  await db.runAsync('UPDATE sessions SET tip = ? WHERE id = ?', tip, id);
}

/** Monday-start week containing `d`. */
export function startOfWeek(d: Date | number = new Date()): Date {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  return x;
}

export type PracticeStats = {
  minutesThisWeek: number;
  /** Practised days this week (yyyy-mm-dd), 10 minutes or more counts toward the goal. */
  daysThisWeek: string[];
  goalDaysThisWeek: string[];
  /** Days with any practice in the last ~6 weeks, for the calendar. */
  days: Record<string, number>;
  sessions: number;
  weekStreak: number;
  totalMinutes: number;
};

export async function practiceStats(goalDays: number | null): Promise<PracticeStats> {
  const db = await getDb();
  const since = startOfWeek(Date.now() - 70 * 86_400_000).getTime();
  const rows = await db.getAllAsync<{ started_at: number; seconds: number }>('SELECT started_at, seconds FROM sessions WHERE started_at >= ?', since);
  const total = await db.getFirstAsync<{ s: number; n: number }>('SELECT COALESCE(SUM(seconds), 0) AS s, COUNT(*) AS n FROM sessions');
  const days: Record<string, number> = {};
  for (const r of rows) days[isoDate(r.started_at)] = (days[isoDate(r.started_at)] ?? 0) + r.seconds / 60;
  const week = startOfWeek();
  const inWeek = (k: string, w: Date) => {
    const t = new Date(`${k}T12:00:00`).getTime();
    return t >= w.getTime() && t < w.getTime() + 7 * 86_400_000;
  };
  const daysThisWeek = Object.keys(days).filter((k) => inWeek(k, week));
  const minutesThisWeek = daysThisWeek.reduce((s, k) => s + days[k]!, 0);
  const goalDaysThisWeek = daysThisWeek.filter((k) => days[k]! >= 10);
  // PROG-02: weeks in a row where the goal was met (the current week counts once it is met).
  let weekStreak = 0;
  const goal = goalDays ?? 3;
  for (let w = 0; w < 10; w++) {
    const start = new Date(week.getTime() - w * 7 * 86_400_000);
    const met = Object.keys(days).filter((k) => inWeek(k, start) && days[k]! >= 10).length >= goal;
    if (met) weekStreak++;
    else if (w > 0) break;
  }
  return { minutesThisWeek, daysThisWeek, goalDaysThisWeek, days, sessions: total?.n ?? 0, weekStreak, totalMinutes: (total?.s ?? 0) / 60 };
}

export function usePracticeStats(goalDays: number | null) {
  const v = useDbVersion((s) => s.v);
  const [stats, setStats] = useState<PracticeStats | null>(null);
  useEffect(() => {
    let live = true;
    practiceStats(goalDays).then((s) => live && setStats(s)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [v, goalDays]);
  return stats;
}

export async function lastSession(songId: string): Promise<SessionRecord | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM sessions WHERE song_id = ? ORDER BY started_at DESC LIMIT 1', songId);
  if (!r) return null;
  return {
    id: String(r.id),
    songId: String(r.song_id),
    level: Number(r.level) as Level,
    mode: r.mode as 'wait',
    input: String(r.input),
    hands: String(r.hands),
    tempoPct: Number(r.tempo_pct),
    fromMeasure: Number(r.from_measure),
    toMeasure: Number(r.to_measure),
    startedAt: Number(r.started_at),
    seconds: Number(r.seconds),
    stars: Number(r.stars),
    accuracy: Number(r.accuracy),
    notesExpected: Number(r.notes_expected),
    notesHit: Number(r.notes_hit),
    bars: JSON.parse(String(r.bars_json)) as BarStat[],
    tip: (r.tip as string) ?? null,
  };
}
