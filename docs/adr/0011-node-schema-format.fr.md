# 0011. Format des schémas de paramètres et de sortie des nœuds

- **Statut** : Proposé
- **Date** : 2026-12-09
- **Pourquoi cette décision mérite un registre** : chaque Action et REAction déclare ses schémas dans ce format, et le format sort du serveur par `about.json` : le builder web et le client mobile en dépendent.

## Contexte
L'[ADR-0008](0008-workflow-format.fr.md) impose à chaque nœud du registre (M08, #65) de déclarer :

- un **schéma de paramètres** : les `params` d'une étape sont vérifiés avec lui à l'enregistrement d'un workflow (M10b) ;
- un **schéma de sortie** : un chemin de clé comme `{{ trigger.labels.0 }}` n'est valide que si son chemin existe dans le schéma de sortie du nœud visé.

L'ADR-0008 ne dit pas dans quel format ces schémas sont écrits. Le format est lu à quatre endroits :

1. **Le validateur à l'enregistrement** (M10b) : il répond `400` avec le chemin JSON de chaque erreur.
2. **`about.json`** (M09) : le registre est le seul catalogue (ENG-EXT : « une nouvelle Action/REAction apparaît dans `about.json` sans second catalogue »), donc les schémas doivent se sérialiser en JSON simple.
3. **Le builder web** (M19, F11) : il affiche un formulaire à partir du schéma de paramètres et liste ce que le sélecteur de chemins de clé peut référencer à partir des schémas de sortie, sans exécuter de code.
4. **Les auteurs de nœuds** : quatre étudiants écrivent les nœuds (M13, F03), et ENG-EXT demande d'ajouter un nœud trivial en direct pendant la soutenance : écrire un schéma doit être rapide et difficile à rater.

Autres contraintes : la soutenance du MVP a lieu le 14/12, donc le format ne doit pas demander une longue intégration ; le serveur valide déjà les DTO des requêtes avec `class-validator` ([ADR-0002](0002-backend-framework.fr.md)) et publie de l'OpenAPI 3.0 ([ADR-0009](0009-openapi-client-generator.fr.md)), dont les objets schéma sont un dialecte de JSON Schema.

Candidats vérifiés sur npm le 2026-12-09 : `ajv` 8.20.0 (MIT, 4 dépendances), `zod` 4.6.7 (MIT, aucune dépendance, fournit `z.toJSONSchema()`), `@sinclair/typebox` 0.34.52 (MIT, aucune dépendance). Aucun spike n'a couvert cette question.

## Alternatives envisagées
- **JSON Schema complet validé par `ajv`** : le standard, et le validateur le plus rapide. Écarté pour le MVP : le langage complet (`$ref`, `oneOf`/`anyOf`, `if`/`then`, `patternProperties`) permet à un nœud de déclarer des schémas que le formulaire web et le sélecteur de chemins de clé ne savent pas afficher, donc il faudrait le restreindre de toute façon. Les chemins d'erreur d'`ajv` devraient aussi être traduits dans les chemins de workflow que demande l'ADR-0008. Comme notre format est un sous-ensemble de JSON Schema, remplacer plus tard notre validateur par `ajv` ne change aucun nœud.
- **Schémas `zod` dans le code** : très bonne ergonomie TypeScript. Écarté car le schéma devient du code et `about.json` dépendrait de la sortie de `z.toJSONSchema()`, que nous ne maîtrisons pas (par exemple `anyOf` pour les valeurs optionnelles ou nullables). Cela ajouterait aussi une seconde bibliothèque de validation à côté de `class-validator`.
- **`@sinclair/typebox`** : construit des objets JSON Schema simples et en déduit le type TypeScript, ce qui supprime l'écart entre le schéma d'un nœud et ses types TS. Écarté pour le MVP : une nouvelle dépendance pour un gain dont on peut se passer. C'est la première option à reconsidérer si cet écart cause des bugs, et elle produit les mêmes objets que ce format.
- **Classes DTO `class-validator` par nœud** : déjà dans la stack. Écarté car les classes ne se sérialisent pas dans `about.json` sans plomberie de réflexion, et un schéma de sortie n'est pas quelque chose que l'on valide à la requête.

## Décision
**Les schémas de paramètres et de sortie d'un nœud sont des objets JSON simples écrits dans un petit sous-ensemble de JSON Schema. Un validateur maison dans `server/src/nodes/` les vérifie, sans nouvelle bibliothèque.**

### Mots-clés autorisés
| Mot-clé | Où | Sens |
|---|---|---|
| `type` | tout schéma, obligatoire | `string`, `number`, `integer`, `boolean`, `array` ou `object` (un seul type, pas une liste) |
| `description` | tout schéma | texte affiché dans le builder et dans `about.json` |
| `properties` | `object` | ses champs ; les champs inconnus sont refusés dans `params` |
| `required` | `object` | noms des champs obligatoires (les autres sont optionnels) |
| `items` | `array` | le schéma de chaque élément |
| `enum` | `string`, `number`, `integer` | valeurs autorisées |
| `format` | `string` | indicatif (`uri`, `date-time`, `email`) : affiché à l'utilisateur, non vérifié au MVP |

Tout autre mot-clé est refusé au démarrage du registre : un nœud avec un schéma non supporté fait planter le serveur au démarrage au lieu d'échouer plus tard.

### Règles
- La racine d'un schéma de paramètres et d'un schéma de sortie est toujours `{ "type": "object", ... }`. Un nœud sans paramètre déclare `{ "type": "object", "properties": {} }`.
- Exemple de nœud : `params: { type: 'object', required: ['channel', 'content'], properties: { channel: { type: 'string', description: 'Nom du salon' }, content: { type: 'string' } } }`.
- Les erreurs ont la forme `{ path, message }`, où `path` est un chemin pointé depuis la racine du workflow (`then.0.params.channel`). M10b l'utilise tel quel dans la réponse `400`.
- **Chemins de clé dans `params`** ([ADR-0008](0008-workflow-format.fr.md)) : une chaîne mêlant texte et placeholders n'est valide que là où le schéma attend un `string`. Une chaîne qui n'est qu'un placeholder (`"{{ trigger.number }}"`) garde le type de la valeur lue. Elle est valide si le schéma de sortie du nœud visé déclare ce chemin avec le `type` attendu, et `integer` est accepté là où `number` est attendu.
- **Les schémas de sortie** listent chaque champ qu'un chemin de clé peut lire. Un champ non déclaré ne peut pas être référencé, même si le service le renvoie.
- `about.json` publie les schémas tels quels.

## Conséquences
- ➕ Aucune nouvelle dépendance, et un validateur d'une centaine de lignes facile à tester unitairement.
- ➕ Les schémas sont des données simples : `about.json`, le formulaire web et le sélecteur de chemins de clé les utilisent sans exécuter de code.
- ➕ Le format est du JSON Schema valide et peut être intégré au document OpenAPI : on peut passer plus tard à `ajv` ou TypeBox sans changer aucun nœud.
- ➕ Les chemins d'erreur sont produits directement au format de chemin de workflow dont M10b a besoin.
- ➖ Les types TypeScript des params et de la sortie d'un nœud sont écrits à la main à côté du schéma et peuvent s'en écarter. Accepté pour le MVP ; chaque test de nœud valide un exemple de ses params avec son schéma, et TypeBox est le recours si cela ne suffit pas.
- ➖ Pas d'unions, pas de `null`, pas de définitions partagées : un paramètre « chaîne ou nombre » doit choisir un seul type. Accepté pour les nœuds du MVP ; un besoin ultérieur s'ajoute comme nouveau mot-clé par un amendement de ce registre.
- ➖ `format` n'est pas vérifié : une URL ou une date invalide n'est détectée qu'à l'exécution du nœud.
