import { invoke } from '@forge/bridge';

export async function call<T>(name: string, payload: Record<string, unknown> = {}): Promise<T> {
  const r = (await invoke(name, payload)) as { ok: true; data: T } | { ok: false; error: string } | undefined;
  if (!r) throw new Error('No answer from Carbon Close. Reload the page.');
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
