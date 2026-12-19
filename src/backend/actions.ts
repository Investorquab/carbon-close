import type { Close } from '../domain/types';
import type { CloseService } from '../domain/service';
import { round } from '../domain/calc';
import { contextFor, guarded } from './context';

interface ActionContext { accountId?: string; principal?: { accountId?: string } }
interface ActionPayload { [k: string]: unknown; context?: { jira?: { issueKey?: string | number } } }

const accountOf = (c: ActionContext) => c.accountId ?? c.principal?.accountId ?? '';
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

async function pickClose(service: CloseService, name: string): Promise<Close> {
  const closes = await service.listCloses();
  if (!closes.length) throw new Error('There is no close yet. Open Carbon Close in Jira (Apps menu) and start one, or start the sample year.');
  if (!name) return closes.find((c) => !c.sample) ?? closes[0]!;
  const hit = closes.find((c) => c.name.toLowerCase().includes(name.toLowerCase()));
  if (!hit) throw new Error(`No close is called "${name}". Closes: ${closes.map((c) => c.name).join(', ')}.`);
  return hit;
}

async function figureFor(service: CloseService, payload: ActionPayload) {
  const key = str(payload.issueKey) || str(payload.context?.jira?.issueKey);
  if (!key) throw new Error('Tell me which work item, for example CC-12.');
  const fig = await service.figureByIssue(key.toUpperCase());
  if (!fig) throw new Error(`${key} is not a Carbon Close figure.`);
  return fig;
}

function wrap(fn: (p: ActionPayload, service: CloseService, actor: { accountId: string; name: string }) => Promise<unknown>) {
  return async (payload: ActionPayload, context: ActionContext) => {
    const r = await guarded(async () => {
      const { service, actor } = await contextFor(accountOf(context));
      return fn(payload, service, actor);
    });
    // Rovo reads the text; return a plain JSON string either way.
    return JSON.stringify(r.ok ? r.data : { error: r.error });
  };
}

export const closeStatus = wrap(async (p, service) => {
  const close = await pickClose(service, str(p.closeName));
  const { totals: t } = await service.getClose(close.id);
  return {
    close: close.name,
    sample: close.sample,
    period: `${close.periodStart} to ${close.periodEnd}`,
    due: close.dueDate,
    acceptedTonnesCO2e: { scope1: round(t.accepted[1], 1), scope2: round(t.accepted[2], 1), scope3BusinessTravel: round(t.accepted[3], 1) },
    pendingTonnesCO2e: round(t.pending, 1),
    figures: t.counts,
    factorSet: close.factorSetVersion,
  };
});

export const listMissing = wrap(async (p, service) => {
  const close = await pickClose(service, str(p.closeName));
  const scope = Number(p.scope);
  return { close: close.name, missing: await service.missing(close.id, scope === 1 || scope === 2 || scope === 3 ? scope : undefined) };
});

export const explainFigure = wrap(async (p, service) => service.explainFigure((await figureFor(service, p)).id));

export const suggestCorrection = wrap(async (p, service, actor) => {
  const fig = await figureFor(service, p);
  const value = Number(str(p.value).replace(/,/g, ''));
  const prop = await service.propose(fig.id, { value, unit: str(p.unit), note: str(p.reason) }, 'agent', actor);
  return {
    suggested: `${prop.value} ${prop.unit}`,
    state: 'waiting for the owner',
    message: `Nothing has changed yet. ${fig.ownerName ?? 'The owner'} will see this suggestion on ${fig.issueKey} and can approve or decline it. Every step is logged.`,
  };
});

export const reportWrongAnswer = wrap(async (p, service, actor) => {
  const closes = await service.listCloses();
  const fb = await service.recordFeedback(
    { question: str(p.question), answer: str(p.answer), verdict: 'wrong', comment: str(p.comment), projectKey: closes.find((c) => c.projectKey)?.projectKey },
    actor,
  );
  return { recorded: true, workItem: fb.issueKey ?? null };
});
