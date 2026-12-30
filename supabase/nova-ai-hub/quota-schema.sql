create table public.nova_ai_entitlements (
 user_id uuid primary key references auth.users(id) on delete cascade,
 tier text not null default 'free' check (tier in ('free','pro')),
 expires_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.nova_ai_user_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null, used integer not null check (used >= 0),
 primary key(user_id,day)
);
create table public.nova_ai_global_usage (
 scope text not null check (scope in ('day','month')),
 bucket date not null, used integer not null check (used >= 0),
 primary key(scope,bucket)
);
alter table public.nova_ai_entitlements enable row level security;
alter table public.nova_ai_user_usage enable row level security;
alter table public.nova_ai_global_usage enable row level security;
revoke all on public.nova_ai_entitlements,public.nova_ai_user_usage,public.nova_ai_global_usage from public,anon,authenticated;
grant select,insert,update on public.nova_ai_entitlements,public.nova_ai_user_usage,public.nova_ai_global_usage to service_role;
create function public.nova_ai_reserve(p_user uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare today date := (now() at time zone 'utc')::date;
 month_start date := date_trunc('month',now() at time zone 'utc')::date;
 tier_name text := 'free'; daily_limit integer := 5; user_used integer; global_used integer;
begin
 if p_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if exists(select 1 from public.nova_ai_entitlements e where e.user_id=p_user and e.tier='pro' and e.expires_at>now()) then tier_name:='pro';daily_limit:=25;end if;
 insert into public.nova_ai_user_usage as u(user_id,day,used) values(p_user,today,1)
 on conflict (user_id,day) do update set used=u.used+1 where u.used<daily_limit returning used into user_used;
 if user_used is null then raise exception 'USER_LIMIT';end if;
 insert into public.nova_ai_global_usage as g(scope,bucket,used) values('day',today,1)
 on conflict(scope,bucket) do update set used=g.used+1 where g.used<60 returning used into global_used;
 if global_used is null then raise exception 'GLOBAL_LIMIT';end if;
 insert into public.nova_ai_global_usage as g(scope,bucket,used) values('month',month_start,1)
 on conflict(scope,bucket) do update set used=g.used+1 where g.used<1000 returning used into global_used;
 if global_used is null then raise exception 'GLOBAL_LIMIT';end if;
 return jsonb_build_object('tier',tier_name,'remaining',daily_limit-user_used);
end $$;
revoke all on function public.nova_ai_reserve(uuid) from public,anon,authenticated;
grant execute on function public.nova_ai_reserve(uuid) to service_role;
