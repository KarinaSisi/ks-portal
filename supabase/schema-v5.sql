-- KS portal — v5: фото проєктів, цілі з підписниками, план витрат, підписки, теги витрат.
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

-- Фото обкладинок проєктів (сховище «covers»; кожен пише тільки у свою папку)
insert into storage.buckets (id, name, public) values ('covers', 'covers', true) on conflict (id) do nothing;
drop policy if exists "covers add own" on storage.objects;
create policy "covers add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "covers change own" on storage.objects;
create policy "covers change own" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "covers delete own" on storage.objects;
create policy "covers delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

-- Ціль: з чого стартували (для автоматичного плану по місяцях / тижнях)
alter table public.goals add column if not exists start_value numeric;

-- Теги для доходів і витрат
alter table public.transactions add column if not exists tags text[] not null default '{}';

-- План витрат на місяць
create table if not exists public.budget_plan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month text not null, -- YYYY-MM
  category text not null,
  amount numeric not null default 0,
  currency text not null default 'USD',
  created_at timestamptz not null default now()
);

-- Підписки
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  amount numeric not null default 0,
  currency text not null default 'USD',
  period text not null default 'month', -- month | year
  next_date date,
  category text not null default 'Сервіси / підписки',
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['budget_plan','subscriptions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner" on public.%I', t);
    execute format('create policy "owner" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
