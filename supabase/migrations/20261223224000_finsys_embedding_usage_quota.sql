create schema if not exists finsys_private;
create table if not exists finsys_private.embedding_daily_usage (
  usage_day date not null,
  scope_key text not null,
  estimated_tokens bigint not null default 0 check (estimated_tokens >= 0),
  updated_at timestamptz not null default now(),
  primary key (usage_day, scope_key)
);
revoke all on schema finsys_private from public, anon, authenticated;
revoke all on all tables in schema finsys_private from public, anon, authenticated;
create or replace function public.finsys_claim_embedding_budget(p_estimated_tokens integer)
returns boolean language plpgsql security definer
set search_path = pg_catalog, public, finsys_private
as $$
declare
  v_user uuid := auth.uid();
  v_day date := (now() at time zone 'utc')::date;
  v_global bigint;
  v_user_used bigint;
begin
  if v_user is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_estimated_tokens is null or p_estimated_tokens < 1 or p_estimated_tokens > 12000 then raise exception 'invalid_token_reservation' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('finsys-embedding-budget:' || v_day::text, 0));
  select estimated_tokens into v_global from finsys_private.embedding_daily_usage where usage_day=v_day and scope_key='global';
  select estimated_tokens into v_user_used from finsys_private.embedding_daily_usage where usage_day=v_day and scope_key='user:' || v_user::text;
  if coalesce(v_global,0)+p_estimated_tokens>100000 or coalesce(v_user_used,0)+p_estimated_tokens>25000 then return false; end if;
  insert into finsys_private.embedding_daily_usage(usage_day,scope_key,estimated_tokens) values(v_day,'global',p_estimated_tokens)
  on conflict(usage_day,scope_key) do update set estimated_tokens=finsys_private.embedding_daily_usage.estimated_tokens+excluded.estimated_tokens,updated_at=now();
  insert into finsys_private.embedding_daily_usage(usage_day,scope_key,estimated_tokens) values(v_day,'user:' || v_user::text,p_estimated_tokens)
  on conflict(usage_day,scope_key) do update set estimated_tokens=finsys_private.embedding_daily_usage.estimated_tokens+excluded.estimated_tokens,updated_at=now();
  return true;
end; $$;
revoke all on function public.finsys_claim_embedding_budget(integer) from public, anon;
grant execute on function public.finsys_claim_embedding_budget(integer) to authenticated;
comment on function public.finsys_claim_embedding_budget(integer) is 'Atomically reserves conservative estimated-token budget for authenticated FinSys embedding requests; not a real-time Cloudflare neuron meter.';