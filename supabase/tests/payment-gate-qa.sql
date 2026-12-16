begin;
-- Run only against an isolated QA project with exactly one unpaid test request and a pre-staged file; no actual payment is recorded.
create temporary table payment_test_context on commit drop as
 select r.id as request_id,r.user_id as customer_id,s.user_id as owner_id
 from public.portal_requests r cross join public.portal_payment_owners s limit 1;
grant select on payment_test_context to authenticated;
insert into public.portal_documents(request_id,kind,reference,body,amount,currency)
 select request_id,'invoice','ROLLBACK-TEST','Test only',19.95,'EUR' from payment_test_context;
insert into public.portal_documents(request_id,kind,reference,body)
 select request_id,'delivery','ROLLBACK-TEST','Test only' from payment_test_context;
create temporary table payment_test_invoice on commit drop as select id,request_id from public.portal_documents where reference='ROLLBACK-TEST' and kind='invoice';
grant select on payment_test_invoice to authenticated;
insert into auth.users(id) values ('30000000-0000-4000-8000-000000000099'),('30000000-0000-4000-8000-000000000098');
insert into public.portal_staff(user_id) values ('30000000-0000-4000-8000-000000000099');
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select customer_id from payment_test_context),'role','authenticated')::text,true);
do $$ begin
 if exists(select from storage.objects where bucket_id='ayoub-deliveries')
 or exists(select from public.portal_documents where kind='delivery' and reference='ROLLBACK-TEST') then raise exception 'Unpaid delivery exposed'; end if;
 begin
  insert into public.portal_payment_confirmations(request_id,invoice_id,received_amount,currency,transfer_reference)
  select request_id,id,19.95,'EUR','ROLLBACK-TEST' from payment_test_invoice;
  raise exception 'Customer confirmed payment';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000099","role":"authenticated"}',true);
do $$ begin
 begin
  insert into public.portal_payment_confirmations(request_id,invoice_id,received_amount,currency,transfer_reference)
  select request_id,id,19.95,'EUR','ROLLBACK-TEST' from payment_test_invoice;
  raise exception 'Ordinary staff confirmed payment';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select owner_id from payment_test_context),'role','authenticated')::text,true);
do $$ begin
 begin
 insert into public.portal_payment_confirmations(request_id,invoice_id,received_amount,currency,transfer_reference)
 select request_id,id,1,'EUR','ROLLBACK-TEST' from payment_test_invoice;
 raise exception 'Wrong amount confirmed';
 exception when insufficient_privilege then null; end;
 insert into public.portal_payment_confirmations(request_id,invoice_id,received_amount,currency,transfer_reference)
 select request_id,id,19.95,'EUR','ROLLBACK-TEST' from payment_test_invoice;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select customer_id from payment_test_context),'role','authenticated')::text,true);
do $$ begin
 if not exists(select from public.portal_documents where kind='delivery' and reference='ROLLBACK-TEST')
 or not exists(select from storage.objects where bucket_id='ayoub-deliveries') then raise exception 'Paid delivery not accessible'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000098","role":"authenticated"}',true);
do $$ begin
 if exists(select from storage.objects where bucket_id='ayoub-deliveries')
 or exists(select from public.portal_documents where kind='delivery' and reference='ROLLBACK-TEST')
 or exists(select request_id from public.portal_payment_confirmations) then raise exception 'Cross-customer exposure'; end if;
end $$;
select 'Unpaid blocked, unauthorized customer and ordinary staff denied, incorrect amount denied, owner confirmation unlocked delivery, unrelated customer denied' as result;
rollback;