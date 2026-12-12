# Charte graphique AREA Blocs

Charte graphique des clients AREA, direction « Blocs ». Une seule référence pour l'application Android (`mobile/`) et le client web (`web/`), pour que les deux ressemblent au même produit.

English version: [README.md](README.md). Version consultable en ligne (tokens, aperçus des composants) : https://claude.ai/artifact/VrCJUJfrmQ4xkNVQqhPLYH

- Maquettes (16 écrans + barre d'onglets) : https://claude.ai/artifact/JWEoKPwUMkHvSNfdPsbf9i#page-blocs
- Les valeurs de ce document viennent de ces maquettes. Une valeur proposée mais absente des maquettes est marquée **Proposition**.

## Contenu du dossier

| Chemin | Contenu |
|---|---|
| `README.md`, `README.fr.md` | Cette charte (EN, FR) |
| `charte-blocs.pdf`, `charte-blocs.fr.pdf` | Toute la charte en PDF (EN, FR) : couverture, charte, planches couleurs/typo/rayons, chaque composant avec son aperçu |
| `tokens.json` | Tous les tokens (couleur, typo, espacement, rayon, taille) : la référence |
| `tokens.css` | Les mêmes tokens en variables CSS et classes `.text-*`, générés depuis `tokens.json` |
| `assets/logo/` | Logo en SVG ; `assets/logo/png/` exports PNG (symbole 32, 48, 192, 512 ; logos complets) |
| `components/<Nom>/` | `README.md` + `README.fr.md` (règles) et `preview.html` (à ouvrir dans un navigateur) |

## 1. Principes

1. **Des blocs, pas d'habillage.** Le contenu vit dans de grands blocs pastel arrondis sur une page blanche. Ni ombre, ni dégradé, ni bordure autour des cartes.
2. **Encre et papier.** Un quasi-noir (`ink`) pour le texte et toutes les actions principales ; du blanc (`paper`) pour la page. La couleur vient uniquement des cinq pastels.
3. **La couleur a un sens.** Un pastel dit ce qu'est un bloc (déclencheur, réaction, réussite, échec), jamais une simple décoration.
4. **Une typo grande et grasse.** Une seule famille, Manrope, en graisses fortes (700–800) pour tout ce qu'on parcourt des yeux.
5. **Des mots simples.** Des phrases qu'un non-développeur comprend : « Seulement si le titre contient « critical » », jamais `trigger.title`.
6. **Accessible par défaut.** Texte à 4,5:1 ou plus, cibles tactiles de 48 px, un libellé sur chaque champ, un état jamais signalé par la couleur seule.

## 2. Logo

**Le pont.** Deux blocs, violet (l'**Action**) et menthe (la **REAction**), reliés par une arche jaune : AREA relie un service à un autre. Ensemble, les trois formes dessinent aussi un « A ». Le symbole est fait des mêmes blocs arrondis que l'interface, sur une tuile `ink`.

| Fichier | Usage |
|---|---|
| `area-mark.svg` | **Symbole principal** : le pont sur une tuile `ink`. Icône d'application, favicon, avatar |
| `area-lockup.svg` | Symbole + mot-symbole `ink`, sur fond clair (en-têtes, écran de connexion, documents) |
| `area-lockup-paper.svg` | Symbole + mot-symbole `paper`, sur `ink` |
| `area-wordmark.svg` | Mot-symbole `ink` seul, sur `paper`, `surface` ou un pastel |
| `area-wordmark-paper.svg` | Mot-symbole `paper` seul, sur `ink` |
| `area-mark-mono.svg` | Pont `ink` seul, sans tuile : impression une couleur, gaufrage |
| `area-mark-mono-paper.svg` | Pont `paper` seul, sans tuile, sur `ink` |

Fichiers : [`assets/logo/`](assets/logo/).

### Construction

- Pont sur une grille de 120 : arche de rayon extérieur 50, intérieur 14, épaisseur 36 ; pieds de 36 × 44, coins de rayon 10 ; 6 d'écart entre l'arche et les pieds.
- Tuile : carré de 120, coins de rayon 32 (27 %), fond `ink` ; le pont en occupe 77 %, centré.
- Les lettres du mot-symbole sont dessinées, pas tapées : ne jamais le refaire avec Manrope ou une autre police. Trait de 24 pour une hauteur de 100, écart entre lettres de 12.
- Logo complet : tuile de 100, écart de 24, mot-symbole de 56 de haut, centré sur la tuile.

### Couleurs

| Partie | Token | Contraste sur `ink` |
|---|---|---|
| Arche | `yellow` `#FFE58A` | 15,1:1 |
| Pied Action (gauche) | `violet` `#E4DEFF` | 14,6:1 |
| Pied REAction (droite) | `mint` `#D3F3E3` | 15,9:1 |
| Tuile | `ink` `#111111` | |

L'ordre ne change jamais : violet à gauche, menthe à droite, jaune au-dessus.

### Zone de protection et taille minimale

- Espace libre de chaque côté : au moins un quart du côté du symbole.
- Symbole : 24 px minimum (il reste lisible à 24 px). Logo complet : 120 px de large minimum. Mot-symbole seul : 64 px de large minimum.

### À ne pas faire

- Déformer, pivoter, détourer, ajouter une ombre ou un dégradé.
- Inverser les couleurs ou utiliser d'autres tokens ; utiliser le pont en couleur sans sa tuile `ink` (les pastels disparaissent sur fond clair : prendre `area-mark-mono.svg`).
- Retaper « AREA » dans une police pour en faire un logo.
- Poser le mot-symbole `ink` sur `ink`, ou le mot-symbole `paper` sur un fond clair.

### Icône Android

Icône adaptative : fond `ink`, premier plan le pont en couleur dans la zone sûre de 66 dp du canevas de 108 dp. Son branchement dans `mobile/app.json` est une tâche mobile à part.

## 3. Couleurs

### Base

| Token | Hex | Usage |
|---|---|---|
| `ink` | `#111111` | Texte, boutons principaux, onglet actif, interrupteur activé, bordures de champ |
| `paper` | `#FFFFFF` | Fond de page, texte sur `ink` |
| `surface` | `#F1F1F3` | Aplats neutres : bouton retour, barre d'onglets, puce inactive, encadré filtre, groupe de réglages, carte en pause |
| `text-secondary` | `#333333` | Texte secondaire **sur les pastels** |
| `text-muted` | `#555555` | Aides et légendes **sur `paper` ou `surface`** |
| `icon-idle` | `#444444` | Icônes des onglets inactifs |
| `control-off` | `#767676` | Interrupteur désactivé, texte indicatif (placeholder) |

Traits (décoratifs, ne portent jamais de sens) : `line` `#E0E0E4`, `line-soft` `#ECECEF`, `line-divider` `#DDDDDD`, `track` `#E3E3E6`, `handle` `#D0D0D4`.

### Pastels : ce que chacun signifie

| Token | Hex | Signifie | Services |
|---|---|---|---|
| `violet` | `#E4DEFF` | Déclencheur, bloc « Si » | GitHub, Discord |
| `mint` | `#D3F3E3` | Réactions, bloc « Alors », réussite | Horloge, Spotify |
| `yellow` | `#FFE58A` | Exécution relancée | Gmail, Google Agenda, Google |
| `pink` | `#FFD6D1` | Échec | Drive, Météo |
| `blue` | `#D6E8FF` | (aucun) | Outlook, Microsoft |

Règles :
- Le texte sur un pastel est en `ink` ou `text-secondary`, jamais en `text-muted`.
- Une carte en pause ou désactivée passe en `surface`.
- Un nouveau service prend le pastel de sa famille (même éditeur) ; sinon le moins utilisé.

### États

| Token | Hex | Usage |
|---|---|---|
| `success` | `#1B7A43` | Texte/icône de réussite sur `mint` ou `paper` ; pastille « serveur joignable » |
| `danger` | `#B3261E` | Erreurs, actions destructives (texte ou contour 2 px) |
| `warning-ink` | `#7A4E00` | Texte/icône « relancé » sur `yellow` |
| `accent` | `#4B3BD6` | Lien appuyé/survolé ; force de mot de passe « bon » |
| `strength-medium` | `#C26A00` | Barre de force « moyen » uniquement, jamais du texte |
| `alert-icon` | `#FFB4A8` | Icône d'alerte dans le bandeau noir |

Un état d'exécution associe toujours couleur, icône **et** mot : ✓ Réussi (`mint`/`success`), ! Échec (`pink`/`danger`), ↻ Relancé (`yellow`/`warning-ink`).

### Voiles

`overlay` `rgba(17,17,17,0.45)` derrière une feuille du bas (bottom sheet). `glass` `rgba(255,255,255,0.7)` et `glass-strong` `rgba(255,255,255,0.75)` pour les monogrammes, puces et badges posés sur un pastel.

### Contraste (WCAG 2.x, vérifié)

| Paire | Ratio |
|---|---|
| `ink` sur `paper` / `paper` sur `ink` | 18,9 |
| `ink` sur tout pastel | 14,2 – 15,9 |
| `text-secondary` sur tout pastel | 9,5 – 10,6 |
| `text-muted` sur `paper` / `surface` | 7,5 / 6,6 |
| `danger` sur `paper` / `pink` | 6,5 / 4,9 |
| `success` sur `paper` / `mint` | 5,4 / 4,5 |
| `warning-ink` sur `yellow` | 5,8 |
| `control-off` sur `paper` | 4,5 (limite : placeholder et interrupteur seulement) |

L'application Android vérifie ces paires dans `mobile/src/theme.test.ts`.

### Thème

Clair uniquement. L'application reste claire quand le téléphone est en mode sombre. Un thème sombre demanderait son propre ADR.

## 4. Typographie

Famille : **Manrope** (Google Fonts, graisses 500–800), repli `system-ui, sans-serif`. Sur Android, l'embarquer avec `expo-font` (demande un ADR : nouvelle bibliothèque). D'ici là, la police système sert de repli.

| Style | Taille / interligne | Graisse | Approche | Usage |
|---|---|---|---|---|
| `screen-title` | 34 / 40 | 800 | -1 px | Titre H1 des onglets et de la connexion |
| `block-label` | 34 / 36 | 800 | 0 | « Si » / « Alors » dans le détail |
| `hero-title` | 32 / 38 | 800 | -1 px | Titre dans un bloc d'accueil pastel |
| `detail-title` | 30 / 36 | 800 | -1 px | Titre d'un écran de détail |
| `section-title` | 26 / 32 | 800 | -0,5 px | État vide ; mot du bloc en création |
| `stat` | 24 / 30 | 800 | 0 | Chiffre d'une tuile de stats |
| `sheet-title` | 20 / 26 | 800 | 0 | Titre de feuille du bas |
| `card-title` | 18 / 22 | 800 | 0 | Carte de workflow, ligne d'étape dans un bloc |
| `tile-title` | 16 / 22 | 800 | 0 | Nom d'une tuile de service |
| `button-l` | 17 / 22 | 700 | 0 | Bouton principal |
| `body` | 16 / 24 | 400 | 0 | Paragraphes, valeur de champ |
| `row-title` | 15 / 21 | 700 | 0 | Ligne de liste, ligne de réaction |
| `body-s` | 15 / 22 | 400 | 0 | Sous-titre d'accueil, ligne de pied |
| `label` | 14 / 20 | 700 | 0 | Libellé de champ, puce, action en ligne |
| `caption` | 13 / 18 | 400 (600) | 0 | Détails, horodatages |
| `overline` | 12 / 16 | 800 | +1 px, MAJUSCULES | « QUAND », « ACTIONS » |
| `badge` | 11 / 14 | 800 | 0 | Badge d'état d'un service |

Règles : majuscule seulement en début de phrase (pas de Majuscule À Chaque Mot) ; seul `overline` est en capitales. Sur Android les tailles sont en `sp` et suivent la taille de texte du système : la mise en page doit s'agrandir, jamais couper.

## 5. Formes

Des blocs doux et arrondis. Plus l'élément est grand, plus le rayon est grand.

| Token | Valeur | Usage |
|---|---|---|
| `radius-xs` | 4 | Barre d'étapes (3 pour les barres de force) |
| `radius-s` | 12 | Monogramme de 40 px |
| `radius-m` | 14 | Monogramme de 44 px, listes du filtre, sélecteur segmenté |
| `radius-l` | 16 | Champs de texte, choix de la feuille du bas |
| `radius-xl` | 18 | Bouton secondaire, ligne de réaction, tuile de stats |
| `radius-2xl` | 20 | Bouton principal, bandeau d'alerte, puces |
| `radius-3xl` | 22 | Tuile de service, résumé du déclencheur, encadré filtre |
| `radius-4xl` | 24 | Carte de workflow, bloc de création, accueil, groupe de réglages |
| `radius-5xl` | 28 | Blocs du détail, coins hauts de la feuille du bas |
| `radius-full` | 999 | Barre d'onglets, onglet actif, interrupteur, avatar, puce serveur |

Les monogrammes de service ont un rayon d'environ 30 % du côté : 28→9, 36→11, 40→12, 44→14.

Illustration de l'état vide : quatre blocs de 120 px aux formes mélangées (carré r24, pilule r60, arche 60/60/24/24, contour pointillé 3 px `ink` avec un +).

Aucune ombre. La profondeur vient seulement de la couleur (bloc pastel sur `paper`, ligne blanche sur pastel).

## 6. Espacements et mise en page

Base de 4 px : `space-1` 4, `space-1.5` 6, `space-2` 8, `space-2.5` 10, `space-3` 12, `space-3.5` 14, `space-4` 16, `space-5` 20, `space-6` 24, `space-9` 36, `space-10` 40.

Cadre mobile : 390 × 844.
- Écrans à onglets : en-tête 36 en haut, 20 sur les côtés ; contenu 16 sur les côtés ; zone de barre d'onglets de 96 en bas.
- Écrans empilés (détail, création) : marges 40 en haut, 16 sur les côtés, 24 en bas ; écart 12–14.
- Formulaires (connexion, inscription) : 48/40 en haut, 24 sur les côtés ; écart 18 ; champs espacés de 12.
- Grilles : cartes de workflow sur 2 colonnes, écart 12 ; tuiles de service sur 2 colonnes, écart 10 ; stats sur 3 colonnes, écart 8.
- L'action principale est en bas de l'écran, sur toute la largeur.

Tailles : `control-xl` 56, `control-field` 54, `control-l` 52, `control-m` 48, `control-s` 44, puce 40, barre d'onglets 64, lignes ≥ 64, carte de workflow ≥ 176, tuile de service ≥ 112. Bordures de champ et de bouton contour : 2 px.

Cibles tactiles : 48 dp minimum sur Android. Les boutons ronds de 44 px des maquettes gardent une zone tactile de 48 px (`hitSlop`).

## 7. Iconographie

- Icônes au trait, viewBox 24×24, affichées à 18–24 px, trait de 2 à 2,8, extrémités et angles arrondis, `currentColor`. Pas d'icônes pleines, pas d'emoji.
- Jeu utilisé : chevron retour, chevron suivant, plus, croix ✕, triangle d'alerte, icônes d'onglets (workflows = trois lignes + point, services = 4 carrés arrondis, historique = horloge, paramètres = engrenage à 8 dents).
- **Les services sont représentés par des monogrammes, pas des logos** : deux lettres (GH, GM, DC…), graisse 800, sur un carré `glass` posé sur le pastel du service. Ne jamais copier un logo de marque.
- Les icônes sont décoratives (`aria-hidden`) ; c'est le contrôle qui porte le libellé.

## 8. Composants

Chacun a un aperçu en direct et ses règles dans la vue Composants.

| Composant | Valeurs clés |
|---|---|
| Button | Principal 56 / r20 / `ink` / 17-700 ; Secondaire 52 / r18-20 / contour 2 px `ink` ; Contour danger ; Texte danger |
| IconButton | Rond 44 `surface` (retour, fermer) ; 52 r18 `ink` (nouveau workflow) |
| TextField | Libellé 14-700 au-dessus, champ 52–54 / r16 / 2 px `ink` / 16 |
| Select | Comme un champ ; 48 / r14 dans l'encadré filtre |
| WorkflowCard | Pastel, r24, marge 14, min 176, monogramme + interrupteur, nom 18-800 |
| ServiceTile | Pastel, r22, marge 12, min 112, monogramme + badge |
| Block | « Si » `violet` / « Alors » `mint`, r28 (détail) ou r24 (création) |
| FilterBox | `surface`, r22, « Seulement si… », 2 listes + valeur (48, r14) |
| Chip | Hauteur 40, r20, active `ink`/`paper`, inactive `surface`/`ink` |
| Switch | 48×28 (56×32 dans le détail), `ink` activé, `control-off` désactivé, curseur blanc |
| TabBar | Pilule de 64 sur `surface`, 4 onglets icône seule, actif = pilule `ink` |
| ListRow | ≥ 64, titre 15-700, détail 13 `text-muted`, trait `line` |
| AlertBanner | `ink`, r20, `alert-icon`, texte blanc, action en ligne |
| StatusBadge | Carrés `mint` ✓ / `pink` ! / `yellow` ↻ + mot |
| StepBar | 3 segments de 8 de haut r4, `ink` fait / `track` à faire, « 2/3 » |
| BottomSheet | Voile, `paper`, coins hauts r28, poignée 40×5, choix 56 r16 pastel |

## 9. Ton et contenu

- Français d'abord, anglais ensuite ; chaque texte est traduit (dans les deux clients).
- Vouvoiement, phrases courtes, verbes sur les boutons (« Créer le workflow », « Se connecter », « Réparer »).
- Le modèle SI / ALORS se dit **Si** / **Alors** (EN : **If** / **Then**), et le filtre **Seulement si…** (EN : **Only if…**).
- Une erreur dit ce qui s'est passé et quoi faire : « Sauvegarde Drive a échoué : reconnectez Google. »
- Temps relatifs : « il y a 12 min », « hier, 18:40 ».

## 10. Dans le code

### Web (variables CSS)

```css
:root {
  --ink: #111111; --paper: #FFFFFF; --surface: #F1F1F3;
  --text-secondary: #333333; --text-muted: #555555; --control-off: #767676;
  --violet: #E4DEFF; --yellow: #FFE58A; --mint: #D3F3E3; --pink: #FFD6D1; --blue: #D6E8FF;
  --success: #1B7A43; --danger: #B3261E; --warning-ink: #7A4E00; --accent: #4B3BD6;
  --radius-l: 16px; --radius-xl: 18px; --radius-2xl: 20px; --radius-4xl: 24px; --radius-5xl: 28px;
  --font-sans: Manrope, system-ui, sans-serif;
}
```

La liste complète est dans `tokens.css` (à importer tel quel) et `tokens.json`.

### Mise en page web (Proposition)

Les maquettes sont uniquement mobiles. Adaptation suggérée pour `web/` :
- Mêmes tokens et composants ; colonne de contenu de 1120 px maximum, marge latérale de 24.
- Cartes de workflow et tuiles de service : `grid-template-columns: repeat(auto-fill, minmax(240px, 1fr))`.
- La barre d'onglets devient une navigation en haut ou à gauche, avec le même style de pilule (actif = pilule `ink`).
- Éditeur de workflow : blocs « Si » et « Alors » côte à côte au-delà de 960 px, empilés en dessous.
- La feuille du bas devient une boîte de dialogue centrée (r28 sur les quatre coins) au-delà de 640 px.
- Focus clavier : contour 2 px `accent` décalé de 2 px.

### Android

`mobile/src/theme.ts` contient les tokens déjà utilisés (`colors`, `spacing`, `radius`, `fontSize`, `fontWeight`, `minTouchSize`). Les nouvelles valeurs de cette charte y sont ajoutées quand un écran en a besoin.

## 11. Sources

- Artifact des maquettes (lien plus haut) : un plan de travail par écran, valeurs reprises telles quelles.
- Dossier dans le dépôt : `docs/design/`.
- Toute modification de cette charte passe par une PR relue par les deux responsables des clients (Thomas, Romane).
