# AlertBanner

Black banner at the top of a screen for a problem that needs action.

- `ink` fill, `radius-2xl` (20), padding 14×16, gap 12, role `alert`.
- Warning triangle 22px in `alert-icon`; text 14/20 `paper`; inline action 14/700 `paper` ("Réparer").
- Message = what failed + what to do. Inline field errors use `ErrorMessage` (`danger` text) instead.
