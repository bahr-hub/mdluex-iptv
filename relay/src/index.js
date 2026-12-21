/* Mdluex IPTV relay: carries the "add a playlist from your phone" message from the phone's page to the TV.
   The phone posts one small encrypted message to a random room; the TV, which is polling that room, picks it up and
   answers "ack". The relay never has the key (it stays in the QR code), so it only ever holds scrambled text, and
   it forgets a room ten minutes after its last message.

   It speaks the two calls of ntfy that the app uses, so the TV app and the page only need this address:
     POST /<room>                       the message (text, up to 4 KB)
     GET  /<room>/json?poll=1&since=S   the messages since S (seconds), one JSON object a line
   Rooms are named mdlx- plus 20 random letters, as the TV makes them. */
const ROOM = /^\/(mdlx-[a-z2-7]{20})(\/json)?$/;
const KEEP_MS = 10 * 60 * 1000, MAX_BODY = 4096, MAX_MESSAGES = 12;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
};
const text = (body, status = 200, type = 'text/plain; charset=utf-8') => new Response(body, { status, headers: { ...CORS, 'Content-Type': type } });

export class Room {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url), now = Date.now();
    let list = ((await this.state.storage.get('m')) || []).filter((x) => now - x.t < KEEP_MS);
    if (request.method === 'POST') {
      const body = (await request.text()).slice(0, MAX_BODY);
      if (!body) return text('empty', 400);
      const id = now.toString(36) + Math.random().toString(36).slice(2, 8);
      list = list.slice(-(MAX_MESSAGES - 1)).concat([{ id, t: now, m: body }]);
      await this.state.storage.put('m', list);
      await this.state.storage.setAlarm(now + KEEP_MS);
      return text(JSON.stringify({ id, time: Math.floor(now / 1000), event: 'message' }) + '\n', 200, 'application/json');
    }
    const since = Number(url.searchParams.get('since')) || 0;
    const lines = list.filter((x) => Math.floor(x.t / 1000) >= since)
      .map((x) => JSON.stringify({ id: x.id, time: Math.floor(x.t / 1000), event: 'message', message: x.m }));
    return text(lines.length ? lines.join('\n') + '\n' : '', 200, 'application/x-ndjson; charset=utf-8');
  }
  async alarm() { await this.state.storage.deleteAll(); }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') return text('Mdluex IPTV relay: ok\n');
    const m = ROOM.exec(url.pathname);
    if (!m || (request.method !== 'GET' && request.method !== 'POST')) return text('not found', 404);
    if (request.method === 'POST' && m[2]) return text('not found', 404);
    if (request.method === 'GET' && !m[2]) return text('not found', 404);
    if (Number(request.headers.get('content-length') || 0) > MAX_BODY * 2) return text('too large', 413);
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(request);
  },
};
