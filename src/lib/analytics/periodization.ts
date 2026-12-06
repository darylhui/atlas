import type { AppData, BlockKind, DayKey, ID, KeyEvent, PlanBlock, TestDef, TestResult, TrainingPlan, Units } from '../types';
import { addDays, daysBetween, fmtNum, round, toDisplayWeight, today, uid, weekStart } from '../util';
import { classLoadsFor } from '../classes';
import { completed, sessionDurationMin } from './strength';
import { sessionLoad } from './recovery';

// ---------- Block types ----------

export const BLOCK_META: Record<BlockKind, { label: string; short: string; color: string; volume: number; rpe: number; about: string }> = {
  accumulation: { label: 'Accumulation', short: 'ACC', color: 'var(--series-2)', volume: 110, rpe: 6.5, about: 'High volume at moderate intensity to build general capacity: work capacity, muscle and technique.' },
  transmutation: { label: 'Transmutation', short: 'TRA', color: 'var(--series-3)', volume: 90, rpe: 7.5, about: 'Moderate volume, higher intensity, more sport-specific. Turns capacity into specific fitness.' },
  realization: { label: 'Realization', short: 'REA', color: 'var(--series-1)', volume: 60, rpe: 8.5, about: 'Taper: volume drops, intensity stays high so fatigue clears and fitness shows on the day.' },
  general: { label: 'General prep', short: 'GPP', color: 'var(--series-2)', volume: 110, rpe: 6, about: 'Broad base: aerobic fitness, strength endurance and movement quality.' },
  specific: { label: 'Specific prep', short: 'SPP', color: 'var(--series-3)', volume: 95, rpe: 7.5, about: 'Training that looks more like the sport or the test.' },
  competition: { label: 'Competition', short: 'COMP', color: 'var(--series-1)', volume: 70, rpe: 8.5, about: 'Peak and perform: low volume, high quality.' },
  deload: { label: 'Deload', short: 'DL', color: 'var(--text-3)', volume: 55, rpe: 5, about: 'Planned easy week to absorb training and recover.' },
  transition: { label: 'Transition', short: 'TR', color: 'var(--text-3)', volume: 40, rpe: 4, about: 'Active rest after a peak: play, mobility, light aerobic work.' },
};

export type Model = 'block' | 'linear' | 'blank';

export const MODELS: Record<Model, { label: string; about: string }> = {
  block: { label: 'Block periodization', about: 'Repeating accumulation → transmutation mesocycles of 2–4 weeks each, then a realization taper before the event.' },
  linear: { label: 'Linear', about: 'General prep, then specific prep, then competition, with a deload every 4th week.' },
  blank: { label: 'Start empty', about: 'One block to edit yourself.' },
};

/** Monday-first day slots for a given number of sessions per week. */
export const DAY_PATTERNS: Record<number, number[]> = {
  1: [2],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
};

/** A week layout that rotates the given templates through the chosen number of days. */
export function weekLayout(perWeek: number, templateIds: ID[]): (ID | null)[] {
  const days: (ID | null)[] = Array(7).fill(null);
  if (!templateIds.length) return days;
  (DAY_PATTERNS[perWeek] ?? DAY_PATTERNS[3]).forEach((d, i) => (days[d] = templateIds[i % templateIds.length]));
  return days;
}

export function makeBlock(kind: BlockKind, weeks: number, days: (ID | null)[], extra: Partial<PlanBlock> = {}): PlanBlock {
  const m = BLOCK_META[kind];
  return { id: uid(), kind, name: m.label, weeks, days: [...days], volume: m.volume, rpe: m.rpe, build: kind === 'accumulation' || kind === 'general', deloadLast: false, ...extra };
}

/**
 * Blocks that fill `weeks` and end on the event week.
 * Block: realization of 1–2 weeks, before it mesocycles of accumulation (≤4 wk, last week deload when 4)
 * and transmutation (≤3 wk). Linear: GPP 45%, SPP 35%, competition the rest, with a deload every 4th week.
 */
export function generateBlocks(model: Model, weeks: number, days: (ID | null)[]): PlanBlock[] {
  const w = Math.max(1, Math.round(weeks));
  if (model === 'blank' || w < 3) return [makeBlock(model === 'linear' ? 'general' : 'accumulation', w, days)];

  if (model === 'linear') {
    const comp = w >= 8 ? 2 : 1;
    const rest = w - comp;
    const gpp = Math.max(1, Math.round(rest * 0.55));
    const spp = rest - gpp;
    const out: PlanBlock[] = [];
    // Split long phases into ≤4-week chunks whose 4th week is a deload.
    const phase = (kind: BlockKind, n: number) => {
      let left = n;
      let i = 1;
      while (left > 0) {
        const len = Math.min(4, left);
        out.push(makeBlock(kind, len, days, { name: n > 4 ? `${BLOCK_META[kind].label} ${i}` : BLOCK_META[kind].label, deloadLast: len === 4 }));
        left -= len;
        i++;
      }
    };
    phase('general', gpp);
    if (spp > 0) phase('specific', spp);
    out.push(makeBlock('competition', comp, days, { build: false }));
    return out;
  }

  const taper = w >= 6 ? 2 : 1;
  let left = w - taper;
  // How many accumulation + transmutation pairs fit, at most 7 weeks (4 + 3) each.
  const cycles = Math.max(1, Math.ceil(left / 7));
  const blocks: PlanBlock[] = [];
  for (let c = 0; c < cycles; c++) {
    const span = Math.round(left / (cycles - c));
    left -= span;
    const acc = span === 1 ? 1 : Math.min(4, Math.max(1, Math.ceil(span * 0.55)));
    const tra = span - acc;
    const n = cycles > 1 ? ` ${c + 1}` : '';
    blocks.push(makeBlock('accumulation', acc, days, { name: `Accumulation${n}`, deloadLast: acc >= 4 }));
    if (tra > 0) blocks.push(makeBlock('transmutation', tra, days, { name: `Transmutation${n}` }));
  }
  blocks.push(makeBlock('realization', taper, days, { build: false }));
  return blocks;
}

/** Whole weeks from the Monday of `start` through the week containing `end` (inclusive). */
export function weeksUntil(start: DayKey, end: DayKey): number {
  return Math.max(1, Math.floor(daysBetween(weekStart(start), weekStart(end)) / 7) + 1);
}

// ---------- Expanding a plan into weeks and days ----------

export interface PlanWeek {
  index: number;
  start: DayKey;
  block: PlanBlock;
  blockIndex: number;
  weekInBlock: number;
  volume: number;
  rpe: number;
  deload: boolean;
  /** Planned sessions this week. */
  sessions: number;
  /** Planned load in AU: Σ (60 min × RPE) × volume, so it is comparable with session-RPE load. */
  load: number;
}

export const SESSION_MIN = 60;

export function planWeeks(plan: Pick<TrainingPlan, 'start' | 'blocks'>): PlanWeek[] {
  const out: PlanWeek[] = [];
  let index = 0;
  plan.blocks.forEach((block, blockIndex) => {
    for (let w = 0; w < block.weeks; w++) {
      const deload = block.deloadLast && w === block.weeks - 1 && block.weeks > 1;
      const volume = deload ? Math.round(block.volume * 0.6) : Math.round(block.volume * (block.build ? 1 + 0.05 * w : 1));
      const rpe = deload ? Math.max(3, block.rpe - 2) : block.rpe;
      const sessions = block.days.filter(Boolean).length;
      out.push({ index, start: addDays(plan.start, index * 7), block, blockIndex, weekInBlock: w + 1, volume, rpe, deload, sessions, load: Math.round(sessions * SESSION_MIN * rpe * (volume / 100)) });
      index++;
    }
  });
  return out;
}

export const planWeekCount = (plan: Pick<TrainingPlan, 'blocks'>) => plan.blocks.reduce((n, b) => n + b.weeks, 0);
export const planEnd = (plan: Pick<TrainingPlan, 'start' | 'blocks'>): DayKey => addDays(plan.start, planWeekCount(plan) * 7 - 1);

export function weekOf(plan: Pick<TrainingPlan, 'start' | 'blocks'>, date: DayKey): PlanWeek | undefined {
  if (date < plan.start) return undefined;
  return planWeeks(plan)[Math.floor(daysBetween(plan.start, date) / 7)];
}

export interface PlannedDay {
  date: DayKey;
  week: PlanWeek;
  templateId: ID | null;
}

export function plannedOn(plan: Pick<TrainingPlan, 'start' | 'blocks'>, date: DayKey): PlannedDay | undefined {
  const week = weekOf(plan, date);
  if (!week) return undefined;
  return { date, week, templateId: week.block.days[daysBetween(week.start, date)] ?? null };
}

/** The client's current plan: active and covering today, else the next one to start, else the latest. */
export function activePlan(plans: TrainingPlan[], clientId: ID, date: DayKey = today()): TrainingPlan | undefined {
  const mine = plans.filter((p) => p.clientId === clientId && p.status === 'active').sort((a, b) => a.start.localeCompare(b.start));
  return mine.find((p) => p.start <= date && planEnd(p) >= date) ?? mine.find((p) => p.start > date) ?? mine[mine.length - 1];
}

// ---------- Planned vs done ----------

export interface WeekActual extends PlanWeek {
  done: number;
  actualLoad: number;
  /** Week fully in the past. */
  past: boolean;
  current: boolean;
}

/**
 * Per plan week: completed sessions and session-RPE load (PT sessions plus attended classes).
 * Sessions count wherever they fall in the week, since clients often swap days.
 */
export function planActuals(plan: TrainingPlan, data: Pick<AppData, 'sessions' | 'groupClasses'>, now: DayKey = today()): WeekActual[] {
  const done = completed(data.sessions, plan.clientId);
  const classes = classLoadsFor(data.groupClasses, plan.clientId);
  return planWeeks(plan).map((w) => {
    const end = addDays(w.start, 6);
    const inWeek = done.filter((s) => s.date >= w.start && s.date <= end);
    const classLoad = classes.filter((c) => c.date >= w.start && c.date <= end);
    return {
      ...w,
      done: inWeek.length + classLoad.length,
      actualLoad: Math.round(inWeek.reduce((n, s) => n + sessionLoad(s), 0) + classLoad.reduce((n, c) => n + c.load, 0)),
      past: end < now,
      current: w.start <= now && now <= end,
    };
  });
}

/** Share of planned sessions done in finished weeks (sessions above plan in a week don't make up for another). */
export function compliance(weeks: WeekActual[]): number | undefined {
  const past = weeks.filter((w) => w.past && w.sessions > 0);
  const planned = past.reduce((n, w) => n + w.sessions, 0);
  if (!planned) return undefined;
  return past.reduce((n, w) => n + Math.min(w.sessions, w.done), 0) / planned;
}

/** Average minutes of completed sessions, to sanity-check the 60-minute planning assumption. */
export function avgSessionMin(data: Pick<AppData, 'sessions'>, clientId: ID): number | undefined {
  const s = completed(data.sessions, clientId);
  return s.length ? Math.round(s.reduce((n, x) => n + sessionDurationMin(x), 0) / s.length) : undefined;
}

// ---------- Events ----------

export const PRIORITY: Record<KeyEvent['priority'], { label: string; about: string }> = {
  A: { label: 'A · peak', about: 'The main goal. The plan tapers and peaks for it.' },
  B: { label: 'B · important', about: 'Train through with 2–3 easier days before.' },
  C: { label: 'C · training', about: 'Treat as a hard training day.' },
};

export function upcomingEvents(events: KeyEvent[], from: DayKey = today(), clientId?: ID): KeyEvent[] {
  return events.filter((e) => e.date >= from && (!clientId || e.clientId === clientId)).sort((a, b) => a.date.localeCompare(b.date) || a.priority.localeCompare(b.priority));
}

export function countdown(date: DayKey, from: DayKey = today()): string {
  const d = daysBetween(from, date);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 0) return `${-d} days ago`;
  if (d < 14) return `In ${d} days`;
  return `In ${Math.round(d / 7)} weeks`;
}

// ---------- Tests ----------

export function testValue(v: number, def: Pick<TestDef, 'unit'>, units: Units): string {
  if (def.unit === 'kg') return `${fmtNum(toDisplayWeight(v, units))} ${units === 'imperial' ? 'lb' : 'kg'}`;
  if (def.unit === 's' && v >= 100) return `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`;
  if (def.unit === 's') return `${round(v, 2)} s`;
  return `${fmtNum(v)}${def.unit === '%' ? '%' : ` ${def.unit}`}`;
}

export interface TestSummary {
  def: TestDef;
  results: TestResult[];
  latest: TestResult;
  best: number;
  /** Change from the first result, in percent, positive = better. */
  sinceFirst?: number;
  /** Change from the previous result, in percent, positive = better. */
  sincePrev?: number;
}

const better = (def: TestDef, a: number, b: number) => (def.better === 'higher' ? a - b : b - a);

export function testSummaries(defs: TestDef[], results: TestResult[], clientId: ID): TestSummary[] {
  return defs
    .map((def): TestSummary | undefined => {
      const rs = results.filter((r) => r.clientId === clientId && r.testId === def.id).sort((a, b) => a.date.localeCompare(b.date));
      if (!rs.length) return undefined;
      const latest = rs[rs.length - 1];
      const pct = (from?: TestResult) => (from && from !== latest && from.value ? (better(def, latest.value, from.value) / Math.abs(from.value)) * 100 : undefined);
      const vals = rs.map((r) => r.value);
      return { def, results: rs, latest, best: def.better === 'higher' ? Math.max(...vals) : Math.min(...vals), sinceFirst: pct(rs[0]), sincePrev: pct(rs[rs.length - 2]) };
    })
    .filter((x): x is TestSummary => !!x)
    .sort((a, b) => b.latest.date.localeCompare(a.latest.date));
}
