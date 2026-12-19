import type { ReactNode } from 'react';
import type { Figure } from './types';
import { STATUS_LABEL } from './format';

export function Lozenge({ status, late }: { status: Figure['status']; late?: boolean }) {
  if (late) return <span className="loz loz-late">Late</span>;
  return <span className={`loz loz-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Button(p: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'subtle' | 'danger' | 'default'; disabled?: boolean; type?: 'button' | 'submit' }) {
  return (
    <button type={p.type ?? 'button'} className={`btn btn-${p.kind ?? 'default'}`} onClick={p.onClick} disabled={p.disabled}>
      {p.children}
    </button>
  );
}

export function Banner({ kind, children }: { kind: 'error' | 'warning' | 'info' | 'success'; children: ReactNode }) {
  return <div className={`banner banner-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skel" />)}
    </div>
  );
}
