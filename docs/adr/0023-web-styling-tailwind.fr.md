# 0023. Styles du web : Tailwind CSS sur les tokens Blocs

- **Statut** : Accepté
- **Date** : 2026-12-21
- **Pourquoi cette décision mérite un registre** : elle ajoute une dépendance de build au client web et change la façon dont chacune de ses pages est stylée.

## Contexte
Le client web avait un fichier CSS écrit à la main par fonctionnalité (`auth.css`, `WorkflowBuilderPage.css`, `AppShell.css`, …), au-dessus des tokens Blocs (`docs/design/tokens.css`, copié dans `web/src/styles/blocs.css`). Les mêmes boutons, champs, cartes et alertes étaient restylés dans chaque fichier, les noms de classes divergeaient, et changer la charte obligeait à modifier plusieurs fichiers. L'équipe a demandé de garder la charte Blocs et d'utiliser **Tailwind CSS** pour la refonte du web (#84, #239, #99, #240).

Contraintes du projet :
- Les tokens Blocs restent la seule source de vérité : `web/src/styles/blocs.css` doit rester identique à `docs/design/tokens.css` (`tests/tokens.test.ts`).
- Thème clair uniquement, WCAG 2.2 AA (contraste, focus, cibles de 24 px), vérifié par axe dans les tests Playwright.
- Build Vite 8 (ADR-0005), auto-hébergé, rien de chargé depuis un CDN (ADR-0006).

## Alternatives étudiées
- **Garder du CSS simple par fonctionnalité** : aucune dépendance, mais c'est ce qui a produit la duplication décrite plus haut.
- **CSS Modules** : noms isolés, mais les mêmes règles sont réécrites dans chaque module, et rien n'empêche une valeur hors des tokens.
- **Une bibliothèque de composants (MUI, Chakra, …)** : composants prêts à l'emploi, mais leur propre design system se heurte à la charte Blocs et pèse bien plus que nécessaire.

## Décision
- **Tailwind CSS 4** avec son plugin Vite (`tailwindcss`, `@tailwindcss/vite`).
- `web/src/styles/app.css` importe Tailwind et `blocs.css`, puis **remplace la palette et les arrondis par défaut de Tailwind** par les variables Blocs dans `@theme inline` (`bg-violet`, `text-secondary`, `rounded-2xl`, …) et ajoute l'échelle typographique Blocs en utilitaires (`type-screen-title`, `type-body`, …). Une couleur ou un arrondi hors charte n'a pas de classe.
- Les motifs répétés vivent dans de petits composants de `web/src/ui/` (`Button`, `TextField`, `Card`, `Alert`, `Switch`, …) et dans `ui/styles.ts`, pas dans du CSS global.
- Les seules règles globales sont dans `@layer base` : couleurs et police de la page, titres, liens et anneau `:focus-visible`.

## Conséquences
- ➕ Un seul endroit pour la charte : changer un token dans `docs/design/tokens.css` change toutes les pages.
- ➕ Plus de fichier CSS par fonctionnalité : un composant porte son propre style, et les styles inutilisés ne sont pas livrés.
- ➕ L'échelle typographique et les couleurs portent les noms de la charte : les maquettes se traduisent directement en classes.
- ➖ De longues chaînes `className` dans certains composants ; les composants partagés de `web/src/ui/` les gardent hors des pages.
- ➖ Une nouvelle dépendance à maintenir, et l'équipe doit apprendre les noms de classes Tailwind.
- ➖ Les couleurs et arrondis par défaut de Tailwind sont volontairement indisponibles : une valeur absente de la charte doit d'abord être ajoutée aux tokens.
