import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from '@forge/bridge';
import { call } from './api';
import { EmissionsBar } from './Bar';
import { day, num, pct, qty, tonnes } from './format';
import { scopeOf } from './scope';
import type { Bootstrap, CloseView, FigureRow, LogEvent, Report } from './types';
import { Banner, Button, Lozenge, Skeleton } from './ui';

type Tab = 'figures' | 'teams' | 'report' | 'judges';
const ORDER = { flagged: 0, requested: 1, submitted: 2, accepted: 3 } as const;

const openIssue = (key?: string) => key && router.open(`/browse/${key}`).catch(() => undefined);

export default function Board() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [closeId, setCloseId] = useState<string | null>(null);
  const [view, setView] = useState<CloseView | null>(null);
  const [tab, setTab] = useState<Tab>('figures');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<'sample' | 'year' | null>(null);

  const load = useCallback(async (selectId?: string) => {
    setError(null);
    try {
      const b = await call<Bootstrap>('bootstrap');
      setBoot(b);
      const id = selectId ?? closeId ?? b.closes[0]?.id ?? null;
      setCloseId(id);
      setView(id ? await call<CloseView>('getClose', { closeId: id }) : null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [closeId]);

  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    if (!closeId) return;
    try { setView(await call<CloseView>('getClose', { closeId })); } catch (e) { setError((e as Error).message); }
  }, [closeId]);

  if (error && !boot) return <div className="pad"><Banner kind="error">Couldn’t load Carbon Close: {error} <Button kind="subtle" onClick={() => load()}>Retry</Button></Banner></div>;
  if (!boot) return <div className="pad"><Skeleton rows={8} /></div>;

  if (!boot.closes.length || starting) {
    return <Start boot={boot} mode={starting} setMode={setStarting} onStarted={(id) => { setStarting(null); setTab('figures'); void load(id); }} />;
  }

  return (
    <div className="page">
      <header className="top">
        <div className="title-row">
          <h1>Carbon Close</h1>
          <select aria-label="Close" value={closeId ?? ''} onChange={(e) => { setCloseId(e.target.value); setView(null); void load(e.target.value); }}>
            {boot.closes.map((c) => <option key={c.id} value={c.id}>{c.name}{c.organisation ? ` · ${c.organisation}` : ''}</option>)}
          </select>
          <span className="grow" />
          <Button onClick={() => setStarting('year')}>New close or sample year</Button>
        </div>
        {view?.close.sample && <Banner kind="info">This is sample data for a fictional company, Adire Foods Ltd. Every work item it made is labelled <code>carbon-close-sample</code>. Remove it from the For judges tab when you’re done.</Banner>}
        <nav className="tabs" role="tablist">
          {(['figures', 'teams', 'report', 'judges'] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'tab on' : 'tab'} onClick={() => setTab(t)}>
              {{ figures: 'Figures', teams: 'By team', report: 'Report', judges: 'For judges' }[t]}
            </button>
          ))}
        </nav>
      </header>
      {error && <Banner kind="error">{error}</Banner>}
      {!view ? <Skeleton rows={8} /> : (
        <>
          <EmissionsBar t={view.totals} />
          {tab === 'figures' && <Figures view={view} onChange={refresh} />}
          {tab === 'teams' && <Teams view={view} />}
          {tab === 'report' && <ReportTab closeId={view.close.id} />}
          {tab === 'judges' && <Judges view={view} onRemoved={() => { setCloseId(null); void load(boot.closes.find((c) => c.id !== view.close.id)?.id); }} onSample={() => setStarting('sample')} />}
        </>
      )}
    </div>
  );
}

// ---------------- start ----------------

function Start({ boot, mode, setMode, onStarted }: { boot: Bootstrap; mode: 'sample' | 'year' | null; setMode: (m: 'sample' | 'year' | null) => void; onStarted: (id: string) => void }) {
  const y = new Date().getFullYear();
  const [projectKey, setProjectKey] = useState(boot.projects[0]?.key ?? '');
  const [name, setName] = useState(`FY${y}`);
  const [periodStart, setStartD] = useState(`${y}-01-01`);
  const [periodEnd, setEndD] = useState(`${y}-12-31`);
  const [dueDate, setDue] = useState(`${y + 1}-01-31`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);

  const go = async (sample: boolean) => {
    setBusy(true); setError(null);
    try {
      setStep(sample ? 'Finding your teams and filling in the sample year…' : 'Finding your teams and preparing 15 requests…');
      const v = sample
        ? await call<CloseView>('startSample', { projectKey })
        : await call<CloseView>('startClose', { name, periodStart, periodEnd, dueDate, templateId: 'ghg-s12-travel', projectKey });
      const errors: string[] = [];
      if (projectKey) {
        let done = 0;
        for (let i = 0; i < 10; i++) {
          setStep(`Creating Jira work items in ${projectKey}: ${done} of ${v.figures.length}…`);
          const r = await call<{ created: number; remaining: number; total: number; errors: string[] }>('syncWorkItems', { closeId: v.close.id });
          done += r.created; errors.push(...r.errors);
          if (r.remaining === 0) break;
        }
      }
      if (errors.length) setError(`Some work items couldn’t be created: ${errors[0]}${errors.length > 1 ? ` (and ${errors.length - 1} more)` : ''}`);
      onStarted(v.close.id);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); setStep(null); }
  };

  return (
    <div className="page narrow">
      <h1>Carbon Close</h1>
      <p className="lede">The year-end close for your carbon numbers. Each figure goes to the team that owns it as a Jira work item, gets checked against last year, and lands in a footnoted report an auditor can trace.</p>
      {boot.closes.length > 0 && <Button kind="subtle" onClick={() => setMode(null)}>← Back to the board</Button>}
      {error && <Banner kind="error">{error}</Banner>}
      {step && <Banner kind="info">{step}</Banner>}
      <div className="field">
        <label htmlFor="proj">Jira space for the work items</label>
        {boot.projects.length ? (
          <select id="proj" value={projectKey} onChange={(e) => setProjectKey(e.target.value)}>
            {boot.projects.map((p) => <option key={p.key} value={p.key}>{p.name} ({p.key}){p.type === 'service_desk' ? ' · service desk' : ''}</option>)}
          </select>
        ) : <div className="muted small">You can’t create work items in any space. Ask an admin for access, or start without work items.</div>}
      </div>
      <div className="cards">
        <section className="card">
          <h2>Try it with a sample year</h2>
          <p className="muted">About 20 seconds. Creates 15 labelled work items for a fictional Lagos company, with figures already coming in and one that needs a look.</p>
          <Button kind={mode === 'year' ? 'default' : 'primary'} disabled={busy} onClick={() => go(true)}>{busy && mode !== 'year' ? 'Creating the sample year…' : 'Start a sample year'}</Button>
        </section>
        <section className="card">
          <h2>Start your own year</h2>
          <p className="muted small">GHG Scope 1 and 2, plus business travel: 15 figures.</p>
          <div className="grid2">
            <div className="field"><label htmlFor="n">Name</label><input id="n" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field"><label htmlFor="d">Figures due</label><input id="d" type="date" value={dueDate} onChange={(e) => setDue(e.target.value)} /></div>
            <div className="field"><label htmlFor="s">Period start</label><input id="s" type="date" value={periodStart} onChange={(e) => setStartD(e.target.value)} /></div>
            <div className="field"><label htmlFor="e">Period end</label><input id="e" type="date" value={periodEnd} onChange={(e) => setEndD(e.target.value)} /></div>
          </div>
          <Button kind={mode === 'year' ? 'primary' : 'default'} disabled={busy} onClick={() => { setMode('year'); void go(false); }}>{busy && mode === 'year' ? 'Sending requests…' : 'Start the year'}</Button>
        </section>
      </div>
    </div>
  );
}

// ---------------- figures ----------------

function Figures({ view, onChange }: { view: CloseView; onChange: () => Promise<void> }) {
  const [filter, setFilter] = useState<'all' | 'attention'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const overdue = new Date() > new Date(view.close.dueDate);
  const rows = useMemo(() => {
    const r = [...view.figures].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.label.localeCompare(b.label));
    return filter === 'attention' ? r.filter((f) => f.status === 'flagged' || (f.status === 'requested' && overdue) || f.status === 'submitted') : r;
  }, [view, filter, overdue]);
  const fig = view.figures.find((f) => f.id === open) ?? null;
  // Same numbering as the report: accepted figures only, Scope 1, then 2, then 3.
  const footnotes = new Map(view.figures.filter((f) => f.status === 'accepted').sort((a, b) => scopeOf(a.factorId) - scopeOf(b.factorId)).map((f, i) => [f.id, i + 1]));

  return (
    <div className="split">
      <section className="table-wrap">
        <div className="filters">
          <button className={filter === 'all' ? 'chip on' : 'chip'} onClick={() => setFilter('all')}>All {view.figures.length}</button>
          <button className={filter === 'attention' ? 'chip on' : 'chip'} onClick={() => setFilter('attention')}>Needs you {view.totals.counts.flagged + view.totals.counts.submitted + view.totals.counts.late}</button>
          <span className="grow" />
          <span className="muted small">Due {day(view.close.dueDate)} · factors {view.close.factorSetVersion}</span>
        </div>
        <table className="ledger">
          <thead>
            <tr><th>Figure</th><th>Team</th><th>Status</th><th className="r">Value</th><th className="r">vs last year</th><th className="r">t CO2e</th></tr>
          </thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.id} className={open === f.id ? 'sel' : ''} onClick={() => setOpen(f.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(f.id)}>
                <td><div>{f.label}{f.site ? <span className="site"> · {f.site}</span> : null}</div><div className="muted small">{f.issueKey ?? ''}{f.syncError ? <span className="warn"> · no work item</span> : ''}</div></td>
                <td>{f.teamName ?? <span className="muted">Not routed</span>}</td>
                <td><Lozenge status={f.status} late={f.status === 'requested' && overdue} /></td>
                <td className="r tabular">{f.value !== undefined ? `${qty(f.value)} ${f.enteredUnit}` : '—'}</td>
                <td className={`r tabular ${f.flags.some((x) => x.code === 'outlier') ? 'warn' : ''}`}>{pct(f.change)}</td>
                <td className="r tabular">{tonnes(f.kgCO2e)}{footnotes.has(f.id) && <sup className="fn">{footnotes.get(f.id)}</sup>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="muted pad">Nothing needs you right now.</p>}
      </section>
      {fig && <Drawer fig={fig} isLead={view.isLead} onClose={() => setOpen(null)} onChange={onChange} />}
    </div>
  );
}

function Drawer({ fig, isLead, onClose, onChange }: { fig: FigureRow; isLead: boolean; onClose: () => void; onChange: () => Promise<void> }) {
  const [log, setLog] = useState<LogEvent[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [teams, setTeams] = useState<{ id: string; name: string; members: { name: string }[] }[]>([]);
  const [teamId, setTeamId] = useState('');
  useEffect(() => { if (isLead) call<{ teams: typeof teams }>('teams').then((r) => setTeams(r.teams)).catch(() => setTeams([])); }, [isLead]);
  useEffect(() => { setTeamId(fig.teamId ?? ''); }, [fig.id, fig.teamId]);
  const route = async () => {
    setBusy(true); setMsg(null);
    try { await call('route', { figureId: fig.id, teamId }); setMsg({ kind: 'success', text: 'Routed. The work item is reassigned.' }); await onChange(); }
    catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };
  useEffect(() => { setLog(null); setMsg(null); call<LogEvent[]>('log', { figureId: fig.id }).then(setLog).catch(() => setLog([])); }, [fig.id, fig.status]);

  const act = async (name: 'accept' | 'sendBack') => {
    setBusy(true); setMsg(null);
    try {
      await call(name, { figureId: fig.id, note });
      setMsg({ kind: 'success', text: name === 'accept' ? 'Accepted. The work item is closed.' : 'Sent back to the owner.' });
      setNote('');
      await onChange();
    } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };

  return (
    <aside className="drawer" aria-label={`${fig.label} details`}>
      <div className="drawer-head">
        <div><h2>{fig.label}</h2><div className="site">{fig.site}</div></div>
        <Button kind="subtle" onClick={onClose}>Close</Button>
      </div>
      <dl className="facts">
        <dt>Status</dt><dd><Lozenge status={fig.status} /></dd>
        <dt>Owner</dt><dd>{fig.ownerName ?? 'Nobody yet'}{fig.teamName ? ` · ${fig.teamName}` : ''}</dd>
        <dt>Value</dt><dd className="tabular">{fig.value !== undefined ? `${qty(fig.value)} ${fig.enteredUnit}` : 'Not submitted'}</dd>
        <dt>Last year</dt><dd className="tabular">{fig.lastYearBaseValue !== undefined ? num(fig.lastYearBaseValue) : '—'} {pct(fig.change) !== '—' && <span className="muted">({pct(fig.change)})</span>}</dd>
        <dt>Emissions</dt><dd className="tabular">{tonnes(fig.kgCO2e)} t CO2e</dd>
        <dt>Evidence</dt><dd>{fig.evidence.length ? fig.evidence.map((e) => <div key={e.name}>{e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.name}</a> : e.name}</div>) : <span className="warn">None</span>}</dd>
        {fig.issueKey && <><dt>Work item</dt><dd><a href="#" onClick={(e) => { e.preventDefault(); void openIssue(fig.issueKey); }}>{fig.issueKey}</a></dd></>}
      </dl>
      {fig.syncError && <Banner kind="error">The Jira work item couldn’t be created: {fig.syncError}</Banner>}
      {fig.flags.map((f) => (
        <Banner key={f.code} kind={f.reason ? 'info' : 'warning'}>{f.message}{f.reason && <div><strong>Owner’s reason:</strong> {f.reason}</div>}</Banner>
      ))}
      {fig.proposals.filter((p) => p.state === 'open').map((p) => (
        <Banner key={p.id} kind="info">Suggested by {p.by === 'agent' ? 'the Rovo agent' : 'the lead'}: {num(p.value, 2)} {p.unit}. {p.note} Waiting for the owner.</Banner>
      ))}
      {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
      {isLead && fig.status !== 'accepted' && teams.length > 0 && (
        <div className="actions">
          <select aria-label="Team" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">Choose a team…</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.members.length})</option>)}
          </select>
          <Button disabled={busy || !teamId || teamId === fig.teamId} onClick={route}>{fig.teamId ? 'Reroute' : 'Route'}</Button>
        </div>
      )}
      {isLead && fig.status !== 'requested' && (
        <div className="actions">
          {fig.status !== 'accepted' && <Button kind="primary" disabled={busy || fig.status !== 'submitted'} onClick={() => act('accept')}>Accept</Button>}
          <input aria-label="Note for the owner" placeholder="What should the owner change?" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button disabled={busy || !note.trim()} onClick={() => act('sendBack')}>Send back</Button>
        </div>
      )}
      {!isLead && <p className="muted small">Only the close lead can accept figures.</p>}
      <h3>Trail</h3>
      {!log ? <Skeleton rows={3} /> : (
        <ol className="trail">
          {log.map((e) => <li key={e.id}><span className="muted small tabular">{day(e.at)}</span> <strong>{e.actor}</strong> {e.detail}</li>)}
        </ol>
      )}
    </aside>
  );
}

// ---------------- by team ----------------

function Teams({ view }: { view: CloseView }) {
  const [src, setSrc] = useState<{ teams: { name: string }[]; source: string; note?: string } | null>(null);
  useEffect(() => { call<typeof src>('teams').then(setSrc).catch(() => setSrc(null)); }, []);
  const groups = new Map<string, FigureRow[]>();
  for (const f of view.figures) {
    const k = f.teamName ?? 'Not routed';
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  return (
    <>
    {src && (src.source === 'teamwork-graph'
      ? <p className="muted small">Teams found through Teamwork Graph: {src.teams.length} teams around you ({src.teams.map((t) => t.name).slice(0, 6).join(', ')}{src.teams.length > 6 ? '…' : ''}).</p>
      : <Banner kind="warning">{src.note ?? 'Teamwork Graph found no teams.'}</Banner>)}
    <table className="ledger">
      <thead><tr><th>Team</th><th>Owner</th><th className="r">Accepted</th><th className="r">Waiting</th><th className="r">Flagged</th><th className="r">Not in</th></tr></thead>
      <tbody>
        {[...groups.entries()].sort().map(([team, fs]) => (
          <tr key={team}>
            <td>{team}</td>
            <td>{[...new Set(fs.map((f) => f.ownerName).filter(Boolean))].join(', ') || '—'}</td>
            <td className="r tabular">{fs.filter((f) => f.status === 'accepted').length} / {fs.length}</td>
            <td className="r tabular">{fs.filter((f) => f.status === 'submitted').length}</td>
            <td className={`r tabular ${fs.some((f) => f.status === 'flagged') ? 'warn' : ''}`}>{fs.filter((f) => f.status === 'flagged').length}</td>
            <td className="r tabular">{fs.filter((f) => f.status === 'requested').length}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </>
  );
}

// ---------------- report ----------------

export function ReportTab({ closeId }: { closeId: string }) {
  const [r, setR] = useState<Report | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { call<Report>('report', { closeId }).then(setR).catch((e) => setError((e as Error).message)); }, [closeId]);
  if (error) return <Banner kind="error">Couldn’t build the report: {error}</Banner>;
  if (!r) return <Skeleton rows={6} />;
  if (!r.rows.length) return <p className="muted pad">No accepted figures yet. Figures appear here once the lead accepts them.</p>;
  const scopes = [1, 2, 3] as const;
  const csv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Note', 'Scope', 'Source', 'Site', 'Activity', 'Unit', 'Factor (kg CO2e per unit)', 'Factor', 'Citation', 't CO2e', 'Evidence', 'Submitted by', 'Team', 'Submitted', 'Accepted by', 'Accepted', 'Work item', 'Reasons'];
    const lines = r.rows.map((x) => [x.footnote, x.scope, x.label, x.site, x.value, x.unit, x.factorValue, x.factor, x.citation, x.tCO2e, x.evidence.map((e) => e.name).join('; '), x.owner, x.team, x.submittedAt, x.acceptedBy, x.acceptedAt, x.issueKey, x.explanations.join('; ')].map(esc).join(','));
    return [head.map(esc).join(','), ...lines].join('\r\n');
  };
  const download = async () => {
    const text = csv();
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
      a.download = `${r.close.name.replace(/[^\w-]+/g, '-')}-carbon-close.csv`;
      a.click();
    } catch { /* downloads can be blocked in the app frame */ }
    await navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => undefined);
  };
  const scopeName = { 1: 'Scope 1: direct emissions', 2: 'Scope 2: purchased electricity', 3: 'Scope 3: business travel' };
  return (
    <article className="report">
      <div className="title-row">
        <h2>{r.close.name}{r.close.organisation ? ` · ${r.close.organisation}` : ''}</h2>
        <span className="grow" />
        <Button onClick={download}>Export CSV</Button>
        {copied && <span className="muted small">Also copied to your clipboard.</span>}
      </div>
      <p className="muted small">{day(r.close.periodStart)} to {day(r.close.periodEnd)}. Accepted figures only. Emission factor set {r.close.factorSetVersion}.</p>
      <table className="ledger">
        <thead><tr><th>Source</th><th className="r">Activity</th><th className="r">t CO2e</th></tr></thead>
        <tbody>
          {scopes.map((s) => {
            const rows = r.rows.filter((x) => x.scope === s);
            if (!rows.length) return null;
            return [
              <tr key={`h${s}`} className="group"><td colSpan={2}>{scopeName[s]}</td><td className="r tabular">{num(r.totals.accepted[s], 1)}</td></tr>,
              ...rows.map((x) => (
                <tr key={x.figureId}>
                  <td>{x.label}{x.site ? `, ${x.site}` : ''}</td>
                  <td className="r tabular">{qty(x.value)} {x.unit}</td>
                  <td className="r tabular">{num(x.tCO2e, 2)}<sup className="fn">{x.footnote}</sup></td>
                </tr>
              )),
            ];
          })}
          <tr className="total"><td colSpan={2}>Total accepted</td><td className="r tabular">{num(r.totals.accepted[1] + r.totals.accepted[2] + r.totals.accepted[3], 1)}</td></tr>
        </tbody>
      </table>
      <h3>Notes</h3>
      <ol className="notes small">
        {r.rows.map((x) => (
          <li key={x.figureId} id={`fn-${x.footnote}`}>
            {x.factor}, {x.factorValue} kg CO2e per {x.unit}. {x.citation} Evidence: {x.evidence.map((e) => e.name).join(', ') || 'none'}. Submitted by {x.owner ?? '—'} ({x.team ?? 'no team'}) on {day(x.submittedAt)}; accepted by {x.acceptedBy} on {day(x.acceptedAt)}.{x.issueKey ? ` Work item ${x.issueKey}.` : ''}
            {x.explanations.map((e) => <div key={e} className="muted">Reason given: {e}</div>)}
          </li>
        ))}
      </ol>
      <h3>Sources</h3>
      <ul className="small">
        {Object.values(r.sources).map((s) => <li key={s.url}>{s.publisher}, <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>. {s.licence}.</li>)}
      </ul>
      <p className="muted small">Nigeria grid electricity uses Ember’s lifecycle carbon intensity, which runs slightly higher than a combustion-only factor.</p>
    </article>
  );
}

// ---------------- judges ----------------

function Judges({ view, onRemoved, onSample }: { view: CloseView; onRemoved: () => void; onSample: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true); setErr(null);
    try {
      for (let i = 0; i < 10; i++) {
        const r = await call<{ removed: number; remaining: number }>('removeSample', { closeId: view.close.id });
        if (r.remaining === 0) break;
      }
      onRemoved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="narrow">
      <h2>Try it in a minute</h2>
      <ol>
        <li>Start a sample year (below, or from the first screen). It creates 15 labelled work items.</li>
        <li>On the Figures tab, open the flagged <strong>Generator diesel, Lagos office</strong> figure: it jumped about 340% on last year.</li>
        <li>Open its work item. The Carbon Close panel shows the check; give a reason or correct it.</li>
        <li>Ask the Carbon Close agent in Rovo: “What is still missing for Scope 1?” or “Why is this figure flagged?”</li>
        <li>Accept it here, then open the Report tab: every number has a footnote back to its factor, evidence and approver.</li>
      </ol>
      <h3>What it uses</h3>
      <ul className="small">
        <li><strong>Jira</strong>: one work item per figure, the issue panel, assignment and status sync.</li>
        <li><strong>Teamwork Graph</strong>: finds the teams around you and their members, to route each figure to the team that owns it.</li>
        <li><strong>Rovo</strong>: an agent with five actions, also exposed as an MCP server. It can only suggest a correction; the owner approves it, and both steps are logged.</li>
      </ul>
      <h3>Limits</h3>
      <ul className="small muted">
        <li>Emission factors come from the UK government’s 2025 set and Ember’s grid data for Nigeria and the UK. Other countries’ grid factors are not included yet.</li>
        <li>Teamwork Graph is in Preview, needs an org admin install, and only returns teams you can see. Without it, figures are routed by hand.</li>
      </ul>
      {err && <Banner kind="error">{err}</Banner>}
      <div className="actions">
        <Button kind="primary" onClick={onSample}>Start a sample year</Button>
        {view.close.sample && view.isLead && <Button kind="danger" disabled={busy} onClick={remove}>{busy ? 'Removing…' : 'Remove this sample year'}</Button>}
      </div>
    </div>
  );
}
