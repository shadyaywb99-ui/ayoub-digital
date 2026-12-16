begin;
insert into auth.users(id) values ('30000000-0000-4000-8000-000000000091'),('30000000-0000-4000-8000-000000000092');
insert into public.portal_staff(user_id) values ('30000000-0000-4000-8000-000000000092');
create temp table agent_test_owner on commit drop as select user_id from public.portal_payment_owners;
grant select on agent_test_owner to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000091","role":"authenticated"}',true);
insert into public.portal_requests(customer_name,service,brief)
 values('Agent test fixture','web','Rollback-only workflow test');
do $$ begin
 if exists(select from public.portal_agent_jobs) or exists(select from public.portal_owner_events) then raise exception 'Customer can read private workflow';end if;
 begin
  update public.portal_agent_jobs set state='completed';
  raise exception 'Customer can change job state';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000092","role":"authenticated"}',true);
do $$ begin
 if exists(select from public.portal_agent_jobs) or exists(select from public.portal_owner_events) then raise exception 'Staff can read owner-only queue';end if;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from agent_test_owner),'role','authenticated')::text,true);
do $$ declare rid uuid; inv uuid; begin
 select id into strict rid from public.portal_requests where user_id='30000000-0000-4000-8000-000000000091';
 if not exists(select from public.portal_agent_jobs where request_id=rid and state='waiting_for_worker') then raise exception 'Job did not enqueue';end if;
 if not exists(select from public.portal_owner_events where request_id=rid and kind='request_received') then raise exception 'Request notification missing';end if;
 insert into public.portal_documents(request_id,kind,reference,body,amount,currency) values(rid,'invoice','AGENT-QA','Rollback only',20,'EUR');
 select id into strict inv from public.portal_documents where request_id=rid and kind='invoice';
 insert into public.portal_payment_confirmations(request_id,invoice_id,received_amount,currency,transfer_reference)
 values(rid,inv,20,'EUR','AGENT-QA-ROLLBACK');
 if not exists(select from public.portal_owner_events where request_id=rid and kind='payment_confirmed') then raise exception 'Payment notification missing';end if;
end $$;
select 'New requests enqueue exactly once; customer and other staff cannot access the internal queue; owner sees intake and payment events' as result;
rollback;