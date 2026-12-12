# Button

Primary, secondary, danger and text buttons. One primary button per screen, at the bottom, full width.

- **Primary**: height `control-xl` (56), `radius-2xl` (20), fill `ink`, text `paper` `button-l` (17/700).
- **Secondary**: height `control-l` (52), `radius-xl`/`radius-2xl`, 2px `ink` outline on `paper`, text 16/700.
- **Danger outline**: as secondary with `danger` outline and text ("Déconnecter Gmail").
- **Text danger**: no fill, `danger` 15/700, 44 high ("Supprimer ce workflow").
- Disabled: fill `control-off`. Loading: spinner in `paper`, button disabled.
- Label = a verb ("Créer le workflow"). Consumer provides the label and the action.
