-- KS portal — v2: Сьогодні, Ціль, Кураторство, Фінанси, Threads, Сторітеллінг,
-- статистика Instagram, портфоліо (Behance / LinkedIn / Dribbble / Pinterest), моє навчання.
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

-- Сьогодні: задачі на день з часом, тегом і важливістю
create table if not exists public.day_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  day date not null default current_date,
  time_from text,
  time_to text,
  tag text,
  priority text not null default 'mid', -- high | mid | low
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Ціль: ціль → місяці → тижні → дні
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  target numeric not null default 5000,
  current numeric not null default 0,
  unit text not null default '$',
  source text not null default 'income', -- income = рахується з Фінансів і оплат клієнтів; manual = вручну
  start_date date not null default current_date,
  deadline date,
  why text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.goal_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references public.goals on delete cascade,
  level text not null, -- month | week | day
  period date not null, -- 1st of month / Monday of week / the day
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Кураторство
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  joined date,
  point_a text,
  status text not null default 'Навчається',
  price numeric not null default 0,
  paid numeric not null default 0,
  currency text not null default 'USD',
  notes text,
  created_at timestamptz not null default now()
);

alter table public.students add column if not exists end_date date;

create table if not exists public.prospects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  status text not null default 'Думає',
  est_start date,
  tariff text,
  comment text,
  created_at timestamptz not null default now()
);

-- Фінанси
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  kind text not null default 'income', -- income | expense
  amount numeric not null,
  currency text not null default 'USD', -- USD | UAH
  category text,
  note text,
  created_at timestamptz not null default now()
);

-- Статистика Instagram (знімок раз на тиждень / місяць)
create table if not exists public.ig_stats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  followers int,
  reach int,
  views int,
  profile_visits int,
  leads int,
  note text,
  created_at timestamptz not null default now()
);

-- Результати постів (Instagram і Threads) — для «Що заходить»
alter table public.content_items add column if not exists views int;
alter table public.content_items add column if not exists likes int;
alter table public.content_items add column if not exists comments int;
alter table public.content_items add column if not exists saves int;
alter table public.content_items add column if not exists shares int;
alter table public.content_items add column if not exists new_followers int;
alter table public.content_items add column if not exists hit boolean not null default false;

-- Портфоліо: Behance / LinkedIn / Dribbble / Pinterest
create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  platform text not null, -- behance | linkedin | dribbble | pinterest
  title text not null,
  kind text,
  status text not null default 'idea', -- idea | work | ready | published
  planned date,
  url text,
  note text,
  created_at timestamptz not null default now()
);

-- Моє навчання: план курсу
create table if not exists public.course_modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  done boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.settings add column if not exists course_notes text;

do $$
declare t text;
begin
  foreach t in array array['day_tasks','goals','goal_steps','students','prospects','transactions','ig_stats','portfolio_items','course_modules']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner" on public.%I', t);
    execute format('create policy "owner" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
