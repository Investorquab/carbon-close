import data from '../../../data/factors/factors-2025.json';

const scopes = new Map(data.factors.map((f) => [f.id, f.scope]));
export const scopeOf = (factorId: string) => scopes.get(factorId) ?? 9;
