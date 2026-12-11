# 0008. Format de définition des workflows et modèle du moteur

- **Statut** : Accepté
- **Date** : 2026-12-07
- **Pourquoi cette décision mérite un registre** : le JSON des workflows est un contrat partagé entre le serveur, le builder web et le client mobile, et le comportement du moteur (branches, passage de données, échecs) en découle.

## Contexte
Un workflow, c'est « quand cette Action se produit, exécuter ces REActions, éventuellement après une condition ». Le format est stocké en `JSONB` ([ADR-0003](0003-persistence.fr.md)) et lu par trois parties : le serveur le valide et l'exécute (M10, M11), le builder web l'édite (M19, F11) et le client mobile le liste (M24).

Les forces en jeu pour ce projet :

- **Le périmètre du moteur est figé à « linéaire + 1 condition »** ([risques du WBS](../../planning/project-wbs.fr.md)) : M11 est sur le chemin critique, le moteur doit rester petit.
- **Le nombre de réactions ne doit pas être limité par la structure** ([questions d'architecture](../plan/architecture-questions.fr.md)) : le workflow de démo demande au moins 4 réactions (F12).
- **Le workflow de démo demande une branche `else` et des données des étapes précédentes** ([catalogue des services](../plan/services-catalogue.fr.md), tri des bugs) : `{{ trigger.title }}` et `{{ node_3.start }}`, et sa condition dit « le titre **ou** les labels contiennent `critical` ».
- **Le format est validé à l'enregistrement** : le `JSONB` n'est pas contraint par la base, le validateur du serveur est le seul garde-fou.
- **Pas de coût caché pour les clients** : le sélecteur de key paths du web doit pouvoir lister ce qu'un nœud peut référencer sans évaluer un langage d'expressions.

Preuves : le spike de persistance stockait des workflows de 2 à 7 nœuds sous forme de liste plate de nœuds typés ([`spikes/db-postgresql/workflows.fixture.js`](../../spikes/db-postgresql/workflows.fixture.js)). Le DTO du spike back-end n'avait que `trigger` + `reactions`, sans passage de données ([`spikes/backend-nestjs/src/workflows/workflow.dto.ts`](../../spikes/backend-nestjs/src/workflows/workflow.dto.ts)).

## Alternatives envisagées
- **Graphe de nœuds et d'arêtes** (la forme utilisée par React Flow) : le plus général, et le plus proche d'un éditeur visuel. Écarté pour le MVP car le serveur devrait vérifier cycles, accessibilité et jonctions, et le moteur aurait besoin d'un ordonnanceur : plus de travail sur M11, le chemin critique, pour des workflows dont nous n'avons pas encore besoin. Toujours possible plus tard en version 2 du format.
- **Liste plate et ordonnée de nœuds typés** (`trigger`, `condition`, `reaction` dans un seul tableau, comme dans le spike de persistance) : simple à stocker, mais la place de la condition est ambiguë (qu'est-ce qui s'exécute avant ? peut-il y en avoir deux ?) et il n'existe pas de façon propre d'exprimer une branche `else`. Écarté.
- **Un langage d'expressions pour le passage de données** (JSONata, JSONPath, un moteur de templates comme Handlebars) : puissant, mais ajoute une dépendance au serveur et aux deux clients, rend la validation à l'enregistrement partielle (une expression ne se vérifie qu'en l'exécutant) et complique le sélecteur de key paths. Écarté : nous avons seulement besoin de « lire une valeur d'une étape précédente ».

## Décision
**Un document JSON par workflow, avec un déclencheur, au plus une condition et deux listes ordonnées de réactions (`then`, `else`). Les données passent d'une étape à l'autre par des key paths `{{ … }}` que nous résolvons nous-mêmes, sans bibliothèque de templates.**

### Format (version 1)
```json
{
  "version": 1,
  "trigger": {
    "id": "trigger",
    "service": "github",
    "action": "issue_opened",
    "params": { "repository": "team/area" }
  },
  "condition": {
    "any": [
      { "left": "{{ trigger.title }}", "operator": "contains", "right": "critical" },
      { "left": "{{ trigger.labels }}", "operator": "contains", "right": "critical" }
    ]
  },
  "then": [
    { "id": "alert", "service": "discord", "reaction": "post_message",
      "params": { "channel": "alerts", "content": "Bug: {{ trigger.title }} {{ trigger.url }}" } },
    { "id": "meeting", "service": "google_calendar", "reaction": "create_event",
      "params": { "title": "Fix {{ trigger.title }}", "start": "tomorrow 10:00" } },
    { "id": "ack", "service": "github", "reaction": "comment_issue",
      "params": { "issue": "{{ trigger.number }}", "body": "Acknowledged, scheduled for {{ meeting.start }}" } }
  ],
  "else": [
    { "id": "todo", "service": "microsoft_todo", "reaction": "create_task",
      "params": { "title": "Look at {{ trigger.title }}" } }
  ]
}
```

- `version` : entier, `1` pour ce registre. Un futur format l'incrémente et le serveur migre les workflows stockés.
- `trigger` : exactement un. Son `id` vaut toujours `"trigger"`. `service` + `action` désignent une Action du registre des nœuds (`about.json`), et `params` est sa configuration.
- `condition` : `null` (toujours exécuter `then`), une comparaison `{ left, operator, right }`, ou un groupe `{ "all": [comparaisons] }` / `{ "any": [comparaisons] }`. Les groupes ne s'imbriquent pas.
- Opérateurs : `equals`, `not_equals`, `contains` (sous-chaîne pour les chaînes, élément pour les tableaux), `exists`, `gt`, `lt`. `right` est absent pour `exists`.
- `then`, `else` : listes ordonnées d'étapes de réaction. `then` contient au moins une étape, `else` peut être vide. Chaque étape a un `id` (`^[a-z][a-z0-9_]*$`, unique dans le workflow, différent de `trigger`), `service` + `reaction` du registre des nœuds, et `params`.

### Key paths
- Syntaxe : `{{ <id>.<chemin> }}`, où `<id>` vaut `trigger` ou un id d'étape et `<chemin>` est séparé par des points (`trigger.labels.0` pour un indice de tableau).
- Autorisés dans les valeurs texte de `params` et dans `left`/`right` d'une comparaison.
- Portée : une étape peut référencer `trigger` et les étapes **qui la précèdent dans la même liste**. Une étape de `then` ne peut pas lire une étape de `else`, et inversement.
- Substitution : si la chaîne entière est un seul placeholder, la valeur garde son type JSON (nombre, tableau, objet) ; sinon elle est convertie en texte dans la chaîne.
- Dans une condition, un key path qui ne se résout pas ne fait pas échouer l'exécution : sa comparaison est fausse (`exists` indique si la valeur est présente). `gt` et `lt` comparent des nombres ; une chaîne contenant un nombre (`"42"`) compte comme tel, toute autre valeur rend la comparaison fausse.

### Validation à l'enregistrement (M10)
Rejet en `400` avec le chemin JSON de chaque erreur :
- `version`, service, Action ou REAction inconnus, ou `params` qui ne respectent pas le schéma de paramètres du nœud dans le registre ;
- id d'étape en double ou invalide, `then` vide, groupe de condition imbriqué, opérateur inconnu ;
- key path dont l'`<id>` est hors de portée, ou dont le `<chemin>` n'est pas dans le schéma de sortie déclaré par le registre pour ce nœud ;
- plus de 50 étapes dans une liste (un garde-fou pour le moteur, pas une limite produit).

### Modèle du moteur (M11)
Un événement de déclencheur crée une **exécution** (run) :
1. Le moteur lit la définition du workflow telle qu'elle est au début de l'exécution.
2. Il évalue la condition sur la sortie du déclencheur. La branche est `then` si la condition est `null` ou vraie, `else` sinon (un `else` vide termine l'exécution en `succeeded` sans étape).
3. Il exécute les étapes de la branche choisie **l'une après l'autre**, en résolvant les key paths juste avant chaque étape et en stockant la sortie de chaque étape sous son `id`.
4. Il **s'arrête à la première étape en échec** : les étapes restantes sont marquées `skipped` et l'exécution est `failed`. Un key path qui ne se résout pas à l'exécution fait échouer son étape.
5. L'enregistrement de l'exécution stocke l'événement, la branche prise et une entrée par étape (`id`, statut, heures de début et de fin, sortie ou erreur). C'est ce qu'affichent l'historique web (M20) et les exécutions mobiles (M24).

Les retries et le backoff sont hors de ce registre (ENG-RETRY, F05). Le moteur du MVP exécute `then` et `else`. Le builder du MVP (M19) peut n'exposer que `then` ; `else` et les groupes de condition arrivent avec le builder v2 (F11) sans changer le format.

## Conséquences
- ➕ Aucune limite structurelle au nombre de réactions : les 4+ réactions de la démo et sa branche `else` tiennent dans la version 1.
- ➕ La validation à l'enregistrement est complète : chaque key path est vérifié par rapport au registre, le builder peut afficher les erreurs avant toute exécution.
- ➕ Le sélecteur de key paths du web peut lister ce qu'une étape peut référencer à partir des schémas de sortie du registre, sans rien évaluer.
- ➕ Aucune nouvelle bibliothèque : le résolveur et l'évaluateur de condition font quelques dizaines de lignes côté serveur, faciles à tester unitairement.
- ➕ `version` laisse la place à un format en graphe (version 2) sans casser les workflows stockés.
- ➖ Pas de branches parallèles, pas de conditions imbriquées, pas de boucles, pas de condition après une réaction : accepté pour le MVP et la soutenance finale ; un utilisateur qui en a besoin crée deux workflows.
- ➖ Le registre des nœuds doit déclarer un schéma de sortie pour chaque Action et REAction, sinon les key paths vers elles ne peuvent pas être validés : du travail en plus sur chaque service (M13, F03).
- ➖ S'arrêter au premier échec signifie qu'une REAction instable bloque les étapes suivantes tant qu'ENG-RETRY (F05) n'est pas en place.
- ➖ Le `JSONB` ne contraint toujours pas le contenu : un workflow écrit en base hors de l'API échappe à la validation.
