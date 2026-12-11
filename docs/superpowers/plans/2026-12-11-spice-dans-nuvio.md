# Plan : héberger le site Spice Events dans la base Nuvio

Date : 11/12/2026. Statut : **à valider par Cédric** (rien n'est touché avant).

## Objectif

Le site Spice Events (vitrine mariage, particuliers) quitte son propre projet
Supabase (`spiceevents`, `tyghpfqyppiughrknuit`, Francfort) pour vivre dans la
base de Nuvio (`zqhgkchviwvwaqvwxgmy`, Irlande), dans un **schéma séparé
`spice`**. Même méthode que Cadence → Tréso et Sphere → CRM.

- **Nuvio ne bouge pas** : aucune table, fonction ni règle d'accès existante
  n'est modifiée. On ajoute seulement un schéma et un bucket.
- **Accès séparés** : le site garde son propre contrôle (`spice.est_admin()`,
  table `spice.administrateurs`). Un compte Nuvio n'a aucun droit sur le site,
  sauf s'il est dans `spice.administrateurs`. Le site ne voit rien de Nuvio.
- Bénéfice métier, **hors de ce plan** : plus tard, une demande de contact du
  site pourra devenir un mariage en préparation dans Nuvio, sans recopie.

## État des lieux (mesuré le 11/12/2026)

| | Site Spice Events | Nuvio |
|---|---|---|
| Taille | 13 Mo, 9 tables | 25 Mo, 82 tables |
| Comptes | 1 (`cedric@spiceevents.fr`, id `d2bd2845…`) | 14, dont `cedric@spiceevents.fr` (id `00000000…`) |
| Fichiers | bucket public `medias` **vide** (les 92 photos sont des images statiques `/images/…` livrées avec le code) | 8 buckets, dont un **`medias` déjà pris** |
| Fonctions | 5 : `touch_updated_at`, `est_admin` (SD), `audit_trigger` (SD), `articles_slug_fige`, `tests_sql` | — |
| Tâches planifiées | aucune (`pg_cron` absent) | — |
| Visiteur anonyme | lecture des contenus publiés : `articles`, `avis`, `equipe`, `galeries_photos`, `photos` | — |
| Demandes de contact | écrites côté serveur avec la clé `service_role` (aucun droit anonyme) | — |
| Triggers sur `auth.users` | aucun | **aucun** : créer ou fusionner un compte ne déclenche rien côté Nuvio |

Tables du site : `administrateurs` (1), `articles` (37), `audit_log` (388),
`avis` (85), `demandes_contact` (5), `equipe` (5), `galeries_photos` (101),
`photos` (92), `tentatives_connexion` (16).

## Décisions à figer avec Cédric

1. **Compte administrateur fusionné** : `cedric@spiceevents.fr` existe dans les
   deux bases. On garde le compte Nuvio (`00000000…`) et **son mot de passe
   Nuvio** ; l'ancien identifiant du site (`d2bd2845…`) est remplacé partout
   (administrateurs, journal, demandes suivies). Le mot de passe actuel du site
   est abandonné.
2. **Conséquence assumée d'un compte commun** : changer son mot de passe depuis
   l'un des deux sites le change pour les deux, et « déconnecter mes autres
   appareils » ferme aussi les sessions Nuvio (et inversement). Même chose pour
   le lien « mot de passe oublié » du site, qui réinitialise le mot de passe du
   compte commun.
3. **Bucket renommé** `medias` → `spice-medias` (public, 15 Mo, jpeg/png/webp/avif),
   car `medias` existe déjà dans Nuvio.

## Lot 1 — Base Nuvio (additif, sans effet sur Nuvio en production)

Migration `00NN_schema_spice.sql` (vérifier le prochain numéro libre au moment
de l'écrire : dernier fichier connu `0189_reception_pixup.sql`) :

- schéma `spice` ; copie fidèle des 9 tables, contraintes, index, 5 fonctions,
  triggers et policies, extraite du catalogue du projet actuel puis transposée
  `public.` → `spice.` (fonctions en `search_path ''`, noms qualifiés) ;
- droits : `anon` = `select` sur les 5 tables publiques seulement (comme
  aujourd'hui) ; `authenticated` = ce que les policies autorisent ;
  `service_role` = tout ; fonctions SD : `revoke … from public, anon`, sauf les
  prédicats des policies (`est_admin`) ;
- bucket `spice-medias` public et ses 4 policies (ajout, lecture, modification,
  suppression réservés à `spice.est_admin()`) ;
- vérification : comptes d'objets identiques au projet d'origine, analyseur de
  sécurité Supabase sans nouvelle alerte non listée, tests de Nuvio inchangés ;
- fichier de migration aussi commité dans le dépôt Nuvio (version + journal des
  versions).

**À faire par Cédric** dans le tableau de bord Supabase du projet **Nuvio** :
- Integrations → Data API → Exposed schemas : ajouter `spice` ;
- Authentication → URL Configuration → Redirect URLs : ajouter les adresses du
  site (domaine de production et `https://spiceevents.vercel.app/**`).

## Lot 2 — Code du site (version 1.1.0, branche, sans mise en production)

- `db: { schema: "spice" }` dans les 5 clients (`lib/supabase/public.ts`,
  `server.ts`, `client.ts`, `admin.ts`, `middleware.ts`) et dans
  `tests/audits-base.integration.ts` ;
- `BUCKET_MEDIAS = "spice-medias"` (`lib/photos/constantes.ts`) ; adresses
  publiques des images (`lib/photos/constantes.ts`, `lib/journal/admin.ts`) ;
- `next.config.ts` : `remotePatterns` vers l'hôte Nuvio et
  `/storage/v1/object/public/spice-medias/**` ;
- `lib/supabase/config.ts` : valeurs par défaut (URL, clé publishable) du
  projet Nuvio ; la CSP (`lib/securite/entetes.ts`) suit automatiquement ;
- audit RLS et tests mis à jour (noms de bucket, schéma) ; `tsc`, ESLint,
  Vitest et build au vert ; CHANGELOG.

## Lot 3 — Bascule

1. Copie base à base (fonctions temporaires protégées par un secret à usage
   unique, données jamais transitées par la conversation), déclencheurs
   désactivés pendant la copie (`session_replication_role = replica`),
   remplacement de `d2bd2845…` par `00000000…` partout ; le compte
   d'authentification du site n'est **pas** recopié (fusion). Séquences remises
   à niveau.
2. Contrôles : nombre de lignes table par table, aucune trace de l'ancien
   identifiant, identité simulée : visiteur anonyme (contenus publiés
   seulement, rien d'autre), Cédric (administration du site + Nuvio), un autre
   compte Nuvio (aucun droit sur le site).
3. **Cédric** change 3 variables du projet Vercel du site (Production et
   Preview) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `supabase_service_role_key` (valeurs du projet Nuvio), sans redéployer.
4. Juste avant la fusion : vérifier qu'aucune demande de contact ni
   modification n'est arrivée depuis la copie (sinon la reprendre).
5. Fusion sur `main` **avec l'accord explicite de Cédric**, suivi du
   déploiement.
6. Vérifications en production : pages publiques FR/EN, articles, avis,
   galeries, formulaire de contact (une demande de test, supprimée ensuite),
   connexion à l'administration avec le **mot de passe Nuvio**.
7. Neutralisation des fonctions temporaires de copie.

Retour arrière possible tant que l'ancien projet existe : remettre les 3
anciennes variables et redéployer la version précédente.

## Lot 4 — Sauvegardes et ancien projet

- La sauvegarde quotidienne de Nuvio (`supabase db dump`, tous les schémas
  utilisateur) couvre `spice` : à vérifier par une sauvegarde lancée à la main.
- `sauvegarde-fichiers.yml` de Nuvio : ajouter `spice-medias` à `BUCKETS`.
- Retirer la sauvegarde propre au site (`.github/workflows/sauvegarde.yml`, qui
  ne viserait plus rien) une fois la première sauvegarde Nuvio vérifiée.
- Hub : `backupRepo` du site → `cdricallard1986/nuvio-backups`.
- Ancien projet `spiceevents` : rappel programmé pour le mettre en pause
  (accord de Cédric demandé ce jour-là), suppression plus tard.

## Risques

| Risque | Parade |
|---|---|
| Un formulaire de contact envoyé entre la copie et la bascule serait perdu | contrôle juste avant la fusion, copie reprise si besoin |
| Le site public est indisponible pendant la bascule | quelques minutes au plus (redéploiement Vercel) ; l'ancien projet reste en ligne jusqu'au déploiement |
| Une règle d'accès du site laisse passer un compte Nuvio | tests en identité simulée (lot 3) avant la bascule |
| Une alerte de sécurité Supabase nouvelle sur Nuvio | analyseur de sécurité après le lot 1 ; rien de non listé |
