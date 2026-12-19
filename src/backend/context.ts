import { CloseService, UserError, type Actor } from '../domain/service';
import { ForgeJira, me } from './jira';
import { KvsStore, randomIds } from './store';
import { TeamworkGraphTeams } from './teams';

export interface Ctx { service: CloseService; actor: Actor; store: KvsStore }

export async function contextFor(accountId: string): Promise<Ctx> {
  const store = new KvsStore();
  const actor = await me().catch(() => ({ accountId, name: 'You' }));
  const service = new CloseService(store, new TeamworkGraphTeams(store, accountId), new ForgeJira(), { now: () => new Date() }, randomIds);
  return { service, actor: { ...actor, accountId }, store };
}

/** Errors a person can act on go back as text; anything else is logged and turned into a plain message. */
export async function guarded<T>(fn: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    console.error(err);
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg.startsWith('Jira could not') ? msg : 'Something went wrong on our side. Try again, and if it keeps happening, check the app logs.' };
  }
}
