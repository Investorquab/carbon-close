export interface TemplateLine {
  key: string;
  label: string;
  site?: string;
  factorId: string;
  requestedUnit: string;
  /** Words that suggest which team owns this figure. */
  ownerHints: string[];
}
export interface Template { id: string; name: string; description: string; lines: TemplateLine[] }

const WORKPLACE = ['workplace', 'facilit', 'office', 'admin', 'estates', 'property'];
const OPERATIONS = ['operation', 'fleet', 'logistic', 'transport', 'warehouse', 'supply'];
const FINANCE = ['finance', 'travel', 'people', 'hr', 'account', 'procure'];

export const TEMPLATES: Template[] = [
  {
    id: 'ghg-s12-travel',
    name: 'Scope 1 + 2 + business travel',
    description: 'Fuel, refrigerants and purchased electricity for your sites, plus flights and car travel on business. 15 figures.',
    lines: [
      { key: 'elec-hq', label: 'Grid electricity', site: 'Head office', factorId: 'grid-ng', requestedUnit: 'kWh', ownerHints: WORKPLACE },
      { key: 'elec-2', label: 'Grid electricity', site: 'Second office', factorId: 'grid-ng', requestedUnit: 'kWh', ownerHints: WORKPLACE },
      { key: 'elec-wh', label: 'Grid electricity', site: 'Warehouse', factorId: 'grid-ng', requestedUnit: 'kWh', ownerHints: OPERATIONS },
      { key: 'diesel-hq', label: 'Generator diesel', site: 'Head office', factorId: 'diesel-mineral', requestedUnit: 'L', ownerHints: WORKPLACE },
      { key: 'diesel-2', label: 'Generator diesel', site: 'Second office', factorId: 'diesel-mineral', requestedUnit: 'L', ownerHints: WORKPLACE },
      { key: 'diesel-wh', label: 'Generator diesel', site: 'Warehouse', factorId: 'diesel-mineral', requestedUnit: 'L', ownerHints: OPERATIONS },
      { key: 'petrol-2', label: 'Small generator petrol', site: 'Second office', factorId: 'petrol-mineral', requestedUnit: 'L', ownerHints: WORKPLACE },
      { key: 'lpg-hq', label: 'Kitchen LPG', site: 'Head office', factorId: 'lpg', requestedUnit: 'L', ownerHints: WORKPLACE },
      { key: 'r410a', label: 'Refrigerant top-ups, R410A', site: 'All sites', factorId: 'r410a', requestedUnit: 'kg', ownerHints: WORKPLACE },
      { key: 'r32', label: 'Refrigerant top-ups, R32', site: 'All sites', factorId: 'r32', requestedUnit: 'kg', ownerHints: WORKPLACE },
      { key: 'fleet-petrol', label: 'Fleet petrol', site: 'Company vehicles', factorId: 'petrol-mineral', requestedUnit: 'L', ownerHints: OPERATIONS },
      { key: 'fleet-diesel', label: 'Fleet diesel', site: 'Company vehicles', factorId: 'diesel-mineral', requestedUnit: 'L', ownerHints: OPERATIONS },
      { key: 'air-dom', label: 'Flights, domestic', site: 'Business travel', factorId: 'air-domestic', requestedUnit: 'pkm', ownerHints: FINANCE },
      { key: 'air-intl', label: 'Flights, international', site: 'Business travel', factorId: 'air-intl', requestedUnit: 'pkm', ownerHints: FINANCE },
      { key: 'car', label: 'Staff car travel on business (mileage claims)', site: 'Business travel', factorId: 'car-average', requestedUnit: 'km', ownerHints: FINANCE },
    ],
  },
];

export function templateById(id: string): Template {
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown template: ${id}`);
  return t;
}

/** Suggest a team for a line from the team names on the site. Returns null when nothing matches. */
export function suggestTeam<T extends { id: string; name: string }>(line: TemplateLine, teams: T[]): T | null {
  let best: { team: T; score: number } | null = null;
  for (const team of teams) {
    const n = team.name.toLowerCase();
    const score = line.ownerHints.reduce((s, h, i) => (n.includes(h) ? s + (line.ownerHints.length - i) : s), 0);
    if (score > 0 && (!best || score > best.score)) best = { team, score };
  }
  return best?.team ?? null;
}
