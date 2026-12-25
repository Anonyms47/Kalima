# Sauvegardes et restauration

Les données de KALIMA vivent à deux endroits : la **base de données** (commandes, comptes, produits, réglages) et le **stockage des photos** (Supabase, seau « produits »). Le code, lui, est dans Git.

## Ce qui n'a pas pu être vérifié

L'accès à l'interface Supabase n'est pas disponible depuis le dépôt. **Aucune sauvegarde Supabase n'est donc affirmée ici.** À vérifier par le propriétaire :

1. Supabase → le projet → **Database → Backups** : noter si des sauvegardes quotidiennes existent, leur durée de conservation, et si le bouton de restauration est proposé.
2. Si la page indique qu'aucune sauvegarde n'est disponible avec l'offre actuelle : activer l'option payante (sauvegardes quotidiennes, ou restauration à un instant précis) **ou** appliquer l'export régulier ci-dessous. Le plus sûr est de faire les deux.

## Export régulier fourni par le dépôt

Depuis une copie du dépôt (`npm ci` fait), avec `DATABASE_URL` de production dans `.env.local` (fichier jamais envoyé sur Git) :

```bash
BACKUP_PASSPHRASE="une phrase longue et secrète" npm run backup -- --photos
```

- crée `backups/kalima-AAAA-MM-JJ-HH-MM.dump.enc` : base complète, **chiffrée** (AES-256), droits de lecture réservés à l'utilisateur ;
- `--photos` télécharge aussi les photos des produits dans `backups/photos-…/` (variables `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORAGE_BUCKET`) ;
- les sessions, codes et liens de connexion (données temporaires) sont **exclus** ; aucun secret n'est écrit dans le fichier ;
- le dossier `backups/` est ignoré par Git : **ne jamais** y mettre de sauvegarde dans le dépôt ni sur un service public ;
- sans `BACKUP_PASSPHRASE`, le fichier n'est pas chiffré (un avertissement s'affiche) : il contient des données personnelles.

**Rythme conseillé :** une fois par semaine, et avant toute mise à jour importante. Garder les 4 dernières copies, sur un disque chiffré ou un coffre de mots de passe de l'équipe, **hors** de l'ordinateur qui fait l'export si possible. Conserver la phrase de chiffrement à part : sans elle, la sauvegarde est inutilisable.

## Restauration (procédure testée)

Testée en local : sauvegarde → restauration dans une base vide → mêmes nombres de lignes dans 12 tables, sécurité par table (RLS) conservée, application relue sans erreur.

1. **Déchiffrer** (si le fichier se termine par `.enc`) :
   ```bash
   BACKUP_PASSPHRASE="la phrase" npm run backup -- --decrypt backups/kalima-….dump.enc
   ```
2. **Préparer une base vide** (nouveau projet Supabase, ou base de secours) et exécuter dans son éditeur SQL :
   ```sql
   create schema if not exists extensions;
   create extension if not exists citext with schema extensions;
   alter database postgres set search_path = public, extensions;  -- remplacer postgres par le nom de la base
   ```
   (indispensable : les adresses e-mail utilisent le type `citext`).
3. **Restaurer** (connexion « session », port 5432, jamais 6543) :
   ```bash
   pg_restore --no-owner --dbname="postgresql://…@…:5432/postgres" backups/kalima-….dump
   ```
   Une seule erreur est normale : `schema "public" already exists`.
4. **Contrôler** : `select count(*) from orders;` etc., et `npm run db:migrate` (doit n'afficher aucune migration).
5. **Photos** : renvoyer le contenu de `backups/photos-…/` dans le seau « produits » du nouveau projet (même chemins), puis mettre à jour `SUPABASE_URL`, `STORAGE_PUBLIC_HOST` si le projet a changé.
6. **Basculer** : dans Vercel, remplacer `DATABASE_URL` (et les variables Supabase si le projet a changé), puis redéployer.

## Ce qui n'est pas dans la sauvegarde

Les réglages **Vercel** (variables d'environnement), **Brevo** et **Spaceship** ne sont pas dans la base : en garder une liste (noms des variables, sans leurs valeurs) dans le coffre de l'équipe.
