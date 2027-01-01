const MAX_BYTES = 512 * 1024;

async function parseLimited(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing request body');
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new RangeError('Payload too large');
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

async function keyHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/reading-sync') return new Response(null, { status: 404 });
    const origin = request.headers.get('Origin');
    const allowed = (env.SYNC_ORIGINS ?? '').split(',').map(value => value.trim());
    if (origin && !allowed.includes(origin)) return new Response(null, { status: 403 });

    const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
    if (origin) headers.set('Access-Control-Allow-Origin', origin);
    const reply = (body, status = 200) => Response.json(body, { status, headers });

    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Headers', 'authorization,content-type');
      headers.set('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
      return new Response(null, { status: 204, headers });
    }

    const authorization = request.headers.get('Authorization') ?? '';
    const token = authorization.match(/^Bearer (mi1\.[A-Za-z0-9_-]{43})$/)?.[1];
    if (!token) return reply({ error: 'unauthorized' }, 401);
    const key = await keyHash(token);

    try {
      if (request.method === 'GET') {
        const entry = await env.DB.prepare('SELECT revision, state FROM reading_shelves WHERE pairing_hash = ?')
          .bind(key).first();
        return entry ? reply({ revision: entry.revision, state: JSON.parse(entry.state) }) : reply({ error: 'missing' }, 404);
      }
      if (request.method !== 'PUT') return reply({ error: 'method' }, 405);

      let body;
      try { body = await parseLimited(request); }
      catch (error) { return reply({ error: 'request' }, error instanceof RangeError ? 413 : 400); }
      const revision = body?.revision;
      const state = body?.state;
      if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER
        || !state || !state.byBook || Array.isArray(state.byBook) || typeof state.byBook !== 'object'
        || (state.lastBookId !== null && typeof state.lastBookId !== 'string')) return reply({ error: 'request' }, 400);

      const serialized = JSON.stringify(state);
      const result = revision === 0
        ? await env.DB.prepare('INSERT INTO reading_shelves (pairing_hash, revision, state) VALUES (?, 1, ?) ON CONFLICT DO NOTHING')
          .bind(key, serialized).run()
        : await env.DB.prepare('UPDATE reading_shelves SET revision = revision + 1, state = ? WHERE pairing_hash = ? AND revision = ?')
          .bind(serialized, key, revision).run();
      return result.meta.changes === 1 ? reply({ revision: revision + 1 }) : reply({ error: 'conflict' }, 409);
    } catch {
      return reply({ error: 'unavailable' }, 503);
    }
  },
};
