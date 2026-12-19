import { CloseService } from '../domain/service';
import { ForgeJira } from './jira';
import { KvsStore, randomIds } from './store';

/** Weekly: nudge owners whose figures are due within a week or late. Runs as the app. */
export async function remindOwners() {
  const store = new KvsStore();
  const service = new CloseService(store, { discover: async () => ({ teams: [], source: 'none' }) }, new ForgeJira('app'), { now: () => new Date() }, randomIds);
  let sent = 0;
  for (const c of await service.listCloses()) {
    try { sent += await service.remind(c.id); } catch (err) { console.error(`Reminder failed for close ${c.id}`, err); }
  }
  console.log(`Carbon Close reminders sent: ${sent}`);
}
