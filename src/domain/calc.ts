import { factorById } from './factors';
import type { Figure } from './types';

export interface Emission { figureId: string; scope: 1 | 2 | 3; kgCO2e: number }

export function emissionOf(f: Figure): Emission | null {
  if (f.baseValue === undefined) return null;
  const factor = factorById(f.factorId);
  return { figureId: f.id, scope: factor.scope, kgCO2e: f.baseValue * factor.kgCO2ePerUnit };
}

export interface Totals {
  /** tonnes CO2e by scope, accepted figures only */
  accepted: Record<1 | 2 | 3, number>;
  /** tonnes CO2e of submitted or flagged figures, not yet accepted */
  pending: number;
  /** tonnes CO2e of flagged figures (subset of pending) */
  flagged: number;
  counts: { total: number; accepted: number; submitted: number; flagged: number; requested: number; late: number };
}

export function totals(figures: Figure[], dueDate?: string, now: Date = new Date()): Totals {
  const t: Totals = {
    accepted: { 1: 0, 2: 0, 3: 0 }, pending: 0, flagged: 0,
    counts: { total: figures.length, accepted: 0, submitted: 0, flagged: 0, requested: 0, late: 0 },
  };
  const overdue = dueDate ? now > new Date(dueDate) : false;
  for (const f of figures) {
    t.counts[f.status] += 1;
    if (f.status === 'requested' && overdue) t.counts.late += 1;
    const e = emissionOf(f);
    if (!e) continue;
    const tonnes = e.kgCO2e / 1000;
    if (f.status === 'accepted') t.accepted[e.scope] += tonnes;
    else t.pending += tonnes;
    if (f.status === 'flagged') t.flagged += tonnes;
  }
  return t;
}

export function round(n: number, dp = 1): number {
  const m = 10 ** dp;
  return Math.round(n * m) / m;
}
