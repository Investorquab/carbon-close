# Carbon Close

**The year-end close for your carbon numbers, inside Jira.**

▶ **[Watch the 2-minute demo](https://youtu.be/VSANB5OFWd4)** · **[Install it](https://investorquab.github.io/carbon-close/install/)** · [Try it in a minute](#try-it-in-a-minute)

Every company that reports its emissions runs the same scramble each year: someone emails facilities for the electricity bills, operations for the diesel logs, finance for the travel report, then pastes it all into a spreadsheet that nobody can trace a year later. Carbon Close turns that scramble into a close, the way finance closes its books:

- **Each figure is a Jira work item**, routed through **Teamwork Graph** to the team that owns it.
- **The owner answers in a panel** on the work item: value, unit, evidence. The unit is enforced (MWh is converted, kg on a litres line is refused).
- **Every value is checked** against last year. A change over ±50% or a missing evidence file is flagged, and the figure can't be accepted until the owner corrects it or gives a reason.
- **Only the close lead accepts** a figure. Every step is logged.
- **The report is footnoted.** Each tonne of CO2e points to its factor (with citation and licence), its evidence, who submitted it and who accepted it. It lives in Jira, in Confluence, and as a CSV.
- **A Rovo agent** answers "what's still missing for Scope 1?" or "why is this flagged?", and can *suggest* a correction. It never changes a figure: the owner approves or declines, and both steps are logged. The same actions are exposed as an **MCP server** (`rovo:mcp`).

Built for [Atlassian Codegeist 2026](https://codegeist2026.devpost.com/), Apps for Business Teams.

![The Carbon Close board in Jira: this year's emissions by scope, then every figure with its owning team, status, change on last year and footnoted tonnes](docs/images/board.png)

| The owner answers in the work item | The Rovo agent explains a flag | The footnoted report, also in Confluence |
|---|---|---|
| ![Carbon Close panel on a Jira work item with a +340% flag and the owner's reason](docs/images/owner-panel.png) | ![Rovo's Carbon Close agent explaining why the Lagos diesel figure is flagged](docs/images/rovo.png) | ![The Carbon Close report macro on a Confluence page](docs/images/confluence.png) |

_All screenshots are from a live Atlassian demo site running the sample year for a fictional company._

## Try it in a minute

1. [Install Carbon Close](https://developer.atlassian.com/console/install/ac5aaba2-c097-4a5d-afd7-dc7374e2eefe?signature=AYABeN1tcpj4J%2Btyhy1798G0oR4AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBYVa1ryogM6dM2yq8BFnzfwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKh3LHdd%2F02rDfd9vQIBEIA7pP0bw%2BGWk3Ut1yN0hBeBo7iwendyA9HyVovajKd63jT3jwTjRzAas9cVLAU5tpVfMtXyaCvMk%2FyaZBkAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgG7ztgJHaw1ZCzzLZzE1jT6AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM5S%2FnECwv0Plc8v5LAgEQgDtLR%2Fa5nyFn9AqTgho1PqTcQtHHnpV7c8EaTx5uWpsaKPLZEYKRnZrbtk2r64HE%2BaCdvuOise%2FozQ92LAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZUNZCgb65UuJspc87NEh4EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzsHFeElcMVtthPqv4CARCAO4BSXVR7FWwPul2Z5smwMPBKgRR6cvULTj6Qi51Fkabi%2BrQb3AZYoeu9ydaYK9E864%2BZa32oKAplWv9rAgAAAAAMAAAQAAAAAAAAAAAAAAAAAEyfBBhl5KWZjAOXSDJNVdT%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIpwzLNiWKfXrCeAZulKLRCOoHR1jgIqtOjnDDe0cplr2VIPx8XlI1Uzj9H4nX%2BP2IJgyzjt%2B0tjoaTzxzr5jd0x70%3D&product=jira&product=confluence) on a Jira site (Confluence optional, for the report macro). Your site admin approves the install.
2. Open **Apps → Carbon Close**, pick a Jira space and click **Start a sample year**. It creates 15 work items labelled `carbon-close-sample` for a fictional Lagos company, Adire Foods Ltd, with answers already coming in.
3. Open the flagged **Generator diesel, Lagos office** figure: +340% on last year. Open its work item and give a reason in the Carbon Close panel, or correct it.
4. Ask the **Carbon Close** agent in Rovo: *"What is still missing for Scope 1?"*
5. Accept the figure, then open the **Report** tab: every number has a footnote.
6. When you're done: **For judges → Remove this sample year** deletes the sample and its work items.

## How it fits together

```mermaid
flowchart LR
  Lead([Close lead]) -->|Start a year| Board[Jira page: board and report]
  Board -->|one work item per figure| Jira[(Jira work items)]
  TWG[(Teamwork Graph: teams and members)] -->|who owns it| Board
  Jira --> Panel[Owner panel on the work item]
  Panel -->|value, unit, evidence or reason| Engine{{Checks and calculation}}
  Engine -->|flag or submit| Board
  Rovo[Rovo agent and MCP tools] -->|explain, list missing, suggest| Engine
  Board -->|accept| Report[Footnoted report: Jira, Confluence, CSV]
```

## What it uses

| Atlassian | How Carbon Close uses it |
|---|---|
| Jira | Global page (board, report), issue panel (owner form), work items as requests, assignment, comments, transitions to done |
| Teamwork Graph | `atlassianUserInTeams` and `atlassianTeamMembers` curated queries to find the teams around the lead and their members, then route each figure |
| Rovo | An agent with five actions: close status, missing figures, explain a figure, suggest a correction, report a wrong answer |
| Rovo MCP | The four figure actions exposed as MCP tools for other agents and MCP clients |
| Confluence | A macro that renders the footnoted report on any page |
| Forge platform | Custom UI, resolvers, Key-Value Store, a weekly scheduled trigger for reminders |

## How a number is made

```
value entered → converted to the factor's unit → checked (±50% vs last year, evidence)
             → owner corrects or explains → lead accepts → value × factor = kg CO2e
```

Factors are versioned in [`data/factors/factors-2025.json`](data/factors/factors-2025.json):

- **Fuels, refrigerants, flights, car travel, UK grid:** UK Government GHG Conversion Factors for Company Reporting 2025 (DESNZ), flat file version 1, Open Government Licence v3.0. Each factor keeps its row ID from the flat file.
- **Nigeria grid electricity:** Ember yearly electricity data via Our World in Data (`carbon_intensity_elec`, 2025: 455.71 gCO2e/kWh), CC BY 4.0, pinned to commit `9fb7950`. This is a lifecycle intensity, slightly higher than a combustion-only factor; the report says so.

The checks catch every planted data-entry error in the test suite (78 of 78: ×1000 unit slips, extra or dropped digits, double counts, half a year missing) with no false alarms on honest figures (`test/calc.test.ts`).

## Permissions

| Scope | Why |
|---|---|
| `read:jira-work`, `write:jira-work` | Create, comment on and close the figure work items, as the signed-in user |
| `read:jira-user` | Show who you are and who owns a figure |
| `read:graph:user:atlassian`, `read:graph:team:atlassian` | Find teams and their members in Teamwork Graph |
| `storage:app` | Keep closes, figures and the trail in Forge storage |

No data leaves Atlassian: there are no external calls (no egress permissions).

To use the MCP tools from an outside client, an admin turns on **Expose tools to MCP-compatible apps** in admin.atlassian.com → Apps → Sites → Connected apps → Carbon Close → Details.

## Limits

- Templates cover Scope 1, Scope 2 and business travel (15 figures). Grid factors are included for Nigeria and the UK only.
- Teamwork Graph is in Preview, needs an org admin to install apps with its scopes, and returns only teams the signed-in user can see. Figures whose team can't be guessed from its name go to one of the lead's own teams, and the lead can reroute them.
- Evidence is recorded by file name or https link; attach the files to the work item itself.

## Develop

```bash
npm install && npm --prefix static/app install
npm run check          # typecheck, 25 tests, UI build
MOCK_BRIDGE=1 npm --prefix static/app run build   # local preview with the real engine and fake Jira
forge deploy -e development && forge install
```

```
src/domain     the engine: units, factors, checks, calculation, close service (no Forge imports, fully tested)
src/backend    Forge adapters: KVS store, Teamwork Graph teams, Jira REST, resolvers, Rovo actions, reminders
static/app     Custom UI (React): board, issue panel, report, Confluence macro
prompts        the Rovo agent prompt
data/factors   the cited, versioned emission factors
```

## More

- [Security and correctness audit](audit.md)
- [Privacy policy](PRIVACY.md)
- Issues and support: [GitHub issues](https://github.com/Investorquab/carbon-close/issues)

## Licence

MIT for the code. The factor data keeps its own licences (see above).
