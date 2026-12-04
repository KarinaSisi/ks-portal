-- KS portal — v7: календар iPhone (підписка на посилання).
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

-- Секретне посилання на календар (тільки для тебе; можна перевипустити)
create table if not exists public.calendar_feeds (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
alter table public.calendar_feeds enable row level security;
drop policy if exists "owner" on public.calendar_feeds;
create policy "owner" on public.calendar_feeds for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.calendar_feeds to authenticated;

-- Віддає події календаря тільки тому, хто знає секретне посилання.
create or replace function public.calendar_feed(t text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  d0 date := current_date - 30;
  d1 date := current_date + 180;
begin
  select user_id into uid from calendar_feeds where token = t;
  if uid is null then return null; end if;
  return json_build_object(
    'tasks', (select coalesce(json_agg(x), '[]') from (
      select id, title, day, time_from, time_to, tag, priority, done from day_tasks
      where user_id = uid and day between d0 and d1) x),
    'project_tasks', (select coalesce(json_agg(x), '[]') from (
      select pt.id, pt.title, pt.due, p.name as project from project_tasks pt join projects p on p.id = pt.project_id
      where pt.user_id = uid and not pt.done and not p.archived and pt.due between d0 and d1) x),
    'projects', (select coalesce(json_agg(x), '[]') from (
      select id, name, due from projects where user_id = uid and not archived and due between d0 and d1) x),
    'payments', (select coalesce(json_agg(x), '[]') from (
      select pa.id, pa.label, pa.amount, pa.due, p.name as project, p.currency from payments pa join projects p on p.id = pa.project_id
      where pa.user_id = uid and not pa.paid and pa.due between d0 and d1) x),
    'content', (select coalesce(json_agg(x), '[]') from (
      select id, title, platform, format, publish_date, publish_time, stage from content_items
      where user_id = uid and publish_date between d0 and d1) x),
    'leads', (select coalesce(json_agg(x), '[]') from (
      select id, client, next_contact from leads
      where user_id = uid and next_contact between d0 and d1 and status not in ('Оплата', 'Втрачено')) x),
    'subs', (select coalesce(json_agg(x), '[]') from (
      select id, name, amount, currency, next_date from subscriptions
      where user_id = uid and active and next_date between d0 and d1) x),
    'steps', (select coalesce(json_agg(x), '[]') from (
      select id, title, period, done from goal_steps
      where user_id = uid and level = 'day' and period between d0 and d1) x),
    'students', (select coalesce(json_agg(x), '[]') from (
      select id, name, end_date from students
      where user_id = uid and end_date between d0 and d1 and status not in ('Завершила', 'Пішла')) x)
  );
end $$;
grant execute on function public.calendar_feed(text) to anon, authenticated;

notify pgrst, 'reload schema';
