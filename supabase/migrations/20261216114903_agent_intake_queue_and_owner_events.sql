-- Durable queue and owner event inbox. No external model calls or automated customer messages.
create table public.portal_agent_jobs (
 request_id uuid primary key references public.portal_requests(id) on delete cascade,
 stage text not null default 'intake' check(stage in ('intake','scope','quote','contract','planning','build','testing','security','documentation','delivery','support')),
 state text not null default 'waiting_for_worker' check(state in ('waiting_for_worker','queued','running','blocked','completed','failed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.portal_owner_events (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.portal_requests(id) on delete cascade,
 kind text not null check(kind in ('request_received','payment_confirmed','worker_blocked','quality_passed','delivery_ready','delivered')),
 created_at timestamptz not null default now(),
 unique(request_id,kind)
);
alter table public.portal_agent_jobs enable row level security;
alter table public.portal_owner_events enable row level security;
revoke all on public.portal_agent_jobs,public.portal_owner_events from public,anon,authenticated;
grant select on public.portal_agent_jobs,public.portal_owner_events to authenticated;
grant select,insert,update on public.portal_agent_jobs to service_role;
grant select,insert on public.portal_owner_events to service_role;
create policy agent_jobs_owner_read on public.portal_agent_jobs for select to authenticated
 using (exists(select 1 from public.portal_payment_owners o where o.user_id=(select auth.uid())));
create policy owner_events_read on public.portal_owner_events for select to authenticated
 using (exists(select 1 from public.portal_payment_owners o where o.user_id=(select auth.uid())));
create schema if not exists ayoub_internal;
revoke all on schema ayoub_internal from public,anon,authenticated;
create function ayoub_internal.enqueue_portal_request() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 insert into public.portal_agent_jobs(request_id) values(new.id) on conflict do nothing;
 insert into public.portal_owner_events(request_id,kind) values(new.id,'request_received') on conflict do nothing;
 return new;
end $$;
revoke all on function ayoub_internal.enqueue_portal_request() from public,anon,authenticated;
create trigger ayoub_enqueue_portal_request after insert on public.portal_requests
 for each row execute function ayoub_internal.enqueue_portal_request();
create function ayoub_internal.record_owner_payment_event() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 insert into public.portal_owner_events(request_id,kind) values(new.request_id,'payment_confirmed') on conflict do nothing;
 return new;
end $$;
revoke all on function ayoub_internal.record_owner_payment_event() from public,anon,authenticated;
create trigger ayoub_record_owner_payment_event after insert on public.portal_payment_confirmations
 for each row execute function ayoub_internal.record_owner_payment_event();
-- Existing requests are never silently handed to a paid model or marked complete.
