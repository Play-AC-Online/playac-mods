/* dev.mjs - `playac-mod dev`: serve a mod folder to the game's dev mode.
 *
 * THE DEV PROTOCOL (version 1). The game's developer mode (?moddev=1) is the
 * other half; the game's modding notes "playac-mod dev protocol" is the
 * written copy both sides follow.
 *
 * Listens on http://127.0.0.1:<port> (default 2604), loopback only.
 *
 *   GET /__playac/index    JSON: { protocol, seq, ok, id, version, scope,
 *                          contentSha, files: [{path, size, sha256}],
 *                          problems: [{file, message}], warnings: [...] }
 *   GET /__playac/mod.zip  the mod packed exactly as `playac-mod pack` packs
 *                          it (header X-Playac-Content-Sha). 409 + the index
 *                          JSON while the folder fails `check`.
 *   GET /__playac/events   text/event-stream (GET only: a HEAD is 405):
 *                            event: hello     data: {protocol, seq, id, version, ok}
 *                            event: change    data: {kind, files, seq}
 *                            event: problems  data: {seq, problems}
 *                          and a ": ping" comment every 15 s.
 *   GET /__playac/report   what the game did, from the page, answered
 *                          204 and printed in the terminal. Query:
 *                            event=loaded&id=&version=  a game boot runs the mod
 *                            event=stored&id=&version=  kept for the next boot
 *                            event=reloaded&file=...    a hot reload took these
 *                            event=restart&file=...     these wait for a restart
 *                            event=failed&text=         the game refused a reload
 *   GET /<path>            one file of the mod (only files the pack rule puts
 *                          in the ZIP; anything else is 404).
 *
 * change.kind is what the game must reload, one event per kind:
 *   "lines"     the content.messages file      (hot)
 *   "shop"      the content.shops file         (hot)
 *   "talk"      the content.talk file          (hot)
 *   "letters"   the content.letters file       (hot)
 *   "calendar"  the content.calendar file      (hot)
 *   "items"     the content.items file         (hot; the game says
 *               in its mod log what waits: pieces already placed keep
 *               their base, a new id for them is a mod.json rename)
 *   "lua"      any .lua file                  (hot: restart that mod's script)
 *   "textures"  files under content.textures   (hot if the game can evict)
 *   "language"  files under content.language   (needs a restart: the game
 *               reads a language pack's text and font once, at boot, and
 *               mods.js devTiers gives them no reload tier)
 *   "manifest"  mod.json, or a file added or removed (needs a restart)
 *   "fixed"     files: []: the folder passes `check` again with nothing the
 *               game reads changed (a broken save undone), so the page drops
 *               its "fails check" note
 * Which tier a file needs is decided again by the game (mods.js devTiers)
 * from the paths; kind tells the page what to fetch. Files the game never
 * reads (README.md) send nothing. While the folder fails `check`, only
 * "problems" events go out; when it passes again, the changes since the last
 * good state go out as change events, or one "fixed" event when there are
 * none.
 *
 * Who may read: every request must carry an Origin header naming an allowed
 * site origin (playaconline.com, its www host, the dev site
 * dev.animalcrossingonline.com, localhost:5173 and any --origin), echoed in
 * Access-Control-Allow-Origin; any other Origin is 403, so another website
 * open in the browser cannot read the folder. The 403 still names that Origin
 * in Access-Control-Allow-Origin (a preflight from it is answered too), so the
 * page reads the status and says to add --origin instead of "Failed to
 * fetch"; the answer carries nothing from the folder. The terminal
 * prints one line per refused Origin. A request
 * with NO Origin is 403 as well: the game page's fetch and
 * EventSource always send one (they are cross-origin), so a request without
 * one is curl, a script, or a no-cors load (an <img> or <script> on another
 * site), none of which dev mode needs. A tool that wants the folder sends
 * `Origin: https://playaconline.com`, or reads the folder itself.
 *
 * The index's files[].sha256 is the manifest of hashes: the page checks each
 * file it fetches against it (devmods.ts) and reads again when a save landed
 * between the two requests. Each file answer also carries its own hash in
 * X-Playac-Sha256, from the same state as its bytes. A Host
 * header that is not 127.0.0.1 or localhost on this port is 403 (DNS
 * rebinding). Preflights answer Access-Control-Allow-Private-Network: true
 * (Chrome's Private Network Access, public site to loopback).
 *
 * The terminal, one line per event, never one per request:
 *   connected: <origin>       the first request from an allowed page, and again
 *                             only after that page was disconnected
 *   sent to the game: ...     the page stored the mod for the next boot
 *   loaded in the game: <id> <version>   the page reports a boot that runs it
 *   changed <file>            a save the server sends as a change event
 *   reloaded <file>           the page reports the game took it live
 *   Restart now to load: ...  the page reports a change that needs a restart
 *   restart the game to load the language pack: ...   a language pack's file
 *                             changed: the page reloads nothing for it,
 *                             so the server says so itself
 *   disconnected: <origin>    the page's event stream closed and nothing came
 *                             from it for graceMs (default 5 s)
 *   not in the mod: <path>    a file the page asked for and could not get
 *   refused a page at ...     an Origin that is not allowed
 * Only a report says what the game did: Restart now reloads the game frame,
 * which reads the stored copy and asks the server nothing. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { checkEntries, convertModels, hdModelPictures } from './check.mjs';
import { readFolder, walk, leftOutReason } from './files.mjs';
import { sha256Hex } from './pack.mjs';

export const PROTOCOL = 1;
export const DEFAULT_PORT = 2604;
export const DEFAULT_ORIGINS = [
  'https://playaconline.com',
  'https://www.playaconline.com',
  /* The dev site, where mods are tested before production. Its
   * playaconline.com name comes with the domain move (DOMAIN_MOVE.md). */
  'https://dev.animalcrossingonline.com',
  'https://dev.playaconline.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const TYPES = {
  '.json': 'application/json; charset=utf-8',
  '.lua': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.dds': 'application/octet-stream',
  '.png': 'image/png',
};

/* Which reload a changed file asks for (see the header). '' = none. */
export function kindOf(file, manifest) {
  if (file === 'mod.json') return 'manifest';
  const c = (manifest && typeof manifest.content === 'object' && manifest.content) || {};
  if (file === c.messages) return 'lines';
  if (file === c.shops) return 'shop';
  /* the other data files */
  for (const k of ['talk', 'letters', 'calendar', 'items']) if (file === c[k]) return k;
  if (file.endsWith('.lua')) return 'lua';
  if (typeof c.textures === 'string' && file.startsWith(c.textures.replace(/\/$/, '') + '/')) return 'textures';
  /* the HD-only folder reloads as textures do (the game reads it with an HD pack on) */
  if (typeof c.textures_hd === 'string' && file.startsWith(c.textures_hd.replace(/\/$/, '') + '/')) return 'textures';
  /* a language pack's folder: read once at boot, so a restart */
  if (typeof c.language === 'string' && c.language && file.startsWith(c.language.replace(/\/+$/, '') + '/')) return 'language';
  return '';
}

/* path -> sha256 of every file the pack rule takes. A file whose size and
 * modified time match the last look keeps its hash: only files that moved are
 * read (rehashing a 57 MB folder 4 times a second cost 18% of a core).
 * cache: path -> { size, mtimeMs, sha }, updated in place. */
export function snapshot(dir, cache = new Map()) {
  const out = new Map();
  const seen = new Set();
  for (const rel of walk(dir)) {
    if (leftOutReason(rel)) continue;
    const abs = path.join(dir, ...rel.split('/'));
    try {
      const st = fs.statSync(abs);
      const c = cache.get(rel);
      let sha;
      if (c && c.size === st.size && c.mtimeMs === st.mtimeMs) sha = c.sha;
      else {
        sha = sha256Hex(fs.readFileSync(abs));
        cache.set(rel, { size: st.size, mtimeMs: st.mtimeMs, sha });
      }
      out.set(rel, sha);
      seen.add(rel);
    } catch { /* deleted between walk and read */ }
  }
  for (const k of [...cache.keys()]) if (!seen.has(k)) cache.delete(k);
  return out;
}

/* Group changed files into change events. added/removed files are a manifest
 * change too: the file set is what mod.json's paths are checked against. */
export function changeEvents(prev, next, manifest) {
  const byKind = new Map();
  const put = (kind, file) => {
    if (!kind) return;
    if (!byKind.has(kind)) byKind.set(kind, new Set());
    byKind.get(kind).add(file);
  };
  for (const [file, sum] of next) {
    if (!prev.has(file)) { put('manifest', file); put(kindOf(file, manifest), file); }
    else if (prev.get(file) !== sum) put(kindOf(file, manifest), file);
  }
  for (const file of prev.keys()) if (!next.has(file)) { put('manifest', file); put(kindOf(file, manifest), file); }
  const order = ['manifest', 'items', 'lines', 'shop', 'talk', 'letters', 'calendar', 'lua', 'textures', 'language'];
  return order.filter((k) => byKind.has(k)).map((k) => ({ kind: k, files: [...byKind.get(k)].sort() }));
}

/* Text from a request, safe to print: no control characters, at most n. */
function plain(v, n = 200) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').trim().slice(0, n);
}

/* Start serving dir. opts: { port, origins: [], poll (ms), log, graceMs }.
 * Returns { url, port, close(), state() }. */
export async function startDev(dir, opts = {}) {
  const origins = new Set([...DEFAULT_ORIGINS, ...(opts.origins || [])].map((o) => o.replace(/\/$/, '').toLowerCase()));
  const log = opts.log || (() => {});
  const pollMs = opts.poll ?? 250;
  let seq = 0;
  let state = await build();
  let good = state.ok ? state.snap : new Map(); // the last snapshot that passed check
  const clients = new Set();
  /* each allowed page origin: open streams, last request, shown as connected. */
  const graceMs = opts.graceMs ?? 5000;
  const pages = new Map();
  function seen(origin) {
    let pg = pages.get(origin);
    if (!pg) pages.set(origin, (pg = { streams: 0, last: 0, on: false }));
    pg.last = Date.now();
    if (!pg.on) {
      pg.on = true;
      log(`connected: ${plain(origin)}`);
    }
    return pg;
  }
  function sweep() {
    const now = Date.now();
    for (const [origin, pg] of pages) {
      if (pg.on && !pg.streams && now - pg.last >= graceMs) {
        pg.on = false;
        log(`disconnected: ${plain(origin)}`);
      }
    }
  }
  /* Paths a page asked for that are not in the mod, said once each per folder state. */
  let missing = new Set();

  async function build() {
    const f = readFolder(dir);
    /* the page gets what pack would ship: each .glb as its .acm, and each
     * HD picture named after a material under its texture's name */
    const models = convertModels(dir, f);
    hdModelPictures(f, models);
    const r = await checkEntries(f.entries, { lua: opts.lua, models });
    const snap = new Map(Object.entries(f.entries).map(([p, b]) => [p, sha256Hex(b)]));
    const m = r.manifest && typeof r.manifest === 'object' ? r.manifest : {};
    return {
      ok: r.ok, problems: r.problems, warnings: r.warnings, entries: f.entries, snap,
      manifest: r.manifest, id: m.id || '', version: m.version || '', scope: m.scope || '',
      contentSha: r.result ? r.result.contentSha : '', zip: r.result ? r.result.zip : null,
    };
  }

  function index() {
    return {
      protocol: PROTOCOL, seq, ok: state.ok, id: state.id, version: state.version, scope: state.scope,
      contentSha: state.contentSha,
      files: [...state.snap].map(([p, sha]) => ({ path: p, size: state.entries[p].length, sha256: sha })),
      problems: state.problems, warnings: state.warnings,
    };
  }

  function send(event, data) {
    const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(chunk);
  }

  let busy = false;
  const statCache = new Map();
  let lastSeen = snapshot(dir, statCache);
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const now = snapshot(dir, statCache);
      let same = now.size === lastSeen.size;
      if (same) for (const [k, v] of now) if (lastSeen.get(k) !== v) { same = false; break; }
      lastSeen = now;
      if (same) return;
      /* Let a save that writes several files settle. */
      await new Promise((r) => setTimeout(r, Math.min(150, pollMs)));
      lastSeen = snapshot(dir, statCache);
      const wasOk = state.ok;
      state = await build();
      missing = new Set();
      seq++;
      if (!state.ok) {
        log(`problems (${state.problems.length}): ${state.problems.map((p) => p.message).join('; ')}`);
        send('problems', { seq, problems: state.problems });
        return;
      }
      const events = changeEvents(good, state.snap, state.manifest);
      good = state.snap;
      /* One line per file: an added file is in two events (manifest and its own kind). */
      for (const f of [...new Set(events.flatMap((e) => e.files))].sort()) log(`changed ${f}`);
      /* the game reads a language pack once, at boot, and the page
       * says nothing reloads, so the restart is said here */
      const lang = events.find((e) => e.kind === 'language');
      if (lang) log(`restart the game to load the language pack: ${lang.files.join(', ')} (the game reads its text and font once, at boot). Press Restart now in the Developer panel`);
      for (const e of events) send('change', { ...e, seq });
      /* A broken save undone: nothing to reload, but the page still shows
       * "fails check" until it hears the folder is good again. */
      if (!events.length && !wasOk) {
        log('passes check again');
        send('change', { kind: 'fixed', files: [], seq });
      }
    } catch (e) {
      log(`watch error: ${e.message}`);
    } finally {
      busy = false;
    }
  }

  /* '' when the request may read, else why not (no Origin is refused).
   * A refused page still gets Access-Control-Allow-Origin, so its fetch sees
   * the 403 and says what to do, not a network error. */
  const refusedOrigins = new Set();
  function cors(req, res) {
    const origin = req.headers.origin;
    if (!origin) return 'playac-mod dev: A request with no Origin is refused. The game sends one. A tool may send Origin: https://playaconline.com';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    if (!origins.has(origin.toLowerCase())) {
      if (!refusedOrigins.has(origin)) {
        refusedOrigins.add(origin);
        log(`refused a page at ${origin}: start with --origin ${origin}`);
      }
      return 'playac-mod dev: This site may not read the mod. Add it with --origin.';
    }
    res.setHeader('Access-Control-Expose-Headers', 'X-Playac-Content-Sha, X-Playac-Sha256');
    return '';
  }

  /* what the page says the game did, one terminal line each. */
  function report(q) {
    const ev = q.get('event');
    const files = q.getAll('file').map((f) => plain(f, 300)).filter(Boolean).slice(0, 50);
    const what = `${plain(q.get('id'))} ${plain(q.get('version'), 64)}`.trim();
    if (ev === 'loaded') log(`loaded in the game: ${what}`);
    else if (ev === 'stored') log(`sent to the game: ${what}. Press Restart now to run it`);
    else if (ev === 'reloaded') {
      /* Only files the game reads: a README saved with a script reloads nothing. */
      /* never a language pack's file: the page lists every changed
       * file, and the game reloads none of those */
      for (const f of files) { const k = kindOf(f, state.manifest); if (k && k !== 'language') log(`reloaded ${f}`); }
    } else if (ev === 'restart') log(`Restart now to load: ${files.join(', ') || 'the change'}`);
    else if (ev === 'failed') log(`in the game: ${plain(q.get('text'), 300)}`);
    else return false;
    return true;
  }

  const server = http.createServer((req, res) => {
    const host = String(req.headers.host || '').toLowerCase();
    const port = server.address().port;
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) {
      res.writeHead(403, { 'Content-Type': 'text/plain' }).end('playac-mod dev: wrong Host');
      return;
    }
    const refused = cors(req, res);
    /* A refused page's preflight passes, so its GET arrives and reads the 403. */
    if (refused && !(req.method === 'OPTIONS' && req.headers.origin)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' }).end(refused);
      return;
    }
    const page = refused ? null : seen(req.headers.origin);
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      if (req.headers['access-control-request-headers']) res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers']);
      if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
      res.writeHead(204).end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, OPTIONS' }).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const url = new URL(req.url, `http://${host}`);
    const p = url.pathname;
    if (p === '/__playac/index') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(index()));
      return;
    }
    if (p === '/__playac/mod.zip') {
      if (!state.ok || !state.zip) {
        res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(index()));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/zip', 'X-Playac-Content-Sha': state.contentSha }).end(Buffer.from(state.zip));
      return;
    }
    if (p === '/__playac/events') {
      /* A HEAD would hold the stream open with nothing to read it. */
      if (req.method !== 'GET') {
        res.writeHead(405, { Allow: 'GET' }).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
      res.write(`retry: 1000\nevent: hello\ndata: ${JSON.stringify({ protocol: PROTOCOL, seq, id: state.id, version: state.version, ok: state.ok })}\n\n`);
      clients.add(res);
      page.streams++;
      req.on('close', () => {
        clients.delete(res);
        page.streams--;
        page.last = Date.now();
      });
      return;
    }
    if (p === '/__playac/report') {
      res.writeHead(report(url.searchParams) ? 204 : 400).end();
      return;
    }
    let rel;
    try { rel = decodeURIComponent(p.slice(1)); } catch { rel = ''; }
    const body = Object.prototype.hasOwnProperty.call(state.entries, rel) ? state.entries[rel] : null;
    if (!body) {
      if (!missing.has(rel)) {
        missing.add(rel);
        log(`not in the mod: ${plain(rel, 300)}`);
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not in the mod');
      return;
    }
    const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase();
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'X-Playac-Sha256': state.snap.get(rel) || '' }).end(Buffer.from(body));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port ?? DEFAULT_PORT, '127.0.0.1', resolve);
  });
  const timer = setInterval(tick, pollMs);
  const ping = setInterval(() => { for (const r of clients) r.write(': ping\n\n'); }, 15000);
  const presence = setInterval(sweep, Math.max(50, Math.min(1000, graceMs / 2)));
  const port = server.address().port;
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    state: () => state,
    tick,
    close: () => new Promise((resolve) => {
      clearInterval(timer);
      clearInterval(ping);
      clearInterval(presence);
      for (const r of clients) r.end();
      clients.clear();
      server.close(() => resolve());
      server.closeAllConnections?.();
    }),
  };
}

/* startDev on opts.port, or when it is taken the next port up, at most tries
 * ports in all. The error of the last try names its port (e.port). */
export async function startDevFree(dir, opts = {}, tries = 20) {
  const first = opts.port ?? DEFAULT_PORT;
  for (let p = first; ; p++) {
    try {
      return await startDev(dir, { ...opts, port: p });
    } catch (e) {
      e.port = p;
      if (e.code !== 'EADDRINUSE' || p >= first + tries - 1 || p >= 65535 || first === 0) throw e;
    }
  }
}
