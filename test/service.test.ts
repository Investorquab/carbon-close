import { beforeEach, describe, expect, it } from 'vitest';
import { CloseService, UserError } from '../src/domain/service';
import { CounterIds, MemoryStore, type JiraPort, type Team, type TeamsPort, type WorkItemInput } from '../src/domain/ports';

const teams: Team[] = [
  { id: 't-work', name: 'Workplace & Facilities', members: [{ accountId: 'u-ada', name: 'Ada Okafor' }] },
  { id: 't-ops', name: 'Operations', members: [{ accountId: 'u-tunde', name: 'Tunde Bello' }] },
  { id: 't-fin', name: 'Finance', members: [{ accountId: 'u-ngozi', name: 'Ngozi Eze' }] },
];
const teamsPort: TeamsPort = { discover: async () => ({ teams, source: 'teamwork-graph', note: '' }) };

class FakeJira implements JiraPort {
  created: WorkItemInput[] = []; comments: string[] = []; done: string[] = []; deleted: string[] = []; assigned: [string, string | null][] = [];
  async createWorkItem(i: WorkItemInput) { this.created.push(i); return { key: `CC-${this.created.length}` }; }
  async assign(k: string, a: string | null) { this.assigned.push([k, a]); }
  async comment(_k: string, body: string) { this.comments.push(body); }
  async markDone(k: string) { this.done.push(k); }
  async deleteWorkItem(k: string) { this.deleted.push(k); }
}

const lead = { accountId: 'u-lead', name: 'Lead' };
const now = new Date('2026-12-19T12:00:00Z');
let svc: CloseService, jira: FakeJira, store: MemoryStore;

beforeEach(() => {
  store = new MemoryStore();
  jira = new FakeJira();
  svc = new CloseService(store, teamsPort, jira, { now: () => now }, new CounterIds());
});

async function syncAll(closeId: string) {
  let r; do { r = await svc.syncWorkItems(closeId, 6); } while (r.remaining > 0);
  return svc.getClose(closeId);
}

async function start() {
  const v = await svc.startClose({ name: 'FY2026', periodStart: '2026-01-01', periodEnd: '2026-12-31', dueDate: '2027-01-31', templateId: 'ghg-s12-travel', projectKey: 'CC', lastYear: { 'diesel-hq': 21_900 } }, lead);
  return syncAll(v.close.id);
}

describe('CloseService', () => {
  it('starts a close with one routed work item per figure', async () => {
    const v = await start();
    expect(v.figures).toHaveLength(15);
    expect(jira.created).toHaveLength(15);
    expect(v.figures.every((f) => f.issueKey && f.status === 'requested')).toBe(true);
    expect(v.figures.filter((f) => f.teamId).length).toBeGreaterThan(10);
  });

  it('flags an outlier, needs a reason, then the lead accepts', async () => {
    const v = await start();
    const d = v.figures.find((f) => f.label.toLowerCase().includes('diesel') && f.lastYearBaseValue === 21_900)!;
    const owner = { accountId: d.ownerAccountId!, name: d.ownerName! };
    const s = await svc.submit(d.id, { value: 96_400, unit: 'litres', evidence: [{ name: 'inv.pdf' }] }, owner);
    expect(s.status).toBe('flagged');
    await expect(svc.accept(d.id, lead)).rejects.toThrow(UserError);
    await svc.explain(d.id, 'outlier', 'New generator ran through the grid outage in Q2.', owner);
    const a = await svc.accept(d.id, lead);
    expect(a.status).toBe('accepted');
    expect(jira.done).toContain(d.issueKey);
    const r = await svc.report(v.close.id);
    expect(r.rows[0]!.explanations[0]).toContain('generator');
    expect(r.totals.accepted[1]).toBeCloseTo(96_400 * 2.66155 / 1000, 3);
  });

  it('refuses the wrong unit with a plain message', async () => {
    const v = await start();
    await expect(svc.submit(v.figures[0]!.id, { value: 5, unit: 'kg', evidence: [] }, lead)).rejects.toThrow(/measured in/);
  });

  it('agent suggestions change nothing until the owner approves', async () => {
    const v = await start();
    const f = v.figures[0]!;
    const owner = { accountId: f.ownerAccountId!, name: f.ownerName! };
    await svc.submit(f.id, { value: 412_880, unit: 'MWh', evidence: [{ name: 'bill.pdf' }] }, owner);
    const p = await svc.propose(f.id, { value: 412_880, unit: 'kWh', note: 'Looks like kWh were typed as MWh' }, 'agent', lead);
    expect((await svc.getFigure(f.id)).enteredUnit).toBe('MWh');
    await expect(svc.decide(f.id, p.id, true, lead)).rejects.toThrow(/Only the owner/);
    const after = await svc.decide(f.id, p.id, true, owner);
    expect(after.enteredUnit).toBe('kWh');
    expect(after.baseValue).toBe(412_880);
    const types = (await svc.log(f.id)).map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining(['proposed', 'proposal-approved', 'corrected']));
  });

  it('sample year plays out with the planted outlier and can be removed', async () => {
    const v = await syncAll((await svc.startSample(lead, 'CC')).close.id);
    expect(v.close.sample).toBe(true);
    expect(jira.done).toHaveLength(9);
    expect(v.totals.counts.accepted).toBe(9);
    expect(v.totals.counts.submitted).toBe(2);
    expect(v.totals.counts.flagged).toBe(1);
    expect(v.totals.counts.requested).toBe(3);
    expect(v.totals.counts.late).toBe(3);
    const missing = await svc.missing(v.close.id, 3);
    expect(missing.length).toBeGreaterThan(0);
    const first = await svc.removeClose(v.close.id, lead, { sampleOnly: true });
    expect(first).toEqual({ removed: 8, remaining: 7 });
    expect(await svc.removeClose(v.close.id, lead, { sampleOnly: true })).toEqual({ removed: 7, remaining: 0 });
    expect(jira.deleted).toHaveLength(15);
    expect(await store.list('')).toEqual([]);
  });

  it('wrong-answer feedback becomes a Jira task', async () => {
    const fb = await svc.recordFeedback({ question: 'q', answer: 'a', verdict: 'wrong', projectKey: 'CC' }, lead);
    expect(fb.issueKey).toBe('CC-1');
  });
});

describe('issue lookup', () => {
  it('finds the figure behind a work item', async () => {
    const v = await start();
    const f = v.figures[3]!;
    expect((await svc.figureByIssue(f.issueKey!))!.id).toBe(f.id);
    expect(await svc.figureByIssue('NOPE-1')).toBeNull();
  });
});

describe('lead rules', () => {
  it('only the lead accepts', async () => {
    const v = await start();
    const f = v.figures[1]!;
    const owner = { accountId: f.ownerAccountId!, name: f.ownerName! };
    await svc.submit(f.id, { value: 90_000, unit: 'kWh', evidence: [{ name: 'b.pdf' }] }, owner);
    await expect(svc.accept(f.id, owner)).rejects.toThrow(/Only the close lead/);
    expect((await svc.accept(f.id, lead)).status).toBe('accepted');
  });
});

describe('reminders', () => {
  it('reminds late figures once a week, never on sample closes', async () => {
    const v = await svc.startClose({ name: 'FY2026', periodStart: '2026-01-01', periodEnd: '2026-12-31', dueDate: '2026-12-15', templateId: 'ghg-s12-travel', projectKey: 'CC' }, lead);
    await syncAll(v.close.id);
    expect(await svc.remind(v.close.id)).toBe(15);
    expect(await svc.remind(v.close.id)).toBe(0);
    expect(jira.comments.filter((c) => c.includes('late'))).toHaveLength(15);
    const s = await svc.startSample(lead, 'CC');
    expect(await svc.remind(s.close.id)).toBe(0);
  });
});

describe('work item sync', () => {
  it('creates work items in small batches and records failures without stopping', async () => {
    const v = await svc.startClose({ name: 'FY2026', periodStart: '2026-01-01', periodEnd: '2026-12-31', dueDate: '2027-01-31', templateId: 'ghg-s12-travel', projectKey: 'CC' }, lead);
    expect(jira.created).toHaveLength(0);
    const first = await svc.syncWorkItems(v.close.id, 6);
    expect(first).toMatchObject({ created: 6, remaining: 9, total: 15 });
    let calls = 0;
    jira.createWorkItem = async () => { if (++calls === 2) throw new Error('Jira could not create the work item (400)'); return { key: `CC-x${calls}` }; };
    const second = await svc.syncWorkItems(v.close.id, 6);
    expect(second.errors).toHaveLength(1);
    const last = await svc.syncWorkItems(v.close.id, 6);
    expect(last.remaining).toBe(0);
    expect((await svc.getClose(v.close.id)).figures.filter((f) => f.syncError)).toHaveLength(1);
  });
});

describe('routing fallback', () => {
  it('routes every line even when no team name matches', async () => {
    const odd: Team[] = [
      { id: 'a', name: 'Platform', members: [{ accountId: 'u1', name: 'One' }], mine: true },
      { id: 'b', name: 'Design', members: [{ accountId: 'u2', name: 'Two' }] },
    ];
    const s2 = new CloseService(new MemoryStore(), { discover: async () => ({ teams: odd, source: 'teamwork-graph' }) }, null, { now: () => now }, new CounterIds());
    const v = await s2.startClose({ name: 'FY', periodStart: '2026-01-01', periodEnd: '2026-12-31', dueDate: '2027-01-31', templateId: 'ghg-s12-travel' }, lead);
    expect(v.figures.every((f) => f.teamId)).toBe(true);
    expect(new Set(v.figures.map((f) => f.teamId)).size).toBe(2);
    expect(v.figures.find((f) => f.label === 'Grid electricity')!.teamId).toBe('a');
  });
});

describe('who can answer', () => {
  it('refuses someone who is neither the owner nor the lead', async () => {
    const v = await start();
    const f = v.figures.find((x) => x.ownerAccountId)!;
    const stranger = { accountId: 'u-x', name: 'Stranger' };
    await expect(svc.submit(f.id, { value: 1, unit: f.requestedUnit, evidence: [{ name: 'a' }] }, stranger)).rejects.toThrow(/Only .* or the close lead/);
    expect((await svc.submit(f.id, { value: 1, unit: f.requestedUnit, evidence: [{ name: 'a' }] }, lead)).submittedBy).toBe('Lead');
  });
});
