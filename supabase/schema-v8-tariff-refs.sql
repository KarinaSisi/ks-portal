-- KS portal — v8: тариф і етап учениць, посилання-референс в ідеях.
-- Supabase → SQL Editor → New query → paste everything → Run. Safe to run more than once.

-- Учениці: тариф, на якому етапі зараз, що вже зробила (йде у «Звіт для Даші»)
alter table public.students add column if not exists tariff text;
alter table public.students add column if not exists stage text;
alter table public.students add column if not exists progress text;

-- Банк ідей: посилання на референс (рілс / карусель / пост)
alter table public.content_items add column if not exists ref_url text;

notify pgrst, 'reload schema';
