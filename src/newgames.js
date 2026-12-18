// Word Scramble and Spot the Violation: how a game is made, stored, sent to the player and scored.
// Like crossword.js and wordsearch.js, nothing here talks to the database or the network.
import { wsMark } from './wordsearch.js';

export const SC_COUNT = 10;          // words in one Word Scramble
export const SC_MIN = 5, SC_MAX = 12; // letters in a scramble word
export const SP_COUNT = 8;           // posts in one Spot the Violation

const b36 = n => n.toString(36);
const pad2 = n => (n < 36 ? '0' : '') + b36(n);
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// items not used recently come first
const freshFirst = (list, avoid) => { const a = shuffled(list); return a.filter(i => !(avoid && avoid.has(i))).concat(a.filter(i => avoid && avoid.has(i))); };

/* ------------------------------------------------------------- Word Scramble */
// One letter of every word is given in its right place. The other letters are jumbled so that,
// wherever possible, none of them starts in its own place.
export function generateSC(words, avoid) {
  const all = [];
  words.forEach((w, i) => { if (w[0].length >= SC_MIN && w[0].length <= SC_MAX) all.push(i); });
  const pick = freshFirst(all, avoid).slice(0, SC_COUNT);
  return { entries: shuffled(pick).map(w => {
    const word = words[w][0], g = Math.floor(Math.random() * word.length);
    const rest = []; for (let i = 0; i < word.length; i++) if (i !== g) rest.push(i);
    let best = rest, bestSame = Infinity;
    for (let t = 0; t < 80 && bestSame > 0; t++) {
      const o = shuffled(rest); let same = 0;
      for (let k = 0; k < rest.length; k++) if (word[o[k]] === word[rest[k]]) same++;
      if (same < bestSame) { best = o; bestSame = same; }
    }
    return { w, g, order: best };
  }) };
}
// "S" + one block per word: word number (2), place of the given letter (1), order of the jumbled letters
export const encodeSC = p => 'S' + p.entries.map(e => pad2(e.w) + b36(e.g) + e.order.map(b36).join('')).join('.');
export function decodeSC(str) {
  return { entries: String(str).slice(1).split('.').filter(Boolean).map(s => ({
    w: parseInt(s.slice(0, 2), 36), g: parseInt(s.charAt(2), 36), order: s.slice(3).split('').map(c => parseInt(c, 36)) })) };
}
export const isSC = layout => String(layout).charAt(0) === 'S';
// What the player receives: no answers, only a fingerprint of each one for the instant "Correct!"
export function scForPlayer(words, layoutStr, token) {
  return { words: decodeSC(layoutStr).entries.map((e, i) => {
    const word = words[e.w][0];
    return { n: i + 1, clue: words[e.w][1], len: word.length, g: e.g, gch: word[e.g], jumble: e.order.map(p => word[p]).join(''),
      mark: wsMark(token, 'sc', i, word, word.length) };
  }) };
}
// answers = the words the player built, in order ('' for a skipped word)
export function scoreSC(words, layoutStr, answers) {
  const list = Array.isArray(answers) ? answers : [];
  const entries = decodeSC(layoutStr).entries.map((e, i) => {
    const word = words[e.w][0], typed = String(list[i] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 20);
    return { n: i + 1, ok: typed === word, typed, answer: word, clue: words[e.w][1], len: word.length };
  });
  return { entries, correctWords: entries.filter(e => e.ok).length, totalWords: entries.length, correctCells: null, filledCells: null, totalCells: null };
}

/* -------------------------------------------------------- Spot the Violation */
// Eight posts: five or six with one wrong part, one or two with something missing, one or two
// that are compliant. No two posts in a game rest on the same rule.
export function generateSP(bank, avoid) {
  const by = { part: [], missing: [], ok: [] };
  bank.items.forEach((it, i) => by[it.t].push(i));
  const rules = new Set(), pick = [];
  const take = (type, n) => {
    for (const i of freshFirst(by[type], avoid)) {
      if (n <= 0) break;
      const r = bank.items[i].r;
      if (rules.has(r)) continue;
      rules.add(r); pick.push(i); n--;
    }
  };
  const two = Math.random() < 0.5 ? 'ok' : 'missing';
  take('ok', two === 'ok' ? 2 : 1); take('missing', two === 'missing' ? 2 : 1); take('part', SP_COUNT - pick.length);
  return { items: shuffled(pick) };
}
export const encodeSP = p => 'P' + p.items.map(pad2).join('');
export function decodeSP(str) {
  const s = String(str).slice(1), items = [];
  for (let i = 0; i + 1 < s.length; i += 2) items.push(parseInt(s.slice(i, i + 2), 36));
  return { items };
}
export const isSP = layout => String(layout).charAt(0) === 'P';
// The posts as the player sees them: which part is wrong is NOT included.
export function spForPlayer(bank, layoutStr) {
  return { posts: decodeSP(layoutStr).items.map((id, k) => {
    const it = bank.items[id], md = bank.media[it.m];
    return { n: k + 1, where: md.where, skin: md.skin, name: md.name, sit: it.sit || md.sit, segs: it.segs };
  }) };
}
// An answer is {k:'part', i: line number} or {k:'missing'} or {k:'ok'}
export function spClean(a) {
  if (!a || typeof a !== 'object') return null;
  if (a.k === 'part') return { k: 'part', i: Math.max(0, Math.min(9, Number(a.i) | 0)) };
  return a.k === 'missing' || a.k === 'ok' ? { k: a.k } : null;
}
export function spRight(bank, id, a) {
  const it = bank.items[id];
  if (!a || !it) return false;
  return it.t === 'part' ? a.k === 'part' && a.i === it.v : a.k === it.t;
}
// Shown to the player once a post is answered
export function spReveal(bank, id) {
  const it = bank.items[id], rule = bank.rules[it.r];
  return { t: it.t, v: it.t === 'part' ? it.v : null, miss: it.miss || '', why: rule.why, fix: rule.fix || '', ref: rule.ref };
}
export function scoreSP(bank, layoutStr, answers) {
  const list = Array.isArray(answers) ? answers : [];
  const entries = decodeSP(layoutStr).items.map((id, k) => {
    const it = bank.items[id], md = bank.media[it.m], rule = bank.rules[it.r], a = spClean(list[k]);
    const truth = it.t === 'ok' ? 'Nothing wrong: this one is compliant' : it.t === 'missing' ? 'Missing: ' + it.miss : 'Violation: ' + (it.segs[it.v][1] === 'logos' ? 'logos of fund houses' : it.segs[it.v][0]);
    const said = !a ? '' : a.k === 'ok' ? 'Nothing wrong here' : a.k === 'missing' ? 'Something required is missing' : 'Tapped: ' + ((it.segs[a.i] && (it.segs[a.i][1] === 'logos' ? 'logos of fund houses' : it.segs[a.i][0])) || '');
    return { n: k + 1, ok: spRight(bank, id, a), where: md.where, t: it.t, answer: truth, typed: said, clue: md.where + ': ' + (it.sit || md.sit), ref: rule.ref, why: rule.why };
  });
  return { entries, correctWords: entries.filter(e => e.ok).length, totalWords: entries.length, correctCells: null, filledCells: null, totalCells: null };
}
