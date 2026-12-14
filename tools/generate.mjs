// Financial Crossword - reserve pool generator (run by "npm run build").
// The live server makes a fresh crossword on every login; this pool is only a
// reserve it falls back on if a fresh one cannot be made quickly enough.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, encode } from '../src/crossword.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/words.json'), 'utf8'));
const COUNT = parseInt(process.argv[2] || '400', 10);

if (WORDS.length > 1296) throw new Error('Too many words (max 1296)');
for (const [w, c] of WORDS) {
  if (!/^[A-Z]{3,13}$/.test(w)) throw new Error('Bad word (capital A-Z only, 3 to 13 letters): ' + w);
  if (!c || c.length < 5) throw new Error('Missing clue for ' + w);
}
if (new Set(WORDS.map(w => w[0])).size !== WORDS.length) throw new Error('Duplicate word in data/words.json');

const usage = WORDS.map(() => 0);
const pool = [], seen = new Set();
let tries = 0;
while (pool.length < COUNT) {
  if (++tries > COUNT * 400) throw new Error('Could not build enough crosswords from this word list. Add more words of mixed lengths.');
  const layout = generate(WORDS, null, 8);
  if (!layout) continue;
  const sig = layout.entries.map(e => e.w).sort((a, b) => a - b).join('.');
  if (seen.has(sig)) continue;
  seen.add(sig);
  for (const e of layout.entries) usage[e.w]++;
  pool.push(encode(layout));
}
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'build/pool.json'), JSON.stringify(pool));
const u = [...usage].sort((a, b) => a - b);
console.log(`Words in directory: ${WORDS.length}. Reserve pool: ${pool.length} crosswords (${tries} tries).`);
console.log(`Word usage in pool: least used ${u[0]} times, most used ${u[u.length - 1]} times.`);
