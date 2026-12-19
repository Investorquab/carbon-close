import { useCallback, useEffect, useState } from 'react';
import { call } from './api';
import { day, num, pct, tonnes } from './format';
import type { PanelData } from './types';
import { Banner, Button, Lozenge, Skeleton } from './ui';

const UNIT_CHOICES: Record<string, string[]> = {
  kWh: ['kWh', 'MWh'], L: ['L', 'kL'], m3: ['m3'], kg: ['kg', 't'], km: ['km', 'mi'], pkm: ['pkm'],
};

export default function Panel() {
  const [d, setD] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('');
  const [evidence, setEvidence] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await call<PanelData>('panel');
      setD(r);
      if (r.figure) {
        setUnit(r.figure.enteredUnit ?? r.figure.requestedUnit);
        setValue(r.figure.value !== undefined ? String(r.figure.value) : '');
        setEvidence(r.figure.evidence.map((e) => e.name).join(', '));
      }
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (error) return <div className="pad"><Banner kind="error">Couldn’t load this figure: {error}</Banner></div>;
  if (!d) return <div className="pad"><Skeleton rows={4} /></div>;
  if (!d.figure) return <p className="pad muted">This work item isn’t a Carbon Close figure.</p>;
  const f = d.figure;
  const base = f.requestedUnit;
  const choices = UNIT_CHOICES[base] ?? [base];
  const openFlag = f.flags.find((x) => !x.reason && x.code === 'outlier');

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ kind: 'success', text: ok }); await load(); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };

  const submit = () => run(
    () => call('submit', { figureId: f.id, value, unit, evidence: evidence.split(',').map((s) => s.trim()).filter(Boolean).map((name) => ({ name: name.startsWith('https://') ? name.split('/').pop() || name : name, url: name.startsWith('https://') ? name : undefined })) }),
    'Submitted. The lead sees it now.',
  );

  return (
    <div className="panel">
      <div className="panel-head">
        <Lozenge status={f.status} />
        <span className="muted small">{d.close?.name}{d.close?.sample ? ' · sample data' : ''} · due {day(d.close?.dueDate)}</span>
      </div>
      <p className="small">
        <strong>{f.label}{f.site ? `, ${f.site}` : ''}</strong> for {day(d.close?.periodStart)} to {day(d.close?.periodEnd)}, in <strong>{base}</strong>.
        {f.lastYearBaseValue !== undefined && <> Last year: <span className="tabular">{num(f.lastYearBaseValue)} {base}</span>.</>}
      </p>

      {f.flags.map((x) => (
        <Banner key={x.code} kind={x.reason ? 'info' : 'warning'}>
          {x.message}
          {x.reason && <div><strong>Reason given:</strong> {x.reason}</div>}
        </Banner>
      ))}
      {f.status === 'accepted' ? (
        <Banner kind="success">Accepted by {f.acceptedBy} on {day(f.acceptedAt)}: <span className="tabular">{num(f.value, 2)} {f.enteredUnit}</span>, {tonnes(f.kgCO2e)} t CO2e.</Banner>
      ) : d.isOwner ? (
        <div className="form">
          <div className="row">
            <div className="field grow">
              <label htmlFor="v">Value</label>
              <input id="v" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 12500" />
            </div>
            <div className="field">
              <label htmlFor="u">Unit</label>
              <select id="u" value={unit} onChange={(e) => setUnit(e.target.value)}>{choices.map((u) => <option key={u}>{u}</option>)}</select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="ev">Evidence</label>
            <input id="ev" value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="File names or https links, separated by commas" />
            <div className="muted small">Attach the invoice or meter export to this work item too, and list it here.</div>
          </div>
          <Button kind="primary" disabled={busy || !value.trim()} onClick={submit}>{f.value === undefined ? 'Submit figure' : 'Submit correction'}</Button>
        </div>
      ) : (
        <p className="muted small">Assigned to {f.ownerName ?? 'someone else'}. Only they can submit this figure.</p>
      )}

      {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}

      {openFlag && d.isOwner && (
        <div className="form">
          <div className="field">
            <label htmlFor="why">Or say why it changed</label>
            <textarea id="why" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. New generator ran during the Q2 grid outage" />
          </div>
          <Button disabled={busy || reason.trim().length < 10} onClick={() => run(() => call('explain', { figureId: f.id, code: 'outlier', reason }), 'Reason saved. The lead can accept it now.')}>Save reason</Button>
        </div>
      )}

      {f.proposals.filter((p) => p.state === 'open').map((p) => (
        <div key={p.id} className="proposal">
          <div><strong>{p.by === 'agent' ? 'Rovo suggests' : 'The lead suggests'}</strong> <span className="tabular">{num(p.value, 2)} {p.unit}</span>. {p.note}</div>
          <div className="muted small">Nothing changes unless you approve it. Your decision is logged.</div>
          {d.isOwner && (
            <div className="actions">
              <Button kind="primary" disabled={busy} onClick={() => run(() => call('decide', { figureId: f.id, proposalId: p.id, approve: true }), 'Correction applied and logged.')}>Approve</Button>
              <Button disabled={busy} onClick={() => run(() => call('decide', { figureId: f.id, proposalId: p.id, approve: false }), 'Declined and logged.')}>Decline</Button>
            </div>
          )}
        </div>
      ))}

      {f.value !== undefined && (
        <p className="small muted">
          {num(f.baseValue, 0)} {base} {pct(f.change) !== '—' && `(${pct(f.change)} on last year)`} × {d.explain?.factor} = <strong className="tabular">{tonnes(f.kgCO2e)} t CO2e</strong>. {d.explain?.citation}
        </p>
      )}

      <details>
        <summary className="small">Trail ({d.log?.length ?? 0})</summary>
        <ol className="trail small">{d.log?.map((e) => <li key={e.id}><span className="muted tabular">{day(e.at)}</span> <strong>{e.actor}</strong> {e.detail}</li>)}</ol>
      </details>
    </div>
  );
}
