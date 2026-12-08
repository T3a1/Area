# 0010. Versions et releases

- **Statut** : Accepté
- **Date** : 2026-12-08
- **Pourquoi cette décision mérite un registre** : le schéma de version, l'outil de release et la stratégie de merge changent la façon dont chaque membre merge une PR et ce que les évaluateurs voient de l'avancement du projet.

## Contexte
- Rien n'est versionné aujourd'hui : aucun tag, aucune GitHub Release, aucun changelog. `server/package.json` indique `0.0.1`, `web/package.json` `0.0.0`, `mobile/package.json` et `mobile/app.json` `1.0.0` : ces numéros ne veulent rien dire.
- Les commits suivent déjà Conventional Commits avec le numéro d'issue (`feat(server): persist hook cursor (#42)`), choisi dans [project-management.fr.md](../plan/project-management.fr.md) comme « utile pour les changelogs ». Les notes de version peuvent donc être générées au lieu d'être écrites.
- Les PR sont mergées avec des merge commits : chaque commit intermédiaire d'une branche (« wip », « fix typo ») arrive dans l'historique de `main`, et arriverait dans un changelog généré.
- Les trois parties sont livrées ensemble : serveur, web et mobile ne fonctionnent qu'ensemble, à travers la description OpenAPI (ADR-0009). La stack Compose (ADR-0006) les construit ensemble ; la CI pousse les images sur GHCR, taguées avec le SHA du commit.
- Règles d'équipe : les humains relisent et mergent, les Claude ne poussent jamais sur `main` et ne mergent pas. Une release doit donc passer par une PR qu'un humain merge.
- Dates : soutenance MVP le 14/12, soutenance finale le 18/01. Quatre étudiants, peu de temps pour l'outillage.
- Tâches concernées : #86 (M21a, build release mobile), #94 (M25, service de build de l'APK), F17 (CD).

## Alternatives envisagées
- **semantic-release** : calcule la version et publie à chaque push sur `main`. Mature, très utilisé (MIT). Écarté car une release se fait sans décision humaine, contre notre règle « les humains mergent », et il est conçu autour des paquets npm (plugins nécessaires pour un monorepo qui ne publie rien).
- **changesets** : chaque PR ajoute un petit fichier qui décrit son changement. Notes précises (MIT). Écarté : conçu pour des workspaces npm qui publient des paquets, et il ajoute une étape manuelle à chaque PR alors que nos commits portent déjà l'information.
- **Notes de version générées par GitHub** (`.github/release.yml`) : notes regroupées par labels de PR, aucun outil à installer. Écarté comme outil principal : la release, le tag et le numéro de version se font à la main, il n'y a pas de `CHANGELOG.md` dans le dépôt, et les notes dépendent de labels bien posés.
- **git-cliff** : générateur de changelog rapide et configurable (MIT/Apache-2.0). Écarté : il écrit seulement le changelog ; le tag, la montée de version et la GitHub Release seraient des scripts à maintenir.
- **Une version par partie** (`server-v0.3.0`, `mobile-v0.2.1`, mode manifest de release-please) : historique exact par partie. Écarté : les parties sont livrées et évaluées ensemble, des versions séparées demanderaient une table de compatibilité, et cela triple les PR de release.
- **Versions calendaires** (`2026.12.14`) : pas de réflexion sur la montée de version. Écarté : ne dit rien de la taille du changement, et SemVer est ce qu'attendent les évaluateurs.
- **Release candidates** (`v0.2.0-rc.1`) : une version d'essai avant une soutenance. Écarté à notre échelle : la PR de release ouverte montre déjà le contenu de la prochaine version, et la stack peut être testée depuis `main`.

## Décision
**Une seule version SemVer pour tout le dépôt, publiée avec [release-please](https://github.com/googleapis/release-please) (Apache-2.0, maintenu par Google) via une PR de release qu'un humain merge. Les PR sont mergées en squash avec un titre Conventional Commits.**

- **Schéma de version** : `vMAJOR.MINOR.PATCH`, un seul numéro pour le serveur, le web et le mobile. On reste en `0.x` jusqu'à la soutenance finale : `feat` monte MINOR, `fix` et `perf` montent PATCH, un changement cassant (`!` ou `BREAKING CHANGE:`) monte MINOR tant qu'on est en `0.x` (option `bump-minor-pre-major`). Le manifest part de `0.0.0`. Cibles : **`v0.1.0` pour la soutenance MVP (14/12)**, **`v1.0.0` pour la soutenance finale (18/01)** (forcée avec un pied de commit `Release-As: 1.0.0`).
- **Outil de release** : la GitHub Action `googleapis/release-please-action`, type de release `simple`, un seul paquet à la racine du dépôt :
  - à chaque push sur `main`, elle ouvre ou met à jour une « Release PR » avec la prochaine version et la nouvelle section de `CHANGELOG.md` ;
  - **merger cette PR, c'est la release** : elle crée le tag `vX.Y.Z` et la GitHub Release avec les mêmes notes ;
  - on la merge quand on veut une release : avant chaque soutenance, et pour un correctif qui mérite d'être livré entre-temps ;
  - `bootstrap-sha` est fixé au commit qui ajoute l'outil, pour que l'ancien historique en merge commits reste hors du premier changelog.
- **Stratégie de merge** : **squash merge uniquement** pour les PR vers `main` ; le titre de la PR devient le message du commit et doit être un Conventional Commit avec l'issue (`feat(mobile): server address screen (#86)`). Un check CI (`amannn/action-semantic-pull-request`) refuse une PR dont le titre ne suit pas le format. Types autorisés : `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `revert` ; scopes : `server`, `web`, `mobile`, `auth`, `infra`, `docs`.
- **Changelog** : `CHANGELOG.md` à la racine, en anglais, généré, jamais modifié à la main. Sections affichées : Features, Bug fixes, Performance, Reverts ; `docs`, `test`, `chore`, `ci` sont masqués. Chaque ligne renvoie à la PR et au commit.
- **Notes de version** : après la publication, la personne qui fait la release ajoute en tête de la GitHub Release une courte section **Highlights** écrite à la main (ce qu'un utilisateur peut maintenant faire, en quelques puces). release-please ne réécrit pas une release publiée.
- **Fichiers de la release** : à la création d'une release, le workflow construit l'APK release (comme dans l'ADR-0004, sans EAS) et le joint sous le nom `area-vX.Y.Z.apk` ; les images GHCR de ce commit reçoivent aussi le tag `vX.Y.Z`, en plus du SHA du commit (ADR-0006).
- **Version partout** : release-please met aussi à jour `server/package.json`, `web/package.json`, `mobile/package.json` et `mobile/app.json` (`expo.version`) dans la PR de release. Le serveur lit sa version dans `package.json` pour `info.version` de la description OpenAPI ; les deux clients l'affichent dans leur écran de réglages ou « à propos ». Le `versionCode` Android est calculé au build à partir de la version (`MAJOR*10000 + MINOR*100 + PATCH`), il augmente donc toujours.
- **Milestones** : les milestones GitHub correspondent aux versions (Milestone 2: MVP → `v0.1.0`), pour qu'une release renvoie aux issues qu'elle ferme.
- **Protection** : un ruleset sur `main` (PR obligatoire, CI verte, squash uniquement) et un ruleset de tags sur `v*` pour que seul le workflow de release crée les tags de version.
- **Qui fait quoi** : les workflows, rulesets et réglages du dépôt sont dans le périmètre de David (`.github/`) ; les tags d'images dans celui de Léandre (ADR-0006). Ils seront demandés avec `/ask` une fois cette ADR acceptée.

## Conséquences
- ➕ Chaque soutenance montre une release taguée avec un changelog lisible, un APK à télécharger et les issues fermées : l'avancement se voit sur GitHub sans explication.
- ➕ Personne n'écrit de notes de version à la main, à part les quelques lignes de Highlights ; les Conventional Commits que nous écrivons déjà suffisent.
- ➕ Une release reste une décision humaine (merger une PR), compatible avec nos règles de relecture.
- ➕ Un seul numéro de version à citer partout : APK, images, OpenAPI, rapports de bug.
- ➖ Le squash merge retire de `main` l'historique détaillé d'une branche (il reste dans la PR fermée). Accepté : la PR est l'unité que nous relisons et lions aux issues.
- ➖ Les titres de PR demandent de la rigueur ; un mauvais titre donne une mauvaise ligne de changelog. Atténué par le check CI ; un titre peut être corrigé avant le merge.
- ➖ Un correctif dans une partie fait monter la version des trois. Accepté : les parties sont livrées ensemble de toute façon.
- ➖ Une PR ouverte avec le `GITHUB_TOKEN` par défaut ne déclenche pas les autres workflows : la PR de release n'aurait jamais ses checks CI et le ruleset de `main` la bloquerait. Le workflow de release a besoin d'un token de GitHub App ou d'un token personnel à portée limitée, stocké en secret (David).
- ➖ Les numéros de version déjà présents dans les `package.json` et `app.json` sont remis au niveau de release-please dans la première PR de release.
