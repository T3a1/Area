# 0014. Stockage et chiffrement des jetons OAuth

- **Statut** : Proposé
- **Date** : 2026-12-09
- **Pourquoi cette décision mérite un registre** : les jetons tiers permettent au serveur d'agir sur les comptes GitHub, Gmail et Discord de nos utilisateurs ; leur mode de stockage décide de ce qu'expose une fuite d'un dump ou d'une sauvegarde de la base, et le format stocké ne peut plus changer ensuite sans rechiffrer chaque ligne.

## Contexte
Le serveur conserve un jeton d'accès OAuth (et parfois un jeton de rafraîchissement) par abonnement, dans la table `tokens` (ADR-0003, M04). Le planificateur de hooks et le moteur s'en servent en arrière-plan : le serveur doit donc pouvoir les lire sans que l'utilisateur soit présent. Le hachage est exclu, et « ne pas les stocker » aussi.

Ce qui doit être vrai, d'après SEC-CRYPTO ([additional-features.fr.md](../plan/additional-features.fr.md)) et les règles du rôle :
- les jetons sont chiffrés au repos avec un chiffrement **authentifié** : un évaluateur qui lit la table voit du texte chiffré, et un seul octet modifié rend le jeton inutilisable ;
- la clé est hors du code source, du dépôt et de la base, et sa mise en place est documentée ;
- un **identifiant de clé** est stocké avec chaque texte chiffré, pour pouvoir changer de clé ;
- aucun jeton, en clair ou chiffré, n'apparaît dans les journaux.

Contraintes de ce projet :
- Le schéma existe déjà : `access_token_ciphertext` et `refresh_token_ciphertext` sont deux colonnes `text`, sans colonne pour un identifiant de clé. Modifier le schéma, c'est modifier un contrat (migration, relecture par chaque responsable).
- Auto-hébergé, une seule stack Compose, aucun service cloud (ADR-0006). Les secrets sont dans un fichier `.env` sur le serveur ; `.env.example` fait référence (SYS-SECRETS).
- Un clone neuf doit démarrer avec `docker compose up` (SYS-SECRETS).
- Quatre étudiants, MVP le 14/12 : la solution doit être assez petite pour être relue et expliquée en soutenance.
- Bloque M07b (#64), puis les services du MVP (#73, #74), qui lisent les jetons.

Ce contre quoi on se protège : quelqu'un qui lit la base sans contrôler le serveur (fuite d'un dump ou d'une sauvegarde, injection SQL, accès en lecture au volume PostgreSQL), et quelqu'un qui peut écrire dans la base et échange des lignes. Ce contre quoi on ne se protège **pas** : quelqu'un qui contrôle le serveur en fonctionnement ou lit son environnement possède la clé.

Preuve : vérifié le 2026-12-09 avec `node:crypto` (Node 22, AES-256-GCM, IV aléatoire de 12 octets, étiquette de 16 octets). Un jeton se déchiffre à l'identique ; il est rejeté avec un bit modifié dans le texte chiffré, un bit modifié dans l'étiquette, une autre clé, ou d'autres données associées (le même texte chiffré présenté pour un autre utilisateur). Le texte chiffré a la longueur du jeton ; l'IV et l'étiquette ajoutent 28 octets.

## Alternatives envisagées
- **`pgcrypto` de PostgreSQL** (`pgp_sym_encrypt`) : aucun code à écrire côté serveur. Écarté pour ce projet : la clé voyage jusqu'à la base dans chaque requête, elle peut donc se retrouver dans les journaux de PostgreSQL et le serveur de base voit chaque jeton en clair, ce qui contredit « clé hors de la base ». Il n'offre ni AES-GCM ni données associées, et l'identifiant de clé resterait à ajouter nous-mêmes.
- **Un service de gestion de clés** (moteur transit de HashiCorp Vault, KMS cloud) : la clé n'atteint jamais le processus du serveur, rotation et audit sont fournis. Écarté pour ce projet : un KMS cloud contredit l'ADR-0006, et Vault est un service de plus à faire tourner, déverrouiller, sauvegarder et expliquer, pour une équipe de quatre à cinq jours du MVP. Y passer plus tard ne change que l'endroit d'où vient la clé.
- **libsodium** (`libsodium-wrappers` ou `sodium-native`, XChaCha20-Poly1305) : une API difficile à mal utiliser et un nonce plus long. Écarté pour ce projet : il ajoute une dépendance (compilation native ou WebAssembly) pour ce que `node:crypto` fournit déjà, et SEC-CRYPTO nomme AES-256-GCM.
- **Chiffrement du disque ou du volume seul** (LUKS sur le serveur Fedora) : transparent. Écarté comme réponse : un `pg_dump`, une sauvegarde copiée hors de la machine ou une injection SQL renvoient toujours des jetons en clair. Il peut s'ajouter par-dessus.
- **AES-256-CBC avec un HMAC séparé** : authentifié aussi quand c'est bien fait. Écarté : deux clés et un ordre d'opérations à respecter à la main, là où GCM donne les deux en un appel.
- **Une colonne `key_id`** à côté de chaque colonne chiffrée : explicite et interrogeable. Écartée pour le MVP : elle demande une migration d'une table partagée, et un préfixe dans la valeur stockée donne la même information.

## Décision
**Les jetons sont chiffrés par le serveur en AES-256-GCM avec `node:crypto`, avec des clés lues dans l'environnement, et stockés sous forme d'un texte versionné qui porte l'identifiant de clé.**

- **Chiffrement** : AES-256-GCM, un nouvel IV aléatoire de 12 octets à chaque chiffrement, étiquette d'authentification de 16 octets. Aucune nouvelle dépendance.
- **Format stocké**, dans les colonnes `text` existantes :
  `v1:<id de clé>:<iv>:<texte chiffré>:<étiquette>`, les trois derniers en base64url. `v1` permet de changer de format plus tard ; une valeur qui ne se lit pas est rejetée.
- **Données associées** : chaque texte chiffré est lié à son propriétaire et à son rôle par `<service>:<id utilisateur>:<access|refresh>`. Un texte chiffré copié dans la ligne d'un autre utilisateur, ou de la colonne de rafraîchissement vers la colonne d'accès, ne se déchiffre pas.
- **Clés** : une seule variable d'environnement, `TOKEN_ENCRYPTION_KEYS`, liste séparée par des virgules de `<id de clé>:<32 octets aléatoires en base64>`. La **première** entrée chiffre ; toutes peuvent déchiffrer. Une clé se génère avec `openssl rand -base64 32`. Les identifiants respectent `^[a-z0-9_-]{1,16}$`.
- **Mise en place** : la variable est définie dans le `.env` du serveur (ADR-0006), listée sans valeur dans `.env.example`, et transmise au service `server` par Compose. Elle n'est jamais commitée, jamais stockée en base, jamais journalisée.
- **Pas de clé, pas de jeton** : sans `TOKEN_ENCRYPTION_KEYS`, le serveur démarre quand même (clone neuf), mais l'abonnement répond `503` et rien n'est stocké. Il n'y a aucun repli vers du texte en clair. Une variable définie mais mal formée (base64 invalide, mauvaise longueur, identifiant en double) arrête le serveur au démarrage.
- **Rotation** : ajouter la nouvelle clé en tête de liste et redémarrer : les nouveaux jetons l'utilisent, les anciens se déchiffrent toujours. Rechiffrer les lignes restantes (script prévu en F07), puis retirer l'ancienne clé.
- **Un seul endroit** : seul le module OAuth chiffre et déchiffre (`TokenCipher`). Les nœuds lui demandent un jeton ; ils ne lisent jamais la table `tokens`.
- **Échecs** : un jeton qui ne se déchiffre pas (modifié, identifiant de clé inconnu, mauvais propriétaire) est traité comme un abonnement cassé : le nœud fait échouer son étape et l'utilisateur reconnecte le service. Les messages d'erreur et les journaux nomment l'abonnement, jamais la valeur.
- **Les jetons de rafraîchissement** sont chiffrés de la même façon.

## Conséquences
- ➕ Un dump ou une sauvegarde qui fuit ne contient aucun jeton utilisable, et l'évaluateur peut lire le texte chiffré avec `psql` (SEC-CRYPTO).
- ➕ Aucune nouvelle dépendance, aucun nouveau service, aucun changement de schéma : une centaine de lignes à relire, avec une API livrée avec Node.
- ➕ La modification et l'échange de lignes sont détectés, pas seulement masqués : l'étiquette couvre le texte chiffré et le propriétaire.
- ➕ La rotation est possible dès le premier jour, car l'identifiant de clé est dans chaque valeur.
- ➖ **Perdre la clé, c'est perdre tous les abonnements** : les textes chiffrés sont irrécupérables et chaque utilisateur doit reconnecter chaque service. Accepté ; la clé est sauvegardée séparément de la base.
- ➖ La clé se trouve dans l'environnement du processus serveur et dans un fichier `.env` sur la même machine que la base : qui prend le contrôle du serveur obtient les deux. Accepté pour un projet étudiant auto-hébergé ; un KMS ou Vault serait l'étape suivante et ne change que l'endroit où la clé est lue.
- ➖ La base ne peut ni chercher ni comparer des valeurs de jetons. Accepté : rien n'en a besoin.
- ➖ L'identifiant de clé est caché dans un texte au lieu d'une colonne : compter les lignes par clé pendant une rotation demande un `LIKE 'v1:<id>:%'`. Accepté pour éviter un changement de schéma avant le MVP.
- ➖ GCM n'est plus sûr si un IV est réutilisé avec la même clé. Accepté : les IV sont aléatoires et le nombre de jetons est infime devant la limite (2³² chiffrements par clé).
- ➖ La rotation reste une procédure manuelle et documentée, pas automatisée, jusqu'à F07.
