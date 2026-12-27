const b64 = (value) => {
  const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const jsonB64 = (value) => b64(JSON.stringify(value));

async function vapidToken(endpoint, env) {
  const url = new URL(endpoint);
  const header = jsonB64({ alg: 'ES256', typ: 'JWT' });
  const payload = jsonB64({ aud: url.origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'mailto:tegarsnpmb@gmail.com' });
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64(signature)}`;
}

async function sendPush(subscription, env) {
  const token = await vapidToken(subscription.endpoint, env);
  return fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      TTL: '60',
      Urgency: 'high',
      Authorization: `vapid t=${token}, k=${env.VAPID_PUBLIC_KEY}`,
    },
  });
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' } });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return response({}, 204);
    const url = new URL(request.url);
    if (url.pathname === '/vapid-public-key') return response({ publicKey: env.VAPID_PUBLIC_KEY });
    if (url.pathname === '/subscribe' && request.method === 'POST') {
      const body = await request.json();
      if (!body.user_id || !body.subscription) return response({ error: 'Data subscription tidak lengkap.' }, 400);
      await env.PUSH_KV.put(`user:${body.user_id}`, JSON.stringify({ subscription: body.subscription, reminders: body.reminders || [] }));
      return response({ ok: true });
    }
    return response({ service: 'DeadlineOii Push', ok: true });
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil((async () => {
      const now = Date.now();
      const keys = await env.PUSH_KV.list({ prefix: 'user:' });
      for (const key of keys.keys) {
        const record = JSON.parse(await env.PUSH_KV.get(key.name) || '{}');
        const due = (record.reminders || []).filter((item) => new Date(item.remind_at).getTime() <= now && !item.sent_at);
        if (!due.length || !record.subscription) continue;
        const sent = [];
        try {
          const push = await sendPush(record.subscription, env);
          if (push.ok) sent.push(...due.map((item) => item.id));
          else if (push.status === 404 || push.status === 410) { await env.PUSH_KV.delete(key.name); continue; }
        } catch (_) { continue; }
        const remaining = (record.reminders || []).map((item) => sent.includes(item.id) ? { ...item, sent_at: new Date().toISOString() } : item);
        await env.PUSH_KV.put(key.name, JSON.stringify({ ...record, reminders: remaining }));
      }
    })());
  },
};
