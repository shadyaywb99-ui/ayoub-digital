create table public.portal_agent_intake_drafts(
 request_id uuid primary key references public.portal_agent_jobs(request_id) on delete cascade,
 language text not null check(language in ('ar','en','de','other')),
 summary text not null check(length(trim(summary)) between 1 and 1500),
 requirements jsonb not null check(jsonb_typeof(requirements)='array' and jsonb_array_length(requirements) between 1 and 20 and length(requirements::text)<=8000),
 clarifications jsonb not null check(jsonb_typeof(clarifications)='array' and jsonb_array_length(clarifications)<=15 and length(clarifications::text)<=6000),
 scope_notes text not null check(length(trim(scope_notes)) between 1 and 1500),
 created_at timestamptz not null default now()
);
alter table public.portal_agent_intake_drafts enable row level security;
revoke all on public.portal_agent_intake_drafts from public,anon,authenticated;
grant select on public.portal_agent_intake_drafts to authenticated;
grant select,insert on public.portal_agent_intake_drafts to service_role;
create policy agent_intake_drafts_owner_read on public.portal_agent_intake_drafts for select to authenticated
 using (exists(select 1 from public.portal_payment_owners o where o.user_id=(select auth.uid())));
-- Record completion of the internal intake draft; scope is still unapproved.
create function ayoub_internal.record_agent_intake_draft() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 update public.portal_agent_jobs set stage='scope',state='blocked',updated_at=now()
 where request_id=new.request_id and stage='intake' and state in ('waiting_for_worker','queued');
 if not found then raise exception 'Intake is not awaiting processing';end if;
 insert into public.portal_owner_events(request_id,kind) values(new.request_id,'worker_blocked') on conflict do nothing;
 return new;
end $$;
revoke all on function ayoub_internal.record_agent_intake_draft() from public,anon,authenticated;
create trigger ayoub_record_intake_draft after insert on public.portal_agent_intake_drafts
 for each row execute function ayoub_internal.record_agent_intake_draft();
