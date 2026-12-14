# Architecture Decision Records (registres de décisions)

> 🇬🇧 [README.md](README.md)

Un fichier par décision significative, numéroté dans l'ordre : `NNNN-<slug>.md` (anglais) et `NNNN-<slug>.fr.md` (français).

Format (adapté du modèle de Michael Nygard et de MADR) :

- **Statut** : `Proposé` → `Accepté` → (`Obsolète` | `Remplacé par NNNN`). Un registre remplacé n'est jamais supprimé ; il pointe vers son remplaçant.
- **Date** du dernier changement de statut.
- **Pourquoi cette décision mérite un registre** : une phrase (exigé par ENG-ADR).
- **Contexte** : les forces en jeu, pour *ce* projet.
- **Alternatives envisagées** : de vraies options, écartées *pour ce projet*, pas déclarées mauvaises dans l'absolu.
- **Décision**.
- **Conséquences** : positives et **au moins une conséquence négative acceptée**.

| # | Titre | Statut |
|---|---|---|
| [0001](0001-record-architecture-decisions.fr.md) | Consigner les décisions d'architecture | Accepté |
| [0002](0002-backend-framework.fr.md) | Framework back-end | Accepté |
| [0003](0003-persistence.fr.md) | Persistance | Accepté |
| [0004](0004-mobile-client.fr.md) | Technologie du client Android | Accepté |
| [0005](0005-web-client.fr.md) | Technologie du client web | Accepté |
| [0006](0006-self-hosted-deployment.fr.md) | Déploiement auto-hébergé | Accepté |
| [0007](0007-orm-and-job-scheduling.fr.md) | ORM et planification des tâches | Accepté |
| [0008](0008-workflow-format.fr.md) | Format de définition des workflows et modèle du moteur | Accepté |
| [0009](0009-openapi-client-generator.fr.md) | Générateur de client OpenAPI pour le web et le mobile | Accepté |
| [0010](0010-versioning-and-releases.fr.md) | Versions et releases | Accepté |
| [0011](0011-node-schema-format.fr.md) | Format des schémas de paramètres et de sortie des nœuds | Accepté |
| [0012](0012-mobile-testing.fr.md) | Outils de test du mobile | Accepté |
| [0013](0013-web-router.fr.md) | Routeur du client web | Accepté |
| [0014](0014-token-encryption.fr.md) | Stockage et chiffrement des jetons OAuth | Accepté |
| [0015](0015-hook-polling-and-deduplication.fr.md) | Polling des hooks et déduplication des événements | Proposé |
| [0016](0016-local-auth.fr.md) | Authentification locale : hash des mots de passe, mail de confirmation, session | Proposé |
| [0017](0017-mobile-navigation.fr.md) | Navigation du mobile | Accepté |
| [0018](0018-google-sign-in.fr.md) | Connexion Google (OIDC) pilotée par le serveur | Proposé |
| [0019](0019-mobile-vector-icons.fr.md) | Icônes vectorielles du mobile | Accepté |
| [0020](0020-mobile-splash-screen.fr.md) | Écran de lancement natif du mobile | Accepté |
| [0021](0021-mobile-animations.fr.md) | Animations du mobile | Accepté |
| [0022](0022-mobile-font.fr.md) | Police du mobile : Manrope | Accepté |
| [0023](0023-web-styling-tailwind.fr.md) | Styles du web : Tailwind CSS sur les tokens Blocs | Proposé |
