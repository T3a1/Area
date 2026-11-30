# Spikes (proofs of concept)

> 🇫🇷 [README.fr.md](README.fr.md)

A spike is a **fixed slice of time spent buying information**, not building a feature. When the timer rings, you stop, working or not. Spikes are the practical evidence behind `docs/plan/tech-selection-*.md`.

## Rules

1. Same timebox for every candidate of a layer (default: **3 hours**, see below).
2. Same target for every candidate (below).
3. One folder per candidate: `spikes/<layer>-<technology>/`, containing the code and a `SPIKE.md`.
4. Write `SPIKE.md` **immediately** when the timer rings.
5. Do not extend the timebox for the technology you already like.

Why 3 hours: long enough to reach the OpenAPI and database steps where candidates really differ, short enough to run three candidates per layer before 27/11.

## Targets per layer

### Backend (`spikes/backend-<tech>/`)
1. Server on the port read from the `PORT` environment variable (default 8080).
2. `GET /ping` → `200` with exact body `{"status":"ok"}`.
3. `POST /workflows` validating a small JSON body (reject invalid input with `400` and an error body).
4. OpenAPI description served + browsable UI, generated or written; it must include the `400` response.
5. One automated test that fails when the implementation and the OpenAPI description disagree.
6. Persist the workflow in PostgreSQL (or the persistence candidate) and read it back.
7. Bonus: a background job running every 30 s without any HTTP request.

### Web (`spikes/web-<tech>/`)
1. SPA built with Vite, calling `GET /ping` on a configurable server URL.
2. A 3-node graph (trigger → condition → reaction) editable **with the keyboard only**.
3. Two languages switchable at runtime.
4. Lighthouse / axe accessibility score recorded.

### Mobile (`spikes/mobile-<tech>/`)
1. Settings screen to set the server address, persisted.
2. Calls `GET /ping` and displays the result; error state if unreachable.
3. Two languages (follows system language).
4. Opens an OAuth authorization URL in a Custom Tab and receives the redirect (deep link).
5. Debug APK built from the command line (`./gradlew assembleDebug`).

### Persistence (`spikes/db-<tech>/`)
1. Store a workflow (variable number of nodes) and query "all enabled workflows whose trigger is X".
2. Two concurrent workers pick pending events **without processing the same one twice**.
3. Insert the same external event id twice: the second insert is rejected or ignored (deduplication).
4. Backup and restore with a single command.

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

One table per layer comparing candidates. Our definition of **distance travelled** = number of target steps fully reached within the timebox, weighted by how hard each step is for *our* project (OpenAPI contract test and background jobs count double), plus the number of blockers met.

All candidates of a layer were built with the same AI rules (see below): add this line under each table *(proposed)*.

## Running a spike with your Claude agent

Prerequisite: the one-time setup of `WORKFLOW.md` is done (your `CLAUDE.local.md` with your role, `gh` logged in, shared `.claude/settings.json`). Each spike is one issue on the board, assigned to you, one issue per candidate.

1. **Before the timer**: `git pull`, start `claude` in your clone, run `/inbox`, then `/clear`. Prepare nothing else with the AI.
2. **`/start-task <n>`**: Claude reads the issue, creates the branch, moves the card to **In progress** and proposes a plan. Check that the plan targets the folder `spikes/<layer>-<tech>/` and the steps above, then OK it.
3. **Start the timer (3 h)** and give the starting prompt, the same for every candidate:
   > Spike for `<layer>`, technology = `<tech>`. Goal: reach as many of these steps as possible, in order, in `spikes/<layer>-<tech>/`: *(paste the layer's steps as written above)*.
4. **During the 3 h**: you drive, Claude assists. Run and read everything it produces. Keep a short log of blockers and of the AI's mistakes, which you will need for `SPIKE.md`.
5. **When the timer rings**: stop coding. Ask Claude to draft `SPIKE.md` from the template and your log; you write the verdict yourself.
6. **`/handoff`**: Claude commits to the branch, posts the status on the issue, and you open the PR (reviewed like any other PR). Then `/clear` before the next candidate.
7. **After every candidate of a layer**: the owner of the layer fills its table in `DISTANCE.md`.

### AI usage rules *(proposed, to be validated by the team)*

The spike must measure the technology, not the AI. So the same rules apply to every candidate:

1. **Same tool, same settings**: Claude Code, same model, shared `.claude/settings.json`.
2. **Same starting prompt**: the layer's steps copied as is, plus "technology = X". No improved prompt for the favourite.
3. **The human drives, the AI assists**: you must be able to explain every line in the oral defence. A step whose code you do not understand does not count as reached.
4. **The timer includes the AI**: prompts, waits and fixes are in the 3 h. Nothing prepared with the AI before the timer.
5. **No copying between spikes**: each candidate starts from zero, without code from another candidate.
6. **Trace AI usage** in the "AI" section of `SPIKE.md`. It is real comparison data: a technology where the AI often errs will cost more in the MVP.
7. **In `DISTANCE.md`**: one line stating that all candidates followed the same AI rules.
