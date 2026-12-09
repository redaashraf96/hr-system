-- =====================================================================
-- 010 — WhatsApp delivery of alerts (WhatsApp Business Cloud API)
-- * Every in-app notification of a chosen kind is queued for WhatsApp
--   to the mobile number in the recipient's employee file.
-- * The edge function "send-whatsapp" sends the queue with an approved
--   template. The access token lives ONLY in the function secrets
--   (WHATSAPP_TOKEN), never in the database or the website.
-- Safe to run more than once.
-- =====================================================================

do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then raise notice 'pg_net not available: %', sqlerrm;
end $$;

create table if not exists public.wa_settings (
  id              int primary key default 1 check (id = 1),
  enabled         boolean not null default false,
  phone_number_id text,
  template_name   text not null default 'hr_alert',
  template_lang   text not null default 'ar',
  api_version     text not null default 'v23.0',
  kinds           text[] not null default '{missing,reminder,request,decision}',
  daily_cap       int not null default 500 check (daily_cap between 0 and 10000),
  function_url    text not null default 'https://ozzztcfgrmcgnogudocc.supabase.co/functions/v1/send-whatsapp',
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);
insert into public.wa_settings (id) values (1) on conflict do nothing;

create table if not exists public.wa_outbox (
  id              uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications(id) on delete set null,
  user_id         uuid,
  to_phone        text not null,
  params          jsonb not null,
  status          text not null default 'queued' check (status in ('queued','sending','sent','failed','expired')),
  error           text,
  wa_message_id   text,
  attempts        int not null default 0,
  created_at      timestamptz not null default now(),
  sent_at         timestamptz
);
create index if not exists wa_outbox_status_idx on public.wa_outbox (status, created_at);

-- 05XXXXXXXX / +971 5X… / 00971… → 9715XXXXXXXX ; other countries kept with their code
create or replace function public.norm_phone(p text) returns text language sql immutable as $$
  select case
    when d is null or d = '' then null
    when d ~ '^05[0-9]{8}$' then '971' || substr(d, 2)
    when d ~ '^5[0-9]{8}$'  then '971' || d
    when d ~ '^[1-9][0-9]{9,14}$' then d
    else null end
  from (select regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^00', '') d) x;
$$;

-- fire the sender (asynchronous HTTP call; does nothing if pg_net is missing)
create or replace function public.wa_kick() returns void language plpgsql security definer set search_path = public as $$
declare v_url text;
begin
  select function_url into v_url from public.wa_settings where id = 1;
  if v_url is null or to_regproc('net.http_post') is null then return; end if;
  execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := ''{"Content-Type":"application/json"}''::jsonb)' using v_url;
exception when others then raise notice 'wa_kick: %', sqlerrm;
end $$;

-- queue a notification for WhatsApp
create or replace function public.notifications_to_wa()
returns trigger language plpgsql security definer set search_path = public as $$
declare s public.wa_settings; v_phone text;
begin
  select * into s from public.wa_settings where id = 1;
  if not s.enabled or s.phone_number_id is null or not (new.kind = any(s.kinds)) then return null; end if;
  select public.norm_phone(p.mobile) into v_phone from public.people p where p.user_id = new.user_id and p.is_active limit 1;
  if v_phone is null then return null; end if;
  if (select count(*) from public.wa_outbox where created_at >= date_trunc('day', now() at time zone 'Asia/Dubai') at time zone 'Asia/Dubai') >= s.daily_cap then
    return null;
  end if;
  insert into public.wa_outbox (notification_id, user_id, to_phone, params)
  values (new.id, new.user_id, v_phone, jsonb_build_array(new.title_ar, coalesce(nullif(new.body_ar, ''), '—')));
  return null;
end $$;
drop trigger if exists notifications_to_wa_trg on public.notifications;
create trigger notifications_to_wa_trg after insert on public.notifications for each row execute function public.notifications_to_wa();

create or replace function public.wa_outbox_kick() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.wa_kick(); return null; end $$;
drop trigger if exists wa_outbox_kick_trg on public.wa_outbox;
create trigger wa_outbox_kick_trg after insert on public.wa_outbox for each statement execute function public.wa_outbox_kick();

-- used by the edge function only (service role)
create or replace function public.wa_claim(p_limit int default 40)
returns setof public.wa_outbox language plpgsql security definer set search_path = public as $$
begin
  update public.wa_outbox set status = 'expired', error = 'not sent within 3 hours'
   where status = 'queued' and created_at < now() - interval '3 hours';
  update public.wa_outbox set status = 'queued'
   where status = 'sending' and created_at < now() - interval '10 minutes' and attempts < 3;
  return query
  update public.wa_outbox o set status = 'sending', attempts = o.attempts + 1
   where o.id in (select id from public.wa_outbox where status = 'queued' order by created_at limit p_limit for update skip locked)
  returning o.*;
end $$;

create or replace function public.wa_result(p_id uuid, p_ok boolean, p_msg_id text, p_error text, p_retry boolean default false)
returns void language sql security definer set search_path = public as $$
  update public.wa_outbox set
    status = case when p_ok then 'sent' when p_retry and attempts < 3 then 'queued' else 'failed' end,
    wa_message_id = p_msg_id, error = p_error, sent_at = case when p_ok then now() end
  where id = p_id;
$$;

-- HR: send a test message to a number
create or replace function public.wa_test(p_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_phone text := public.norm_phone(p_phone); v_id uuid;
begin
  if not (public.is_super_admin() or exists (select public.hr_company_ids())) then raise exception 'NOT_ALLOWED'; end if;
  if v_phone is null then raise exception 'BAD_PHONE'; end if;
  insert into public.wa_outbox (user_id, to_phone, params)
  values (auth.uid(), v_phone, jsonb_build_array('رسالة تجريبية', 'إذا وصلتك هذه الرسالة فإن الربط مع واتساب يعمل بنجاح'))
  returning id into v_id;
  return v_id;
end $$;

-- retry every 5 minutes (in case a call was lost)
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'hr-whatsapp') then
    perform cron.schedule('hr-whatsapp', '*/5 * * * *',
      'select public.wa_kick() where exists (select 1 from public.wa_outbox where status = ''queued'')');
  end if;
exception when others then raise notice 'pg_cron not available: %', sqlerrm;
end $$;

-- ---------- RLS ----------
alter table public.wa_settings enable row level security;
alter table public.wa_outbox enable row level security;
revoke all on public.wa_settings, public.wa_outbox from anon;
grant select, update on public.wa_settings to authenticated;
grant select on public.wa_outbox to authenticated;
drop policy if exists was_select on public.wa_settings;
drop policy if exists was_update on public.wa_settings;
drop policy if exists wao_select on public.wa_outbox;
create policy was_select on public.wa_settings for select to authenticated using (public.is_super_admin() or exists (select public.hr_company_ids()));
create policy was_update on public.wa_settings for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin() and id = 1);
create policy wao_select on public.wa_outbox for select to authenticated using (public.is_super_admin() or exists (select public.hr_company_ids()));

revoke execute on function public.wa_claim(int), public.wa_result(uuid, boolean, text, text, boolean), public.wa_kick(),
  public.notifications_to_wa(), public.wa_outbox_kick() from public, anon, authenticated;
grant execute on function public.wa_claim(int), public.wa_result(uuid, boolean, text, text, boolean) to service_role;
revoke execute on function public.wa_test(text) from public, anon;
grant execute on function public.wa_test(text) to authenticated;
