import "server-only";
import { sql } from "./db";
import { RETENTION } from "./retention-rules";

export async function purgeExpiredData() {
  const counts: Record<string, number> = {};
  const day = `${RETENTION.connectionDataDays} days`;

  counts.sessions = (await sql`delete from sessions where expires_at < now() - ${day}::interval`).count;
  counts.login_codes = (await sql`delete from login_codes where expires_at < now() - ${day}::interval`).count;
  counts.login_links = (await sql`delete from login_links where expires_at < now() - ${day}::interval`).count;
  counts.rate_limits = (await sql`delete from rate_limits where window_start < now() - ${`${RETENTION.rateLimitDays} days`}::interval`).count;
  counts.notifications = (await sql`delete from notifications where created_at < now() - ${`${RETENTION.notificationMonths} months`}::interval`).count;

  const years = `${RETENTION.years} years`;
  counts.audit_log = (await sql`delete from audit_log where created_at < now() - ${years}::interval`).count;
  // Demandes jamais finalisées : trois ans après le dernier échange.
  counts.event_requests = (
    await sql`delete from event_requests where status in ('new', 'in_discussion', 'quote_sent', 'declined') and updated_at < now() - ${years}::interval`
  ).count;
  counts.family_box_requests = (
    await sql`delete from family_box_requests where status in ('new', 'quoted', 'cancelled') and updated_at < now() - ${years}::interval`
  ).count;
  // Comptes sans activité depuis trois ans et sans aucune trace contractuelle (commande, demande, parrainage, équipe, journal).
  counts.users = (
    await sql`
      delete from users u
      where u.updated_at < now() - ${years}::interval
        and not exists (select 1 from orders where user_id = u.id)
        and not exists (select 1 from event_requests where user_id = u.id)
        and not exists (select 1 from family_box_requests where user_id = u.id)
        and not exists (select 1 from ambassadors where user_id = u.id)
        and not exists (select 1 from referrals where ambassador_user_id = u.id or referred_user_id = u.id)
        and not exists (select 1 from rewards where ambassador_user_id = u.id)
        and not exists (select 1 from staff where user_id = u.id)
        and not exists (select 1 from audit_log where actor_user_id = u.id)
        and not exists (select 1 from order_events where actor_user_id = u.id)`
  ).count;
  return counts;
}
