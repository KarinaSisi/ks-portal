# KS design — портал

Особистий робочий портал: лідген, клієнти й сайти, контент-план Instagram, банк ідей.
Next.js + Supabase, хостинг на Vercel.

## Налаштування (один раз)

1. **База.** Supabase → SQL Editor → New query → встав увесь файл `supabase/schema.sql` → Run.
2. **Користувач.** Supabase → Authentication → Users → Add user → Create new user: твоя пошта + пароль, галочка «Auto Confirm User».
3. **Vercel.** Add New → Project → `ks-portal` → Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` — Project URL з Supabase (кнопка Connect або Project Settings → API)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — anon / publishable key звідти ж
   Потім Deploy.
4. **Шрифт Nyght Serif.** Поклади файл у `public/fonts/NyghtSerif-Italic.woff2`. Поки його немає, курсивні заголовки показуються схожим запасним шрифтом.

## Що де зберігається

Усі дані (ліди, клієнти, задачі, оплати, пости) — у Supabase. Кожна таблиця захищена: бачить їх лише той, хто увійшов.
