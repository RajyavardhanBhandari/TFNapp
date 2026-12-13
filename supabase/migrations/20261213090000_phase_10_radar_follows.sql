create table if not exists public.user_radar_follows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('company','founder','investor','topic','sector')),
  entity_key text not null check (length(trim(entity_key)) > 0),
  display_name text not null check (length(trim(display_name)) > 0),
  source text not null default 'tfn',
  created_at timestamptz not null default now(),
  constraint user_radar_follows_unique unique (user_id, entity_type, entity_key)
);
create index if not exists user_radar_follows_user_created_idx
  on public.user_radar_follows (user_id, created_at desc);
alter table public.user_radar_follows enable row level security;
create policy "Users can read their own Radar follows"
  on public.user_radar_follows for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own Radar follows"
  on public.user_radar_follows for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own Radar follows"
  on public.user_radar_follows for delete to authenticated
  using ((select auth.uid()) = user_id);
grant select, insert, delete on public.user_radar_follows to authenticated;
revoke all on public.user_radar_follows from anon;
