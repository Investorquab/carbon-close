# Security and correctness audit

_19–20 December 2026_

| Area | Check | Result |
|---|---|---|
| Who can accept | Accept and send back need the close lead, checked on the server (`requireLead`) | Pass, tested |
| Who can answer | Submit and explain need the figure's owner or the lead, checked on the server (`requireOwnerOrLead`); sample figures are open to try | Fixed 20 Dec (was enforced in the panel only), tested |
| Agent writes | The Rovo agent can only add a suggestion; only the owner can approve it (`decide`), and both steps are logged | Pass, tested |
| Removing data | Only the lead removes a close; only sample work items are deleted from Jira | Pass, tested |
| Jira calls | Made as the signed-in user, so Jira permissions apply; the scheduled reminder runs as the app and only comments | Pass |
| Input | Values must be non-negative numbers in a unit of the right kind; text fields are trimmed and length-capped; evidence links must be https | Pass, tested |
| Rendering | React escapes all text; links render only for https URLs | Pass |
| Egress | No external calls; no egress permissions in the manifest | Pass |
| Time limits | Work items are created and removed in batches from the page so each call stays under Forge's 25-second limit | Fixed 19 Dec after a live timeout |
| Teamwork Graph | Page size ≤ 25 (API limit), parallel queries, 25-team cap, 10-minute cache, errors fall back to manual routing | Fixed 19 Dec after a live error |
| Checks | 78 of 78 planted data-entry errors flagged, 0 false alarms on honest figures | Pass, tested |

Known limits: Teamwork Graph only returns teams visible to the signed-in user; grid factors cover Nigeria and the UK only.
