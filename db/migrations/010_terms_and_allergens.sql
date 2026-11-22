-- Conditions acceptées au moment de la commande (version + date), allergènes par produit,
-- et copie des allergènes sur chaque ligne de commande (la fiche peut changer après coup).
-- Réécriture sûre : chaque instruction peut être rejouée sans effet.

alter table orders add column if not exists terms_version text;
alter table orders add column if not exists terms_accepted_at timestamptz;

alter table products add column if not exists allergens text not null default '';
alter table order_items add column if not exists allergens text not null default '';
