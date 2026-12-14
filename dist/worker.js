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

// src/generated.js
var WORDS = [["ARN", "Unique registration number allotted by AMFI to every mutual fund distributor (abbr.)"], ["EUIN", "Unique ID of the employee or relationship manager who deals with the investor (abbr.)"], ["AMFI", "Association of mutual funds in India that issues the ARN (abbr.)"], ["SEBI", "Regulator of the securities market and mutual funds in India (abbr.)"], ["NISM", "Institute that conducts the Series V-A certification exam for distributors (abbr.)"], ["KYD", "'Know Your Distributor' - verification every ARN applicant must complete (abbr.)"], ["KYC", "Identity and address verification an investor completes before the first investment (abbr.)"], ["CPE", "Classroom training route to renew an NISM certificate before it expires (abbr.)"], ["RENEWAL", "What an ARN needs once its validity period is over"], ["EMPANELMENT", "Process of registering with an AMC before selling its schemes"], ["CONDUCT", "AMFI Code of ___ : the rule book every distributor must follow"], ["DILIGENCE", "Due ___ : checks an AMC carries out on its distributors"], ["SUITABILITY", "Matching a scheme to the investor's needs, goals and risk appetite"], ["MISSELLING", "Selling an unsuitable scheme through false or misleading statements"], ["CHURNING", "Needlessly switching an investor's money between schemes to earn more commission"], ["REBATE", "Passing back part of the commission to the investor - strictly prohibited"], ["DISCLOSURE", "A distributor must make this to investors about commission earned from competing schemes"], ["GUARANTEE", "What a distributor must never give regarding future returns"], ["DISCLAIMER", "'Mutual fund investments are subject to market risks...' is the standard one"], ["EXECUTION", "___-only transaction: the investor decides, the distributor gives no advice"], ["ADVISER", "Investment ___ : SEBI-registered person who charges fees instead of earning commission"], ["DISTRIBUTOR", "ARN holder who sells mutual fund schemes and earns commission"], ["COMMISSION", "Remuneration an AMC pays a distributor for business sourced"], ["TRAIL", "Commission paid periodically for as long as the investor stays invested"], ["UPFRONT", "Type of commission paid in advance at the time of sale - no longer permitted"], ["CLAWBACK", "Recovery by the AMC of commission already paid to a distributor"], ["PORTFOLIO", "The collection of securities that a scheme holds"], ["GST", "Indirect tax applicable on a distributor's commission income (abbr.)"], ["TDS", "Tax the AMC deducts before paying commission to a distributor (abbr.)"], ["SCORES", "SEBI's online portal where investors lodge complaints"], ["ODR", "Online platform for conciliation and arbitration of securities-market disputes (abbr.)"], ["PMLA", "Law against money laundering that drives KYC requirements (abbr.)"], ["SIF", "Specialized Investment Fund - newer product category that needs separate certification to distribute (abbr.)"], ["SID", "Offer document giving all the details of a particular scheme (abbr.)"], ["SAI", "Document with general and legal information about the fund house (abbr.)"], ["KIM", "Short summary of the SID attached to every application form (abbr.)"], ["CAS", "Single statement showing an investor's holdings across all fund houses (abbr.)"], ["FACTSHEET", "Monthly publication of an AMC showing scheme portfolios and performance"], ["RISKOMETER", "Pictorial meter showing how risky a scheme is, from Low to Very High"], ["BENCHMARK", "Index against which a scheme's performance is compared"], ["AMC", "Company that manages the money of a mutual fund (abbr.)"], ["RTA", "Agency that processes transactions and keeps unit-holder records (abbr.)"], ["AUM", "Total market value of investments managed by a fund house or scheme (abbr.)"], ["TRUSTEE", "Holds the fund's property in trust and oversees the AMC for unit holders"], ["SPONSOR", "Entity that sets up a mutual fund, like the promoter of a company"], ["CUSTODIAN", "Keeps a scheme's securities in safe custody"], ["MFCENTRAL", "Joint investor-service platform of the two big RTAs"], ["STAR", "BSE ___ MF: exchange platform for mutual fund transactions"], ["DEMAT", "Electronic mode of holding units in a depository account"], ["FOLIO", "Investor's account number with a fund house"], ["PAN", "Ten-character tax identity needed for mutual fund investments (abbr.)"], ["AADHAAR", "Twelve-digit identity number used for e-KYC"], ["FATCA", "Tax-residency declaration of US origin collected from every investor (abbr.)"], ["NOMINEE", "Person who receives the units if the unit holder dies"], ["TRANSMISSION", "Transfer of units to the nominee or legal heir after the holder's death"], ["MINOR", "Investor below 18 years of age"], ["GUARDIAN", "Parent or court-appointed person who operates a minor's folio"], ["JOINT", "Mode of holding with two or three unit holders"], ["HUF", "A family investing as a single unit under its Karta (abbr.)"], ["NRI", "Indian citizen living abroad who invests through an NRE or NRO account (abbr.)"], ["MANDATE", "Bank authorisation that allows auto-debit of SIP instalments"], ["NACH", "NPCI's clearing system used for auto-debit of SIP instalments (abbr.)"], ["UMRN", "Unique reference number given to every registered bank mandate (abbr.)"], ["XIRR", "Return measure suited to SIPs, where money goes in on many different dates (abbr.)"], ["LIEN", "Mark placed on units pledged as security for a loan"], ["NAV", "Per-unit price of a scheme, declared every business day (abbr.)"], ["SIP", "Investing a fixed amount at regular intervals (abbr.)"], ["STP", "Moving a fixed amount periodically from one scheme to another (abbr.)"], ["SWP", "Withdrawing a fixed amount periodically from a scheme (abbr.)"], ["NFO", "First-time offer of units of a new scheme (abbr.)"], ["LUMPSUM", "One-time investment of a single large amount"], ["REDEMPTION", "Selling units back to the fund"], ["SWITCH", "Moving money from one scheme to another within the same fund house"], ["CUTOFF", "Time of day that decides which day's NAV applies to a transaction"], ["LOAD", "Exit ___ : charge on redeeming before a specified period"], ["LOCKIN", "Period during which units cannot be redeemed, e.g. three years in ELSS"], ["STAMP", "___ duty: small levy deducted from every purchase before units are allotted"], ["ALLOTMENT", "Crediting of units to the investor after a purchase"], ["UNIT", "Smallest measure of an investor's holding in a scheme"], ["STEPUP", "SIP feature that increases the instalment amount every year"], ["COMPOUNDING", "Earning returns on past returns as well as on the principal"], ["DIRECT", "Plan with a lower expense ratio because no distributor commission is paid"], ["REGULAR", "Plan in which investments come through a distributor"], ["GROWTH", "Option where profits stay invested and no payouts are made"], ["IDCW", "Present name of what was earlier called the dividend option (abbr.)"], ["ELSS", "Tax-saving equity scheme with a three-year lock-in (abbr.)"], ["ETF", "Fund whose units are bought and sold on the stock exchange (abbr.)"], ["EQUITY", "Asset class consisting of company shares"], ["DEBT", "Asset class of bonds and other fixed-income instruments"], ["HYBRID", "Scheme category that mixes equity and debt"], ["LIQUID", "Debt fund category investing in instruments maturing within 91 days"], ["OVERNIGHT", "Fund investing in securities that mature the next business day"], ["GILT", "Fund that invests in government securities"], ["INDEX", "Passive fund that copies a market ___ such as the Nifty 50"], ["ARBITRAGE", "Fund that profits from price differences between cash and futures markets"], ["FLEXICAP", "Equity category free to invest across large, mid and small companies"], ["MIDCAP", "Companies ranked 101st to 250th by market capitalisation"], ["RATING", "AAA and A1+ are examples of a credit ___"], ["SECTORAL", "Fund that invests in a single industry such as banking or pharma"], ["EXPENSE", "___ ratio: annual cost of running a scheme as a percentage of its assets"]];
var POOL = ["0m23A2806D2p83A0954D2106A2b88D0a45A2re0A1780D0466A1wc2D2ec7A1023D0z62A0ua8A1r7aD07a2A0s08D2c2aD1x04D", "0g11A2a0aD0q06D0a30A0n58A0l33D1u82A0730D2md2A0108D19a2A1b89D00d8D1qf5A1s02D0v3cD1r75A2d50A0y89A0z7bD", "0q80A2576D2n10D28a2A2jd4A1y20A11f3A2115D2g53D0m1bD2c19A2d69A0749D2kacD0212D2e63A1u8aA1v57A0w09D0s37D", "0c80A2806D1a04A0l38D0a23D0gc3A2171D20a4D1o6cD2hf4A1h45A1q63A2c21A2e4aD1xb0A0502D01baD14e2A000bD1neaA", "0l70A0h4aD0e21D0gb1A2r96A1h4cD1k40A2lb2D1zd0A0o13D2o06D1nd9D0u25A04f8A0205A0r58D0w65D0yb7D2k91A166aA", "0q91A2a57D2j14D2662A1r41A0u92D0fb7A1babD0gd3A1lb4D2e34A2810A0cf1A1u08D0yd9D2f67A1k1aD163aA040cD1402D", "1795A1y87D0gd0A2r3bD1h66A0c09D1wd2D27b2A0z28A1vf0A0m03A0p03D0ud5D1092D1l36D1e22A1n0cD2251A2i80D2c90A", "0q74A0d6bD1ke4A0j05D1a50A1y30D2ma3A1h03D2o32A0vc9A0w96D0n83D1ed6D0ud8D2680A2f05A2dc2A0098D01c2D0ye0A", "0d73A0903D2m33A0i6aD1a50A2378D1256D1hd0A1qc2D1o13A2k7cD1xf2A1g51D2ge9A01a0D0z30D1b08D0781A2ea2A1w21A", "0eb5A0j77D1772A0873D1i2aD28f1A1122A0951A2kbcD1dd1A2181D1p04D1w75D1q01A1u89A0s06D153aA0190A1s31D2g46D", "1i71A0j21D1745D2573D16c1A13e1A0855A24b6D0c1aD1816A1v78D1d37A1xa1A0saaA1c20A1n57D1e13D000cD27acD0751A", "1984A1y75D17b2A1f3bD1242D2258A1809D1x80A1u62A0vd4A1q50D0g03A1ca7D0l20A1524D0101D0r67D0y05D1644A0ud0A", "0i63A2557D0g59D0b34D2340A1o0bD0v18A2j41D2a6cD1cd3A0708D2ec0A0w90A01e9A0606A1422D2rb4A2220A0503D0xdbD", "2860A0b06D2048D2k24A2j64D1la1A17e4A0x04A0y48A0h6aD10c7D021aD2920D0scaA2b82D1q29A0m6cD1t2cD168aA1540A", "0l50A0c06D0j80A2i00D0p83D0hd1A1k15A2033A2cb0A2b4aD23f0A1h88D1t1cD0r42D00d5D0xb7A1ua0D1s00A1w79A2e02D", "11c1A2j56D0c34D1h96A1731A2181D0g0cD1c60A1z0aD0h12A2r9bD1u58A0w58D0reaA1521D2l07D2gb8D07baA1m90A2e76A", "2n51A1f57D2945D0j53D0n95A1c77A1db0A0f3bD0681A18d0A2o08D1y99D003aA0yd0D2111D2f15A09f2A2e90D1ud4D0rd8A", "2880A0l38D0k45A1975D2pf1A2n30D2452D2o05D2013A2d50A26c3D16a7A1033D2l1aD2bd7A1rc1D1bcbD1sd0A1567A0ra3A", "0q50A0p46D2818D0o24A1i2aD2rd6A2q11D0k8cD1e70A1g92A1031A1693D24b0A0ra0D1m06D0w11A1n5aA2h1cD0x9aA1x44D", "1364A126bD0he4A0l04D0e41A0896D2m11A2oa8D1l80A1ba1A1p47D1861D16a3D2e19D0r8aA154aD1t07D1ja8A1nb6A0u94A", "0j82A2m47D0c62A0i04D12c1A20a2D1820A0ta5D1s5aD0k03A1e21D02a7A1wf5A2f1cD0047A071aA14e0A15caD1td0D0u28D", "0l30A0g25D0c11D1283A0o0aD1l57A2i07A2113D0a77D15a0A1q6cD11d4A00d5D1xf5A2ab4A03cbD1c0cD0yf9A0x70A1pa9D", "2m50A0926D1k21D1aa3A0e03D0825A2bc2A1f9aD13e4A0u05D2r28D0x78A2e84D1g1aD0y80A145aA0007D2q01A1mcaA105cD", "1270A1947D1132D1344A2a79D1p50A2419D2ia6A0k15A1f8bD0120D1gb0A0o90D04e0A1t05D0rd2D16b4D1e03A1neaA2e92A", "0qa3A2a45D0h74A0o93D2578D2pf6A27d6A2j42A172cD2f0aD1202A1d32D0n7aD26f0A0724D1k81D0z61A0x37D0w30A15c3A", "1i60A0d56D1259D1a01D0bb4A1921A1o01A183bD1n63D1u23D0od1A2492D1018D0x94D2dd9A0ydbD0r3aA0zfaA0u99A15b0A", "0i63A0907D1181A120bD29a2A0429A0l59D2h13D13f2A0cd0A00d4D1890D1p10A0y01D0w61D0t40A1u25A0705A1e09D1005D", "1i61A285bD2521D0880A2m03D1j98A0ob6A0ee5A2h27D1b65D1002A0449D0536A1va0A0s43A2cc5D0xa0D00d8D22d2A2dc2D", "0i80A0m57D0955D1i12D2810D2p22A20b7A1lf1A0a6bD1q69D1pe7A1g04D07d3A1a03A1na0A1x26D1509D220bD1e40A0s3aA", "2880A0949D0ce0A0d06D0k22A0b41A1q72D2lc6A1y66A2c31D1cb4D0z4cD0yc2D1t04D2o06A0101A1080D00a7D22a9A0ub3A", "0la1A1k7bD08d6A0c42D0909D0q74D0t05A1qa8D1e38A0z77A0s40A1s57A1j96D1hf3A0521D0x05D0212A0u07D1nc0A1403D", "0c82A0d52D2q55D2aa5A2j0bD2660A1l48A2dc4A1t19A0fabD00d0A1ke2A0e40D2kb0A1v55A2239D14d0D2g26D10d8D0xc6D", "0ld2A2555D0p64A0db1A2q09D1o13A0tacD1z33A1y51D1617D0v70A0yb3D1wd4D066bD1d84A0309A1x3cD18f3A0x91A1e99D", "2851A1131D1i03D2000A0l58D26a6A0me0A0a3aD1u83A2i26D1e22A1tb3A02b4D10c6D0y00D16c2D0390A073aA0w35A1w1bD", "1i81A0c51D0m25D1k60A086cD1da4A1ud0A0q1aD0719A2k47A1f03D0a20A2c00D1888D1xb8A1p02A21d5A1n67D10d5D0w38D", "0931A1i14D1a32D0806D190bD0n68A2510A2m59D1w84A01d9A1p09A1rcbD12f2A0650A1y97D1qa7A1t00D1n72A0z50D0ud2D", "12d0A1166D0c51D0h74A1k09D23a3D0e02A0d3bD1da8A1jb0A2h03D2a33A2ed8D1m60A2d27D2619A1090A1nf3A0r74D1x98D", "0i60A2n48D0o46A2h10D1242D090bD2fc2A0291A2o26A0ra6D0n24D1n86A1qc4D2m03A0fe4A1m10A1sc9D1542A0x84D1409D", "0c42A0l1bD0m04D1a90A0h66D1812A12e0A2p18D1sc8D1db1D00b4A1qb9A0371A0x6aA1m8aA1051D0r06D0228A1pbcD1480D", "1ia0A2520D1164D27e3A2p79D2rc1A0m1bD2m20A2i57A2905D1l03D1wc6D1s08D1e73A01c1D1n86D0u50A0rc9A0438A2d07A", "2m62A0d55D0g83A1803D2r8cD274aD0ec0A2be5A0p60D1j31A0221D1b03A1w4aA29a3D1ca9D1vf2A2q17D0317A2e46A073cD", "1i91A1z1bD0d65D1f15A1360A0892D2ib5A1h01D0bd4A2r45A2gccD0rd8D2640A1vf7A2e7aA0220A1l03D2p09D0u07D0y99D", "0a75A0h69D2q36D2r40A02a9A2cacD0be1A0922D0d00D23a4D00b0A0t36A1b09D1518A215bD1j00A01b7D0y95A14b0D2720A", "0c70A0i66D2539D1id1A1904D0k20A2i41D1301A21abD2nb0A0of3A2437A270bD1v37D0z50A2c90A0y10D1sa4D0t95A0sd1D", "1ab0A1233D0940D0g42A2q48D2m75D0l0aD0r29A27f3A0se0A11d4A1p25D1bccD0u09A0666A1ud8D2edaD15aaA0v7cD0480A", "0d82A094aD2aa6A1i32D0k44D0fe6A1qc6D1je0A0wc1A1a08D2924A2605D07c8A1m04A0n9cD1t62A1e46A1nd4D1s87D14d0D", "0d53A0f47D0896A0t05D133bD0034A2f99D0sd9A1c74A2n10A2l54D2211D02c6A1gb6D21b1A2o81D2mf0A1nd3D0wdbD0y30A", "2572A2a34D0c46D2r41A1o2aD1db4A2911D0f94A0jd1A10d4D0b11A1h81D2l58A1ub0A163aA1nd9D0718D2df2A040cD1r5cD", "1290A0c11D2i70A0h18D2b47A250bD0244D05b0A2p99D1hc6A1xc6D0r10A16a9A03bcD1r30A1m27A0v53A1c75D06b0D2gb2D", "0b64A1i3aD0i07D09e1A1k15D2380A04b8A1p62D035cD0c10D1td4D0289A1v10A1g34A0ta6D1e12D1sc1D2907A06b4A1n49A", "0c50A0924D0i80A1930D0qc1A1y32A2f0aD0g01A2ba6D22b9D0228D1oe1A0378D1sb9A2j7cD079aA14a0A0y36D0s4aA0r3cD", "1za3A2m24D2j6cD0e31A0k06D1b63A1y78D0n04A1786A2q11D1v11A0vd7A0fa3D07f1A00daD1t70A2hc1A2k5aD2cc5D1ed7D", "1983A1a63D09d0A1106D1h61A0c4aD1p15A1cb7D1y42A1qc1D2ka9A20f4A249cD18a0A1080D0n02D0s02A0x69A0z24D1438D", "1z80A2523D1875D17d4A1909D1111D0d17D1sb9D22b9A0x29A0414A292bD1045A159bD1cbcD009aA2c69A0u49A0sd4D0rb4A", "0950A0m31D28b0A2546D2ia8D20e6A0e19D1124A1j73A0n2cD1x14D1v91A2k89A1da4D0r07D1n54D0xd3A070bD1q11A1495A", "2872A0c1aD1324D1236D0p12D2ac0A1j80D0h7cD1a38D1xa0A0k16A1of6A2c10A2b0cD1r00D2dc1D0re0A29d7A1n44A1530A", "1i40A0h02D0c10D2q47D0db2A2074A1o9aD1le6A0a2bD2415D1095D00daA1524A0z39D2oa3D06d1A1tdcD07f2A1s80A166aA", "0l31A2q09D1226D1za3A1180A0a9bD2p14D1of6A1g80D1d02D2784D1u09A0scaA1e68A10b0A0wb2D0zd6D1n2bD0200A05d6A", "0la2A2859D2q56D1h60A27a4D0g2cD0j03D1o81A24f0A2e23A2r03A0vc2D04e9A1u08D22c6A2i40A0scbD0ta0D0239A0311D", "1983A0h74D0o26D0cb0A2j39D0358A21a1D2o31A0xa6D0je4A2401D231bD1v01A0s23D1udaD1n8bD2k19A1ld0A0u54A1xf0A", "0992A0b12D2537D1i49D0c40A0qd2A1o85D2760A1c12A2p5bD2hb0A1sf6A06a1D0w60D1506D0ud3D1bf0A0sb7A1n20A1404D", "2852A1f39D2a27D1l2bD1132D0d54D09d0A2ib4A2o05D2402A1689A0f80D0735A1b84A1nd9D01f7A1m30A0523A1j8bD1ed2D", "09e0A0e89D2mb4A1f64D0g50D2o86A1y26D0o55A0a32A2p1aD2608D2n72D2704A01bcD1p12D1ua7D0yb0A0w70A142aA1e10A", "1z53A0j09D1253D27c2A2590A0h70D281bD2pe3A0776D00a9A0k04A1l78A1h23A0y61A26c6D0s45D1447D2ef0A0t11D02a9D", "1151A2853D21a2A0l29D1i30A1s0bD29d2A1w55D0sa9A0013D0p11A0k6bD2k09A2af1A1569A1017D1x97D0470A1p70D1v20D", "0g22A1z2aD0mb1A0d08D1972D11e1A0h40A2f80A1j08A1vd4D1e7aA2d96D0n64A1m31D1x7cD0370D1n03D1s58A0001A1405D", "1391A0i47D2067A1122D2pd7A1daaD2b45D1jb7A0a94D2d60A0h0aD1pe2A0xc2A1r38A1031A0119A1s40D00d8D1m6cD0rdcD", "0g63A0c04D1991A126bD0j10A1869D2edaA170cD0791D1t43A1jc5A2k47D2f10D0vb5D2d39A1rf9A10e4A0406D2g09A0s86D", "0cc2A1z6bD0l61A0j06D0b80A2n04A1220A0ef5A24a8A1la4D1ba6D0k51D1y45A2ge1A1w22D0ud1D1sc9D162bD1q00D0s8aA", "1964A2q37D0da1A0c22D2f47A0895D0he3A0p04D2lbbD0e04A0y80A1e89D2pc7A1t6cD1b22A06c1A15c7D0s60D05c1D1n40A", "1ib0A1z23D0d49D1y70A0a31D29a6D2j7bD0g05D1223A1u58A1n1cD0hf0A0731A15faA1s99A0wb4D1900A1000D14b2D06d0A", "0992A0l1cD253aD1884D1yc0A0fe4A2a56A0d60D0g02D0v40A1z00A1vd8D1bb9A2927D0362A1020A2e97D02bbD0y35A1x09D", "1z53A0853D2n1aD2b90A1db1A0q71D2278A0s45D0339A0xe0A2lb4D0z37D2116A2i78D2rf3A1qa8A1tabD0uc7A1s2cD2e08D", "1351A2j28D0c72A2m76D29f3A2q72D0m20A2ka5A1n04D2ac6A1a2bD2dbaD0101A16d2A2ea1A00bcD0r16D02c4D0y9aA0720D", "0g70A0q65D0i43D2na5A0ed0A1757D1o40D0d39D2436A1g6bD0x52A2g07D1md1D2kc9A1xf0A1a14A2ccaD0w69A1q04D0u22A", "2842A0c37D1203D1970A25c3A0d12A0f8bD2030D27a9D1da4D1je1A07f8A03a9A0y95A2k3aD1u09D1n8aA0r4cD0wd2D0u91A", "1a71A0o25D2j52A0h58D0aa6A2122D2b1aD2dc8A0620A1o71D1l6cD2690A16b1A0fd0A1e35A1vc4D0wcaD0r1aA1b0cD0z20D", "0ba0A0q31D2j53D17d3A0d26D2n75A0i2bD0t46A0v31A1d08D2gc8D1lf4A149aA0x69D0w06A1b14D1nbaA2cbcD0r13A0yd6D", "0g71A1a19D0j12D2n30A0h54A1974D170bD02d1A0bc4A2o9bD0na4A1v17D24e7A15b1D1hf0A1uaaA0w10D0y14D1039A0rc8D", "1ic1A2r79D2g91D26b4D2c90A1tccD21e2A1o73A1r89A1na7D1y13D0x53A0932A1429D2313A007bD2p1cD2907D2la6A0u1aA", "1ia1A0g22D1z20A126bD2n67D2844D1944A2900D2edaA0l00A2i77A0z3aD1sd1A0ya9D2dc1D011cD18f5A1040A0rf0A0s26D", "09b1A1f74D0b36D0e41A0488D17d3A1o80A1k4aD0sd3D2c21D157aA0270D0lf1A225cD2o20A1600D1s65A1400A05d1D1n96A", "0l61A0i02D0982A0h3bD11a4A20a8D13f4A0zc7A0j06D2j04A2g39D15daD1n10A1u22A0u90A0s0cD2e26A00d6D2380D1e24D", "1i70A0c40D2j29D1h44A1194A0g66D1yd5A0df2A0f42D005bD158cD0317D2lc0A0w74D1d05D22b5A0zbbD2e03A0n21A0u29A", "0i93A0k83D124aD1z53A1q33D17c5A0f06D0714A0z7aA2095D2k77D26c7D1nb1A1i01D1020A0806A230cD1x08D2e00A1t35A", "1293A0d24D0h19D1z6bD0ac5A1o98D1y40A1hf2A0412D1p38A0i00D1b57A00d2D0y20A0z26D0v72A2k19A0nd0A0rb0D0x57D", "1i51A1306D0c59D20b7A0d12A28d1A27a4D2k21D0g33A1s78A1f70A2eb3A2p60D0n97A1ef4A2g72D10d1D01c6D0s97D0rdbD", "0d92A1939D0g06D0p30A2j11A2n53D2m2bD0a30D0fb0A1y97D0td7A12f2A04bcD0r65A102aA0u79A15b0D0s0cD1x52A0032D", "0ca2A2m74D0d49D0i53A0q7bD2p96D1772D2n06D2d26A0204A1g70A1r2cD1604D1sf2A0o50D1u79A0xeaA1xc9A0533D0787A", "28b2A0g63D0e4cD0cd2A1876A0j08D0k36D29f0A2502A2304D0002D0f27A045aD0241A0171A1031D0sdbD151bD1n95A1p22A", "0la1A0904D1i42D2782A196aD0af0A2nd4A1c03A0zc8D0206D2o67A2c36A2dc0A0r40A0b00D0w58D075cD0618D2gc6D1u22A", "0m23A0c28D1h1bD28a0A0916D1g42A2n50D0t84D2b04D1u4aA1x32D1e30A1y82D1bd4A2a8aD0ze0A16daA1v10D0x10A0ue8A", "0g51A1117D1i49D18e4A0e02D0d05D1m21A2rc4A1ua6D2ka8A0600A0y89A1g17A071aD2p90A2dc4D0080D2e3aA0n92D1l6bD", "0m82A0h3bD1f65A0t87D12a3A2fa9D2831A27c5A1n19D2pa3D03d0A2r80D2102D0a02A15e8A1uc5D0w50A0419A1m26D0724D", "1ic0A1z33D2575D0i53A0j70D1a2bD2a33A2pf3A2b77A1g97A0n99D1578D1xcbD1r09D0ue0A0741A1n17A2901D0020A0rb7D", "0990A2n78D1914D1i30A2576D1311A1yc0A0782D1c02D1wc4D1mb1D1q0bD10c8A179aD2l60D0q53A160aA03f9A1d78A1ue2A", "0j70A1z60D0p73D0d06D1822A1oc2A1h78D2q45A2la8A242bD1b22D1i01A2eabD2gc5D0sf5A1t92A1x04D0051A1v69A0x8aD", "0ld2A0m67D0j70A0842D0a15D1a13A2n50D17b4A2rf3A255aD1j9cD2708D100aD2d69A0737A1n41A0sb4D0r5cD0292A1654A", "1z20A0b17D2n82A0p73D1i41A1h04D2r64A0kc3A263cD2p00A1bc7D29a9D2ca0A06e3A0l50D14e7A1na6D0sa8A1v69D0009D", "1232A0m26D1182A0e84D0ob1A0hf4A0b7cD0i60A0203D1jd3A1q1bD2d89D0a30D1k01A26b1D15e0A2kcaD161aA1sd9A0w62D", "2qa5A1z48D0e7aD19c4A2552A1j25D1s34A2a02D10c4D1ue4A1c1aD1q39A262cD0485A2900A0b00D1nccD0518A2d80A1wc6D", "0e91A1z07D2345D0h04A0j62A0a91D2j2aD1o02D0pe1A0349A202cD0vb6D1wb4A0z00A2oc6A1td3D1n22A0600D1b40A0w40D", "0d52A0b43D1ac0A2639D1706D1pa3A0wa1D1103A0a22A2db8D1ie1A1r72A0ycaD2b5bD2c88A1eccD1q39A1wcaA1u78D0004D", "1i81A2501D1148D0ia0A0944D0j0cD2qe1A29c1A2n20A2c05D0f07A0n5aD1ed7D1v40A1p00A0ya2D1m46A000aD0s90D0666A", "2m30A0p16D0e01D0i73A0q04D136bD2oc7A1o99D0gf0A0sd2D1u50A2n18D21d0A1g18A0497D06b0D03a4A1v0aD1r48A0zb0A", "0cc2A0l45D1ke2A2ha7D0h6bD2m52A0j70A1o12D1q99A2i91A0k20D073aD1m7aA1f22A0504D0058D1n18D1e4aA1t16D1p18A", "2512A0p03D1k51A171aD0c36D1338D2fc2A0098A1u4aA01c2D20e0A2aa2A1n9aD1e4cD2k51D2r90D1p75A1407D2c30A152aA", "2m40A0j48D1136D1a93A0l01D0k00A0o74D0c5aD17e6A0tacD1b21A2kd1A1xb2A0rd1D2e80A00d7D0w5aA0y3bD0sf1A1nb2D", "1220A0c01D0p70A0f18D2g16D1g44A2d68A0577D2e90A2q6bD2ac6A1475D0y40A1nb6D0w01A1c97A2kc8D2pf6A104aD1w63D", "1293A0d24D1k6cD1y40A1h78D0b72A251aD2md0A2701D0n26A2o90D0596D2249A2kc3D1r07D1b10A15f2A1tb8A0u62D1edaA", "09c0A0e89D0g35D1o32A0c07D2363A19e1A1h60D0a13A1422D2d53D2kf9A1lbcD2c87A1wa2D1v09D0v29A1p1cD0y09A1520A", "1z81A0g01D0p40A2j64D0j0aD0m63A0r20A1fd1A2p2cD1db1A0626D0y68D2r04A14d2D0s87D03a7A00c7D1ne7A0z26A01c9D", "1fa1A1217D0c21A0n24D2m42D0i19D2n75A0jc2A1n03D0f4bD1p03A1rb8D2670A2i40D1tcaD1qc6D18e0A14daA0647A1s59A", "0q91A1f33D1i41A120bD1794D1gd2A0i02A0c27D1p66A2qf3A0f70A1xc2D2389D26b4A1025D1v31D1ec0A0r2aA0060D07b0D", "0960A1z0aD2n48D1i43D0af1A0g11A1a30D2od2A1780A2rb6A1l06D1h5cD0wbbD1608D1014D1e5aA1md9A1ua2A0s01D2e3aA", "0960A0l3aD0e85A2a88D2314D2512A2r42D1k8cD0d20D0t33A2185D1md3A0ab4A0y5aA2h1cD0ue6A1e02D2d18D01f9A1w00A", "1i70A0p22D0d09D2122A0g66D0i02A08e6A0c40D1o5bD1sb9A0nd0A0vb4D0s54D0u25D0wc6A1tc2D2da5A2cbaD0x39A1b40A", "19b0A0d38D2o80D0c42A2f0bD1r34D1l73D1066A2m03A1cb5D0fe2A1j80A2k86A1446D0x42D0560A0rc8A2ca8A1uc9D1603D", "0ia0A2q83D1i41D1h76D1zd3A0m5bD23f3A1219D1923A2114D1v40A1d17D2d10D0199A0y60A1l85A15c9D1x53A2e10A000bD", "0m50A0d26D1320D0g82A1ha6A1z13D0h0bD1r35A2717A1513A2facD1v6aA1taaD11e4A0rc7D1b08D02c4D0zd2A06d2D0y4aA", "0ca0A0m32D1239D2584A0j0bD2ia7D0f06A2je2A1c50A1ba0D0z71A1qc5D0s40D0n8cD2g24D2937A0u23A1vdaD2d56A00c0A", "1h62A0d64D2pd1A1o92D1108D2c26A1i40A1l00D1g08A233aD066aA2ra4A0235D1va9D0m6cD0042D140cD1xeaA0x84A0z90A", "0971A1z61D0g37D2m44A0e15D2911A2id0A1c69D1mc3D0w02D2fa5A2d91A103aD03c6A1u53D0t0cD2cc9D07b0A23e7A141aA", "0980A0m67D0h00D11c3A1364D0ae6A2519D1912A0r04D1012D1w62D2o81D2a35A0362A1558A1n2bD0za6A0sa0A27aaD1vaaA", "1i90A1o52D2986D20d3A137bD2850A1k08D0x89D0g30A2o03D1d10A1p72A1716A1wd3D07f2A1580D0w94D0f0cD0zc9A1neaA", "1i40A0c48D25d4A0g24D1h8aD1z22A0l10D126cD0z67A2eb4A0k42D0216D1m96D1n09D1x09A14d4D07f4A04e1A0088A0ua0A", "0d91A1a65D1i02D1940A09d2A2m2aD1h08D2607A2215D179cD2g67A0ff7A1e21A0s02A0v27A1vb4A0t30D0x88D2ed2D16b9D", "0g60A1359D0804D1i21A0b51D1l1bD2ac3A1x79A2l81A2043A2kc5D2d09D24a6A0h01A1q02D19f2A1487A22c7D1nb3D0u7bD", "1370A1k02D1i25D0ma0A1817D28c1A2a00A1pcaD2gc8D2417A1v57A0v1bD0045A1619D1r30A0uc2D1mfaA0y50A0wdcD1s97D", "0g72A0m03D2o45D2p7aD1s90A2510A2jc4A29a7D22b4D0k10D0sf7A2l55A1o1bD0vd1A2336A02c2D0f8cD01f0A0442A0x81D", "1z90A1k60D0d27D0l32A0m52A1885D23d4A0193D1h99D2de9A0q0aD1nd0A06d7D0t9bD2219A0303D1u79A0401A15d1D1tf0A", "1253A1i43D2n39D0dc0A0c55D1a2bD2h87D0j61D1j27D1y21A2g40A1603D2503A2k78A142aA0s30D1xe1A0va9A1n73A02acD", "2mb0A0938D0d92A0a7aD1855D2jd0A2o60A2641D0k33A0v03D0x26D1e58A0212A0ud0D0ff0A15d3D1r09D0y17A07caA1sacD", "0q84A0l57D0b6aD1od2A23a3A1l7cD2o34D2960A1901D0443A1af1A2eeaA0c10A2k08D0zb2D14d3D2gb9A1b37A0x06D1639D", "0c62A1z0bD0909D0l07D0b34D2r12D0341A1w27A0710A0092A1f92D0kd2A1uc5D1rf0A2g34A05b0A0214A0zb0D0ub8D1010D", "0m72A1958D1y14D0ib2A0g2aD0d66D2123A0jd0A2jf0A2440A2e08D0k00D1v4aA1t32D1x06D1u2cD0x92D0490A0108A0000A", "0g93A1i04D2r30A089bD0i66D2451A2g66A2102A12e0A0k80D2m1cD1l88D1eb2A0s52D1559D1r29A0x1aD1nd9D2kc5A0y74A", "0i42A2n2aD0g06D1190A2788D1a72D1pe1A0n13A1964A265cD0270D1nb2A01c7A1v03D1x29A2094D2lbaD2eeaA1u21A21acD", "0ec0A2r86D0be1A1i14D0l11A1202D280aD1908D0p60D2k06D1n88A1u54A1x6aA1l5cD0760A1e3aA26c2D2lb9D04c9A1rf9A", "0g60A0l42D2j49D1ze2A11b4A0i60D1y26D2326A0q04D2801A2c99A24a7D2248A079bD0sbcD1n0aD1ea5D1j20A1579A0x40A", "0982A0g48D0m62A1y04D1k16D0id0A2ib5A0xd2D03a1D0ya1A1d2aD2lf0A1u32A178cD0762D1x29A0009D0v02A1507A0saaD", "0i72A2802D0k34D0f94A1f1bD2102A2k68D2q25A2r95D0z20A03c4A0bf0A1nd3D0t09D1027D1sd0A0620D0wb7D27b7A1dd7A", "0i60A2847D1fb5A2q19D2a24D1242D1723A1od5A2147A0o2bD2230D0rb0A0u82A1qd0A0079A1xd3D1df2A1006D159aD14d9D", "1971A0e19D2i36A2545D18b2A0vb3D0fe0A1390A0i3bD1e57A0207D2c69A0w9aA1t06A1g41A0r23D2e21D0uc0D15b8D0162D", "0m12A0905D20a2A2ha7D2644A2r52D2564A035aD2qd2A1e90A0v90D1c2cD19f2A0w09D0287A1v70A0r07D1s50A0n10D2458D", "1270A1368D09b1A0q01D2n93A0gd0A0445D0nbbD1d10A2204D1r54A07d3D2524A1xb5D0219D03a1D1sf1A1h2bD0weaA0z5aA", "0l70A130aD1872D2j43A0ac1A2800D0p00A2r26A2pa7D01b5D1ta2A0x65D1x90A2ld7A1b68D2kf7A1l33D1ee3A0002D05b9D", "1394A1z59D2jb1A2m15D0e40A01b3D2qd5A0vbcD2o11A0g61D2d69A1b6bD1q63A04b5D0w81A0z02D0s4cD0x77A0620D0r4aA", "0j52A133aD0l27D0aa1A2hc4A0f02D0n30A1100D1s34D2c26A0s80A1p99A2gc9D1m9cD1z02A2075A24f8A0ua2D0zdbD1t0bD", "0h40A0j47D2na3A2h13D1o99D2lf6A1c66A2p05D1f10A1m31D1ec5A291aD2e83D0039A02c6D1s81A0yd8A2571D0518A1000D", "1164A0m08D1a1cD0935D2rb5A19d2A120aD0a93D0qf0A2oa0D0t31A2731D1670A2g50A1tdaD1s95A14eaA1016D1x13D1l10A", "0l82A0i64D194bD0ga0A1f26D2nc0A01e4A2q20A27a2D0311D0w40A1513D165aA0x40D0s45A2fa9D1ec7D05f8A1uf0A0u05D", "0992A0j1bD0h27D1a40A1f63A0k95D1z00D13e4A2l18A0mc1A1500A1t19D0w7aA2k15D0813D0s9cD22b2D165aA019aD0xe0A", "0q74A1306D1f43A0d6bD2pf6A0ga2A0p02A0a69D1h22A29a2D26c6A1sd0A0n90D0xa4D2ef1A0zdaA0708D1443D1n83D1604D", "0id1A2m76D2i92D0la1A14c8D2lf3A0q2aD1j46A2524D1e23A0f60A1l27D2a86A2e61D1v03D1q6cD0t03A0r11A1r30D0729A", "1974A2j78D0h5bD2md1A0db0A0g52D0v90A2n20D0796A1665D2927D2i22A1q45A1u13D17f4A1t9aA1070A1n06D0x59D03a4D", "28c2A2378D2n55D2f9aD1g55A0872A2907D1a34A0z94A0ce0A2m22D1h14A2j6cD2650A2g09D1940D0v1cD1md1D1t7aA1e21A", "0mb1A0b41D2n78D2re6A1h94D193aD0h6cD1176D1j50A1m74A0796A1438A0409D1q06A1u70A2d58A00d2A0u34D2606D16d2D", "0c60A0g56D25e0A1133D2396A0m10D1c29D2fc4A1bc0D1vc0A1010A1o7bD1924A1m15D1g07D1ebaA1d07A0vc2D1x2cD1647A", "1za0A1236D0b23D2456A1l75A270aD0y31A1h51D2398D0zc8A1e3aA19e0A1i0cD2cc0D0058D2k17A1bc3A1011D14baD1s80A", "1zd2A1i3aD1158D0l32A0k03D2p02A0e0cD2q82D1o75D1s51A25f0A1ed7D0z27D0r81A1vbaA0y98A140aA1078A15d0D2e25D", "0l60A2n21D1o80A180aD1933D1jb1A2cb2D1q37A2j69D1ae4A0y0aA1k8bD1w18A0k97D00a5D1033A0v04D0u2aA2k55D1e04A", "1270A2834D2m60D0hd4A0b26D1k49D2q72D257bD0k25A1cf7A0253A0w18D1eb7A1s0aD0yc6D2659A1432A1505D2910A1p94A", "1i61A0i5aD0l17D2n23A0b04D1z62D280cD2he7A18b1A1de1A0029D1w0aD0580A1008A1ud4D0a01D2c03A2d95D14c9A0s30A", "0h61A2j01D2r39D1i81A2a82D1kd0A24b6D2p31A0a7bD2g38A1pc9A1q05D1414A1b2bD1523D01b1A1ub6A0uaaA0r47D0w85D", "28a2A2m7aD0de1A1i03D0e48D0920A1g45A1c07D2n00D2k62A2o05A24b1D1x86D0zd8D0009D2p5cD1nc9A1m67A2ec0A0481A", "0970A0i01D1z37D28c1A194aD1k04D1y13A0f93A0rcbD1w6aA2cc9D0za9A0ta2D1537A0v09D2ne0A1n33A0x53A1v4cD0706D", "0c81A1z17D1o41A110aD2n25A2p75D1261D0ff1A1m5aA0rc5A2663D1pa7A1w0cD0411D1bd0A0sc7D2l10A20e7A0zd9D2c89D", "1i51A1751D2q1bD0i23A1859D1la8A01a1A0946D29c3A1c23D0x81A1ze0A2e9cD0405D2p01A1e18D0y75A0731A0sd2D1na4D", "25c3A0c54D1249D1i50A1o12D2o90A0fe0A2p1bD2636D1f15A0481D1m35A2220A2ebbD1t09D1498A1qc0D1b40D1v3aA0172A", "1282A2m0aD1903A0882D0d33A0be0A2pa6D0qa4A0k54A27c5A1d9cD2i90D2e88D006aA1w84D0vcaD2d28D14faA0y63D1061A", "0l61A0c06D0m03D2m40A2925A1d5aD0i61D2lc1A09e1A1p09D2299A04b8D1g00A1r85A2c8cD1cb4D1lbaD0001D1jc7A1x09A", "12a3A0c44D090aD0j50A1z20D0a97D0l0cD2308D1h02D26c2A06e3A2o25A1qd7A1j00A27f6A2c56D1415D2g89A2eabD0s80A", "2m44A2738D1245D0bc0A0c41D0t0cD0d53D1k2aD1g04D1614A1n9aA0s71A2l9cD1l20A0z12D23a7D04f7A2678A0xbaA2d09A", "1k92A1h67D1a59D2j32D0c54D0m31A25e0A0y80A1cc6A0x25D0u60A0s17D0403D1j01A0189A2q80D094cD2716A1x40D0reaA", "0g80A0i53D2801D1ka1A1zd2A195bD1001A0u68D0659A0vc6D24f4A1j21A2g53A0y86D0xc9D0saaA0015D1f15A1p09D1n0bD", "2m60A0p22D2882A0l3aD1lb6A2j2cD2oa8D0k42A1300D1p20A07f7A1e85D1j08D0ucaA0315D1s17A06d6A15ccD00a3A16a3D", "11c4A0c3cD0h67D1aa0A2354D1q77A1cbaD1k0aD2j04A2i45A0rf8A0825A0q61D14c5D1sd0A0126D0299A1td3D1579D07e5A", "0lb0A0c28D2n75D1fd0A122aD2j50A0j34A0u50D010cD2e73A0s9aA0k02D1o01A047cD0y30A1n91D2690A1md3D055aA0xb2D", "1ia1A284cD0914D1z20A1171D2556D2o40A2478A1r9aD0056A0v4aD0762A1ce0A1n07D1080A27a8D1e05A0311D1me7A0458D", "2j64A0o37D2824D2p80A2n29D0bc0A2b2cD2ia0A2dc8D2920A0r05D0xf8A1522D0te3A1k05A2haaD1r50D1642A1x28A2cc1D", "1ic1A0c31D0956D0b90A0k48D08e4A2o83D0463A2g58A192bD1t9aA2313D2n12A0543A0z06D1nccD1m3aA0y08D1e70A1bc9D", "0ba3A1i46D18e4A0f5bD0a73D1a50A0q11D0n30A0v88A04c8D1q79D2kd0A1xc8A1j80A0o10A01b1D2e06D1n5aA230aD0y3cD", "0d90A0908D2842A0t26D1a64D1200A1kc1A2322D22e4A0f00D0v28A0s24A0h4cD1q80D1mb2D158aA0u6aD07baA0461A002bD", "0lb0A2578D1k8aD2193D2h60D0i55D1e77A2329D0n62A0a02D0m02A0020A1v07D1nfaA2lb1D0559A03d7A1010D2ee1A2g32A", "1i20A0l08D130bD0g40A2m11D2f84A1976D1ba5A0he2A1td4D0y6aA29c6A2205A1e03D06aaD0390A1u90D1043D0u45D0vb0A", "0m42A0l28D0c70A2r0bD0k06A2574D0i12D2je0A2k21A0466D1db7A1jaaD0526A1v70D1cc2A1435D072aA22d9A0sccD0r04D", "2mf3A0o97D1za2A2834D0c29D0a80A1o54A2i07D18c1A1s52D1bc1D2o50D2k05A10e0A2639A1h6bD1v2cD2030A2g03D0x01A", "09b0A1353D0t75D0p85A0b30D235cD24aaD2267D2d66A2oe5A0l30A2h0aD00caA0f16D0412D1x12A0r18D1p90A2l60A1m0aA", "1ab3A0h67D1229D0m43A2b67A1o83A0i20A2g20D1xa4D0y06D1806A0603D11e0A1971D1473D15a0A1n01D0v9bD0s50A0uc0A", "0g53A2m0bD0o18D1170A0d44D0ac2A2fa6D1f31D0ra8D0se6A1s89A1y13A0n90A2c8aD10c2D0x3aA1m36A1x8cD2d03D1t40A", "09a0A1357D0g15D1y31A117aD2n80D0lf2A0f73D0n51A1jbcD0k14A1c09D1e89A26c5D05d2D1439A2e67A0407D0u71A1qc5A", "0ga3A1268D1y5aD27e6A2824D0i21A0102D1o16D0218D2p80A1r50D0t96D297cD1f81D1w88A2g01A1ne0A1ec0A1u52A2d59A", "0c51A0h15D0p30A1249D2051D1k15A08a6A1c7bD0kd3A2c10D2m73D0579A0sb3A1p0bD1b80A03f2A0zc6D1rc0A0787D0008D", "1374A2r15D1y59D1i91A2f15A1j08D1221D2pb1A1r30A0sb3D0p0cD18d3A0z51A1wd7D02b8A1xb5D1uf5A2357D1470A1n94D", "0b54A1904D0d19D2r80A1370D0k20A0o72D04c2A2q3bD1c17A2200D0xc4D0fa2A29e4A1x42A16a5D2g76D1gb8D0704A2ka9A", "1i90A1897D2j49D0i70A1a53D0q44A04d5A2d69A1b16D2l8bD0z51A13f0A0o20A1x2cD1m28D1q03D2hb0A1v01D1675D002aA", "0l80A2801D0i25D0g43A13a4A2pabD2oa9D2925A0a01A1y65A0x23D1v73D0r0aD1650A00e9A06d7A1s2cD1uf7A158aD1029D", "1231A0m06D0992A1a6aD20b7A1k01D19d3A1303A1j50A2cb3D0r7cD0wd5D1b28D0784D1s75A02b0A1pa0D1m10A2e92D2670A", "0b40A0m47D17a4A1335D25d0A124aD2301D0k13D1960D1u6aA1z1cD2dc2D0xf2A15daA1816A1x19D2ed6D0284A0y80A1gf6A", "0ba1A1i14D2a24A1246D1f19D1d72D1j42A1nd5A1td5D1p68A2c88D2jf4A1x80A0412D0j00D0a9cD1m49A069aA02c9D1030A", "1a64A0j19D0d91A1y97D0p06D2a21A0oc6A0f8cD1o91D2q0bD1973D2pd0A1dbaD2n01A2g38A0344A1471A0xe9A0v41D0rd5D", "28a1A1z63D2qc0A0m17D08f1A1o8aD1h35A0k54A0t16A2l70A0q00D0wc0D0v00A0ua5D0z86A0sdaA1403D2e59D0ydcD07a1D", "1262A2536D2r14D2a13A0c39D0k91A0l2bD1q42D0ob0A0s2aA1bc8A1gb2D22f0A2ed1A1e08D100cD1tb5D0z50A0070A1571D", "2880A0949D0q04D17c3A0b10D2je1A0ca2A2b12A0452D1m17D0nabD2132A1nd9A1458A1jb1D0567D0yc6D2f5cD2627A0u54A", "0m40A2h04D0909D1183A2707A1c4bD1j11D24a8A0p85D0je2A2aa0A2l71D1xc9D0z70A1y26A2d16D1nc9A0n65A2gb7D07c2D", "0jc3A1o65D27a3D0p70A2q12D0821A1fa5A2206D1yf0A0a70D2n05A210aD0o7bD1c14D1v89A0v0cD2e58A0sc8D0xe8A26b0A", "0d12A0916D2014D0ob0A1g42A0b09D2g58A1c88A0g40D277cD0q72D1lf1A2oc7A16cbD0wb8D1waaA1r38A1ed4D1592A1x32D", "1362A2j39D0cb0A2q83D2hd0A0d67D2b37A2k0bD2i17A1p45D2e93A0rf7A0t60D2340A1422D1622A0vf1A1r08D0214D1m3cD", "0p50A2555D0j90A0g71A0h0aD0cd2A0f80D0t37A0a93D1scaD0s1cD1xfaA1p30D00d6D15f2A0168D1418D2eb5A1g14A1n30A", "0i33A080bD0j06D0g71A0b04D1k68D2ha3A1r09A0od3A1028D1z51D2g53A07c4D0502A1t5aA0z02D15d6D2lb8A0fabD0y10A", "1i30A0b09D2532D0g26D2jb4A2802A0h5cD1od6A2d84A2720D2q74D1v34D1nd8D1lf6A15b7D0rb0A0s72A0ne0A00d1D0790A", "1ia1A0l02D0936D1211A0b4cD0d3aD0e70A2708D0od0A1p50D1l44D01c0D2e31A0ud4D0ff4A1088D0y5aA1n50A0379A1tf0A", "0g52A090bD0j19D0p55D2r33A2n13D10a4A1v81A0d61D1rd0A0rf1A0o11A0y77A1e97A2eaaA0098D1w77D2faaD0ub3D0101D", "0972A0l4cD1102D1940A0m40D25c4A1f25D2o07D1q06A1db7D0200A1he4A1o24A0v69D1ua0A1c1aD1nd0A0y98A04c2D1400D", "1i60A0d59D0l16D09d0A0b03D1fb0A2n22A2p2bD0h00D0199A1xd4D0592D0719D1h9cD19f0A1m85A1545A1v4aA16b1D0u02A", "1zb2A0g25D0n61A2k31D1153D2155A0z40A2p98D0b34A1q0aD0re8A20d0A1tbbD10b0D071cD0u75A0s83A2b97A1p6cD0y17D", "0p55A0c09D0927D0881A2r04A2a74D1821D1d40A2421A2p13D1jd0A1sb4A122cD0zb0D0ud3D1nf2A0sc7A1vc9D0127A2d82D", "0982A1k16D0q44A1122D2n6aD0pb4A1960A1330D2e7cD2125A0w09D2od5A2d07A0x3bD10d8D03f8A2pa6D1x21A1e01D0v01A", "0q62A2a04D192aD2730A1227D2f87A2430D01a7A2601D2la9D1m39A1l93A0n65D0gd0A0uc0D14b3D1eb2A067cD0313A0s5aA", "1283A0m07D2m33D2b15A2946A0i65D1cb2A177cD0hf2A25d0A16d0D2p6aD0rbaA2431A2ga8D1u31D0v90A153bD07daA2602D", "1y41A2q45D23b5A0k89D1c23D1o20A0e65A0n01D280bD0td5A1s39D0s01A0wd5D2h92A0ud7D2c09A0683D0r61A02e2A16c3D", "0cb2A091bD0l57D18f1A2j35D2l18A0ad1A01a3D0f50A2433D1j08D1s99A2g41D1u77A0026A1e73A2cbaD1y02A10d1D1w59D", "0990A1241D2m40A251aD0i63A0494D1a13A2h3cD2r98D1sd5A1446D1x04D1ve8A24b4A17f2A1508D0v10D07daD2efaA1nd0A", "0g83A1i24D0cb2A2r2cD2b33A0nbbD0950A0ed0A2g07D0505A274aD1h00D26e9A07d0D1x00A1td6D1md9D2378D1u4aA2d17A", "0q64A0g5bD2j36D0he3A0a89D20a1A2832A1s08D1g02D0t51D0417A020aD2684A0o00A0x93D0yd5D1xa9A1q00D140aA2270A", "2r95A1i1aD2238A1r96D1z68D0ge3A0tacD0r59A2j12A0a02D2q50A1810D1c32A1nc4D0w07D1jc2A0ya3D04a1A0081D0178A", "1i70A1z09D2j3bD0m90A0fb7A0k11D0n08A1672D0a90D1y55D0u20A21e0A1d53A1733A1jb3D01bcD00eaA2d06D1r04D0z40A", "0g70A1a49D2r22D2544A2o50D18a3A0ta7D1y74D2p0bD1f16A02b9A2224D29acD17f4A16c3A0r66D1x89A1t07D1nd6A0720A", "0e60A0k03D1j55D2p95A2a7aD1oc6A1b01A1960D0c31A116cD1pc8D157aA2662D1xe0A2g16D0y80A0s15A0vb6D2k67D2cc0A", "0d93A0m46D2n41A1z0bD1y70A0l01A0t03D1d79D2228A28d0A14c2D1v6aA0ud4D1j20A2d60D08f4A2cb0D1ub5A0r9cD1e48D", "1i70A0d54D250bD0cc2A1940D0i16D21abD0n23A1h49D1472D0z52A1c08A16c6D04b8D0xc2D2ef9A0v29A2648A0792A05e0A", "0l60A2539D1z64D2pb7A1k33A1c05D0398A1m57D1vc3A1s8bD2e94A2k33D04a1A2h21D1le3A2j13A2682D2lbaD2ba7D0ud9A", "0d10A1z04D0900D0c72A0p69D2b96A204bD2p97D1gb5A0f33A2me0A1xa5D06d9A1vd4D2r52A2cbbD2gc2D0372D0r4aA05c0A", "0l42A2n07D1i3cD0me3A0862A0q1aD0b13D2990A2l11A0z01D0u80D01c7D0sbaA1b85D1pc3D1udaD16a5A1lc0A0489A2ec7A", "0c32A2m17D0h51A0i12A1a94A297aD030aD0w75D2n8cD2196D0qe2A1xc4A1q52D0rc8A1uc2D10c0A1r70A0v91D0s3bD02a0A", "1ia1A1778D1d9bD2777A0hc1A0t55D2n0aD0o41D1p63A2o57A2524A1qc2D241cD1v18D1424D2280A13f0A2k06D1x09A1632A", "1ib1A0m69D0i22D0hf4A1f20A1394A0a52A2id5A1110D236cD1l18D0s40A1x54D2k37A1b04D1e76D07dcD00b3D2d02A1d78A", "1ia1A0g48D0bd0A1z2bD1k83D1324A18f0A1775D2245A2671D2e8aA0006D1574A2l58A0v03A1419D1670A0u54D1y12D05b0D", "0l40A1222D1ib1A0p06D0894D1c70A1909D1fe4A0nb1D0o14D0a9cD0yd0A0w68A1e87A0s30D0329A1b91A0xa7D260cD149aA", "0db3A2m37D0c49D1930A1103D2q10D1od4A092bD2935D1n16D1587A1s29A1bb5D2p12A14a3D000cD1u49A1g08A0va0A06c1A", "0l92A1i37D2q34A0805D125bD1314A1795D1hf0A1j83D2759D2ecaA0tc0A14a1D1ne7A0wd9D0n61A0o01D1600A0u41A1543D", "0g20A0m23D0d11D2083A1c19D2247A2q56D1fb6A0l1cD0406D0i6aD1jf6A0vd9A1t06A14dcD2e66A0sa8D1n91A2d70A0yd7D", "0d72A1116D250aD0k52A0821A1a72D12d2A1799D2239A2db4D29f6A1v74D1s02D2o1cD26b9A2k00A0vf0A1490A02c7D1p80D", "1ib1A2854D1179D0g51A2md1A0b5cD2h01D2b92A0e00A0t1aD2246D2n25A15d6D1e88A1v0cD1bf8A1648D0030A0nb1D0z72A", "0dd1A0h65D2j7aD2a72A2bf6A1k17D04c2D0vf1A1pa4A0s56A0p32A1nb8D1a12D0u7aA087cD0f04D0050A0r17A1140D2h2bD", "0l82A0c38D0m51A1a2cD2j05D2aa4A0fa4D2812D2ge1A2hd7A1b7aD2df4A26bbD0t03A1e3aD1w38A0sd1D0y90A1n34A0x90D", "1i50A0c54D1273A0b29D2o90A1937D1h1bD2fd1A01a9A1c70D2303D1g20A0xb3A0200D2n02A1635D2k9bD2gc8A2hf3A0u82D", "1z33A0e03D1i60A0i56D17d0A2m11D2cb6A2186A1p10A1e1cD2o17A1o84D1nc1D0fe6A2lbbD1s40A00a2A10d9D0s25D1j59D", "1153A2855D2cd5A1z4aD1ga7D15a9A0472A0ucaA1h72D2103D0j00A2626D0100D2l77A1sc0A2722A0z90A00bcD1n78D0y57D", "1a64A0m34D1p5bD1652A1ra3A1c57D2639D0i02D2i36A2jc0A1lb0D2010A2d82A0z70A15c3D030aD0x10D2kc6D2pf4A0r09A", "1i81A0g65D0b57D09f0A2p73D0t39D0d0cD0219A0f41D1sa5A0r38A0151A0zd1D0y33D2l8aD0333A0714D1xb3A2ebaA2010A", "0c70A0q06D1252A2770D0k74D0826A0ia3A1o98D179cD15d6A220bD0scaA1rd1A0wc2D1n33D1w04A1c19D0031A0u12D0ff7A", "1191A0947D1229D1ae2A1c54D1hc1A1823A2lb5D1b49A0l0cD1g52D2e50A2471A0s07D0y1aA0h01A0t10D0vcaD0u25D14faA", "0l62A282bD0j29D0q91A2a93D0b24A0233D2145D29f1A01c2A1u17D0504D0g57D0604A1na9A0440A0w31D0rb6A0xd1D2ee7A", "1i40A1714D1808D2500D0g36D1zc3A2408A0aa2A04baD1h85A1l27A2g7bD0682D000aD1e32D1ce8A26bcD0s14A0200A1568A", "0la2A0m54D2a79D2nc0A0o6bD0g51A0f0aD2170D1714A1o36A0357D1pe4A0e02D1v04D0031A15a6D2g2cD1002A2e89A1nd8A", "2q85A2m7aD1i45D0c42A0k02D0qe0A1o93D0tc7A1101A1r38D1da1D1e64A26a8A153bD0yc7D0reaA1v05D0u60A04b3A2250D", "1z50A1339D1f94A1k74D2h20D0p35A0b52D0j0bD05b9A2o05D1200A0e87D23c0A1m20A0zd6A0va0D2bf7A1cbbD14daA0s56D", "1i80A1z0aD1k36D2a04A2540D1172D0a42A0jd2A2fa8D1ea4A03c4D1068D1g12D2hf7A1r63A1x11A0s29A1jbaD1n44D0759A", "2j31A0l09D0t11D2488A253bD0c11A0oa6A1786D1j92A1b04D0ac0A1ze3A2r51A0ycaD1x55D1lb1D1u83D10c8A2e57D1vf0A", "2860A0h6aD0o16D09d2A1841D0f87A1ka4A2713D1v41A0i0cD1ec5D143aA07b2D2422A1bccD050aA1546A0w81A0y2aD2dc8D", "0c71A1267D1zd1A0d03D0i19D1ff1A2912A1d51A2c29A04a5D201cD2d30A26caD1g46A0x71D0yb3A1xa5A15d1D2e07D2g05D", "0jd4A1i4aD0c41A0p06D0ea5A1f26A2m13D0u88D0bf4A1a04A0s21D2p5cD150aD1p85D1t72A20b0A2679A2r60D1sa2D1b20A", "0h74A136bD2n16D1230A2097A0l21D2f53A2497D2b74D22c9A1d16A1va0A0x70A07d6A15b3A1r09D2ed8D10d6D1x14D1n79D", "2861A1313D1746D2h11A0895A2745A2a88D2n8bD2o31D22d6A1q30A0u06D1ucaA1526A10eaA16b7A2dc6D1v2aD2649D2408D", "2892A1378D2qe3A1o7bD2952D09c1A2o50A2234D0321D2n33A1w1aD1r70A1d07D1m05A1639D2gb6D0x1aA1q58A0s0cD0ra0A", "2m83A0h43D0e1aD1i61A2n15A1z01D0k89D0ie0A1x05D04b8A0zc7D0003A1jbbD0t47A0vb5D0r43A1va2A05c0D0s45D1nfaA", "0h94A2839D2m1bD0ed2A2q75A0f66D17b0A27a0D1914A1507D1ef0A1014D0k30A1k10D0wb8A2950A2f9cD1nd6D2e53D2of5A", "0i71A1z69D2a35D27b6A2f47D2qe5A1i12D2p10A1700D1w9bD26a0A2190D0vccD2e47A1tc2A0w29D0y29A14c3D1b30A2d99A", "0i83A111bD1924A1885D0qa0A2r80D0n47D0xd0A2543A0sc2D1g63A0604D1wc5A1u79D0vc7D1be2A1ff6A0r07D15daD00d9A", "2540A0q18D2q94A2p99D0v76A2726D0d64D0wd3A1hc6A1p30D1c04D1662A1f62D1k00A083bD0re9A0bf0A0002D2gbbD0nb0A", "2j54A0826D1y86A1j88D1ka1A197bD1130A2ne5A2f82D1b74D1qc6A2g81A1t21D1o0cD2ec1A1s29A1014D0612A0x1aD1nc9D", "0b02A0g02D0m09D0h94A2845D2524A174cD1850A1110D0od0A2d67A0087D1n47A27a1D0n9aD2204D0r0cD0wc9A1ef1A05b3A", "09a2A0g17D0l2cD0ic3A1z54D1ae0A2n23A2p19D1y80D2k04D2r42D1r52A1n7aA0z89D22c7D2ecbD0740A1v60A0r76A1xeaA", "0l60A2143D1h35D126aD1qf8A1m91A1z08D0rd8A0w8aA1b05A2041D1447A026cD0s06D2e18A0zb8A0o92D0td0A0xd5D1vd0D", "0i50A2j06D1z23A1y54D1259D1gc7A2802A0x52D2g50D0379A2me4A2k6cD00d5D24a6A0u03D0y31D1x0bD0492A14b3A0r30A", "2882A1z1aD0d08D0h40A2016D2b61A2182D11c2A1f02D1wc6D01c9D0v14D1va1A2j2cD0x38A07e5A2200A1nf9A0ra5D2ed0A", "2m70A1a06D1z50A0n74D0931A1b2bD1m14A0bb2A0sa2D1s9aD2g52D0070D1634D0z12D2r78D17d3A1093A1xcaA0v98A2o06A", "1251A2j55D1i4aD28f1A1ad0A1k02D0j08D2522A2ca5A2d08A2pb0A0383D2k04D0r06D0488A1b80D0s4aA1u4cD0u30A00d7D", "0d93A2a7cD0i17D0l72A1o93D0c50A0hd1A2jf1A1sb0A2214A1nd6D1720D2gc9D0f30A2909D2d39A0u08A1v95D0s1cD0y74D", "1z51A0q09D1y06A1i41D0j34A2je1A0824D2ha6D2ed9D03c1A0r80A0s57D1b21A0za0A0ea5A1rb4D2r6bD1v12D1n3cD0y77A", "1ia0A0d23D0c49D2b75A0j07D0f26A1ad4A1211D2g06A2996D2659A2dccD1b4cD0y31A1s0bD1n10A1w53A0vc4D008bD0ne0A", "0960A0d67D1a61D0m81A0a0aD0i13D23d3A1p41A2na5A0422A1eacD1j28A1x69D1vb0A0q0cD0z08D0bf3A1415D1sc9A0355D", "1z43A251bD0d83A0j24D0n49D2ra0A0o92D1c23A1pe2A0i20D2e46D0z05D0505A2pc2A0ya5D101aA1s88D1xd0A2kc7D0rf0A", "0d41A0i07D1844D2p70A1i20A2762D0886A2q79D19d2A22c6D0tb7A2b60D0r00D1s19D1qa2A24bcD1b6bD05f4A2h02A0z66A", "1ib1A089cD0i22D2931A0b54D2h77D1ge8A2ld1A2k06D2j6aD0w15A1450A0n70A0s70D1c54A1xd8D1df4A0735D2e48D0586A", "0d63A1y03D0m05D0h90A1i3bD0qc4A2303A2g38A1681D0ta9D1ec4D1u9aA1he0A14d2D1c87D1v31A0u28D0083D10f7A0y43A", "0jc1A0h66D2084D0ca2A1rc2D0z9aD2j60A2638D1082A0d40A0k03D08e5A00e1A0211D059cD1t02A1486A0n06D1516A0ydaD", "1290A2a99D1126D1jf5A2811D0236A1z14D1qc9A04ccD08d3A1h09D1d18A0g0bD03c6D2d69A1n8aA0rb1A0013A0778D15d3D", "0c71A1376D0d41D1z09D2l98A0a26A210cD0qe4A0240A1200A1fb3A2d9bD1g54D16b3D0094A1520D0603D0y57D1w57A0rcaA", "1i81A0l3aD2n23D2ad4A2j4cD2333A2f57D0c51D0ub4D0vb8D2d57A0207D1p06A1m21A0735D0xb0A2hf0A2661A0r75D0zd0A", "2m83A0h0bD1c48A0953D2a39D0e04A19f0A0dc3A1ubaD04a5D06d0D2e53A1q06D0t23A2666D0y2aA0190A1v71A1sc8D2d41D", "09a0A0g15D0h20D1342A2m6aD2h77A280cD0pc5A2924A0s80A0v97D1408D1t93D12e2A0143D0xd3D1007A0568D0260A1x1aA", "0c81A0g12D1a40A1i27D2o10A0m61A1d59D18d4A0rc4D1004D1le0A1685D2h7bD26b9A0ud9D0xd2D07a0A0of6A1526A1ea1D", "0g63A0b54D0eb0A250cD1249D2rd1A0j36D1q98A1s34A0v09A049bD1e17D2413A0p50D2k83A1ud6D0027A07f5A2ed1D0r03D", "0l81A2a2bD0d16D0o88D1y10A1743A2jd4A0q60A2l82D1mdbD0xa0A2c26A2gc6D0nb7A1601D27a0D0s63D2ef9A1lf2A2251D", "1251A0l33D0i82A0957D0sb3A0g33A1x18D1le4A1n14D085aD2p10A2d3cD0y01D1551D1ea9A02c6A1r0bD0ud1A1u1aA1d91D", "0c52A0e33D0k80A1y59D1q78A0f86D0337D2nd4A2q20D0t32A0vb8A00daD23f5A249bD1l1bD1r05D2d96A2l15A0x3aA0s12D", "2872A1967D0hd3A1324D1i41A0m0aD2b93A0nb5D2906A011cD0vf3A1626D1x9aA1701D1426A1n10A20a9D2edbD0u9cD1mf9A", "1i81A0j31D0c2aD0hb4A0o3cD0i68D2ge7A0d04D1o04A0y24A0s28A1ea6D2a50A0046D0211A2ebcD1646A0rb4D1n06D2kd1A", "11b4A2m77D125aD1z5cD0294D2o73A1463D07f5A1u58D1854A0s34D04a1A1c30A10d6A1f10D0681A2ca2D2402D1712A0x7aA", "1i71A2856D0934D0d30A2778D205aD2le5A1p7cD0rd2A2921D1s08D1d92A0756A2n14A1t0aD0y5aA0vc8A0xd3D22f0A10bbD", "0d92A1i42D1126D1964A0a46A0cd0A1of0A0p04D2q02A2p2cD1u94D0yb8D2da0D03b8A1x48D1g26A1080A0w02D1vb2A0sd9D", "0a56A2h09D2f14A0j14D2181A0p81D113bD1a76D2a33A0ve3A20c3A0458D1ta0A1wc3D2k61A2p11D2da6A2if6A0xdbD0r99D", "1292A1974D2j7aD0ve1A0n82D1074A2q88D0m16D1r55A0r80A2314A1t19D2k80D1429A1y30A1dc7A1e33D15e6A2f11D1p0bD", "2jb4A0q34D1k69D0ed5A2840A1a42D1120D2a76A1o17D0n98A0p25A1ndbD140bD02f8A1b4cD2kc0A1x82A0605D1md6D0wf4A", "1z92A0i13D0q29D0j75D2551A0fc1A2qe1A2b37A2r5bD1h70A1s22A2g0bD0005D1e97D1405A2660D2kc8D2cd8A0x09A07daD", "1z63A0d67D0q43D2mf0A0c0aD1y15A23c7A2740A1111D1l9cD2kb2A1q07D1u48D0387A1e20A0rd4D0vc0D2965D1v39A2e81A", "19a3A2r6bD2a74D0d80A2h41D0j08D0c16D1jd0A2d08A1014A1nd2D2l68A26f0A1v0aD0t04D07c9A054aD0vcaD08f5A0650A", "0992A0i58D0g02D0p32A1z0bD28b0A2p24D1716A2ld5A0a60D1x64A0z7aA2o00A1j00D075aA1517D26b5D1060A0n9cD0vb3D", "0b92A2q24D1f72D0j32A1id1A1wd8D256cD2k51A0z28D0hb0A0679D180aD2nf1A1716D0w4aA00b4D0yd5D0408A16baA2e15A", "0992A0c0cD0m69D1zf0A1h32D1874A1cb6D2r37D0fc1A2241A2kd8A2735A1nb1D1gbbD0r16D0070A0s0aA1670D10b4D0wb9A", "1i61A1949D0b42A0t65D0m5bD0je3A0n04D2422A0x22D29a2A07c3D1880A1md7D2cc1A1704A1rb1D1597D1e28D1nc9A0v28A", "0eb2A2f94D2826D1i41A2o03D2m01D2l85A202aD0d03A1ld0A2kb9D1m7aA1be8A22c1D1g7cD1w2aA0t48D1rcbD0380A1e60A", "0l81A0h78D0j1aD2qd5A0c22D1920A2544D17f2A1x28D2gc6D1ra6A2pb0A1dbcD1b69A0044A1f0cD2264A1p00D1s16D1560A", "0d70A2j27D0ja2A1o8aD0b24D12d3A2b56A2f41D1d26A05d6D0109D0xf4A1103A1a7cD1u33A1qc8D00c3D1v4aD149aA1ee1A", "0j23A0c17D1aa2A2f25D2472D1944A1g99D1vb0A1s03D0130A2i01D1ub0D14d9A07dbD1h1aD2g79A0gf2A2384D1070A2ld3A", "0c32A1126D173bD1a51A27a5A0f81A1898D1h04D1c72D0789A23c3A1458D0me0A1o02A1ba0A030aD1va0D2e1aA0w32D0vaaD", "1y34A0b14D2382A1929D0t60A1g31D1v17D1d68A2ra5A2fa8D0x12A2cd8A1n4bD0r02D25e0A1cb0D1xc3D0zc5D1040A01c0A", "0qb2A2b9aD1j83D0t97D0915D1760A0m22A0n43A2ld4A0e31D080bD2009D0s43D0r9aA1n91A217cD1402D2d95A1meaA1t01A", "0l91A1z39D0i05D1a33A2m62D0e10A0qb4A0n8bD0je2A0262A2110D0zd8D0f77D2o57A151aD0019A10c1A074cD1602D0u40A", "0i90A2q88D1zc0A0c36D2o72A2736A2053D182bD0ye7A2607D1051A2i04A1nb0D0sb2D0r6aA1532D1s55A02b4D1q30A1u81D", "0qb3A2n43D0k80A0m4aD1t70D2o47A0467A0na5D0h05D2b05A2188D1m41A0y24A2g62A2de4A0o3cD0x29D1ndaA1q37D15dbD", "1962A0h1aD1a33A1864D0m56D09e2A2facD1jc0A0d11A2k08D1n94A07caD2da1A1d80A0w14D1qb0D2o58D0x02D06c8A1va6A", "13a3A2oa8D1a4aD0i43A0fe5A0a13D2k70A0h1cD0p46D0r70D1l22A1g38D2784D1n51D1vd2A1e05D1466A0704A0s90A0384A", "1994A1k85D0l4aD1866A2r16D1711A26f4A0e3cD2103D2mb0A1ra3D2o70D1m41A2g45A0nd2A0sd2D2db8D0udaA10f0A1v01D", "0j41A1a24D2506D2m00A2721D1i19D0tb7A2r8bD1592A1786A0ge2A26c3D2l63A01c2A1o2cD0s19A0082D0ra7D1ea0A1890D", "1z80A0o48D0b03D1310D2323A1d68A2056D0g03A1o84D0fe3A0l5bD0na8A02c4A1mcaA0uf9A2e0cD1w56A1c82D1q0aD0725D", "0la1A0i1bD1179D25f1A2md1A1a53A0g25D2b18D1870A2h20A0w92D1q43D1mc9A0s50D0z2aA1n04D2de9A0387D0002A0rdcD", "2n74A0m38D2ha4A0c05D1hc4A0o15A260aD0s3aA0f31A0r2cD04c4D0257A0ie2A0831D1ndbD1p80A1t51A1e7bD0ud2D1x07D", "0j61A0p64D0ac4A2n27D1bbaD2g46A0v97A1wbaA2p29D1y8cD2r52D1re7A2e25A10a0A0239A0k0cD0t90D1c81A00a6D0r06D", "1zc2A0m59D0g33D0he4A1o30A2h95A2lbbD2115D2531D1s02D0x11A1q78A0o2bD2d50A1457A0715A0586D1047D1u39A15c2D", "1260A2845D0c41D0p45A0lc0A290bD1v41A1481A24b8D2317A1raaD0vf8A1m94A0xa0A15b3D1l02D1d11A1u04D2e68D0663D", "0b91A1z66D2jf2A0g09D2a60A24b2A0f11D1td3D0xd5A0369A1pc9D1653D1i10A2m4bD0p33A1sd0A1uc1D1x57A1560D0v05D", "2832A0g2aD0c27D1a60A1k3cD1161D0404D0v95A2dc1A1y00D0xa1A0rb5A1ie1A1j02A0781A1v55D0y8aA1udaD14d6D1bc3D", "1243A2n04D173cD2m94A1a48D0j22A1s76A2qb2A0nb5D29e4A2o60A0k31D261aD2100A2ga3D1000D15d9D00f9A1e8aD0rd1A", "0d73A1a73D1z47D2o90A2ib6A191aD0ad5A2h51D0344D1sf3A0b13A0560A2k06D2e18D1w75D26c0A01b0D1n9aA2cbaD0u5aA", "0c31A0g23D1j70A2q0aD0qa1A2h16D0a96D11e4A256cD1d18D0va1D0xc4A2f78D2440D0s65A0wc4D1ed0A0r09A0zbaA0u58A", "0i61A0m48D11a4A1a0aD0o84D1902D2o27A1od6A0a80A1xc2A090cD1u22A1w04D1tc2D0z08A1l41A0p80D15cbD1002A1417D", "0m80A2m57D0e80D1360A0pb5A1b9aD1i32D2p30A1p34D2ed7A0203D0d13A2o0aD0r1cD1q10D1438A1nc0A0y9aA1e5aA1t5cD", "0c82A0i49D1i61A1ad3A0956D0a01D04a8A2pf4A0q10A0nb2A2c17D2933A15a2D013cD0u15D1m40A1n64D2dcbD073aA141aD", "2890A0i38D1942A0e75D1y04D1170D0o14A1qb2A1ke5A1dbaD1g12D1ed3A1v0aD1p66A1w73D239cD1622A1n07D2eb8A1550A", "0990A1z42D0g62A0b40D250bD1864D2b47A1738D2i96D2940A0624D1t0aA1oe3A2lb9D26c8A24bbD1n21D0uc2A0z24A2k29A", "0g43A2j2cD1316D2q70A0p72D2h14A1k3aD1234D1130D0w08D26a9A1qa9D1ed7A05e2A1ub7D0750A14d0A15c9A0y88A16cbD", "0qa0A0h72D0c27D2343A0p65A0j3bD1m81A2qf1A2a03D00c0A1d95D0o00A1n05D2986A0x27A0s19D1e01D16c0D0v50A1u30D", "0la2A1i17D1a5aD25c0A133cD0k21A1f02D0202A1637A1784A1gb0D0me0A1041A2k54D1429D0w25D0r56A2dc6D0n61A0582D", "1i81A1269D2j52D0if0A20a0A0q17D1h4cD1330A1od4A05d0D0z15D1g03D2h10D16b7A2d55D1m01A1x5aA1s2aD2e55A0u67A", "2872A0i1aD2j73D0ta7A2508D19f0A1hc0A1c92A0o36D2m0cD0444D0ua9D1l90D0141A2n02A1vacD1nc8A0y3aA2e04D0w22A", "0941A0q43D1i1aD0l12A1ka5A2n21D2j78D1696D0281A1469A1v8aA0z07D1sc7A1af3A1n0cD2d46D0x03D1md4D1r60A1db0A", "2m94A0h7aD2870A0902D1y10A0d5cD1798D0i40D0tc3A2p31A1uc3D1q75D2329D2238A0ve3A0105D0u2bD2e52A1ncaA0090A", "0l92A0q76D0h6cD1z71A0f22D2j30A0je0A1k0aD0425D0oc2A2i17A2100D1780D2k08D1m37D2g1cD0a00A01b9A1d57A07eaA", "0i43A2n09D1f23D0t80A1j0cD2m63A0e81D1122A1qa1A0j4bD0ya9A2od0A1x08A1tc4D1lc8A0r05D2e02D1060D0700A0s67D", "1164A1i28D19b2A2085D1z22A0a62D0i43A0ed4A10d4D1x0aD1k03A0ve1A2qf4A1b98A07d1D1460A0k60D009aD1641D1n12D", "0p70A0g46D25d0A0811D2a11A1992A2o90D0m0aD1n31A1472D1w50A1r88D0007D0148A1qb6A1xd7D0z79A18f5A1jbbD2g38D", "0c82A0956D1i42D0db0A2m4bD2260A0rf4A1n68D1xb8D2l84D0800D0z90A0y4aA0wd1A1500A031cD2r26A1e0aD1v08D1taaA", "0g40A2j29D1f20D2n75A2r5cD2o13D0k20A25a1A0397D0nc4A0501D0v82D00c6D1b95D01e3A2228A1e82A1sc8D1nf8A07baA", "0l70A0c51D1a1aD1h56A0q54D1ld3A1208D1330A0t1cD25b3A27abD07faA15e0A1e12D0036D1p04D1t04A0310D1090A1v10A", "0l91A0h34D0db0A0m52D1a3bD1766A0k07D1dd1A0449D1nb8D2g17A2e0aD29d7A1670A0x36A1t60D1bccD0if3A0u62A14a0D", "1y86A0g46D0k53A1h08D2h04D0hc3A26c4D2l07A2qf1A091cD2o37A15b9D1653D1j30A1l02D0m00D1wa6A0sd1D076aA1eaaA", "0la0A0908D1i41D0b00A1273A1a1cD0h43D2fc3A2paaD2g57A2k2aD26e9A2i95D2ce4A1p06D0zd0A2o23A00baA2d45D15dcD", "0c90A2m66D0q28D0pc1A1ae3A0e45A2p0bD0i02A2a70A058aD2n21A0x90D0266A1x11D068aA1edaD16c3D0u50D2f53D152aA", "0l82A1z62D28a0A2baaD2od1A158cD13f0A1480D0q0bD1l37A2d54D1i11A1e03D0y19D2h68D0353A2ee9A0n11D0z40A1x59A", "0ga2A1z27D2n55D2150A2paaD1320A0t40D0773A1o02D1rd9A0582D0u46A1415D24c1A0h2bD104aA0df1A2o67A1nccD0s59D", "09e2A0e8bD28c2A1i18D2b27A1lb6D1154A2g4aD06a2D1g45D0880A0i01D16aaA0k00A1031A1w04D0r97A0w60A0s5cD151bD", "1a43A091aD0ob4A1gb6D1193A1zd0A0273D1f70D1d78A2005D2k24A1kf0A1nd9D2g66D2p07D1801A0319A1r0cD15e9A22cbD", "0c92A0h76D0d24D2754A1fb6A1y08D1j28A0736D0te2A2l98D1l1bD2h8cD1042A0rd2D05daA2002D0v06A0n70A1g50D1u02A", "0qa3A282aD1i08D1930A2a12A2o00D1832D1g86D0470A2b14D0vc3A0w84A22c5D0ce1A0u6aA1428A1f0cD1t70D150aA1md2D", "1293A1316D0949D0c11A1783D1o75A0a41A0x03D0fe2A1z6bD1gc1A1ma1D0zb7A2c34D1nd9A2k80A060bD0y61D1u09D1458A", "0d73A1a73D0i90A27c2A2p61D1ce0A2m0cD2k49A1u3aD0vc7D15f5A2od7A2r17D1l54A1ecbD1r19A1v35A0y76D2d05D1s78D", "0ib1A0l1aD1964A0c37D0b0cD1173D29e0A0x96A1c80A0644D0y3aA0560D1n28A01b9D15d5D02f5A0wd1D1646A0uaaA0facD", "2860A0h6aD0b67D1kc0A0ea0A1d24D0g40A2kc0D0881A1y02D1he2A0s26D0a10D2n01A03d9A1p89A203cD1uccD14aaA1e63D", "1a64A1h07D2o36A0954D2pe0A1k81D0e66D146bD2514A1qc3A0y04D0s02A1xa6A0n02D2e0cD2kd6A10a0A1vc9D2686A1n68D", "0980A195aD1728D2oc6A0h05D1200D1l52A20a7D2bf2A2p00A2da5A1t73D0x7aA2e27A1f5cD2c03D0ud3D22d2A10e7A1m09D", "0i61A2848D2h11D1p46A0mc1A0026D2ae6A23a1D137cD0p24A0g83A0za4D2ke0A052bD2c04D1466D2i03A1xa8A1n40A060aD", "28d0A0j78D21a1D1171A0g15D2lf7A0a23D1p43A10a1A2e51D2p8aD1ed3D1tcaA0k14A0r59D0407D1v69A0f97A1mc5D1421A", "1i71A2q3bD0l59D0hd3A0q07D0p23D0f40A12f0A2n00A1a21A1u75D03c1D0ya7A2e02D0a56A0v09D2461D07a0A1n30D0rc0A", "0d60A1i38D0981A1a3bD0gd3A1o04D1mcaD0044A1w63D1l21A2951D0z02A05b3D0xd5D1x4aA2if0A0sb6A1s66D0u22D1eaaA", "2850A0d48D0kb5A2502D1782A0faaD1i00A0a44D1950D02c0A2322A0r5aD0s00D09f2A1t0bD14daA15d5D0ua6D0w6aA1ca0A", "1o92A0q67D1273A2p5aD0id1A1z04D0o4cD0t10A1810D2a33A0sc1D2ed9D0282D1c08D0317A0raaA1xf8A21b4A0x50A1vd3D", "0c62A1725D0i08D0980A0l5aD0d40D0me2A0738A1db6D04a9A2a33D24b4D1tc0A01c9A1j17A055cD1524A0rd8D0wb4A1q9cD", "13a2A0h79D0l42D1z40A2q16D2j24A2me1A0f40D1bc1A1qc6D0r0cD0m14D0188A26c8A0s72A1n09D1m2bD1vbbD2df9A1566A", "0b40A2j28D0q71A2p73D1f95A1z20A0l5bD0r06D0311D1jf7A2edaA1sb0A1l91D1496D0yd8D2k44D0z6aA2b06A1604D10d6A", "0d83A2j2cD0c24D0ma0A2m07D0p62A21a0D2022D1a00A1ge0A2o00D1u36A0ta6D0z7aD27f6A1wd9D0rd8A2ed2D074aA1x2aA", "0ca2A0e5aD0j48D0i40A2m65D09e0A0b40D0r80A0u73A0k02D1f10A0006D0xa2D069cD1m6aA1cc2A1000D1j09D1u18A1q88A", "0lb2A1k67D134cD0t94A0nbaD2j61A24b4D2od0A2315D0i11A1d51D0g32A1ef4A1cb0D0vf8A2e59D0y13D10d9A2k80A1j07D", "0j80A0i26D0d43A2r0bD0p83D1706A1o68D1v29A13e0A2pb6A0b00D1a7aD1s20A1ba1A0x34D1ua1D0zc5D0u25A079aA1e03D", "0970A0m57D0e19D0kb3A0823D12d3A2i36A1100D2labD1p17A0n94A2ed9D0zaaA1n17D0655A0u2bD1523A1d00A1vd5D168cD", "0cd2A1i44D0lb2A1f5cD0f61A2a56D2pf0A1102D2j3aD2320A0758A0ud0D1d36A2220D0o00A0309D0s82A0y88A0r78D1x17D", "09c0A2834D0d49D1160D2b42A2h47D1da6D1776A2n5cD0se0A0b02D1u11A22e5A1470A1c06D0y30A0r20D2o26A0wa0A1e1aD", "0ic0A0l29D0h53A095bD0oe6A1f05D2i70D2r72D0k05A26a6A2ka4D0s24A0376A1s70A0241D0438A0177D2ec8D1040A1420D", "1184A137aD2m25D2561A2p6cD1fd5A0g22D0l31A1sb0A01a5A0t0bD0v90D2609D1q38D06faA1e17A00d5D2rf1A1wd3D0sd1A", "0ge3A1i48D0e55A2b06D0p86D1d22A0ca2A049aD0t52D2h64D0r51A022aD002aA2l77A1l13D0sd3D10f1A1ndbD0790A2kd0A", "1770A0m13D2760D2b21A2q66D0bd4A195aD1c41A1l92A0d48D29acD0af6A1v7aA2n0cD0xb4D0n18A1n09D0786A1447A0r05D", "2564A2j67D0eb2A0b0bD1a91A0806D2f94D2a00A1l23A2e72D2d01D0439D0u0aA05e3A1s65D1md7A2c43A0r30A07b2D2b30D", "1za2A091bD0d65D0h14A0q78D2r80A2b07D0873D0a41A2n60D2pf0A1he5A1u39A0419D2001D1e23D1605D1464A1s69A0r00A", "0l91A089bD1z39D1i32D1c68A2j14D2cc2A1oe0A1teaA0s6cD0f44A2b12A2676D1v06D0052A0r30A1g2bD1lb8A2k30D0zc0D", "1z23A1i29D0g25D2qa0A1o0cD1kd2A0q03D2l71D2700A1ba9A0847D2000D1sc7D1lf4A1mc3D298cD0755A1547A0467A160aA", "09b1A2a64D188aD0j90A0b66D2966A1f08D0fe1A0n16A2g3bD1b46A1u8aA0h10D0g02D1xd8A0s3aA1w22A1nd1D1jb8D1506D", "0g80A1119D0h77D0j44A0ke2A120bD1ob6A2114A0d11D1s84D22c2D0vc0A2d60A26c5D0t04D16baD1b31A0336D0s02A14d9A"];
var PLAYER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#004AAD">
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
.h3{margin:18px 0 6px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--navy)}
.hist{list-style:none;margin:0;padding:0;border-top:1px solid var(--line);max-height:264px;overflow:auto}
.hist li{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px}
.hist .when{flex:1;min-width:0;color:var(--muted);font-variant-numeric:tabular-nums;font-size:13px;line-height:1.3}
.hist .when em{display:block;font-style:normal;font-weight:700;color:var(--ink);font-size:14px}
.hist b{font-variant-numeric:tabular-nums;white-space:nowrap}
.hist .t{color:var(--muted);font-variant-numeric:tabular-nums;width:44px;text-align:right}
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
.cell.found{background:#CFE6FB;color:var(--navy-d)}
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
.score{display:flex;align-items:baseline;gap:8px;justify-content:center;margin:6px 0 2px}
.score b{font-size:64px;line-height:1;color:var(--navy);letter-spacing:-.02em}
.score span{font-size:22px;color:var(--muted);font-weight:600}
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
.shtext{width:100%;resize:vertical;font-size:14px;line-height:1.4;min-height:104px}
.shgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
.shgrid a,.shgrid button{display:flex;align-items:center;justify-content:center;min-height:44px;border:0;border-radius:10px;color:#fff;font-weight:700;font-size:14px;text-decoration:none;padding:0 6px;text-align:center}
.sh-wa{background:#128C4B}.sh-fb{background:#1877F2}.sh-ig{background:linear-gradient(45deg,#C13584,#E1306C 55%,#F77737)}
.sh-x{background:#111}.sh-tg{background:#1D8DC4}.sh-li{background:#0A66C2}
.spin{display:inline-block;width:16px;height:16px;border:2.5px solid currentColor;border-right-color:transparent;border-radius:50%;animation:sp .7s linear infinite;vertical-align:-3px;margin-right:8px}
@keyframes sp{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
footer{text-align:center;font-size:12px;color:var(--muted);padding:18px 14px 26px}
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <img class="logo" src="data:image/png;base64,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" alt="The Excelist - Educate, Elevate, Excel">
  <div class="who" id="who" hidden></div>
</div></header>

<main class="wrap">

  <!-- 1. ARN login -->
  <section class="card" id="s-login">
    <p class="kicker">For Mutual Fund Distributors</p>
    <h1>FinPlay</h1>
    <p class="muted">Two games on mutual fund distribution: the Financial Crossword with 10 Across and 10 Down clues, and the Financial Word Search with 15 hidden words. You get a brand-new puzzle every time you play.</p>
    <form id="f-login" autocomplete="off" novalidate>
      <label for="arn">Enter your ARN number</label>
      <div class="arnbox"><span>ARN-</span><input id="arn" inputmode="numeric" pattern="[0-9]*" maxlength="9" placeholder="e.g. 123456" required></div>
      <label for="em">Email ID registered with your ARN</label>
      <input class="field" id="em" type="email" inputmode="email" maxlength="120" autocomplete="email" placeholder="As per AMFI records" required>
      <p class="small muted" style="margin:8px 0 0">Your ARN and email ID are checked against AMFI records.</p>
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

  <!-- 2. Dashboard: details, past games, start -->
  <section class="card" id="s-confirm" hidden>
    <h2 id="c-name"></h2>
    <ul class="facts">
      <li><span>ARN</span><b id="c-arn"></b></li>
      <li><span>Mobile</span><b id="c-mobile"></b></li>
      <li><span>Email</span><b id="c-email"></b></li>
      <li><span>City</span><b id="c-city"></b></li>
      <li><span>ARN valid till</span><b id="c-valid"></b></li>
      <li id="c-bestrow" hidden><span>Crossword best</span><b id="c-best"></b></li>
      <li id="c-wsrow" hidden><span>Word Search best</span><b id="c-wsbest"></b></li>
    </ul>
    <ul class="rules">
      <li>Crossword: tap a square and type. Tap the same square again to switch between Across and Down.</li>
      <li>Word Search: read the clue, then drag over the word in the grid. Words run across or down.</li>
      <li>The timer starts as soon as the puzzle opens. You are ranked on correct words first, then on time taken.</li>
      <li>After you submit, the right answers are shown. Every game is saved under "Your games".</li>
    </ul>
    <button class="btn" id="b-start">Play Financial Crossword</button>
    <button class="btn" id="b-startws" style="margin-top:10px">Play Word Search</button>
    <div class="msg" id="m-confirm" hidden role="alert"></div>
    <div id="hist-box" hidden>
      <h3 class="h3">Your games</h3>
      <ul class="hist" id="hist"></ul>
    </div>
    <button class="btn ghost" id="b-notme" style="margin-top:16px">Log out</button>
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

  <!-- 4. Result -->
  <section id="s-result" hidden>
    <div class="card center">
      <p class="kicker" id="r-kicker">Crossword submitted</p>
      <div class="score"><b id="r-score">0</b><span id="r-total">/ 20 words correct</span></div>
      <div class="trio">
        <div class="stat">Time taken<b id="r-time"></b></div>
        <div class="stat"><span id="r-cells-l">Squares correct</span><b id="r-cells"></b></div>
        <div class="stat">Your best<b id="r-best"></b></div>
      </div>
      <p class="small muted" id="r-note" style="margin-top:10px"></p>
      <button class="btn" id="b-again">Play a new crossword</button>
      <button class="btn share" id="b-share">Share my result</button>
      <button class="btn ghost" id="b-dash">Back to my games</button>
      <button class="btn ghost" id="b-exit">Log out</button>
      <div class="msg" id="m-result" hidden role="alert"></div>
    </div>
    <div class="play" style="margin-bottom:10px">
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
    <h2 id="sh-title">Share your result</h2>
    <img class="shimg" id="sh-img" alt="Picture of your result">
    <label for="sh-text" style="margin-top:0">Your message (you can edit it)</label>
    <textarea class="field shtext" id="sh-text" rows="5"></textarea>
    <div class="shgrid">
      <a class="sh-wa" id="sh-wa" target="_blank" rel="noopener">WhatsApp</a>
      <a class="sh-fb" id="sh-fb" target="_blank" rel="noopener">Facebook</a>
      <button class="sh-ig" id="sh-ig" type="button">Instagram</button>
      <a class="sh-x" id="sh-x" target="_blank" rel="noopener">X</a>
      <a class="sh-tg" id="sh-tg" target="_blank" rel="noopener">Telegram</a>
      <a class="sh-li" id="sh-li" target="_blank" rel="noopener">LinkedIn</a>
    </div>
    <p class="small muted" style="margin:10px 0 0">Facebook, Instagram and LinkedIn do not accept a ready-made message. Your message is copied when you tap them, so you can paste it into the post.</p>
    <button class="btn" id="sh-native">Share picture from this phone</button>
    <button class="btn ghost" id="sh-save">Save picture</button>
    <button class="btn ghost" id="sh-copy">Copy message</button>
    <div class="msg info" id="sh-msg" hidden role="status"></div>
    <button class="btn ghost" id="sh-close">Close</button>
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
var S = null;          // current game: {game:'cw'|'ws', arn, d, session, attemptId, token, puzzle, fills | found, t0}
var D = null;          // logged-in distributor profile
var SESSION = null;    // proof of login, given by the server once ARN + email ID match AMFI data
var cur = {r:0,c:0}, dir = 'A', cells = [], entries = [], timer = null, busy = false;

function store(v){ try{ if(v) localStorage.setItem(SAVE_KEY, JSON.stringify(v)); else localStorage.removeItem(SAVE_KEY); }catch(e){} }
function load(){ try{ return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); }catch(e){ return null; } }

function post(path, data){
  return fetch(API + path, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(data)})
    .then(function(res){ return res.json().catch(function(){ return {ok:false, message:'Unexpected reply from server.'}; }); })
    .catch(function(){ return {ok:false, code:'NET', message:'No internet connection. Please check and try again.'}; });
}
function show(id){
  ['s-login','s-confirm','s-game','s-ws','s-result'].forEach(function(s){ $(s).hidden = s !== id; });
  document.body.classList.toggle('playing', id === 's-game' || id === 's-ws');
  $('dock').hidden = id !== 's-game';
  window.scrollTo(0,0);
}
function msg(id, text, info){ var m = $(id); m.hidden = !text; m.textContent = text || ''; m.classList.toggle('info', !!info); }
function setBusy(btn, on, label){
  busy = on; btn.disabled = on;
  if(on){ btn.dataset.label = btn.textContent; btn.innerHTML = '<span class="spin"' + (label ? '' : ' style="margin-right:0"') + '></span>' + label; }
  else if(btn.dataset.label){ btn.textContent = btn.dataset.label; }
}
function mmss(sec){ sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec/60), s = sec%60; return (m<10?'0':'')+m+':'+(s<10?'0':'')+s; }
function fmtWhen(iso){ var d = new Date(Date.parse(iso) + 19800000).toISOString(); return d.slice(8,10)+'-'+d.slice(5,7)+'-'+d.slice(0,4)+' '+d.slice(11,16); }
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
    if(res.ok){ SESSION = res.session; dashboard(res.d, res.games); return; }
    msg('m-login', res.message || 'Could not fetch details. Please try again.');
    if(res.code === 'AMFI_DOWN' && res.manual) $('f-manual').hidden = false;
  });
});
$('f-manual').addEventListener('submit', function(ev){
  ev.preventDefault(); if(busy) return;
  setBusy($('b-manual'), true, 'Please wait');
  post('/api/manual', {arn:$('arn').value, name:$('mn').value, mobile:$('mm').value, email:$('em').value}).then(function(res){
    setBusy($('b-manual'), false);
    if(res.ok){ msg('m-login',''); SESSION = res.session; dashboard(res.d, res.games); } else msg('m-login', res.message || 'Please check your details.');
  });
});
function dashboard(d, games){
  D = d;
  $('c-name').textContent = d.name || ('ARN-' + d.arn);
  $('c-arn').textContent = 'ARN-' + d.arn;
  $('c-mobile').textContent = d.mobile || '-';
  $('c-email').textContent = d.email || '-';
  $('c-city').textContent = d.city || '-';
  $('c-valid').textContent = fmtDate(d.validTill);
  if(d.expired){ var t = document.createElement('span'); t.className = 'tag'; t.textContent = 'Expired'; $('c-valid').appendChild(t); }
  $('c-wsrow').hidden = !d.wsPlays;
  if(d.wsPlays) $('c-wsbest').textContent = d.wsBest + ' / 15 in ' + mmss(d.wsTime) + ' (' + d.wsPlays + (d.wsPlays===1?' game':' games') + ')';
  $('c-bestrow').hidden = !d.plays;
  if(d.plays) $('c-best').textContent = d.bestCorrect + ' / 20 in ' + mmss(d.bestTime) + ' (' + d.plays + (d.plays===1?' game':' games') + ')';
  // past games, newest first
  var list = $('hist'); list.innerHTML = '';
  (games || []).forEach(function(g){
    var li = document.createElement('li');
    var w = document.createElement('span'); w.className = 'when'; var gm = document.createElement('em'); gm.textContent = g.game === 'wordsearch' ? 'Word Search' : 'Crossword'; w.appendChild(gm); w.appendChild(document.createTextNode(fmtWhen(g.at))); li.appendChild(w);
    if(g.submitted){
      var b = document.createElement('b'); b.textContent = g.correct + '/' + g.total; li.appendChild(b);
      var t = document.createElement('span'); t.className = 't'; t.textContent = mmss(g.timeSec); li.appendChild(t);
      var v = document.createElement('button'); v.type = 'button'; v.textContent = 'View'; v.dataset.id = g.id; v.setAttribute('aria-label', 'View answers of the game played on ' + fmtWhen(g.at)); li.appendChild(v);
    } else {
      var n = document.createElement('span'); n.className = 'ns'; n.textContent = 'Not submitted'; li.appendChild(n);
    }
    list.appendChild(li);
  });
  $('hist-box').hidden = !(games && games.length);
  $('who').hidden = false; $('who').innerHTML = ''; var nb = document.createElement('b'); nb.textContent = d.name || ''; $('who').appendChild(nb); $('who').appendChild(document.createTextNode('ARN-' + d.arn));
  msg('m-confirm','');
  show('s-confirm');
}
function logout(){ D = null; S = null; SESSION = null; $('who').hidden = true; $('arn').value = ''; $('em').value = ''; msg('m-login',''); show('s-login'); }
// reopen the dashboard with fresh history
function openDashboard(btn, msgId){
  if(busy || !D) return;
  setBusy(btn, true, 'Loading your games');
  post('/api/history', {arn:D.arn, session:SESSION}).then(function(res){
    setBusy(btn, false);
    if(res.ok) dashboard(res.d, res.games); else if(res.code === 'LOGIN') logout(); else msg(msgId, res.message || 'Could not load. Please try again.');
  });
}
$('hist').addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b || busy) return;
  setBusy(b, true, '');
  b.setAttribute('aria-busy', 'true');
  post('/api/review', {arn:D.arn, session:SESSION, attemptId:+b.dataset.id}).then(function(res){
    setBusy(b, false); b.removeAttribute('aria-busy');
    if(!res.ok) msg('m-confirm', res.message || 'Could not open this game.');
    else if(res.game === 'wordsearch') showResultWS(res, res.puzzle, res.playedAt);
    else showResult(res, res.puzzle, res.fills, res.playedAt);
  });
});
$('b-dash').addEventListener('click', function(){ openDashboard($('b-dash'), 'm-result'); });
$('b-notme').addEventListener('click', logout);
var lastGame = 'crossword';
$('b-start').addEventListener('click', function(){ startGame($('b-start'), 'm-confirm', 'crossword'); });
$('b-startws').addEventListener('click', function(){ startGame($('b-startws'), 'm-confirm', 'wordsearch'); });
$('b-again').addEventListener('click', function(){ startGame($('b-again'), 'm-result', lastGame); });
$('b-exit').addEventListener('click', logout);

function startGame(btn, msgId, game){
  if(busy || !D) return;
  setBusy(btn, true, game === 'wordsearch' ? 'Preparing a new word search' : 'Preparing a new crossword');
  post('/api/start', {arn:D.arn, session:SESSION, game:game}).then(function(res){
    setBusy(btn, false);
    if(!res.ok){ if(res.code === 'LOGIN'){ logout(); msg('m-login', res.message); } else msg(msgId, res.message || 'Could not start. Please try again.'); return; }
    var p = res.puzzle;
    S = {game: res.game === 'wordsearch' ? 'ws' : 'cw', arn:D.arn, d:D, session:SESSION, attemptId:res.attemptId, token:res.token, puzzle:p, t0:Date.now()};
    if(S.game === 'ws'){ S.found = []; store(S); openWS(); return; }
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
function tick(){ if(S){ var t = mmss((Date.now() - S.t0)/1000); $('g-time').textContent = t; $('w-time').textContent = t; } }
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
function wsShowFound(f){
  wsEach(f, function(el){ el.classList.add('found'); });
  var li = $('w-clues').children[f.i]; if(!li || li.classList.contains('ok')) return;
  li.classList.add('ok');
  var a = document.createElement('span'); a.className = 'ans'; a.textContent = wsWord(f); li.querySelector('.t').appendChild(a);
  li.querySelector('.mark').textContent = '\\u2713';
}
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
  lastShare = {ws:true, correct:res.correctWords, total:total, timeSec:res.timeSec};
  $('r-kicker').textContent = playedAt ? ('Word Search played on ' + fmtWhen(playedAt)) : 'Word Search submitted';
  $('r-score').textContent = res.correctWords;
  $('r-total').textContent = '/ ' + total + ' words found';
  $('r-time').textContent = mmss(res.timeSec);
  $('r-cells-l').textContent = 'Words missed'; $('r-cells').textContent = total - res.correctWords;
  $('r-best').textContent = res.bestCorrect + '/' + total;
  $('r-note').textContent = res.correctWords === total ? 'All words found. Well done!' : 'Blue words were found, red words were missed. The right answer is shown under every clue.';
  $('b-again').textContent = 'Play a new word search';
  msg('m-result','');
  var host = $('rgrid'); host.className = 'grid ws'; host.onclick = null;
  var cells = wsDraw(host, p.grid).cells;
  res.entries.forEach(function(e){ if(e.ok || e.r == null) return; for(var i=0;i<e.len;i++) cells[e.r + (e.d==='D'?i:0)][e.c + (e.d==='A'?i:0)].classList.add('wrong'); });
  res.entries.forEach(function(e){ if(!e.ok || e.r == null) return; for(var i=0;i<e.len;i++){ var el = cells[e.r + (e.d==='D'?i:0)][e.c + (e.d==='A'?i:0)]; el.classList.remove('wrong'); el.classList.add('found'); } });
  $('r-hA').textContent = 'Clues'; $('r-colD').hidden = true; $('r-clues').classList.add('one');
  var ol = $('rl-A'); ol.innerHTML = ''; ol.onclick = null;
  res.entries.forEach(function(e){
    var li = document.createElement('li'); li.className = e.ok ? 'ok' : 'no';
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
  if(S.game === 'ws'){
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
  var data = {attemptId:S.attemptId, token:S.token};
  if(S.game === 'ws') data.found = S.found.map(function(f){ return {r:f.r, c:f.c, d:f.d, len:f.len}; });
  else data.fills = S.fills.map(function(row){ return row.map(function(ch){ return ch || '-'; }).join(''); });
  post('/api/submit', data).then(function(res){
    setBusy($('mo-yes'), false);
    if(!res.ok){ msg('m-modal', (res.message || 'Could not submit.') + ' Your answers are safe on this device - please try again.'); return; }
    $('modal').hidden = true; clearInterval(timer); store(null);
    var done = S; S = null;
    if(done.game === 'ws') showResultWS(res, done.puzzle, null); else showResult(res, done.puzzle, done.fills, null);
  });
});
// fills: what was typed, as rows (arrays or strings). playedAt is set when an old game is reopened.
function showResult(res, p, fills, playedAt){
  var typed = function(r, c){ var ch = (typeof fills[r] === 'string' ? fills[r].charAt(c) : (fills[r] || [])[c]) || ''; return /[A-Za-z]/.test(ch) ? ch.toUpperCase() : ''; };
  lastGame = 'crossword';
  lastShare = {ws:false, correct:res.correctWords, total:res.totalWords, timeSec:res.timeSec};
  $('r-kicker').textContent = playedAt ? ('Crossword played on ' + fmtWhen(playedAt)) : 'Crossword submitted';
  $('r-cells-l').textContent = 'Squares correct'; $('r-hA').textContent = 'Across'; $('r-colD').hidden = false; $('r-clues').classList.remove('one');
  $('rgrid').className = 'grid'; $('b-again').textContent = 'Play a new crossword';
  $('r-score').textContent = res.correctWords;
  $('r-total').textContent = '/ ' + res.totalWords + ' words correct';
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
var lastShare = null, shareBlob = null;
// the address people are invited to play at: this page, unless window.FX_SHARE_URL names another
function shareUrl(){ return window.FX_SHARE_URL || (location.origin + location.pathname); }
function shareMessage(){
  var s = lastShare, all = s.correct === s.total;
  var did = s.ws
    ? (all ? 'I found all ' + s.total + ' hidden words in the Financial Word Search on FinPlay' : 'I found ' + s.correct + ' of ' + s.total + ' hidden words in the Financial Word Search on FinPlay')
    : (all ? 'I solved all ' + s.total + ' words of the Financial Crossword on FinPlay' : 'I solved ' + s.correct + ' of ' + s.total + ' words of the Financial Crossword on FinPlay');
  return did + ' by The Excelist in ' + mmss(s.timeSec) + '. Mutual fund distributors, can you beat my ' + (all ? 'time' : 'score') + '?\\nPlay here: ' + shareUrl() + '\\n#FinPlay #MutualFunds #MFD #TheExcelist';
}
// a square picture of the result, for Instagram, WhatsApp Status and the like
function shareCard(){
  var s = lastShare, all = s.correct === s.total, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 1080; c.height = 1080;
  var font = function(px, bold){ x.font = (bold ? '800 ' : '500 ') + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; };
  x.fillStyle = '#F2F6FC'; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = '#fff'; x.fillRect(50, 50, 980, 980);
  x.fillStyle = '#004AAD'; x.fillRect(50, 50, 980, 14); x.fillRect(50, 916, 980, 114);
  var logo = $('who').parentNode.querySelector('.logo');
  try{ if(logo && logo.naturalWidth){ var w = 560, h = w * logo.naturalHeight / logo.naturalWidth; x.drawImage(logo, 540 - w/2, 110, w, h); } }catch(e){}
  x.textAlign = 'center';
  x.fillStyle = '#0B1F3A'; font(64, true); x.fillText('FinPlay', 540, 318);
  x.fillStyle = '#004AAD'; font(38, true); x.fillText(s.ws ? 'FINANCIAL WORD SEARCH' : 'FINANCIAL CROSSWORD', 540, 372);
  if(all){
    x.fillStyle = '#FFD452'; x.fillRect(310, 396, 460, 58);
    x.fillStyle = '#0B1F3A'; font(32, true); x.fillText(s.ws ? 'ALL WORDS FOUND' : 'ALL WORDS SOLVED', 540, 436);
  }
  x.fillStyle = '#004AAD'; font(230, true); x.fillText(s.correct + '/' + s.total, 540, 650);
  x.fillStyle = '#5B6B82'; font(44, false); x.fillText(s.ws ? 'words found' : 'words correct', 540, 716);
  x.fillStyle = '#0B1F3A'; font(50, true); x.fillText('Time taken  ' + mmss(s.timeSec), 540, 796);
  if(D){
    var name = D.name || ''; font(38, true);
    while(name.length > 4 && x.measureText(name).width > 880) name = name.slice(0, -2);
    if(name !== (D.name || '')) name += '...';
    x.fillText(name, 540, 856);
    x.fillStyle = '#5B6B82'; font(32, false); x.fillText('ARN-' + D.arn, 540, 898);
  }
  x.fillStyle = '#fff'; font(34, true); x.fillText('For Mutual Fund Distributors  |  Educate - Elevate - Excel', 540, 985);
  return c;
}
function shareLinks(){
  var text = $('sh-text').value, url = shareUrl(), e = encodeURIComponent;
  $('sh-wa').href = 'https://wa.me/?text=' + e(text);
  $('sh-fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + e(url);
  $('sh-x').href = 'https://twitter.com/intent/tweet?text=' + e(text);
  $('sh-tg').href = 'https://t.me/share/url?url=' + e(url) + '&text=' + e(text.replace(url, '').replace(/\\n+/g, ' ').trim());
  $('sh-li').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + e(url);
}
function shareNote(text){ msg('sh-msg', text, true); }
function copyMessage(then){
  var text = $('sh-text').value, ok = function(){ if(then) then(true); }, no = function(){
    var done = false; try{ $('sh-text').focus(); $('sh-text').select(); done = document.execCommand('copy'); }catch(e){}
    if(then) then(done);
  };
  try{ navigator.clipboard.writeText(text).then(ok, no); }catch(e){ no(); }
}
function canShareFile(){
  try{ return !!(shareBlob && navigator.share && navigator.canShare && navigator.canShare({files:[new File([shareBlob], 'result.png', {type:'image/png'})]})); }catch(e){ return false; }
}
function sharePicture(){
  var file = new File([shareBlob], 'finplay-result.png', {type:'image/png'});
  navigator.share({files:[file], text:$('sh-text').value}).catch(function(){});
}
$('b-share').addEventListener('click', function(){
  if(!lastShare) return;
  var c = shareCard(); shareBlob = null;
  $('sh-img').src = c.toDataURL('image/png');
  if(c.toBlob) c.toBlob(function(b){ shareBlob = b; $('sh-native').hidden = !canShareFile(); });
  $('sh-text').value = shareMessage(); shareLinks(); msg('sh-msg','');
  $('sh-native').hidden = true;
  $('share').hidden = false;
});
$('sh-text').addEventListener('input', shareLinks);
$('sh-close').addEventListener('click', function(){ $('share').hidden = true; });
$('share').addEventListener('click', function(ev){ if(ev.target === $('share')) $('share').hidden = true; });
$('sh-copy').addEventListener('click', function(){ copyMessage(function(ok){ shareNote(ok ? 'Message copied.' : 'Could not copy. Select the message and copy it by hand.'); }); });
// these three open with only the link: the message is copied so it can be pasted into the post
['sh-fb','sh-li'].forEach(function(id){ $(id).addEventListener('click', function(){ copyMessage(function(ok){ if(ok) shareNote('Message copied. Paste it into your post.'); }); }); });
$('sh-ig').addEventListener('click', function(){
  if(canShareFile()){ copyMessage(); sharePicture(); return; }
  copyMessage(function(ok){ shareNote((ok ? 'Message copied. ' : '') + 'Now save the picture (press and hold it) and post it on Instagram.'); });
});
$('sh-native').addEventListener('click', function(){ if(canShareFile()) sharePicture(); });
$('sh-save').addEventListener('click', function(){
  if(!shareBlob){ shareNote('Press and hold the picture to save it.'); return; }
  var a = document.createElement('a'); a.href = URL.createObjectURL(shareBlob); a.download = 'finplay-result.png';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
});

/* ---------------- resume an unfinished game after a refresh ---------------- */
var saved = load();
if(saved && saved.puzzle && saved.attemptId && Date.now() - saved.t0 < 6*3600*1000){ S = saved; if(S.game === 'ws') openWS(); else { S.game = 'cw'; openGame(); } }
else { store(null); show('s-login'); }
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
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0 0}
.tile{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px}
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
    <div class="tiles" id="tiles"></div>
    <div class="tabs" role="tablist">
      <button data-tab="leaderboard" class="on">Leaderboard</button>
      <button data-tab="attempts">All games</button>
      <button data-tab="players">Distributors onboarded</button>
    </div>
    <div class="tools">
      <label id="game-l">Game
        <select class="field" id="game"><option value="">All games</option><option value="crossword">Crossword</option><option value="wordsearch">Word Search</option></select>
      </label>
      <label>Period
        <select class="field" id="period"><option value="day">One day</option><option value="all">All time</option></select>
      </label>
      <input class="field" type="date" id="date">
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
function gname(g){ return g === 'wordsearch' ? 'Word Search' : 'Crossword'; }
// the leaderboard is always for one game; the other lists can show all games
function syncGame(){
  $('game-l').hidden = tab === 'players';
  var all = $('game').options[0]; all.hidden = all.disabled = tab === 'leaderboard';
  if(tab === 'leaderboard' && !$('game').value) $('game').value = 'crossword';
}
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
function enter(){ $('s-login').hidden = true; $('s-app').hidden = false; $('b-logout').hidden = false; $('date').value = todayIst(); syncGame(); refresh(); }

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
    var c = o.day.crossword, w = o.day.wordsearch, tc = o.total.crossword, tw = o.total.wordsearch;
    var avg = function(x){ return x.avg_score == null ? '-' : x.avg_score; };
    var t = [
      ['Playing today', o.players, (c.started + w.started) + ' games started'],
      ['Crossword today', c.submitted, 'submitted, average ' + avg(c) + ' of 20, ' + c.perfect + ' perfect'],
      ['Word Search today', w.submitted, 'submitted, average ' + avg(w) + ' of 15, ' + w.perfect + ' perfect'],
      ['Distributors onboarded', o.all.registered, o.all.played + ' have submitted a game'],
      ['Games in total', tc.started + tw.started, tc.submitted + ' crosswords and ' + tw.submitted + ' word searches submitted'],
      ['Rewarded', o.all.rewarded, 'marked by admin'],
    ];
    $('tiles').innerHTML = t.map(function(x){ return '<div class="tile"><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></div>'; }).join('');
  }).catch(function(){});
}
function loadTable(){
  api(query(['page=' + page, 'size=' + SIZE])).then(function(res){
    if(!res.ok) return;
    var rows = res.rows, h = '';
    lastCount = rows.length;
    if(tab === 'leaderboard'){
      h = '<tr><th>Rank</th><th>Distributor</th><th>Contact</th><th class="num">' + (res.game === 'wordsearch' ? 'Word Search' : 'Crossword') + ' best</th><th class="num">Time</th><th class="num">Games</th><th>Achieved (IST)</th><th>Reward</th></tr>' +
        rows.map(function(r){ return '<tr><td class="rank">' + r.rank + '</td><td>' + who(r) + '</td><td>' + contact(r) + '</td><td class="num"><b>' + r.correct + '</b> / ' + res.total + '</td><td class="num">' + mmss(r.time_sec) + '</td><td class="num">' + r.plays + '</td><td>' + ist(r.at) + '</td><td><label style="white-space:nowrap"><input type="checkbox" data-reward="' + esc(r.arn) + '"' + (r.rewarded ? ' checked' : '') + '> Rewarded</label></td></tr>'; }).join('');
    } else if(tab === 'attempts'){
      h = '<tr><th>Distributor</th><th>Game</th><th>Started (IST)</th><th>Status</th><th class="num">Correct words</th><th class="num">Squares filled</th><th class="num">Squares correct</th><th class="num">Time</th></tr>' +
        rows.map(function(r){ var s = r.status === 'submitted'; return '<tr class="click" data-attempt="' + r.id + '"><td>' + who(r) + '</td><td>' + gname(r.game) + '</td><td>' + ist(r.started_at) + '</td><td>' + (s ? '<span class="pill ok">Submitted</span>' : '<span class="pill na">Not submitted</span>') + '</td><td class="num">' + (s ? '<b>' + r.correct_words + '</b> / ' + r.total_words : '-') + '</td><td class="num">' + (s && r.total_cells ? r.filled_cells + ' / ' + r.total_cells : '-') + '</td><td class="num">' + (s && r.total_cells ? r.correct_cells + ' / ' + r.total_cells : '-') + '</td><td class="num">' + (s ? mmss(r.time_sec) : '-') + '</td></tr>'; }).join('');
    } else {
      h = '<tr><th>Distributor</th><th>Contact</th><th>ARN valid till</th><th>Last game (IST)</th><th class="num">Started</th><th class="num">Submitted</th><th class="num">Crossword best</th><th class="num">Word Search best</th></tr>' +
        rows.map(function(r){ return '<tr><td>' + who(r) + '</td><td>' + contact(r) + '</td><td>' + esc((r.valid_till || '-').slice(0,10)) + '</td><td>' + ist(r.last_login) + '</td><td class="num">' + r.logins + '</td><td class="num">' + (r.plays + r.ws_plays) + '</td><td class="num">' + (r.plays ? r.best_correct + ' / 20 in ' + mmss(r.best_time) : '-') + '</td><td class="num">' + (r.ws_plays ? r.ws_best + ' / 15 in ' + mmss(r.ws_time) : '-') + '</td></tr>'; }).join('');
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
    var ws = a.game === 'wordsearch';
    $('detail').innerHTML = '<h2>' + esc(a.name) + ' <span class="muted">ARN-' + esc(a.arn) + ' &middot; ' + gname(a.game) + '</span></h2>' +
      '<p class="muted small">Started ' + ist(a.started_at) + (s ? ' &middot; submitted ' + ist(a.submitted_at) + ' &middot; time ' + mmss(a.time_sec) + ' &middot; <b>' + a.correctWords + ' of ' + a.totalWords + '</b> words ' + (ws ? 'found' : 'correct') : ' &middot; not submitted') + '</p>' +
      '<div class="tablebox"><table><tr><th>No.</th><th>Clue</th><th>Correct answer</th><th>' + (ws ? 'Found by distributor' : 'Typed by distributor') + '</th><th></th></tr>' +
      a.entries.map(function(e){ return '<tr><td><b>' + e.n + (ws ? '' : (e.d === 'A' ? ' Across' : ' Down')) + '</b></td><td>' + esc(e.clue) + '</td><td><b>' + esc(e.answer) + '</b></td><td>' + (s ? esc(e.typed || '-') : '-') + '</td><td>' + (s ? (e.ok ? '<span class="pill ok">' + (ws ? 'Found' : 'Correct') + '</span>' : '<span class="pill no">' + (ws ? 'Missed' : 'Wrong') + '</span>') : '') + '</td></tr>'; }).join('') + '</table></div>';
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
var AMFI_URL = "https://www.amfiindia.com/api/distributor-agent?strOpt=ALL&search=";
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
      if (!path.startsWith("/api/")) return new Response("Not found", { status: 404 });
      if (!env.DB) return fail("SETUP", "FinPlay setup is not finished: its own database (where players, games and scores are saved) has not been added yet. This is not an AMFI problem. Organiser: see README, Option A, step 1.", 500);
      if (path.startsWith("/api/admin/")) return await adminApi(request, env, url, path.slice(11));
      if (request.method !== "POST") return fail("METHOD", "Use POST.", 405);
      const body = await request.json().catch(() => ({}));
      if (path === "/api/lookup") return await apiLookup(env, body);
      if (path === "/api/manual") return await apiManual(env, body);
      if (path === "/api/start") return await apiStart(env, body);
      if (path === "/api/history") return await apiHistory(env, body);
      if (path === "/api/review") return await apiReview(env, body);
      if (path === "/api/submit") return await apiSubmit(env, body);
      return fail("NOT_FOUND", "Unknown request.", 404);
    } catch (err) {
      console.error(err && err.stack || err);
      return fail("SERVER", "Something went wrong. Please try again.", 500);
    }
  }
};
async function hmac(env, text) {
  const secret = env.SECRET || env.ADMIN_PASSWORD || "change-me";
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
    `SELECT id, game, started_at, status, correct_words, total_words, time_sec FROM attempts WHERE arn = ? ORDER BY id DESC LIMIT 40`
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
async function amfiLookup(digits) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8e3);
  try {
    const res = await fetch(AMFI_URL + encodeURIComponent(digits.padStart(4, "0")) + "&pageSize=50", {
      signal: ctl.signal,
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (FinPlay; The Excelist)" }
    });
    if (!res.ok) throw new Error("AMFI HTTP " + res.status);
    const data = await res.json();
    if (!data || !Array.isArray(data.data)) throw new Error("AMFI unexpected reply");
    return data.data.find((r) => cleanArn(r.ARN) === digits) || null;
  } finally {
    clearTimeout(timer);
  }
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
    const v = [
      String(rec.ARNHolderName || "").replace(/\s+/g, " ").trim(),
      String(rec.Email || "").trim(),
      String(rec.TelephoneNumber_O || "").trim(),
      String(rec.TelephoneNumber_R || "").trim(),
      String(rec.City || "").trim(),
      String(rec.Pin || "").trim(),
      String(rec.Address || "").replace(/["\s]+/g, " ").trim(),
      rec.ARNValidFrom || null,
      rec.ARNValidTill || null,
      String(rec.KYDCompliant || "").trim()
    ];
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
  const game = body.game === "wordsearch" ? "wordsearch" : "crossword";
  const recent = await env.DB.prepare("SELECT layout FROM attempts WHERE arn = ? ORDER BY id DESC LIMIT 2").bind(digits).all();
  const avoid = /* @__PURE__ */ new Set();
  for (const a of recent.results || []) for (const e of entriesOf(a.layout)) avoid.add(e.w);
  for (let attempt = 0; attempt < 4; attempt++) {
    let layoutStr;
    if (game === "wordsearch") {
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
    return json({
      ok: true,
      attemptId: id,
      token,
      game,
      puzzle: game === "wordsearch" ? wordSearchForPlayer(layoutStr, token) : puzzleForPlayer(layoutStr)
    });
  }
  return fail("BUSY", "Could not prepare a new puzzle. Please try again.", 503);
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
  const ws = a.game === "wordsearch";
  let fills, timeSec, submittedAt;
  if (a.status === "open") {
    fills = ws ? (Array.isArray(body.found) ? body.found : []).slice(0, 80).map((f) => ({ r: Number(f && f.r) | 0, c: Number(f && f.c) | 0, d: f && f.d === "D" ? "D" : "A", len: Number(f && f.len) | 0 })) : Array.isArray(body.fills) ? body.fills.slice(0, 40).map((s2) => String(s2).slice(0, 40)) : [];
    submittedAt = nowIso();
    timeSec = Math.max(1, Math.round((Date.parse(submittedAt) - Date.parse(a.started_at)) / 1e3));
  } else {
    fills = JSON.parse(a.answers || "[]");
    timeSec = a.time_sec;
    submittedAt = a.submitted_at;
  }
  const s = ws ? scoreWS(a.layout, fills) : score(a.layout, fills);
  if (a.status === "open") {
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
  const d = await env.DB.prepare("SELECT plays, best_correct, best_time, ws_plays, ws_best, ws_time FROM distributors WHERE arn = ?").bind(a.arn).first() || {};
  const reveal = flag(env, "REVEAL_ANSWERS", "1");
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
  const game = gameParam === "wordsearch" || gameParam === "crossword" ? gameParam : "";
  const gameName = (g) => g === "wordsearch" ? "Word Search" : "Crossword";
  if (action === "overview") {
    const t = istDay(todayIst());
    const perGame = `game, COUNT(*) AS started, COALESCE(SUM(status = 'submitted'), 0) AS submitted,
        ROUND(AVG(CASE WHEN status = 'submitted' THEN correct_words END), 1) AS avg_score,
        COALESCE(SUM(status = 'submitted' AND correct_words = total_words), 0) AS perfect`;
    const [all, total, today, players] = await DB.batch([
      DB.prepare(`SELECT COUNT(*) AS registered, COALESCE(SUM(plays > 0 OR ws_plays > 0), 0) AS played,
                    COALESCE(SUM(rewarded), 0) AS rewarded, COALESCE(SUM(source = 'manual'), 0) AS manual FROM distributors`),
      DB.prepare(`SELECT ${perGame} FROM attempts GROUP BY game`),
      DB.prepare(`SELECT ${perGame} FROM attempts WHERE started_at >= ? AND started_at < ? GROUP BY game`).bind(t[0], t[1]),
      DB.prepare(`SELECT COUNT(DISTINCT arn) AS players FROM attempts WHERE started_at >= ? AND started_at < ?`).bind(t[0], t[1])
    ]);
    const split = (rows) => {
      const out = { crossword: { started: 0, submitted: 0, avg_score: null, perfect: 0 }, wordsearch: { started: 0, submitted: 0, avg_score: null, perfect: 0 } };
      for (const r of rows || []) if (out[r.game]) out[r.game] = r;
      return out;
    };
    return json({ ok: true, today: todayIst(), all: all.results[0], total: split(total.results), day: split(today.results), players: players.results[0].players });
  }
  if (action === "leaderboard") {
    const lbGame = game || "crossword";
    const total = lbGame === "wordsearch" ? 15 : 20;
    const k = lbGame === "wordsearch" ? { plays: "ws_plays", best: "ws_best", time: "ws_time", at: "ws_at" } : { plays: "plays", best: "best_correct", time: "best_time", at: "best_at" };
    const best = day ? `SELECT arn, correct_words AS correct, time_sec, submitted_at AS at, plays FROM (
           SELECT arn, correct_words, time_sec, submitted_at,
             ROW_NUMBER() OVER (PARTITION BY arn ORDER BY correct_words DESC, time_sec ASC) AS rn,
             COUNT(*) OVER (PARTITION BY arn) AS plays
           FROM attempts WHERE status = 'submitted' AND game = ?7 AND started_at >= ?1 AND started_at < ?2) WHERE rn = 1` : `SELECT arn, ${k.best} AS correct, ${k.time} AS time_sec, ${k.at} AS at, ${k.plays} AS plays FROM distributors WHERE ${k.plays} > 0 AND ?1 = ?1 AND ?2 = ?2 AND ?7 = ?7`;
    const sql = `SELECT * FROM (
        SELECT b.arn, b.correct, b.time_sec, b.at, b.plays, d.name, d.city, d.mobile, d.email, d.source, d.rewarded, d.reward_note,
          ROW_NUMBER() OVER (ORDER BY b.correct DESC, b.time_sec ASC, b.at ASC) AS rank
        FROM (${best}) b JOIN distributors d ON d.arn = b.arn)
      WHERE (?3 = '' OR name LIKE ?4 OR arn LIKE ?4 OR city LIKE ?4) ORDER BY rank LIMIT ?5 OFFSET ?6`;
    const b = day || ["", ""];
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
    const s = a.game === "wordsearch" ? scoreWS(a.layout, JSON.parse(a.answers || "[]")) : score(a.layout, JSON.parse(a.answers || "[]"));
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
      entries: s.entries.map((e) => ({ n: e.n, d: e.d, ok: e.ok, typed: e.typed, answer: e.answer, clue: e.clue }))
    });
  }
  if (action === "players") {
    const b = day || ["", "9999"];
    const rows = (await DB.prepare(
      `SELECT arn, name, city, pin, mobile, mobile_alt, email, address, valid_till, kyd, source, first_login, last_login, logins, plays,
         best_correct, best_time, ws_plays, ws_best, ws_time, rewarded, reward_note
       FROM distributors
       WHERE COALESCE(last_login, fetched_at) >= ?1 AND COALESCE(last_login, fetched_at) < ?2
         AND (?3 = '' OR name LIKE ?4 OR arn LIKE ?4 OR city LIKE ?4)
       ORDER BY COALESCE(last_login, fetched_at) DESC LIMIT ?5 OFFSET ?6`
    ).bind(b[0], b[1], q, like, size, off).all()).results;
    if (csv) return csvOut(
      "distributors" + (day ? "-" + date : ""),
      ["ARN", "Name", "City", "PIN", "Mobile", "Mobile (alt)", "Email", "Address", "ARN valid till", "KYD", "ARN source", "First game (IST)", "Last game (IST)", "Games started", "Crosswords submitted", "Crossword best (of 20)", "Crossword best time (sec)", "Word searches submitted", "Word search best (of 15)", "Word search best time (sec)", "Rewarded", "Reward note"],
      rows.map((r) => ["ARN-" + r.arn, r.name, r.city, r.pin, r.mobile, r.mobile_alt, r.email, r.address, (r.valid_till || "").slice(0, 10), r.kyd, r.source, ist(r.first_login), ist(r.last_login), r.logins, r.plays, r.plays ? r.best_correct : "", r.best_time, r.ws_plays, r.ws_plays ? r.ws_best : "", r.ws_time, r.rewarded ? "Yes" : "No", r.reward_note])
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
