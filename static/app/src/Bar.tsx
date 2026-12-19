import type { Totals } from './types';
import { num } from './format';

/** The one picture: this year's emissions so far, accepted by scope, then what is still waiting. */
export function EmissionsBar({ t }: { t: Totals }) {
  const parts = [
    { key: 's1', label: 'Scope 1 accepted', v: t.accepted[1], cls: 'seg-s1' },
    { key: 's2', label: 'Scope 2 accepted', v: t.accepted[2], cls: 'seg-s2' },
    { key: 's3', label: 'Business travel accepted', v: t.accepted[3], cls: 'seg-s3' },
    { key: 'pending', label: 'Submitted, not accepted', v: t.pending - t.flagged, cls: 'seg-pending' },
    { key: 'flagged', label: 'Flagged', v: t.flagged, cls: 'seg-flagged' },
  ].filter((p) => p.v > 0.0001);
  const accepted = t.accepted[1] + t.accepted[2] + t.accepted[3];
  const all = accepted + t.pending;
  const c = t.counts;
  return (
    <section className="bar-wrap" aria-label="Emissions so far">
      <div className="bar-head">
        <div>
          <div className="big tabular">{num(accepted, 1)} <span className="unit">t CO2e accepted</span></div>
          <div className="muted small tabular">{num(t.pending, 1)} t waiting · {c.accepted} of {c.total} figures accepted</div>
        </div>
        <div className="counts small">
          {c.flagged > 0 && <span className="count count-flagged">{c.flagged} flagged</span>}
          {c.late > 0 && <span className="count count-late">{c.late} late</span>}
          {c.requested - c.late > 0 && <span className="count">{c.requested - c.late} requested</span>}
          {c.submitted > 0 && <span className="count">{c.submitted} to accept</span>}
        </div>
      </div>
      <div className="bar" role="img" aria-label={parts.map((p) => `${p.label} ${num(p.v, 1)} tonnes`).join(', ') || 'No emissions yet'}>
        {all > 0 ? parts.map((p) => <div key={p.key} className={`seg ${p.cls}`} style={{ width: `${(p.v / all) * 100}%` }} title={`${p.label}: ${num(p.v, 1)} t`} />) : <div className="seg seg-empty" style={{ width: '100%' }} />}
      </div>
      <ul className="legend small">
        {parts.map((p) => (
          <li key={p.key}><span className={`sw ${p.cls}`} />{p.label} <span className="tabular">{num(p.v, 1)} t</span></li>
        ))}
      </ul>
    </section>
  );
}
