// FinPlay: financial games for Mutual Fund Distributors - organised by The Excelist
// Two games: the Financial Crossword and the Financial Word Search.
// Server: runs on Vercel (api/index.js, Turso database) or as a Cloudflare Worker (D1 database).
//   /            player portal          /admin        admin portal
//   /api/...     player API             /api/admin/.. admin API (password protected)
import { generate, encode, decode, finish, letterGrid } from './crossword.js';
import { generateWS, encodeWS, decodeWS, wsMark, WS_SIZE } from './wordsearch.js';
import { generateSC, encodeSC, decodeSC, scForPlayer, scoreSC, isSC, generateSP, encodeSP, decodeSP, spForPlayer, scoreSP, isSP, spClean, spRight, spReveal, SP_COUNT } from './newgames.js';
import { WORDS, POOL, PLAYER_HTML, ADMIN_HTML, ICON_PNG, ASSET_LINKS, SPOT } from './generated.js';

// The four games. total = the best possible score.
const GAMES = { crossword: { name: 'Crossword', total: 20 }, wordsearch: { name: 'Word Search', total: 15 },
  scramble: { name: 'Word Scramble', total: 10 }, spot: { name: 'Spot the Violation', total: 8 } };
const gameOf = g => (GAMES[g] ? g : 'crossword');

// AMFI's distributor search: ...?strOpt=ALL&search=[ARN]&page=1&pageSize=10
const AMFI_URL = 'https://www.amfiindia.com/api/distributor-agent?strOpt=ALL&search=';
const AMFI_PAGE = '&page=1&pageSize=10';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'content-type,authorization',
  'access-control-max-age': '86400',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const html = body => new Response(body, {
  headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' },
});
// the site icon (browser tab, bookmarks, phone home screen)
const ICON_PATHS = ['/favicon.ico', '/favicon.png', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png'];
const icon = () => new Response(Uint8Array.from(atob(ICON_PNG), c => c.charCodeAt(0)), {
  headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' },
});
const fail = (code, message, status = 400) => json({ ok: false, code, message }, status);
const nowIso = () => new Date().toISOString();
const flag = (env, name, dflt) => String(env[name] ?? dflt) === '1';
const cleanArn = v => String(v ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method === 'GET' && path === '/') return html(PLAYER_HTML);
      if (request.method === 'GET' && path === '/admin') return html(ADMIN_HTML);
      if (request.method === 'GET' && ICON_PATHS.includes(path)) return icon();
      // tells Android that the FinPlay app (android/ folder) belongs to this site, so it opens full screen
      if (request.method === 'GET' && path === '/.well-known/assetlinks.json') return new Response(ASSET_LINKS, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } });
      if (!path.startsWith('/api/')) return new Response('Not found', { status: 404 });
      if (!env.DB) {
        if (path.startsWith('/api/admin/')) return fail('SETUP', NO_STORE, 500);
        if (request.method !== 'POST') return fail('METHOD', 'Use POST.', 405);
        return await playOnlyApi(env, path, await request.json().catch(() => ({})));
      }
      if (!(env.SECRET || env.ADMIN_PASSWORD || env.TURSO_AUTH_TOKEN)) return fail('SETUP', 'FinPlay setup is not finished: add the SECRET setting (see README).', 500);

      if (path.startsWith('/api/admin/')) return await adminApi(request, env, url, path.slice(11));
      if (request.method !== 'POST') return fail('METHOD', 'Use POST.', 405);
      const body = await request.json().catch(() => ({}));
      if (path === '/api/lookup') return await apiLookup(env, body);
      if (path === '/api/manual') return await apiManual(env, body);
      if (path === '/api/start') return await apiStart(env, body);
      if (path === '/api/history') return await apiHistory(env, body);
      if (path === '/api/review') return await apiReview(env, body);
      if (path === '/api/submit') return await apiSubmit(env, body);
      if (path === '/api/spot') return await apiSpot(env, body);
      return fail('NOT_FOUND', 'Unknown request.', 404);
    } catch (err) {
      console.error(err && err.stack || err);
      return fail('SERVER', 'Something went wrong. Please try again.', 500);
    }
  },
};

/* ------------------------------------------------------------------ helpers */

async function hmac(env, text) {
  const secret = env.SECRET || env.ADMIN_PASSWORD || env.TURSO_AUTH_TOKEN || 'finplay-play-only';
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const attemptToken = async (env, id, arn) => (await hmac(env, `attempt.${id}.${arn}`)).slice(0, 32);

// Given to the player once ARN + email ID have been matched with AMFI data; needed to play or see history.
async function sessionToken(env, arn) {
  const exp = Date.now() + 24 * 3600 * 1000;
  return `${exp}.${(await hmac(env, `session.${arn}.${exp}`)).slice(0, 32)}`;
}
async function hasSession(env, arn, token) {
  const [exp, sig] = String(token || '').split('.');
  if (!arn || !exp || !sig || !(Number(exp) > Date.now())) return false;
  return sig === (await hmac(env, `session.${arn}.${exp}`)).slice(0, 32);
}
const sameEmail = (a, b) => !!a && String(a).trim().toLowerCase() === String(b || '').trim().toLowerCase();
const validEmail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

// The player's own past games, newest first.
async function gamesOf(env, arn) {
  const r = await env.DB.prepare(
    `SELECT id, game, started_at, status, correct_words, total_words, time_sec FROM attempts WHERE arn = ? ORDER BY id DESC LIMIT 1000`
  ).bind(arn).all();
  return (r.results || []).map(a => ({ id: a.id, game: a.game, at: a.started_at, submitted: a.status === 'submitted',
    correct: a.correct_words, total: a.total_words, timeSec: a.time_sec }));
}
async function loginBody(env, row) {
  return { ok: true, d: publicProfile(env, row), session: await sessionToken(env, row.arn), games: await gamesOf(env, row.arn) };
}

function maskMobile(m) {
  m = String(m || '').replace(/\D/g, '');
  return m.length >= 6 ? 'X'.repeat(m.length - 4) + m.slice(-4) : m ? 'XXXX' : '';
}
function maskEmail(e) {
  e = String(e || '').trim();
  const at = e.indexOf('@');
  if (at < 1) return e ? '***' : '';
  return e.slice(0, Math.min(2, at)) + '***' + e.slice(at);
}
function publicProfile(env, row) {
  const mask = flag(env, 'MASK_CONTACT', '1');
  const till = row.valid_till ? row.valid_till.slice(0, 10) : '';
  return {
    arn: row.arn, name: row.name || '', city: row.city || '',
    mobile: mask ? maskMobile(row.mobile) : (row.mobile || ''),
    email: mask ? maskEmail(row.email) : (row.email || ''),
    validTill: till, expired: !!till && till < nowIso().slice(0, 10),
    verified: row.source === 'amfi',
    plays: row.plays || 0, bestCorrect: row.best_correct || 0, bestTime: row.best_time,
    wsPlays: row.ws_plays || 0, wsBest: row.ws_best || 0, wsTime: row.ws_time,
  };
}

// One search on AMFI's link. Returns the list of matches, or throws if AMFI does not answer properly.
// AMFI refuses requests for a while when too many arrive together (HTTP 429): one more try after a pause.
async function amfiSearch(text) {
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(AMFI_URL + encodeURIComponent(text) + AMFI_PAGE, {
        signal: ctl.signal,
        headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (FinPlay; The Excelist)' },
      });
      if (res.status === 429 && attempt === 0) { await new Promise(r => setTimeout(r, 1500)); continue; }
      if (!res.ok) throw new Error('AMFI HTTP ' + res.status);
      const data = await res.json();
      if (!data || !Array.isArray(data.data)) throw new Error('AMFI unexpected reply');
      return data.data;
    } finally {
      clearTimeout(timer);
    }
  }
}

// Asks AMFI for one ARN, from ARN-1 upwards. Returns the record, null (ARN not found) or throws (AMFI not reachable).
// AMFI writes small ARN numbers in two ways: as they are ("10", "99", "100") or filled to four digits
// with zeros ("0005", "0123", "0500"), so both spellings are searched. A search for one single digit is
// refused by AMFI, so ARN-1 to ARN-9 are searched in the four-digit spelling only. The exact match comes first.
async function amfiLookup(digits) {
  const spellings = digits.length >= 4 ? [digits] : digits.length >= 2 ? [digits, digits.padStart(4, '0')] : [digits.padStart(4, '0')];
  let problem = null;
  for (const text of spellings) {
    try {
      const list = await amfiSearch(text);
      const hit = list.find(r => cleanArn(r.ARN) === digits);
      if (hit) return hit;
    } catch (err) { problem = err; }
  }
  // "not found" is said only when AMFI answered every spelling; if any search failed, AMFI may simply be busy
  if (problem) throw problem;
  return null;
}

// The fields FinPlay keeps from an AMFI record.
function amfiRow(digits, rec) {
  return {
    arn: digits, source: 'amfi',
    name: String(rec.ARNHolderName || '').replace(/\s+/g, ' ').trim(), email: String(rec.Email || '').trim(),
    mobile: String(rec.TelephoneNumber_O || '').trim(), mobile_alt: String(rec.TelephoneNumber_R || '').trim(),
    city: String(rec.City || '').trim(), pin: String(rec.Pin || '').trim(), address: String(rec.Address || '').replace(/["\s]+/g, ' ').trim(),
    valid_from: rec.ARNValidFrom || null, valid_till: rec.ARNValidTill || null, kyd: String(rec.KYDCompliant || '').trim(),
  };
}

async function resolveDistributor(env, digits, force) {
  const row = await env.DB.prepare('SELECT * FROM distributors WHERE arn = ?').bind(digits).first();
  const cacheDays = parseInt(env.AMFI_CACHE_DAYS || '30', 10);
  if (!force && row && row.source === 'amfi' && row.fetched_at && Date.now() - Date.parse(row.fetched_at) < cacheDays * 864e5) return { row };

  let rec, down = false;
  try { rec = await amfiLookup(digits); } catch (e) { down = true; console.error('AMFI lookup failed:', e && e.message); }
  if (rec) {
    const now = nowIso();
    const r = amfiRow(digits, rec);
    const v = [r.name, r.email, r.mobile, r.mobile_alt, r.city, r.pin, r.address, r.valid_from, r.valid_till, r.kyd];
    await env.DB.prepare(
      `INSERT INTO distributors (arn, name, email, mobile, mobile_alt, city, pin, address, valid_from, valid_till, kyd, source, fetched_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 'amfi', ?12)
       ON CONFLICT(arn) DO UPDATE SET name=?2, email=?3, mobile=?4, mobile_alt=?5, city=?6, pin=?7, address=?8,
         valid_from=?9, valid_till=?10, kyd=?11, source='amfi', fetched_at=?12`
    ).bind(digits, ...v, now).run();
    return { row: await env.DB.prepare('SELECT * FROM distributors WHERE arn = ?').bind(digits).first() };
  }
  if (row) return { row };               // keep what we already have
  return { code: down ? 'AMFI_DOWN' : 'NOT_FOUND' };
}

/* --------------------------------------------------------------- player API */

async function apiLookup(env, body) {
  const digits = cleanArn(body.arn);
  const email = String(body.email || '').trim().slice(0, 120);
  if (!digits) return fail('BAD_ARN', 'Please enter your ARN number (digits only).');
  if (!validEmail(email)) return fail('BAD_EMAIL', 'Please enter the email ID registered with your ARN.');
  let r = await resolveDistributor(env, digits);
  if (r.code === 'NOT_FOUND') return fail('NOT_FOUND', `ARN-${digits} was not found in AMFI records. Please check the number.`, 404);
  if (r.code === 'AMFI_DOWN') {
    return json({ ok: false, code: 'AMFI_DOWN', manual: flag(env, 'ALLOW_MANUAL', '0'),
      message: 'AMFI records could not be reached right now. Please try again in a minute.' }, 503);
  }
  // The email ID typed must be the one in AMFI data. If our saved copy is older than
  // 10 minutes, AMFI is asked once more in case the distributor updated it recently.
  if (!sameEmail(r.row.email, email) && r.row.source === 'amfi' && Date.now() - Date.parse(r.row.fetched_at || 0) > 600000) {
    const again = await resolveDistributor(env, digits, true);
    if (again.row) r = again;
  }
  if (!String(r.row.email || '').trim()) {
    return fail('NO_EMAIL', `AMFI records have no email ID for ARN-${digits}, so it cannot be verified. Please contact the organiser.`, 403);
  }
  if (!sameEmail(r.row.email, email)) {
    return fail('EMAIL', `This email ID does not match AMFI records for ARN-${digits}. Please enter the email ID registered with your ARN.`, 403);
  }
  return json(await loginBody(env, r.row));
}

// Used only when AMFI cannot be reached: the distributor types name, mobile and email.
async function apiManual(env, body) {
  if (!flag(env, 'ALLOW_MANUAL', '0')) return fail('DISABLED', 'Manual entry is switched off.', 403);
  const digits = cleanArn(body.arn);
  const name = String(body.name || '').trim().slice(0, 120);
  const mobile = String(body.mobile || '').replace(/\D/g, '').slice(-10);
  const email = String(body.email || '').trim().slice(0, 120);
  if (!digits) return fail('BAD_ARN', 'Please enter your ARN number.');
  if (name.length < 3) return fail('BAD_NAME', 'Please enter your name as per ARN.');
  if (mobile.length !== 10) return fail('BAD_MOBILE', 'Please enter a 10-digit mobile number.');
  if (!validEmail(email)) return fail('BAD_EMAIL', 'Please enter a valid email address.');

  const r = await resolveDistributor(env, digits);   // AMFI gets one more chance first
  if (r.row) {
    if (!sameEmail(r.row.email, email)) return fail('EMAIL', `This email ID does not match the records for ARN-${digits}.`, 403);
    return json(await loginBody(env, r.row));
  }
  if (r.code === 'NOT_FOUND') return fail('NOT_FOUND', `ARN-${digits} was not found in AMFI records.`, 404);
  await env.DB.prepare(
    `INSERT INTO distributors (arn, name, email, mobile, source, fetched_at) VALUES (?, ?, ?, ?, 'manual', ?)
     ON CONFLICT(arn) DO NOTHING`
  ).bind(digits, name, email, mobile, nowIso()).run();
  const row = await env.DB.prepare('SELECT * FROM distributors WHERE arn = ?').bind(digits).first();
  if (!sameEmail(row.email, email)) return fail('EMAIL', `This email ID does not match the records for ARN-${digits}.`, 403);
  return json(await loginBody(env, row));
}

function puzzleForPlayer(layoutStr) {
  const p = finish(WORDS, decode(layoutStr));
  return {
    rows: p.rows, cols: p.cols,
    entries: p.entries.map(e => ({ n: e.n, d: e.d, r: e.r, c: e.c, len: e.len, clue: WORDS[e.w][1] })),
  };
}

async function apiStart(env, body) {
  const digits = cleanArn(body.arn);
  if (!(await hasSession(env, digits, body.session))) return fail('LOGIN', 'Please log in again with your ARN and email ID.', 401);
  const row = await env.DB.prepare('SELECT arn FROM distributors WHERE arn = ?').bind(digits).first();
  if (!row) return fail('LOGIN', 'Please log in again with your ARN and email ID.', 401);

  const game = gameOf(body.game);
  const wordGame = game === 'crossword' || game === 'wordsearch';

  // A brand-new puzzle on every start. Words (or posts) from the player's last two games are used last.
  const recent = wordGame
    ? await env.DB.prepare(`SELECT layout FROM attempts WHERE arn = ? AND game IN ('crossword', 'wordsearch') ORDER BY id DESC LIMIT 2`).bind(digits).all()
    : await env.DB.prepare('SELECT layout FROM attempts WHERE arn = ? AND game = ? ORDER BY id DESC LIMIT 2').bind(digits, game).all();
  const avoid = new Set();
  for (const a of recent.results || []) {
    if (game === 'spot') { if (isSP(a.layout)) for (const i of decodeSP(a.layout).items) avoid.add(i); }
    else if (game === 'scramble') { if (isSC(a.layout)) for (const e of decodeSC(a.layout).entries) avoid.add(e.w); }
    else if (!isSC(a.layout) && !isSP(a.layout)) for (const e of entriesOf(a.layout)) avoid.add(e.w);
  }

  // The database refuses a puzzle that was ever given before (to anyone), so no two games can match.
  for (let attempt = 0; attempt < 4; attempt++) {
    let layoutStr;
    if (game === 'scramble') layoutStr = encodeSC(generateSC(WORDS, avoid));
    else if (game === 'spot') layoutStr = encodeSP(generateSP(SPOT, avoid));
    else if (game === 'wordsearch') {
      const ws = generateWS(WORDS, avoid, 40);
      if (!ws) continue;
      layoutStr = encodeWS(ws);
    } else {
      const fresh = generate(WORDS, avoid, 8);
      layoutStr = fresh ? encode(fresh) : POOL[Math.floor(Math.random() * POOL.length)];
    }
    const now = nowIso();
    let res;
    try {
      res = await env.DB.batch([
        env.DB.prepare(`INSERT INTO attempts (arn, game, layout, started_at, status) VALUES (?, ?, ?, ?, 'open')`).bind(digits, game, layoutStr, now),
        env.DB.prepare('UPDATE distributors SET logins = logins + 1, last_login = ?1, first_login = COALESCE(first_login, ?1) WHERE arn = ?2').bind(now, digits),
      ]);
    } catch (err) {
      if (/UNIQUE/i.test(String(err && err.message))) continue;   // same puzzle already exists: make another
      throw err;
    }
    const id = res[0].meta.last_row_id;
    const token = await attemptToken(env, id, digits);
    return json({ ok: true, attemptId: id, token, game, puzzle: forPlayer(game, layoutStr, token) });
  }
  return fail('BUSY', 'Could not prepare a new puzzle. Please try again.', 503);
}

// The puzzle as it is sent to the player (never with the answers).
function forPlayer(game, layoutStr, token) {
  return game === 'scramble' ? scForPlayer(WORDS, layoutStr, token) : game === 'spot' ? spForPlayer(SPOT, layoutStr)
    : game === 'wordsearch' ? wordSearchForPlayer(layoutStr, token) : puzzleForPlayer(layoutStr);
}
// Scores any game from what the player sent (or what is stored).
function scoreOf(game, layoutStr, answers) {
  return game === 'scramble' ? scoreSC(WORDS, layoutStr, answers) : game === 'spot' ? scoreSP(SPOT, layoutStr, answers)
    : game === 'wordsearch' ? scoreWS(layoutStr, answers) : score(layoutStr, answers);
}
// Tidies what the player sent, per game, before it is scored and stored.
function cleanAnswers(game, body) {
  if (game === 'scramble') return (Array.isArray(body.answers) ? body.answers : []).slice(0, 12).map(x => String(x == null ? '' : x).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 20));
  if (game === 'spot') return (Array.isArray(body.answers) ? body.answers : []).slice(0, SP_COUNT).map(spClean);
  if (game === 'wordsearch') return (Array.isArray(body.found) ? body.found : []).slice(0, 80).map(f => ({ r: Number(f && f.r) | 0, c: Number(f && f.c) | 0, d: f && f.d === 'D' ? 'D' : 'A', len: Number(f && f.len) | 0 }));
  return Array.isArray(body.fills) ? body.fills.slice(0, 40).map(x => String(x).slice(0, 40)) : [];
}

// Spot the Violation: one post is answered at a time. The first answer to a post is final; it is
// stored at once, and only then is the right answer shown, so the score cannot be improved afterwards.
async function apiSpot(env, body) {
  const id = parseInt(body.attemptId, 10), i = Number(body.i) | 0, ans = spClean(body.a);
  const a = id ? await env.DB.prepare('SELECT * FROM attempts WHERE id = ?').bind(id).first() : null;
  if (!a || a.game !== 'spot' || body.token !== await attemptToken(env, a.id, a.arn)) return fail('BAD', 'This game could not be verified. Please start a new one.', 403);
  const items = decodeSP(a.layout).items;
  if (i < 0 || i >= items.length || !ans) return fail('BAD', 'That answer could not be read. Please try again.');
  const saved = JSON.parse(a.answers || '[]');
  while (saved.length < items.length) saved.push(null);
  if (!saved[i] && a.status === 'open') {
    saved[i] = ans;
    await env.DB.prepare(`UPDATE attempts SET answers = ? WHERE id = ? AND status = 'open'`).bind(JSON.stringify(saved), id).run();
  }
  if (!saved[i]) return fail('BAD', 'This game is already finished.', 409);
  return json({ ok: true, i, right: spRight(SPOT, items[i], saved[i]), yours: saved[i], reveal: spReveal(SPOT, items[i]) });
}

const entriesOf = layout => (String(layout).includes('|') ? decodeWS(layout) : decode(layout)).entries;

// Word search as sent to the player: the letter grid, the 15 clues and a fingerprint per hidden word.
function wordSearchForPlayer(layoutStr, token) {
  const p = decodeWS(layoutStr);
  return { rows: WS_SIZE, cols: WS_SIZE, grid: p.grid,
    clues: p.entries.map((e, i) => ({ n: i + 1, clue: WORDS[e.w][1], len: WORDS[e.w][0].length,
      mark: wsMark(token, e.r, e.c, e.d, WORDS[e.w][0].length) })) };
}

// Checks which hidden words the player really found. found = [{r, c, d, len}, ...]
function scoreWS(layoutStr, found) {
  const p = decodeWS(layoutStr);
  const list = Array.isArray(found) ? found : [];
  const entries = p.entries.map((e, i) => {
    const word = WORDS[e.w][0];
    const ok = list.some(f => f && f.r === e.r && f.c === e.c && f.d === e.d && f.len === word.length);
    return { n: i + 1, d: e.d, r: e.r, c: e.c, len: word.length, ok, answer: word, clue: WORDS[e.w][1], typed: ok ? word : '' };
  });
  return { entries, grid: p.grid, correctWords: entries.filter(e => e.ok).length, totalWords: entries.length,
    correctCells: null, filledCells: null, totalCells: null };
}

// Compares the player's grid with the solution.
function score(layoutStr, fills) {
  const p = finish(WORDS, decode(layoutStr));
  const sol = letterGrid(WORDS, p);
  const got = (r, c) => {
    const ch = String((fills && fills[r]) || '').charAt(c).toUpperCase();
    return ch >= 'A' && ch <= 'Z' ? ch : '';
  };
  let totalCells = 0, filledCells = 0, correctCells = 0;
  const marks = [];
  for (let r = 0; r < p.rows; r++) {
    let line = '';
    for (let c = 0; c < p.cols; c++) {
      if (!sol[r][c]) { line += '.'; continue; }
      totalCells++;
      const g = got(r, c);
      if (g) filledCells++;
      if (g === sol[r][c]) { correctCells++; line += '1'; } else line += '0';
    }
    marks.push(line);
  }
  const entries = p.entries.map(e => {
    const word = WORDS[e.w][0];
    let typed = '';
    for (let i = 0; i < word.length; i++) typed += got(e.r + (e.d === 'D' ? i : 0), e.c + (e.d === 'A' ? i : 0)) || '-';
    return { n: e.n, d: e.d, ok: typed === word, typed, answer: word, clue: WORDS[e.w][1] };
  });
  return { rows: p.rows, cols: p.cols, totalCells, filledCells, correctCells, marks, entries,
    correctWords: entries.filter(e => e.ok).length, totalWords: entries.length };
}

async function apiSubmit(env, body) {
  const id = parseInt(body.attemptId, 10);
  if (!id) return fail('BAD', 'Missing attempt.');
  const a = await env.DB.prepare('SELECT * FROM attempts WHERE id = ?').bind(id).first();
  if (!a || body.token !== await attemptToken(env, a.id, a.arn)) return fail('BAD', 'This crossword could not be verified. Please start a new one.', 403);

  const ws = a.game === 'wordsearch', old = ws || a.game === 'crossword';
  let fills, timeSec, submittedAt;
  if (a.status === 'open') {
    // Spot the Violation is scored from the answers stored one by one, never from what is sent now
    fills = a.game === 'spot' ? JSON.parse(a.answers || '[]') : cleanAnswers(a.game, body);
    submittedAt = nowIso();
    timeSec = Math.max(1, Math.round((Date.parse(submittedAt) - Date.parse(a.started_at)) / 1000));
  } else {                                   // already submitted: show the saved result again
    fills = JSON.parse(a.answers || '[]'); timeSec = a.time_sec; submittedAt = a.submitted_at;
  }
  const s = scoreOf(a.game, a.layout, fills);

  if (a.status === 'open' && !old) {
    // the two newer games keep their best scores in the games table itself
    await env.DB.prepare(
      `UPDATE attempts SET status='submitted', submitted_at=?, time_sec=?, correct_words=?, total_words=?, answers=? WHERE id=? AND status='open'`
    ).bind(submittedAt, timeSec, s.correctWords, s.totalWords, JSON.stringify(fills), id).run();
  } else if (a.status === 'open') {
    // each game keeps its own best score per distributor
    const k = ws ? { plays: 'ws_plays', best: 'ws_best', time: 'ws_time', at: 'ws_at' } : { plays: 'plays', best: 'best_correct', time: 'best_time', at: 'best_at' };
    const better = `(?1 > ${k.best} OR (?1 = ${k.best} AND (${k.time} IS NULL OR ?2 < ${k.time})))`;
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE attempts SET status='submitted', submitted_at=?, time_sec=?, correct_words=?, total_words=?,
           correct_cells=?, filled_cells=?, total_cells=?, answers=? WHERE id=? AND status='open'`
      ).bind(submittedAt, timeSec, s.correctWords, s.totalWords, s.correctCells, s.filledCells, s.totalCells, JSON.stringify(fills), id),
      env.DB.prepare(
        `UPDATE distributors SET ${k.plays} = ${k.plays} + 1,
           ${k.time} = CASE WHEN ${better} THEN ?2 ELSE ${k.time} END,
           ${k.at} = CASE WHEN ${better} THEN ?3 ELSE ${k.at} END,
           ${k.best} = MAX(${k.best}, ?1)
         WHERE arn = ?4`
      ).bind(s.correctWords, timeSec, submittedAt, a.arn),
    ]);
  }
  return json(await resultBody(env, a, timeSec, s));
}

// What the player sees after submitting (and when reopening an old game from history).
async function resultBody(env, a, timeSec, s) {
  const d = env.DB ? (await env.DB.prepare('SELECT plays, best_correct, best_time, ws_plays, ws_best, ws_time FROM distributors WHERE arn = ?').bind(a.arn).first() || {}) : {};
  const reveal = flag(env, 'REVEAL_ANSWERS', '1');
  if (a.game === 'scramble' || a.game === 'spot') {
    // best score for these games comes straight from the player's submitted games
    const b = env.DB ? await env.DB.prepare(
      `SELECT correct_words, time_sec, COUNT(*) OVER () AS plays FROM attempts WHERE arn = ? AND game = ? AND status = 'submitted'
       ORDER BY correct_words DESC, time_sec ASC LIMIT 1`).bind(a.arn, a.game).first() : null;
    return {
      ok: true, game: a.game, timeSec, correctWords: s.correctWords, totalWords: s.totalWords,
      entries: a.game === 'spot'
        ? s.entries.map(e => ({ n: e.n, ok: e.ok, clue: e.clue, answer: e.answer, typed: e.typed, ref: e.ref, why: e.why }))
        : s.entries.map(e => ({ n: e.n, ok: e.ok, clue: e.clue, len: e.len, typed: e.ok ? undefined : e.typed, answer: reveal || e.ok ? e.answer : undefined })),
      plays: (b && b.plays) || 1, bestCorrect: b ? b.correct_words : s.correctWords, bestTime: b ? b.time_sec : timeSec,
    };
  }
  if (a.game === 'wordsearch') {
    return {
      ok: true, game: 'wordsearch', timeSec, correctWords: s.correctWords, totalWords: s.totalWords,
      entries: s.entries.map(e => (reveal || e.ok
        ? { n: e.n, ok: e.ok, clue: e.clue, len: e.len, answer: e.answer, r: e.r, c: e.c, d: e.d }
        : { n: e.n, ok: e.ok, clue: e.clue, len: e.len })),
      plays: d.ws_plays || 1, bestCorrect: d.ws_best || s.correctWords, bestTime: d.ws_time || timeSec,
    };
  }
  return {
    ok: true, game: 'crossword', timeSec, correctWords: s.correctWords, totalWords: s.totalWords,
    correctCells: s.correctCells, filledCells: s.filledCells, totalCells: s.totalCells, marks: s.marks,
    entries: s.entries.map(e => ({ n: e.n, d: e.d, ok: e.ok, clue: e.clue, typed: e.ok ? undefined : e.typed,
      answer: reveal || e.ok ? e.answer : undefined })),
    plays: d.plays || 1, bestCorrect: d.plays ? d.best_correct : s.correctWords, bestTime: d.plays ? d.best_time : timeSec,
  };
}

/* ------------------------------------------------- play-only mode (no database added yet) */
// AMFI login and both games work; nothing is saved, so there is no history, leaderboard or admin data.

const NO_STORE = 'FinPlay\'s own database has not been added yet, so games are not being saved and the admin portal has nothing to show. The AMFI check is working. Organiser: see README, Option A, step 1.';
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/'))));

async function playOnlyApi(env, path, body) {
  const digits = cleanArn(body.arn);
  const relogin = () => fail('LOGIN', 'Please log in again with your ARN and email ID.', 401);

  if (path === '/api/lookup') {
    const email = String(body.email || '').trim().slice(0, 120);
    if (!digits) return fail('BAD_ARN', 'Please enter your ARN number (digits only).');
    if (!validEmail(email)) return fail('BAD_EMAIL', 'Please enter the email ID registered with your ARN.');
    let rec;
    try { rec = await amfiLookup(digits); } catch (e) {
      console.error('AMFI lookup failed:', e && e.message);
      return json({ ok: false, code: 'AMFI_DOWN', manual: false, message: 'AMFI records could not be reached right now. Please try again in a minute.' }, 503);
    }
    if (!rec) return fail('NOT_FOUND', `ARN-${digits} was not found in AMFI records. Please check the number.`, 404);
    const row = amfiRow(digits, rec);
    if (!row.email) return fail('NO_EMAIL', `AMFI records have no email ID for ARN-${digits}, so it cannot be verified. Please contact the organiser.`, 403);
    if (!sameEmail(row.email, email)) return fail('EMAIL', `This email ID does not match AMFI records for ARN-${digits}. Please enter the email ID registered with your ARN.`, 403);
    return json({ ok: true, d: publicProfile(env, row), session: await sessionToken(env, digits), games: [], saving: false });
  }

  if (path === '/api/history') {
    if (!(await hasSession(env, digits, body.session))) return relogin();
    let row = { arn: digits, source: 'amfi' };
    try { const rec = await amfiLookup(digits); if (rec) row = amfiRow(digits, rec); } catch (e) { /* show the dashboard anyway */ }
    return json({ ok: true, d: publicProfile(env, row), games: [], saving: false });
  }

  if (path === '/api/start') {
    if (!(await hasSession(env, digits, body.session))) return relogin();
    const game = gameOf(body.game);
    let layoutStr;
    if (game === 'scramble') layoutStr = encodeSC(generateSC(WORDS, null));
    else if (game === 'spot') layoutStr = encodeSP(generateSP(SPOT, null));
    else if (game === 'wordsearch') {
      const ws = generateWS(WORDS, null, 60);
      if (!ws) return fail('BUSY', 'Could not prepare a new puzzle. Please try again.', 503);
      layoutStr = encodeWS(ws);
    } else {
      const fresh = generate(WORDS, null, 8);
      layoutStr = fresh ? encode(fresh) : POOL[Math.floor(Math.random() * POOL.length)];
    }
    // nothing is stored, so the puzzle and its start time travel inside a sealed token
    const pack = b64(JSON.stringify({ a: digits, g: game, l: layoutStr, t: Date.now() }));
    const token = pack + '.' + (await hmac(env, 'play.' + pack)).slice(0, 32);
    return json({ ok: true, attemptId: 0, token, game, saving: false, puzzle: forPlayer(game, layoutStr, token) });
  }

  if (path === '/api/spot') {     // nothing is stored here, so the answer is only checked
    const [pack, sig] = String(body.token || '').split('.');
    if (!pack || !sig || sig !== (await hmac(env, 'play.' + pack)).slice(0, 32)) return fail('BAD', 'This game could not be verified. Please start a new one.', 403);
    let p; try { p = JSON.parse(unb64(pack)); } catch (e) { return fail('BAD', 'This game could not be verified. Please start a new one.', 403); }
    const items = p.g === 'spot' ? decodeSP(p.l).items : [], i = Number(body.i) | 0, ans = spClean(body.a);
    if (i < 0 || i >= items.length || !ans) return fail('BAD', 'That answer could not be read. Please try again.');
    return json({ ok: true, i, right: spRight(SPOT, items[i], ans), yours: ans, reveal: spReveal(SPOT, items[i]) });
  }

  if (path === '/api/submit') {
    const [pack, sig] = String(body.token || '').split('.');
    if (!pack || !sig || sig !== (await hmac(env, 'play.' + pack)).slice(0, 32)) return fail('BAD', 'This game could not be verified. Please start a new one.', 403);
    let p; try { p = JSON.parse(unb64(pack)); } catch (e) { return fail('BAD', 'This game could not be verified. Please start a new one.', 403); }
    const g = gameOf(p.g), answers = cleanAnswers(g, body);
    const timeSec = Math.max(1, Math.round((Date.now() - Number(p.t)) / 1000));
    const out = await resultBody(env, { arn: p.a, game: g }, timeSec, scoreOf(g, p.l, answers));
    return json({ ...out, saving: false });
  }

  if (path === '/api/review' || path === '/api/manual') return fail('SETUP', NO_STORE, 500);
  return fail('NOT_FOUND', 'Unknown request.', 404);
}

// The player's dashboard: profile and past games.
async function apiHistory(env, body) {
  const digits = cleanArn(body.arn);
  if (!(await hasSession(env, digits, body.session))) return fail('LOGIN', 'Please log in again with your ARN and email ID.', 401);
  const row = await env.DB.prepare('SELECT * FROM distributors WHERE arn = ?').bind(digits).first();
  if (!row) return fail('LOGIN', 'Please log in again with your ARN and email ID.', 401);
  return json({ ok: true, d: publicProfile(env, row), games: await gamesOf(env, digits) });
}

// Reopens one of the player's own submitted games with the result and the right answers.
async function apiReview(env, body) {
  const digits = cleanArn(body.arn);
  if (!(await hasSession(env, digits, body.session))) return fail('LOGIN', 'Please log in again with your ARN and email ID.', 401);
  const a = await env.DB.prepare('SELECT * FROM attempts WHERE id = ? AND arn = ?').bind(parseInt(body.attemptId, 10) || 0, digits).first();
  if (!a || a.status !== 'submitted') return fail('NOT_FOUND', 'This game is not available.', 404);
  const fills = JSON.parse(a.answers || '[]');
  if (a.game === 'scramble' || a.game === 'spot') {
    const out = await resultBody(env, a, a.time_sec, scoreOf(a.game, a.layout, fills));
    return json({ ...out, playedAt: a.started_at });
  }
  if (a.game === 'wordsearch') {
    const out = await resultBody(env, a, a.time_sec, scoreWS(a.layout, fills));
    return json({ ...out, puzzle: wordSearchForPlayer(a.layout, ''), playedAt: a.started_at });
  }
  const out = await resultBody(env, a, a.time_sec, score(a.layout, fills));
  return json({ ...out, puzzle: puzzleForPlayer(a.layout), fills, playedAt: a.started_at });
}

/* ---------------------------------------------------------------- admin API */

async function adminToken(env) {
  const exp = Date.now() + 12 * 3600 * 1000;
  return `${exp}.${(await hmac(env, 'admin.' + exp)).slice(0, 40)}`;
}
async function isAdmin(env, request) {
  const t = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const [exp, sig] = t.split('.');
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  return sig === (await hmac(env, 'admin.' + exp)).slice(0, 40);
}
// Day boundaries in Indian Standard Time, returned as UTC timestamps.
function istDay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
  const start = Date.parse(date + 'T00:00:00+05:30');
  return [new Date(start).toISOString(), new Date(start + 864e5).toISOString()];
}
const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

async function adminApi(request, env, url, action) {
  if (action === 'login') {
    if (request.method !== 'POST') return fail('METHOD', 'Use POST.', 405);
    if (!env.ADMIN_PASSWORD) return fail('SETUP', 'Admin password is not set. Add the ADMIN_PASSWORD secret.', 500);
    const body = await request.json().catch(() => ({}));
    const ok = (await hmac(env, 'pw.' + String(body.password || ''))) === (await hmac(env, 'pw.' + env.ADMIN_PASSWORD));
    if (!ok) { await new Promise(r => setTimeout(r, 600)); return fail('LOGIN', 'Wrong password.', 401); }
    return json({ ok: true, token: await adminToken(env) });
  }
  if (!(await isAdmin(env, request))) return fail('LOGIN', 'Please log in again.', 401);

  const q = (url.searchParams.get('q') || '').trim().slice(0, 60);
  const like = '%' + q.replace(/[%_]/g, '') + '%';
  const date = url.searchParams.get('date') || '';
  const day = istDay(date);
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
  const size = Math.min(20000, Math.max(1, parseInt(url.searchParams.get('size') || '50', 10)));
  const off = (page - 1) * size;
  const csv = url.searchParams.get('format') === 'csv';
  const DB = env.DB;
  const gameParam = url.searchParams.get('game') || '';
  const game = GAMES[gameParam] ? gameParam : '';
  const gameName = g => (GAMES[g] || GAMES.crossword).name;

  if (action === 'overview') {
    const t = istDay(todayIst());
    const perGame = `game, COUNT(*) AS started, COALESCE(SUM(status = 'submitted'), 0) AS submitted,
        ROUND(AVG(CASE WHEN status = 'submitted' THEN correct_words END), 1) AS avg_score,
        COALESCE(SUM(status = 'submitted' AND correct_words = total_words), 0) AS perfect`;
    const [all, total, today, players] = await DB.batch([
      DB.prepare(`SELECT COUNT(*) AS registered, (SELECT COUNT(DISTINCT arn) FROM attempts WHERE status = 'submitted') AS played,
                    COALESCE(SUM(rewarded), 0) AS rewarded, COALESCE(SUM(source = 'manual'), 0) AS manual FROM distributors`),
      DB.prepare(`SELECT ${perGame} FROM attempts GROUP BY game`),
      DB.prepare(`SELECT ${perGame} FROM attempts WHERE started_at >= ? AND started_at < ? GROUP BY game`).bind(t[0], t[1]),
      DB.prepare(`SELECT COUNT(DISTINCT arn) AS players FROM attempts WHERE started_at >= ? AND started_at < ?`).bind(t[0], t[1]),
    ]);
    const split = rows => {
      const out = {};
      for (const g of Object.keys(GAMES)) out[g] = { started: 0, submitted: 0, avg_score: null, perfect: 0 };
      for (const r of rows || []) if (out[r.game]) out[r.game] = r;
      return out;
    };
    return json({ ok: true, today: todayIst(), all: all.results[0], total: split(total.results), day: split(today.results), players: players.results[0].players });
  }

  if (action === 'leaderboard' && !game) {
    // Overall leaderboard: each ARN's best game of every kind, added up (out of 53).
    // Ranked on the combined score, then on the combined time of those best games.
    const col = (g, k) => `MAX(CASE WHEN game = '${g}' THEN correct_words END) AS ${k}, MAX(CASE WHEN game = '${g}' THEN time_sec END) AS ${k}_time`;
    const best = `SELECT arn, ${col('crossword', 'cw')}, ${col('wordsearch', 'ws')}, ${col('scramble', 'sc')}, ${col('spot', 'sp')},
           SUM(correct_words) AS correct, SUM(time_sec) AS time_sec, MAX(submitted_at) AS at, SUM(plays) AS plays
         FROM (SELECT arn, game, correct_words, time_sec, submitted_at,
                 ROW_NUMBER() OVER (PARTITION BY arn, game ORDER BY correct_words DESC, time_sec ASC) AS rn,
                 COUNT(*) OVER (PARTITION BY arn, game) AS plays
               FROM attempts WHERE status = 'submitted' AND started_at >= ?1 AND started_at < ?2)
         WHERE rn = 1 GROUP BY arn`;
    const sql = `SELECT * FROM (
        SELECT b.arn, b.cw, b.cw_time, b.ws, b.ws_time, b.sc, b.sc_time, b.sp, b.sp_time, b.correct, b.time_sec, b.at, b.plays,
          d.name, d.city, d.mobile, d.email, d.source, d.rewarded, d.reward_note,
          ROW_NUMBER() OVER (ORDER BY b.correct DESC, b.time_sec ASC, b.at ASC) AS rank
        FROM (${best}) b JOIN distributors d ON d.arn = b.arn)
      WHERE (?3 = '' OR name LIKE ?4 OR arn LIKE ?4 OR city LIKE ?4) ORDER BY rank LIMIT ?5 OFFSET ?6`;
    const b = day || ['', '9999'];
    const rows = (await DB.prepare(sql).bind(b[0], b[1], q, like, size, off).all()).results;
    const all = Object.values(GAMES).reduce((n, g) => n + g.total, 0);
    if (csv) return csvOut('overall-leaderboard' + (day ? '-' + date : ''), ['Rank', 'ARN', 'Name', 'City', 'Mobile', 'Email', 'Crossword best (of 20)', 'Crossword time (sec)', 'Word Search best (of 15)', 'Word Search time (sec)', 'Word Scramble best (of 10)', 'Word Scramble time (sec)', 'Spot the Violation best (of 8)', 'Spot the Violation time (sec)', `Total (of ${all})`, 'Total time (sec)', 'Games played', 'Last best at (IST)', 'ARN source', 'Rewarded', 'Reward note'],
      rows.map(r => [r.rank, 'ARN-' + r.arn, r.name, r.city, r.mobile, r.email, r.cw, r.cw_time, r.ws, r.ws_time, r.sc, r.sc_time, r.sp, r.sp_time, r.correct, r.time_sec, r.plays, ist(r.at), r.source, r.rewarded ? 'Yes' : 'No', r.reward_note]));
    return json({ ok: true, rows, page, size, game: '', total: all });
  }

  if (action === 'leaderboard') {
    // one game only. Best attempt per ARN: most correct words first, then the fastest time
    const lbGame = game;
    const total = GAMES[lbGame].total, fromGames = !!day || lbGame === 'scramble' || lbGame === 'spot';
    const k = lbGame === 'wordsearch' ? { plays: 'ws_plays', best: 'ws_best', time: 'ws_time', at: 'ws_at' } : { plays: 'plays', best: 'best_correct', time: 'best_time', at: 'best_at' };
    const best = fromGames
      ? `SELECT arn, correct_words AS correct, time_sec, submitted_at AS at, plays FROM (
           SELECT arn, correct_words, time_sec, submitted_at,
             ROW_NUMBER() OVER (PARTITION BY arn ORDER BY correct_words DESC, time_sec ASC) AS rn,
             COUNT(*) OVER (PARTITION BY arn) AS plays
           FROM attempts WHERE status = 'submitted' AND game = ?7 AND started_at >= ?1 AND started_at < ?2) WHERE rn = 1`
      : `SELECT arn, ${k.best} AS correct, ${k.time} AS time_sec, ${k.at} AS at, ${k.plays} AS plays FROM distributors WHERE ${k.plays} > 0 AND ?1 = ?1 AND ?2 = ?2 AND ?7 = ?7`;
    const sql = `SELECT * FROM (
        SELECT b.arn, b.correct, b.time_sec, b.at, b.plays, d.name, d.city, d.mobile, d.email, d.source, d.rewarded, d.reward_note,
          ROW_NUMBER() OVER (ORDER BY b.correct DESC, b.time_sec ASC, b.at ASC) AS rank
        FROM (${best}) b JOIN distributors d ON d.arn = b.arn)
      WHERE (?3 = '' OR name LIKE ?4 OR arn LIKE ?4 OR city LIKE ?4) ORDER BY rank LIMIT ?5 OFFSET ?6`;
    const b = day || ['', '9999'];
    const rows = (await DB.prepare(sql).bind(b[0], b[1], q, like, size, off, lbGame).all()).results;
    if (csv) return csvOut(lbGame + '-leaderboard' + (day ? '-' + date : ''), ['Game', 'Rank', 'ARN', 'Name', 'City', 'Mobile', 'Email', `Best score (of ${total})`, 'Time (sec)', 'Games played', 'Achieved at (IST)', 'ARN source', 'Rewarded', 'Reward note'],
      rows.map(r => [gameName(lbGame), r.rank, 'ARN-' + r.arn, r.name, r.city, r.mobile, r.email, r.correct, r.time_sec, r.plays, ist(r.at), r.source, r.rewarded ? 'Yes' : 'No', r.reward_note]));
    return json({ ok: true, rows, page, size, game: lbGame, total });
  }

  if (action === 'attempts') {
    const status = url.searchParams.get('status') || '';
    const b = day || ['', '9999'];
    const rows = (await DB.prepare(
      `SELECT a.id, a.arn, d.name, d.city, d.mobile, d.email, a.started_at, a.submitted_at, a.time_sec, a.correct_words, a.total_words,
         a.correct_cells, a.filled_cells, a.total_cells, a.status, a.game
       FROM attempts a JOIN distributors d ON d.arn = a.arn
       WHERE a.started_at >= ?1 AND a.started_at < ?2 AND (?3 = '' OR a.status = ?3)
         AND (?4 = '' OR d.name LIKE ?5 OR a.arn LIKE ?5 OR d.city LIKE ?5) AND (?8 = '' OR a.game = ?8)
       ORDER BY a.id DESC LIMIT ?6 OFFSET ?7`
    ).bind(b[0], b[1], status, q, like, size, off, game).all()).results;
    if (csv) return csvOut('attempts' + (day ? '-' + date : ''), ['Attempt ID', 'Game', 'ARN', 'Name', 'City', 'Mobile', 'Email', 'Started (IST)', 'Submitted (IST)', 'Status', 'Correct words', 'Total words', 'Correct squares', 'Filled squares', 'Total squares', 'Time (sec)'],
      rows.map(r => [r.id, gameName(r.game), 'ARN-' + r.arn, r.name, r.city, r.mobile, r.email, ist(r.started_at), ist(r.submitted_at), r.status === 'submitted' ? 'Submitted' : 'Not submitted', r.correct_words, r.total_words, r.correct_cells, r.filled_cells, r.total_cells, r.time_sec]));
    return json({ ok: true, rows, page, size });
  }

  if (action === 'attempt') {
    const a = await DB.prepare('SELECT a.*, d.name FROM attempts a JOIN distributors d ON d.arn = a.arn WHERE a.id = ?').bind(parseInt(url.searchParams.get('id') || '0', 10)).first();
    if (!a) return fail('NOT_FOUND', 'Attempt not found.', 404);
    const s = scoreOf(a.game, a.layout, JSON.parse(a.answers || '[]'));
    return json({ ok: true, id: a.id, game: a.game, arn: a.arn, name: a.name, status: a.status, started_at: a.started_at, submitted_at: a.submitted_at,
      time_sec: a.time_sec, correctWords: s.correctWords, totalWords: s.totalWords, correctCells: s.correctCells, totalCells: s.totalCells,
      entries: s.entries.map(e => ({ n: e.n, d: e.d || '', ok: e.ok, typed: e.typed, answer: e.answer, clue: e.clue, ref: e.ref })) });
  }

  if (action === 'players') {
    const b = day || ['', '9999'];
    const rows = (await DB.prepare(
      `SELECT d.arn, d.name, d.city, d.pin, d.mobile, d.mobile_alt, d.email, d.address, d.valid_till, d.kyd, d.source, d.first_login, d.last_login, d.logins, d.plays,
         d.best_correct, d.best_time, d.ws_plays, d.ws_best, d.ws_time, d.rewarded, d.reward_note,
         COALESCE(n.sc_plays, 0) AS sc_plays, n.sc_best, COALESCE(n.sp_plays, 0) AS sp_plays, n.sp_best
       FROM distributors d
       LEFT JOIN (SELECT arn, SUM(game = 'scramble') AS sc_plays, MAX(CASE WHEN game = 'scramble' THEN correct_words END) AS sc_best,
                    SUM(game = 'spot') AS sp_plays, MAX(CASE WHEN game = 'spot' THEN correct_words END) AS sp_best
                  FROM attempts WHERE status = 'submitted' AND game IN ('scramble', 'spot') GROUP BY arn) n ON n.arn = d.arn
       WHERE COALESCE(d.last_login, d.fetched_at) >= ?1 AND COALESCE(d.last_login, d.fetched_at) < ?2
         AND (?3 = '' OR d.name LIKE ?4 OR d.arn LIKE ?4 OR d.city LIKE ?4)
       ORDER BY COALESCE(d.last_login, d.fetched_at) DESC LIMIT ?5 OFFSET ?6`
    ).bind(b[0], b[1], q, like, size, off).all()).results;
    if (csv) return csvOut('distributors' + (day ? '-' + date : ''), ['ARN', 'Name', 'City', 'PIN', 'Mobile', 'Mobile (alt)', 'Email', 'Address', 'ARN valid till', 'KYD', 'ARN source', 'First game (IST)', 'Last game (IST)', 'Games started', 'Crosswords submitted', 'Crossword best (of 20)', 'Crossword best time (sec)', 'Word searches submitted', 'Word search best (of 15)', 'Word search best time (sec)', 'Word scrambles submitted', 'Word scramble best (of 10)', 'Spot the Violation submitted', 'Spot the Violation best (of 8)', 'Rewarded', 'Reward note'],
      rows.map(r => ['ARN-' + r.arn, r.name, r.city, r.pin, r.mobile, r.mobile_alt, r.email, r.address, (r.valid_till || '').slice(0, 10), r.kyd, r.source, ist(r.first_login), ist(r.last_login), r.logins, r.plays, r.plays ? r.best_correct : '', r.best_time, r.ws_plays, r.ws_plays ? r.ws_best : '', r.ws_time, r.sc_plays, r.sc_plays ? r.sc_best : '', r.sp_plays, r.sp_plays ? r.sp_best : '', r.rewarded ? 'Yes' : 'No', r.reward_note]));
    return json({ ok: true, rows, page, size });
  }

  if (action === 'reward' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const digits = cleanArn(body.arn);
    await DB.prepare('UPDATE distributors SET rewarded = ?, reward_note = ? WHERE arn = ?')
      .bind(body.rewarded ? 1 : 0, String(body.note || '').slice(0, 200), digits).run();
    return json({ ok: true });
  }
  return fail('NOT_FOUND', 'Unknown admin request.', 404);
}

function ist(iso) {
  if (!iso) return '';
  return new Date(Date.parse(iso) + 5.5 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
}
function csvOut(name, header, rows) {
  const cell = v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s;   // stop spreadsheet formula injection
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const text = '﻿' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
  return new Response(text, { headers: { ...CORS, 'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="finplay-${name}.csv"`, 'cache-control': 'no-store' } });
}
