import { describe, expect, it } from 'vitest';
import { normaliseUnit, toBase } from '../src/domain/units';

describe('units', () => {
  it('converts MWh to kWh', () => {
    expect(toBase(412.88, 'MWh', 'kWh')).toEqual({ ok: true, value: 412_880, unit: 'MWh' });
  });
  it('accepts common spellings', () => {
    expect(normaliseUnit('litres')).toBe('L');
    expect(normaliseUnit(' KWH ')).toBe('kWh');
  });
  it('refuses the wrong kind of unit', () => {
    expect(toBase(10, 'kg', 'L')).toMatchObject({ ok: false, reason: 'wrong-kind' });
  });
  it('refuses negatives, junk and unknown units', () => {
    expect(toBase(-1, 'L', 'L')).toMatchObject({ ok: false, reason: 'negative' });
    expect(toBase(Number.NaN, 'L', 'L')).toMatchObject({ ok: false, reason: 'not-a-number' });
    expect(toBase(1, 'barrels', 'L')).toMatchObject({ ok: false, reason: 'unknown-unit' });
  });
});
