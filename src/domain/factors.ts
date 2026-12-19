import data from '../../data/factors/factors-2025.json';
import type { BaseUnit } from './units';

export interface Factor {
  id: string; label: string; scope: 1 | 2 | 3; category: string; unit: BaseUnit;
  kgCO2ePerUnit: number; source: string; ref: string;
}
export interface FactorSource { publisher: string; title: string; url: string; licence: string; commit?: string }

export const FACTOR_SET_VERSION: string = data.version;
export const FACTORS: Factor[] = data.factors as Factor[];
export const FACTOR_SOURCES: Record<string, FactorSource> = data.sources as Record<string, FactorSource>;

export function factorById(id: string): Factor {
  const f = FACTORS.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown factor: ${id}`);
  return f;
}

export function citation(f: Factor): string {
  const s = FACTOR_SOURCES[f.source];
  return s ? `${s.publisher}, ${s.title} (${f.ref}). ${s.licence}.` : f.ref;
}
