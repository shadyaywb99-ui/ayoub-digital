create function public.portal_validate_payment_confirmation() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.portal_documents d where d.id=new.invoice_id and d.request_id=new.request_id and d.kind='invoice' and d.amount=new.received_amount and d.currency=new.currency) then
  raise exception 'Payment must match the final invoice' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function public.portal_validate_payment_confirmation() from public, anon, authenticated;
create trigger portal_validate_payment_confirmation before insert on public.portal_payment_confirmations
 for each row execute function public.portal_validate_payment_confirmation();
alter policy owner_confirm_payment on public.portal_payment_confirmations with check (
 confirmed_by=(select auth.uid())
 and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false'
 and exists(select 1 from public.portal_payment_owners o where o.user_id=(select auth.uid()))
 and exists(select 1 from public.portal_staff s where s.user_id=(select auth.uid()))
);