-- Additive, service-only account/status and prelaunch interest. No payment or entitlement change.
create table if not exists public.nova_ai_pro_interest (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.nova_ai_pro_interest enable row level security;
revoke all on public.nova_ai_pro_interest from public,anon,authenticated;
grant select,insert,delete on public.nova_ai_pro_interest to service_role;
create or replace function public.nova_ai_account(p_user uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
 with ent as (
   select case when tier='pro' and expires_at>now() then 'pro' else 'free' end as tier,
   case when tier='pro' and expires_at>now() then expires_at else null end as expires
   from public.nova_ai_entitlements where user_id=p_user
 ), state as (
   select coalesce((select tier from ent),'free') tier,(select expires from ent) expires,
    coalesce((select used from public.nova_ai_user_usage where user_id=p_user and day=(now() at time zone 'utc')::date),0) used
 )
 select jsonb_build_object('tier',tier,'daily',case when tier='pro' then 25 else 5 end,
   'remaining',greatest(0,(case when tier='pro' then 25 else 5 end)-used),
   'expiresAt',expires,'proInterest',exists(select 1 from public.nova_ai_pro_interest where user_id=p_user))
 from state;
$$;
revoke all on function public.nova_ai_account(uuid) from public,anon,authenticated;
grant execute on function public.nova_ai_account(uuid) to service_role;
create or replace function public.nova_ai_set_interest(p_user uuid,p_want boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
 if p_user is null or p_want is null then raise exception 'INVALID_INPUT';end if;
 if p_want then insert into public.nova_ai_pro_interest(user_id) values(p_user) on conflict do nothing;
 else delete from public.nova_ai_pro_interest where user_id=p_user;end if;
 return public.nova_ai_account(p_user);
end $$;
revoke all on function public.nova_ai_set_interest(uuid,boolean) from public,anon,authenticated;
grant execute on function public.nova_ai_set_interest(uuid,boolean) to service_role;
