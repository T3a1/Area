# Spikes (preuves de concept)

> 🇬🇧 [README.md](README.md)

Un spike est un **temps fixe passé à acheter de l'information**, pas à construire une fonctionnalité. Quand le minuteur sonne, on s'arrête, que ça marche ou non. Les spikes sont les preuves pratiques derrière `docs/plan/tech-selection-*.md`.

## Règles

1. Même timebox pour chaque candidat d'une couche (par défaut : **3 heures**, voir plus bas).
2. Même objectif pour chaque candidat (ci-dessous).
3. Un dossier par candidat : `spikes/<couche>-<techno>/`, avec le code et un `SPIKE.md`.
4. Rédiger le `SPIKE.md` **immédiatement** quand le minuteur sonne.
5. Ne pas prolonger la timebox pour la techno qu'on préfère déjà.

Pourquoi 3 heures : assez pour atteindre les étapes OpenAPI et base de données, là où les candidats diffèrent vraiment, et assez court pour passer trois candidats par couche avant le 27/11.

## Objectifs par couche

### Back-end (`spikes/backend-<techno>/`)
1. Serveur sur le port lu dans la variable d'environnement `PORT` (8080 par défaut).
2. `GET /ping` → `200` avec exactement `{"status":"ok"}`.
3. `POST /workflows` qui valide un petit corps JSON (refus en `400` avec un corps d'erreur).
4. Description OpenAPI servie avec une interface navigable, générée ou écrite ; elle doit inclure la réponse `400`.
5. Un test automatisé qui échoue quand l'implémentation et la description OpenAPI divergent.
6. Enregistrer le workflow en PostgreSQL (ou le candidat de persistance) et le relire.
7. Bonus : une tâche de fond qui tourne toutes les 30 s sans requête HTTP.

### Web (`spikes/web-<techno>/`)
1. SPA construite avec Vite, appelant `GET /ping` sur une URL de serveur configurable.
2. Un graphe de 3 nœuds (trigger → condition → réaction) modifiable **uniquement au clavier**.
3. Deux langues, changeables à la volée.
4. Score d'accessibilité Lighthouse / axe noté.

### Mobile (`spikes/mobile-<techno>/`)
1. Écran de réglages pour saisir l'adresse du serveur, persistée.
2. Appel à `GET /ping` et affichage du résultat ; état d'erreur si injoignable.
3. Deux langues (suivant la langue du système).
4. Ouvre une URL d'autorisation OAuth dans un Custom Tab et reçoit la redirection (deep link).
5. APK debug construit en ligne de commande (`./gradlew assembleDebug`).

### Persistance (`spikes/db-<techno>/`)
1. Stocker un workflow (nombre de nœuds variable) et requêter « tous les workflows actifs dont le trigger est X ».
2. Deux workers concurrents prennent des événements en attente **sans traiter deux fois le même**.
3. Insérer deux fois le même identifiant d'événement externe : le second est refusé ou ignoré (déduplication).
4. Sauvegarde et restauration en une seule commande.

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

Un tableau par couche comparant les candidats. Notre définition de la **distance parcourue** = nombre d'étapes de l'objectif entièrement atteintes dans la timebox, pondérées par leur difficulté pour *notre* projet (le test de contrat OpenAPI et les tâches de fond comptent double), plus le nombre de blocages rencontrés.

Tous les candidats d'une couche ont été faits avec les mêmes règles IA (voir plus bas) : ajouter cette ligne sous chaque tableau *(proposé)*.

## Lancer un spike avec son agent Claude

Prérequis : l'installation unique de `WORKFLOW.md` est faite (votre `CLAUDE.local.md` avec votre rôle, `gh` connecté, `.claude/settings.json` partagé). Chaque spike est une issue sur le tableau, assignée à vous, une issue par candidat.

1. **Avant le minuteur** : `git pull`, lancer `claude` dans votre clone, faire `/inbox`, puis `/clear`. Ne rien préparer d'autre avec l'IA.
2. **`/start-task <n>`** : Claude lit l'issue, crée la branche, passe la carte en **In progress** et propose un plan. Vérifiez que le plan vise le dossier `spikes/<couche>-<techno>/` et les étapes ci-dessus, puis validez.
3. **Lancer le minuteur (3 h)** et donner le prompt de départ, identique pour chaque candidat :
   > Spike pour `<couche>`, techno = `<techno>`. Objectif : atteindre le plus possible de ces étapes, dans l'ordre, dans `spikes/<couche>-<techno>/` : *(coller les étapes de la couche telles qu'écrites plus haut)*.
4. **Pendant les 3 h** : vous pilotez, Claude assiste. Lancez et lisez tout ce qu'il produit. Tenez un court journal des blocages et des erreurs de l'IA, qui servira pour le `SPIKE.md`.
5. **Quand ça sonne** : on arrête de coder. Demandez à Claude de rédiger le `SPIKE.md` à partir du modèle et de votre journal ; le verdict, c'est vous qui l'écrivez.
6. **`/handoff`** : Claude commite sur la branche, poste l'état sur l'issue, et vous ouvrez la PR (relue comme toute PR). Puis `/clear` avant le candidat suivant.
7. **Quand tous les candidats d'une couche sont faits** : le responsable de la couche remplit son tableau dans `DISTANCE.md`.

### Règles d'usage de l'IA *(proposées, à valider en équipe)*

Le spike doit mesurer la techno, pas l'IA. Les mêmes règles s'appliquent donc à chaque candidat :

1. **Même outil, mêmes réglages** : Claude Code, même modèle, `.claude/settings.json` partagé.
2. **Même prompt de départ** : les étapes de la couche copiées telles quelles, plus « techno = X ». Pas de prompt amélioré pour la techno préférée.
3. **L'humain pilote, l'IA assiste** : vous devez pouvoir expliquer chaque ligne à l'oral. Une étape dont on ne comprend pas le code ne compte pas comme atteinte.
4. **Le minuteur inclut l'IA** : prompts, attentes et corrections sont dans les 3 h. Rien n'est préparé avec l'IA avant le chrono.
5. **Pas de copie entre spikes** : chaque candidat part de zéro, sans code d'un autre candidat.
6. **Tracer l'usage** dans la section « IA » du `SPIKE.md`. C'est une vraie donnée de comparaison : une techno où l'IA se trompe souvent coûtera plus cher au MVP.
7. **Dans `DISTANCE.md`** : une ligne qui précise que tous les candidats ont suivi les mêmes règles IA.
