# Persona and use cases

> 🇫🇷 [personas-and-use-cases.fr.md](personas-and-use-cases.fr.md) · Status: **v1 (2026-12-14)**, describes the MVP

This page says **who AREA is for** and **what they automate with it**, then uses those needs to justify the services we built and the additional features we chose. The full list of candidate services is in [services-catalogue.md](services-catalogue.md); the features and their acceptance criteria are in [additional-features.md](additional-features.md).

## Persona: Inès, student project lead

| | |
|---|---|
| **Who** | Inès, 22, third-year student. She leads a team of 4 on a school project and maintains a small open source library with them. |
| **Tools she already uses** | GitHub for code and issues, Discord for the team, Gmail for school and contributors. |
| **What she does by hand today** | Reads every new issue to spot the urgent ones, pings the team on Discord, answers outside contributors, reminds everyone of the stand-up and of the weekly review. |
| **Frustrations** | An urgent bug seen a day late. Outside contributors who get no answer and leave. Reminders forgotten when she is busy. Copying the same text into three tools. |
| **Constraints** | No time to write and host scripts. Will not give her passwords to a third-party tool. Wants to see when an automation failed and why. |
| **Success for her** | The routine messages go out on their own, and she only steps in when a human decision is needed. |

## Use cases on the MVP

Each use case is a workflow that can be built today with the MVP building blocks:

| Kind | Available |
|---|---|
| Actions (triggers) | GitHub `new_issue` (outputs `repo`, `number`, `title`, `body`, `url`, `author`) · Timer `every` N minutes (outputs `time`, `tick`) |
| REActions | Discord `post_message` · GitHub `comment` · Gmail `send` |
| Condition | One comparison or one `all` / `any` group: `equals`, `not_equals`, `contains`, `exists`, `gt`, `lt` ([ADR-0008](../adr/0008-workflow-format.md)) |

### 1. Bug triage

*Need*: an urgent bug must reach the team within minutes, not the next day.

- **Trigger**: GitHub `new_issue` on `ines/library`.
- **Condition**: `{{ trigger.title }}` `contains` `critical`.
- **then**: Discord `post_message` in `#alerts`: "Critical: {{ trigger.title }} {{ trigger.url }}" → Gmail `send` to the person on call → GitHub `comment` on the issue: "Thanks, the team has been alerted."
- **else**: Discord `post_message` in `#triage`: "New issue: {{ trigger.title }}".
- *Time saved*: reading every issue as it arrives; the critical ones are acknowledged even at night.

This is our demo workflow: a trigger, a condition and several reactions on three services.

### 2. Welcoming outside contributors

*Need*: an outside contributor gets an answer the same day.

- **Trigger**: GitHub `new_issue` on `ines/library`.
- **Condition**: `all` of `{{ trigger.author }}` `not_equals` each team login.
- **then**: GitHub `comment`: "Thanks @{{ trigger.author }}! We answer within 48 h." → Gmail `send` to Inès: "Outside issue to answer: {{ trigger.url }}".
- *Time saved*: one manual answer per outside issue, and no contributor left waiting.

### 3. Daily stand-up reminder

*Need*: the asynchronous stand-up happens every day, even when Inès forgets.

- **Trigger**: Timer `every` 1440 minutes.
- **Condition**: none.
- **then**: Discord `post_message` in `#standup`: "Stand-up: done / doing / blocked, 3 lines each."
- *Time saved*: a small daily task, but the one most often forgotten.

### 4. Weekly review reminder

*Need*: everyone comes to the weekly review having updated their cards.

- **Trigger**: Timer `every` 10080 minutes (one week).
- **Condition**: none.
- **then**: Gmail `send` to the team: "Weekly review tomorrow: update your cards on the board." → Discord `post_message` in `#general` with the same reminder.
- *Time saved*: a reminder in two places, written once.

## Why these services

| Service | Use cases | Why this one |
|---|---|---|
| **GitHub** (OAuth2) | 1, 2 | Where the persona's work and its urgent events happen. Gives both an Action (new issue) and a REAction (comment), so a workflow can answer where the event came from. |
| **Discord** (bot) | 1, 2, 3, 4 | Where her team already talks; every use case ends there. A bot rather than a webhook, so a "new message" Action can be added later. |
| **Gmail** (OAuth2) | 1, 2, 4 | Reaches people outside Discord (person on call, contributors, school). Shares the Google client with Google sign-in. |
| **Timer** | 3, 4 | Everything recurring. Needs no account, so it also serves as the simplest demo trigger. |

From the catalogue, these four were built first because together they cover every use case above with three OAuth2 accounts or fewer. The other candidates answer needs the persona has less often: Google Calendar and Outlook (scheduling, mail on Microsoft accounts), Spotify (music sharing), Weather (only useful with a condition on the forecast).

## Why these additional features

| Feature | Owner | What it brings to Inès or the team | Use case or risk behind it |
|---|---|---|---|
| ENG-ADR | Romane | The team can explain and revisit each technical choice. | Four people deciding fast: without records, decisions are lost or remade. |
| ENG-EXT | Léandre | A new service is one new node, without touching the engine. | The gaps below (Calendar, Gmail Action) can be added quickly. |
| ENG-RETRY | Thomas | A failed reaction is retried, and a reaction is never run twice. | Use case 1: if Discord is down at night, the critical alert must still arrive, once. |
| SEC-CRYPTO | David | Her GitHub and Gmail tokens are encrypted in the database. | Constraint "no passwords to a third party": the tokens are the next most sensitive thing. |
| SYS-HEALTH | Romane | Whoever hosts AREA sees at once that the database or the scheduler is down. | All use cases stop if the database stops; self-hosted, nobody else watches it. |
| SYS-SECRETS | David | No client secret or key in the code, the history or the images. | Same constraint: a leaked OAuth secret would expose every user. |

## What the MVP cannot do yet

| Persona need | Missing piece |
|---|---|
| Forward a teacher's mail with an attachment to the team | A Gmail **Action** (new mail matching a filter); Gmail is only a REAction today |
| Plan a fixing session for a critical bug | Google Calendar `create_event` |
| Alert on a push to `main` or a new pull request | GitHub Actions other than `new_issue` |
| Triage by label instead of title | `labels` in the outputs of `new_issue` |
| Remind at 9:00 sharp rather than every N minutes | A Timer "every day at HH:MM" Action |

These are inputs for the feature revision at the MVP (M29) and for the services added in the final phase.
