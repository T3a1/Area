# Features additionnelles : sélection

> 🇬🇧 [additional-features.md](additional-features.md) · État : **Choisie par l'équipe le 2026-11-23** (révisable une fois, au jalon MVP du 2026-12-14)

## Résumé

| Id | Sujet | Difficulté | Domaine | Responsable | Observable au MVP ? |
|---|---|---|---|---|---|
| ENG-ADR | Registres de décisions d'architecture | 1 | Génie logiciel | Romane | ✅ oui |
| ENG-EXT | Connecteurs extensibles | 2 | Génie logiciel | Léandre | 🟡 en partie (interface de nœud + registre) |
| ENG-RETRY | Retries et idempotence | 2 | Génie logiciel | Thomas | ❌ après le MVP |
| SEC-CRYPTO | Chiffrement au repos | 2 | Sécurité | David | 🟡 en partie (jetons chiffrés) |
| SYS-HEALTH | Health checks | 1 | Système | Romane | ✅ oui |
| SYS-SECRETS | Gestion des secrets | 1 | Système | David | ✅ oui |
| **Total D** | | **9** | 3 domaines | | ≥ 3 points au MVP (1/3 de 9) |

Exigence : **D ≥ 2 × M = 8**. On prend **9** pour garder un point de marge : une feature pas entièrement livrée ne compte pour rien.

La dernière colonne est la prévision faite au Plan. Ce qui est réellement observable est dans [État au MVP](#état-au-mvp-2026-12-14).

## État au MVP (2026-12-14)

Le sujet demande au MVP une **progression observable sur au moins un tiers des points choisis** (3 sur 9). La progression est observable sur **7 points sur 9** : toutes les features sauf ENG-RETRY. Aucune feature n'a encore tous ses critères, donc aucune ne compte comme livrée : une feature n'apporte ses points qu'à la Final, quand chaque critère peut être observé. Les cases cochées de la section suivante sont les critères atteints sur `main`.

| Feature | Points | Critères atteints | Ce qui est observable | Où l'observer ou le démontrer | Reste à faire |
|---|---|---|---|---|---|
| ENG-ADR | 1 | 3 sur 5 | 23 ADR, chacun avec contexte, alternatives étudiées, décision, conséquences, date, statut et « Why this deserves a record ». Le moteur de workflows est l'[ADR-0008](../adr/0008-workflow-format.fr.md) ; l'[ADR-0004](../adr/0004-mobile-client.fr.md) a été révisé avec ses preuves (Flutter → React Native) | `docs/adr/` et son index | Vérifier que chaque alternative est écartée *pour ce projet* ; chaque membre décrit le produit avec une option écartée (soutenance). Les ADR 0011, 0013, 0014, 0015, 0016, 0018 et 0023 sont encore Proposed : chacun doit être approuvé par tous les membres dans une PR pour devenir Accepted |
| ENG-EXT | 2 | 3 sur 5 | Interface et registre des nœuds ; nœuds enregistrés au démarrage depuis une seule liste ; `about.json` construit depuis le registre ; [`HOWTOCONTRIBUTE.fr.md`](../../HOWTOCONTRIBUTE.fr.md) (#267), dont l'exemple a été vérifié : le nouveau nœud apparaît dans `about.json` sans toucher d'autre fichier | `server/src/nodes/`, `HOWTOCONTRIBUTE.md`, `GET /about.json`. Démo : suivre le guide, `docker compose up -d --build server`, le nœud apparaît | Le dernier type de nœud ajouté dans son propre commit, et l'ajout en live à la Final (F10) |
| ENG-RETRY | 2 | 0 sur 6 | Rien pour l'instant | — | Tout : F05 et F06, à partir du 16/12 |
| SEC-CRYPTO | 2 | 3 sur 6 | Jetons chiffrés en AES-256-GCM, stockés sous la forme `v1:<id de clé>:…` ; clé lue uniquement dans `TOKEN_ENCRYPTION_KEYS` ; un octet modifié est refusé. Des tests unitaires couvrent aussi « aucun jeton dans les logs d'un abonnement » et « les anciennes clés déchiffrent encore » | [SEC-CRYPTO.fr.md](../security/SEC-CRYPTO.fr.md) (requête `psql`, test d'altération à la main), `npx vitest run src/oauth` | Dump avant/après, vérification des logs sur une exécution complète, script de rechiffrement pour la rotation (F07) |
| SYS-HEALTH | 1 | 4 sur 5 | `GET /health` rapporte séparément `database` et `hookScheduler`, répond 503 quand l'un est en panne, en moins d'1 s même si la base ne répond pas, sans détail d'erreur (#266) | `GET /health`. Démo : `docker compose stop db`, puis `curl -i localhost:8080/health` répond 503 | Rapporter les fournisseurs OIDC (#263) |
| SYS-SECRETS | 1 | 3 sur 5 | `.env.example` liste chaque variable avec une description et sans valeur (#255) ; le produit démarre depuis un clone neuf avec un `.env` vide ; les secrets viennent uniquement de l'environnement (`.env` est exclu de l'image du serveur). gitleaks analyse chaque commit de chaque PR en CI : #256 a planté un faux secret et a été bloquée | Job CI `gitleaks`, `.gitleaks.toml`, `.env.example` | Analyser tout l'historique en CI (aujourd'hui seulement les commits de la PR), grep des logs d'une exécution complète (F08) |

**Révision (M29)** : la sélection peut changer pour la dernière fois à ce jalon. Décision en attente : la position de chaque membre est dans #103 à #106.

## Justification de la sélection

1. **Synergie avec la base commune.** Chaque feature renforce quelque chose que la base commune exige déjà : ADR (décisions documentées), HOWTOCONTRIBUTE.md (ENG-EXT), stockage des jetons OAuth (SEC-CRYPTO), configuration Docker Compose (SYS-SECRETS), hooks autonomes (SYS-HEALTH, ENG-RETRY). Peu d'effort part dans des features à côté du produit.
2. **Trois domaines.** Génie logiciel, sécurité et système, comme le recommande le sujet.
3. **Contre nos faiblesses, pas par confort.** Les responsables sont volontairement placés hors de leur domaine principal quand c'est possible : Romane (UI/UX) porte deux features serveur/processus ; Thomas (mobile) porte le moteur de retry.
4. **Risque.** Aucune feature de difficulté 3 : le MVP arrive trois semaines après le début, et une grosse feature ratée coûterait 3 points d'un coup. AI-NODE (3) reste candidate pour l'unique révision autorisée au MVP.

## Par feature : objectif d'apprentissage et critères d'acceptation

### ENG-ADR (1) : Romane
*Apprentissage* : écrire une décision pour qu'une personne absente puisse la reformuler avec son coût.
- [x] ≥ 3 ADR significatifs, dont un sur le **moteur de workflows**, chacun disant pourquoi il mérite un registre.
- [x] Chacun a un contexte, de vraies alternatives, une décision, des conséquences acceptées.
- [ ] Les alternatives sont écartées *pour ce projet*.
- [x] Datés, avec statut ; les remplacés pointent vers leur remplaçant.
- [ ] Chaque membre sait décrire le produit avec une option écartée.
*Où l'observer* : `docs/adr/`.

### ENG-EXT (2) : Léandre
*Apprentissage* : concevoir une frontière de plugins (interface + registre) qui garde le moteur fermé à la modification.
- [x] Interface de nœud commune et documentée (validation + exécution).
- [x] Types de nœuds enregistrés au démarrage, sans chargement dynamique de code tiers.
- [ ] Le commit qui ajoute le dernier type de nœud ne touche que ce nœud et son enregistrement.
- [ ] Procédure dans `HOWTOCONTRIBUTE.md` ; un nœud trivial est ajouté en live pendant la soutenance.
- [x] Une nouvelle Action/REAction apparaît dans `about.json` sans second catalogue.
*Où l'observer* : `server/src/nodes/`, historique git, `HOWTOCONTRIBUTE.md`, `GET /about.json`.

### ENG-RETRY (2) : Thomas
*Apprentissage* : comprendre comment retry, persistance et idempotence dépendent les uns des autres.
- [ ] Retries automatiques bornés avec délais croissants, annoncés à l'avance.
- [ ] Aucun broker requis.
- [ ] REActions à effet de bord protégées contre les doublons (clé d'idempotence par exécution + nœud).
- [ ] Stockage des dead letters, consultable et rejouable.
- [ ] L'évaluateur supprime la cause et rejoue avec succès une exécution en dead letter.
- [ ] La politique (tentatives, délais) est de la configuration.
*Où l'observer* : `server/src/engine/retry`, API + vue web des dead letters, fichier de configuration.

### SEC-CRYPTO (2) : David
*Apprentissage* : chiffrement authentifié, gestion et rotation des clés.
- [ ] Montrer ce qu'un dump de la base exposait **avant** le chiffrement.
- [x] Jetons tiers chiffrés avec un chiffrement authentifié (AES-256-GCM) ; l'évaluateur lit du texte chiffré.
- [x] Clé hors du code, du dépôt et de la base ; mise à disposition documentée.
- [ ] Aucun jeton (en clair ou chiffré) dans les logs d'une exécution complète.
- [ ] Rotation de clé documentée (identifiant de clé stocké avec chaque texte chiffré).
- [x] Un octet modifié → jeton refusé.
*Où l'observer* : `docs/security/SEC-CRYPTO.md` (modèle de preuve), session `psql`, logs.

### SYS-HEALTH (1) : Romane
*Apprentissage* : modéliser les dépendances et borner les vérifications.
- [ ] `GET /health` rapporte séparément la base, les fournisseurs OIDC et l'ordonnanceur des hooks (JSON).
- [x] Dépendance requise en panne → statut en échec (HTTP 503).
- [x] L'arrêt du conteneur de base est identifié.
- [x] Répond en moins d'1 s même si une dépendance est injoignable.
- [x] Aucun secret, chaîne de connexion ou stack trace exposé.

### SYS-SECRETS (1) : David
*Apprentissage* : hygiène des secrets dans le code, l'historique, les images et les logs.
- [ ] Scan de secrets (gitleaks) sur le contenu et l'historique propre, en CI.
- [x] `.env.example` complet avec descriptions et valeurs inoffensives.
- [x] Clone neuf + `.env` issu de l'exemple démarre le produit.
- [x] Secrets uniquement par l'environnement, jamais intégrés aux images.
- [ ] Aucun secret dans les logs des services (grep d'une exécution complète).

## Politique de révision
La sélection peut être révisée **une fois**, au MVP (2026-12-14). Candidates si une feature s'avère plus dure que prévu : AI-NODE (3), SEC-DEPS (1), SYS-BACKUP (2). Toute mauvaise surprise de difficulté est signalée tout de suite au responsable local et notée pour le post-mortem.
