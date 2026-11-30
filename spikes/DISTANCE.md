# Distance travelled per spike

One table per layer, one row per spike (see `spikes/README.md`, plan in #32).

**Distance** = "In the 40 min" steps fully reached within the timebox, weighted: the OpenAPI contract test (back-end step 5) and deduplication (persistence step 3) count double. **Blockers** = problems that stopped progress on a step. A short distance on the favourite is a signal to reopen the decision, not a failure.

## Back-end (steps 3, 4, 5×2, 6 → max 5)

| Candidate | Who | Issue / PR | Steps reached | Distance | Blockers | Time used | Notes |
|---|---|---|---|---|---|---|---|
| NestJS | Léandre | #6 / #33 | 3, 4, 5, 6 | **5 / 5** | 0 | ~4 of 40 min | Contract test caught a real validation bug (`@ValidateNested` accepts a missing object). Problems solved in the timebox: parallel e2e files racing on table creation, a stale process during the manual check. Details: [`backend-nestjs/SPIKE.md`](backend-nestjs/SPIKE.md). |

The spike followed the AI rules, except rule 2 (the starting prompt was the agreed plan, not the pasted step list) and rule 3 (code reviewed by the human after the timer rather than driven step by step). See the AI section of `SPIKE.md`.

## Persistence (steps 3×2, 2, 4 → max 4)

| Candidate | Who | Issue / PR | Steps reached | Distance | Blockers | Time used | Notes |
|---|---|---|---|---|---|---|---|
| PostgreSQL | David | #13 | | | | | |

## Web (steps 2, 3, 4 → max 3)

| Candidate | Who | Issue / PR | Steps reached | Distance | Blockers | Time used | Notes |
|---|---|---|---|---|---|---|---|
| React + React Flow | Romane | #9 | | | | | |

## Mobile (steps 4, 5, 1 → max 3)

| Candidate | Who | Issue / PR | Steps reached | Distance | Blockers | Time used | Notes |
|---|---|---|---|---|---|---|---|
| Kotlin + Compose | Thomas | #11 | | | | | |
