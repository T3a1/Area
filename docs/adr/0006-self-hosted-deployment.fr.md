# 0006. Déploiement auto-hébergé

- **Statut** : Proposé
- **Date** : 2026-12-07
- **Pourquoi cette décision mérite un registre** : l'endroit où AREA tourne décide de l'empaquetage de la stack, de la façon dont les callbacks OAuth et les webhooks atteignent le serveur, de la façon dont l'APK lui parle, et de ce que l'équipe doit exploiter elle-même.

## Contexte
- L'équipe ne veut pas de plateforme managée : ni Supabase, ni Vercel, ni EAS cloud, ni autre PaaS. La base, le serveur et le client web tournent sur une machine que nous contrôlons, et la stack doit tourner en local avec une seule commande pour le développement et la soutenance.
- L'équipe dispose d'une machine à domicile sous **Fedora Server** ; elle sera ouverte à Internet via **Tailscale**. Ni IP publique, ni redirection de ports, ni nom de domaine ne sont prévus.
- Le sujet attend une stack Docker Compose construite et lancée avec `docker compose build` et `docker compose up`, avec le serveur, le client web et un service qui construit l'APK Android, servi par le client web. Les ports et chemins ci-dessous suivent l'organisation habituelle d'AREA ; à vérifier dans le sujet avant M25.
- Ce qui exige une adresse HTTPS publique : les redirect URIs OAuth (la plupart des fournisseurs refusent le HTTP en clair hors `localhost`), les webhooks envoyés par les services externes, et l'APK Android en release, qui bloque le HTTP en clair (constaté dans le spike React Native, ADR-0004).
- Tâches concernées : M01 (#56, squelette Compose), M25 (#94, stack complète + build de l'APK), F17 (CD sans étape manuelle), SYS-BACKUP (fonctionnalité candidate).

## Alternatives envisagées
- **Plateformes managées (Vercel, Supabase, Render, EAS)** : le moins d'exploitation ; écartées par l'équipe, et l'évaluation du sujet lance de toute façon la stack Compose, donc nous maintiendrions deux chemins de déploiement.
- **VPS loué avec IP publique et domaine** : classique et robuste ; écarté pour l'instant car payant alors que le serveur à domicile existe déjà. Migrer plus tard revient à lancer le même fichier Compose ailleurs.
- **Redirection de ports sur la box + DNS dynamique** : aucun tiers ; écartée car elle expose le réseau domestique, dépend du FAI (CGNAT) et nous laisse gérer les certificats.
- **TLS dans le reverse proxy (Caddy avec Let's Encrypt, Nginx + certbot, Traefik)** : demande un domaine et les ports entrants 80/443 ; inutile quand Tailscale Funnel termine le TLS.
- **Tailscale Funnel sans reverse proxy, un port par service** (443 → web, 8443 → serveur) : aucun proxy à configurer ; écarté car le client web et l'API auraient des origines différentes (CORS partout) et Funnel n'offre que trois ports.
- **Construire les images sur le serveur** (`docker compose build` après un `git pull`) : pas de registre ; écarté pour la production car l'image déployée ne serait pas celle testée par la CI, et les builds (surtout l'APK) sont lents sur le serveur. Cela reste le fonctionnement en local.
- **Podman + podman-compose** (par défaut sur Fedora) : sans root et préinstallé ; écarté car des fonctions Compose dont nous dépendons (conditions de health check, contextes de build, profils) se comportent différemment, et toute l'équipe développe avec Docker.

## Décision
**Une seule stack Docker Compose, lancée telle quelle en local et sur notre serveur Fedora, exposée via Tailscale Funnel.**

- **Local** : `docker compose build && docker compose up` lance tout, sans compte ni service cloud :
  - `db` : `postgres:18` (ADR-0003), health check, volume nommé ;
  - `server` : API NestJS sur `8080`, démarre une fois `db` en bonne santé ;
  - `client_mobile` : construit l'APK release (`expo prebuild` + `assembleRelease`, sans EAS, ADR-0004) dans un volume partagé, puis s'arrête ;
  - `client_web` : **Caddy** sert le build React sur `8081`, `/client.apk` depuis le volume partagé, et relaie `/api` (et `/about.json`) vers `server`.
  - Un `docker-compose.override.yml` optionnel ajoute le rechargement à chaud pour le développement.
- **Production** : le même `docker-compose.yml` plus `docker-compose.prod.yml` (images du registre, politiques de redémarrage, pas de montage des sources) sur la machine Fedora Server, avec **Docker Engine** depuis le dépôt officiel de Docker.
- **Exposition et TLS** : `tailscaled` tourne sur l'hôte ; `tailscale funnel --bg 8081` publie `client_web` à l'adresse `https://<machine>.<tailnet>.ts.net` avec un certificat automatique. Cette origine unique sert le client web, l'API sous `/api`, les callbacks OAuth, les webhooks et l'APK. Rien d'autre n'est publié : SSH et la base ne sont joignables que dans le tailnet.
- **Images** : la CI construit les images `server`, `client_web` et `client_mobile` et les pousse sur **GitHub Container Registry (GHCR)**, étiquetées avec le SHA du commit.
- **Déploiement** : au MVP, à la main via Tailscale SSH : `docker compose pull && docker compose up -d`. À F17, un job de CD rejoint le tailnet avec une clé d'authentification éphémère et lance la même commande (workflow dans `.github/`, relu par David).
- **Secrets** : un fichier `.env` sur le serveur, lisible par l'utilisateur de déploiement seulement, jamais commité ; `.env.example` reste la référence (David). Les clés d'authentification Tailscale sont dans les secrets de la CI.
- **Sauvegardes** : un `pg_dump` planifié (conteneur ou timer systemd) vers un volume, copié hors de la machine ; restauration testée avec `pg_restore` (SYS-BACKUP).
- **Spécificités Fedora** : SELinux reste en mode enforcing, les bind mounts utilisent le label `:Z` ; `firewalld` n'ouvre rien vers le réseau local au-delà de ce dont Docker a besoin.

## Conséquences
- ➕ Aucun compte ni facture cloud ; la stack que les évaluateurs lancent en local est celle de la production.
- ➕ Une seule origine HTTPS publique, avec un nom stable, pour les redirect URIs OAuth, les webhooks et l'adresse du serveur dans l'APK, sans ouvrir la box.
- ➕ Passer plus tard sur un serveur loué revient à installer Docker et Tailscale et à lancer les mêmes fichiers.
- ➖ Nous exploitons la machine nous-mêmes : mises à jour de l'OS et de Docker, espace disque, supervision. Accepté ; `GET /health` (SYS-HEALTH) donne un premier signal.
- ➖ La disponibilité dépend d'une seule machine à domicile, de son alimentation et de sa connexion ; une panne arrête le service, y compris la réception des webhooks (les services externes peuvent réessayer ou perdre les événements). Accepté pour un projet étudiant ; la soutenance tourne de toute façon sur la stack locale.
- ➖ Nous dépendons de Tailscale (offre gratuite, Funnel limité aux ports 443/8443/10000, limites de bande passante, nom `*.ts.net` qui ne nous appartient pas). Accepté ; le remplacer demande un domaine et un proxy TLS, sans changement de la stack Compose.
- ➖ Un APK release construit en local et pointant vers `http://` (émulateur, réseau local) est bloqué par la règle Android sur le HTTP en clair : soit utiliser l'adresse HTTPS Funnel, soit autoriser le HTTP en clair pour les builds locaux via `expo-build-properties`. À trancher dans M25 avec le responsable mobile.
- ➖ GHCR lie le stockage des images à GitHub ; les images doivent être publiques ou le serveur a besoin d'un jeton de lecture.
