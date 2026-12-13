-- Customer-facing documents are separate from internal accounting.
create table public.portal_documents (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.portal_requests(id) on delete cascade,
 kind text not null check (kind in ('quote','contract','invoice','delivery')),
 reference text not null check (length(trim(reference)) between 1 and 90),
 body text not null check (length(trim(body)) between 1 and 6000),
 amount numeric(14,2) check (amount >= 0),
 currency text check (currency in ('USD','EUR','GBP','SAR','AED','QAR','KWD','SYP')),
 created_at timestamptz not null default now(),
 check ((amount is null)=(currency is null)),
 check (kind not in ('quote','invoice') or amount is not null),
 unique(request_id,kind,reference)
);
create table public.portal_decisions (
 document_id uuid primary key references public.portal_documents(id) on delete cascade,
 customer_id uuid not null default auth.uid() references auth.users(id),
 decision text not null check(decision in ('accept','decline')),
 created_at timestamptz not null default now()
);
create table public.portal_tickets (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.portal_requests(id) on delete cascade,
 body text not null check (length(trim(body)) between 1 and 2000),
 state text not null default 'open' check (state in ('open','review','resolved')),
 reply text not null default '' check (length(reply)<=2000),
 created_at timestamptz not null default now()
);
create index portal_tickets_request on public.portal_tickets(request_id);
create index portal_decisions_customer on public.portal_decisions(customer_id);
alter table public.portal_documents enable row level security;
alter table public.portal_decisions enable row level security;
alter table public.portal_tickets enable row level security;
revoke all on public.portal_documents, public.portal_decisions, public.portal_tickets from public, anon, authenticated;
grant select on public.portal_documents,public.portal_decisions,public.portal_tickets to authenticated;
grant insert (request_id,kind,reference,body,amount,currency) on public.portal_documents to authenticated;
grant insert (document_id,decision) on public.portal_decisions to authenticated;
grant insert (request_id,body), update (state,reply) on public.portal_tickets to authenticated;

-- The existing request policies restrict parent visibility to owner and staff.
create policy documents_read on public.portal_documents for select to authenticated
 using (exists(select 1 from public.portal_requests r where r.id=request_id));
create policy documents_author on public.portal_documents for insert to authenticated
 with check (exists(select 1 from public.portal_staff where user_id=(select auth.uid())));
create policy decisions_read on public.portal_decisions for select to authenticated
 using (exists(select 1 from public.portal_documents d where d.id=document_id));
create policy decisions_customer on public.portal_decisions for insert to authenticated
 with check (customer_id=(select auth.uid()) and exists(
 select 1 from public.portal_documents d join public.portal_requests r on d.request_id=r.id
 where d.id=document_id and d.kind='quote' and r.user_id=(select auth.uid())
 ) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy tickets_read on public.portal_tickets for select to authenticated
 using (exists(select 1 from public.portal_requests r where r.id=request_id));
create policy tickets_customer on public.portal_tickets for insert to authenticated
 with check (exists(select 1 from public.portal_requests r where r.id=request_id and r.user_id=(select auth.uid()))
 and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy tickets_reply on public.portal_tickets for update to authenticated
 using (exists(select 1 from public.portal_staff where user_id=(select auth.uid())))
 with check (exists(select 1 from public.portal_staff where user_id=(select auth.uid())));

-- Dedicated private bucket. Never issue public URLs or allow overwrites.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ayoub-deliveries','ayoub-deliveries',false,5242880,array['application/pdf','image/jpeg','image/png']);
create policy ayoub_delivery_read on storage.objects for select to authenticated
 using (bucket_id='ayoub-deliveries' and exists(
 select 1 from public.portal_requests r where r.id::text=split_part(name,'/',1)));
create policy ayoub_delivery_add on storage.objects for insert to authenticated
 with check (bucket_id='ayoub-deliveries' and exists(
 select 1 from public.portal_requests r where r.id::text=split_part(name,'/',1))
 and exists(select 1 from public.portal_staff where user_id=(select auth.uid())));
