begin;
insert into auth.users(id) values ('30000000-0000-4000-8000-000000000093');
insert into public.portal_requests(user_id,customer_name,service,brief) values ('30000000-0000-4000-8000-000000000093','Intake QA fixture','web','Rollback-only intake test');
insert into public.portal_agent_intake_drafts(request_id,language,summary,requirements,clarifications,scope_notes)
 select id,'en','QA only','["A test requirement"]','["Confirm test scope"]','Draft, not approved' from public.portal_requests where user_id='30000000-0000-4000-8000-000000000093';
do $$ declare rid uuid; begin
 select id into strict rid from public.portal_requests where user_id='30000000-0000-4000-8000-000000000093';
 if not exists(select from public.portal_agent_jobs where request_id=rid and stage='scope' and state='blocked') then raise exception 'Intake did not stop at unapproved scope';end if;
 begin
  insert into public.portal_agent_intake_drafts(request_id,language,summary,requirements,clarifications,scope_notes)
  values(rid,'en','Duplicate','["Test"]','[]','Test');
  raise exception 'Duplicate intake allowed';
 exception when unique_violation then null;end;
end $$;
create temp table intake_qa_owner on commit drop as select user_id from public.portal_payment_owners;
grant select on intake_qa_owner to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000093","role":"authenticated"}',true);
do $$ begin
 if exists(select from public.portal_agent_intake_drafts) then raise exception 'Draft exposed to customer';end if;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from intake_qa_owner),'role','authenticated')::text,true);
do $$ begin
 if not exists(select from public.portal_agent_intake_drafts where summary='QA only') then raise exception 'Owner cannot see draft';end if;
end $$;
select 'Private intake draft saved once; processing waits for verified scope; customer denied; owner read allowed' as result;
rollback;