export type FigureStatus = 'requested' | 'submitted' | 'flagged' | 'accepted';

export interface Evidence { name: string; url?: string; attachmentId?: string }

export interface Flag {
  code: 'outlier' | 'no-evidence' | 'no-last-year';
  message: string;
  /** Owner's explanation, when they keep the value. */
  reason?: string;
}

export interface Proposal {
  id: string;
  by: 'agent' | 'lead';
  value: number;
  unit: string;
  note: string;
  createdAt: string;
  state: 'open' | 'approved' | 'declined';
}

export interface Figure {
  id: string;
  closeId: string;
  label: string;
  site?: string;
  factorId: string;
  /** Unit the request asks for (the factor's base unit or a sibling). */
  requestedUnit: string;
  teamId?: string;
  teamName?: string;
  ownerAccountId?: string;
  ownerName?: string;
  issueKey?: string;
  /** Why the Jira work item could not be created, if it failed. */
  syncError?: string;
  status: FigureStatus;
  value?: number;
  enteredUnit?: string;
  /** Value in the factor's base unit. */
  baseValue?: number;
  lastYearBaseValue?: number;
  evidence: Evidence[];
  flags: Flag[];
  proposals: Proposal[];
  submittedBy?: string;
  submittedAt?: string;
  acceptedBy?: string;
  acceptedAt?: string;
  note?: string;
  sample?: boolean;
}

export interface Close {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  templateId: string;
  projectKey?: string;
  factorSetVersion: string;
  createdBy: string;
  /** The close lead: the only person who can accept figures and send them back. */
  leadAccountId: string;
  createdAt: string;
  sample: boolean;
  organisation?: string;
}

export interface LogEvent {
  id: string;
  figureId: string;
  closeId: string;
  at: string;
  actor: string;
  type:
    | 'requested' | 'routed' | 'submitted' | 'flagged' | 'explained' | 'corrected'
    | 'accepted' | 'sent-back' | 'proposed' | 'proposal-approved' | 'proposal-declined' | 'reminded';
  detail: string;
}

export interface Feedback {
  id: string;
  at: string;
  actor: string;
  question: string;
  answer: string;
  verdict: 'right' | 'wrong';
  comment?: string;
  issueKey?: string;
}
