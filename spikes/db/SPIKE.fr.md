# Spike : persistance (PostgreSQL, avec MongoDB en comparaison)

> 🇬🇧 [SPIKE.md](SPIKE.md)

- Auteur(s) : David
- Date / timebox : 30/11/2026. **Pas mené comme une timebox stricte de 40 minutes** (voir « IA » plus bas) : la soirée est passée dans la mise en place de Docker et du banc de test, puis le code des étapes a été écrit d'un seul trait. _Temps réellement passé : à remplir._
- Étapes atteintes (1..n) : _à remplir après la première exécution complète de `./test-db.sh postgresql` et `./test-db.sh mongodb` ; les chiffres ci-dessous doivent venir de `results/*.log`, pas de mémoire._

Issue : #13 (PostgreSQL, le favori de la couche). MongoDB n'est pas exigé par le plan (évaluation sur dossier seulement) ; il est exécuté ici avec **le même scénario et les mêmes données**, pour que chaque différence vienne de la base.

Stack : PostgreSQL 18 et MongoDB 8 (images Docker officielles), Node.js 22, pilotes `pg` 8 et `mongodb` 6. Les versions exactes des serveurs sont affichées en tête de chaque journal. Note : l'ADR-0003 indique PostgreSQL 16 ; le spike a tourné en 18, à aligner avant d'accepter l'ADR.

Lancer : `cp .env.example .env`, puis `./test-db.sh postgresql` et `./test-db.sh mongodb`. Chaque exécution démarre la base, déroule les cinq contrôles, affiche un tableau récapitulatif et un tableau de taille du code, enregistre tout dans `results/<base>.log`, puis supprime conteneurs et volumes.

## Ce qui est testé, et pourquoi

Stocker des données n'est pas la question : toutes les bases le font. La question est ce que la base garantit dans les situations qu'AREA rencontrera, et combien de code de protection il nous reste à écrire. Pour chaque contrôle, le banc de test note qui fait le travail : **la base seule** (`OK`), ou **personne tant qu'on ne l'écrit pas** (`GAP`).

| Étape | Contrôle | Situation dans AREA | Critère |
|---|---|---|---|
| 1 | Stocker des workflows de 2 à 7 nœuds, requêter « les workflows actifs dont le trigger est X » | Le moteur lance cette requête à chaque interrogation d'un hook | P4 (poids 2) |
| 2a | 100 événements en attente, deux workers concurrents | Deux workers prennent le même événement : la réaction part deux fois (deux e-mails envoyés) | P2 (poids 3) |
| 2b | Un worker meurt en tenant un événement | L'événement doit revenir, ni perdu ni bloqué | P2 (poids 3) |
| 3 | Même `(hook_id, external_event_id)` inséré deux fois, puis 10 fois en même temps | Le serveur redémarre, réinterroge GitHub et revoit la même issue | P2 (poids 3) |
| 4 | Sauvegarde, effacement, restauration, comparaison du nombre de lignes et d'index | Données perdues au-delà de ce que le volume peut récupérer (volume supprimé, disque perdu, migration ratée) | P6 (poids 2) |
| 5 (bonus) | Supprimer un utilisateur qui possède des jetons OAuth et des workflows | Les jetons d'un compte supprimé ne doivent pas rester en base | P1 (poids 3) |

Les étapes 1 à 4 sont celles de la couche dans `spikes/README.fr.md`. L'étape 5 est un ajout : P1 a un poids de 3 et aucune étape dédiée.

## Relationnel ou document : ce que la différence change pour nous

- **Relationnel (PostgreSQL)** : la forme est déclarée d'abord (`CREATE TABLE`), les lignes se référencent par des clés étrangères, et la base fait respecter les règles elle-même : unicité, références, transactions tout ou rien. Le coût se paie au départ (schéma, puis migrations à chaque changement).
- **Document (MongoDB)** : un document est stocké tel quel, sans schéma à déclarer, ce qui convient à un workflow (un arbre de nœuds de taille variable). Les règles qui portent sur plusieurs documents (références, cascades) ne sont pas garanties par la base : elles deviennent du code applicatif.
- **Nos données sont surtout relationnelles** : utilisateurs, identités externes, jetons OAuth, abonnements, hooks, exécutions se référencent tous. Seule la définition d'un workflow a une forme de document, et PostgreSQL range cette partie dans une colonne `JSONB`, interrogée avec `@>`.

## Durabilité : les volumes Docker, identiques pour les deux bases

Chaque base écrit ses fichiers sur un volume Docker nommé (`postgresql_data` sur `/var/lib/postgresql`, `mongodb_data` sur `/data/db`, voir `compose.yml`). Les données vivent donc hors du conteneur :

- Si le conteneur plante, redémarre ou est recréé (`docker compose up` après une panne, nouvelle version de l'image), la base repart sur le même volume et retrouve ses données. Les deux moteurs rejouent aussi leur propre journal au démarrage (WAL pour PostgreSQL, journal WiredTiger pour MongoDB), donc une écriture confirmée avant la panne n'est pas perdue.
- Cela fonctionne de la même façon pour PostgreSQL et MongoDB. Ce **n'est pas un critère qui les départage** ; c'est une propriété du déploiement que nous utiliserons dans les deux cas.
- Un volume ne remplace pas une sauvegarde. Il ne protège pas d'un `docker compose down -v`, d'un disque perdu ou plein, d'une migration ratée ou de données supprimées par erreur : le volume conserve exactement ce que la base a écrit, erreur comprise. C'est pourquoi l'étape 4 (sauvegarde et restauration) reste un contrôle à part.

Non mesuré par le banc de test : `test-db.sh` se termine par `docker compose down -v` pour que chaque exécution parte d'une base vide. Pour vérifier la reprise à la main : démarrer une base, lancer l'étape 1, `docker compose kill <base>`, `docker compose up -d --wait <base>`, puis lancer `node <base>/count.js` dans le runner et comparer.

## Résultats

_À remplir à partir de `results/postgresql.log` et `results/mongodb.log` (coller les deux tableaux SUMMARY et les deux tableaux CODE SIZE). Rien dans cette section ne doit être écrit avant les exécutions._

| Étape | Contrôle | PostgreSQL | MongoDB |
|---|---|---|---|
| 1 | Requête par trigger | | |
| 2a | Aucun événement traité deux fois | | |
| 2b | Un worker meurt en tenant un événement | | |
| 3 | Identifiant d'événement externe en double | | |
| 4 | Sauvegarde et restauration | | |
| 5 | Suppression de compte, aucun orphelin | | |

Distance (PostgreSQL, étapes 3×2, 2, 4 → max 4) : _à remplir_.

### Ce que le code montre déjà (vrai avant toute exécution)

Ce sont des faits sur le code qu'il a fallu écrire, pas des mesures :

- **Étape 1** : la requête tient en une ligne des deux côtés (`nodes @> $1::jsonb` contre `$elemMatch`). PostgreSQL demande un `CREATE TABLE` au préalable ; MongoDB ne demande rien.
- **Étape 2a** : les deux ont un moyen atomique de réserver un événement : `SELECT ... FOR UPDATE SKIP LOCKED` dans une transaction, ou `findOneAndUpdate` de `pending` vers `processing`.
- **Étape 2b** : dans PostgreSQL, la réservation est un verrou de ligne lié à la connexion, donc il disparaît quand le worker meurt. Dans MongoDB, la réservation est la valeur d'un champ : elle reste jusqu'à ce que quelqu'un la change, donc un bail (`claimed_at` plus un délai) et une tâche de reprise sont à écrire par nous. Le banc de test ne les écrit pas ; il compte l'événement bloqué.
- **Étape 3** : une ligne des deux côtés (une contrainte `UNIQUE`, un index unique). Dans MongoDB, oublier l'index revient à accepter les doublons en silence.
- **Étape 5** : `ON DELETE CASCADE` dans PostgreSQL ; deux suppressions supplémentaires dans notre code avec MongoDB, non atomiques sur un serveur seul (les transactions multi-documents demandent un replica set).

## Où on en était quand le temps s'est écoulé

_À remplir._

## Ce qui a pris le plus de minutes

_À remplir de mémoire. Candidats : la mise en place de Docker Compose (volumes, healthchecks, conteneur `runner` qui reste allumé), comprendre ce que les tests devaient prouver._

## Ce qu'il faudrait pour aller plus loin

- **Ne pas garder une transaction ouverte pendant un appel externe.** L'étape 2 laisse la transaction ouverte pendant que l'événement est « traité ». Une vraie réaction appelle une API externe, ce qui peut durer plusieurs secondes : la conception habituelle est de réserver avec une transaction courte et un bail, même dans PostgreSQL. À trancher dans l'ADR sur la déduplication des hooks.
- **Retries et dead letters (ENG-RETRY)** : non couverts ici.
- **File Redis devant la base (proposition)** : une file remet chaque événement à un seul worker, ce qui effacerait la différence de l'étape 2a entre les deux bases. Elle ne remplace pas l'étape 3 (le même événement mis deux fois en file est traité deux fois), et elle ajoute un service à faire tourner, sauvegarder et surveiller, là où l'ADR-0003 dit « pas besoin de broker ». Non testé ; il lui faut son propre ADR.
- **Migrations** : le spike crée les tables avec `CREATE TABLE IF NOT EXISTS` ; le MVP a besoin d'un outil de migration.
- **Nom du dossier** : le plan attend `spikes/db-postgresql/` ; ce spike est dans `spikes/db/` parce qu'il fait tourner deux bases. À aligner avec `docs/plan/tech-selection-persistence.fr.md` et `DISTANCE.md`.

## Observations de sécurité (libs d'auth, validation, réglages par défaut, CVE connues)

- **Les réglages par défaut diffèrent** (comportement documenté des images officielles, _à confirmer à la main_) : l'image PostgreSQL refuse de démarrer sans `POSTGRES_PASSWORD` ; l'image MongoDB démarre **sans authentification** quand aucun identifiant root n'est fourni.
- Aucun port n'est publié sur l'hôte : les bases ne sont joignables que depuis le réseau Compose.
- Les identifiants viennent de `.env` (ignoré par git) ; `.env.example` ne contient que des valeurs fictives.
- Tout le SQL utilise des paramètres (`$1`, `$2`), sans concaténation de données dans les requêtes.
- Le contenu `JSONB` et les documents MongoDB ne sont pas validés par la base : une faute de frappe comme `actve` est enregistrée sans erreur des deux côtés. Le validateur du serveur est le seul garde-fou (coût accepté dans l'ADR-0003).
- Non fait : TLS entre le serveur et la base, rôles aux droits limités, chiffrement au repos des jetons OAuth (SEC-CRYPTO), revue des CVE des deux images.

## IA (proposé, voir plus bas)

- Niveau d'aide : **fort**. L'humain a construit le fichier Compose et le lanceur pas à pas avec des explications, puis a lu l'étape 1 ligne par ligne. Le code des étapes 2 à 5, le lanceur final et le premier jet de ce fichier ont été écrits par l'IA d'un seul trait, et doivent encore être lus et expliqués par l'humain avant que les étapes comptent (règle IA n°3).
- Règles non suivies : la timebox (règle 4), le prompt de départ (règle 2) et le périmètre (deux bases au lieu du seul favori).
- Ce que l'IA a bien fait : _à remplir après les exécutions._
- Où elle s'est trompée ou a inventé une API : _à remplir après les exécutions (les erreurs du premier lancement vont ici)._ Connu à ce stade : elle a d'abord proposé un nom de branche qui ne suivait pas la convention de l'équipe, et a supposé, à partir d'un plan périmé, que le spike PostgreSQL revenait à quelqu'un d'autre.

## Verdict (1 ligne)

_Écrit par l'humain, après les exécutions._
