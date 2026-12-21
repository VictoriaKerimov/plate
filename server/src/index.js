/* Plate sync: a small mailbox that lets the owner's apps (Plate, Yum! and later ones) share data.

   Every app connected with the same sync code shares a "room". Each app writes only its own document and reads
   everyone else's, so two apps can never overwrite each other. Documents are encrypted on the phone before they are
   sent, and the key never leaves the phone, so this server only ever holds scrambled text.

   GET    /v1/docs         every document in the room: { docs: { plate: { body, at }, yum: { body, at } } }
   PUT    /v1/docs/:app    save this app's document (the request body)
   DELETE /v1/docs/:app    remove it (Disconnect)
   The room id goes in "Authorization: Bearer <64 hex characters>". It is derived from the sync code. */

const MAX_BODY = 100_000;   // characters in one document
const MAX_APPS = 8;         // apps in one room
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

const reply = (status, data) => new Response(data === undefined ? null : JSON.stringify(data), {
  status,
  headers: { ...CORS, 'Cache-Control': 'no-store', ...(data === undefined ? {} : { 'Content-Type': 'application/json' }) },
});

/* The table is made on first use, so there is no separate database step in the setup. */
let ready = null;
function makeTable(db) {
  ready ||= db.prepare('CREATE TABLE IF NOT EXISTS docs (room TEXT NOT NULL, app TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (room, app))')
    .run()
    .catch((err) => {
      ready = null;
      throw err;
    });
  return ready;
}

async function handle(request, db) {
  const { pathname } = new URL(request.url);
  if (pathname === '/') return reply(200, { ok: true, service: 'plate-sync' });

  const path = /^\/v1\/docs(?:\/([a-z][a-z0-9-]{0,19}))?$/.exec(pathname);
  if (!path) return reply(404, { error: 'Not found' });
  const app = path[1];

  const auth = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '');
  if (!auth) return reply(401, { error: 'Missing or invalid room' });
  const room = auth[1];

  await makeTable(db);

  if (request.method === 'GET' && !app) {
    const { results } = await db.prepare('SELECT app, body, at FROM docs WHERE room = ?').bind(room).all();
    return reply(200, { docs: Object.fromEntries(results.map((row) => [row.app, { body: row.body, at: row.at }])) });
  }

  if (request.method === 'PUT' && app) {
    const body = await request.text();
    if (!body) return reply(400, { error: 'Empty document' });
    if (body.length > MAX_BODY) return reply(413, { error: 'Document too large' });
    const at = Date.now();
    const saved = await db.prepare(
      `INSERT INTO docs (room, app, body, at)
       SELECT ?1, ?2, ?3, ?4
       WHERE (SELECT COUNT(*) FROM docs WHERE room = ?1 AND app <> ?2) < ?5
       ON CONFLICT (room, app) DO UPDATE SET body = excluded.body, at = excluded.at`,
    ).bind(room, app, body, at, MAX_APPS).run();
    return saved.meta.changes ? reply(200, { at }) : reply(409, { error: 'Too many apps' });
  }

  if (request.method === 'DELETE' && app) {
    await db.prepare('DELETE FROM docs WHERE room = ? AND app = ?').bind(room, app).run();
    return reply(204);
  }

  return reply(405, { error: 'Method not allowed' });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return reply(204);
    try {
      return await handle(request, env.DB);
    } catch {
      return reply(500, { error: 'Server error' });
    }
  },
};
