-- KS portal — database structure.
-- Supabase → SQL Editor → New query → paste everything → Run.
-- Every table is private: each row belongs to the signed-in user (Row Level Security).

-- Settings (goals)
create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  weekly_outreach_goal int not null default 20,
  monthly_income_goal numeric not null default 5000
);

-- Лідген
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  contact_date date not null default current_date,
  client text not null,
  who_wrote text not null default 'Я',
  contact_url text,
  niche text,
  budget text,
  status text not null default 'Новий',
  channel text,
  next_contact date,
  refusal_reason text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

-- Клієнти (сайти)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  lead_id uuid references public.leads on delete set null,
  name text not null,
  site_type text,
  cover_url text,
  total numeric not null default 0,
  currency text not null default 'USD',
  due date,
  features text[] not null default '{}',
  agreements text not null default '',
  notes text not null default '',
  archived boolean not null default false,
  archived_at date,
  has_review boolean not null default false,
  case_done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid not null references public.projects on delete cascade,
  title text not null,
  due date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid not null references public.projects on delete cascade,
  amount numeric not null,
  label text not null default 'Платіж',
  due date,
  paid boolean not null default false,
  paid_at date,
  created_at timestamptz not null default now()
);

create table if not exists public.project_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid not null references public.projects on delete cascade,
  call_date date not null default current_date,
  title text not null,
  duration text,
  url text,
  summary text,
  created_at timestamptz not null default now()
);

create table if not exists public.project_docs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid not null references public.projects on delete cascade,
  title text not null,
  kind text,
  url text,
  meta text,
  created_at timestamptz not null default now()
);

-- Instagram: контент-план + банк ідей (one table, the stage says where an item is)
create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  platform text not null default 'instagram',
  title text not null,
  script text not null default '',
  format text not null default 'Рілс',
  rubric text,
  stage text not null default 'idea', -- idea | shoot | edit | planned | published
  is_trial boolean not null default false,
  publish_date date,
  publish_time text,
  minutes int not null default 0,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Row Level Security: only the owner sees and changes their rows
do $$
declare t text;
begin
  foreach t in array array['settings','leads','templates','projects','project_tasks','payments','project_calls','project_docs','content_items']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner" on public.%I', t);
    execute format('create policy "owner" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
