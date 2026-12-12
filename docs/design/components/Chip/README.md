# Chip

Filter chips in a `tablist` (Services, History) and the segmented control (Language).

- Chip: 40 high, padding 0 16, `radius-2xl` (20), `label` 14/700. Selected: `ink` fill, `paper` text. Idle: `surface` fill, `ink` text.
- Segmented: white track (`radius-m`, padding 3), options 38 high `radius` 11, 13/700, selected `ink`.
- Expose the state (`aria-selected` / `accessibilityState.selected`).
