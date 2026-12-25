-- Commande sans compte : le client laisse son nom et son numéro, la suite se passe sur WhatsApp.
-- Une commande sans compte n'a ni utilisateur ni e-mail ; elle n'est visible que par l'équipe.
alter table orders alter column user_id drop not null;
alter table orders alter column customer_email drop not null;
-- Une box offerte et un parrainage exigent toujours un compte.
alter table orders add constraint guest_order_rules check (
  user_id is not null or (kind = 'standard' and ambassador_user_id is null)
);
alter table orders add constraint account_order_has_email check (user_id is null or customer_email is not null);
