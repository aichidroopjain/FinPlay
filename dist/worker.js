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
var POOL = ["0c92A2818D0d2aD0m24D1972D1856A12d1A2h2cD0n76D0451A1g15A1q21D2lf1A1m20A1xb0A1s80D0237A0y06D03c7D1072A", "0d62A2j0bD1223A0b53D1k44A0l02A0ec3A29a6D1q99D0te5A2m80A1b60D158aA0k8cD07d1A06b1D0y04D0u27D14a8A1ed2D", "0pb0A0i65D0862D2hf2A1337D2pa7A1s7bD2j70A2799D2l56A0z8aA1h09D1p90D1cd3A0d01A0racD0x03D0521A1d30D0228A", "0g80A0h09D1323A1f60D0e02A0924D1ob2A2r32D0i66D0of3A1p06D2kc9D2l58A1jd8A1d9bD034bD15dcD0730A1x9aA0179A", "0g10A0l01D0919D12b2A0c33D2p55A1k8bD25f4A2935D03d8A05d2A0n57D0107D0zd2D1ne0A1qb0D0x33A22a6D1473A1d90A", "0g80A0i09D0c14D1k05A1262D1726A2qe1A0f62A2810D1ga7D2249A2g4cD1n32A27c6A1e12D0s66D1mbaD0747D1xa0A1599A", "2872A0g23D0q75D0d41A25d4A2i47D2a5cD18f0A2n81D1uc0A0521A1l19D26cbD0z21D1j26A2c7aD0rf9A1db5A1n07D1e05A", "0l81A0k25D2j44A2939D0p20A1z61D23e0A177bD1db4D0sa9A0ac3A0r73D2k1cD0t65A1n2aA0n02D1v01A16b7D1e0aD1u08A", "28e0A2m7aD0l80A1a24D1z11D1944A1y06D0p05A12c1A03a7A2c39D1vc3D132cD14daA0760A1511A0u30A1qb6D10dcD160aD", "2m83A1f89D0p63D1ka5A2a28D1s68A0138A1bd7A22b1A001bD1vd7D2ge4A1g60A2q01D1xacD1h40A0810A2k91D0y05D2i76D", "2n60A1h12D0q20D0j04D0c26D2726A25b2A0e79D1xd9A211aD0803A0de0A2644A0xd1D0v93D0258A1q99A0zd7D1n84A1r7bD", "0970A1a48D114aD2851D0c33D1215D0h12A165aA0sc3A2607D0z3cD0x8aA03c5D2of4A1h90A0k7cD15b6A1ud9D1031A2ed5A", "1973A0g04D0o50A0931D2913A0j31A2i69D2p3bD24d0A2ab0A1na6D0u38D0wd0D1ja8A0facD155aA0ae6A0sd9D2g06D1gf0A", "1292A094aD0ib3A1315D0g12D1c88D2634A07a0A1m55A0259A2bacD0t90D231cD0xe0A1bb5D2k50A1pd4A1x2aA05c2D2p00D", "2842A0i49D0c37D1203D0hc1A1r90A2r0bD0t00A2g62A0y00D0ua4D1w23A16b2D0x81D15d9A0299A0nbbD0s67A08f5A1n7cD", "0c22A0d1aD0i52A1147D0l52D18e0A0j75D0387A0y16D0t90D0470A2eb7A051cD1k00D1613D1u18D26c2A07a5A1n9aA0r00A", "12e2A0c59D0i52D0eb4A281bD0p15A1f50A1i30D1s78A2d06D0j76D1v36A0f24D1r21A2602D1ndbD2c94D0yb0A1601A143aA", "25e0A1z63D0cc0A1263A2749D2689A1d27D2p6cD2oa3A1u65D2q40A1800D2c22D0f1bD0225A0581A1505D0681D1704A1w00A", "2ja2A197aD2q62D2hc5A2i87A1224D25f3A2808D2o33A0yc1A1c8cD2f56A0616D1480A1070D054bD2e56D0t07A1w0cD1u2aA", "1361A0937D11d4A2j5cD0l01D0i10A2f37A2a86A0a43D08b4A0r1bD1vd8D0vf8A0fa5D1645A1sf3A1530A0z06D2d04D1pa9D", "0960A2j48D1k43D2qc5A0b46D0a0aD0e24A2h9aD2906A2841D1uc0A0395A1a4cD0wc5D1404D2le8A0yd3A1wd3D1502A2280A", "2891A0k88D0cb0A2m2bD2a26A1243D2he5A2370A0h40A2d47D1g02D24b0D0707D2696D0t06A0w67A1x75D1u5aA1m00A1524D", "0c71A1a24D120aD0h90A0918D0118A1p42A0n96D1l12D1e56A0sb8A0pd5A23acD0z3aA1x20A0o91D0420D1q2cD1nc0A16daD", "0m42A1107D2n09D2d29A0o81A2681D1vb0A1z05D1761A0vb2D23d2A1d03D1jb7D1hb5A1qf5A088aD040cD1n98D0yd9A1669A", "0c20A1i23D1k41A2547D1h76A1y95A2099D2l4cD1jd1A1nb7A2fb0A1519D1w63A0y59D1760D1000D0w82A0e00A1o9bD0ud4D", "0ia3A175bD1o56A1k63D2r18D0pc1A2ca1D03a5D23a7D1m72A167aA2434A0910A1v0aD0v01D2ie6A0x0aA0sdbD1w34D0776A", "11a4A0b36D2044A267cD1y04D0m62A0f85A2n12D004bD03a8D1v80A0jd2A1n50A0p03A2gc4D2bf0A01aaD0n81D1sb0A0ud9D", "0h54A1i36D2oc5A2q4cD23e1A2k54D2g2aD1133A1f08D0008A07c8D0z95A1l80A0x72D0na1D01e8A0v15A1tc0A277aD0w13D", "0960A2q3aD0d28D1f53D1745A24a1A1j06D2321A1d01D0v05A149aA27a1D0t8cD10daA1s66D18d0A1p03D2e60D1ef1A1n96A", "1z71A093aD0h41D2m32A1950A1hb4A2b95D2oa7D0of6A2k06D1d13A1n58D29acD1e5aA1537D1j3cD2ec1A2690A20e0A0rd0D", "2j20A2m13D0h71A0c47D0qd4A2l49D0m5cD2050A1wb4D21a9D1s91A1t01D0105D2db2A2g04A0r40D2ca7A0ud5D00f4A0y47A", "13a1A2m22D0j74D0qe3A2951A0f04D2b16D25c0A1pb0D1z6bD1n6aA1218D0s8aA00a7D0338A0n0bD0z86D07baA2e0aA1532A", "0l70A0j28D2954A087aD2j21D2n35A1d20A0ha3A1o95D221bD1x04D0ac2A0df1A0v19A2l03A0340A1m00D1563D16d1D14a7D", "2qf3A0l58D2ja3A090bD1ld4A2580A1680D1h26D0n41D2478A0u36A2321A1b08D0353A1403D1v40A2201A1c44D2kc6D1maaD", "2qb2A1896D0p54D0h70A2m12D2n58D1i21A0d1aD2640A1de2A1j0cD1416D0s08D1m56A2b70D0y96A0raaA2af6A1vabD1507A", "0q24A2a26D0904D0la1A0c22D1d28D0h7bD1hf5A2bd7A2c58A0x1bD1x09D2k79D0801A1qc5D1mc4A1n80A0n60A1je1A2p40D", "1i50A0g0aD2835D2997A0q20D1v2aA2303D0633A1d12A1652D1599D071cD1438A2i77A0oc0A2h93D179cD1m84A0se2A0y58D", "0991A0i19D1915D1k24A0k94D1id0A2af4A1o92D0478A2e96D2d58A0w74A0g01D1u61A2ga0D1s10A0017D1544A1xbaD1e0bD", "13e3A0b76D0d90A1h70D2528D2155A2fc6A0a05D2i30A1073D0u15A0194D2k10D1bbaD2492D2d37A1623D1c76A1403A0r10A", "0g83A1z14D2m13A093cD1a66D1fd2A283aD2o32A1l78D2460A1pc3D2141D1mf3A2707D0rdaA1wdbD1t09D073aA1ea2A1vf9A", "0g62A170bD0j29D1ka2A1i80A0h20D2b07A2g48A02a4D1ld2A2ec6D1044D0727A0642A00a8D0542D1n8bD0ud3D1ge6A2k20A", "0ca2A0k74D2bd3A090bD2q39D1o81A0v52D1md8D0ya2D2666A0i03A0z60A0t34A1e52A2ef6A2caaD0a26D10caA1vccD0rd3D", "0l62A0d53D2j36D0g31A0j1aD18d0A0nb6A1f0cD1ja9D0z85A0112D1o14A1dd8A0va1A21acD10b0D0710A2efaA0ud5D1w81D", "0lb2A2q8aD1z55D2m54A2f27D0a82D1f0aD21d2A1x90A2bacD273cD1u8aA0573A140aA0s29A0725A1e70D2g98D1w06D1004A", "0d63A0l46D0808D28b1A1112A2971D0n34D2h41A17e5A1y93D1d3aD2a4cD0389D0532D0085A0w80A14f2A0y03D0u4aA0rd2A", "1242A0c44D0981A1119D1a22A0m62D0b67D08b6A2ae6A1gabD0z02D2360A0sb0A0r6bD0v40D1va0D0602A2kd1A0y10A16d9D", "0g81A2m52D0qa0A0h0aD09d2A2f9cD0l18D2b61A2i13A0404D144aA03c7D26f5A0106D2c2cD2e7aA1q33A07baD0o90D0r0aA", "0ma3A0935D1z82A1108D0h61A185bD25d1A1o23D2o14A0vb2D0f30A26c8D0w48A1lf4A0t00D1w00A1m2aD0u06D1ub0A0s90D", "0da3A0ta6D1c83D0e6bD0949D2456A17e1A2g83A2561D1e60A0b04D0n20A0502A2710D0r46D1p78A2l14A0022D0307D0vb0A", "0e45A0c2aD09b0A2980D2364D2707D1b07A2r21A0378A0d66D04d5A1c11D2jf0A1u03D1550A0sd0A0252D1084A0798D1e05D", "1i60A0m26D1909D25a3A1886A0g23A2n04A2oa8D0f20D031cD0d44D1j46A1sc1A1yf5A0n81D1n7cD2cc2D1b42D1pd6A1wf1A", "19a2A1235D2b73A187aD2p42A2la8D2q82D2k47D0ybaA2o03D1xc0A0k10A0b60D1g00D0u9aA2j6cD2if2A2c57A1439D1t38A", "0p04A0e0aD0d53A1z13D0q70A0b1cD0f97A1d38D1qa0A2r98D26a0D0ge2A029aD0vc6D0x31A1b10A0w31D2d23A0t55D01c8A", "0jc4A283cD0p67D0b60A2a82A0c4aD1d31D1cb4D1vf3A1l40A1708D1y23A2707A0s48A2ga5A1605D0v02A0046D2p82D1n43D", "1i70A0b49D0j20D2f40A1874D1266D0w58A0qf4A1na0A0f04D1e62D1h7bD1313A0tc2A0z1bD1md8D0208D2e20A1xa4A0y36A", "1z32A2n15D2903D2882A2b8cD1d15A0l50A25c4A2182D0530D1bb8D27a1A1q0bD2he5A02d0A2c79D0310A0u3aD15b0D160aA", "0l30A2509D1z83A2d84D1763A0412D0j0cD1q14D2r86D2ae5A2k17A2oaaD2cc9A10a2A2637D0va9A0u20D2eb6A1b53D1571A", "0jd1A2569D2ia5D21a7A0b51D1d87A2467A0a08D2f46A1j80A29a3D1q64D1k21A1423D0z60A0505D1x9cD19f0A1l0aD1nb1A", "1a20A1i25D0d92A2983D0f42A0l49D2fb7A1o20D0e2bD1dd8A2pd1A1nc1D2k08D0703D1g00A1s97D2d63A2a06A1r58A0rd6D", "1883A0d06D2969D1240A0t08D0lb1A1h11D0o8bD1p11A28d2A0860A1td8D2oa2D0u28A1n1aD07f1A24a4D2d63D2g69A1x1aA", "0q62A1a04D2857D0i21A0j09D1ob5A2bf7A0md3A1q49A0z12D1886A1t4cD1s07A22c4D0n80A0f40D2c83D1016D1403A1695D", "11a0A1k41D0k61A1o06D1324A1978D2i85A0cd2A150aD16c3D0w54D1hf4A1g45A1j06A062cD2l6aD1s69A1p6cD05ccD0s80A", "1153A0d37D2o25D2jc1A2q81D1709D2nf0A2ha3A0r80A0339A2b05A0f1bD1mc8D0y33A2p30D0w33D2d86A1ge8A1a7cD2edaD", "0d80A1i43D0p75D0h50A0k08D02a0A1k89D1jd8A0o9bD1xe1A1h35A2l87D0471D01f6A271aD0x1aA1b06A0u0cD14a0D2cd3A", "2q61A0g15D1984A0d41D2023D0i2aD0q08D233cD1ub0A2kd1A27a3A2eaaA1021A15c4D25e4A0vc6D16c9D1w06A1vdcD2c43A", "1i71A0e34D2o6aD0a34A2j90A1g09D1j16D0k12D0h2cD27b5A1n40A1d80D03b5D1419A02e2A1t11A2630D079aA1q54A16c3D", "0m43A1904D0i29D0ba4A2h60A089cD0g01A0f76A0d37D2mc0A0yb0D2c02D0620A0u06D263cD1af4A0xb3D0551D0082A07caA", "2j91A2381D0gc0A0d07D2037A1db5D2929D0075D0206A2d24A2ie4A2h3cD0x8aA1573A2704D0s02A1s57A0nb8D1702D141bD", "0la0A0h43D0f80A0j58D2a41A0i1aD1od6A2gccD0af6A0w29A2226D1q21D1sc1A0u60D0v24A1v04D1b04A1507D1e62A0375D", "1ka5A1798D1l7cD12d1A0rc3D2i6aD2m35D1b82A0f53A2o31A0x82D0401D2l00A0k08D08f5A0n06A220aD05a0A2933D0761A", "0l82A1215D1i23D28c2A1979D2m14A1g0aD0jf1A1850A0638A0k10D02e9A0477D0z38D00abD1q6cD2da0A0390D164aA1410A", "1352A2f53D0q90A2855D1o75A2o40D0j7bD2gc5A1de7A1mbaA1n77D2b06D1j12A2pf0A0v02D1x14D1r29D2k06A02c3D16d1A", "1ia0A1946D2m72A1k12D0o40D2f20A0e09D0p03A20a8D088bD2pa1D1bc0A0rf1A2k58A0n38A1nc6A1q40A1l1bD0700D2g54D", "2a74A0j75D0c08D1ac0A2j23A0wa1D2993D04f5A1w08A1342A2b6aD1mbaA1gbcD1tb7D26d9A2ca3A151bD0t03D0u06D2ke0A", "1i61A0i5aD28b2A0m36D0le0A2h90D1721D2q34A1la3D2607D0030A0o12A1543D0y96A2l5cD0s84A1md7D1ud5D2edaA078aA", "0g50A2853D0k09D0a92A2037A0f06A2o75D2488D0j0bD08e1A1f30D1d15D0t02D1w02A0uc1D07c7A14a8A10d6D22c0A0610A", "1i40A0d17D1z20A0l82A0e69D0i64D2bf3A0f8cD0k72D01c2A1s1bD1v05D1ub8A1e09D1069A0t00A26c7D2p20D0s63A0ya0A", "0g53A0q48D0l53D08f3A1a2cD0o90A0m05D2o25A0tc6A2l9aD1005A1796D0z33A2451D2690D1b77A1u0aD1xe1A1d11A0x07D", "1i31A0b07D0q10A292aD0c35D1ya5A219aD1md8A0a1cD0392A26c2A1h52A1t52D1qc2D2e87A2lf1A0zd0A1350D0700D0193D", "2852A0h47D1hc2A2504D2q81A2402A0c3aD1w02D1lb3D1s24A2gf0A0t42D22c0D1x60A0438A20a5D1u99A0wb9A2p20D2ec8D", "0c60A1i44D0ic2A0j06D2520A0f97D1q46A0y42D0k20D1ha1A2n04A1b9bD2rf0A0za9D065aD055aA0x3cD103aA2ecaD077aA", "0962A1z57D1y09D2je3A1f15D0820A1ic1A2babD2900D1795D0z43D231bD0v07A0002D1602A0r93A2pa1D2e87A1ea7A1u37A", "0d61A2r14D0951D1ac1A2ec4D0313A0q34A2096D0na8D020bD1080A2d93A2l59D0y0aA0189A0a6cD0sf1A0w18D1r06D0742A", "0q84A1957D2n7aD284cD2qc1A0892D0g60A0f19D21a4D0h22A1we8A2l40D0r22D1b06D1e48A1t14D02e2A1v06A00daA0ua6A", "0c71A0q03D1f35D1h12A2q08D0g51D08e0A0hc0A114aD2eaaA0ua1A01c8D0r31A1tf8A07a7D0o8cD0308A165aA2c0bD144cD", "1z60A1228D2b94A0k13D0ob5A0h5bD2a00D1j42A2d61D1s37A0td7A2g23A15daD24f8A010aD2r04A1e7aA1wdcD26b5D10d8D", "0c32A0906D2m04D2qa3A0p59D0f01A1o16A23c6A0s3bD2fa4D1059A2ee3A1b32D07c8D1479A1n18D0u60A0i61D1501D0xc0A", "1i21A1905D1f71A231bD1162D2q41A12a0A0a94D1v97D0s21D0fa9D1n59A2db9A1423D15d7A2ef9A0r19D0n90D1g02A10e4A", "1i51A0b4aD0t22D0pb4A1970A2j1cD2n17D2330A0f98D2pa6D1t2aA0yd4A0a70D0694D1q05D01e8A0x55D1m04A0sd0A1x90A", "2je1A1z55D28a2A0l13D0e5aD0i31A0k60A2698D2kacD1y18D0260D1r0aD0zc4A2g13A1jb1D158aA1uc0A0511D2e85A1m6aA", "0b80A2803D2n68D0c01D0ka5A0l0bD0266A1r49A29a6D1j23A20e2A1q07D1t25D0509A1db4D1029A04c2D2e8aA1s60A0609D", "0i70A1153D0c11D0907D1k35A1i1bD0h35D20d0A0oc6A0k02A0nb9D2pe6A0yd0D2g03D0069D0r5aA0waaA07d4D1540A0489A", "0p95A0836D0c5aD2r40A0k97D1be9A0d00D2420A2a36A0s58A1s64A1a00A1ff1A02c4A1k0cD22a4D0r38D0uccD0v42D1e24D", "0l30A0d21D1908D0h83A1b56D0j14A1674D1z5bD041cD24a7A27a7D1sc5A0w90A0ee5A1534D0360A2l68A2kb1A22b3D1r0aD", "0g83A1265D0mb3A1a07D1jaaD0215A2fd1A018cD0i51D1u60A0d33A1s24D2he7A1t3bD2d29D1bf2A05d8D0r79D0ya0A0s57A", "1z80A0a69D2j06D1ac4A2l62D1y64D2341A1h20A1n60A0xa4A1o8bD0g01A12e3A00d3D1ef1A1q08D2d0aD0880D01a8A2003D", "0m61A0d36D0j08D1ka1A134aD2852D1oe0A2cc1A1h02A0f27A05caA270cD229cD0u03D1523A1vd5D1j64D0s0aA1w80A1ta8D", "0970A0d35D0q72D1ab1A0l40A2pa8D2af6A173aD2id7A0f08D2512A1w6aA0u30D1le0A0y02D185cD0n91A1467D15d4D1000A", "0lb1A0914D1363A0t9aD1k71D0hd3A2p43A1y22A2026D1c93A0x9aA1059D1608D1td8D0y07A0rd3D0v02D15b5D1u00A1m80A", "2m61A0j69D0a05D0i81A2nc5A2512A1930A1eccD0y83D2la3A240aD0ee3A2o00D1pc3D0749A0w0aA142aA0v07D2d4bD1c81D", "0c81A0m49D1762D1kb4A2f3bD0k57D2ld8A2j04D0o31A0t02A02b6D0r60A0ne3A2edbD0106D15a1A1nd4D0wf9A0z53A1621D", "1z70A1k09D2b60D2a16A2337D0m54D0f1cD1c72D0od0A1n06D1ia0A0323A1e04A188aD1wcaA1re8A0y23D07c1D1u8aA1531A", "1222A2807D1k60A2n0aD0l55D0ea0A2442D0qe0A1u24D0jc1A2003A1w42A2k49A166aA0r60D1t97A1j6cD1rc2D0y03D07d0D", "19c3A1146D2r81A1f8aD1201D0a66A23a3D2fe0A009aA1re8A0j1cD1xb1A2c11A0549D0w44A2d61A2298D0713D1v63D1n25D", "2890A1z11D1i08D0956D13e4A0p23A2k04D1tb8A2284D0265A1qcbD0xb2A2b04A0u30A1vb2D0r47A2478A1y4cD14d9D155aD", "0l71A1f51D0g13D0d30A2551A2m2bD0400D1ha6A0y2aA1l97D23c2A05c5D1s99D2dacD0xe3A0r39D2c12A0108D1m17A1593A", "0la2A0j5aD2q56D0h80A1160A20a4D0a08D2l36A0o7cD01d7A1f82D2o05A0758A1g21D2d34D1v40A29e0A0ud0D1mc8D1x20A", "1332A0h09D1k52A0i56D0fe6A08a1A1q81D0615D1vdaD0388A1074A0s69A2rd0A0227D1618A2ed0D1df0A2gc8D0y6bD0r52D", "0i63A1a0cD0m15D0g90A2r99D0tc5A2j41D0q20A1lb7D1y43A2193D04e7A2ee1A2gf4A1x01D0v5aD0z0aA060aD1p01A1n07D", "0l92A0i37D0971A1719D0c10A2jc4A1jb9D2665D0402D1le8A0214D1630A1430D01c6D1sf3A2o72D2k4bD1bb0A0w43A0750A", "1zc0A0h53D0g31D2j77D1h76A20f4A111bD2f97A0349D1c28A1ta3A0709D2c07A15c0D0z40A2k53A0224D0024A1pc9D0u05D", "2md2A2o98D1ha5A24b2D0b5aD2h66A1l96D2b16D0348D1s89A1c52A0of1A1725A2n33D0231A1r72A1008D0sb0A2g80D2e2bD", "1371A0b04D1112D0e48D2ab6A0p6bD2ba6D2c98A2522A0w10A1dc2A2hf6A0oe0A2106D0y10D07d1D0s2aD0009D1609A1048A", "2852A2p2aD1d46D0g22A0y03D0u86A0i22D0ja0A2la6D1901A1re6A2424D1130D1oc3A070bD2b5cD02c4D1nf2A0r9aA1b70A", "1o62A2314D2q20A0400D0544A2f68D0g81A2981D2hb7A284cD2ed0A1p02D0252D0b65D2r2aD07e3A2baaD2cd7A2gb0A1550A", "0c82A0956D0j54A0q29D0l30A2l31D1xe6A230cD1yc4A1cf2A1r74D2ha2D0x10D0w10A0u14D00d1A057cD06b1A0s50A0vbaD", "2840A0l47D0829D0932D0ad6A1310D0t26A26c1A1bccD1vb4D2iaaD1204D1x08D0x96A2h01A100bD2d64A0n77A0070A16b6A", "2812A0c07D0d0aD0i42A0b84A0l42D2me1A0475D03a0A137cD1db4D0w66A0zcaA0s80D1v44D1n50A0o00D10d7D0rc0A0uc4A", "1i81A1268D0j2aD2544A1z21D0hd2A2m20A0ta5D2b0cD1bf5A2da3A0044D1u13D0rd2D1t64A2g18D03caD1460A10e0A0xcaA", "0cc0A1a79D0j62D1oe0A2q61A1z04D2j12A2e0aD2n32A0396D01a9A1k3cD0494A16e9A1n16D0sa0D1x88A1t57D0u6aA14dbD", "0991A2r91D1zc0A2n87D2805D1753A2i70A0e05A206bD1220A0199D0z11D1ke5A0348D040bD2gf0A143aA1n51D103cD2c78A", "0mb0A0d47D2859D2pd2A2390D2r81A0e25D1r52A0a25A0n23D2c57A1e07D1w05A2jf3A0r0bD29abD0u31A0yb5D1619D0v89A", "0l22A0f08D2724D0b22D2q03A1190A0776D0m1bD2h95D0hc2A0ke4A1ea9A0sc8D0x5aA2kc2D1u8aA1526D0197D2ef1A1076A", "0c80A1z29D0i47D2831D0k54A0od4A1jb7A2773D2m24A1b04D0j2cD0304A1wb5D1xd9D1lf8A2611A0rdcD150aD0760A0009A", "0gd0A0p73D1248D1765A0d2aD0f90A0b11D0i23A2l03D1s02A0405D0zc1D0v07D10b6D0056D0w4aA0rbaA1e07A1p71A0297A", "0962A0m43D2j2bD0b80A1357D1o25D0nb5A1d27A01d0A2h30D1m07D03b0A1e34A2ed0D1f04A2k99D27a5D0vf5A1459D0sc9A", "0lc2A0i3cD0m64D12e0A1970A0d06D254aD2r21A2701D2l43A0uc0D1w01A0z98A1692A2d59A2kb7D1405A1qc9D1b72D1070D", "1zb3A1223D1190A2948D1a7cD2o46A18d6A1l62A2k32A0q50D2g05D1o0aD1c14A0788A1td9D0ud0A2db6D1v08D1p65D1e28A", "1ia0A0900D0m57D0ec2A0l1aD2q55A1f30A1d3cD2kc9D1p03D0x18A0013A1se9A1mc3D2o70A1qbcD1v55D0w3aA1xe2A0r38D", "1hd5A0m56D18b6A1978D0t9bD0778A2439D0p50A1v39A1c22D1f20A0u06D0v3bD0483A2g16A2da3A1b04D0a50D1nf8A2fa3D", "2881A1a47D2555D0j0aD0fb4A0q72D1o04A0ra0A1k8bD0of6A1r69A1405D1md8D2kd0A0scaA0a20A1d11D0149A2c13D1j2cD", "1i60A0l44D2ma2A122aD1y28D2fc0A1801D0ee1A2701A2pa7D2h26D0y4aA0z3cD1462D1e04D2e8aA1sa0D1n31A0sc7A15baA", "0m22A0q13D0c40A0h31D0i07D1h75A1z6aD2ab0A0bf4A2id6A1b95D2204A15b0D1x0aD0xd4D1ca8A10d2A0sacD1t0aA07d2D", "1i60A0m14D2n02D1a34A0i06D0t68D17b5A0nb9D2md3A0f20D14d3D2p2bD2312A01a1A2781D0sd7D2cf1A0u94A16c0A1sf9A", "0992A0c55D0bb4A2n77D255cD0k51A0801D1y39D1d37A0310A1c82D1ee7A0f30A2e17D1n73A2ge2A0rc0A2kc0D1tbaD1j0bD", "1152A1z49D0923D1ib0A0c56D236bD2l20A2490A0ae0A0r35D2o10D1s71A0502D1pd9A1585A2007D1r26A0z02A14daD0u09D", "1i20A1303D0l08D0m51A2851D0ea5A299aD12e3A2i75A2p5cD1oc4A0y56D2205A1ud0A0r00D000bD1rccD26b0A16c8D1e0aA", "0970A1227D1z65D0l32A1o63D08f3A0t0cD1100D1d00A1v34D0h29D0zd4A2gb0A061aA16a3A0591A0r15D2ca0D0s22D2d99A", "0mf1A1i4aD1a54A2r57D2n70A1d51D1zd3A2k3cD0x8aA2308D0244D0u18A03a7A26ccD0194A1ba3D1436D0802A1x04D0vc0A", "0b42A0e49D1k02D1za0A1i20A2q50D0w97D0n78A237cD01a3D1t72A0o95D29f0A1he5A1ud8D1rc2A1605D0205A1nd1D0y50A", "1k70A2n16D0m52A0p52D1ab0A0h0bD2112A1sb8D2c59D0de0A0k31A2lc8A1t21D27abD0u39A0zd1D0094D0na6D1m1aA10a9A", "0991A1f44D1l5bD2377A2442A0k02D1w26D0n00A2j71D1p9aD1kd1A2kc6D1u26A2gf3A1700D14b8A00b8D0y30A1nb1A1v08D", "1a73A0p75D0o49D0cc1A0e37D0b30A23e2A1h01D2810A0f50A1jb3D06bbD1q49A1593A003bD0r34D0sa1D1t99A2ea0A1653D", "0990A0c53D1130D2od2A2f5aD1218D2n24A0v76D0zb2A0t56A0370A1s06D1wb7D0n02A2hf2A0040A0204D1b0aD0x0aA1e22D", "0je4A2m66D1169D2j91A0861A1f01D285cD0f94D0a81D0k20A2p40A1q06D1ve0A0e04A1mc0A1p08D0r0bD0y78A145aA153aD", "0g40A1z39D0a07D1ha6A1842D09c0A0278A0i40D2c05A0scaD2i44D04e8A1l24A2h3bD1q76D01acD26b4D2ke1A0y82A2g59A", "1id0A0o70D2fa9D29a6A1f92D1cb5D0q37D2386A0r65A1243A1492A267bD2d15D0910A17f1A2o11D0y03D2c74D15a0A1n72A", "0cc0A2j72D0k96D29a6A0b29D090bD2qe5A2a74D2r05A0u72A0g60D0n45A0247D2226A0553D1b35D2l88A1033A0ydbD0sf2A", "0e95A1365D1y87D0i3aD0k70A0c42A2d79A2703D1l28D1a00D1803A0ze5A2c73D0322A1jd1A0wc2D053cD2ba0A1e36D0tc7A", "0c62A1i04D1156D0h20A0qd3A1k8aD2q01A1hb0A291bD1880D0k22D0mf1A2i58D0r8aA0u39A15baA0519A1tacD14a2D2k20D", "0qf2A1a78D2jb4A1i14D0936D1d88A0c11A2k6aD0h02D0z09D24b2D050bD22d0A0780A124cD0v56A10b0A1532A0p20D0udaA", "2892A0m0bD0d18D1362D1zd2A0i24D1y40A2520D2k76A1j18A0348A0udaD2c23A14c6D0tf7A00bbD15c0A0yb9D1n03D1p03A", "1944A2m1aD1a0cD1o94A1799D1hf4A2324D2n60A24d8A0901D0r27D0800A2g97D1lc3A1wbcD2ea0A0y30A2da0D1j94D0380A", "11b2A1786D2p96A0863D1r61A0b69D0180A1he1A0s68A2918D0o35A0wd4D2i05D0x14A200bD0y42D2ee9A1ec1D1mcbD0342A", "0q83A0e55D2m5aD29d7A2853D0m08D26a3A2458A0u18A1333A05b7D1xe3A22c0A1sc0D1671A0105D0v41D0k00A074cD0rbcD", "0q80A0g46D0d63A1y03D0ob6A1783D1241D2j1aD2qd5A2a10A1ud5D03e2A1t05D0n28D2219A00dbD1n00D1sf8A0732A0sb1A", "0i92A1i49D28f0A2a3bD1141A0cd1A2727D2k14D1yb5A2673D1b22D2i70A0y22A10b1D1u27A0v50D1e77A1n08D1805A1697D", "0dd1A1y94D2ob4A2fa2D2593A1117D1a74A0j42A2r99D2p0aD2112A0332D2gf8A1r08A0v5cD1m03D2660A1740D1529A0s9bD", "0902A0q04D2m71A1k51D0h78D2jc4A29e5A1a7cD1h0bD0ga0A0338A2l58A2d02D149aA0y38D0406D1q56D1x43A0s20A1v10D", "0m90A2809D0i37D1hb1A2116A2pc7A189bD14c8D1075D0469A00faA2h32A2d4bD1l81D1535D0z73D0ae3A1x0bD0v52A0673A", "09a2A0d58D1a7aD0i51A2a06D2i33A0c1cD0h03A1jd6A2774D1l80A1r2aD2ea2D2h01D00eaA04a6D1mc0A2d23D0510A1086A", "0l62A1z0aD0c35D1i07D0j03D2a0cD0180A0b94A0d40D2g02A2kd0A0631A2q8cD1t26A1xb7A1db2D2bf0A15eaA1rcaD1gb8D", "2n10A2516D1h86A0j12D1o88D2qd5A0k3cD0a90A136aD2l14D2050D1g38A1095D0f09D0xd5D0uf4A04b3A0v65A1n08A1cb8A", "0la1A2831D0g25D0a55A1y09D2a16A2b73A151cD1031A20a3D229aD1mf3A1698D0v39A0rd1A2cc9A0y33D1e37D0250A0s5bD", "0m53A0p53D0g39D0ib0A1a1cD1h97D2091D1ce6A2p72A1q46D1b95D1vdaD0u38A1r0aD0ydaA1d14D2q20A0497A1me1A1efaA", "1y45A1109D0a83A2n33D2i16D2624A18a2A1m31A0d4bD1619A0ua7D15c7A2l50A2o40D1gb9D2ce7A2d79A27a2D1xa5D140bD", "0l30A1i33D2q08D0cc1A13e1A2b2aD1d90A2o21D1804A0z25D2k9aD2n87D0s6aA2fa7A1u6cD0u4aA0463A1x80D0x65D0r2aA", "0l61A2818D1a05D0da0A2a94D0of1A25d3A2i22D1g15A1c9bD2l32A1d2aD0s9aA0u3aA0290D153cD0xa2D03c9D0z03A2285A", "28a2A0j72D0m1bD1371A0e48D1of0A0cd0A1826A2j51A0t80D1v07D0racD1d11D05caD144aA1g11A1u07A1j76D2231A2934D", "0m50A1115D0839D1a82A2330D0l07D0v22A1413D1o82D1ic0A2ae1A0rb8D00a0A2d49A0y4bD2907A1tcbD1xaaD1naaA0169A", "0990A2529D0b76D0te5A2762D2o25A2nc4A1g70A0d43A0w34D1n06D0608D0278A1wabD1rb8D1e04A0074D0r4cD1ub0A0508A", "0c81A1a34D0e62D1954A1z30A230cD2b20D178aD22b4A1ma9A1vc9A29e7A0ud7D1s09D0w18A0n57D18f1A0x12D0762A00d4D", "0970A2q06D1h45A0t0bD2r70D2fa0A2l48D1g18A2n02D0595D0404A1vc0A1y92D0054D16f0A26e2A01c4D1b6aD1m00A1p24A", "2540A2803D2j26D0b73A1z68D0te6A203aD2r9bD0h20D26c5A1g00A24a5A1j23A1r59A1u3aA1v1cD0u07D04c6D1l06A1n09D", "1i70A2m21D1z06D0k00A0933D0qd0A1k0bD13b2A0m09D1020A1w04D1x99A06baD07daA22c1D2lacD0gf1A0y59A02a7D0v28A", "1ia0A0m57D0l01D0935D0g10A126aD2lc7A1334A1o83D0450A1057A063cD0x8aA1670A0na0D1443D00c3A1530A1r0bD0u7cD", "0ma2A27a8D11c1A1z64D1i0aD1s69A1g08A1n86D0w8aA1324A2g15D1027D2281A1d42D0240A1wf6A1v4aA1520D00c2D1e4cD", "0lb2A0c57D2j35D1231A27aaD1k01D2o92D0j19D1714A1461A1gd1A1l83A0t8cD07f9A1m10A0z90A16d5D0097A0r23D0590D", "1ib0A2m70D1z49D1964A0d46D2rf0A2q52D1a2cD1470A0r51A2903D1o00A2h20A0m64D0w3aA1m20D0798A2d0aD1s08A2208D", "1ab1A1246D0g81A0q12D0m61A0b0aD29d4A1k15A1db2D1ga8D0x39A0tf0A0017D1w10A2410D0u44A077aA2g6cD1x24D1n48D", "0c50A2r00D0i17D1a94A1y74D2p24A2m22D2q2cD14d3A0q7aD1zf2A0100A1015D22c9A0xb4A0sbcD0z76A2k29D07d5D1580A", "1k50A1h17D0876A0p5bD2141D1i43D1109D17c0A0y83A2pa0D1ba9A1de2A1c35A1wa9D0wa2A07a6D1419A101bD0x15D2d12A", "0942A1i1bD0e06D2j70A2814D1z62D1c29D1rd1A1ha0A0r9aA0722D1tf2A0j00D0x7aA1ec9A2da6D1wa9D1m16A1ud6A14caD", "1k55A1o4bD2m48D0ia3A0q71A2oaaD1ae3A2p05D2920A2k11D0e02A17c2A1x52D2c07D1v64D0043A0v71D1e8aA0r09D2127A", "0ca2A2m7aD1z45D0k50A1k11D29f7A1h78D1484A2f5cD2k11A1xc3A0031A1e70A0193D16daA1504D2524A1s0aD1n33D2p08D", "0990A0836D1k73D1id1A21abD0l32A0b40D2b73A0kb2A01b7D0y17D1p56A0o0cD0s15A0303D2k6aD1mbaA02f9A152aD0r6aA", "1974A0e74D2jd0A0d46D2q1bD0a49D0g22A29a2D1j13D0u51A0605D0x55A2d08D1p81A1vf1A1d90D2ea8A0sd8D1nb4A24f8A", "0982A2522D205cD0o74D0g48D1gd2A01d8A1906D0b3aD1u26A0z70A1p04A2245A0p00D24b6D1ndbD0nf8A1t04D1ba1A1000A", "09e2A0j66D2580A285bD1o38D1h60A2hc2A1705D2602A0s84D1v44A2281D1j38A1p03D0z42D0815A04b9D1ta0A001aD16aaA", "0972A0c08D0d32D0g11A2m34A0q74D2ha7A23e0A0f0aD1n9aD2f3cD00b0A0uc4A0352A10a0D2gacD1ld8A1tdbD0y40A2440D", "0h84A1827D295bD2732A0b29D0804D2d02D1g50A0175D1451D2c39A1la2A1m30D2la4D0na6D02c6A1071A23e6A1s12A03d3A", "0g82A0c03D1i41A2r0cD1848D2165A0p85D2ba7A0f07A2ce3A0260A0320A1wb4A2g7bD2m60D0416D0701D0s29D0rd0A2hacD", "0h82A0i09D1h66A120cD2827D1174D19f1A0fa0A1q80D2lb6A2p32D1027A07d2A1n60A0444A0315D00d9D2310D0x07A05d6D", "09b2A2m32D0b6aD1i30A1h67D1900D2n55D11e4A1c7cD0s69A2800A0rd8D0z29D0x26D1e91A1xd4D00d2A0499A1df0A2g50A", "1i60A0p12D0l44D0b44A12d0A0m07D2k20A1gb7D1tf6A2fa1D1p97A0339D2903A0y25D1db7A0w93A23abD0zeaA1n6bD2p40D", "0d71A0j12D0m14D1l49D0g36D0nb5A2258A1x92A1n98D0x3bD0a14A0s07D1sb9D1ze0A0zd7D0k80D24c0A0710A0r3aA2cc9A", "0i93A134aD1i34D12d0A2554A1o08D2pa1D2g31A2416A262cD2b8cD2931D07b6D2d46D1580A1498D0u37A1eb0A0rf1A0161A", "1z53A2m03D1i2cD0h10A0q58D0k36A28c0A1pc6D2980D2h75A2l5aD1u32A0ae1A2e96A22b4D2d0aD2b10D2g09A16a2D15a0A", "1290A0946D0j44A1931D251bD23d1A0825A2j69D2708D0t03A0y03D1sb8A04b1A0334D07d3D24e8A2270A1t75A1wccD0u05D", "28a0A2j69D2q65A0e85D2pe7A0k0aD0j34A1370D0n08A1dd2A2n5cD2e34D2638D1483A1c40A1563D0zf0A2c97D0617D0u61A", "0l61A0i02D1367D2qd2A0t22A1265D235aD1q90A0b40A1z00A1vd2D0o90D0r44D0x99A0s30D2dc9D0wf9A16b3A1x09D0u29A", "0q94A0b7aD11f4A0h37D1hd6A1f72A184cD0i22D2f45A17b1A2gccD1v39D1c22A0r06D0316A1604D1md4D1052A0x54D0z90A", "09a0A1138D1892D0p52A0dd0A1384A2012D1l30A0qf0A0i10A2a2bD0236A0k50D1005D002aA0saaD0xcaA0ubcD2ed4D0875D", "0c90A1a24D2j60A0d22D1938D2c36A1ob6A0206D0y05A088cD0390D1620A1040A1500D1b58A0t2bD0ne8A00d9D14b7D0r2aA", "1243A0c24D2n2bD0d09D17b4A0m80A1o60A21a6D1x27D1ba8D1j82D0ud6A1408A1me4A1a60D2d21A2gaaD1gf6A1u77D0sdaA", "2891A1243D0q41A137aD2n08D2hd0A2a66D1h23A1566A0791D24d8A1u21D1d08A10b8D2gb0A0s61A0z05D0u0cD05faA1wbcD", "0j61A1839D0c55D25c4A0p90A1i1bD0a15A0f13D1701D29e0A2647D1692D1db7D0uf7A1v00A2c70D01c1D1e49A0xaaA0331A", "0g82A131aD0d54D2831A1ad0A0pb3A1807D1cb0D2n10A0562D0y07A10d2D0sf0A1j54A15d6D0731D02f6A0zbaD1q69A004cD", "1i80A1z0aD1967D0be1A0jc1A1c52D23a4D0v49A1y25D1b07A1o30D0f1cD2227A2lb9D1q44A2gd9A2d62A179cD0n21A0r01D", "1i90A0c19D252bD2a26A2f50D0d64D1jd3A0z73A0ud6D06b8A0n16D1p82D2h42A2pf6A07baD0533D0a10A0478A1m04D2gd9A", "1z62A2837D1i09D25c0A2j01A2g55D2r03D1pb9A183bD1d83D1l40A1f80D1e23A1t28A14baD1qb5D0u01D01e2A1v49A10daA", "1ia0A0900D1o10A2j59D1h74A2913D24a4D1233A2q55A0ta7D0xf7A008bD14a2D080bD0408D1ve2A1n0aA0s15D2e80A2pd7A", "1i10A0l06D2qa1A0c14D0i09D2a92D24e0A2ia8D0739A2l0bD21d7A0r42A1of5A1j68A005cD2dc0D1xccD2e89A1b00D0371A", "0i82A1i23D0b66D1961A0940A1120A2p8bD27e4A2b0aD0w00D1004D1m5aA1cb5A24a9D1qd0A1n19A1u00A023cD04a1D1621D", "0i83A1a66D2m59D2i33D137bD08d1A1pb8A0b40A1jb3D1rf0A1h11D1q16D1714A1c0aD2e08D1neaA0ub1D0370A00a4A1e39A", "0la2A0905D1310A0q37D0m33D2j7cD197aD0z61A1pe9A1c01D1qc0A1x45A1e37A1mb0D0439D1v59A0661D1431A1081A241bD", "0m32A0d08D0b94A2a8cD0c10A2j5aD0k75A1c94D2gd7A26d1A0q52A1s96D1y81D0x10D0u53D03c8D0jf2A1m90A00c4A2o02D", "1z70A1i49D2a70D2qe5A2n05D1213D0b20A0rb8A088cD1x04A1s67D0y01D1pc7D0n58A0v3cD02c0A1b89A0708D1w3aA1na2A", "1ib0A0e81D0j56D0k51A2d98D0b5bD24b4D1q83D2h02D2314D2930A0of3A0v79A1ud0A0rd9D1y14A1b18D1e37A0u5aA00d4A", "09b2A2856D1271A0faaD1y93D0q02D0o01A0zd5A2q48D1x50A2k8cD0158A1g30A1024D14f2A1924A1r4aD1b0bD1m10D00daA", "09c0A0m39D0p73D2564A0d06D0c10A1a2bD1b99A1c90A0014D1k01D05e3A2k50A2gb0D0ya7A0scaD01c8D0434A1veaA0w08D", "0m72A0904D11a1A0b02D281bD0l29D0ic0A2g56A03c2D1u49A0750A0a00D2d57D1jf1A0x36D1n44A0ub0D2r04A2e07D2699A", "2861A1z14D0e19D1aa0A1o97D0qe4A2r41A2382D1lc0A1514A0vcaD2j0bD0r89A1dacD1680D1006D1u8aD1q39A0722A0uc6A", "0j92A2195D11b2A1c57D2850A2241D1mb7D1l29D0z75A2o03D1e36D2i12A02e3A268aD2c70A01b9D0o35A1xe9A1td3D00d1A", "0ib1A0l1aD2q56D1z63A1924A1h2cD0n82D1698D0ta4D2647A2ge3A0uaaA1104D1m02A1q90A15acD1x08D1l30A0422D1e06A", "0lc2A1236D2872A2a99D0k30A2f03D2328D2oe5A1e20D1u6aD1972D2c46A2m0cD2ea9A2l00A22e0A00bcD1w92A1b19A0880D", "2561A1924D2937D1o90A2q01D1z09D0v59A2c79A0724A235bD0s28A2f96D1ld2A0ud3D21b5A0091D1u01A153cD1v05D0tf0A", "0cc0A0m56D18e3A1353A0d14D2812A2781D1k39D1jb8D2c78A0r33A0381A1098A0107D1n94A1x1bD0sc3D05baD0762D06baA", "2870A0c18D1i22D2ma4A254cD2b44A2i25A1lc1A2c50D1pc4D0r20A1o9aD1td9A0tf6A0y06D0sd6D2r01A10a0A2a45D050aD", "0952A2j37D1209D2n15A0i81A2575D13d4A0k71D1cb9D21f7A2gf2A1g15D2e4cD2l22D1e30A04a0A0ubbD0639A1nd0A1u10D", "0b81A2q13D0p88D0lc2A0376D2o30A0i3cD0h09D1w13A0k01D0249A0118A1rb3D29e1A1gaaD1t00A0ya4A16eaA0ud1D1e35D", "2860A0i08D0b2aD2020D0c55D0je0A1k04A0a93D0320A1v84A2k13D2cb5A1n8aA2i7cD2e42A0x28A1790D1qb0A0701D2605D", "2880A0g50D1366D2m64A1y22D2q5cD0l38D1805D2405A0uc8A1pa3A2c37A1q32A1w2aD1gc2A2de0A1u2aA1raaD1v0cD0207D", "1ab2A0d36D1770A0q5aD2r51A02a2D1u73D1q35A2269A0108D0zd1A0u5cD2618A0e88D0b00A1le5A2g44D0x0aD2460D1m98A", "0l90A1793D0h6aD1he5A2518D19b2A2p17A1s0aD1b64D2k71A2776A0j41A0xd8D2b1cD2l02D0u21A0s80D1j01A1x3aA0r26D", "0c20A1i04D2q01A2507D2ja4A2999D2b5bD1cc8A2a96D1jf2A2d72A04c2D0752D10e0A2kd4A0n29D1820D1ec0A1w60A0102D", "0l92A0q1bD0d64D1ae0A2822D1206D2q01A1826A1d45A0s9aD2ac0A2231A2ec1D1ed7D0wbaA0ya0A0f78D0t50D1gbcD2kd9A", "0c62A1z05D0g5aD0be2A2540A2lb7D0ec1A26c3D0t02A2981D1e30D0k24A1g87A1u02D1488D0na0A2c80A001aD1x3aA055cD", "1ia0A1255D19c2A1k33D0j2bD0900D1p59A08e5A0w75A0459D26c3D2b33A0r17D0ya8D1x67D0100A2gf0A14a2D2k17A1n67A", "1a90A2515D1i40D0n31A0374A2192D1x70A1114A0p88D0e09D0x58A0tc0A1t23D06f8A1de2A0u45A2601D270cD1v07D0yc5D", "1240A0816D2o31D1904D2f26A2574A1a79D0ob4A215cD1xa6D1r19D1022A2000A1ge8A1ma4D0wc2A1uc2D2c97A2re0A1v00D", "2862A0b3aD0m56D2jc1A2k6cD0p02D13e4A2g40A1520A2318D0x95A0ydaD0n14A2699A1616D2c00A0z34A1z20D0254D2l93D", "1i80A0f81D2r4bD0d54D2h60A2q87D0t47A1tb0A07a7A01d1A1p28D1825A2979D0r15D1009D1ge6A2o06A2g32A2b10D0u2aD", "0m70A0g64D0d07D0k33A0l12A0p10D230bD17d2A0z52D19b0A0s02D0692A2af3A1x79D1u4aA10b0D0v55A2b97A1f6cD2ka6D", "2q83A0e58D0p85D13e2A0b04D0a01A0ka5A1b83D0231A1y24A1s8aD2e54A1c0aD0s4aA0y21D00d9D244cD2c09A0va0A1q91D", "09a0A0d24D1i40A1h81D0k07D117aD2rd4A2a02A0n88A0r20D1s8cD1a61A1q1bD1cf6A1n29D1m1aA0s66D2d83A1tc1A2ed4D", "0q54A2j59D28a1A1717D0n1aD0473D1h80A1ad4A2gc7D2o04D2h10A180cD1g31A2a8bD02c4D1q50D1bf6A15c2A2ee2A003aA", "0972A2506D2b42A0q74D0j7aD2404A2g4cD0b24A2ne0A2797D1nfaA1mc0D2fa0A2d29D0x04D0f50D01b9A26acD2kd9A0r58A", "2861A1k28D1h6aD0q55D29b7A1l81A26c3A0g31A2b7cD2fa3D0n02D2c14D05f2A07a1A1n98A1x16D0yd1A0u10A0rc1D0253D", "0g90A2855D1a73D2q53A1o75A2n51D0t03D0j10A2bf5A1233A0nd2A036bD0u1cD1nb5A00b1A2cc8D0s15D0110D20aaD10eaA", "0q54A0l4bD1915D1a91A2j70A0897D0vf5A1312A1g58D0s33A1mbaA0z1aD1re9A1wd5D1x50D1q07D10d3A2e72D2o91D1cb1A", "1z90A2839D1y53A2r75D2h60D0883D2b77A253bD2kb8A2d27D1o21A2402D0302A1v40A1wc5A0vc7D02f7A0fd0A2gc1D1644D", "0c72A0946D1i14D2f96A1h40A2p00D0o1bD29e1A1j58A1ob6A1xb8D0n9aD0r12A1nd3D0z38D0w72D1db0A0sd1D072aA2e90A", "0ca0A1860D2362D2182A2499D1qc8A1c44D0b44A142bD0n06D1s29D04cbD1103A1b24A1y62A00a4D2229A2ca6D0zf9A1wd5A", "1z93A1945D2n40A0a39D1a5cD0q00D0hb1A2912D1c77D26b2D0ne2A1ed4D0459A0l12A0739A0yd0A0wd0D0006D15caA0r64A", "2j71A2m24D1o23A0q61D1k94A0c56D22c6A02c8D1c19D0o4bD1b07D1ud0A1x6aA2d05A21e4A0342A2cc4D1590A1603D0r32D", "2m32A2j1aD0e03D2a71A0f08D0b50A1m8aA1a7cD1r41D0nf8A0601A2kc8D1dd5A2r72D1q06A08a1A2dc0A2gb0D1e96D1n15D", "1i61A2j24D0i5aD1822A1fe4A1y46D2q88D1761D0b0cD03b0A1q08D1t38A1dc4A0g01A00aaA0u42D1v03D1nacD1m80A078aA", "1z73A2q23D283bD1a30A0l49D2ae3A2n31D1cc5A2005D2d03A0y57A26b9A0366D1517D1s98A1qc3D2g50A2p17A0z0aD0xa5D", "0992A1a25D191bD1i49D0kd6A0g07D2h02A0i23D23f4A1rb0A0v70A1041A0y27A17b6A1n79A1ua1D0621D14d6D1w50D2edbD", "0l72A0i67D2q95A2169D2802D2f50A1810A2095D0o31A2e27D1d47A2i9cD1z40D0w3aD22e9A04d0A14c3D0s54D02b7A00f6A", "0c72A0h36D0i64D2j30A2569D0g52D1h20D194bD2c49A1ge7A2298A26c2A0x2aD02c7D1sa4A0r29A1p07D1b15A1656A1q13D", "2841A0p41D1a0aD2m74A2j45D0a18D2hb5A1j94A2oa9D07d9A1t90A017cD03cbD1wf7A2gc2A0y60A0q20A1cb3D2413D1u00D", "1ac1A2q59D2m77D17f2A0g53A2i14D1k2bD1f81A0i10A06a3D0401D1561D1m3aA1ca1D1ra6A0z06D16b9A0060A2e18D1477A", "1942A2842D0m08D0q13A0lb2A2575D2b05D2pf3A13d4A2c78A0x0aD1q61A0r9aD1r8cD1x80A0s66A05dcD1h80D16daD1s95A", "0gb0A0l18D0i62A0p05D0o3bD1895D1w34A0603A25e2A0yd2D163aA1k70D159aA1o32D1c18A1041A14d7D2edaD0v0aD2d92A", "1k70A1162D0i65D10a0A2327D1zd1A2fa8D01a8A1344A0q21A1tabD0y8aD144aD0b30D1w8aA1v01D1qf3A0c01A054cD0795A", "1id0A0i65D1z5aD0a90A2522D27a7A0c18D2a25A0b20D1rf2A0w74A0706D2645A1t1aD1s88A1wd7D1eb4A0r60A2ec0D1nd3D", "0m73A0906D0c1aD0ha0A0b1cD0g18D0j04D2191D2k51A1793D2p01D0ff2A2e20A0rd6D1vc3A0y38A2bd6A0000A0sdaD05b9A", "2mb0A1341D1z43D1855D1o83A0k39D1r68A1xd3A0y38A2kb7D030aD0s08A0w55A0f6bD23d7A1e77D06daD0ud5D0771A10faA", "0q84A2j56D0g51A0f0aD1715A2o42D1s8aD1od1A0za5A1m07D1h7cD163aA1q2cD1xd3D1jf0A2148D2c70A02c1D00b8A1v90A", "1993A1i39D186bD0i40A0mb3A1g35D0oe4A1102D2c20A1d87D0067A2940D0v37D1w79A0w00A0s39A1t74A1md4D051aD0y00D", "19c2A1i26D0a83D0m60A1c43A2020D2f22A1d98D0h7aD0144D1be2A2lf7A0sdaA0702D2q00A1452D0049D0w96A2r8cD0ua8A", "0qb4A0c5bD2n44D0i50A0t93A2m09D2g87D23d7A0r42D1210A0b50D2fd0A0s17D2037A1e9aA0z01D0x46D05faA2kc3D26f0A", "1i60A2q30D2j6aD1h85A2430A1y27D1s3bD03b7A1462D1taaA0he4A00d7D2l88D1q55D1c02D0u01A2p94D23c0A1pa3A2k25A", "0bc1A0h46D0j64D1f66A2n82D126cD2q0aD2h18D2013A0zbaA2fa2A0x0aA1jf8A1c0cD00e2A1u13D0rdaA1v06D0220A1500D", "0l42A0d37D280bD1ka2A0a06A0e83D0m62A1795D1g80A2bc7A1e71D0428A15c8D2ef5A2d14D2649D2l11A1r01D1mccD1sc0A", "2523A2n15D1319D0870A0n03D1k40D1z63D1of1A2id2A0599A0647A1r10A1lb6D1e78A1c9bD1s01D22c9A1n31A2p0bD2db9D", "2590A1z38D18b6A0j4bD1161A0o04D1q04A0290D1m41D0yb6D2lc0A2292D2465D0746A2dc3D0wd5A12f1A168aA1u12A1t07D", "2852A0g03D1a18D2a83A2f2aD1k76D2lb4A0id1A1u35D0taaD2h81D0n10A0xfaA2b5cD1033A1616A1vd3D0y06D27f0A00b0A", "1i61A0c31D0e0cD0m43A1s90A1a66D2768D24d4A1l34D2kb3A1wd4D05d0A2017A0b3aD1t9aA0x09D1vf2A0zd0D1ed8D1pf8A", "1i60A0j09D0l56D1z80A0k01D2fc4A20a4A2j2bD0806A12e2A0s44D0f80D0x30A1rc2D1h23A0003D1qcbD2dc4D0uf0A1v43A", "0942A0g08D1i16D19b2A1y64A2m0cD2072D2lb8D1820A0470A1bb4D2k91A1je0A2cd7A1e50D0zc0D2796A1w24D0w28A0t02D", "2ma1A0m64D08f2A1h49D1z80A1106D0kd1A2g33A2203D0x62D0216A1l58A2k2cD1r50D0199A2i8bD26c9A1x08D0y3aA15d7D", "0991A0d47D0g01D0hc2A0q50A0o4aD0149A021bD1915D1624A1v43D1pb4D0r20A0s00A1b77A0v18A1t4cD1e18D1cb9D0ff5A", "0la1A0m53D0q79D1861A1he6A0k4bD0oc5A1f07D0812A2b32A29a1D1d85A2ef0A1657A0x61D1ec6D104aA0s2cD0w65D1x14D", "2j94A0g17D122cD0p41A0m41D0e22A2p4aD2ib0A26d0A1643D0sd3D0w80A0479A1075A1jb8A0be3A0602D1ud6D0u05D1d84D", "28a0A0p40D2m3aD1933A2r83D0c62A1f87D1vd3A2k06D2d42D2035D0114A1pc6A169aA0x58D0740A148cD1w21D0r20A2pe7A", "0if1A0h79D1992A1z16D1k32A0cd0A1l09D1o71A0q14A2l1bD1g62D0sd3D1q55A15b4D24b7A0rc0D1623D1nb3A2k79A07abD", "0b74A1p7aD2i35D1k40A1f02D0d67D136cD18e4A1111A0117D0cc0A1b09D0x09A1q60A2k93D2e04D2781D03a0A0229A07a5A", "0b12A0t09D1k16D0c72A0g12D1g5bD2654D2d30A0d68D2af6A2ld8A2n10D0091A1bc6D0w59A1t9aA0y35A29d1A0zc2D07b4D", "0ib3A0c39D2n55A0o35D0h3bD2380A0q71D1b62A1cb3D1jd3A1707D1904A0s42D2441A1va0A2k98A0704D1021D1w12A1t0cD", "1i71A0d45D1a03D1320A1z11D0m0aD0ec1A0b67D2n05A0v39A2ge6A1p7cD1xa1A2206D0458A2ed9D1t2cD0ra7A1qc3D1jf1A", "0m93A1k4aD1874A1v55D2098D25c0A0d61D1tbaA15b4D1w55A03b6D191cD2kf1A1e57D141aA00bbD0y0aD0r4aA2d07A0v60A", "2594A0b75D03c4A0pe5A2i70A2a30D2p5bD0c08D2d40A0j14A2gc9D2l0cD2m34A2666A1r15D1663D0s22D0ff0A06cbD2e21A", "2842A2513D082bD2090A0e85D09c1A0k13A1769D2137D0w06D1ae1A1q62A1bbbD1va8A0t40D1n2aA1579A1e45D0y0cD100aA", "13a0A1936D2872A0f80D1744A04a2D0b02D0h7cD2010A2j2aD0130A1cd8A2127A2710D1wc2A1sb9D1e60A1464D020cD0v09A", "2jb2A0b64D0g80A1i06D2qd2A1739D2o22A2104A0560D1c02D1b46A15aaD0wd2D1q59A0e2bD0462D16caA2e41A14bcD0x00A", "1ib1A2cbaD0j34D0a70A24b8D0c92A1k02D1710A2r34A0268D2nf1A2l40A2e37D1c2aD15b2D1vb5D14d8A22d0A1tbcD1059A", "0980A0c5aD1ib1A0j04D0823A2732D1303A2ba2D1120D2i67A1ra7D2c5cD06f9A1tb4D2kd9A1w60A2d85D1428D2ee1A1p46A", "0971A0b29D2m74D1i30A2pc4A2h01D0i53A177bD0e00A2cc7D1a72D2ra6A0690A2g96D2kc9D20f6A1q0bD26b1A004cD0ud0A", "1260A0j66D1a94A0f60D2hc2A2je2A1d24D1r7aD0g02D0q3cD2902A0w22A2i44A0529D1006D1pb9D0168D0630A0u5aA16c9A", "1z83A0l09D0i17D0g3bD1fa1A2lc8A0b04D2481D0851A1r21D0u08A2612A1ec1A2i30A1nc9D2ce9A1tc3D00a6D16d3A2e52D", "1i81A0916D0g29D1312D0d04D2j4cD1660A2gb3A2q00D1u34A2k38A0rcaA2db4D0yd4A0wcbD21e7A10e2A1na8A1vd9D2cc2D", "1ia1A0l5aD0c81A0j64A0h72D13c0A2934D1r51A2r06D06c8D0b01A1ce1A0x32A2e09D1tacD0725A0s19A1s3cD0y32D0r0bD", "1i30A1z31D282aD0ma3A0860A0t38D2q83D2r6cD15e1A0s86A2k00D2ad3A1014D1w54D23f3A0714A1xc1A1495D00d8D0r00A", "0990A2535D0b10D0lb2A0j19D1c32A0e8cD0z78A0512D2r16A2452D0xb4D0ydaA0t1bD1fd2A0sbaD2g06D28f2A0612A2d54A", "1z83A2j4cD0a29D20b7A0k23D0906D2f06A1c33A2r84D1ae1A1bb7D0350A1ua9D02c2D2q41D1029A0s58A1ta0A0v20A1v00D", "0961A1z56D2oc5A0a0bD0x39A1w43D26e5A1y9aD1ma9A0d62D0p05A0207D07a5A1280A1db0A0vf9A0070D1gbcD0r29D1005D", "0q53A2r33D0f55D2818D0d4aD0830A1l27A01a5A2jd4A1b83A1gbcD2901D0791A1515D0r0bD2g01A2c71D1nc7D0y7aA0vf9A", "0980A0i46D13b1A1228D0qd4A0m60A1a22A0fa2D2k0aD0640D2af1A1b7aD0w03D1jacD1700A0z40A0s00D1024D1w7aA0x44A", "0i33A093bD0g06D2590A0q51A1k70D1i10A2283D1b00D0o76A07b9A1vdaA2cb2A1e02D1wdaD0r70A1p97D0u59D24f6A10b4D", "2j53A192bD0c38D2o97A0f05D1833D0l01A26c5A0t90A2371D2lb6D163aA1sb0A0s09D1oe0A1556D14d0D1td4D1b33A1rf6A", "0l21A2m07D2b1bD2104D1181A0p83D0d65D2q59D02b9A0fa0A0501D0u99A1g06A0w42A2n81D2cd5A1v42D1pb7D1u60A1546A", "1270A2537D2ja3A090bD2393D0k06A0f34A0i53A2m20D1dd0A0ud1D0329D2ea5D1620A0715D0z02D1u29A2ka9D1bd8A06b1A", "0q14A1h05D2a64A0b48D0990A2m5aD2770D0k93D1bd3A280cD10c5D1v3aA0142A0w70A0y51D0uf1A03d9A1m33D2d0aD14b6A", "0992A0b1aD1i43D0ib1A1o76D2m5cD2q40A2326A1d04D2rd6A1s70A1p08D1hf3A0sa1D1m02A1545D1422D0w49A1xe1A0ydbD", "0g53A0j26D2572A1f72D173aD2r20A0d1cD0t38D1s03D2d02A2q10D1zd2A02b2A1bc8D0w94D0kf2A1xa6A161aA1tdbD0s3aA", "0c62A190aD0e14D0m28D2jb4A1862D0h46D2lb9D1028A0uc0A1j40A01e9A2o11A1u02D0706D0sa0A1h20D1t8aA22a4D1p08A", "1ib0A0910D0g54D0od1A2oa9D0z63A0p84A1sa6D130bD1114A0240A1tbbD0s17D145aA0w22D1vf7A2037A1005D2c57D0x56A", "2j73A1306D2l13A0c58D0a36A0le0A1b2cD08c2A1h63D05c0D1u03D0fa6A00daD2k92A2d00A0s29D0900D03b5D1p40A0u5aA", "0c71A0b69D2n15D0ec3A1h96A0g51D1y25A0v17D09e1A0w63D2f0aD22a0A0z54A1s08A1vdbD01b5D2110A0710D2402D2e49A", "1973A1i4bD2j29D0le2A0b03D1g56D2o01A2rc6A0k30A2530D2g48A04c4D0ra7A1qc1A0za2D1l28A06a2A1n0aD2e1cD1wa8D", "1i81A0g69D1927D2n22A0ff4A0a66A2m72D2p4cD0j04D2b50A2j02A2ad6A16dbD27b1A24d0A1ma5D0rc0D1v47A1n06D0041D", "1291A0p24D2n77D0c40A1c71A1z69D2pd6A0v27D2h02D0172D1826A1y00D2619D1006D2a2cD1404A04f9A1eb9A0yb5A1n68A", "0cb0A1170D0e90A0m04D1850A2lb2D0431A0nb9D0b73A22b7D1h2bD1j22D2326A2000A2df8A1p08D1q49D0xe5A0258A1v00D", "0g61A1127D0qa4A1f09D0h80A2n22D0t8cD0n07A2rc6A1535A2g41A0249A1r05D0w3cD04caD2613A0if3A1k80D0vc8D0sd5D", "0cd1A2857D2792D1xb7A1c94D0j60A0830D0o86A0k12D2g22A0s8cD1g05D2135A1s5bD2607D021aD1510A1u6aA1019A0015A", "0i80A0a83D1ha3A1228D1866A0251D0m31A1z6cD0425D0051A0z13D0ne3A0y66D2kc9A1bc5D1vc5A1q0aD1rbaD0v19A14d1A", "0l70A0q01D1915D2538D11b0A2313A1ca6D2ad1A1s58A087aD1733D0f0aD14caA0x07D0w90D0s33A07b2D150aA163aA1x9aA", "1i71A0i6aD0d45D0kf4A2a72D0b47D250cD1rd0A0z43A1g08A0214D1d38A1ma1A2fc7A2229D2k41D05bcD1q23A1s95A1e06D", "0c82A2808D0p66D1y22A2m54D2904A0m1aD0g62D2jf0A1n70A2320D06d6A0468A2k02D057cD1v26D1490A1xb0A0u2aA0090D", "1i80A1926D1846A233bD2979D2l73D1ac4A1sa1A1gbbD2500D0o08D15f9A2a05A0000A07c6D2220A1j50A2ia1D1tc8D0sf0A", "0l72A2r24D2o52D0oa1A1a21A2l96D0m6bD1p18D1480A1qf8A2gc5A1759D0r06D1r46D0z50A2498A2e02D1nd9A0154A1t70D", "25b1A0l35D2m51D0b84A2935A0o07D2i04A0t7bD1z59D1qe6A03d0A1053A1wd0D1g23D0221A2201D1561A1v2aD14d7D0s91A", "1i91A2972D0j1cD1o16A1p0aD28b2A0l47D2k69A1u95D1ld6A0354A1v54D1n18D0sdaD1wfaA0206D0y34A1014D0x70A2e76A", "2851A0d49D1303D1hc5A1820A0q76D1aa1A1q06D2r9bD23e2A1o16A0vc2D0s1bD1b70A1x18D1s99A0r60D2d00D15f0A0379A", "1941A2m17D0h32D1a94A1q65A2h6aD0i5cD0217A1672A12e3A2b04D24b8D0nb4D1u0aD2gb1A1j10A0fc4A1x85D1e80A15daD", "0b80A0c03D2826D13b4A2r28D2j31D0d01A0i6aD04d7A2k0aD0n60A1af4A109aA05bcD2ed5D0fd0A1nc0D2d6cD0726A0z22A", "0mc0A0o88D1871D2la0A0953D1da8A1u71A2r76D2a52A2f7bD0807D0se8A0n06A0d33A21f1A0rdaD1n14D042aD0111A0301D", "2850A1302D1272A1o77D19b0A2q74D2j10A087bD0m32A2f91D2330D0405D1l0bD2ed7A0099A1s29D2de3A0ycaA0x37D15d0A", "1941A0b37D2590A2q21D2721A2p74D1h09D1lb1A2b17A2e0bD1u04D0r03A1v43D0070A2966A076aD2g89A247cD1wbaA0ybaD", "0c82A0l27D1f25A0h73D2j64A1r0bD1425D2qf2A1e19D0fa3A1045A20d0A1wd0D00c6A0vb0A1691D2l8aD2ebaA1506D0r4cD", "0m71A0q08D2q23A0o32D1i4aD0cd2A1za3A1464D192cD1tfaA0605D2r40A1bc5D2e40D1e08A1nf4A2kc8D1vd2D0y8aA1uf0A", "0ld0A1i45D0g83A1a07D0p21A0m61D1hf1A0i0cD2haaD1ja4A1vc8D155aA0v06A1623D1p01D0wa0A1r2aD1061A2600A0u88D", "0i72A2r1aD0942A2f0cD1975D0kc4A29aaD2i63D1r68D2oe7A1qf2A0f15A0ua9A1vccD02a0A2a50D0116D1u24D1b95A0s22A", "0l70A1261D0q48D0jc1A2ae0A2j25D181aD2p53D2297A0u25A0y5aA013cD0506D0ra3A0z06A1tc9D0x1aA16d9A04abD1bb6D", "0c20A0i12D0d16D1y76A0q79D0t41A1a7cD2109D1244D18f4A0709A1ed7D0r10D0098A0y70A1lc8A2q70D2gc3A1504D16d0A", "0ia2A1i18D2r83A121bD1a31A2faaD0m53A1ge8A2510A2la3D1o31D1bccD0w2aA1000D27d1A0u60A1vd1D01c5D07f0A2g06D", "0g90A0h19D0p84D0q21D0m36D13c4A0ae4A2629A1664A0i1bD06ccD2e50A0e12A2230A1gd0A1pc1D0x07D0005D1naaA1544D", "1340A2843D0he3A0l07D1z05D2n13A1h9aD2mc0A0z61A1p09D1eb0D00a1A02b9A0721D0n8cD15c5D1q77A0u59D1na6A1x81A", "0cc1A2847D1344A1f85D254aD1h93D0t05D0m00A2j01D2k61A0v99A0f6cD1l24A2lf0A0u2bD1466A2ae5A1nd0D1v80A0y80D", "0l82A0i64D1hd2A0q0bD1932D2m57D2jf1A0m13A1q05D1v3aA2179D1056A0r51A1nd6D2c30A1p35A1x70A0z20D158cD0470D", "1aa3A0b47D21a5D2fc7A1971A2031D0c3bD2nf5A2509D1w40A0j05D2219A0k00A0we3A29c0A2dc3D1600D01a1D2e25A2c03D", "1z63A2i5aD0c92A1f96D013cD0l23D0d40A2ne0A1o20A1ud4D1600D2g65D2m00A0437D1mc6A2o40D1jb0A1xb8D0ud8A073aA", "0l62A2m56D1k22D0n40A0dd2A0k0cD203aD1910D2764D26caD1rc3D0184A1of5A2h17A0608D1qa4A2c47A2g48D0y3aA1m8aA", "0a30A2j31D0g05D0nb1A2m84A0e59D137cD2g50A2013A1h57D0ie3A0rd5D1n71A0759A1m18D0x13D1pb9A14daD241aD03a6A", "0992A2578D2o74A0h12D0lb0A0a80D2f20A2a42A1s00D0d1bD12d2A2kf5A2i27A00cbD1e60A2227D15d2D0780A1n08D1u59D", "09d2A0h52D0i57D1384A1225D0t22A0402D00a0A2gacD0u80A0fa4A1b6aD1h02A03caD1lf8A0q00D0p1cD1d64A1ed4D1nf4A", "1i60A1906D0m20A2562D2959D0jc0A1801D1ge0A1p04A2ba7D1e4bD2245A0y41A2pa0A0084D0ne7A1dbaD0u80D0ra5D0799A", "1a81A0h26D2524D2ra6A174cD20abD0pe5A1la0A1b59A1s89D1m62D0f1aD0yd7D1r17A1522A0u54A1j08D1q02D0z10A0wcaA", "0bb1A1236D2q31A0i03D2d01D1152A0893A2ia2D1a0aD05f0A0n78A1qd2A2l13A256cD0ae6A2470A1v70D1498D15d4D16daD", "0l71A2m57D09d2A0a41D0q2aD2350A298cD1j35D1l93A0fb4A1qc3D1of1A0u94D2727A1w0cD2gcaD1r48A1434A0v04D1bf9A", "1i80A0d58D1f72D2jd4A0g24D0a21A1k1bD0n80D2364A2gc6D26f3A1gbcD0y3aA0wbaA22c0A0vf9A1b17D1e03D0442A1p01D", "2ja4A0i26D1i04D1901A0b79D2mf1A0k08D28d0A1p7bD1522A1652A0nacD1xb1D1f42D0y84A1b48A0f1aD2e2aA0756A0w0cD", "0dc3A0c58D2584A0q25D1830A2701D1k1bD2p16A0le0A2h90D1w01A1ca3D2239A1508D0yc5D2kccD0x6aA0750A2d52D1070A", "0i40A0b40D2m39D0937D2843D08b6A0d6cD1o05D2676A0v12A24d6A2297A0sb2A0wd6D1df6A0u83A1585D0y21D0239A0n0cD", "0b64A0d16D0a1bD0k32A2j08D2ba6A279aD2id7A1q93A0e73D1471A1hc0A2lb0D1022D01c5D2cccD1rc8D0620A2207A1nf7A", "0m93A0j63D2n5aD2r60A2qb0A1706D2p04A24b0D1g44A0e5cD1r61D0v86D00baA2i23A1078D2le2A0f10D1uc8A1510A03c8D", "0l50A0m15D2m82A1178D1i30A137aD0e01D0af2A0y19D1x9aA23a0A1j6cD0fd7A0t14A1q0bD0v80D2ca4D2gccD1wd3A0701A", "1zb2A0933D1371A0cd0A2a27D193bD1890D1b24A1004D0z41A1n99A2c39A08f0A0y19D2302A0319A0vb7D1p45D0795D0sd9D", "1ab3A2j77D2591A0l19D1250A0q5bD1k01D2ff3A0k91D0m33A2k27D0553D0405D0u18A1413D010cD24d1A1621A1t05A0rd7A", "0990A1235D0q70A196aD1bd8A1g53D10b8D2m34A1528D1c0aD271cD2i05A2541D0x8aA1u55A0y40A0312D2g8cD2ec0A00c4A", "1280A0i15D0l57D1z13A1921D0kf1A0a0bD2h59D24d6A0f13D2e09D1xa1A0s3aA2ga9A207cD1443A15d1D1u35A0721A02c9D", "2872A0l07D0k41A0o2bD2ja4A1z10A249cD1j74D04a8D1wc8A0092A1n19D0s02D0i42D0vcaD0ud0A2ea6D2nf4A1q59A16b0A", "1i90A1a22D1y20A1750D0j39D0m56D19d2A1z0bD1q09A0t24D01c3D0w94D0u2aA0z06D18b6A14d9D2cf7A1lf0A0s72A0737A", "0m40A0c27D0933D2397A0p65A0nb7A1201D202bD1e29D1gd1A29b0A1j10A0ua0D22bbD0xe9A10d4D1w27A17f1A2g85D0s25D", "0l90A2815D2569D1kd2A2n51D0i12A2o03D0f1bD0873A01c9A26b7D1j35A0rd2D1q9cD0631A2ccbD0u55A24f1A16d4D10b0A", "1221A0j07D0e45A0a45D0902A0t23D0ca2A0i69D0sabD2k4cD0of6A0487A1r50A1ud7D1yd3A2c51D1071A1n65A0ya2D0011D", "2j62A0i07D0t83A2f2aD1g34A1c05D2184D1hb3A2nd4A1m49A2i00A2l01D07d9D29a6D2ef5A2c20A249bD2df9A1t43D03a8D", "0l80A1a38D1z15D0168A0j21D2m3aD0v37A1714A1153D2e21A19d0A0yd2D009aA1h9cD0if1A06b0D1edaA1u17D0r02D154aA", "0l40A2m03D1323A0b40D2q82A2a87D23c7A2d79D1z5bD1463A0e84D0xd3A1c08D0w82D2l06A0rf4A00e9A1ua9A0y21D1n25D", "1290A2j17D0e70A1h53A0d33A1789D2792D2nb0A010bD1s39D26a9A1d7bD00b6D1we0A1j33D1p41D1ce8A0rd0D1ed4A1m1aA", "0l81A1i03D0b56D0jd4A2j09D1z61D1j06A1a2bD2d41A15c0A1u65A08a5A1p49A0y22A1ebcD0udbD02aaD04f1A16c8D2c07D", "0mb0A0e59D0q61D1363D0881A0fd3A0n47D24b6D0vf6A0a41A2705D1f66A2g12A1g2bD2l98A0t05A0y3aA0s02D1r9cD1w75D", "0i71A1i33D130aD1c58A2jd3A2a35D1114A274cD00b7D24b5A2q30A2d10D1gbbD1se0A2nf5A23a1D1u67D0612D1551A1r92A", "1i60A2q67D1994A2n02D1k85D13f3A2b20D1sd7A2d22A2l8cD1jbaD0n39D1g37A1a01A061aD02d2A0x24D1n46D051aA1rb2A", "1ib1A2837D0c5aD1k90A2pd2A2j7cD2f71D0a32A0814D0n13A00d3D1u5aA2687A1nd6D0766A0zf5A2o0cD0319A0r09D1593D", "2j94A0d29D0i61A0897D2o26D11c0A0k45A0j02D2me1A1l5cD1r12A0v91D0630A0700A1j0bD0ra3D2h9bD1609A0yc4D0zdaA", "0cb0A1354D1780D1z63A0e0cD1m94A0r49D1g99D0u3aA24d7A0k16D2i21A0v01D2p82D1p19A0700A0z45A1e68D2da7D1590A", "1i81A0i2aD0e52D13b0A2j44D2r4cD0k57D0u66A2c29A05b8D1cd8A1tcbD16b6D2243A0y09D2ed9D1450A0m03A0wf7A0s48A", "0mb3A0946D0i71A0j44D0d02D2j7cD25e2A0h09D1o25A1p59A1l10A0s98D1ed2D019aD1s0bD0740A1506D1n05A1vd0A0r92A", "0ca0A0e81D1i16D1a11A2bf1A2079D0d53A230bD1o53D1n34D1636A0201D1mc9A29d0A1b79A147bD0w30A1w30D0r85A1qcaD", "0g90A1a14D2820D2n42A1d24A1k87D2rf3A0bd4A0i5cD0xb4D0tb4A1762D2007D2e22D1e49D148aA0s64A0r06A0720A1v01D", "0m40A2j48D1260A1106D0ba4A1z60D0j23A2n5bD2ia6D0o04A1se5A0u64D0vb0A1x21D0x62D16b3D07caA04f0A1n09D14d2A", "0d51A0o09D0i42D2490A1id1A2537D1ab2A2l25D1760D2p9cD1v76A1y04A0n7aD0772A0322A1wd8D2nf1A1539A102bD0yd5D", "0b74A0c57D0mb0A2q5bD0fe3A0k29D2o25A1408D1tb9D1u16D1990A0l21D0554D0208A2k30A0060A0r13D2483D0y57A1naaA", "0i80A0c14D0g22D2j68D0q16D1fd5A1k40D1lb6A1u14A2a36A2p3cD2i09D2d08A2g59A0x20A0yc5D1g9aD0s00D00aaA1ne3A", "0dc2A0i63D2mf2A0g36D2f43A1896A1i1aD2j12A2a3cD0w07D1x78D1d70A0t51D0005D2202D0638D1520A1n78A0r50A1058A", "1990A2838D2513D1z70A0910A2646D18c5A2d10D2e15D240aD0vc6D0pf1A22baD2ce9A2a61D0w0aA0u94D162aA00c0A1552A"];
var ICON_PNG = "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";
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
.avatar{flex:none;width:52px;height:52px;border-radius:14px;background:#fff;color:var(--navy);font-weight:800;font-size:20px;letter-spacing:.02em;display:flex;align-items:center;justify-content:center}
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
.hist{list-style:none;margin:0;padding:2px 14px;background:#fff;border:1px solid var(--line);border-radius:14px;max-height:330px;overflow:auto}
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
        <div class="avatar" id="c-avatar" aria-hidden="true"></div>
        <div class="hero-id">
          <p class="hero-hi">Welcome to FinPlay</p>
          <h2 id="c-name"></h2>
          <p class="hero-sub"><span id="c-arn"></span><span id="c-city"></span></p>
        </div>
        <button class="hero-out" id="b-notme" type="button">Log out</button>
      </div>
      <div class="hero-stats">
        <div><b id="c-total">0</b><span>Games played</span><i>&nbsp;</i></div>
        <div><b id="c-best">-</b><span>Crossword best</span><i id="c-besttime">Not played yet</i></div>
        <div><b id="c-wsbest">-</b><span>Word Search best</span><i id="c-wstime">Not played yet</i></div>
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
    </div>

    <div id="hist-box" hidden>
      <h3 class="dash-h">Your games</h3>
      <ul class="hist" id="hist"></ul>
    </div>

    <details class="fold">
      <summary>How to play</summary>
      <ul class="rules">
        <li>Crossword: tap a square and type. Tap the same square again to switch between Across and Down.</li>
        <li>Word Search: read the clue, then drag over the word in the grid. Words run across or down.</li>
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
  D = d;
  $('c-nosave').hidden = saving !== false;
  var name = d.name || ('ARN-' + d.arn);
  $('c-name').textContent = name;
  var parts = name.replace(/[^A-Za-z ]/g, ' ').trim().split(/\\s+/);
  $('c-avatar').textContent = ((parts[0] || 'F').charAt(0) + (parts[1] || '').charAt(0)).toUpperCase();
  $('c-arn').textContent = 'ARN-' + d.arn;
  $('c-city').textContent = d.city || ''; $('c-city').hidden = !d.city;
  $('c-mobile').textContent = d.mobile || '-';
  $('c-email').textContent = d.email || '-';
  $('c-valid').textContent = fmtDate(d.validTill);
  if(d.expired){ var t = document.createElement('span'); t.className = 'tag'; t.textContent = 'Expired'; $('c-valid').appendChild(t); }
  // the three numbers in the welcome panel
  var plays = d.plays || 0, wsPlays = d.wsPlays || 0;
  $('c-total').textContent = plays + wsPlays;
  $('c-best').textContent = plays ? d.bestCorrect + '/20' : '-';
  $('c-besttime').textContent = plays ? 'in ' + mmss(d.bestTime) : 'Not played yet';
  $('c-wsbest').textContent = wsPlays ? d.wsBest + '/15' : '-';
  $('c-wstime').textContent = wsPlays ? 'in ' + mmss(d.wsTime) : 'Not played yet';
  // past games, newest first
  var list = $('hist'); list.innerHTML = '';
  (games || []).forEach(function(g){
    var ws = g.game === 'wordsearch', li = document.createElement('li');
    var ic = document.createElement('span'); ic.className = 'gi' + (ws ? ' ws' : ''); ic.textContent = ws ? 'WS' : 'CW'; ic.setAttribute('aria-hidden', 'true'); li.appendChild(ic);
    var w = document.createElement('span'); w.className = 'when'; var gm = document.createElement('em'); gm.textContent = ws ? 'Word Search' : 'Crossword'; w.appendChild(gm); w.appendChild(document.createTextNode(fmtShort(g.at))); li.appendChild(w);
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
  $('who').hidden = true;          // the welcome panel already shows the name
  msg('m-confirm','');
  show('s-confirm');
}
function showWho(){ if(!D) return; $('who').hidden = false; $('who').innerHTML = ''; var nb = document.createElement('b'); nb.textContent = D.name || ''; $('who').appendChild(nb); $('who').appendChild(document.createTextNode('ARN-' + D.arn)); }
function logout(){ D = null; S = null; SESSION = null; $('who').hidden = true; $('arn').value = ''; $('em').value = ''; msg('m-login',''); show('s-login'); }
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
  showWho();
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
  showWho();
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
if(saved && saved.puzzle && saved.token && Date.now() - saved.t0 < 6*3600*1000){ S = saved; if(S.game === 'ws') openWS(); else { S.game = 'cw'; openGame(); } }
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
  let answered = false, problem = null;
  for (const text of spellings) {
    try {
      const list = await amfiSearch(text);
      answered = true;
      const hit = list.find((r) => cleanArn(r.ARN) === digits);
      if (hit) return hit;
    } catch (err) {
      problem = err;
    }
  }
  if (!answered) throw problem;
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
  const d = env.DB ? await env.DB.prepare("SELECT plays, best_correct, best_time, ws_plays, ws_best, ws_time FROM distributors WHERE arn = ?").bind(a.arn).first() || {} : {};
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
    const game = body.game === "wordsearch" ? "wordsearch" : "crossword";
    let layoutStr;
    if (game === "wordsearch") {
      const ws = generateWS(WORDS, null, 60);
      if (!ws) return fail("BUSY", "Could not prepare a new puzzle. Please try again.", 503);
      layoutStr = encodeWS(ws);
    } else {
      const fresh = generate(WORDS, null, 8);
      layoutStr = fresh ? encode(fresh) : POOL[Math.floor(Math.random() * POOL.length)];
    }
    const pack = b64(JSON.stringify({ a: digits, g: game, l: layoutStr, t: Date.now() }));
    const token = pack + "." + (await hmac(env, "play." + pack)).slice(0, 32);
    return json({
      ok: true,
      attemptId: 0,
      token,
      game,
      saving: false,
      puzzle: game === "wordsearch" ? wordSearchForPlayer(layoutStr, token) : puzzleForPlayer(layoutStr)
    });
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
    const ws = p.g === "wordsearch";
    const answers = ws ? (Array.isArray(body.found) ? body.found : []).slice(0, 80).map((f) => ({ r: Number(f && f.r) | 0, c: Number(f && f.c) | 0, d: f && f.d === "D" ? "D" : "A", len: Number(f && f.len) | 0 })) : Array.isArray(body.fills) ? body.fills.slice(0, 40).map((x) => String(x).slice(0, 40)) : [];
    const timeSec = Math.max(1, Math.round((Date.now() - Number(p.t)) / 1e3));
    const out = await resultBody(env, { arn: p.a, game: p.g }, timeSec, ws ? scoreWS(p.l, answers) : score(p.l, answers));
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
