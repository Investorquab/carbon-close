// Local preview only (MOCK_BRIDGE=1): runs the real CloseService in the browser with fake teams and Jira.
import { CloseService } from '../../../../src/domain/service';
import { CounterIds, MemoryStore, type JiraPort, type Team } from '../../../../src/domain/ports';
import { FACTOR_SET_VERSION, FACTOR_SOURCES, FACTORS } from '../../../../src/domain/factors';
import { TEMPLATES } from '../../../../src/domain/templates';

const teams: Team[] = [
  { id: 't1', name: 'Workplace & Facilities', members: [{ accountId: 'u-ada', name: 'Ada Okafor' }] },
  { id: 't2', name: 'Operations & Logistics', members: [{ accountId: 'u-tunde', name: 'Tunde Bello' }] },
  { id: 't3', name: 'Finance', members: [{ accountId: 'u-ngozi', name: 'Ngozi Eze' }] },
];
let n = 0;
const jira: JiraPort = {
  createWorkItem: async () => ({ key: `CC-${++n}` }), assign: async () => {}, comment: async () => {}, markDone: async () => {}, deleteWorkItem: async () => {},
};
const store = new MemoryStore();
const svc = new CloseService(store, { discover: async () => ({ teams, source: 'teamwork-graph' }) }, jira, { now: () => new Date() }, new CounterIds());
const params = new URLSearchParams(location.search);
const me = { accountId: params.get('as') ?? 'u-lead', name: params.get('as') === 'u-ada' ? 'Ada Okafor' : 'Bisi Adeyemi' };
const lead = { accountId: 'u-lead', name: 'Bisi Adeyemi' };
const ready = params.get('empty') ? Promise.resolve() : svc.startSample(lead, 'CC').then(() => undefined);

const handlers: Record<string, (p: any) => Promise<unknown>> = {
  bootstrap: async () => ({ me, closes: (await svc.listCloses()).map((c) => ({ ...c, isLead: c.leadAccountId === me.accountId })), projects: [{ key: 'CC', name: 'Carbon Close' }], templates: TEMPLATES, factorSet: { version: FACTOR_SET_VERSION, sources: FACTOR_SOURCES, factors: FACTORS } }),
  closes: async () => svc.listCloses(),
  getClose: async (p) => ({ ...(await svc.getClose(p.closeId)), isLead: (await svc.isLead(p.closeId, me.accountId)) }),
  startSample: async (p) => svc.startSample(me, p.projectKey),
  startClose: async (p) => svc.startClose(p, me),
  removeSample: async (p) => svc.removeClose(p.closeId, me, { sampleOnly: true }),
  syncWorkItems: async (p) => svc.syncWorkItems(p.closeId),
  accept: async (p) => svc.accept(p.figureId, me),
  sendBack: async (p) => svc.sendBack(p.figureId, p.note, me),
  report: async (p) => svc.report(p.closeId),
  log: async (p) => svc.log(p.figureId),
  panel: async () => {
    const f = await svc.figureByIssue(params.get('issue') ?? 'CC-4');
    if (!f) return { figure: null };
    const v = await svc.getClose(f.closeId);
    return { figure: v.figures.find((x) => x.id === f.id), close: v.close, log: await svc.log(f.id), explain: await svc.explainFigure(f.id), isLead: true, isOwner: true, me };
  },
  submit: async (p) => svc.submit(p.figureId, { value: Number(p.value), unit: p.unit, evidence: p.evidence }, me),
  explain: async (p) => svc.explain(p.figureId, p.code, p.reason, me),
  decide: async (p) => svc.decide(p.figureId, p.proposalId, p.approve, me),
};

export async function invoke(name: string, payload: Record<string, unknown> = {}) {
  await ready;
  try { return { ok: true, data: await handlers[name]!(payload) }; } catch (e) { return { ok: false, error: (e as Error).message }; }
}
export const view = {
  getContext: async () => ({ moduleKey: params.get('module') ?? 'carbon-close-board' }),
  theme: { enable: async () => { if (params.get('dark')) document.documentElement.dataset.colorMode = 'dark'; } },
};
export const router = { open: async (u: string) => console.log('open', u) };
