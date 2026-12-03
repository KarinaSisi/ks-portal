-- KS portal — v4: статистика соцмереж + автопідтягування Instagram.
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

-- Цифри профілю Behance / LinkedIn / Dribbble / Pinterest (знімок раз на тиждень)
create table if not exists public.portfolio_stats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  platform text not null,
  day date not null default current_date,
  followers int,
  views int,          -- перегляди проєктів / показів
  likes int,          -- оцінки / реакції / лайки
  profile_views int,  -- перегляди профілю
  saves int,
  leads int,          -- звернення з цієї платформи
  note text,
  created_at timestamptz not null default now()
);

-- Результати кожного кейсу / поста
alter table public.portfolio_items add column if not exists views int;
alter table public.portfolio_items add column if not exists likes int;
alter table public.portfolio_items add column if not exists comments int;
alter table public.portfolio_items add column if not exists saves int;
alter table public.portfolio_items add column if not exists leads int;

-- Чекліст «упаковка профілю»
create table if not exists public.profile_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  platform text not null,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Підключення Instagram (токен бачиш тільки ти)
create table if not exists public.integrations (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  provider text not null,
  token text not null,
  account text,
  refreshed_at timestamptz not null default now(),
  synced_at timestamptz,
  last_error text,
  primary key (user_id, provider)
);

-- Пости Instagram, підтягнуті автоматично
create table if not exists public.ig_media (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  caption text,
  media_type text,
  product_type text,
  permalink text,
  thumbnail text,
  posted_at timestamptz,
  likes int,
  comments int,
  views int,
  reach int,
  saved int,
  shares int,
  interactions int,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.ig_stats add column if not exists auto boolean not null default false;
alter table public.ig_stats add column if not exists engaged int;

do $$
declare t text;
begin
  foreach t in array array['portfolio_stats','profile_checks','integrations','ig_media']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner" on public.%I', t);
    execute format('create policy "owner" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
