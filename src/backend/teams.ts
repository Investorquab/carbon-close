import api from '@forge/api';
import type { Store, Team, TeamsPort } from '../domain/ports';

const USER_TEAMS = `query carbonClose_userTeams($userId: ID!) {
  atlassianUserInTeams(userId: $userId, first: 50) {
    edges { node { __typename ... on AtlassianTeam { id displayName } } }
  }
}`;

const TEAM_MEMBERS = `query carbonClose_teamMembers($teamAri: ID!) {
  atlassianTeamMembers(teamAri: $teamAri, first: 50) {
    edges { node { __typename ... on AtlassianUser { accountId name } } }
  }
}`;

interface Edge<T> { node: T & { __typename: string } }
interface Conn<T> { edges?: Edge<T>[] }

async function twg<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await api.asUser().requestTeamworkGraph(query, variables);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!res.ok || body.errors?.length) throw new Error(body.errors?.map((e) => e.message).join('; ') || `Teamwork Graph returned ${res.status}`);
  return body.data as T;
}

/**
 * Finds the teams around the current user through the Teamwork Graph:
 * the user's own teams, then each team's members, then the teams those members belong to.
 * There is no "list every team" query, so this walks two hops and caches the result for ten minutes.
 */
export class TeamworkGraphTeams implements TeamsPort {
  constructor(private store: Store, private accountId: string) {}

  async discover(): Promise<{ teams: Team[]; source: 'teamwork-graph' | 'none'; note?: string }> {
    const cacheKey = `teams:cache:${this.accountId}`;
    const cached = await this.store.get<{ at: number; teams: Team[] }>(cacheKey);
    if (cached && Date.now() - cached.at < 10 * 60_000 && cached.teams.length) return { teams: cached.teams, source: 'teamwork-graph' };
    try {
      const teams = new Map<string, Team>();
      const seenUsers = new Set<string>();
      const userQueue = [this.accountId];
      for (let hop = 0; hop < 2 && userQueue.length; hop++) {
        const users = userQueue.splice(0, 15);
        for (const accountId of users) {
          if (seenUsers.has(accountId)) continue;
          seenUsers.add(accountId);
          const data = await twg<{ atlassianUserInTeams: Conn<{ id: string; displayName: string }> }>(USER_TEAMS, { userId: `ari:cloud:identity::user/${accountId}` });
          for (const e of data.atlassianUserInTeams?.edges ?? []) {
            if (e.node.__typename !== 'AtlassianTeam' || teams.has(e.node.id)) continue;
            const m = await twg<{ atlassianTeamMembers: Conn<{ accountId: string; name: string }> }>(TEAM_MEMBERS, { teamAri: e.node.id });
            const members = (m.atlassianTeamMembers?.edges ?? []).filter((x) => x.node.__typename === 'AtlassianUser').map((x) => ({ accountId: x.node.accountId, name: x.node.name }));
            teams.set(e.node.id, { id: e.node.id, name: e.node.displayName, members });
            if (hop === 0) for (const mem of members) userQueue.push(mem.accountId);
          }
        }
      }
      const list = [...teams.values()].sort((a, b) => a.name.localeCompare(b.name));
      console.log(`Teamwork Graph: ${list.length} teams, ${list.reduce((n, t) => n + t.members.length, 0)} memberships`);
      if (!list.length) return { teams: [], source: 'none', note: 'Teamwork Graph found no teams around you. Create teams in Atlassian Home, or route each figure by hand.' };
      await this.store.set(cacheKey, { at: Date.now(), teams: list });
      return { teams: list, source: 'teamwork-graph' };
    } catch (err) {
      console.error('Teamwork Graph discovery failed', err);
      return { teams: cached?.teams ?? [], source: 'none', note: 'Teamwork Graph is not available on this site yet, so figures stay unrouted until you pick an owner.' };
    }
  }
}
