import Resolver from '@forge/resolver';
import { FACTOR_SET_VERSION, FACTOR_SOURCES, FACTORS } from '../domain/factors';
import { TEMPLATES } from '../domain/templates';
import { UNITS } from '../domain/units';
import type { Evidence } from '../domain/types';
import { contextFor, guarded } from './context';
import { projects } from './jira';

const resolver = new Resolver();

type Req = { payload: Record<string, unknown>; context: { accountId?: string; extension?: { issue?: { key?: string }; project?: { key?: string } } } };

function define<T>(name: string, fn: (p: Record<string, unknown>, c: Awaited<ReturnType<typeof contextFor>>, req: Req) => Promise<T>) {
  resolver.define(name, async (req: Req) =>
    guarded(async () => {
      if (!req.context.accountId) throw new Error('No signed-in user.');
      return fn(req.payload ?? {}, await contextFor(req.context.accountId), req);
    }),
  );
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.replace(/,/g, '')) : Number.NaN);

define('bootstrap', async (_p, { service, actor }) => {
  const [closes, projectList] = await Promise.all([service.listCloses(), projects().catch(() => [])]);
  return {
    me: actor,
    closes: closes.map((c) => ({ ...c, isLead: c.leadAccountId === actor.accountId })),
    projects: projectList,
    templates: TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description, lines: t.lines.length })),
    factorSet: { version: FACTOR_SET_VERSION, sources: FACTOR_SOURCES, factors: FACTORS },
    units: UNITS,
  };
});

define('closes', async (_p, { service }) => (await service.listCloses()).map((c) => ({ id: c.id, name: c.name, organisation: c.organisation, sample: c.sample })));

define('teams', async (_p, { service }) => service.discoverTeams());

define('getClose', async (p, { service, actor }) => {
  const v = await service.getClose(str(p.closeId));
  return { ...v, isLead: v.close.leadAccountId === actor.accountId };
});

define('startClose', async (p, { service, actor }) =>
  service.startClose(
    {
      name: str(p.name),
      periodStart: str(p.periodStart),
      periodEnd: str(p.periodEnd),
      dueDate: str(p.dueDate),
      templateId: str(p.templateId) || 'ghg-s12-travel',
      projectKey: str(p.projectKey) || undefined,
      routing: (p.routing as Record<string, string>) ?? undefined,
      lastYear: (p.lastYear as Record<string, number>) ?? undefined,
    },
    actor,
  ),
);

define('startSample', async (p, { service, actor }) => service.startSample(actor, str(p.projectKey) || undefined));
define('syncWorkItems', async (p, { service }) => service.syncWorkItems(str(p.closeId), 6));
define('removeSample', async (p, { service, actor }) => service.removeClose(str(p.closeId), actor, { sampleOnly: true }));
define('route', async (p, { service, actor }) => service.route(str(p.figureId), str(p.teamId), actor));
define('accept', async (p, { service, actor }) => service.accept(str(p.figureId), actor));
define('sendBack', async (p, { service, actor }) => service.sendBack(str(p.figureId), str(p.note), actor));
define('report', async (p, { service }) => service.report(str(p.closeId)));
define('log', async (p, { service }) => service.log(str(p.figureId)));
define('feedback', async (_p, { service }) => service.listFeedback());

// ---- issue panel ----
define('panel', async (p, { service, actor }, req) => {
  const key = req.context.extension?.issue?.key ?? str(p.issueKey);
  const fig = key ? await service.figureByIssue(key) : null;
  if (!fig) return { figure: null };
  const view = await service.getClose(fig.closeId);
  return {
    figure: view.figures.find((f) => f.id === fig.id),
    close: view.close,
    log: await service.log(fig.id),
    explain: await service.explainFigure(fig.id),
    isLead: view.close.leadAccountId === actor.accountId,
    isOwner: !fig.ownerAccountId || fig.ownerAccountId === actor.accountId || fig.sample || view.close.leadAccountId === actor.accountId,
    me: actor,
  };
});

define('submit', async (p, { service, actor }) =>
  service.submit(str(p.figureId), { value: num(p.value), unit: str(p.unit), evidence: (p.evidence as Evidence[]) ?? [], note: str(p.note) }, actor),
);
define('explain', async (p, { service, actor }) => service.explain(str(p.figureId), str(p.code), str(p.reason), actor));
define('decide', async (p, { service, actor }) => service.decide(str(p.figureId), str(p.proposalId), p.approve === true, actor));
define('propose', async (p, { service, actor }) => service.propose(str(p.figureId), { value: num(p.value), unit: str(p.unit), note: str(p.note) }, 'lead', actor));

export const handler = resolver.getDefinitions();
