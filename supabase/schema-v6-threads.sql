-- KS portal — v6: Threads підтягується сам.
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

-- Пости Threads, підтягнуті автоматично
create table if not exists public.th_media (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  text text,
  media_type text,
  permalink text,
  posted_at timestamptz,
  views int,
  likes int,
  replies int,
  reposts int,
  quotes int,
  shares int,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Позначка «знімок зроблено автоматично»
alter table public.portfolio_stats add column if not exists auto boolean not null default false;

alter table public.th_media enable row level security;
drop policy if exists "owner" on public.th_media;
create policy "owner" on public.th_media for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.th_media to authenticated;

notify pgrst, 'reload schema';
