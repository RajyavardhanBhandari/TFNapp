-- Phase 11.1 — rules-based notification intelligence
alter table public.notifications
  add column if not exists importance text not null default 'normal'
    check (importance in ('breaking','high','normal')),
  add column if not exists relevance_score smallint not null default 0
    check (relevance_score between 0 and 100),
  add column if not exists relevance_reasons text[] not null default '{}',
  add column if not exists dedupe_key text,
  add column if not exists delivery_decision text not null default 'send_now'
    check (delivery_decision in ('send_now','push_only','in_app_only','suppressed')),
  add column if not exists decision_reason text;

create unique index if not exists notifications_user_dedupe_unique
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

create index if not exists notifications_user_category_recent_idx
  on public.notifications (user_id, category, created_at desc);

comment on column public.notifications.relevance_score is
  'Deterministic 0-100 rules-based notification relevance score; not an ML prediction.';
comment on column public.notifications.relevance_reasons is
  'Explainable reasons contributing to the relevance score.';
comment on column public.notifications.delivery_decision is
  'Rules-based channel decision: send_now, push_only, in_app_only, or suppressed.';
