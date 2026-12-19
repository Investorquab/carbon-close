import { kvs, WhereConditions } from '@forge/kvs';
import type { Store } from '../domain/ports';

/** Forge Key-Value Store behind the domain's Store port. */
export class KvsStore implements Store {
  async get<T>(key: string) { return (await kvs.get<T>(key)) ?? undefined; }
  async set<T>(key: string, value: T) { await kvs.set(key, value); }
  async delete(key: string) { await kvs.delete(key); }
  async list<T>(prefix: string): Promise<T[]> {
    const out: { key: string; value: T }[] = [];
    let cursor: string | undefined;
    do {
      let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) q = q.cursor(cursor);
      const page = await q.getMany<T>();
      out.push(...page.results);
      cursor = page.nextCursor;
    } while (cursor);
    return out.sort((a, b) => a.key.localeCompare(b.key)).map((r) => r.value);
  }
}

export const randomIds = {
  next(prefix: string) {
    return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  },
};
