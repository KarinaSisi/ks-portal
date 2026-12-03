-- KS portal — v3: доступ Даші тільки до «Кураторства».
-- Даша бачить учениць і потенційні продажі, може додавати й змінювати потенційні продажі.
-- До інших розділів (ліди, клієнти, фінанси, контент…) у неї доступу немає: база їх їй просто не віддасть.
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

alter table public.students add column if not exists end_date date;

-- Хто кого запросив у кураторство
create table if not exists public.curator_members (
  owner uuid not null references auth.users on delete cascade,
  member uuid not null references auth.users on delete cascade,
  primary key (owner, member)
);
alter table public.curator_members enable row level security;
drop policy if exists "see own links" on public.curator_members;
create policy "see own links" on public.curator_members for select to authenticated
  using (member = auth.uid() or owner = auth.uid());
grant select on public.curator_members to authenticated;

-- Учениці: Даша тільки дивиться
drop policy if exists "curator read" on public.students;
create policy "curator read" on public.students for select to authenticated
  using (user_id in (select owner from public.curator_members where member = auth.uid()));

-- Потенційні продажі: Даша дивиться, додає і змінює (без видалення)
drop policy if exists "curator read" on public.prospects;
create policy "curator read" on public.prospects for select to authenticated
  using (user_id in (select owner from public.curator_members where member = auth.uid()));
drop policy if exists "curator add" on public.prospects;
create policy "curator add" on public.prospects for insert to authenticated
  with check (user_id in (select owner from public.curator_members where member = auth.uid()));
drop policy if exists "curator edit" on public.prospects;
create policy "curator edit" on public.prospects for update to authenticated
  using (user_id in (select owner from public.curator_members where member = auth.uid()))
  with check (user_id in (select owner from public.curator_members where member = auth.uid()));

notify pgrst, 'reload schema';
