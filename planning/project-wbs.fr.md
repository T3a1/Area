# WBS du projet (découpage en tâches)

> 🇬🇧 [project-wbs.md](project-wbs.md) · État : **v3 (2026-12-21)**, phase 3 replanifiée après le MVP : revu chaque lundi ; les changements sont notés en bas. Architecture : [`docs/architecture.fr.md`](../docs/architecture.fr.md).

Les durées sont en jours ouvrés (0,5 = une demi-journée). Les tâches marquées 🔴 sont sur le **chemin critique** : si l'une glisse, un jalon glisse. Les responsables suivent la répartition convenue : Romane (web, accessibilité), Léandre (serveur, moteur, Docker), Thomas (mobile), David (auth, CI, secrets).

## Phase 1 : Plan (23/11 → 01/12)

| ID | Tâche | Responsable | Jours | Prédécesseurs | Début | Fin | Crit. |
|---|---|---|---|---|---|---|---|
| P01 | Inscrire l'équipe à toutes les soutenances (limite 29/11 23:42) | Tous | 0,1 | — | 23/11 | 23/11 |  |
| P02 | Structure du dépôt, protection de `main`, board GitHub Project avec limites de WIP | David | 0,5 | — | 23/11 | 23/11 |  |
| P03 | Lire le sujet ensemble, fixer les critères par couche et la timebox des spikes | Tous | 0,5 | — | 23/11 | 23/11 | 🔴 |
| P04 | Spike back-end : NestJS | Léandre | 0,5 | P03 | 24/11 | 24/11 | 🔴 |
| P05 | Spike back-end : ASP.NET Core | David | 0,5 | P03 | 24/11 | 24/11 |  |
| P06 | Spike back-end : FastAPI | Thomas | 0,5 | P03 | 24/11 | 24/11 |  |
| P07 | Spike web : React + React Flow | Romane | 0,5 | P03 | 24/11 | 24/11 |  |
| P08 | Spike web : Svelte + Svelte Flow | Romane | 0,5 | P03 | 25/11 | 25/11 |  |
| P09 | Spike mobile : Kotlin + Compose (+ redirection AppAuth) | Thomas | 0,5 | P03 | 25/11 | 25/11 |  |
| P10 | Spike mobile : Kotlin + Views (XML) | Thomas | 0,5 | P03 | 25/11 | 25/11 |  |
| P11 | Spike persistance : PostgreSQL (déduplication, SKIP LOCKED, sauvegarde) | Léandre | 0,5 | P04 | 25/11 | 25/11 | 🔴 |
| P12 | Spike persistance : MongoDB | David | 0,5 | P05 | 25/11 | 25/11 |  |
| P13 | Spike auth : login OIDC Google + OAuth GitHub sur le candidat back-end | David | 0,5 | P04 | 26/11 | 26/11 |  |
| P14 | Rédiger chaque `SPIKE.md` et `spikes/DISTANCE.md` | Tous | 0,5 | P04–P12 | 26/11 | 26/11 | 🔴 |
| P15 | Noter les matrices chacun de son côté, discuter les écarts > 2 points | Tous | 0,5 | P14 | 26/11 | 26/11 | 🔴 |
| P16 | Finaliser les 3 documents de choix techno (back, front, persistance) | Léandre, Romane, Thomas | 0,5 | P15 | 27/11 | 27/11 | 🔴 |
| P17 | Passer les ADR 0002–0005 en Accepté (ou les réviser) | Romane | 0,5 | P16 | 27/11 | 27/11 | 🔴 |
| P18 | Relire le catalogue de services : garder ceux que l'équipe utilise vraiment | Tous | 0,5 | P13 | 26/11 | 26/11 |  |
| P19 | Sélection des features et responsables (fait : 9 points) | Tous | 0,25 | — | 23/11 | 23/11 |  |
| P20 | Chaque membre réécrit sa question d'architecture | Chaque membre | 0,25 | P14 | 27/11 | 27/11 |  |
| P21 | Document de gestion de projet + board configuré | David | 0,5 | P02 | 27/11 | 27/11 |  |
| P22 | Relire ce WBS, charger chaque tâche dans GitHub Projects avec responsable, dates et dépendances | Léandre | 1 | P16, P18, P19 | 28/11 | 28/11 | 🔴 |
| P23 | Répétition de la soutenance Plan et relecture finale | Tous | 0,5 | P17, P20, P21, P22 | 30/11 | 30/11 | 🔴 |
| ◆1 | **Jalon 1 : soutenance Plan** | Tous | — | P23 | 01/12 | 01/12 | 🔴 |

## Phase 2 : MVP (01/12 → 14/12)

| ID | Tâche | Responsable | Jours | Prédécesseurs | Début | Fin | Crit. |
|---|---|---|---|---|---|---|---|
| M01 | Squelette du monorepo (`server/`, `web/`, `mobile/`) + Docker Compose minimal avec PostgreSQL | Léandre | 1 | P17 | 01/12 | 01/12 | 🔴 |
| M02 | CI : lint + tests + build par composant sur chaque PR, échec visible | David | 1 | M01 | 02/12 | 02/12 |  |
| M03 | `.env.example` + gitleaks en CI (SYS-SECRETS v1) | David | 0,5 | M02 | 03/12 | 03/12 |  |
| M04 | Schéma de base v1 + migrations (utilisateurs, identités, abonnements, jetons, workflows, exécutions, événements) | Léandre | 1 | M01 | 02/12 | 02/12 | 🔴 |
| M05 | Auth locale : inscription, confirmation par mail, connexion, sessions | David | 1,5 | M04 | 03/12 | 04/12 |  |
| M06 | Connexion OIDC avec Google | David | 1 | M05 | 05/12 | 05/12 |  |
| M07 | Framework d'abonnement OAuth2 + stockage chiffré des jetons (SEC-CRYPTO v1) | David | 2 | M05 | 06/12 | 07/12 |  |
| M08 | Interface de nœud + registre (ENG-EXT) | Léandre | 1 | M04 | 03/12 | 03/12 | 🔴 |
| M09 | `about.json` généré depuis le registre | Léandre | 0,5 | M08 | 04/12 | 04/12 |  |
| M10 | Modèle de workflow + validation à l'enregistrement (structure, key paths) | Léandre | 1,5 | M08 | 04/12 | 05/12 | 🔴 |
| M11 | Moteur : chaîne linéaire, condition, substitution par key path, enregistrement des exécutions | Léandre | 2 | M10 | 06/12 | 07/12 | 🔴 |
| M12 | Ordonnanceur de hooks : polling, curseur, déduplication | Léandre | 1,5 | M11 | 08/12 | 09/12 | 🔴 |
| M13 | Services du MVP : GitHub (nouvelle issue, commentaire), Gmail (envoi), Discord (message), Timer | David | 2 | M07, M08 | 08/12 | 09/12 |  |
| M14 | OpenAPI servi + Swagger UI + test de contrat en CI | Thomas | 1 | M02 | 03/12 | 03/12 |  |
| M15 | `GET /health` v1 (SYS-HEALTH) | Romane | 0,5 | M01 | 03/12 | 03/12 |  |
| M16 | Web : mise en place, routage, design tokens, i18n (2 langues), axe en CI | Romane | 1,5 | M01 | 01/12 | 02/12 |  |
| M17 | Web : écrans inscription / connexion / connexion Google | Romane | 1,5 | M16, M05 | 04/12 | 05/12 |  |
| M18 | Web : page des services (s'abonner / se désabonner) | Romane | 1 | M17, M07 | 09/12 | 09/12 |  |
| M19 | Web : builder v1 (trigger, condition, réactions, sélecteur de key path) | Romane | 3 | M17, M10 | 06/12 | 08/12 | 🔴 |
| M20 | Web : liste des workflows + historique des exécutions | Romane | 1 | M11 | 10/12 | 10/12 |  |
| M21 | Mobile : mise en place du projet Expo (React Native, TypeScript, `expo prebuild`), réglage de l'adresse serveur, tables de textes i18n, composants de base | Thomas | 1,5 | M01 | 01/12 | 02/12 |  |
| M22 | Mobile : client API TypeScript généré + écrans d'auth (dont Google via `expo-auth-session`, PKCE) | Thomas | 2 | M21, M05, M14 | 05/12 | 06/12 |  |
| M23 | Mobile : abonnement aux services (Custom Tabs via `expo-web-browser`) | Thomas | 1,5 | M22, M07 | 08/12 | 09/12 |  |
| M24 | Mobile : liste des workflows, activer/désactiver, exécutions | Thomas | 1,5 | M23, M11 | 09/12 | 10/12 |  |
| M25 | Docker Compose complet + service de build de l'APK (build release `assembleRelease`, sans EAS) | David | 1 | M02, M21 | 10/12 | 10/12 |  |
| M26 | ADR : moteur de workflows, déduplication des hooks, stockage des jetons | Romane, Léandre | 0,5 | M12 | 10/12 | 10/12 |  |
| M27 | Workflow MVP de bout en bout (trigger + 2 réactions + 1 condition) sur les deux clients | Tous | 1 | M12, M13, M19, M24, M25 | 11/12 | 11/12 | 🔴 |
| M28 | Documentation technique v1 + plan mis à jour + analyse des changements | Léandre, David | 1 | M27 | 12/12 | 12/12 | 🔴 |
| M29 | Décider de la (dernière) révision de la sélection de features | Tous | 0,25 | M27 | 12/12 | 12/12 |  |
| M30 | Répétition MVP + enregistrement de secours de la démo | Tous | 0,5 | M28 | 13/12 | 13/12 | 🔴 |
| ◆2 | **Jalon 2 : soutenance MVP** | Tous | — | M30 | 14/12 | 14/12 | 🔴 |

### Bilan du MVP (14/12)

Les dates prévues ci-dessus sont la référence et restent pour comparaison. La date réelle est le jour où la dernière issue de la tâche a été fermée ; la preuve est l'issue (et sa PR).

| ID | Fin prévue | Réel | Preuve | Note |
|---|---|---|---|---|
| M01 | 01/12 | 08/12 | #56 | Commencé une fois la stack acceptée (07/12) |
| M02 | 02/12 | 09/12 | #57, #123 | |
| M03 | 03/12 | 14/12 | #58 | gitleaks analyse chaque PR (#255) ; l'analyse de tout l'historique passe en F08 |
| M04 | 02/12 | 09/12 | #59 | |
| M05 | 04/12 | 12/12 | #60, #61 | |
| M06 | 05/12 | 13/12 | #62 | |
| M07 | 07/12 | 11/12 | #63, #64 | Connexion Gmail et renouvellement des jetons ajoutés le 14/12 (#217) |
| M08 | 03/12 | 09/12 | #65 | |
| M09 | 04/12 | 09/12 | #66 | Noms affichés, icônes et schémas des nœuds ajoutés le 13/12 (#187, #207) |
| M10 | 05/12 | 11/12 | #67, #68 | |
| M11 | 07/12 | 11/12 | #69, #70 | |
| M12 | 09/12 | 11/12 | #71, #72 | Chaîne moteur M04 → M12 faite en 3 jours au lieu de 8 |
| M13 | 09/12 | 11/12 | #73, #74 | |
| M14 | 03/12 | 11/12 | #75 | |
| M15 | 03/12 | 15/12 | #76 | Vérifications de la base et de l'ordonnanceur des hooks, 503, borne d'1 s (#266) ; la vérification OIDC (#263) est approuvée dans #270 mais mergée dans une autre branche, pas sur `main` : voir F09 |
| M16 | 02/12 | 13/12 | #77, #78, #211 | Charte Blocs appliquée (non prévue, voir le journal) |
| M17 | 05/12 | 14/12 | #79, #80 | |
| M18 | 09/12 | 14/12 | #81 | |
| M19 | 08/12 | 14/12 | #82, #83, #84, #239 | Canevas remplacé par un formulaire en trois étapes (voir le journal) |
| M20 | 10/12 | 13/12 | #192, #85 | |
| M21 | 02/12 | 12/12 | #86, #87 | |
| M22 | 06/12 | 13/12 | #88, #89 | |
| M23 | 09/12 | 14/12 | #90, #91 | |
| M24 | 10/12 | en partie | #92, #186 faites ; #93 (historique des exécutions) ouverte | |
| M25 | 10/12 | 09/12 | #94 | Fait par David, un jour en avance |
| M26 | 10/12 | en partie | #95 faite (ADR-0015) ; #96 ouverte | L'équipe a décidé le 21/12 d'accepter l'ADR-0014 et les autres ADR proposés |
| M27 | 11/12 | en partie | #99 faite ; #97, #98, #100 ouvertes | |
| M28 | 12/12 | en partie | #101 faite le 14/12 ; #102 ouverte | La partie auth (#257) a été mergée dans la branche de #250, pas dans `main` : voir F19 |
| M29 | 12/12 | ouverte | #103–#106 | |
| M30 | 13/12 | ouverte | #107–#110 | |

## Phase 3 : Produit final (15/12 → 18/01)

Plan revu le 21/12. Pendant les vacances (**22/12 → 03/01**), chacun travaille selon ses disponibilités : les tâches ont un ordre, pas de date. Les dates fixes reprennent le **04/01**. Le week-end du **09–10/01** sert de marge.

- **Prendre ses tâches de haut en bas.** Celles marquées « en premier » passent avant les autres : elles débloquent le reste de l'équipe.
- **Les dépendances dures** sont les seules qui arrêtent une tâche. Pour tout le reste, on part du contrat d'API.
- **La référence** est l'estimation du plan initial, gardée pour comparaison.

| ID | Tâche | Responsable | Jours | Référence | Dépendances dures | Période | Crit. |
|---|---|---|---|---|---|---|---|
| F01 | Rétrospective MVP + mise à jour du plan (cette révision) | Tous | 0,25 | 0,5 | ◆2 | 21/12 | 🔴 |
| F23 | PR de contrat : routes dead letter (liste, rejeu), routes de connexion Microsoft, leur migration ; `501` tant que ce n'est pas implémenté | Léandre | 0,5 | nouveau | — | en premier | 🔴 |
| F24 | Fournisseurs OAuth pour Google Calendar, Outlook, Spotify et la lecture Gmail ; applications créées chez les fournisseurs ; variables documentées | David | 0,5 | nouveau | — | en premier | 🔴 |
| F25 | Règles d'équipe contre l'attente (seconds responsables, contrat d'abord), issues de cette phase | Léandre | 0,5 | nouveau | — | en premier |  |
| F09 | SYS-HEALTH : amener la vérification OIDC (#270) sur `main` (#263) | Romane | 0,25 | 1 | — | en premier |  |
| F03a | Service : Google Calendar | Léandre | 0,5 | 3 (F03) | F24 (test réel seulement) | 22/12 → 03/01 | 🔴 |
| F03b | Service : Outlook + Microsoft To Do | Léandre | 1 | F03 | F24 (test réel seulement) | 22/12 → 03/01 | 🔴 |
| F26 | Actions : nouveau message Discord, Timer chaque jour à HH:MM | Léandre | 0,5 | nouveau | — | 22/12 → 03/01 |  |
| F17 | CD : déploiement automatique sans étape manuelle | Léandre | 1 | 2 | — | 22/12 → 03/01 |  |
| F04 | Services : Spotify, Météo, nœuds GitHub en plus (nouvelle pull request, push, créer une issue) | David | 1 | 2 | F24 (test réel de Spotify seulement) | 22/12 → 03/01 |  |
| F27 | Action : nouveau mail Gmail | David | 0,5 | nouveau | F24 (test réel seulement) | 22/12 → 03/01 |  |
| F02a | Connexion OIDC Microsoft + règles de liaison d'identités (serveur) | David | 1 | 1,5 (F02) | F23 | 22/12 → 03/01 |  |
| F28 | CI : Playwright et axe (#149), client API généré à jour (#205) | David | 0,5 | nouveau | — | 22/12 → 03/01 |  |
| F07 | SEC-CRYPTO : dump avant/après, rotation de clé, vérification des logs, fiche de preuve | David | 1 | 2 | — | 22/12 → 03/01 |  |
| F08 | SYS-SECRETS : scan de l'historique, grep des logs, preuves | David | 0,5 | 1 | — | 22/12 → 03/01 |  |
| F05 | ENG-RETRY : politique configurable, backoff, clés d'idempotence | Thomas | 1,5 | 3 | F23 | 22/12 → 03/01 |  |
| F06a | ENG-RETRY : stockage des dead letters et API de rejeu (serveur) | Thomas | 1 | 2 (F06) | F05 | 22/12 → 03/01 |  |
| F02c | Mobile : bouton de connexion Microsoft | Thomas | 0,25 | F02 | F23 | 22/12 → 03/01 |  |
| F11 | Builder v2 : vérifier branches, mapping, erreurs de validation et ≥ 4 réactions ; compléter ce qui manque ; tests e2e (#240) | Romane | 1,25 | 3 | — | 22/12 → 03/01 |  |
| F06b | ENG-RETRY : vue des dead letters et rejeu (web) | Romane | 0,5 | F06 | F23 | 22/12 → 03/01 |  |
| F02b | Web : bouton de connexion Microsoft | Romane | 0,25 | F02 | F23 | 22/12 → 03/01 |  |
| F18 | ADR finalisés : alternatives écartées justifiées pour ce projet, ADR-0005 mis à jour | Romane | 0,5 | 0,5 | — | 22/12 → 03/01 |  |
| F29 | Point d'intégration : tout ce qui est prêt est sur `main`, stack neuve lancée ensemble, tâches restantes redistribuées ; vérification de bout en bout (#97, #98, #100) | Tous | 0,25 | nouveau | — | 04/01 | 🔴 |
| F12 | Workflow démo avec ≥ 4 nœuds réaction (tri des bugs) | Léandre | 0,5 | 1 | F03 | 04/01 → 06/01 | 🔴 |
| F10 | ENG-EXT : dernier nœud dans un commit isolé, répétition de l'ajout en live | Léandre | 0,5 | 2 | F04 | 05/01 → 07/01 | 🔴 |
| F13 | Parité mobile : chaque service vérifié sur téléphone, détail des exécutions (#93) | Thomas | 1 | 3 | — | 05/01 → 07/01 |  |
| ◆ | **Gel des fonctionnalités** : uniquement des corrections ensuite | Tous | — | nouveau | F02 → F13 | 08/01 | 🔴 |
| F14 | i18n complète sur tout le parcours principal, deux clients | Romane, Thomas | 0,5 | 1 | gel | 11/01 |  |
| F15 | Audit WCAG AA des deux clients, corrections, rapport d'audit | Romane, Thomas | 2 | 2 | gel | 11/01 → 13/01 |  |
| F16 | Tests unitaires + fonctionnels sur les cas de succès et d'échec, avec chaque tâche | Tous | 4 | 4 | — | → 13/01 |  |
| F19 | README, HOWTOCONTRIBUTE, doc technique (sémantique d'échec, persistance, carte features→critères), partie auth (#102), méthode de travail (#261) | Léandre, David | 1,5 | 2 | gel | 11/01 → 13/01 | 🔴 |
| F20 | Artefacts de planning finaux + post-mortem | Tous | 1 | 1 | F19 | 14/01 | 🔴 |
| F21 | Présentation, scénario de démo live, enregistrement de secours | Tous | 1,5 | 1,5 | F12, F15, F20 | 15/01 → 16/01 | 🔴 |
| F22 | Rendu final (avant 23:42) | Tous | 0,5 | 0,5 | F21 | 17/01 | 🔴 |
| ◆3 | **Jalon 3 : soutenance finale** | Tous | — | — | F22 | 18/01 | 🔴 |

### Référence (plan initial)

Gardée pour comparaison ; le tableau ci-dessus la remplace.

| ID | Tâche | Responsable | Jours | Prédécesseurs | Début | Fin | Crit. |
|---|---|---|---|---|---|---|---|
| F01 | Rétrospective MVP + mise à jour du plan | Tous | 0,5 | ◆2 | 15/12 | 15/12 | 🔴 |
| F02 | Connexion OIDC Microsoft + règles de liaison d'identités | David | 1,5 | F01 | 16/12 | 17/12 |  |
| F03 | Services : Google Calendar, Outlook + Microsoft To Do | Léandre | 3 | F01 | 16/12 | 18/12 | 🔴 |
| F04 | Services : Spotify, Météo, actions GitHub supplémentaires | David | 2 | F02 | 18/12 | 21/12 |  |
| F05 | ENG-RETRY : politique configurable, backoff, clés d'idempotence | Thomas | 3 | M11 | 16/12 | 18/12 |  |
| F06 | ENG-RETRY : stockage des dead letters, API de rejeu, vue web | Thomas | 2 | F05 | 05/01 | 06/01 |  |
| F07 | SEC-CRYPTO : dump avant/après, détection d'altération, rotation de clé, vérification des logs, fiche de preuve | David | 2 | M07 | 04/01 | 05/01 |  |
| F08 | SYS-SECRETS : scan de l'historique, grep des logs, test sur clone neuf, preuves | David | 1 | M03 | 06/01 | 06/01 |  |
| F09 | SYS-HEALTH : vérifs OIDC + ordonnanceur, borne d'1 s, 503, aucune fuite | Romane | 1 | M15 | 16/12 | 16/12 |  |
| F10 | ENG-EXT : `HOWTOCONTRIBUTE.md`, dernier nœud dans un commit isolé, répétition de l'ajout en live | Léandre | 2 | F03 | 05/01 | 06/01 | 🔴 |
| F11 | Builder v2 : UX du mapping, erreurs de validation, branches de condition, ≥ 4 réactions | Romane | 3 | M19 | 17/12 | 21/12 |  |
| F12 | Workflow démo avec ≥ 4 nœuds réaction (tri des bugs) | Léandre | 1 | F03, F11, F10 | 07/01 | 07/01 | 🔴 |
| F13 | Parité mobile : chaque service souscriptible, détail des exécutions | Thomas | 3 | M24, F03, F04 | 21/12 | 04/01 |  |
| F14 | i18n complète sur tout le parcours principal, deux clients | Romane, Thomas | 1 | F11, F13 | 11/01 | 11/01 |  |
| F15 | Audit WCAG AA des deux clients, corrections, rapport d'audit | Romane, Thomas | 2 | F14 | 12/01 | 13/01 |  |
| F16 | Tests unitaires + fonctionnels sur les cas de succès et d'échec (en continu) | Tous | 4 | F05 | 04/01 | 08/01 |  |
| F17 | CD : déploiement automatique sans étape manuelle | Léandre | 2 | M25 | 07/01 | 08/01 |  |
| F18 | ADR finalisés (≥ 3, remplacements liés) | Romane | 0,5 | F10 | 08/01 | 08/01 |  |
| F19 | README, HOWTOCONTRIBUTE, doc technique (sémantique d'échec, persistance, carte features→critères) | Léandre, David | 2 | F10, F17 | 12/01 | 13/01 | 🔴 |
| F20 | Artefacts de planning finaux + post-mortem | Tous | 1 | F19 | 14/01 | 14/01 | 🔴 |
| F21 | Présentation, scénario de démo live, enregistrement de secours | Tous | 1,5 | F12, F15, F20 | 15/01 | 16/01 | 🔴 |
| F22 | Gel et rendu final (avant 23:42) | Tous | 0,5 | F21 | 17/01 | 17/01 | 🔴 |
| ◆3 | **Jalon 3 : soutenance finale** | Tous | — | F22 | 18/01 | 18/01 | 🔴 |

## Chemin critique

P03 → P04 → P11 → P14 → P15 → P16 → P17 → M01 → M04 → M08 → M10 → M11 → M12 → M27 → M28 → M30 → ◆2 → F01 → F24 → F03 → F12 → gel (08/01) → F19 → F20 → F21 → F22 → ◆3

La **chaîne du moteur de workflows (M04 → M12)**, portée par Léandre, est la colonne vertébrale du projet : le builder (M19), les services (M13) et les listes mobiles (M24) l'attendent tous. Le builder web (M19) n'a presque pas de marge non plus.

## Analyse du planning

- **Peut glisser de deux jours sans déplacer un jalon** : M15 (`/health` v1), P10 (spike Views), M26 (ADR), F09 (finalisation SYS-HEALTH). Elles ont plusieurs jours de marge.
- **Décale tout dès qu'elle glisse d'une heure** : M11 (moteur). M27 (MVP de bout en bout) commence le lendemain de la fin de M12 et la soutenance MVP est fixe.
- **Deux tâches qui se disputent la même personne** :
  - Léandre les 08–09/12 : ordonnanceur de hooks (M12) et services du MVP (M13). Résolu en confiant M13 à David, relu par Léandre.
  - Romane les 24–25/11 et 06–10/12 : les deux spikes web, puis builder + page services + historique. Risque accepté ; Thomas peut prendre M20 si Romane est en retard.
  - David porte l'auth, l'OAuth, la CI, les secrets et deux features de sécurité : à surveiller à chaque revue hebdomadaire. Les tâches Docker (M01, M25, F17) sont passées à Léandre le 2026-12-07 ; Thomas peut prendre M25 (build APK) si besoin.
  - Léandre le 10/12 (M25 + M26, 1,5 jour) et du 07 au 08/01 (F17 en même temps que F12 et F16) : accepté sans changer les dates ; M26 ou la partie APK de M25 est la première à céder si la journée glisse.
- **Phase 3 (revue le 21/12)** : tâches propres et part commune (F01, F16, F20–F22, F29) représentent environ 10,25 jours pour Léandre et David, 9,5 pour Thomas et 8,5 pour Romane, avec 10 jours ouvrés après les vacances. Le gel du 08/01 ne tient que si chacun fait environ 2 jours pendant les vacances. Les tâches restantes sont redistribuées le 04/01.
- **Les estimations de code sont à peu près divisées par deux** par rapport à la référence : la chaîne du moteur a pris 3 jours au lieu de 8 en phase 2. Ce qui ne va pas plus vite garde son estimation : consoles des fournisseurs, audit d'accessibilité, vérifications sur téléphone, répétitions, post-mortem.

## Risques

| Risque | Impact | Atténuation |
|---|---|---|
| Validation des apps OAuth / quotas (Google, Microsoft) | Service inutilisable en démo | Créer les apps dès la semaine 1, utiliser des utilisateurs de test, garder un enregistrement de secours |
| Moteur en retard (chemin critique) | MVP raté | Périmètre du moteur figé à « linéaire + 1 condition » ; Thomas aide sur les tests |
| Accessibilité repoussée à la fin | Exigence finale ratée | axe en CI dès M16, audit F15 prévu assez tôt pour corriger |
| Vacances | ~2 semaines perdues | Rien de critique dessus ; F13 réparti autour |
| Une feature à 2 points incomplète (ENG-RETRY part de zéro) | 7 points, sous le minimum de 8 | F05 tôt dans les vacances ; critères vérifiés le 04/01 |
| Les connexions Google et Microsoft expirent tant que l'application est en mode test | Démo ratée | Vérifier l'état des applications en F24 ; reconnexion la veille de la soutenance ; enregistrement de secours |

## Journal des changements

| Date | Changement | Raison | Coût |
|---|---|---|---|
| 2026-11-23 | v1 | Plan initial | — |
| 2026-11-30 | Deux spikes mobile ajoutés : React Native avec Expo (P10a, #35) et Flutter (P10b, #36). Kotlin + Views (P10, #12) non réalisé. | Le spike Compose (#11) a montré que la règle sur les frameworks avait été mal lue : elle interdit seulement un framework qui construit les deux clients, donc les frameworks multiplateformes devenaient des candidats valables. | Deux spikes en plus pour Thomas (timebox de 3 h pour React Native, 40 min pour Flutter) ; Views abandonné car il partage la courbe d'apprentissage native de Compose. |
| 2026-11-30 | ADR-0003 PostgreSQL accepté après les deux spikes persistance (P11b, #40). | PostgreSQL a passé les vérifications de déduplication et de `SKIP LOCKED` (#13, #14). | Aucun. |
| 2026-11-30 | Spike back-end ASP.NET Core (P05, #7) non réalisé. | Le spike NestJS (#6) a atteint toutes les étapes (5/5) et son test de contrat a détecté un vrai bug ; l'équipe a gardé le choix provisoire. | L'avance d'ASP.NET Core en maturité et en auth intégrée reste non vérifiée (ADR-0002). |
| 2026-12-01 | Proposition mobile passée de Kotlin + Compose à Flutter (#45). | Les trois spikes mobile ont atteint toutes les étapes ; Compose avait la courbe d'apprentissage la plus raide pour un seul développeur mobile. | ADR-0004 et partie B du choix techno réécrits. |
| 2026-12-07 | Stack acceptée (ADR-0002, 0004, 0005, PR #49) : NestJS, PostgreSQL, React + React Flow pour le web, **React Native avec Expo** pour le mobile au lieu de Flutter. P17 fait par Léandre (repris à Romane avec son accord). | Un seul langage (TypeScript) pour le serveur et les deux clients, donc chaque membre peut relire n'importe quelle PR ; React Native a eu le meilleur résultat OAuth des spikes (PKCE et `state` intégrés). Svelte n'a montré aucun avantage technique sur React. | React Native a la note la plus basse de la matrice mobile (65/85 contre 68 et 67). L'APK autonome demande un build release (M25 plus lourd) ; les textes sont dans des tables TypeScript au lieu des ressources Android ; notre lecture de la règle sur les frameworks (React et React Native sont deux frameworks) doit tenir. M21–M25 reformulées pour Expo. |
| 2026-12-07 | Les tâches Docker M01 (monorepo + Compose minimal), M25 (Compose complet + build de l'APK) et F17 (CD) passent de David à Léandre. | Léandre prend tout le travail Docker ; David garde l'auth, l'OAuth, la CI (M02), les secrets (M03) et les services du MVP (M13), une charge déjà signalée dans l'analyse du planning. | Dates inchangées. La charge de Léandre augmente : M01 est juste avant sa chaîne critique (M04 → M12), le 10/12 compte 1,5 jour (M25 + M26), et F17 chevauche F12 (critique) et F16. Accord de David et de l'équipe. |
| 2026-12-08 | La phase 2 a commencé avec une semaine de retard : ADR 0002, 0004 et 0005 acceptées le 07/12 (P17 était prévu le 27/11), ADR 0006 à 0009 le 08/12, M01 fait le 08/12 au lieu du 01/12 (#49, #56, #120). | Le choix mobile a changé deux fois (Compose, Flutter, puis React Native), et le code ne pouvait pas commencer avant les décisions sur l'ORM, le format des workflows, le générateur de client et le déploiement (ADR 0006 à 0009). | La phase 2 est passée de 10 à 6 jours (08/12 → 14/12) en gardant la date du jalon. Les tâches ont tourné en parallèle au lieu de se suivre ; la chaîne moteur M04 → M12 a pris 3 jours (09–11/12) au lieu de 8. |
| 2026-12-08 | M25 (Compose complet + build de l'APK) passe de Léandre à David (#94, fait le 09/12 par #131). | Convenu avec David le 08/12 : la tâche s'appuie sur son travail de CI (M02, #57) pendant que Léandre était sur la chaîne moteur. | Aucun sur les dates : M25 fermée un jour en avance. Léandre garde M01 et F17. |
| 2026-12-08 | Toutes les tâches du MVP chargées en issues d'au plus un jour : M05, M07, M10–M13, M16, M17, M19, M21–M24 découpées en issues a/b/c/d ; M26–M30 découpées par membre. | Une issue = une branche = une PR (`WORKFLOW.md`) ; une issue d'un jour montre un retard le jour même. | Plus d'issues à suivre sur le tableau (environ 60 pour la phase 2). |
| 2026-12-09 | Release-please, tags de version et vérification du titre des PR ajoutés (ADR-0010, #129, #138). Non prévu. | Chaque soutenance montre une version numérotée avec son journal ; les Conventional Commits sont vérifiés sur chaque PR. | Le premier passage a publié 1.0.0 au lieu de 0.1.0 et a dû être corrigé (#140, #143, #144). Versions 0.1.0 à 0.4.0 depuis. |
| 2026-12-13 | Points d'accès serveur ajoutés à la demande des clients (mobile, en préparation de F13 : #187–#190 ; web : #192, #207) : `GET /me` (#189), `lastRun` sur les workflows (#188), historique des exécutions avec le détail des étapes (#192, #230), noms affichés, icônes et schémas dans `about.json` (#187, #207), service à reconnecter sur une exécution en échec (#190). | Les écrans de liste, d'historique et le constructeur avaient besoin de données absentes du contrat. Chacun est passé par le contrat OpenAPI et son test. | Environ 7 petites PR serveur les 13 et 14/12, sur le temps de Léandre prévu pour M27. |
| 2026-12-13 | Charte Blocs (#181) appliquée au web (#211) et à l'app mobile (icône, écran de démarrage, animation de lancement, police Manrope : #219–#222, ADR 0019 à 0022), puis maquettes des deux clients (#242, #244). Non prévu. | Une seule identité visuelle sur les deux clients pour la démo, et les maquettes comme référence pour le produit final (F11, F13). | Quatre issues mobile faites le 14/12 pendant que l'historique des exécutions mobile (M24b, #93) restait ouverte ; une issue web en plus (#211). Quatre ADR en plus. |
| 2026-12-14 | Constructeur web : le canevas React Flow (M19a, M19b : #158, #201) est remplacé par un formulaire en trois étapes (déclencheur, condition, réactions) avec Tailwind sur les jetons Blocs (#246, ADR-0023 proposée). M19c, M19d et la partie web de M27 passent de Romane à Léandre (#84, #239, #99). | Le format des workflows a une forme fixe (ADR-0008) : un canevas libre laissait dessiner des graphes que le serveur ne peut pas stocker ; relier des nœuds au clavier demandait déjà un formulaire à côté (ADR-0005). Les maquettes (#245) utilisaient un formulaire par étapes. | Le travail de canevas de M19a–b est remplacé ; l'ADR-0005 cite encore React Flow et doit être mise à jour ; les tests de bout en bout du constructeur et de la démo sont obsolètes (confiés à Thomas dans #246) ; la partie web de M27 fermée le jour de la soutenance. |
| 2026-12-14 | À la soutenance du MVP, encore ouvertes : M27 serveur, services et mobile (#97, #98, #100), M03 (#58), M15 (#76), M24b (#93), M26-R (#96), M29 (#103–#106). | Conséquence du démarrage en retard d'une semaine ci-dessus ; le travail est allé d'abord au chemin critique et au parcours de démo. | Reporté à F01 (rétrospective du MVP, 15/12) : chaque issue ouverte y est fermée ou replanifiée. M28 écrite avant la fermeture de M27 (#101). |
| 2026-12-21 | Phase 3 replanifiée (v3) : deux tâches de déblocage en premier (F23 contrat, F24 fournisseurs OAuth), des tâches indépendantes sans date pendant les vacances, intégration le 04/01, gel des fonctionnalités le 08/01. F02, F03 et F06 découpées ; F26 et F27 couvrent trois Actions du catalogue qu'aucune tâche ne prévoyait. | La phase 3 n'avait pas commencé le 21/12 (F01, F02, F03, F05 et F09 devaient être finies au plus tard le 18/12). Les membres s'attendaient souvent : 7 des 11 demandes livrées entre domaines ont pris de 11 à 22 h, et 23 pull requests sur 90 ont attendu plus de 10 h. Plusieurs dépendances n'étaient pas réelles : les deux clients lisent les services dans `about.json`, donc un nouveau service ne demande pas de tâche côté client. | F03 passe du 18/12 aux vacances ; travailler pendant les vacances devient nécessaire au lieu d'optionnel. |
| 2026-12-21 | Sélection de features gardée telle quelle (9 points) et figée (M29). | Le MVP était le dernier jalon où elle pouvait changer. | Un point de marge au-dessus du minimum de 8. |
| 2026-12-21 | Les pull requests visent toujours `main` ; plus de pull requests empilées. | #194, #257 et #270 ont été mergées dans une autre branche, donc leur contenu n'est pas arrivé sur `main` (#194 a été rattrapée par #231). | #257 et #270 sont à refaire (F19, F09). |
