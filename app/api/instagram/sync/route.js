import { createClient } from '@supabase/supabase-js';

// Pulls the account numbers and recent posts from Instagram and saves them for the signed-in user.
// Runs on the server so the Instagram token never leaves Supabase + this function.
export const dynamic = 'force-dynamic';

// Two kinds of tokens: Instagram Login (starts with «IG…», host graph.instagram.com)
// and the newer Unified login (host graph.facebook.com, account id from /me/assigned_instagram_accounts).
const IG = 'https://graph.instagram.com';
const FB = 'https://graph.facebook.com/v23.0';
let HOST = IG;
let insightErr = ''; // first insights error, shown to you so we know what's missing
const DAY = 864e5;

async function ig(path, token) {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${HOST}${path}${sep}access_token=${encodeURIComponent(token)}`, { cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = new Error(body.error?.message || `Instagram відповів ${res.status}`);
    e.code = body.error?.code;
    throw e;
  }
  return body;
}

async function mediaInsights(m, token) {
  if (m.media_product_type === 'STORY') return {};
  const sets = ['views,reach,saved,shares,total_interactions', 'reach,saved,total_interactions'];
  for (const metrics of sets) {
    try {
      const r = await ig(`/${m.id}/insights?metric=${metrics}`, token);
      return Object.fromEntries((r.data || []).map((x) => [x.name, x.values?.[0]?.value ?? x.total_value?.value ?? null]));
    } catch (e) { insightErr = insightErr || e.message; }
  }
  return {};
}

async function accountTotal(metric, token, me = 'me') {
  const until = Math.floor(Date.now() / 1000);
  const since = until - 7 * 86400;
  try {
    const r = await ig(`/${me}/insights?metric=${metric}&period=day&metric_type=total_value&since=${since}&until=${until}`, token);
    return r.data?.[0]?.total_value?.value ?? null;
  } catch (e) {
    insightErr = insightErr || e.message;
    return null;
  }
}

export async function POST(req) {
  const auth = req.headers.get('authorization') || '';
  const body = await req.json().catch(() => ({}));
  const day = /^\d{4}-\d{2}-\d{2}$/.test(body.day || '') ? body.day : new Date().toISOString().slice(0, 10); // your local date
  if (!auth.startsWith('Bearer ')) return Response.json({ error: 'Потрібно увійти в портал' }, { status: 401 });

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: u } = await sb.auth.getUser(auth.slice(7));
  if (!u?.user) return Response.json({ error: 'Сесія закінчилась — увійди ще раз' }, { status: 401 });
  const uid = u.user.id;

  const { data: integ } = await sb.from('integrations').select('*').eq('provider', 'instagram').maybeSingle();
  if (!integ) return Response.json({ error: 'Instagram ще не підключено' }, { status: 400 });

  let token = integ.token;
  try {
    HOST = token.startsWith('IG') ? IG : FB;
    insightErr = '';
    let meId = 'me';
    if (HOST === FB) {
      const acc = await ig('/me/assigned_instagram_accounts', token);
      meId = acc.data?.[0]?.id;
      if (!meId) throw new Error('Токен не бачить жодного Instagram-акаунта — перевір, що додала свій акаунт у кроці «Add account»');
    }
    // Instagram Login tokens live 60 days; refresh weekly so it never runs out while you use the portal.
    if (HOST === IG && Date.now() - new Date(integ.refreshed_at).getTime() > 7 * DAY) {
      try {
        const r = await ig(`/refresh_access_token?grant_type=ig_refresh_token`, token);
        if (r.access_token) {
          token = r.access_token;
          await sb.from('integrations').update({ token, refreshed_at: new Date().toISOString() }).eq('provider', 'instagram');
        }
      } catch { /* keep the old token; the calls below will say if it's dead */ }
    }

    const me = await ig(`/${meId}?fields=${HOST === IG ? 'user_id,' : ''}username,followers_count,media_count`, token);
    const media = (await ig(`/${meId}/media?fields=id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count&limit=40`, token)).data || [];

    const insights = [];
    for (let i = 0; i < media.length; i += 8) {
      insights.push(...(await Promise.all(media.slice(i, i + 8).map((m) => mediaInsights(m, token)))));
    }

    const rows = media.map((m, i) => ({
      user_id: uid,
      id: m.id,
      caption: m.caption || '',
      media_type: m.media_type,
      product_type: m.media_product_type,
      permalink: m.permalink,
      thumbnail: m.thumbnail_url || (m.media_type === 'VIDEO' ? null : m.media_url) || null,
      posted_at: m.timestamp,
      likes: m.like_count ?? null,
      comments: m.comments_count ?? null,
      views: insights[i].views ?? null,
      reach: insights[i].reach ?? null,
      saved: insights[i].saved ?? null,
      shares: insights[i].shares ?? null,
      interactions: insights[i].total_interactions ?? null,
      updated_at: new Date().toISOString()
    }));
    if (rows.length) {
      const { error } = await sb.from('ig_media').upsert(rows, { onConflict: 'user_id,id' });
      if (error) throw new Error(error.message);
    }

    const [reach, views, profileViews, engaged] = await Promise.all(
      ['reach', 'views', 'profile_views', 'accounts_engaged'].map((m) => accountTotal(m, token, meId))
    );
    await sb.from('ig_stats').delete().eq('day', day).eq('auto', true);
    const { error: sErr } = await sb.from('ig_stats').insert({
      user_id: uid, day, auto: true, followers: me.followers_count ?? null,
      reach, views, profile_visits: profileViews, engaged, note: 'Автоматично з Instagram (за 7 днів)'
    });
    if (sErr) throw new Error(sErr.message);

    await sb.from('integrations').update({ account: me.username, synced_at: new Date().toISOString(), last_error: null }).eq('provider', 'instagram');
    return Response.json({ ok: true, username: me.username, followers: me.followers_count, posts: rows.length, insightErr });
  } catch (e) {
    const msg = e.code === 190 ? 'Токен Instagram недійсний або закінчився — згенеруй новий і встав ще раз' : e.message;
    await sb.from('integrations').update({ last_error: msg }).eq('provider', 'instagram');
    return Response.json({ error: msg }, { status: 502 });
  }
}
