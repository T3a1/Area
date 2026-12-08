# 0009. Générateur de client OpenAPI pour le web et le mobile

- **Statut** : Proposé
- **Date** : 2026-12-07
- **Pourquoi cette décision mérite un registre** : les deux clients n'appellent le serveur qu'au travers de ce code généré, et c'est par lui qu'un changement de contrat casse la compilation du client au lieu d'échouer à l'exécution.

## Contexte
L'ADR-0004 (mobile) et l'ADR-0005 (web) disent toutes deux « client API généré depuis la description OpenAPI, générateur choisi au MVP ». Le serveur publie sa description OpenAPI 3.0 avec `@nestjs/swagger` (ADR-0002). Ce choix bloque M14 (test de contrat), M17a (écrans d'authentification web) et M22a (client mobile).

Contraintes pour ce projet :
- Un seul outil pour les deux clients : React + Vite dans le navigateur, React Native avec Expo sur Android (Hermes, pas d'API Node, support de `URL` incomplet).
- L'URL de base est fixée à l'exécution : l'utilisateur mobile saisit l'adresse du serveur.
- Chaque appel envoie un jeton bearer.
- Le générateur tourne en CI et dans les builds Docker, qui ont Node mais pas Java.
- Si le contrat change (champ renommé ou supprimé), le client doit échouer à `tsc`, pas devant l'utilisateur.
- Les bases de code web et mobile restent séparées (ADR-0004) : pas de paquet partagé.

Éléments : les trois options de #55 ont été lancées le 2026-12-07 sur un document OpenAPI de la même forme que celui produit par `@nestjs/swagger` pour le spike NestJS (`POST /workflows`, `GET /workflows/{id}`, un corps 400 typé, auth bearer). Pour chacune, nous avons écrit un petit appelant typé et l'avons compilé avec `tsc --strict`. Puis nous avons renommé `reactions` en `steps` dans la description, régénéré, et recompilé.

| | `openapi-typescript` 7.13 + `openapi-fetch` 0.17 | `@hey-api/openapi-ts` 0.99 | `openapi-generator` 7.17 (`typescript-fetch`) |
|---|---|---|---|
| Runtime nécessaire pour générer | Node | Node | **Java** (le wrapper npm échoue avec `java: command not found`) |
| Code généré | 1 fichier, 136 lignes (types seuls) | 16 fichiers, 2 050 lignes | 9 fichiers, 947 lignes |
| Bibliothèque à l'exécution | `openapi-fetch` (un fichier, ~20 ko non minifié) | aucune (client copié dans la sortie) | aucune (`runtime.ts` dans la sortie) |
| Champ renommé dans le contrat | erreur `tsc` | erreur `tsc` | erreur `tsc` |
| Nommage des appels | par chemin : `api.GET("/workflows/{id}")` | par operationId : `workflowsControllerFindOne()` | par operationId : `WorkflowsApi.workflowsControllerFindOne()` |
| API web utilisées à l'exécution | `fetch`, `Request`, `Headers` | `fetch`, `Request`, `Headers`, `FormData`, `TextDecoder` | `fetch` |
| Licence | MIT | MIT | Apache-2.0 |

Deux problèmes trouvés pendant le test, quelle que soit l'option choisie :
- `openapi-typescript` et `@hey-api/openapi-ts` plantent tous deux avec TypeScript 7 (ils appellent l'API du compilateur TypeScript, que la version 7 n'expose pas). Les deux fonctionnent avec TypeScript 5.9.
- Par défaut, `openapi-typescript` 7 rend obligatoire toute propriété qui a un `default`, y compris dans les corps de requête : `enabled` (défaut `true`) devenait obligatoire dans `POST /workflows`. L'option `--default-non-nullable false` corrige cela.

## Alternatives envisagées
- **`@hey-api/openapi-ts`** : une fonction prête à l'emploi par endpoint, des plugins pour TanStack Query et Zod. Rejeté pour ce projet :
  - il génère 15 fois plus de code pour le même contrat ;
  - il est encore avant la 1.0, donc une version mineure peut casser la sortie et il faudrait l'épingler exactement ;
  - ses noms de fonctions viennent des operationIds NestJS (`WorkflowsController_create` → `workflowsControllerCreate`), donc renommer une méthode de contrôleur renomme la fonction du client dans les deux applications, sauf à personnaliser les operationIds côté serveur.

  Ses plugins supplémentaires ne sont pas utiles pour le MVP.
- **`openapi-generator` (`typescript-fetch`)** : l'option la plus mûre, avec des générateurs pour de nombreux langages. Rejeté car il faut un runtime Java en CI et dans les builds Docker web et mobile, uniquement pour cette étape (ou une seconde image Docker en CI). Il génère aussi du code à base de classes lié aux operationIds, comme `@hey-api/openapi-ts`.
- **orval** (cité dans la vérification sur dossier W5 de `tech-selection-frontend.fr.md`) : non évalué. Il est construit autour de hooks React Query/SWR, et #55 limitait la comparaison aux trois options ci-dessus.

## Décision
**`openapi-typescript`** génère les types TypeScript depuis la description OpenAPI du serveur, et **`openapi-fetch`** effectue les appels, dans `web/` comme dans `mobile/`.

- Chaque client a un script `npm run gen:api`, en gros : `openapi-typescript <openapi.json> -o src/api/schema.d.ts --default-non-nullable false`. L'entrée est le document OpenAPI exporté par le serveur (son chemin est fixé par M14). Le fichier généré est commité.
- Chaque client a un petit module (`src/api/client.ts`) qui fait trois choses : créer le client avec `createClient<paths>({ baseUrl })` (sur mobile, l'adresse configurée par l'utilisateur), ajouter un middleware qui pose `Authorization: Bearer …`, et l'exporter. Les écrans n'importent que ce module.
- La CI lance `gen:api` dans les deux clients et échoue si le fichier généré diffère de celui commité (`git diff --exit-code`), puis lance `tsc`. Un changement de contrat apparaît donc, dans la même PR, sous forme d'erreurs de compilation dans chaque client qui utilise la partie modifiée.
- `openapi-typescript` et `typescript@5` sont des dépendances de développement ; seul `openapi-fetch` est livré dans le bundle web et dans l'APK.
- Le web et le mobile génèrent chacun leur propre copie ; il n'y a pas de paquet API partagé (ADR-0004).

## Conséquences
- ➕ Aucun Java nulle part. La génération prend bien moins d'une seconde, et la CI et Docker n'ont besoin que de Node.
- ➕ Presque rien à relire : un fichier de types, et des appels écrits avec la vraie URL (`"/workflows/{id}"`), identique à la description OpenAPI et aux routes du serveur. Renommer une méthode NestJS ne change pas le client.
- ➕ Un champ renommé ou supprimé est une erreur `tsc` dans chaque client, dans la même PR que le changement de contrat (sert M14).
- ➕ Les corps d'erreur sont typés aussi : le `ValidationErrorDto` du 400 est disponible dans `error` après un appel.
- ➖ Les types ne sont pas vérifiés à l'exécution : si le serveur renvoie quelque chose qui ne correspond pas à sa propre description, les clients ne le verront pas. Nous l'acceptons et comptons sur le test de contrat du serveur (M14) pour garder la description fidèle.
- ➖ Les générateurs ont besoin de TypeScript 5 (ils plantent avec TypeScript 7). Nous épinglons `typescript@5` pour la génération, et nous revérifierons avant de passer un client à TypeScript 7.
- ➖ L'option `--default-non-nullable false` est facile à oublier. Sans elle, tout champ avec une valeur par défaut devient obligatoire dans les corps de requête. Elle est posée une fois dans le script `gen:api`.
- ➖ `openapi-fetch` est encore avant la 1.0 (0.17) : nous épinglons la version mineure et lisons le changelog avant de la mettre à jour.
- ➖ Pas encore lancé dans l'application Expo. Le runtime n'utilise que `fetch`, `Request` et `Headers`, que React Native fournit, et pas `URL`. M22a doit vérifier le premier appel authentifié sur un appareil ou un émulateur, et revenir à cette ADR s'il échoue.
- ➖ Il n'y a pas de fonctions prêtes à l'emploi par endpoint : chaque client écrit ses propres petits wrappers (ou hooks) là où ils sont utiles.
