-- Alertes de l'équipe : e-mails (même file que ceux des clients) et notifications sur téléphone.

-- Contenu d'une alerte d'équipe, pour pouvoir relancer l'e-mail tel quel.
alter table notifications add column if not exists payload jsonb;

-- Un appareil autorisé par un membre de l'équipe à recevoir les notifications.
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);
alter table push_subscriptions enable row level security;
