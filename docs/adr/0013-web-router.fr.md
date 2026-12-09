# 0013. Routeur du client web

- **Statut** : Proposé
- **Date** : 2026-12-09
- **Pourquoi cette décision mérite un registre** : on accède à chaque écran web par le routeur ; le changer plus tard veut dire toucher chaque page, chaque lien et chaque garde d'authentification.

## Contexte
L'ADR-0005 a choisi React + Vite (SPA, TypeScript strict) pour le client web sans nommer de routeur. M16a (#77) en a besoin avant les pages provisoires, et M17a (connexion), M18 (services), M19 (builder) et M20 (exécutions) reposent tous dessus.

Contraintes pour ce projet :
- SPA servie en fichiers statiques par Caddy avec repli sur `index.html` (ADR-0006) : routage côté client uniquement, pas de rendu serveur (le sujet déconseille les frameworks full-stack, ADR-0005).
- Une seule développeuse web, MVP le 14/12, rendu final le 18/01 : le routeur doit fonctionner dès le premier jour, avec peu de code répétitif.
- Pages derrière la connexion (redirection vers `/login` sans jeton), paramètres d'URL (`/workflows/:id`) et paramètres de recherche pour les filtres de l'historique des exécutions (F-monitoring).
- Le builder est découpé en chunk séparé (ADR-0005) : les routes doivent pouvoir être chargées à la demande.
- L'ADR-0009 a choisi des types qui font échouer `tsc` quand le contrat change. Un lien interne cassé devrait échouer de la même façon.
- WCAG AA : le focus et le titre de la page sont gérés à la navigation (dans notre layout, quel que soit le routeur).

Éléments de preuve : le 2026-12-09, nous avons construit la même application à 3 routes (layout avec navigation, `/`, `/workflows`, `/workflows/:id` qui lit le paramètre) sur notre configuration `web/` (Vite 8, React 19, TypeScript 7 strict, oxlint), une fois par routeur, puis renommé la cible d'un lien en `/workflowz` et relancé `tsc -b`.

| | React Router 8.5 (mode bibliothèque, `createBrowserRouter`) | TanStack Router 1.171 (routes en code) |
|---|---|---|
| Compile avec TypeScript 7 + Vite 8 | oui | oui |
| Poids ajouté (gzip, au-dessus des 68 kB de React seul) | +31 kB | +26 kB |
| Faute dans un lien (`/workflowz`) | compile, lien cassé à l'exécution | erreur `tsc`, avec « Did you mean `/workflows`? » |
| Paramètres d'URL typés | `useParams()` renvoie `string \| undefined` | `route.useParams()` typé depuis le chemin |
| Paramètres de recherche typés | non (analyse manuelle) | oui (`validateSearch`) |
| Garde d'authentification | `loader` + `redirect` | `beforeLoad` + `redirect` |
| Routes chargées à la demande | `lazy` | `lazy` / `createLazyRoute` |
| Licence | MIT | MIT |
| Rythme des versions | une majeure par an environ (v6 → v7 → v8) | 1.x depuis 2023, mineures fréquentes |

## Alternatives envisagées
- **React Router 8 (mode bibliothèque)** : le routeur React le plus utilisé, la configuration la plus simple, et celui de la plupart des tutoriels. Écarté pour ce projet car en mode bibliothèque les liens et paramètres ne sont pas typés : une route renommée casse à l'exécution, pas à `tsc`, ce qui va contre l'approche de l'ADR-0009. Ses routes typées demandent le mode framework (plugin Vite, conventions de fichiers, fonctionnalités orientées serveur), plus proche des frameworks full-stack écartés par l'ADR-0005.
- **wouter** : très léger (quelques kB). Écarté car il n'a ni liens typés, ni loaders, ni gardes : nous écririons davantage de code de routage nous-mêmes.
- **Pas de routeur (`history` + `switch` écrits à la main)** : écarté ; nous recoderions layouts imbriqués, chargement à la demande et gardes sans rien y gagner.

## Décision
**TanStack Router** (`@tanstack/react-router`) avec des **routes déclarées en code**, dans `web/` uniquement.

- Les routes sont déclarées dans `src/router.tsx` avec `createRootRoute` / `createRoute` ; le type du routeur est enregistré une fois (`declare module '@tanstack/react-router'`) pour que `<Link to>`, les paramètres et les paramètres de recherche soient vérifiés par `tsc`.
- Pas de routage par fichiers ni de `@tanstack/router-plugin` pour l'instant : un plugin de build et un fichier généré en moins. Nous pourrons y passer plus tard sans changer les pages.
- Les pages protégées sont sous une même route de layout dont le `beforeLoad` redirige vers `/login` sans jeton.
- La route du builder est chargée à la demande.
- La version est fixée avec `~` (mineure) et le changelog est lu avant chaque mise à jour.

## Conséquences
- ➕ Un lien faux, un paramètre manquant ou une route renommée est une erreur `tsc`, comme pour les changements de contrat de l'API (ADR-0009).
- ➕ Paramètres de recherche typés pour les filtres de l'historique, sans utilitaire d'analyse.
- ➕ Un peu plus léger que React Router dans notre test (+26 kB contre +31 kB gzip).
- ➖ Moins connu que React Router : moins de tutoriels et de réponses, et le client mobile (Expo Router) utilise d'autres concepts. Nous l'acceptons car le web n'a qu'une responsable.
- ➖ Les routes en code sont plus verbeuses (`getParentRoute` sur chaque route, un bloc `declare module`).
- ➖ Mineures fréquentes : nous fixons la version mineure et mettons à jour volontairement.
- ➖ Les types de routes peuvent ralentir `tsc` quand l'application grandit ; si cela devient gênant, nous passons au plugin par fichiers, qui génère l'arbre.
