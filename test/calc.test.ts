import { describe, expect, it } from 'vitest';
import { checkSubmission } from '../src/domain/checks';
import { emissionOf, totals } from '../src/domain/calc';
import { FACTORS, factorById } from '../src/domain/factors';
import type { Figure } from '../src/domain/types';

const fig = (o: Partial<Figure>): Figure => ({
  id: 'f', closeId: 'c', label: 'x', factorId: 'diesel-mineral', requestedUnit: 'L', status: 'submitted',
  evidence: [{ name: 'a.pdf' }], flags: [], proposals: [], sample: false, ...o,
});

describe('factors', () => {
  it('every factor has a source, unit and positive value', () => {
    for (const f of FACTORS) {
      expect(f.kgCO2ePerUnit).toBeGreaterThan(0);
      expect(f.unit).toBeTruthy();
      expect(f.source).toBeTruthy();
    }
  });
  it('unknown factor throws', () => expect(() => factorById('nope')).toThrow());
});

describe('emissions', () => {
  it('diesel 1000 L is 2.66 t', () => {
    expect(emissionOf(fig({ baseValue: 1000 }))!.kgCO2e).toBeCloseTo(2661.55, 2);
  });
  it('totals count accepted by scope and pending separately', () => {
    const t = totals([
      fig({ id: 'a', baseValue: 1000, status: 'accepted' }),
      fig({ id: 'b', factorId: 'grid-ng', baseValue: 10_000, status: 'accepted' }),
      fig({ id: 'c', baseValue: 500, status: 'flagged' }),
      fig({ id: 'd', status: 'requested' }),
    ], '2026-01-01', new Date('2026-02-01'));
    expect(t.accepted[1]).toBeCloseTo(2.66155, 4);
    expect(t.accepted[2]).toBeCloseTo(4.5571, 4);
    expect(t.flagged).toBeCloseTo(1.330775, 4);
    expect(t.counts).toMatchObject({ total: 4, accepted: 2, flagged: 1, requested: 1, late: 1 });
  });
});

describe('checks', () => {
  it('flags a jump over 50%', () => {
    expect(checkSubmission(fig({ baseValue: 160, lastYearBaseValue: 100 })).map((f) => f.code)).toEqual(['outlier']);
  });
  it('passes a 40% change', () => {
    expect(checkSubmission(fig({ baseValue: 140, lastYearBaseValue: 100 }))).toEqual([]);
  });
  it('flags missing evidence', () => {
    expect(checkSubmission(fig({ baseValue: 1, evidence: [] })).map((f) => f.code)).toEqual(['no-evidence']);
  });
});

/**
 * The proof number: plant common data-entry errors into last year's real-looking figures
 * (unit slips x1000, a dropped digit, a double count, a decimal slip) and count how many the checks catch.
 */
describe('planted errors', () => {
  const base = [21_900, 7_900, 30_200, 1_150, 2_400, 17_600, 4_300, 398_500, 91_300, 152_000, 486_000, 212_000, 38_000];
  const errors: [string, (v: number) => number][] = [
    ['entered MWh as kWh (x1000)', (v) => v * 1000],
    ['entered kWh as MWh (/1000)', (v) => v / 1000],
    ['extra digit (x10)', (v) => v * 10],
    ['dropped digit (/10)', (v) => v / 10],
    ['double count (x2)', (v) => v * 2],
    ['half the year missing (x0.45)', (v) => v * 0.45],
  ];
  it('catches every planted error and passes the honest ones', () => {
    let caught = 0, planted = 0, falseAlarms = 0;
    for (const ly of base) {
      const honest = ly * 1.08;
      if (checkSubmission(fig({ baseValue: honest, lastYearBaseValue: ly })).length) falseAlarms++;
      for (const [, err] of errors) {
        planted++;
        if (checkSubmission(fig({ baseValue: err(honest), lastYearBaseValue: ly })).some((f) => f.code === 'outlier')) caught++;
      }
    }
    expect(falseAlarms).toBe(0);
    expect(caught).toBe(planted);
  });
});

describe('flight factors', () => {
  it('domestic and international flights use different DESNZ factors', () => {
    expect(factorById('air-domestic').kgCO2ePerUnit).toBe(0.22928);
    expect(factorById('air-intl').kgCO2ePerUnit).toBe(0.14253);
  });
});
