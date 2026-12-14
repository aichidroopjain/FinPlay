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
var POOL = ["0931A190bD2j11D1f76A2576D2rd3A2o60A0t93D1g24D2007A23a5A1jb0A269aD1s16D1vd8D2cb1D1q28D27f5A2210A0s91A", "0b92A1z08D2574D0qf1A21b2A2b07A0572D0t5aD2e97D1447A0074A1o25A02c8D1q15D13d3A1wd1D0w5aA2340A2231D1e56D", "1i41A1701D2445D0i3aD1l98A1hb4A1o33D2r0cD2e00A1673A29a7D1m20A2k78A1v8cD0pe1A0x37D2m04A20a1D0r81A1404D", "0c60A0i27D1i81A2p82D0m42A2hb4A0064D1mb4D2l7cD2d40D1624D1l29D2o20A2601D1gd4A0h00A011bD0ra0A1ec0A07aaA", "1i40A1o45D0d28D1992A2f00D2523A2p0bD0g03A1y83D09e2A1uc3A1g32D049aD1qc9A1wb1A1s9cD07c7D0s74A2e68A0wb1D", "0m91A0h4aD2m43A1171D0f13D1ub1A168aA2j10A1y6cD1h65D0z36D2078D0nf1A1cd0A0r51A0saaA07b8A2200D0x05D0038D", "0m90A2809D1170D0h64A250bD1y55D2b47A1j87D1o93D0z27A0nc6A2gf2A0uc2A2dbaD0ke6A1672D2ebaA1407A00dcD1m9cD", "0h74A0a35D0c92A1f96D2n30A2092D0149D251bD2lb4A14d0A0o50A0304D2jf3A2kcbD1dd8A0t04A0fa0D2e32D1q50D15d4A", "0d81A0j09D2n76D1724A2j32D2re4A1144D2a46A144bD0i01A04c9D1tc9A2e47D2960A0s50D1j0cD0rb0A03b1D2c69A1ra6A", "2580A0i06D1a01D0b44A1i60A1y82D0cd1A1pc5D2203A0rbaD1mf5A2d24A181aD2g30A1vb0A1s2cD1018A1x63D0s88D0yb7D", "1280A1k50D0o44D1d64A0i62D02d1A1qf0A0t48D0758A0f0aD0906D0s4aA0y35A0xc4D1614A1t04D0l2cD150aA1rc9A0k9aD", "0i93A1928D091bD1150A2551D0a23A1r84D2926D1p03D1o01A1bd0A1vbaA1t4aA14d2D0w30D07f2A0s53D0yd0D1nb3A2d70A", "0m72A0d06D1201A1y38D0801D2j73D2648A0251A1i4bD2rb6A1xe9A1u03D0qf0A24b0D2kc2A0r25A1eb8D2l90A0444D0y2aD", "1i41A1242D280bD0g60A2b80A1z68D0p05A1784D27a0A1de7A0v13D0705D0ta0D1gc6A2428A0u87A2g11D1vf0A1xb6D0s29D", "0982A0h65D0g48D17d0A11a4A2245A1gb0D0762D250cD0x68A2q25A04b3D2c60A1k10D2dd8A1q0aD2620A1wdbD1513D2of6A", "0o10A1i16D0g50A0959D13c4A0jf4A0fa4D1b52D1e71A0u40D0c32A1ca8A110bD1ja0A2ge1A0x91D2107A0sd1D0701D1r28D", "09e0A0i68D0g82A2812D1a06D0d32A2r5bD0m03A2484D0309D1v55A0wc7A0b60D2ka6A1410A1s59A0y00D1ed3D15daD1u40A", "1ib0A0g58D0d3bD1fd2A0892A0i02D2450A2i11A0k06D2g80D1e54D2ee8A2034A1q71A0206A00d3D0430D14d6D01f0A0xb4D", "1ib1A2854D1222D0c30A1879D1kf4A0h6cD1y37D2pd1A2g09D2030D00d8A0318A15d1D0v89A0x0bD1456A0206D0z14A0652A", "0b63A2m36D2508D11b0A0891A1h34D0p03A0j6bD0de3A07b2D2ebaA0u44A1ud4D1xa0D1s31A0005D1b61D0v11D0n48A1v70A", "1i91A0m0cD1246D1ac3A2a40A2098D1z31D1l64D2o8aD1x1aA105aA0vb3D0z76A00e3A1t1aD1470A1g05D2101A1528A0n18D", "2890A0956D25d0A1z14D0m28D0hf0A2337A0j21D2p0bD0ud3D101aA2k9aD0n13A1w78A0s33A1bc9A1f6cD2e70A0w06D16cbD", "0l91A0g15D0q7bD0m30A2559D26d6A0jf4A0207D0y75A0p54A2991D2p06A2793D2q10D1u10A00b7D1xc9A1j32D2k0bD1ec3A", "0lb0A2835D0c31D0e35A1717D1a12A1z53D27a8D299aD1j93A0w31A0202D0167A0x59D1n3bD1uf6A2ecaA0019D1500A2c99A", "1z81A0h04D0l41D2544A2f12A086aD0f0cD2kc8A1kb0A02b6D1ie0A2d36D1s78D2e9aA1v38D0s64A1r09A00a3D0u40A1m7cD", "0lb0A0d41D2q83D1k8aD1861A0a96A2pe2A206cD2ia5D1w83A0v40A1f07D2245A1617A1sd9A0209D1e78D106aA2d35D2400D", "2q71A1907D1y16A1a53D1230A0a65D020cD0l51D2pf1A10b5A2c56A0ra7D1j04D0311A0y11D0nc7A00c9D26e8A1naaD2ka0A", "2840A2j06D1a20D2h76A0i6aD2f26A1l05A0d42D0va8A2403D0te6A1ea8D1ub1A2e82A1x74D0s70A01c5A061bD07a5D2628D", "11c3A0i49D0874D0a46A0o71A2326D0l1cD29a1A0229A0z0aD1x34A1uc7D1we5A1v52D0wa8A2d50A0k00D0x92D1e14D0369A", "0c91A0938D1971D0ab0A2o64A0ld0A2736A1qb4D1rbaD15eaA1v1bD22ccD0w55D2k07D0n14A0y73D1nf1A068bD0r1aA1071A", "0c52A0p06D251bD0188A2803D0g19D1w35A0y81A0d61D1rd0A0hf1A26c7D1pd7A0z21A1t93A1sa7A0621D0vc5D07d9D15d3D", "0je1A0m59D0q77D0p53A0b74D0n96A2913D1b30A1e45D0i13A0v0aD2cc9A06abD1101D1f36A0x83A01a2A2ea2D2g60A153cD", "25b3A0955D0p80A2m39D2n22D21f3A1d22A0f7bD1b78A0b10D0160A03d4A0x15D0n37A1ta3D2d2bD2g54A1x03D1r08D0417A", "1i00A0c08D2j30A1190A0g62D1974D2o71A26d2A1r25D0w67A040bD07f0A1tf4A06d0D1l20D1448A1n23D2c88A108aD0196D", "1242A1k12D0q36D0ca0A2j1bD1i30D1y04D2lc0A0j48D1j80A01c3D0de2A2g19D2d03A00caD16caA1n60A0x6aA0zacD0727A", "0c60A0l52D2529D1323A0h44D2787A244cD0440D0606D0506A1ga7A1la0A2be0A0704D0r44A01c4A0xb6D10aaD1t94A0u0aD", "0m42A0935D0o0aD1f61A2bd1A21a3D2717A0384A2m61D2nf3A0w90A1d03D06d8D1oa5A2dabD1099D2k21A1e1cD1ta7D1x02A", "1i70A0d57D0h2bD0ia3A1252A0t04D1940D2b33A2rd3A29a3D21f1A2c06D0x99D2004A2ed9D02b0A163aA0facD06d1D1412A", "0c72A0q0aD1316D2q25A0h63D2h6cD18b0A2i68D1i40D04a7A1da5D0092A1g43A1m23D1v08A0v0cD0ue5A1qc7D1jd7A03d2A", "0lb1A2836D2m79D0gf0A1134A1sa2D10d8A271bD2f74D0193A0772A0b02D1p09D1n88A1c54A22c0D0o04A2k20A2a00D0v05D", "1334A2n15D0p1aD0870A0q50D0o22D120cD1f08D1x14A1w30A1sb0A04b3D1ae3A1nd9D1qb7D1mb6A1418A0z54A0s10D1568A", "0l30A0c15D0h53A11a2A2l10D0879D0i81A0fc6A2483D0w15A2c10A0u71D01cbD1x19D1ueaA1wc1A1n19A2dc7D0x0bD2e5bD", "0lc2A1k77D0q4bD1z53A0f85D0j09D2oa2D2q03D1qc9D1pe1A1nb0A2l15A0w05D0z37D0d30D0129A0s01A1tf9A2ka9A0637A", "0g53A1808D0q23A095cD2jf4A2953D2ra6A0hd4A0o5aD0va8D2ka0A0491D1u1aD2f83A0y61A0015D1nd9D1v03D0s06A14c0A", "1i40A0d36D0c48D2j0bD1170A2o02D1972D1nf2A0t27A2l20A2n70D0v01A03c4D1d07A2d90A2ed7A1sb8A0r64D04bbD079aD", "0lf0A0958D25d2A2r52A1z04D2b03A0f42D1bcaD2p71A0j34A1ab0A1n1aD1037D1j1cD0u40A2ea8A05d0D1t94A0480D0w8aD", "0da3A2m74D1o73A299aD1h29D0c51A1j36A1i11D0he4A0443D0tc6A0n11A1bc6D1s04D1n17D0055D1e30A0r90A15d2A064bD", "0i63A2j3cD2n08D2m20A0b63D2c93A1h4aD1f10D2db3A0w06A1n8aA0s45D2re0A0ta0D1l03D1s47A1095D0rd5D07a8A1650A", "0c82A192aD1105D1i42D2m58D0oa5A2kc8A2434A2p14A1t61A2cd2A0w4aA13f0A0scbD1541A210cD1j01D0407D1ea6D057cD", "2mb1A1351D0i67D1zd3A0m81A2559D0b7cD1qf5A2g60A1g58A0a03D2345D290aD0w19A1n23A1003A2l37A0307D0y05D15d3D", "0g61A2856D1id0A2m19D0i02D0hb1A2722A0219A1f00A2k0cD2344D0381A1tdbD16d2D0r89A0z48A1wd4D1vd8D157bD1x94A", "2md2A0c55D0q82A0d28D0o4aD0i21A2o12D0ta3D0r54A0sf1A0640A1x9aA256cD2206D0p05A23b1A14d8D2e68A0z0cD03caD", "28a1A1371D11d0A0m25D2q31A0e59D2775A2417D1n63A0z83D2c13D2017A1vd4D0y11A2a8bD0t0bD1qe9A03c6D1059A2kc9A", "2872A250bD0j37D1o51A0v19A1j74D1732A0eb1A0rb8D20d5A2602D1y01A0yd5D1h94A29f4A2c91D0z90A1x53D2249D2435D", "0c41A1233D2j73A1365D0i21D2i07D2q00A2md4A2e3aD0wc7D0k8cD24baD1p77D0x9aA0s20A1002D2ga0A1uf8A2c17A0480A", "1i80A0m46D1268D1144A0g01D0ef5A0b10A2pacD0tc4A033aD0z64A170cD2k09A1u84D1ndaA0731A2250A0yc4D2d18D0u8aD", "0962A1a2bD0l81A2r07D2540A0m33D0f10D02a0A26c2A0306A1o90D1n66D0jf0A2p10A0s89D0ra5D1629A10a7A1502D0v35D", "0982A137aD1y54D2r22D2ad5A1z21A110cD1ma3A1p2aD1w40A0n48D0215D2ca8A2440D1q56D1517D05faA0060A2e0aA104aA", "0942A2404D2i48D1w04A1h46D1y60A2r1aD2764D2222A0c1cD0800D2o62D0y9aA0690A209aD2fb7A0z90D0bd3A1500A1n86A", "0m72A0g66D0ke0A1i38D1f90D1k45A2n22D24a8A0264D0rd4D031aD047bD0s18A1h0cD1mc0A2e20A0yc6A2700D1ne8A0w00A", "0i71A130aD0j12D0912A2576D0mc3A2q40A0890A1i1cD1800D21f4A2p90D0704D1q68D01aaD1438A1e36D166aA2ke0A03a9A", "0q72A0j0aD2f56A2h44D0i22A2j77D0g01A1jb5A2pd2A2ba9D0of1A0ub2D1w52D1x8aA227cD0x92A1b07D02a5D2e56D1050A", "0l21A0g21D2560A1i15D0i83A2d8bD0w41A1y87D10b9A1he5A1n02D231aD15a1A1j4cD1618D1u79D1qc2A1x02A1e47D0z4aA", "1y96A0m4aD2a56D1850A0h03D00b5A1m12A2l70A2c70D1z5cD1030D0u5aA19d2A2ia3D22f0A2kb9A0r76A1sc8D1c38D0sd5D", "1ie1A0d64D0941D0b73A0h08D1r35A0g11A1d06D2ha7D1g4aD2d91A26caD239cD1s66D1u13D0v50A165aA1xaaA06b6A14b0A", "0ia2A092aD2828D1375D1d34A1780A0j30D15d3A1e4aA0rc8A2ae5A0v16D2o11A0u03D2j0cD0728A1063D00c3D2e50A1m32D", "1z43A0946D1i33D2a95A082cD2n89D1le0A0m61D1h1aD2630A1y18D04c8A0d12A0yc1A2i00D0vf9A14b5A1676A0202D0r05D", "0l62A285bD09e2A0b62D13c0A2n27D2m25D2f49D0v22A0fa0D0w91A0z03D1200A2a00D00c6D0scaA16aaA1509D1429A1s40A", "1y65A0a26D2q69D2f82A095bD1h35A18b3A2m02D1q50A1i00A1sd9A0308D0y04D1640D25f3A0wb3D1nb6D1u31A2ed1A2gc1D", "0q73A1938D1k2aD2jb4A1o26D0j04D2n02A155aA1d02D0y30A2db6D219cD080cD0rd5A1u30D1436A2cb9D1s97A1we8A1x10A", "1374A1f48D0ga0A2n1aD1ba6D20a2D23e0A1kc4A04cbD0f25D2q20A0602D1g54A1nc0A0y20D24f8A01a9D1483D2e3aA2c40A", "0p22A0e28D1k81A0q64D1762D21a0A2404D1r55A1q48A082bD2be2A1w6aA2q04A2ed6D1u76D1022D07a0D1v42A0r60A2p10D", "2m64A1755D2092A0f69D2d6cD1y52D1hb0A1cb8A0yabD0m20D2lb3D0jf2A0p20A29d3A0304D0i02A2e0aD2638D1u80A1j46A", "0940A1330D250aD0i62A0c03D0m65D18b5A2od4A1d28A0725D1t09A2n28D1700A2021A1hf5A06b0A15bbD1vb9D0u2cD10b2D", "2ja4A2538D0g54D0m60A112cD1ze1A1o62D2q32A2d02D2n11A1a40D0sb2A2ed7D1m2aA1nd1D1686A1ecaD00daA15a0A1xdcD", "2584A0g45D1hd0A0i62D2i54A1o6bD2lc8A2318D22b0A0912A1ub8D1v0cD0v79D1a30D2bf1A1rccD2d12D1bf9A0wa5A1n70A", "25a0A0d42D0q74D0h26D0ie3A0b22A1978D1k44A117bD1f60D1t65A06c6D2603D1xc2A0w51A1v72A1e08D1q03A144aD2eaaA", "1ad1A1378D0g44D0h76D18a0A0c52A0t02D2310A2b1bD1s10D10a8A1w81D2k39D1n2aA1va0D0v26D2rf0A0r80A0188A06f8A", "0o75A1f18D0a35D2p17A0c92A0m32D1g57A0x0aD2lc1A179bD1n7aD0z50A10c9A0ff6A0096D0550D2gc3D1430A0u37A1611D", "1ie0A1251D257bD0m90A0c14D2f22A0f51A0909D0v78A1g38A2906A1c58A1w96D0zd6D1vc0A1nc9D0x73A0702D0rd4D151cD", "0ib3A0b46D1a5cD1h91A1950A2801D1543D0k89D1fe3A1o21A0r06D0174A2a04A0sd5D0f0aD1e88A0yd3D1nf1A163aA1qc1D", "1263A0l54D0pb0A1h09D0j01A2r01D2o86D27d3A1f0cD2037A2k91D1820A2l96A0s88D0ff4A1004D0r50A1r9aD1t23D00c9A", "0lb1A2a5bD1345D0c40A2oa2D09f0A0b18D1z21A1h93A2641D1m8aA0ubaD0702D0t01A2373A06d0A15daA1w06D0zd7D1pccD", "0lb0A0m62D0d82A2578D2je4A1206D1k70D2l16A1s5aD1o9cD1r69A0q41A0f04D1j00A0k0cD1t02D0x38D0y3aA1xe0A1690A", "09a2A2m27D1935D1z1bD2h80A0t34A2439D2d52A2eaaD0571D1xc9A1659A2oa3D1wf1A23d1A1014D0f02D1n01A1r18A26c6D", "1z70A2854D0m37D2q35A13e2A2f71D1c0bD0g12A0w03D1hb6A1ed8D1456A255cD1r40D0397A1015D2eb0A0652A1s8aD1690A", "2882A2m5aD0d08D0h40A1a60A08b5A0m23A1y06A0kd5A01b8D2258A0e82D2af0A1n2cD2o60D1x04D1s01A0y0aD1442D0044D", "1ia0A1170D2580A2n66D2843D2q41A1a6bD1y01D0p00A22d9A1pc5A1u99D0005D2d38D2468A0607D0sf0A1g2aD1x29A01d0A", "0i31A0928D0b31D0jc3A2r8bD2i60A2086D0te7A1b0aD2235D0468A162aA1rc4D141cD0380A15f4A0614D0ka3A2311A0z4bD", "0i70A1a53D12b3A0k75D1819D0o35A08d5A2f41D2a5cD2k0bD1j53A1v16D0y19A1la7D0s14A2g8aD2e78D1b59A1t93A0vc0A", "0i60A0m12D1h40A0j68D0904D1f09D0a26A0f87A1rc7A2r8cD0nbaD110bD1507A1t94A0y80A19e0A0zd6D04c2D26a1A2cc0D", "0c62A0j04D1i46D0a40A2a03A0809D1120D1hf6A0gc0A1nb8D2o96A0y62D1v5bD1ub1D0027A2e19A2ca3D169aD1w48A0za2A", "1i60A2767D0h31D0g59D0ie1A21a6A1315D0b0bD1o33A0318A2l53D0vc5D1uc3A26c9A0xd2D1vbcD1640A0y27D0789A2g13A", "1961A0i18D0g66D0dc3A1735A0o7bD0m61D1hf1A2d33D04a0A1b06D0r14A1x9aA1683D0v80A032aD1m7aA1sc9D0zb4D0xd0A", "0c82A0929D0b74D0l0bD0jc4A1842D1g55A2i06A2ma1A2d29A0s40A2oe1A0ucbD1t46D2q10D1be8A0wd2D2410A00a1D14a7D", "0m91A0c15D0h53A0p31D0d1aD1g17D0t10A1s29A2k34A2797D1o93D1n73A2fd5A05caD1x2cD03f2A0xc1A2d79A1v7cD0003D", "1372A0907D19a4A2n31A2j6cD299aD0k52A0v16A0fc5A2c55D02c8D23f4A2m52D0y09D1u09A1x21D0r90A2gd1A2k90D1n69D", "2592A0d44D1922D0hd4A2j16D1a68D1420A0g4cD1i00D24b6D0l1aD1t24A1ec2A2628A1546A1uf4A0x70A2edbD0wf9A0004D", "2r81A1k15D0f37D2p37A0b2aD12a2A0t86D2m01D1e00A1p60A1r82D20d6A1t8aA0ub0A10daD0kf6A1518D0ya4D1u59A23a0D", "2j33A0h39D2994A211bD2264D2b72A0gb0A2ca0D1s07D0b14A0ta3D2qf3A2md2A0259A1n89A0u33D2l8bD1b66D2e35D1r50A", "1192A1i26D2538D0952A18d3A2p3cD0t1aD2a30A1o53D0h00D2kb5A0x1aA1v8aD15d9D1bf7A1q10A0wd3D0ye1A0u3aA0sc1D", "0d71A0l22D1z45D1hc4A0i18D2r9aD1k14A1l30A25f4A2j7cD260bD1xb0A1ebaA1o90D2258A0016D1v3aA1551A0r14D0zb7D", "0g50A1h45D1349D0nb8A2h71A1790A0i5bD1y07D0d01A1893D0xd3A29f1A1re9A0321D0226A1c30A1v80D05d1D1433D1n09D", "0c82A0929D20c6A1c4bD2ra3A2da6D0g13D0220A0r65D1y01D0z37A1mcbD0w33A0067A21e7A2g13A1506D0129A1n0bD1ra4D", "1i71A2m73D2r29D2hc0A2151D0g20A1k0cD0k54A1p03D0ff2A0054D1h03A1v75D1797D26b7A27d6A2c10D1r39A1ed9D1xf9A", "0c70A0i68D0d02D0be3A0p54D0901A1i30D0m36D0n0bD1v22A2229A1098A0w9aD1wb0A0s30A2k49A07cbD1nc6A0ud3D174cD", "1za0A0d37D29a2D19e2A0t57A01baD0g20D1x39D2532A1nc1A2f5bD2i87A2d2cD1ea5D1d25D1c02D0l02A1s60A0w80A1mc9A", "1ia1A2m7aD1a6cD0o54D0q70A1302D0p32A0hf3A2556D2bd2A0wa8D0300A1c07D0f16A1x58D2e1bD1e20A1t58A0v20D1650A", "0l21A1903D2j2aD1y18D2o51A0ha4A1h5cD1p83A0y45D1797D1ta9D1ld3A0277A03f6A1x6aA2606D0941D1g00A0xc5D0vb0A", "0da0A0g14D0b71D1a42A2rc1A0c22A0026D1h77D0249D04c5D1ua3D0y0aD2ba9D1n77A2de3A061cD15e8A0r73A0uc9A0w80A", "0d83A2q85D2hd2A0j0bD1a09D0m40A2a63A2lb7D2fe7A0i10D0729A05c3D0y27D15a0A06dcD2k8cD1xc7A1s67D0rbaA0z07A", "0c62A2h47D0g54D2549D0m12D1qc4A2821A2k86A2de4A1n09D0b03A04c7D0z40A2p4bD0y80A0d60D2of7A1wdcD1xa2A0ua6D", "0ma3A0j2cD0e57D1881A2n12D1i4aD2360A2f32A0n20D1zf1A0205D1vcaA1g04A0y8aA2481D16d5D0008D1518A14b0A1s54D", "0l71A1305D0c27D1250A2ma4A0b71D09f1A2l12A1p94D2kabD2gd8A1wd3D0327A1n31D1s91A010aD0z02D0708A0y52D0633A", "0he4A2m6bD0d69D2n86D1y63A2ra3A0803D1820A1n16D2182A0s00D1645D01c4A1p16A1503A0718D0389A2c40A1047D2g41D", "0dc2A255aD0j63D1i45D1741A1hf5A1o95A1l01D0y59A022bD0v28A1w08D0m03A0860A0z20A2b50D0u88D1se0A0wd1D1024D", "1i50A1305D1z51D0921A0ad0A1h4aD0ka5A0q73A0ta9D2de9A1e73D15c6D1lc8A2lb3D0w57D10f7A1v1bD0c00A04cbD1q90A", "0m50A0h09D1o53D0a80A0c56D0179A0t36A2010D0la0A0oe0A1b98D2a16A0x6bD1wc1D2paaD1sd9A1ndcD2l30A2410A000cD", "1i60A1a01D0i59D09c2A1c8cD13e2A1h41A1fa4A2281A0y24D231bD1v67D2424A1w08D1006A0x64D1ec4D2c39A0u82D0v00A", "0m91A1z0aD0g42D0e75A0f15A1k48D2355D2jd0A0b3cD01b1A1n05D1e03A1t08D07baA1md7D0670A2ef5A0322A22c0D10baD", "0l51A0m4aD0k13D0f10A1zc2A1qb6D2b72A0n00D1788D2le5A0326D1nb2D0v79A147cD05a4D1u26A0t95A1w08D1v08A00b0A", "0d80A2j31D2n64D28d1A1k89D0i27D2o25A0jf1A0n09D02a9A0q3cD1045A0y06D0u5aA2006A0350A0rdbD0za3A07d1D1nd7D", "2872A0i04D2m0cD0g40A0q66D0oe2A2p94A0a10D1f02A09c0A0890D1637D2d22A1ua2D2gb8D0x6aD1vbaD1wbaA0u1aA0y3aA", "1190A0m34D0g06D18b2A0k13A03b6D2852A0009D20e4A0a38D0c3aD1e81D24b2D15d0A1p32D07f1A2b5cD1v3aA1609A2ec9A", "0l40A0c37D1hb4A1o10D1113D2m3aD2fd2A1b92A1579A2h05D0raaA1sb2D0094D0sacD0372A2e66A1m05A0yc0A04a0D2db9D", "0i90A0927D0l59D0d23A0b61D0of6A1a73D0m6bD0h55D2k2cD0w14D0164A1006D0u60A1r32D0a06A0746A26c0A0z41A1ce0A", "0j84A2o57D0i50A1h7bD26a9A0l50D0hc3A0m02D2939D2e84D2l37A1e18D1zf0A1002A1b04D0xd2D0024A02c7D0717A1xa3A", "0l41A2509D1261A2763D2p87A1c04D28b0A1795D2md1A1b1bD1g80D1507A0502A1t8bD13f4A0288D2e14A0y22D14d7D0s20A", "0h70A2j58D0ia2A1g34D1k7bD0g01D2qd5A2e53A2o10A0xd5D1m8aA2p73D2lf3A1x33A2357A0o0cD1w1aA1566D1v1aD0ud9D", "1160A1z08D0d90A2n86D0261D24e4A2543A0c1bD05baA2e40D2pc3A2l15A2d34D1o90D1w92D162aA06baD1u7aA0x05D14d0A", "1304A2807D0k0aD0j81A0o62A2184D2o13D2ma0A1f90D0w4aA02c2A1b35D1611A2p01D1m2cD1u35A2ea8D1zf0A1xc7A0rd6D", "0lc2A0925D1a61A0d09D17a0A1lbbD2q17D0723A2259A26c9D0na0D2c79A0v51D0r99A2i0cD1w43A0me2A0s83D2d27A145bD", "2j94A2808D0q44D2qc0A1o4cD0k80D0a03A1k61A2l66D1742D1c26A0703D0x7aA0u48A14c6D15e0A2ce4A2741A2b9aD2d11D", "09f0A1974D2md1A1a76D0d48D1243A1k1cD2p17A2ka1A1t08D0u23D1y05D2801D1m50A273aD2cb8A1w68A16d1D1e8aA1001A", "0i61A0d52D0h3aD2q91A1c36D23b2A2024D1jd0A2943A02c0D0097D03b9A019cD0yb9D1nd7A1022A167aA1l08D0u18A1xd7D", "0d82A0m25D1a07D23a4A1k39D2la8D2dd8A0e1bD0059A1udaD1efaA0i00A1i32D0ae0A04c1A0b00D0xc6A0sbbD0703D1r64A", "0g71A0c05D0l92A0q7cD111aD2077D0a11A2930A2707D0o99D2gf6A0551D0w5aA1x19A1m3cD0s53D2647A1pc4A1tc4D0vd1A", "0c72A0b59D0d64D0g52D2md1A1kf4A1f97D1g5bD2a26D0550A1b23A0y23D2320D2f36A1m55A0ta0A0309D1qcbD1v09A0717A", "0p74A2576D1378D0ob0A0b0aD0952A2732D2gf3A1z13A0e35A1hd0A0u93D1mb8A1nd0D15e8A0r3cD1v91D1xaaD1u60A1820D", "2j61A1921D1h03D0g80A0d56D08d4A1rb4D2821A1o01A0z19D1k2bD104aA2e89D26a0A0vbaD2ca2D1t43A1wc8D16eaA14c0A", "12c2A1f62D0b48D0f97A2841A1905D1i21A2n00A1s1aD2g6bD0xc4D1pa1A2dcaD0ae1A0z64A2268A0y71A000cD1623D2e9cD", "1z71A2514D0b22A2q47D1ka5A1i4aD1a6cD2047A2l42D0x02D23f5A0r01A14d7D2ad2A1nc2D1j41A166aA1e08D1p1cD00c0A", "0j92A2m14D1117D0m0aD2f77A2i40A1k21A2k49A2e3cD0o96D0sf6A0063A0882D2d30D0ad5A07daD1sb0A2c08A0v90D05b8D", "0c70A0g01D1209D1f93A0i13A0k93D2re0A1i0cD0bc0A1qb9A02aaD2643D2lb6D1657A01c8D0u00A0n37D0x15D1pf8A1n53A", "2j52A0q35D1ka0A2o30A2l97D2ka0D2q2aD0w2aA1a74A1420D0327D1cc6A1793D07e1A0y0bD2i7cD1009A00c9D1pe9A2ff3A", "0i93A0q29D1i25D0o50A0d5bD1hd1A0b71D2gf0A2l73D1g23A1s80A0zcaA03c7D1nf5A1y00D1627D1504D0w67A0606D0u39A", "0la2A0m2bD1j66D2769D2ga2D0q33A03c0A2372A1q15D0g60D1m14A2108D0y69A1823D2ef0A2d89A0na5D1x41A1l11D14c5A", "1z80A2848D0m64D0b41A0ic2A1oa6A2h02D090bD2b70D2726A2dcaD1veaA26f3A0xa2D0511A1u09D2e46D1007A0ya2A1n24D", "1i51A0g0bD1751D1h95A1247D1gb5A1y19D03a0A2ca3D0p03D1qd5A2q01A0z77A0573A1407D0f20A1xd8D0jf1A07d1D0x55D", "0j62A0q37D0b0aD1ia1A0m1cD1g35D1o93D1fd3A1zf2A22c0A2502D0h00A01cbD0z50A1d28A2k00D2e08D1404D0070A0389A", "0dc0A1z38D0c55D1c81A25e1A0453D0787A0sa2D2a32A2la8A0b2bD0y61A1b02D2q02A0x61D16a0D0529A0z5aA1racD0rc9D", "0ca2A2853D1953A0d49D0981A2r05D2m01D2ld3A2bf3A2n03A26c8A059cD1e3bD1s33A22c0A0009D1c76D2ka0D1n10A0scbD", "0lc1A0929D12a1A0j61A0a25D1l47D0k11D2921A0353D0296D1bc3D2me3A2d79A1y3bD0x40A1n13D0r06D0w16A0uf1A1659A", "1252A2q02D0c54D2d00A2ee3A2f58D0722A2594A2ib0A116cD1d16D2oa1D0p35A26e9A1c8aD0j00D141bD1e1aA17c6A15c7D", "1i70A0i05D0c59D2r20A08c3A0k55A1k41D0t93D1z03A2c97D2de1A1p0cD1650A1n7bD2037A1ga0A2pe7A1qbbD1s00D2e23D", "2md1A1259D1ca7A1k84D2c69A1362D1ec7D0f60A1800D2d76A2r05D1a32A1u55A218bD1z02A144bD16b0A0689A0v57D1x0bD", "2j34A1318D1i3cD2053A0g80A0k70D0e83D1pe3A2mb2A1x14D1j12A0y9aA0wa5D01baD1402D16b8D0s7aA1062D02d7A1500A", "1i80A0g01D1267D11e1A2i41A2809D1861A0l10A1h8bD2kb4D1ga2D0134D1658A1m07D0v39A0wbaA0z05D1xa5A2p2cD2ec7A", "09b0A1267D2qf2A0c2aD1826A1353D0009D1j71A0q0cD1902A0t45D1u45A1bd6A2eb0D1691D1y11D0r58A0387A2603D1p90A", "0l50A0j17D2035D2j59D12d2A0b12A1y94D1872D2q8bD0781A0zf2A0d33A00a0A0403D21a6D0u87A2i00D2a1cD0vf9A2ca9A", "12e2A0m66D2581A0d32D0ca0A1109D2327A069aD2r44A03a0D0t65A2l1cD1vc6A2ed9D1m07A0724D0s60A2b20D1ud3D059aA", "1i80A2j00D0g67D13e0A17c4A2m22D23a7A2522A0318D0k44D0s26D1c67A1x05D1v1aD07a9D0102A2ecaD0r60A1e3aA1w1aA", "2872A1152D0g26D0c30A0904D0b3cD2901A0fb5A0t30D0208D0008A0nd2A0199A2pa8D2kf8A0yc4D0rdbD1e58D07c0A1560A", "2852A2q32D1i2bD0dd3A1230A2h09D0vb9D0618A1x14D2j00D2ed7D2r96A21f2A0z79A2g86D1n14A02a4D0r60A1091A1e55D", "0991A1z66D0p74D0f66A0o0aD1j47A1gc0A1h9aD1bb2D2m11D1nf6A02b9A0a06A03c8D1720A0n51A0zacD0sc6A1ma0D0403D", "0c51A2802D0q11A2q2aD0d08D0890A2j60D0p86D0hd4A2r30A178cD0w2aA0055D2ecaD14d8D2bb3A06f6A0se0A10c2D1r77A", "1i31A0c39D2m73A0b66D0q01D25e0A0db2A2a9bD2810A0890D180cD0293A0157A1r98A1l04D1qf9A14a2D1553D0u51A2ed4D", "2j90A2o85D0hc1A1cb9D24e7A1j53D1840D1l58D2977A2q5bD00aaA0v52A0805D1r03A1s33A1mb2D0r5aA0sc7D2k2cD2p27A", "0i73A0m09D275bD0c54D2fb1A0881D2005A25e0A2ba8D1q38A1751A1c11D0305D0z34A07aaA1lc7A1076D1e1bD2c10A04caD", "0m71A1136D0893A2a93D25d2A1k0aD0of0A0t61D1o42A20aaD2kb3A1n39A2j04A0xaaA14c7D0444D29acD1r59A0z22D155cD", "0a54A0m45D0hd0A1907D2f1aD1363D2m60D2r22A24a5A2g19A2c05A171cD1w89D2ed8D02b2A1n83A0702D0600A0ne8A1edaD", "1i71A2504D2m22D0e1cD2qa1A2357A0f40A1h95D2gf4A1c01A0mc1A2b27A189aD1466D0018D1b10D22e9A0n20A07c1D0xccD", "19e2A1i46D1o74A0d3aD1a50A27a3D2ha8D0m30D2912D1w6aA1e34D2258D1q39A1b80A1tbaA2dc3A1u21A010cD1694A0k9cD", "2861A0c09D0l31A0h56D0m52D0q64D01c6A2d07A1r05D2b6bD0yc0A0k80D0r23D2kb8D0wa2A002bD1680A15e7A0z14A1j88A", "1i61A0924D0c07D0g01A134cD0d20A11c1A1f82D0b3aD03b8D1je7A0y46A05a0A0w22D29e0A0x86A1v51D0sd0D1ndbD1692A", "1123A0d07D0e90A0m25D0j0aD13b3A1s69A05bbD2q70D07b6D2d72A2ie0A10a9D0452A1h05A1x13D084cD0udaA15dcD0011A", "0992A0l1cD0d48D0bc2A0g0aD0j16D2m12D2640A0u5aA1k30D0y2aA0021A1672A2db4D1ue4A0508A03baD1s34A0sb2D0z08D", "1i60A0k27D2f39D2845D0bc4A13a3A1o10D2m02D1j4bD2225A1x06D0re5A0x08D0y01A0w08A04caD1n30A16f8A06abD1weaA", "1960A0937D0i65D0836A0ef2A1ja7A12d0A1k7bD2d2cD2920D1q08D2m23D2c0aD1t22A1e89D1616A0s5aA0zcaA2h91D2608A", "28a2A2q82D091bD0g80A1i06D1810A0qd0A2302D2a28D0w41A25f0A2g80D1654A1t4aA1u10D0n06A1n61D1sc7D2l35A0r04D", "0mc2A1i48D0h7bD1140A2m62A2r0aD0df0A2q36D0902A08a0A2221D1024D1f80A1560D1nd1D0339A042cD1m8aA00aaA16a5D", "0980A2n68D1k14D0wa7A1d61A2r85D0sd3A0b10A2e80D15c3D2o30A0v82D1gc7A1c10D1tbbD250aD0t07D0f46A0y09A1x7aA", "1971A0j05D2a24A2822D0ia1A21a4D23d3A1r0aD2703A1q8aD1y40A1s49D11f4A1t96D1d20D2kc7D1cbcD1j58A0zdaA153aA", "1i91A0c01D2q33D2570A2798D0gd1A1l8bD2f43A1c07D2110A2cc1D1n77D0u06A0yd3D06b4D0s31A1j27A180aD07b6A156aA", "1243A2517D1k15A1i33D2oc2A0839D18e0A2db0D2299A1f9bD0345D00faA1c3bD1tdaA0x0aD1d90A0s71A15a6D1z11D1n10A", "1i21A0b17D0i05D1384A095aD0d40A11f2A0hd2A0e62D080cD1lb0A0y0aD1sa8A2c60A0r01D0x03A14d4D15b6D1r90A0230D", "0hc3A0l54D2na0A2m22D0p20A0g3bD1he3A1181A2q00D1800A2659D1p69A0z27D2ia1D00c7D0uf0A1u4aA2l52A0304D0ra9D", "13a0A2j34D2q57D0m33A250bD0a72A0l40D2o07A1g42D0ud0A2d54A2ic7A00c2D1te2A0405D1jbbD2af5A2613A07d6D1b39D", "0l81A1315D1263D0fe2A2h13A2m67D0e31A1d7aD2311D16c7A04a9A2oacD10d5D2g81D1wfaA06daA1u50A24b0A1s07D0wb0D", "12b2A0i3aD0e45A2a52D0a65A1h97D2590A1ld4A2lf4A0k90D1q50A1j08D2917A1s23D0v21A008aA1x8cD1u01D1640D2g68D", "1i70A1a33D2m30D0g58D0932A1y55D2hd5A290aD0j14A2lbaD2255A1x36D05c6D047bD0717D0yb8A0r9aA2eeaA1ncaA0s5aA", "1280A1i42D0l40D1z52A0a74D0f89D2la2A27d7A003bD14b9A1o08D1s25A1vd7D1wf5A0z16D1q07A1t0aD0x34D2d99A0sc0A", "0d80A1i12D0b34D1h57D2366A2411A1a2bD2ka9A2laaD2g34A0m60D1sd8A1e40A04f0A16d3D0649A2dc8D0tb0A2607D03b5D", "0mb2A1i38D0c90A0q63D1l72A1890D03d0A0ubaD2b47A0s4bD2lb6D1v78A2325D2k23A1p1cD0r06D1s19A2c1aD0643A2p01A", "1i10A280aD2ja4A1a68D0m42A2i06D19d1A279cD1h33D0382A2661A07d1D10b3D1j68A0uc6D2df1A0w76A0r04D1n5cD14b1A", "2q94A0m44D2rd0A0c07D1g8aD1921A2o66A1b07A2gc0D1if0A1w4bD1a01D0009D0yb2A2e50A24c8A1eccD0v00A1x05D1vb2D", "0b84A1925D1860A251aD0941D1hd1A0k3cD0269A1rc4D1v45A0qf2A2ed6D2la4A0133D1025A1qb0A1p19A1nd9D1506D1w27D", "1293A0d59D0952A2o15D1895D1f33A1o3bD1j53D1i10A1sc8A04cbD2rd0A0170A0s10D0750D2qf0A1t02D0ub5A1b79A1vb2D", "2q50A0d07D0t11D2a95A2m45D0h7aD1v27A1605A0c23D1oe4A0yd8D02a0A1tcaA1021A2480D0147A2efaA1u09D0005D14d4D", "1i50A0b49D2505D0ea3A0c20D0n03A0d27D2q83D1ce0A2r1bD2432D2l18A03c8A1vc8D1ue6A1rbbD2dc6D1neaA073aA1d34A", "1273A0g55D130cD0hd2A2i50A28a1A0k29D1827D0441D26c7D1x82D2la9D0rd2D1b27A1w35A10e0A07a1D0sf2A15f6A1n57A", "0c80A0827D1i00D2j43A0t05D2m52D2d02A2264D1zd1A0na8D2f0bD27a7A1qc5D1s09A1jf3A1v8cD0u25A15d1D0020A1m2aA", "28b0A0h69D21a5D0l72A1l57D2a7cD1eb3D1054D2o80D1452A1cb7D1b96A1mf3A0v22D0931A260bD2ee9A2707A1xd3A2l90A", "0g93A2n87D0of6A1i04D0k3bD2j30A1769D1pd5A0s72A26ccD2p14A01b1A1j00D21a2D0322D0451A02e0A22c0D0549A2k36D", "0c60A0i58D1zb1A0h44D2o80A2i26D0n22A1eb6D1tbaD14caA2l36A2cacD055aD1q03D1902A2k96A2661D0y42D065aA00e7A", "1za3A0g16D1l9bD2l26A2pa3D0nd0A2j09D2m24D0k71D1u58A2edaA0798D2af1A1j30A0251A1rc7D0400D0wd6A0102D1x07A", "1370A2m67D0q90A0f92D09e2A0g5aD0o8cD2r11D10c1A00b6A0w69A0653D0810A07d4D1e31A0553A1p05D1m74D2h35A2619D", "1273A2858D130cD1fc6A0q53D2af6A0h1aD2750A2415D1gbbD1t34A0s13A2f11D1w75D143aA1v03D0zc2A15a6D165aA1ja0A", "0d80A0a68D0826D2840A0m22D0q24A2900D2r84D2ne2A0tb7A0b6bD2lb1A2k61A0w1bD0r07D1l19D2g00A0v70D0u6aA0z9aA", "0m63A125aD1316D2830A2768D084cD0bd2A0i00D2pa3D0nb1A2618D2bf3A1j82A0723D0scaA2gc7D0050A1bccD2900A15eaA", "0j82A1976D11a3A1249D0pe1A1ga3D1o22D0232A0z20A0048A1s1aD0sabD1d05D0327A0x50A0r17D2gc0A1n01D1m03A05a0D", "0ld0A136aD0b93A1a15D2q44A0o08D1i41D1d28A1c93D1r73A1607A2ob3A0379A265cD2e40A0zeaA24bcD1n0bD15d4D1m22D", "1i80A1z16D1715A0l50D0b59D1a4bD0d54D0k82D2g36A0318D20c2A144aA0ue0A1652A0802D1s10A0re4A2d00D2c69A062cD", "2n72A0g47D0a44A1293A1yb6A0dd3A0i0cD1cb3D1g14D11f0A2222A0xb1A0f0aD1tdbD2h07A1x62D1wb1D1d02D1e60A0174D", "0971A1k0aD2r79D2p57A1361D0q73D29d6A2a34A0t90A0y95D15d8D2kabD22f2A1eb7A0e03A2h04D1gf7A0x52A1v97D2d22D", "1i50A2552D1k06D09a1A0q34A2979D1c10D0jc4A23a7D1w54D1m15A0488A2ne3A1tccD0085D1s2bD0120A0y02D1u02A1x80A", "0j90A0c36D1363D1k45A0i3aD0e0cD2j70D1bc5A1868D0u28D06e3A04b0A15caA1ebcD2g61A1o02D0012A1n14D0530A140aA", "0g43A094cD1105D2je4A0j80A0t67D17b4A0k30D2a1aD1g05A1372D2323A1s9aD1nd7D2e2aA22d0A157aA1x28D1ud9D1630A", "0950A1z20D1h54D0c82A1g13D0n5aD1o22A1176D20f3A2ld3A0tb6A1506D0f06A2ga3A1na9D0ybbD1xb0A0x78D2e0bD0wdaA", "1293A1975D217aD0qb0A1f33D0930A0j10D1sf2A2h6cD20d3A2f10A1md8D1y17D0357A1473A1xf7A1la1D0sb3D260aD1n1aA", "0ha1A1177D0g19D1923A1704D13c3A0s44A2ne5A1s59A0v73D2801D1m50A1w46D264cD1e0bD0r06D1599A00a5D0480A0730A", "1ad0A0c45D1172A2027D2ia1A0g21A1z1aD0604D26a9A2g7cD2301A1qc0D0259A1x06D0s43A1tc7D0x92D2e78D1nf0A151aA", "0c60A1902D0m28D2j93A0a02A0l56D11d3A2f1aD1i20D0hf3A2p30A1pb8A07baD0626A2eb3D1054D0319A2o0cD1ua0A0r7bD", "0da3A0b6cD0j44D1371A0m56D0oe1A2a18D0h21A23a9D1ec2A0742A0f51D02c3D0147A1v90A2205D1n8aD2d04A0x6aA1md1D", "0mc3A1i49D0c40A0h04D1zf0A1260D1d97D0k24A2678A0432D2495D2g73A0b00A05d2D0y28D0ua0A1v6bD0w95A1l9cD0x80A", "0i93A1a28D0h72A0c34D2r9bD1d38A25c0A1tb0D0756A1032A1j2bD2o02D0w11A11f4A1vb9A2db2D1626A1476D1506D0u7cD", "1ib0A2j30D0a9bD0p95A2pa2D2id1A1g57D1k65A2gf8A2a1bD0yb8D2239D0833A0t03D0105D2703A0rf2A1n1aA1mdaA2lb6D", "2j72A0j02D2a58D0eb5A0a9bD2q30A11f3A1q55D1910D1v6aD0v96A15d4D2d02A29d2A02a3D0y6aA2k5cD1ea2A1b05D0080A", "19c4A1z67D2m6bD1360A1101D2821A0a85D1a00A2lf6A0341A1le1A05a9D0t93A1u93D1j19D1r79A1xc2D0x9aA0r2bD0007D", "0c91A2813D0d61D0m13A0o42A2018D1y98D1f65A0kd4A260cD2bf1A0y85D1jf8A2k0aD1cb6A0xd0A1rccD058bD1s70A1406D", "2861A0953D0i09D1904A0cf0A0b2bD0a91A2p27D0zc1A0k21A1v25D0502D0yd6D02c8D0x29A1ec7A2dd3A0021D22b3A10d0D", "2m33A1107D1984A1y75D1id0A2l69D0q03A20a0D0366A0024D1wb5A1ud8D1f82D267cD22caD013bD2of3A0z5aA0xa0A1580A", "1282A0b08D1i14D2ma1A111aD2jc0A2o37A2r1cD0f10A1mc7D1x66D2d51A0n00D0v32D0x06A1de7A22b0D2ge0A1jbbD0zcaA", "0da3A0h27D0c44D0ta6D2a51A0e20A0l5aD1gd8A1xc8D1nc2A2g71A1b89A2c00D1tc2D0x15D2e72D0yccD15d0A0267A1q37A", "0m33A0926D0q80A2m0aD0p05A1364A1aa3A1b52D1799D22abD0if1A1g03D2ia1D15c5A0wb0A2620A1n21D02c7D16d0A14d4D", "0d90A0c17D1340D2543A2a05D1a0aD2q84D2kf2A29d2A147aA0u63A0472D2r12A2c5cD0sd7D0wf7A06b6A0209A2g02D2ed9D", "0g93A2577D08d4A1855D1i51A0l21D2l31A0e0aD1f13D12f0A2h37A0ud0D1g07A2q8cD051cD22b0A0y99D0013A10d2D1r70A", "2892A0k89D2jb4A1hd4A0m13D1k87D1d50A0q01D1xd4D0a13A0u06D0x73A0e2cD0we2A0sbcD1018D2a56A2db2D1n7aA1u38A", "1993A0g24D0h36D1l79D2q70A2n51D1h9bD0p54A1n32A1se9A201aD1r39A2r15A1tb0A24b8A1vb8D1ud6A0xd6D1e12D0707D", "1974A0c1aD0m93A1k0cD2q54D1h9cD0ff7A0k50A1sc4A2550D00daA1u98D2ec6D1b26D1w26A1me4A1r39A0y33D1558A2i01D", "2870A0953D1359D0g21D0d30A0p55A1h76D0lf0A0307D0nc8A065cD1w07A1nd1D2d03D238bD0wa5A2900A0190A0751A143bD", "1i60A2a61D2r23D25b1A1y96D0d38D02f5A1t6bD0sd4A1m90A1e43A2910D0x56D0f22A0r06D2e83A2i47A2k06A0025D1n2bD", "1ac1A0e85D2m77D1o76A171cD1da9D2n73D0i23A0s4aA1n09D1x09A2i14D1h51A0y6aD0028D2r11D2be7A0ub9A1ee3A0730A", "1z50A1918D2m00D0c72A0d6aD0k34A1id1A0g52D1qa4D0200A1lb7D1jbcD0ff3A0x9aA0t17A0195A1634D031cD0sb0A1va0D", "1i80A0d57D0ib3A0p32D2k66A0j0bD2e5aA1652A0o20D1ua9D2gb3D1223A1o05A24b5D1r9cD1c08D0384D00d5A2be7A26e0A", "0b74A2804D1y53A0q13A0179D1l0bD0039A0c57D1ta9A1oe2A15c3D0xc5D0tc0A1880D1u80A1639D0772D2e06D0wb6A1v32A", "0990A1i41D0h18D2a16A2r35D1f83D2l67A1h99D1y96D1e37A2e40A0061A1sc8A021bD2ge8A1n06D1m22D0x4aA0ue1A26bbD", "1i91A0l47D12d3A0m2aD0b34D0c01D1y10A2r5cD2gcbD072aA0241A1mb6A26f8A1v7aA0s46A1406D2i60A00c3D1u0bD1028D", "0992A0m0bD0l12A1i49D2744D0ef5A1r07D1o76D0dd2A1n79A0f50A1gb2A1s03D0sb4D1250D143aA1m09D2e92D1bb9A1567A", "2592A0h36D1z68D0e44A0oe4A217aD1g52D2rb0A1250D2p0aD2027A0u64A2q24D16d4D1f04A0vb2D1xd6D107aA0422A0680A", "28d0A1i48D0g82A0p25D1932D1kf1A1yb4A2a2aD1x70A1nd6D0o20D0t27A1v2cD1eb0A2d07D2904A0623A1w54A2e8bD0ud4D", "0g90A2847D0919D0ee0A2r13A1ob4A1762D0a60D0v77A01baD2kd9A115cD0o05D07b0A2g03D0zd5D1e39A0x01A1l0bD0053A", "0i91A1937D2r39D1hb3A0h61A1y95D1vd5A1g25D0x82D0v59A2g42A0w23A1c2cD1tb3D13f0A1003D052aA2q01A2eb9D1b01D", "0l71A182aD1253D27c2A2r56A2801D1h0cD0t00A1o21A0qe1A0xd8D0156D2405D1s09A1wa7D04a5A1q51A1x91A07d1D1v38D", "1272A136aD0j06D2qc4A27a5D0h50A1o20A1c05A1z48D0w74D1yf2A0f72D1548A06eaA1vb1A1e02D1w00A2b50D1t14D0s09D", "0m61A0q52D2r2aD1184A1i08D2q66D25d4A1c04A1644D1l4cD26c0A20acD2m22A1t43A1qc0D1hf0A1w48A2202D02c9D0ua8A", "1ia1A194aD1h77D2844D1171D0y6aA15f0A2gd6A01d1A0t52A2r02D2n00A1037D04acD264cD1g00D2c35A0sd9D17f6A0730A", "0ca2A0l33D090bD2h70A2486D0k56A0b78D0340A2gf7A1k35A0721D0g02A0td0A2cb1D1wd5D1pd8A0y86A1u04D1m70D1b08D", "2841A0e0aD2j45D25c1A2o43D2015A1o81D2669A1ze0A03b7D1n47D1sc3D0485A1421D176cD2e08D1g20A100aA2ka9A0561A", "0m82A1y64D190bD0t26A1zc0A21a6D1i41A2ec3D0k60D1de6A2qa4A2611D1q14D2i67A2dc1D0p05A1mf4A05a2D0662D0we1A", "1i80A0l39D2q31D1o36A0kd3A0m16D136bD0t15A0fa3D2ke0A2d64D2rf3A1w31A2703D1ud1D24b8A2l0cD2610A1v60A1tb5D", "1ia1A0c47D2q43D282aD1k3cD12d0A2950A2p35D1v91D05d3D0rcaA1r41D15d0D0034A1428A2208D0v06A1n8aA2cf2A0u6aA", "0b43A2j2bD1y45D2r80A2852D1rd1A0n78A0h00D1k00A1z18D1n24D1ma1A0006D2eaaA1dacD0ub4D02d9A0rf2A1464A1ec9D", "1zb1A0b64D2fe4A1o52D1k60A0p16D0d21A1l8aD1j09D0102D0scaA2700A0y98D0g6cD0wd7D1q08A2c43A0x24D14d2A2269A", "1a40A0h27D0b92A2q8aD1705D0id1A2n84D0c02A1lb2D1u8aA1c64A0qf4A1bb9A00acD0z20D0n0bD0rf0A1042D1t2aA1v6cD", "1i61A0d49D0a5bD1o83A1a11D2o66D2n21A2g40A2md2A1bb2D0zc5D0718D0606D1ub2A14d8D0s45D23f6A0ya5A2kb8A0rc0A", "0ld1A0c56D2861A0p01D1183A0tabD1g20A1jb5A1rc2D1901A2j0bD0k39D1nf1A04f9A0723D2l07D06f5A0raaA15c4D0084D", "1i80A0i15D2j00D2q43A0m37D0ab6A2a81D1y03D1d2aD0222A2dc0A1g9cD0w28A03c3D1maaD2if2A1j67A0s08D0u3aA2p06A", "1i70A0b69D0g57D0d92A2f30D0m45D04c9A1k0bD0i22D2a26A1jd3A1619D2de9A0w5aA2c21A1r06D0zacD2l02A1qb0A26b0D", "0k35A1125D1755A2d5aD0t60A1803D0c58D0ra3A1x21A09c2A1j01D2q60D1wa4D29e3A2lb6D04cbD14faA0w03A269cD0s88A", "0971A1f74D0m42D0p42A2r76D0q4bD0j79D1le8A2edcD10a0A1t34D0v17D00b4A1816A1ed0A0x92A1n0cD1u1aD1x50A26b9A", "0c12A0h03D0t30A0d10D2762A120aD2i08D2ba0A0q67D1ma5D25e4A2j6cD0fa1D1n86A24b9D2l80A03b9A14d1A1t06D1j47A", "0ce2A1165D09c0A0890D12a3A0q27D0e44A1z22A0x04D1b7cD2g89A0012D1d67A2160A0a10D0304A1483A2e52D01c8D1n4aD", "2583A1k63D0m06D0kb0A2h42A0i09D1i21A0t0bD0u91A1s49A0ya0D1e04D1pd3A0r01D1d51D178bD0x68A1lc7A04b9D1maaA", "1983A0j0bD2h67A2174D0oa0A2f80D1f8aD1oc6A2m23A2403D2209D1ga2D1l06D2qe5A1631A0sa9A1001A1b45A26b8D1e21D", "0q62A1909D1a56D1y25A0a04A0bd4A2p64D125cD07baA2422D1l80A2c82D0u49A0042A2gc9D1650A0800D1bf8A069aD1c07D", "09a0A0d68D1972A0g10D0a22D01d6A250aD2n04A1d36D2jf2A1q59A02a3D0t24D0s8aA2k28A0y8cD1mc1A2ea5D1022A003cD", "0eb3A0d2aD1i91A1z27D2f37A0i02D2r5cD0g02A1k24D1xb9D1dd8A1550A1scbD1lf8A07b3D1020A2d57A27d1A04b1D0n40D", "0d73A0i03D2r17D2p93A296aD1h97D27f5A1c50A0b12A0x05D1sd4A2f51D1x57A2c31A04b4A0e0cD1wdaD2e1aD15b9A0y76D", "0cc0A2549D11a2A20a6D0f46A0e16D272bD2r70D0429A1mf6A1l73A0j04D2651A2n11A160cD1e32D1v88A0w82D1n0aD14e4A", "0g92A0936D2nb4A1gb4D1of3A0i0aD2k19A1130A0r24D2r9bD1360A0z83D1412D0v79A0y98D0n1cD1sd8A1e11A26d1A01c1D", "28b0A0l24D2n30A0e56D0c58D0802D1h92D0n88A1d6cD2ge5A1i01A2kbaD1x0cD0w6aA0690D1b6aD1056A07f0A1ed0A1550A", "1i41A0m16D0l02D13a4A2q22A179bD1h89D09d1A181cD2o00A1ed3D0r65A0y49D1lf0A1b81A0s1aA2dc7D0360A01a5D1508D", "2m91A2814D1i71A0p14A1y41A123bD2f99D0k91D0ad3A2702D0ff1A0s58D2d00A1497D1t09D003aA1e06D26c5D0720A1uc0A", "0d42A1714D2a2bD0t21A2o77A2309D1u68D2822D0ga1A1qa8D1w50A0f9aD0x50D1rc5A1h96D2ge9A11f0A2d08A15d1D16caA", "1963A256aD0le2A1z06D0h03A2mc2A0e90A2950D0a23A2l48D1f8cD1m54D0nb3D1023D1q3bD1bb6D0ra8A0v30A163aA0245A", "09e2A1i36D18a2A0a8cD0e60A2020D2m32A1kc1A2418D271aD16c3D1b03D22b9A1m52D0w03A1c84A1w1aA0r11A0o0cD0ua4D", "1ia0A0q36D0i49D2842A1a6bD1z40D0o03D0h02A1o92D0y2aD2nf0A1t07D06d5D1v2aA07c7A2e65A1x22A0wa4D1j83A15d9A", "1ib0A0q3aD1a60D0k54A1h86D29e3A03b4D2735A0254D1352D1w18D2g06D1m78A2d16A1xbbD0137D2295A0x04A0u4aA0s6aA", "0ce1A0944D0ia0A1950D1k56D0b28D2r52D1j37A2j0bD04c6A1u70A1z03A16d2D0x5aA15daD2e8aA1g8cD14baA0750A2g05D", "09b0A1i09D2r80D1836A1z62D1354A0nbaD2h16A23e6A1h74D1tf2A0396A055cD0r78A1r60A0u3bD1jb7D15caA1n56D10bcD", "2mb0A0i25D1c80D0l80A2o34A04a3D1158D2k63A1ad3A2dcbD1v19D2ed6D0068A1e4aD0319A1j0cD0y61D10f9A0wf4A1ma8A", "12a3A1326D2a99D0o41A2g9bD2hf6A2n80A0v61D1w22D0y22A1503D03a5D1sd4A1q01A1r83D1m66A1n64D0ub1A0760A1x58D", "2j62A0d24D1140A252aD2g89A0q00D2228A0j3cD2092A0a96D0hf0A16d5A0r82D0337D050bD1303A1tb6A0223A0ud3D2pa0D", "1ic0A0j66D2f99D2963A093bD1134A2m71D0f81A03c4D1e79A0w14D1g06D2ka0A0r1cD0418D1n22A0zf3A2612D05e8A1u59A", "0g22A0c28D0e83A2554A0t73D0h75D0nb8A1ae2A1b4cD1l03D1x91A1sabD070bD0s71A1g08A08b0A1405D1c31D2g40A2ba0D", "28c2A1i26D0c80A2503D1102A0d50D2725A19a4A0m1cD1db3D2ccaD08f6A0ze2A1045A1x31A0449A00abD1t49D1e11D0s05D", "0981A250bD0j61D1904A0e25D0i09D1g22A28d0A1659A1bb0A2d77D1td9D1jb6D1m44A22c4D1nb8D0360A0w02D1xb8A1437A", "28b0A0c58D23a4D2m84A2od7A0l21D1a1aD2he0A2f66A0i13A1418D2e8cD1690A1841A1x44D0ycbD1s70A2b0cD0x04D0u20A", "1i91A1a32D1l77D1o32A0g35D2n5aD087cD2r08D1s60A2kb0A1wc8A2e08A0nb3D2oe2A1m40A0w58A1513D1q11A1601D10d6D", "0m30A0d15D0p74A0h59D2501D08c6A2k27D1ja7A1l92A0u93D0360A0403D16cbD1rb1A0001A14eaA15c6D1e19D0229A1u1cD", "19e1A1i39D0j34A0i07D2l17A0982A0l5cD20a1D1c63D1b65D1rc0A04b7A0sd6D0714D1p12A0ufaA030aD2260A1j31D0w40A", "0cc2A2j7aD1i34D2n90A0f51A1g86D2530A1908D0ee0A2i15A2210D0399A0ya8D2d92D026cD0r73A0z67A1m70D1s32D10b0A", "1i41A0i25D0m81A2q49D0p81D1c25A0217D25d1A1qb3A0e0cD1p67A0x87D1l01D1ta0A03c7D1jf6A0y33D0w20A1473D060aA", "1z33A0b35D1a37D0q09D2q15A0fb0A1340D0nb4D0gf0A09d1A0h03D0v20A1n77A1x3cD1u00D0rbbD02a7A0u89A0150A1r6bD", "0ca1A1z37D0h65D1k34A023aD09e0A0saaD2pc3A1s0bD2619A1e87A0r91D0373D1u69A1wcaA1n89D1071A07c0D1451D0u56A", "2870A1150D0i68D1i46D0b3aD2q34D0902D1l48A23f1A1j12A2de8A0sd0A0c1cD04d5A1w20A0006D1694A0206A0rdbD1000D", "1160A0h03D2r36D1z33A181bD2m61D2i10A09e1A1pc0A1qbaD2q95A2lb6D1va0A1g19D2d8cD26b4A1x79D1td4D2e17A0zc8A", "1962A0o1aD0i67D1f44A2197A2jf4A2c42D13d2A0q5cD1ob3A0v84D2n23A0608D0y40A0p01A1u40D1521D0491A0203D1xd4D", "1164A0h07D171bD0935D0v44A0kb0A1p26A1n93D1350D20d2A2d87A1b89D1v1aA1ea8A1md7D2j01A1504D163aA1ud2D0u01D", "1280A1z27D0b51D0p13D1726A2431A1y65A0m4bD0s09D0oa3A2k06A19d3A01c4D1lf1A1vc6D0uc8D2947A14daD0r06D2c11A", "0b10A0m17D1z05D0930A0t67A1f33D2m5aD1eb9A104cD1p60A1581A1hd5A0881D16d1A0vc3D1uc8D14f3A1b99A0401D008cD", "0g50A2853D0l18D1134A1786A1900D211cD247aD2lb2A1pe3A1w20A1x91A0e00A1nd1A1s1aD018cD1q72A1036D0795D1td1D", "1i90A1373D1158D0h64A1201D2o10A0ne2A2r0cD08b5A0f2aD0a40A1pb0A0xd5D1j26A1bd7A1h06A16b1D1t04D0s33D0k66D", "2543A0c1bD1206D0f61A2828D1vaaA19b0A2f91D2k83D0191A1n51D2d23A0r1aA1506A2he0A00d3D0x7aA0ua5D2244D0703D", "1i80A1322D2f40D2669D282bD0t84D18d4A0xaaA1r76D1vd8D1x42A0448A2p08D1p17A07f7A2234D1eb7D0054A0ua4A0320A", "0g51A2q53D0oa0A2p86D2m49D2h01D1y90D1b88A1sc3A0t07D00a9A1923A0df0A1103A088bD1vd0A2c71A1ed8D1005D1t2bD", "2882A0b4cD0i52D2ma2A1k77D1f50A2pd6A2a04D1h5aD2j01A2c06D1qc1A1531D0ue0A0wc9D1e58A1pc4D1u38D1w38A1n30A", "1i80A1z19D1f72D0o16A0c06D1a4bD0g64D2nf2A0q50D2e35A0ud0A1bc4A2d03A0s1cD00b7D1vd9D1tbaA0103D1e50A0x22A", "1a70A2q63D0l36D0aa2A1f34A2850D1954A1434D0fd6A1l2cD2j0aD1p07D1642A1k11A1xe0A1tc9D2edbD1m02D0u0aA10c2A", "0961A2j25D2qa2A2f2bD2224A2l39D1588D0507D0xa2D0gc2A1c42D2e81A1qc9D0607A0of4A10a4D1sabD0u41A0047A0yb0A", "0ia3A0q39D2n64D0d47D1gc0A0g2cD1f71D052aA1r56A1m62A1p32D1e80A2bd7A0w77A1450A0a30A0sdbD2606D0610D1624D", "0m73A2m47D0905D2r05A0j0bD1hc2A1ga3A1pc2D2d08D1t34A23e0A2c53D2q70D0x61A1v79D0t11D0f57A1w11A0r27A01c8D", "0g71A0l57D084aD1k94A2332D2957A1qf5A19d4A2d31A1ndcD0711D2g2cD0a11A2e07D0wcaD1p50A2f07A1m05D06b4D2229A", "0i33A0j1bD1z83A1705D0l59D0pb5A0v08D0cd0A1gb3D00f3A0s23D2791D2k68A2d40A1v04A0n01D2eb1A29f7A05bcD1u42D", "0md2A0l43D0o9aD1170A0821D0g43A0b27D0e1bD2224A1p19A0350A1of5A1nb6D0020A0y49D1r92A1mb8A0xd8D1506D1e02D", "11f1A0954D0a99D0ta7A2n52A0f28D1230A1r00D1o80A2c10A2a9bD05c7A0081D0326D2g77A1db2A2ld1A1v6aD1012D0z60D", "1i61A1a02D0q1bD0t21A2387A0p89D0be2A2qa3A1h00A2p24D2417A07c7D1v08D2f47A1e40A10a5D0ya3D02c0A0za1D0337D", "0990A255aD0d58D1130D0b34D2r72D2q26D1826A0750A1v07D0jd0A1xcaA1t29D0n1cD0m01A0tacD0sfaA0x32A0u8aA2c44A", "0d72A0o2aD1a54A1i04D0918D2ja4A1322D2601A1b9cD2r76D0td2A1e3aA10d3D1u36A0xd7D1wf3A0650A2gf7A2kcaD2320D", "0m62A0b59D0d47D0891A2f94D1g32D2j2bD1j28A2r92D0w30A1y05D1700D1m14A01c2A1510A1sb6A1e0aD00d0A0u0cD1u08A", "09c1A0i52D1i15D2ma2A1o34A0j10A17e1A2f10D04caD0b74A2207D275cD105aA1qf9A1p80A0x67D0r54A1t80D2e12D1529D", "1ab0A2824D1973A2m7aD0940D0q54A1k0bD0hf3A1sa9A1c17D2a26A1m19D16b7D1e60A269cD2c93A2312D1t80A1nd0A15d5D", "0ca0A1160D0k72D0o49D1c82A2j06D0a05A1m48A0n53A100aD1v43D1r34A1d88A1h7cD0fd7A1ecaD0w2aA02a4D2la8D2ec2A", "0h42A1f34D0b02D0l02A0j29D1c81A18a6A257bD1ze2A1446D1m68A2r26A15d8D2777D2nc0A0060A16c6D2a10D2ka1D0ra1A", "1kc3A0c48D2q75A0d33D1726D2la8A1la1A02c5D1432A2n1bD1512D0r20A0nf2A1xcaD0461A1b25A2r9cD0041D1s39A1005D", "0l82A284bD1a26D2q84D0if0A0a46A1z22A2703D03c8A07a9D1qd2A16d7D1201A1v51A1e64A0s72D0r41D2eb3A2ha0D2l29D", "0971A0q73D0o1bD17a3A1lf2A2d76D2136A2i07D0442D0z16A2050A0mc2A1q9bD0yc8D0u39D2le8A2r00D1m9aA0sa7D2e00A", "0g70A1935D0q58D0e35A2b3cD2h91A2j21D1ld7A26abD01b2A2db2D24e2A1m27D0653D1e58A1xdaD1d20A10d0A1q09D0ufaA", "1354A0c04D1i3aD1h21A2704A2n80A1u7aA0md2A2pa6D0sb8D2a41D0126D1qc4D14b2D1g38A1n40A2jf0A061bD2698A0v09D", "09b2A0m26D2j91A285bD0l01D2133A2i10A19e3A0k63A2949D0sd8D1e53D0rd5D1n40A0w18D1b18A2eb2D2c59A1t0aD1md0A", "1736A132cD1906D2r82A2522D1887D0v30A08b5A0ud7A1q38D2n5aD1a04A0o20D0ke1A1ga0A0zd4D1u64D1x44A0s62A1ed1D", "2850A2m28D2502D0m44D1ld1A0p00A1320D1c25A2fb1A0sd5D06a6D1r76A12f3A0a9aD1xbaA22acD0xc8A0z07D0126D0r93A", "1184A0b0aD1z61A1i08D0l0cD18a6A1d84D22c3A1r15A0f52D1930A2e23D24aaD1qd9A2o00D02c5D1kf0A0xa6D0r90A1j00A", "0c72A0g12D1h44D2551A0ja2A2h6cD2308D2l22A1paaD0bc3A2gc3D2998D21f1A0510A2a04A0z6aD0728A0s30A06d1D0v46D", "0db1A2a9aD1155D2150A1y01D0t74A1fe6A1728D0l4cD2301A2n72D0x58A1o23A0709D0v19A1j23D22d0A2k97D1t0cD2d92A", "0q23A0i1aD1715D1364A1h94A2l97D2rc1A0b71D2o47A2k80A0w07D1ec3D2d42A0z6cD04c5D2g32D1jf5A1w07A0ud9D1ua0A", "0cd0A0l53D1293A2j1aD0tf0A1i48D0i0cD0161A1wb8A1d16A1o01D0475D0011A1e40A1pf8A1b47A2da0D1n13D0zc6D1x06D", "25d2A1k72D1178D0q74A091aD1f46A0ff4A2917A2o24D236cD0s07D2p91A1u33A150cD0yc0A1vc0D2604A1naaA0rb6D0u38D", "2a44A1937D1oa6A2i82A0p72D1j04D1d30A092cD0311A0f7aD2gc9A0ad2A05b5D2b63A1c19D1g30D1x24A1wa1A1td4D07d7D", "0ma2A196aD1167D0l13D2fc7A0je2A1f11A1o01D0265A1b50A1n48D1495D1j46A1p05D1d09D1679A2d28A06bcD07c2D1wd0A", "25c4A093bD1233A1k03D2o84D0c12A0866A1s19D1j93A06b2A1qb9D24d0A2da0D0w35D0541A1db7D0v99A1c60A2e61D16d2D", "0j60A0t47D0q35D1281A1379D0oe6A299cD0k10D0ub5A0881D1gd0A2510A06b3D00d4D1508D0352D0228A0734A1v47A1ef2A", "2542A2n34D1f94A2996D23d4A2b06D0242D212aD1a10A1ua2A1338D1td9D1n70A2j30D05b8A14e9A102aA1va2D120cD1m78A", "1981A0c27D2r49D2o51D2027A2465A0m05D26b4A1r59A0e2bD2k60A0179A21a4D0z23A2901A22d3A1n09D2g01D0523D0s63D", "1y65A1h47D1k5aD0bc4A27acD2r43A2n85D0u99A14e5A1a13D0m10A1r71A0051A1vf3A0x07D0710D10d3D2cc7D2dc9D15e1A", "1zb3A2n48D1i0cD2j04A0l13D0o50A0h40D0d4aD1756D1l21A1jb7D2c09D21e4A0y6aA0rdaA1v92A1p27A0sdcD16d5D2ec0A", "0992A0b17D1160A1a6aD2n60D1i21A2r92D0l42A29b5A2gb5D217cD000cD1td9A24e4A0s09D1s98D1ed0A1005D1g02A07f0A", "0l21A1z01D082bD2q84A1i00A0b53A2m79D2na5A2je3A1jb3D29c2A2c43D00abD1rf0A1t91A1u46D2e85D0240A0307D2lb0D", "2870A0b16D1k41A2o68D1g03D0n23A0v62D0q64D2je4A094cD1nd2A1wb6A1450D16a8A00d7D1q9aD0459A1xa3A2p2aD1039A", "0b91A0l44D0m22D2o42A1re1A1136D2198D2476A1n60A1de8A1e40D23abD1md6A00b0A14b0D1659D0xd2D2ec3A0259A2j0cD", "0qa4A2m56D1z54D12d0A2fa1D2b8cD0k56A2h19D1m19A0rcaA05f0A1b2cD1j50A2500D15d9D2i10A1x98D2of5A1p52D0184A", "1i81A0b2cD2j01D2ra6A1k3aD0i33D0tc0A0s68D1ea8D0763A03c5D1c33A1l00A1rf4A2ca1D0z15D1n41A1436D1xc8A04a0A", "0l52A0m17D0a26A0e03D1ka0A1o92D212bD2rf2A1n85A0gc2A0y77A2j40D16b9D1401A1sc6D0x09D299bD15eaA1r31A2659D", "25b0A0927D1y91A1jb5D1pa0D0s75D2p56A15f5A0ub3D0l09D1c35A0r73A0329A041cD0831D2f77A066cD2i04A1054D2e41A", "0m53A1y36D0h0cD0e05A0k2aD0d28D0j23D0y81A0g61D00e0A0xc1A1xa8A1005D0741A1na3A2la5D0621D2fd5A0v27A1mc7D", "0g83A2m7bD1i05D0j00A0oa1A0827D0f27A1889D0t40A2p1aD1qa1D2b22D1c1cD10c7A0ke3A2740D22c3D0xf1A2659A1xd1A", "1i81A1z46D2n4aD1kb1A0p63D0f41D136cD0n40A2g55A1c00D2ld5A1x49A2d10A2ed8D1mf6A2kb1D1q19D0z27A1pa9A0313D", "2n50A0926D2q25A240bD2i51D2pc4A0nb4D0q19D1u90A0de3A1k7bD0sbaA2034D1032A2ea6A1412D0z20A0607D0774A2kc9D", "0980A1z58D1225D0ae6A2852D2mb4A114cD0825A1c4aD1p50A16b4D1x27D2e80D2003D0l01A1ee0A2kf2A0y21A0xc0A1uc0D", "1aa4A0b27D2q4bD1z50A1i40D1y84D20c4A0e32A1179D0g52D1e55D01e9A0sc7D2e77A1p03D0wdbD1b11A0r4aA1ub2A0470A", "0cc2A1882D0t82A0b06D0h6bD0l11A1k31A1a49D02c6D26f4A0f51A1qe0A1y90D0u1aD1ub4D1w87D15a9A1va5A1se9A0108D", "0971A0c34D1i30A2mb1A0i53A250aD2pa7D2a61D2jf1A1s99D000aA1v20D0103D0800A0s17D1pc9A10cbD0756D05d3A0z93A", "0ld1A0g68D0e86D2861A1313D1i3aD1da2D2b36A0yaaA2n11D0n7cD1j08D1606A15c4D1p0bD0743A1e1aA1s21A2ea0A1086A", "0ia0A0m66D0tc1A0l09D2q83D2137A0d12A0a75A0x15D1tf6A276bD2c13D1081A0661D1uc1D0y57A0u90D0561A2da8D1bd8A", "0ca0A1i20D1h72D0b78D0k85A11f1A0ed4A2256D0h0aD1r37A0w28D0s6aA0t1cD0y94D1j70A2p30A1x53D2800A1522D142aA", "0962A2n47D2oa3A0o1bD0j81A1c71D1y03D2519D1q13A0v33A2ga5D2pd3A16d4D2d40A1zf0A2e40D1rc0D0420A0y01D0s99A", "0l71A1944D1ac0A0d06D1l6aD0k13A0e22D0744A1n09D1w36A1x9aA02c7D2256A10c2D29f6A06daD1h8cD2ga7A1420A2p10D", "1i60A1152D0j09D2ab1A0t05A0l44D0921A1h6bD2092A2be3A2k30D0r57D00a9A1wd6D1v03D0706D1sc9A2e1bD1m48A0s01A", "2871A0i41D1235D250aD29a0A2h32A0f07A1d28A1p77D1v49A1a73D0z50A0y16D1097A2me3A15c9D1w55A2e08D0k9bD0xd6D", "1a92A0q53D2mc0A2947D1235D1n34A1s04D0x13A0c2aD15b9A0f67A0p70D110cD01c8D0ke5A1v51A0s31D0w0aA06e0A00dbD", "2m52A2q26D1y96A0p08D218bD2n03A2r30A2o98D2d30D1354D0nb2A2e5aD1j72A0v0aD1652D05d4A1u12D1xdaA07e7A0s6aA", "0e50A1k23D1272A0l3bD0g20D0mc3A1826D1q90A2r78D0s59A0797A1lb4D2kf1A2909D2i04A1592D0vb6D1632A1maaA0yd2D", "1i60A0b0bD0d34D0hc4A0i09D0o00D0t97D2a80A1r56D1sb1A0v10A0142A0y03D0me2A0507A0raaD1v03A1nc9D0z07D1625A", "0972A0p68D2853D2575D1hd0A2g4cD1p51A086aD2249A0o01D0v11A1la0D2a31A0nf5A1e56D1n27D1t27A26b2A14baA239cD", "0ba3A0q34D0j46D1hc6A2849D1c60A0g60D089bD1701D1x82A03c0A0778A2m10A2cc3D0005D20f2A0w03D0u59A1n4bD1v40A", "2881A0d0aD0947D08d5A1826A0j12D1d45D1jb7A2p2cD0na3A0406D1s03A2g49A15d5D0710A1cf2A0xd2D1010D0r60A00daD", "2j53A2n35D1za0A0i21D0b77D25d0A0j0bD2l75A2b33D0ff6A22c3D1ta9D00b9A26abD1203A2937A0z06D1vdaA1ec0D0u20A", "2892A0c3aD1a72D0q53A0o18D08d2A2f16A2r75D1804D2nf1A1j21A0211D2b9cD147aA0187D050bD0z40A1v46D2d02A0rc0A", "1z83A1a39D0m57D2a74D0i32A2d69A2f03D1ba7A2e03A0308D1w08A27a0A22c2A1591D1t8cD1je5A002bD1nd9D0552A0v16D", "11a1A0d68D1k42D1750A2b10D1he4A1220A2p75A0r07D1g84D1dc6A2e28D0x80A1c46D0b03A1ma6D1544D2f0bD0z3aA065aA", "0l02A1i0aD0m63A1128D0g33D0956D2o31A2ad5A1zf0A2d88A1x81A0xd2D2l71D0038A2p2cD0s51A1c11D1e25D10d0A1ncbD", "0d72A0h7bD0bf3A1216D2736A0816A0902D0m14D1798D1ic0A0w69D2k90D14c2D00aaA1s00A2i00D1632A2e38D1x92A06e0A", "1a60A2558D0h05D2j32A0l0aD0k13D2p17A08c6A0ia1A1l82D2dbcD2b1cD0u9aA1bc1A2e41D1vc1D0t94D18e0A0v10A0seaA", "0c82A0h46D2n60A2q82D110bD0929D10a2A0nd1A1m40D0f24A0sc9A1df0A1b07D1h02D1ucbD1we9A1p58A0209A1q04D03a4D", "0m82A2j4bD0i63A1i48D0p82D19e4A27a5D0t15D0d13A1ba0A1y60D0u43A06e0A15caA2k0aD0za7A1v47A1403D2d17D00ccD", "0c62A0b49D1i04D0k40A0n13A0t62D29c6A2oa6D1546D2rf4A2540D1gabD0797A1l2bD2k89A1t22D14d4A1w84A1e20A0x06D", "0m80A0p80D1966D0cd2A2h9aD2804D0v34A1k19D0o10A1vd2D2100D0yb8D1679A1p64A05a9A0n48A2629A00a0A0wc4D1q72D", "0lc2A092aD2n54A20a3D19e3A2q83A0h23A27a3A1507D1pf0A2905A2114D1sc0D1qacD1m62A1x42A1j48D0785D1c46D26c9D", "1i70A0q06D093bD0p22D0bb3A1h15A2798D1954D1o20D1qd1A2448A1ee8A0n49D1022A2e35A01c1D2oa6D26f0A0w08D07f5A"];
var PLAYER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#004AAD">
<title>Financial Crossword and Word Search | The Excelist</title>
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
  <img class="logo" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAggAAABlCAMAAAAf1+v8AAAAkFBMVEX///////7+/////v7+/v/+/v79/v/9/f78/f77/P72+fzu8/nn7/fO4PC2zumPsttYsOZRreVQreVLqONjjMU7cbocXbMQVbIKTakETa4DTa4CTK4CS6wBTK4BS64BS60BS6wBSqwAS60ASq0ASqwER6QASasAR6wAR6oARagAQqgAQKgAPqcAP5sAO58ANJHbEbOdAAAb3UlEQVR42u1dCZuiOrPm4zLIjt0CSsMZj0dRNun//+9uVRIgAYJo9yw9Y+aZfmQRyvCS1PJWRVFuNlV5tmdTtCcUnk1RdEUxLct8IuGvh4HlurapqLr+7I2/tqm6onueA3+1Z2f83cOBu/bpZ8v1/Kem8LfiwPY3G991HADBerN5sZXnwPBX4sBdb15eAAAbbC/rjavowrTxbH8JDl4BB31bb3wOCE8Y/C16omqteRzAmLD2dLUfDUz32UnKX+FFcjavFAOvAILXteea7WBAYLBem0/l8Y83Fshb77XKwdpHE5Ie0HBUsDzQHUWV4dn+uLbqnq/tYnMsNg6oAA40GxyEAagM3hMIf3IzFNelZiKnGRK3oop7bc9/pXPGZv3EwR/cTMUPDIPpCTo2DUcCgw0RxJ/A2qvzHBL+ZBxcHH3FKY26YRp0fHAQBa+cISHODaun6vgnzQtevYUX3WTNoA9Xcz2LMyMoDF59R+2fvWY8e+8Pshc0Z5fmoct5kjHGEIRx7eFg0c8KmxffERGkuNazA/8cgyGo4315CQOftCAIo7isqzKpAsVSvE3rXFp7jsKFJA1NsYPcU4wntekPwYGbp8djcizruq5q/FPmxyR+S5IiMkBJeKXupbVnU7dSBwPFi6o6UEzliYQ/Q1OEAeF4PB6SOI7xf5wkyeGI7XAB95GObqS1jy5GYTRQvLDK4zI0ho/dfM4Wytd0K4dlcpxsce2TucHHOUFpYw6KhmMAwKBMEoKV1QAInvUcEr4oEN7GINjj5FDD3KDaDnMxsqkEhwYvLKskYVgxB/PC+ul9/JrGo9+kcbKns8HxsN8nMEEkF1AZDlFgEX8jNyfAI7b9FgagWlSh+NR11XldW0814Uuaj35ag34IAIB2vOQlqIzFFowIGnockFHcIKrLpJ1M9vFgbtDB3nxGpr7q5OD6YDECAKqqOMZRGARUK1B405DEn0wvPNT5W6dTvB3ryNV0gdmyEcksz/aVZgfCX/ewuY7dKn1m5z9mtHZVNaM6ifctDJKkin1L4DSqYGS8bJ6M16/qSzAFgqoBbmaNCzwQWoLjEz9jFXcweCvLwFU4HIDHWQcjY71ZP7v0yzkRuDgTaSshm4GCAF3O69fNGh60VyQtDIoq9KhHoXNN9VPDk/msfCWGojOj1ak6mw8cQmtHR7OjqFaUJ2RSKOrIN5RV/3XVVCwYIDQLIPO0H78YO42M9tMY0BkXwVu/bBgbAZ6vReISb/uqCkE54HVJDECFjU+iVE+r4WsNCIq19nVCRFEhtAz/KSeFPUMTMlzW601PSUEd0FS8Mj5XeeiZoklhKKYfF2UIZ8DcYKpPZfFL5TBASpMzccQiWU6Ex8znOLyuwaCwt/Uu8BRBOUCfsxfWx/iyhTOs58zw5WYG0OtefbQYLdOANHjbQRvSXxMMCHkubEhwMUQVOGgfqAIM3KAo3/bgZ8S5xntGnb7azLChSSyva9YIACYx0M4NJORgcJMCwsAJdtWeRh4C5Ula+nIDgvPac4+wvb6+zDSAh++pOBjoAxj42/pCw1b7PAL/0t36gTbbkEmNTZV8T711FemrcPOWmuQ7N2+5RKZ54RZ0y9Jb3LgCqggvC9sryXqaUicABlF96ZyNceX9oiHBWN37InxYzpXx2TLd3bRPKGqzGAiEl0JQIISfYEPTnGALoYfO5xxX2z7yYC6VxHLmmtWeYEm+aDFnlvQypsStbtgfuqUxc0urLTwzI5MtF442e65bbJ0VupKdZatg+M1eodMR7PXrgqEA2Um2IsSiicuR0uCb4xsXeqjDzoOwUr0RZUXi3PR2W3nbQc0Of0c/mEMSfrcfPNtBJLvC1CBlgGIj/ULQ3jKYueUK47ByoU14Sl4oO2ELrvlwRz8YEhXOCGe6ZRtB3QpNsXzpSSEY8nMXgB+3aocEb3NjJMChgPCUxWJKJAnOdCFA4cZpz2fKK6AvGD0DLlg0KAAQ6uNF1o41PhU44ViPn0pA9kOnG0pQVbnkClOz1UrxtnVx+5b64Ja639/SL6S3JCeocpkuIJMS4s8uZ4AQVdJuuRRgqAOYw7qU3SECIMi/DzKG3XuKSNi8SsYBUAoYCCAALcYXdZYKCakQekdzg+Eg8pTu2pphReGiiAMAoYr3shbTpxLvx1QoQrbcUzodnCG7xls5BoKhunEOZJyZW1Yx+TAaEbhbpnEquULl01PfJDIlBQKhjPdJPgeEIpF1S4Iem5UV1rIfAcRjAMJhL+/YqgcC3IzkMTGTobUd0ZpE5wJjpeiCOkJQAKmQkOrSepwpP6WowL/QO5nwKW0XVd0ZAIHxXYZAOEqAQPZrTnxIuC/dBMJKCUkUdRZ7x/0lcoV7wisYAeMbb2nYJOhykAIBoJbuZTJRIFQJmFkLgTDoFgIEIqTkFmMgDDuWBwKto+f5futHWPs+YSTobRasqozGAqtNhdysVYxGfofuiC9kODD4V6dMk0UhB5waznnbLkTcfvu0BAisRy75VDvXIyCA5Ux42ufJL3S3PP5TbnkkIA7g4dFbetWb9JanmzJVi4BQ9d+mj7HbPpcABJUOx5O3oFMDv4NegesWHghdngK4FaGZfCa0rk5UUDBdj0uFdCDWCC8G0JS2EILqhwPwLnj5YX9ZpC3CuVtOp6LqRq8Tbf0FQKDjkkwtGgEB8Eu6MJ5Ww7YBpPulFzjjreCQgDhAmu8+hYmdPWfZFW7K5C4AAq8Hkgl4LyqL0Pd7ceecsjjq2EB8OhhpFEgoExDQ6DO2CAo2fD4szA1VXMXode5/z0qD8eCQXOKFidOm3TckvsDYzO2xzGVASCrfnm7mRLInPARI5JJ8AVVev8KR/a0fEzocUEmYTLJbovoKMpWe7AT9BhCwv/vTYUpK9pfY5a6wgrBPvt/nW0f2I2D+6psHoEnKUDxhnI+k0jblsjBMnTqk/fXA+UyjkU2KNCWO4mQqZlCl36mX8V7vBu3fYKShLQLCHVm/FAiz3G4RCQIOjF4m6fcJEHAKkLlxbgKB/60UCI7ANGVAWBbZcREIoBdMUVb1myVYKQjARHDh83pobNJoJMLAEC7lhnWyB+fS4rhD5/Q0NQYE+NR5a5cDgfvWrIu5A4LkCyqFH0MC0RiJfhB340Enk+yWHRBkJywAQnfyiszACAQYm/tLMCDYcPyWi9nUGBCEC7QZzzNmflcgAS2EcNvw2bBc6T0ab17xMNBNf0c08rcHvM1mNyKYEyPCoE9N7UcBQVNaJHzvkAA46OcF6Sg1HhE+AATunW2BwL28c0CYqojDRoTx22+FDpBWV9oYASYdB5SV4wXhtqirYx7Cw3Y2Q4fTGs0C3qGu4+vbHFCfTsrI0pRPBYJkHvkhU8MQCSIO7gDCZ0wN80CwpuZzdTkQlCjymBLQVcjQhQIJUVzVVZ5gFtQBHrnJzw1gOviuOTYrUCF/ezj8NAuEwBbVIsceKYuTepMjVRZDyResERI8fl64AwilRKZFyuJCIDjjWyjKQDubAYIKLs4i9IeFLgg5CQokJICB4ogg4LNhe88jjUVqQsIUaAcQ6bDQ5/IgM2EGCFOmWsxEe8B8rOTmYx9iaPWEfy4Feo/+6x/8QiB8wHxcAASp+RiFvioiYQYImPsKb/yZ5DWxAhlBiAlPkPBWYYGEmCXHswxHs41WIjEB8aPyZiZ+dv2N16pwVWgZ2ucC4Tzyl59FICyONbRAOEpjDWY/JhywsxMMqaT9c18MhLlYw8eAgJMLdSiNWl7WoS1oCvNAgETW+JiT2hi0VVAi47xHCPQYoJmxx9ghRHUyJdAkeX0wKQAMNmhQquBzi6vooeJrs0AYu3MPIhAWu5g7IEhdzGZ/77wNq6WFz+9fBoSHXcy3gWDKXcxJXIfaahkQ6BwFP4/UxmAtSfZ7aaUEUk6JTQn8YKC2MECDEkYKZ5vWqIgqfxgQEgSC+vsAQdVlQSfSLZ6YbCAFgsGAsKQBwujcwOgp2iAKBTWa29QHtLTCBsLRq0cq6PyGU0NNpoZ9NzWov83UgCETCENPRLqJrh4uBELbvQtAkFxAcwyZm3BATFDR09DX4yTORt9/tKD/b6ss5r2yqP4myiLZb/pT3BcyfEUa9ybO6QiaDSbR4QYG4j3oENU29D1b6zIhhYiVw8EAI5Kkejv1TtjKb2E+PhJrEHDwVqH52LkR1PvMR/sHmY/tmozja7vxmYahFwEBOYsR5KQkE1g4kKIp37FoSg4FM6ZZqyiE1dVo7pyN4HAgZTg13fHu1hPudCgFP96htO8dSjGHhN/AocTivBOmmXMfEOApOUFcl8RQ7BuqjMdL0RVNoXRFU7QF6dWEGs3MwbBuC7OCGfllXczqCAfWAAm/gYtZRmc3tHuBgO8rlEqJ0W9QFkhWKKBmClqRR3BJdEVThiCgxRTI2k9Dnhu4mTh1O75/WbAbI8LPCjppPzPoJBd6PugkS1t4AAi0lLKDnsQwIi0k3iXgKLFlPMwhCMAfTQYfbYIMTxMpNZYi7z3iWvwgEH5IGDrqw9DVDwlDK4+FoeXtfiDg696+5shQ0vjX3hx5BnUakIRRBEp4K5ZIhsclAts5A5kpl0+PNSwgptypLEpiDS0x5TuHgwESemKK5AqLYw2e5ARDUAMniCmQViJRRN0HgEAyfrhgE4k9GqtxehkMBUw7DNO6qD2Vr9bdwUBjT8gIyjI0NeVnAuHzqGo7pKrFl38EghKHhLS4RVXDZIxF5uPcCeaIqnYQqWq2LGvicI/5SHlJYk6fxAOktfwUCEgWoF3GyDkxubmBwoDlQUHAGpgpj+W+PQqElig6xeM8TpJX48OBp3JOk1eTBeTVyy3y6kVGXg1m2K35EW7MkVcvQ/JqAYOyvS0m6bf3OZTuLJ+N/JRdVed7tDeRDaG0iVJYvL+HAWbF+lvgMYb6SvlZQNCc7W9IZ09v0NndEt04k8fTwxsCYZbOjkA4T2c13OViJjlv1syUoXY0VgdJSlC3/wJOxjYaSVdyWLfF+7UeBm5YXeJD7CqPAWGcWGIuSnBJ3n5ygotXp9IrVCzpZi7BhYgvucAYCOMElxkgkKCTPgg6wblQQn3qgcPqLFgHiazfJCR+c/VzkLRKQJC31AQWg6LcNYSB1bmdIc0BXBOH6u07eWcedDGPstvML5rypsynvJkrK6ilJ7CpYSbljUwN0wdpGFoXgVDQNDd9cl5YrxnLiFVP4pjsuo0UFRBHhQmfBwEZEfIIbAoH1gftk2MRBhbkyMPKD3EdLM+FnkoyHQLhT0yCpSsdRAuVxakkWKmyCMQUfURMIXJNA4HkPsLDFLK/dQvXicf6ORvKL+BrbHYxCKKB6RZXvB+DkACDPGbspAfz9i2Rcj+zU9y/EtIAbpiPXVq8PNaw4JbGzC27tPg5mXAlRekJxlQUwV5kPk5Q1brkEVnNFJLzjKu+ghsJ/vmY/fbCMiAhcgD8Ag39E1w8Inl7O1d1HHrojeqDUJj3EFYF5MiTqVX/6QU3DeMLFsow9N+jfgYpp9UWzulSYF+H5bM64gIMBd/zqopD3+VtDoDDSoP4XIHFupPzx3Aw5RWWlc5Rf1zpHOVzbvljC9/c9Yvn+kJTb9XKIFltxCJmvIQiCkhFvm8aT0kgKwaiSXGIS5gfV88CvMrXK7U4D4Q1jF7uIabkFOQlEL3A1EVKAtTmNdHChnRYqJliPnHwBZEwXzWFrACsR01VdrwEo0OBxrLkX1vyclKlQFK7Fwcr49l+VRtYDvNzA9gNIYtJa30kiqBAJ/nRLBu2gnLtLlGmHfP5iilfcfmWUbHdl7Z8yhoW6lJbTZQLR7LcWJYfzWrzkqr9gAPPvYuIQBcMebZf0b6JbCMsxP8imA7EosTaKQQF2ooDAVOZHWSpbXrjAlQJFUwyHZb+uqsUs4YZV+Wz/YpWR6a4Lhutxd69ma4LhQL1qbAUIILQ1C1cx2PDMRXpIk5oFrsv9y3oBEAoeKrcs/20FufRMHtV1+eCTh0IiG7hWG0V5z4T0nchor2Cq1jevQt7DdYfFdJtwEnJtT1ap3G/vBz5ODif20ZW7p7//uj8dJbCLX6xi7dJBW2PH4Y3IoUoZwVJlgoSk+/1IiRjQW8Kzv2EIhopc7raRRtIG7hSNFYtAUyEcOcLS8hvaBSazjHAY/T1+2oxi0BIi6Zv1X/nut+qz/vTGQiVJ1YVqq7L/05pyZ0vbtcnPIk73BRwvBK25d2fFvyt8cb1WTzOC8oLRj6euONU8EYqKG7P4CAX+uBUdYKcQKbTaS8Kerol+A0gKDL2QF8xA0AQRJcaAls9KaVNiwYyAlkY9HUDy/uoj69IfKijoG9hueO2gqzIYTss0N+9L7Z4PB2cD7l2/VaR40nS4wGwbKRjwr+V8NUihz8516H/jgWlgh2ojIJgVPCBIAPBpYKIfbAr4AfsiCDnM8p0KAVB88OE4OfzYiCsXMJI7D3DMECsuLXekOAKIKjy/+L4wgiLhItA1w7XkZViog0xjHrdBwR4TnxUxGu2PDzdXR39D2s20TMhQtg0Af9LcJuzjL2sEUsGBXBc3JaleqVlxPNE3WvmKE6WdyGXsaCW4lLBygi3m9ASBRcE8Zs6sIRtmSB7LOvGhbx2DVDrs+JfQNz5ijLVoqDD7aHgN4AAsfXAbScBXOiNuzUpl0AYCceYLPzZklIwLdomUWiaBYumpKfcvYYPD4TzVWD5e+87x+RLeL5HjtkCIbJM/30nRNP8d756CJ7PgMDGNPi+vhAIjbDYlXu9uqbLA2FCUO+anggQbNNvMq7EJBG8XUqTCbpz+IFTDoS4EYLv9u7dMy1YwvlwiiHBFGQaCnpD8JsjAthw6DSy+qAlshFYxQyo9wsqR9JVYCeExbXHrx0OMADKmqvo6gcWqz8UO0dzuRHzCv3VbVsr/x2C8Ky/mwjQ+x6ZmsdNBu/h/9R229dXwTsdJl2o+EWmAgAGf35Udh3E88EoInWHFwQevHst2tMPRTYW1LueTxShiEi7P26C4GR8Bz+Lwc6HskIePzUc+iQzQRBAJPBXuFnmGpBS6CngABF2HQs6J/hNIGiQYQ1uZFgNGDIb4D/wJeILSXyhFTP2Xf11SIasMXNFp2nRGItWLZIMDUlOj6S+DoAAb1fXrldue4f9OwIC7uTOj1bddogjQEY+eorDjocq7OzP7ybPEyWBdps59h93YjYGwlhQCoQrkYkTPIMH9541+BHe7h0TVBS8Vz9EQcjQZF/7M7PsnSKB4uA9u7Y/jhNULvgCq0GxoSbed7I8NDRIfDoTA6dbRJ5kxP4HGbE5hB8tnADAtCC+akpvgWnBfCgFWgAC9u911zUKhAwb7brxiICdzFoKO7/hQyBfJUBIU/wq9NXuSo6HSnscW5afWhzQHemZA4Kzy/ozJ4DgDgUdAoEev1IZURAEQnRFSfEkrxdkJxPkmAKKrai/U1EgEgysfG8gDsiPy7qWEkHlgi+xGqBK5qUiz540bng6kBoqF1hD/gIgaIsu6QZNkyI5T68kyUlXPgEI3VIXruM3pD+z8/mczgAhPbMGO7l1LLCj0tP5TIEAFzkhEHS7v37QtDcuPbIL3oUeCNyaG97E1DAhaE51BAIEuz9OZARBUgoEEJfMHxYvSNwOAD5scpIhELjlN1yKBKyVbFiIg4ICoe2BczEv+AIgoLLvhnmdfydQgPrzaZcSC1xIlhFLKVqmpqODEbxHwfZCTIi1+2hFhBEQFFEHa1+0ZgYIp24cjURu63tKHioCAfuCAGFKWUQlld9BgKCIOtcICCNB31M4Hl93liZqsUzGEwUC6roECFNWA84E/I4TAsHgrYbiDEiA9CLjmwsDf06B0Al2S/AlQCDkUxczWNqUWMyJBXdEmXIZseBUWLH0R2CLlvWxRK0WAGIZyucAwXa75j8CBKf9tjENBKe/ftCkbEC++mRH2O4gIwInyBQQREFt0OmawyEpM89AYNj9cQkQ7LEgOCKIkpERoT/Rg98Bl4HBWNdW/jU7TAFhRvBFQKAVVC0uJRZzYjH0ZLdryCPzSGvTH4GrDV7aBt1LMBpZ6icBweNUMDr17tBZmvVAYNstEOg2aVRH4JTFMRDg+LW7fquUwYh65XcMlEUQBLezrLvRUNDsStytTdEAZRrox+9DLXcCCD73/WIoSLsDgWDvuBvlgBVUD0LgQ/pNzua9zqV8Q/BkGRB6Biit2q/3XEjTMPp0lyCMIdsFLlvWW1wUFiBofSAMLgNCazUQZ2lvNbDt3mroPbVXAoQMfn4mAYImWg2tVzinulbBdgythoYq473ndigoVQQBpJAaBWr3OxUcn0N2jcxbQOjNl1NeCIJQIPRWQ1PkxLEAPyI0EXnUaugFy24IfloIBFqHdSWkxJKKrFqXE4POJUx//F7WlxBVRNubrqjyGBB0zjwPGhhh223fMhAI37ptNM8j4xtvzjchAQLMaulVMiKI5nvr2QU1C422tvsRCCtHMN/FbXDY8eZ6UKJZB8wtF3rCjQCK1NzB+ZVquWMgCIJXEkEQCIblcy7m1mwEpGNufgOC2TOCDreFSWIWCCy3YWJNBXAwgaMA0m9giAEfwyUkzkgX5g5dUT8FCOSZaYIOZhuC8serQqQ/HNGzGJoGdvoJDQTDIDMtXtSgQDiUO0vqWTxxLwt5Zgavc4k6G+hgAucCvJ05PBkyhXq796zIdo6Byg0KEgGCGwYEWOgKZRoqm74oyIkXRMixARczeBbhd6PxEKJncSBodkPwJr0HCCqUPwLNwDJ006TrRfuUuEIpzTlhseIjMeH1Ahgo2ueMCCcwEh1RGecFBUPyGjrybQQCdipxQRN1APsXNEEPte0D+RjYy1zMZIznH/zsNgABZpd33OfjPE4Q5zUp9TQSmfAjPCSFAAEEEQWXCnLIMr7Uhr1DZRBVCDQewNcBs+c9grrX9HTPiEAXbnqhyzy9sHQXSH0iizjtGIsVUUCWjdc/SJXjYg3ZNQu5NtiCqfi6E7ffue0wwqNRdqBOSvhIPLdnvAjxHZ3wYfHnl7Kicqi0iYKMtgXRsvMJkQDnoE13OhUZ3dkJgjrA4Qo3J4jEH7pbJkgu3jjDrQxVyTO9x0CwLJsXPDvfBwSVJsIP+GvgRIZCKg4rlRCSBAdt9WHOZA8EeFKcO/X9WvCbV4jm8sevOAUPz28aqvmfzllzpToY9CVQD85T1z+fJP0PSht/YlMIkoy2yT3x4oBN1PNO56IXpGiuTc4EuTZUDRwKkssoA/i8r/yNM+RR4DXIPUB5zDJBsHxW0Ea40ZIRgeUq2UhfoyW7vTZHUgdeAkPBZyx+LFLV0rT3u+7S4ZZwfLjNzk/T7kJTH8Xz5TQu4cyUtMH2+EKwL20//hhBhj9xUrDZ7XmqmoSSMhjz/88i2bGgsHuuRvIRtE9hUYvk1apv4lY1PD48nZ7PXWjqYzm6oKwNb13J79x/58bdP0OQ/vTpLri5LSWvzoOhbRaojaA3OrbGPA7aZ9Hpg/DZflELPpSAYpjGM6ftb26QCKzfyUxdet1n+0VNUf4f8bEzfLKTlQwAAAAASUVORK5CYII=" alt="The Excelist - Educate, Elevate, Excel">
  <div class="who" id="who" hidden></div>
</div></header>

<main class="wrap">

  <!-- 1. ARN login -->
  <section class="card" id="s-login">
    <p class="kicker">For Mutual Fund Distributors</p>
    <h1>Financial Crossword and Word Search</h1>
    <p class="muted">Two games on mutual fund distribution: a crossword with 10 Across and 10 Down clues, and a word search with 15 hidden words. You get a brand-new puzzle every time you play.</p>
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

<footer>Organised by The Excelist Learning Solutions Pvt. Ltd.<br>Distributor details are read from the public AMFI ARN search. This game is for learning and engagement only.</footer>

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
    ? (all ? 'I found all ' + s.total + ' hidden words in the Financial Word Search' : 'I found ' + s.correct + ' of ' + s.total + ' hidden words in the Financial Word Search')
    : (all ? 'I solved all ' + s.total + ' words of the Financial Crossword' : 'I solved ' + s.correct + ' of ' + s.total + ' words of the Financial Crossword');
  return did + ' by The Excelist in ' + mmss(s.timeSec) + '. Mutual fund distributors, can you beat my ' + (all ? 'time' : 'score') + '?\\nPlay here: ' + shareUrl() + '\\n#MutualFunds #MFD #TheExcelist';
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
  x.fillStyle = '#004AAD'; font(46, true); x.fillText(s.ws ? 'FINANCIAL WORD SEARCH' : 'FINANCIAL CROSSWORD', 540, 348);
  if(all){
    x.fillStyle = '#FFD452'; x.fillRect(300, 380, 480, 64);
    x.fillStyle = '#0B1F3A'; font(34, true); x.fillText(s.ws ? 'ALL WORDS FOUND' : 'ALL WORDS SOLVED', 540, 424);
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
  var file = new File([shareBlob], 'financial-game-result.png', {type:'image/png'});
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
  var a = document.createElement('a'); a.href = URL.createObjectURL(shareBlob); a.download = 'financial-game-result.png';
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
<title>Admin | Financial Crossword and Word Search | The Excelist</title>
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
  <div><b>Financial Games - Admin</b> <button class="btn ghost" id="b-logout" hidden style="margin-left:10px;padding:6px 12px">Log out</button></div>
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
    a.download = 'financial-' + (tab !== 'players' && $('game').value ? $('game').value + '-' : 'games-') + tab + ($('period').value === 'day' ? '-' + $('date').value : '-all') + '.csv';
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
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (FinancialCrossword; The Excelist)" }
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
    "content-disposition": `attachment; filename="financial-crossword-${name}.csv"`,
    "cache-control": "no-store"
  } });
}
export {
  worker_default as default
};
