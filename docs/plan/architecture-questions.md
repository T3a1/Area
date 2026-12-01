# Architecture questions: one per member

> 🇫🇷 [architecture-questions.fr.md](architecture-questions.fr.md) · Status: **Final questions for the Plan defense (01/12)**

The subject asks each member to identify, at Plan, **one significant technical question** to investigate, and to defend at Final **one architectural decision** they materially contributed to (need, alternatives, evidence, decision, trade-offs, observed result). These questions are chosen so that each one leads to a defendable ADR.

| Member | Question | Why it matters | Investigation plan | Expected ADR |
|---|---|---|---|---|
| **Léandre** | How does the server know an event is new, so it never runs the same workflow twice? Example: the same Gmail email must not send the Discord message twice. | Without it, workflows fire repeatedly or miss events; it is the heart of the product. | Compare polling with stored cursor vs webhooks on GitHub and Gmail; prototype `UNIQUE (hook_id, external_event_id)` in the PostgreSQL spike; kill the server mid-poll and observe. | Hook scheduling and event deduplication |
| **David** | How do we keep access to the user's services (their GitHub or Google account) secure? In practice: where to store tokens, how to encrypt them, and what to do when they expire. | Tokens give access to users' accounts: they are the most sensitive data in the project. If they leak, or expire without being refreshed, workflows become dangerous or break. | Spike GitHub + Google OAuth on the chosen back-end; compare options to encrypt tokens in the database; test expiry, refresh and revocation on account deletion. | OAuth token storage and lifecycle |
| **Romane** | How do we let users build a workflow easily, even with the keyboard only? Choice between blocks linked with the mouse and a list of steps. | The builder is the core web screen and the hardest one to make accessible. | Prototype React Flow / Svelte Flow vs an accessible step list; test keyboard-only and screen-reader use; measure with axe. | Builder interaction model |
| **Thomas** | How do we do OAuth securely on Android (Custom Tabs, PKCE, redirect)? | On mobile, login goes through the browser then back into the app: this is where auth most often breaks, and where another app can intercept the login code. | Spike AppAuth with PKCE against Google; compare WebView vs Custom Tabs; compare custom-scheme vs App Link redirect; check the session is received in the app. | Mobile authentication flow |

Additional shared question (whole team, before MVP): **workflow data model**, how nodes, the single condition and key-path references are stored and validated so that "4 reactions" is not a structural maximum.
