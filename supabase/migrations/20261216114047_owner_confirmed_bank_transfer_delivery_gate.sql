-- Payment confirmation is separate from staff access. A single final invoice per request.
create table public.portal_payment_owners (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.portal_payment_owners enable row level security;
revoke all on public.portal_payment_owners from public, anon, authenticated;
grant select on public.portal_payment_owners to authenticated;
create policy payment_owner_self on public.portal_payment_owners for select to authenticated
 using (user_id = (select auth.uid()));
insert into public.portal_payment_owners(user_id)
 select s.user_id from public.portal_staff s join auth.users u on u.id=s.user_id
 where lower(u.email)='shadyaywb99@gmail.com' and u.email_confirmed_at is not null;
do $$ begin
 if (select count(*) from public.portal_payment_owners)<>1 then
  raise exception 'Verified payment owner not uniquely identified';
 end if;
end $$;

create unique index portal_one_final_invoice on public.portal_documents(request_id) where kind='invoice';
create table public.portal_payment_confirmations (
 request_id uuid primary key references public.portal_requests(id) on delete cascade,
 invoice_id uuid not null unique references public.portal_documents(id) on delete restrict,
 received_amount numeric(14,2) not null check(received_amount>0),
 currency text not null check(currency in ('USD','EUR','GBP','SAR','AED','QAR','KWD','SYP')),
 transfer_reference text not null check(length(trim(transfer_reference)) between 1 and 120),
 confirmed_by uuid not null default auth.uid() references auth.users(id),
 confirmed_at timestamptz not null default now()
);
create unique index portal_transfer_reference_unique on public.portal_payment_confirmations(lower(trim(transfer_reference)));
alter table public.portal_payment_confirmations enable row level security;
revoke all on public.portal_payment_confirmations from public, anon, authenticated;
grant select(request_id,invoice_id,confirmed_at) on public.portal_payment_confirmations to authenticated;
grant insert(request_id,invoice_id,received_amount,currency,transfer_reference) on public.portal_payment_confirmations to authenticated;
create policy payment_confirmation_read on public.portal_payment_confirmations for select to authenticated
 using (exists(select 1 from public.portal_requests r where r.id=request_id));
create policy owner_confirm_payment on public.portal_payment_confirmations for insert to authenticated
 with check (
 confirmed_by=(select auth.uid())
 and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false'
 and exists(select 1 from public.portal_payment_owners o where o.user_id=(select auth.uid()))
 and exists(select 1 from public.portal_staff s where s.user_id=(select auth.uid()))
 and exists(select 1 from public.portal_documents d where d.id=invoice_id and d.request_id=portal_payment_confirmations.request_id and d.kind='invoice' and d.amount=received_amount and d.currency=portal_payment_confirmations.currency)
 );
-- A staff member can prepare files before payment, but clients cannot read them.
alter policy ayoub_delivery_read on storage.objects using (
 bucket_id='ayoub-deliveries' and exists(
 select 1 from public.portal_requests r
 where r.id::text=split_part(name,'/',1)
 and (exists(select 1 from public.portal_staff s where s.user_id=(select auth.uid()))
 or (r.user_id=(select auth.uid()) and exists(select 1 from public.portal_payment_confirmations p where p.request_id=r.id)))
 )
);
alter policy documents_read on public.portal_documents using (
 exists(select 1 from public.portal_requests r where r.id=portal_documents.request_id)
 and (kind<>'delivery' or exists(select 1 from public.portal_staff s where s.user_id=(select auth.uid()))
 or exists(select 1 from public.portal_payment_confirmations p where p.request_id=portal_documents.request_id))
);
