# TabBar

Main navigation of the app: Workflows, Services, History, Settings.

- Zone 96 high (padding 8 16 24) on `paper`; pill 64 high, `radius-full`, `surface`, padding 6, 4 equal columns, gap 4.
- Icons only, 22px stroke 2 (no text labels on mobile). Active tab: `ink` pill (`radius` 26), white icon. Idle: `icon-idle`.
- Each tab has an accessible label and `aria-current="page"` when active.
- Web (**Proposal**): same pill style as a top or side navigation, labels allowed.
