export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  /** All values whose key starts with `prefix`. */
  list<T>(prefix: string): Promise<T[]>;
}

export interface Team {
  id: string; name: string; members: { accountId: string; name: string }[];
  /** The signed-in user belongs to this team. */
  mine?: boolean;
}

export interface TeamsPort {
  /** Teams visible to the current user. `source` says where they came from, for the UI. */
  discover(): Promise<{ teams: Team[]; source: 'teamwork-graph' | 'none'; note?: string }>;
}

export interface WorkItemInput {
  projectKey: string;
  summary: string;
  description: string;
  assigneeAccountId?: string;
  labels: string[];
}

export interface JiraPort {
  createWorkItem(input: WorkItemInput): Promise<{ key: string }>;
  assign(issueKey: string, accountId: string | null): Promise<void>;
  comment(issueKey: string, text: string): Promise<void>;
  /** Move to a done-like status if the workflow allows it. Best effort. */
  markDone(issueKey: string): Promise<void>;
  deleteWorkItem(issueKey: string): Promise<void>;
}

export interface Clock { now(): Date }
export interface Ids { next(prefix: string): string }

export class MemoryStore implements Store {
  private data = new Map<string, unknown>();
  async get<T>(key: string) { return structuredClone(this.data.get(key)) as T | undefined; }
  async set<T>(key: string, value: T) { this.data.set(key, structuredClone(value)); }
  async delete(key: string) { this.data.delete(key); }
  async list<T>(prefix: string) {
    return [...this.data.entries()].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => structuredClone(v) as T);
  }
}

export class CounterIds implements Ids {
  private n = 0;
  next(prefix: string) { this.n += 1; return `${prefix}${Date.now().toString(36)}${this.n.toString(36).padStart(3, '0')}`; }
}
