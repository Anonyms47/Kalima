# Connexions à la base de données

## Le principe

Chaque instance du site sur Vercel ouvre **une connexion** vers le pooler de Supabase (mode « session », port 5432). Le pooler accepte au plus **15 clients simultanés** (valeur lue dans le message d'erreur du 5 novembre : `max clients are limited to pool_size: 15`). Capacité = nombre d'instances × connexions par instance.

| | Avant | Maintenant |
|---|---|---|
| `DATABASE_POOL_SIZE` (Vercel) | 2 | **1** |
| Connexions par instance | jusqu'à 2 | **1** |
| Instances simultanées possibles avant saturation | 7 | **15** |

## Mesures (version de production locale, 20 visiteurs simultanés, 40 visites par page)

| Page | Requêtes SQL par visite | Durée médiane (pool 1) |
|---|---|---|
| Accueil | 6 | 345 ms |
| Catalogue | 5 | 234 ms |
| Fiche produit | 9 | 295 ms |
| Panier, box famille, événements, contact, conditions | 1 | 198 à 256 ms |
| Informations alimentaires | 5 | 237 ms |
| sitemap.xml | 4 | 83 ms |

Pic de connexions observé : **2 avec un pool de 2, 1 avec un pool de 1**, aucune erreur sur les 400 visites. Le passage à 1 connexion coûte environ 5 à 10 % de temps de réponse en charge, sans effet sur les erreurs. Outil de mesure : `DATABASE_QUERY_LOG=1` au lancement du serveur et `npx tsx scripts/load-check.mts` (local uniquement, refuse toute base non locale).

## Ce qui a été vérifié dans le code

- Un seul client SQL par instance (`src/lib/server/db.ts`), créé à la première requête ; aucun autre client de base (pas de client Supabase JS, le stockage passe par des appels HTTP).
- Aucune requête n'est lancée hors de sa transaction : les 44 tests et les parcours complets passent avec un pool de 1 (pas d'interblocage).
- Délais : connexion 10 s, inactivité 20 s ; la tâche planifiée (une fois par nuit) réutilise le même client.
- La sécurité par table (RLS) n'est pas touchée par ces réglages.

## Action manuelle conseillée (propriétaire)

Relever la limite côté Supabase : **Project Settings → Database → Connection pooling** (Supavisor) → **Pool size**.

- **Valeur actuelle observée :** 15.
- **Valeur recommandée :** 30 à 40, selon ce que l'offre autorise. Avec 1 connexion par instance, cela permet 30 à 40 instances simultanées : largement assez pour un pic après une publication sur les réseaux.
- **Justification :** la panne du 5 novembre venait de ce plafond atteint, pas du code. Une limite plus haute est la seule vraie marge de sécurité.
- Si la page ne permet pas la modification, la limite dépend de l'offre (taille de l'instance de base) : voir la page **Compute and Disk** du même projet.

## Bonnes pratiques

- Éviter les redéploiements en série : chaque nouvelle version laisse quelques instances en veille qui gardent leur connexion un moment.
- Ne pas passer au mode « transaction » (port 6543) sans test : il a déjà fait bloquer des requêtes sur ce projet (voir le commit « Permettre le mode session du pooler Supabase »).
- Les migrations s'appliquent à la construction du site en production (`scripts/migrate-on-deploy.mts`), avec une seule connexion et un verrou.
