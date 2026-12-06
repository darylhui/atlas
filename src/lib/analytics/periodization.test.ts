import { describe, expect, it } from 'vitest';
import { compliance, generateBlocks, planActuals, planEnd, planWeekCount, plannedOn, planWeeks, testSummaries, testValue, weekLayout, weeksUntil } from './periodization';
import type { TrainingPlan, WorkoutSession } from '../types';

const days = weekLayout(3, ['a', 'b']);
const plan = (blocks = generateBlocks('block', 12, days)): TrainingPlan => ({ id: 'p', clientId: 'c', name: 'Plan', start: '2026-01-05', blocks, status: 'active', createdAt: '' });

describe('weekLayout', () => {
  it('rotates templates over Mon/Wed/Fri', () => {
    expect(days).toEqual(['a', null, 'b', null, 'a', null, null]);
    expect(weekLayout(4, []).every((d) => d === null)).toBe(true);
  });
});

describe('generateBlocks', () => {
  it('fills exactly the requested weeks for every length and model', () => {
    for (const model of ['block', 'linear', 'blank'] as const)
      for (let w = 1; w <= 40; w++) expect(generateBlocks(model, w, days).reduce((n, b) => n + b.weeks, 0), `${model} ${w}`).toBe(w);
  });
  it('builds block mesocycles that end in a realization taper', () => {
    const b = generateBlocks('block', 12, days);
    expect(b[b.length - 1].kind).toBe('realization');
    expect(b[b.length - 1].weeks).toBe(2);
    expect(b.map((x) => x.kind)).toContain('transmutation');
    expect(b.every((x) => x.weeks <= 4)).toBe(true);
  });
  it('keeps linear phases in order with deload weeks in long phases', () => {
    const b = generateBlocks('linear', 16, days);
    const order = b.map((x) => x.kind).filter((k, i, a) => a.indexOf(k) === i);
    expect(order).toEqual(['general', 'specific', 'competition']);
    expect(b.some((x) => x.deloadLast)).toBe(true);
  });
});

describe('planWeeks', () => {
  it('builds volume through accumulation and drops it on a deload week', () => {
    const p = plan([{ ...generateBlocks('block', 4, days)[0], weeks: 4, volume: 100, rpe: 7, build: true, deloadLast: true }]);
    const w = planWeeks(p);
    expect(w.map((x) => x.volume)).toEqual([100, 105, 110, 60]);
    expect(w[3].deload).toBe(true);
    expect(w[3].rpe).toBe(5);
    expect(w[0].load).toBe(3 * 60 * 7);
  });
  it('maps dates to the right block, week and template', () => {
    const p = plan();
    expect(planWeekCount(p)).toBe(12);
    expect(planEnd(p)).toBe('2026-03-29');
    expect(plannedOn(p, '2026-01-05')?.templateId).toBe('a');
    expect(plannedOn(p, '2026-01-06')?.templateId).toBe(null);
    expect(plannedOn(p, '2026-01-04')).toBeUndefined();
    expect(weeksUntil('2026-01-07', '2026-03-28')).toBe(12);
  });
});

describe('planActuals and compliance', () => {
  const s = (date: string): WorkoutSession => ({ id: date, clientId: 'c', date, startedAt: `${date}T09:00:00`, durationMin: 60, sessionRpe: 7, name: 'x', exercises: [], status: 'completed' });
  it('counts sessions anywhere in the week and caps extra ones', () => {
    const p = plan();
    const weeks = planActuals(p, { sessions: [s('2026-01-06'), s('2026-01-07'), s('2026-01-08'), s('2026-01-09'), s('2026-01-13')], groupClasses: [] }, '2026-01-19');
    expect(weeks[0].done).toBe(4);
    expect(weeks[0].actualLoad).toBe(4 * 420);
    expect(weeks[1].done).toBe(1);
    // Week 1: 3 of 3 (the 4th doesn't count), week 2: 1 of 3.
    expect(compliance(weeks)).toBeCloseTo(4 / 6);
  });
  it('has no compliance before a week has finished', () => {
    expect(compliance(planActuals(plan(), { sessions: [], groupClasses: [] }, '2026-01-07'))).toBeUndefined();
  });
});

describe('tests', () => {
  const def = { id: 'sprint', name: '10 m', unit: 's' as const, better: 'lower' as const, category: 'speed' as const };
  it('treats a lower time as an improvement', () => {
    const [sum] = testSummaries([def], [
      { id: '1', clientId: 'c', testId: 'sprint', date: '2026-01-01', value: 2.0 },
      { id: '2', clientId: 'c', testId: 'sprint', date: '2026-02-01', value: 1.9 },
    ], 'c');
    expect(sum.best).toBe(1.9);
    expect(sum.sinceFirst).toBeCloseTo(5);
  });
  it('formats times and weights', () => {
    expect(testValue(1.86, def, 'metric')).toBe('1.86 s');
    expect(testValue(545, def, 'metric')).toBe('9:05');
    expect(testValue(100, { unit: 'kg' }, 'imperial')).toBe('220.5 lb');
  });
});
