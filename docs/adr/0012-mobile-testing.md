# 0012. Mobile test tooling

- **Status**: Proposed
- **Date**: 2026-12-09
- **Why this deserves a record**: every mobile task from M21 onwards needs tests (definition of done), and the test runner adds dev dependencies and a config that all later mobile code depends on.

## Context
ADR-0004 chose React Native with Expo (SDK 58, React 19.3, React Native 0.88, TypeScript 6) but no test tooling. `mobile/` has no test runner yet. The first mobile task (#86, M21a: server address screen) is blocked on this choice.

What the tests must cover for the MVP (14/12) and the final (18/01):
- plain TypeScript logic: server address validation, i18n tables (the role rules require a test that catches keys missing in one language);
- screens: type in a field, press a button, see an error or a result, as a user does;
- calls to native modules (AsyncStorage, `expo-auth-session`) replaced by mocks.

Constraints:
- Runs on a developer machine and in CI (`.github/workflows/ci.yml` already runs the `test` script of each component it touches) without an emulator or a device.
- One mobile developer who has never built an Android app: the setup must be small and well documented.
- No EAS cloud service.

Evidence (2026-12-09, #146): a copy of `mobile/` with one screen (a text field, a "Save" button, a check of `http(s)://`, a write to AsyncStorage) and two tests (invalid address shows an error, valid address is saved).

| | `jest-expo` 58.0.16 + Jest 30.5 + `@testing-library/react-native` 14.1 | Vitest 5.1 + `@testing-library/react-native` 14.1 |
|---|---|---|
| Install | `npx expo install jest-expo jest @types/jest @testing-library/react-native` (versions matched to SDK 58) | `npm i -D vitest` |
| Config | `"jest": { "preset": "jest-expo" }` in `package.json`, one setup file for the AsyncStorage mock | `vitest.config.mts` |
| Result | 2 tests pass in about 4 s | fails before any test runs: `SyntaxError: Unexpected token 'typeof'` (React Native ships Flow source code, which Vitest does not transform) |
| `tsc --noEmit` | passes once `"types": ["jest"]` is added to `tsconfig.json` (TypeScript 6 no longer loads every `@types` package by default) | not reached |
| Licence | MIT | MIT |

## Alternatives considered
- **Vitest**: the server already uses it (`server/package.json`), so one test runner for the whole repo would be simpler to review. Rejected for this project: React Native does not run under Vitest without extra transforms and mocks of the native modules that Expo does not maintain; our test failed on the first `import`. This would cost days we don't have before 14/12.
- **Jest with the plain React Native preset** (`@react-native/jest-preset`): what `jest-expo` builds on. Rejected because we would have to mock every Expo module by hand; `jest-expo` already does it.
- **End-to-end tests on an emulator (Maestro, Detox)**: they test the real APK, but need an Android emulator in CI and are slow. Not needed for the MVP; it can be reopened for M27 (end-to-end MVP workflow) if component tests are not enough.

## Decision
The mobile client is tested with **Jest** through the **`jest-expo`** preset, and screens are tested with **`@testing-library/react-native`** (RNTL).

- Dev dependencies installed with `npx expo install`, so their versions follow the Expo SDK: `jest-expo`, `jest`, `@types/jest`, `@testing-library/react-native`.
- `package.json`: `"test": "jest"` and `"jest": { "preset": "jest-expo", "setupFiles": ["./jest.setup.ts"] }`.
- `jest.setup.ts` holds the mocks of native modules (for example the official AsyncStorage mock).
- `tsconfig.json`: `"types": ["jest"]`.
- Test files sit next to the file they test: `serverAddress.ts` and `serverAddress.test.ts`.
- Screens are tested the way a user sees them: find elements by accessible label, role or text (`getByLabelText`, `getByRole`), act with `userEvent`, check what is on the screen. No snapshot tests.

## Consequences
- ➕ The official Expo setup: one preset, Expo modules already mocked, versions kept in step by `npx expo install`.
- ➕ Runs in a few seconds on a laptop and in the existing CI job, with no emulator.
- ➕ Tests that look for accessible labels and roles also check part of our accessibility work (WCAG AA, ADR-0004).
- ➖ Two test runners in the repo: Vitest on the server, Jest on mobile. Their APIs are nearly the same (`describe`, `test`, `expect`), but configs and mocks differ.
- ➖ RNTL 14 makes `render` asynchronous (`await render(...)`), and many examples online are written for older versions; we follow the RNTL 14 docs.
- ➖ These tests run in Node, not on Android: they do not catch native build or device problems (for example cleartext HTTP blocked in release). The release APK must still be checked on a device before each milestone.
