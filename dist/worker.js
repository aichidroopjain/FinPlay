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
var POOL = ["1i91A095cD1202D11f4A0m41A1ab4A2b29D2a02A1j35D2d27D1r8aD0gd3A0w95D1020A2k29A1s60A1n77D0r04D1791D1v68A", "2872A0m63D0c5aD1i48D2q36D1h40A1qf5A1k7cD03d5A1t40D2490A2781D1d01D2310A0sb5D1ef1A1696A0yb8A1v5aA2o0cD", "2881A1161D0m63D0d0aD0e15A1907D2115D0o86D03d0A1pd6A07d8D00b5A1tf3A2ef8A2930A0r1cD1q12D0x10D0ya1A2d59A", "0ca2A0j4aD2853D2pc6A0f65A1ie0A1805D2o28D2990D0651A1903A1q27A1x23A14d5D1e83A2321D2k98D107aA2d5cD000aD", "0932A0l0cD0q34D2a90A0a16D0e60D271aD2d32D18b2A1d98A2o13A2n8aD0fe7A2e78D00d7D0v18D1uc9A1ef5A1gd3A0y1aA", "1za1A1i48D2p74A0l01D0cd2A0df0A1w21A1495D1c36D0g01A2g45A2r0aD2f8cD1j50A0583D1n4aA2k3cD1u03D1e8aD1m70A", "28c1A2q82D0j47D0l80A2f67A1241A1y03D0vc4D10a2A1a23A2l60D1la9D2d02A1u75D2e5bD0re7A1b11D15e0A22f2A2k0bD", "0da3A1z34D1k50A0i69D1oe3A1941D0q32A0897D2j4cD210aD1y15A0r88A0u90A0yb0A01c7A0v18D1q73A1u12D14d3D0056D", "0i62A0m14D0f5aD2114A1o34A0l58D2ra0A1ld4A2fa6D2ea0D15f8A1u82D008aA1qc8A0z42A2207D1p8cD1080A1ncbD0542D", "0d71A0c58D20e5A1a71D2m0aD2lb8A0m33A0l53D1b17A0x51A2cb6D0613D2k56D155aA0s18D0uaaD0y97A1e1cD03a0A2e8aA", "1i81A0953D1a63A2807D0g12A0dc3A1h46A1r39D2931D2lbbD0rb5D1u40A22c8D1gf1A0403D1md1D15e6A2ka7A1sa1A267cD", "0kb3A1y77D0a83A1109D0id0A1lb1D0m43A2q0bD2416D0t11A2011D1m61A00d5D08f3A1e65D0x30A2e07A1c68A1n04D14b3D", "0b10A1z05D2974A0d37D2769D0v99A0k9cD0244A0p02D1c10D2pc2A18f6A21a4D0nb2D1j37A2dd9A0u3aD0308D1u08A1ne0A", "1162A2r38D0a14D0f37A1866D0h91A1f83D1j21A032cD0ee0A2c43A2e99D1411D1r07D0w16A15c6A0r91D1x52D1ec2A0050A", "0d61A1355D1za1A1k18D1h99D0tc2A0hf2A2j0aD2981A1f34A1x4aA0m3cD0431D0x16D0y24D1u40A2209A1td9A0sa7D2da2D", "1140A0i24D1i48D1y92A2jd3A0a7bD0k23A2916D0n66A1p31D1hf4A1v96D1503D1mbaA1t73A0t00A1r09D0x00D1s92D0ya0A", "0e64A0t54D11a0A2p39D1807D2714A2j0bD0h61D0w14D1ic1A2de1A0232A2cc7D1584A07e7A1632D1lbbD1e80A1vfaA0sa8D", "12d0A0i58D2576D0ta0D1f56A0e2cD1353D1k3aD24a0A1p81A1q51D2gf3A0d31A0n02D0u10A0r24D1n18D1s15A00a8A0x78A", "0d71A1a71D0g37D1oe0A17c1A1k09D0l12A0535A000cD0635D0791A0y57A2d75D2o03D2b7aD1431A1631D2eb9A0u9aA1r7cD", "0l40A1i43D1371A0h37D0c21D2h1aD0ae2A2nb5A1p9aD2421A1x9aA0z04D0q1cD2e96A0ud5D2301A0vbcD15eaA1vd8D0sb1A", "0961A1i12D1k30A0l3bD0b05D20a0A0359D13d4A2n87D2k14A1wa0D1ec0A24a9D2of2A0x4aA14c1D0zdcD2d80A2e85A0r30D", "1ae3A0p85D1i37D2hc3A2r63A1703D2101A0839D1d05D2299A0vbaD0683A0m01D2o7cD0x70A2d49A15a3A1u4bD0s2cD2k40A", "1270A0q47D2594A2i61D2p5bD0ib1A2cb2D0p03D2g41A1j39D0t02A2e06D1m90A1655D0x21D1pd0A1sb5D1q38A1b21A1xe5A", "1ic0A0d43D0h60D194bD1o43A0a75A2j76D2o07D0ee5A10a8D0u9aA0i11A1u02D1m5aA1s15D0s68D2ee0A0r62A1n0aD1t0aA", "2831A0c26D1o33D0890A0h3bD17b6A0m59D0209D0l50D1ne9A1xd7A1b07A0wdbD1g01D1u14D2af0A1c63A1q88A0492D0yb2A", "0l90A1a48D1z33D2r40A1k6aD2pb7A2i85D0860A2l01D1j00A0k80D26d9A1nc3A0d2cD0s25D15e0A0y3aA0u20A101aD1ed2D", "0c72A2n69D1z04D0e90A2h6cD20b5A2b03A0893D22f3A1170D1h42A0b24A230bD0z4aA0xd6D1q12D27d6A1r99A0076D1edbD", "0980A0c43D1y86D1a50D110aD0f36A1ja6A2r07D2d41A0462A0od6A0na0A0l5cD1702A0r56A1u05D2720A22caD1x89D0s00D", "2m50A1i41D0la0A2579D0jf4A0k08D2id0A1714D26a7D2036A2h3bD0208A1n23A0094D2ed9A0n85A0r80A16c3D1mbbD1b36D", "0l92A251aD1k43D2j70A0i0cD0c48D0fd4A18b0A1n55D24b0D00d0A0j00D1ef0A1030A1sb8A2ed5D0824A1r04D0152A1tbbD", "0lb2A2535D0k83D1775A1g31A110bD0g07D0oe0A0d10A2p9aD1c39D1jd8A0u9cD1400D27a0D1x63A0591A1d31D1683A2d49A", "1390A0a43D1787D09d2A1bccD0f8aD2q41A1p63A0u26D04b5A2e91D2a08D2270A2b07A1q85D1rf9A1c04D0089A16d5D0712A", "0da3A1a28D281bD0933D11d0A0g46D1o91D0440A143aA2h01D0s8aA0y62A1ud4D2425A1w09D1bc8D0uf6A00e8A1507D0xc8A", "1972A1z08D1145D1hb0A1f26A0b02D0e94A0a90D2b9bD2o00A1d20A26d0A20e6A290cD1s4aD02a2D0rc9D1t54A150aD0nf0A", "0972A1905D1y21A0e3bD0o96A1p39A2r77D151aD0xc7A0603A1j73D1kb0A1t39D0v01D1l90A29a5D0nf5A1qb1D2244A0sb9D", "13e3A125aD2b97D2m90A0c50D1a54A0g1cD2n06D0l32D1794D0d11A2d39A0v44D2648D1572A0u9aA0530A0r04D1wc6A0s78A", "25e1A1o87D1282A0h08D0t4aD2117A0j63A1ed1D1b35A0vc3D14c7A1la5D0163D2d15D1u4aA0f10A0n00D1na7A0013D22b4A", "0d62A0m14D0a14A2842D0i59D0ne8A2habD1q33A0p57D08d0A1ea0A1v80D0yc5D2c84A2e0aD0r6bD1440A1o00D1x20A0zc7A", "0lc0A2543D0q72A0j07D1919D2pa8D1745A1100A1ca2A0nbaD28e2A1t99A1k80D2k51A0x04D2l1bD2e65D2221A0sbaA0racD", "2590A1330D0c08D0225A0166A0a83D1w08A2m42A17e3A2c88A0rc7D2e96D2o02D0x11A1e0aD218aD1c06D1m70A16d5D0saaA", "09a1A2j2bD0j25D2a62A2n89D19c3A1d87D1h20A2da1D0z7aA1pe8A1t20D2l48A0y03D2003A0119D10c3D0sc6D0743A0382A", "0980A0c16D0qa3A2463D0h08D0v71D0n46A0y34A239bD1w34D00e9A1td9D0t11A2d3aD19d1A1sc7D0r08A0x5aA2h0cD2c41A", "0982A190bD1i33D28d2A0p05A1z43A0861A2388D1485D0066D2g30A0705D2kcaD1s11D1of5A1627D0x6aA04b1A1539D0ta7A", "0l62A0h0aD0i31A1z66D0qe1A0t64D0a16A0s13D2ha8D2e12A0e3cD1892D1090A1ec0A1470D0389A15d4D07b0D1ub4A1ma8A", "0930A1k13D0l0aD1aa4A2905D2p17A2358D1d60A0g6cD2401D2682A21a6D1gf6A0jc1A2k1cD2l91D0we4A0u04A10c4D0s8aA", "0g61A0m03D1947D0922A2j4aD25c0A1lb3D2qf0A1h86A1101A2231D1d40A14b5D10b0D2e8cD0n2cD1j80A1e0bD0wa6A0scaA", "1232A1z08D2506D2r60A0d23D1i2bD0aa1A0f10D1p81D03b8A2pd7A0z8aA26a5D1ld1A1s16A16d8D2ga9D1jf8A22c2D1n76A", "1ab3A1256D2ae6A0j60A1o00D2q5aD1y93D0d00A1w5aA1654D2d04D1932A2p98D1qf2A0o4cD04d1A2g52D1edbD0r80A0u96A", "0i43A1z23D1316D0823A0q2cD093aD29d5A1lb0A1f48D1n91A1rc6D2gc8D1v71A1051D2lb2D0ud1A1x7aA0sf8A1tcaA1508D", "0g33A0o3aD1818D2f96A0q60A2851D0kc0A1g64D1d04D2d16A2gb5D2l0cD2cc3D0w58A1q98D0202A21e3A0nb7A1xd7D0y0aA", "1360A1114D0l00D1z83A1744A1o87D1fc2A0e2cD1s32D25e1A1807D2o7aD0v17A1ecaA0yd1D2g00A14cbD00a5A0na3D0u90A", "0992A2m17D1a6aD12b3A1122D1kd4A1s46A00d6D2lf5A0l1cD0x1aA1b51A0n30A2o13A0v65D1u1aD1520D0269A0ub7D0s05D", "1z53A2o08D0956D1r17A1875A1q2cD2qa5A28e0A1s34D2k8cD1yc0A0l51D1v80A0wd8D0s59D151aD1u60A1d32A1m12D0za0A", "2m74A1267D0p54D0ke2A1f2aD2fc7A0825A20aaD2708D1y04A2n82D2i45A0ra9A294cD1ca1A0xd5D0w80A1vf0A06bcD1n61D", "2852A0m52D091bD0ib0A2m13A0e89D0g06D2fd6A1009D0y90A1p03D2le1A2k94D1q71A0038D0x90D1e01A073aA0621A0521D", "1i71A2m47D0m19D2h42D0e54A1oc1A0l20A2b5bD0u95A0y01D1eb2D16c5D0ze3A1n14D0306D1u06A00a7A1v01A2g20D0590A", "0m72A1266D0be1A1933D0d09D0846A2n15A2i91D2jc4A1642A22a5A1vbcD1g0bD2k99A1pc8D1x05D2300A1002D1mc0A1s00D", "1a24A1i29D0cb1A0m51D1f1bD2990A2le0A1g75D0i57D2habD1c04D1532A0ufaA00e6A0v70A1q12D1b69A0s44A1e08D1026D", "2880A1350D1a46D0g63A2mb0A180bD0r8aD06d0A07d2D2443A0za3D2o16A1d58D0qe2A15a9A0449A1023D0x07D1p21A0yc9D", "1k45A0b49D1i70A2m61D1a75D2ae0A0o23D23b7A209bD2d99A0v17D1oc0A1j27A1e09D0052A1095A2i20A2k11D152bD1t4cD", "0lc2A0925D1290A1i01D0i3cD2b57D1j63A2700A1c33A2a99D0ucbD1wc4D1bf6A0y4aA244aD2g07D0117A0w09D2k57A146aA", "1283A2a8cD2557D0g63A0c5aD0hb0A21a1D0fd3A16d6D06f9A170cD0k16A0y44D0216D1y20A1q21D15d3D2d39A14f5A1n40A", "0g70A0j59D2j75D0856A1f4bD1343D2308D0i11D2l21A1of0A0638A2k06A0o77D0x03D16d0D00d0A1xc7A1pd9A14daD15a1A", "2m81A2a37D0l05D0m11A2f47A1171D2k32A1qa3A0n4bD1xa6D1ja4D0e50A0w08D0630D0203D2769D01a8A0uc6A1ne3A2ef0A", "1304A0d09D0q72A1a66D19b3A2r34A0ne2A1l8bD0a63D26c0A2fa0D1cb8D0u92A1ed4D1d57A060cD16d6A0726D14e8A2g24D", "0k85A1h3aD1i28D0t63A0mb1A0dd0A0a14D2391D1ud3D1r36D2c12A18f2A0402D0285D1x3aA2e27A1l2cD2d90A0s72D1630A", "0i80A0q16D0f36A2l0bD2r32D1o50D0c14D0h59D06b3A11d3A1l18A1xa9A126bD0331A1w14A2ec6D2d01D0rb7A16d4D1bf8A", "0gb2A0m68D2842D2hd4A2175A088bD1790A2251A0n90D0s94D1qf5A1u70A2i04D2d03A2706D0775D0w5aD2f26A2k19D2646A", "0l60A1255D1942D29e3A0p87D2m1aD1a24A0u91A0yb1A1e08D1y2cD0w05D2i10D2e27D0449A0r04A1042A0va4A0sd3D2210A", "0j31A2508D1r32D1i36D09e2A1g04A29c5A18a6A1o82D1d6bD0n90A0rccD1790D1n51A0v74D2l65A2218A0y0aD1bc0A0713D", "2870A2m48D0ia3A0m64D12c2A0h44A0262D072bD1sf1A0sc9D00b2D1j07D1605A1x27A2o40D0we9A014cD1ed0A1vb0D0ue4A", "0ca0A0d32D1k84D0i41A0m66D0bd3A1p24D1060A1c39D2478A059aD0378D2307D0z9aA1x15A2gc8D0wa0D1sf1A0sf8A2i07A", "0la2A0q37D0e89D0me0A1g85D2o32A0a61A257bD1ud4D0203D2811A0183D1n1aD1e7aA20a0D1r39A2e83A1061D0f57A0rf9A", "1z92A2m58D0l72A283bD1816D12d0A2341A2nb2A2q80D1014A1wd2D0ud4D1x22D08f4A2c39A0309D145aA1b09A0x74D15d9D", "0k85A0d59D177bD0q62A08b3A1g45D0fa6D1y32D0re4A0v91A1e91D1d30A0s70A0w10D1x14D1312A1m16D0y08D0z50A2ld8A", "0h73A0b18D2046A2575D0cb2A24b2D1jaaD0126A22d0A2m03D05acD2p30A26e4A1b46D2j00D0vb0D1p02A0t3aD0052A07f1A", "0bc3A0e89D1i36D1736A0393A28e0A1s1cD242aD1g52A1f03D1r07D0k7bD0s22A0q61D1501A0w76A26a9A2e58D0y15A0r83D", "1953A1115D0g58D2478A2110A0i32A0u1bD0229D2ba6A1rd5A2990A0v07D0y71D2c33D04c6D0saaD2a83D1be0A2ee8A1wcaA", "11d2A0b64D0c72A1a06D2o68D1o44A126aD0o14A2qf5A2lb1A0nbcD1y32D0291A1w60A0k20D1604D2f2cD2e39D069aA15a6A", "0d62A0l44D2r06D0i93A0q7cD0b01A2n87D27b0A1h46A0s90D0fe4A0t0cD1c01D0y30A046aD1mbaA011aD1rc6A0725A2db2D", "0i92A0h1aD1933A089bD2572A1ib0A2q80D1015D0wb4D165aA1ge7A1f72D22f0A2107D0v4cD1x56A2d64D0707A1413D0r1aA", "0d70A1k08D1i33D0b04A1y10D0h24A2jd3A0l5bD0w6aA2af5A2206D2091A26a9A2c47A0x91D1v8aA0ub6D070bD2e2cD1699D", "2850A0g48D1302D27d6A2l21A2150D2a3aD2q14D0676A2e4aA0jb4A2p7cD0u98A0036D01b4D1le1A0w2cD1da2D0300A1572A", "0b70A0c11D1y20A1o56D0qa3A0m6aD0ef4A19d4A0r14D1v40A1u63D1108D05b0A1d08A0s38A1bc7D1416D0zb0D106aA00bcD", "0c80A2m52D1840D2nd0A2808D0e64A2q44A2kc4D0o14A2h65D1wb7D0705D19f1A0xa4A0u60A1tb1A1v0aD1sc9D2ee9A1mcbD", "0c80A1y87D0d60D09a0A2m43D27c7A1042A1wacD14e6A0vcaD2bf0A2j09D0727A1r58A1b2bD16faA2ea5D0y66D0t07A0s24D", "1184A1356D0o64D1lc0A0k3aD174cD1268D2238A2ge7A0zb2D1x19D1z10A2912D1q30A1u07D1r91A2kbaD1p50A16b6A01c8A", "0990A1y77D0d72A0m09D2q80D0q14A21c6A1f93D290bD2d56A0u15D1xbbD12f3A1v07D0z52D00d3A1054D1q33A0y60A2c49A", "0p81A2n31D1z50A0953D2ra3A2a99D0424D22d9A2i17D2qf0A1k7bD27d1A2f36A1e22A0209D1v02D1na7D1u02A1599A062bD", "0ca2A2853D2j5aD2pd0A1350A1a70D1h75A0f01D2004D0z23A1i00A1p0bD26d7A0y08D0w98D14a6D1030A1mcaA2kf3A1xd8D", "2j71A1949D2m46D1gb8A1sc4A04c7D0b4bD2361D1a14D0841A0xa0A0ye7A1x23A2659A0u21D2db4D1ea5A0sd2A2ec2D0n07D", "1i60A1256D21c4A0l30D0e23D0b0bD2f39D2i17A1s17D2me1A1421A0uc0A1oa6A1501D0f9cD1m42A1n25A0139A23a4D1e05D", "0i92A1a16D2m1aD0e50A0o04D0j20D1s49A0a95D0te4A1kc1A0b68D082cD2p9bD0s70A15baA2kc1D1603A1036A1m22A0yb3D", "0c60A0907D2811D2j43A2320A0qa4A2a06A0fa6D2ge3A0v8aD1c81A1ga8D1x8cD05c3D02e8A0zdbD14d6A1n04D160bD1e8aA", "0d43A2b4cD2p14D0024A0m0aD0b60A2m31D1s48D0608A0291A1628A1zb0A23a8D29e7A1vdcD1cb2D0484D1r11A1gf0A2k86D", "1ab1A0l36D1kd3A2794D2056A0876A1l19D1h91D0a60A1p40D1d28A1q32D1s7cD1m31A079aA0394A260bD1ndaD0nf7A2e13D", "2892A1i44D0b22D19e0A2m64A0k6aD1z08D2p1bD0vb7D0130A03b9A2710D1802A2dc2A06c0D001aA1x05D1s36A0x4aA2lbcD", "0b93A0d24D1i06D2a16A1h4bD1y50A1z68D0p40D28f2A0w46A27c7A06d2D2901A2422D1t0bD1vd5D1m09D1x59A0s20A2d73A", "1173A136aD2o97A0o8cD2f36D2d36A2123D2g40A1k00D0ib3A0074D1u38D0ld0A0yb5D0h00A0zc1D15d4D1bf2A0723A1e92A", "2jb4A2m4aD0q34D0l50A1s94A27acD1pb8D0m02D1wfaA1u79A2o30D0e02A1n99A0886D1gd5A0v34A1548D164aA1x08D023cD", "0m70A1135D2ja3A2m6bD08c6A0i02D0k45A1j0bD1z00A2p00D2170D0x22A1q28A17e5A0y6aA0s06D0ua3D2628D04c8D1nc2A", "0i61A1209D0h46D0o06A1733D0jc4A0g61D0b6cD2be0A2k30A2fa8D2ee7A0xbaD0193A0z21D2r24A0rc0A2gb4D2248A0704D", "25a4A1934D0g31A0i31D2f3aD0l17D2p8cD2i66A28d2A0302D1s10A0515A0s83A0wcaD07d2D0ud6D1ue0A1td8D14a0A2ef2A", "0g50A1812D1258D1994A1be5A2q3bD29c3A1p74D2012A0i50D2gb6D0t06D0z04D14a0A0035A1n74A1x30A1s00D0739D15e0A", "0dc3A0g65D0l70A2a1aD1724A1f50D2p9aD1i02D1q98A1650A0tf1A1g04D1007D146aA0n56A2626D0reaA0p0cD07a7D2100A", "0b60A0g51D2181A2938D2fe1A0c42A1c05D0k1aD28a0A2q14A1yc0A1pa9D063cD1md9A0046D1022D0s97D2e65D2c20A157aA", "0bc1A2825D2557D1322A0m52D0ae0A0z70A2909D1o06A0u87A2ec9D0570D03a2A1n79D090cD2c50A1xe8A1e04D0220D0479A", "1253A251aD0q07D2o02A1i4cD2j23D1de8A0370A0y55D0n26A02c8D1z61D0scaA24c0A1x21A0zd6A2611D1m93A06d6D1ec4D", "2872A0i6aD1936D13b4A0g50A0e72D2i00D1jf6A0o28D01c0A1627A2p2cD0vd9A2c10A0f70D0s32D2ke2A10b7D079aA1507D", "09b0A2j3aD1jb1D1153A0o36A1716D0k20A1l84D1990A1m18D2400D0s04D1u92D22e0A0r9aA0q6cD1e78A001bD1de8A1v03A", "2850A0i48D11c1A1h32D0q04D1y01A1g20D1c95A2606D1078A0rb5D0n23A23a3D1lf0A1n72A1s76D2p0aD2k39A2e2cD2218A", "0m73A093cD1a76D0ac0A08e1A0d0aD2992A2353D1z13A0z55D14a0D2e16D1038A2131A2q11D0y57D2lb2D26d9A1tb6A07baA", "1i91A0c17D1z0cD1743A1813A2f6aD1h94D0a05D2pd0A1pc1D1u76A06b6A2511D1v50A01f4A2g69A052aA00d7D0r03D1573D", "0md2A0l4aD1a84A0907D0832A1d6cD0014D2o10A1150A0306A22c3D0vc5D0xf1A2ga4A1vd8D2912D0u49A1400D1r1bD07f7A", "1zb1A1i0aD1y46A0a07D0q93A1a23A0fa2D1b65D1c03D2g72A1ve1A2200A1d88D0z69A0x52D1eb6D0s0aA2i00D1p05D00d4A", "0c82A2808D2j3aD2q14A1176D1k73D20c1A01e0A2rd6A00a2A0g51A1p34D1wdbD2221D07faA0u3aA0rf4A1n2cD1x36D057cD", "0p23A0m29D2r84A1y56D0e64A1la8A2405D0r8cD1508D2c03D2210A04b3A1647A1ja4D17e3A1sc8D1d01D1n07A0764D1w72A", "1i11A0c18D280bD25a0A1883D1hd2A2n34A26c6D2p90D2a53A1gf4A2f36D1495D1501D0r82A1u8aA0y03D1n43D0041A0360A", "1ia1A0c11D0i70A2b8bD1165D1r30A2o97D0447D2c57A1p50A27e4A1b03D10c7A0n13A0x06D0639D1s44A1e93D1wc9D0z39A", "0c71A0d69D0k31D2m31A0id3A1905D2jf3A2ab5A2i63D1q15A1b02D0r38D1517D1nccD1s67D1v99A0400A0wa2A1t00D0s54A", "0c40A2740D0914D0m22A1gb2A0h76D2md2A1968D17f0A0t9aD1l09D2l42D0s98A10aaA0xacD1ueaA1cb0D0y06D0r05A0768A", "28b0A0j39D0g45D2065A1f97D2bf6A2737A2i0bD0a60D0fd4A0q14A2e88A0482D0x57D2242A0006D1pcbD1x23D1060A0673A", "1290A0l04D0g08D2016A0b61D2d66A0n97D1fb6A2r36D0h7bD0r32A1hf5A2ad3A15d3D0211A0173A101aD1v3aA0v3cD0y01D", "1374A0p0cD0k25D1930A2m7aD2lf7A0nd8A1da7A2f11D0w54A2kbcD1v23D1l98D1ec6A1g58A1659D1q08D0r3aD2e50A1c16A", "11c4A1955D2j59D0j52A1871A2r52D1h6bD0f04D0k34A2712A0x12D07b0A0vb1D0ua4A2dd0A1sa8A24b7D1577D1e90A0sccD", "0i63A0d17D1945D0q80A120bD0hc0A0o41D2f24A01c8D009aA18f5A0s83D1n0aA1bcbD2edaA1u59D02c2D1443A2kc0D0ya3A", "0q73A2548D0ia0A2b36D2mc4A2dccD2o91D2n03D1x02A2p4aD10eaA0n40A14caD0s40D1b11D1ed0A0r9aA1546A2cc7D2e23A", "1z40A1i19D1331D0qb4A2m17D0h13A080bD23acD2a33D1835D0na6D1w89A00faA2hd2A1na0A06c3D1b59A15daD0v80A0re8A", "28a1A0b31D0i31A2m07D0h54A2295D273cD1q15A2d87A2babD0r54D1fc3A1oe6A2k71A0302D1u02A02c3D0710A1r0aD00c8D", "09c2A0i4aD1954A1726D1z20A230cD0j7cD1180A1kf5A1g52D1a04A0r74D1cb2D0ye1A2e50A10b5D0n88D0010D077aA0xb0A", "0982A1325D2h23A1a57D0l0cD2dd6A2m0aD15b7A0762D0660A1453A1230D1vd8D1uf6A2c18D1m65A0u06D01b0A2ia2D1j03A", "1272A1949D0h42D2a40A2j76D1i30D0t74D2ca9A2qf3A0k1bD1j06D0529A0205A2lc8A0123A0yc4A1rccD1te0A0z57D07abD", "2870A2m0aD1353A0i40D1a36D0q73D1o06A0ge2A27a9D1ua9A0v35A1v15D2cc5D2d12A01c9A0302D1638D1ea5A0x31A2e0cD", "0qa2A0l04D1h97D09e2A1j40A2gbcD1o01A2c41D0s06D0ic1A2173A0258D2p57A0o0bD071aA0326A22c5D1022A0410D0uaaD", "0be0A2m68D1h95A1915D0a21A2b02D0h1aD08c3A0t47A0q71D0k0cD2673A1ba0A0s27D2f9bD2e41A06eaA2lb5D1m63D0r02A", "1z93A2m6aD0a7cD0he3A0866D1860A2o11D0g04D2024A2l02A1dc4A0360D2c08D0z20A2e76A1e69A2244A1w49D231bD1lb8D", "0l30A0o0aD2113D1k27D2706A2n81A1o00D1b69A1d81D1z6cD1sa1A1efaA0n55D26c9A058aA1013A00aaD16aaA04a4D0y15D", "1i61A2m63D1129D1333A1ae0A0eb0A1886D235bD0n90A1q05D1xd1D1m04A2911D0u10A1u57D0199A2kc8D2cd8A07daD2efaA", "1i60A2r17D1734D0d13A1h6bD0ea5A1y97D2l81A27c2A0o00D0844A0062D0u40A0je3A0z0aD2da2D1403D07a0A1e89D1sc9A", "0g70A0d52D1119D20c0A2q23A2704D2h20D0j94A1q98D1d5bD2ae0A2p06D1pc8A0k00A0va0A14c9D0143A0w59A2e96D1n9cD", "13f2A0b73D0jc1A1z39D0k80A0a56A113bD0o17D1ha6A0830D2d40A2423A0w42D0025D1d97D2617A150aD1na1A1mb5D2e60A", "0m93A1a73D1z27D0h30A1899D0g4bD1c65A00b1A0s55D0z5aA0p61D1rf7A1q05D0104A1n23D1m21D2kf1A1xb7A17d6A15c6D", "0m93A0l04D0a7cD1y20A0844A0d68D0jd2A0e01D0n0aD1j26D0f06A1e29A1q86D1m73A1n7aD0rf8A0x50A26caD03c4D1rf3A", "1i81A0t88D1323D0md3A2h4aD0i65D0041A2771D094cD1g01D16baA0nf4A0y10A2g65A2d33A1015D1eb4A0r48D0e15A1m07D", "0p72A0l16D2r31A2j53A0e78D200aD0ad6A1y73D0h7cD0801D2g10A1n28A1bb3A2iaaD1w0aA0ua6A0008D1va1A0r91D1e0cD", "0m80A0i66D24b4A2p49D1g50D2ne4A0912D0j10A1t18D1459A2344D15caD1a3bD1628A0406D2g66A10aaA0wd8D1v30A1x52A", "09c0A1c8aD1gb3D1da6D2997A1260D0ff0A2ea4A0n9cD0268D2l70A1922D1xc9D0i40A2822A1668A0y0aD0408A0045D22e8A", "09b2A1f75D1jb9D0n83A2pd5A1k4bD14a3D0y99A2841A0t31D2629D1u24D2k67D0l22A0x02D13f2A0c02A1q79A1n10A0sbcD", "1960A1256D2340D0ma3A0h5cD1i38D29c1A2m34A0n1aD0f16A018aD1w62D1fe0A0307D2oa1D1514D0z86A1r11A07daA1s40A", "1796A1f37D1z6bD2j60A2799D1202D0o20D0f44A2oc4A1s79A2e82A2ne2A0u24D0za4D2m01A0729D0145D03b1A26d9A0yb1D", "0db0A1360D1938D1i51A0k2aD0h13D2pd0A1206D1q04A2g21D091cD2lb7D1xd4D1572A2ee7A162aA0n95A0sd2D00aaA0636A", "0c72A0m0aD0i18D0p26D0k44D2q72D0qc0A1de0A2c53A1v5aA1t9aA1u3cD1jb7D2480D2bf6A0u1aA26caD0624A0792A009bD", "0g70A1i06D0878D2r41A2405A1j61D2pc7A2m5cD1973D1rd2A1o22A1d9aD0z02D0uaaA0393A1pf3A0y10A0w10D0759D2l14D", "2md3A1963D0p89D2a95A0k35D0e27D1b6bD1533A1461A2561D0t26A1q47A08b5A1sbbD0y75A040bD1n67A1642D03c0A1r03D", "1zb0A1957D1141D1ad3A1354A0i0aD1g37A0d13A1dbbD0sd8D1x95A1s35D1e50A2g89A10d5D0203D1if1A2470A0793D0r06D", "0db2A0936D2j7aD2983A11f2A1z42A1360A2fd2A2309D0t17A0340D1b12D2ed2D1010A0s22A0r0cD263bD2g99A1v8cD0x24D", "1i90A125aD1a22D2jc2A2r44D2o22A1876A0k1cD0ie1A1110D0026D1d38D1v07D1704A052aA0y76D1x46A2ebaA0742A0ud1D", "0m31A2403D0c10A0d06D1p3aD2r82A1e84D1m6aA0b08D2a72D0yc1A0q2cD0399A0t99D01a1A2hc6A04e7A0ubbD14a7A0731D", "0cd0A0l59D1z62A1o83D0d66D092bD0h23A1y90D1b96A1u47D1nf8A0n05D0z81A1c01A2901D074aA0r09D2k09A1qa0A0s54D", "0992A0j16D1k71A0g02D1f95D1h3aD2mf0A1cb5A1l5cD2f16A2298D0v40A0u01A1n7aA1rc1D03c3D0734A0r21A0x09D060bD", "0bb1A0q44D0ta8D0u54A1k62D2m06D2r86A233aD2a16A2ge7A2o38D1h3cD2440A1710D0n10A1t0bD0y02D00d0A0435A1466A", "0ca2A1i1aD1zc1A0905D27a2D2340A2q01D2570A1p39A1k07D0he1A0v69A2h9cD1ec6D1w23A2617A0y5cD0155A0270D0s03D", "0c72A1k2aD1914D0946D0t13A0mb3A1y32D1dabD2rd2A2h38D0zdaA1n06D1ed4D2gc2D0r2aA004aA1q91A100bD2d31A1u60A", "0j61A0c47D0b11D0d20A2jc2A0849D0o95D0299A2c41A1m55D2k05D22b2D0xe0A1bbaD207cD2d79A2b05A0743D15f4A1ua3A", "0h94A1o88D2m24D0l30A1k0aD22c6A1912D0459A2db6D1d51A1n7aA0510D17e3A142aA0s9aD1e90A2j04A0uc4D0o80D2f9cD", "2871A0c59D2nb5A0e17D2m0bD1id0A2o24D1852D00bbD0392A2421A2ka0D1636A1q19A0401D1v4aA2db7D1050A1503D0y98A", "1zc2A0q59D0la0A0o43D2l80D0k75D2i40A0y24D1022A1n78A2c41D2dc3D2282A0wf3A1xcbD0758A0f0aD0n38A1f04A1y97D", "1ic1A1z5aD0t57A1251D0v99A1q94D0m07D0q12A0be4A0x5cD0a03D1053A1r09D14a3A2230A2lbcD1w55D0581A2e05D2k60A", "2852A0c3aD0o45D0e91A0h47D2o22D2a3cD2ec9A0w31A1683D0s38A1oc1A1pc3D1ge0A2608D0g01A1w70A0704D1n26A0vb1D", "0ld1A0d62D2860A1f7bD0k38D1931A25b1A2254D1e19D0029A0t50D02a6D0x82A1622D0s9aA1s86A2l1bD1u17A2af0A2k04D", "0980A0d26D0863A0m61D1842A1i21A2f88D2j44D2b0bD0e04A05d7A06d7D1ua0A1v7aD0rc0A1e9aA169bD0y7aA2e11D1548D", "1113A2815D0ha0A0a61D1h54A0f0aD2pa3D2l83A2od2A1330A1n63D1ec6D163aA1j3cD0u71A2d59D0310D2g98D0sc8A0rf3A", "1ic1A0l3bD0k97D2la5A2h36A2pa1D16c3D1v6aA0189A0yc9D1f06D0x24A1k04A0f53A1q33D03e6A020aD1s60A1n85D1901D", "1a90A0g03D0b12A0a92D08b0A1f47D0p42A2l65A0te1A030aD0z05D1nd4D0w0aA1g0cD1340D1m72A0rd6D0sf6A2bd6A26aaD", "0c32A0d12D0p29D2o81A2856D1y10A2g0bD0u0aA2pe2A1jb4A2310D1na8D2ed4D1x64A0y14D1t78A1rc2D0v06D2cc8A0z99A", "0m73A0906D2j74D0d52A1700A2c7aD230aD13e0A1ec2D2078D1x18A1ja0A1636A0w03D1c80D047cD0s00D109aA0z3aA1mc8A", "1i60A0955D0m5aD1zd2A1a10D27f4A1120A2f97A2390A1e52D1513D1rb2D1wb7D0ue0A1xc0D1048D0646A0xbaA0707D2db4A", "1i81A0c51D0q3bD0dd0A1849D0g25D0na8A1920A05f0A1002D0e02A0f53D2eb5A1n06D2347D0rd9D26f6A1ue9A073aA03c4D", "09a2A0q48D0b22D0e65A0f9aD1d40A2l81A2r84D0k21A2b6cD1ec2A1s06D1wd4A033aD2i06A1n04D0101A29e7A0vc2D1vdcD", "0ic2A0m64D0959D0f86A1316D2520A20f6A2l5bD2c44A0r04D2oa2D0k20D0159A02a1A1y22D1vf0A1e3cD1tb7D14d0A1w3aA", "1i71A0h11D0q0aD0890A2q78D0ne4A1zb0A2a41A0v16D266cD0s3aA1y20A0709A01b1D1q44D14d8A0u28A15d4D1w03D1td6D", "1i60A0l59D0h83A0ma2A2n02D1z00D0nf8A1102A26c9A2gd6A1685D0236D0v45A1h2bD10a2D1nabD1l28A1wc2A0r0cD0s05D", "1974A2825D2ac3A2q38D1f93A0p2bD1240A16c8D2c23A13e3A1t83D0r32D0x04D0y04A1z40D1429A1nd0A2e70A15d1D0z0aD", "1260A0b51D1106D21c1A2a69D1846A0l0cD24b7A2d29A1ebbD1lb4D1b14A19f1A0314D0z63D1097D15a5A0480A2k89A0709D", "0m51A0b28D1171A2n71D1fd0A2o94D0fa7A2g7bD1z31A010aD1m19A0ub6D1q93A2203D0zb0A29c6A2ec9D14aaD0225D2k01A", "0cb2A1958D1raaD0w78A0j91A2r31D1p71A0830A2e33D1l56D1jd6A1s02D2010A1m5aD24b2D0ze0A0773D16b6D0vf2A14d2A", "1182A0i08D0o2aD0l55D1c08A0t23A1he4A1qb8D2361A2lbaD0u6aA0724D26b8A0083D27c1A0yc1D2k41D1na3A0xe0A1526D", "0980A1225D0q64A254aD0a07D1a50D1h16A1o87D2852D0232A1e49A1u09D2gd4A011bD03a9A15c9A2kf2A225cD2403D2e12A", "2871A0e0bD0h27D2o43A1151D2ra4A0nd1A2fa4D2a9aD2ic7A0fe7A2m20A2659D1x50A1w91A1m2aA0r04D0302D0764D1t10D", "0g50A0d36D1f30D1722D0la1A0s22A1y86A1004D0739D0p04A20a3D1bd2A2o36A126aD166cD1gd8A1tccD2k74D1mf3A0uf8A", "25a0A2p88D0c14D2d83A2g41A1c70D0o24A1g0aD1t49A1q07D0d66D00e4A0x21D04c8A0k8aD0r20A1j66A1x49D1m06A1ed4D", "0jb0A0i30D0932D2562A0o06D2q3aD0n98A2801A0t28D04b8D1m24A1d86D02e7A1y64D1x44A2n8cD1u50A2ed1A26caD0x3aA", "0l52A0d24D1ia1A1792D2a29D09f2A0t26D2i02D04c0A2302A229bD0079A05c9A15d5D2lb0D2087D1d1bD2c34A1x1aA2d73A", "0d93A1934D2m60A0e4aD2941D0t33A2d08D0y28A2b9cD0i00A157aA1156D26d9A2a58D1od1A00d5D1bb2D08f3A0x02D0s40A", "2q62A1y69D0o05D03a9A0n34A2p7cD1122D1687A1p40A0m64D1bb4A0te2A1n40D2e20A2a02A14c8A1567D2dc2D0rd7D0w27D", "0m90A0g60D1342D0a72A2814D1112A0q48D2ff0A0309D1v46A1u96D1lc7A0f8bD008aA233cD0yd3D0r06D1x4aA0ub0A1bd3A", "12d2A0e83D0g4aD2jb0A0918D0q60D1kf3A2m10A2n31A1o62A0xaaA0s9cD0796A1000D1j28A290cD1e0aD0y56D0n05D1n58A", "0m52A0c39D2505D1aa1A1373A0902A2h77D2a94D2oe0A0339A0282D0v23A1p32D01c1D16c3A0n0cD067bD05d8A2c99A0s37D", "0d23A0913D0c0aD2a45A19b0A2oa6D21d6A0of5A1h81A2p45D0n67A0z89A0e21D05a9A1ub2D0w0aA0ub4D1q48D0s05D0707D", "12e0A1363D0g60D1oc2A1880A0h48D0m05D2p67A1p6bD1va7A1n43A2n00A2k48A1c0bD0u0aA1h23A00d9D1d00D1e07D0319D", "0q54A2845D0j07D2mc2A2n25A1k0bD1y90A0t8aD1a10D00b3D1u73A1s05A0re5A0140A0212D0v98D0w19D0ydaA15baA1w73D", "0g51A0l33D1817D17d2A2336A2m72A0ha2A020aD1ud5D2daaD0531A1n95D1b08A1zf0A03c7D1015A1598D0wcaA0k90D2eacD", "2850A1302D0c38D0da3A1f74A1130D269bD1d14D1w38A1lc4A15caA0300A2306D0p05A20a6D060cD0ae1A00ccD1pc1D1x22A", "0j94A2q86D0od3A0g04D1q6cD08f0A1h6aD2a40A1i20A0b71D042bD1z02A1u64A1gb4A1td8D2028D1b10D0r4aA0u70A1502D", "2nd4A2m56D1o52A1k88D1gb2A0914D2f14A196aD0jf0A2k07D0n37A2172D0b70D0y8aA297cD1w32A1u2aD15a6A1012D0610A", "0ib1A1a5aD2568D0jd0A0c45D0880A2l53D1q60A29a2D077aA1h2cD1u45A2gc0D002aA1w27D2r22A101aD1l97A1e06D14caA", "0l72A1969D0b47D2a1cD1191A0i63D2095D0k16A2840A2645D0yd8A16d1A1420D0220A2gb9A27acD24b1D1wfaA1u09D1me5A", "0m83A0c07D2q63D1z20A2a42A086cD0d60A2c8aD0l51D17f0A1s01D0fa5D1u07A1v05D0ua3A02d5A0zc8D1je8A1e09D0019A", "2j54A2m47D1fa2A0b1aD0k94D1n75A1yd0A0m23A0tf1A1o0cD2kb0D0v72D1d14D01c7A1rb9D0s08D1u70A0ne8A1v70D1507A", "1i70A0e3bD1254D1990A1811D2fc0A1h98D0t51A0b34A2cc8A1b11A1je0A1q0aD1m5aA0z27D01b2D0s58D1618A07caD1003D", "25d2A0c4aD0ea5A1i61A280cD0813D1f92D1k10A2741A03c8D23f4A0k28D0x05D1588A2065D22a0A0r10D0s37A0z2aA0v80D", "2590A0m07D0q13D2o27A2373A0840D1a0aD007aA0w46A1u0cD0196D28c0A0xb8D2e42A2120A2kcaD047cD0sfaA0655D1t4aA", "0q42A1203D1362A1720A0t00A2980A2l60D2m19D2r96A2j7cD1sb9A0dd3A1e18A0vc3D02f3A0wd5D07b7D0s20D1n9aD2e26D", "1ad0A0j54D0qa1A1z22D1984A0h4bD1721A2j07D02c0D2h39D1x05A1569A07d2D1sc9A0yc7D0u41A0s25D1tccD2df2A1u70A", "1292A0i02D0927D2mc3A2f27A1s1aD0f54A1b94D2cc6D2qe4A0t24D0s20A0r00D2d77A051cD1670A1n8bD0070D2g02A1d40A", "0961A1i44D0h1aD1o94A0j61D2od3A2r06D0af2A0n38A2721A20b4A0v1cD1l40A1100A1u04D2267D1ma0A2e28D1n96D14d7D", "1ke4A27a5D13c4A0o9bD2078D1n96A0r77A0sa3A0903D1t43A2410A2l80A1u70D2p27D0v30A1726A0n2aD2d2cD1v10D1009D", "0lb0A0g3aD0c55D0ed0A2p47A0o17D2j61D1715A0a53D1k4cD2132A1x88A1053A1412D1n73A05f4A0z20A2e09D0620D1va8D", "0la0A1z31D1214D2f74A1y97D2lc0A0i23A0j0bD2ae4A0oc6A0t07A1c57A1gacD2227D1rc4D1n30A0ua9D1q00D0780A1666D", "1i61A0h01D2n2aD0q34A2804D0d66D0oe1A2068D2104A1527D1p6cD08c0A1j0cD0192D0y86A1b90D1n30A148aA1610A1mb8A", "1i80A0d57D2rd3A282bD0b59D1j38A1950D0t34D1r62A1v34A0r15D1ca0A2ed3D2p10A1mf1A0x03D1001D01a9A0y19D0s17A", "0he4A126cD1i39D0i40A0m01D0c05D2a87D0nc3A1w05A1313D0r78A0123A0v37D1vb3D0059A0u81A0s39A220aD10b1A07b1D", "0l80A0b51D13a0A0j19D2503D1g67A0ec1A1e5bD0s43A2117D1b01A2kc8D0qe2A1r29A1025D0301D2960A0717A1q0bD1daaD", "0c82A0q29D1262D1hb0A0b54D2rd4A110bD2056A0h60D2o24A1zf2A0x06D0ua9A0g00A0yd9D1076D0w02D2e20A1508D1t1aA", "1i70A1a11D250bD2078D2i94A0m55D1q10A1o46A04b3A0t30A0053D2p08D1527A2la3D1mc8A1k05A1ne5A0zd7D26c9D2eaaD", "0i92A0m58D120bD0b51A0q14A0736D19c2A1bc4D1333A1v7aA0u82D0ae6A019aD1nf3A2d74D1x80A1t80D1cacD2h01D2e74A", "0980A0b38D0l0aD12b0A1d17A0y73D1na0D24b2D2ga6D0s3aA1od1A1wf0A1661D1r47A1e60A0x3cD1x07D2l55D0u9aA1s04A", "0cb2A2q85D2r95A1872D0g08D2810A2hacD0636A2357A1p5cD209aD1te4A0703D1910D2cb8D0u50A1v72A032bD1nd1A1x90A", "0me3A0b73D2qc2A0l27D1766A1z5cD0a0aD1y96A2629A2n05A1g05D2c72A1da0A1v9aD2920A1m80D0703D2k11D1b40A1w40D", "1193A1966D0g0aD28e0A0t65A1y26A2pc3A0n9bD0z08D2k06D0r34A2143D1da1D1q48D1n14A2g60A021cD2c50D1ebaA0641A", "0i81A2565D0d12D0c42A2h08D2qc4A0326A0ra7D0769D1b26D0qe2A053cD0120A1m08A2g10D0ua9D1vc2D10c0A2ba7A2ka2A", "2862A2j2bD2m84A0m62D19b0A2pa7D1746A2lf1A0b40D2k16D0j20A1x43D0id1A0008D1e07A0ra9A1403D2401A0taaD0x49D", "1260A0955D0d42D0ba0A1h18D2qd4A0ff1A137aD0e12A1s80A0k00D0237A1x9aA1ca0D1604D1p87D216cD0085A0ud8D05faA", "2841A0c36D1ac1A2564D0h60A1l1aD2ga1A0f98D2fe0A2218D2404D0u2aA1d02D1w04A0x81D03e7A001cD2ea2D2da8A0w00A", "0932A2819D0db0A1360D2j94A0m52D0n87D2g0cD2q55A2l26D179cD07eaA1ne2A2678A0u62A2403D2e12A1pcaD1t75D20f5A", "0d93A0g35D2n77D1i51A2q02D0p89D2002A234bD1ue5A2o93D07c3A16d9A2d39D22b0A05f9A0zbbD0s34A1la1D0620A1m07D", "0c90A0i32D0d50A0p74D1890D2mc4A1k07D1h7cD2225A15f0A068aD2a05A2c31A2372A24b8D1yf5A000aD1q40D0201D1t2aA", "1k83A1826D2731A1z18D233aD0oa3A2k02D1s53A1l10A075aA1u66A0285D095cD2431D17d6A0sd6D2gf9A1n17A26a3D0xd9D", "0pa2A0d43D2m50A0c10D1810A1o97D1p46D2h76A1sf5A1z5bD1bd5A15baA0f08D0382A2202D0x14D2d18A0238A1n69D0y1bD", "0i82A1239D1884D0957D2r54A2m34A0k72D2dc2A21f5A271cD0v0aD1mdaD0ud0A0n7bD1y14A1na0A0d20D0y50A0322D2ga6A", "2850A0i57D2fd7A2703D0c45D0v82A2o20D1p59D04c4A1803A1079A1z22A1t2bD1u07D06ccD1q73D1v7bD00a1A2lb7A0s75A", "1380A2q37D0l20D0942A1260A1a0bD23a7A2183D1e7aA1v24D2nc3A269cD27a5D0y24A1qe5A140aA1p29A1645D0vcaD1505D", "0h32A1a09D1z35D2o75A0qb0A0j41D1k23D2p57A1j17D2ia7D1cf7A1ne5A2a3cD15daD00d9A1615A01abD0sb3D1mbaA0v08A", "1i71A0943D0i6aD0fc2A281cD1ff4A2761D2ke0A1z07D061aA10b5D0y75D0006A1342A0114D0wc9A2eeaA0xd1D0u29D2l11A", "2840A0a17D1174A2111D0e76D1hc3A2i93A194cD1620A2c15A1e29D1db4D0v29A0yaaA2pe1A2998D0x05D00d1D0ne8A1udbD", "0h63A0l26D1744D0kc0A2b29D2792A2h21A1rb3D2la1D1d48A1j1cD2dc5D0we5A2e6bD0y05D1m21D0305A0s44A161aA1x8aA", "0d93A1343D1zb3A1156D0k66A21d4A1s4bD1nbcD2c71A10d4D2l50A0tf4A0ud7D0v49A1v29D2g36A2301D1y01A0w05D1g0cD", "0860A1h03D1701D0443A1z60D0da0A1a23A0f29D1ua2D1j97D1kd4A2980A1rc9D1p58A0b7bD0v0bD1ff3A1n03A1w09A0784D", "2882A0948D0ae2A0g36D1a4bD1z03D2n11A2g60A0x40D1pc2D00c0A0v90D0ub4A1tbaA1007D1s31A0sd5D0w05D1nd8A144aA", "0932A0m13D1y19D2m80A1a11A0436D2d60A0c0cD1k87D1id1A0e8aD0xd5D2hf0A0n75D1m68A1680D1401D100aA00b9A1na3A", "1i91A1a5cD2511D1751A281aD2l97D0p20A2p92D1h94D1v48A1676D0n74A0sb6A0u2aA1b45D2c06D2n02A0rb0A1q0cD00d0A", "0q51A1y21D0b28D1a84A0ia0A2ia4D0ta2D2q03D2d00A1f26A2oa7D21d7A2m2bD0ud0A1bc9D1v6aA0xf2A0w35D0of6A22c0D", "2m40A2j15D0j48D1ac4A2f91A086cD0f41D1j12A29aaD2bf6A1t70A0w33D1xb5D1402D0367A2i2aD1u39A0183D1sb0A1687A", "1272A1949D0e23D2rc5A0907D0p05D2m2bD1b50A03b5D2b11D0ye3A1ucaD0r93A10b3A1403A2229A1we8A2659A050cD2dc8D", "0a30A0i33D2o92A0k96D2cc6A2501D2211A0d51A0h09D2qe5A1q19A1t1cD1s73A2lb0A2g06D2n8bD2ka0D2e89A06a8D0735D", "1ia0A0i35D1z2aD0e40A2o62D1120D2c49A29c3A1g88A1j03D0111A1n29A0467A2dc6D1yf2A1e09D2405A1t7cD1w3cD0y0bD", "0g70A1369D0m01D0920A0h67D0i40A2545D1901A1he1A0wd4D1sb1D1v1aD1n91A0y1aA1ma9A1r0cD216bD2db0A05e9A1423D", "12f1A2j78D0db0A1a36D2f81D1154A090aD1873D0309A1y30A1014D2pd3A1rcaD1u28A1c12D15eaA2a9cD143aA1x76A0r18D", "2870A0c58D1h76D1854A0298A1934D2ee7A1a50D1132A1eb2A2k0aD2605D0r0aA1l12A1c52D0z8bD14b3D0718D1nb6A1sc8A", "2m91A2j15D1k37D0q14A0l0bD0c51D1ie1A1239D29b0A1x08D0053A1m60A0tc6A2c94D10d3D1533D1r30A0201D1p00A0y59A", "0990A2r72D0868D0l1aD1fb4A0e65A0p05D0i10D0227A2647A0w3aA1p03A0h6cD0z08D2c20A1oe6A16b5D1edaD10c0A1td7D", "0cb0A0h74D1k74A1f17D0991A2lb2D2rf1A0k36A2o13A2e3bD1s29D2i04D1h31D0u53A1ub0D0196D1r0cD0z60A0057A0y1aA", "28a0A1z62D0919D18e0A1d64D0g10A0844A0401D1gc0A2l36D1ta6D0v88A2r66A1h0cD000aA0580A1430A0680D1607D1b6bD", "0g41A2525D0l62A2q3aD2423A1a0cD0i62D1lc0A2bf1A0w1aA2a84A1w07D0405A0690A1da8A2211D15b4D0s03D2labD0ua9D", "1281A2155D0g0aD2812A2m52D0k37D09d2A0l5cD1rf9A1c34A2259A0yc5D1b50A03caD1810D1pb1A073aA2ed7D2608D0u30A", "0h74A2q4aD1908D0q40A2m76D0df2A0cd2A2922D1v28A1830D1ea9A03a4D2gb3A0w24D1008A1nb8D0y24A1p60A1u0aD0t3cD", "0m70A2r25D0q61D0920A0j08D0ld0A1aa0A1uc5D1o02A0v11D0f54A0y97D0taaD10f8A15c3D07baA255cD2e1aD1x8aA1441A", "1id1A1z67D285aD1kf0A2r91A238cD27b2A0g01D1210A0m31A0075D0yd5D0u6aA1j33D1r3cD1x53A1458A0rfaA15d2D0205D", "1i71A0p23D1141D2n32A1zb0A29a7D283bD20e3A0v08D1e99A1tb9D0y57D00c9A1055A1j18A0wd5D2475D0rd3D1w06A2gf0A", "0951A0q53D1308D0l02A2n33A0kc0A0b75D0ee5A2m60D2b77A1sbbD0731D1rb8D0s7bD2d99A1e3aD0u0bD0xcaA1da2A2ee0A", "0h51A2j38D0d70A13a4A0916D0l0bD1a70D1fe0A2072D2e3aA1h10A1nd6D1r03D1ed4D1v8aA06acD14caA0u31A1xd6A00caD", "0c82A2j34D0m33A0a2bD1f76D1h07D1812A2082D1j60A0d60D1kf0A2l88D0w39D0r02D0ud4A1e42D1rc8A1v40A2e57A1ca8A", "0i50A0g14D0h83A0j6bD1k10D0l46D2779D0ac0A1le8A0122A1xc2D1r29D06a0D1549A1s02D1u52D1n37A0za0A18e0A0030A", "1i71A2n13D0c1aD2856D0ob1A250cD1201D1pe6A1s23A165aA0w99A0u94D2r28D2g15D05b9A1db3D0xe2A06c8D1n00A0250A", "0l92A1i03D0i71A2555D11d2A2db5A2i21D07d4D1qb0A1b4aD2nf2A1p33A1r6cD2b12A1w4aA1v2cD1ma0D1n57D0055A0u9bD", "1i71A2p63D2f90A2921D2q78D1740A2j2aD2od4A1e5cD2lb6D2d45D0748A1c21A1504D2a04A0saaA1q07D1vacD1jb5A0u2aA", "0ma1A192aD1k85A1828D21a1D1dd0A1t8cD0q40A11f1A0wa6D1i60A1j02D0v01A0rd9D0z83D1x22A0ye9A03bbD0u41D1026A", "0h61A1305D1k52D25b2A1z12A1209D2o32A2l0bD1qa7D2rd3A00c0A0xd8D0af5A1c90D0n98A0113D1n81A2d8cD2kcbD0z85A", "1i80A1363D2b6aD0td0A2976D1ga8A2p9cD2500D1y20A1sd9A0n40A1c06D2oa1D2c05A04b0A0w88D1602D0r6aA2k3cD0036A", "1283A0l0aD1z07D1801A0b74D1qa8A1r5cD21e4A2ba6D1c36A1sd1A1p04D07f2A1u01D0x19A2n50A0vb1D1tabD0ya2A2ec9D", "2a05A0j06D2r26A0g71A2971D092cD1kb5A1z4aD1743D0ed4A10d4D24f4A0h50A1434A0sc1A0ve1A0u98D1s09D1514D2p00D", "0c50A2n12D0g17D1i70A1f15A12a1A0fa1D0s70D25d1A1e0aD0x37A13f0A2730A009aD1010D1vc9D1j75D169aA1xbaA0r93D", "0971A0k29D1o36A200bD2852D17a0A0hf2A1lb8D1xc6A2q14D1c16D1h9aD0632A0wd1A1w1aA1b90D0x14A1ndaA26bcD0sa4D", "2890A0l48D2i43A2h04D1fe2A0b5aD0613A0790D2rb0A1170A1n27D1p27A2l58A1r5cD0w50D1508D0vb2D0sd4D1w50A2b07A", "0m72A0b66D2524D2ba6A1j4aD2de6A1i08D0e15A04c9D2habD1y44A1n94A0a72D1pc0A0190D1x52A2k1cD14d4A0n30A2q00D", "2892A1172D1h58D1950A0l06D2b32A2nd0A2a7cD1d6aD2c16A2h01A0g20D0u7aA0yb4D1gf0A15caA1pc6D1w09D0v29A1b0cD", "1110A1912D0l62A282bD1368D2032A1fc3A2994A23e5A1n56D1a00D1gb3D0waaA1ef2A2e08D0108A1649A1u85D0y14D0r54D", "1270A2q72D1i25D0t95A189aD21e7A1122A0870D0s06D2m02A14c7D1q52A2d29D0359A2k4cD1tcaA1m27D1xb8A1p90A0202D", "1z70A0c57D0dd0A1y14D2431A2509D29b6A0yd3D1g08A0x31D0169A2a10A084cD0j71D1d27A1t96A2g90A2c9aD2dc5D0r12D", "0m70A1150D2819D17d0A1ha5A0k93D0a14A2334D0h3bD1s34A15d1D2l06D2pf3A1p52A1497D1n57D0122D1q69A1x57A0720A", "1i30A0e01D1a35D2ib5A0k09D1s63A1p3bD0a16A0895A2gbaD1w37D1m11A1y63D0seaA0j78D16c1A15a1D19f0A14d0D2ecaA", "0q63A0h06D2r86A0g14D2858D0ee2A0k30A0j0aD137cD2410D1lb5A0w10A1md4D06aaA0093A1gb2D1xb1A103aA0y3cD1s81D", "0g63A0807D2520A091cD0ob6A1i00D0m05D1l92A1796D1he0A2h89D0342A2cd8A0nb3D0603A2ef6A07daD00c2A272aD2d12D", "0ha0A0d25D2851D0ld0A1o47D1i20A1g00D2ec3D1043A2n00A2977A0z19D0f3cD0taaD2455A0rf9A1p23D000bD1uaaA0270A", "0m40A1908D2r84A1h22D2q89D1cb5A0df3A2md4A1o7cD0t30D1725A1p62A2k67A012bD2c06A0s25D2e84D1ma2A0776D02a7D", "1i41A1z06D0i70A1261D2re1A2o93D2i0aD0bb3A1r03A1n32D0f68D2d09A1u0cD01bbD1h4cD0yd9A0rd6D1498A0s25A0z91A", "1i80A1z45D0m38D2540D0g3aD1912D1hc4A1110A2cc7D0s64A0044A1tb0A1x00D076aA1s4cD10e7A2dc9D1uf9A0116D1va4A", "0g43A0h3aD2518D0b70A2800D0i13A1z1cD1hb4A2b95D1ld1A21a2D0za7D2he5A02f0A0xd9D1000A0463D1u34D1e30A1n8aA", "0b21A2503D1108D0l80A0q6aD0oe6A2d63A1745A2j6cD1f01D1ac2A1sa5D072bD0ua8D0y65D1v82D0003A1x07A1wa0A1651A", "0da3A0l54D1137D1k45A2n0aD2777A20d1A0k91D2h60A1l1cD2105A2b10D22a9D17f3A2e83A0705D1w13A16c9A0y13D1q7bD", "1a32A0p19D0l07D0ha4A2812D2q14D124cD1y95D1if0A0fc7A1lb0D0070A1550D0w91A2dc8D0505A0sd3A1q62A0610A0z10D", "1ib1A2q62D0c5aD0f71A0nd7A2ka7D2ff5A1k14D2m34A1e9cD1d07D1h16A1598A0yb5D1s79A0s58A0r90A2g66D1r09D005cD", "0c60A0b47D1z09D0dc3A189bD0g01A1h91A13f4A2b23D0499A2g45D0527A2d40D1c47A14b3D0x84D0vb0A1r31A1jb1D2k1bD", "1i60A1130D2j19D0j12A1906D2m62D0l44D2pe4A2197A0fa6D0o98D2eb6A1x8bD1n48A2d12D1v35A07e0A0x42A15c8A0ybaD", "1351A2854D0d12D1zc2A0i07D2015A24b8D2j94A0c0cD2lbbD0090A1m1aD1030A0h70D1q76A1je2A1435A0y6aA1g00D1n79D", "0l81A1a34D2h31D0fa1A1109D2d69A1h56D2438A2r1cD2pa1D0zd0A0o88D20e5A04c5D1433A0814A1n60A16f3A158bD1pbaD", "1i60A2b20D1k42D0l91A2o86D1ab4A0e0bD0od5A0239D1n46D1tdaD2j14A1l04D1eb0A0y22A0r42A1002D16b1D0446A14d0A", "1961A2q34D0e61D2na3A2r29D0o81A2k57D2727A0t40A1nc1A0621D262bD189aD07a8D0407D1ff4A1ra6D0w79A1a03A0x9aA", "0m90A1i16D0c32A2858D0oe3A2463D0308D1md3D0p30D2m0aD1712A1650A1v72A04b8A1b08A052cD2614D1y9bD2ef1A1xb4A", "0c92A1z2aD0m42D0l20A0g20D2i45A13d0A00c7D1l78D01b0A2h06D2354D0y80A1q69A1r04D0vc5D2l00A068cD0774A2af0A", "0j64A0c58D2580A0e2cD0b3aD1104D2o10A0nd5A1l30A0h60D1gb5D01e0A06f7A0v62D1db2D0344A0098A0x38A1j01D2e86D", "1za2A0i49D0k65A1a0bD2027A2n85D2842A2333D0y71A0ad0A2236D0r61D27f2A2dc9A0z09A06b0D1wccD1u87D1007D1veaA", "12a2A0b28D0i2aD2m70A1b50D1h96D2c58A2hc2A0c32A0de2A2f04D2g52D1636D0zd9D0702A062cD1n88A0x50A147aA0065D", "0i51A1k02D2355D2d59D0k92A2r97D0ff2A1pd7A2k02A1d27D0x79A2534A1bc2D1l0bD1t21A297bD10c0A0a70A1434D1g90D", "0l91A0q69D0m26D2n62A1z34D178bD1f71D1eb0A0a26A1t28D2f0aD0r0cD0w42D0s4aA0y50A2m02A1402D1hd6A00d0A0620A", "25b4A0b5bD2m78D1882A0id3A2pa4D0q04D0n60A1910A0051D1ba1A0w06D1066D1x43A20a1D0x59A0z8aA1t18D1v12D1sf6A", "1281A0h07D0p22A0b52D21c2A2m3aD0q75D2qf1A1p02D0s51A1ca1A07d0A1w15D14b0D1e55A02a7D2b07A2k69A1b5cD1m0cD", "2871A0d69D1796A1j57D0g41D1c41A21b0A2d9bD0q74D2bf2A0wd8A0413D2ad0A1i10A0s10D2l0bD0f36A15d0D1r06D1456A", "25a3A1z26D0p83D1y60A1a81A1id1A112bD0800D20a1D1688D0025A0x44A2kc7D1n20A1p49A1bf6A1t49D1l02D0u12A22cbD", "0dc3A284aD0h57D0ea1A1z15D1g73A21a1D0f15A1x63D2i30A1r21D1699A1t08D1469A03c5D0reaA0050A2nf1A1m23D0250D", "0p62A0h27D0k64D2j21A0e62D1jc0A0313D2786A197aD04a2A0y41A2p46A2rf6A1e05D0saaA0i50D1kd5A1x01D0r09D0ub8D", "2a71A2456D1a42D1ib0A2r94A1152A2m1aD1wb4D2099D27a0D2h27A1fe6A1c2cD1ndcD2905D1o02A1t79A1ef0A1403D0621A", "0d70A2556D2j19D0h54A19d3A2850D0a94D1bf3A0g12D0nbaD2fb6A2936A2020A0r1bD1000D0207D1c04A0vf8A084cD1v98A", "0ia1A2j57D0l0aD2f36A1881A0459A1fc4A1o5cD2334D0u09A14c9D0x81D2c52A0222D1t21A1m28D2la2D0w40A22a5D07d0A", "0982A1z52D0p65D0d38D1333A0o0aD29c1A115cD2706A2r8aD1xe2A0z90A0x70A0u50A1e15D1d10D2le7A2e34D1u13A1036D", "1za2A1k72D2b68D1984A251cD1j7aD1a34A1m15D1rc1A1110A1t01D2e03D2le1A2g59A1590A2q40D2r50A1b0aD1v32D0r09A", "1i60A1906D184aD0c22D0e14A1la0A1j97A2030D0l48D0714D2he5A0fc4A0x09D1b94D0udaD1u22A0y4aA0z3cD2245A15faA", "18e0A1i42D0l46D2946A0d09D1kb5A2o7bD1913A0478A1w15D0194A0a70A1r50A2ba8D0xa1A153bD0ne8A0ydaD0rd0D2n20D", "0d62A0g04D0p43A0j66D2pc3A1g08D1393A231aD2a9aD0112A2e06A24e8A1nb3D1sb0A1h81D1vccD00e4A103aA041cD0302D", "0c72A0m08D0946D1z10A1ae1A2q4bD1794D0g12D1b32A04b1D0146A0u90A2d51A0000D27c4A1n9aA0v04D1va9D1506D0wc0A", "28d0A0b76D1i29D0i30A09f1A0d02D1jb8A1q9cD1a02A27a3D0e55A0278A1o00D2090D1s71A1x74D1g25D1e3bD2eb2A0za5A", "0g93A0o9aD1i25D0m60A2hc7A2b41D1vf9A1g23A0n07D05b8D0i0bD1d58D1029A1c03A1o63D07c1A0x09A0vc2D00f2A0ubcD", "1ib0A0i21D2n60A092bD0g54D1726A2394A0ld0A1r07D2o30A0613D2d09D1n99D1t5aA0sd8D24f8A2l78A1e56D0wd2D1mf0A", "0c02A1802D1761A2n47D1s09D1zb2A1f94D0328A2pd3A1044D26abD1g90A2085A0qf2A1vdaA1b82D2i57A2g5cD1406D1edcD", "2880A2m1aD1975D0fe2A0d43A1j51D0i21A1k4cD0604D1cc5A1v46D1ba4A2602D2eb9D01b9A161aA2i48D0w60A156aA07c3D", "1ie0A0d63D1160D0l72A1205D2425A0k47D0e02A03b6D2g57A1nc9D2a7cD0s7aD1m03D2e21A2d97A1d41A01c6A0r3aD0w4aA", "0i90A1i22D0c24D0lb1A2f98D2i40D2he7A1j59D2l78A1664A1udbD110bD2e09A00d0A2634A2k07D0s22A2c29A0yc0D0109D", "2m44A0p24D1f0aD1l08D1o70A0h22D0t67A2o70D0m68D0id2A24b8A1nf8A2kc3D2l28A0z94A07a0A0w6cD06b5D2pf1A0v8aD", "0m63A0q1bD2543A0l17D13b0A1882D2k94A0td0A1443D2i12A0z03D0r81A1m05D05b8D2p31D0sd7A071aA1b69D0yd5D20f3A", "1885A1368D0f8bD0kd2A1i45D2541A0t07D0j20A0g01A03a2A2rf1A0241D2243D1x6aD1vcaA010aD1t3aA003bD0s82D24b5A", "1271A1369D2517D1oc5A2j41D0g33A0l53D2f3cD1c53A2ca3A2i0aD2pf3A02c6D1910A0799A03bbD1010D1r90A15d2A0r02D", "2n34A1i1aD0910A2a00D0ma3A0e4cD2f36D0p43D2la7D1hd2A0585A1qc4D0x65A0118D1jf2A1r79A0z85D1t03D1w72A0v90A", "0j64A0d5aD2j44D28e0A24b2D23c6A1240A0836D1y02D1t6cD0q20D1q12A2f48D0rc0A0y92A0s88A1r19D0x28A1md5D2da9A", "1114A2515D0n95A1k77D2g52A28b0A0b40D0i31A13d1A2k77A1b0cD1n58D2201D1u93D2l32D07d4D1p58A29f1A2d90A0zd9D", "0j64A1h06D1344A1a02A0d02D2p3aD2l81A1967D0qc0A28e1A1609D1ma4D0aa6A2d20A2n00D1wa0D1425A1t6cD10abD0rcaA", "1i80A0q3aD0m42A2p72D1740D1jb7A2h06D1101A29a8D0be1A0s28D2067A1y65D2233D0f24A0002D14c4A01a0A0ud1D1e20A", "1373A1a44D2j07D0cb0A1k19D1y61D2f27A2oa6D0ie1A0252A0790A067bD0u35A0wa8D2l57A151bD0xd2D1j04A1g12D1e21A", "1i71A0k35D2531D2n37D1k0cD233aD2q13D0va7A0x13A0235A1ja8D0jd1A1vb0A10d4D2249A2df1A0sd6D1431A1595A0308D", "0hd1A0m46D2n41A1f93D1i71A1k0cD0sd7D2101D2hf0A0062D2r28D0i1aD0p01A22a1A2cb6A0r95A1s23D1vf7A0327A07b8D", "0c72A2n69D0d04D2a43A1i20A08c4A2802A1cb5D2h6cD0g52D01c7D1r99A0x50A1850D1v10D03a6A1e66D1nd1A2pf3A1x2bD", "1i41A2501D2o3aD1360A1b80A0e0cD1267D1ac4A0nabD2qf2A15b9D1n27D2780D1y05D0485A18a2A1j25A1s05A0ta2D1000A", "0l70A0c48D0m43A1z05D28c0A1d0bD1lb4D0a22A1e93A1xa1D0607D0xa7A1j01A17f0A0z61D2he7A05ccD0w09A044cD2c02D", "0ia2A0j75D0857D0e54A2j73A2la3D2308D2eaaD07d1A0538A0g13A0w15D02c8A0s03D0x82D06b1D04f5A2k00A0r5bD1x34A", "0hc2A0899D1947D0ba4A2822D0qf3A0f9cD2476A2122A1k64D1047A1q41A0r04D2k04A0x90A1u5aD1b90D1v5aA1w3cD2d19D", "2rd5A2m5bD1258D2575D23e0A0q61D1l97A1k55A1ebaA022aD2k83A2a63D2228A1da1A0r77A1x09D0xdaD1n09A1537D003cD", "2nc1A2845D1981A0e29D0c07D2i52D2pe0A1704A0vc8D1q49A0z61A124bD1bf6A2ebaA05a0A2c27A03b3D1505D1nd0D1s1cD", "11b0A0j68D2m36D0l42A0td6A0k63A280bD1ub4D1g95A03caD1ea1D0522D142aA2d14D0u7aA0609A2k83D1wd2A1c13A1vd6D", "0j71A1z61D0e74D1146D1g46A0q68D2009D0wd0A2ea6A0te6A1923A0n98A04cbD0ub8A000bD0s05D1b09A0v7cD0603D2kc3A", "0990A1a60D0m04D0p04A1z30A0g56D2l89D1d10A0kd0A11b2A1n39D0458A070aD0x54A0s62A1552D1q4bD0z27D10b4D1u76A", "0ma3A1z24D091cD1f42A2922A2ca7D1i1aD2bd4A1088D2681A0ud6D1y62A0z86D17f5A0h71D1g07D0yb0A0686A15d0A0x02D", "0970A0m51D0h08D0j14A1f44A2a65D0kb5A1k8bD003aD1ge7A0273D26e0A1uc0A143aA15d9D0ya1A1p1cD2ed3D1m9aA1t34D", "0c62A1i08D2m66D1201A0kb0A0h70D0m42A0je4A1c25D2haaD2c64D0e8cD1x23D2ka3D1w88A0682A0120A263bD1p27A2ee0A", "25a3A0h4bD1272A0q26D1z68D0g31A0bf2A2o63D0691A0yd5D1o01D2kd7A0z91D0r54A1q00A1b09D2117A165aA22c2D1x0bD", "1360A0i16D1101D0ha3A2925A095bD0de3A2n13D2c09D0408A2e99D0568D0xd4D0211A1e8aA00a5D1tc5A1s59A14caA012cD", "1z63A1i0aD0d67D0qd0A0i11A1a34D1d44A0j61D265cD2o02D2af5A0ha0A1t06D0ud5D0w99A0f80A0630A15daD2ec3D162aA", "2584A0i0aD2n54A1f74D13a0A277cD0826D0k20A1kd1A0fa7D1010D1572A0z13D1ucaA11f0A2f17A0380D1438A0xcaD0e42D", "2870A2q34D1322D1k7aD0ub9A24d8A1e40A2170D1n58D2m94A1b34A1ud8D0b1cD1r17D2k05D2p00A051aA2nc0A0320A2cc4D", "0qa0A1i17D2o33A1o05D0f63D26c6A0h11A1v80D2cc8D1r76A0t57A0g3cD23e6A004aD2b11D1w40A0ubaA1613D109aA0wdaD", "0m73A0905D1z20A0i17D0d51A1ca1A2779D2a92D0ye1A1r00D2p3cD0z42D1ea9A07c8A2ecaD14a4D0009D0we8A0209A10c4A", "0961A1i44D0i82A2be2A18c4A0ta9D2267D1941A0119D2o62D0g22A1648D1s0bD2ee9A1405D1ub0A2d90D1f01A158bD1ba9A", "0af2A2ha5D0od2A1158D2p67A0j0aD2j80A1649A0f32D0d04D0324A1s17D0q30D2e0aA0401A0n60A1ub3D1n01D1cb7A0r9bD", "0la0A0g37D1z31D0d71A179aD25f4A0e0aD2906A1d44A2ca5D2793D0z59A1j15D0030A2623A0xcaA07c5A2i7cD1053D0rd8D", "0i61A2i52D2a16D1l90A1c59D1964D02d4A1qe1A0e13A1k87D0b32A1pf7A1s08D2pb7A1raaD0zc2D1689A0sb3A2kbcD147bD", "1k65A0h56D2pb4A0e84D2q18D2m20A1hd1A2kb9D1221D0c2bD0n48A1w41A0u05D15e8A2102A0x18A0v43D00b0A1xb2D1nd1D", "0i62A120aD2r14D0q06D2j18D0x2aA1z42D1lc1A1pc4D0ae4A24a1A2o0cD1680A2l20A1560D0705A0502D1r10D2e44A1b97A", "0h72A2n14D2h50A1z49D2f01D0ca0A0e81D2bc7A16a4D0276D2j5cD1te1A1e57D1c33A1m20A1114A011bD0w3aA04c1A0r08D", "0g51A0b51D2570A082aD1a75D1233D2j30A2ga0A14e5A06c7D167aA1c5cD1t11D1q04D1n29A1095A0103A0009D1p08A0477D", "1392A0q79D1k24D0mc1A1i47D2a22A1712D1557A1ef5A1ub5D0u08D1c18A0r10A1f1bD14b3D0v06D0h10D1w04A106aA1b42A", "2m60A2q06D1a14D2706A1124A1s48D1050D2592A1t78A2o97D1b1cD1n99D0id2A0xb5A2i93D1qbbD1612A0y02D0u4aA0742A", "0g83A1265D2813D29d0A0w89D2n77D1p11A0o42A276cD0d61D1s70A1xa3A2b08D2ed3D0ve7A106aA1wbaA1l27A0u25D000aD", "1864A0927D2j69D0ce0A2o37A2209D2993D1s87A1ta9A1044D1nb7A16d1D1b1bD0591A03c5D1e65D1p42A1x42D2q02A1qb1A", "1z83A2m06D1k00A0k23D0l52A2i7aD0ga3A1ca3D23a7D0338D1qf4A0h00D26e0A1v38A0sc9A1lb1D1ucbD2l7cD00d3A1t22A", "0g73A2m44D0j08D0b03A0dc0A1370D25a4A1d97D1bc3D2g27A1043A006bD0nacD22c5D210aD1p56D2e80A29f5A0ydaA07a0A", "28b0A1i06D1783A0k38D23a4D2he0A2224A0n06A2c90D0x46A05d1D1pb9D0238A2gb7D0453A1me9A1x2aD1o33D14a2D1631A", "0c92A0m28D1i70A1h6aD1k03D1f96D2bf5A2530D0nd4A1x36A0106D1t22A2r06A1028A0t92D2240A1w2aD2d0cD068cD0se0A", "1a22A2p07D1119D1774A1o94A2r9aD2a15D1ndaA10e8A0v12D1hc4A1qb6D2h9cD0y59A1540A263bD0q20D04c4D14f3A02d1A", "0c80A2831D0b56D1zd3A0i28D0h64D0o8cD1r37A2kcaD0u41A26f7A1n33D1t33A0v04D2701A0zb0A1maaA1ed8D153aD145aA", "0ja1A1i47D1a60A1y00D12e3A0g5bD2a91D2r82A0d20A1d05D2n05A020bD0zd4D2b43A10c5A1sc9D0762D0s79A1u3aA0402D", "0l32A1z36D0q1cD28c0A0i68D2p03D0t00A17e2A272aD2693A0275A1sa8A0a70D0s55A0w00D1n17D2kcaD1x17A0770A1ca2D", "1281A0i22D1ib1A0k37D0j3cD1119D0m05D24b5D1qe4A0130A0w17A1s10D2oaaD2001A10daA0ra8D0y65A1efaA1437A0nb1D", "1i80A1z20D2j43D0ha3A0f20A0q0aD2fabD2157A0a07D2be7A2g37A2003A1gc1A1nd8D1m3cD1e0aA1r76D0sa9D2242A16a7D", "2q81A2845D2r52D0p45A0h67D01e7A1ud9D0329D1lc3A2da0A142bD0n06D2h13A02a7A064cD1b29A0w9aD0890D0y9aA22f0A", "1k61A0d56D1h28D0be2A1783A0o34A1ic0A0f80D0j4bD2cc9D1nc3D22a6A2a04D1r02A2722D159aA0740A1420D0w16D2e90A", "2md0A0c53D0l72A253aD1f90D2ib2A0y96D2j4cD1o25D2337D1g31A15d5D0x53A1c02D0kf5A0b02A1x45A1ea8A1039A1n08D", "2m93A0c59D2816D2n11A0se9A2b84D0p02D2669A22c9A1m65A2c60A1q35A0m20D0x5bD0rc2A03d6A0wd6D0ubcD2kc2D1e18D", "0g50A1915D2333D0o25A2h00D1i2bD0285A0mc3A1e81A1n18D2d32A1ca6D1682D0s99A1t4aA29e1A0ta4D0rb9D0ud1D0za0A", "0d83A1i33D2bd1A0k46D2f5aD0q28D1d37A2030A15c5D2251A1ba3A2351D2d10D1j0bD1n19A2a6cD0202D1p01A0ucaA1071A", "28b1A089aD0m35D2r80A2h97A1jb3D0g32A2m03D1z13A0900D0ff3A00d1A1v38D2d3bD0rd7D1r0aD2bd7A0s69A14d1D1663A", "1a84A1219D1z44D2qc0A0891D2o62A0e24A1sc7D1k2bD01f4A0432D0786D1r41A1546D1pe0A1q07D2ee7A0090A2703A1xd9D", "1i70A0h23D0n52A2478D0a5bD0d06D0l40D08e0A0w26A15baA2o06A2d46A1sc3D1vb6A22c5D160aD0r39D2l90A0sb7D27d7A"];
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
      if (!env.DB) return fail("SETUP", "Database is not connected. Add the D1 binding named DB.", 500);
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
