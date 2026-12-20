import { checkSubmission, openFlags, percentChange } from './checks';
import { emissionOf, round, totals, type Totals } from './calc';
import { citation, factorById, FACTOR_SET_VERSION, FACTOR_SOURCES } from './factors';
import type { Clock, Ids, JiraPort, Store, Team, TeamsPort } from './ports';
import { SAMPLE_COMPANY, SAMPLE_SITES, SAMPLE_VALUES } from './sample';
import { suggestTeam, templateById } from './templates';
import type { Close, Evidence, Feedback, Figure, LogEvent, Proposal } from './types';
import { normaliseUnit, toBase, unitLabel } from './units';

export class UserError extends Error {
  constructor(message: string) { super(message); this.name = 'UserError'; }
}

export interface Actor { accountId: string; name: string }

export interface StartCloseInput {
  name: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  templateId: string;
  projectKey?: string;
  /** templateLineKey -> team id chosen by the lead; missing lines use the suggestion. */
  routing?: Record<string, string>;
  /** templateLineKey -> last year's value in the requested unit */
  lastYear?: Record<string, number>;
}

export interface CloseView {
  close: Close;
  figures: (Figure & { kgCO2e: number | null; change: number | null })[];
  totals: Totals;
}

export interface ReportRow {
  footnote: number;
  figureId: string;
  issueKey?: string;
  label: string;
  site?: string;
  scope: 1 | 2 | 3;
  value: number;
  unit: string;
  tCO2e: number;
  factor: string;
  factorValue: number;
  citation: string;
  evidence: Evidence[];
  owner?: string;
  team?: string;
  submittedAt?: string;
  acceptedBy?: string;
  acceptedAt?: string;
  explanations: string[];
}

const k = {
  close: (id: string) => `close:${id}`,
  closes: 'close:',
  fig: (closeId: string, id: string) => `fig:${closeId}:${id}`,
  figs: (closeId: string) => `fig:${closeId}:`,
  figIndex: (id: string) => `figidx:${id}`,
  issue: (key: string) => `issue:${key}`,
  log: (figureId: string, at: string, id: string) => `log:${figureId}:${at}:${id}`,
  logs: (figureId: string) => `log:${figureId}:`,
  feedback: (id: string) => `fb:${id}`,
  feedbacks: 'fb:',
};

export class CloseService {
  constructor(
    private store: Store,
    private teams: TeamsPort,
    private jira: JiraPort | null,
    private clock: Clock,
    private ids: Ids,
  ) {}

  // ---------- reading ----------

  async listCloses(): Promise<Close[]> {
    const all = await this.store.list<Close>(k.closes);
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getClose(closeId: string): Promise<CloseView> {
    const close = await this.store.get<Close>(k.close(closeId));
    if (!close) throw new UserError('That close no longer exists.');
    const figs = await this.store.list<Figure>(k.figs(closeId));
    const figures = figs.map((f) => ({
      ...f,
      kgCO2e: emissionOf(f)?.kgCO2e ?? null,
      change: f.baseValue !== undefined && f.lastYearBaseValue !== undefined ? percentChange(f.baseValue, f.lastYearBaseValue) : null,
    }));
    return { close, figures, totals: totals(figs, close.dueDate, this.clock.now()) };
  }

  async getFigure(figureId: string): Promise<Figure> {
    const closeId = await this.store.get<string>(k.figIndex(figureId));
    const f = closeId ? await this.store.get<Figure>(k.fig(closeId, figureId)) : undefined;
    if (!f) throw new UserError('That figure no longer exists.');
    return f;
  }

  async figureByIssue(issueKey: string): Promise<Figure | null> {
    const id = await this.store.get<string>(k.issue(issueKey));
    if (!id) return null;
    return this.getFigure(id).catch(() => null);
  }

  async log(figureId: string): Promise<LogEvent[]> {
    return this.store.list<LogEvent>(k.logs(figureId));
  }

  // ---------- starting a close ----------

  async discoverTeams() { return this.teams.discover(); }

  async startClose(input: StartCloseInput, actor: Actor, opts: { sample?: boolean } = {}): Promise<CloseView> {
    if (!input.name.trim()) throw new UserError('Give the close a name, for example FY2026.');
    if (!(input.periodStart < input.periodEnd)) throw new UserError('The period must end after it starts.');
    const template = templateById(input.templateId);
    const { teams } = await this.teams.discover();
    const now = this.clock.now().toISOString();
    const close: Close = {
      id: this.ids.next('c'),
      name: input.name.trim(),
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      dueDate: input.dueDate,
      templateId: template.id,
      projectKey: input.projectKey,
      factorSetVersion: FACTOR_SET_VERSION,
      createdBy: actor.name,
      leadAccountId: actor.accountId,
      createdAt: now,
      sample: !!opts.sample,
      organisation: opts.sample ? SAMPLE_COMPANY : undefined,
    };
    await this.store.set(k.close(close.id), close);

    // Lines whose owner can't be guessed from team names go to teams with people in them,
    // your own teams first, one team per kind of figure (workplace, operations, finance).
    const pool = [...teams.filter((t) => t.mine && t.members.length), ...teams.filter((t) => !t.mine && t.members.length)];
    const fallback = new Map<string, Team>();
    const fallbackFor = (line: { ownerHints: string[] }) => {
      const group = line.ownerHints[0] ?? '';
      if (!fallback.has(group) && pool.length) fallback.set(group, pool[fallback.size % pool.length]!);
      return fallback.get(group) ?? null;
    };
    for (const line of template.lines) {
      const chosenId = input.routing?.[line.key];
      const suggested = suggestTeam(line, teams);
      const team: Team | null = (chosenId ? teams.find((t) => t.id === chosenId) : undefined) ?? suggested ?? fallbackFor(line);
      const owner = team?.members[0];
      const factor = factorById(line.factorId);
      const site = opts.sample && line.site ? SAMPLE_SITES[line.site] ?? line.site : line.site;
      const lastYearRaw = opts.sample ? SAMPLE_VALUES[line.key]?.lastYear : input.lastYear?.[line.key];
      const ly = lastYearRaw !== undefined ? toBase(lastYearRaw, line.requestedUnit, factor.unit) : undefined;
      const fig: Figure = {
        id: this.ids.next('f'),
        closeId: close.id,
        label: line.label,
        site,
        factorId: line.factorId,
        requestedUnit: line.requestedUnit,
        teamId: team?.id,
        teamName: team?.name,
        ownerAccountId: owner?.accountId,
        ownerName: owner?.name,
        status: 'requested',
        lastYearBaseValue: ly && ly.ok ? ly.value : undefined,
        evidence: [],
        flags: [],
        proposals: [],
        sample: !!opts.sample,
      };
      await this.saveFigure(fig);
      await this.addLog(fig, actor, 'requested', `Requested ${unitLabel(line.requestedUnit)} for ${close.periodStart} to ${close.periodEnd}.`);
      if (team) await this.addLog(fig, actor, 'routed', `Routed to ${team.name}${chosenId ? '' : suggested ? ' (matched from the team name in Teamwork Graph)' : ' (no team name matched; your own team in Teamwork Graph until you reroute it)'}.`);
    }
    return this.getClose(close.id);
  }

  /** Starts the fictional sample year and plays the owners' answers, so a judge sees a close in progress. */
  async startSample(actor: Actor, projectKey?: string): Promise<CloseView> {
    const now = this.clock.now();
    const year = now.getUTCFullYear();
    const due = new Date(now.getTime() - 3 * 86_400_000).toISOString().slice(0, 10);
    const view = await this.startClose(
      { name: `FY${year} (sample)`, periodStart: `${year}-01-01`, periodEnd: `${year}-12-31`, dueDate: due, templateId: 'ghg-s12-travel', projectKey },
      actor,
      { sample: true },
    );
    const template = templateById('ghg-s12-travel');
    for (const line of template.lines) {
      const s = SAMPLE_VALUES[line.key];
      const fig = view.figures.find((f) => f.label === line.label && (f.site === (SAMPLE_SITES[line.site ?? ''] ?? line.site)));
      if (!s || !fig || s.value === undefined || !s.unit) continue;
      const owner: Actor = { accountId: fig.ownerAccountId ?? 'sample-owner', name: fig.ownerName ?? 'Sample owner' };
      await this.submit(fig.id, { value: s.value, unit: s.unit, evidence: s.evidence ? [{ name: s.evidence }] : [] }, owner);
      if (s.accepted) await this.accept(fig.id, actor);
    }
    return this.getClose(view.close.id);
  }

  /**
   * Creates the Jira work items for figures that don't have one yet, a few at a time,
   * so each call stays well inside Forge's 25-second limit. The page calls it until nothing remains.
   */
  async syncWorkItems(closeId: string, max = 6): Promise<{ created: number; remaining: number; total: number; errors: string[] }> {
    const close = await this.store.get<Close>(k.close(closeId));
    if (!close) throw new UserError('That close no longer exists.');
    const figs = await this.store.list<Figure>(k.figs(closeId));
    if (!this.jira || !close.projectKey) return { created: 0, remaining: 0, total: figs.length, errors: [] };
    const jira = this.jira;
    const todo = figs.filter((f) => !f.issueKey && !f.syncError);
    const batch = todo.slice(0, max);
    const errors: string[] = [];
    let created = 0;
    for (let i = 0; i < batch.length; i += 3) {
      await Promise.all(batch.slice(i, i + 3).map(async (fig) => {
        try {
          const { key } = await jira.createWorkItem({
            projectKey: close.projectKey!,
            summary: `${close.name}: ${fig.label}${fig.site ? `, ${fig.site}` : ''}`,
            description: requestText(close, fig),
            assigneeAccountId: fig.ownerAccountId,
            labels: ['carbon-close', ...(close.sample ? ['carbon-close-sample'] : [])],
          });
          fig.issueKey = key;
          created++;
          if (fig.status === 'accepted') await jira.markDone(key).catch(() => undefined);
        } catch (err) {
          fig.syncError = err instanceof Error ? err.message.slice(0, 300) : 'Could not create the work item.';
          errors.push(`${fig.label}${fig.site ? `, ${fig.site}` : ''}: ${fig.syncError}`);
        }
        await this.saveFigure(fig);
      }));
    }
    return { created, remaining: todo.length - batch.length, total: figs.length, errors };
  }

  /** Removes a close a few figures at a time (and their sample work items); call until remaining is 0. */
  async removeClose(closeId: string, actor: Actor, opts: { sampleOnly?: boolean; max?: number } = {}): Promise<{ removed: number; remaining: number }> {
    const close = await this.store.get<Close>(k.close(closeId));
    if (!close) return { removed: 0, remaining: 0 };
    if (opts.sampleOnly && !close.sample) throw new UserError('Only sample closes can be removed here.');
    if (close.leadAccountId !== actor.accountId) throw new UserError(`Only the close lead (${close.createdBy}) can remove this close.`);
    const figs = await this.store.list<Figure>(k.figs(closeId));
    const batch = figs.slice(0, opts.max ?? 8);
    for (let i = 0; i < batch.length; i += 4) {
      await Promise.all(batch.slice(i, i + 4).map(async (f) => {
        if (this.jira && f.issueKey && f.sample) await this.jira.deleteWorkItem(f.issueKey).catch(() => undefined);
        await Promise.all((await this.log(f.id)).map((e) => this.store.delete(k.log(f.id, e.at, e.id))));
        await this.store.delete(k.fig(closeId, f.id));
        await this.store.delete(k.figIndex(f.id));
        if (f.issueKey) await this.store.delete(k.issue(f.issueKey));
      }));
    }
    const remaining = figs.length - batch.length;
    if (remaining === 0) await this.store.delete(k.close(closeId));
    return { removed: batch.length, remaining };
  }

  // ---------- routing ----------

  async route(figureId: string, teamId: string, actor: Actor): Promise<Figure> {
    const fig = await this.getFigure(figureId);
    const { teams } = await this.teams.discover();
    const team = teams.find((t) => t.id === teamId);
    if (!team) throw new UserError('That team is not visible to you.');
    fig.teamId = team.id;
    fig.teamName = team.name;
    fig.ownerAccountId = team.members[0]?.accountId;
    fig.ownerName = team.members[0]?.name;
    if (this.jira && fig.issueKey) await this.jira.assign(fig.issueKey, fig.ownerAccountId ?? null);
    await this.saveFigure(fig);
    await this.addLog(fig, actor, 'routed', `Routed to ${team.name} by ${actor.name}.`);
    return fig;
  }

  // ---------- the owner's answer ----------

  async submit(figureId: string, input: { value: number; unit: string; evidence: Evidence[]; note?: string }, actor: Actor): Promise<Figure> {
    const fig = await this.getFigure(figureId);
    await this.requireOwnerOrLead(fig, actor);
    if (fig.status === 'accepted') throw new UserError('This figure is already accepted. Ask the lead to send it back first.');
    const factor = factorById(fig.factorId);
    const conv = toBase(input.value, input.unit, factor.unit);
    if (!conv.ok) throw new UserError(conversionMessage(conv.reason, input.unit, factor.unit));
    const previous = fig.baseValue;
    fig.value = input.value;
    fig.enteredUnit = conv.unit;
    fig.baseValue = conv.value;
    fig.evidence = cleanEvidence(input.evidence);
    fig.note = input.note?.trim() || undefined;
    fig.submittedBy = actor.name;
    fig.submittedAt = this.clock.now().toISOString();
    fig.flags = checkSubmission(fig);
    fig.status = fig.flags.length ? 'flagged' : 'submitted';
    await this.saveFigure(fig);
    await this.addLog(fig, actor, previous === undefined ? 'submitted' : 'corrected', `${fmt(input.value)} ${conv.unit}${fig.evidence.length ? ` with ${fig.evidence.length} evidence file(s)` : ''}.`);
    if (fig.status === 'flagged') await this.addLog(fig, actor, 'flagged', fig.flags.map((x) => x.message).join(' '));
    if (this.jira && fig.issueKey) await this.jira.comment(fig.issueKey, `Carbon Close: ${actor.name} submitted ${fmt(input.value)} ${conv.unit}. ${fig.status === 'flagged' ? 'Flagged: ' + fig.flags.map((x) => x.message).join(' ') : 'Waiting for the lead to accept.'}`).catch(() => undefined);
    return fig;
  }

  async explain(figureId: string, code: string, reason: string, actor: Actor): Promise<Figure> {
    const fig = await this.getFigure(figureId);
    await this.requireOwnerOrLead(fig, actor);
    const flag = fig.flags.find((f) => f.code === code && !f.reason);
    if (!flag) throw new UserError('That flag is already answered.');
    if (reason.trim().length < 10) throw new UserError('Say a little more: the auditor will read this reason.');
    if (code === 'no-evidence') throw new UserError('Missing evidence needs a file, not a reason. Attach one and submit again.');
    flag.reason = reason.trim();
    if (openFlags(fig).length === 0) fig.status = 'submitted';
    await this.saveFigure(fig);
    await this.addLog(fig, actor, 'explained', `${flag.message.split('.')[0]}: "${flag.reason}"`);
    return fig;
  }

  // ---------- the lead ----------

  async accept(figureId: string, actor: Actor): Promise<Figure> {
    const fig = await this.getFigure(figureId);
    await this.requireLead(fig.closeId, actor);
    if (fig.status === 'accepted') return fig;
    if (fig.status !== 'submitted') throw new UserError(fig.status === 'flagged' ? 'This figure has an open flag. The owner must correct it or give a reason first.' : 'Nothing has been submitted yet.');
    if (fig.proposals.some((p) => p.state === 'open')) throw new UserError('There is an open suggested correction. The owner must approve or decline it first.');
    fig.status = 'accepted';
    fig.acceptedBy = actor.name;
    fig.acceptedAt = this.clock.now().toISOString();
    await this.saveFigure(fig);
    await this.addLog(fig, actor, 'accepted', `Accepted by ${actor.name}.`);
    if (this.jira && fig.issueKey) await this.jira.markDone(fig.issueKey).catch(() => undefined);
    return fig;
  }

  async sendBack(figureId: string, note: string, actor: Actor): Promise<Figure> {
    const fig = await this.getFigure(figureId);
    await this.requireLead(fig.closeId, actor);
    if (!note.trim()) throw new UserError('Tell the owner what to change.');
    fig.status = 'requested';
    fig.acceptedAt = undefined;
    fig.acceptedBy = undefined;
    await this.saveFigure(fig);
    await this.addLog(fig, actor, 'sent-back', note.trim());
    if (this.jira && fig.issueKey) await this.jira.comment(fig.issueKey, `Carbon Close: sent back by ${actor.name}: ${note.trim()}`).catch(() => undefined);
    return fig;
  }

  // ---------- suggested corrections (the agent never writes a figure) ----------

  async propose(figureId: string, input: { value: number; unit: string; note: string }, by: 'agent' | 'lead', actor: Actor): Promise<Proposal> {
    const fig = await this.getFigure(figureId);
    const factor = factorById(fig.factorId);
    const conv = toBase(input.value, input.unit, factor.unit);
    if (!conv.ok) throw new UserError(conversionMessage(conv.reason, input.unit, factor.unit));
    if (!input.note.trim()) throw new UserError('Say why this correction is suggested.');
    const p: Proposal = { id: this.ids.next('p'), by, value: input.value, unit: conv.unit, note: input.note.trim(), createdAt: this.clock.now().toISOString(), state: 'open' };
    fig.proposals.push(p);
    await this.saveFigure(fig);
    await this.addLog(fig, actor, 'proposed', `${by === 'agent' ? 'Rovo agent' : actor.name} suggested ${fmt(p.value)} ${p.unit}: ${p.note}. Waiting for the owner.`);
    return p;
  }

  async decide(figureId: string, proposalId: string, approve: boolean, actor: Actor): Promise<Figure> {
    const fig = await this.getFigure(figureId);
    const p = fig.proposals.find((x) => x.id === proposalId);
    if (!p || p.state !== 'open') throw new UserError('That suggestion is no longer open.');
    if (fig.ownerAccountId && actor.accountId !== fig.ownerAccountId && !fig.sample) {
      throw new UserError(`Only the owner (${fig.ownerName ?? 'the assigned person'}) can approve a change to this figure.`);
    }
    p.state = approve ? 'approved' : 'declined';
    await this.saveFigure(fig);
    await this.addLog(fig, actor, approve ? 'proposal-approved' : 'proposal-declined', `${actor.name} ${approve ? 'approved' : 'declined'} the suggested ${fmt(p.value)} ${p.unit}.`);
    if (approve) return this.submit(figureId, { value: p.value, unit: p.unit, evidence: fig.evidence, note: `Corrected after suggestion: ${p.note}` }, actor);
    return fig;
  }

  // ---------- questions the agent answers ----------

  async missing(closeId: string, scope?: 1 | 2 | 3) {
    const { figures, close } = await this.getClose(closeId);
    return figures
      .filter((f) => f.status !== 'accepted' && (!scope || factorById(f.factorId).scope === scope))
      .map((f) => ({
        figure: `${f.label}${f.site ? `, ${f.site}` : ''}`,
        status: f.status,
        team: f.teamName ?? 'not routed',
        owner: f.ownerName ?? 'nobody yet',
        issueKey: f.issueKey,
        late: f.status === 'requested' && this.clock.now() > new Date(close.dueDate),
        openFlags: openFlags(f).map((x) => x.message),
      }));
  }

  async explainFigure(figureId: string) {
    const f = await this.getFigure(figureId);
    const factor = factorById(f.factorId);
    const e = emissionOf(f);
    return {
      figure: `${f.label}${f.site ? `, ${f.site}` : ''}`,
      status: f.status,
      value: f.value !== undefined ? `${fmt(f.value)} ${f.enteredUnit}` : null,
      lastYear: f.lastYearBaseValue !== undefined ? `${fmt(f.lastYearBaseValue)} ${factor.unit}` : null,
      change: f.baseValue !== undefined && f.lastYearBaseValue !== undefined ? percentChange(f.baseValue, f.lastYearBaseValue) : null,
      tCO2e: e ? round(e.kgCO2e / 1000, 2) : null,
      factor: `${factor.label}: ${factor.kgCO2ePerUnit} kg CO2e per ${factor.unit}`,
      citation: citation(factor),
      evidence: f.evidence.map((x) => x.name),
      flags: f.flags,
      note: f.note,
      log: (await this.log(f.id)).map((x) => `${x.at.slice(0, 10)} ${x.actor}: ${x.detail}`),
    };
  }

  async report(closeId: string): Promise<{ close: Close; rows: ReportRow[]; totals: Totals; sources: typeof FACTOR_SOURCES }> {
    const { close, figures, totals: t } = await this.getClose(closeId);
    const accepted = figures.filter((f) => f.status === 'accepted').sort((a, b) => factorById(a.factorId).scope - factorById(b.factorId).scope);
    const rows: ReportRow[] = accepted.map((f, i) => {
      const factor = factorById(f.factorId);
      return {
        footnote: i + 1,
        figureId: f.id,
        issueKey: f.issueKey,
        label: f.label,
        site: f.site,
        scope: factor.scope,
        value: f.baseValue!,
        unit: factor.unit,
        tCO2e: round((f.kgCO2e ?? 0) / 1000, 2),
        factor: factor.label,
        factorValue: factor.kgCO2ePerUnit,
        citation: citation(factor),
        evidence: f.evidence,
        owner: f.submittedBy,
        team: f.teamName,
        submittedAt: f.submittedAt,
        acceptedBy: f.acceptedBy,
        acceptedAt: f.acceptedAt,
        explanations: f.flags.filter((x) => x.reason).map((x) => `${x.message.split('.')[0]}: ${x.reason}`),
      };
    });
    return { close, rows, totals: t, sources: FACTOR_SOURCES };
  }

  // ---------- reminders ----------

  /** Comments once a week on figures still not in when the due date is within 7 days or past. */
  async remind(closeId: string): Promise<number> {
    const { close, figures } = await this.getClose(closeId);
    if (close.sample) return 0;
    const now = this.clock.now();
    const due = new Date(close.dueDate);
    if (due.getTime() - now.getTime() > 7 * 86_400_000) return 0;
    let sent = 0;
    for (const f of figures) {
      if (f.status !== 'requested' && f.status !== 'flagged') continue;
      const last = (await this.log(f.id)).filter((e) => e.type === 'reminded').pop();
      if (last && now.getTime() - new Date(last.at).getTime() < 6.5 * 86_400_000) continue;
      const late = now > due;
      const text = f.status === 'flagged'
        ? `Carbon Close: this figure is flagged and can't be accepted yet. Correct it or give a reason in the Carbon Close panel. Due ${close.dueDate}.`
        : `Carbon Close: ${late ? 'this figure is late' : 'this figure is due'} (${close.dueDate}). Enter the value and attach evidence in the Carbon Close panel.`;
      if (this.jira && f.issueKey) await this.jira.comment(f.issueKey, text).catch(() => undefined);
      await this.addLog(f, { accountId: 'carbon-close', name: 'Carbon Close' }, 'reminded', late ? 'Reminded: late.' : 'Reminded: due soon.');
      sent++;
    }
    return sent;
  }

  // ---------- feedback on agent answers ----------

  async recordFeedback(input: { question: string; answer: string; verdict: 'right' | 'wrong'; comment?: string; projectKey?: string }, actor: Actor): Promise<Feedback> {
    const fb: Feedback = { id: this.ids.next('fb'), at: this.clock.now().toISOString(), actor: actor.name, question: input.question.slice(0, 2000), answer: input.answer.slice(0, 4000), verdict: input.verdict, comment: input.comment?.slice(0, 2000) };
    if (input.verdict === 'wrong' && this.jira && input.projectKey) {
      const { key } = await this.jira.createWorkItem({
        projectKey: input.projectKey,
        summary: `Carbon Close agent gave a wrong answer`,
        description: `Question: ${fb.question}\n\nAnswer: ${fb.answer}\n\nReported by ${actor.name}${fb.comment ? `: ${fb.comment}` : ''}.`,
        labels: ['carbon-close', 'carbon-close-agent-feedback'],
      });
      fb.issueKey = key;
    }
    await this.store.set(k.feedback(fb.id), fb);
    return fb;
  }

  async listFeedback(): Promise<Feedback[]> { return this.store.list<Feedback>(k.feedbacks); }

  // ---------- internals ----------

  /** The owner answers; the lead may answer on their behalf (it is logged under the lead's name). Sample figures are open to try. */
  private async requireOwnerOrLead(fig: Figure, actor: Actor) {
    if (fig.sample || !fig.ownerAccountId || fig.ownerAccountId === actor.accountId) return;
    if (await this.isLead(fig.closeId, actor.accountId)) return;
    throw new UserError(`Only ${fig.ownerName ?? 'the owner'} or the close lead can answer this figure.`);
  }

  private async requireLead(closeId: string, actor: Actor) {
    const close = await this.store.get<Close>(k.close(closeId));
    if (close && close.leadAccountId !== actor.accountId) throw new UserError(`Only the close lead (${close.createdBy}) can accept figures or send them back.`);
  }

  async isLead(closeId: string, accountId: string): Promise<boolean> {
    const close = await this.store.get<Close>(k.close(closeId));
    return !!close && close.leadAccountId === accountId;
  }

  private async saveFigure(f: Figure) {
    await this.store.set(k.fig(f.closeId, f.id), f);
    await this.store.set(k.figIndex(f.id), f.closeId);
    if (f.issueKey) await this.store.set(k.issue(f.issueKey), f.id);
  }

  private async addLog(f: Figure, actor: Actor, type: LogEvent['type'], detail: string) {
    const e: LogEvent = { id: this.ids.next('e'), figureId: f.id, closeId: f.closeId, at: this.clock.now().toISOString(), actor: actor.name, type, detail };
    await this.store.set(k.log(f.id, e.at, e.id), e);
  }
}

function requestText(close: Close, f: Figure): string {
  const factor = factorById(f.factorId);
  return [
    `Carbon Close needs one figure from your team for ${close.name} (${close.periodStart} to ${close.periodEnd}).`,
    `Figure: ${f.label}${f.site ? `, ${f.site}` : ''}. Unit: ${unitLabel(f.requestedUnit)}. Due: ${close.dueDate}.`,
    `Open the Carbon Close panel on this work item to enter the value and attach evidence (an invoice, meter reading or export).`,
    `It will be converted with: ${factor.label}, ${factor.kgCO2ePerUnit} kg CO2e per ${factor.unit}.`,
  ].join('\n\n');
}

function conversionMessage(reason: string, unit: string, base: string): string {
  switch (reason) {
    case 'unknown-unit': return `"${unit}" isn't a unit Carbon Close knows. Use ${unitLabel(base)} (${base}).`;
    case 'wrong-kind': return `This figure is measured in ${unitLabel(base)}, not "${unit}". Check the unit on your invoice.`;
    case 'negative': return 'The value can’t be negative.';
    default: return 'Enter a number, for example 12500.';
  }
}

function cleanEvidence(list: Evidence[]): Evidence[] {
  return list
    .filter((e) => e && typeof e.name === 'string' && e.name.trim())
    .slice(0, 20)
    .map((e) => ({ name: e.name.trim().slice(0, 200), url: safeUrl(e.url), attachmentId: e.attachmentId?.slice(0, 100) }));
}

function safeUrl(u?: string): string | undefined {
  if (!u) return undefined;
  try { const x = new URL(u); return x.protocol === 'https:' ? x.toString() : undefined; } catch { return undefined; }
}

export function fmt(n: number): string {
  return n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
}

export { normaliseUnit };
