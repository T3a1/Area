# 0003. Persistance

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Pourquoi cette décision mérite un registre** : la déduplication des hooks, les retries et la sécurité des jetons reposent tous sur ce que la base garantit.

## Contexte
Voir [tech-selection-persistence.fr.md](../plan/tech-selection-persistence.fr.md). Données surtout relationnelles, définitions de workflows à forme variable, traitement concurrent des hooks qui ne doit jamais traiter deux fois le même événement.

Preuves : le spike de persistance a passé les mêmes cinq vérifications, avec les mêmes données, sur PostgreSQL ([`spikes/db-postgresql/`](../../spikes/db-postgresql/SPIKE.fr.md), #13) et MongoDB ([`spikes/db-mongodb/`](../../spikes/db-mongodb/SPIKE.fr.md), #14) :

| Vérification | PostgreSQL | MongoDB |
|---|---|---|
| Requête des workflows par déclencheur (`JSONB` / documents) | base | base |
| Deux workers ne traitent jamais le même événement | base (`SKIP LOCKED`) | base (`findOneAndUpdate`) |
| L'événement d'un worker mort revient | base (verrou libéré avec la connexion) | **notre code** (bail + récupération à écrire) |
| Identifiant d'événement externe en double rejeté | base (`UNIQUE`) | base (index unique) |
| Sauvegarde et restauration, une commande chacune | base | base |
| La suppression d'un compte ne laisse pas de jetons orphelins | base (`ON DELETE CASCADE`) | **notre code**, non atomique sans replica set |

## Alternatives envisagées
- **MongoDB** : le plus adapté pour stocker des documents de workflow ; écarté pour ce projet car utilisateurs, identités, jetons et exécutions sont relationnels et notre problème le plus dur est la concurrence, où l'on reconstruirait en code ce que PostgreSQL fournit. Le spike l'a confirmé : deux des six vérifications deviennent du code applicatif.
- **MySQL/MariaDB** : proche de PostgreSQL ; écarté car le support JSON et la familiarité avec l'outillage PostgreSQL sont moindres. Pas de spike (vérification documentaire).

## Décision
**PostgreSQL 18** (image officielle `postgres:18`, la version utilisée par le spike) : schéma relationnel, définitions de workflows en `JSONB`, `UNIQUE (hook_id, external_event_id)` pour la déduplication, `SELECT … FOR UPDATE SKIP LOCKED` pour prendre du travail, clés étrangères avec `ON DELETE CASCADE` pour la suppression de compte.

## Conséquences
- ➕ Pas besoin de broker pour les hooks et les retries (ENG-RETRY n'en exige explicitement pas).
- ➕ `pg_dump`/`pg_restore` simplifient les sauvegardes.
- ➕ Supprimer un compte supprime ses jetons OAuth dans la même instruction.
- ➖ Chaque changement de schéma demande une migration ; accepté, géré par l'ORM (bibliothèque à choisir dans son propre ADR).
- ➖ La base devient la file : débit limité, et une panne de la base arrête tout ; accepté à notre échelle et rendu visible par SYS-HEALTH.
- ➖ Un worker ne doit pas garder sa transaction ouverte pendant un appel à une API externe : réserver le travail avec une transaction courte et un bail. À détailler dans l'ADR de déduplication des hooks.
- ➖ Le contenu `JSONB` n'est pas contraint par la base : le validateur du serveur est le seul garde-fou.
