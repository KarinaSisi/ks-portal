import { createClient } from '@supabase/supabase-js';

// Pulls Threads followers, 7-day totals and recent posts with their numbers for the signed-in user.
export const dynamic = 'force-dynamic';

const TH = 'https://graph.threads.net';
const DAY = 864e5;

async function th(path, token) {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${TH}${path}${sep}access_token=${encodeURIComponent(token)}`, { cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = new Error(body.error?.message || `Threads відповів ${res.status}`);
    e.code = body.error?.code;
    throw e;
  }
  return body;
}

// A metric comes either as a total or as a list of daily values — add the list up.
const val = (m) => (m?.total_value?.value ?? (m?.values || []).reduce((s, v) => s + Number(v.value || 0), 0)) ?? null;

export async function POST(req) {
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return Response.json({ error: 'Потрібно увійти в портал' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const day = /^\d{4}-\d{2}-\d{2}$/.test(body.day || '') ? body.day : new Date().toISOString().slice(0, 10);

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: u } = await sb.auth.getUser(auth.slice(7));
  if (!u?.user) return Response.json({ error: 'Сесія закінчилась — увійди ще раз' }, { status: 401 });
  const uid = u.user.id;

  const { data: integ } = await sb.from('integrations').select('*').eq('provider', 'threads').maybeSingle();
  if (!integ) return Response.json({ error: 'Threads ще не підключено' }, { status: 400 });

  let token = integ.token;
  let insightErr = '';
  try {
    // Long-lived Threads tokens expire unless refreshed; refresh weekly while you use the portal.
    if (Date.now() - new Date(integ.refreshed_at).getTime() > 7 * DAY) {
      try {
        const r = await th('/refresh_access_token?grant_type=th_refresh_token', token);
        if (r.access_token) {
          token = r.access_token;
          await sb.from('integrations').update({ token, refreshed_at: new Date().toISOString() }).eq('provider', 'threads');
        }
      } catch { /* keep the old one */ }
    }

    const me = await th('/v1.0/me?fields=id,username', token);
    const posts = ((await th('/v1.0/me/threads?fields=id,text,media_type,permalink,timestamp&limit=40', token)).data || [])
      .filter((p) => p.media_type !== 'REPOST_FACADE');

    const insights = [];
    for (let i = 0; i < posts.length; i += 8) {
      insights.push(...(await Promise.all(posts.slice(i, i + 8).map(async (p) => {
        for (const metrics of ['views,likes,replies,reposts,quotes,shares', 'views,likes,replies,reposts,quotes']) {
          try {
            const r = await th(`/v1.0/${p.id}/insights?metric=${metrics}`, token);
            return Object.fromEntries((r.data || []).map((m) => [m.name, val(m)]));
          } catch (e) { insightErr = insightErr || e.message; }
        }
        return {};
      }))));
    }

    const rows = posts.map((p, i) => ({
      user_id: uid, id: p.id, text: p.text || '', media_type: p.media_type, permalink: p.permalink, posted_at: p.timestamp,
      views: insights[i].views ?? null, likes: insights[i].likes ?? null, replies: insights[i].replies ?? null,
      reposts: insights[i].reposts ?? null, quotes: insights[i].quotes ?? null, shares: insights[i].shares ?? null,
      updated_at: new Date().toISOString()
    }));
    if (rows.length) {
      const { error } = await sb.from('th_media').upsert(rows, { onConflict: 'user_id,id' });
      if (error) throw new Error(error.message);
    }

    // Profile totals for the last 7 days + follower count.
    const until = Math.floor(Date.now() / 1000), since = until - 7 * 86400;
    const totals = {};
    try {
      const r = await th(`/v1.0/me/threads_insights?metric=views,likes,replies,reposts,quotes&since=${since}&until=${until}`, token);
      (r.data || []).forEach((m) => { totals[m.name] = val(m); });
    } catch (e) { insightErr = insightErr || e.message; }
    try {
      const r = await th('/v1.0/me/threads_insights?metric=followers_count', token);
      totals.followers = val(r.data?.[0]);
    } catch (e) { insightErr = insightErr || e.message; }

    await sb.from('portfolio_stats').delete().eq('platform', 'threads').eq('day', day).eq('auto', true);
    const { error: sErr } = await sb.from('portfolio_stats').insert({
      user_id: uid, platform: 'threads', day, auto: true,
      followers: totals.followers ?? null, views: totals.views ?? null, likes: totals.likes ?? null,
      profile_views: totals.replies ?? null, saves: totals.reposts ?? null, note: 'Автоматично з Threads (за 7 днів)'
    });
    if (sErr) throw new Error(sErr.message);

    await sb.from('integrations').update({ account: me.username, synced_at: new Date().toISOString(), last_error: null }).eq('provider', 'threads');
    return Response.json({ ok: true, username: me.username, posts: rows.length, insightErr });
  } catch (e) {
    const msg = e.code === 190 ? 'Токен Threads недійсний або закінчився — згенеруй новий і встав ще раз' : e.message;
    await sb.from('integrations').update({ last_error: msg }).eq('provider', 'threads');
    return Response.json({ error: msg }, { status: 502 });
  }
}
