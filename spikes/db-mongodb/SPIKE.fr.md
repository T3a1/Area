# Spike : MongoDB

> 🇬🇧 [SPIKE.md](SPIKE.md)

- Auteur(s) : David
- Date / timebox : 2026-11-30. **Pas un spike de 40 minutes** : dans le plan (#32), MongoDB est noté par vérification documentaire. Il a été passé en comparaison du spike PostgreSQL (#13), avec le même banc, le même scénario et les mêmes données, pour que chaque différence vienne de la base.
- Étapes atteintes (1..n) : **1, 2, 3, 4** atteintes, avec **deux manques** : 2b (un worker mort laisse son événement bloqué) et l'étape bonus 5 (la suppression de compte laisse des orphelins).

Versions : MongoDB 8 (image officielle `mongo:8`, standalone), Node.js 22, pilote `mongodb` 6. La version exacte du serveur est affichée en tête de `results/mongodb.log`.

Favori et justification complète : [`../db-postgresql/SPIKE.fr.md`](../db-postgresql/SPIKE.fr.md).

## Lancer

```bash
cd spikes/db-mongodb
cp .env.example .env
./test-db.sh
```

Même banc que `spikes/db-postgresql/` : démarre MongoDB et un runner Node.js avec Docker Compose, exécute les cinq vérifications, affiche les tableaux de synthèse et de taille de code, enregistre tout dans `results/mongodb.log`, puis supprime conteneurs et volumes.

## Où on en était à la fin du temps

`OK` = la base le fait seule. `GAP` = elle ne le fait pas ; « Fait par » dit qui doit le faire.

| Étape | Statut | Fait par | Détail |
|---|---|---|---|
| 1 | OK | base | 4 workflows de 2 à 7 nœuds, trouvés avec `$elemMatch` ; aucun schéma à déclarer |
| 2a | OK | base | 100 traitements pour 100 événements, 0 doublon ; `findOneAndUpdate` atomique de `pending` à `processing` |
| 2b | **GAP** | personne | 1 événement bloqué en `processing` pour toujours : la réservation est une valeur de champ, pas un verrou. Un bail (`claimed_at` + délai) et une tâche de récupération seraient à écrire par nous |
| 3 | OK | base | doublon rejeté (`11000`) ou ignoré (upsert) ; 1 insertion simultanée sur 10 stockée ; index unique. Oublier l'index fait accepter les doublons sans erreur |
| 4 | OK | base | comptes identiques après restauration ; `mongodump` / `mongorestore`, une commande chacun |
| 5 | **GAP** | notre code | 4 orphelins après suppression de l'utilisateur ; un jeton pour un utilisateur inconnu est accepté. Corrigé par 2 suppressions en plus dans notre code, non atomiques sur un serveur standalone (les transactions multi-documents demandent un replica set) |

Taille du code (lignes, hors vides et commentaires) : `db.js` 7, étape 1 : 21, étape 2 : 75, étape 3 : 43, étape 4 : 23, étape 5 : 60. Moins de code que PostgreSQL pour les vérifications, mais les deux manques sont du code que nous n'avons pas encore.

## Ce qui a pris le plus de minutes

Commun avec le spike PostgreSQL : l'installation Docker Compose et la définition de ce que chaque vérification doit prouver.

## Ce qu'il faudrait pour aller plus loin

- Un bail et une tâche de récupération pour l'étape 2b, avec leurs tests.
- Un replica set pour avoir des transactions multi-documents (étape 5 atomique), ce qui ajoute un service à faire tourner et surveiller.
- Toute règle entre documents (références, cascades) écrite en code applicatif.

## Observations de sécurité (libs d'auth, validation, valeurs par défaut, CVE connues)

- L'image officielle démarre **sans authentification** si aucun identifiant root n'est donné (comportement documenté, à confirmer à la main). Le spike définit `MONGO_INITDB_ROOT_USERNAME` / `PASSWORD`.
- Aucun port publié sur l'hôte ; identifiants dans `.env` (ignoré par git).
- Les documents ne sont pas validés par la base (aucun validateur de schéma) : une faute comme `actve` est stockée sans erreur.
- Non fait : TLS, rôles aux droits limités, revue des CVE de l'image.

## IA (proposé, voir plus bas)

- Niveau d'aide : **élevé**, comme pour le spike PostgreSQL : l'IA a écrit le code MongoDB des étapes d'un bloc, relu ensuite par David.
- Ce que l'IA a bien fait : un banc symétrique, pour que les deux bases répondent aux mêmes questions.
- Où elle s'est trompée ou a inventé une API : aucune API inventée vue lors des exécutions.

## Verdict (1 ligne)

MongoDB non retenu : il passe les étapes principales mais laisse deux manques (événements bloqués, jetons orphelins) qu'il faudrait coder nous-mêmes, là où PostgreSQL les garantit.
