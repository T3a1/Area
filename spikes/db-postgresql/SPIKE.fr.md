# Spike : PostgreSQL

> 🇬🇧 [SPIKE.md](SPIKE.md)

- Auteur(s) : David
- Date / timebox : 2026-11-30. **Pas mené en timebox stricte de 40 minutes** : la soirée est passée dans l'installation Docker et le banc de test, puis le code des étapes a été écrit d'un bloc (voir « IA »).
- Étapes atteintes (1..n) : **1, 2, 3, 4**, plus l'étape bonus 5 (toutes les étapes « Dans les 40 min » : 3, 2, 4). Distance : **4 / 4**.

Versions : PostgreSQL 18 (image officielle `postgres:18`), Node.js 22, pilote `pg` 8. La version exacte du serveur est affichée en tête de `results/postgresql.log`. L'ADR-0003 indique PostgreSQL 16 ; le spike a tourné sur la 18.

MongoDB a été passé avec le même scénario et les mêmes données, à titre de comparaison : voir [`../db-mongodb/SPIKE.fr.md`](../db-mongodb/SPIKE.fr.md) (#14).

## Lancer

```bash
cd spikes/db-postgresql
cp .env.example .env
./test-db.sh
```

Le script démarre PostgreSQL et un runner Node.js avec Docker Compose, exécute les cinq vérifications, affiche un tableau de synthèse et un tableau de taille de code, enregistre tout dans `results/postgresql.log`, puis supprime conteneurs et volumes. Aucun port n'est publié sur l'hôte.

## Ce qui est testé, et pourquoi

Stocker des données n'est pas la question : toutes les bases le font. La question est ce que la base garantit dans les situations qu'AREA rencontrera, et combien de code de protection il nous reste à écrire. Pour chaque vérification, le banc note qui fait le travail : **la base seule** (`OK`), ou **personne si on ne l'écrit pas** (`GAP`).

| Étape | Vérification | Situation dans AREA | Critère |
|---|---|---|---|
| 1 | Stocker des workflows de 2 à 7 nœuds, requête « workflows actifs dont le déclencheur est X » | Le moteur lance cette requête à chaque interrogation de hook | P4 (2) |
| 2a | 100 événements en attente, deux workers concurrents | Deux workers prennent le même événement : la réaction s'exécute deux fois | P2 (3) |
| 2b | Un worker meurt en tenant un événement | L'événement doit revenir, ni perdu ni bloqué | P2 (3) |
| 3 | Même `(hook_id, external_event_id)` inséré deux fois, puis 10 fois en même temps | Le serveur redémarre, interroge à nouveau et revoit le même élément | P2 (3) |
| 4 | Sauvegarde, effacement, restauration, comparaison des lignes et des index | Données perdues au-delà de ce que le volume peut récupérer | P6 (2) |
| 5 (bonus) | Supprimer un utilisateur qui possède des jetons OAuth et des workflows | Les jetons d'un compte supprimé ne doivent pas rester en base | P1 (3) |

L'étape 5 est un ajout : P1 a un poids de 3 et aucune étape propre.

## Où on en était à la fin du temps

Toutes les étapes passent (`results/postgresql.log`) :

| Étape | Statut | Fait par | Détail |
|---|---|---|---|
| 1 | OK | base | 4 workflows de 2 à 7 nœuds dans une colonne `JSONB`, trouvés avec `nodes @> $1::jsonb` |
| 2a | OK | base | 100 traitements pour 100 événements, 0 doublon ; `SELECT … FOR UPDATE SKIP LOCKED` |
| 2b | OK | base | le verrou de ligne est libéré avec la connexion : l'événement est réclamable sans code de notre part |
| 3 | OK | base | doublon rejeté (`23505`) ou ignoré (`ON CONFLICT`) ; 1 insertion simultanée sur 10 stockée ; contrainte `UNIQUE` |
| 4 | OK | base | comptes identiques après restauration ; `pg_dump` / `pg_restore`, une commande chacun |
| 5 | OK | base | 0 orphelin après un seul `DELETE` ; un jeton pour un utilisateur inconnu est refusé ; `FOREIGN KEY … ON DELETE CASCADE` |

Taille du code (lignes, hors vides et commentaires) : `db.js` 11, étape 1 : 37, étape 2 : 95, étape 3 : 49, étape 4 : 22, étape 5 : 67.

## Ce qui a pris le plus de minutes

- L'installation Docker Compose : volumes nommés, healthchecks, et le conteneur `runner` permanent qui exécute les étapes dans le réseau Compose.
- Définir ce que chaque test doit prouver (qui fait le travail : la base ou notre code), pour que le résultat soit une garantie et pas seulement « ça stocke ».

## Ce qu'il faudrait pour aller plus loin

- **Ne pas garder une transaction ouverte pendant un appel externe.** L'étape 2 garde la transaction ouverte pendant le « traitement ». Une vraie réaction appelle une API externe qui peut prendre des secondes : réclamer avec une transaction courte et un bail, même avec PostgreSQL. À trancher dans l'ADR de déduplication des hooks.
- **Retries et dead letters (ENG-RETRY)** : non couverts.
- **Migrations** : le spike utilise `CREATE TABLE IF NOT EXISTS` ; le MVP a besoin d'un outil de migration.
- **Durabilité** : les données vivent dans un volume Docker nommé et survivent au redémarrage du conteneur (rejeu du WAL). Un volume ne remplace pas une sauvegarde (`docker compose down -v`, disque perdu, mauvaise migration) : l'étape 4 reste une vérification à part. La reprise après `docker compose kill` n'est pas mesurée par le banc, qui se termine par `down -v`.

## Observations de sécurité (libs d'auth, validation, valeurs par défaut, CVE connues)

- L'image officielle refuse de démarrer sans `POSTGRES_PASSWORD` (comportement documenté, à confirmer à la main).
- Aucun port publié sur l'hôte : la base n'est joignable que depuis le réseau Compose.
- Les identifiants viennent de `.env` (ignoré par git) ; `.env.example` ne contient que des valeurs factices.
- Tout le SQL est paramétré (`$1`, `$2`), aucune concaténation de données.
- Le contenu `JSONB` n'est pas validé par la base : une faute comme `actve` est stockée sans erreur. Le validateur du serveur est le seul garde-fou (coût accepté dans l'ADR-0003).
- Non fait : TLS entre serveur et base, rôles aux droits limités, chiffrement des jetons OAuth au repos (SEC-CRYPTO), revue des CVE de l'image.

## IA (proposé, voir plus bas)

- Niveau d'aide : **élevé**. David a construit le fichier Compose et le lanceur pas à pas avec explications, puis a lu l'étape 1 ligne par ligne. Le code des étapes 2 à 5 et le lanceur final ont été écrits par l'IA d'un bloc et sont en cours de relecture par David (règle IA 3).
- Règles non suivies : la timebox de 40 minutes (règle 4), le prompt de départ commun (règle 2), et le périmètre (MongoDB passé aussi, dans son propre dossier).
- Ce que l'IA a bien fait : un banc qui passe le même scénario sur les deux bases et indique qui fait le travail (la base ou notre code) ; la comparaison est mesurée, pas argumentée.
- Où elle s'est trompée ou a inventé une API : aucune API inventée vue lors des exécutions. Elle a d'abord proposé un nom de branche hors convention, et a supposé, d'après un plan périmé, que le spike PostgreSQL appartenait à quelqu'un d'autre.

## Verdict (1 ligne)

PostgreSQL confirmé : déduplication, workers concurrents, reprise après crash, sauvegarde et suppression en cascade sont toutes garanties par la base, sans code de protection de notre part.
