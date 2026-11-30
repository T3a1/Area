# Spikes (proofs of concept)

> 🇫🇷 [README.fr.md](README.fr.md)

A spike is a **fixed slice of time spent buying information**, not building a feature. When the timer rings, you stop, working or not. Spikes are the practical evidence behind `docs/plan/tech-selection-*.md`.

## Rules

1. **One spike per person, one candidate per layer**: the provisional favourite of the layer's tech-selection document (table below).
2. Same timebox for every spike: **40 minutes**, setup excluded (see below).
3. Same target for every spike: the layer's steps marked **In the 40 min** (below), in order.
4. One folder per spike: `spikes/<layer>-<technology>/`, containing the code and a `SPIKE.md`.
5. Write `SPIKE.md` **immediately** when the timer rings.
6. Do not extend the timebox.

Why 40 minutes and one candidate per layer (changed on 30/11, the original plan was 3 hours and three candidates per layer): there was no time left for twelve 3-hour spikes before the plan defense. The spikes no longer compare candidates; they check that the favourite holds on the riskiest steps of its layer. The other candidates are scored by desk check only, with the same criteria (see `docs/plan/tech-selection-*.md`). Setup is done before the timer so that the 40 minutes go to those steps.

### Spikes

| Layer | Candidate | Why this one | Who | Issue |
|---|---|---|---|---|
| Back-end | NestJS | Provisional decision (ADR-0002); the spike checks the doubtful point, the OpenAPI contract test (C1), where ASP.NET Core scored higher on paper | Léandre | #6 |
| Persistence | PostgreSQL | Provisional decision (ADR-0003); deduplication and concurrent workers are the engine's hardest problem | David | #13 |
| Web | React + React Flow | Leads the provisional matrix (63 vs 54); Romane may switch to Svelte if the W6 score (team skill) decides otherwise | Romane | #9 |
| Mobile | Kotlin + Compose | Provisional decision (ADR-0004); OAuth redirect is the riskiest step | Thomas | #11 |

The other spike issues (#7, #8, #10, #12, #14) are left to their owners to close or keep for later; the auth spike (#15) moves to the MVP.

## Setup before the timer

Allowed before the timer, the AI may help, same for every spike:

- toolchain installed (Node.js, JDK / Android SDK, Docker…);
- empty project created with the official generator (`nest new`, `npm create vite`, Android Studio template…), builds and runs;
- PostgreSQL container running if the layer needs it.

Not allowed before the timer: any code for a target step.

## Targets per layer

Step numbers are fixed: the criteria in `docs/plan/tech-selection-*.md` refer to them.

### Backend (`spikes/backend-<tech>/`)
1. Server on the port read from the `PORT` environment variable (default 8080).
2. `GET /ping` → `200` with exact body `{"status":"ok"}`.
3. `POST /workflows` validating a small JSON body (reject invalid input with `400` and an error body).
4. OpenAPI description served + browsable UI, generated or written; it must include the `400` response.
5. One automated test that fails when the implementation and the OpenAPI description disagree.
6. Persist the workflow in PostgreSQL (or the persistence candidate) and read it back.
7. Bonus: a background job running every 30 s without any HTTP request.

**In the 40 min:** steps 3, 4, 5, then 6 if time is left.

### Web (`spikes/web-<tech>/`)
1. SPA built with Vite, calling `GET /ping` on a configurable server URL.
2. A 3-node graph (trigger → condition → reaction) editable **with the keyboard only**.
3. Two languages switchable at runtime.
4. Lighthouse / axe accessibility score recorded.

**In the 40 min:** steps 2 and 3, then 4 if time is left.

### Mobile (`spikes/mobile-<tech>/`)
1. Settings screen to set the server address, persisted.
2. Calls `GET /ping` and displays the result; error state if unreachable.
3. Two languages (follows system language).
4. Opens an OAuth authorization URL in a Custom Tab and receives the redirect (deep link).
5. Debug APK built from the command line (`./gradlew assembleDebug`).

**In the 40 min:** steps 4 and 5, then 1 if time is left.

### Persistence (`spikes/db-<tech>/`)
1. Store a workflow (variable number of nodes) and query "all enabled workflows whose trigger is X".
2. Two concurrent workers pick pending events **without processing the same one twice**.
3. Insert the same external event id twice: the second insert is rejected or ignored (deduplication).
4. Backup and restore with a single command.

**In the 40 min:** steps 3 and 2, then 4 if time is left.

## `SPIKE.md` template

```markdown
# Spike: <technology>
- Author(s):
- Date / timebox:
- Steps reached (1..n):
## Where we were when time ran out
## What consumed the most minutes
## What we would need to go further
## Security observations (auth libs, validation, defaults, known CVEs)
## AI (proposed, see below)
- Level of help: low / medium / high
- What the AI did well:
- Where it was wrong or invented an API:
## Verdict (1 line)
```

## `DISTANCE.md`

One table per layer, one row per spike. Our definition of **distance travelled** = number of **In the 40 min** steps fully reached within the timebox, weighted by how hard each step is for *our* project (OpenAPI contract test and deduplication count double), plus the number of blockers met. A short distance on the favourite is a signal to reopen the decision, not a failure.

Add this line under each table *(proposed)*: the spike followed the AI rules below.

## Running a spike with your Claude agent

Prerequisite: the one-time setup of `WORKFLOW.md` is done (your `CLAUDE.local.md` with your role, `gh` logged in, shared `.claude/settings.json`). Each spike is one issue on the board, assigned to you.

1. **Before the timer**: `git pull`, start `claude` in your clone, run `/inbox`, then `/clear`. Do the [setup](#setup-before-the-timer), nothing more.
2. **`/start-task <n>`**: Claude reads the issue, creates the branch, moves the card to **In progress** and proposes a plan. Check that the plan targets the folder `spikes/<layer>-<tech>/` and the steps above, then OK it.
3. **Start the timer (40 min)** and give the starting prompt, the same for every spike:
   > Spike for `<layer>`, technology = `<tech>`. Goal: reach as many of these steps as possible, in order, in `spikes/<layer>-<tech>/`: *(paste the layer's "In the 40 min" steps as written above)*.
4. **During the 40 min**: you drive, Claude assists. Run and read everything it produces. Keep a short log of blockers and of the AI's mistakes, which you will need for `SPIKE.md`.
5. **When the timer rings**: stop coding. Ask Claude to draft `SPIKE.md` from the template and your log; you write the verdict yourself.
6. **`/handoff`**: Claude commits to the branch, posts the status on the issue, and you open the PR (reviewed like any other PR).
7. **After the spike**: fill the layer's row in `DISTANCE.md`.

### AI usage rules *(proposed, to be validated by the team)*

The spike must measure the technology, not the AI. So the same rules apply to every spike:

1. **Same tool, same settings**: Claude Code, same model, shared `.claude/settings.json`.
2. **Same starting prompt**: the layer's steps copied as is, plus "technology = X". No improved prompt.
3. **The human drives, the AI assists**: you must be able to explain every line in the oral defence. A step whose code you do not understand does not count as reached.
4. **The timer includes the AI**: prompts, waits and fixes are in the 40 min. Before the timer, the AI may only help with the [setup](#setup-before-the-timer).
5. **Start from the empty project**: no code from another spike or from an earlier attempt.
6. **Trace AI usage** in the "AI" section of `SPIKE.md`. It is real data: a technology where the AI often errs will cost more in the MVP.
7. **In `DISTANCE.md`**: one line stating that the spike followed these rules.
