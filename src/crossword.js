// Crossword engine - shared by the live server and the offline pool generator.
// A layout always has exactly NA across words and ND down words, fully interlocked.

export const NA = 10, ND = 10;      // across / down words per puzzle
export const MAXW = 13, MAXH = 16;  // grid limits (kept narrow so it fits a phone screen)
const GOOD_CROSSINGS = 21;          // a layout this well-knit is accepted straight away

const key = (r, c) => r * 100 + c + 5050; // r,c stay within -50..49

// words: array of [WORD, clue]; order: array of word indexes in the order to try.
// Returns {entries:[{w,r,c,d}], rows, cols} or null if this try did not work out.
export function tryBuild(words, order) {
  const grid = new Map();
  const placed = [];
  let nA = 0, nD = 0, minR = 0, maxR = 0, minC = 0, maxC = 0;

  const canPlace = (word, r, c, d) => {
    const dr = d === 'D' ? 1 : 0, dc = d === 'A' ? 1 : 0, L = word.length;
    const er = r + dr * (L - 1), ec = c + dc * (L - 1);
    if (Math.max(maxC, ec) - Math.min(minC, c) + 1 > MAXW) return -1;
    if (Math.max(maxR, er) - Math.min(minR, r) + 1 > MAXH) return -1;
    if (grid.has(key(r - dr, c - dc)) || grid.has(key(er + dr, ec + dc))) return -1;
    let cross = 0;
    for (let i = 0; i < L; i++) {
      const rr = r + dr * i, cc = c + dc * i;
      const cell = grid.get(key(rr, cc));
      if (cell) {
        if (cell.ch !== word[i]) return -1;
        if (d === 'A' ? cell.a : cell.d) return -1;
        cross++;
      } else if (grid.has(key(rr - dc, cc - dr)) || grid.has(key(rr + dc, cc + dr))) {
        return -1; // would touch a parallel word
      }
    }
    return cross;
  };

  const put = (wi, r, c, d) => {
    const word = words[wi][0];
    const dr = d === 'D' ? 1 : 0, dc = d === 'A' ? 1 : 0;
    for (let i = 0; i < word.length; i++) {
      const k = key(r + dr * i, c + dc * i);
      let cell = grid.get(k);
      if (!cell) { cell = { ch: word[i], a: false, d: false }; grid.set(k, cell); }
      if (d === 'A') cell.a = true; else cell.d = true;
    }
    placed.push({ w: wi, r, c, d });
    if (d === 'A') nA++; else nD++;
    minR = Math.min(minR, r); maxR = Math.max(maxR, r + dr * (word.length - 1));
    minC = Math.min(minC, c); maxC = Math.max(maxC, c + dc * (word.length - 1));
  };

  order = order.slice();
  let seedPos = order.findIndex(wi => words[wi][0].length >= 7 && words[wi][0].length <= MAXW);
  if (seedPos < 0) seedPos = 0;
  put(order.splice(seedPos, 1)[0], 0, 0, 'A');

  let stall = 0;
  while (placed.length < NA + ND && order.length && stall < order.length) {
    const wi = order.shift();
    const word = words[wi][0];
    let best = 0, top = [];
    for (const p of placed) {
      const d = p.d === 'A' ? 'D' : 'A';
      if ((d === 'A' && nA >= NA) || (d === 'D' && nD >= ND)) continue;
      const pw = words[p.w][0];
      for (let j = 0; j < pw.length; j++) {
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== pw[j]) continue;
          const cr = p.r + (p.d === 'D' ? j : 0), cc = p.c + (p.d === 'A' ? j : 0);
          const r = d === 'D' ? cr - i : cr, c = d === 'A' ? cc - i : cc;
          let x = canPlace(word, r, c, d);
          if (x < 1) continue;
          // more crossings is better; then prefer the direction that is behind
          x = x * 2 + ((d === 'A' ? nA < nD : nD < nA) ? 1 : 0);
          if (x < best) continue;
          if (x > best) { best = x; top = []; }
          top.push({ r, c, d });
        }
      }
    }
    if (!top.length) { order.push(wi); stall++; continue; }
    stall = 0;
    const o = top[Math.floor(Math.random() * top.length)];
    put(wi, o.r, o.c, o.d);
  }
  if (nA !== NA || nD !== ND) return null;

  let crossings = 0;
  for (const cell of grid.values()) if (cell.a && cell.d) crossings++;

  const entries = placed.map(p => ({ w: p.w, r: p.r - minR, c: p.c - minC, d: p.d }));
  const layout = { entries, rows: maxR - minR + 1, cols: maxC - minC + 1, crossings };
  return verify(words, layout) ? layout : null;
}

// Safety check: every run of 2+ letters in the grid must be one of the placed words.
export function verify(words, layout) {
  const g = letterGrid(words, layout);
  const runs = [];
  for (let r = 0; r < layout.rows; r++) {
    let s = '';
    for (let c = 0; c <= layout.cols; c++) {
      const ch = c < layout.cols ? g[r][c] : '';
      if (ch) s += ch; else { if (s.length > 1) runs.push('A' + s); s = ''; }
    }
  }
  for (let c = 0; c < layout.cols; c++) {
    let s = '';
    for (let r = 0; r <= layout.rows; r++) {
      const ch = r < layout.rows ? g[r][c] : '';
      if (ch) s += ch; else { if (s.length > 1) runs.push('D' + s); s = ''; }
    }
  }
  const want = layout.entries.map(e => e.d + words[e.w][0]).sort().join(',');
  return runs.sort().join(',') === want;
}

export function letterGrid(words, layout) {
  const g = Array.from({ length: layout.rows }, () => Array(layout.cols).fill(''));
  for (const e of layout.entries) {
    const word = words[e.w][0];
    for (let i = 0; i < word.length; i++) g[e.r + (e.d === 'D' ? i : 0)][e.c + (e.d === 'A' ? i : 0)] = word[i];
  }
  return g;
}

// Compact text form stored in the database: 5 characters per word =
// word index (2, base 36) + row (1) + column (1) + direction (A/D)
export function encode(layout) {
  return layout.entries.map(e => e.w.toString(36).padStart(2, '0') + e.r.toString(36) + e.c.toString(36) + e.d).join('');
}

export function decode(str) {
  const entries = [];
  let rows = 0, cols = 0;
  for (let i = 0; i + 5 <= str.length; i += 5) {
    entries.push({ w: parseInt(str.slice(i, i + 2), 36), r: parseInt(str[i + 2], 36), c: parseInt(str[i + 3], 36), d: str[i + 4] });
  }
  return { entries, rows, cols };
}

// Adds sizes and the usual crossword numbering (left to right, top to bottom).
export function finish(words, layout) {
  let rows = 0, cols = 0;
  for (const e of layout.entries) {
    const L = words[e.w][0].length;
    rows = Math.max(rows, e.r + (e.d === 'D' ? L : 1));
    cols = Math.max(cols, e.c + (e.d === 'A' ? L : 1));
  }
  const starts = [...new Set(layout.entries.map(e => e.r * 100 + e.c))].sort((a, b) => a - b);
  const num = new Map(starts.map((k, i) => [k, i + 1]));
  const entries = layout.entries
    .map(e => ({ ...e, n: num.get(e.r * 100 + e.c), len: words[e.w][0].length }))
    .sort((a, b) => (a.d === b.d ? a.n - b.n : a.d === 'A' ? -1 : 1));
  return { entries, rows, cols };
}

// Makes a fresh layout. `avoid` = word indexes the player saw recently (used last).
// Tries a few random arrangements and keeps the best-knit one. `maxTries` keeps the
// work small and predictable; returns null only if no arrangement worked at all.
export function generate(words, avoid, maxTries) {
  let best = null;
  for (let t = 0; t < maxTries; t++) {
    const order = words.map((_, i) => i)
      // random order; longer words get a slight head start so all words appear evenly
      .map(i => [i, Math.random() - 0.03 * words[i][0].length + (avoid && avoid.has(i) ? 1 : 0)])
      .sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const layout = tryBuild(words, order);
    if (!layout) continue;
    if (!best || layout.crossings > best.crossings) best = layout;
    if (best.crossings >= GOOD_CROSSINGS) break;
  }
  return best;
}
