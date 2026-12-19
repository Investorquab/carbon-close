// Units an owner may type, grouped by what they measure. Values convert to the base unit of the group.
export type BaseUnit = 'L' | 'm3' | 'kWh' | 'kg' | 'km' | 'pkm';

interface UnitDef { base: BaseUnit; toBase: number; label: string }

export const UNITS: Record<string, UnitDef> = {
  L: { base: 'L', toBase: 1, label: 'litres' },
  kL: { base: 'L', toBase: 1000, label: 'kilolitres' },
  m3: { base: 'm3', toBase: 1, label: 'cubic metres' },
  scm: { base: 'm3', toBase: 1, label: 'standard cubic metres' },
  kWh: { base: 'kWh', toBase: 1, label: 'kilowatt hours' },
  MWh: { base: 'kWh', toBase: 1000, label: 'megawatt hours' },
  GWh: { base: 'kWh', toBase: 1_000_000, label: 'gigawatt hours' },
  kg: { base: 'kg', toBase: 1, label: 'kilograms' },
  t: { base: 'kg', toBase: 1000, label: 'tonnes' },
  km: { base: 'km', toBase: 1, label: 'kilometres' },
  mi: { base: 'km', toBase: 1.609344, label: 'miles' },
  pkm: { base: 'pkm', toBase: 1, label: 'passenger kilometres' },
};

const ALIASES: Record<string, string> = {
  l: 'L', litre: 'L', litres: 'L', liter: 'L', liters: 'L', ltr: 'L',
  kl: 'kL', 'm³': 'm3', 'cubic metres': 'm3', kwh: 'kWh', mwh: 'MWh', gwh: 'GWh',
  kgs: 'kg', tonne: 't', tonnes: 't', ton: 't', tons: 't', kms: 'km', miles: 'mi', mile: 'mi',
  'passenger km': 'pkm', 'passenger.km': 'pkm', 'p.km': 'pkm',
};

export function normaliseUnit(raw: string): string | null {
  const s = raw.trim();
  if (UNITS[s]) return s;
  const a = ALIASES[s.toLowerCase()];
  return a ?? null;
}

export function unitsFor(base: BaseUnit): string[] {
  return Object.entries(UNITS).filter(([, d]) => d.base === base).map(([k]) => k);
}

export function unitLabel(unit: string): string {
  return UNITS[unit]?.label ?? unit;
}

export type Conversion =
  | { ok: true; value: number; unit: string }
  | { ok: false; reason: 'unknown-unit' | 'wrong-kind' | 'not-a-number' | 'negative' };

/** Convert a value typed in `unit` to the factor's base unit. */
export function toBase(value: number, unit: string, base: BaseUnit): Conversion {
  if (!Number.isFinite(value)) return { ok: false, reason: 'not-a-number' };
  if (value < 0) return { ok: false, reason: 'negative' };
  const u = normaliseUnit(unit);
  if (!u) return { ok: false, reason: 'unknown-unit' };
  const def = UNITS[u]!;
  if (def.base !== base) return { ok: false, reason: 'wrong-kind' };
  return { ok: true, value: value * def.toBase, unit: u };
}
