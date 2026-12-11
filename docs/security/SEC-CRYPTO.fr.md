# SEC-CRYPTO : chiffrement au repos des jetons tiers

> 🇬🇧 [SEC-CRYPTO.md](SEC-CRYPTO.md)

Preuves pour la fonctionnalité SEC-CRYPTO ([additional-features.fr.md](../plan/additional-features.fr.md)). La conception et les alternatives écartées sont dans l'[ADR-0014](../adr/0014-token-encryption.fr.md). Ceci est la version 1 (MVP, M07b) : les points marqués « F07 » sont complétés pour le produit final.

## Ce qui est chiffré, et comment

| | |
|---|---|
| Données | Jetons OAuth d'accès et de rafraîchissement de chaque abonnement (`tokens.access_token_ciphertext`, `tokens.refresh_token_ciphertext`) |
| Chiffrement | AES-256-GCM (`node:crypto`), IV aléatoire de 12 octets à chaque chiffrement, étiquette d'authentification de 16 octets |
| Valeur stockée | `v1:<id de clé>:<iv>:<texte chiffré>:<étiquette>` (base64url) |
| Liée à | `<service>:<id utilisateur>:<access\|refresh>`, en données associées |
| Code | `server/src/oauth/aes-gcm-token-cipher.ts`, seul endroit qui chiffre ou déchiffre |

## Mise en place de la clé

La clé n'apparaît jamais dans le code source, le dépôt ou la base.

1. Générer une clé : `openssl rand -base64 32`.
2. La définir dans le `.env` du serveur, avec un identifiant au choix :
   `TOKEN_ENCRYPTION_KEYS=k1:<la valeur générée>`
3. Compose doit transmettre la variable au service `server`, et `.env.example` doit la lister sans valeur.
4. Garder une copie de la clé ailleurs que dans les sauvegardes de la base : sans elle, tous les jetons stockés sont perdus et chaque utilisateur doit reconnecter chaque service.

Sans la variable, le serveur démarre, mais l'abonnement répond `503` et rien n'est stocké. Une valeur mal formée arrête le serveur au démarrage, avec un message qui nomme la variable, jamais la clé.

## Critères d'acceptation et où les observer

| Critère | État | Preuve |
|---|---|---|
| Montrer ce qu'un dump exposait **avant** le chiffrement | F07 | Extrait de `pg_dump` avant/après à ajouter ici |
| Jetons chiffrés avec un chiffrement authentifié ; l'évaluateur lit du texte chiffré | ✅ | Requête `psql` ci-dessous ; tests dans `aes-gcm-token-cipher.spec.ts` |
| Clé hors du code, du dépôt et de la base ; mise en place documentée | ✅ | Section ci-dessus ; la clé n'est lue que dans `TOKEN_ENCRYPTION_KEYS` |
| Aucun jeton, en clair ou chiffré, dans les journaux | 🟡 | Test « writes no token, clear or encrypted, to the logs of a subscription » dans `subscriptions.spec.ts`. Exécution complète d'une AREA à vérifier en F07 |
| Rotation de clé documentée (identifiant de clé stocké avec chaque texte chiffré) | 🟡 | Procédure ci-dessous ; test « rotates: the first key encrypts, older keys still decrypt ». Script de rechiffrement en F07 |
| Un octet modifié → jeton rejeté | ✅ | Tests « rejects the value when any single character is altered » et « rejects one flipped bit in the ciphertext or in the tag » |

### Lire le texte chiffré

Après s'être abonné à un service :

```bash
docker compose exec db psql -U area -d area -c \
  "SELECT s.service, left(t.access_token_ciphertext, 40) AS stored FROM tokens t JOIN subscriptions s ON s.id = t.subscription_id;"
```

Chaque valeur `stored` commence par `v1:<id de clé>:` et ne contient aucun jeton lisible.

### Test de modification à la main

```bash
docker compose exec db psql -U area -d area -c \
  "UPDATE tokens SET access_token_ciphertext = access_token_ciphertext || 'A';"
```

Le prochain nœud qui a besoin de ce jeton fait échouer son étape avec « The stored token cannot be decrypted. » L'utilisateur reconnecte le service pour réparer l'abonnement.

### Lancer les vérifications automatiques

```bash
cd server && npm ci && npx vitest run src/oauth
```

## Rotation de clé

1. Générer une nouvelle clé et la placer **en tête** de liste, en gardant l'ancienne :
   `TOKEN_ENCRYPTION_KEYS=k2:<nouvelle>,k1:<ancienne>`
2. Redémarrer le serveur. Les nouveaux jetons sont stockés en `v1:k2:…` ; ceux stockés en `v1:k1:…` se déchiffrent toujours.
3. Rechiffrer les lignes restantes (script prévu en F07), ou attendre que chaque utilisateur se soit reconnecté.
4. Vérifier qu'aucune ligne n'utilise l'ancienne clé, puis la retirer de la liste :
   `SELECT count(*) FROM tokens WHERE access_token_ciphertext LIKE 'v1:k1:%' OR refresh_token_ciphertext LIKE 'v1:k1:%';`

## Limites connues

- Qui contrôle le serveur en fonctionnement ou lit son environnement possède la clé (ADR-0014).
- Se désabonner supprime notre copie des jetons ; cela ne les révoque pas chez le fournisseur.
