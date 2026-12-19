import { useEffect, useState } from 'react';
import { call } from './api';
import { ReportTab } from './Board';
import { Banner, Skeleton } from './ui';

interface CloseLite { id: string; name: string; organisation?: string; sample: boolean }

/** Confluence macro: the footnoted report of a close, live from Carbon Close. */
export default function Macro() {
  const [closes, setCloses] = useState<CloseLite[] | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    call<CloseLite[]>('closes').then((c) => { setCloses(c); setId((c.find((x) => !x.sample) ?? c[0])?.id ?? null); }).catch((e) => setError((e as Error).message));
  }, []);
  if (error) return <Banner kind="error">Couldn’t load Carbon Close: {error}</Banner>;
  if (!closes) return <Skeleton rows={4} />;
  if (!id) return <p className="muted">No carbon close yet. Start one in Jira: Apps → Carbon Close.</p>;
  return (
    <div className="pad">
      {closes.length > 1 && (
        <select aria-label="Close" value={id} onChange={(e) => setId(e.target.value)}>
          {closes.map((c) => <option key={c.id} value={c.id}>{c.name}{c.organisation ? ` · ${c.organisation}` : ''}</option>)}
        </select>
      )}
      <ReportTab closeId={id} />
    </div>
  );
}
