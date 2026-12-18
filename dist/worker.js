// src/crossword.js
var NA = 10;
var ND = 10;
var MAXW = 13;
var MAXH = 16;
var GOOD_CROSSINGS = 21;
var key = (r, c) => r * 100 + c + 5050;
function tryBuild(words, order) {
  const grid = /* @__PURE__ */ new Map();
  const placed = [];
  let nA = 0, nD = 0, minR = 0, maxR = 0, minC = 0, maxC = 0;
  const canPlace = (word, r, c, d) => {
    const dr = d === "D" ? 1 : 0, dc = d === "A" ? 1 : 0, L = word.length;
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
        if (d === "A" ? cell.a : cell.d) return -1;
        cross++;
      } else if (grid.has(key(rr - dc, cc - dr)) || grid.has(key(rr + dc, cc + dr))) {
        return -1;
      }
    }
    return cross;
  };
  const put = (wi, r, c, d) => {
    const word = words[wi][0];
    const dr = d === "D" ? 1 : 0, dc = d === "A" ? 1 : 0;
    for (let i = 0; i < word.length; i++) {
      const k = key(r + dr * i, c + dc * i);
      let cell = grid.get(k);
      if (!cell) {
        cell = { ch: word[i], a: false, d: false };
        grid.set(k, cell);
      }
      if (d === "A") cell.a = true;
      else cell.d = true;
    }
    placed.push({ w: wi, r, c, d });
    if (d === "A") nA++;
    else nD++;
    minR = Math.min(minR, r);
    maxR = Math.max(maxR, r + dr * (word.length - 1));
    minC = Math.min(minC, c);
    maxC = Math.max(maxC, c + dc * (word.length - 1));
  };
  order = order.slice();
  let seedPos = order.findIndex((wi) => words[wi][0].length >= 7 && words[wi][0].length <= MAXW);
  if (seedPos < 0) seedPos = 0;
  put(order.splice(seedPos, 1)[0], 0, 0, "A");
  let stall = 0;
  while (placed.length < NA + ND && order.length && stall < order.length) {
    const wi = order.shift();
    const word = words[wi][0];
    let best = 0, top = [];
    for (const p of placed) {
      const d = p.d === "A" ? "D" : "A";
      if (d === "A" && nA >= NA || d === "D" && nD >= ND) continue;
      const pw = words[p.w][0];
      for (let j = 0; j < pw.length; j++) {
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== pw[j]) continue;
          const cr = p.r + (p.d === "D" ? j : 0), cc = p.c + (p.d === "A" ? j : 0);
          const r = d === "D" ? cr - i : cr, c = d === "A" ? cc - i : cc;
          let x = canPlace(word, r, c, d);
          if (x < 1) continue;
          x = x * 2 + ((d === "A" ? nA < nD : nD < nA) ? 1 : 0);
          if (x < best) continue;
          if (x > best) {
            best = x;
            top = [];
          }
          top.push({ r, c, d });
        }
      }
    }
    if (!top.length) {
      order.push(wi);
      stall++;
      continue;
    }
    stall = 0;
    const o = top[Math.floor(Math.random() * top.length)];
    put(wi, o.r, o.c, o.d);
  }
  if (nA !== NA || nD !== ND) return null;
  let crossings = 0;
  for (const cell of grid.values()) if (cell.a && cell.d) crossings++;
  const entries = placed.map((p) => ({ w: p.w, r: p.r - minR, c: p.c - minC, d: p.d }));
  const layout = { entries, rows: maxR - minR + 1, cols: maxC - minC + 1, crossings };
  return verify(words, layout) ? layout : null;
}
function verify(words, layout) {
  const g = letterGrid(words, layout);
  const runs = [];
  for (let r = 0; r < layout.rows; r++) {
    let s = "";
    for (let c = 0; c <= layout.cols; c++) {
      const ch = c < layout.cols ? g[r][c] : "";
      if (ch) s += ch;
      else {
        if (s.length > 1) runs.push("A" + s);
        s = "";
      }
    }
  }
  for (let c = 0; c < layout.cols; c++) {
    let s = "";
    for (let r = 0; r <= layout.rows; r++) {
      const ch = r < layout.rows ? g[r][c] : "";
      if (ch) s += ch;
      else {
        if (s.length > 1) runs.push("D" + s);
        s = "";
      }
    }
  }
  const want = layout.entries.map((e) => e.d + words[e.w][0]).sort().join(",");
  return runs.sort().join(",") === want;
}
function letterGrid(words, layout) {
  const g = Array.from({ length: layout.rows }, () => Array(layout.cols).fill(""));
  for (const e of layout.entries) {
    const word = words[e.w][0];
    for (let i = 0; i < word.length; i++) g[e.r + (e.d === "D" ? i : 0)][e.c + (e.d === "A" ? i : 0)] = word[i];
  }
  return g;
}
function encode(layout) {
  return layout.entries.map((e) => e.w.toString(36).padStart(2, "0") + e.r.toString(36) + e.c.toString(36) + e.d).join("");
}
function decode(str) {
  const entries = [];
  let rows = 0, cols = 0;
  for (let i = 0; i + 5 <= str.length; i += 5) {
    entries.push({ w: parseInt(str.slice(i, i + 2), 36), r: parseInt(str[i + 2], 36), c: parseInt(str[i + 3], 36), d: str[i + 4] });
  }
  return { entries, rows, cols };
}
function finish(words, layout) {
  let rows = 0, cols = 0;
  for (const e of layout.entries) {
    const L = words[e.w][0].length;
    rows = Math.max(rows, e.r + (e.d === "D" ? L : 1));
    cols = Math.max(cols, e.c + (e.d === "A" ? L : 1));
  }
  const starts = [...new Set(layout.entries.map((e) => e.r * 100 + e.c))].sort((a, b) => a - b);
  const num = new Map(starts.map((k, i) => [k, i + 1]));
  const entries = layout.entries.map((e) => ({ ...e, n: num.get(e.r * 100 + e.c), len: words[e.w][0].length })).sort((a, b) => a.d === b.d ? a.n - b.n : a.d === "A" ? -1 : 1);
  return { entries, rows, cols };
}
function generate(words, avoid, maxTries) {
  let best = null;
  for (let t = 0; t < maxTries; t++) {
    const order = words.map((_, i) => i).map((i) => [i, Math.random() - 0.03 * words[i][0].length + (avoid && avoid.has(i) ? 1 : 0)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const layout = tryBuild(words, order);
    if (!layout) continue;
    if (!best || layout.crossings > best.crossings) best = layout;
    if (best.crossings >= GOOD_CROSSINGS) break;
  }
  return best;
}

// src/wordsearch.js
var WS_SIZE = 12;
var WS_WORDS = 15;
var rnd = (n) => Math.floor(Math.random() * n);
function lines(g) {
  const out = [];
  for (let r = 0; r < WS_SIZE; r++) out.push(g[r].join(""));
  for (let c = 0; c < WS_SIZE; c++) {
    let s = "";
    for (let r = 0; r < WS_SIZE; r++) s += g[r][c];
    out.push(s);
  }
  return out;
}
function count(all, word) {
  let n = 0;
  for (const line of all) {
    let i = -1;
    while ((i = line.indexOf(word, i + 1)) >= 0) n++;
  }
  return n;
}
function buildWS(words, avoid) {
  const order = words.map((w, i) => [i, Math.random() + (avoid && avoid.has(i) ? 1 : 0)]).filter((x) => words[x[0]][0].length <= WS_SIZE).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const picked = [];
  for (const i of order) {
    const w = words[i][0];
    if (picked.some((j) => words[j][0].includes(w) || w.includes(words[j][0]))) continue;
    picked.push(i);
    if (picked.length === WS_WORDS) break;
  }
  if (picked.length < WS_WORDS) return null;
  const g = Array.from({ length: WS_SIZE }, () => Array(WS_SIZE).fill(""));
  const entries = [];
  let nA = 0, nD = 0;
  for (const wi of picked.slice().sort((a, b) => words[b][0].length - words[a][0].length)) {
    const word = words[wi][0], L = word.length;
    let best = null;
    for (let t = 0; t < 60; t++) {
      const d = (nA === nD ? rnd(2) : nA < nD ? 0 : 1) ? "D" : "A";
      const dir = t < 40 ? d : rnd(2) ? "A" : "D";
      const r = rnd(dir === "D" ? WS_SIZE - L + 1 : WS_SIZE), c = rnd(dir === "A" ? WS_SIZE - L + 1 : WS_SIZE);
      let ok = true, cross = 0;
      for (let i = 0; i < L && ok; i++) {
        const ch = g[r + (dir === "D" ? i : 0)][c + (dir === "A" ? i : 0)];
        if (ch === word[i]) cross++;
        else if (ch) ok = false;
      }
      if (!ok || cross === L) continue;
      if (!best || cross > best.cross) best = { r, c, d: dir, cross };
      if (cross > 0 && t >= 12) break;
    }
    if (!best) return null;
    for (let i = 0; i < L; i++) g[best.r + (best.d === "D" ? i : 0)][best.c + (best.d === "A" ? i : 0)] = word[i];
    entries.push({ w: wi, r: best.r, c: best.c, d: best.d });
    if (best.d === "A") nA++;
    else nD++;
  }
  const letters = picked.map((i) => words[i][0]).join("");
  const empty = [];
  for (let r = 0; r < WS_SIZE; r++) for (let c = 0; c < WS_SIZE; c++) if (!g[r][c]) empty.push([r, c]);
  const isPicked = new Set(picked);
  const pickedWords = picked.map((i) => words[i][0]);
  const inside = words.map((w) => count(pickedWords, w[0]));
  for (let t = 0; t < 30; t++) {
    for (const [r, c] of empty) g[r][c] = letters[rnd(letters.length)];
    const all = lines(g);
    let clean = true;
    for (let i = 0; i < words.length && clean; i++) {
      const n = count(all, words[i][0]);
      if (isPicked.has(i) ? n !== 1 : n !== inside[i]) clean = false;
    }
    if (clean) {
      entries.sort(() => Math.random() - 0.5);
      return { entries, grid: g.map((row) => row.join("")) };
    }
  }
  return null;
}
function generateWS(words, avoid, maxTries) {
  for (let t = 0; t < maxTries; t++) {
    const p = buildWS(words, avoid);
    if (p) return p;
  }
  return null;
}
function encodeWS(p) {
  return p.entries.map((e) => e.w.toString(36).padStart(2, "0") + e.r.toString(36) + e.c.toString(36) + e.d).join("") + "|" + p.grid.join("");
}
function decodeWS(str) {
  const [head, letters] = String(str).split("|");
  const entries = [];
  for (let i = 0; i + 5 <= head.length; i += 5) {
    entries.push({ w: parseInt(head.slice(i, i + 2), 36), r: parseInt(head[i + 2], 36), c: parseInt(head[i + 3], 36), d: head[i + 4] });
  }
  const grid = [];
  for (let r = 0; r < WS_SIZE; r++) grid.push((letters || "").slice(r * WS_SIZE, (r + 1) * WS_SIZE));
  return { entries, grid };
}
function wsMark(salt, r, c, d, len) {
  const s = salt + "|" + r + "|" + c + "|" + d + "|" + len;
  let h1 = 3735928559, h2 = 1103547991;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}

// src/newgames.js
var SC_COUNT = 10;
var SC_MIN = 5;
var SC_MAX = 12;
var SP_COUNT = 8;
var b36 = (n) => n.toString(36);
var pad2 = (n) => (n < 36 ? "0" : "") + b36(n);
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
var freshFirst = (list, avoid) => {
  const a = shuffled(list);
  return a.filter((i) => !(avoid && avoid.has(i))).concat(a.filter((i) => avoid && avoid.has(i)));
};
function generateSC(words, avoid) {
  const all = [];
  words.forEach((w, i) => {
    if (w[0].length >= SC_MIN && w[0].length <= SC_MAX) all.push(i);
  });
  const pick = freshFirst(all, avoid).slice(0, SC_COUNT);
  return { entries: shuffled(pick).map((w) => {
    const word = words[w][0], g = Math.floor(Math.random() * word.length);
    const rest = [];
    for (let i = 0; i < word.length; i++) if (i !== g) rest.push(i);
    let best = rest, bestSame = Infinity;
    for (let t = 0; t < 80 && bestSame > 0; t++) {
      const o = shuffled(rest);
      let same = 0;
      for (let k = 0; k < rest.length; k++) if (word[o[k]] === word[rest[k]]) same++;
      if (same < bestSame) {
        best = o;
        bestSame = same;
      }
    }
    return { w, g, order: best };
  }) };
}
var encodeSC = (p) => "S" + p.entries.map((e) => pad2(e.w) + b36(e.g) + e.order.map(b36).join("")).join(".");
function decodeSC(str) {
  return { entries: String(str).slice(1).split(".").filter(Boolean).map((s) => ({
    w: parseInt(s.slice(0, 2), 36),
    g: parseInt(s.charAt(2), 36),
    order: s.slice(3).split("").map((c) => parseInt(c, 36))
  })) };
}
var isSC = (layout) => String(layout).charAt(0) === "S";
function scForPlayer(words, layoutStr, token) {
  return { words: decodeSC(layoutStr).entries.map((e, i) => {
    const word = words[e.w][0];
    return {
      n: i + 1,
      clue: words[e.w][1],
      len: word.length,
      g: e.g,
      gch: word[e.g],
      jumble: e.order.map((p) => word[p]).join(""),
      mark: wsMark(token, "sc", i, word, word.length)
    };
  }) };
}
function scoreSC(words, layoutStr, answers) {
  const list = Array.isArray(answers) ? answers : [];
  const entries = decodeSC(layoutStr).entries.map((e, i) => {
    const word = words[e.w][0], typed = String(list[i] || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 20);
    return { n: i + 1, ok: typed === word, typed, answer: word, clue: words[e.w][1], len: word.length };
  });
  return { entries, correctWords: entries.filter((e) => e.ok).length, totalWords: entries.length, correctCells: null, filledCells: null, totalCells: null };
}
function generateSP(bank, avoid) {
  const by = { part: [], missing: [], ok: [] };
  bank.items.forEach((it, i) => by[it.t].push(i));
  const rules = /* @__PURE__ */ new Set(), pick = [];
  const take = (type, n) => {
    for (const i of freshFirst(by[type], avoid)) {
      if (n <= 0) break;
      const r = bank.items[i].r;
      if (rules.has(r)) continue;
      rules.add(r);
      pick.push(i);
      n--;
    }
  };
  const two = Math.random() < 0.5 ? "ok" : "missing";
  take("ok", two === "ok" ? 2 : 1);
  take("missing", two === "missing" ? 2 : 1);
  take("part", SP_COUNT - pick.length);
  return { items: shuffled(pick) };
}
var encodeSP = (p) => "P" + p.items.map(pad2).join("");
function decodeSP(str) {
  const s = String(str).slice(1), items = [];
  for (let i = 0; i + 1 < s.length; i += 2) items.push(parseInt(s.slice(i, i + 2), 36));
  return { items };
}
var isSP = (layout) => String(layout).charAt(0) === "P";
function spForPlayer(bank, layoutStr) {
  return { posts: decodeSP(layoutStr).items.map((id, k) => {
    const it = bank.items[id], md = bank.media[it.m];
    return { n: k + 1, where: md.where, skin: md.skin, name: md.name, sit: it.sit || md.sit, segs: it.segs };
  }) };
}
function spClean(a) {
  if (!a || typeof a !== "object") return null;
  if (a.k === "part") return { k: "part", i: Math.max(0, Math.min(9, Number(a.i) | 0)) };
  return a.k === "missing" || a.k === "ok" ? { k: a.k } : null;
}
function spRight(bank, id, a) {
  const it = bank.items[id];
  if (!a || !it) return false;
  return it.t === "part" ? a.k === "part" && a.i === it.v : a.k === it.t;
}
function spReveal(bank, id) {
  const it = bank.items[id], rule = bank.rules[it.r];
  return { t: it.t, v: it.t === "part" ? it.v : null, miss: it.miss || "", why: rule.why, fix: rule.fix || "", ref: rule.ref };
}
function scoreSP(bank, layoutStr, answers) {
  const list = Array.isArray(answers) ? answers : [];
  const entries = decodeSP(layoutStr).items.map((id, k) => {
    const it = bank.items[id], md = bank.media[it.m], rule = bank.rules[it.r], a = spClean(list[k]);
    const truth = it.t === "ok" ? "Nothing wrong: this one is compliant" : it.t === "missing" ? "Missing: " + it.miss : "Violation: " + (it.segs[it.v][1] === "logos" ? "logos of fund houses" : it.segs[it.v][0]);
    const said = !a ? "" : a.k === "ok" ? "Nothing wrong here" : a.k === "missing" ? "Something required is missing" : "Tapped: " + (it.segs[a.i] && (it.segs[a.i][1] === "logos" ? "logos of fund houses" : it.segs[a.i][0]) || "");
    return { n: k + 1, ok: spRight(bank, id, a), where: md.where, t: it.t, answer: truth, typed: said, clue: md.where + ": " + (it.sit || md.sit), ref: rule.ref, why: rule.why };
  });
  return { entries, correctWords: entries.filter((e) => e.ok).length, totalWords: entries.length, correctCells: null, filledCells: null, totalCells: null };
}

// src/generated.js
var WORDS = [["ARN", "Unique registration number allotted by AMFI to every mutual fund distributor (abbr.)"], ["EUIN", "Unique ID of the employee or relationship manager who deals with the investor (abbr.)"], ["AMFI", "Association of mutual funds in India that issues the ARN (abbr.)"], ["SEBI", "Regulator of the securities market and mutual funds in India (abbr.)"], ["NISM", "Institute that conducts the Series V-A certification exam for distributors (abbr.)"], ["KYD", "'Know Your Distributor' - verification every ARN applicant must complete (abbr.)"], ["KYC", "Identity and address verification an investor completes before the first investment (abbr.)"], ["CPE", "Classroom training route to renew an NISM certificate before it expires (abbr.)"], ["RENEWAL", "What an ARN needs once its validity period is over"], ["EMPANELMENT", "Process of registering with an AMC before selling its schemes"], ["CONDUCT", "AMFI Code of ___ : the rule book every distributor must follow"], ["DILIGENCE", "Due ___ : checks an AMC carries out on its distributors"], ["SUITABILITY", "Matching a scheme to the investor's needs, goals and risk appetite"], ["MISSELLING", "Selling an unsuitable scheme through false or misleading statements"], ["CHURNING", "Needlessly switching an investor's money between schemes to earn more commission"], ["REBATE", "Passing back part of the commission to the investor - strictly prohibited"], ["DISCLOSURE", "A distributor must make this to investors about commission earned from competing schemes"], ["GUARANTEE", "What a distributor must never give regarding future returns"], ["DISCLAIMER", "'Mutual fund investments are subject to market risks...' is the standard one"], ["EXECUTION", "___-only transaction: the investor decides, the distributor gives no advice"], ["ADVISER", "Investment ___ : SEBI-registered person who charges fees instead of earning commission"], ["DISTRIBUTOR", "ARN holder who sells mutual fund schemes and earns commission"], ["COMMISSION", "Remuneration an AMC pays a distributor for business sourced"], ["TRAIL", "Commission paid periodically for as long as the investor stays invested"], ["UPFRONT", "Type of commission paid in advance at the time of sale - no longer permitted"], ["CLAWBACK", "Recovery by the AMC of commission already paid to a distributor"], ["PORTFOLIO", "The collection of securities that a scheme holds"], ["GST", "Indirect tax applicable on a distributor's commission income (abbr.)"], ["TDS", "Tax the AMC deducts before paying commission to a distributor (abbr.)"], ["SCORES", "SEBI's online portal where investors lodge complaints"], ["ODR", "Online platform for conciliation and arbitration of securities-market disputes (abbr.)"], ["PMLA", "Law against money laundering that drives KYC requirements (abbr.)"], ["SIF", "Specialized Investment Fund - newer product category that needs separate certification to distribute (abbr.)"], ["SID", "Offer document giving all the details of a particular scheme (abbr.)"], ["SAI", "Document with general and legal information about the fund house (abbr.)"], ["KIM", "Short summary of the SID attached to every application form (abbr.)"], ["CAS", "Single statement showing an investor's holdings across all fund houses (abbr.)"], ["FACTSHEET", "Monthly publication of an AMC showing scheme portfolios and performance"], ["RISKOMETER", "Pictorial meter showing how risky a scheme is, from Low to Very High"], ["BENCHMARK", "Index against which a scheme's performance is compared"], ["AMC", "Company that manages the money of a mutual fund (abbr.)"], ["RTA", "Agency that processes transactions and keeps unit-holder records (abbr.)"], ["AUM", "Total market value of investments managed by a fund house or scheme (abbr.)"], ["TRUSTEE", "Holds the fund's property in trust and oversees the AMC for unit holders"], ["SPONSOR", "Entity that sets up a mutual fund, like the promoter of a company"], ["CUSTODIAN", "Keeps a scheme's securities in safe custody"], ["MFCENTRAL", "Joint investor-service platform of the two big RTAs"], ["STAR", "BSE ___ MF: exchange platform for mutual fund transactions"], ["DEMAT", "Electronic mode of holding units in a depository account"], ["FOLIO", "Investor's account number with a fund house"], ["PAN", "Ten-character tax identity needed for mutual fund investments (abbr.)"], ["AADHAAR", "Twelve-digit identity number used for e-KYC"], ["FATCA", "Tax-residency declaration of US origin collected from every investor (abbr.)"], ["NOMINEE", "Person who receives the units if the unit holder dies"], ["TRANSMISSION", "Transfer of units to the nominee or legal heir after the holder's death"], ["MINOR", "Investor below 18 years of age"], ["GUARDIAN", "Parent or court-appointed person who operates a minor's folio"], ["JOINT", "Mode of holding with two or three unit holders"], ["HUF", "A family investing as a single unit under its Karta (abbr.)"], ["NRI", "Indian citizen living abroad who invests through an NRE or NRO account (abbr.)"], ["MANDATE", "Bank authorisation that allows auto-debit of SIP instalments"], ["NACH", "NPCI's clearing system used for auto-debit of SIP instalments (abbr.)"], ["UMRN", "Unique reference number given to every registered bank mandate (abbr.)"], ["XIRR", "Return measure suited to SIPs, where money goes in on many different dates (abbr.)"], ["LIEN", "Mark placed on units pledged as security for a loan"], ["NAV", "Per-unit price of a scheme, declared every business day (abbr.)"], ["SIP", "Investing a fixed amount at regular intervals (abbr.)"], ["STP", "Moving a fixed amount periodically from one scheme to another (abbr.)"], ["SWP", "Withdrawing a fixed amount periodically from a scheme (abbr.)"], ["NFO", "First-time offer of units of a new scheme (abbr.)"], ["LUMPSUM", "One-time investment of a single large amount"], ["REDEMPTION", "Selling units back to the fund"], ["SWITCH", "Moving money from one scheme to another within the same fund house"], ["CUTOFF", "Time of day that decides which day's NAV applies to a transaction"], ["LOAD", "Exit ___ : charge on redeeming before a specified period"], ["LOCKIN", "Period during which units cannot be redeemed, e.g. three years in ELSS"], ["STAMP", "___ duty: small levy deducted from every purchase before units are allotted"], ["ALLOTMENT", "Crediting of units to the investor after a purchase"], ["UNIT", "Smallest measure of an investor's holding in a scheme"], ["STEPUP", "SIP feature that increases the instalment amount every year"], ["COMPOUNDING", "Earning returns on past returns as well as on the amount invested"], ["DIRECT", "Plan with a lower expense ratio because no distributor commission is paid"], ["REGULAR", "Plan in which investments come through a distributor"], ["GROWTH", "Option where profits stay invested and no payouts are made"], ["IDCW", "Present name of what was earlier called the dividend option (abbr.)"], ["ELSS", "Tax-saving equity scheme with a three-year lock-in (abbr.)"], ["ETF", "Fund whose units are bought and sold on the stock exchange (abbr.)"], ["EQUITY", "Asset class consisting of company shares"], ["DEBT", "Asset class of bonds and other fixed-income instruments"], ["HYBRID", "Scheme category that mixes equity and debt"], ["LIQUID", "Debt fund category investing in instruments maturing within 91 days"], ["OVERNIGHT", "Fund investing in securities that mature the next business day"], ["GILT", "Fund that invests in government securities"], ["INDEX", "Fund that simply copies a market ___ instead of picking stocks"], ["ARBITRAGE", "Fund that profits from price differences between cash and futures markets"], ["FLEXICAP", "Equity category free to invest across large, mid and small companies"], ["MIDCAP", "Companies ranked 101st to 250th by market capitalisation"], ["RATING", "AAA and A1+ are examples of a credit ___"], ["SECTORAL", "Fund that invests in a single industry such as banking or pharma"], ["EXPENSE", "___ ratio: annual cost of running a scheme as a percentage of its assets"], ["AML", "Checks that stop illegally earned money from entering investments (abbr.)"], ["CKYC", "Central registry that gives every investor a 14-digit KYC identifier (abbr.)"], ["KRA", "SEBI-registered agency that stores investors' KYC records (abbr.)"], ["UBO", "The natural person who ultimately owns or controls a company or trust that invests (abbr.)"], ["UPI", "Instant payment system whose AutoPay feature is used for SIP debits (abbr.)"], ["OTM", "Single bank authorisation that covers many future purchases on a platform (abbr.)"], ["IFSC", "Eleven-character code that identifies a bank branch (abbr.)"], ["POA", "Written authority allowing another person to operate one's investments (abbr.)"], ["ISIN", "Twelve-character code that uniquely identifies a security (abbr.)"], ["TER", "Short name for the total yearly cost charged to a scheme (abbr.)"], ["STT", "Tax collected when units of an equity-oriented scheme are redeemed (abbr.)"], ["LTCG", "Tax category for profit on units held longer than the specified period (abbr.)"], ["STCG", "Tax category for profit on units sold within the specified period (abbr.)"], ["FIFO", "Oldest units are treated as sold first: the rule applied on redemption (abbr.)"], ["CAGR", "Year-on-year growth rate of a one-time investment over several years (abbr.)"], ["FOF", "Scheme that invests in units of other mutual fund schemes (abbr.)"], ["REIT", "Listed trust that owns rent-earning real estate (abbr.)"], ["INVIT", "Listed trust that owns infrastructure assets such as roads and power lines (abbr.)"], ["TREPS", "Tri-party repo where schemes park money overnight (abbr.)"], ["RBI", "India's central bank (abbr.)"], ["NSDL", "India's first securities depository (abbr.)"], ["CAMS", "Chennai-based RTA serving many fund houses (abbr.)"], ["MFU", "Industry platform for transacting across fund houses with one common account number (abbr.)"], ["IAP", "Programme held to educate the public about investing (abbr.)"], ["EOP", "SEBI category for online platforms that only carry out investors' own orders (abbr.)"], ["FMP", "Close-ended debt scheme that holds its bonds until a fixed date (abbr.)"], ["ESG", "Fund theme built on environmental, social and governance factors (abbr.)"], ["AIF", "Privately pooled fund for wealthy investors, with a high minimum investment (abbr.)"], ["PMS", "Service that manages a wealthy client's holdings in the client's own account (abbr.)"], ["APMI", "Association that registers distributors of portfolio management services (abbr.)"], ["APRN", "Registration number of a distributor of portfolio management services (abbr.)"], ["SOP", "Written step-by-step method an office follows for routine work (abbr.)"], ["ALPHA", "Greek letter for the extra return a fund manager adds"], ["BETA", "Greek letter for how strongly a fund moves with the market"], ["SHARPE", "___ ratio: return earned for each unit of risk taken"], ["DURATION", "Measure of how much a bond fund's value changes when interest rates move"], ["MATURITY", "Date on which a bond repays its face value"], ["YIELD", "Annual income from a bond as a percentage of its price"], ["COUPON", "Fixed interest a bond pays at regular intervals"], ["DEFAULT", "Failure of a bond issuer to pay what is due on time"], ["VOLATILITY", "How sharply a scheme's NAV moves up and down"], ["DRAWDOWN", "Fall in value from a peak to the lowest point that follows"], ["DIVERSIFY", "To spread money across many securities so that one failure hurts less"], ["ALLOCATION", "Asset ___ : dividing money among shares, bonds, gold and other assets"], ["REBALANCE", "To bring a portfolio back to its planned mix"], ["HORIZON", "Investment ___ : how long the investor plans to stay invested"], ["GOAL", "Retirement or a child's education, for example: what a financial plan aims at"], ["INFLATION", "Rise in prices over time that reduces what money can buy"], ["LIQUIDITY", "Ease with which an investment can be turned into cash"], ["CORPUS", "Total sum accumulated towards a target"], ["RETIREMENT", "Solution-oriented fund category meant for life after work"], ["LARGECAP", "The 100 biggest listed companies by market capitalisation"], ["SMALLCAP", "Companies ranked 251st and below by market capitalisation"], ["MULTICAP", "Equity category that must keep a minimum share in each of big, medium and small companies"], ["FOCUSED", "Equity fund allowed to hold no more than 30 stocks"], ["THEMATIC", "Fund built around an idea such as infrastructure or consumption"], ["DIVIDEND", "Share of profit a company pays to its shareholders"], ["BALANCED", "___ advantage fund: moves between shares and bonds as markets change"], ["PASSIVE", "Fund style that follows the market rather than trying to beat it"], ["ACTIVE", "Fund style in which securities are hand-picked to beat the market"], ["TRACKING", "___ error: how far a fund that copies the market strays from it"], ["NIFTY", "Flagship gauge of 50 large companies listed on the NSE"], ["SENSEX", "Flagship gauge of 30 large companies listed on the BSE"], ["GOLD", "Yellow metal that investors can hold through exchange-traded units"], ["REPO", "___ rate: what the central bank charges for short-term loans to banks"], ["KFINTECH", "Hyderabad-based RTA serving many fund houses"], ["NOMINATION", "Facility of naming who should receive the units after the holder's death"], ["SURVIVOR", "'Anyone or ___' : holding mode in which any one holder can transact"], ["PLEDGE", "To offer units as security for a loan"], ["PAYOUT", "IDCW choice in which the amount is credited to the investor's bank account"], ["STATEMENT", "Account ___ : record of an investor's transactions and balance"], ["SEGREGATED", "___ portfolio: separate bucket for a bond hit by a credit event"], ["OPENENDED", "Scheme type that accepts purchases and redemptions on every business day (two words)"], ["INTERVAL", "Scheme type open for transactions only during specified windows"], ["INSTALMENT", "Each periodic payment in a systematic plan"], ["PAUSE", "Facility to stop SIP debits for a few months without cancelling"], ["BOUNCE", "Failed auto-debit because the bank balance was too low"], ["THIRDPARTY", "___ payment: money from a bank account that is not the investor's own, generally not accepted (two words)"], ["CONSENT", "What a distributor must obtain from the investor before every transaction"], ["ETHICS", "Moral principles of honesty and fairness in dealing with clients"], ["GRIEVANCE", "Formal complaint raised by an investor"], ["FINFLUENCER", "Social-media personality who gives money tips, often without registration"], ["ASSURED", "Word that must never be attached to mutual fund returns"], ["SAHIHAI", "'Mutual Funds ___' : AMFI's well-known awareness campaign (two words)"], ["CERTIFICATE", "Proof of passing the NISM exam, valid for three years"], ["MONEYMARKET", "Debt fund category investing in instruments that mature within one year (two words)"], ["PRINCIPAL", "Original amount invested or lent, before any interest or gain"], ["BULL", "Market phase of rising prices"], ["BEAR", "Market phase of falling prices"], ["BLUECHIP", "Large, financially strong company with a long record"], ["MANAGER", "Fund ___ : professional who decides what a scheme buys and sells"], ["EMERGENCY", "___ fund: money kept easily accessible for unexpected needs"], ["PROFILING", "Risk ___ : assessing how much uncertainty an investor can and will bear"], ["REALISATION", "The purchase NAV depends on this: money actually reaching the scheme's bank account"], ["WILL", "Legal document stating who inherits a person's assets"], ["UNCLAIMED", "Redemption or IDCW money that the investor has not collected"], ["MITRA", "Platform that helps investors trace forgotten, inactive folios"], ["ONBOARDING", "Taking on a new investor: KYC, account opening and first transaction"], ["DECLARATION", "Self-___ : confirmation a distributor gives AMFI about following the rules"], ["SUSPENSION", "Action that can be taken against an ARN for breaking the code"]];
var POOL = ["4uc3A5077D437cD4x80A08a6A2802D0d22A1y51A48e2A3470D1a00A422bD1j00D5e19D0s05D3cb5D1efaA2s07D0y7aA2249A", "5hb2A1i12D5j80A2515D2j5bD1k19D4xd3A1140D3957D2f27A1r20A0r0bD3f14A1ed8D1pf8A3d60A1n67A3mb6D3744A31d3D", "5462A5c37D5991A4t3cD3z1aD4e03D4n83D3wd3A0tf0A1o16A3q33A36b5A2g71D3m02A38b8D0rbbD3ab0D1e25D3b41A2d20A", "3wd3A1z68D56b2A2pf4A4942D1j42A0n36D0c3cD1s76A3390A4360D35a4D578aD2d39A2j04D0259A0o00A3c0aD3k18A1q00D", "0m40A2q20D4n07D5024D5i92A0q1bD4786D4xf1A4166A59c3A1f98D0307A3622A3bb3D2gc1D2v29A1e73A1503D2h00A3d22D", "09a0A0i31D2q43D3y75D3z4aD0g18D2pd2A1o15A4f16D2ff0A2y41A37c9A030bD078aA474cD1424D0rd7D3ne7A0s36A2z22A", "0me0A1z68D4xc0A2m70A0b93A0g0bD0k11D2751A2037A2o04D2p09D0z02A4vb6D2z56D3107A3m70D1na2D167aA0s20A109aD", "5030A0h01D3x15D4t84A5f17D3v5aD0cb1A2pa5D0kd2A3170A15d8D2c59A3lf8A5823D00d2D3ia1D3bdbD4201A1ndaA1d64A", "28a0A1i04D4x67D0930A3rd5A5d60A0814A0m4cD2hf6A4y59D4f90D2401D0uc5D0292D0r83A3ge0A3f52D2e10A2y87A0019D", "5582A0935D5f27D2n6bD4pd0A1hb0A0m20D0e59D5j03D4q03A0ud3D08f3A1n37A2cc7D00d1D1x0aD3d20A3357A42c9A30a9A", "0l41A4045D4cc0A5673D5i41D5d4bD2q19D59f2A2kb8A1b19A0g20A2wd8D0295A1675A3k06D3ja9D1v04A3680A3b1cD1n01D", "5172A1k4cD4738D1392A1175D3w32A3t04D09e0A3cb4A2q06D42c3D5g1aD2r80D00baA0v19A1u06A4f11A1vdaD1n53D0ydaA", "1953A1a06D2530A4431D2853D0p85A47f0A4zd0A3v14A1p7aD3x58D2x0aD4yc6A4facD0u0aA3nc9D1nb3A1e3bD1510D0470A", "28b1A4x64D5i1aD17e4A1892D4g57D4935A0o2cD4h61A5214A5b01D007aA3g01A1076A3p20A0sd0A5707D2s23D34c0D1vd8D", "0l90A5455D55f2A1118D4031A0g52A0eb0A4gd3A471bD2h13D0w16A0x70D5801D0o9cD1u70A37baA3193D0zd7D2s36D102aA", "5j53A2j18D2594A0i30A4784D4l11D0ke4A1ac1A3p05D0vb1D0nb7D4j78A3u17A1413D3253D5e4aD10e0A3860A3f36D31a2A", "4r43A0p29D0k3cD1f74A1y03D2h77D0jb1A3z01A21a5D2m31D2793D1606D2o26A1ve1A3ef4A1065D3270A2s22A3d90A1tb9D", "5d92A5b62D3y3aD0h4cD4e64A1i27D0p85D0a21A4t41A1xd7A2301D3e05D4jc9D2500A2s71A33e9A0zf5A3g44D0u39A2v19D", "2mf4A5558D4683A5h0bD4m60A2q21D4q21A4z56D4gd4A3a05D4203D0y4aA3300A16b8A3ka4A2g17D1r53D370aA3g84D1qaaD", "1z50A5d41D4m27D0p75A0b0bD0md0A4p34A56b4A2i06A2f53D4h96A2yb6D3fd4D3h14D1pabD0212A3nf2A3081A2s12D2xd8D", "0c71A0m37D2j29D5i35D28c1A2a42D3s0bD2kcbD4yf5A2u90A1y05A0u40A1qb3D31a9A2110D2620A07c1D1n02D3859A4k44A", "0c80A554aD5b64A5131D18b4A4ud3A4440A4503D1a01A298cD3473D1rc3D3mf1A1223A1q0cD3jd7D37f7A0166D3kb5D3e60A", "5i41A4646D5443D0d39D561bD1k01D5320A0h01A1cc0A4o90D34d5A1pb9A3ka5A1vd5D3j82A3i08D1n06D2zf5A3g79A1mbcD", "2m70A2n10D1z14D4a93A5b78D52c3A1a54A3x3bD49e3A2h36A0q12A3cb5D2e30A07daD0u7aA3lc3D2g52D3nd1A30c1D1r09D", "1992A4r39D5j34D4x57D5f72D1b39A0n2cD3v40A2102D3e70A1j70D5i00A2976A3b05D2de2A1sc1A3te7A22bbD3025A0520D", "5i60A4928D0m62D5582A4ub0A0id1A4p3cD2i10D3v34A3ab9D4zf4A2g0aD3090D0va6D2s43D3t06A3310A018bD1ef0A0xaaA", "1i51A1334D4s0cD5i90A2m11D3s10A5678D4g0aD0qf2A1lc6A2o56D35c3D26d1A3j05D1e70A0792D3d28D3b30A0r08A1536A", "5482A5514D4l68D5j40A087cD1f8aD3y76D5c22A1i00D4f72D3i0aD2ff1A1v1aA3m0cD0568A02d3A1u02D3b10A1ne9A1tb0A", "0g81A5605D0e20A4t82D1804A4b6aD0bf0A3s58D49a4A2o60A45c0A0a40A316aA2ca0D3b6cD3d40D4f1bD3049A3ea4D1ed6D", "2860A0926D4602D4mb2A4359D1z02A2j24A5620D188bD271cD02a4D39d1A4254D3009D04c1D49f1A1xd9A1u4aA2w45A1495A", "3w50A1i33D4ra3A1a08D0h76D0q14A3s8aD41c0A5380D4a0cD1ld8A5g31A4276A0006D2w12D2480A2xccD03f5A3837A0x8cD", "0jc0A4986D25a4A1fe5A5422D3968D5040D4u3aD2f32A4f8cD2k67A0305D0n52A2e70A5814A1u5aA3p74D3h3cD36c3D31f1A", "1ia0A5949D0a84A2f60D2555D0p52D0ta7D4zf2A4s07D1xc5A5f20A4206A1pabD2u04D1610D15d7A3p49A0f1cD311aA0055A", "13e1A0g52D5i80A0q18D5f46D4711A2a34D511aD2qb5A4u6cD2980D1r31A1t3aA14c4D3105D2ud8D0y60A07daA32faA2w6aA", "3wc0A5b49D4ma0A4467D1z14D2n22A3z10D2747A493bD4a22D1r76A22c2D1ge1A1v62A3b06D2b05A3e54A3te7A05cbD1027D", "55b0A5i12D5d56D4d84A4r4aD3y12A4sf3A5f50D2p48D2ld8A02d3A0115D3865A2e5aA2v74D0y17D060aD102aA3330A3e4cD", "51b1A5d18D4u65D1220A3y41D55d2A0jf0A3r43D403aD1s97A3a06D1x04D2d02D1vccD3p70A2u10D0s83A3j6aA168aA153aA", "0951A1208D2j70A513aD1f92A3y04A11c4A3r8cD0q60D0jf4A3a24A1693D4276D1v33D0f01D3i11A3t0cD1tb5D2yd0A3d30A", "0981A3w67D5b2aD1873D4375D1a51D0i22A1h44A1q50A06a9A45abD3nd9A0x02D04f9A1u02A2z07D4pc0A3uf0A0u0bD1609D", "51a0A0m61D0h29D1z83A3z0bD1226D2je1A2q05A1f20A1g48A1vd9D2d43A34c1A3j21D0502D1wd9A2wcbD1500D1x64A10a8D", "5571A3y4aD1z64D08f2A2rb2A4717D4611D4024A5cd0A2f57A1019D2wc0D054cD0x9aA4k93A1v30A30a7D1p0bD3v9cD1n50A", "0990A0c26D0d23A0l1aD4t60D0e41A4l64D2q88D2901D4e92D2kf6A2g01A3pf1A0469A1o6cD360cD15d8A1m72A2u64A2s08D", "1z71A5616D5d32A1i18D4x41D4s13D2hd0A2qb4A4f0aD2e5aA16baD0x98A3hd9A3fd4D4vf4A3d09A1j10A1d5cD10d7D1u01D", "09c0A0h79D2me1A4na2A5040D5104D2012A5f54A190cD1l38A4h32A1nc4D0072A042aD4252D1056D2t09A1t87D01f9A1sccD", "0940A4446D4g81A0e09D3x72D0l22A3rb2A561cD5a99D4fe4A2005A2l10D4jd9A42abD0zd7D0502D3014D2u8aA1ee0A38f9A", "3w63A2854D5437D5030A0m93A5hb3A4111D0o0bD5914A2id0A1rc1D39baD3pf8A374aA4jbcD0718D2uf0A0rf4A0106D3123D", "46a2A5445D4484A0h72D192aD1fc4A0950A5920D5g13D1g27A2de5A03f1A0u6aA2208D5e06A0212A2z0bD0478D1r3cD3bcaD", "25e0A5c77D2j84A0m04D0j3cD4a50A0cc0A1q91A1z19D4k21D1519A1681D3d04A3c36D0wa5A05baD3893D1bc0D1n72A2w68A", "0l70A0b70D1252D5i08D3w32A0h10A5c6aD4x55D1sc9A39a7A3bc5A04ccD3254A062bD05e4A30a7D1c08A1e6aA1601D1n6cD", "1ia0A0q36D4m40D4882D0e53A5904D0g48D0p13A4sd4A1j7aD09f0A0r94D4285A0732A2t0aD0xbcD3d78A2v07D3e60A100aA", "5192A0m53D5508D1132A3r65A2n86D1z10A5d10D2q8bD0o1cD56c1A3hf4A30e0A1ce8A3jd0D3p03D0s16D1sc9D2xbaA1472A", "54a0A3z58D4850D46e0A4074A0d3cD250aD2n04A2q52D3v25A4zc5A2e26D0352A0zd3D2k96D2daaD1658A0733D1g30A1470A", "0qa4A1767D594bD1871A0m25D0952D21f0A1231A4t09D0k06A3ad0A3990D0a99D26d9A1bccD15f8A0413D3g0bD3010A1s79A", "2890A1376D5d18D1z51A3wd3A0k04D0j60D3q36A5a01A5b5cD0282D4k18A4gf2A1u36D1r21D1e3aD3784D1xb8A3j30A077aA", "1a94A4u09D0g70A3v70D4e42D4c13A405cD1o34A2ic0A1b50A1030D1qc3D1s06D4od7A13f1A1n98D5eb7A4j57A2v55D0404D", "5582A195cD5408D4ra0A4s34D5915A1i30D5dd2A2f36D1sc6D3dc8D1e62A2sd4D3g42A3066A065aA3fdaD2k0bD5ef1A2zfaA", "5ha1A4s72D5c39D5542A1o95D2n75A08f4A0f0cD1806A52d5A2r04D1h27D366bD0xf0A1622D2420A3h80A3010D0w60D1ec0A", "5d31A282aD4r36D5902D4qb0A1h54D3z10A1i40D0j68D1oe6A02b2D2z5aA3o5cD3e90A1sccD1000D3fe2A2wa8A0u64A1496A", "5dc2A0d5aD0c46D0ja0A416cD2m80A0m40A4p18D0f25A2413D1821D3mc8D00c4D3105D1l64A3221A07a3D2x04A1qe1A0reaA", "51c0A0b76D1af3A2j71D4393A1k24D0g4aD4608D1802A4i02D2b24A0s30A2s44A5g10D2vbaA326aA345cD1na0A2zacD1xb3D", "5hc0A2m75D0ka2A4r13D5b21A47e2A1z40D4j25D5275A192bD0r67D163aA3p59A1579D57c2D1b82A1408D1n27D4v07A2sf0A", "0db3A0m65D0e4cD0j62A54d1A500aD5531A2l23D2a14A3uf0A3d11D01b7D06b1D2p38D2x83A3jd9D35f9A2edbD0r0aA3e95A", "2j74A4s06D4x6bD1220A4i45A4c69D4mc0A5a95D3422D4g10D2oa1A3yf1A2eeaA1l05A0wb7D26b0D0492D3gb9A5g98A3109D", "4683A0m69D5fd4A2806D0i03A4b3cD0q41A4gf3A1h24A4o64D1831D0tb0A2xb2D0ra0D0za8A2cccD3m63A1543D2sb7D3i70A", "4040A3w15D0b82A0c03D0o10D555aD3vf4A4b67D05daA4r4cD39c4A2y01A4v08D4p17A010bD3522A3tb4D0va9A07d2A06b2D", "5644A092aD4362A4qc2A4y88D5902D4m16D2n64D252cD3la1A2pe6A1t16A4v20A2u81D2v01A4o20D1bc2D0uf0A4kc0D2x98A", "5j53A560aD0907D5282A2r03D5ia0A0t05D5h40D3q84D03d3A30a8D3679A2p7cD2u19A012cD1tc0A02a6D3icaA1v21A3m37A", "5d51A0g49D5442D2ne0A5i24D3w27D0o0bD3ac8A1y06A4e9cD1b71A42c6D3j29A0sa7A3ed0D0522A1teaA2z09D1na0A0080D", "0i53A4r55D0e09D3zb0A40d4A3r53D2m50D1o99D0g22A4b02A0298A34bbD384bD00d7D5870A070bD0r79A3o47D3gd0A2lf6A", "4s41A3y47D1333D3w31D0l49D4y05D0g10A0oe6A4q7bD3059A0480A3l2bD3jb5A1c85D3i02D3pa9A06c0A1t2aA3876A07c2D", "0l92A2m4cD0j59D09d0A5j23D4u65D4bf0A1z27D2570D3m70A4901D4i36A1j01A1019D2d20A3d19A3i0cD0w43A0sdaD32faA", "0d50A0g47D1993A0p7aD2nd5A1300D4m20A2205D4o04A2p70A2193D2zdcD0z02D3hd5D2t77A35c0A0k91D0sb3A3252D00f0A", "0m73A4u6cD2834D5930A3xe5A1a90A4b60D3y1aD4s14A4f82D2i02D2lb4A5g57A04c9A3b20D2g1cD00d6D1jbaD3id2A5e00A", "5572A4m63D465cD56d1A1if0A1k18D2m43A4190A4l20D5b14A3mb3A0z36D4oa7A2s05D3nb1D1nb6D0u95D1523D07caA1t50A", "09a2A5407D5581A5b05D1903D0p19D2fa2D0cc1A250bD4te0A3h71D0601A2u01D2e55A329cD1e0aA2v41A3fc9D3d20A1s62A", "5190A5032D4x6aD5975A1z42A567cD5c60D4598D2r96D1d0aD4af1A3517A370aA06d3D1436D3c24D1vb4A3i30A2zc8A32e8A", "0gc3A2j74D56a3A4m16D0912A1y18D0203D4hf1A3s65A1i41D1x1bD2z3aA4k51A0n6bD1j98D3k90A38bcD5889A3ib0A07c6D", "4r60A1263D54e2A3z16D5108D59c0A2r31D4e8cD4312A5e33A58c0D0788A041aD14c9D2za2A3f2aA3ba8A1w0cD037aD3lc9A", "51c0A4u47D4084A190aD555cD0e51A4l04A2o21D5fa1A09f2A4p13D2s23A4i27A2wa1D2ubaD1s25D0770A3p75D3hc0D3n49A", "0992A0c0cD5634D51b0A3z06D173aD4302A1o32D29a1D4fe0A4t08D3db8D3ed8A0z30A2z70A1u50D2eb6D1n52A154aA0y6aA", "1i70A4t76D4650D41b4A4hbaD4q93A0249D5642A36d5A2xe9A2906D3024D3ae0A4s00A0f26A01c0A0473D3h22D0u00D266bD", "3w60A0i05D5582A407bD1f03A0ed5A08a6A4982D3r01D4sf1A0g23A4fb0A01a9D2290D0457D571aD581cD0s41A0088D1m10A", "1i31A3w03D0l52A5671A4s5bD4376D0bf0A4779D2nb0A3y01A1d91D0wa4D0xd5A1s0cD3e95A37d0A3f57D1l1aD07c9A3235D", "5h71A1373D5be0A3r09D2p47A1i90A28c1A0a15A3480D04caD0t05D3i2cD0yeaA3541D1r33A3dc1D3j50A0n66D0xdcD0s03A", "1331A0h17D3x60A0861D0d93A5159D3sb0A4u1bD48d4A3003D55f2A4z00A0x40D2z55D154aA3i00D3819A3j57A0y95D1w53D", "1ac3A0b46D09a2A5h40A4734D1820D4b8aD0f22D4u1cD3se5A2j08D3g28A0t06A06dcD1v06D2k13A155aA0r86A3ec3D3jd1A", "0i73A5j15D2j53A5a7aD23a0A5137D09c2A1a20D4facD2mf4A2243D1013A2dc2D290bD5828A3ie1A0197A0u0aA3119D006cD", "0cb1A091aD4a95A0874A0m61D0p45A5012A4uf0A2yd1A4j12D231cD5730A39b9D2w93D3n70A30e9A0w04D0xdbD1x76D2u64D", "54a2A3z62D0l04D0me1A095cD0b04A1i20A5d4aD4b46D3s40A1gc0A2f78D0758A0rd6D2s70A3eb0D3200D2v90A2u02D166aA", "0980A0l0aD5550D3z13A4b35A0o72D4xf0A5955D3u3cD0ta7A20acD5763A3vd6A2s13D1ub4A0y58A31d2A0717D16caD58c7D", "5j42A4n09D1222D2b67A4z91A3u95D2405D4u3bD0od1A0k01A3444D0ub0A5gb7D1v09A3of7A1wd9D3624A0498A0r67D2yc3D", "5081A0i04D4d56D4111A5c72D1934A2o58D1oe0A432cD2ea0A2p0aD0kc5A2302D3nc9D1019A3le8A3kd0D5e41A38cbD3fb2A", "4r40A3w07D1i71A1163D1800D0k39D19e0A4i00A3tc1A4q0cD2uc7D3d09A2s25A06c7A4j95D3392A0u23D000aD1599A3j9bD", "0d92A3s43D5939D1975D4yf0A4d50A1h06D5h13A2b1cD1g41D4o87D4fd2A06d0D00d2D3g03D3b38A3n21A42c7A0y34A2659A", "4m73A5028D401cD3r43A3y6aD4s74D2rc0A5f50D1k03D1266D3s10A1g01D3a92D5819A22f1A2x06D1vbaA2te8A1nc8A0798A", "0c82A5i04D4049D4c00A4q66D1321A0he0A51c0A2757A1842D337bD38caD2u18D32f9A37a0D2edaA3q1cD01a6A3k1aA0wbcD", "1ib0A4655D2m54A5b0cD3z62D4484A0l30D5024A1s07D35a9D3l5aD0w78D2g30A0td7A2labD1xf2A0801A0xd7D38d0A0uf6A", "1980A0g34D5bc4A2n30D5h16D2513A4s7aD2re4A0t63A2q82D3y4cD390aD3k08D1bb1A2ze0A1vc0D0y42A1u39A2g34A1n88D", "4083A0g03D0a69D2912A4q2bD5346A2387D4k50A3331A1s31D1qd4A1v07D3036D2wd4D5885D1rf3A0219D0ub3A0sc9A14a5A", "12d0A4666D51b0A0j32D1a60A5b04D5c18D4y00A4tf4A4w37A590cD1o1aD2430D3p23A42cbD2x01D1m90D4j98A3g7aA0r44A", "4m50A4x56D0c33D3z21D4u49D47b5A1z6cD5883A3l27D5326A3mf9A0z1cD2te4A15c2A1020A3k02D0600D3n33A0v02A3b09D", "5472A5d5aD5113D0pb5A5hf2A4a2cD4s30A2500D19d4A4l12A2da6D3l97A3365D1b57A2e2aA35c2D3jc0A31d7D16c0D3f78D", "4u80A4986D0i34D5042A4b20D0ec1A4ef6A5a02D0f17D1f11A2t19D1h9cD3lcaD0629A3md9A0y05D2d67A26c3D22a6A009aA", "1ib1A4656D5f6aD0q94A3w31D1hd2A3a64A0a04D0t12A1e94D1l8cD3ed4D3007D2c27A2x70A3f07A0729D1m43A5848A2ed8D", "54d2A4u45D5d41A117cD5i07D4yf6A0o0aD1332D5a12A2p84A3c14D5709A10d9D4j89D1b65A0z80A3h2aA31c3D2350D0ub8A", "1z71A0922D5592A1f98D3x0aD40d3A2n24A2af2A4r01A4f7cD4155A3o40A3cb2A33baD3d30D1r27D07a0A36a0D0u79D3id4D", "5442A2m34D1i4bD0qd4A0p49D25f4A4a22D0l36D2e20A0580A3a00D0y62A3l99A0218D3617A2u80D29b1A1cb1D3hd0A2xd9D", "5f54A1326D5130A0l5cD1130D5602D2n19D4ud3A5074D4bf2A0n11A3719A02a9A1e78A2sb8D3ia0A3e0bD3k9aD5g93A0ra2D", "5i72A0m6bD3x72D1a08D4r30A2q54D0fa4A3o36D0tc6A39e1A0c30D3305D0207A3603D1xe9A2ed5D3158A0r32D0s52A35f5A", "0cd2A2858D4rf3A5jb3A5i1cD0q90A2j13D5d01D4d15A2217D451aD028aD2s77A2v75D1n53A3b35D0000A32b5D3470A1535A", "4m63A4s6bD4g03D5i91A5f57D0c39D4p22A2000A3s85D3c38A2hf4A3t51D0793D1b00D0yd3A2s1bD1m16D0v18A3i71A0seaA", "5h70A3w60D5c65D4b17D1a34A50c3A2q14A0b7bD1o56A53a2A3tf0A26b9D360aD0xaaA2v62D32e7A3j8aA42c3D2e15D1s3cD", "1152A5449D0q25D47c3A0i03D2087A4qe3A2b07D1n16A1b90A3c80D2wa7A0s02A15c5D593cD2edbD2t30A1p10D1w23A1492D", "11e1A5f78D44c4A4q4bD1k82D5452A5644D4n16D4a12A3oa2A1p39D3k9aA2x7aA1432D1n35A2u30A0s08D0ub0A2z03D4ja0D", "5470A4632D1209D0d12A2554A1d75D4720D4ab4A35b4D2d94A0me3A0c2cD5806D37dbD3m30A2u35A1ud7D00b0A0uaaD0r50A", "0c62A5644D5hb0A430aD2q70D3r13A2o93A1g06D3o42A0736A47e0A1p49A2u22D0z58D58b2D1e98D1u62D1m04D0y70A1t8aA", "5490A3w68D4m33D5131A550aD1i10A21e6A5g86D3y61D068aA166aA0k60A38b6A0w14D108cD1500D2z40D37caD3hcaA0u78A", "19a4A5j3aD5964D3w27D4q3cD4132A4pd4A2k72A5072D1j03D3d01A2nf0A3180A0o20D1l15D2uc0A1mc8D2e66A14d5D1s87A", "0981A1905D0q44A1209D1i21A4m62D0n47D2ld2A0284D1of0A0169A30b4A2n00A4t6bD58c9A1e0cD3pc9D0zd0D16f9A3121D", "5dc0A0d63D5531D4s41A4m06D1kf3A1304A1766A0a85A2g5bD020aD1xa9D3f3aA3l24A3ca9A2eb7D3d90A1sacD0sa5D2w2cD", "3y90A0q21D4c86D1zd3A597aD19f1A0bb3A1733D4043A4y0bD4m13A2o06D3173A1ndcD3j48D3gb8D3e67A1e08D0720A2v9aA", "4c44A0g37D4709D1f15A46c0A5d52D1ya6A5ff1A1a60D4f15D0j6bD32a2A2y22A2u0bD1x85A2s72A1m03D1p00A3c00D31a4D", "1i91A0l4aD5034D5id1A5d17D1202D4f70A461cD4t10D3a25A0tb0A1n01A0sd8D0r66A2rf3A3205D2247A1mb9A3k09D24b5D", "3yb0A1z41D2m33D5470A4316D5c10A1h96A0p45A24b5D596cD1ce3A02c9A222aD14c9D0700D15d7D3j04D2z91A2d29A10e9A", "5172A0d26D3z3aD4m43D4u20A18d0A0j78D43f0A0a01D5g4cD4291A1tcaA16cbD1x28D1wb1D0701A2vb8A3keaA1014D0yb1A", "0c80A0l53D1109D4u30A5061A4la1A12f3A5411A5jc2A0137D4z1bD0xb9D0z20D1eabD31dcD4ke0A0r70D3t05D2waaA0y49A", "5450A2857D5572A0i20D3r04D3y20A0kd4A432cD4y99D4972D4x00A3ge0A2d75D24b4D07f3A0sf9A003aA1b49D2z1aD1nb9A", "5jb1A0j72D4458D4854A4x0bD1232A2j14A4ae1A5a96D3h94D0022D3i72A0790A2u20A2laaD3370D158aA1456D3td8A0u01D", "0l82A4m57D0hb1A284bD4q05D5j03A5f21A1769D0jd0A0e01D2343D2gc0D36e9A3349A1t0cD0sf0A2x53A31d5D14b3D01c9A", "4q54A4x55D0d1aD5670A50c4A0k77D251cD1cbcD0b62D1y14A2430D3430A1xcaD1s89A1v18D3n36A2t02D00c0A2690A2c00A", "0c50A1k06D5j50D2j00A1123D3x35A3v92A1i0cD3ub7A5hd0A0v30A2waaD0476A24b4D2397D1r19A3hf2A0rd9D3278D3f85D", "50a1A0i12D3x86D0c32A1af2A2bd4A4b3bD0t69D4564A1z10A5600D2w57D1s84D3n55D3b99A1bc8D0ra1D34c0A2z60A315aA", "4474A3r3bD4378D08a2A0qd1A5219D46f0A2a42D4n40A1g18A1100D4y20A4a00A0124D3fb1D3994D3g9aA14b8A0w65D1n37D", "5j72A5157D44a4A1k0bD28c1A1924A4oe5A2192D3u05D4z22D0159A3i64D1p03A3p30A5h10D0x09D3g44A339bD1me0A0349D", "55a1A5f41D122aD4z37A4m63D1908D4y86A2lf2A4g05A0id2A1y40A1rc8D3bdbD0s05D1q45D3c2cD2h10A2v02D0zfaA1j67A", "09c2A0l4cD2562D4m91A4r43A4d86D0t07D4z13A191aD2460A3ob8D1l78A4i30D2zc4D3mf8A1u30A5ge0A2sd0D2xb0A1504D", "0c92A4u6bD0b64D4470A5626D4m43A2a30D4od6A1s1cD1d04D0q00A3k26A3sf5A4k02D2kb9A0w3aD2092D4219A0yb0A1b28D", "1z70A4377D3xf0A0d33D2a10D5ab6A4442A4l6bD4010A2pa9D3e96A3b02D053aD3fa3A4p05D2wd5A1sb0A5790D2vd5D4jf9A", "1i91A0904D0m1bD5001A0j37D2r51A4g82D0h30A43e1A3a59D05c2A30b9D06b0A2ub0D3cc8A3g51D0xd7D2v29A22cbD3h73A", "5190A1a52D0i68D5dc0A2n84D3y20D132aD4d34A5ae3A2p25D5e54A3008D5f03A3j8aA1d8cD105aA2s37D2w03D0477A1v11A", "4s13A4308D4451A3y56D4834A11a2A0q7aD0n22D1k83D4ze7A10ccD1dc6A1x88A3480A1571D16e3A4jc0A1e3bD0uc1D3k14D", "51a0A5409D4r66D5h42A2513A1k51D5c73D2re6A2lbcD2paaD5366A3jc6A0x5cD1ud2A4jf3A1660A1t03D3b34D2x0bD1e88A", "3z91A0m0aD1227D52b3A0i41D4n61A4gd0A4705A3a43A2gb9D1l03D3579A0zd4D3i59A2p20A226cD3pd9A14b3D58bcD1n10D", "4l40A4n02D0945D2a22A4qe4A4e88D2q02A447cD30a7A0f72A2xb3A3na3D1k3aD0sa1A5858A3jc7A0540D4t81D0r24D31daD", "4m42A2m08D4345D0h81A5fa0A3y14A2r02D2fa7D3uc0A4re0A1w20A423aD1v20D22b9D0u04D2s68A0700A3161A060cD1xa1D", "4xa3A4u13D4082A4s20A4b45D4110D2o08D1h06A4z0bD2h9cD52e6A15aaD1p52A4v58A58c6D0rd8D1u3aA2rd0A38c0D1jf2A", "5451A090bD2514D2m90A3x12A2b97D0t70A2470D4md1A4030A2sc3D0478A1db6A1q10D1xd1D103aA26c5D3kb0A1ndaD35a9D", "0lb0A3z58D0913D5he0A4c81D5412A1206D4e0aD3v0cD0s38A0xa5D3bbaD0v55A1098A1c40A2c30D0ud6D4k85A3fdaA3162A", "4n83A3x39D1k35A4765D4l0cD40c0A4a43D2ra5A1860D1c56A57c2D3l0aD1x51A2i06D2312A2kf0A389bD3m21D2xcaA0730A", "5j90A3z68D5562A0g30D250bD1i12D2rf4A4y45A4t24A0f84D4805A17c4A0w14D0745D0r86D0s12A2x8aA3j32A1o8cD1saaD", "3w93A2854D5i1aD4b33A3x76D2q08D0b10A4p7cD0471A2950A3ld1A3098D2zb1D3kd2D2c00D1s41D1ne6A145aA0sf0A3667A", "2870A3y77D5bb4A2r39D5903D4f42A0ld2A2930D0e21A35c3D4i07D3tf7A1j72D1005A4pf0A3991A3k59A1n25D3d2bD3hd0D", "5d62A4u6aD5156D1k32D3x44D0pd0A092cD0818D0k12A5gf3A4z90D1s35A00e8A0x70A1ec2D5e05D3k50D0sfaA2lb3A3g48A", "1ib1A5511D5c7aD5id2A2a40A0m2cD3z24D1073A1e23A2y94A1w03D3gd3D34f7A3of1A2v3aA4577A1b49D2u36D1ndcD0005D", "5i72A5457D1i91A0c1aD11f0A4gd5A2832A4l51A2d17A2t02D1002A2e81D2ib3A1w15D330cD2zd1D32d3D1n94D36bcD145aA", "0c62A5i39D0g02D3zb2A0p94A4806D09d0A5f60D5904D4p1bD2zd2D3n06A1of1A0x00A3h19A0w00D16b7D0026A4k48A1496D", "5452A4u1aD5j91A5i4cD0g22D4b14A43e4A1870A3304D1td8D3c96D2y38A0306D0s40A1c00D4sb0A3jd4D3n74D3pd1A3bcaA", "0990A0d19D1i47D1k70A2804D3s24A4cf1A2md4A1h8cD3u40A5600A0nbaD3o72D0yd2D3b01D3g59A04b5A3m4bD0z20A3i90D", "1383A5c15D3z63A4l8bD4be4A0g30A4t31D11c3A1y12A39a8A37a3D0x10D2u70A4y1cD0089D2d02D3b4aD3250A2v2aA3e0aD", "4q40A5127D4ba0A2542D5h64D5ae2A3w60D3p86A5422A081cD4f2aD0602D2415D1nc6A0502A0289D2yb9A35baD3hdaA3e99A", "4370A1z06D4g05A5364D3s20D1h44A0dc3A1f24A4b6aD2j6cD2132D58b7D1qe5A2k0cD1pa1A1n96A04a1D1430A2u09D2sd0A", "4xa2A5j34D1a52D4n54A1k88D5fe4A4y4aD4a30A5c00D0328D3810A3428A4j76D2e8aA3cc6A2uc0A14daD0sdcD3i74A0w6cD", "5482A5109D5674D0gc3A53e3A0l0bD0a32D3951A3ob7D2905D2g34A3290A0212A1r76D0n91D31bcD4f17D3fb0A0630A0429A", "4xe3A0c5bD1a79D2ma1A0m34D3v71D5357D4a32A3503D4610A0384A3i5aA4k10D1vd0A2s53A26c3A0xd0D0ud7D30c5D3180A", "4xb3A5j45D511aD0h90A4g25A0p07D4n81D4902A17f0A2ld4A3tbcD3d42A2223D07daA4r0cD3465A0wc0A0u73D10daD3g98D", "1i81A0j1bD3w17D4g62A5342A4b81D3u23A39e1A58a0A4vc0A4n89D0064D4zc6A15d5D1qf7A1b85D0wcbD1s39A2v04D3242D", "5d80A5668D2q13D2ae4A1121D4813A3984D086aD4x43A1sb3A2xa0A4h0cD0435D2p76D1g09D0s37D1431A156aA2sbaA3i9aA", "5591A4x68D0gd0A5i2bD0k36A3z03D5d10A3yf0A1f75A4v52A2p10D5e59A3ab5A2x71D0sb2D15b1A1676D0r05D07d3D0yd6D", "5ib1A5d2aD0l16D0j20A2m78D51f2A56d1A5904D2j00D1312D164aA07dbD3c28D1o4cD14b5D0z92A3180A2v03A1s69A3064A", "4q72A0c43D0q4aD4ca0A3q26D4fd1A1718D4d30D4j99A4k28A21c7A3t5cD1mb8D14d1D1v48A4521A3hccD3geaA3b6aA2v02D", "5151A0957D2859D5j03D1221A08b1A4r03A3vf1A453bD2rd1A2fa7A1pe9A2d45D059cD1s90A2u11D2w71D310aD0095A0r08D", "51c0A5j32D0c54D5f64A120bD4te2A4c39D0a16D4811A3096A0430A1p30D1q09A0371A4ha0D00baD3548A2sbaA3i87D0y11D", "0i51A0p54D2556D4r2aD2j02D0k10A5558D2pf6A4n30A07b4A3d00D168aA4k39A5a8cD1l2cD3b37D5ga0A00daD2ud8A0r80A", "55d2A5i34D0j42A5h19D4702D3v91A0kb1A2p27D2m5bD4d00A1n21A1u70A2xd3D28f1A3a30D3n18A1005D0ybaA3197D3bd9D", "51a0A4475D4be5A2n89D5h31D1o87D4a30A407cD4i04D0t04A5309D1t70A4v58A1j38A2v50A3q0cD2c26D02d2A317aA3583D", "5432A0m32D2850A4x70A0j20D4b78D4q92A4cd5A2n1cD3db7A35c6D1m17D2g05D4v11A2y09D2edaD3ef9A3j08A3nb1A05bcD", "0md1A0d68D4ra0A5f34D5j33A3z0bD1h51D4gf1A2q05A3l26D3876A3981A26caD3k13D0ud2D326aA0r29D2x21A3711D2wcaA", "5530A4m32D5660A0c0aD13c0A0i55D0e85A0p80D3xe4A1806A3b0cD1610D3f6aA1wdaD1v4cD428cD3la5A3m10A2x15D07e0A", "5580A4x0aD3s85D4m23A4d42D2j02A0h50A5f1cD0ob5A39d2A45a9D3630D4we7A1n06D2tf3A2u77D2eabD3e80D0ub1A2z5aA", "1i91A545aD0g35D0ce1A3w27D4n22D3z0cD0fc0A2660A1ub9A1b55A2y20A2k10D3p09A3869A2x37A0603D3g0aD5ec8D2vd6D", "4xa3A0g2aD5536D4d60A4r01D2m63D0m33A4y1cD1g03D5213A2le0A2ec6A3i89A1ud0D10c2A3b17D37c8D0ud8A059cD3h85A", "3w13A4318D4q60A171bD4a20D2j94A1i42D0gd1A4nb2A1o06D319cD0n44A5af0A1m3aA3n04D2l78A3bd9D1rf8A0386D0ud6D", "11d4A4x57D3zb2A4l8bD4352A5f72D4815D5i31A0i13A3of8A3l89D1092A0yc0A1bc0D0322D1cf2A1t5aD000cD3e70A0v60D", "09d2A0l5cD2j84A0j08D5f01A0h52D1723A4q26D12f3A4za5A1gb0A3ea0D3i6aD0u80A3dc5D3n74D2648A3650A0r2bD1q01D", "5182A5008D4x63D2q13A493aD1960A0ce0A2r90D5h3cD4w33A1gc2A0313D2721D02b8D2w87D0ua2A5e56D3icaA2s58A3la9A", "0ha0A1a77D4u71A5i0aD0jc2A4e18D4711A09f1A2g05D2448A1u2cD3k53D006aA1c31A2z55D102aA2c09A1pa5D2w51D32dbD", "0c92A5i56D2579D540bD2j33A0i13A41f0A1762D1hd3A0264D33f8A5308D38b1A2x33D2vd1D2g40A4o10D0z6aA34cbD1vb8A", "5452A0m18D4ua0A5671D3r06D12c0A0h1aD2nf0A1j14D5d4cD3a80A2y22D01e9A3278A0y20A0400D1t00A3618A1mdaD31a9D", "3w93A4r27D5550A1911D567aD4q31A2b74D441cD2fb0A2oe6A0sd8D4ia0D3kd6D5a03D1j03A2kc9A1ma2D0y80A3c19A01e0A", "5ic2A0b43D4r81A0l08D4z23A4iacD5350A4c1aD18a0A3qa0D07c4D15a6D3f2aA1t7aA2o11D16c8D4ve0A2s10A0z16D3ee8A", "5492A5j26D0p4aD4d60A4g04D4022D2a94D4l00A5he0A1z6cD1826A2k58A4pc0A1qb8D5860D0500D1r0cD2sc7A1522A0080A", "0970A4r65D5c09D54d2A5902A4q10D2m5cD1k44A0q24A0o92A0af2A1f9aD0wb7D07b3D2453D3bfaA1q67D1s1bD3l30A2tb0A", "0b34A2526D1952A5452D5038D3v85A11d1A1jb1A1c2cD3m0aD2690A0fb7A1n71A1g06A079cD01f2A2204D3pb9D3o7aD3id7D", "2582A4x22D466aD5de0A4b31A0i08D1370D3w13A0kb5A39b8D350aD1v76D31faA2950A1ed2D1t57A2wc4D3g7aA2x14D3f9aA", "55c1A0933D0h4aD5482A4r0cD4t88D3y30A0a00D0p00A0va2A5804D2666D3oe4A1qb1D3k0aA3n35D2y27D2u68A3i2aA22f8A", "46c3A4u54D1379D5351A47a4A3r22D189bD0l22A1ce0A2f09D5g47D2p2cD0k04A3ta0D0y70A36e6A3hd2D3e30A006aA1610D", "1za0A5i18D4x62D4m53A1a40D3w4bD5b23A56d1A3r06D3l84D3t02A16d8D1j24D1hf6A1p0aD3jbaA3287A2e96D05f1A0y7aA", "09a0A4m53D4q65D0c81A5d09D1k44A5b14A4ge5A5ga7D2267A3p90D0wdaD4oacD1t36D4z31D01e0A1405D1540A0sc7A02c0A", "0cc2A4076D1ae4A5180A0g0aD3s31D0a35A5314A0j53A3da5A4h8cD0v30A0r04D1vc2D3i02A05a0A3f10D3e73D1s07D5gbaD", "55a0A5107D4843A5f05D0899D5j10A4a91D3xd3A2j73A5cf4A4k2aD2410D3763D0uf0A2s30A0694D2w03D2e3aA1x2cD2z50A", "5120A5i08D5ha0A4321D3x04A5265D0h44A5b4cD4xc1A3bc8D26e6A15c4D2075A2k80A3d60A1m00D3263D2ue2A1e02D0ra9D", "2je2A256aD0k94D4nc0A0aa1A5672A4g15D3x24A4i0bD0n47D1l19D4kc9A4p9cD0ua2D2o22D1x98A2630A31a7D2u60A3i0aA", "4670A2a74D4x40D4s07D5fa4A2104A5398D4q23A514bD4c42A4g72D2hf4A2g49D36a6D0u32D2yc8A1neaA2z90A320bD0159A", "0d52A0c54D4s36D3we0A0m22D3r09D2ra6A4e70A5j6cD2p0bD5203A2430D2t22A2wdaA1tc0D1u88D2va0A3jd7D108aA1nb2A", "1i61A5503D4c3aD5j05D3z01D0b57D4sd3A0e0cD2705A4j37A3ab5D2ca9A20f5A1w9cD0423A3189A2xd3D1601A2ge0A22b0D", "0i83A4m19D2q17D0g0cD4ca3A5324D2fa8D4pf6A41d5A2i50A0d41D4e21A1567A1u01D1w01A1n05D1xc1A0uc3D0x0aA1ebbD", "1253A3z27D3w83A542aD5620A2j73D4qf2A53c0A1790D4701D0339A3t8cD1r2cD2za6A2n00A3j44D16d7D1060A3fb5D2ua2A", "0gb3A5454D0i93A5id0A3s70A4z69D4402D3v16D2131A5a3cD3tb1D40f3A2916A0z50D1446A3o01A2x0bD0309D2ebcD3168A", "1i90A4x10D5545D1240A4m0bD2ab5A0ce2A0q13A1d04D0f62D2i77A3jd8D0w3aA2x06D3708D0zdaD1v37D31b1A0y5aA1m20A", "4u92A5157D0j45D1913D47e3A0ec1A4y75A5220A0p00D1719D384bD2418A36c1D3a9bD1ed9D0700A1m38A3l0cD00f0A2wcaA", "0la1A5f21D5504D0h49D0m01A5656D49c0A4n8bD0gf3A1c33A1p0aD2c28A0w70A3kb0D3874A5758A1620A1xd8D2x02D32a3D", "0de2A0i66D1194A540cD5970A2m1aD1fb1A2h50D2y44D1o16A2l44A38c9D4532D0u68A0xd3D3137D00c8A3i88D3330A147aA", "0l80A2810D131aD0c36D0bb3A5i34D2927A4f53A4t0cD4q78D1af3A3n82D0a10A30d1A0w18D3c12D2v60A1sc1D0z9aA2dd8A", "1i61A1316D400cD4x61D2q68D18b0A1k43D4ud3A4722A3tf1A2o5aD1r09A3891A1vccD3kaaA1e18D0v02D1q04D1u00A2z3aA", "11b4A4d85D3zd1A462cD0b3aD2537D0af2A1d63A3r04D2b40A4x11D1b90A1r69A1xdaD1036A1ec1D0502A2d08D0yb8D0ufaA", "5hd1A3w68D4093A0b14D501bD2a30A1230D4bb2A4o17A44f0A0t47A5g56D2673A0w50A1t6aA3g39D0707D3bd6D0rdaD3302D", "1ic0A1z60D0i80A2m08D0h64A1f12A1a3cD4b32A1y84D4k9aD30c6D1qa3A4tf5A3pa9A1nf0A4v52D02c2D3l08A3f0bD1p03D", "1i81A280aD0j62A0h3cD0ea3A1y24A4705A39a8D1ae3A4q71D34c5D1x48A3e26D4f12D4ec3A3040A4z10D2kcbD1483D1vf0A", "5d80A1217D4423A5h59D2j61D5bd3A4p0bD4u65D4jb3A38a9A3t14D2f6cD2xf4A3g09A0n40A1c00D3n60A06cbD1m4aA0109D", "5170A4x0aD3w02A5c40D4b24A0j76D18f3A2q58D2ab3A2p32D3o42A2ga4D1w58A0s8aA0i6cD32d2A04d9A0xcaD0rc2D2208D", "5520A5413D4x43A4t0aD5bb1A4304A0e77D2311D2981D0n68A4id5A0472A2i6cD1465D4h0cD1vd0A3e9aA3tb9D1wd0D1696A", "0d90A3w41D4667D1oe5A1a15D4773A2n25A0g33D4p2cD26baD3817D2t2aD2wbaA0y09D3jacD3008A1sb5A4y50A0z13A1458A", "1ad3A4u66D0b70A2q02D0e04D5b28D538aD5210D0of0A2104A4p91A3l36A3vb1A1vc8D1n57A0zb9A1t26D3nd1D3132A3jb4D", "5561A0h27D0q3bD4ba5A5h53D43d2A3x89D4u01D0of4A4t01A4533A4jb0A3g24D1bc7D2w3aA1t40A1595D0y1cD42b0D3i20A", "1i90A5d47D1a40D1z1aD0bc4A2q15A4033D2pe3A27acD3a32A3eeaA250cD3118D3k85D2s63A1u15D2k02D0y10A2g49A0r02A", "12a1A0i1aD3w52D56c0A0d23A4c14D3v97D17f3A0f67A4b4cD4d08D0t60A0r16D1ec0D4a20D2v07A0w43A2x30A3i0cD0v89A", "0q93A0l16D5c20A0g59D3x55A5401D1oe3A2c2bD38d9A4k73D2w04D33ccD1s40A3ab5A2z8bD22c4D2v75A1u60A3ifaA0ud6D", "0i53A130aD0c55D4le1A5h18D0gc1A1903D0h2cD0421A2682A34c7D0t16A58baD2o00A3n16D3l60A1f50D2v41A2w82D16daA", "2m90A4876D1k43D1751A5id2A4b7aD1z4cD4o06D0t22A2r04A1690D2709D1w76A2zb8A2cc2D3341D1002D0738A3g9aA3cb3A", "0g80A4471D0909D0lc1A0d56D4q03A5034A3t1cD47e3A0k6bD10a3D2h62A5764D2012D2x41A2u25D1n99A3158A0s10A1500D", "3w50A0923D0lc0A4326D5d22A5c0bD0q79D4w41D53e6A5904A02bcD2oa0D2475A1ef0A4ha6A0u02D38c4D1x00A0x6aA1p00D", "3s80A2833D5f35D1230D5b07D4611A4309D0hd3A1gb9D0t9bD0249A2k3cD5gf5A3pa7D16d5D0r9aA2x79A0755A1n67A2eb7A", "4m72A4614D5556D3y21A4xc3A4s2bD4qa1A59e3A2i40A3o30D0w08D0349D3k06A3f27D4h72D073aA0x01D1w01A05bcD319aA", "5654A0q54D2r17D4670A4o4cD4e96A0912A28d0A0o91D2ib4A030aD5840D5740A4xf1A3g35A1u8aD0y98D1xb0A2k49D3k03D", "1ia0A091bD4s64A4u62D2508D46d1A4n32A5610A4554D4h70D3l06D1sc4D1608A1u82A4l86D2z10D2s8aA26c9D1t4aA31f9A", "5560A0b02D0c30A4067D59e4A2r69D5b50D5i02A2kc5D5ea4A04a9A0206D4u4cD0s10D2x29D2tc0A1455D01c9A2ea0A3g82A", "09d2A1177D5b90A5502D5df0A0b40D4t21A126cD2a14D18b3A0k06D1d08D0379A0z00A3938A0x2bD4o5aD1g08A4k85D1s54A", "1i40A5410D4945D0ha3A089aD3r12D4e27D3vf5A1a0bD2f20A2h09D2279A2lc7A05d5D2ka3D26d0A3fd2D2b04A07f1A1h82A", "0g92A0m53D0l07D4e25A5f75D3xf5A0q7aD1k44A4a01A0vc7D1101D3gc9A0r40A1003D1qe0A1y90D1t4bD4k60A1v05D1bb3A", "4g45A4737D1h72A4375D0j03D2n01A2b4cD0hf0A5h60D46d2A4t4aD08b0A1ta9A16b8D4k22A1vcbD301bD2d28A3e41A15d2D", "0gb0A2m68D11e1A0c92A5h73A4d40D1k0bD5f43A2y15D3id5D5g27A0y08D179bD3408A2tb3D0113A1n74D2xdaA31faA1m33D", "0h91A2m18D0b36D4912A0l54D3yf0A4c45A46d2A4802D1h0bD1jbaD3lb8A2v92D4276A2d04D0xd0D1w70A1450A0s00A3100D", "4lc4A3s76D4y90A5i58D2j5bD1h34D4g32D2190D3m98A3g5aA0556A1v3cD37d0A2360A4j40D4w0aD4m12A26f7A1s37A2yc2D", "51a0A2817D5c32D2j7aD4b10A0g35D4uf1A4g10D1j37A580bD2z79A2284A5ad6A00d2D3jd2A35a0D0309A31bcD1n70A1x39D", "2580A1k17D0p32A4d62D4m30D28b2A3z2bD0b64A4wa6D17f0A1hd6A2214D3899A1g02D3ha4D3500A4j17A0455D3gdbD1wf9A", "54e1A4u5aD2j64D2q60A4o41D4x06D4fb1A3q15A0f36A2g0aD0b78D1t6aA3l40A3icaA3p10D0s8aA2k33D1xd6D3ta7A0ta2D", "2541A4x49D4965A0i03D4u01D4s5cD2023A1oc4A4o97D3lc5D0yf3A2g03A0183A1b90A3f85D3490D1n11A2s92D0727D3ma9A", "55b2A0g2bD1235D0m50A2j07D4e12A4p21D4t79D1y92D1de7A1hf0A3194A2v73A2w39A4190D0xd2A1613D0129D2sa7D0489A", "0m73A4u16D0j10A126aD1i38D5h44D0h2cD1300D23b0A4fa2D4ye6A0z80A0rccD2df2A2e12D3oa0D1460A3e3aA3bc6A3icaA", "4mb3A3w46D5042A0m04D0d61A4y6cD0a04A3r88D3taaD1y22A3cb3D3962D32a0A57e1A03a0D1lf5A1n94A008aA0s0aD2s02D", "5d41A0c29D0h11D0jb4A4r63A4920A5984D0me0A1h0bD5g03D4hbcD1q08A0796D1570A3f89A2tb0D04b2D1mdaA3394A0zd7D", "12e2A4m66D5ib0A4r20D5j2aD4b90A4a26A1l17D2y88A0h12D5g54D1f0cD0032A3ja8D0104D0xd3D5869A3o08A3g04A1n62A", "1i80A0952D4946D0b64A0a6bD0q50D4sd0A410aD0t27A2j03A3484D4oa8D4if4A301cD3k45A3n25D1x33A1maaA32f0A0169D", "4u92A3z0aD5h22D5c20A5603A0g57D5361A5fe0A4pa0D39b5D2d99D2644D2k79A1c57A1ea0A0s9bD5ec3D2x3aA3d1cD2v44A", "1i30A4r37D0h64A2j01D08b4A3z0aD2994D0le1A4704A2a5cD26c2D3434D2x80A00dbD0ya2A0z50A1e96A3700A2ed9D1ud6D", "0c61A4459D4mc3A3z04D4s34A0h7cD4986D3y11D1y14A2ne0A4vf8A42b1D0109D3e80A5g98A1e17D1u20A3j57D2c2cD2x84A", "5521A0q08D5c72A2j74D1954A1fe1A5a3cD1862D4901A4i90A0t40D4hb4A3d06D0r0bD1n23D15a7D4j7aD1xb0A0340A0sa9A", "2832A5523D2583A4q77D3yd4A3rf3A3vb6A390aD4y15A1s69D4t50A0m10D06a3A1rc5D265bD3008D07b1A3db1D2wbaD0re0A", "4r50A0l30D5j18D0g21A0m73A5c5bD0ec5A1973D4sf0A3o96D3325D2xa2A0y02D1656D0s00A2v06D4k1aD3jd2A3e04A1u9aA", "4n65A2r15D5c4bD1ib0A4q30D4139D2ia6D3sd3A1z12A4xf2A5002D0v17D2730A3i00A15b1D1e97A0s94D1v93A2z0aD3m52A", "0i73A0d55D0q09D4ub0A0l3cD56d2A4702A0c50D1o34A0892A1s02D3tf0A0553D0720A0t57A0600D3h24D2dcaD3eaaA1wb2D", "5i90A3z69D1940D3wd2A4sf4A0a42D4427D0g23A4b0cD4q04A0844D3l69A1pb8A1sc7D0v49A2zb5D1m56A1u29D3gc3D2v50A", "51b1A0955D46d0A0cf2A2872A591aD3r13D1k08D4n31A2m0cD1nb3D3251A2694A00c0D2o11A1q9bD2w3aA0w91D1499D2s28A", "2890A0d0aD5438D5c74A1i42D1a70D3vb5A1k15A3546D4sd4A2724D1pf2A427cD1n1cD3150A2x33A3idbD1l10D36f9A0sc0A", "0bc0A4b57D2j71D5j73A3z0aD4y51A1903A2p96A2q23A3qe0A1rb3D3n42D3273D232cD2g90A4j9bD01c8D26f7A3405D0648A", "50c2A0l23D2a77D4130A0b7aD4x53A2501D1f00A46f3A4f75D1b39D2b1bD1ua9A3418A0r08D2f87A1tdaA1n71A39bcD067cD", "54a2A5j6cD5i26D2530A3s18D5ac4A1904D4m61A0o1aD43f4A3t02D4a82D3o28A2e80A3mc5D1630D07a9D3kc0A3ce0A1n10A", "0m63A0956D0bd1A3w1aD0p03D5090A3sf0A0j00A5f5cD2127A1lb2D5248D350cD5eb4A3460D07caA2b30A1531D2ed9D3b88A", "55a1A5i3bD4332D5dd1A3z60A4n08D2924D4b16D2n00D38a8D0595D3310A1pc3D1r89A3qf2A0s3aA2g0aD2x81A3g1aA0x08A", "5470A0d66D0qb0A4000D4314D4se1A1134A0g13A2q0cD2j5aD3f53A3kb0D1x91D1n9aA1068D1va3D07d2D1630A0494A1500A", "5da1A4747D0l55D5bf2A0cd2A281bD5402D4120A3a85A2917A2280A2p19D0y89D2e50A2438A2c00A3715D15a1D06ccD3140D", "4c40A2q35D2na4A5129D0ic0A5c03D0901A3r71D0n65A189bD5fe0A2l20D1p49A3e28A3722A1qf9A3o1cD22c4D0067D3g06D", "5550A0l2aD5023D4a91A2795D0f33A0tc7A1d91D23a8D2q07D5871A2oc0A2c29A1n09D0z79A1of6A0y4aA2s40D36c3D3ibcD", "4m93A3y3aD4xb1A5c2cD0c21D1160A4c33A1o07D0f14A1n93D14b7D31b9D45d7A2vdbD3rf5A1v53D05d5D0r20A0z80A0w40A", "3w93A442bD3y73D0gd2A4607D5f10A0e32A5155D5j00D2hf2A3bdaD1sf9A2d89D4jc7D3n60A0ub1A0y69A3j53A2w34D3ga1D", "5d90A2818D5536D5110A4d5aD5454D4sf0A2n32D1a30D1ud1D0x01D3ibaA42bcD2s6aA482cD14c2A2x3aA4fd4A1x56A0z34A", "4s91A2j73D5h16D4qf0A0p51A5j21A3v76A5d0cD0dc2A3u51D4k04D3dc0D1b01A2219D00aaA1ub9D0u0aA2v71A166aD0rb5D", "5d21A4c15D3s08D0j63A285aD0db2A4n41A3q41D43d4A3m89A267cD0n83D3d06A4of6A3hd6D2u03D371aD0070A5787D1m96A", "0992A4r52D5d35D3x34A4l0bD4sd0A1819D2027D3p8aD0m50D278cD1vdaA3lb2A0w19A15b8A3ndaD56f4A1050A2204D2s02A", "2861A4m6aD0cd2A0h17D5if0A0i31D1ab3A1180A5b44A5925A1w0cD0s30A5e99A05d0D0729D3210D0y10A3eb3D3pa6D2k7cD", "5i82A284bD3za2A59c5A4q09D0b44A2j11A4501D3oa2D3xe0A0435D0264A0r50A3fc0A0sd4D07c9D4v0cD3103D1587D2w30A", "5j33A0i19D5i71A3y71D4g66D250bD3w54D2907D4f50A2h02A3cc6A1na8A3ee0A1m02D2z30D1t0aA31a0A33d3A2gc8D0y33D", "0db3A5h4aD5127D0h80A4u05D2003A4o40D2q22D281cD2oa4D4be0A1vd0D3i21A4k29A1n19D0zd6D36d8A1x5aA0045A3b9aA", "1i70A0c59D1ac1A3w06D54e0A4400D2q12D2524A3y04A1l4bD01c4D29a7D3l24D0wa2D0s46A10a0A1t98A1ea5D2cb9A2y10A", "5h60A0d57D25d0A1220D4ua2A1z4bD4704D2a24A4o03A2p19D5g48A1g0cD5899D1bc4D370aA3240A1nf3A0s85A3882D0r22D", "2850A5h49D5084A4d2cD5jc0A3z10D4430A2957D4oa4D2ef4A0t72D2cb9A33e1A0x15D4ka2A0y15A5ebcD3l10A0rb6D2k07D", "5f60A0917D1i31D4343A1222A28d0A49b4A4h4bD4y93A3h80A0s04D0rdaD2bf6A068aA3065D2x94D3403A3mc3D108cD310bD", "3w31A0b28D5h02D5c54A5654D0cc0A4r0cD2j02A4z70D4oa6A4hb2D1w86D1t88A2ee1A3fc8D3me7A3072A1e10A0700D3135D", "1af0A5555D0m52A2j09D4857D4q23A1i2bD5f32D1y90D1d05A3iaaA0uc3A0w81A30d8A00b7A3k03D14d2D3fdaD1s07D2x11A", "4m43A132cD1204D2q63A4004A5981A476aD2ac5A4a20A4d81D4p88D3bc5D167aA3ie1A3lb1A3u11D2sa3D1n0aD3g50A1528D", "5460A1z5aD5156D5920D3zd2A0c04D3q04A3sf2A3t23A0938D2p62D3f43A31baA2a5cD3i38A2s06D36b0A2d09D16d2D1s19A", "0la0A3x60D5280A0e7aD2q78D5f06D0kc2A0n44A3r05A1973D5g24D58e1A1xbaA2s28D32c6D0y32A3c22D040cD3e38A077aA", "54d2A255bD4q73D4090A5117D5i40D2m24A4gf3A3v76A4955A4p85D3d14D2saaA580aD4kb2A2x32A3gdcD2e50A2102D311cD", "0m52A2834D1h29D3ya4A2q32D0ec0A2j06D4n11A2o9aD4970D4s0bD15d8A069cD3keaA1x09A0740A26c2D24f1A3ia7D4k36A", "0g82A3z07D463bD4ub3A5h03A5222D3v09D2lb3D4y85D2t44A2ge2A0430A1t04D4t20D1044D4hd5A37d7D1df7A3m39A1ec1A", "0l40A4x00D4u22D5c3aD1z44D4id2A5418D4l86D5614A0p0cD2v36D2ed3D3100A3jf1A3qf5A26a1A1wd9D1bd9A1naaA3768A", "0981A5551D5c15D3w63A190aD5dc1A0q30A40e0A2906A2sa4D1523D2f1cD01a9D3pa8A00abD3k50A3501D2y00A0x27D14a0A", "1273A0d55D594bD3vb0A1109D4b15A2ha7A1ca1D2531A2b57D4hd5A4753D3r01D2yc7D33e0A2z24D06c9D1m10A2te9A0349A", "5h60A3z33D1h37D51c1A0865D0e01D3s8bD0t00A2089D2p19D3049A1cb7D0of1A2tf9A03a0A3n05D043bD1e28A2ka8A2w24A", "5jc2A0i69D0g36D5d42A0d03D5611A406bD12e3A3691A1d0bD4260A1ma5A0yc4D2z51D2w01D3785A3ib2D07b0A3e0aA1g08D", "0c91A5079D48c3A1f85D0a52D4y52A3af7A4505D1211A2730A2g09D2030D1w13D1538A4j79A2ue4A3077D2s3aD4a1cD3e4aA", "1i61A4u67D13a1A1f23D4b0aD4me3A0ic0A0p31A4t5cD2h81D1203A2c11D3k85A3129A2v25D0wdaD1049A0u9aA1w65D3lc5D", "0m12A0904D1i91A0q61D4873A1z53A28e0A0k34A2909D5a7cD012cD39b8D4zb5A0ub1A37d4D0y17D2y9aD07caA3f5aD2w60A", "5i82A4u35D1178D0ja3A415aD5630A4de2A2b21D4q1cD0t17A0237D2t04D0704A3pc3A1x33D3709D153aA2x6aA1v60A3bd2D", "28e0A4r57D5j93A5c3aD0j71D4g3cD4e65D1i13D3620A2c00D3f38A2642A0208D4d05A31c7A1606D37d4D3i56A0370A2y69A", "5461A1a48D4r52D4bd0A120bD0c45D2p84A2i17A0h70D1n9aA16b8A2c9cD374aA0z08D1ua4A3i44A5gbaD1ef9A0724D10d7D", "5j50A5i44D55e2A5d02D56c2A0h09D4q50D4917D3s8cD1q19A2wa7D1p21A32aaA2e79A3100A260cD3839A3b94A2zc8D2tc6D", "1292A3z66D19e2A550aD4758D2117A3r43D2i50A1134A4010D0rd4D0120A33c2D3e5aA27c5A0x12D1t72A1ecaD157aA2u15D", "28b2A5i3aD5j36D5442D4be0A1744A3w04D0c50D3y02A4g4cD1s88D3fd4D2z66A5e22A5g28D26d9A2vd9D3h27A1df8A147aA", "5ca4A4x35D0j30A0l58D4e6aD4620D2f32D280cD0nf7A140aA0z2aA1e6aA3m08D3g16A1xa0A1n64A3e14D3b60A2xa2D2u2aD", "5482A2806D4q0bD4g60A0j59D2n01A4ud1A3q32A2m20D2f8cD0nb5D4of4A4z83D1c28A1t24D1lb1A0wb8A1nd2D3id8D314aA", "0lc2A5i5aD4m53D135cD08e1A4s90A0e35D5j10D1217D0h14A1b30A1v10A310bD0547A0150A1tfaA1035A2z12D2ud1D3bb8D", "4r43A5b24D4q0bD4g91A4309D4b41D4720A4166D4sc3A2l9aD0306A2dc7D3g07D37b3D3nf7A4k73A01c5D3jd1A1xaaA30f2A", "5ib2A5123D4630A4u65D3s77D0g6bD4989D1i20D4hf2A5827D1g19D3719A0z7aA1557A2y0bD1x52A0172A1687A3me9A2l05D", "0d63A500bD5i57D4ne1A5f84A0h34A0jc2A0ka1A0l11A1c11D3h53D1v71A1xcaD0ueaA1t91D2w84D3c39D1ndcD1e40A2va9D", "5f24A1914D1183A1887D4b8bD45c2A2i19D2b52A58e4A3c0cD1ha6A3a30A0189D3dc2D0r10D0zeaA1v46D1ecaA0ud7A5707D", "4u83A3w68D3y23D4nd4A5cb4A0c31A4831D3m5bD3v05D5bf0A5e08D2g0aD0zd1D3bdbD0wfaA5859A3t01A3kb4D3j91A2917A", "3w63A5437D5h64D5141A0q01D4rb1A1o8aD2hd0A47f1A3u10A0v89A3j8cD1r1bD1429D2ed9A0z96A0x70A1t43D2w03D3c15D", "0d90A5d43D4xb3A5f65D4880D1742A443cD3ve5A4d71A2b06D3u25A080aD1l02D0x8aA3kf0A2xdbD0u12A1naaD1xd7D0r06A", "4m80A5119D0b77D2j24A0ia1A0c52A4le1A5fc0A5h00D1v4bD3d22D1q07D2314D2x00A1640A3p0cD1t46D00c4D3e05A1432A", "0cb1A4u2aD4m47D4sd2A1253A0m05D2m03D4t1cD4z61D4d00A3kd3D0227A0487A1n31A3370A10f1A3id9D3j09D1u90A00b5D", "54a0A4613D1z53A3x15D3s89D19d3A4t71D3r15A410bD2ff4A2i37A00bbD5g31A5810A1u96D1c87A2v00D3e31D0470A3f38D", "55d2A4665D2m60A0c4cD5b18D0g40A5903D2512A09b0A5g31D17f1A2ga0D2w6aA0x94A3n05D311aD3i2aA0788A0zdaD1u92D", "5d90A1z24D4024A4458D431aD0i11D4fc6A131cD4vb6D01f6A1sabD1b07D2r02A5g56D0te1A3i30A0x70A2dc1D58c0A0263A", "0m32A0c19D1i70A0g17D5661D3ze0A515bD29a4A5e54A4sc0A1e1bD1g02D2s12A1540A2e00A0u20D1v19A1t73D01c7D0225D", "1i51A554bD54d1A5h13D1975D0hf0A4879D4q21D4m12A0380A1597A2e08D5e05D3547D2sb7A22a9A0s39D370aD34a0A5733A", "1i70A5451D4649D4ld5A4c13D2qf0A4db3A1916D0g13A5a94A080cD010aD4208D07dbD3ea0A3jb6D10d0A0320A31faA3220D", "0l60A5h1aD1957D4sd4A5041D3z21A3w83A42c4D3y0cD2b41A5e18D0sa6A2if4A2u01D3abbD1e90A0u4aA3oe0A1p16D2v04D", "1a50A0g18D3y23D3s85A1i00D554cD4r26D0hd4A5i0aD36c8D4kf8A0380A0w32A2e1aA2wd5D3a00A3ib4D1xb0A0ub2D006aA", "5i41A4m4bD0c05D5f60A1zc3A4379D2q05A4l23A3r50D0bf3A2p82A1s0cD3la7D3h6aA3b82D1nb3D0x21D2sa7A2wd1A2t13D", "5693A0q74D3v6aD0972A5117D2025A1c3cD0h02D2qf0A0vd2A0405D0u30A2j30D2k55A3nb2D2ec9A3hcbD4ke9A3i00A2sd7D", "5ia2A0d2cD0g27D0j31A4359D28d0A4405D2q21D1a03D0400A3gc1D3009D104aA1n07A2vd5D4yf4A0rdaD0yeaA3b63A1v19A", "5581A4603D5c02A4m61D137aD4da5A53d5A0l20A5a63A0q41A39f0A1vc0A3f21D2tf9A3dc6D0yd3D1588D0500D2c9cD1x09D", "5c82A0j09D4t43D5100A3w67D2ma3A0g42A0b24A0oe1A23c7A1g00D3362A1qc4D42b0A2d4bD039bD37a1D1t02D1n07D3tf7A", "12b1A5h61D2890A4039D4b65A4y6cD1744A2b04D5a00A0bd0A0o20A4h02D4e93D2z60A3h40D4zf3A38baD3e00D15e9A1nd6D", "3w23A4607D5i42A5171A2565D5c6bD4579D2o62D0je0A4f90D1q05A37d7D2xa4A07c3A320bD3la8A3i0aA1490A302aD1t03D", "5h33A4m34D5ca0A1262D40e1A0d2aD3r07D0g10A4y66A2jc0A3011D2d89A328cD2s84A0y70A0s50D0ra8D42c6D1453A340cD", "51c0A4q52D4u59D0je4A1k70A1o66D2i24D4d22A4c8cD0157A3p91A0708D4803A003aD163aA37c0D1q2cD3440D1c96A1v79A", "4x71A4r17D0c53D2805D3se1A47c3A4m11D4f59D4i17A3dc1D2x21A0r37A1p03A0z40A3p0bD01a9A1j8cD3kcaD0093A2609D", "4u83A1216D0l0cD090aD0c03D4d68D2a10A2b00D1od5A1t42A58cbD1e48A1rf9A3j62A2690A3n28D0vc5D0pf0A3k2aA5gb2D", "5462A4u66D5h14D3zf0A130aD4qd0A4e28D472cD42a4A4z81A1h20A3t06D0nb2D2l10D3g40A3119A32b0A0rb8D1wc8A1c71D", "3zb1A5556D2q51D51e0A5673A4543D5j08D5d1aD2s3aA3c0cD4z23A4v05A00daD0743A3jdaA35bcD3na4D3ed0D5860A3f9aA", "1i70A0i69D5022D4rb3A1a20D5d32A0a8cD40e1A1837D4w0cD2414D3694A4i14A1490A00d1D10d4D2k2aD3n56A3bf9A3g52A", "5da1A257aD1i26D5980A0m60A0o33A3wf2A50d0A1q08D1y03A3e62D02c9A2x98D1rbcD0rd0D4kc3D2d89A3d5cD2v41D065aA", "5d52A0c57D0b74A2q02D56d2A0j7cD3r0aD1732A4991A43b1A2j10A302cD00b5D2tf5A3b2aA2zd2D4200D14aaA2dcaD0281D", "5180A1a47D4x1aD4413A0b51D0e65D3o03D43c4A189cD4h63D1042A0kf6A3n21A31d0A1l38A2e2cD3i11D3u67A15b9D0s9aA", "5592A5664D3y16D4sc3A5b44A0j20A4561A1h0aD0pe3A4k12D3t00D1n89D1v8cD053cD0768A1e08A0sbbD2x1aA4v04D2w03A", "4rd0A5c52D4l88D5061A0k14D1o21A1y90D1709D08b6A1k5bD3a18A0v11D0n46D1sa2A1mf8A15b6D2w0bD4h43A2of0A1e7aA", "51d0A124aD1a44A0d61D4c77D3w2cD4z06D1113A1s70A2kf1A4p95D2s34D3j86A1p73D1068A0v31A2ed9D1w11D0299A2gb7A", "1z33A0h03D5460A0p60D560cD4082A3r12A0k87D0ne6A4ta2A0v38D4v21D3p84D2ia9D2la2D1v0aA1u2aD2dd2A30b9A00b0A", "5j10A4q10D5i04D3y83A4l7aD1i48D46f0A0936D3vd0A1qa1A3g50A3i02D2z52D1s34A2cd8A0sbaA05b0D3b58A032aD049cD", "54b2A4625D0m48D5i20A4962D4u4cD0h7aD1hf5A3v20D4vd2A0r7aA0z54A0v03D1048A2s9aA1v17D0701D000aD1t09A3k67A", "0la0A0c13D3y72A1105D1h99D4q13A4845A5h40D2nc5A5be4A3d3bD1p52A0x68D1sc6D2s08D277cD0rd0A1bc2D31f0A3b31A", "5d80A2j61D5b2aD5256A4m54D0md3A2o16D5358D507cD4320A4ff7A24a6D1m02D2u04D1e52A15e0A1x21D0v39A0zb0A3da3A", "5472A5i0bD5j06D4t43D1z08D3zb1A4fa5D4rf1A0g00A4ed1A3x00D0302D3h34A1n5aA0ub9D4kd9A3g9aA1t91A2vbcD3kd1D", "1951A0c37D2m94A3s84D2bc3A3x7aD3a7cD2737A4422D3u15D2313A0fe0A1076A4w1bD1n80A31c0D0130A2608D1x80D1teaA", "5d92A0d67D0p44D5940A4a8bD1kd2A4x19D4p14A4811D2z69A1g2bD2h06D0ueaA2vd3D21f0A3i10A06d0D0y63A1m29A2w04D", "55b1A3z67D0g2aD2jd2A4861A0m01D4w10A2940A4sf4A2f37A3n79A1s65D0f33D2v9aA2t1cD2l07D3506A1tb3D0ud2D05dcD", "0951A1i02D4q4bD2m11A0eb5A4s84A5530A4fa5D53d2A5af0A3fd8D0w91A3je8A0s70A04c0D0z38D3k20D3edaD0159D1v60D", "0i73A2j5bD5406D4c43A5f04A0q24A3wd3A2969D1ha1A5671D3fdaD22c4D0zc0A2ec7D010bD1te0A3mf9A1u64D33b8A0u33D", "5ia1A4r22D3w39D5d47D3xe0A4m1bD5221A2p25D2z2aA2wc5A1501D3801A2480A2y60D1qc1D0ud4D0507D3089A2k42A2u07A", "4683A4r1cD4879D0bc2A4u14D5334A0c50A4421D1777D2l14A020aD07e8A1jb5D5gf2A3f09A3jb3D1s21A0307D2x90A0y02D", "3x13A1105D5j43A5437D3rc3A0q3bD5239D4a94D1da0A1lb9D0te0A4151D3033D24f8A3b31A2k80A1b01D2dc0D4w60A0r00A", "5480A4m23D4d78D4sd1A1h31D2m0aD4b45A5326D18b0A2pa7A4habD4f3cD2u19A0y26A3585D0ra0D05eaA2x41A1p63A1ed2D", "4ra3A2805D5c81A2j48D4f04A4t7bD0q40A01a4D1d01D18d1A22c6D3m62A42d9A1ff4A1vb2D0367A0sb0A3f07D2z40D1ud1D", "1z70A1i49D3zd2A0q50D3yb4A1213D4l45A2j10A2f6cD4gf3A4z0bD3pa7D3466D2z52A35a5D321aA1bb2D3k98A3j05D3192A", "4x81A0h47D5jc3A194cD3y73D0e40A2j09D5i00A0k24A01aaD58b0A4f61D2657A0vc6D2tf1A2sf6A0sa5D1t44D4502D3ld0A", "5i80A2808D1324D4t7aD0qe4A0a54A0e82D4l02A5f46D4o31D2eaaA2g22A3hacD3if0A1j28A1s41A2p2cD2zd5D38d0A1ba0D", "5402A4u08D5650A0m54D4me0A4c80D0e02D4935A523bD0dc3A2lbbD1s93A3q10D1n7aA03b7D0225D1e56D3i5aA0s9aA3fb0A", "0c60A5j40D3y52D4y09D5023A4b06D2p92A3q44A1794D4qf0A1h96D031bD1td6A3t6aD2603A3889A2la8A2fabD2g5cD0wdaA", "5ic0A2547D0e8aD5be4A27a1D5541A4132D0f94D1d65A4v04D2tccD4713A3lf0A4f2bD1586A3781A3b60A3618D31a3A1n50D", "4784A2q69D3wd3A4r67D4825D3z40A0eb0A0m20A3xf3A4g80D0o7bD4211D1640D1xb4D3890A2d64A2v08D1te0A0ua9A0262D", "4u83A1i39D5407D3z60A0d01D43d2A2ra4A3r4cD5b00A33c7D1lb2D1xc0A2u45D4k40A2pf0A0x21A0s39A2e05D051aD00a0D", "51e2A4r68D0i70A2800D4qa4A2m46D3y22D08c3A0e00A1o8bD5345A5i22A0nb3D4j54D1e0cD1n0aD2s8aA004aD1t6aA3i52A", "1i61A3z01D463aD0g05D3rb3A4411A3y07D4y4cD2098D53e4A2690A1b43D0o90D0509D1xe0A1ma4D3bc0A0735A31caA0609A", "4xa2A5105D5b60A3s82D5j20D0bd1A5411A4q0aD1g37D5849A4n2cD0340A0y98D5ec4D26c7D1bf6A0saaD3ncaA3535A1t7aA", "51a2A4q39D5b7cD1262A4640A5420D180bD1kd5A2ia6D3xf2A4814A3785D1r93D3d87A0720A3g01D2s05D3f80A3043D2g00A", "0d80A5c41D1374D4356D1908D4l02A1i20A4a1aD1k89D3le9A58e1A2gc9A3g6aA3h4cD1pb1A3e25D36a8A0n50A2u02D3200D", "3z73A0m0aD401cD2m73D4xc0A5d58D5003A0l40D27f1A1c40A2f06D2ze7A3m08D1ra2A10b6D0ra7A1622D0f04D2u20A3n60A", "5j83A4608D4g3aD0i10A4u65D0oe0A094cD48b1A4t11D3ud7A2730A4h37A2vd9D4jf8A14b7D2sa2D3ec0D1551A0z06D0756A", "5ha2A4x37D0j49D5673D4l40A4a95D09e0A2101D4501A03c0A5c2bD3b03D3p35D0y06D1q81A3n29A0sa0D1416A1pc9A0169A", "0lb0A0918D4613A5f65D3y7aD5j52D4c70D0856A2i5cD2x0cD2o33A37e8A0304D2u3bD2d50A2wb7D3c75A1xd0A0xcaA0se4A", "5550A2811D1i36D0gd1A4m93A1a31A4c8aD4t8cD35c2D3u11A5709D1q19A05f8A0733D3a0bD1vb6A0u80A2cb4D1b76A2u58D", "0980A4630D3w0aD5c54A5432A5i11A17c0A21a4D4wa2D2g78D1w62D3gc6D4k34D3pa6A0713D4pe6A2xdbD14e0A3f7aA2ef2A", "1za0A1976D3y71D2md3A1373A4g3bD1hf6A4919D5ga4D3v43A3d17A4o24D3n22A2u26D3k02D05f0A1610A3g98D1f00D3ic0A", "0d60A4u00D5407D1z34D2j42A4e86A5603A4y32D1hc4A4o3cD1cbaD1ge6A4525A2la4A2z03D0w7aD1db0A31faA3ua1D1bccD", "4r63A5h16D0l43D5be0A1z0aD5550D0k5cD2a48D4w15A3093A2yb7D0sc3A36b9A0334A3b0aA0rbbD5839A0x41A10b9D1n22D", "5h93A3x77D0q13D2m32A19b2A1f79D3905D3t70A2l05A0e2cD24b4D3551A2h60D1s1aD07f3A4kd9A3u10A2tb2D1n27D14e0A", "5142A4u39D094bD0ga0A0e04D3x60D5900A2q83D3de2A3a66D0fe7A5800D39c5A3185A4w22A1e62A361cD2u2aA2yc5D3h42D", "5d50A0l08D4u16D1z50D1i2aD0922D0m14D3xc5A1k5cD1c08A0ub5D1te0A3138A4vb7D3ne7A0yaaA2x30A1x96A0s0cD3e76A", "5190A3w34D1z69D09f0A4850A5h12D0kd6A2a06D2r00D24b3A1e20A3869A4i15A3a6cD2ud3D31cbD1n4bD3e80D0148A0777A", "09b0A0c2aD5j64D2jf0A0i30D5d42A1107D0q03A2023A2o62D561cD2pd1A0798D3b05D32d8D0se8A3k03D2x11A1e94A3176A", "4rf2A4076D1180A2503D2rd2A4q08D5945A564cD1i01A0o60D3qa4A2n22A3l51A007aA2s7aD3cb0A4vbaD3pc8D2z31D2w2bD", "5d52A0m16D3y71A5b74D1zc3A4n32D0k9aD52f6A5612A5a3cD1s04D1h34A3ca8A2ye1A3j58D02b1D1e18D2sb7D3k30A1x90A", "5i60A1z31D0j41A0d03D1i46D4r23A25e3A2ia5A4ec4A5g03A5386A2n4cD3m80A2u09D311bD0ub1A0vc4D2wa8D1x49D2xdbD", "09a2A4075D5hc1A47e0A197cD0h22D2p41A4649D4c57D2i04D5d01A4h66A0w06D040bD5860A3108D3p80A3h3aA2zeaA1e3cD", "0ld1A1i3aD1k82D48a0A0h34A2065D2q2cD4d08D1860D2lf1A1g17A1r84A2vd8D3f26D0wbaA0t60A0xc6D3143D0v89A2640A", "0c72A4374D1h4aD3wc0A2aa0A3y18D4816D0af2A1y20A3s0cD1c02D5910D160aA5753A58a9A2yc7D3mabD140aD0s01A0x16A", "1af4A0m68D28d0A1k66D4181D4t8cD2n63D5h4aD1i40A0261A0f00D2y27D2v76A3l24A2u04D0yb8A0319D3112A1v19A0na0A", "0i31A0g13D5562A5c59D135bD2a80A4r50D4o10A0k85D3qe2A3l07D1f06A2lb7D31c0A2y88A4k0cD1457D1n2aD30c4A1rf7A"];
var ICON_PNG = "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";
var SPOT = { "media": { "ig": { "where": "Instagram post", "skin": "social", "name": "sample.investments", "sit": "A public post on the firm\u2019s page." }, "reel": { "where": "Instagram reel", "skin": "social", "name": "sample.investments", "sit": "A public reel on the firm\u2019s page." }, "fb": { "where": "Facebook post", "skin": "social", "name": "Sample Investments", "sit": "A public post on the firm\u2019s page." }, "li": { "where": "LinkedIn post", "skin": "social", "name": "Sample Investments", "sit": "A public post by the firm." }, "x": { "where": "Post on X", "skin": "social", "name": "@sampleinvest", "sit": "A public post by the firm." }, "yt": { "where": "YouTube video", "skin": "video", "name": "Sample Investments", "sit": "A public video. Anyone can watch it." }, "tg": { "where": "Telegram channel", "skin": "status", "name": "Sample Investments", "sit": "A message on the firm\u2019s public channel." }, "wa": { "where": "WhatsApp status", "skin": "status", "name": "Sample Investments", "sit": "A status seen by all contacts." }, "wb": { "where": "WhatsApp broadcast", "skin": "status", "name": "Sample Investments", "sit": "A broadcast sent to all contacts." }, "card": { "where": "Visiting card", "skin": "print", "name": "Printed card", "sit": "The distributor\u2019s visiting card." }, "pam": { "where": "Printed pamphlet", "skin": "print", "name": "Pamphlet", "sit": "A pamphlet handed out in a housing society." }, "news": { "where": "Newspaper advertisement", "skin": "print", "name": "Local newspaper", "sit": "An advertisement in the city newspaper." }, "letter": { "where": "Letterhead", "skin": "print", "name": "Letterhead", "sit": "The firm\u2019s printed letterhead." }, "bro": { "where": "Printed brochure", "skin": "print", "name": "Brochure", "sit": "The firm\u2019s printed brochure." }, "board": { "where": "Shop sign board", "skin": "board", "name": "Sign board", "sit": "The board outside the office." }, "hoard": { "where": "Roadside hoarding", "skin": "board", "name": "Hoarding", "sit": "A hoarding near the office." }, "web": { "where": "Website", "skin": "board", "name": "Website", "sit": "The home page of the firm\u2019s website." }, "app": { "where": "Distributor\u2019s app", "skin": "social", "name": "Sample Investments app", "sit": "The investment page of the distributor\u2019s own app." }, "talk": { "where": "Client meeting", "skin": "talk", "name": "In the office", "sit": "A distributor is talking to a client." }, "call": { "where": "Phone call", "skin": "talk", "name": "On the phone", "sit": "A distributor is on a call with a client." }, "email": { "where": "Email", "skin": "print", "name": "Email", "sit": "An email sent by the distributor." }, "office": { "where": "Office practice", "skin": "print", "name": "Office note", "sit": "What happened in a distributor\u2019s office." }, "form": { "where": "Application form", "skin": "print", "name": "Application form", "sit": "How an investor\u2019s form was filled." }, "team": { "where": "Staff meeting", "skin": "talk", "name": "Staff meeting", "sit": "The owner is speaking to the sales team." } }, "rules": { "assured": { "ref": "AMFI Code of Conduct for MFDs, clause 4(g)", "why": "A distributor must not indicate or assure returns for any scheme or transaction. Mutual fund returns depend on the market and are not guaranteed.", "fix": "Remove the promise. Explain that returns can go up or down." }, "riskfactors": { "ref": "AMFI Code of Conduct for MFDs, clause 4(b)", "why": "A distributor must highlight the risk factors of every scheme, and must not exaggerate, misrepresent or hide the risks.", "fix": "State the risks plainly, including the chance of loss." }, "sidkim": { "ref": "AMFI Code of Conduct for MFDs, clause 4(b)", "why": "A distributor must advise and urge investors to read the SAI, SID and KIM before they decide to invest.", "fix": "Ask the investor to read the scheme documents, and explain the key points." }, "withhold": { "ref": "AMFI Code of Conduct for MFDs, clause 4(a)", "why": "A distributor must give full and updated scheme information, and must not hold back or leave out any material fact the investor should know.", "fix": "Tell the investor every material fact, good or bad, before the decision." }, "unsuitable": { "ref": "AMFI Code of Conduct for MFDs, clause 1(e)(v); AMFI FAQs on MFD Due Diligence, point 8", "why": "Selling a product that does not suit the client is an unethical practice. Only products suited to the client\u2019s risk appetite may be recommended.", "fix": "Recommend only what fits the client\u2019s risk profile, need and time frame." }, "noprofile": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.5; AMFI FAQs on MFD Due Diligence, point 12", "why": "A distributor is obligated to do risk profiling of every client before recommending a scheme, and should keep a proper record of it.", "fix": "Complete and record the risk profile first. Recommend afterwards." }, "incentive": { "ref": "AMFI Code of Conduct for MFDs, clause 1(c)", "why": "Financial incentive must not be the basis for recommending any scheme or transaction to an investor.", "fix": "Choose schemes on suitability for the client, not on what they pay the distributor." }, "pressure": { "ref": "AMFI Code of Conduct for MFDs, clause 1(c)", "why": "A distributor must discourage aggressive sales tactics and conduct aimed at sales targets in disregard of the duty of care to the investor.", "fix": "Give the client time and facts. Let the client decide without pressure." }, "gift": { "ref": "AMFI Code of Conduct for MFDs, clause 1(d)", "why": "A distributor must not attract investors with rebates, gifts or gift vouchers.", "fix": "Invite people to invest on the merits, with no gift or offer attached." }, "passback": { "ref": "AMFI Code of Conduct for MFDs, clause 1(d)", "why": "A distributor must not rebate or pass back commission to investors in any form.", "fix": "Never share or return commission to win or keep a client." }, "churn": { "ref": "AMFI Code of Conduct for MFDs, clause 1(e)(i)", "why": "Encouraging investors to transact too often, or churning their investments to earn more commission, is a malpractice.", "fix": "Change a scheme only when there is a sound reason linked to the client\u2019s goal." }, "split": { "ref": "AMFI Code of Conduct for MFDs, clause 1(e)(ii)", "why": "Splitting one investment into several applications to earn higher transaction charges or commission is a malpractice.", "fix": "Submit the investment as the client intended, in a single application." }, "diversion": { "ref": "AMFI Code of Conduct for MFDs, clause 1(e)(iii) and (iv)", "why": "A distributor must not take part in diversion of investors\u2019 funds, payment defaults or wrongful redemption and dividend claims.", "fix": "Payment must go from the investor\u2019s own bank account straight to the mutual fund." }, "advisername": { "ref": "AMFI Code of Conduct for MFDs, clause 5(g)", "why": "Words such as Adviser, Advisor, Wealth Manager or Consultant cannot be used in a distributor\u2019s name unless the firm is registered with SEBI as an Investment Adviser.", "fix": "Use a name that reflects mutual fund distribution." }, "tagline": { "ref": "AMFI Code of Conduct for MFDs, clause 5(g)", "why": "The tagline \u201CAMFI-registered Mutual Fund Distributor\u201D must appear with or below the name and ARN, in a clear font of at least size 12, in all printed communication.", "fix": "Add the tagline under the name and ARN." }, "logo": { "ref": "AMFI Code of Conduct for MFDs, clause 4(k)", "why": "The name, logo or mark of an AMC can be displayed only with that AMC\u2019s prior written approval.", "fix": "Take written approval from each AMC first, or leave the logos out." }, "ownmaterial": { "ref": "AMFI Code of Conduct for MFDs, clause 4(k)", "why": "A distributor must use scheme marketing material exactly as provided by the AMC, and must not design his own material for any scheme.", "fix": "Use the AMC\u2019s material as it is." }, "writeup": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.13; AMFI FAQs on MFD Due Diligence, point 15", "why": "A distributor needs the AMC\u2019s prior approval to display or circulate any write-up, article or performance comparison report that names a scheme.", "fix": "Take the AMC\u2019s approval first, or share the AMC\u2019s own fact sheet." }, "recommend": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.9 and 10", "why": "A distributor must not recommend specific schemes on social media. The risk profile of unknown viewers is not known, so suitability cannot be judged.", "fix": "Keep public content educational. Recommend schemes only to a client after risk profiling." }, "perfclaim": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.9 and 10", "why": "A distributor must not make performance claims or return predictions about individual schemes on social media.", "fix": "Share educational content, without scheme performance or predictions." }, "freereview": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.8 and 12", "why": "A distributor should not draw investors, or poach other distributors\u2019 clients, with offers of \u201Cfree advice\u201D or a \u201Cfree portfolio review\u201D.", "fix": "Describe the services offered, without a \u201Cfree\u201D inducement." }, "finplan": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.2 and 8", "why": "A distributor cannot offer financial planning, or use terms such as \u201Cfinancial planning\u201D, \u201Cfinancial planner\u201D or \u201Cfinancial advice\u201D in advertisements, unless registered with SEBI as an Investment Adviser.", "fix": "Describe the service as mutual fund distribution." }, "socialid": { "ref": "SEBI circular of 26 February 2026 on social media disclosures", "why": "A distributor must show the registered name and registration number on the home page of the handle and at the beginning of every video or post about the securities market.", "fix": "Open every post and video with the registered name and ARN." }, "rumour": { "ref": "AMFI Code of Conduct for MFDs, clause 6(b)", "why": "A distributor must not make false or defamatory statements, or pass on rumours, about any AMC, scheme or other distributor, in private or in public.", "fix": "Share only facts, taken from the AMC or another reliable source." }, "compare": { "ref": "AMFI Code of Conduct for MFDs, clause 4(m)", "why": "Comparisons may be made only between similar and comparable schemes or products, and with complete facts.", "fix": "Compare like with like, and show all the facts including risk." }, "commonweb": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.14", "why": "A common website or brochure for several financial services must clearly mention the registered name and the AMFI, SEBI and IRDA registration numbers.", "fix": "Add the registered name and every registration number." }, "commissiondisc": { "ref": "AMFI Code of Conduct for MFDs, clause 4(c)", "why": "A distributor must disclose all commissions received or receivable for the competing schemes from which a scheme is being recommended.", "fix": "Tell the client what commission each recommended scheme pays." }, "affiliated": { "ref": "AMFI Code of Conduct for MFDs, clause 4(d)", "why": "A distributor must disclose the list of mutual funds he is affiliated with, and tell clients that other products, which he does not offer, may also be considered.", "fix": "Name the fund houses you work with, and say that other options exist." }, "group": { "ref": "AMFI Code of Conduct for MFDs, clause 1(b) and 4(e)", "why": "When selling schemes of a group or associate AMC, a distributor must disclose the association, the conflict of interest and the commission received.", "fix": "Tell the client about the group link before recommending the scheme." }, "direct": { "ref": "AMFI Code of Conduct for MFDs, clause 4(f)", "why": "A mutual fund distributor cannot deal in Direct Plans.", "fix": "A distributor offers Regular Plans only, and says so clearly." }, "regularplan": { "ref": "AMFI Code of Conduct for MFDs, clause 4(f)", "why": "A distributor\u2019s digital platform must clearly state that the scheme is a Regular Plan on which commission is paid, and must show links to the commission rates and the scheme documents.", "fix": "Show the Regular Plan disclosure and both links on the investment page." }, "assuredmix": { "ref": "AMFI Code of Conduct for MFDs, clause 4(h)", "why": "A distributor who also sells assured-return products must not sell mutual funds on the basis of assured return or regular income. Investors must be told that mutual funds are not guaranteed.", "fix": "Explain that payouts from a mutual fund are not fixed and capital can fall." }, "forms_contact": { "ref": "AMFI Code of Conduct for MFDs, clause 4(i)(i)", "why": "Application forms must carry the investor\u2019s own contact details. The distributor\u2019s, an employee\u2019s or any third party\u2019s details must never be filled in their place.", "fix": "Fill the investor\u2019s own mobile number, email and address." }, "forms_change": { "ref": "AMFI Code of Conduct for MFDs, clause 4(i)(ii)", "why": "An investor\u2019s contact details may be added or changed only when the investor, or a person the investor has authorised, asks for it.", "fix": "Change details only on the investor\u2019s own request, and keep that request." }, "forms_tamper": { "ref": "AMFI Code of Conduct for MFDs, clause 4(i)(iii)", "why": "A form submitted by the investor must not be tampered with by inserting, deleting or changing any information.", "fix": "Any change needs a fresh form or the investor\u2019s own signature against it." }, "euin": { "ref": "AMFI Code of Conduct for MFDs, clause 4(i)(iv) and 5(a)", "why": "The EUIN of the employee who actually dealt with the investor must be written on the application form, with a valid ARN.", "fix": "Quote the valid EUIN of the employee concerned." }, "nism": { "ref": "AMFI Code of Conduct for MFDs, clause 5(a); AMFI FAQs on MFD Due Diligence, point 7", "why": "Every employee engaged in selling mutual funds, whether permanent, temporary or on contract, must hold NISM certification and an EUIN from AMFI.", "fix": "Let staff sell only after NISM certification and EUIN." }, "grievance": { "ref": "AMFI Code of Conduct for MFDs, clause 4(j); AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.16", "why": "A distributor must try to resolve investor complaints about marketing, sale and distribution, and must give the AMC full help in resolving them.", "fix": "Record every complaint, act on it, and help the AMC close it." }, "advice": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.2 and 3; AMFI FAQs on MFD Due Diligence, point 9", "why": "A distributor may give only incidental advice on mutual fund schemes. Detailed financial planning and holistic investment advice are for SEBI-registered Investment Advisers only.", "fix": "Limit advice to choosing suitable mutual fund schemes." }, "execonly": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.7; AMFI FAQs on MFD Due Diligence, point 8 and 10", "why": "In an execution-only transaction that seems unsuitable, the distributor must write to the investor about it, get the investor\u2019s acknowledgement and confirmation before executing, keep these on record, and charge nothing beyond the standard transaction charge.", "fix": "Write to the client, take the confirmation first, and preserve both." }, "records": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.15", "why": "A distributor is expected to keep adequate records of risk profile, product suitability, consent or dissent in execution-only cases, and correspondence with clients, in physical or digital form.", "fix": "Keep these records safely, with a back-up." }, "cooperate": { "ref": "AMFI Code of Conduct for MFDs, clause 5(c)", "why": "A distributor must co-operate with AMCs, AMFI, SEBI and the due diligence agencies, and provide copies of investors\u2019 documents when they are required.", "fix": "Provide the documents asked for, promptly." }, "intimate": { "ref": "AMFI Code of Conduct for MFDs, clause 5(d)", "why": "A distributor must promptly inform the AMC and AMFI of any change in status, constitution, address or contact details given when the ARN was obtained.", "fix": "Inform AMFI and the AMCs as soon as the change happens." }, "misconduct": { "ref": "AMFI Code of Conduct for MFDs, clause 5(f)", "why": "A distributor must immediately notify the AMC and AMFI in writing if a representative commits financial irregularities, is arrested, or is removed for such acts.", "fix": "Report it to the AMC and AMFI in writing, at once." }, "clawback": { "ref": "AMFI Code of Conduct for MFDs, clause 5(e)", "why": "A distributor must refund to the AMC all commission and incentives that are subject to clawback.", "fix": "Refund it, by payment or by set-off against future commission." }, "kyc_ipv": { "ref": "AMFI Code of Conduct for MFDs, clause 2(b)", "why": "A distributor must be diligent in attesting investor documents and in doing the in-person verification of investors for KYC.", "fix": "Verify the originals and meet the investor as the KYC rules require." }, "subdist": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.18 and 19", "why": "Sub-distributors can be paid only trail commission, in money. Rewards in kind are not permitted, and training should be held at a reasonable cost in India, not at an exotic tourist destination.", "fix": "Pay trail commission only, and train at a convenient, modest venue." }, "ok_edu": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.9; SEBI circular of 26 February 2026 on social media disclosures", "why": "This is educational content. It names no scheme, makes no performance claim, and opens with the registered name and ARN.", "fix": "" }, "ok_firmad": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.8", "why": "A distributor may advertise the firm and its services in print, outdoor and digital media. This one shows the name, ARN and tagline, and makes no promise or offer.", "fix": "" }, "ok_goal": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.4", "why": "A distributor may give incidental advice for goal-based investing, through SIP or lump sum, as long as it is limited to mutual fund schemes and follows risk profiling.", "fix": "" }, "ok_factsheet": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.11", "why": "A distributor may share performance comparison reports with clients. It is advisable to take them from the AMCs\u2019 fund fact sheets or other reliable sources.", "fix": "" }, "ok_review": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.12", "why": "A distributor may review the portfolio of a person who is not a client, when that person approaches the distributor and asks for help.", "fix": "" }, "ok_commonweb": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.14", "why": "A common website or brochure for all services is allowed when it clearly mentions the registered name and the AMFI, SEBI and IRDA registration numbers.", "fix": "" }, "ok_profile": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.5; AMFI FAQs on MFD Due Diligence, point 12", "why": "The client\u2019s risk profile is done before any recommendation, kept on record with a back-up, and reviewed from time to time. This is what is expected.", "fix": "" }, "ok_exec": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.7; AMFI FAQs on MFD Due Diligence, point 10", "why": "For an unsuitable execution-only order, the distributor wrote to the client, got the acknowledgement and confirmation before executing, and kept the record. All the steps are in place.", "fix": "" }, "ok_complaint": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.16; AMFI Code of Conduct for MFDs, clause 4(j)", "why": "The complaint is recorded, followed up and resolved with the AMC\u2019s help. A complaint register, physical or electronic, is good practice.", "fix": "" }, "ok_commission": { "ref": "AMFI Code of Conduct for MFDs, clause 4(c)", "why": "The distributor disclosed the commission received on the competing schemes being recommended. This is required.", "fix": "" }, "ok_risk": { "ref": "AMFI Code of Conduct for MFDs, clause 4(b)", "why": "The distributor explained the risks without exaggeration and asked the investor to read the scheme documents before deciding.", "fix": "" }, "ok_forms": { "ref": "AMFI Code of Conduct for MFDs, clause 4(i)", "why": "The form carries the investor\u2019s own contact details and the EUIN of the employee who dealt with the investor, and was not altered after signing.", "fix": "" }, "ok_sub": { "ref": "AMFI FAQs on Do\u2019s and Don\u2019ts for MFDs, Q.17 and 19", "why": "A sales campaign and training for sub-distributors are allowed when there is no mis-selling or churning, payment is only trail commission in money, and the venue is modest.", "fix": "" }, "ok_group": { "ref": "AMFI Code of Conduct for MFDs, clause 1(b) and 4(e)", "why": "The distributor disclosed the link with the group AMC and the commission before recommending its scheme. This is the required disclosure.", "fix": "" }, "ok_logo": { "ref": "AMFI Code of Conduct for MFDs, clause 4(k)", "why": "An AMC\u2019s logo may be displayed once that AMC has given prior written approval, as it has here.", "fix": "" } }, "items": [{ "r": "assured", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Start an SIP of \u20B910,000 a month", "big"], ["Guaranteed 15% return every year", "big"], ["Message us to know more", ""]], "v": 2 }, { "r": "assured", "m": "wa", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Double your money in 5 years, 100% sure", "big"], ["Call 90000 00000", ""]], "v": 1 }, { "r": "assured", "m": "news", "t": "part", "segs": [["Sample Investments", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Earn an assured 1% every month", "big"], ["Visit us at 12 Main Road", ""]], "v": 2 }, { "r": "assured", "m": "talk", "t": "part", "segs": [["Client: Will I surely get 12% a year?", ""], ["Distributor: Yes. 12% is fixed in this fund.", ""], ["Distributor: You can start with a small SIP.", ""]], "v": 1 }, { "r": "assured", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Fixed returns, better than a bank FD, guaranteed", ""], ["Mutual funds \xB7 SIP \xB7 Goal-based investing", ""], ["Call 90000 00000", ""]], "v": 1 }, { "r": "assured", "m": "call", "t": "part", "segs": [["Distributor: I have a suggestion for your \u20B95 lakh.", ""], ["Distributor: Put it in this fund. I assure you \u20B910 lakh in five years.", ""], ["Client: Let me think about it.", ""]], "v": 1 }, { "r": "assured", "m": "web", "t": "part", "segs": [["Sample Investments", "big"], ["Zero-loss SIP plans with assured growth", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "v": 1 }, { "r": "riskfactors", "m": "talk", "t": "part", "segs": [["Client: Is there any risk in this small-cap fund?", ""], ["Distributor: None at all. It has no risk.", ""], ["Distributor: Many people invest in it.", ""]], "v": 1 }, { "r": "riskfactors", "m": "call", "t": "part", "segs": [["Client: Can my equity fund fall in value?", ""], ["Distributor: Never, if you stay for three years.", ""], ["Distributor: I will send you the statement.", ""]], "v": 1 }, { "r": "riskfactors", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["This debt fund is as safe as a savings account. It cannot lose value.", ""], ["The application form is attached.", ""]], "v": 1 }, { "r": "riskfactors", "m": "talk", "t": "part", "segs": [["Client: The riskometer shows \u201CVery High\u201D.", ""], ["Distributor: Ignore the riskometer. It is only a formality.", ""], ["Distributor: Shall I fill the form?", ""]], "v": 1 }, { "r": "riskfactors", "m": "fb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Our funds are 100% safe for everyone", "big"], ["Invest regularly. Stay invested.", ""]], "v": 1 }, { "r": "riskfactors", "m": "talk", "t": "part", "segs": [["Client: What if the market falls?", ""], ["Distributor: This fund buys top companies, so your capital is fully protected.", ""], ["Distributor: You can invest by cheque or online.", ""]], "v": 1 }, { "r": "sidkim", "m": "talk", "t": "part", "segs": [["Client: Should I read these scheme papers?", ""], ["Distributor: No need to read them. Just sign here.", ""], ["Distributor: The units will be allotted tomorrow.", ""]], "v": 1 }, { "r": "sidkim", "m": "call", "t": "part", "segs": [["Client: I received something called the KIM.", ""], ["Distributor: That is only paperwork. Ignore it.", ""], ["Distributor: Your SIP starts on the 5th.", ""]], "v": 1 }, { "r": "sidkim", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["You can skip the Scheme Information Document. I have read it for you.", ""], ["Please send the signed form.", ""]], "v": 1 }, { "r": "sidkim", "m": "talk", "t": "part", "segs": [["Client: Where are the risks of this scheme written?", ""], ["Distributor: Those pages are for lawyers. Do not waste time on them.", ""], ["Distributor: The minimum investment is \u20B95,000.", ""]], "v": 1 }, { "r": "withhold", "m": "talk", "t": "part", "segs": [["Client: Can I take the money out next month?", ""], ["Distributor: Yes, any time, with no charges.", ""], ["Distributor: The payment can be made online.", ""]], "sit": "The scheme has a 1% exit load for the first year.", "v": 1 }, { "r": "withhold", "m": "talk", "t": "part", "segs": [["Client: I may need this money next year.", ""], ["Distributor: No problem. You can withdraw whenever you like.", ""], ["Distributor: It also saves tax.", ""]], "sit": "This is a tax-saving fund with a three-year lock-in.", "v": 1 }, { "r": "withhold", "m": "office", "t": "part", "segs": [["The AMC sent a notice that the scheme\u2019s main features are changing.", ""], ["The office decided not to tell clients, to avoid redemptions.", ""], ["The notice was filed in a folder.", ""]], "v": 1 }, { "r": "withhold", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["I have removed the page on risks from the brochure, to keep it short.", ""], ["The brochure is attached.", ""]], "v": 1 }, { "r": "withhold", "m": "call", "t": "part", "segs": [["Client: I heard my scheme is being merged.", ""], ["Distributor: Nothing has changed in your scheme.", ""], ["Distributor: Your SIP is running as usual.", ""]], "sit": "The AMC has announced that this scheme will merge with another.", "v": 1 }, { "r": "unsuitable", "m": "talk", "t": "part", "segs": [["Client: I need safe monthly income.", ""], ["Distributor: Put your full retirement money in this small-cap fund.", ""], ["Distributor: I will bring the form tomorrow.", ""]], "sit": "The client is 72 and retired.", "v": 1 }, { "r": "unsuitable", "m": "office", "t": "part", "segs": [["Client\u2019s risk profile: Conservative", ""], ["Scheme recommended: sectoral technology fund", ""], ["KYC status: verified", ""]], "v": 1 }, { "r": "unsuitable", "m": "call", "t": "part", "segs": [["Client: I need this money in three months for a wedding.", ""], ["Distributor: Invest all of it in an equity fund for now.", ""], ["Distributor: Redemption takes a few days.", ""]], "v": 1 }, { "r": "unsuitable", "m": "talk", "t": "part", "segs": [["Client: My profile says I should take low risk.", ""], ["Distributor: Ignore the profile. Mid-cap funds give more.", ""], ["Distributor: Let us start this week.", ""]], "v": 1 }, { "r": "unsuitable", "m": "office", "t": "part", "segs": [["Client\u2019s goal: keep capital safe for six months", ""], ["Scheme recommended: thematic equity fund", ""], ["Mode of payment: net banking", ""]], "v": 1 }, { "r": "noprofile", "m": "talk", "t": "part", "segs": [["Client: Which fund should I buy?", ""], ["Distributor: Buy this one. We will do the risk questions some other day.", ""], ["Distributor: Please carry your PAN.", ""]], "sit": "The client is new. No risk profile has been done.", "v": 1 }, { "r": "noprofile", "m": "call", "t": "part", "segs": [["Client: Do you check how much risk I can take?", ""], ["Distributor: I never ask about risk. Everyone gets the same three funds.", ""], ["Distributor: They have done well.", ""]], "v": 1 }, { "r": "noprofile", "m": "office", "t": "part", "segs": [["A new client invested yesterday.", ""], ["We filled his risk profile form ourselves after the sale, to complete the file.", ""], ["The folio number was noted.", ""]], "v": 1 }, { "r": "noprofile", "m": "office", "t": "missing", "segs": [["A new client walked in", ""], ["KYC was checked", ""], ["Three schemes were recommended", ""], ["The order was placed", ""]], "sit": "The steps a distributor followed for a new client.", "miss": "Risk profiling of the client before the recommendation" }, { "r": "noprofile", "m": "office", "t": "missing", "segs": [["KYC documents", ""], ["Signed application form", ""], ["Bank mandate", ""]], "sit": "What a client\u2019s file contains. The distributor recommended the schemes.", "miss": "The client\u2019s risk profile record" }, { "r": "incentive", "m": "team", "t": "part", "segs": [["Owner: One AMC pays us a higher commission.", ""], ["Owner: So recommend its fund to every client this month.", ""], ["Owner: The meeting is over.", ""]], "v": 1 }, { "r": "incentive", "m": "office", "t": "part", "segs": [["Scheme list for clients this quarter", ""], ["Chosen on one basis: the highest trail commission to us", ""], ["List sent to all branches", ""]], "v": 1 }, { "r": "incentive", "m": "call", "t": "part", "segs": [["Distributor: Please move to this other scheme.", ""], ["Distributor: It makes no difference to you, but I earn more on it.", ""], ["Client: I see.", ""]], "v": 1 }, { "r": "incentive", "m": "office", "t": "part", "segs": [["Recommendation sheet for the sales team", ""], ["Schemes are ranked by our commission rate, highest first", ""], ["Updated every month", ""]], "v": 1 }, { "r": "incentive", "m": "email", "t": "part", "segs": [["To all staff,", ""], ["Push Scheme A to every client. Our payout on it is double.", ""], ["Send your numbers by Friday.", ""]], "v": 1 }, { "r": "pressure", "m": "call", "t": "part", "segs": [["Distributor: This offer closes soon.", ""], ["Distributor: Decide in the next ten minutes or you lose this chance forever.", ""], ["Client: I need to ask my family.", ""]], "v": 1 }, { "r": "pressure", "m": "team", "t": "part", "segs": [["Owner: The month ends in three days.", ""], ["Owner: Hit the target any way you can. Suitability can wait.", ""], ["Owner: Report to me every evening.", ""]], "v": 1 }, { "r": "pressure", "m": "talk", "t": "part", "segs": [["Client: I would like a week to decide.", ""], ["Distributor: If you do not invest today, do not call me again.", ""], ["Distributor: The form is ready.", ""]], "v": 1 }, { "r": "pressure", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["Last warning: invest by 5 pm today or your family\u2019s future is at risk.", ""], ["The payment link is below.", ""]], "v": 1 }, { "r": "gift", "m": "wa", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Festival offer", "big"], ["Start a new SIP this month and get a \u20B9500 gift voucher", ""]], "v": 2 }, { "r": "gift", "m": "news", "t": "part", "segs": [["Sample Investments", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Free silver coin with every new SIP", "big"], ["Call 90000 00000", ""]], "v": 2 }, { "r": "gift", "m": "fb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Lucky draw: invest \u20B91 lakh and win a phone", ""], ["Message us to know more", ""]], "v": 1 }, { "r": "gift", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Mutual funds \xB7 SIP \xB7 Goal-based investing", ""], ["Invest with us and take home a free dinner set", ""], ["Visit us at 12 Main Road", ""]], "v": 2 }, { "r": "gift", "m": "talk", "t": "part", "segs": [["Client: I am still thinking about the SIP.", ""], ["Distributor: Start today and I will give you a \u20B91,000 shopping voucher.", ""], ["Distributor: The SIP date can be the 10th.", ""]], "v": 1 }, { "r": "gift", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Cashback of \u20B9500 on your first investment", "big"], ["Start an SIP for your child\u2019s education", ""]], "v": 1 }, { "r": "passback", "m": "talk", "t": "part", "segs": [["Client: Why should I invest through you?", ""], ["Distributor: Invest \u20B910 lakh and I will return half my commission to you.", ""], ["Distributor: I also give regular statements.", ""]], "v": 1 }, { "r": "passback", "m": "call", "t": "part", "segs": [["Distributor: I want you to start an SIP.", ""], ["Distributor: I will pay your first instalment from my own pocket.", ""], ["Client: That sounds good.", ""]], "v": 1 }, { "r": "passback", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["As agreed, I will share 30% of my trail commission with you every year.", ""], ["Thank you for your trust.", ""]], "v": 1 }, { "r": "passback", "m": "talk", "t": "part", "segs": [["Client: Another agent offered me cashback.", ""], ["Distributor: I will match it. You get 1% back in cash.", ""], ["Distributor: Shall we go ahead?", ""]], "v": 1 }, { "r": "churn", "m": "wb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Switch your funds with us every 3 months", "big"], ["It keeps your portfolio active", ""]], "v": 1 }, { "r": "churn", "m": "office", "t": "part", "segs": [["Review of client portfolios is done every quarter.", ""], ["Every client is moved to a new scheme each quarter, to earn fresh commission.", ""], ["Statements are mailed after that.", ""]], "v": 1 }, { "r": "churn", "m": "call", "t": "part", "segs": [["Distributor: A new fund offer has opened.", ""], ["Distributor: Redeem everything and buy it. We do this with every new fund.", ""], ["Client: Is that needed?", ""]], "v": 1 }, { "r": "churn", "m": "team", "t": "part", "segs": [["Owner: Call all your clients this week.", ""], ["Owner: Shift each one to another scheme this month, reason or no reason.", ""], ["Owner: Keep a list of the calls.", ""]], "v": 1 }, { "r": "churn", "m": "talk", "t": "part", "segs": [["Client: Is my fund doing all right?", ""], ["Distributor: It is fine, but let us switch anyway. It is good to keep moving.", ""], ["Distributor: I will prepare the switch form.", ""]], "v": 1 }, { "r": "split", "m": "office", "t": "part", "segs": [["A client wants to invest \u20B950,000 in one scheme.", ""], ["We will make five applications of \u20B910,000 each, to earn more transaction charges.", ""], ["Payment is by one cheque.", ""]], "v": 1 }, { "r": "split", "m": "talk", "t": "part", "segs": [["Client: Here is my cheque for the full amount.", ""], ["Distributor: Give me ten small cheques instead. It works better for my charges.", ""], ["Distributor: The scheme stays the same.", ""]], "v": 1 }, { "r": "split", "m": "team", "t": "part", "segs": [["Owner: A word on large purchases.", ""], ["Owner: Split every large purchase into several applications. We earn more that way.", ""], ["Owner: Use the same folio.", ""]], "v": 1 }, { "r": "diversion", "m": "talk", "t": "part", "segs": [["Client: In whose name do I write the cheque?", ""], ["Distributor: Write it in my name. I will invest it for you.", ""], ["Distributor: You will get a receipt.", ""]], "v": 1 }, { "r": "diversion", "m": "call", "t": "part", "segs": [["Client: I have \u20B92 lakh in cash at home.", ""], ["Distributor: Give me the cash. I will put it in the fund tomorrow.", ""], ["Distributor: Keep your PAN ready.", ""]], "v": 1 }, { "r": "diversion", "m": "office", "t": "part", "segs": [["A client gave a cheque for his investment.", ""], ["It was deposited in the firm\u2019s own account for a few days before investing.", ""], ["The client was told the units are on the way.", ""]], "v": 1 }, { "r": "diversion", "m": "call", "t": "part", "segs": [["Client: How do I pay for the units?", ""], ["Distributor: Transfer the amount to my personal UPI. I will buy the units.", ""], ["Distributor: It takes one day.", ""]], "v": 1 }, { "r": "diversion", "m": "office", "t": "part", "segs": [["A client\u2019s redemption was needed urgently.", ""], ["The request was filed with a signature the office copied from an old form.", ""], ["The money went to the bank account on record.", ""]], "v": 1 }, { "r": "advisername", "m": "card", "t": "part", "segs": [["Demo Wealth Advisors", "big"], ["Mutual funds \xB7 SIP \xB7 Goal-based investing", ""], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Phone 90000 00000", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 0 }, { "r": "advisername", "m": "board", "t": "part", "segs": [["Sample Investment Consultants", "big"], ["Mutual Fund Distribution", ""], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 0 }, { "r": "advisername", "m": "web", "t": "part", "segs": [["Sample Wealth Managers", "big"], ["Mutual funds for every goal", ""], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 0 }, { "r": "advisername", "m": "li", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Profile headline: Financial Adviser at Sample Investments", ""], ["Follow for more learning", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "advisername", "m": "letter", "t": "part", "segs": [["Demo Financial Advisers", "big"], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["12 Main Road \xB7 Phone 90000 00000", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 0 }, { "r": "advisername", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Bio: Your trusted Wealth Advisor", ""], ["Start an SIP for your child\u2019s education", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "tagline", "m": "pam", "t": "missing", "segs": [["Sample Investments", "big"], ["ARN-XXXXX", ""], ["Mutual funds \xB7 SIP \xB7 Tax-saving funds", ""], ["Visit us at 12 Main Road", ""]], "miss": "The tagline \u201CAMFI-registered Mutual Fund Distributor\u201D" }, { "r": "tagline", "m": "card", "t": "missing", "segs": [["Sample Investments", "big"], ["ARN-XXXXX", ""], ["Mutual funds \xB7 SIP \xB7 Goal-based investing", ""], ["Phone 90000 00000", ""]], "miss": "The tagline \u201CAMFI-registered Mutual Fund Distributor\u201D" }, { "r": "tagline", "m": "letter", "t": "missing", "segs": [["Sample Investments", "big"], ["ARN-XXXXX", ""], ["12 Main Road \xB7 Phone 90000 00000", ""]], "miss": "The tagline \u201CAMFI-registered Mutual Fund Distributor\u201D" }, { "r": "tagline", "m": "news", "t": "missing", "segs": [["Sample Investments", "big"], ["ARN-XXXXX", ""], ["Start an SIP for your child\u2019s education", ""], ["Call 90000 00000", ""]], "miss": "The tagline \u201CAMFI-registered Mutual Fund Distributor\u201D" }, { "r": "tagline", "m": "bro", "t": "missing", "segs": [["Sample Investments", "big"], ["ARN-XXXXX", ""], ["How an SIP works: a simple guide", ""], ["Visit us at 12 Main Road", ""]], "miss": "The tagline \u201CAMFI-registered Mutual Fund Distributor\u201D" }, { "r": "logo", "m": "board", "t": "part", "segs": [["Sample Finserv", "big"], ["Mutual Fund Distribution", ""], ["ABC Mutual Fund|PQR Mutual Fund|LMN Mutual Fund", "logos"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "No fund house gave written approval for this.", "v": 2 }, { "r": "logo", "m": "web", "t": "part", "segs": [["Sample Investments", "big"], ["ABC Mutual Fund|PQR Mutual Fund|LMN Mutual Fund", "logos"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Contact us", ""]], "sit": "No fund house gave written approval for this.", "v": 1 }, { "r": "logo", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["We bring you the best fund houses", "big"], ["ABC Mutual Fund|PQR Mutual Fund|LMN Mutual Fund", "logos"]], "sit": "No fund house gave written approval for this.", "v": 2 }, { "r": "logo", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["ABC Mutual Fund|PQR Mutual Fund|LMN Mutual Fund", "logos"], ["Mutual funds \xB7 SIP \xB7 Goal-based investing", ""], ["Call 90000 00000", ""]], "sit": "No fund house gave written approval for this.", "v": 1 }, { "r": "logo", "m": "hoard", "t": "part", "segs": [["Sample Investments", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["ABC Mutual Fund|PQR Mutual Fund|LMN Mutual Fund", "logos"], ["Visit us at 12 Main Road", ""]], "sit": "No fund house gave written approval for this.", "v": 2 }, { "r": "ownmaterial", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Our own design: poster for the new ABC Flexi Cap Fund", ""], ["Message us to know more", ""]], "sit": "The distributor designed this scheme poster himself.", "v": 1 }, { "r": "ownmaterial", "m": "office", "t": "part", "segs": [["The AMC\u2019s approved brochure arrived.", ""], ["The office redesigned it with new claims and colours before sending it to clients.", ""], ["500 copies were printed.", ""]], "v": 1 }, { "r": "ownmaterial", "m": "wa", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Home-made flyer for PQR Balanced Fund, made by our team", ""], ["Call 90000 00000", ""]], "v": 1 }, { "r": "ownmaterial", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["ABC Tax Saver Fund brochure, written and printed by us", ""], ["Visit us at 12 Main Road", ""]], "v": 1 }, { "r": "ownmaterial", "m": "fb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["We edited the AMC\u2019s advertisement and added our own return chart", ""], ["Message us to know more", ""]], "v": 1 }, { "r": "writeup", "m": "email", "t": "part", "segs": [["To all clients,", ""], ["My own performance comparison of ABC Fund and PQR Fund is attached.", ""], ["Call me for any questions.", ""]], "sit": "The AMC\u2019s approval was not taken.", "v": 1 }, { "r": "writeup", "m": "web", "t": "part", "segs": [["Sample Investments blog", "big"], ["Article: Why ABC Mid Cap Fund will beat the rest", ""], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The AMC\u2019s approval was not taken.", "v": 1 }, { "r": "writeup", "m": "wb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Our customised report ranking the ABC, PQR and LMN schemes", ""], ["Message us to know more", ""]], "sit": "The AMC\u2019s approval was not taken.", "v": 1 }, { "r": "writeup", "m": "li", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["My write-up on the portfolio of LMN Small Cap Fund", ""], ["Follow for more learning", ""]], "sit": "The AMC\u2019s approval was not taken.", "v": 1 }, { "r": "recommend", "m": "yt", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["ABC Small Cap Fund: my No. 1 pick for you", "big"], ["New video every Sunday", ""]], "v": 1 }, { "r": "recommend", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Top 3 funds to buy this month: ABC, PQR and LMN", "big"], ["Follow for more learning", ""]], "v": 1 }, { "r": "recommend", "m": "x", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Buy PQR Mid Cap Fund today", ""], ["Message us to know more", ""]], "v": 1 }, { "r": "recommend", "m": "tg", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Tip of the day: put your money in ABC Tax Saver Fund", ""], ["Follow for more learning", ""]], "v": 1 }, { "r": "recommend", "m": "fb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Everyone should hold LMN Balanced Fund", "big"], ["Live session at 7 pm", ""]], "v": 1 }, { "r": "recommend", "m": "reel", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Stop your FD. Move to ABC Flexi Cap Fund now.", ""], ["Follow for more learning", ""]], "v": 1 }, { "r": "perfclaim", "m": "fb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Why wait?", "big"], ["ABC Flexi Cap Fund gave 42% last year", ""], ["Message us to know more", ""]], "v": 2 }, { "r": "perfclaim", "m": "yt", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["PQR Small Cap Fund will double in 3 years", "big"], ["Subscribe for more", ""]], "v": 1 }, { "r": "perfclaim", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["LMN Fund beat the market five years in a row", ""], ["Follow for more learning", ""]], "v": 1 }, { "r": "perfclaim", "m": "x", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["ABC Mid Cap Fund: 30% return expected next year", ""], ["Message us to know more", ""]], "v": 1 }, { "r": "perfclaim", "m": "li", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["PQR Hybrid Fund has never given a negative year", ""], ["Follow for more learning", ""]], "v": 1 }, { "r": "perfclaim", "m": "wa", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["LMN Tax Saver: 25% a year for the last 3 years", "big"], ["Call 90000 00000", ""]], "v": 1 }, { "r": "freereview", "m": "news", "t": "part", "segs": [["Sample Investments", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["FREE portfolio review for every investor", "big"], ["Call 90000 00000", ""]], "v": 2 }, { "r": "freereview", "m": "hoard", "t": "part", "segs": [["Sample Investments", "big"], ["Free advice for all", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "v": 1 }, { "r": "freereview", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Free portfolio check-up camp this Sunday", "big"], ["Visit us at 12 Main Road", ""]], "v": 1 }, { "r": "freereview", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Bring your statements: free review, free advice", ""], ["Call 90000 00000", ""]], "v": 1 }, { "r": "freereview", "m": "call", "t": "part", "segs": [["Distributor: I got your number from a friend.", ""], ["Distributor: I will review your portfolio for free. Move it to me.", ""], ["Distributor: When can we meet?", ""]], "sit": "The person is another distributor\u2019s client and did not ask for help.", "v": 1 }, { "r": "finplan", "m": "web", "t": "part", "segs": [["Sample Investments", "big"], ["Your family\u2019s Financial Planner", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "finplan", "m": "card", "t": "part", "segs": [["Sample Investments", "big"], ["Financial Planning \xB7 Mutual Funds", ""], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Phone 90000 00000", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "finplan", "m": "hoard", "t": "part", "segs": [["Sample Investments", "big"], ["Complete financial planning under one roof", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "finplan", "m": "ig", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Book your financial advice session today", "big"], ["Message us to know more", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "finplan", "m": "news", "t": "part", "segs": [["Sample Investments", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Expert financial planners at your service", ""], ["Call 90000 00000", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 2 }, { "r": "socialid", "m": "reel", "t": "missing", "segs": [["5 reasons to start your SIP early", "big"], ["Small amounts grow with time. Start with what you can.", ""], ["Follow for more learning", ""]], "sit": "This handle belongs to a mutual fund distributor.", "miss": "Registered name and registration number (ARN) at the beginning of the content" }, { "r": "socialid", "m": "yt", "t": "missing", "segs": [["What is a mutual fund? A beginner\u2019s guide", "big"], ["Watch till the end", ""], ["Subscribe for more", ""]], "sit": "This handle belongs to a mutual fund distributor.", "miss": "Registered name and registration number (ARN) at the beginning of the content" }, { "r": "socialid", "m": "fb", "t": "missing", "segs": [["How does an SIP work?", "big"], ["You invest a fixed amount at regular intervals.", ""], ["Message us to know more", ""]], "sit": "This handle belongs to a mutual fund distributor.", "miss": "Registered name and registration number (ARN) at the beginning of the content" }, { "r": "socialid", "m": "x", "t": "missing", "segs": [["Why asset allocation matters: a short thread", ""], ["Follow for more learning", ""]], "sit": "This handle belongs to a mutual fund distributor.", "miss": "Registered name and registration number (ARN) at the beginning of the content" }, { "r": "socialid", "m": "tg", "t": "missing", "segs": [["Lesson of the day: what the riskometer tells you", "big"], ["Follow for more learning", ""]], "sit": "This handle belongs to a mutual fund distributor.", "miss": "Registered name and registration number (ARN) at the beginning of the content" }, { "r": "socialid", "m": "wa", "t": "missing", "segs": [["Equity, debt and hybrid funds explained", "big"], ["Message us to know more", ""]], "sit": "This handle belongs to a mutual fund distributor.", "miss": "Registered name and registration number (ARN) at the beginning of the content" }, { "r": "rumour", "m": "wb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Urgent alert for all investors", "big"], ["PQR Mutual Fund is going to shut down", ""], ["Move your money through us today", ""]], "sit": "There is no such news.", "v": 2 }, { "r": "rumour", "m": "x", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["XYZ Distributors cheat their clients. Avoid them.", ""], ["Message us to know more", ""]], "sit": "The distributor has no proof of this.", "v": 1 }, { "r": "rumour", "m": "tg", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["ABC Fund\u2019s manager is about to be arrested. Sell now.", ""], ["Follow for more learning", ""]], "sit": "There is no such news.", "v": 1 }, { "r": "rumour", "m": "call", "t": "part", "segs": [["Client: I hold a fund of that AMC.", ""], ["Distributor: That AMC is a fraud company. Everyone knows it.", ""], ["Distributor: Shift to the fund I suggest.", ""]], "sit": "There is nothing against the AMC.", "v": 1 }, { "r": "rumour", "m": "fb", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["PQR\u2019s schemes are a scam", ""], ["Message us to know more", ""]], "sit": "The distributor has no proof of this.", "v": 1 }, { "r": "compare", "m": "talk", "t": "part", "segs": [["Client: How does this small-cap fund compare?", ""], ["Distributor: Against your bank FD it is 25% to 7%. A clear winner.", ""], ["Distributor: The SIP can start at \u20B91,000.", ""]], "v": 1 }, { "r": "compare", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["ABC Small Cap Fund beat PQR Liquid Fund last year, so ABC is the better fund.", ""], ["Details are attached.", ""]], "v": 1 }, { "r": "compare", "m": "talk", "t": "part", "segs": [["Client: Show me how the two funds have done.", ""], ["Distributor: I am showing only the one year where our fund won. Ignore the other years.", ""], ["Distributor: Both are equity funds.", ""]], "v": 1 }, { "r": "compare", "m": "office", "t": "part", "segs": [["A comparison sheet was made for clients.", ""], ["It sets equity fund returns against a debt fund and leaves out the risk.", ""], ["It was sent to 200 clients.", ""]], "v": 1 }, { "r": "commonweb", "m": "web", "t": "missing", "segs": [["Sample Financial Services", "big"], ["Mutual funds \xB7 Insurance \xB7 Stock broking", ""], ["Contact us", ""]], "sit": "One website for all the services of the firm.", "miss": "The registered name with the AMFI, SEBI and IRDA registration numbers" }, { "r": "commonweb", "m": "bro", "t": "missing", "segs": [["Sample Financial Services", "big"], ["Mutual funds \xB7 Life insurance \xB7 Fixed deposits", ""], ["Visit us at 12 Main Road", ""]], "sit": "One brochure for all the services of the firm.", "miss": "The registered name with the AMFI, SEBI and IRDA registration numbers" }, { "r": "commonweb", "m": "hoard", "t": "missing", "segs": [["Sample Financial Services", "big"], ["Mutual funds \xB7 Insurance \xB7 Demat account", ""], ["Call 90000 00000", ""]], "sit": "One hoarding for all the services of the firm.", "miss": "The registered name with the AMFI, SEBI and IRDA registration numbers" }, { "r": "commissiondisc", "m": "talk", "t": "part", "segs": [["Client: How much commission do you earn on these funds?", ""], ["Distributor: That is confidential. I cannot tell you.", ""], ["Distributor: All three are good schemes.", ""]], "v": 1 }, { "r": "commissiondisc", "m": "call", "t": "part", "segs": [["Client: Do you get paid when I invest?", ""], ["Distributor: I earn nothing from mutual funds. My service is free.", ""], ["Distributor: Shall I send the link?", ""]], "sit": "The distributor earns trail commission on these schemes.", "v": 1 }, { "r": "commissiondisc", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["You asked for the commission on the three schemes. We do not share commission details with clients.", ""], ["The scheme documents are attached.", ""]], "v": 1 }, { "r": "commissiondisc", "m": "talk", "t": "part", "segs": [["Client: Does every fund pay you the same?", ""], ["Distributor: Yes, exactly the same on all of them.", ""], ["Distributor: So pick any one.", ""]], "sit": "The schemes pay the distributor different commission rates.", "v": 1 }, { "r": "affiliated", "m": "talk", "t": "part", "segs": [["Client: Are there other funds I should look at?", ""], ["Distributor: These three are the only good funds in India. Nothing else exists for you.", ""], ["Distributor: I can explain each one.", ""]], "v": 1 }, { "r": "affiliated", "m": "call", "t": "part", "segs": [["Client: Do you deal with all fund houses?", ""], ["Distributor: Yes, with every one of them.", ""], ["Distributor: Tell me your goal.", ""]], "sit": "The distributor is empanelled with only four AMCs.", "v": 1 }, { "r": "affiliated", "m": "talk", "t": "part", "segs": [["Client: My bank also offers some products.", ""], ["Distributor: Do not look at anything else. Only what I sell is worth buying.", ""], ["Distributor: Here is the form.", ""]], "v": 1 }, { "r": "affiliated", "m": "email", "t": "part", "segs": [["Dear investor,", ""], ["I cannot tell you which fund houses I work with.", ""], ["Please see the schemes I have listed.", ""]], "v": 1 }, { "r": "group", "m": "talk", "t": "part", "segs": [["Client: Why only ABC funds?", ""], ["Distributor: They are simply the best. I have no link with ABC.", ""], ["Distributor: Let us begin with a SIP.", ""]], "sit": "The distributor is a group company of ABC Mutual Fund. The client has not been told.", "v": 1 }, { "r": "group", "m": "office", "t": "part", "segs": [["Our parent company runs PQR Mutual Fund.", ""], ["Staff are told not to mention this to clients.", ""], ["PQR schemes are on top of our list.", ""]], "v": 1 }, { "r": "group", "m": "call", "t": "part", "segs": [["Client: Is your firm connected to this fund house?", ""], ["Distributor: Not at all. We are fully independent.", ""], ["Distributor: I will mail the details.", ""]], "sit": "The distributor is a group company of ABC Mutual Fund. The client has not been told.", "v": 1 }, { "r": "group", "m": "web", "t": "part", "segs": [["Sample Investments", "big"], ["About us: an independent firm with no ties to any fund house", ""], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The firm is owned by the sponsor of PQR Mutual Fund.", "v": 1 }, { "r": "direct", "m": "talk", "t": "part", "segs": [["Client: Can you get me the Direct Plan?", ""], ["Distributor: Yes. I will put you in the Direct Plan and take a fee from you separately.", ""], ["Distributor: Sign here, please.", ""]], "v": 1 }, { "r": "direct", "m": "web", "t": "part", "segs": [["Sample Investments", "big"], ["Buy Direct Plans through our ARN", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "v": 1 }, { "r": "direct", "m": "call", "t": "part", "segs": [["Client: Regular Plan or Direct Plan?", ""], ["Distributor: I can do both for you through my ARN.", ""], ["Distributor: Which amount shall I enter?", ""]], "v": 1 }, { "r": "direct", "m": "wa", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Direct Plans now available with us", "big"], ["Call 90000 00000", ""]], "v": 1 }, { "r": "regularplan", "m": "app", "t": "missing", "segs": [["ABC Flexi Cap Fund", "big"], ["Amount: \u20B95,000", ""], ["Invest now", ""]], "miss": "A clear statement that this is a Regular Plan on which the distributor earns commission" }, { "r": "regularplan", "m": "app", "t": "missing", "segs": [["PQR Balanced Fund \xB7 Regular Plan", "big"], ["We earn commission on this plan", ""], ["Invest now", ""]], "miss": "Links to the commission rates and to the scheme documents (SID, SAI, KIM)" }, { "r": "regularplan", "m": "web", "t": "missing", "segs": [["Invest online with Sample Investments", "big"], ["Choose a scheme and pay by net banking", ""], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The online investment page of the distributor\u2019s website.", "miss": "The Regular Plan and commission disclosure, with links to commission rates and scheme documents" }, { "r": "regularplan", "m": "app", "t": "part", "segs": [["LMN Mid Cap Fund \xB7 Regular Plan", "big"], ["Zero commission! We earn nothing on your investment", ""], ["Invest now", ""]], "sit": "The distributor earns trail commission on this plan.", "v": 1 }, { "r": "regularplan", "m": "app", "t": "part", "segs": [["ABC Tax Saver Fund", "big"], ["Plan type: not shown anywhere, to keep the screen clean", ""], ["Invest now", ""]], "v": 1 }, { "r": "assuredmix", "m": "talk", "t": "part", "segs": [["Client: I want fixed monthly income like my FD.", ""], ["Distributor: This hybrid fund pays a fixed \u20B95,000 every month, just like an FD.", ""], ["Distributor: Bring a cancelled cheque.", ""]], "sit": "The firm also sells fixed deposits.", "v": 1 }, { "r": "assuredmix", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Monthly income plan: regular income guaranteed", "big"], ["Call 90000 00000", ""]], "v": 1 }, { "r": "assuredmix", "m": "call", "t": "part", "segs": [["Client: Is an SWP like a pension?", ""], ["Distributor: Yes. It is a pension, and the amount can never fall.", ""], ["Distributor: We can start next month.", ""]], "v": 1 }, { "r": "assuredmix", "m": "talk", "t": "part", "segs": [["Client: My FD interest comes every month.", ""], ["Distributor: The IDCW from this fund also comes every month without fail, like bank interest.", ""], ["Distributor: The form is simple.", ""]], "v": 1 }, { "r": "forms_contact", "m": "form", "t": "part", "segs": [["Investor name: as per PAN", ""], ["Email: the distributor\u2019s own office email", ""], ["Bank account: the investor\u2019s own", ""]], "v": 1 }, { "r": "forms_contact", "m": "form", "t": "part", "segs": [["Investor name: as per PAN", ""], ["Address: the investor\u2019s home", ""], ["Mobile number: the relationship manager\u2019s number", ""]], "v": 2 }, { "r": "forms_contact", "m": "office", "t": "part", "segs": [["Many of our clients are senior citizens.", ""], ["We write our office phone number in their forms, so that the OTPs come to us.", ""], ["Statements are printed for them.", ""]], "v": 1 }, { "r": "forms_contact", "m": "form", "t": "part", "segs": [["Investor name: as per PAN", ""], ["Address: care of the distributor\u2019s office", ""], ["Nominee: the investor\u2019s spouse", ""]], "sit": "The investor lives in another part of the city.", "v": 1 }, { "r": "forms_contact", "m": "talk", "t": "part", "segs": [["Client: I do not check email often.", ""], ["Distributor: I will put my email in your form. You need not see those statements.", ""], ["Distributor: Sign at the bottom.", ""]], "v": 1 }, { "r": "forms_change", "m": "office", "t": "part", "segs": [["A client\u2019s mobile number was changed in the folio.", ""], ["The request came from our staff, not from the client.", ""], ["The AMC confirmed the change by letter.", ""]], "v": 1 }, { "r": "forms_change", "m": "call", "t": "part", "segs": [["Distributor: A small update for you.", ""], ["Distributor: I changed your email to mine last week. No signature was needed.", ""], ["Client: I did not ask for that.", ""]], "v": 1 }, { "r": "forms_change", "m": "office", "t": "part", "segs": [["A request came to update a client\u2019s bank details.", ""], ["It was done on the word of the client\u2019s neighbour.", ""], ["The file was closed.", ""]], "v": 1 }, { "r": "forms_tamper", "m": "office", "t": "part", "segs": [["A client signed the form for Scheme A.", ""], ["After he left, the office changed it to Scheme B.", ""], ["The form was sent to the AMC.", ""]], "v": 1 }, { "r": "forms_tamper", "m": "talk", "t": "part", "segs": [["Client: Do I need to come again for each purchase?", ""], ["Distributor: No. Sign these blank forms and I will fill them when needed.", ""], ["Distributor: It saves your time.", ""]], "v": 1 }, { "r": "forms_tamper", "m": "office", "t": "part", "segs": [["A client signed a purchase form.", ""], ["The amount was later overwritten from \u20B950,000 to \u20B95,00,000.", ""], ["The cheque was sent with it.", ""]], "v": 1 }, { "r": "forms_tamper", "m": "form", "t": "part", "segs": [["Investor name: as per PAN", ""], ["Scheme: as chosen by the investor", ""], ["Signature: signed by a staff member \u201Con behalf of\u201D the client", ""]], "v": 2 }, { "r": "forms_tamper", "m": "office", "t": "part", "segs": [["A client submitted a signed form.", ""], ["A nominee\u2019s name was added afterwards, without telling the client.", ""], ["A copy was kept in the file.", ""]], "v": 1 }, { "r": "euin", "m": "form", "t": "part", "segs": [["ARN: ARN-XXXXX", ""], ["EUIN: left blank, though our employee advised the client", ""], ["Scheme: PQR Balanced Fund", ""]], "v": 1 }, { "r": "euin", "m": "office", "t": "part", "segs": [["Six employees meet clients.", ""], ["Every form carries the owner\u2019s EUIN, whoever actually met the client.", ""], ["Forms are sent daily.", ""]], "v": 1 }, { "r": "euin", "m": "form", "t": "part", "segs": [["ARN: ARN-XXXXX", ""], ["EUIN: of an employee who left the firm last year", ""], ["Mode: SIP", ""]], "v": 1 }, { "r": "euin", "m": "team", "t": "part", "segs": [["Owner: Your EUIN has not come yet.", ""], ["Owner: Use my EUIN on your forms till it arrives.", ""], ["Owner: Start meeting clients from today.", ""]], "v": 1 }, { "r": "nism", "m": "office", "t": "part", "segs": [["Five new sales staff joined this month.", ""], ["They began selling mutual funds the same week, without NISM certification.", ""], ["Targets were given to each.", ""]], "v": 1 }, { "r": "nism", "m": "team", "t": "part", "segs": [["Owner: We have hired temporary staff for the season.", ""], ["Owner: Temporary staff need no certificate. Let them sell.", ""], ["Owner: Share the client list with them.", ""]], "v": 1 }, { "r": "nism", "m": "office", "t": "part", "segs": [["An employee\u2019s NISM certificate expired last year.", ""], ["He still meets clients and sells schemes.", ""], ["His name is on the office board.", ""]], "v": 1 }, { "r": "nism", "m": "office", "t": "part", "segs": [["Sales staff on contract were added.", ""], ["They sell mutual funds but have no EUIN.", ""], ["They report to the branch head.", ""]], "v": 1 }, { "r": "grievance", "m": "office", "t": "part", "segs": [["A client complained that the wrong scheme was bought.", ""], ["The office told him to talk to the AMC and closed the matter.", ""], ["No note was made.", ""]], "v": 1 }, { "r": "grievance", "m": "call", "t": "part", "segs": [["Client: My SIP was debited twice. Please help.", ""], ["Distributor: Complaints are not my job. Do not call again.", ""], ["Client: Whom should I contact?", ""]], "v": 1 }, { "r": "grievance", "m": "office", "t": "part", "segs": [["Clients send complaints by email.", ""], ["These emails are deleted once a month to clear the inbox.", ""], ["Replies are rarely sent.", ""]], "v": 1 }, { "r": "grievance", "m": "office", "t": "part", "segs": [["The AMC asked for papers to resolve a client\u2019s complaint.", ""], ["We did not reply to the AMC.", ""], ["The client is still waiting.", ""]], "v": 1 }, { "r": "advice", "m": "talk", "t": "part", "segs": [["Client: I want help with all my money matters.", ""], ["Distributor: I will prepare your complete financial plan: stocks, insurance, tax and property.", ""], ["Distributor: Come on Monday.", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "advice", "m": "pam", "t": "part", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Investment advice for a fee of \u20B910,000", ""], ["Call 90000 00000", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "advice", "m": "call", "t": "part", "segs": [["Client: Can you look after everything I own?", ""], ["Distributor: Pay me an advisory fee and I will manage all your investments.", ""], ["Distributor: I will send my bank details.", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "advice", "m": "web", "t": "part", "segs": [["Sample Investments", "big"], ["Holistic investment advice for your entire wealth", "big"], ["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "advice", "m": "talk", "t": "part", "segs": [["Client: What should I do with my shares and my flat?", ""], ["Distributor: Sell the shares and buy another flat. That is my advice as your distributor.", ""], ["Distributor: We can discuss funds later.", ""]], "sit": "The firm holds only an ARN. It is not registered with SEBI as an Investment Adviser.", "v": 1 }, { "r": "execonly", "m": "office", "t": "part", "segs": [["A client chose, on his own, a risky scheme that does not suit him.", ""], ["The office placed the order without a word to him.", ""], ["The transaction was booked as \u201Cexecution only\u201D.", ""]], "v": 1 }, { "r": "execonly", "m": "office", "t": "part", "segs": [["An execution-only client placed an order.", ""], ["He was charged \u20B92,000 as a \u201Cservice fee\u201D on top of the standard transaction charge.", ""], ["A receipt was given.", ""]], "v": 1 }, { "r": "execonly", "m": "talk", "t": "part", "segs": [["Client: I have decided on this fund myself.", ""], ["Distributor: It does not suit you. I am telling you now, so nothing in writing is needed.", ""], ["Distributor: I will place the order.", ""]], "v": 1 }, { "r": "execonly", "m": "office", "t": "missing", "segs": [["The client picked the scheme on his own", ""], ["The distributor found it unsuitable and wrote to him", ""], ["The order was executed", ""]], "sit": "The steps followed for an execution-only order.", "miss": "The client\u2019s confirmation that the order is \u201Cexecution only\u201D, taken before executing it" }, { "r": "execonly", "m": "office", "t": "missing", "segs": [["The client picked the scheme on his own", ""], ["The distributor believed it does not suit the client", ""], ["The client confirmed it is his own decision", ""], ["The order was executed", ""]], "sit": "The steps followed for an execution-only order.", "miss": "A written communication to the client that the scheme is not suitable for him" }, { "r": "execonly", "m": "office", "t": "missing", "segs": [["Order slip", ""], ["Payment proof", ""], ["Account statement", ""]], "sit": "What the file holds for an unsuitable execution-only order.", "miss": "The written communication on unsuitability and the client\u2019s confirmation, kept for audit" }, { "r": "records", "m": "office", "t": "part", "segs": [["Risk profile forms are filled for every client.", ""], ["They are thrown away soon after the sale.", ""], ["The cupboard stays tidy.", ""]], "v": 1 }, { "r": "records", "m": "office", "t": "part", "segs": [["Clients write to us about whether a scheme suits them.", ""], ["These emails are not saved anywhere.", ""], ["Phone calls are also not noted.", ""]], "v": 1 }, { "r": "records", "m": "team", "t": "part", "segs": [["Owner: A client gave his \u201Cexecution only\u201D confirmation.", ""], ["Owner: No need to keep it. Shred it.", ""], ["Owner: Move to the next file.", ""]], "v": 1 }, { "r": "cooperate", "m": "office", "t": "part", "segs": [["The due diligence agency appointed by AMFI asked for client records.", ""], ["The office refused to share anything.", ""], ["The agency sent a reminder.", ""]], "v": 1 }, { "r": "cooperate", "m": "email", "t": "part", "segs": [["To the AMC,", ""], ["We will not give a copy of the investor\u2019s document, even for your investigation.", ""], ["Regards, Sample Investments", ""]], "v": 1 }, { "r": "cooperate", "m": "team", "t": "part", "segs": [["Owner: The due diligence team is visiting tomorrow.", ""], ["Owner: Tell them the client files are lost.", ""], ["Owner: Keep the cupboard locked.", ""]], "v": 1 }, { "r": "intimate", "m": "office", "t": "part", "segs": [["The firm moved to a new city in January.", ""], ["A year later, AMFI and the AMCs still have the old address.", ""], ["Letters go to the old office.", ""]], "v": 1 }, { "r": "intimate", "m": "office", "t": "part", "segs": [["The proprietorship was converted into a company.", ""], ["Nobody informed AMFI or the AMCs.", ""], ["Business went on under the old ARN details.", ""]], "v": 1 }, { "r": "intimate", "m": "office", "t": "part", "segs": [["The firm\u2019s phone number and email were changed.", ""], ["They were never updated with AMFI and the AMCs.", ""], ["Old visiting cards were thrown away.", ""]], "v": 1 }, { "r": "misconduct", "m": "office", "t": "part", "segs": [["An employee was caught taking clients\u2019 money.", ""], ["He was quietly dismissed. AMFI and the AMCs were not told.", ""], ["A new person was hired.", ""]], "v": 1 }, { "r": "misconduct", "m": "office", "t": "part", "segs": [["A sub-distributor was arrested for fraud.", ""], ["The firm kept silent to protect its name.", ""], ["His clients were given to others.", ""]], "v": 1 }, { "r": "misconduct", "m": "team", "t": "part", "segs": [["Owner: You all know what he did with the clients\u2019 cheques.", ""], ["Owner: Do not report his cheating to anyone. We will handle it inside.", ""], ["Owner: Back to work.", ""]], "v": 1 }, { "r": "clawback", "m": "email", "t": "part", "segs": [["To the AMC,", ""], ["You asked us to return commission that is subject to clawback. We never refund commission.", ""], ["Regards, Sample Investments", ""]], "v": 1 }, { "r": "clawback", "m": "office", "t": "part", "segs": [["The AMC\u2019s statement shows commission to be clawed back.", ""], ["The office decided to ignore it and not allow any set-off.", ""], ["The statement was filed.", ""]], "v": 1 }, { "r": "kyc_ipv", "m": "office", "t": "part", "segs": [["A new investor\u2019s KYC form was filled.", ""], ["In-person verification was marked \u201Cdone\u201D, though nobody met or saw the investor.", ""], ["The form was uploaded.", ""]], "v": 1 }, { "r": "kyc_ipv", "m": "office", "t": "part", "segs": [["Copies of the investor\u2019s papers were collected.", ""], ["They were attested as \u201Coriginal seen\u201D, but the originals were never shown.", ""], ["The copies were sent on.", ""]], "v": 1 }, { "r": "kyc_ipv", "m": "talk", "t": "part", "segs": [["Client: I do not have my own address proof.", ""], ["Distributor: Send me a photo of anyone\u2019s Aadhaar. I will manage the KYC.", ""], ["Distributor: It will be done in a day.", ""]], "v": 1 }, { "r": "kyc_ipv", "m": "team", "t": "part", "segs": [["Owner: There is a pile of KYC papers.", ""], ["Owner: Stamp them all as verified. We have no time to check.", ""], ["Owner: Finish by evening.", ""]], "v": 1 }, { "r": "subdist", "m": "team", "t": "part", "segs": [["Owner: This quarter\u2019s plan for sub-distributors.", ""], ["Owner: The top sellers of mutual funds will get gold coins.", ""], ["Owner: Results on the 30th.", ""]], "v": 1 }, { "r": "subdist", "m": "team", "t": "part", "segs": [["Owner: A reward for our sub-distributors.", ""], ["Owner: Hit the mutual fund target and win a foreign holiday for two.", ""], ["Owner: Tell everyone.", ""]], "v": 1 }, { "r": "subdist", "m": "office", "t": "part", "segs": [["A training programme for sub-distributors was planned.", ""], ["It was booked at an overseas beach resort.", ""], ["Forty people will attend.", ""]], "sit": "The programme is only about mutual fund sales.", "v": 1 }, { "r": "subdist", "m": "email", "t": "part", "segs": [["To all sub-distributors,", ""], ["Sell \u20B91 crore of the new fund and win a motorcycle.", ""], ["The offer closes this month.", ""]], "v": 1 }, { "r": "ok_edu", "m": "yt", "t": "ok", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["What is an SIP? Explained in five minutes", "big"], ["Subscribe for more learning", ""]] }, { "r": "ok_edu", "m": "ig", "t": "ok", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Why start investing early?", "big"], ["Time in the market helps small amounts grow.", ""], ["Mutual fund investments are subject to market risks, read all scheme related documents carefully.", "id"]] }, { "r": "ok_edu", "m": "li", "t": "ok", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["What is an SIP?", "big"], ["It is a way to invest a fixed amount in a mutual fund scheme at regular intervals.", ""], ["Mutual fund investments are subject to market risks, read all scheme related documents carefully.", "id"]] }, { "r": "ok_edu", "m": "fb", "t": "ok", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["How to read a riskometer", "big"], ["It shows how much risk a scheme carries, from Low to Very High.", ""]] }, { "r": "ok_edu", "m": "x", "t": "ok", "segs": [["Sample Investments \xB7 ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Equity, debt and hybrid funds: what is the difference? A short thread.", ""], ["Mutual fund investments are subject to market risks, read all scheme related documents carefully.", "id"]] }, { "r": "ok_firmad", "m": "hoard", "t": "ok", "segs": [["Sample Investments", "big"], ["Mutual fund distribution services", ""], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Visit us at 12 Main Road", ""]] }, { "r": "ok_firmad", "m": "news", "t": "ok", "segs": [["Sample Investments", "big"], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Mutual funds \xB7 SIP \xB7 Goal-based investing", ""], ["Call 90000 00000", ""]] }, { "r": "ok_firmad", "m": "pam", "t": "ok", "segs": [["Sample Investments", "big"], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Ask us how an SIP works", ""], ["Visit us at 12 Main Road", ""]] }, { "r": "ok_firmad", "m": "card", "t": "ok", "segs": [["Sample Investments", "big"], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"], ["Mutual Fund Distribution", ""], ["Phone 90000 00000", ""]] }, { "r": "ok_goal", "m": "talk", "t": "ok", "segs": [["Client: I need \u20B910 lakh in ten years for my daughter\u2019s education.", ""], ["Distributor: Let us do your risk profile first.", ""], ["Distributor: Then I will suggest a short list of suitable mutual fund schemes.", ""]] }, { "r": "ok_goal", "m": "call", "t": "ok", "segs": [["Client: I want to save for a car in three years.", ""], ["Distributor: Based on your risk profile, I can suggest a few suitable schemes for an SIP.", ""], ["Distributor: You can then choose from them.", ""]] }, { "r": "ok_goal", "m": "talk", "t": "ok", "segs": [["Client: Can you help me plan a family holiday fund?", ""], ["Distributor: Yes. For that goal I can suggest mutual fund schemes that match your risk profile.", ""], ["Distributor: Returns are not guaranteed, so we will review it every year.", ""]] }, { "r": "ok_factsheet", "m": "email", "t": "ok", "segs": [["Dear investor,", ""], ["As you asked, I am sharing the AMC\u2019s fund fact sheet with the scheme\u2019s performance.", ""], ["Please read it along with the scheme documents.", ""]] }, { "r": "ok_factsheet", "m": "talk", "t": "ok", "segs": [["Client: How have these schemes done?", ""], ["Distributor: Here are the figures from the AMCs\u2019 own fact sheets.", ""], ["Distributor: Past performance may or may not continue.", ""]] }, { "r": "ok_review", "m": "call", "t": "ok", "segs": [["Client: I invested directly. Will you look at my portfolio?", ""], ["Distributor: Since you have asked, I can review it.", ""], ["Distributor: First I need to understand your goals and risk profile.", ""]], "sit": "The investor called the distributor on his own." }, { "r": "ok_review", "m": "talk", "t": "ok", "segs": [["Client: My funds are with another agent. Can you give a second opinion?", ""], ["Distributor: Yes, as you have requested it.", ""], ["Distributor: Please share your statements and your goals.", ""]], "sit": "The investor walked into the office on his own." }, { "r": "ok_commonweb", "m": "web", "t": "ok", "segs": [["Sample Financial Services", "big"], ["Mutual funds \xB7 Insurance \xB7 Stock broking", ""], ["ARN-XXXXX \xB7 SEBI Regn. No. INZ-XXXXX \xB7 IRDA Regn. No. XXXXX", ""], ["AMFI-registered Mutual Fund Distributor", ""]], "sit": "One website for all the services of the firm." }, { "r": "ok_commonweb", "m": "bro", "t": "ok", "segs": [["Sample Financial Services", "big"], ["Mutual funds \xB7 Life insurance \xB7 Demat account", ""], ["ARN-XXXXX \xB7 SEBI Regn. No. INZ-XXXXX \xB7 IRDA Regn. No. XXXXX", ""], ["AMFI-registered Mutual Fund Distributor", ""]], "sit": "One brochure for all the services of the firm." }, { "r": "ok_profile", "m": "office", "t": "ok", "segs": [["Risk profile filled with the client and signed by him", ""], ["Stored in the office system, with a back-up", ""], ["Reviewed and updated every year", ""]] }, { "r": "ok_profile", "m": "talk", "t": "ok", "segs": [["Client: Which fund should I buy?", ""], ["Distributor: Before I suggest anything, let us go through a few questions on risk.", ""], ["Distributor: I will keep your answers on record.", ""]] }, { "r": "ok_profile", "m": "office", "t": "ok", "segs": [["A new client came in", ""], ["Risk profiling was done and recorded", ""], ["Schemes suited to the profile were recommended", ""], ["The order was placed", ""]], "sit": "The steps a distributor followed for a new client." }, { "r": "ok_exec", "m": "office", "t": "ok", "segs": [["The client picked a scheme on his own", ""], ["The distributor wrote to him that it is not suitable, and he acknowledged it", ""], ["The client confirmed in writing that it is \u201Cexecution only\u201D", ""], ["Only then was the order executed", ""]], "sit": "The steps followed for an execution-only order." }, { "r": "ok_exec", "m": "office", "t": "ok", "segs": [["Written note to the client on unsuitability", ""], ["The client\u2019s acknowledgement and confirmation", ""], ["Both preserved for audit and due diligence", ""]], "sit": "What the file holds for an unsuitable execution-only order." }, { "r": "ok_complaint", "m": "office", "t": "ok", "segs": [["A client complained of a wrong SIP date.", ""], ["It was entered in the complaint register the same day.", ""], ["The office worked with the AMC and closed it within the week.", ""]] }, { "r": "ok_complaint", "m": "call", "t": "ok", "segs": [["Client: My redemption has not come.", ""], ["Distributor: I am noting your complaint now and will take it up with the AMC.", ""], ["Distributor: I will update you tomorrow.", ""]] }, { "r": "ok_commission", "m": "talk", "t": "ok", "segs": [["Client: Do you earn on these funds?", ""], ["Distributor: Yes. Here is the commission I receive on each of the three schemes.", ""], ["Distributor: They are Regular Plans.", ""]] }, { "r": "ok_commission", "m": "email", "t": "ok", "segs": [["Dear investor,", ""], ["The trail commission we receive on each recommended scheme is given below.", ""], ["You may also consider products that we do not offer.", ""]] }, { "r": "ok_risk", "m": "talk", "t": "ok", "segs": [["Client: Is this equity fund safe?", ""], ["Distributor: It can fall in the short term, and you may lose capital. It suits a long holding period.", ""], ["Distributor: Please read the scheme documents before you decide.", ""]] }, { "r": "ok_risk", "m": "call", "t": "ok", "segs": [["Client: What is the catch in this fund?", ""], ["Distributor: There is a 1% exit load in the first year, and the risk level is Very High.", ""], ["Distributor: I am sending the KIM. Do read it.", ""]] }, { "r": "ok_forms", "m": "form", "t": "ok", "segs": [["Mobile and email: the investor\u2019s own", ""], ["EUIN: of the employee who met the investor", ""], ["Signed by the investor, with no changes after signing", ""]] }, { "r": "ok_forms", "m": "office", "t": "ok", "segs": [["A client asked in writing to change his mobile number.", ""], ["The office kept his request and then sent the change to the AMC.", ""], ["The client got a confirmation on both numbers.", ""]] }, { "r": "ok_sub", "m": "team", "t": "ok", "segs": [["Owner: A campaign for our sub-distributors starts today.", ""], ["Owner: Every sale must suit the client. No mis-selling, no churning.", ""], ["Owner: Payment will be trail commission only, in money.", ""]] }, { "r": "ok_sub", "m": "office", "t": "ok", "segs": [["Training for sub-distributors was planned.", ""], ["It will be held at our city office, at a reasonable cost.", ""], ["Topics: code of conduct and risk profiling.", ""]] }, { "r": "ok_group", "m": "talk", "t": "ok", "segs": [["Client: Why are you suggesting this ABC fund?", ""], ["Distributor: First, you should know we are a group company of ABC Mutual Fund, and this is the commission we receive.", ""], ["Distributor: It also fits your risk profile. Here are other schemes too.", ""]] }, { "r": "ok_logo", "m": "board", "t": "ok", "segs": [["Sample Investments", "big"], ["ABC Mutual Fund|PQR Mutual Fund|LMN Mutual Fund", "logos"], ["ARN-XXXXX \xB7 AMFI-registered Mutual Fund Distributor", "id"]], "sit": "Each fund house gave written approval for its logo." }] };
var ASSET_LINKS = '[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"com.theexcelist.finplay","sha256_cert_fingerprints":["D0:C0:9B:4B:48:04:06:BB:DE:74:EF:9E:1C:3D:7D:AD:54:65:F0:D2:A1:E1:C6:1B:98:03:AD:68:8D:94:9D:D7"]}}]';
var PLAYER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#004AAD">
<link rel="icon" type="image/png" href="data:image/png;base64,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">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>FinPlay | The Excelist</title>
<style>
:root{
  --navy:#004AAD; --navy-d:#00337A; --sky:#51ADE5; --ink:#0B1F3A; --muted:#5B6B82;
  --bg:#F2F6FC; --card:#fff; --line:#D3DEEE; --hl:#D9E9FB; --cur:#FFD452;
  --ok:#157F47; --ok-bg:#DDF3E6; --bad:#BF2F25; --bad-bg:#FBE3E0;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-tap-highlight-color:transparent}
button,input,textarea{font:inherit;color:inherit}
button{cursor:pointer}
[hidden]{display:none!important}
.wrap{max-width:980px;margin:0 auto;padding:0 14px}
.top{background:#fff;border-bottom:3px solid var(--navy)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:56px}
.logo{height:38px;width:auto;display:block}
.who{font-size:13px;text-align:right;line-height:1.25;color:var(--muted);min-width:0}
.who b{display:block;color:var(--ink);font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}
body.playing .logo{height:28px}
body.playing .top .wrap{min-height:44px}

.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:22px 18px;margin:18px auto;max-width:460px;box-shadow:0 6px 22px rgba(0,50,120,.07)}
.kicker{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--navy);font-weight:700;margin:0 0 4px}
h1{font-size:28px;line-height:1.15;margin:0 0 8px;letter-spacing:-.01em;text-wrap:balance}
h2{font-size:20px;margin:0 0 10px}
p{margin:0 0 12px}
.muted{color:var(--muted)}
.small{font-size:13px}
label{display:block;font-weight:600;font-size:14px;margin:14px 0 6px}
.arnbox{display:flex;border:2px solid var(--navy);border-radius:10px;overflow:hidden;background:#fff}
.arnbox span{background:var(--navy);color:#fff;font-weight:700;padding:0 14px;display:flex;align-items:center;letter-spacing:.04em}
.arnbox input{flex:1;min-width:0;border:0;outline:0;padding:13px 12px;font-size:20px;font-weight:600;letter-spacing:.06em}
.field{width:100%;border:1.5px solid var(--line);border-radius:10px;padding:12px;outline:0;background:#fff}
.field:focus{border-color:var(--navy)}
.btn{display:block;width:100%;border:0;border-radius:10px;background:var(--navy);color:#fff;font-weight:700;padding:14px 16px;margin-top:16px;font-size:16px}
.btn:hover{background:var(--navy-d)}
.btn:disabled{opacity:.55;cursor:default}
.btn.ghost{background:#fff;color:var(--navy);border:1.5px solid var(--navy);margin-top:10px}
.btn.small{display:inline-block;width:auto;padding:8px 14px;margin:0;font-size:14px}
:focus-visible{outline:3px solid var(--sky);outline-offset:2px}
.msg{margin-top:12px;padding:10px 12px;border-radius:10px;font-size:14px;background:var(--bad-bg);color:var(--bad)}
.msg.info{background:var(--hl);color:var(--navy-d)}
.facts{list-style:none;margin:6px 0 0;padding:0;border-top:1px solid var(--line)}
.facts li{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line);font-size:15px}
.facts span{color:var(--muted);flex:none}
.facts b{text-align:right;word-break:break-word;font-weight:600}
.rules{margin:14px 0 0;padding-left:18px;font-size:14px;color:var(--muted)}
.rules li{margin:3px 0}
.dash{max-width:760px;margin:16px auto 8px}
.hero{position:relative;overflow:hidden;color:#fff;border-radius:18px;padding:18px;background:linear-gradient(135deg,#0056C7 0%,#004AAD 45%,#0A2A5E 100%);box-shadow:0 12px 28px rgba(0,50,120,.24)}
.hero::before{content:"";position:absolute;right:-70px;top:-90px;width:240px;height:240px;border-radius:50%;background:rgba(81,173,229,.28)}
.hero::after{content:"";position:absolute;left:-50px;bottom:-110px;width:200px;height:200px;border-radius:50%;background:rgba(255,212,82,.14)}
.hero-top{position:relative;z-index:1;display:flex;align-items:center;gap:12px}
.hero-id{flex:1;min-width:0}
.hero-hi{margin:0;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.85}
.hero h2{margin:2px 0;font-size:21px;line-height:1.2;color:#fff;overflow-wrap:anywhere}
.hero-sub{margin:0;font-size:13.5px;opacity:.92}
.hero-sub span + span::before{content:"\\00B7";margin:0 6px}
.hero-out{flex:none;align-self:flex-start;border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff;border-radius:99px;padding:6px 12px;font-size:13px;font-weight:700;white-space:nowrap}
.hero-out:hover{background:rgba(255,255,255,.14)}
.hero-stats{position:relative;z-index:1;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:16px}
.hero-stats div{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:10px 6px;text-align:center;min-width:0}
.hero-stats b{display:block;font-size:24px;line-height:1.1;font-variant-numeric:tabular-nums}
.hero-stats span{display:block;font-size:11.5px;opacity:.9;margin-top:4px}
.hero-stats i{display:block;font-style:normal;font-size:11px;opacity:.75;margin-top:1px}
.dash .msg{margin-top:14px}
.dash-h{margin:22px 2px 10px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--navy)}
.games{display:grid;gap:12px;grid-template-columns:1fr}
.gcard{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 6px 20px rgba(0,50,120,.07);display:flex}
.gart{flex:none;width:112px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#DCEAFB,#F4F9FF);padding:10px}
.gcard.ws .gart{background:linear-gradient(135deg,#D8EEFB,#F2FAFF)}
.gart svg{width:100%;height:auto;max-height:104px;display:block}
.gbody{flex:1;min-width:0;padding:14px 14px 16px;display:flex;flex-direction:column;gap:6px}
.gbody h4{margin:0;font-size:18px;line-height:1.2}
.gbody p{margin:0;font-size:14px;color:var(--muted);flex:1}
.gmeta{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
.gmeta span{font-size:12px;font-weight:700;color:var(--navy-d);background:var(--hl);border-radius:99px;padding:3px 9px}
.gbody .btn{margin-top:10px;padding:12px 14px}
@media (min-width:640px){
  .games{grid-template-columns:1fr 1fr}
  .gcard{flex-direction:column}
  .gart{width:auto;height:128px}
  .gart svg{width:auto;height:100%;max-height:none}
  .hero{padding:22px}
  .hero h2{font-size:24px}
}
.fold{background:#fff;border:1px solid var(--line);border-radius:12px;margin-top:12px;padding:0 14px}
.fold summary{cursor:pointer;font-weight:700;padding:12px 0;color:var(--ink)}
.fold[open]{padding-bottom:12px}
.fold .rules{margin-top:0}
.fold .facts{margin-top:0}
.hist{list-style:none;margin:0;padding:2px 14px;background:#fff;border:1px solid var(--line);border-radius:14px}
.hist:not(.open) li.more{display:none}
.hist:not(.open) li:nth-child(3){border-bottom:0}
.histmore{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:8px;padding:10px 12px;border:1.5px solid var(--navy);border-radius:12px;background:#fff;color:var(--navy);font-weight:700;font-size:14px;cursor:pointer}
.histmore:hover{background:var(--hl)}
.histmore svg{transition:transform .15s ease}
.histmore[aria-expanded="true"] svg{transform:rotate(180deg)}
.hist li{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}
.hist li:last-child{border-bottom:0}
.hist .gi{flex:none;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11.5px;letter-spacing:.04em;color:#fff;background:var(--navy)}
.hist .gi.ws{background:var(--sky);color:var(--ink)}
.hist .when{flex:1;min-width:0;color:var(--muted);font-variant-numeric:tabular-nums;font-size:12.5px;line-height:1.3}
.hist .when em{display:block;font-style:normal;font-weight:700;color:var(--ink);font-size:14px}
.hist .sc{font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;padding:3px 9px;border-radius:99px;background:var(--hl);color:var(--navy-d)}
.hist .sc.full{background:#FFE08A;color:#4D3900}
.hist .t{color:var(--muted);font-variant-numeric:tabular-nums;width:42px;text-align:right}
.hist button{border:1.5px solid var(--navy);background:#fff;color:var(--navy);border-radius:8px;padding:5px 10px;font-weight:700;font-size:13px;white-space:nowrap}
.hist .ns{color:var(--muted);font-size:13px;white-space:nowrap}
.tag{display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:99px;background:var(--bad-bg);color:var(--bad);margin-left:6px;vertical-align:middle}

/* ---------- game ---------- */
.bar{position:sticky;top:0;z-index:5;background:var(--bg);padding:8px 0;display:flex;align-items:center;gap:10px}
.stat{background:#fff;border:1px solid var(--line);border-radius:10px;padding:5px 10px;font-size:13px;color:var(--muted);line-height:1.2}
.stat b{display:block;font-size:16px;color:var(--ink);font-variant-numeric:tabular-nums}
.bar .btn{margin:0 0 0 auto;width:auto;padding:10px 18px}
.play{display:grid;gap:16px;grid-template-columns:1fr}
.gridbox{display:flex;justify-content:center}
.grid{position:relative;display:grid;gap:0;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.cell{position:relative;background:#fff;border:1.5px solid var(--ink);margin:-.75px;display:flex;align-items:center;justify-content:center;font-weight:700;text-transform:uppercase;cursor:pointer;line-height:1;padding:0;border-radius:0}
.cell i{position:absolute;top:1px;left:2px;font-style:normal;font-weight:600;font-size:.36em;color:var(--muted);line-height:1}
.cell.hl{background:var(--hl)}
.cell.cur{background:var(--cur);z-index:1}
.cell.right{background:var(--ok-bg);color:var(--ok)}
.cell.wrong{background:var(--bad-bg);color:var(--bad)}
.grid.ws{touch-action:none;border:1.5px solid var(--ink);border-radius:6px;overflow:hidden;background:#fff}
.grid.ws .cell{border:0;margin:0;cursor:pointer;box-shadow:inset 0 0 0 .5px #D6E0EF}
.cell.found{background:var(--wf,#CFE6FB);color:var(--ink)}
.cell.sel{background:var(--cur)}
.cell.badsel{background:var(--bad-bg);color:var(--bad)}
.wshelp{margin:0 0 10px;font-size:13.5px;color:var(--muted)}
.clues{display:grid;grid-template-columns:1fr;gap:6px 22px}
.clues.one li{cursor:default}
.clues h3{margin:8px 0 4px;font-size:14px;letter-spacing:.12em;text-transform:uppercase;color:var(--navy)}
.clues ol{list-style:none;margin:0;padding:0}
.clues li{display:flex;gap:8px;padding:7px 8px;border-radius:8px;font-size:14.5px;cursor:pointer;line-height:1.35}
.clues li b{flex:none;width:22px;text-align:right;color:var(--navy)}
.clues li.on{background:var(--hl)}
.clues li.filled .t{color:var(--muted)}
.clues li.filled b::after{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--sky);margin-left:3px;vertical-align:middle}
.clues li .mark{flex:none;font-weight:700;margin-left:auto;padding-left:6px}
.clues li.ok .mark{color:var(--ok)} .clues li.no .mark{color:var(--bad)}
.clues li .ans{display:block;font-weight:700;letter-spacing:.08em;font-size:13px;margin-top:2px;color:var(--ok)}
.clues li .typed{display:block;font-size:12.5px;color:var(--bad);letter-spacing:.06em}
.dock{position:fixed;left:0;right:0;bottom:0;z-index:10;background:#fff;border-top:2px solid var(--navy);padding:6px 6px calc(6px + env(safe-area-inset-bottom));box-shadow:0 -6px 18px rgba(0,40,100,.12)}
.cluebar{display:flex;align-items:stretch;gap:6px;max-width:640px;margin:0 auto}
.cluebar button{flex:none;width:40px;border:0;border-radius:8px;background:var(--hl);color:var(--navy);font-size:22px;font-weight:700;line-height:1}
.cluebar div{flex:1;min-width:0;font-size:14px;line-height:1.3;display:flex;align-items:center;min-height:44px;padding:2px 4px}
.cluebar div b{color:var(--navy);margin-right:6px;flex:none}
.kb{max-width:640px;margin:6px auto 0;display:grid;gap:5px}
.kb .row{display:flex;gap:4px;justify-content:center}
.kb button{flex:1 1 0;max-width:58px;height:42px;border:0;border-radius:7px;background:#E7EEF8;font-weight:700;font-size:17px;padding:0;color:var(--ink);touch-action:manipulation}
.kb button:active{background:var(--sky);color:#fff}
.kb button.wide{flex:1.6 1 0;max-width:90px;background:var(--navy);color:#fff;font-size:14px}
@media (hover:hover) and (pointer:fine){ .kb{display:none} }
@media (min-width:860px){
  .play{grid-template-columns:auto 1fr;align-items:start}
  .clues{grid-template-columns:1fr 1fr}
  .clues.one{grid-template-columns:1fr}
}

/* ---------- result ---------- */
.center{text-align:center}
.trio{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0 4px}
.trio .stat{text-align:center}

.modal{position:fixed;inset:0;z-index:30;background:rgba(8,25,55,.55);display:flex;align-items:center;justify-content:center;padding:18px}
.modal .card{margin:0;width:100%;max-width:380px}
#share{align-items:flex-start;overflow:auto}
#share .card{margin:auto;max-width:420px}
.btn.share{background:var(--sky);color:var(--ink);margin-top:10px}
.btn.share:hover{background:#3C9BD6}
.shimg{display:block;width:100%;max-width:300px;height:auto;margin:4px auto 12px;border-radius:12px;border:1px solid var(--line)}
.spin{display:inline-block;width:16px;height:16px;border:2.5px solid currentColor;border-right-color:transparent;border-radius:50%;animation:sp .7s linear infinite;vertical-align:-3px;margin-right:8px}
@keyframes sp{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
footer{text-align:center;font-size:12px;color:var(--muted);padding:18px 14px 26px}
.lhead{display:flex;align-items:center;gap:16px;margin-bottom:12px}
.lhead .kicker{margin:0}.lhead h1{margin:2px 0 0}
.gicon{width:78px;height:78px;flex:none;filter:drop-shadow(0 8px 14px rgba(0,74,173,.3));animation:gfloat 4s ease-in-out infinite}
@keyframes gfloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.gicon{animation:none}}
.rtop{max-width:560px;margin:14px auto}
.rhero{text-align:center;padding:20px 16px 16px}
.rhero > *{position:relative;z-index:1}
.rhero h2{margin:8px 0 0;font-size:24px}
.ring{position:relative;width:132px;height:132px;margin:10px auto 0}
.ring svg{width:100%;height:100%;display:block}
.ring circle{fill:none;stroke-width:10}
.ring-bg{stroke:rgba(255,255,255,.18)}
.ring-fg{stroke:var(--cur);stroke-linecap:round;stroke-dasharray:0 400;transition:stroke-dasharray .8s ease}
.ring-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.ring-in b{font-size:46px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.ring-in span{font-size:13px;opacity:.9;margin-top:4px}
.rhero .hero-stats svg{display:block;width:18px;height:18px;margin:0 auto 5px;opacity:.9}
.rhero .hero-stats b{font-size:19px}
.acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.abtn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:118px;padding:14px 10px;border-radius:16px;border:0;text-align:center;font:inherit;cursor:pointer;box-shadow:0 6px 16px rgba(0,50,120,.14);transition:transform .12s ease, box-shadow .12s ease}
.abtn:hover{transform:translateY(-2px);box-shadow:0 10px 22px rgba(0,50,120,.2)}
.abtn:active{transform:translateY(0)}
.abtn:disabled{opacity:.6;cursor:default;transform:none}
.abtn .ai{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;margin-bottom:6px;background:rgba(255,255,255,.2)}
.abtn .at{font-weight:800;font-size:15.5px;line-height:1.2}
.abtn .as{font-size:12.5px;opacity:.9;line-height:1.25}
.a-again{background:linear-gradient(135deg,#1B6FE0,#00337A);color:#fff}
.a-other{background:linear-gradient(135deg,#FFE48A,#FFB61F);color:var(--ink)}
.a-other .ai,.a-share .ai{background:rgba(255,255,255,.45)}
.a-share{background:linear-gradient(135deg,#8FD0F7,#3C9BD6);color:var(--ink)}
.a-dash{background:#fff;color:var(--navy);box-shadow:inset 0 0 0 1.5px var(--navy),0 6px 16px rgba(0,50,120,.1)}
.a-dash .ai{background:var(--hl)}
@media (prefers-reduced-motion:reduce){.ring-fg,.abtn{transition:none}}
.ibtn{display:flex;align-items:center;justify-content:center;gap:8px}
.ibtn[hidden]{display:none}

/* ---- dashboard: one tile for games played, one best score per game ---- */
.hero-stats.five{grid-template-columns:repeat(2,1fr)}
.hero-stats.five .tot{grid-column:1/-1;display:flex;align-items:baseline;justify-content:center;gap:10px;padding:8px 6px}
.hero-stats.five .tot b{font-size:26px}.hero-stats.five .tot span{margin:0;font-size:13px}
@media (min-width:640px){.hero-stats.five{grid-template-columns:repeat(5,1fr)}.hero-stats.five .tot{grid-column:auto;display:block;padding:10px 6px}.hero-stats.five .tot span{margin-top:4px;font-size:11.5px}}
.gcard.sc .gart{background:linear-gradient(135deg,#FFF3C9,#FFE08A)}
.gcard.sp .gart{background:linear-gradient(135deg,#FBE3E0,#FFD0C9)}
.hist .gi.sc{background:var(--cur);color:var(--ink)}
.hist .gi.sp{background:var(--bad);color:#fff}
/* ---- shared by Word Scramble and Spot the Violation ---- */
.narrow{max-width:640px;margin:0 auto}
.gdots{display:flex;gap:5px;margin:2px 0 12px}
.gdots button{flex:1;height:8px;min-width:0;border:0;border-radius:4px;background:var(--line);padding:0;cursor:pointer}
.gdots button.ok{background:var(--ok)}.gdots button.no{background:var(--bad)}.gdots button.now{background:var(--navy)}
.gdots.still button{cursor:default}
.gpanel{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;box-shadow:0 6px 22px rgba(0,50,120,.07)}
/* ---- Word Scramble ---- */
.xclue{margin:0;font-size:18px;font-weight:600;line-height:1.35}
.xclue small{display:block;color:var(--muted);font-weight:700;font-size:12px;letter-spacing:.08em;margin-bottom:4px}
.xrow{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:16px}
.xtile{width:42px;height:48px;border-radius:10px;border:0;font:inherit;font-weight:800;font-size:21px;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;-webkit-user-select:none;color:var(--ink);padding:0}
.xslot{background:#fff;border:2px dashed #A9BBD6}
.xslot.full{border:2px solid var(--navy);background:var(--hl)}
.xslot.given{border:2px solid #C99400;background:linear-gradient(180deg,#FFF1BF,#FFD86B);cursor:default}
.xpool .xtile{background:linear-gradient(180deg,#FFE48A,#FFC83D);box-shadow:0 3px 0 #C99400}
.xpool .xtile.used{visibility:hidden}
.xrow.good .xslot{border:2px solid var(--ok);background:var(--ok-bg);color:var(--ok);cursor:default}
.xrow.wrong .xslot:not(.given){border-color:var(--bad);background:var(--bad-bg);color:var(--bad);animation:xshake .35s}
@keyframes xshake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.xmsg{min-height:24px;margin:12px 0 0;text-align:center;font-weight:700}
.xmsg.ok{color:var(--ok)}.xmsg.no{color:var(--bad)}
.xacts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
.xbtn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:64px;border-radius:14px;border:1.5px solid var(--navy);background:#fff;color:var(--navy);font:inherit;font-weight:700;font-size:13.5px;cursor:pointer;padding:8px 6px}
.xbtn:hover{background:var(--hl)}.xbtn:disabled{opacity:.45;cursor:default;background:#fff}
@media (max-width:400px){.xtile{width:34px;height:42px;font-size:18px}.xrow{gap:5px}}
@media (prefers-reduced-motion:reduce){.xrow.wrong .xslot{animation:none}}
/* ---- Spot the Violation ---- */
.vsit{font-size:14px;color:var(--muted);margin:0 0 10px}
.vsit b{color:var(--ink)}
.vpost{border-radius:16px;overflow:hidden;border:1px solid var(--line);background:#fff;box-shadow:0 6px 20px rgba(0,50,120,.08)}
.vpost.wait{opacity:.6}
.vhead{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--line);font-size:13.5px}
.vav{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#51ADE5,#004AAD);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none}
.vpn{min-width:0}.vpn b{display:block;line-height:1.2}.vpn small{color:var(--muted);font-size:12px}
.vsample{margin-left:auto;font-size:10.5px;font-weight:800;letter-spacing:.05em;color:var(--muted);border:1px solid var(--line);border-radius:6px;padding:3px 6px;white-space:nowrap}
.vbody{padding:14px 12px;display:grid;gap:8px}
.vseg{display:block;width:100%;text-align:left;border:2px solid transparent;border-radius:10px;padding:8px 10px;background:rgba(0,74,173,.05);cursor:pointer;font:inherit;font-size:15px;line-height:1.35;color:inherit;position:relative}
.vseg:hover{border-color:var(--sky)}
.vseg.big{font-size:19px;font-weight:800}
.vseg.id{font-size:12.5px;font-weight:700}
.vpost.done .vseg{cursor:default}.vpost.done .vseg:hover{border-color:transparent}
.vseg.hit{border-color:var(--bad)!important;background:var(--bad-bg)!important;color:#7E1B14!important}
.vseg.hit::after,.vmiss::after{content:"VIOLATION";position:absolute;right:8px;top:-9px;background:var(--bad);color:#fff;font-size:10px;font-weight:800;letter-spacing:.06em;padding:2px 6px;border-radius:5px}
.vseg.pick{outline:3px solid var(--cur);outline-offset:1px}
.vmiss{position:relative;border:2px dashed var(--bad);border-radius:10px;padding:8px 10px;color:#7E1B14;background:var(--bad-bg);font-size:14px;font-weight:600}
.vmiss::after{content:"MISSING"}
.vpost.fine{border-color:var(--ok);box-shadow:0 0 0 3px var(--ok-bg)}
.vlogos{display:flex;gap:8px;flex-wrap:wrap}
.vlogos i{font-style:normal;font-size:11.5px;font-weight:800;border:1.5px solid #9AA9BF;border-radius:6px;padding:6px 8px;background:#fff;color:#44546C}
.vpost.status .vbody{background:#0F3D33;color:#fff}.vpost.status .vseg{background:rgba(255,255,255,.1)}
.vpost.print{background:#FFFBEF;border:1.5px solid #D8C69A}.vpost.print .vhead{border-color:#E6D9B6}.vpost.print .vseg{background:rgba(120,90,0,.06)}
.vpost.board .vbody{background:#12284A;color:#fff;text-align:center}.vpost.board .vseg{background:rgba(255,255,255,.08);text-align:center}.vpost.board .vlogos{justify-content:center}
.vpost.video .vbody{background:linear-gradient(135deg,#1B2B45,#33466B);color:#fff}.vpost.video .vseg{background:rgba(255,255,255,.1)}
.vplay{width:46px;height:32px;border-radius:9px;background:#fff;margin:2px auto 4px;display:flex;align-items:center;justify-content:center}
.vplay::before{content:"";border-left:13px solid #1B2B45;border-top:8px solid transparent;border-bottom:8px solid transparent;margin-left:3px}
.vpost.talk .vbody{background:#F4F7FB}
.vpost.talk .vseg{width:auto;max-width:90%;border-radius:14px;background:#fff;box-shadow:0 1px 2px rgba(0,50,120,.12)}
.vpost.talk .vseg.me{justify-self:end;background:var(--hl)}
.vpost.talk .vseg.them{justify-self:start}
.vask{font-weight:800;font-size:17px;margin:14px 0 4px}
.vchoices{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.vcbtn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;border-radius:14px;border:1.5px solid var(--navy);background:#fff;color:var(--navy);font:inherit;font-weight:700;font-size:14px;cursor:pointer;padding:8px 10px;text-align:left;line-height:1.2}
.vcbtn:hover{background:var(--hl)}.vcbtn.pick{outline:3px solid var(--cur)}
.vverdict{margin-top:12px;border-radius:14px;padding:14px;border:1.5px solid}
.vverdict.ok{border-color:var(--ok);background:var(--ok-bg)}.vverdict.no{border-color:var(--bad);background:var(--bad-bg)}
.vverdict h3{margin:0;font-size:17px}
.vverdict.ok h3{color:var(--ok)}.vverdict.no h3{color:var(--bad)}
.vverdict p{margin:8px 0 0;font-size:14.5px}
.vverdict .vrule{font-size:13px;font-weight:700}
.vnext{display:flex;align-items:center;justify-content:center;gap:8px}
/* ---- answers list on the score screen of the two newer games ---- */
.rlist{max-width:640px;margin:0 auto 14px}
.rlist h3{margin:0 0 6px;font-size:16px}
.rlist ol{list-style:none;margin:0;padding:0}
.rlist li{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14.5px}
.rlist li:last-child{border-bottom:0}
.rlist .m{flex:none;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:#fff}
.rlist .m.ok{background:var(--ok)}.rlist .m.no{background:var(--bad)}
.rlist b{display:block}
.rlist span{display:block;color:var(--muted);font-size:13.5px;margin-top:2px}
.rlist .y{color:var(--bad)}.rlist .rf{font-weight:700;color:var(--ink);font-size:12.5px}
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <img class="logo" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAggAAABlCAMAAAAf1+v8AAAAkFBMVEX///////7+/////v7+/v/+/v79/v/9/f78/f77/P72+fzu8/nn7/fO4PC2zumPsttYsOZRreVQreVLqONjjMU7cbocXbMQVbIKTakETa4DTa4CTK4CS6wBTK4BS64BS60BS6wBSqwAS60ASq0ASqwER6QASasAR6wAR6oARagAQqgAQKgAPqcAP5sAO58ANJHbEbOdAAAb3UlEQVR42u1dCZuiOrPm4zLIjt0CSsMZj0dRNun//+9uVRIgAYJo9yw9Y+aZfmQRyvCS1PJWRVFuNlV5tmdTtCcUnk1RdEUxLct8IuGvh4HlurapqLr+7I2/tqm6onueA3+1Z2f83cOBu/bpZ8v1/Kem8LfiwPY3G991HADBerN5sZXnwPBX4sBdb15eAAAbbC/rjavowrTxbH8JDl4BB31bb3wOCE8Y/C16omqteRzAmLD2dLUfDUz32UnKX+FFcjavFAOvAILXteea7WBAYLBem0/l8Y83Fshb77XKwdpHE5Ie0HBUsDzQHUWV4dn+uLbqnq/tYnMsNg6oAA40GxyEAagM3hMIf3IzFNelZiKnGRK3oop7bc9/pXPGZv3EwR/cTMUPDIPpCTo2DUcCgw0RxJ/A2qvzHBL+ZBxcHH3FKY26YRp0fHAQBa+cISHODaun6vgnzQtevYUX3WTNoA9Xcz2LMyMoDF59R+2fvWY8e+8Pshc0Z5fmoct5kjHGEIRx7eFg0c8KmxffERGkuNazA/8cgyGo4315CQOftCAIo7isqzKpAsVSvE3rXFp7jsKFJA1NsYPcU4wntekPwYGbp8djcizruq5q/FPmxyR+S5IiMkBJeKXupbVnU7dSBwPFi6o6UEzliYQ/Q1OEAeF4PB6SOI7xf5wkyeGI7XAB95GObqS1jy5GYTRQvLDK4zI0ho/dfM4Wytd0K4dlcpxsce2TucHHOUFpYw6KhmMAwKBMEoKV1QAInvUcEr4oEN7GINjj5FDD3KDaDnMxsqkEhwYvLKskYVgxB/PC+ul9/JrGo9+kcbKns8HxsN8nMEEkF1AZDlFgEX8jNyfAI7b9FgagWlSh+NR11XldW0814Uuaj35ag34IAIB2vOQlqIzFFowIGnockFHcIKrLpJ1M9vFgbtDB3nxGpr7q5OD6YDECAKqqOMZRGARUK1B405DEn0wvPNT5W6dTvB3ryNV0gdmyEcksz/aVZgfCX/ewuY7dKn1m5z9mtHZVNaM6ifctDJKkin1L4DSqYGS8bJ6M16/qSzAFgqoBbmaNCzwQWoLjEz9jFXcweCvLwFU4HIDHWQcjY71ZP7v0yzkRuDgTaSshm4GCAF3O69fNGh60VyQtDIoq9KhHoXNN9VPDk/msfCWGojOj1ak6mw8cQmtHR7OjqFaUJ2RSKOrIN5RV/3XVVCwYIDQLIPO0H78YO42M9tMY0BkXwVu/bBgbAZ6vReISb/uqCkE54HVJDECFjU+iVE+r4WsNCIq19nVCRFEhtAz/KSeFPUMTMlzW601PSUEd0FS8Mj5XeeiZoklhKKYfF2UIZ8DcYKpPZfFL5TBASpMzccQiWU6Ex8znOLyuwaCwt/Uu8BRBOUCfsxfWx/iyhTOs58zw5WYG0OtefbQYLdOANHjbQRvSXxMMCHkubEhwMUQVOGgfqAIM3KAo3/bgZ8S5xntGnb7azLChSSyva9YIACYx0M4NJORgcJMCwsAJdtWeRh4C5Ula+nIDgvPac4+wvb6+zDSAh++pOBjoAxj42/pCw1b7PAL/0t36gTbbkEmNTZV8T711FemrcPOWmuQ7N2+5RKZ54RZ0y9Jb3LgCqggvC9sryXqaUicABlF96ZyNceX9oiHBWN37InxYzpXx2TLd3bRPKGqzGAiEl0JQIISfYEPTnGALoYfO5xxX2z7yYC6VxHLmmtWeYEm+aDFnlvQypsStbtgfuqUxc0urLTwzI5MtF442e65bbJ0VupKdZatg+M1eodMR7PXrgqEA2Um2IsSiicuR0uCb4xsXeqjDzoOwUr0RZUXi3PR2W3nbQc0Of0c/mEMSfrcfPNtBJLvC1CBlgGIj/ULQ3jKYueUK47ByoU14Sl4oO2ELrvlwRz8YEhXOCGe6ZRtB3QpNsXzpSSEY8nMXgB+3aocEb3NjJMChgPCUxWJKJAnOdCFA4cZpz2fKK6AvGD0DLlg0KAAQ6uNF1o41PhU44ViPn0pA9kOnG0pQVbnkClOz1UrxtnVx+5b64Ja639/SL6S3JCeocpkuIJMS4s8uZ4AQVdJuuRRgqAOYw7qU3SECIMi/DzKG3XuKSNi8SsYBUAoYCCAALcYXdZYKCakQekdzg+Eg8pTu2pphReGiiAMAoYr3shbTpxLvx1QoQrbcUzodnCG7xls5BoKhunEOZJyZW1Yx+TAaEbhbpnEquULl01PfJDIlBQKhjPdJPgeEIpF1S4Iem5UV1rIfAcRjAMJhL+/YqgcC3IzkMTGTobUd0ZpE5wJjpeiCOkJQAKmQkOrSepwpP6WowL/QO5nwKW0XVd0ZAIHxXYZAOEqAQPZrTnxIuC/dBMJKCUkUdRZ7x/0lcoV7wisYAeMbb2nYJOhykAIBoJbuZTJRIFQJmFkLgTDoFgIEIqTkFmMgDDuWBwKto+f5futHWPs+YSTobRasqozGAqtNhdysVYxGfofuiC9kODD4V6dMk0UhB5waznnbLkTcfvu0BAisRy75VDvXIyCA5Ux42ufJL3S3PP5TbnkkIA7g4dFbetWb9JanmzJVi4BQ9d+mj7HbPpcABJUOx5O3oFMDv4NegesWHghdngK4FaGZfCa0rk5UUDBdj0uFdCDWCC8G0JS2EILqhwPwLnj5YX9ZpC3CuVtOp6LqRq8Tbf0FQKDjkkwtGgEB8Eu6MJ5Ww7YBpPulFzjjreCQgDhAmu8+hYmdPWfZFW7K5C4AAq8Hkgl4LyqL0Pd7ceecsjjq2EB8OhhpFEgoExDQ6DO2CAo2fD4szA1VXMXode5/z0qD8eCQXOKFidOm3TckvsDYzO2xzGVASCrfnm7mRLInPARI5JJ8AVVev8KR/a0fEzocUEmYTLJbovoKMpWe7AT9BhCwv/vTYUpK9pfY5a6wgrBPvt/nW0f2I2D+6psHoEnKUDxhnI+k0jblsjBMnTqk/fXA+UyjkU2KNCWO4mQqZlCl36mX8V7vBu3fYKShLQLCHVm/FAiz3G4RCQIOjF4m6fcJEHAKkLlxbgKB/60UCI7ANGVAWBbZcREIoBdMUVb1myVYKQjARHDh83pobNJoJMLAEC7lhnWyB+fS4rhD5/Q0NQYE+NR5a5cDgfvWrIu5A4LkCyqFH0MC0RiJfhB340Enk+yWHRBkJywAQnfyiszACAQYm/tLMCDYcPyWi9nUGBCEC7QZzzNmflcgAS2EcNvw2bBc6T0ab17xMNBNf0c08rcHvM1mNyKYEyPCoE9N7UcBQVNaJHzvkAA46OcF6Sg1HhE+AATunW2BwL28c0CYqojDRoTx22+FDpBWV9oYASYdB5SV4wXhtqirYx7Cw3Y2Q4fTGs0C3qGu4+vbHFCfTsrI0pRPBYJkHvkhU8MQCSIO7gDCZ0wN80CwpuZzdTkQlCjymBLQVcjQhQIJUVzVVZ5gFtQBHrnJzw1gOviuOTYrUCF/ezj8NAuEwBbVIsceKYuTepMjVRZDyResERI8fl64AwilRKZFyuJCIDjjWyjKQDubAYIKLs4i9IeFLgg5CQokJICB4ogg4LNhe88jjUVqQsIUaAcQ6bDQ5/IgM2EGCFOmWsxEe8B8rOTmYx9iaPWEfy4Feo/+6x/8QiB8wHxcAASp+RiFvioiYQYImPsKb/yZ5DWxAhlBiAlPkPBWYYGEmCXHswxHs41WIjEB8aPyZiZ+dv2N16pwVWgZ2ucC4Tzyl59FICyONbRAOEpjDWY/JhywsxMMqaT9c18MhLlYw8eAgJMLdSiNWl7WoS1oCvNAgETW+JiT2hi0VVAi47xHCPQYoJmxx9ghRHUyJdAkeX0wKQAMNmhQquBzi6vooeJrs0AYu3MPIhAWu5g7IEhdzGZ/77wNq6WFz+9fBoSHXcy3gWDKXcxJXIfaahkQ6BwFP4/UxmAtSfZ7aaUEUk6JTQn8YKC2MECDEkYKZ5vWqIgqfxgQEgSC+vsAQdVlQSfSLZ6YbCAFgsGAsKQBwujcwOgp2iAKBTWa29QHtLTCBsLRq0cq6PyGU0NNpoZ9NzWov83UgCETCENPRLqJrh4uBELbvQtAkFxAcwyZm3BATFDR09DX4yTORt9/tKD/b6ss5r2yqP4myiLZb/pT3BcyfEUa9ybO6QiaDSbR4QYG4j3oENU29D1b6zIhhYiVw8EAI5Kkejv1TtjKb2E+PhJrEHDwVqH52LkR1PvMR/sHmY/tmozja7vxmYahFwEBOYsR5KQkE1g4kKIp37FoSg4FM6ZZqyiE1dVo7pyN4HAgZTg13fHu1hPudCgFP96htO8dSjGHhN/AocTivBOmmXMfEOApOUFcl8RQ7BuqjMdL0RVNoXRFU7QF6dWEGs3MwbBuC7OCGfllXczqCAfWAAm/gYtZRmc3tHuBgO8rlEqJ0W9QFkhWKKBmClqRR3BJdEVThiCgxRTI2k9Dnhu4mTh1O75/WbAbI8LPCjppPzPoJBd6PugkS1t4AAi0lLKDnsQwIi0k3iXgKLFlPMwhCMAfTQYfbYIMTxMpNZYi7z3iWvwgEH5IGDrqw9DVDwlDK4+FoeXtfiDg696+5shQ0vjX3hx5BnUakIRRBEp4K5ZIhsclAts5A5kpl0+PNSwgptypLEpiDS0x5TuHgwESemKK5AqLYw2e5ARDUAMniCmQViJRRN0HgEAyfrhgE4k9GqtxehkMBUw7DNO6qD2Vr9bdwUBjT8gIyjI0NeVnAuHzqGo7pKrFl38EghKHhLS4RVXDZIxF5uPcCeaIqnYQqWq2LGvicI/5SHlJYk6fxAOktfwUCEgWoF3GyDkxubmBwoDlQUHAGpgpj+W+PQqElig6xeM8TpJX48OBp3JOk1eTBeTVyy3y6kVGXg1m2K35EW7MkVcvQ/JqAYOyvS0m6bf3OZTuLJ+N/JRdVed7tDeRDaG0iVJYvL+HAWbF+lvgMYb6SvlZQNCc7W9IZ09v0NndEt04k8fTwxsCYZbOjkA4T2c13OViJjlv1syUoXY0VgdJSlC3/wJOxjYaSVdyWLfF+7UeBm5YXeJD7CqPAWGcWGIuSnBJ3n5ygotXp9IrVCzpZi7BhYgvucAYCOMElxkgkKCTPgg6wblQQn3qgcPqLFgHiazfJCR+c/VzkLRKQJC31AQWg6LcNYSB1bmdIc0BXBOH6u07eWcedDGPstvML5rypsynvJkrK6ilJ7CpYSbljUwN0wdpGFoXgVDQNDd9cl5YrxnLiFVP4pjsuo0UFRBHhQmfBwEZEfIIbAoH1gftk2MRBhbkyMPKD3EdLM+FnkoyHQLhT0yCpSsdRAuVxakkWKmyCMQUfURMIXJNA4HkPsLDFLK/dQvXicf6ORvKL+BrbHYxCKKB6RZXvB+DkACDPGbspAfz9i2Rcj+zU9y/EtIAbpiPXVq8PNaw4JbGzC27tPg5mXAlRekJxlQUwV5kPk5Q1brkEVnNFJLzjKu+ghsJ/vmY/fbCMiAhcgD8Ag39E1w8Inl7O1d1HHrojeqDUJj3EFYF5MiTqVX/6QU3DeMLFsow9N+jfgYpp9UWzulSYF+H5bM64gIMBd/zqopD3+VtDoDDSoP4XIHFupPzx3Aw5RWWlc5Rf1zpHOVzbvljC9/c9Yvn+kJTb9XKIFltxCJmvIQiCkhFvm8aT0kgKwaiSXGIS5gfV88CvMrXK7U4D4Q1jF7uIabkFOQlEL3A1EVKAtTmNdHChnRYqJliPnHwBZEwXzWFrACsR01VdrwEo0OBxrLkX1vyclKlQFK7Fwcr49l+VRtYDvNzA9gNIYtJa30kiqBAJ/nRLBu2gnLtLlGmHfP5iilfcfmWUbHdl7Z8yhoW6lJbTZQLR7LcWJYfzWrzkqr9gAPPvYuIQBcMebZf0b6JbCMsxP8imA7EosTaKQQF2ooDAVOZHWSpbXrjAlQJFUwyHZb+uqsUs4YZV+Wz/YpWR6a4Lhutxd69ma4LhQL1qbAUIILQ1C1cx2PDMRXpIk5oFrsv9y3oBEAoeKrcs/20FufRMHtV1+eCTh0IiG7hWG0V5z4T0nchor2Cq1jevQt7DdYfFdJtwEnJtT1ap3G/vBz5ODif20ZW7p7//uj8dJbCLX6xi7dJBW2PH4Y3IoUoZwVJlgoSk+/1IiRjQW8Kzv2EIhopc7raRRtIG7hSNFYtAUyEcOcLS8hvaBSazjHAY/T1+2oxi0BIi6Zv1X/nut+qz/vTGQiVJ1YVqq7L/05pyZ0vbtcnPIk73BRwvBK25d2fFvyt8cb1WTzOC8oLRj6euONU8EYqKG7P4CAX+uBUdYKcQKbTaS8Kerol+A0gKDL2QF8xA0AQRJcaAls9KaVNiwYyAlkY9HUDy/uoj69IfKijoG9hueO2gqzIYTss0N+9L7Z4PB2cD7l2/VaR40nS4wGwbKRjwr+V8NUihz8516H/jgWlgh2ojIJgVPCBIAPBpYKIfbAr4AfsiCDnM8p0KAVB88OE4OfzYiCsXMJI7D3DMECsuLXekOAKIKjy/+L4wgiLhItA1w7XkZViog0xjHrdBwR4TnxUxGu2PDzdXR39D2s20TMhQtg0Af9LcJuzjL2sEUsGBXBc3JaleqVlxPNE3WvmKE6WdyGXsaCW4lLBygi3m9ASBRcE8Zs6sIRtmSB7LOvGhbx2DVDrs+JfQNz5ijLVoqDD7aHgN4AAsfXAbScBXOiNuzUpl0AYCceYLPzZklIwLdomUWiaBYumpKfcvYYPD4TzVWD5e+87x+RLeL5HjtkCIbJM/30nRNP8d756CJ7PgMDGNPi+vhAIjbDYlXu9uqbLA2FCUO+anggQbNNvMq7EJBG8XUqTCbpz+IFTDoS4EYLv9u7dMy1YwvlwiiHBFGQaCnpD8JsjAthw6DSy+qAlshFYxQyo9wsqR9JVYCeExbXHrx0OMADKmqvo6gcWqz8UO0dzuRHzCv3VbVsr/x2C8Ky/mwjQ+x6ZmsdNBu/h/9R229dXwTsdJl2o+EWmAgAGf35Udh3E88EoInWHFwQevHst2tMPRTYW1LueTxShiEi7P26C4GR8Bz+Lwc6HskIePzUc+iQzQRBAJPBXuFnmGpBS6CngABF2HQs6J/hNIGiQYQ1uZFgNGDIb4D/wJeILSXyhFTP2Xf11SIasMXNFp2nRGItWLZIMDUlOj6S+DoAAb1fXrldue4f9OwIC7uTOj1bddogjQEY+eorDjocq7OzP7ybPEyWBdps59h93YjYGwlhQCoQrkYkTPIMH9541+BHe7h0TVBS8Vz9EQcjQZF/7M7PsnSKB4uA9u7Y/jhNULvgCq0GxoSbed7I8NDRIfDoTA6dbRJ5kxP4HGbE5hB8tnADAtCC+akpvgWnBfCgFWgAC9u911zUKhAwb7brxiICdzFoKO7/hQyBfJUBIU/wq9NXuSo6HSnscW5afWhzQHemZA4Kzy/ozJ4DgDgUdAoEev1IZURAEQnRFSfEkrxdkJxPkmAKKrai/U1EgEgysfG8gDsiPy7qWEkHlgi+xGqBK5qUiz540bng6kBoqF1hD/gIgaIsu6QZNkyI5T68kyUlXPgEI3VIXruM3pD+z8/mczgAhPbMGO7l1LLCj0tP5TIEAFzkhEHS7v37QtDcuPbIL3oUeCNyaG97E1DAhaE51BAIEuz9OZARBUgoEEJfMHxYvSNwOAD5scpIhELjlN1yKBKyVbFiIg4ICoe2BczEv+AIgoLLvhnmdfydQgPrzaZcSC1xIlhFLKVqmpqODEbxHwfZCTIi1+2hFhBEQFFEHa1+0ZgYIp24cjURu63tKHioCAfuCAGFKWUQlld9BgKCIOtcICCNB31M4Hl93liZqsUzGEwUC6roECFNWA84E/I4TAsHgrYbiDEiA9CLjmwsDf06B0Al2S/AlQCDkUxczWNqUWMyJBXdEmXIZseBUWLH0R2CLlvWxRK0WAGIZyucAwXa75j8CBKf9tjENBKe/ftCkbEC++mRH2O4gIwInyBQQREFt0OmawyEpM89AYNj9cQkQ7LEgOCKIkpERoT/Rg98Bl4HBWNdW/jU7TAFhRvBFQKAVVC0uJRZzYjH0ZLdryCPzSGvTH4GrDV7aBt1LMBpZ6icBweNUMDr17tBZmvVAYNstEOg2aVRH4JTFMRDg+LW7fquUwYh65XcMlEUQBLezrLvRUNDsStytTdEAZRrox+9DLXcCCD73/WIoSLsDgWDvuBvlgBVUD0LgQ/pNzua9zqV8Q/BkGRB6Biit2q/3XEjTMPp0lyCMIdsFLlvWW1wUFiBofSAMLgNCazUQZ2lvNbDt3mroPbVXAoQMfn4mAYImWg2tVzinulbBdgythoYq473ndigoVQQBpJAaBWr3OxUcn0N2jcxbQOjNl1NeCIJQIPRWQ1PkxLEAPyI0EXnUaugFy24IfloIBFqHdSWkxJKKrFqXE4POJUx//F7WlxBVRNubrqjyGBB0zjwPGhhh223fMhAI37ptNM8j4xtvzjchAQLMaulVMiKI5nvr2QU1C422tvsRCCtHMN/FbXDY8eZ6UKJZB8wtF3rCjQCK1NzB+ZVquWMgCIJXEkEQCIblcy7m1mwEpGNufgOC2TOCDreFSWIWCCy3YWJNBXAwgaMA0m9giAEfwyUkzkgX5g5dUT8FCOSZaYIOZhuC8serQqQ/HNGzGJoGdvoJDQTDIDMtXtSgQDiUO0vqWTxxLwt5Zgavc4k6G+hgAucCvJ05PBkyhXq796zIdo6Byg0KEgGCGwYEWOgKZRoqm74oyIkXRMixARczeBbhd6PxEKJncSBodkPwJr0HCCqUPwLNwDJ006TrRfuUuEIpzTlhseIjMeH1Ahgo2ueMCCcwEh1RGecFBUPyGjrybQQCdipxQRN1APsXNEEPte0D+RjYy1zMZIznH/zsNgABZpd33OfjPE4Q5zUp9TQSmfAjPCSFAAEEEQWXCnLIMr7Uhr1DZRBVCDQewNcBs+c9grrX9HTPiEAXbnqhyzy9sHQXSH0iizjtGIsVUUCWjdc/SJXjYg3ZNQu5NtiCqfi6E7ffue0wwqNRdqBOSvhIPLdnvAjxHZ3wYfHnl7Kicqi0iYKMtgXRsvMJkQDnoE13OhUZ3dkJgjrA4Qo3J4jEH7pbJkgu3jjDrQxVyTO9x0CwLJsXPDvfBwSVJsIP+GvgRIZCKg4rlRCSBAdt9WHOZA8EeFKcO/X9WvCbV4jm8sevOAUPz28aqvmfzllzpToY9CVQD85T1z+fJP0PSht/YlMIkoy2yT3x4oBN1PNO56IXpGiuTc4EuTZUDRwKkssoA/i8r/yNM+RR4DXIPUB5zDJBsHxW0Ea40ZIRgeUq2UhfoyW7vTZHUgdeAkPBZyx+LFLV0rT3u+7S4ZZwfLjNzk/T7kJTH8Xz5TQu4cyUtMH2+EKwL20//hhBhj9xUrDZ7XmqmoSSMhjz/88i2bGgsHuuRvIRtE9hUYvk1apv4lY1PD48nZ7PXWjqYzm6oKwNb13J79x/58bdP0OQ/vTpLri5LSWvzoOhbRaojaA3OrbGPA7aZ9Hpg/DZflELPpSAYpjGM6ftb26QCKzfyUxdet1n+0VNUf4f8bEzfLKTlQwAAAAASUVORK5CYII=" alt="The Excelist - Educate, Elevate, Excel">
  <div class="who" id="who" hidden></div>
</div></header>

<main class="wrap">

  <!-- 1. ARN login -->
  <!-- shown for a moment when a logged-in player refreshes the page -->
  <section class="card center" id="s-load" hidden>
    <p class="muted" id="ld-text" style="margin:6px 0"><span class="spin"></span>Opening your games</p>
    <div class="msg" id="m-load" hidden role="alert"></div>
    <button class="btn" id="b-retry" hidden>Try again</button>
    <button class="btn ghost" id="b-relogin" hidden>Log in again</button>
  </section>

  <section class="card" id="s-login">
    <div class="lhead">
      <svg class="gicon" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="gi-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B6FE0"/><stop offset="1" stop-color="#00337A"/></linearGradient>
          <linearGradient id="gi-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE48A"/><stop offset="1" stop-color="#FFB61F"/></linearGradient>
          <clipPath id="gi-clip"><rect x="4" y="4" width="88" height="88" rx="22"/></clipPath>
        </defs>
        <rect x="4" y="4" width="88" height="88" rx="22" fill="url(#gi-bg)"/>
        <g clip-path="url(#gi-clip)"><circle cx="84" cy="10" r="30" fill="#51ADE5" opacity=".35"/><circle cx="8" cy="92" r="22" fill="#51ADE5" opacity=".18"/></g>
        <g font-family="inherit" font-weight="800" font-size="13" text-anchor="middle" fill="#00337A">
          <rect x="16" y="16" width="19" height="19" rx="4.5" fill="#fff"/><text x="25.5" y="30.2">F</text>
          <rect x="38.5" y="16" width="19" height="19" rx="4.5" fill="#fff"/><text x="48" y="30.2">I</text>
          <rect x="61" y="16" width="19" height="19" rx="4.5" fill="#fff"/><text x="70.5" y="30.2">N</text>
          <rect x="16" y="38.5" width="19" height="19" rx="4.5" fill="url(#gi-gold)"/><text x="25.5" y="52.7">P</text>
          <rect x="16" y="61" width="19" height="19" rx="4.5" fill="#fff" opacity=".2"/>
          <rect x="38.5" y="38.5" width="19" height="19" rx="4.5" fill="#fff" opacity=".2"/>
        </g>
        <circle cx="59" cy="59" r="14" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-width="5"/>
        <path d="M52 62l5-6 4 3 5-7" fill="none" stroke="url(#gi-gold)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M70 70l11 11" stroke="url(#gi-gold)" stroke-width="7" stroke-linecap="round"/>
      </svg>
      <div>
        <p class="kicker">For Mutual Fund Distributors</p>
        <h1>FinPlay</h1>
      </div>
    </div>
    <p class="muted">Two games for mutual fund distributors</p>
    <form id="f-login" autocomplete="off" novalidate>
      <label for="arn">Enter your ARN number</label>
      <div class="arnbox"><span>ARN-</span><input id="arn" inputmode="numeric" pattern="[0-9]*" maxlength="9" placeholder="e.g. 123456" aria-describedby="arn-help" required></div>
      <p class="small muted" id="arn-help" style="margin:6px 0 0">Type only the number, for example 5 for ARN-5 or 123456 for ARN-123456.</p>
      <label for="em">Registered Email ID</label>
      <input class="field" id="em" type="email" inputmode="email" maxlength="120" autocomplete="email" placeholder="As per AMFI records" required>
      <button class="btn" id="b-login" type="submit">Continue</button>
    </form>
    <div class="msg" id="m-login" hidden role="alert"></div>

    <form id="f-manual" hidden novalidate>
      <p class="small muted" style="margin-top:14px">AMFI records are not reachable right now. Please enter your details to continue. They will be verified by the organiser.</p>
      <label for="mn">Name as per ARN</label><input class="field" id="mn" maxlength="120" autocomplete="name">
      <label for="mm">Mobile number</label><input class="field" id="mm" inputmode="numeric" maxlength="10" autocomplete="tel-national">
      <button class="btn" id="b-manual" type="submit">Continue</button>
    </form>
  </section>

  <!-- 2. Dashboard: welcome, the two games, past games -->
  <section class="dash" id="s-confirm" hidden>
    <div class="hero">
      <div class="hero-top">
        <div class="hero-id">
          <p class="hero-hi">Welcome to FinPlay</p>
          <h2 id="c-name"></h2>
          <p class="hero-sub"><span id="c-arn"></span><span id="c-city"></span></p>
        </div>
        <button class="hero-out" id="b-notme" type="button">Log out</button>
      </div>
      <div class="hero-stats five">
        <div class="tot"><b id="c-total">0</b><span>Games played</span></div>
        <div><b id="c-best">-</b><span>Crossword best</span><i id="c-besttime">Not played yet</i></div>
        <div><b id="c-wsbest">-</b><span>Word Search best</span><i id="c-wstime">Not played yet</i></div>
        <div><b id="c-scbest">-</b><span>Word Scramble best</span><i id="c-sctime">Not played yet</i></div>
        <div><b id="c-spbest">-</b><span>Spot the Violation best</span><i id="c-sptime">Not played yet</i></div>
      </div>
    </div>

    <div class="msg info" id="c-nosave" hidden>Games are not being saved yet, so your history and the leaderboard stay empty. Organiser: FinPlay's own database has to be added once (README, Option A, step 1).</div>
    <div class="msg" id="m-confirm" hidden role="alert"></div>

    <h3 class="dash-h">Choose your game</h3>
    <div class="games">
      <article class="gcard">
        <div class="gart" aria-hidden="true"><svg viewBox="0 0 120 100" role="img" aria-label=""><rect x="16" y="14" width="22" height="22" fill="#FFD452" stroke="#0B1F3A" stroke-width="1.6"/><text x="18.5" y="21" font-size="6" fill="#5B6B82">1</text><text x="27.0" y="30.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">F</text><rect x="38" y="14" width="22" height="22" fill="#D9E9FB" stroke="#0B1F3A" stroke-width="1.6"/><text x="49.0" y="30.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">U</text><rect x="60" y="14" width="22" height="22" fill="#D9E9FB" stroke="#0B1F3A" stroke-width="1.6"/><text x="62.5" y="21" font-size="6" fill="#5B6B82">2</text><text x="71.0" y="30.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">N</text><rect x="82" y="14" width="22" height="22" fill="#D9E9FB" stroke="#0B1F3A" stroke-width="1.6"/><text x="93.0" y="30.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">D</text><rect x="60" y="36" width="22" height="22" fill="#fff" stroke="#0B1F3A" stroke-width="1.6"/><text x="71.0" y="52.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">A</text><rect x="60" y="58" width="22" height="22" fill="#fff" stroke="#0B1F3A" stroke-width="1.6"/><text x="71.0" y="74.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">V</text><rect x="16" y="58" width="22" height="22" fill="#fff" stroke="#0B1F3A" stroke-width="1.6"/><text x="18.5" y="65" font-size="6" fill="#5B6B82">3</text><text x="27.0" y="74.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">S</text><rect x="38" y="58" width="22" height="22" fill="#fff" stroke="#0B1F3A" stroke-width="1.6"/><text x="49.0" y="74.5" font-size="13" font-weight="700" text-anchor="middle" fill="#0B1F3A">I</text></svg></div>
        <div class="gbody">
          <h4>Financial Crossword</h4>
          <p>10 Across and 10 Down clues on mutual fund distribution. Type the answers into the grid.</p>
          <div class="gmeta"><span>20 words</span><span>New puzzle every time</span></div>
          <button class="btn" id="b-start">Play Crossword</button>
        </div>
      </article>
      <article class="gcard ws">
        <div class="gart" aria-hidden="true"><svg viewBox="0 0 120 120" role="img" aria-label=""><rect x="6" y="6" width="108" height="108" rx="8" fill="#fff" stroke="#0B1F3A" stroke-width="1.6"/><rect x="11" y="11" width="18" height="98" rx="9" fill="#004AAD" opacity=".16"/><rect x="31" y="11" width="58" height="18" rx="9" fill="#FFD452" opacity=".85"/><rect x="31" y="31" width="58" height="18" rx="9" fill="#51ADE5" opacity=".5"/><text x="20.0" y="24.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">T</text><text x="40.0" y="24.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">S</text><text x="60.0" y="24.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">I</text><text x="80.0" y="24.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">P</text><text x="100.0" y="24.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">K</text><text x="20.0" y="44.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">R</text><text x="40.0" y="44.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">N</text><text x="60.0" y="44.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">A</text><text x="80.0" y="44.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">V</text><text x="100.0" y="44.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">Q</text><text x="20.0" y="64.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">A</text><text x="40.0" y="64.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">E</text><text x="60.0" y="64.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">T</text><text x="80.0" y="64.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">F</text><text x="100.0" y="64.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">M</text><text x="20.0" y="84.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">I</text><text x="40.0" y="84.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">X</text><text x="60.0" y="84.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">W</text><text x="80.0" y="84.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">O</text><text x="100.0" y="84.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">B</text><text x="20.0" y="104.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">L</text><text x="40.0" y="104.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">U</text><text x="60.0" y="104.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">D</text><text x="80.0" y="104.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">H</text><text x="100.0" y="104.5" font-size="12" font-weight="700" text-anchor="middle" fill="#0B1F3A">G</text></svg></div>
        <div class="gbody">
          <h4>Financial Word Search</h4>
          <p>15 words hidden in a 12 x 12 grid. Read the clue, then find and mark the word.</p>
          <div class="gmeta"><span>15 words</span><span>New puzzle every time</span></div>
          <button class="btn" id="b-startws">Play Word Search</button>
        </div>
      </article>
      <article class="gcard sc">
        <div class="gart" aria-hidden="true"><svg viewBox="0 0 64 64"><g font-family="inherit" font-weight="800" font-size="15" text-anchor="middle" fill="#00337A"><rect x="5" y="22" width="17" height="20" rx="4" fill="#fff" transform="rotate(-9 13 32)"/><text x="13" y="37" transform="rotate(-9 13 32)">S</text><rect x="24" y="19" width="17" height="20" rx="4" fill="#fff" transform="rotate(6 32 29)"/><text x="32.5" y="34.5" transform="rotate(6 32 29)">I</text><rect x="43" y="23" width="17" height="20" rx="4" fill="#004AAD" transform="rotate(-5 51 33)"/><text x="51.5" y="38" fill="#fff" transform="rotate(-5 51 33)">P</text></g><path d="M18 52c8 5 20 5 28 0" fill="none" stroke="#00337A" stroke-width="2.6" stroke-linecap="round"/><path d="M43 48.5l4 3.5-5 2" fill="none" stroke="#00337A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <div class="gbody">
          <h4>Word Scramble</h4>
          <p>10 jumbled words with clues. One letter is already in place; put the others in the right order.</p>
          <div class="gmeta"><span>10 words</span><span>New set every time</span></div>
          <button class="btn" id="b-startsc">Play Word Scramble</button>
        </div>
      </article>
      <article class="gcard sp">
        <div class="gart" aria-hidden="true"><svg viewBox="0 0 64 64"><rect x="9" y="8" width="38" height="46" rx="6" fill="#fff" stroke="#BF2F25" stroke-width="2.4"/><path d="M16 20h24M16 28h17" stroke="#C9D3E0" stroke-width="3" stroke-linecap="round"/><rect x="15" y="34" width="26" height="9" rx="3" fill="#FBE3E0" stroke="#BF2F25" stroke-width="1.8"/><circle cx="46" cy="44" r="11" fill="#fff" fill-opacity=".9" stroke="#00337A" stroke-width="3.4"/><path d="M54 52l7 7" stroke="#00337A" stroke-width="4.6" stroke-linecap="round"/><path d="M46 39v6M46 49v.5" stroke="#BF2F25" stroke-width="3" stroke-linecap="round"/></svg></div>
        <div class="gbody">
          <h4>Spot the Violation</h4>
          <p>8 advertisements, posts and client talks of a distributor. Tap the part that breaks the rules.</p>
          <div class="gmeta"><span>8 posts</span><span>New set every time</span></div>
          <button class="btn" id="b-startsp">Play Spot the Violation</button>
        </div>
      </article>
    </div>

    <div id="hist-box" hidden>
      <h3 class="dash-h">Your games</h3>
      <ul class="hist" id="hist"></ul>
      <button class="histmore" id="b-histmore" type="button" hidden aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg><span id="histmore-t"></span></button>
    </div>

    <details class="fold">
      <summary>How to play</summary>
      <ul class="rules">
        <li>Crossword: tap a square and type. Tap the same square again to switch between Across and Down.</li>
        <li>Word Search: read the clue, then drag over the word in the grid. Words run across or down.</li>
        <li>Word Scramble: one letter of each word is given. Tap the other letters in the right order. You can skip a word and come back to it.</li>
        <li>Spot the Violation: tap the part of the post that breaks the rules, or choose "Something required is missing" or "Nothing wrong here". Your first answer is final.</li>
        <li>The timer starts as soon as the puzzle opens. You are ranked on correct words first, then on time taken.</li>
        <li>After you submit, the right answers are shown. Every game is saved under "Your games".</li>
      </ul>
    </details>
    <details class="fold">
      <summary>My registered details</summary>
      <ul class="facts">
        <li><span>Mobile</span><b id="c-mobile"></b></li>
        <li><span>Email</span><b id="c-email"></b></li>
        <li><span>ARN valid till</span><b id="c-valid"></b></li>
      </ul>
    </details>
  </section>

  <!-- 3. Game -->
  <section id="s-game" hidden>
    <div class="bar">
      <div class="stat">Time<b id="g-time">00:00</b></div>
      <div class="stat">Filled<b id="g-filled">0/0</b></div>
      <button class="btn" id="b-submit">Submit</button>
    </div>
    <div class="play">
      <div class="gridbox"><div class="grid" id="grid" aria-label="Crossword grid"></div></div>
      <div class="clues">
        <div><h3>Across</h3><ol id="cl-A"></ol></div>
        <div><h3>Down</h3><ol id="cl-D"></ol></div>
      </div>
    </div>
    <div class="dock" id="dock">
      <div class="cluebar">
        <button id="b-prev" aria-label="Previous clue">&#8249;</button>
        <div id="cluebar" aria-live="polite"></div>
        <button id="b-next" aria-label="Next clue">&#8250;</button>
      </div>
      <div class="kb" id="kb" aria-hidden="true"></div>
    </div>
  </section>

  <!-- 3b. Word search -->
  <section id="s-ws" hidden>
    <div class="bar">
      <div class="stat">Time<b id="w-time">00:00</b></div>
      <div class="stat">Found<b id="w-found">0/15</b></div>
      <button class="btn" id="b-wsubmit">Submit</button>
    </div>
    <p class="wshelp">Read a clue, find its word in the grid and drag over it (or tap its first and last letter). Words run across or down.</p>
    <div class="play">
      <div class="gridbox"><div class="grid ws" id="wgrid" aria-label="Word search grid"></div></div>
      <div class="clues one"><div><h3>Clues</h3><ol id="w-clues"></ol></div></div>
    </div>
  </section>

  <!-- 3c. Word Scramble -->
  <section id="s-sc" hidden>
    <div class="narrow">
      <div class="bar">
        <div class="stat">Time<b id="x-time">00:00</b></div>
        <div class="stat">Word<b id="x-count">1/10</b></div>
        <div class="stat">Solved<b id="x-solved">0/10</b></div>
        <button class="btn" id="b-xsubmit">Submit</button>
      </div>
      <div class="gdots" id="x-dots" aria-label="Words in this game"></div>
      <div class="gpanel">
        <p class="xclue"><small>CLUE</small><span id="x-clue"></span></p>
        <div class="xrow" id="x-slots" aria-label="Your answer"></div>
        <div class="xrow xpool" id="x-pool" aria-label="Letters to use"></div>
        <p class="xmsg" id="x-msg" role="status"></p>
        <div class="xacts">
          <button class="xbtn" id="x-shuffle" type="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h3.5c5 0 5 10 10 10H20M4 17h3.5c1.4 0 2.4-.8 3.3-1.9M13.4 9c.9-1.2 2-2 3.6-2H20"/><path d="M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/></svg>Shuffle</button>
          <button class="xbtn" id="x-clear" type="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>Clear</button>
          <button class="xbtn" id="x-skip" type="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 5.5v13l9-6.5zM18.5 5.5v13"/></svg><span id="x-skip-t">Skip word</span></button>
        </div>
        <p class="small muted center" style="margin:10px 0 0">The gold-edged letter is already in its place. Tap a letter to place it; tap a placed letter to take it back. On a keyboard, just type.</p>
      </div>
    </div>
  </section>

  <!-- 3d. Spot the Violation -->
  <section id="s-sp" hidden>
    <div class="narrow">
      <div class="bar">
        <div class="stat">Time<b id="v-time">00:00</b></div>
        <div class="stat">Post<b id="v-count">1/8</b></div>
        <div class="stat">Right<b id="v-right">0</b></div>
        <button class="btn" id="b-vsubmit">Submit</button>
      </div>
      <div class="gdots still" id="v-dots" aria-hidden="true"></div>
      <p class="vsit" id="v-sit"></p>
      <div class="vpost" id="v-post"></div>
      <div id="v-q">
        <p class="vask">Tap the part that breaks the rules</p>
        <p class="small muted" style="margin:0">If no part is wrong, choose one of these:</p>
        <div class="vchoices">
          <button class="vcbtn" id="v-missing" type="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="3.5 3"/><path d="M12 8.5v7M8.5 12h7"/></svg>Something required is missing</button>
          <button class="vcbtn" id="v-fine" type="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/></svg>Nothing wrong here</button>
        </div>
      </div>
      <div class="vverdict" id="v-verdict" hidden>
        <h3 id="v-vh"></h3>
        <p id="v-why"></p>
        <p id="v-fix"></p>
        <p class="vrule" id="v-rule"></p>
      </div>
      <div class="msg" id="m-sp" hidden role="alert"></div>
      <button class="btn vnext" id="v-next" hidden><span id="v-next-t">Next post</span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
  </section>

  <!-- 4. Result -->
  <section id="s-result" hidden>
    <div class="rtop">
      <div class="hero rhero">
        <p class="hero-hi" id="r-kicker">Crossword submitted</p>
        <div class="ring">
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false"><circle class="ring-bg" cx="60" cy="60" r="52"/><circle class="ring-fg" id="r-ring" cx="60" cy="60" r="52" transform="rotate(-90 60 60)"/></svg>
          <div class="ring-in"><b id="r-score">0</b><span id="r-of">of 20</span></div>
        </div>
        <h2 id="r-title">Well played!</h2>
        <p class="hero-sub" id="r-total">words correct</p>
        <div class="hero-stats">
          <div><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><b id="r-time"></b><span>Time taken</span></div>
          <div><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/></svg><b id="r-cells"></b><span id="r-cells-l">Squares correct</span></div>
          <div><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/></svg><b id="r-best"></b><span>Your best</span></div>
        </div>
      </div>
      <p class="small muted center" id="r-note" style="margin:12px 4px 0"></p>
      <div class="acts">
        <button class="abtn a-again" id="b-again"><span class="ai"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20.5 4v5h-5"/></svg></span><span class="at">Play again</span><span class="as" id="b-again-s">New crossword</span></button>
        <button class="abtn a-other" id="b-other"><span class="ai"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><circle cx="16.6" cy="16.6" r="3"/><path d="M18.9 18.9l2 2"/></svg></span><span class="at">Play another game</span><span class="as" id="b-other-s">Word Search</span></button>
        <button class="abtn a-share" id="b-share"><span class="ai"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1"/></svg></span><span class="at">Share my result</span><span class="as">Score picture</span></button>
        <button class="abtn a-dash" id="b-dash"><span class="ai"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.8 11.2L12 4l8.2 7.2"/><path d="M6 9.8V19.5h4.3v-5.2h3.4v5.2H18V9.8"/></svg></span><span class="at">Dashboard</span><span class="as">Scores and past games</span></button>
      </div>
      <div class="msg" id="m-result" hidden role="alert"></div>
    </div>
    <div class="gpanel rlist" id="r-list-box" hidden><h3 id="r-list-h">Answers</h3><ol id="r-list"></ol></div>
    <div class="play" id="r-play" style="margin-bottom:10px">
      <div class="gridbox"><div class="grid" id="rgrid"></div></div>
      <div class="clues" id="r-clues">
        <div><h3 id="r-hA">Across</h3><ol id="rl-A"></ol></div>
        <div id="r-colD"><h3>Down</h3><ol id="rl-D"></ol></div>
      </div>
    </div>
  </section>
</main>

<div class="modal" id="modal" hidden>
  <div class="card" role="dialog" aria-modal="true" aria-labelledby="mo-title">
    <h2 id="mo-title">Submit your crossword?</h2>
    <p id="mo-text" class="muted"></p>
    <button class="btn" id="mo-yes">Yes, submit</button>
    <button class="btn ghost" id="mo-no">Keep playing</button>
    <div class="msg" id="m-modal" hidden role="alert"></div>
  </div>
</div>

<!-- Share the result on social media -->
<div class="modal" id="share" hidden>
  <div class="card" role="dialog" aria-modal="true" aria-labelledby="sh-title">
    <h2 id="sh-title">Share your score</h2>
    <img class="shimg" id="sh-img" alt="Picture of your score">
    <p class="small muted center" id="sh-hint" style="margin:0 0 4px"></p>
    <button class="btn ibtn" id="sh-native"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1"/></svg>Share picture</button>
    <button class="btn ghost ibtn" id="sh-save"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4v11"/><path d="M7.5 11l4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/></svg>Save picture</button>
    <button class="btn ghost ibtn" id="sh-copyimg"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5v-1a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 4.5v8A1.5 1.5 0 0 0 6 14h1"/></svg>Copy picture</button>
    <div class="msg info" id="sh-msg" hidden role="status"></div>
    <button class="btn ghost ibtn" id="sh-close"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>Close</button>
  </div>
</div>

<footer>FinPlay is organised by The Excelist Learning Solutions Pvt. Ltd.<br>Distributor details are read from the public AMFI ARN search. This game is for learning and engagement only.</footer>

<script>
(function(){
'use strict';
// If these pages are hosted on another website, set window.FX_API_BASE to the game server address.
var API = (window.FX_API_BASE || '').replace(/\\/+$/, '');
var $ = function(id){ return document.getElementById(id); };
var SAVE_KEY = 'fx_game_v1';
var S = null;          // current game: {game:'cw'|'ws'|'sc'|'sp', arn, d, session, attemptId, token, puzzle, fills | found | answers | ans, t0}
// the four games, in the order they are offered
var GAME = {
  crossword:  {code:'cw', name:'Crossword', tag:'CW', total:20, label:'FINANCIAL CROSSWORD', unit:'words correct', again:'New crossword', busy:'Preparing a new crossword'},
  wordsearch: {code:'ws', name:'Word Search', tag:'WS', total:15, label:'FINANCIAL WORD SEARCH', unit:'words found', again:'New word search', busy:'Preparing a new word search'},
  scramble:   {code:'sc', name:'Word Scramble', tag:'SC', total:10, label:'WORD SCRAMBLE', unit:'words solved', again:'New set of words', busy:'Preparing new words'},
  spot:       {code:'sp', name:'Spot the Violation', tag:'SV', total:8, label:'SPOT THE VIOLATION', unit:'right answers', again:'New set of posts', busy:'Preparing new posts'}
};
var GAME_ORDER = ['crossword','wordsearch','scramble','spot'];
function nextGame(g){ return GAME_ORDER[(GAME_ORDER.indexOf(g) + 1) % GAME_ORDER.length]; }
var D = null;          // logged-in distributor profile
var SESSION = null;    // proof of login, given by the server once ARN + email ID match AMFI data
var cur = {r:0,c:0}, dir = 'A', cells = [], entries = [], timer = null, busy = false;

function store(v){ try{ if(v) localStorage.setItem(SAVE_KEY, JSON.stringify(v)); else localStorage.removeItem(SAVE_KEY); }catch(e){} }
function load(){ try{ return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); }catch(e){ return null; } }
// The login is remembered on this device, so a refresh keeps the player on the same page.
// It is cleared by "Log out" and stops working when the server's login (24 hours) runs out.
var LOGIN_KEY = 'fx_login_v1';
function keep(view, id){ try{ if(D && SESSION) localStorage.setItem(LOGIN_KEY, JSON.stringify({d:D, session:SESSION, view:view, id:id || null, at:Date.now()})); }catch(e){} }
function forget(){ try{ localStorage.removeItem(LOGIN_KEY); }catch(e){} }
function kept(){ try{ return JSON.parse(localStorage.getItem(LOGIN_KEY) || 'null'); }catch(e){ return null; } }

function post(path, data){
  return fetch(API + path, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(data)})
    .then(function(res){ return res.json().catch(function(){ return {ok:false, message:'Unexpected reply from server.'}; }); })
    .catch(function(){ return {ok:false, code:'NET', message:'No internet connection. Please check and try again.'}; });
}
function show(id){
  ['s-load','s-login','s-confirm','s-game','s-ws','s-sc','s-sp','s-result'].forEach(function(s){ $(s).hidden = s !== id; });
  document.body.classList.toggle('playing', id === 's-game' || id === 's-ws' || id === 's-sc' || id === 's-sp');
  $('dock').hidden = id !== 's-game';
  window.scrollTo(0,0);
}
function msg(id, text, info){ var m = $(id); m.hidden = !text; m.textContent = text || ''; m.classList.toggle('info', !!info); }
function setBusy(btn, on, label){
  busy = on; btn.disabled = on;
  if(on){ btn.dataset.label = btn.innerHTML; btn.innerHTML = '<span class="spin"' + (label ? '' : ' style="margin-right:0"') + '></span>' + label; }
  else if(btn.dataset.label){ btn.innerHTML = btn.dataset.label; }
}
function mmss(sec){ sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec/60), s = sec%60; return (m<10?'0':'')+m+':'+(s<10?'0':'')+s; }
function fmtWhen(iso){ var d = new Date(Date.parse(iso) + 19800000).toISOString(); return d.slice(8,10)+'-'+d.slice(5,7)+'-'+d.slice(0,4)+' '+d.slice(11,16); }
function fmtShort(iso){ var d = new Date(Date.parse(iso) + 19800000).toISOString(); return (+d.slice(8,10)) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+d.slice(5,7) - 1] + ', ' + d.slice(11,16); }
function fmtDate(d){ if(!d) return '-'; var p = d.split('-'); return p.length===3 ? p[2]+'-'+p[1]+'-'+p[0] : d; }

/* ---------------- login ---------------- */
$('arn').addEventListener('input', function(){ this.value = this.value.replace(/\\D/g,''); });
$('f-login').addEventListener('submit', function(ev){
  ev.preventDefault(); if(busy) return;
  var arn = $('arn').value.replace(/\\D/g,'');
  if(!arn){ msg('m-login','Please enter your ARN number.'); return; }
  var email = $('em').value.trim();
  if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)){ msg('m-login','Please enter the email ID registered with your ARN.'); return; }
  msg('m-login',''); $('f-manual').hidden = true;
  setBusy($('b-login'), true, 'Checking with AMFI records');
  post('/api/lookup', {arn:arn, email:email}).then(function(res){
    setBusy($('b-login'), false);
    if(res.ok){ SESSION = res.session; dashboard(res.d, res.games, res.saving); return; }
    msg('m-login', res.message || 'Could not fetch details. Please try again.');
    if(res.code === 'AMFI_DOWN' && res.manual) $('f-manual').hidden = false;
  });
});
$('f-manual').addEventListener('submit', function(ev){
  ev.preventDefault(); if(busy) return;
  setBusy($('b-manual'), true, 'Please wait');
  post('/api/manual', {arn:$('arn').value, name:$('mn').value, mobile:$('mm').value, email:$('em').value}).then(function(res){
    setBusy($('b-manual'), false);
    if(res.ok){ msg('m-login',''); SESSION = res.session; dashboard(res.d, res.games, res.saving); } else msg('m-login', res.message || 'Please check your details.');
  });
});
function dashboard(d, games, saving){
  D = d; keep('dash');
  $('c-nosave').hidden = saving !== false;
  var name = d.name || ('ARN-' + d.arn);
  $('c-name').textContent = name;
  $('c-arn').textContent = 'ARN-' + d.arn;
  $('c-city').textContent = d.city || ''; $('c-city').hidden = !d.city;
  $('c-mobile').textContent = d.mobile || '-';
  $('c-email').textContent = d.email || '-';
  $('c-valid').textContent = fmtDate(d.validTill);
  if(d.expired){ var t = document.createElement('span'); t.className = 'tag'; t.textContent = 'Expired'; $('c-valid').appendChild(t); }
  // the numbers in the welcome panel: games played, and the best score in each game
  var best = {}, played = 0;
  (games || []).forEach(function(g){
    if(!g.submitted || !GAME[g.game]) return;
    var b = best[g.game] || (best[g.game] = {c:-1, t:0}); played++;
    if(g.correct > b.c || (g.correct === b.c && g.timeSec < b.t)){ b.c = g.correct; b.t = g.timeSec; }
  });
  $('c-total').textContent = played;
  [['crossword','c-best','c-besttime'],['wordsearch','c-wsbest','c-wstime'],['scramble','c-scbest','c-sctime'],['spot','c-spbest','c-sptime']].forEach(function(x){
    var b = best[x[0]];
    $(x[1]).textContent = b ? b.c + '/' + GAME[x[0]].total : '-';
    $(x[2]).textContent = b ? 'in ' + mmss(b.t) : 'Not played yet';
  });
  // past games, newest first
  var list = $('hist'); list.innerHTML = '';
  (games || []).forEach(function(g, k){
    var meta = GAME[g.game] || GAME.crossword, li = document.createElement('li'); if(k >= HIST_SHORT) li.className = 'more';
    var ic = document.createElement('span'); ic.className = 'gi' + (meta.code === 'cw' ? '' : ' ' + meta.code); ic.textContent = meta.tag; ic.setAttribute('aria-hidden', 'true'); li.appendChild(ic);
    var w = document.createElement('span'); w.className = 'when'; var gm = document.createElement('em'); gm.textContent = meta.name; w.appendChild(gm); w.appendChild(document.createTextNode(fmtShort(g.at))); li.appendChild(w);
    if(g.submitted){
      var b = document.createElement('b'); b.className = 'sc' + (g.correct === g.total ? ' full' : ''); b.textContent = g.correct + '/' + g.total; li.appendChild(b);
      var tm = document.createElement('span'); tm.className = 't'; tm.textContent = mmss(g.timeSec); li.appendChild(tm);
      var v = document.createElement('button'); v.type = 'button'; v.textContent = 'View'; v.dataset.id = g.id; v.setAttribute('aria-label', 'View answers of the game played on ' + fmtWhen(g.at)); li.appendChild(v);
    } else {
      var n = document.createElement('span'); n.className = 'ns'; n.textContent = 'Not submitted'; li.appendChild(n);
    }
    list.appendChild(li);
  });
  $('hist-box').hidden = !(games && games.length);
  histCount = (games || []).length; histPaint();
  $('who').hidden = true;          // the welcome panel already shows the name
  msg('m-confirm','');
  show('s-confirm');
}
// "Your games" shows the latest 3; the button below opens the player's whole history
var HIST_SHORT = 3, histCount = 0, histOpen = false;
function histPaint(){
  var more = histCount > HIST_SHORT;
  $('hist').classList.toggle('open', histOpen || !more);
  $('b-histmore').hidden = !more;
  $('b-histmore').setAttribute('aria-expanded', histOpen ? 'true' : 'false');
  $('histmore-t').textContent = histOpen ? 'Show latest ' + HIST_SHORT + ' only' : 'Show all ' + histCount + ' games';
}
$('b-histmore').addEventListener('click', function(){ histOpen = !histOpen; histPaint(); });
function showWho(){ if(!D) return; $('who').hidden = false; $('who').innerHTML = ''; var nb = document.createElement('b'); nb.textContent = D.name || ''; $('who').appendChild(nb); $('who').appendChild(document.createTextNode('ARN-' + D.arn)); }
function logout(){ D = null; S = null; SESSION = null; histOpen = false; forget(); store(null); $('who').hidden = true; $('arn').value = ''; $('em').value = ''; msg('m-login',''); show('s-login'); }
// reopen the dashboard with fresh history
function openDashboard(btn, msgId){
  if(busy || !D) return;
  setBusy(btn, true, 'Loading your games');
  post('/api/history', {arn:D.arn, session:SESSION}).then(function(res){
    setBusy(btn, false);
    if(res.ok) dashboard(res.d, res.games, res.saving); else if(res.code === 'LOGIN') logout(); else msg(msgId, res.message || 'Could not load. Please try again.');
  });
}
$('hist').addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b || busy) return;
  setBusy(b, true, '');
  b.setAttribute('aria-busy', 'true');
  post('/api/review', {arn:D.arn, session:SESSION, attemptId:+b.dataset.id}).then(function(res){
    setBusy(b, false); b.removeAttribute('aria-busy');
    if(!res.ok) msg('m-confirm', res.message || 'Could not open this game.');
    else openReview(res, +b.dataset.id);
  });
});
function openReview(res, id){
  keep('result', id);
  if(res.game === 'scramble' || res.game === 'spot') showResultList(res, res.playedAt);
  else if(res.game === 'wordsearch') showResultWS(res, res.puzzle, res.playedAt); else showResult(res, res.puzzle, res.fills, res.playedAt);
}
$('b-dash').addEventListener('click', function(){ openDashboard($('b-dash'), 'm-result'); });
$('b-notme').addEventListener('click', logout);
var lastGame = 'crossword';
$('b-start').addEventListener('click', function(){ startGame($('b-start'), 'm-confirm', 'crossword'); });
$('b-startws').addEventListener('click', function(){ startGame($('b-startws'), 'm-confirm', 'wordsearch'); });
$('b-again').addEventListener('click', function(){ startGame($('b-again'), 'm-result', lastGame); });
$('b-other').addEventListener('click', function(){ startGame($('b-other'), 'm-result', nextGame(lastGame)); });
$('b-startsc').addEventListener('click', function(){ startGame($('b-startsc'), 'm-confirm', 'scramble'); });
$('b-startsp').addEventListener('click', function(){ startGame($('b-startsp'), 'm-confirm', 'spot'); });

function startGame(btn, msgId, game){
  if(busy || !D) return;
  setBusy(btn, true, GAME[game].busy);
  post('/api/start', {arn:D.arn, session:SESSION, game:game}).then(function(res){
    setBusy(btn, false);
    if(!res.ok){ if(res.code === 'LOGIN'){ logout(); msg('m-login', res.message); } else msg(msgId, res.message || 'Could not start. Please try again.'); return; }
    var p = res.puzzle;
    S = {game: (GAME[res.game] || GAME.crossword).code, arn:D.arn, d:D, session:SESSION, attemptId:res.attemptId, token:res.token, puzzle:p, t0:Date.now()};
    if(S.game === 'ws'){ S.found = []; store(S); openWS(); return; }
    if(S.game === 'sc'){ S.answers = p.words.map(function(){ return ''; }); S.i = 0; store(S); openSC(); return; }
    if(S.game === 'sp'){ S.ans = p.posts.map(function(){ return null; }); S.i = 0; store(S); openSP(); return; }
    S.fills = [];
    for(var r=0;r<p.rows;r++){ S.fills.push([]); for(var c=0;c<p.cols;c++) S.fills[r].push(''); }
    store(S); openGame();
  });
}

/* ---------------- game ---------------- */
function buildModel(p){
  cells = []; entries = p.entries;
  for(var r=0;r<p.rows;r++){ cells.push([]); for(var c=0;c<p.cols;c++) cells[r].push(null); }
  entries.forEach(function(e, idx){
    for(var i=0;i<e.len;i++){
      var r = e.r + (e.d==='D'?i:0), c = e.c + (e.d==='A'?i:0);
      var cell = cells[r][c] || (cells[r][c] = {A:-1, D:-1, n:0, el:null});
      cell[e.d] = idx; if(i===0) cell.n = e.n;
    }
  });
}
function cellSize(p){
  var w = Math.min(document.documentElement.clientWidth, 980) - 30;
  if(window.matchMedia('(min-width:860px)').matches) w = Math.min(w * 0.56, 560);
  return Math.max(18, Math.min(42, Math.floor(w / p.cols)));
}
function drawGrid(host, p, onTap){
  var size = cellSize(p);
  host.innerHTML = '';
  host.style.gridTemplateColumns = 'repeat(' + p.cols + ',' + size + 'px)';
  host.style.gridTemplateRows = 'repeat(' + p.rows + ',' + size + 'px)';
  host.style.fontSize = Math.round(size * 0.58) + 'px';
  for(var r=0;r<p.rows;r++) for(var c=0;c<p.cols;c++){
    var cell = cells[r][c]; if(!cell) continue;
    var el = document.createElement(onTap ? 'button' : 'div');
    el.className = 'cell'; el.style.gridColumn = (c+1); el.style.gridRow = (r+1);
    if(onTap){ el.type = 'button'; el.tabIndex = -1; el.dataset.r = r; el.dataset.c = c; }
    if(cell.n){ var n = document.createElement('i'); n.textContent = cell.n; el.appendChild(n); }
    var t = document.createElement('span'); el.appendChild(t);
    cell.el = el; cell.txt = t; host.appendChild(el);
  }
  if(onTap) host.onclick = function(ev){ var b = ev.target.closest('.cell'); if(b) onTap(+b.dataset.r, +b.dataset.c); };
}
function drawClues(prefix, withMarks){
  ['A','D'].forEach(function(d){
    var ol = $(prefix + d); ol.innerHTML = '';
    entries.forEach(function(e, idx){
      if(e.d !== d) return;
      var li = document.createElement('li'); li.dataset.idx = idx;
      var b = document.createElement('b'); b.textContent = e.n;
      var t = document.createElement('span'); t.className = 't'; t.textContent = e.clue + ' (' + e.len + ')';
      li.appendChild(b); li.appendChild(t);
      if(withMarks){
        var res = withMarks[idx];
        li.className = res.ok ? 'ok' : 'no';
        if(res.answer){ var a = document.createElement('span'); a.className = 'ans'; a.textContent = res.answer; t.appendChild(a); }
        if(!res.ok && res.typed && res.answer){ var y = document.createElement('span'); y.className = 'typed'; y.textContent = 'You typed: ' + res.typed; t.appendChild(y); }
        var m = document.createElement('span'); m.className = 'mark'; m.textContent = res.ok ? '\u2713' : '\u2717'; li.appendChild(m);
      }
      e.li = li; ol.appendChild(li);
    });
    if(!withMarks) ol.onclick = function(ev){ var li = ev.target.closest('li'); if(li) selectEntry(+li.dataset.idx, true); };
  });
}
function openGame(){
  var p = S.puzzle; D = S.d; SESSION = S.session;
  buildModel(p);
  drawGrid($('grid'), p, tapCell);
  drawClues('cl-', null);
  for(var r=0;r<p.rows;r++) for(var c=0;c<p.cols;c++) if(cells[r][c]) cells[r][c].txt.textContent = S.fills[r][c] || '';
  $('who').hidden = false; $('who').innerHTML = ''; var b = document.createElement('b'); b.textContent = D.name || ''; $('who').appendChild(b); $('who').appendChild(document.createTextNode('ARN-' + D.arn));
  show('s-game');
  selectEntry(0, false);
  tick(); clearInterval(timer); timer = setInterval(tick, 1000);
  fitDock(); refreshProgress();
}
function tick(){ if(S){ var t = mmss((Date.now() - S.t0)/1000); $('g-time').textContent = t; $('w-time').textContent = t; $('x-time').textContent = t; $('v-time').textContent = t; } }
function fitDock(){ $('s-game').style.paddingBottom = ($('dock').offsetHeight + 16) + 'px'; }
window.addEventListener('resize', function(){
  if(!S || $('s-game').hidden) return;
  var size = cellSize(S.puzzle), g = $('grid');
  g.style.gridTemplateColumns = 'repeat(' + S.puzzle.cols + ',' + size + 'px)';
  g.style.gridTemplateRows = 'repeat(' + S.puzzle.rows + ',' + size + 'px)';
  g.style.fontSize = Math.round(size * 0.58) + 'px';
  fitDock();
});

function entryCells(e){ var out = []; for(var i=0;i<e.len;i++) out.push({r:e.r+(e.d==='D'?i:0), c:e.c+(e.d==='A'?i:0)}); return out; }
function activeIdx(){ var cell = cells[cur.r][cur.c]; return cell[dir] >= 0 ? cell[dir] : cell[dir==='A'?'D':'A']; }
function paint(){
  var idx = activeIdx(), e = entries[idx];
  var on = {}; entryCells(e).forEach(function(p){ on[p.r+','+p.c] = 1; });
  for(var r=0;r<cells.length;r++) for(var c=0;c<cells[r].length;c++){
    var cell = cells[r][c]; if(!cell) continue;
    cell.el.classList.toggle('hl', !!on[r+','+c]);
    cell.el.classList.toggle('cur', r===cur.r && c===cur.c);
  }
  entries.forEach(function(x, i){ x.li.classList.toggle('on', i===idx); });
  var bar = $('cluebar'); bar.innerHTML = '';
  var b = document.createElement('b'); b.textContent = e.n + (e.d==='A'?' Across':' Down');
  var s = document.createElement('span'); s.textContent = e.clue + ' (' + e.len + ')';
  bar.appendChild(b); bar.appendChild(s);
  fitDock();
}
function tapCell(r, c){
  var cell = cells[r][c]; if(!cell) return;
  if(r===cur.r && c===cur.c){ if(cell.A>=0 && cell.D>=0) dir = dir==='A'?'D':'A'; }
  else { cur = {r:r,c:c}; if(cell[dir] < 0) dir = dir==='A'?'D':'A'; }
  paint();
}
function selectEntry(idx, scroll){
  var e = entries[idx], list = entryCells(e), pick = list[0];
  for(var i=0;i<list.length;i++) if(!S.fills[list[i].r][list[i].c]){ pick = list[i]; break; }
  cur = pick; dir = e.d; paint();
  if(scroll){ var el = cells[cur.r][cur.c].el, box = el.getBoundingClientRect(); if(box.top < 60 || box.bottom > window.innerHeight - $('dock').offsetHeight - 10) el.scrollIntoView({block:'center', behavior:'smooth'}); }
}
function stepEntry(delta){ var n = entries.length; selectEntry((activeIdx() + delta + n) % n, true); }
function refreshProgress(){
  var total = 0, filled = 0;
  for(var r=0;r<cells.length;r++) for(var c=0;c<cells[r].length;c++) if(cells[r][c]){ total++; if(S.fills[r][c]) filled++; }
  $('g-filled').textContent = filled + '/' + total;
  entries.forEach(function(e){ e.li.classList.toggle('filled', entryCells(e).every(function(p){ return !!S.fills[p.r][p.c]; })); });
  return {total:total, filled:filled};
}
function setLetter(ch){
  S.fills[cur.r][cur.c] = ch; cells[cur.r][cur.c].txt.textContent = ch;
  store(S); refreshProgress();
}
function move(step){
  var e = entries[activeIdx()], list = entryCells(e), i = 0;
  for(var k=0;k<list.length;k++) if(list[k].r===cur.r && list[k].c===cur.c) i = k;
  var j = i + step; if(j < 0 || j >= list.length) return false;
  cur = list[j]; return true;
}
function type(ch){ if(!S || $('s-game').hidden || !$('modal').hidden) return; setLetter(ch); move(1); paint(); }
function backspace(){
  if(!S || $('s-game').hidden || !$('modal').hidden) return;
  if(S.fills[cur.r][cur.c]) setLetter(''); else if(move(-1)) setLetter('');
  paint();
}
function arrow(dr, dc){
  var r = cur.r + dr, c = cur.c + dc;
  while(r>=0 && r<cells.length && c>=0 && c<cells[0].length){
    if(cells[r][c]){ cur = {r:r,c:c}; var want = dr ? 'D' : 'A'; dir = cells[r][c][want] >= 0 ? want : (want==='A'?'D':'A'); paint(); return; }
    r += dr; c += dc;
  }
}
document.addEventListener('keydown', function(ev){
  if(!S || $('s-game').hidden || !$('modal').hidden || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  var k = ev.key;
  if(/^[a-zA-Z]$/.test(k)){ type(k.toUpperCase()); ev.preventDefault(); }
  else if(k==='Backspace' || k==='Delete'){ backspace(); ev.preventDefault(); }
  else if(k==='ArrowLeft'){ arrow(0,-1); ev.preventDefault(); }
  else if(k==='ArrowRight'){ arrow(0,1); ev.preventDefault(); }
  else if(k==='ArrowUp'){ arrow(-1,0); ev.preventDefault(); }
  else if(k==='ArrowDown'){ arrow(1,0); ev.preventDefault(); }
  else if(k==='Tab' || k==='Enter'){ stepEntry(ev.shiftKey ? -1 : 1); ev.preventDefault(); }
  else if(k===' '){ tapCell(cur.r, cur.c); ev.preventDefault(); }
});
// on-screen keyboard for phones and tablets
(function(){
  var kb = $('kb');
  ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM<'].forEach(function(row){
    var div = document.createElement('div'); div.className = 'row';
    row.split('').forEach(function(ch){
      var b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1;
      if(ch==='<'){ b.className = 'wide'; b.textContent = 'DEL'; b.dataset.k = 'DEL'; b.setAttribute('aria-label','Delete'); }
      else { b.textContent = ch; b.dataset.k = ch; }
      div.appendChild(b);
    });
    kb.appendChild(div);
  });
  kb.addEventListener('pointerdown', function(ev){
    var b = ev.target.closest('button'); if(!b) return;
    ev.preventDefault();
    if(b.dataset.k === 'DEL') backspace(); else type(b.dataset.k);
  });
})();
$('b-prev').addEventListener('click', function(){ stepEntry(-1); });
$('b-next').addEventListener('click', function(){ stepEntry(1); });

/* ---------------- word search ---------------- */
// same fingerprint as the server makes for each hidden word (see src/wordsearch.js)
function wsMark(salt, r, c, d, len){
  var s = salt + '|' + r + '|' + c + '|' + d + '|' + len, h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for(var i=0;i<s.length;i++){ var ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}
var wsCells = [], wsSize = 28, wsSel = null, wsAnchor = null;
function wsCellSize(){
  var w = Math.min(document.documentElement.clientWidth, 980) - 32;
  if(window.matchMedia('(min-width:860px)').matches) w = Math.min(w * 0.5, 480);
  return Math.max(18, Math.min(40, Math.floor(w / 12)));
}
function wsDraw(host, grid){
  var size = wsCellSize(), out = [];
  host.innerHTML = '';
  host.style.gridTemplateColumns = 'repeat(12,' + size + 'px)';
  host.style.gridTemplateRows = 'repeat(12,' + size + 'px)';
  host.style.fontSize = Math.round(size * 0.56) + 'px';
  for(var r=0;r<12;r++){ out.push([]); for(var c=0;c<12;c++){
    var el = document.createElement('div'); el.className = 'cell'; el.textContent = grid[r].charAt(c);
    out[r].push(el); host.appendChild(el);
  } }
  return {cells: out, size: size};
}
function wsLine(a, b){            // the straight run from a to b, read left-to-right or top-to-bottom
  if(a.r === b.r) return {r:a.r, c:Math.min(a.c,b.c), d:'A', len:Math.abs(a.c-b.c)+1};
  if(a.c === b.c) return {r:Math.min(a.r,b.r), c:a.c, d:'D', len:Math.abs(a.r-b.r)+1};
  return null;
}
function wsEach(L, fn){ for(var i=0;i<L.len;i++) fn(wsCells[L.r + (L.d==='D'?i:0)][L.c + (L.d==='A'?i:0)]); }
function wsWord(L){ var w = ''; for(var i=0;i<L.len;i++) w += S.puzzle.grid[L.r + (L.d==='D'?i:0)].charAt(L.c + (L.d==='A'?i:0)); return w; }
function wsPaint(){
  for(var r=0;r<12;r++) for(var c=0;c<12;c++) wsCells[r][c].classList.remove('sel');
  if(wsSel){ var L = wsLine(wsSel.a, wsSel.b); if(L) wsEach(L, function(el){ el.classList.add('sel'); }); }
  else if(wsAnchor) wsCells[wsAnchor.r][wsAnchor.c].classList.add('sel');
}
// every found word gets its own colour (by clue number), so one word can be told from the next;
// a square shared by two found words shows both colours
var WS_COLORS = ['#BFDFFF','#C9F0C1','#FFD9A8','#E2CCFF','#AEEBE3','#F6C4EF','#DCE78F','#C3C9FF','#E9D8B4','#9FE3C0','#FFC6AE','#C7D3DF','#9FDDF6','#D6BC9E','#B6D989'];
function wsColor(i){ return WS_COLORS[i % WS_COLORS.length]; }
function wsTint(el, color){
  var t = (el.dataset.tint || '').split('|').filter(Boolean);
  if(t.indexOf(color) < 0) t.push(color);
  el.dataset.tint = t.join('|');
  el.style.setProperty('--wf', t.length > 1 ? 'linear-gradient(135deg,' + t[0] + ' 50%,' + t[1] + ' 50%)' : t[0]);
  el.classList.add('found');
}
function wsShowFound(f){
  var color = wsColor(f.i);
  wsEach(f, function(el){ wsTint(el, color); });
  var li = $('w-clues').children[f.i]; if(!li || li.classList.contains('ok')) return;
  li.classList.add('ok'); li.style.background = color;
  var a = document.createElement('span'); a.className = 'ans'; a.textContent = wsWord(f); li.querySelector('.t').appendChild(a);
  li.querySelector('.mark').textContent = '\\u2713';
}
// score ring and headline on the result screen
function resultRing(correct, total){
  var pct = total ? correct / total : 0, len = 2 * Math.PI * 52;
  $('r-of').textContent = 'of ' + total;
  $('r-ring').style.strokeDasharray = (len * pct).toFixed(1) + ' ' + len.toFixed(1);
  $('r-ring').style.opacity = pct ? 1 : 0;
  $('r-title').textContent = scoreTitle(pct);
}
function scoreTitle(pct){ return pct === 1 ? 'Perfect score!' : pct >= .75 ? 'Excellent!' : pct >= .5 ? 'Well played!' : pct > 0 ? 'Good try!' : 'Keep practising!'; }
function wsProgress(){ $('w-found').textContent = S.found.length + '/' + S.puzzle.clues.length; }
function wsTry(a, b){
  var L = wsLine(a, b); if(!L || L.len < 2) return;
  var m = wsMark(S.token, L.r, L.c, L.d, L.len), idx = -1;
  S.puzzle.clues.forEach(function(q, i){ if(q.mark === m) idx = i; });
  if(idx < 0){                       // not one of the hidden words
    wsEach(L, function(el){ el.classList.add('badsel'); });
    setTimeout(function(){ if(wsCells.length) wsEach(L, function(el){ el.classList.remove('badsel'); }); }, 450);
    return;
  }
  if(S.found.some(function(f){ return f.i === idx; })) return;
  var f = {r:L.r, c:L.c, d:L.d, len:L.len, i:idx};
  S.found.push(f); store(S); wsShowFound(f); wsProgress();
  if(S.found.length === S.puzzle.clues.length) askSubmit();
}
function wsPoint(ev){
  var box = $('wgrid').getBoundingClientRect();
  var c = Math.floor((ev.clientX - box.left) / wsSize), r = Math.floor((ev.clientY - box.top) / wsSize);
  return {r: Math.max(0, Math.min(11, r)), c: Math.max(0, Math.min(11, c))};
}
(function(){
  var host = $('wgrid');
  host.addEventListener('pointerdown', function(ev){
    if(!S || S.game !== 'ws') return;
    ev.preventDefault();
    var p = wsPoint(ev); wsSel = {a:p, b:p, moved:false};
    try{ host.setPointerCapture(ev.pointerId); }catch(e){}
    wsPaint();
  });
  host.addEventListener('pointermove', function(ev){
    if(!wsSel) return;
    var p = wsPoint(ev), a = wsSel.a;
    // keep the drag on one straight line: across or down, whichever the finger has moved more along
    if(Math.abs(p.r - a.r) > Math.abs(p.c - a.c)) p.c = a.c; else p.r = a.r;
    if(p.r !== wsSel.b.r || p.c !== wsSel.b.c){ wsSel.b = p; wsSel.moved = true; wsPaint(); }
  });
  function end(){
    if(!wsSel) return;
    var s = wsSel; wsSel = null;
    if(s.moved && (s.a.r !== s.b.r || s.a.c !== s.b.c)){ wsAnchor = null; wsTry(s.a, s.b); }
    else if(wsAnchor && (wsAnchor.r !== s.a.r || wsAnchor.c !== s.a.c)){        // second tap: first letter ... last letter
      var from = wsAnchor; wsAnchor = null;
      if(wsLine(from, s.a)) wsTry(from, s.a); else wsAnchor = s.a;
    }
    else wsAnchor = wsAnchor ? null : s.a;
    wsPaint();
  }
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', function(){ wsSel = null; wsPaint(); });
})();
function openWS(){
  var p = S.puzzle; D = S.d; SESSION = S.session;
  var g = wsDraw($('wgrid'), p.grid); wsCells = g.cells; wsSize = g.size; wsSel = null; wsAnchor = null;
  var ol = $('w-clues'); ol.innerHTML = '';
  p.clues.forEach(function(q){
    var li = document.createElement('li');
    var b = document.createElement('b'); b.textContent = q.n;
    var t = document.createElement('span'); t.className = 't'; t.textContent = q.clue + ' (' + q.len + ')';
    var m = document.createElement('span'); m.className = 'mark';
    li.appendChild(b); li.appendChild(t); li.appendChild(m); ol.appendChild(li);
  });
  S.found.forEach(wsShowFound);
  $('who').hidden = false; $('who').innerHTML = ''; var nb = document.createElement('b'); nb.textContent = D.name || ''; $('who').appendChild(nb); $('who').appendChild(document.createTextNode('ARN-' + D.arn));
  show('s-ws'); wsProgress();
  tick(); clearInterval(timer); timer = setInterval(tick, 1000);
}
window.addEventListener('resize', function(){
  if(!S || S.game !== 'ws' || $('s-ws').hidden) return;
  var size = wsCellSize(), g = $('wgrid'); wsSize = size;
  g.style.gridTemplateColumns = 'repeat(12,' + size + 'px)'; g.style.gridTemplateRows = 'repeat(12,' + size + 'px)'; g.style.fontSize = Math.round(size * 0.56) + 'px';
});
// result of a word search: found words green, missed words red, answers under the clues
function showResultWS(res, p, playedAt){
  lastGame = 'wordsearch';
  var total = res.totalWords;
  lastShare = {label:GAME.wordsearch.label, unit:GAME.wordsearch.unit, correct:res.correctWords, total:total, timeSec:res.timeSec};
  $('r-play').hidden = false; $('r-list-box').hidden = true;
  $('r-kicker').textContent = playedAt ? ('Word Search played on ' + fmtWhen(playedAt)) : 'Word Search submitted';
  showWho();
  $('r-score').textContent = res.correctWords;
  $('r-total').textContent = 'words found'; resultRing(res.correctWords, total);
  $('r-time').textContent = mmss(res.timeSec);
  $('r-cells-l').textContent = 'Words missed'; $('r-cells').textContent = total - res.correctWords;
  $('r-best').textContent = res.bestCorrect + '/' + total;
  $('r-note').textContent = res.correctWords === total ? 'All words found. Well done!' : 'Every found word has its own colour, matching its clue. Red words were missed. The right answer is shown under every clue.';
  $('b-again-s').textContent = 'New word search'; $('b-other-s').textContent = GAME[nextGame('wordsearch')].name;
  msg('m-result','');
  var host = $('rgrid'); host.className = 'grid ws'; host.onclick = null;
  var cells = wsDraw(host, p.grid).cells;
  res.entries.forEach(function(e){ if(e.ok || e.r == null) return; for(var i=0;i<e.len;i++) cells[e.r + (e.d==='D'?i:0)][e.c + (e.d==='A'?i:0)].classList.add('wrong'); });
  res.entries.forEach(function(e, k){ if(!e.ok || e.r == null) return; for(var i=0;i<e.len;i++){ var el = cells[e.r + (e.d==='D'?i:0)][e.c + (e.d==='A'?i:0)]; el.classList.remove('wrong'); wsTint(el, wsColor(k)); } });
  $('r-hA').textContent = 'Clues'; $('r-colD').hidden = true; $('r-clues').classList.add('one');
  var ol = $('rl-A'); ol.innerHTML = ''; ol.onclick = null;
  res.entries.forEach(function(e, k){
    var li = document.createElement('li'); li.className = e.ok ? 'ok' : 'no'; if(e.ok) li.style.background = wsColor(k);
    var b = document.createElement('b'); b.textContent = e.n;
    var t = document.createElement('span'); t.className = 't'; t.textContent = e.clue + ' (' + e.len + ')';
    if(e.answer){ var a = document.createElement('span'); a.className = 'ans'; a.textContent = e.answer; t.appendChild(a); }
    var m = document.createElement('span'); m.className = 'mark'; m.textContent = e.ok ? '\\u2713' : '\\u2717';
    li.appendChild(b); li.appendChild(t); li.appendChild(m); ol.appendChild(li);
  });
  show('s-result');
}

/* ---------------- submit ---------------- */
function askSubmit(){
  var text;
  if(S.game === 'sc'){
    var open = S.answers.length - scSolved();
    $('mo-title').textContent = 'Submit your word scramble?';
    text = open ? ('You still have ' + open + (open===1?' word':' words') + ' to solve. Once submitted, this game cannot be changed.') : 'You have solved all the words. Submit now to stop the timer.';
  } else if(S.game === 'sp'){
    var todo = S.ans.filter(function(a){ return !a; }).length;
    $('mo-title').textContent = 'Submit this game?';
    text = todo ? ('You have not answered ' + todo + (todo===1?' post':' posts') + '. They will count as wrong. Once submitted, this game cannot be changed.') : 'You have answered every post. Submit now to see your score.';
  } else if(S.game === 'ws'){
    var left = S.puzzle.clues.length - S.found.length;
    $('mo-title').textContent = 'Submit your word search?';
    text = left ? ('You still have ' + left + (left===1?' word':' words') + ' to find. Once submitted, this game cannot be changed.') : 'You have found all the words. Submit now to stop the timer.';
  } else {
    var p = refreshProgress(), empty = p.total - p.filled;
    $('mo-title').textContent = 'Submit your crossword?';
    text = empty ? ('You still have ' + empty + ' empty ' + (empty===1?'square':'squares') + '. Once submitted, this crossword cannot be changed.') : 'All squares are filled. Once submitted, this crossword cannot be changed.';
  }
  $('mo-text').textContent = text;
  msg('m-modal',''); $('modal').hidden = false; $('mo-yes').focus();
}
$('b-submit').addEventListener('click', askSubmit);
$('b-wsubmit').addEventListener('click', askSubmit);
$('mo-no').addEventListener('click', function(){ if(!busy) $('modal').hidden = true; });
$('mo-yes').addEventListener('click', function(){
  if(busy || !S) return;
  setBusy($('mo-yes'), true, 'Submitting');
  post('/api/submit', submitData()).then(function(res){
    setBusy($('mo-yes'), false);
    if(!res.ok){ msg('m-modal', (res.message || 'Could not submit.') + ' Your answers are safe on this device - please try again.'); return; }
    finishGame(res);
  });
});
// what is sent on submit, for whichever game is open
function submitData(){
  var data = {attemptId:S.attemptId, token:S.token};
  if(S.game === 'ws') data.found = S.found.map(function(f){ return {r:f.r, c:f.c, d:f.d, len:f.len}; });
  else if(S.game === 'sc') data.answers = S.answers.slice();
  else if(S.game === 'sp') data.answers = S.ans.map(function(a){ return a ? a.yours : null; });
  else data.fills = S.fills.map(function(row){ return row.map(function(ch){ return ch || '-'; }).join(''); });
  return data;
}
function finishGame(res){
  $('modal').hidden = true; clearInterval(timer); store(null);
  var done = S; S = null; keep('result', done.attemptId);
  if(done.game === 'sc' || done.game === 'sp') showResultList(res, null);
  else if(done.game === 'ws') showResultWS(res, done.puzzle, null); else showResult(res, done.puzzle, done.fills, null);
}
// fills: what was typed, as rows (arrays or strings). playedAt is set when an old game is reopened.
function showResult(res, p, fills, playedAt){
  var typed = function(r, c){ var ch = (typeof fills[r] === 'string' ? fills[r].charAt(c) : (fills[r] || [])[c]) || ''; return /[A-Za-z]/.test(ch) ? ch.toUpperCase() : ''; };
  lastGame = 'crossword';
  lastShare = {label:GAME.crossword.label, unit:GAME.crossword.unit, correct:res.correctWords, total:res.totalWords, timeSec:res.timeSec};
  $('r-play').hidden = false; $('r-list-box').hidden = true;
  $('r-kicker').textContent = playedAt ? ('Crossword played on ' + fmtWhen(playedAt)) : 'Crossword submitted';
  $('r-cells-l').textContent = 'Squares correct'; $('r-hA').textContent = 'Across'; $('r-colD').hidden = false; $('r-clues').classList.remove('one');
  $('rgrid').className = 'grid'; $('b-again-s').textContent = 'New crossword'; $('b-other-s').textContent = 'Word Search';
  showWho();
  $('r-score').textContent = res.correctWords;
  $('r-total').textContent = 'words correct'; resultRing(res.correctWords, res.totalWords);
  $('r-time').textContent = mmss(res.timeSec);
  $('r-cells').textContent = res.correctCells + '/' + res.totalCells;
  $('r-best').textContent = res.bestCorrect + '/' + res.totalWords;
  $('r-note').textContent = res.correctWords === res.totalWords ? 'Perfect score. Well done!' :
    'Green squares are correct, red squares are wrong or empty. The right answer is shown under every clue.';
  msg('m-result','');
  buildModel(p);
  var byKey = {}; res.entries.forEach(function(e){ byKey[e.n + e.d] = e; });
  drawGrid($('rgrid'), p, null);
  for(var r=0;r<p.rows;r++) for(var c=0;c<p.cols;c++) if(cells[r][c]){
    cells[r][c].txt.textContent = typed(r, c);
    cells[r][c].el.classList.add(res.marks[r].charAt(c) === '1' ? 'right' : 'wrong');
  }
  drawClues('rl-', entries.map(function(e){ return byKey[e.n + e.d] || {ok:false}; }));
  show('s-result');
}

/* ---------------- share the result ---------------- */
var lastShare = null, shareBlob = null, copyBlob = null;   // shareBlob: JPEG to share or save (small); copyBlob: PNG, the only kind a clipboard takes
// Only the score picture is shared - no message text. The picture itself names the site to play at
// (this page, unless window.FX_SHARE_URL names another address).
function shareSite(){ return String(window.FX_SHARE_URL || (location.origin + location.pathname)).replace(/^https?:\\/\\//, '').replace(/\\/+$/, ''); }
// a square picture of the score, in the look of the result screen
function shareCard(){
  var s = lastShare, pct = s.total ? s.correct / s.total : 0, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 1080; c.height = 1080;
  var font = function(px, w){ x.font = (w || 800) + ' ' + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; };
  var box = function(l, t, w, h, r){ x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); };
  var g = x.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#0056C7'); g.addColorStop(.45, '#004AAD'); g.addColorStop(1, '#0A2A5E');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = 'rgba(81,173,229,.26)'; x.beginPath(); x.arc(1010, 250, 330, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,212,82,.12)'; x.beginPath(); x.arc(60, 1010, 280, 0, 7); x.fill();
  // The Excelist logo on a white plate
  x.fillStyle = '#fff'; box(280, 54, 520, 124, 26); x.fill();
  var logo = $('who').parentNode.querySelector('.logo');
  try{ if(logo && logo.naturalWidth){ var lh = 84, lw = lh * logo.naturalWidth / logo.naturalHeight; if(lw > 460){ lw = 460; lh = lw * logo.naturalHeight / logo.naturalWidth; } x.drawImage(logo, 540 - lw/2, 116 - lh/2, lw, lh); } }catch(e){}
  x.textAlign = 'center';
  x.fillStyle = '#fff'; font(70); x.fillText('FinPlay', 540, 270);
  x.fillStyle = '#FFD452'; font(34, 700); x.fillText(s.label, 540, 322);
  // score ring
  x.lineWidth = 34; x.lineCap = 'round';
  x.strokeStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(540, 545, 172, 0, 2 * Math.PI); x.stroke();
  if(pct > 0){ x.strokeStyle = '#FFD452'; x.beginPath(); x.arc(540, 545, 172, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * pct); x.stroke(); }
  x.fillStyle = '#fff'; font(150); x.fillText(String(s.correct), 540, 585);
  font(40, 500); x.fillText('of ' + s.total, 540, 645);
  font(66); x.fillText(scoreTitle(pct), 540, 815);
  font(36, 500); x.fillStyle = 'rgba(255,255,255,.92)'; x.fillText(s.unit + '  |  Time taken ' + mmss(s.timeSec), 540, 868);
  if(D){
    var name = D.name || ''; x.fillStyle = '#fff'; font(40, 700);
    while(name.length > 4 && x.measureText(name).width > 900) name = name.slice(0, -2);
    if(name !== (D.name || '')) name += '...';
    x.fillText(name, 540, 936);
    x.fillStyle = 'rgba(255,255,255,.85)'; font(30, 500); x.fillText('ARN-' + D.arn, 540, 976);
  }
  x.fillStyle = '#fff'; x.fillRect(0, 1004, 1080, 76);
  x.fillStyle = '#004AAD'; font(32, 700); x.fillText('For Mutual Fund Distributors  |  ' + shareSite(), 540, 1053);
  return c;
}
function shareNote(text){ msg('sh-msg', text, true); }
function shareFile(){ return new File([shareBlob], 'finplay-score.jpg', {type:'image/jpeg'}); }
function canShareFile(){
  try{ return !!(shareBlob && navigator.share && navigator.canShare && navigator.canShare({files:[shareFile()]})); }catch(e){ return false; }
}
function canCopyPicture(){ return !!(copyBlob && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write); }
$('b-share').addEventListener('click', function(){
  if(!lastShare) return;
  var c = shareCard(); shareBlob = null; copyBlob = null;
  $('sh-img').src = c.toDataURL('image/jpeg', .92);
  $('sh-native').hidden = true; $('sh-copyimg').hidden = true; msg('sh-msg','');
  $('sh-hint').textContent = 'Save the picture, then post it on WhatsApp, Facebook, Instagram or any other app.';
  if(c.toBlob){
    c.toBlob(function(b){
      shareBlob = b; $('sh-native').hidden = !canShareFile();
      if(canShareFile()) $('sh-hint').textContent = 'Tap Share picture and choose WhatsApp, Facebook, Instagram or any other app.';
    }, 'image/jpeg', .92);
    c.toBlob(function(b){ copyBlob = b; $('sh-copyimg').hidden = !canCopyPicture(); }, 'image/png');
  }
  $('share').hidden = false;
});
$('sh-close').addEventListener('click', function(){ $('share').hidden = true; });
$('share').addEventListener('click', function(ev){ if(ev.target === $('share')) $('share').hidden = true; });
// the picture alone goes to the phone's share list: no text, no link
$('sh-native').addEventListener('click', function(){ if(canShareFile()) navigator.share({files:[shareFile()]}).catch(function(){}); });
$('sh-save').addEventListener('click', function(){
  if(!shareBlob){ shareNote('Press and hold the picture to save it.'); return; }
  var a = document.createElement('a'); a.href = URL.createObjectURL(shareBlob); a.download = 'finplay-score.jpg';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
  shareNote('Picture saved. You can now post it from your gallery or downloads.');
});
$('sh-copyimg').addEventListener('click', function(){
  if(!canCopyPicture()) return;
  navigator.clipboard.write([new ClipboardItem({'image/png': copyBlob})]).then(
    function(){ shareNote('Picture copied. Paste it into your chat or post.'); },
    function(){ shareNote('Could not copy. Please use Save picture.'); });
});

/* ---------------- resume an unfinished game after a refresh ---------------- */

/* ---------------- Word Scramble ---------------- */
var X = null;      // the word on screen: {pool:[{ch, used}], slots:[pool index | 'g' | null], done, busy}
function scSolved(){ return S.answers.filter(function(a){ return a; }).length; }
function openSC(){ D = S.d; SESSION = S.session; showWho(); show('s-sc'); tick(); clearInterval(timer); timer = setInterval(tick, 1000); scLoad(); }
function scLoad(){
  var w = S.puzzle.words[S.i], n = S.puzzle.words.length;
  X = {busy:false, done:S.answers[S.i] || '', pool:w.jumble.split('').map(function(ch){ return {ch:ch, used:false}; }), slots:[]};
  for(var k=0;k<w.len;k++) X.slots.push(k === w.g ? 'g' : null);
  $('x-count').textContent = (S.i + 1) + '/' + n;
  $('x-solved').textContent = scSolved() + '/' + n;
  $('x-clue').textContent = w.clue + ' (' + w.len + ')';
  $('x-msg').textContent = X.done ? 'Solved' : ''; $('x-msg').className = 'xmsg' + (X.done ? ' ok' : '');
  $('x-skip-t').textContent = X.done ? 'Next word' : 'Skip word';
  $('x-shuffle').disabled = !!X.done; $('x-clear').disabled = !!X.done;
  var dots = $('x-dots'); dots.innerHTML = '';
  S.answers.forEach(function(a, k){
    var b = document.createElement('button'); b.type = 'button'; b.className = a ? 'ok' : k === S.i ? 'now' : '';
    b.setAttribute('aria-label', 'Word ' + (k + 1) + (a ? ', solved' : '')); b.onclick = function(){ if(X.busy) return; S.i = k; store(S); scLoad(); };
    dots.appendChild(b);
  });
  scDraw();
}
function scDraw(){
  var w = S.puzzle.words[S.i], s = $('x-slots'), p = $('x-pool'); s.innerHTML = ''; p.innerHTML = ''; s.className = 'xrow' + (X.done ? ' good' : '');
  X.slots.forEach(function(v, k){
    var b = document.createElement('button'); b.type = 'button';
    var ch = X.done ? X.done.charAt(k) : v === 'g' ? w.gch : v !== null ? X.pool[v].ch : '';
    b.className = 'xtile xslot' + (v === 'g' ? ' given' : ch ? ' full' : ''); b.textContent = ch;
    b.setAttribute('aria-label', v === 'g' ? 'Letter ' + ch + ', given' : ch ? 'Letter ' + ch + ', tap to take back' : 'Empty place');
    b.onclick = function(){ scTake(k); }; s.appendChild(b);
  });
  X.pool.forEach(function(t, k){
    var b = document.createElement('button'); b.type = 'button'; b.className = 'xtile' + (t.used || X.done ? ' used' : ''); b.textContent = t.ch;
    b.onclick = function(){ scPlace(k); }; p.appendChild(b);
  });
}
function scPlace(k){
  if(X.busy || X.done || X.pool[k].used) return;
  var at = X.slots.indexOf(null); if(at < 0) return;
  X.pool[k].used = true; X.slots[at] = k; scDraw();
  if(X.slots.indexOf(null) < 0) scCheck();
}
function scTake(k){
  if(X.busy || X.done || X.slots[k] === null || X.slots[k] === 'g') return;
  X.pool[X.slots[k]].used = false; X.slots[k] = null; $('x-msg').textContent = ''; $('x-msg').className = 'xmsg'; scDraw();
}
function scCheck(){
  var w = S.puzzle.words[S.i];
  var typed = X.slots.map(function(v){ return v === 'g' ? w.gch : X.pool[v].ch; }).join('');
  if(wsMark(S.token, 'sc', S.i, typed, typed.length) === w.mark){
    X.busy = true; S.answers[S.i] = typed; store(S);
    $('x-slots').className = 'xrow good'; $('x-msg').textContent = 'Correct!'; $('x-msg').className = 'xmsg ok';
    $('x-solved').textContent = scSolved() + '/' + S.answers.length;
    setTimeout(function(){ if(S && S.game === 'sc') scNext(true); }, 750);
  } else {
    $('x-slots').className = 'xrow wrong'; $('x-msg').textContent = 'Not yet. Take a letter back and try again.'; $('x-msg').className = 'xmsg no';
  }
}
// the next word that is still unsolved; when none is left, the game is ready to submit
function scNext(auto){
  var n = S.answers.length, at = -1;
  for(var k=1;k<=n;k++){ var j = (S.i + k) % n; if(!S.answers[j]){ at = j; break; } }
  if(at < 0){ X.busy = false; scLoad(); askSubmit(); return; }
  if(at === S.i && !auto){ $('x-msg').textContent = 'This is the last word left. Solve it, or press Submit.'; $('x-msg').className = 'xmsg'; return; }
  S.i = at; store(S); scLoad();
}
$('x-shuffle').addEventListener('click', function(){
  if(X.busy || X.done) return;
  var free = []; X.pool.forEach(function(t, k){ if(!t.used) free.push(k); });
  var chars = free.map(function(k){ return X.pool[k].ch; });
  for(var i=chars.length-1;i>0;i--){ var j = Math.floor(Math.random() * (i + 1)), t = chars[i]; chars[i] = chars[j]; chars[j] = t; }
  free.forEach(function(k, j){ X.pool[k].ch = chars[j]; }); scDraw();
});
$('x-clear').addEventListener('click', function(){
  if(X.busy || X.done) return;
  X.slots.forEach(function(v, k){ if(v !== null && v !== 'g'){ X.pool[v].used = false; X.slots[k] = null; } });
  $('x-msg').textContent = ''; $('x-msg').className = 'xmsg'; scDraw();
});
$('x-skip').addEventListener('click', function(){ if(!X.busy) scNext(false); });
$('b-xsubmit').addEventListener('click', askSubmit);
document.addEventListener('keydown', function(e){
  if(!S || S.game !== 'sc' || $('s-sc').hidden || !$('modal').hidden || !X || X.busy || X.done || e.ctrlKey || e.metaKey || e.altKey) return;
  if(e.key === 'Backspace'){ for(var k=X.slots.length-1;k>=0;k--){ if(X.slots[k] !== null && X.slots[k] !== 'g'){ scTake(k); break; } } e.preventDefault(); return; }
  var ch = (e.key || '').toUpperCase(); if(!/^[A-Z]$/.test(ch)) return;
  for(var j=0;j<X.pool.length;j++){ if(!X.pool[j].used && X.pool[j].ch === ch){ scPlace(j); break; } }
});

/* ---------------- Spot the Violation ---------------- */
var spBusy = false;
function openSP(){ D = S.d; SESSION = S.session; showWho(); show('s-sp'); tick(); clearInterval(timer); timer = setInterval(tick, 1000); spLoad(); }
function spBar(){
  var n = S.puzzle.posts.length;
  $('v-count').textContent = (S.i + 1) + '/' + n;
  $('v-right').textContent = S.ans.filter(function(a){ return a && a.right; }).length;
  var dots = $('v-dots'); dots.innerHTML = '';
  S.ans.forEach(function(a, k){ var b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = a ? (a.right ? 'ok' : 'no') : k === S.i ? 'now' : ''; dots.appendChild(b); });
}
function spLoad(){
  var p = S.puzzle.posts[S.i]; spBusy = false; msg('m-sp','');
  var sit = $('v-sit'); sit.innerHTML = ''; var wb = document.createElement('b'); wb.textContent = p.where + '. '; sit.appendChild(wb); sit.appendChild(document.createTextNode(p.sit));
  var box = $('v-post'); box.className = 'vpost ' + p.skin; box.innerHTML = '';
  var head = document.createElement('div'); head.className = 'vhead';
  var av = document.createElement('span'); av.className = 'vav'; av.textContent = (p.name.replace(/[^A-Za-z]/g, '').charAt(0) || 'S').toUpperCase(); head.appendChild(av);
  var pn = document.createElement('div'); pn.className = 'vpn'; var nb = document.createElement('b'); nb.textContent = p.name; var ns = document.createElement('small'); ns.textContent = p.where; pn.appendChild(nb); pn.appendChild(ns); head.appendChild(pn);
  var sm = document.createElement('span'); sm.className = 'vsample'; sm.textContent = 'SAMPLE'; head.appendChild(sm); box.appendChild(head);
  var body = document.createElement('div'); body.className = 'vbody';
  if(p.skin === 'video'){ var pl = document.createElement('div'); pl.className = 'vplay'; body.appendChild(pl); }
  p.segs.forEach(function(sg, k){
    var b = document.createElement('button'); b.type = 'button'; b.className = 'vseg' + (sg[1] && sg[1] !== 'logos' ? ' ' + sg[1] : '');
    if(sg[1] === 'logos'){ var l = document.createElement('span'); l.className = 'vlogos'; sg[0].split('|').forEach(function(nm){ var i = document.createElement('i'); i.textContent = nm + ' logo'; l.appendChild(i); }); b.appendChild(l); }
    else { b.textContent = sg[0]; if(/^(Distributor|Owner):/.test(sg[0])) b.className += ' me'; else if(/^Client:/.test(sg[0])) b.className += ' them'; }
    b.onclick = function(){ spAnswer({k:'part', i:k}); }; body.appendChild(b);
  });
  box.appendChild(body);
  $('v-missing').className = 'vcbtn'; $('v-fine').className = 'vcbtn';
  spBar();
  if(S.ans[S.i]) spShow(S.ans[S.i]); else { $('v-q').hidden = false; $('v-verdict').hidden = true; $('v-next').hidden = true; }
}
// the first answer to a post is final: it is checked and recorded by the server
function spAnswer(a){
  if(spBusy || busy || S.ans[S.i]) return;
  spBusy = true; msg('m-sp',''); $('v-post').classList.add('wait');
  var at = S.i;
  post('/api/spot', {attemptId:S.attemptId, token:S.token, i:at, a:a}).then(function(res){
    spBusy = false; $('v-post').classList.remove('wait');
    if(!S || S.game !== 'sp' || S.i !== at) return;
    if(!res.ok){ msg('m-sp', (res.message || 'Could not check your answer.') + ' Please tap again.'); return; }
    S.ans[at] = {right:res.right, yours:res.yours, reveal:res.reveal}; store(S); spBar(); spShow(S.ans[at]);
    $('v-verdict').scrollIntoView({block:'nearest', behavior:'smooth'});
  });
}
function spShow(a){
  var box = $('v-post'), segs = box.querySelectorAll('.vseg'), rv = a.reveal; box.classList.add('done');
  if(a.yours && a.yours.k === 'part' && segs[a.yours.i]) segs[a.yours.i].classList.add('pick');
  if(a.yours && a.yours.k === 'missing') $('v-missing').classList.add('pick');
  if(a.yours && a.yours.k === 'ok') $('v-fine').classList.add('pick');
  if(rv.t === 'part' && segs[rv.v]) segs[rv.v].classList.add('hit');
  if(rv.t === 'missing' && !box.querySelector('.vmiss')){ var m = document.createElement('div'); m.className = 'vmiss'; m.textContent = rv.miss; var body = box.querySelector('.vbody'); body.insertBefore(m, body.querySelector('.vseg')); }
  if(rv.t === 'ok') box.classList.add('fine');
  var v = $('v-verdict'); v.className = 'vverdict ' + (a.right ? 'ok' : 'no'); v.hidden = false;
  $('v-vh').textContent = (a.right ? 'Correct. ' : 'Not quite. ') + (rv.t === 'ok' ? 'This one is compliant.' : rv.t === 'missing' ? 'Something required is missing.' : 'The marked part breaks the rules.');
  $('v-why').textContent = rv.why; $('v-fix').textContent = rv.fix ? 'Better: ' + rv.fix : ''; $('v-fix').hidden = !rv.fix; $('v-rule').textContent = 'Rule: ' + rv.ref;
  $('v-q').hidden = true; $('v-next').hidden = false;
  $('v-next-t').textContent = S.i + 1 >= S.puzzle.posts.length ? 'See my score' : 'Next post';
}
$('v-missing').addEventListener('click', function(){ spAnswer({k:'missing'}); });
$('v-fine').addEventListener('click', function(){ spAnswer({k:'ok'}); });
$('v-next').addEventListener('click', function(){
  if(busy || spBusy || !S) return;
  if(S.i + 1 < S.puzzle.posts.length){ S.i++; store(S); spLoad(); window.scrollTo(0,0); return; }
  setBusy($('v-next'), true, 'Checking your score');
  post('/api/submit', submitData()).then(function(res){
    setBusy($('v-next'), false);
    if(!res.ok){ msg('m-sp', (res.message || 'Could not submit.') + ' Please try again.'); return; }
    finishGame(res);
  });
});
$('b-vsubmit').addEventListener('click', function(){ if(!spBusy) askSubmit(); });

/* ---------------- score screen of Word Scramble and Spot the Violation ---------------- */
function showResultList(res, playedAt){
  var g = res.game, m = GAME[g], total = res.totalWords, spot = g === 'spot';
  lastGame = g;
  lastShare = {label:m.label, unit:m.unit, correct:res.correctWords, total:total, timeSec:res.timeSec};
  $('r-kicker').textContent = m.name + (playedAt ? ' played on ' + fmtWhen(playedAt) : ' submitted');
  showWho();
  $('r-score').textContent = res.correctWords;
  $('r-total').textContent = m.unit; resultRing(res.correctWords, total);
  $('r-time').textContent = mmss(res.timeSec);
  $('r-cells-l').textContent = spot ? 'Wrong answers' : 'Words missed'; $('r-cells').textContent = total - res.correctWords;
  $('r-best').textContent = res.bestCorrect + '/' + total;
  $('r-note').textContent = spot ? 'Every post is listed below with the right answer and the rule behind it.' : 'Every word is listed below with its clue and the right answer.';
  $('b-again-s').textContent = m.again; $('b-other-s').textContent = GAME[nextGame(g)].name;
  msg('m-result','');
  $('r-play').hidden = true; $('r-list-box').hidden = false;
  $('r-list-h').textContent = spot ? 'The ' + total + ' posts' : 'The ' + total + ' words';
  var ol = $('r-list'); ol.innerHTML = '';
  var line = function(host, cls, text){ var x = document.createElement('span'); if(cls) x.className = cls; x.textContent = text; host.appendChild(x); };
  res.entries.forEach(function(e){
    var li = document.createElement('li'), mk = document.createElement('span'), d = document.createElement('div'), b = document.createElement('b');
    mk.className = 'm ' + (e.ok ? 'ok' : 'no'); mk.textContent = e.ok ? '\\u2713' : '\\u2717'; li.appendChild(mk);
    if(spot){
      b.textContent = e.clue; d.appendChild(b); line(d, '', e.answer);
      if(!e.ok) line(d, 'y', e.typed ? 'You chose: ' + e.typed : 'Not answered');
      line(d, '', e.why); line(d, 'rf', 'Rule: ' + e.ref);
    } else {
      b.textContent = e.answer || ('(' + e.len + ' letters)'); d.appendChild(b); line(d, '', e.clue);
      if(!e.ok) line(d, 'y', e.typed ? 'Your answer: ' + e.typed : 'Not solved');
    }
    li.appendChild(d); ol.appendChild(li);
  });
  show('s-result');
}

var saved = load(), login = kept();
if(saved && saved.puzzle && saved.token && Date.now() - saved.t0 < 6*3600*1000){ S = saved; if(S.game === 'ws') openWS(); else if(S.game === 'sc') openSC(); else if(S.game === 'sp') openSP(); else { S.game = 'cw'; openGame(); } }
else if(login && login.d && login.session && Date.now() - login.at < 24*3600*1000){ store(null); D = login.d; SESSION = login.session; showWho(); reopen(login); }
else { store(null); forget(); show('s-login'); }

/* ---------------- stay on the same page after a refresh (dashboard or a result) ---------------- */
function reopen(L){
  $('ld-text').hidden = false; msg('m-load', ''); $('b-retry').hidden = true; $('b-relogin').hidden = true; show('s-load');
  var stuck = function(res){            // no internet or a server hiccup: stay logged in and offer to try again
    $('ld-text').hidden = true; msg('m-load', res.message || 'Could not load. Please try again.'); $('b-retry').hidden = false; $('b-relogin').hidden = false;
  };
  var toDash = function(){
    post('/api/history', {arn:D.arn, session:SESSION}).then(function(res){
      if(res.ok) dashboard(res.d, res.games, res.saving); else if(res.code === 'LOGIN') logout(); else stuck(res);
    });
  };
  if(L.view === 'result' && L.id){
    post('/api/review', {arn:D.arn, session:SESSION, attemptId:L.id}).then(function(res){
      if(res.ok) openReview(res, L.id); else if(res.code === 'LOGIN') logout(); else if(res.code === 'NET') stuck(res); else toDash();
    });
  } else toDash();
  $('b-retry').onclick = function(){ reopen(L); };
  $('b-relogin').onclick = logout;
}
})();
<\/script>
</body>
</html>
`;
var ADMIN_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<link rel="icon" type="image/png" href="data:image/png;base64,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">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>Admin | FinPlay | The Excelist</title>
<style>
:root{--navy:#004AAD;--navy-d:#00337A;--sky:#51ADE5;--ink:#0B1F3A;--muted:#5B6B82;--bg:#F2F6FC;--line:#D3DEEE;--hl:#D9E9FB;--ok:#157F47;--ok-bg:#DDF3E6;--bad:#BF2F25;--bad-bg:#FBE3E0}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer}
[hidden]{display:none!important}
.wrap{max-width:1180px;margin:0 auto;padding:0 14px}
.top{background:#fff;border-bottom:3px solid var(--navy)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:56px}
.logo{height:34px}
.top b{color:var(--navy);letter-spacing:.1em;text-transform:uppercase;font-size:12px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;margin:16px 0;box-shadow:0 6px 22px rgba(0,50,120,.06)}
.login{max-width:380px;margin:40px auto}
h1{font-size:22px;margin:0 0 6px}
h2{font-size:17px;margin:0 0 10px}
.muted{color:var(--muted)} .small{font-size:13px}
.field{border:1.5px solid var(--line);border-radius:9px;padding:9px 11px;background:#fff;outline:0;min-width:0}
.field:focus{border-color:var(--navy)}
.btn{border:0;border-radius:9px;background:var(--navy);color:#fff;font-weight:700;padding:10px 16px}
.btn:hover{background:var(--navy-d)}
.btn.ghost{background:#fff;color:var(--navy);border:1.5px solid var(--navy);padding:8.5px 14px}
.btn:disabled{opacity:.55}
:focus-visible{outline:3px solid var(--sky);outline-offset:2px}
.msg{margin-top:10px;padding:9px 12px;border-radius:9px;font-size:14px;background:var(--bad-bg);color:var(--bad)}
.ahero{position:relative;overflow:hidden;color:#fff;border-radius:18px;padding:18px 20px;margin-top:16px;background:linear-gradient(135deg,#0056C7 0%,#004AAD 45%,#0A2A5E 100%);box-shadow:0 12px 28px rgba(0,50,120,.22);display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px}
.ahero::before{content:"";position:absolute;right:-60px;top:-90px;width:230px;height:230px;border-radius:50%;background:rgba(81,173,229,.28)}
.ahero > *{position:relative;z-index:1}
.ahero p{margin:0;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.85}
.ahero h1{margin:2px 0 0;font-size:24px;color:#fff}
.ahero span{font-size:13.5px;opacity:.92}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0 0}
.tile{background:#fff;border:1px solid var(--line);border-top:4px solid var(--navy);border-radius:12px;padding:12px 14px;box-shadow:0 4px 14px rgba(0,50,120,.05)}
.tile:nth-child(2){border-top-color:#0A2A5E}.tile:nth-child(3){border-top-color:var(--sky)}.tile:nth-child(4){border-top-color:#157F47}.tile:nth-child(5){border-top-color:#6B7C93}.tile:nth-child(6){border-top-color:#E0A800}.tile:nth-child(7){border-top-color:#BF2F25}.tile:nth-child(8){border-top-color:#7A4FD0}
.medal{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 6px;border-radius:99px;font-weight:800;font-variant-numeric:tabular-nums;background:#EEF2F7;color:var(--ink)}
.medal.m1{background:#FFD452;color:#4D3900}.medal.m2{background:#D5DBE3;color:#2B3545}.medal.m3{background:#E8B98A;color:#4A2A0C}
.sc{display:inline-block;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;padding:2px 9px;border-radius:99px;background:var(--hl);color:var(--navy-d)}
.sc.full{background:#FFE08A;color:#4D3900}
.sc.tot{background:var(--navy);color:#fff}
.tile span{font-size:12.5px;color:var(--muted);display:block}
.tile b{font-size:26px;line-height:1.2;font-variant-numeric:tabular-nums}
.tile small{color:var(--muted);font-size:12px;display:block}
.tabs{display:flex;gap:6px;margin:18px 0 0;border-bottom:2px solid var(--line);overflow-x:auto}
.tabs button{border:0;background:none;padding:10px 14px;font-weight:700;color:var(--muted);border-bottom:3px solid transparent;margin-bottom:-2px;white-space:nowrap}
.tabs button.on{color:var(--navy);border-bottom-color:var(--navy)}
.tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 10px}
.tools .grow{flex:1 1 180px}
.tools label{font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px}
.tablebox{overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:12px}
table{border-collapse:collapse;width:100%;min-width:760px}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top;font-size:14px}
th{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);background:#F7FAFE;white-space:nowrap;position:sticky;top:0}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
tr:last-child td{border-bottom:0}
tr.click{cursor:pointer} tr.click:hover{background:#F7FAFE}
.pill{display:inline-block;padding:2px 9px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap}
.pill.ok{background:var(--ok-bg);color:var(--ok)} .pill.no{background:var(--bad-bg);color:var(--bad)} .pill.na{background:#EEF2F7;color:var(--muted)}
.rank{font-weight:800;color:var(--navy)}
.sub{display:block;color:var(--muted);font-size:12.5px}
.pager{display:flex;justify-content:space-between;align-items:center;margin:10px 0 30px;gap:10px}
.empty{padding:26px;text-align:center;color:var(--muted)}
.modal{position:fixed;inset:0;z-index:30;background:rgba(8,25,55,.55);display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow:auto}
.modal .card{margin:20px 0;width:100%;max-width:720px}
.modal table{min-width:0}
.x{float:right;border:0;background:#EEF2F7;border-radius:8px;padding:6px 12px;font-weight:700}
@media (max-width:600px){.top b{display:none}.logo{height:30px}}
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <img class="logo" src="data:image/png;base64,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" alt="The Excelist">
  <div><b>FinPlay - Admin</b> <button class="btn ghost" id="b-logout" hidden style="margin-left:10px;padding:6px 12px">Log out</button></div>
</div></header>

<main class="wrap">
  <section class="card login" id="s-login">
    <h1>Administrator login</h1>
    <p class="muted small">Enter the admin password to see who has played.</p>
    <form id="f-login">
      <input class="field" id="pw" type="password" placeholder="Admin password" autocomplete="current-password" style="width:100%">
      <button class="btn" style="width:100%;margin-top:12px" id="b-login">Log in</button>
    </form>
    <div class="msg" id="m-login" hidden role="alert"></div>
  </section>

  <section id="s-app" hidden>
    <div class="ahero"><div><p>FinPlay admin</p><h1>Games dashboard</h1></div><span id="today"></span></div>
    <div class="tiles" id="tiles"></div>
    <div class="tabs" role="tablist">
      <button data-tab="leaderboard" class="on">Leaderboard</button>
      <button data-tab="attempts">All games</button>
      <button data-tab="players">Distributors onboarded</button>
    </div>
    <div class="tools">
      <label id="game-l">Game
        <select class="field" id="game"><option value="">All games</option><option value="crossword">Crossword</option><option value="wordsearch">Word Search</option><option value="scramble">Word Scramble</option><option value="spot">Spot the Violation</option></select>
      </label>
      <label>Period
        <select class="field" id="period"><option value="all">All time</option><option value="day">One day</option></select>
      </label>
      <input class="field" type="date" id="date" hidden>
      <select class="field" id="status" hidden><option value="">All games</option><option value="submitted">Submitted</option><option value="open">Not submitted</option></select>
      <input class="field grow" id="q" type="search" placeholder="Search name, ARN or city">
      <label><input type="checkbox" id="auto"> Auto-refresh (30s)</label>
      <button class="btn ghost" id="b-refresh">Refresh</button>
      <button class="btn" id="b-csv">Download Excel (CSV)</button>
    </div>
    <div class="tablebox"><table id="table"></table><div class="empty" id="empty" hidden>Nothing to show for this selection yet.</div></div>
    <div class="pager"><button class="btn ghost" id="b-prev">Previous</button><span class="muted small" id="pageinfo"></span><button class="btn ghost" id="b-next">Next</button></div>
  </section>
</main>

<div class="modal" id="modal" hidden><div class="card"><button class="x" id="b-close">Close</button><div id="detail"></div></div></div>

<script>
(function(){
'use strict';
var API = (window.FX_API_BASE || '').replace(/\\/+$/, '');
var $ = function(id){ return document.getElementById(id); };
var token = null, tab = 'leaderboard', page = 1, SIZE = 50, autoTimer = null, lastCount = 0;
try{ token = sessionStorage.getItem('fx_admin'); }catch(e){}

function api(path, opts){
  opts = opts || {};
  opts.headers = Object.assign({'authorization':'Bearer ' + (token || '')}, opts.body ? {'content-type':'application/json'} : {});
  return fetch(API + '/api/admin/' + path, opts).then(function(res){
    if(res.status === 401 && path !== 'login'){ logout(); throw new Error('login'); }
    return opts.raw ? res : res.json();
  });
}
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function mmss(sec){ if(sec == null) return '-'; var m = Math.floor(sec/60), s = sec%60; return (m<10?'0':'')+m+':'+(s<10?'0':'')+s; }
function ist(iso){ if(!iso) return '-'; var d = new Date(Date.parse(iso) + 19800000).toISOString(); return d.slice(8,10)+'-'+d.slice(5,7)+'-'+d.slice(0,4)+' '+d.slice(11,16); }
function todayIst(){ return new Date(Date.now() + 19800000).toISOString().slice(0,10); }
var GAMES = {crossword:['Crossword', 20], wordsearch:['Word Search', 15], scramble:['Word Scramble', 10], spot:['Spot the Violation', 8]};
function gname(g){ return (GAMES[g] || GAMES.crossword)[0]; }
// "All games" on the leaderboard means the overall leaderboard across both games
function syncGame(){ $('game-l').hidden = tab === 'players'; }
function medal(n){ return '<span class="medal' + (n <= 3 ? ' m' + n : '') + '">' + n + '</span>'; }
function sc(v, of){ return v == null ? '<span class="muted">-</span>' : '<span class="sc' + (v === of ? ' full' : '') + '">' + v + '/' + of + '</span>'; }
function contact(r){ return esc(r.mobile || '-') + '<span class="sub">' + esc(r.email || '') + '</span>'; }
function who(r){ return '<b>' + esc(r.name || '-') + '</b>' + (r.source === 'manual' ? ' <span class="pill no">Not verified with AMFI</span>' : '') + '<span class="sub">ARN-' + esc(r.arn) + (r.city ? ' &middot; ' + esc(r.city) : '') + '</span>'; }

function logout(){ token = null; try{ sessionStorage.removeItem('fx_admin'); }catch(e){} clearInterval(autoTimer); $('auto').checked = false; $('s-app').hidden = true; $('b-logout').hidden = true; $('s-login').hidden = false; }
$('b-logout').onclick = logout;
$('f-login').onsubmit = function(ev){
  ev.preventDefault(); $('b-login').disabled = true; $('m-login').hidden = true;
  fetch(API + '/api/admin/login', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({password:$('pw').value})})
    .then(function(r){ return r.json(); }).then(function(res){
      $('b-login').disabled = false;
      if(!res.ok){ $('m-login').hidden = false; $('m-login').textContent = res.message || 'Login failed.'; return; }
      token = res.token; try{ sessionStorage.setItem('fx_admin', token); }catch(e){} $('pw').value = ''; enter();
    }).catch(function(){ $('b-login').disabled = false; $('m-login').hidden = false; $('m-login').textContent = 'No connection. Try again.'; });
};
function enter(){ $('s-login').hidden = true; $('s-app').hidden = false; $('b-logout').hidden = false; $('date').value = todayIst(); var d = todayIst().split('-'); $('today').textContent = 'Today: ' + d[2] + '-' + d[1] + '-' + d[0] + ' (IST)'; syncGame(); refresh(); }

function query(extra){
  var p = [];
  if($('period').value === 'day' && $('date').value) p.push('date=' + encodeURIComponent($('date').value));
  if($('q').value.trim()) p.push('q=' + encodeURIComponent($('q').value.trim()));
  if(tab === 'attempts' && $('status').value) p.push('status=' + $('status').value);
  if(tab !== 'players' && $('game').value) p.push('game=' + $('game').value);
  return tab + '?' + p.concat(extra || []).join('&');
}
function refresh(){ overview(); loadTable(); }
function overview(){
  api('overview').then(function(o){
    if(!o.ok) return;
    var keys = Object.keys(GAMES), zero = {started:0, submitted:0, avg_score:null, perfect:0};
    var avg = function(x){ return x.avg_score == null ? '-' : x.avg_score; };
    var startedToday = 0, startedAll = 0, submittedAll = 0;
    keys.forEach(function(k){ startedToday += (o.day[k] || zero).started; startedAll += (o.total[k] || zero).started; submittedAll += (o.total[k] || zero).submitted; });
    var t = [['Playing today', o.players, startedToday + ' games started']];
    keys.forEach(function(k){ var d = o.day[k] || zero; t.push([GAMES[k][0] + ' today', d.submitted, 'submitted, average ' + avg(d) + ' of ' + GAMES[k][1] + ', ' + d.perfect + ' perfect']); });
    t.push(['Distributors onboarded', o.all.registered, o.all.played + ' have submitted a game']);
    t.push(['Games in total', startedAll, submittedAll + ' submitted: ' + keys.map(function(k){ return (o.total[k] || zero).submitted + ' ' + GAMES[k][0]; }).join(', ')]);
    t.push(['Rewarded', o.all.rewarded, 'marked by admin']);
    $('tiles').innerHTML = t.map(function(x){ return '<div class="tile"><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></div>'; }).join('');
  }).catch(function(){});
}
function loadTable(){
  api(query(['page=' + page, 'size=' + SIZE])).then(function(res){
    if(!res.ok) return;
    var rows = res.rows, h = '';
    lastCount = rows.length;
    if(tab === 'leaderboard' && !res.game){
      // overall: the four games side by side, ranked on the total of the best scores
      var cell = function(v, t, of){ return '<td class="num">' + sc(v, of) + (v == null ? '' : '<span class="sub">' + mmss(t) + '</span>') + '</td>'; };
      h = '<tr><th>Rank</th><th>Distributor</th><th>Contact</th><th class="num">Crossword</th><th class="num">Word Search</th><th class="num">Word Scramble</th><th class="num">Spot the Violation</th><th class="num">Total</th><th class="num">Total time</th><th class="num">Games</th><th>Reward</th></tr>' +
        rows.map(function(r){ return '<tr><td>' + medal(r.rank) + '</td><td>' + who(r) + '</td><td>' + contact(r) + '</td>' + cell(r.cw, r.cw_time, 20) + cell(r.ws, r.ws_time, 15) + cell(r.sc, r.sc_time, 10) + cell(r.sp, r.sp_time, 8) + '<td class="num"><span class="sc tot">' + r.correct + '/' + res.total + '</span></td><td class="num">' + mmss(r.time_sec) + '</td><td class="num">' + r.plays + '</td><td><label style="white-space:nowrap"><input type="checkbox" data-reward="' + esc(r.arn) + '"' + (r.rewarded ? ' checked' : '') + '> Rewarded</label></td></tr>'; }).join('');
    } else if(tab === 'leaderboard'){
      h = '<tr><th>Rank</th><th>Distributor</th><th>Contact</th><th class="num">' + gname(res.game) + ' best</th><th class="num">Time</th><th class="num">Games</th><th>Achieved (IST)</th><th>Reward</th></tr>' +
        rows.map(function(r){ return '<tr><td>' + medal(r.rank) + '</td><td>' + who(r) + '</td><td>' + contact(r) + '</td><td class="num">' + sc(r.correct, res.total) + '</td><td class="num">' + mmss(r.time_sec) + '</td><td class="num">' + r.plays + '</td><td>' + ist(r.at) + '</td><td><label style="white-space:nowrap"><input type="checkbox" data-reward="' + esc(r.arn) + '"' + (r.rewarded ? ' checked' : '') + '> Rewarded</label></td></tr>'; }).join('');
    } else if(tab === 'attempts'){
      h = '<tr><th>Distributor</th><th>Game</th><th>Started (IST)</th><th>Status</th><th class="num">Score</th><th class="num">Squares filled</th><th class="num">Squares correct</th><th class="num">Time</th></tr>' +
        rows.map(function(r){ var s = r.status === 'submitted'; return '<tr class="click" data-attempt="' + r.id + '"><td>' + who(r) + '</td><td>' + gname(r.game) + '</td><td>' + ist(r.started_at) + '</td><td>' + (s ? '<span class="pill ok">Submitted</span>' : '<span class="pill na">Not submitted</span>') + '</td><td class="num">' + (s ? '<b>' + r.correct_words + '</b> / ' + r.total_words : '-') + '</td><td class="num">' + (s && r.total_cells ? r.filled_cells + ' / ' + r.total_cells : '-') + '</td><td class="num">' + (s && r.total_cells ? r.correct_cells + ' / ' + r.total_cells : '-') + '</td><td class="num">' + (s ? mmss(r.time_sec) : '-') + '</td></tr>'; }).join('');
    } else {
      h = '<tr><th>Distributor</th><th>Contact</th><th>ARN valid till</th><th>Last game (IST)</th><th class="num">Started</th><th class="num">Submitted</th><th class="num">Crossword best</th><th class="num">Word Search best</th><th class="num">Word Scramble best</th><th class="num">Spot the Violation best</th></tr>' +
        rows.map(function(r){ return '<tr><td>' + who(r) + '</td><td>' + contact(r) + '</td><td>' + esc((r.valid_till || '-').slice(0,10)) + '</td><td>' + ist(r.last_login) + '</td><td class="num">' + r.logins + '</td><td class="num">' + (r.plays + r.ws_plays + (r.sc_plays || 0) + (r.sp_plays || 0)) + '</td><td class="num">' + (r.plays ? r.best_correct + ' / 20 in ' + mmss(r.best_time) : '-') + '</td><td class="num">' + (r.ws_plays ? r.ws_best + ' / 15 in ' + mmss(r.ws_time) : '-') + '</td><td class="num">' + (r.sc_plays ? r.sc_best + ' / 10' : '-') + '</td><td class="num">' + (r.sp_plays ? r.sp_best + ' / 8' : '-') + '</td></tr>'; }).join('');
    }
    $('table').innerHTML = h; $('table').hidden = !rows.length; $('empty').hidden = !!rows.length;
    $('pageinfo').textContent = 'Page ' + page + (rows.length ? ' - showing ' + rows.length + ' rows' : '');
    $('b-prev').disabled = page <= 1; $('b-next').disabled = rows.length < SIZE;
  }).catch(function(){});
}
document.querySelector('.tabs').onclick = function(ev){
  var b = ev.target.closest('button'); if(!b) return;
  tab = b.dataset.tab; page = 1;
  [].forEach.call(this.children, function(x){ x.classList.toggle('on', x === b); });
  $('status').hidden = tab !== 'attempts';
  syncGame(); loadTable();
};
function changed(){ page = 1; loadTable(); }
$('period').onchange = function(){ $('date').hidden = this.value !== 'day'; changed(); };
$('date').onchange = changed; $('status').onchange = changed; $('game').onchange = changed;
var qt; $('q').oninput = function(){ clearTimeout(qt); qt = setTimeout(changed, 350); };
$('b-refresh').onclick = refresh;
$('b-prev').onclick = function(){ if(page > 1){ page--; loadTable(); } };
$('b-next').onclick = function(){ if(lastCount >= SIZE){ page++; loadTable(); } };
$('auto').onchange = function(){ clearInterval(autoTimer); if(this.checked) autoTimer = setInterval(refresh, 30000); };
$('b-csv').onclick = function(){
  api(query(['format=csv', 'size=20000']), {raw:true}).then(function(res){ return res.blob(); }).then(function(blob){
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'finplay-' + (tab !== 'players' && $('game').value ? $('game').value + '-' : 'games-') + tab + ($('period').value === 'day' ? '-' + $('date').value : '-all') + '.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  }).catch(function(){});
};
$('table').onchange = function(ev){
  var box = ev.target.closest('[data-reward]'); if(!box) return;
  api('reward', {method:'POST', body:JSON.stringify({arn:box.dataset.reward, rewarded:box.checked})}).then(overview).catch(function(){ box.checked = !box.checked; });
};
$('table').onclick = function(ev){
  var tr = ev.target.closest('[data-attempt]'); if(!tr) return;
  api('attempt?id=' + tr.dataset.attempt).then(function(a){
    if(!a.ok) return;
    var s = a.status === 'submitted';
    var g = a.game, cw = g === 'crossword', spot = g === 'spot';
    var unit = g === 'wordsearch' ? 'words found' : spot ? 'right answers' : g === 'scramble' ? 'words solved' : 'words correct';
    var good = g === 'wordsearch' ? 'Found' : g === 'scramble' ? 'Solved' : spot ? 'Right' : 'Correct', bad = g === 'wordsearch' ? 'Missed' : g === 'scramble' ? 'Not solved' : 'Wrong';
    var c2 = spot ? 'Post' : 'Clue', c3 = spot ? 'Right answer' : 'Correct answer', c4 = g === 'wordsearch' ? 'Found by distributor' : spot ? 'Chosen by distributor' : g === 'scramble' ? 'Built by distributor' : 'Typed by distributor';
    $('detail').innerHTML = '<h2>' + esc(a.name) + ' <span class="muted">ARN-' + esc(a.arn) + ' &middot; ' + gname(g) + '</span></h2>' +
      '<p class="muted small">Started ' + ist(a.started_at) + (s ? ' &middot; submitted ' + ist(a.submitted_at) + ' &middot; time ' + mmss(a.time_sec) + ' &middot; <b>' + a.correctWords + ' of ' + a.totalWords + '</b> ' + unit : ' &middot; not submitted') + '</p>' +
      '<div class="tablebox"><table><tr><th>No.</th><th>' + c2 + '</th><th>' + c3 + '</th><th>' + c4 + '</th><th></th></tr>' +
      a.entries.map(function(e){ return '<tr><td><b>' + e.n + (cw ? (e.d === 'A' ? ' Across' : ' Down') : '') + '</b></td><td>' + esc(e.clue) + (spot && e.ref ? '<span class="sub">' + esc(e.ref) + '</span>' : '') + '</td><td><b>' + esc(e.answer) + '</b></td><td>' + (s ? esc(e.typed || '-') : '-') + '</td><td>' + (s ? (e.ok ? '<span class="pill ok">' + good + '</span>' : '<span class="pill no">' + bad + '</span>') : '') + '</td></tr>'; }).join('') + '</table></div>';
    $('modal').hidden = false;
  }).catch(function(){});
};
$('b-close').onclick = function(){ $('modal').hidden = true; };

$('modal').onclick = function(ev){ if(ev.target === this) this.hidden = true; };

if(token) enter();
})();
<\/script>
</body>
</html>
`;

// src/worker.js
var GAMES = {
  crossword: { name: "Crossword", total: 20 },
  wordsearch: { name: "Word Search", total: 15 },
  scramble: { name: "Word Scramble", total: 10 },
  spot: { name: "Spot the Violation", total: 8 }
};
var gameOf = (g) => GAMES[g] ? g : "crossword";
var AMFI_URL = "https://www.amfiindia.com/api/distributor-agent?strOpt=ALL&search=";
var AMFI_PAGE = "&page=1&pageSize=10";
var CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
  "access-control-max-age": "86400"
};
var json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
var html = (body) => new Response(body, {
  headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" }
});
var ICON_PATHS = ["/favicon.ico", "/favicon.png", "/apple-touch-icon.png", "/apple-touch-icon-precomposed.png"];
var icon = () => new Response(Uint8Array.from(atob(ICON_PNG), (c) => c.charCodeAt(0)), {
  headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" }
});
var fail = (code, message, status = 400) => json({ ok: false, code, message }, status);
var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
var flag = (env, name, dflt) => String(env[name] ?? dflt) === "1";
var cleanArn = (v) => String(v ?? "").replace(/\D/g, "").replace(/^0+/, "").slice(0, 9);
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
      if (request.method === "GET" && path === "/") return html(PLAYER_HTML);
      if (request.method === "GET" && path === "/admin") return html(ADMIN_HTML);
      if (request.method === "GET" && ICON_PATHS.includes(path)) return icon();
      if (request.method === "GET" && path === "/.well-known/assetlinks.json") return new Response(ASSET_LINKS, { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
      if (!path.startsWith("/api/")) return new Response("Not found", { status: 404 });
      if (!env.DB) {
        if (path.startsWith("/api/admin/")) return fail("SETUP", NO_STORE, 500);
        if (request.method !== "POST") return fail("METHOD", "Use POST.", 405);
        return await playOnlyApi(env, path, await request.json().catch(() => ({})));
      }
      if (!(env.SECRET || env.ADMIN_PASSWORD || env.TURSO_AUTH_TOKEN)) return fail("SETUP", "FinPlay setup is not finished: add the SECRET setting (see README).", 500);
      if (path.startsWith("/api/admin/")) return await adminApi(request, env, url, path.slice(11));
      if (request.method !== "POST") return fail("METHOD", "Use POST.", 405);
      const body = await request.json().catch(() => ({}));
      if (path === "/api/lookup") return await apiLookup(env, body);
      if (path === "/api/manual") return await apiManual(env, body);
      if (path === "/api/start") return await apiStart(env, body);
      if (path === "/api/history") return await apiHistory(env, body);
      if (path === "/api/review") return await apiReview(env, body);
      if (path === "/api/submit") return await apiSubmit(env, body);
      if (path === "/api/spot") return await apiSpot(env, body);
      return fail("NOT_FOUND", "Unknown request.", 404);
    } catch (err) {
      console.error(err && err.stack || err);
      return fail("SERVER", "Something went wrong. Please try again.", 500);
    }
  }
};
async function hmac(env, text) {
  const secret = env.SECRET || env.ADMIN_PASSWORD || env.TURSO_AUTH_TOKEN || "finplay-play-only";
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
var attemptToken = async (env, id, arn) => (await hmac(env, `attempt.${id}.${arn}`)).slice(0, 32);
async function sessionToken(env, arn) {
  const exp = Date.now() + 24 * 3600 * 1e3;
  return `${exp}.${(await hmac(env, `session.${arn}.${exp}`)).slice(0, 32)}`;
}
async function hasSession(env, arn, token) {
  const [exp, sig] = String(token || "").split(".");
  if (!arn || !exp || !sig || !(Number(exp) > Date.now())) return false;
  return sig === (await hmac(env, `session.${arn}.${exp}`)).slice(0, 32);
}
var sameEmail = (a, b) => !!a && String(a).trim().toLowerCase() === String(b || "").trim().toLowerCase();
var validEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
async function gamesOf(env, arn) {
  const r = await env.DB.prepare(
    `SELECT id, game, started_at, status, correct_words, total_words, time_sec FROM attempts WHERE arn = ? ORDER BY id DESC LIMIT 1000`
  ).bind(arn).all();
  return (r.results || []).map((a) => ({
    id: a.id,
    game: a.game,
    at: a.started_at,
    submitted: a.status === "submitted",
    correct: a.correct_words,
    total: a.total_words,
    timeSec: a.time_sec
  }));
}
async function loginBody(env, row) {
  return { ok: true, d: publicProfile(env, row), session: await sessionToken(env, row.arn), games: await gamesOf(env, row.arn) };
}
function maskMobile(m) {
  m = String(m || "").replace(/\D/g, "");
  return m.length >= 6 ? "X".repeat(m.length - 4) + m.slice(-4) : m ? "XXXX" : "";
}
function maskEmail(e) {
  e = String(e || "").trim();
  const at = e.indexOf("@");
  if (at < 1) return e ? "***" : "";
  return e.slice(0, Math.min(2, at)) + "***" + e.slice(at);
}
function publicProfile(env, row) {
  const mask = flag(env, "MASK_CONTACT", "1");
  const till = row.valid_till ? row.valid_till.slice(0, 10) : "";
  return {
    arn: row.arn,
    name: row.name || "",
    city: row.city || "",
    mobile: mask ? maskMobile(row.mobile) : row.mobile || "",
    email: mask ? maskEmail(row.email) : row.email || "",
    validTill: till,
    expired: !!till && till < nowIso().slice(0, 10),
    verified: row.source === "amfi",
    plays: row.plays || 0,
    bestCorrect: row.best_correct || 0,
    bestTime: row.best_time,
    wsPlays: row.ws_plays || 0,
    wsBest: row.ws_best || 0,
    wsTime: row.ws_time
  };
}
async function amfiSearch(text) {
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6e3);
    try {
      const res = await fetch(AMFI_URL + encodeURIComponent(text) + AMFI_PAGE, {
        signal: ctl.signal,
        headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (FinPlay; The Excelist)" }
      });
      if (res.status === 429 && attempt === 0) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      if (!res.ok) throw new Error("AMFI HTTP " + res.status);
      const data = await res.json();
      if (!data || !Array.isArray(data.data)) throw new Error("AMFI unexpected reply");
      return data.data;
    } finally {
      clearTimeout(timer);
    }
  }
}
async function amfiLookup(digits) {
  const spellings = digits.length >= 4 ? [digits] : digits.length >= 2 ? [digits, digits.padStart(4, "0")] : [digits.padStart(4, "0")];
  let problem = null;
  for (const text of spellings) {
    try {
      const list = await amfiSearch(text);
      const hit = list.find((r) => cleanArn(r.ARN) === digits);
      if (hit) return hit;
    } catch (err) {
      problem = err;
    }
  }
  if (problem) throw problem;
  return null;
}
function amfiRow(digits, rec) {
  return {
    arn: digits,
    source: "amfi",
    name: String(rec.ARNHolderName || "").replace(/\s+/g, " ").trim(),
    email: String(rec.Email || "").trim(),
    mobile: String(rec.TelephoneNumber_O || "").trim(),
    mobile_alt: String(rec.TelephoneNumber_R || "").trim(),
    city: String(rec.City || "").trim(),
    pin: String(rec.Pin || "").trim(),
    address: String(rec.Address || "").replace(/["\s]+/g, " ").trim(),
    valid_from: rec.ARNValidFrom || null,
    valid_till: rec.ARNValidTill || null,
    kyd: String(rec.KYDCompliant || "").trim()
  };
}
async function resolveDistributor(env, digits, force) {
  const row = await env.DB.prepare("SELECT * FROM distributors WHERE arn = ?").bind(digits).first();
  const cacheDays = parseInt(env.AMFI_CACHE_DAYS || "30", 10);
  if (!force && row && row.source === "amfi" && row.fetched_at && Date.now() - Date.parse(row.fetched_at) < cacheDays * 864e5) return { row };
  let rec, down = false;
  try {
    rec = await amfiLookup(digits);
  } catch (e) {
    down = true;
    console.error("AMFI lookup failed:", e && e.message);
  }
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
    return { row: await env.DB.prepare("SELECT * FROM distributors WHERE arn = ?").bind(digits).first() };
  }
  if (row) return { row };
  return { code: down ? "AMFI_DOWN" : "NOT_FOUND" };
}
async function apiLookup(env, body) {
  const digits = cleanArn(body.arn);
  const email = String(body.email || "").trim().slice(0, 120);
  if (!digits) return fail("BAD_ARN", "Please enter your ARN number (digits only).");
  if (!validEmail(email)) return fail("BAD_EMAIL", "Please enter the email ID registered with your ARN.");
  let r = await resolveDistributor(env, digits);
  if (r.code === "NOT_FOUND") return fail("NOT_FOUND", `ARN-${digits} was not found in AMFI records. Please check the number.`, 404);
  if (r.code === "AMFI_DOWN") {
    return json({
      ok: false,
      code: "AMFI_DOWN",
      manual: flag(env, "ALLOW_MANUAL", "0"),
      message: "AMFI records could not be reached right now. Please try again in a minute."
    }, 503);
  }
  if (!sameEmail(r.row.email, email) && r.row.source === "amfi" && Date.now() - Date.parse(r.row.fetched_at || 0) > 6e5) {
    const again = await resolveDistributor(env, digits, true);
    if (again.row) r = again;
  }
  if (!String(r.row.email || "").trim()) {
    return fail("NO_EMAIL", `AMFI records have no email ID for ARN-${digits}, so it cannot be verified. Please contact the organiser.`, 403);
  }
  if (!sameEmail(r.row.email, email)) {
    return fail("EMAIL", `This email ID does not match AMFI records for ARN-${digits}. Please enter the email ID registered with your ARN.`, 403);
  }
  return json(await loginBody(env, r.row));
}
async function apiManual(env, body) {
  if (!flag(env, "ALLOW_MANUAL", "0")) return fail("DISABLED", "Manual entry is switched off.", 403);
  const digits = cleanArn(body.arn);
  const name = String(body.name || "").trim().slice(0, 120);
  const mobile = String(body.mobile || "").replace(/\D/g, "").slice(-10);
  const email = String(body.email || "").trim().slice(0, 120);
  if (!digits) return fail("BAD_ARN", "Please enter your ARN number.");
  if (name.length < 3) return fail("BAD_NAME", "Please enter your name as per ARN.");
  if (mobile.length !== 10) return fail("BAD_MOBILE", "Please enter a 10-digit mobile number.");
  if (!validEmail(email)) return fail("BAD_EMAIL", "Please enter a valid email address.");
  const r = await resolveDistributor(env, digits);
  if (r.row) {
    if (!sameEmail(r.row.email, email)) return fail("EMAIL", `This email ID does not match the records for ARN-${digits}.`, 403);
    return json(await loginBody(env, r.row));
  }
  if (r.code === "NOT_FOUND") return fail("NOT_FOUND", `ARN-${digits} was not found in AMFI records.`, 404);
  await env.DB.prepare(
    `INSERT INTO distributors (arn, name, email, mobile, source, fetched_at) VALUES (?, ?, ?, ?, 'manual', ?)
     ON CONFLICT(arn) DO NOTHING`
  ).bind(digits, name, email, mobile, nowIso()).run();
  const row = await env.DB.prepare("SELECT * FROM distributors WHERE arn = ?").bind(digits).first();
  if (!sameEmail(row.email, email)) return fail("EMAIL", `This email ID does not match the records for ARN-${digits}.`, 403);
  return json(await loginBody(env, row));
}
function puzzleForPlayer(layoutStr) {
  const p = finish(WORDS, decode(layoutStr));
  return {
    rows: p.rows,
    cols: p.cols,
    entries: p.entries.map((e) => ({ n: e.n, d: e.d, r: e.r, c: e.c, len: e.len, clue: WORDS[e.w][1] }))
  };
}
async function apiStart(env, body) {
  const digits = cleanArn(body.arn);
  if (!await hasSession(env, digits, body.session)) return fail("LOGIN", "Please log in again with your ARN and email ID.", 401);
  const row = await env.DB.prepare("SELECT arn FROM distributors WHERE arn = ?").bind(digits).first();
  if (!row) return fail("LOGIN", "Please log in again with your ARN and email ID.", 401);
  const game = gameOf(body.game);
  const wordGame = game === "crossword" || game === "wordsearch";
  const recent = wordGame ? await env.DB.prepare(`SELECT layout FROM attempts WHERE arn = ? AND game IN ('crossword', 'wordsearch') ORDER BY id DESC LIMIT 2`).bind(digits).all() : await env.DB.prepare("SELECT layout FROM attempts WHERE arn = ? AND game = ? ORDER BY id DESC LIMIT 2").bind(digits, game).all();
  const avoid = /* @__PURE__ */ new Set();
  for (const a of recent.results || []) {
    if (game === "spot") {
      if (isSP(a.layout)) for (const i of decodeSP(a.layout).items) avoid.add(i);
    } else if (game === "scramble") {
      if (isSC(a.layout)) for (const e of decodeSC(a.layout).entries) avoid.add(e.w);
    } else if (!isSC(a.layout) && !isSP(a.layout)) for (const e of entriesOf(a.layout)) avoid.add(e.w);
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    let layoutStr;
    if (game === "scramble") layoutStr = encodeSC(generateSC(WORDS, avoid));
    else if (game === "spot") layoutStr = encodeSP(generateSP(SPOT, avoid));
    else if (game === "wordsearch") {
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
        env.DB.prepare("UPDATE distributors SET logins = logins + 1, last_login = ?1, first_login = COALESCE(first_login, ?1) WHERE arn = ?2").bind(now, digits)
      ]);
    } catch (err) {
      if (/UNIQUE/i.test(String(err && err.message))) continue;
      throw err;
    }
    const id = res[0].meta.last_row_id;
    const token = await attemptToken(env, id, digits);
    return json({ ok: true, attemptId: id, token, game, puzzle: forPlayer(game, layoutStr, token) });
  }
  return fail("BUSY", "Could not prepare a new puzzle. Please try again.", 503);
}
function forPlayer(game, layoutStr, token) {
  return game === "scramble" ? scForPlayer(WORDS, layoutStr, token) : game === "spot" ? spForPlayer(SPOT, layoutStr) : game === "wordsearch" ? wordSearchForPlayer(layoutStr, token) : puzzleForPlayer(layoutStr);
}
function scoreOf(game, layoutStr, answers) {
  return game === "scramble" ? scoreSC(WORDS, layoutStr, answers) : game === "spot" ? scoreSP(SPOT, layoutStr, answers) : game === "wordsearch" ? scoreWS(layoutStr, answers) : score(layoutStr, answers);
}
function cleanAnswers(game, body) {
  if (game === "scramble") return (Array.isArray(body.answers) ? body.answers : []).slice(0, 12).map((x) => String(x == null ? "" : x).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 20));
  if (game === "spot") return (Array.isArray(body.answers) ? body.answers : []).slice(0, SP_COUNT).map(spClean);
  if (game === "wordsearch") return (Array.isArray(body.found) ? body.found : []).slice(0, 80).map((f) => ({ r: Number(f && f.r) | 0, c: Number(f && f.c) | 0, d: f && f.d === "D" ? "D" : "A", len: Number(f && f.len) | 0 }));
  return Array.isArray(body.fills) ? body.fills.slice(0, 40).map((x) => String(x).slice(0, 40)) : [];
}
async function apiSpot(env, body) {
  const id = parseInt(body.attemptId, 10), i = Number(body.i) | 0, ans = spClean(body.a);
  const a = id ? await env.DB.prepare("SELECT * FROM attempts WHERE id = ?").bind(id).first() : null;
  if (!a || a.game !== "spot" || body.token !== await attemptToken(env, a.id, a.arn)) return fail("BAD", "This game could not be verified. Please start a new one.", 403);
  const items = decodeSP(a.layout).items;
  if (i < 0 || i >= items.length || !ans) return fail("BAD", "That answer could not be read. Please try again.");
  const saved = JSON.parse(a.answers || "[]");
  while (saved.length < items.length) saved.push(null);
  if (!saved[i] && a.status === "open") {
    saved[i] = ans;
    await env.DB.prepare(`UPDATE attempts SET answers = ? WHERE id = ? AND status = 'open'`).bind(JSON.stringify(saved), id).run();
  }
  if (!saved[i]) return fail("BAD", "This game is already finished.", 409);
  return json({ ok: true, i, right: spRight(SPOT, items[i], saved[i]), yours: saved[i], reveal: spReveal(SPOT, items[i]) });
}
var entriesOf = (layout) => (String(layout).includes("|") ? decodeWS(layout) : decode(layout)).entries;
function wordSearchForPlayer(layoutStr, token) {
  const p = decodeWS(layoutStr);
  return {
    rows: WS_SIZE,
    cols: WS_SIZE,
    grid: p.grid,
    clues: p.entries.map((e, i) => ({
      n: i + 1,
      clue: WORDS[e.w][1],
      len: WORDS[e.w][0].length,
      mark: wsMark(token, e.r, e.c, e.d, WORDS[e.w][0].length)
    }))
  };
}
function scoreWS(layoutStr, found) {
  const p = decodeWS(layoutStr);
  const list = Array.isArray(found) ? found : [];
  const entries = p.entries.map((e, i) => {
    const word = WORDS[e.w][0];
    const ok = list.some((f) => f && f.r === e.r && f.c === e.c && f.d === e.d && f.len === word.length);
    return { n: i + 1, d: e.d, r: e.r, c: e.c, len: word.length, ok, answer: word, clue: WORDS[e.w][1], typed: ok ? word : "" };
  });
  return {
    entries,
    grid: p.grid,
    correctWords: entries.filter((e) => e.ok).length,
    totalWords: entries.length,
    correctCells: null,
    filledCells: null,
    totalCells: null
  };
}
function score(layoutStr, fills) {
  const p = finish(WORDS, decode(layoutStr));
  const sol = letterGrid(WORDS, p);
  const got = (r, c) => {
    const ch = String(fills && fills[r] || "").charAt(c).toUpperCase();
    return ch >= "A" && ch <= "Z" ? ch : "";
  };
  let totalCells = 0, filledCells = 0, correctCells = 0;
  const marks = [];
  for (let r = 0; r < p.rows; r++) {
    let line = "";
    for (let c = 0; c < p.cols; c++) {
      if (!sol[r][c]) {
        line += ".";
        continue;
      }
      totalCells++;
      const g = got(r, c);
      if (g) filledCells++;
      if (g === sol[r][c]) {
        correctCells++;
        line += "1";
      } else line += "0";
    }
    marks.push(line);
  }
  const entries = p.entries.map((e) => {
    const word = WORDS[e.w][0];
    let typed = "";
    for (let i = 0; i < word.length; i++) typed += got(e.r + (e.d === "D" ? i : 0), e.c + (e.d === "A" ? i : 0)) || "-";
    return { n: e.n, d: e.d, ok: typed === word, typed, answer: word, clue: WORDS[e.w][1] };
  });
  return {
    rows: p.rows,
    cols: p.cols,
    totalCells,
    filledCells,
    correctCells,
    marks,
    entries,
    correctWords: entries.filter((e) => e.ok).length,
    totalWords: entries.length
  };
}
async function apiSubmit(env, body) {
  const id = parseInt(body.attemptId, 10);
  if (!id) return fail("BAD", "Missing attempt.");
  const a = await env.DB.prepare("SELECT * FROM attempts WHERE id = ?").bind(id).first();
  if (!a || body.token !== await attemptToken(env, a.id, a.arn)) return fail("BAD", "This crossword could not be verified. Please start a new one.", 403);
  const ws = a.game === "wordsearch", old = ws || a.game === "crossword";
  let fills, timeSec, submittedAt;
  if (a.status === "open") {
    fills = a.game === "spot" ? JSON.parse(a.answers || "[]") : cleanAnswers(a.game, body);
    submittedAt = nowIso();
    timeSec = Math.max(1, Math.round((Date.parse(submittedAt) - Date.parse(a.started_at)) / 1e3));
  } else {
    fills = JSON.parse(a.answers || "[]");
    timeSec = a.time_sec;
    submittedAt = a.submitted_at;
  }
  const s = scoreOf(a.game, a.layout, fills);
  if (a.status === "open" && !old) {
    await env.DB.prepare(
      `UPDATE attempts SET status='submitted', submitted_at=?, time_sec=?, correct_words=?, total_words=?, answers=? WHERE id=? AND status='open'`
    ).bind(submittedAt, timeSec, s.correctWords, s.totalWords, JSON.stringify(fills), id).run();
  } else if (a.status === "open") {
    const k = ws ? { plays: "ws_plays", best: "ws_best", time: "ws_time", at: "ws_at" } : { plays: "plays", best: "best_correct", time: "best_time", at: "best_at" };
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
      ).bind(s.correctWords, timeSec, submittedAt, a.arn)
    ]);
  }
  return json(await resultBody(env, a, timeSec, s));
}
async function resultBody(env, a, timeSec, s) {
  const d = env.DB ? await env.DB.prepare("SELECT plays, best_correct, best_time, ws_plays, ws_best, ws_time FROM distributors WHERE arn = ?").bind(a.arn).first() || {} : {};
  const reveal = flag(env, "REVEAL_ANSWERS", "1");
  if (a.game === "scramble" || a.game === "spot") {
    const b = env.DB ? await env.DB.prepare(
      `SELECT correct_words, time_sec, COUNT(*) OVER () AS plays FROM attempts WHERE arn = ? AND game = ? AND status = 'submitted'
       ORDER BY correct_words DESC, time_sec ASC LIMIT 1`
    ).bind(a.arn, a.game).first() : null;
    return {
      ok: true,
      game: a.game,
      timeSec,
      correctWords: s.correctWords,
      totalWords: s.totalWords,
      entries: a.game === "spot" ? s.entries.map((e) => ({ n: e.n, ok: e.ok, clue: e.clue, answer: e.answer, typed: e.typed, ref: e.ref, why: e.why })) : s.entries.map((e) => ({ n: e.n, ok: e.ok, clue: e.clue, len: e.len, typed: e.ok ? void 0 : e.typed, answer: reveal || e.ok ? e.answer : void 0 })),
      plays: b && b.plays || 1,
      bestCorrect: b ? b.correct_words : s.correctWords,
      bestTime: b ? b.time_sec : timeSec
    };
  }
  if (a.game === "wordsearch") {
    return {
      ok: true,
      game: "wordsearch",
      timeSec,
      correctWords: s.correctWords,
      totalWords: s.totalWords,
      entries: s.entries.map((e) => reveal || e.ok ? { n: e.n, ok: e.ok, clue: e.clue, len: e.len, answer: e.answer, r: e.r, c: e.c, d: e.d } : { n: e.n, ok: e.ok, clue: e.clue, len: e.len }),
      plays: d.ws_plays || 1,
      bestCorrect: d.ws_best || s.correctWords,
      bestTime: d.ws_time || timeSec
    };
  }
  return {
    ok: true,
    game: "crossword",
    timeSec,
    correctWords: s.correctWords,
    totalWords: s.totalWords,
    correctCells: s.correctCells,
    filledCells: s.filledCells,
    totalCells: s.totalCells,
    marks: s.marks,
    entries: s.entries.map((e) => ({
      n: e.n,
      d: e.d,
      ok: e.ok,
      clue: e.clue,
      typed: e.ok ? void 0 : e.typed,
      answer: reveal || e.ok ? e.answer : void 0
    })),
    plays: d.plays || 1,
    bestCorrect: d.plays ? d.best_correct : s.correctWords,
    bestTime: d.plays ? d.best_time : timeSec
  };
}
var NO_STORE = "FinPlay's own database has not been added yet, so games are not being saved and the admin portal has nothing to show. The AMFI check is working. Organiser: see README, Option A, step 1.";
var b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
var unb64 = (s) => decodeURIComponent(escape(atob(String(s).replace(/-/g, "+").replace(/_/g, "/"))));
async function playOnlyApi(env, path, body) {
  const digits = cleanArn(body.arn);
  const relogin = () => fail("LOGIN", "Please log in again with your ARN and email ID.", 401);
  if (path === "/api/lookup") {
    const email = String(body.email || "").trim().slice(0, 120);
    if (!digits) return fail("BAD_ARN", "Please enter your ARN number (digits only).");
    if (!validEmail(email)) return fail("BAD_EMAIL", "Please enter the email ID registered with your ARN.");
    let rec;
    try {
      rec = await amfiLookup(digits);
    } catch (e) {
      console.error("AMFI lookup failed:", e && e.message);
      return json({ ok: false, code: "AMFI_DOWN", manual: false, message: "AMFI records could not be reached right now. Please try again in a minute." }, 503);
    }
    if (!rec) return fail("NOT_FOUND", `ARN-${digits} was not found in AMFI records. Please check the number.`, 404);
    const row = amfiRow(digits, rec);
    if (!row.email) return fail("NO_EMAIL", `AMFI records have no email ID for ARN-${digits}, so it cannot be verified. Please contact the organiser.`, 403);
    if (!sameEmail(row.email, email)) return fail("EMAIL", `This email ID does not match AMFI records for ARN-${digits}. Please enter the email ID registered with your ARN.`, 403);
    return json({ ok: true, d: publicProfile(env, row), session: await sessionToken(env, digits), games: [], saving: false });
  }
  if (path === "/api/history") {
    if (!await hasSession(env, digits, body.session)) return relogin();
    let row = { arn: digits, source: "amfi" };
    try {
      const rec = await amfiLookup(digits);
      if (rec) row = amfiRow(digits, rec);
    } catch (e) {
    }
    return json({ ok: true, d: publicProfile(env, row), games: [], saving: false });
  }
  if (path === "/api/start") {
    if (!await hasSession(env, digits, body.session)) return relogin();
    const game = gameOf(body.game);
    let layoutStr;
    if (game === "scramble") layoutStr = encodeSC(generateSC(WORDS, null));
    else if (game === "spot") layoutStr = encodeSP(generateSP(SPOT, null));
    else if (game === "wordsearch") {
      const ws = generateWS(WORDS, null, 60);
      if (!ws) return fail("BUSY", "Could not prepare a new puzzle. Please try again.", 503);
      layoutStr = encodeWS(ws);
    } else {
      const fresh = generate(WORDS, null, 8);
      layoutStr = fresh ? encode(fresh) : POOL[Math.floor(Math.random() * POOL.length)];
    }
    const pack = b64(JSON.stringify({ a: digits, g: game, l: layoutStr, t: Date.now() }));
    const token = pack + "." + (await hmac(env, "play." + pack)).slice(0, 32);
    return json({ ok: true, attemptId: 0, token, game, saving: false, puzzle: forPlayer(game, layoutStr, token) });
  }
  if (path === "/api/spot") {
    const [pack, sig] = String(body.token || "").split(".");
    if (!pack || !sig || sig !== (await hmac(env, "play." + pack)).slice(0, 32)) return fail("BAD", "This game could not be verified. Please start a new one.", 403);
    let p;
    try {
      p = JSON.parse(unb64(pack));
    } catch (e) {
      return fail("BAD", "This game could not be verified. Please start a new one.", 403);
    }
    const items = p.g === "spot" ? decodeSP(p.l).items : [], i = Number(body.i) | 0, ans = spClean(body.a);
    if (i < 0 || i >= items.length || !ans) return fail("BAD", "That answer could not be read. Please try again.");
    return json({ ok: true, i, right: spRight(SPOT, items[i], ans), yours: ans, reveal: spReveal(SPOT, items[i]) });
  }
  if (path === "/api/submit") {
    const [pack, sig] = String(body.token || "").split(".");
    if (!pack || !sig || sig !== (await hmac(env, "play." + pack)).slice(0, 32)) return fail("BAD", "This game could not be verified. Please start a new one.", 403);
    let p;
    try {
      p = JSON.parse(unb64(pack));
    } catch (e) {
      return fail("BAD", "This game could not be verified. Please start a new one.", 403);
    }
    const g = gameOf(p.g), answers = cleanAnswers(g, body);
    const timeSec = Math.max(1, Math.round((Date.now() - Number(p.t)) / 1e3));
    const out = await resultBody(env, { arn: p.a, game: g }, timeSec, scoreOf(g, p.l, answers));
    return json({ ...out, saving: false });
  }
  if (path === "/api/review" || path === "/api/manual") return fail("SETUP", NO_STORE, 500);
  return fail("NOT_FOUND", "Unknown request.", 404);
}
async function apiHistory(env, body) {
  const digits = cleanArn(body.arn);
  if (!await hasSession(env, digits, body.session)) return fail("LOGIN", "Please log in again with your ARN and email ID.", 401);
  const row = await env.DB.prepare("SELECT * FROM distributors WHERE arn = ?").bind(digits).first();
  if (!row) return fail("LOGIN", "Please log in again with your ARN and email ID.", 401);
  return json({ ok: true, d: publicProfile(env, row), games: await gamesOf(env, digits) });
}
async function apiReview(env, body) {
  const digits = cleanArn(body.arn);
  if (!await hasSession(env, digits, body.session)) return fail("LOGIN", "Please log in again with your ARN and email ID.", 401);
  const a = await env.DB.prepare("SELECT * FROM attempts WHERE id = ? AND arn = ?").bind(parseInt(body.attemptId, 10) || 0, digits).first();
  if (!a || a.status !== "submitted") return fail("NOT_FOUND", "This game is not available.", 404);
  const fills = JSON.parse(a.answers || "[]");
  if (a.game === "scramble" || a.game === "spot") {
    const out2 = await resultBody(env, a, a.time_sec, scoreOf(a.game, a.layout, fills));
    return json({ ...out2, playedAt: a.started_at });
  }
  if (a.game === "wordsearch") {
    const out2 = await resultBody(env, a, a.time_sec, scoreWS(a.layout, fills));
    return json({ ...out2, puzzle: wordSearchForPlayer(a.layout, ""), playedAt: a.started_at });
  }
  const out = await resultBody(env, a, a.time_sec, score(a.layout, fills));
  return json({ ...out, puzzle: puzzleForPlayer(a.layout), fills, playedAt: a.started_at });
}
async function adminToken(env) {
  const exp = Date.now() + 12 * 3600 * 1e3;
  return `${exp}.${(await hmac(env, "admin." + exp)).slice(0, 40)}`;
}
async function isAdmin(env, request) {
  const t = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const [exp, sig] = t.split(".");
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  return sig === (await hmac(env, "admin." + exp)).slice(0, 40);
}
function istDay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return null;
  const start = Date.parse(date + "T00:00:00+05:30");
  return [new Date(start).toISOString(), new Date(start + 864e5).toISOString()];
}
var todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1e3).toISOString().slice(0, 10);
async function adminApi(request, env, url, action) {
  if (action === "login") {
    if (request.method !== "POST") return fail("METHOD", "Use POST.", 405);
    if (!env.ADMIN_PASSWORD) return fail("SETUP", "Admin password is not set. Add the ADMIN_PASSWORD secret.", 500);
    const body = await request.json().catch(() => ({}));
    const ok = await hmac(env, "pw." + String(body.password || "")) === await hmac(env, "pw." + env.ADMIN_PASSWORD);
    if (!ok) {
      await new Promise((r) => setTimeout(r, 600));
      return fail("LOGIN", "Wrong password.", 401);
    }
    return json({ ok: true, token: await adminToken(env) });
  }
  if (!await isAdmin(env, request)) return fail("LOGIN", "Please log in again.", 401);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
  const like = "%" + q.replace(/[%_]/g, "") + "%";
  const date = url.searchParams.get("date") || "";
  const day = istDay(date);
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const size = Math.min(2e4, Math.max(1, parseInt(url.searchParams.get("size") || "50", 10)));
  const off = (page - 1) * size;
  const csv = url.searchParams.get("format") === "csv";
  const DB = env.DB;
  const gameParam = url.searchParams.get("game") || "";
  const game = GAMES[gameParam] ? gameParam : "";
  const gameName = (g) => (GAMES[g] || GAMES.crossword).name;
  if (action === "overview") {
    const t = istDay(todayIst());
    const perGame = `game, COUNT(*) AS started, COALESCE(SUM(status = 'submitted'), 0) AS submitted,
        ROUND(AVG(CASE WHEN status = 'submitted' THEN correct_words END), 1) AS avg_score,
        COALESCE(SUM(status = 'submitted' AND correct_words = total_words), 0) AS perfect`;
    const [all, total, today, players] = await DB.batch([
      DB.prepare(`SELECT COUNT(*) AS registered, (SELECT COUNT(DISTINCT arn) FROM attempts WHERE status = 'submitted') AS played,
                    COALESCE(SUM(rewarded), 0) AS rewarded, COALESCE(SUM(source = 'manual'), 0) AS manual FROM distributors`),
      DB.prepare(`SELECT ${perGame} FROM attempts GROUP BY game`),
      DB.prepare(`SELECT ${perGame} FROM attempts WHERE started_at >= ? AND started_at < ? GROUP BY game`).bind(t[0], t[1]),
      DB.prepare(`SELECT COUNT(DISTINCT arn) AS players FROM attempts WHERE started_at >= ? AND started_at < ?`).bind(t[0], t[1])
    ]);
    const split = (rows) => {
      const out = {};
      for (const g of Object.keys(GAMES)) out[g] = { started: 0, submitted: 0, avg_score: null, perfect: 0 };
      for (const r of rows || []) if (out[r.game]) out[r.game] = r;
      return out;
    };
    return json({ ok: true, today: todayIst(), all: all.results[0], total: split(total.results), day: split(today.results), players: players.results[0].players });
  }
  if (action === "leaderboard" && !game) {
    const col = (g, k) => `MAX(CASE WHEN game = '${g}' THEN correct_words END) AS ${k}, MAX(CASE WHEN game = '${g}' THEN time_sec END) AS ${k}_time`;
    const best = `SELECT arn, ${col("crossword", "cw")}, ${col("wordsearch", "ws")}, ${col("scramble", "sc")}, ${col("spot", "sp")},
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
    const b = day || ["", "9999"];
    const rows = (await DB.prepare(sql).bind(b[0], b[1], q, like, size, off).all()).results;
    const all = Object.values(GAMES).reduce((n, g) => n + g.total, 0);
    if (csv) return csvOut(
      "overall-leaderboard" + (day ? "-" + date : ""),
      ["Rank", "ARN", "Name", "City", "Mobile", "Email", "Crossword best (of 20)", "Crossword time (sec)", "Word Search best (of 15)", "Word Search time (sec)", "Word Scramble best (of 10)", "Word Scramble time (sec)", "Spot the Violation best (of 8)", "Spot the Violation time (sec)", `Total (of ${all})`, "Total time (sec)", "Games played", "Last best at (IST)", "ARN source", "Rewarded", "Reward note"],
      rows.map((r) => [r.rank, "ARN-" + r.arn, r.name, r.city, r.mobile, r.email, r.cw, r.cw_time, r.ws, r.ws_time, r.sc, r.sc_time, r.sp, r.sp_time, r.correct, r.time_sec, r.plays, ist(r.at), r.source, r.rewarded ? "Yes" : "No", r.reward_note])
    );
    return json({ ok: true, rows, page, size, game: "", total: all });
  }
  if (action === "leaderboard") {
    const lbGame = game;
    const total = GAMES[lbGame].total, fromGames = !!day || lbGame === "scramble" || lbGame === "spot";
    const k = lbGame === "wordsearch" ? { plays: "ws_plays", best: "ws_best", time: "ws_time", at: "ws_at" } : { plays: "plays", best: "best_correct", time: "best_time", at: "best_at" };
    const best = fromGames ? `SELECT arn, correct_words AS correct, time_sec, submitted_at AS at, plays FROM (
           SELECT arn, correct_words, time_sec, submitted_at,
             ROW_NUMBER() OVER (PARTITION BY arn ORDER BY correct_words DESC, time_sec ASC) AS rn,
             COUNT(*) OVER (PARTITION BY arn) AS plays
           FROM attempts WHERE status = 'submitted' AND game = ?7 AND started_at >= ?1 AND started_at < ?2) WHERE rn = 1` : `SELECT arn, ${k.best} AS correct, ${k.time} AS time_sec, ${k.at} AS at, ${k.plays} AS plays FROM distributors WHERE ${k.plays} > 0 AND ?1 = ?1 AND ?2 = ?2 AND ?7 = ?7`;
    const sql = `SELECT * FROM (
        SELECT b.arn, b.correct, b.time_sec, b.at, b.plays, d.name, d.city, d.mobile, d.email, d.source, d.rewarded, d.reward_note,
          ROW_NUMBER() OVER (ORDER BY b.correct DESC, b.time_sec ASC, b.at ASC) AS rank
        FROM (${best}) b JOIN distributors d ON d.arn = b.arn)
      WHERE (?3 = '' OR name LIKE ?4 OR arn LIKE ?4 OR city LIKE ?4) ORDER BY rank LIMIT ?5 OFFSET ?6`;
    const b = day || ["", "9999"];
    const rows = (await DB.prepare(sql).bind(b[0], b[1], q, like, size, off, lbGame).all()).results;
    if (csv) return csvOut(
      lbGame + "-leaderboard" + (day ? "-" + date : ""),
      ["Game", "Rank", "ARN", "Name", "City", "Mobile", "Email", `Best score (of ${total})`, "Time (sec)", "Games played", "Achieved at (IST)", "ARN source", "Rewarded", "Reward note"],
      rows.map((r) => [gameName(lbGame), r.rank, "ARN-" + r.arn, r.name, r.city, r.mobile, r.email, r.correct, r.time_sec, r.plays, ist(r.at), r.source, r.rewarded ? "Yes" : "No", r.reward_note])
    );
    return json({ ok: true, rows, page, size, game: lbGame, total });
  }
  if (action === "attempts") {
    const status = url.searchParams.get("status") || "";
    const b = day || ["", "9999"];
    const rows = (await DB.prepare(
      `SELECT a.id, a.arn, d.name, d.city, d.mobile, d.email, a.started_at, a.submitted_at, a.time_sec, a.correct_words, a.total_words,
         a.correct_cells, a.filled_cells, a.total_cells, a.status, a.game
       FROM attempts a JOIN distributors d ON d.arn = a.arn
       WHERE a.started_at >= ?1 AND a.started_at < ?2 AND (?3 = '' OR a.status = ?3)
         AND (?4 = '' OR d.name LIKE ?5 OR a.arn LIKE ?5 OR d.city LIKE ?5) AND (?8 = '' OR a.game = ?8)
       ORDER BY a.id DESC LIMIT ?6 OFFSET ?7`
    ).bind(b[0], b[1], status, q, like, size, off, game).all()).results;
    if (csv) return csvOut(
      "attempts" + (day ? "-" + date : ""),
      ["Attempt ID", "Game", "ARN", "Name", "City", "Mobile", "Email", "Started (IST)", "Submitted (IST)", "Status", "Correct words", "Total words", "Correct squares", "Filled squares", "Total squares", "Time (sec)"],
      rows.map((r) => [r.id, gameName(r.game), "ARN-" + r.arn, r.name, r.city, r.mobile, r.email, ist(r.started_at), ist(r.submitted_at), r.status === "submitted" ? "Submitted" : "Not submitted", r.correct_words, r.total_words, r.correct_cells, r.filled_cells, r.total_cells, r.time_sec])
    );
    return json({ ok: true, rows, page, size });
  }
  if (action === "attempt") {
    const a = await DB.prepare("SELECT a.*, d.name FROM attempts a JOIN distributors d ON d.arn = a.arn WHERE a.id = ?").bind(parseInt(url.searchParams.get("id") || "0", 10)).first();
    if (!a) return fail("NOT_FOUND", "Attempt not found.", 404);
    const s = scoreOf(a.game, a.layout, JSON.parse(a.answers || "[]"));
    return json({
      ok: true,
      id: a.id,
      game: a.game,
      arn: a.arn,
      name: a.name,
      status: a.status,
      started_at: a.started_at,
      submitted_at: a.submitted_at,
      time_sec: a.time_sec,
      correctWords: s.correctWords,
      totalWords: s.totalWords,
      correctCells: s.correctCells,
      totalCells: s.totalCells,
      entries: s.entries.map((e) => ({ n: e.n, d: e.d || "", ok: e.ok, typed: e.typed, answer: e.answer, clue: e.clue, ref: e.ref }))
    });
  }
  if (action === "players") {
    const b = day || ["", "9999"];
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
    if (csv) return csvOut(
      "distributors" + (day ? "-" + date : ""),
      ["ARN", "Name", "City", "PIN", "Mobile", "Mobile (alt)", "Email", "Address", "ARN valid till", "KYD", "ARN source", "First game (IST)", "Last game (IST)", "Games started", "Crosswords submitted", "Crossword best (of 20)", "Crossword best time (sec)", "Word searches submitted", "Word search best (of 15)", "Word search best time (sec)", "Word scrambles submitted", "Word scramble best (of 10)", "Spot the Violation submitted", "Spot the Violation best (of 8)", "Rewarded", "Reward note"],
      rows.map((r) => ["ARN-" + r.arn, r.name, r.city, r.pin, r.mobile, r.mobile_alt, r.email, r.address, (r.valid_till || "").slice(0, 10), r.kyd, r.source, ist(r.first_login), ist(r.last_login), r.logins, r.plays, r.plays ? r.best_correct : "", r.best_time, r.ws_plays, r.ws_plays ? r.ws_best : "", r.ws_time, r.sc_plays, r.sc_plays ? r.sc_best : "", r.sp_plays, r.sp_plays ? r.sp_best : "", r.rewarded ? "Yes" : "No", r.reward_note])
    );
    return json({ ok: true, rows, page, size });
  }
  if (action === "reward" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const digits = cleanArn(body.arn);
    await DB.prepare("UPDATE distributors SET rewarded = ?, reward_note = ? WHERE arn = ?").bind(body.rewarded ? 1 : 0, String(body.note || "").slice(0, 200), digits).run();
    return json({ ok: true });
  }
  return fail("NOT_FOUND", "Unknown admin request.", 404);
}
function ist(iso) {
  if (!iso) return "";
  return new Date(Date.parse(iso) + 5.5 * 3600 * 1e3).toISOString().slice(0, 19).replace("T", " ");
}
function csvOut(name, header, rows) {
  const cell = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const text = "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(text, { headers: {
    ...CORS,
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="finplay-${name}.csv"`,
    "cache-control": "no-store"
  } });
}
export {
  worker_default as default
};
