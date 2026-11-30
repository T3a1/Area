# Spikes (preuves de concept)

> 🇬🇧 [README.md](README.md)

Un spike est un **temps fixe passé à acheter de l'information**, pas à construire une fonctionnalité. Quand le minuteur sonne, on s'arrête, que ça marche ou non. Les spikes sont les preuves pratiques derrière `docs/plan/tech-selection-*.md`.

## Règles

1. **Un spike par personne, un candidat par couche** : le favori provisoire du document de choix technologique de la couche (tableau ci-dessous).
2. Même timebox pour chaque spike : **40 minutes**, installation non comprise (voir plus bas).
3. Même objectif pour chaque spike : les étapes de la couche marquées **Dans les 40 min** (ci-dessous), dans l'ordre.
4. Un dossier par spike : `spikes/<couche>-<techno>/`, avec le code et un `SPIKE.md`.
5. Rédiger le `SPIKE.md` **immédiatement** quand le minuteur sonne.
6. Ne pas prolonger la timebox.

Pourquoi 40 minutes et un candidat par couche (changé le 30/11, le plan initial était 3 heures et trois candidats par couche) : il ne restait pas le temps de faire douze spikes de 3 heures avant la soutenance du plan. Les spikes ne comparent plus les candidats ; ils vérifient que le favori tient sur les étapes les plus risquées de sa couche. Les autres candidats sont notés par vérification documentaire uniquement, avec les mêmes critères (voir `docs/plan/tech-selection-*.md`). L'installation est faite avant le minuteur pour que les 40 minutes servent à ces étapes.

### Spikes

| Couche | Candidat | Pourquoi celui-ci | Qui | Issue |
|---|---|---|---|---|
| Back-end | NestJS | Décision provisoire (ADR-0002) ; le spike vérifie le point douteux, le test de contrat OpenAPI (C1), où ASP.NET Core est mieux noté sur le papier | Léandre | #6 |
| Persistance | PostgreSQL | Décision provisoire (ADR-0003) ; la déduplication et les workers concurrents sont le problème le plus dur du moteur | David | #13 |
| Web | React + React Flow | En tête de la matrice provisoire (63 contre 54) ; Romane peut passer à Svelte si la note W6 (compétences de l'équipe) en décide autrement | Romane | #9 |
| Mobile | Kotlin + Compose | Décision provisoire (ADR-0004) ; la redirection OAuth est l'étape la plus risquée | Thomas | #11 |

Les autres issues de spike (#7, #8, #10, #12, #14) sont laissées à leurs responsables, à fermer ou garder pour plus tard ; le spike auth (#15) passe au MVP.

## Installation avant le minuteur

Autorisé avant le minuteur, l'IA peut aider, identique pour chaque spike :

- outils installés (Node.js, JDK / SDK Android, Docker…) ;
- projet vide créé avec le générateur officiel (`nest new`, `npm create vite`, modèle Android Studio…), qui compile et se lance ;
- conteneur PostgreSQL lancé si la couche en a besoin.

Interdit avant le minuteur : tout code d'une étape de l'objectif.

## Objectifs par couche

Les numéros d'étape sont fixes : les critères de `docs/plan/tech-selection-*.md` y font référence.

### Back-end (`spikes/backend-<techno>/`)
1. Serveur sur le port lu dans la variable d'environnement `PORT` (8080 par défaut).
2. `GET /ping` → `200` avec exactement `{"status":"ok"}`.
3. `POST /workflows` qui valide un petit corps JSON (refus en `400` avec un corps d'erreur).
4. Description OpenAPI servie avec une interface navigable, générée ou écrite ; elle doit inclure la réponse `400`.
5. Un test automatisé qui échoue quand l'implémentation et la description OpenAPI divergent.
6. Enregistrer le workflow en PostgreSQL (ou le candidat de persistance) et le relire.
7. Bonus : une tâche de fond qui tourne toutes les 30 s sans requête HTTP.

**Dans les 40 min :** étapes 3, 4, 5, puis 6 s'il reste du temps.

### Web (`spikes/web-<techno>/`)
1. SPA construite avec Vite, appelant `GET /ping` sur une URL de serveur configurable.
2. Un graphe de 3 nœuds (trigger → condition → réaction) modifiable **uniquement au clavier**.
3. Deux langues, changeables à la volée.
4. Score d'accessibilité Lighthouse / axe noté.

**Dans les 40 min :** étapes 2 et 3, puis 4 s'il reste du temps.

### Mobile (`spikes/mobile-<techno>/`)
1. Écran de réglages pour saisir l'adresse du serveur, persistée.
2. Appel à `GET /ping` et affichage du résultat ; état d'erreur si injoignable.
3. Deux langues (suivant la langue du système).
4. Ouvre une URL d'autorisation OAuth dans un Custom Tab et reçoit la redirection (deep link).
5. APK debug construit en ligne de commande (`./gradlew assembleDebug`).

**Dans les 40 min :** étapes 4 et 5, puis 1 s'il reste du temps.

### Persistance (`spikes/db-<techno>/`)
1. Stocker un workflow (nombre de nœuds variable) et requêter « tous les workflows actifs dont le trigger est X ».
2. Deux workers concurrents prennent des événements en attente **sans traiter deux fois le même**.
3. Insérer deux fois le même identifiant d'événement externe : le second est refusé ou ignoré (déduplication).
4. Sauvegarde et restauration en une seule commande.

**Dans les 40 min :** étapes 3 et 2, puis 4 s'il reste du temps.

## Modèle de `SPIKE.md`

```markdown
# Spike : <techno>
- Auteur(s) :
- Date / timebox :
- Étapes atteintes (1..n) :
## Où on en était quand le temps s'est écoulé
## Ce qui a pris le plus de minutes
## Ce qu'il faudrait pour aller plus loin
## Observations de sécurité (libs d'auth, validation, réglages par défaut, CVE connues)
## IA (proposé, voir plus bas)
- Niveau d'aide : faible / moyen / fort
- Ce que l'IA a bien fait :
- Où elle s'est trompée ou a inventé une API :
## Verdict (1 ligne)
```

## `DISTANCE.md`

Un tableau par couche, une ligne par spike. Notre définition de la **distance parcourue** = nombre d'étapes **Dans les 40 min** entièrement atteintes dans la timebox, pondérées par leur difficulté pour *notre* projet (le test de contrat OpenAPI et la déduplication comptent double), plus le nombre de blocages rencontrés. Une distance courte sur le favori est un signal pour rouvrir la décision, pas un échec.

Ajouter cette ligne sous chaque tableau *(proposé)* : le spike a suivi les règles IA ci-dessous.

## Lancer un spike avec son agent Claude

Prérequis : l'installation unique de `WORKFLOW.md` est faite (votre `CLAUDE.local.md` avec votre rôle, `gh` connecté, `.claude/settings.json` partagé). Chaque spike est une issue sur le tableau, assignée à vous.

1. **Avant le minuteur** : `git pull`, lancer `claude` dans votre clone, faire `/inbox`, puis `/clear`. Faire l'[installation](#installation-avant-le-minuteur), rien de plus.
2. **`/start-task <n>`** : Claude lit l'issue, crée la branche, passe la carte en **In progress** et propose un plan. Vérifiez que le plan vise le dossier `spikes/<couche>-<techno>/` et les étapes ci-dessus, puis validez.
3. **Lancer le minuteur (40 min)** et donner le prompt de départ, identique pour chaque spike :
   > Spike pour `<couche>`, techno = `<techno>`. Objectif : atteindre le plus possible de ces étapes, dans l'ordre, dans `spikes/<couche>-<techno>/` : *(coller les étapes « Dans les 40 min » de la couche telles qu'écrites plus haut)*.
4. **Pendant les 40 min** : vous pilotez, Claude assiste. Lancez et lisez tout ce qu'il produit. Tenez un court journal des blocages et des erreurs de l'IA, qui servira pour le `SPIKE.md`.
5. **Quand ça sonne** : on arrête de coder. Demandez à Claude de rédiger le `SPIKE.md` à partir du modèle et de votre journal ; le verdict, c'est vous qui l'écrivez.
6. **`/handoff`** : Claude commite sur la branche, poste l'état sur l'issue, et vous ouvrez la PR (relue comme toute PR).
7. **Après le spike** : remplir la ligne de la couche dans `DISTANCE.md`.

### Règles d'usage de l'IA *(proposées, à valider en équipe)*

Le spike doit mesurer la techno, pas l'IA. Les mêmes règles s'appliquent donc à chaque spike :

1. **Même outil, mêmes réglages** : Claude Code, même modèle, `.claude/settings.json` partagé.
2. **Même prompt de départ** : les étapes de la couche copiées telles quelles, plus « techno = X ». Pas de prompt amélioré.
3. **L'humain pilote, l'IA assiste** : vous devez pouvoir expliquer chaque ligne à l'oral. Une étape dont on ne comprend pas le code ne compte pas comme atteinte.
4. **Le minuteur inclut l'IA** : prompts, attentes et corrections sont dans les 40 min. Avant le chrono, l'IA ne peut aider qu'à l'[installation](#installation-avant-le-minuteur).
5. **Partir du projet vide** : pas de code d'un autre spike ni d'une tentative précédente.
6. **Tracer l'usage** dans la section « IA » du `SPIKE.md`. C'est une vraie donnée : une techno où l'IA se trompe souvent coûtera plus cher au MVP.
7. **Dans `DISTANCE.md`** : une ligne qui précise que le spike a suivi ces règles.
