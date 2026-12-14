// DEMO ONLY: a pretend server that lives inside the page. It answers the same requests as the
// real server (src/worker.js) from made-up data held in memory. Nothing is saved, AMFI is not contacted.
// Uses WORDS and the two game engines (crossword.js, wordsearch.js) that the page loads before this.
var demoServer = (function () {
  var DIST = [], ATT = [], nextId = 1, ADMIN_PW = 'demo';
  var IST = 19800000;
  var iso = function (ms) { return new Date(ms).toISOString(); };
  var rnd = function (n) { return Math.floor(Math.random() * n); };
  var cleanArn = function (v) { return String(v == null ? '' : v).replace(/\D/g, '').replace(/^0+/, '').slice(0, 9); };
  var dayStart = function (ms) { return Math.floor((ms + IST) / 864e5) * 864e5 - IST; };
  var find = function (arn) { for (var i = 0; i < DIST.length; i++) if (DIST[i].arn === arn) return DIST[i]; return null; };
  var isWS = function (a) { return a.game === 'wordsearch'; };

  function maskMobile(m) { return 'X'.repeat(m.length - 4) + m.slice(-4); }
  function maskEmail(e) { var at = e.indexOf('@'); return e.slice(0, 2) + '***' + e.slice(at); }
  function profile(d) {
    return { arn: d.arn, name: d.name, city: d.city, mobile: maskMobile(d.mobile), email: maskEmail(d.email),
      validTill: d.valid_till.slice(0, 10), expired: d.valid_till.slice(0, 10) < iso(Date.now()).slice(0, 10), verified: true,
      plays: d.plays, bestCorrect: d.best_correct, bestTime: d.best_time, wsPlays: d.ws_plays, wsBest: d.ws_best, wsTime: d.ws_time };
  }

  /* ---------- crossword ---------- */
  function puzzleForPlayer(layoutStr) {
    var p = finish(WORDS, decode(layoutStr));
    return { rows: p.rows, cols: p.cols, entries: p.entries.map(function (e) { return { n: e.n, d: e.d, r: e.r, c: e.c, len: e.len, clue: WORDS[e.w][1] }; }) };
  }
  function score(layoutStr, fills) {
    var p = finish(WORDS, decode(layoutStr)), sol = letterGrid(WORDS, p);
    var got = function (r, c) { var ch = String((fills && fills[r]) || '').charAt(c).toUpperCase(); return ch >= 'A' && ch <= 'Z' ? ch : ''; };
    var totalCells = 0, filledCells = 0, correctCells = 0, marks = [];
    for (var r = 0; r < p.rows; r++) {
      var line = '';
      for (var c = 0; c < p.cols; c++) {
        if (!sol[r][c]) { line += '.'; continue; }
        totalCells++; var g = got(r, c); if (g) filledCells++;
        if (g === sol[r][c]) { correctCells++; line += '1'; } else line += '0';
      }
      marks.push(line);
    }
    var entries = p.entries.map(function (e) {
      var word = WORDS[e.w][0], typed = '';
      for (var i = 0; i < word.length; i++) typed += got(e.r + (e.d === 'D' ? i : 0), e.c + (e.d === 'A' ? i : 0)) || '-';
      return { n: e.n, d: e.d, ok: typed === word, typed: typed, answer: word, clue: WORDS[e.w][1] };
    });
    return { totalCells: totalCells, filledCells: filledCells, correctCells: correctCells, marks: marks, entries: entries,
      correctWords: entries.filter(function (e) { return e.ok; }).length, totalWords: entries.length };
  }
  // a filled grid with `wrong` words spoiled (one square left empty or mistyped)
  function sampleFills(layoutStr, wrong) {
    var p = finish(WORDS, decode(layoutStr)), g = letterGrid(WORDS, p).map(function (row) { return row.map(function (ch) { return ch || '-'; }); });
    p.entries.slice().sort(function () { return Math.random() - 0.5; }).slice(0, wrong).forEach(function (e) {
      var i = rnd(e.len), r = e.r + (e.d === 'D' ? i : 0), c = e.c + (e.d === 'A' ? i : 0);
      g[r][c] = Math.random() < 0.5 ? '-' : 'ABCDEFGHIJKLMNOPRSTUW'.charAt(rnd(21));
    });
    return g.map(function (row) { return row.join(''); });
  }

  /* ---------- word search ---------- */
  function wordSearchForPlayer(a) {
    var p = decodeWS(a.layout);
    return { rows: WS_SIZE, cols: WS_SIZE, grid: p.grid, clues: p.entries.map(function (e, i) {
      return { n: i + 1, clue: WORDS[e.w][1], len: WORDS[e.w][0].length, mark: wsMark('demo-' + a.id, e.r, e.c, e.d, WORDS[e.w][0].length) };
    }) };
  }
  function scoreWS(layoutStr, found) {
    var p = decodeWS(layoutStr), list = found || [];
    var entries = p.entries.map(function (e, i) {
      var word = WORDS[e.w][0];
      var ok = list.some(function (f) { return f.r === e.r && f.c === e.c && f.d === e.d && f.len === word.length; });
      return { n: i + 1, d: e.d, r: e.r, c: e.c, len: word.length, ok: ok, answer: word, clue: WORDS[e.w][1], typed: ok ? word : '' };
    });
    return { entries: entries, correctWords: entries.filter(function (e) { return e.ok; }).length, totalWords: entries.length,
      correctCells: null, filledCells: null, totalCells: null };
  }
  function wsPositions(layoutStr) {
    return decodeWS(layoutStr).entries.map(function (e) { return { r: e.r, c: e.c, d: e.d, len: WORDS[e.w][0].length }; });
  }

  /* ---------- games ---------- */
  var entriesOf = function (layout) { return (layout.indexOf('|') >= 0 ? decodeWS(layout) : decode(layout)).entries; };
  function newLayout(arn, game) {
    var avoid = new Set();
    ATT.filter(function (a) { return a.arn === arn; }).slice(-2).forEach(function (a) { entriesOf(a.layout).forEach(function (e) { avoid.add(e.w); }); });
    for (;;) {      // never the same puzzle twice
      var layout = game === 'wordsearch' ? encodeWS(generateWS(WORDS, avoid, 200)) : encode(generate(WORDS, avoid, 40));
      if (!ATT.some(function (a) { return a.layout === layout; })) return layout;
    }
  }
  function openAttempt(d, startedMs, game) {
    var a = { id: nextId++, arn: d.arn, game: game === 'wordsearch' ? 'wordsearch' : 'crossword', layout: null, started_at: iso(startedMs), submitted_at: null, time_sec: null,
      correct_words: null, total_words: null, correct_cells: null, filled_cells: null, total_cells: null, answers: null, status: 'open' };
    a.layout = newLayout(d.arn, a.game);
    ATT.push(a);
    d.logins++; if (!d.last_login || a.started_at > d.last_login) d.last_login = a.started_at; if (!d.first_login || a.started_at < d.first_login) d.first_login = a.started_at;
    return a;
  }
  function scoreOf(a) { return isWS(a) ? scoreWS(a.layout, a.answers) : score(a.layout, a.answers); }
  function closeAttempt(a, answers, timeSec) {
    var d = find(a.arn);
    a.answers = answers;
    var s = scoreOf(a);
    a.status = 'submitted'; a.time_sec = timeSec; a.submitted_at = iso(Date.parse(a.started_at) + timeSec * 1000);
    a.correct_words = s.correctWords; a.total_words = s.totalWords; a.correct_cells = s.correctCells; a.filled_cells = s.filledCells; a.total_cells = s.totalCells;
    var k = isWS(a) ? ['ws_plays', 'ws_best', 'ws_time', 'ws_at'] : ['plays', 'best_correct', 'best_time', 'best_at'];
    if (!d[k[0]] || s.correctWords > d[k[1]] || (s.correctWords === d[k[1]] && timeSec < d[k[2]])) { d[k[1]] = s.correctWords; d[k[2]] = timeSec; d[k[3]] = a.submitted_at; }
    d[k[0]]++;
    return s;
  }
  function gamesOf(arn) {
    return ATT.filter(function (x) { return x.arn === arn; }).slice(-40).reverse().map(function (x) {
      return { id: x.id, game: x.game, at: x.started_at, submitted: x.status === 'submitted', correct: x.correct_words, total: x.total_words, timeSec: x.time_sec };
    });
  }
  function resultBody(a, s) {
    var d = find(a.arn);
    if (isWS(a)) {
      return { ok: true, game: 'wordsearch', timeSec: a.time_sec, correctWords: s.correctWords, totalWords: s.totalWords,
        entries: s.entries.map(function (e) { return { n: e.n, ok: e.ok, clue: e.clue, len: e.len, answer: e.answer, r: e.r, c: e.c, d: e.d }; }),
        plays: d.ws_plays, bestCorrect: d.ws_best, bestTime: d.ws_time };
    }
    return { ok: true, game: 'crossword', timeSec: a.time_sec, correctWords: s.correctWords, totalWords: s.totalWords, correctCells: s.correctCells, filledCells: s.filledCells, totalCells: s.totalCells, marks: s.marks,
      entries: s.entries.map(function (e) { return { n: e.n, d: e.d, ok: e.ok, clue: e.clue, typed: e.ok ? undefined : e.typed, answer: e.answer }; }),
      plays: d.plays, bestCorrect: d.best_correct, bestTime: d.best_time };
  }

  /* ---------- made-up sample data: 25 distributors and their games ---------- */
  (function seed() {
    var a = ['Demo', 'Sample', 'Trial', 'Example', 'Test'], b = ['Wealth Partners', 'Finserv', 'Investments', 'Capital Advisors', 'MF Services'];
    var cities = ['KOTA', 'JAIPUR', 'MUMBAI', 'PUNE', 'INDORE', 'DELHI', 'AHMEDABAD', 'SURAT', 'LUCKNOW', 'NAGPUR', 'BHOPAL', 'UDAIPUR', 'JODHPUR', 'KOLKATA', 'CHENNAI', 'HYDERABAD', 'BENGALURU', 'PATNA', 'RANCHI', 'NASHIK', 'VADODARA', 'AJMER', 'BIKANER', 'RAIPUR', 'KANPUR'];
    var now = Date.now(), today = dayStart(now);
    for (var i = 0; i < 25; i++) {
      var city = cities[i];
      DIST.push({ arn: String(900001 + i), name: a[i % 5] + ' ' + b[Math.floor(i / 5)] + ' ' + city.charAt(0) + city.slice(1).toLowerCase(),
        email: 'demo' + (i + 1) + '@example.com', mobile: '90000000' + (i + 10), city: city, pin: '', address: '',
        valid_till: (2027 + i % 3) + '-0' + (1 + i % 9) + '-15T00:00:00.000Z', kyd: 'Y', source: 'amfi',
        first_login: null, last_login: null, logins: 0, plays: 0, best_correct: 0, best_time: null, best_at: null,
        ws_plays: 0, ws_best: 0, ws_time: null, ws_at: null, rewarded: 0, reward_note: '' });
    }
    // plan = [distributor, start time, words missed (or -1 for "not submitted"), game]
    var plan = [], span = Math.max(60000, now - today - 60000), CW = 'crossword', WS = 'wordsearch';
    var earlier = function () { return today - (1 + rnd(2)) * 864e5 + (10 + rnd(10)) * 3600e3 + rnd(3600e3); };
    for (i = 0; i < 25; i++) {
      var skill = i % 8 === 0 ? 0 : 1 + rnd(7);
      for (var h = rnd(3); h > 0; h--) plan.push([i, earlier(), Math.min(12, skill + 1 + rnd(4)), CW]);
      if (rnd(2)) plan.push([i, earlier(), Math.min(9, skill + rnd(4)), WS]);
      plan.push([i, today + rnd(span), i < 23 ? skill : -1, CW]);               // today: 23 submit a crossword, 2 only open one
      if (i % 6 === 2) plan.push([i, today + rnd(span), -1, CW]);
      if (i !== 5 && i !== 11) plan.push([i, today + rnd(span), i === 10 ? -1 : (i % 9 === 0 ? 0 : rnd(6)), WS]);   // today: word search too
    }
    // the first sample distributor gets a long history (24 more games over the last 10 days)
    for (i = 0; i < 24; i++) plan.push([0, today - (1 + i % 10) * 864e5 + (9 + rnd(11)) * 3600e3 + rnd(3600e3), 1 + rnd(7), i % 2 ? WS : CW]);
    plan.sort(function (x, y) { return x[1] - y[1]; });
    plan.forEach(function (p) {
      var d = DIST[p[0]], att = openAttempt(d, p[1], p[3]);
      if (p[2] < 0) return;
      var ws = p[3] === WS;
      var t = (ws ? 150 : 240) + rnd(ws ? 420 : 780) + p[2] * 30;
      t = Math.max(20, Math.min(t, Math.floor((now - p[1]) / 1000) - 5));
      if (ws) { var all = wsPositions(att.layout).sort(function () { return Math.random() - 0.5; }); closeAttempt(att, all.slice(0, all.length - p[2]), t); }
      else closeAttempt(att, sampleFills(att.layout, p[2]), t);
    });
    DIST[0].rewarded = 1;
  })();

  /* ---------- request handling (same addresses and replies as the real server) ---------- */
  function handle(path, method, body, auth, params) {
    var d, a, s;
    if (path === '/api/lookup') {
      var digits = cleanArn(body.arn);
      if (!digits) return [400, { ok: false, code: 'BAD_ARN', message: 'Please enter your ARN number (digits only).' }];
      d = find(digits);
      if (!d) return [404, { ok: false, code: 'NOT_FOUND', message: 'Demo: ARN-' + digits + ' is not in the sample data. Use any sample ARN from 900001 to 900025. On the live portal every real ARN is fetched from AMFI.' }];
      // the email ID typed must be the one held in AMFI data for this ARN
      var email = String(body.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return [400, { ok: false, code: 'BAD_EMAIL', message: 'Please enter the email ID registered with your ARN.' }];
      if (email !== d.email.toLowerCase()) return [403, { ok: false, code: 'EMAIL', message: 'This email ID does not match AMFI records for ARN-' + digits + '. Please enter the email ID registered with your ARN.' }];
      return [200, { ok: true, d: profile(d), session: 'demo-' + digits, games: gamesOf(digits) }];
    }
    if (path === '/api/submit') {
      a = ATT.filter(function (x) { return x.id === body.attemptId; })[0];
      if (!a) return [403, { ok: false, message: 'This game could not be verified. Please start a new one.' }];
      s = a.status === 'open'
        ? closeAttempt(a, isWS(a) ? (body.found || []) : (body.fills || []), Math.max(1, Math.round((Date.now() - Date.parse(a.started_at)) / 1000)))
        : scoreOf(a);
      return [200, resultBody(a, s)];
    }
    if (path === '/api/history' || path === '/api/review' || path === '/api/start') {
      var me = find(cleanArn(body.arn));
      if (!me || body.session !== 'demo-' + me.arn) return [401, { ok: false, code: 'LOGIN', message: 'Please log in again with your ARN and email ID.' }];
      if (path === '/api/history') return [200, { ok: true, d: profile(me), games: gamesOf(me.arn) }];
      if (path === '/api/start') {
        a = openAttempt(me, Date.now(), body.game);
        return [200, { ok: true, attemptId: a.id, token: 'demo-' + a.id, game: a.game, puzzle: isWS(a) ? wordSearchForPlayer(a) : puzzleForPlayer(a.layout) }];
      }
      a = ATT.filter(function (x) { return x.id === body.attemptId && x.arn === me.arn && x.status === 'submitted'; })[0];
      if (!a) return [404, { ok: false, message: 'This game is not available.' }];
      var out = resultBody(a, scoreOf(a));
      out.playedAt = a.started_at;
      if (isWS(a)) out.puzzle = wordSearchForPlayer(a); else { out.puzzle = puzzleForPlayer(a.layout); out.fills = a.answers; }
      return [200, out];
    }
    if (path === '/api/admin/login') {
      if (body.password !== ADMIN_PW) return [401, { ok: false, message: 'Wrong password. The demo password is: demo' }];
      return [200, { ok: true, token: 'demo-admin' }];
    }
    if (path.indexOf('/api/admin/') !== 0) return [404, { ok: false, message: 'Unknown request.' }];
    if (auth !== 'Bearer demo-admin') return [401, { ok: false, message: 'Please log in again.' }];

    var action = path.slice(11), q = (params.q || '').toLowerCase(), page = Math.max(1, parseInt(params.page || '1', 10)), size = parseInt(params.size || '50', 10);
    var game = params.game === 'wordsearch' || params.game === 'crossword' ? params.game : '';
    var from = '', to = '9999';
    if (/^\d{4}-\d{2}-\d{2}$/.test(params.date || '')) { var st = Date.parse(params.date + 'T00:00:00+05:30'); from = iso(st); to = iso(st + 864e5); }
    var hit = function (r) { return !q || (r.name + ' ' + r.arn + ' ' + r.city).toLowerCase().indexOf(q) >= 0; };
    var cut = function (rows) { return rows.slice((page - 1) * size, page * size); };
    var inDay = function (t) { return t >= from && t < to; };
    var today = dayStart(Date.now()), t0 = iso(today), t1 = iso(today + 864e5);

    if (action === 'overview') {
      var per = function (list, g) {
        var mine = list.filter(function (x) { return x.game === g; }), sub = mine.filter(function (x) { return x.status === 'submitted'; });
        return { started: mine.length, submitted: sub.length,
          avg_score: sub.length ? Math.round(sub.reduce(function (n, x) { return n + x.correct_words; }, 0) / sub.length * 10) / 10 : null,
          perfect: sub.filter(function (x) { return x.correct_words === x.total_words; }).length };
      };
      var dayA = ATT.filter(function (x) { return x.started_at >= t0 && x.started_at < t1; });
      return [200, { ok: true,
        all: { registered: DIST.length, played: DIST.filter(function (x) { return x.plays > 0 || x.ws_plays > 0; }).length, rewarded: DIST.filter(function (x) { return x.rewarded; }).length },
        total: { crossword: per(ATT, 'crossword'), wordsearch: per(ATT, 'wordsearch') },
        day: { crossword: per(dayA, 'crossword'), wordsearch: per(dayA, 'wordsearch') },
        players: new Set(dayA.map(function (x) { return x.arn; })).size }];
    }
    if (action === 'leaderboard') {
      var lbGame = game || 'crossword', ws = lbGame === 'wordsearch', best = [];
      if (params.date) {
        var by = {};
        ATT.forEach(function (x) {
          if (x.status !== 'submitted' || x.game !== lbGame || !inDay(x.started_at)) return;
          var b = by[x.arn] || (by[x.arn] = { arn: x.arn, correct: -1, time_sec: 0, at: '', plays: 0 });
          b.plays++;
          if (x.correct_words > b.correct || (x.correct_words === b.correct && x.time_sec < b.time_sec)) { b.correct = x.correct_words; b.time_sec = x.time_sec; b.at = x.submitted_at; }
        });
        best = Object.keys(by).map(function (k) { return by[k]; });
      } else {
        best = DIST.filter(function (x) { return (ws ? x.ws_plays : x.plays) > 0; }).map(function (x) {
          return ws ? { arn: x.arn, correct: x.ws_best, time_sec: x.ws_time, at: x.ws_at, plays: x.ws_plays } : { arn: x.arn, correct: x.best_correct, time_sec: x.best_time, at: x.best_at, plays: x.plays };
        });
      }
      best.sort(function (x, y) { return y.correct - x.correct || x.time_sec - y.time_sec || (x.at < y.at ? -1 : 1); });
      var rows = best.map(function (b, i) { d = find(b.arn); return { rank: i + 1, arn: b.arn, correct: b.correct, time_sec: b.time_sec, at: b.at, plays: b.plays, name: d.name, city: d.city, mobile: d.mobile, email: d.email, source: d.source, rewarded: d.rewarded }; }).filter(hit);
      return [200, { ok: true, rows: cut(rows), game: lbGame, total: ws ? 15 : 20 }];
    }
    if (action === 'attempts') {
      var list = ATT.filter(function (x) { return inDay(x.started_at) && (!params.status || x.status === params.status) && (!game || x.game === game); }).map(function (x) {
        d = find(x.arn);
        return { id: x.id, game: x.game, arn: x.arn, name: d.name, city: d.city, started_at: x.started_at, submitted_at: x.submitted_at, time_sec: x.time_sec, correct_words: x.correct_words, total_words: x.total_words, correct_cells: x.correct_cells, filled_cells: x.filled_cells, total_cells: x.total_cells, status: x.status, source: d.source };
      }).filter(hit).sort(function (x, y) { return y.started_at < x.started_at ? -1 : 1; });
      return [200, { ok: true, rows: cut(list) }];
    }
    if (action === 'attempt') {
      a = ATT.filter(function (x) { return x.id === parseInt(params.id, 10); })[0];
      if (!a) return [404, { ok: false }];
      s = scoreOf(a);
      return [200, { ok: true, id: a.id, game: a.game, arn: a.arn, name: find(a.arn).name, status: a.status, started_at: a.started_at, submitted_at: a.submitted_at, time_sec: a.time_sec,
        correctWords: s.correctWords, totalWords: s.totalWords, entries: s.entries }];
    }
    if (action === 'players') {
      var pl = DIST.filter(function (x) { return x.last_login && inDay(x.last_login); }).filter(hit).sort(function (x, y) { return y.last_login < x.last_login ? -1 : 1; });
      return [200, { ok: true, rows: cut(pl) }];
    }
    if (action === 'reward') { d = find(cleanArn(body.arn)); if (d) d.rewarded = body.rewarded ? 1 : 0; return [200, { ok: true }]; }
    return [404, { ok: false }];
  }

  // stands in for the browser's fetch()
  function fetchLike(url, opts) {
    opts = opts || {};
    var parts = String(url).split('?'), params = {};
    (parts[1] || '').split('&').forEach(function (kv) { if (kv) { var p = kv.split('='); params[p[0]] = decodeURIComponent(p[1] || ''); } });
    var body = {}; try { body = opts.body ? JSON.parse(opts.body) : {}; } catch (e) {}
    var res = handle(parts[0], opts.method || 'GET', body, (opts.headers || {}).authorization || '', params);
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ status: res[0], ok: res[0] < 400, json: function () { return Promise.resolve(res[1]); } });
      }, parts[0] === '/api/lookup' ? 700 : 250);
    });
  }
  // demo helpers: a nearly solved crossword grid (2 words left), and where 13 of the 15 hidden words are
  function almostSolved(attemptId) {
    var a = ATT.filter(function (x) { return x.id === attemptId; })[0];
    if (!a || isWS(a)) return null;
    var p = finish(WORDS, decode(a.layout)), g = letterGrid(WORDS, p), skip = p.entries.slice(-2);
    skip.forEach(function (e) { for (var i = 0; i < e.len; i++) { var r = e.r + (e.d === 'D' ? i : 0), c = e.c + (e.d === 'A' ? i : 0); var cross = p.entries.some(function (o) { return o !== e && skip.indexOf(o) < 0 && o.d !== e.d && (o.d === 'A' ? (o.r === r && c >= o.c && c < o.c + o.len) : (o.c === c && r >= o.r && r < o.r + o.len)); }); if (!cross) g[r][c] = ''; } });
    return g;
  }
  function wsHints(attemptId) {
    var a = ATT.filter(function (x) { return x.id === attemptId; })[0];
    return a && isWS(a) ? wsPositions(a.layout).slice(0, 13) : [];
  }
  return { fetch: fetchLike, almostSolved: almostSolved, wsHints: wsHints, arns: function () { return DIST.map(function (d) { return d.arn; }); },
    emailOf: function (arn) { var d = find(arn); return d ? d.email : ''; } };
})();
