import { createClient } from '@supabase/supabase-js';

// iPhone / Mac calendar subscription: a live .ics built from the portal on every refresh.
export const dynamic = 'force-dynamic';

const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymd = (iso) => iso.replace(/-/g, '');
const nextDay = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const hm = (t) => (t || '').slice(0, 5).replace(':', '') + '00';
const addMin = (t, m) => { const [h, mi] = t.split(':').map(Number); const x = h * 60 + mi + m; return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const money = (n, c) => `${Number(n).toLocaleString('uk-UA')} ${c === 'UAH' ? '₴' : '$'}`;
const BASE = 'https://ks-portal-phi.vercel.app';

// Fold long lines at 75 octets as the iCalendar format asks.
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

function event({ uid, title, date, from, to, url, note, alarm }) {
  const L = ['BEGIN:VEVENT', `UID:${uid}@ks-portal`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`];
  if (from) {
    // Floating local time — the phone shows it in its own time zone.
    L.push(`DTSTART:${ymd(date)}T${hm(from)}`, `DTEND:${ymd(date)}T${hm(to || addMin(from, 30))}`);
  } else {
    L.push(`DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${ymd(nextDay(date))}`, 'TRANSP:TRANSPARENT');
  }
  L.push(`SUMMARY:${esc(title)}`);
  if (note) L.push(`DESCRIPTION:${esc(note)}`);
  if (url) L.push(`URL:${url}`);
  if (alarm) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER${alarm}`, 'END:VALARM');
  L.push('END:VEVENT');
  return L.map(fold).join('\r\n');
}

export async function GET(_req, { params }) {
  const { token } = await params;
  const t = String(token || '').replace(/\.ics$/, '');
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('calendar_feed', { t });
  if (error) return new Response(`Calendar error: ${error.message}`, { status: 500 });
  if (!data) return new Response('Not found', { status: 404 });

  const ev = [];
  const morning = ';RELATED=START:PT9H'; // 9:00 on the day for all-day items
  const before15 = ':-PT15M';

  for (const x of data.tasks || []) {
    ev.push(event({
      uid: `task-${x.id}`, title: `${x.done ? '✓ ' : ''}${x.title}${x.tag ? ` · ${x.tag}` : ''}`, date: x.day,
      from: x.time_from, to: x.time_to, url: `${BASE}/today`, alarm: x.done ? null : x.time_from ? before15 : null
    }));
  }
  for (const x of data.project_tasks || []) ev.push(event({ uid: `ptask-${x.id}`, title: `Дедлайн: ${x.title} — ${x.project}`, date: x.due, url: `${BASE}/clients`, alarm: morning }));
  for (const x of data.projects || []) ev.push(event({ uid: `proj-${x.id}`, title: `Здача проєкту: ${x.name}`, date: x.due, url: `${BASE}/clients/${x.id}`, alarm: morning }));
  for (const x of data.payments || []) ev.push(event({ uid: `pay-${x.id}`, title: `Оплата від клієнта: ${x.project} — ${money(x.amount, x.currency)}`, date: x.due, note: x.label, url: `${BASE}/clients`, alarm: morning }));
  for (const x of data.content || []) {
    const where = x.platform === 'threads' ? 'Threads' : x.platform === 'stories' ? 'Сторіс' : x.format || 'Instagram';
    ev.push(event({
      uid: `post-${x.id}`, title: `${x.stage === 'published' ? '✓ ' : ''}Публікація (${where}): ${x.title}`, date: x.publish_date,
      from: x.publish_time, url: `${BASE}${x.platform === 'threads' ? '/threads' : x.platform === 'stories' ? '/instagram/stories' : '/instagram/plan'}`,
      alarm: x.stage === 'published' ? null : x.publish_time ? before15 : morning
    }));
  }
  for (const x of data.leads || []) ev.push(event({ uid: `lead-${x.id}`, title: `Написати: ${x.client}`, date: x.next_contact, url: `${BASE}/lidgen`, alarm: morning }));
  for (const x of data.subs || []) ev.push(event({ uid: `sub-${x.id}-${x.next_date}`, title: `Списання: ${x.name} — ${money(x.amount, x.currency)}`, date: x.next_date, url: `${BASE}/finance` }));
  for (const x of data.steps || []) ev.push(event({ uid: `step-${x.id}`, title: `${x.done ? '✓ ' : ''}Ціль: ${x.title}`, date: x.period, url: `${BASE}/goal` }));
  for (const x of data.students || []) ev.push(event({ uid: `stud-${x.id}`, title: `Кінець навчання: ${x.name}`, date: x.end_date, url: `${BASE}/curator`, alarm: morning }));

  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KS design//portal//UK', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:KS portal', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...ev, 'END:VCALENDAR'
  ].join('\r\n');

  return new Response(ics + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="ks-portal.ics"', 'Cache-Control': 'no-store' }
  });
}
