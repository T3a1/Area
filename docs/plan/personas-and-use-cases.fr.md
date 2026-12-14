# Persona et cas d'usage

> 🇬🇧 [personas-and-use-cases.md](personas-and-use-cases.md) · État : **v1 (2026-12-14)**, décrit le MVP

Cette page dit **pour qui est AREA** et **ce que cette personne automatise avec**, puis s'appuie sur ces besoins pour justifier les services construits et les features additionnelles choisies. La liste complète des services candidats est dans [services-catalogue.fr.md](services-catalogue.fr.md) ; les features et leurs critères d'acceptation sont dans [additional-features.fr.md](additional-features.fr.md).

## Persona : Inès, cheffe de projet étudiante

| | |
|---|---|
| **Qui** | Inès, 22 ans, en troisième année. Elle mène une équipe de 4 sur un projet d'école et maintient avec eux une petite bibliothèque open source. |
| **Outils qu'elle utilise déjà** | GitHub pour le code et les issues, Discord pour l'équipe, Gmail pour l'école et les contributeurs. |
| **Ce qu'elle fait à la main aujourd'hui** | Lit chaque nouvelle issue pour repérer les urgentes, prévient l'équipe sur Discord, répond aux contributeurs externes, rappelle le stand-up et la revue hebdomadaire. |
| **Frustrations** | Un bug urgent vu avec un jour de retard. Des contributeurs externes sans réponse qui s'en vont. Des rappels oubliés quand elle est occupée. Le même texte recopié dans trois outils. |
| **Contraintes** | Pas le temps d'écrire et d'héberger des scripts. Ne donnera pas ses mots de passe à un outil tiers. Veut voir quand une automatisation a échoué, et pourquoi. |
| **Réussite pour elle** | Les messages de routine partent seuls, et elle n'intervient que quand une décision humaine est nécessaire. |

## Cas d'usage sur le MVP

Chaque cas d'usage est un workflow que l'on peut construire dès aujourd'hui avec les briques du MVP :

| Type | Disponible |
|---|---|
| Actions (déclencheurs) | GitHub `new_issue` (sorties `repo`, `number`, `title`, `body`, `url`, `author`) · Timer `every` N minutes (sorties `time`, `tick`) |
| REActions | Discord `post_message` · GitHub `comment` · Gmail `send` |
| Condition | Une comparaison ou un groupe `all` / `any` : `equals`, `not_equals`, `contains`, `exists`, `gt`, `lt` ([ADR-0008](../adr/0008-workflow-format.fr.md)) |

### 1. Tri des bugs

*Besoin* : un bug urgent doit atteindre l'équipe en quelques minutes, pas le lendemain.

- **Déclencheur** : GitHub `new_issue` sur `ines/library`.
- **Condition** : `{{ trigger.title }}` `contains` `critical`.
- **then** : Discord `post_message` dans `#alerts` : « Critical: {{ trigger.title }} {{ trigger.url }} » → Gmail `send` à la personne d'astreinte → GitHub `comment` sur l'issue : « Merci, l'équipe a été prévenue. »
- **else** : Discord `post_message` dans `#triage` : « Nouvelle issue : {{ trigger.title }} ».
- *Temps gagné* : lire chaque issue à son arrivée ; les critiques reçoivent une réponse même la nuit.

C'est notre workflow de démo : un déclencheur, une condition et plusieurs réactions sur trois services.

### 2. Accueil des contributeurs externes

*Besoin* : un contributeur externe reçoit une réponse le jour même.

- **Déclencheur** : GitHub `new_issue` sur `ines/library`.
- **Condition** : `all` de `{{ trigger.author }}` `not_equals` chaque login de l'équipe.
- **then** : GitHub `comment` : « Merci @{{ trigger.author }} ! Nous répondons sous 48 h. » → Gmail `send` à Inès : « Issue externe à traiter : {{ trigger.url }} ».
- *Temps gagné* : une réponse manuelle par issue externe, et aucun contributeur laissé sans nouvelles.

### 3. Rappel du stand-up quotidien

*Besoin* : le stand-up asynchrone a lieu chaque jour, même quand Inès oublie.

- **Déclencheur** : Timer `every` 1440 minutes.
- **Condition** : aucune.
- **then** : Discord `post_message` dans `#standup` : « Stand-up : fait / en cours / bloqué, 3 lignes chacun. »
- *Temps gagné* : une petite tâche quotidienne, mais celle qu'on oublie le plus souvent.

### 4. Rappel de la revue hebdomadaire

*Besoin* : chacun arrive à la revue hebdomadaire avec ses cartes à jour.

- **Déclencheur** : Timer `every` 10080 minutes (une semaine).
- **Condition** : aucune.
- **then** : Gmail `send` à l'équipe : « Revue hebdomadaire demain : mettez vos cartes à jour sur le board. » → Discord `post_message` dans `#general` avec le même rappel.
- *Temps gagné* : un rappel à deux endroits, écrit une seule fois.

## Pourquoi ces services

| Service | Cas d'usage | Pourquoi celui-ci |
|---|---|---|
| **GitHub** (OAuth2) | 1, 2 | Là où se trouvent le travail de la persona et ses événements urgents. Fournit une Action (nouvelle issue) et une REAction (commentaire), donc un workflow peut répondre là où l'événement est né. |
| **Discord** (bot) | 1, 2, 3, 4 | Là où son équipe parle déjà ; chaque cas d'usage y aboutit. Un bot plutôt qu'un webhook, pour pouvoir ajouter plus tard une Action « nouveau message ». |
| **Gmail** (OAuth2) | 1, 2, 4 | Touche les personnes hors de Discord (astreinte, contributeurs, école). Partage le client Google avec la connexion Google. |
| **Timer** | 3, 4 | Tout ce qui est récurrent. Ne demande aucun compte, donc c'est aussi le déclencheur de démo le plus simple. |

Parmi le catalogue, ces quatre services ont été construits en premier parce qu'ensemble ils couvrent tous les cas d'usage ci-dessus avec au plus trois comptes OAuth2. Les autres candidats répondent à des besoins moins fréquents pour la persona : Google Calendar et Outlook (planification, mail sur un compte Microsoft), Spotify (partage de musique), Weather (utile seulement avec une condition sur la météo).

## Pourquoi ces features additionnelles

| Feature | Responsable | Ce qu'elle apporte à Inès ou à l'équipe | Cas d'usage ou risque qui la justifie |
|---|---|---|---|
| ENG-ADR | Romane | L'équipe peut expliquer et revoir chaque choix technique. | Quatre personnes qui décident vite : sans trace, les décisions se perdent ou se refont. |
| ENG-EXT | Léandre | Un nouveau service, c'est un nouveau nœud, sans toucher au moteur. | Les manques ci-dessous (Calendar, Action Gmail) peuvent être ajoutés vite. |
| ENG-RETRY | Thomas | Une réaction en échec est retentée, et une réaction n'est jamais exécutée deux fois. | Cas 1 : si Discord tombe la nuit, l'alerte critique doit quand même arriver, une seule fois. |
| SEC-CRYPTO | David | Ses jetons GitHub et Gmail sont chiffrés en base. | Contrainte « pas de mot de passe à un tiers » : les jetons sont ce qu'il y a de plus sensible après. |
| SYS-HEALTH | Romane | Qui héberge AREA voit tout de suite que la base ou le scheduler est en panne. | Tous les cas d'usage s'arrêtent si la base s'arrête ; en auto-hébergé, personne d'autre ne la surveille. |
| SYS-SECRETS | David | Aucun secret client ni aucune clé dans le code, l'historique ou les images. | Même contrainte : un secret OAuth qui fuit exposerait tous les utilisateurs. |

## Ce que le MVP ne sait pas encore faire

| Besoin de la persona | Brique manquante |
|---|---|
| Transférer à l'équipe le mail d'un enseignant avec une pièce jointe | Une **Action** Gmail (nouveau mail correspondant à un filtre) ; Gmail n'est qu'une REAction aujourd'hui |
| Planifier une séance de correction pour un bug critique | Google Calendar `create_event` |
| Alerter sur un push sur `main` ou une nouvelle pull request | Des Actions GitHub autres que `new_issue` |
| Trier par label plutôt que par titre | `labels` dans les sorties de `new_issue` |
| Rappeler à 9 h pile plutôt que toutes les N minutes | Une Action Timer « chaque jour à HH:MM » |

Ce sont des entrées pour la révision des features au MVP (M29) et pour les services ajoutés en phase finale.
