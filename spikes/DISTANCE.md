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
| Kotlin + Compose | Thomas | #11 / #39 | 4, 5, 1 (+ 2, 3) | **3 / 3** | 2 | within 40 min | Blockers: machine JDK 25 too new for the Android toolchain (build run with JDK 21); emulator could not reach the host through `10.0.2.2` (worked around with `adb reverse`). OAuth with AppAuth, strings in Android resources. Details: [`mobile-compose/SPIKE.md`](mobile-compose/SPIKE.md). |
| React Native (Expo) | Thomas | #35 / #38 | 4, 5, 1 (+ 2, 3) | **3 / 3** | 1 | ~16 of 180 min | Blocker: a debug APK does not contain the JS bundle (crashes without Metro); a standalone APK needs `assembleRelease`, and release blocks cleartext HTTP. Strings outside Android resources. Details: [`mobile-react-native/SPIKE.md`](mobile-react-native/SPIKE.md). |
| Flutter | Thomas | #36 / #44 | 4, 5, 1 (+ 2, 3) | **3 / 3** | 2 | within 40 min | Blockers: the Flutter tool hung at first launch (CI detection probe, fixed with `BOT=false`); disk space (SDK ~2 GB plus Gradle caches). Single page of 125 lines, `flutter build apk --debug` 72 s warm. Details: [`mobile-flutter/SPIKE.md`](mobile-flutter/SPIKE.md). |
| Kotlin + Views (XML) | Thomas | #12 | | | | | Not run (see #12). |

All three candidates reached every step, so distance does not separate them: the choice rests on the blockers, the learning curve and the decision matrix (see ADR-0004).

All mobile candidates followed the same AI rules (Claude Code, same model and settings), with these differences: the React Native spike had a 3 h timebox (set in #35) instead of 40 min, and its starting prompt was the approved plan rather than the pasted step list (rule 2); the Flutter SDK was installed before the timer. See the AI section of each `SPIKE.md`.
