-- Run as a database administrator in a rollback-only transaction.
begin;
insert into auth.users(id) values ('30000000-0000-4000-8000-000000000001'),('30000000-0000-4000-8000-000000000002'),('30000000-0000-4000-8000-000000000003');
insert into public.portal_staff(user_id) values ('30000000-0000-4000-8000-000000000003');
insert into public.portal_requests(id,user_id,customer_name,service,brief)
 values('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Fixture A','web','Sample project A'),
 ('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Fixture B','web','Sample project B');
set local role authenticated;
set local request.jwt.claims='{"sub":"30000000-0000-4000-8000-000000000003","role":"authenticated"}';
insert into public.portal_documents(request_id,kind,reference,body,amount,currency)
 values ('40000000-0000-4000-8000-000000000001','quote','SAMPLE','For testing only',10,'USD');
set local request.jwt.claims='{"sub":"30000000-0000-4000-8000-000000000001","role":"authenticated"}';
insert into public.portal_tickets(request_id,body) values ('40000000-0000-4000-8000-000000000001','Test ticket');
insert into public.portal_messages(request_id,body) values ('40000000-0000-4000-8000-000000000001','Test message');
insert into public.portal_decisions(document_id,decision) select id,'decline' from public.portal_documents where request_id='40000000-0000-4000-8000-000000000001';
do $$
begin
 if (select count(*) from public.portal_decisions)<>1 or (select count(*) from public.portal_requests)<>1 then raise exception 'Owner read failed';end if;
end $$;
set local request.jwt.claims='{"sub":"30000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
begin
 if (select count(*) from public.portal_requests)<>1 or exists(select from public.portal_requests where user_id<>auth.uid())
 or exists(select from public.portal_tickets) or exists(select from public.portal_messages)
 or exists(select from public.portal_documents) or exists(select from public.portal_decisions)
 or exists(select from public.portal_staff) or exists(select from public.crm_leads)
 then raise exception 'Isolation failed';end if;
 update public.portal_requests set progress=50;
 if found then raise exception 'Customer changed progress'; end if;
 begin
  insert into public.portal_tickets(request_id,body) values ('40000000-0000-4000-8000-000000000001','Test');
  raise exception 'Cross-customer insert allowed';
 exception when insufficient_privilege then null;
 end;
end $$;
set local request.jwt.claims='{"sub":"30000000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
begin
 update public.portal_tickets set state='resolved',reply='Test' where request_id='40000000-0000-4000-8000-000000000001';
 if not found or not exists(select from public.portal_decisions where customer_id='30000000-0000-4000-8000-000000000001') then raise exception 'Staff test failed';end if;
end $$;
select 'owner, second customer and staff checks passed' as result;
rollback;
