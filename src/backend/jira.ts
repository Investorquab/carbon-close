import api, { route, type APIResponse } from '@forge/api';
import type { JiraPort, WorkItemInput } from '../domain/ports';

const adf = (text: string) => ({
  type: 'doc',
  version: 1,
  content: text.split('\n\n').map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p }] })),
});

async function ok(res: APIResponse, what: string) {
  if (!res.ok) throw new Error(`Jira could not ${what} (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return res;
}

/** Jira Cloud REST v3, called as the signed-in user so Jira permissions apply. */
export class ForgeJira implements JiraPort {
  private issueTypeId = new Map<string, string>();
  constructor(private as: 'user' | 'app' = 'user') {}
  private get api() { return this.as === 'app' ? api.asApp() : api.asUser(); }

  private async typeFor(projectKey: string): Promise<string> {
    const hit = this.issueTypeId.get(projectKey);
    if (hit) return hit;
    const res = await ok(await this.api.requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`), `read the work types of ${projectKey}`);
    const body = (await res.json()) as { issueTypes?: { id: string; name: string; subtask: boolean }[]; values?: { id: string; name: string; subtask: boolean }[] };
    const types = (body.issueTypes ?? body.values ?? []).filter((t) => !t.subtask);
    const pick = types.find((t) => /^task$/i.test(t.name)) ?? types[0];
    if (!pick) throw new Error(`Project ${projectKey} has no work type you can create.`);
    this.issueTypeId.set(projectKey, pick.id);
    return pick.id;
  }

  async createWorkItem(i: WorkItemInput) {
    const fields: Record<string, unknown> = {
      project: { key: i.projectKey },
      issuetype: { id: await this.typeFor(i.projectKey) },
      summary: i.summary.slice(0, 250),
      description: adf(i.description),
      labels: i.labels,
    };
    if (i.assigneeAccountId) fields.assignee = { accountId: i.assigneeAccountId };
    let res = await this.api.requestJira(route`/rest/api/3/issue`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
    if (!res.ok && i.assigneeAccountId) {
      // The routed person may not be assignable in this project: create unassigned and say so on the board.
      delete fields.assignee;
      res = await this.api.requestJira(route`/rest/api/3/issue`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
    }
    await ok(res, 'create the work item');
    return { key: ((await res.json()) as { key: string }).key };
  }

  async assign(issueKey: string, accountId: string | null) {
    await this.api.requestJira(route`/rest/api/3/issue/${issueKey}/assignee`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accountId }) });
  }

  async comment(issueKey: string, text: string) {
    await ok(await this.api.requestJira(route`/rest/api/3/issue/${issueKey}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: adf(text) }) }), 'comment');
  }

  async markDone(issueKey: string) {
    const res = await ok(await this.api.requestJira(route`/rest/api/3/issue/${issueKey}/transitions`), 'read transitions');
    const { transitions } = (await res.json()) as { transitions: { id: string; to: { statusCategory: { key: string } } }[] };
    const done = transitions.find((t) => t.to.statusCategory.key === 'done');
    if (done) await this.api.requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transition: { id: done.id } }) });
  }

  async deleteWorkItem(issueKey: string) {
    await this.api.requestJira(route`/rest/api/3/issue/${issueKey}`, { method: 'DELETE' });
  }
}

export async function me(): Promise<{ accountId: string; name: string }> {
  const res = await ok(await api.asUser().requestJira(route`/rest/api/3/myself`), 'read your profile');
  const b = (await res.json()) as { accountId: string; displayName: string };
  return { accountId: b.accountId, name: b.displayName };
}

export async function projects(): Promise<{ key: string; name: string }[]> {
  const res = await ok(await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=50&action=create`), 'list projects');
  const b = (await res.json()) as { values: { key: string; name: string; projectTypeKey?: string }[] };
  // Software and business spaces first: service desks add request types that get in the way.
  const rank = (t?: string) => (t === 'software' ? 0 : t === 'business' ? 1 : 2);
  return b.values
    .map((p) => ({ key: p.key, name: p.name, type: p.projectTypeKey }))
    .sort((a, b) => rank(a.type) - rank(b.type) || a.name.localeCompare(b.name));
}
