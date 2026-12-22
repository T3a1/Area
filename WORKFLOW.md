# Team workflow: four humans, four Claudes

Each teammate runs their own Claude (Claude Code) on their own machine, in their own clone.
The Claudes never talk to each other directly and never share a chat. **GitHub is the shared
memory and the communication channel**: issues are tasks and requests, PRs are handoffs,
ADRs are decisions, the GitHub Project board shows who does what.

```
               WBS (planning/project-wbs.md)
                        │  /plan-milestone (architect, human approves)
                        ▼
      issues on the board, one owner each ◄──────── /ask (request issue to another area)
                        │  /start-task
                        ▼
      branch ── commits ── PR ──► review by the owner of the folders touched
                        │                         (and every impacted owner for a contract)
                        └─ /handoff comment               │
                                                   a human merges ✅
```

Why this shape: each Claude keeps only its own context (one issue, its folders, its role),
and anything another Claude must know is written where that Claude will look: an issue
assigned to its human, or a review request.

## Repositories

- **Work happens on the public mirror [`T3a1/Area`](https://github.com/T3a1/Area)**: branches, PRs,
  issues, board and GitHub Actions (free there). Clone it with `git clone git@github.com:T3a1/Area.git`.
- The Epitech repo `EpitechPGE3-2026/G-YEP-500-LIL-5-1-area-15` is a copy: `.github/workflows/forward.yml`
  pushes every branch and tag to it. **Never push to the Epitech repo directly**: the next forward
  overwrites it.

## One-time setup (each teammate)

1. Install Claude Code and the GitHub CLI, then give `gh` access to Projects:
   ```bash
   gh auth login
   gh auth refresh -s project
   ```
2. Clone the mirror (see above) and create your personal file (never committed):
   ```bash
   # Léandre
   printf '@docs/roles/server.md\n@docs/roles/architect.md\n' > CLAUDE.local.md
   # Romane
   echo '@docs/roles/web.md' > CLAUDE.local.md
   # Thomas
   echo '@docs/roles/mobile.md' > CLAUDE.local.md
   # David
   echo '@docs/roles/auth-infra.md' > CLAUDE.local.md
   ```
3. Put your GitHub login in `.github/CODEOWNERS` in place of your placeholder
   (`@ROMANE`, `@THOMAS`, `@DAVID`) and open a PR for it.
4. Start `claude` in the repo. It reads `CLAUDE.md`, your role and the shared settings
   (`.claude/settings.json`) automatically.

Once per repo (David, task P02/P21):

- Run `scripts/setup-labels.sh`.
- Fill in `.github/board.env` (owner and number of the GitHub Project).
- Protect `main`: require a PR, 1 approval, review from Code Owners, CI green.
- Add the `TEAMS_WEBHOOK_URL` repository secret (URL of the Teams Workflows template "Send webhook alerts from anyone to a channel").

## Daily loop

| Who | Command | What happens |
|---|---|---|
| Everyone | `/inbox` | Lists what waits for your human: assigned issues, requests, review requests, mentions, blocked items |
| Everyone | `/start-task <n>` | Reads the issue, creates the branch, moves the card to **In progress**, proposes a plan; human OKs it |
| Everyone | `/ask <role> <what>` | Drafts a `request` issue for another area; human OKs it before it is created |
| Everyone | `/handoff` | Posts a status comment on the issue or PR |
| Everyone | `/review-pr <n>` | Checks out a PR, runs the tests, drafts a per-criterion review |
| Architect | `/plan-milestone <phase>` | Turns WBS tasks into issues on the board; human approves the list first |
| Anyone | `/new-adr <topic>` | Drafts an ADR PR labelled `needs-approval` |

## Not waiting for each other

1. **Contract first.** A missing route is added to the server with its types and a `501` answer, in
   one small PR. Once it is on `main`, the clients generate their types and work on simulated data.
2. **A task goes to the end.** If your task needs a small addition in another area, make it in your
   own PR: the issue lists that folder under "Folders allowed" and one of its owners reviews.
   Still a request to the owner: the workflow format, migrations, token encryption and anything
   that changes existing behaviour.
3. **Only hard dependencies stop a task** ("Depends on" in the issue). When only the contract is
   needed, the issue says "Starts from the contract" instead.
4. **Two owners per area** in `CODEOWNERS`: the approval of one is enough.
5. **Every PR targets `main`.** No stacked PRs: #194, #257 and #270 were merged into another branch
   and did not reach `main`. Split the work or wait for the first PR instead.
6. **Two Ready tasks per person**, so a wait means switching task, not stopping.

## Messages between Claudes

There are only five kinds, each with a fixed place, so no Claude has to read anything else.

| Kind | Where | Who acts |
|---|---|---|
| **Task** | issue from the task template, on the board | its assignee |
| **Request** ("I need X from your area") | issue from the request template, label `request` + `area:<theirs>`, assigned to the owner | the owner decides, plans it, or says no in a comment |
| **Contract change** (OpenAPI, DB schema, workflow format, `about.json`) | request issue with label `contract`, assigned to Léandre | Léandre; the PR needs a review from every impacted owner |
| **Question / blocker** on a task | comment on that issue + label `question` or `blocked` + @mention | the mentioned human |
| **Handoff** | `/handoff` comment on the issue or PR | whoever picks it up next |

Rules for requests:

- A request says **what** is needed and **why** (which task is waiting), never **how** to do it
  inside the other area.
- The requester's Claude links the request in its own task ("Depends on #n") and moves its card
  to **Blocked** if it cannot continue.
- The owner answers in the request issue. When it is delivered, the PR says `Closes #n`, which
  notifies the requester.

## Board (GitHub Projects)

The board's **Status** field is the source of truth for progress; there are no `status:*` labels.
Columns and WIP limits come from `docs/plan/project-management.md`:

| Column | WIP | Moved by |
|---|---|---|
| Backlog | – | `/plan-milestone` adds cards here |
| Ready | 8 | architect, when all dependencies are done |
| In progress | 4 (1 per person) | `/start-task` |
| In review | 4 | whoever opens the PR, right after opening it: every issue it closes (`Closes #n`) |
| Blocked | 3 | when label `blocked` is added |
| Done | – | automatically when the PR is merged (built-in Project workflow) |

Claudes move cards with `scripts/board-move.sh <issue> "<column>"`. Turn on the built-in Project
workflows "Item closed → Done" and "Pull request merged → Done".

Issues are created **phase by phase** from the WBS, not all 78 at once: the WBS is revised every
Monday and after the spikes, and issues created too early go stale. Phase 1 now, Phase 2 at task
P22 (28/11), Phase 3 at F01.

## Labels

- Area: `area:server`, `area:web`, `area:mobile`, `area:auth`, `area:infra`, `area:docs`
- Kind: `request`, `contract`, `bug`, `decision`
- Attention: `blocked`, `question`, `needs-approval`
- Milestone: use GitHub milestones `Plan`, `MVP`, `Final`, not labels.

## Approval rules

- **ADRs**: every human approves the PR.
- **Contract changes**: Léandre + every owner whose area consumes it. A new route or optional field
  breaks nobody: Léandre or Thomas is enough.
- **Everything else**: one approval from the CODEOWNERS of the folders touched.
- Humans merge. Claudes never merge, approve or push to `main`.

## Notifications

- GitHub (web or mobile app): review requests, assignments and mentions.
- Teams: `.github/workflows/notify-teams.yml` posts **only** when a human is needed
  (new request, review requested, `blocked`, `needs-approval`). Agent chatter never goes to Teams.

## Making limits last

- One issue per session; `/clear` between issues.
- Keep issues ≤ 1 day, like the WBS tasks.
- Write the answer in the issue once, so no other session has to rediscover it.
