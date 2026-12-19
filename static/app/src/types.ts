export type { Close, Figure, LogEvent, Proposal, Flag, Evidence, Feedback } from '../../../src/domain/types';
import type { Close, Figure, LogEvent } from '../../../src/domain/types';

export interface Totals {
  accepted: Record<1 | 2 | 3, number>;
  pending: number;
  flagged: number;
  counts: { total: number; accepted: number; submitted: number; flagged: number; requested: number; late: number };
}
export type FigureRow = Figure & { kgCO2e: number | null; change: number | null };
export interface CloseView { close: Close; figures: FigureRow[]; totals: Totals; isLead: boolean }
import type { Factor, FactorSource } from '../../../src/domain/factors';
export type { Factor, FactorSource };
export interface Bootstrap {
  me: { accountId: string; name: string };
  closes: (Close & { isLead: boolean })[];
  projects: { key: string; name: string; type?: string }[];
  templates: { id: string; name: string; description: string; lines: number }[];
  factorSet: { version: string; sources: Record<string, FactorSource>; factors: Factor[] };
}
export interface ReportRow {
  footnote: number; figureId: string; issueKey?: string; label: string; site?: string; scope: 1 | 2 | 3;
  value: number; unit: string; tCO2e: number; factor: string; factorValue: number; citation: string;
  evidence: { name: string; url?: string }[]; owner?: string; team?: string; submittedAt?: string; acceptedBy?: string; acceptedAt?: string; explanations: string[];
}
export interface Report { close: Close; rows: ReportRow[]; totals: Totals; sources: Record<string, FactorSource> }
export interface PanelData {
  figure: FigureRow | null;
  close?: Close;
  log?: LogEvent[];
  explain?: { factor: string; citation: string; lastYear: string | null; change: number | null; tCO2e: number | null };
  isLead?: boolean;
  isOwner?: boolean;
  me?: { accountId: string; name: string };
}
