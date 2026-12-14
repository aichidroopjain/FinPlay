// Word Search engine - shared by the live server and the demo.
// A puzzle is a 12 x 12 letter grid hiding 15 words, written across (left to right)
// or down (top to bottom) only. Words may cross each other on a shared letter.

export const WS_SIZE = 12, WS_WORDS = 15;
const rnd = n => Math.floor(Math.random() * n);

// Every across and down line of the grid, as strings.
function lines(g) {
  const out = [];
  for (let r = 0; r < WS_SIZE; r++) out.push(g[r].join(''));
  for (let c = 0; c < WS_SIZE; c++) { let s = ''; for (let r = 0; r < WS_SIZE; r++) s += g[r][c]; out.push(s); }
  return out;
}
function count(all, word) {
  let n = 0;
  for (const line of all) { let i = -1; while ((i = line.indexOf(word, i + 1)) >= 0) n++; }
  return n;
}

// words: array of [WORD, clue]; avoid: word indexes the player saw recently (used last).
// Returns {entries:[{w,r,c,d}], grid:[12 strings]} or null if this try did not work out.
function buildWS(words, avoid) {
  // pick 15 words: random order, recently seen ones last; no word that sits inside another picked word
  const order = words.map((w, i) => [i, Math.random() + (avoid && avoid.has(i) ? 1 : 0)])
    .filter(x => words[x[0]][0].length <= WS_SIZE).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const picked = [];
  for (const i of order) {
    const w = words[i][0];
    if (picked.some(j => words[j][0].includes(w) || w.includes(words[j][0]))) continue;
    picked.push(i);
    if (picked.length === WS_WORDS) break;
  }
  if (picked.length < WS_WORDS) return null;

  const g = Array.from({ length: WS_SIZE }, () => Array(WS_SIZE).fill(''));
  const entries = [];
  let nA = 0, nD = 0;
  // longest words first: they are the hardest to fit
  for (const wi of picked.slice().sort((a, b) => words[b][0].length - words[a][0].length)) {
    const word = words[wi][0], L = word.length;
    let best = null;
    for (let t = 0; t < 60; t++) {
      const d = (nA === nD ? rnd(2) : nA < nD ? 0 : 1) ? 'D' : 'A';       // keep across and down balanced
      const dir = t < 40 ? d : (rnd(2) ? 'A' : 'D');
      const r = rnd(dir === 'D' ? WS_SIZE - L + 1 : WS_SIZE), c = rnd(dir === 'A' ? WS_SIZE - L + 1 : WS_SIZE);
      let ok = true, cross = 0;
      for (let i = 0; i < L && ok; i++) {
        const ch = g[r + (dir === 'D' ? i : 0)][c + (dir === 'A' ? i : 0)];
        if (ch === word[i]) cross++; else if (ch) ok = false;
      }
      if (!ok || cross === L) continue;
      if (!best || cross > best.cross) best = { r, c, d: dir, cross };
      if (cross > 0 && t >= 12) break;
    }
    if (!best) return null;
    for (let i = 0; i < L; i++) g[best.r + (best.d === 'D' ? i : 0)][best.c + (best.d === 'A' ? i : 0)] = word[i];
    entries.push({ w: wi, r: best.r, c: best.c, d: best.d });
    if (best.d === 'A') nA++; else nD++;
  }

  // fill the empty squares with letters taken from the hidden words, then make sure each hidden
  // word can be read exactly once and no other word of the directory shows up by accident
  const letters = picked.map(i => words[i][0]).join('');
  const empty = [];
  for (let r = 0; r < WS_SIZE; r++) for (let c = 0; c < WS_SIZE; c++) if (!g[r][c]) empty.push([r, c]);
  const isPicked = new Set(picked);
  // a short word that is part of a hidden word (PAN inside EMPANELMENT) is allowed there, and only there
  const pickedWords = picked.map(i => words[i][0]);
  const inside = words.map(w => count(pickedWords, w[0]));
  for (let t = 0; t < 30; t++) {
    for (const [r, c] of empty) g[r][c] = letters[rnd(letters.length)];
    const all = lines(g);
    let clean = true;
    for (let i = 0; i < words.length && clean; i++) {
      const n = count(all, words[i][0]);
      if (isPicked.has(i) ? n !== 1 : n !== inside[i]) clean = false;
    }
    if (clean) {
      // clues are listed in a random order, not in the order the words were placed
      entries.sort(() => Math.random() - 0.5);
      return { entries, grid: g.map(row => row.join('')) };
    }
  }
  return null;
}

export function generateWS(words, avoid, maxTries) {
  for (let t = 0; t < maxTries; t++) { const p = buildWS(words, avoid); if (p) return p; }
  return null;
}

// Stored form: 5 characters per word (word index 2, row 1, column 1, direction 1), then "|" and the 144 letters.
export function encodeWS(p) {
  return p.entries.map(e => e.w.toString(36).padStart(2, '0') + e.r.toString(36) + e.c.toString(36) + e.d).join('') + '|' + p.grid.join('');
}
export function decodeWS(str) {
  const [head, letters] = String(str).split('|');
  const entries = [];
  for (let i = 0; i + 5 <= head.length; i += 5) {
    entries.push({ w: parseInt(head.slice(i, i + 2), 36), r: parseInt(head[i + 2], 36), c: parseInt(head[i + 3], 36), d: head[i + 4] });
  }
  const grid = [];
  for (let r = 0; r < WS_SIZE; r++) grid.push((letters || '').slice(r * WS_SIZE, (r + 1) * WS_SIZE));
  return { entries, grid };
}

// A short fingerprint of one selection (start square, direction, length). The player's page gets the
// fingerprints of the 15 hidden words, not the words, and uses them to tick off a word when it is found.
// The server checks everything again when the game is submitted.
export function wsMark(salt, r, c, d, len) {
  const s = salt + '|' + r + '|' + c + '|' + d + '|' + len;
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}
