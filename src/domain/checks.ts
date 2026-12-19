import type { Flag, Figure } from './types';

export const OUTLIER_THRESHOLD = 0.5; // ±50% against last year

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}

/** Checks a submitted value. Returns the flags that need a reason or a correction. */
export function checkSubmission(f: Pick<Figure, 'baseValue' | 'lastYearBaseValue' | 'evidence'>): Flag[] {
  const flags: Flag[] = [];
  if (f.baseValue === undefined) return flags;
  if (f.lastYearBaseValue !== undefined) {
    const change = percentChange(f.baseValue, f.lastYearBaseValue);
    if (change === null || Math.abs(change) > OUTLIER_THRESHOLD) {
      const pct = change === null ? 'new since last year' : `${change > 0 ? '+' : ''}${Math.round(change * 100)}% vs last year`;
      flags.push({ code: 'outlier', message: `${pct}. Correct it or say why it changed.` });
    }
  }
  if (f.evidence.length === 0) {
    flags.push({ code: 'no-evidence', message: 'No evidence attached. Add an invoice, meter reading or export.' });
  }
  return flags;
}

export function openFlags(f: Figure): Flag[] {
  return f.flags.filter((x) => !x.reason);
}
