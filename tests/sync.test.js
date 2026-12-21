// Tests for js/sync.js (codes and encryption) and server/src/index.js (the sync server). Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');
const Sync = require('../js/sync.js');

/* The same code and document are checked in Yum!'s src/plate.test.ts, so the two apps can't drift apart. */
const CODE = '01234-56789-ABCDE-FGHJK-MNPQR-S';
const ROOM = '39dde48952ccf47a8f98555c7a190f2391193fd139d7c8372601236a77cd1f98';
const SEALED = '5lzoJGDh6s6g/u1W.A5iYVWe131Z+TZ33v85HjLL4laeMQjYfABVS8Kqshw3HpE5GAul3ZZw79A==';

/* Cloudflare's D1 calls that the server uses, on Node's own SQLite. */
function fakeD1(){
  const db = new DatabaseSync(':memory:');
  return { prepare: sql => {
    const st = db.prepare(sql); let args = [];
    const q = { bind: (...a) => { args = a; return q; }, run: async () => ({ meta: { changes: Number(st.run(...args).changes) } }), all: async () => ({ results: st.all(...args) }) };
    return q;
  } };
}
async function startServer(){
  const worker = (await import('../server/src/index.js?' + Math.random())).default, env = { DB: fakeD1() };
  return (path, method = 'GET', room, body) => worker.fetch(new Request('https://sync.test' + path, { method, body, headers: room ? { Authorization: 'Bearer ' + room } : {} }), env);
}
const A = 'a'.repeat(64), B = 'b'.repeat(64);

test('codes are random, 26 characters, and survive being retyped', () => {
  const c = Sync.newCode();
  assert.match(c, /^([0-9A-Z]{5}-){5}[0-9A-Z]$/);
  assert.notStrictEqual(c, Sync.newCode());
  assert.strictEqual(Sync.cleanCode(` ${c.toLowerCase().replace(/-/g, ' ')} `), c);
  assert.strictEqual(Sync.cleanCode(CODE.replace('0', 'o').replace('1', 'l')), CODE);
  assert.strictEqual(Sync.cleanCode('too short'), '');
  assert.strictEqual(Sync.cleanCode(CODE.replace('A', 'U')), '');
});
test('the code always makes the same room, and opens a document sealed by the other app', async () => {
  const room = await Sync.openRoom(CODE);
  assert.strictEqual(room.id, ROOM);
  assert.deepStrictEqual(await Sync.unseal(room, 'yum', SEALED), { hello: 'Crème brûlée' });
});
test('a document cannot be read with another code or passed off as another app', async () => {
  const room = await Sync.openRoom(CODE), body = await Sync.seal(room, 'plate', { secret: 'peanuts' });
  assert.ok(!body.includes('peanuts'));
  await assert.rejects(Sync.unseal(await Sync.openRoom(Sync.newCode()), 'plate', body));
  await assert.rejects(Sync.unseal(room, 'yum', body));
});
test('server: apps in a room see each other, and other rooms see nothing', async () => {
  const call = await startServer();
  assert.strictEqual((await call('/v1/docs/plate', 'PUT', A, 'one')).status, 200);
  assert.strictEqual((await call('/v1/docs/yum', 'PUT', A, 'two')).status, 200);
  assert.strictEqual((await call('/v1/docs/plate', 'PUT', A, 'three')).status, 200);
  const { docs } = await (await call('/v1/docs', 'GET', A)).json();
  assert.deepStrictEqual([docs.plate.body, docs.yum.body], ['three', 'two']);
  assert.deepStrictEqual((await (await call('/v1/docs', 'GET', B)).json()).docs, {});
  assert.strictEqual((await call('/v1/docs/yum', 'DELETE', A)).status, 204);
  assert.deepStrictEqual(Object.keys((await (await call('/v1/docs', 'GET', A)).json()).docs), ['plate']);
});
test('server: refuses bad rooms, big documents and more than 8 apps', async () => {
  const call = await startServer();
  assert.strictEqual((await call('/v1/docs')).status, 401);
  assert.strictEqual((await call('/v1/docs', 'GET', 'short')).status, 401);
  assert.strictEqual((await call('/v1/docs/plate', 'PUT', A, 'x'.repeat(100001))).status, 413);
  assert.strictEqual((await call('/v1/other', 'GET', A)).status, 404);
  for (let i = 0; i < 8; i++) assert.strictEqual((await call(`/v1/docs/app${i}`, 'PUT', A, 'x')).status, 200);
  assert.strictEqual((await call('/v1/docs/app9', 'PUT', A, 'x')).status, 409);
  assert.strictEqual((await call('/v1/docs/app0', 'PUT', A, 'y')).status, 200);
});
test('server: answers the browser check that comes before a request from another site', async () => {
  const r = await (await startServer())('/v1/docs/plate', 'OPTIONS');
  assert.strictEqual(r.status, 204);
  assert.strictEqual(r.headers.get('Access-Control-Allow-Origin'), '*');
});
