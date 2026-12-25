interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  INVITES_KV?: KVNamespaceLike;
  ASSETS: AssetsFetcher;
}

interface StoredWish {
  id: string;
  name: string;
  message: string;
  createdAt: string;
}

interface StoredRsvp {
  id: string;
  name: string;
  phone: string;
  side: string;
  attending: string;
  guestsCount: number;
  note: string;
  createdAt: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizeSlug(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (clean || 'thiep-cuoi').slice(0, 42);
}

function randomCode(len = 4): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname.startsWith('/api/')) {
      if (!env.INVITES_KV) {
        return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
      }

      // POST /api/invites -> create short invite ID
      if (pathname === '/api/invites' && request.method === 'POST') {
        const rawBody = await request.text();
        if (rawBody.length > 2 * 1024 * 1024) {
          return jsonResponse({ ok: false, error: 'PAYLOAD_TOO_LARGE' }, 413);
        }

        let parsed: { config?: Record<string, unknown> };
        try {
          parsed = JSON.parse(rawBody) as { config?: Record<string, unknown> };
        } catch {
          return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
        }

        if (!parsed.config || typeof parsed.config !== 'object') {
          return jsonResponse({ ok: false, error: 'MISSING_CONFIG' }, 400);
        }

        const baseSlug = sanitizeSlug(
          typeof parsed.config.slug === 'string' ? parsed.config.slug : 'thiep-cuoi'
        );
        let id = `${baseSlug}-${randomCode(4)}`.slice(0, 48);
        const existing = await env.INVITES_KV.get(`invite:${id}`);
        if (existing) {
          id = `${baseSlug.slice(0, 38)}-${randomCode(6)}`;
        }

        await env.INVITES_KV.put(`invite:${id}`, JSON.stringify(parsed.config));
        return jsonResponse({ ok: true, id }, 201);
      }

      // Routes under /api/invites/:id...
      const match = pathname.match(/^\/api\/invites\/([a-z0-9-]+)(\/(wishes|rsvps))?$/i);
      if (!match) {
        return jsonResponse({ ok: false, error: 'NOT_FOUND' }, 404);
      }

      const id = match[1].toLowerCase();
      const sub = match[3]?.toLowerCase();

      // GET /api/invites/:id
      if (!sub && request.method === 'GET') {
        const raw = await env.INVITES_KV.get(`invite:${id}`);
        if (!raw) {
          return jsonResponse({ ok: false, error: 'NOT_FOUND' }, 404);
        }
        return jsonResponse({ ok: true, config: JSON.parse(raw) });
      }

      // GET /api/invites/:id/wishes
      if (sub === 'wishes' && request.method === 'GET') {
        const raw = await env.INVITES_KV.get(`wishes:${id}`);
        const wishes: StoredWish[] = raw ? (JSON.parse(raw) as StoredWish[]) : [];
        return jsonResponse({ ok: true, wishes });
      }

      // POST /api/invites/:id/wishes
      if (sub === 'wishes' && request.method === 'POST') {
        let body: { name?: string; message?: string };
        try {
          body = (await request.json()) as { name?: string; message?: string };
        } catch {
          return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
        }

        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
        const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1000) : '';
        if (!name || !message) {
          return jsonResponse({ ok: false, error: 'INVALID_WISH' }, 400);
        }

        const raw = await env.INVITES_KV.get(`wishes:${id}`);
        const current: StoredWish[] = raw ? (JSON.parse(raw) as StoredWish[]) : [];
        const next: StoredWish[] = [
          {
            id: `cw-${Date.now()}-${randomCode(3)}`,
            name,
            message,
            createdAt: new Date().toISOString(),
          },
          ...current,
        ].slice(0, 300);

        await env.INVITES_KV.put(`wishes:${id}`, JSON.stringify(next));
        return jsonResponse({ ok: true, wishes: next }, 201);
      }

      // GET /api/invites/:id/rsvps
      if (sub === 'rsvps' && request.method === 'GET') {
        const raw = await env.INVITES_KV.get(`rsvps:${id}`);
        const rsvps: StoredRsvp[] = raw ? (JSON.parse(raw) as StoredRsvp[]) : [];
        return jsonResponse({ ok: true, rsvps });
      }

      // POST /api/invites/:id/rsvps
      if (sub === 'rsvps' && request.method === 'POST') {
        let body: Partial<StoredRsvp>;
        try {
          body = (await request.json()) as Partial<StoredRsvp>;
        } catch {
          return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
        }

        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
        if (!name) {
          return jsonResponse({ ok: false, error: 'INVALID_RSVP' }, 400);
        }

        const raw = await env.INVITES_KV.get(`rsvps:${id}`);
        const current: StoredRsvp[] = raw ? (JSON.parse(raw) as StoredRsvp[]) : [];
        const next: StoredRsvp[] = [
          {
            id: `cr-${Date.now()}-${randomCode(3)}`,
            name,
            phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '',
            side: typeof body.side === 'string' ? body.side : 'ban-chung',
            attending: body.attending === 'no' ? 'no' : 'yes',
            guestsCount: typeof body.guestsCount === 'number' ? Math.max(0, Math.min(20, body.guestsCount)) : 1,
            note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '',
            createdAt: new Date().toISOString(),
          },
          ...current,
        ].slice(0, 500);

        await env.INVITES_KV.put(`rsvps:${id}`, JSON.stringify(next));
        return jsonResponse({ ok: true, rsvps: next }, 201);
      }

      return jsonResponse({ ok: false, error: 'METHOD_NOT_ALLOWED' }, 405);
    }

    return env.ASSETS.fetch(request);
  },
};
