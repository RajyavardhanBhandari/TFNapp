-- Phase 12 — Saved articles and Quick Reads
create table if not exists public.saved_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id bigint not null check (article_id > 0),
  created_at timestamptz not null default now(),
  constraint saved_articles_user_article_unique unique (user_id, article_id)
);

create index if not exists saved_articles_user_created_idx
  on public.saved_articles (user_id, created_at desc);

alter table public.saved_articles enable row level security;

create policy "Users can read own saved articles"
  on public.saved_articles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save own articles"
  on public.saved_articles for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can unsave own articles"
  on public.saved_articles for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.saved_articles from anon, authenticated, public;
grant select, insert, delete on table public.saved_articles to authenticated;
