# 0005. Technologie du client web

- **Statut** : Accepté
- **Date** : 2026-12-07
- **Pourquoi cette décision mérite un registre** : le client web héberge le builder, l'écran le plus complexe du produit et le plus sensible en accessibilité.

## Contexte
Voir [tech-selection-frontend.fr.md](../plan/tech-selection-frontend.fr.md#partie-a--client-web). SPA uniquement (pas de framework full-stack), builder avec édition des nœuds et mapping de données, accessible au clavier, WCAG AA, deux langues.

Preuves : les deux candidats ont été testés en spike par Romane sur les trois mêmes étapes à risque (builder au clavier, i18n à l'exécution, audit axe) :
- **React + React Flow** ([`spikes/web-react/`](../../spikes/web-react/SPIKE.md), #9) : 3 étapes sur 3 en 40 min, 0 violation axe ; trois défauts d'accessibilité de React Flow 13, chacun corrigé par un contournement d'une ligne ; relier des nœuds au clavier demande un formulaire latéral.
- **Svelte 5 + Svelte Flow** ([`spikes/web-svelte/`](../../spikes/web-svelte/SPIKE.md), #10) : même résultat et même type de défauts ; le verdict du spike est que le choix dépend de la compétence de l'équipe (W6).

## Alternatives envisagées
- **Svelte 5 + Vite (SPA)** : expérience d'un membre, moins de code, Svelte Flow disponible ; écarté car les spikes n'ont trouvé aucune différence technique, et React garde l'écosystème le plus large pour le builder (React Flow, React Aria) et le même modèle de composants que le client mobile (ADR-0004).
- **Vue 3** : pas d'avantage décisif sur les deux autres pour cette équipe.
- **Angular** : trop lourd pour une seule personne à plein temps sur le web.
- **Next.js / SvelteKit SSR** : full-stack, déconseillé par le sujet.

## Décision
**React + Vite** (SPA, TypeScript strict), **React Flow** (`@xyflow/react`) pour le builder, `react-i18next` pour l'anglais et le français, client de l'API généré depuis l'OpenAPI, Playwright pour les E2E, axe-core en CI (`@axe-core/playwright`).

## Conséquences
- ➕ Écosystème le plus large pour l'édition de graphes et les composants accessibles ; meilleure note de la matrice (A.3, 63/65 hors W6).
- ➕ TypeScript et React partagés dans les têtes avec le client mobile (React Native, ADR-0004), tout en gardant deux bases de code séparées.
- ➖ React Flow 13 a des défauts d'accessibilité (description `keyboardDisabled` inversée, libellés d'arêtes en anglais, suppression uniquement avec Backspace) : on garde les contournements du spike et on fige la version jusqu'à une correction en amont.
- ➖ React Flow n'offre aucun moyen clavier de tracer une arête : le builder garde un formulaire latéral accessible pour relier les nœuds, ou se replie sur une liste d'étapes avec aperçu en graphe si les tests au lecteur d'écran échouent.
- ➖ Taille du bundle (528 kB, 173 kB gzip dans le spike) : le builder est découpé (code-split).
