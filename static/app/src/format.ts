export const num = (n: number | null | undefined, dp = 0) =>
  n === null || n === undefined || Number.isNaN(n) ? '—' : n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const tonnes = (kg: number | null | undefined) => (kg === null || kg === undefined ? '—' : num(kg / 1000, 1));
export const pct = (c: number | null | undefined) => (c === null || c === undefined ? '—' : `${c > 0 ? '+' : ''}${Math.round(c * 100)}%`);
export const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const STATUS_LABEL = { requested: 'Requested', submitted: 'Submitted', flagged: 'Flagged', accepted: 'Accepted' } as const;
export const qty = (n: number | null | undefined) => num(n, n !== null && n !== undefined && Math.abs(n) < 100 && n % 1 !== 0 ? 2 : 0);
