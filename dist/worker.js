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
var POOL = ["0922A0q24D0ma3A1i47D0l5aD0n80A10c5A2b43A1u7aA0r0cD1419D1de6A1pacD2q50D1n2bD22c0A0267A1e06D1m62A1w5cD", "1260A1108D1z82A0q7aD0k22D0fa6A2he6A0435D0t30D2r83D1qc0A2fa0D1622A0x30A1m06A0ucaA1b48A2o0aD00bcD0z04D", "0h11A1309D0i70A2554D1oc2A1k30D1a77D1y32D09f1A2l06D0v58A2o1bD0589A0fa6A1edaD0004D2k30A1n29A14b2D1650A", "0992A2q6cD1h96D28d0A0k42D25f0A2o44D0838D0347A2h0aD1642A2j7aD1ub3D1xb1D24b3A2070A0m10D1p07A0a10A0766A", "0c71A1z03D0e27D1315D0h1aD1i01D2lb0A0129A0a0cD1rb4D2cc4A145aA15e4A1jd0A1s90A0399A06a6D2499D2k8cD1tb8A", "0c51A0l31D0m13D1770A0b49D2rc6A2f0bD22c0A1s97A1vcbD0a22A1518D1rc7D1pa3A0u15D1j78A2hf4A0w47D0z3aA0f7cD", "0d13A1204D1940A2b1cD0j84A0l59D2442D1af3A2067A0m40D2ca9A0787D1bd8A1td0A14d5D0w36D1x3aA10d4A00d1D1s18D", "25e2A0m59D1374A0c24D1120A0l3bD2i43A1i01D2996D1701A0r80A0z60A1td2D0s3aA0127D1ed0A1jc8A101cD2k0aD07c0D", "2842A0925D0i12D1za2A2369D0d21A2fa3D0xd2A2k4cD0374A04abD1n70A0789A14daA1p70D1004D05f2A0va7D1s18D0yd6A", "1i81A0l51D1268D2pd6A2qf3A2j4cD2485D280aD0n63D0u66A01c0A1q29A2006A0306D0547D0233A2k60A1614D22a3A07d4D", "2881A0q05D0j0aD1161D2i47A1233D2o00A0b27D1o1cD27a5A24e0A1r30A2pc3A0z21D1eaaD2k69A04c7D1xcaA1s08A219cD", "1z61A2504D2324A0h31D1l3aD0g58D09e0A2ba6A21c7A0vb3D0p02A1qc2A1640A2e83A0726D0s7aA1v7cD1mabD2lb5D1002D", "0c91A1i03D2p85D0t43A0p88D1100A2m60A2h8bD2491D0920A2n00D13f0A0xcaA2cb5A1ed1A0u45D0n2aD144aA200cD00d2D", "0l70A1132D0q05D1h14A2h20D1y67D21b0A2839D1jc7A2e34A1896A0i0cD0nbbD08f5A1x47A1s90A26b1D15e0A0ud5D1u07D", "25a0A0942D2817D0j14A0b0aD1be1A2d42A1o84A2e5aA1c64D00a0D0w3cD077aA1m66A2f7cD0r35D2kb9A1rc4D2oaaD0ve7A", "0i10A2515D0l52A0c49D0ec4A191bD2m77D2o32D0g10D2kcbD0009D1b70A2pe2A1s35A1vfaA1587A0r3aA1ed3D01a0A1qa1D", "1zd1A0b52D1i2aD0p45A0m68D0jf0A08b0A0c21A0103D2q02A1s46D0v85D1v21D1425D064cD1r61A0x81A00a0D0287A0ucaA", "0c30A1103D0g26D0la2A29a2D0q7aD0h7cD27f1A2nd0A2156A0860A1t12A1m21D1n18D0x86A02b0D0050D0ye8A2617A2g88D", "0c61A1909D2a15D1h20A0d41D0hd1A0x13D2ob0A1o87D2h5bD1b95A2438A2la9D040bD2k53D0w9aA0607A1v95D1m44A2g80A", "0931A0d38D0l0bD1a90A0a74D0q14A0h66D0rd2A0358A1g62D2re6A1i40D2dcbD1m7aA1wd3D00aaA0z12D1t35D0260A1ef3A", "1180A2f87D1hb4A0p31D093aD0865A0l03D2l13A0k05D1da5D1v45A03d2A0wd2D1xcaA22bcD0v49A02f0A1e47D1c1cD0x01A", "0d73A0q0aD2q08D1a73D1yf3A1f52A2lb2A1c22D1qd1A2o90A04c9D0i20D1hd6A1g16D2p2cD0x34D2gcbD1426A1w08A0w14A", "0ld0A0c43D0i62A1z29D0k0bD0j71D2443A18b6A0283A1q9cD0wc5D1l04D2a06A0z23A2697A0sd8D0139A03f8A1445D1u27D", "1i90A0925D0d71A0lc2A1154A0j0cD0i01D0f0aD1804A16b9D1790D22bbD2g24A1wc4D0410A0y58D2df0A1538A1t50A1rb7D", "0ca0A0p54D0l56D0909D0f04A2pf6A26a1D2956A1p38A0zc0A0s80D2476A0n60A1052D1xe4A17d6A2lacD2k30D0105D0yd9D", "2590A1f90D1917D1a42A0k66A0j6bD23e6A1gb8D0n0aD0zcaA2n82D02b6A2l15D1164D180cD07d2A0s0aA1x33D2013A0y73A", "0m82A1z0aD2843D0lc2A1340A2r11D0c06D2i25A01b9D1xe9A0r05A0x88D0548D2g10A1racD24b5D0vf5A1ub7D0s6aA1sa0A", "2581A0m04D2822A1171D1262A294bD27b1A1o08D2db3D2i40A1x06D1789D0td5A0rb8A0n00D0wd5D010aD1t47A15f0A0ye3A", "0h84A0p68D090bD2b84D0tc7A2kc1A1104A2n82D2a36D1f30A0231D1be0A2c61A0y24D2dcbD2427A07a0A0s07D1m80A2202D", "1i51A0m26D0c90A0d28D212bD0t71A0v23D1793D1gd1A0s51D0722A27f1A1574D0rb8A1qb3A1402D0p00A03b9D01e7A1v90D", "1od5A0fa9D12f1A2a91D0hb1A1a43D2r73A1k07D16d6D1f26A001cD0g4bD1442A0y55A0e00A1m29D0r6aA1v55D1000D2420A", "1z50A1o54D21a2A1i29D0q30D0k86A1j35A0f3bD0md0A2a8cD1vd6D27f1A1s07D2l32D0d01A0wb8A0x04D0ueaA0286D1b69A", "0961A0g27D13a0A0e05D0f51D2820A2d69D1p03A2oa5D1ad3A0r2aD0s4aA1bc8D0w89A1g80A1qc3D2kbbD102cD0445A01f0A", "0bc4A0d38D0o7aD2840A2900D1204D094cD2m70A2412D22c6D1l16D0xf4A2a71D1594A01a0A1e8aA0y12A1nd0A0ub4D14e6A", "0cc0A1z56D1a63A090bD0t07A1213D0k98D1f36A1he2A1bc0D2621A1e27D0543A1911D0789A1na2A0v95A1558D16c4D06baD", "28b0A1974D0i71A2b91D0m48D0g53A0b0cD1pf4A0t05D0s03A14d6D1u98A2209A0551D0239A0x33D2d30A1s10D00d6A1012D", "2840A0h4aD0a05D1323A0g10D0p05A0oa4A1968D04e8A2f84D1m86D0932D03b1A1b88A29c7A2k9cD0rd0A2e64A1ud1D0029D", "1i81A0c27D0j31D0p65A1y23A1la0A0u8bD0z09D1j46A2q89D0761A0114D0083D1065D22f9A233cD0xdcD15e7A2fc2A0609A", "0l80A2801D1k77D2nc3A1y50A1839D0e35D08e5A0t34A1l58A1uaaD1q2bD0ra1A2210A1b07D175cD0w07A162aA0z0cD0u03D", "0cb2A2b7bD1954D1y63A1c80A0959D2521D0w67D0rf7A0p30A0v05D0m13A230bD0z4aA1hd4A1wb2D0x19D1596D1vd0A0u94A", "0j91A1h88D2946D1941A1j29D0n68A2001D0bd3A1324A1l4bD1v8aA1o70A1801A2nb4A2f91D06e0A150aD2edbD14baD01b6D", "0i21A0b17D0d93A087bD1l45A1i43D13f1A02a0A1q91D1kc5A0102D1404D0xd2A1075D1e62A1tb7D0f01A0sb9D1n1aD1c66A", "1z81A0q79D0ce1A0b02D0mc1A1k42A0d11A1360A21a7A06dbD02b3D0x08D1r37D0w8cD14a1D1ea0A10a7D0r1aD0y30A1u2aA", "2j73A2515D1k79D1152A0jc3A2a97D2b07D202aD2g92A2r93D1rf5A1699A1sd0A03a1D1d23A1v2aA1x42D0203D1b01A0y01D", "0m41A1a44D2046D0bc2A2119D1902D0t22A1l98D2q00A1w00D0080A0y60A0xa2D1b60D23a7A1k3cD2ecaD1p84A0sdaA0289A", "2m64A256aD0j4cD28d1A0a08D0m10A0b61D1h97D0v02D21a5D0490A2430A0s60A2ef3A1u16D1c73D0u45D074aA2gb0A14a3A", "1i90A0d67D1k72D2n59D0925D1a22A2bf7A1790D1lbbD0374A14d2A1f50A1n18D10d4D0v20D0yc0A1602D1500A2e79A1ud6A", "0ha2A2j42D0i54D1h67D0le0A0g19D1z22A1606D05c0D1447A1x67A1005A2259A0y4bD1ac4A0s14D1n90A1l60D2kacD2689A", "1z83A0b06D136cD2a22A0q63D2860A0m51D2o04A1pa9A0pe5A1q02D1dd0A1td7D0r24D0z10A0tb1A15caD1e49D2k90A0610D", "0mb3A1i2aD0c82A0q18D0ed4A2505D0n48A1xd8D19f4A1503A0v2cD1062D1j32A0w23D2c60A0i50D1454A067cD00a0A1ra7D", "2561A0m36D0bc0A0h21D2r91A2919D2027A1rb3D110bD2k88A1g40A2he0A1cb8D1y8aD1ucaA1vacD2d49A0v14D1w12A1007D", "0i71A1833D2n16D1y26A280cD2j4aD2352A1031A0w14A12c3A22b7D1oe4A1bc5D1r90A1p11D0v18D2c91D0y98A0r04D140aA", "1zd1A1i39D0l57D18f1A0ma3A2963D2036A1y45D229bD0u81A1u79A0208D0i11A0s01D2gb0A1459A0n41A0590D1x61D0r03D", "2m60A2n23D1i46D0p10D28f0A0bd3A1h08D29a5A2j04A2486A1r37A1v6aD14d0D170cD05b3D1w91A1c42A0y91D03c8D0710A", "0982A112aD0b07D1o04A2854D21a3A0gd3A2p6cD0i02D0u90A0j20D0sb9D0135A2e59A2d20A163aA0500A1x86D0z1cD1ncbD", "0941A0p24D2822D2n37D0d09D26b1A0f0bD1e80A0k16A1006D0489A0z6cD07a6A248bD2da8D1yd4A1taaA1w60D1420A0274A", "0j24A0i1aD0m27D0ga2A2h63A1ca2D21e0A0t82A1gb0D2fabD16c0A2d59A000cD1dd8A1u5cD2g14D2e43A1va4D1489A22c9D", "2m64A1366D1k0aD2716A0hc4A1ja9D0l30A0264D1912D2kc4D2g08D1n92A1f10D1410A1cf0A1b04D1096A01cbD0r03A0ne8A", "0c70A1262D0e26D1zf2A1i00D1cc1A1f74D0g23A0q49D0592A131cD04b8A1v40A2k14D1wd7D0vabD0s00A1n55A1x08D0105A", "0981A0d05D2j43A0m62D1c79D0jb4A0cd0A0rc0D2i11A2f0bD2d64A0a9cD2h08D26b8D2kf9A162aA0wa1A0x02D1xf2A01b6D", "0m91A1244D095aD25b0A2h50A2957A0j0cD2318D10a0D20f7A1kd1A2k88D1qc9A2o35A0541D01b6D1a10A0200D2d66D008aA", "0h41A0q17D1963A256aD1h26A0ib3A11e2A2a21D0o8cD270cD1j94A1g33D1cb3D0284D1n20A2ed5D1598D100aA07c1A0080A", "1k55A1909D0c46D0p03A25b4A0jd1A1l8bD1003D2p37A0w23A0951D0sf1A0v84D1x5cD0491A1460A1511A0r98D0001D0205D", "0990A0m09D0q36D1766A1y33A0i10D0874D1s50A2c49A2ad0A2o06A074bD0342D0j6cD0n9aD2910A1dd8A0rd2D2pf0A0wb8D", "2862A1923D1a21A0g69D0c57D0q65D0oe1A0280A2208D0b0bD0w43A1ea1A0r06D03c9A2cccD00a2D0830D0x1aA2p01A0s87A", "1i71A0c5aD0d58D0h90A1226D2a26A0893D1pe2A240bD149aA1g33D1x32A07c1A0z56A2k41D219cD005cD0t06A0re8A1s02D", "1i70A0l58D2a92A2b94D2fd0A1f32D0g2aD2k39A0s3cD0n30A1730D21b1A0ue8A1mc7A1r01D03c0D1bf5A1n56D0y13D1813A", "0c72A0i1aD0j18D0h93A0o94D17f4A08c4A1h32A2404D2b10A0wb2A0s52D03b2D2k10D0r55D1v51A1tb9D066cD0ye0A0x3aA", "1i30A2m21D0i14D1273A2o12A0t4cD1a78D25c4A08f2A2p06D1098A1n19D2e60A00abD2g93A0759D1t80A0419A0s7aD1jb2D", "1820A2m16D0k76A0f7cD2n39D0144A1l12D0358A2p81A0881D1ta1A1416A0pe0A1hc6A1pc6D0w20D0s04D022bD0x74D0y98A", "0g93A1i34D0l40A0e6bD2ic3A1h11D0f26D1r2aD1je2A1qc6D2b08D2cb8D0xbaA1t11A0017A1x78D0161A1p78A14d2D06f0A", "0qc0A0d66D0l71A0j0aD2a48D13e4A2ba1D2907A0922A2464D0342D1413D0s5aA00dbD1ve0A1p15D0r4cD1s50A1b96A1692A", "0g71A2m69D0be4A0915D0l22D1144A250cD0f14A2ia7D1pcbD0sa9A0x31A0r50A072aD1007D1nc1A0ud4D1691A00c9A1tc1D", "0c82A2j05D0o40A0929D1y11D0jc4A2082D08a6A1h04A1g6bD0y58A2ccaD0f24A06c0A1ua1A0033D1wf9A1tccD1cb4D10c7D", "0i80A2528D1za2A0d2bD2i41D2l51A1921A2da5D0783D0tc5A0s03D0476D03caD28f2A1e09D0u43D1u07A2k46A0x3aA2g00A", "0l82A0q13D277aD1k30A0305D0c55D1oe0A088cD1hb2A1y80D1621D1n37D0f68D0w05A1eaaA0ud3D1547A0ne8A1x61A0y55A", "0962A1f65D1h2bD2pa4A1y03D2bc4A0j62D0ae0A1941A0p80D0d23A2901D0780A0088D0b01A1c85A0x26D1mc9D1qd9A1babD", "2r45A2f45D2581A0p73D2j09D0kc3A2g28A2m21D1t20A2e87D1664A0nb9D0o05A1he6A0f9cD2k69A0000D1sb6D1r50A0u33D", "0g71A110aD2j76D0ic0A2q54D2he6A2106A1290A2926A1y50A0udbD07c3D1rb1D1w33D2e6aA0n10D0080D0o4cD1520A0s48A", "1i81A2m72D0j04D2j02A2q88D0ba1A1o6cD0kd2A1y66A1132A2af4A1rcaD1x22D0r26D0020A152aD1k00D0y6aD0uc0A2e53A", "1981A0p21D1369D2ja2A2816D0i13A1l44D170cD12d0A0x04D2c19D2d30A15d0D0sd7D0tf2A06d3D1435A02c9A075aA2e79A", "1i80A1235D0h62D0d53A2h1aD1h07D13e1A22a0A2302A1x8bD2g50D1888D2p0cD1nc4A1tb8A1s02D0321A1pc4D1426A0rc0A", "0ga3A0e54D0947D12e0A0a6aD2ia1D0t6cD1b81A1nd9D2j02D0q01A0f46A1ub0A1c21A0u09D1x8aA0040A1529A1e30D14d5D", "1170A1i04D2852A0o0bD0d93A1l7aD2102A2796D2rb0A2oe1A0790D1831A1v19A2648D2398D1q39A14d1D0s11D1m50D1xe8A", "1932A0d04D0p63A0c12A2r80A1872D1370D0fd2A1ca5D2gc7D0e69D2kd9A2dcbD1m88A2219D2h0cD1ea7A0732D06f0A0sf7A", "0c71A114aD2j23D0t50A1lc6A0j17D2a16A1xc9D0r40D0ue9A1db7D0109D2ga0A2l80D1rc0A1t31A1e0bD1b55D1p97A1059A", "1944A1k09D2844D2nc0A1o86D0f26A2678A0c51D1c1bD0e02A2fe6A0702D04a6A01c9D0z70A1e90A06dbD15e0A0n7bD0y46D", "1283A090bD1145D0m68D0jf0A0h03A2q33D1sa3A1oc0A0148A0v91D2d31A1n08D2r01D24c8A2eaaA0w27A1605D00caD1eccD", "1a90A0j14D1836D0m70A2o41A2i02D1f97D2911A2329D19d0A0ff7A0a9bD1s29A1e0cD2e2bD2hb2A1450D2707A0xd2D2gf2A", "09d0A0l5aD0t90D0g92A1i24D1jf6A2d78A1a16D04b3A2o16A0z72A2r48D2g21A100aD1s02D00d3D0v00A0s08D0572D0151A", "28f0A0j76D1a93A1118D1yb1A1k3aD1ld4A2da1D2943A2r70A1o13D0t06D0y22A0v50A1v30D2458A1d18A0u1cD1e5cD2e70D", "0m63A0j07D253bD1h22A1143D0k02A0fa2A0cc0A1wc0D2699D0p85D1x42A0002D148aA0y3aA0ve0A1m46A1n1cD22c7D0r59D", "0942A0q1cD0m13D0b80A0h05D2810D0d0aD2r88D0gd2A0tb4A0n08D2gcbD04c3D1n8aA1yf1A2k05A1vfaA1d68A0rb0A10d5D", "0942A2j2aD0d62A1a62D1oa0A1z60D1v3cD23e2A1w24D2r06D0k01A0p84D1601D1ba9A0784A179cD00c7D02c7A1x28A1u24A", "0l62A0h59D0a05D0gd0A1i03D2797D0n88A1eb1A10d3D1n91A1v83A0rf2A1q30A0z57D1a0cD1p25A2e1aA2c8bD030aD0071D", "0c82A0o83D0956D2561A2p6bD1pe6A1gb8D0ub1A1qd0A0a09D0vc5A0b02A2c05D2d52D1j27A2f47A053cD1mc0D1ea9A1n68D", "0i41A0949D1k82A0o83D0b77D2m75D0279A1f06D034cD1ed1A0c12A21e7A01c9A2g41D27a1D00d5A1603D2e99A0x43D07f0A", "0g82A2q84D0pf3A1y48D0td1A1a06D1cb0A0k2aD0v05A0a50A1q22D1h30A0014D1p30D2280D2e8bD162aA1u6aA021cD07a4A", "0l70A2827D1933A1252D0q5aD0c55D1f50D1be4A0y19D1q0bD2c13D1u55A0412A16a0A1sb4A07d0A22d9A05bcD0u6aA10d0D", "0k63A1k24D2j16D1796A2215A1j29D0w38A0x99D2a8bD1tdaA2p97D29b2A2ia3D05f1A1g40A2g12D0q00D1p83A00d5A0fa5D", "0bc3A1z56D0856A0h1bD1he6A20a4D0909D0g00A0l00D1g35A0703D1pf1A15a8A0x74A1wa4A1nc9D0s54D01c1D14aaD0u90A", "1184A0i68D1k64A0b0bD0cc0A1ce7A0j62D2m44A21a1A0q14A15dbD02c4D2kf3A03c0D0s8cD1x08D0006D1466D0760A10aaA", "2871A0g06D0c10A0q74D0m39D2ne0A0fa0A2410D0t61D1v99A0634A1r02D1sc6A1d52A0wc0D1l48A2g1cD1xc2A22c6D050aD", "0m83A1353D12d0A1k3aD1p8cD1u88D2a62A24a0A2m33A1080D0v03D0116D156aA1a13A00c9D0zc1D1ea8A1te9A1vc7D16c9A", "0cd2A1i44D09f0A2o60A18b0A2321D1282A2p69D0k2bD05ccD0n44A1a24A1m05D2e19D1ja7A2000A2d80D1wd2D0127D0x5aA", "0j84A0h29D0o56A251cD0p87D0fa4A1cd4A2p24A2607D1705A06f7A2gc5D2b14D1d30A2332D1m10D1lf1A1450A1650D1xd2D", "0m82A1h8bD1o84D1fc0A0e39D2f57A1950D15c6D1sc8A1ta4A290bD2317A0sb2D0fe3A1p62D2d57D1437A1n62A0k03D0203A", "1i41A1928D1k12D0l25D120bD1la1A0nc4A1304A1n9aA00c6D0s24A22c8D2660A1u93D1p9aD02e8A23e1A2c9cD2g78A1q60D", "0e22A1o06D1h61A0c44D2r67D1301A0h29D1q39A0a52D180cD0896A1n79A23a0A1u1aA0k9bD1cd0A2lc4A0v80D03c1D2gc6D", "1i61A0i0aD1a02D0b80A0840A0d48D2ad6A280cD04b7A2207A2q20A14dbD0185D0v01A2ha1A2ed7D0wf5A0u70D1525D1ma1D", "28a2A091bD0e68D0h13A0i34D2576D1g80A1k30A1p62A2652D1cf2A22c2D2n80D104aA1v09D1516D0rd8A0sdaD148aA04f8A", "0b64A084aD0e15D0t42A0d2cD0c47D02a4A1i02D0hd1A1g00A0190A1f22A0rd1D14d3D0yc5D2g80D0z50A0u08D1l07A1e30A", "1h65A0d67D091aD0jd1A0o15D1j41A01a7A2n02D1m00A2094D1t61A0t91D004aA1w38A0718A1nd9D0sbaA178cD1l1cD0338D", "2852A0q43D0h47D1hc2A1776A2705D2590A2q30D1pc2D2r1bD0s03A0y30A23e0A0539D2ec8D0t17A2d7cD10aaA0nd8A1rcbD", "13a4A2j7bD0h25D2980A0of5A2801D0939D1k63A0t00A11d1A2i17D0220A1m50A07d3D2217A1487D2ed7D1nc9A1pa6D1xc1D", "0c90A2063D1i36D28d2A1933A2929D02c4D27b6A1uf3A2f71D2e59A0s15D1s0bD1a10A1x01D0r62A2634D1b78A0x1aA1td8D", "1a42A2m38D2n64A2r06D2822D2ac0A0e85A1gb5D2f06A2k8cD0vf2A2c8aD1sa1A1e6bD1671A0s0aD1v2aA2ec1D1w50A0624D", "1i90A1o7bD0j13D1z10A1q53A2r11D2609D0cc2A2cc8D1sb4D1ee2A2e33A0370A0z89D2k07D1wc2D0yb6D20f7A147aA0s39A", "2j90A1323D0972A1l80D275aD0c08D2351A0830A1t47A1q10D0w08A1s27A1eaaA253cD1ic0A1xcbD00c2D0rb4D0yc8D0ze7A", "1i71A0h11D2573D2p41A0g18D0lf0A281cD0c20A1jbaD061aD29d0A1n97A0z6aD1tdaA0xb0D24b2A0r03D1c95D02c7A2k03A", "0ca1A1a35D0a62D0b77D0m32A2oe4A010bD1y16A2155A0404D2l87A1e02A2c60A1gc0A0w50D2dc7A00c1D0xd5D1wc9D2g7aD", "0bb0A0938D2093D0p63A1f15D2pd6A1o32A1790A0f87A1422D15d6D037cD1xdaD0o30D1naaA2g07D2e17A0yf5A1gd0A008aD", "0pb4A0d65D0bd4A2n71A0h03D0e30A2i10A0t95A1171D03ccD0yfaA2ef0A1557D2b56A2310D1o0aD141aA071cD0f89D0rd8D", "2871A0c59D0g41D2o50A0m53D21e7A2705D0e0bD2612A2r33A0y59A1h37D2nb5A0609A1v9cD1602D1500A1xa5D1c96A0s18D", "2881A1k76D0lc1A0q19D0t67A0b11D20a2D1a44A24b9D1y16A2920A0z63D1m07D0sc4D0ve8A2d3cD1ua2A0w40A10e2A0703D", "1ia1A0901D0j51A2m7aD0q08D2je4A1g30A235cD2p36D2g00A1914A0gc2A0z0aD1c80A260cD1n76A1m05D0733D1sc6D147aA", "2584A1o74D0aa1A1z2cD0q77D1df3A0i0aD21a1D15c0A00baA1438A2ad3A2418D0u09A1120A2q02D2n20D0f16D0302A1nc9D", "1z71A0c47D1i40A0b73D2a71D2f00D1la5A20c5A2p03D1613A2df3A1mcaD2620A1435D1j2bD0219D2k91A1018A1t7aD008aA", "0982A110cD2539D1za0A0o70D0b07D1j16A1s64A2oa4D2rf2A1qc6D0n24D2e23A1043A14d2A1n8bD07d8D2k47A1ee8A00caD", "0ga0A1k51D2m58D2rd2A0l15D2l88A1y31A0i0bD1910A1ud7D2g73A0s63D1n54A2nf0A1029A2ed0D0u0aA2403D0729D1617D", "0c72A2j24D2q20A1872D0l2aD1756A0tc7A2206D1r39A1u20D10c8D26a1A0900A0f57D0xe8A2bc0A03ccD0u1cD0rc0D2e96A", "1i70A250bD1a04A0k34D1301D1138D0d66D1pe6A1793A0706D1n21A2c43A2pf1A0ud1D1dd0A0nb8A1lb3D0s09D1v4aA2kabD", "0hd2A2579D2o75A1916D2852A0g03D0ff5A2fb5A1p31A1b36A1k5cD0310A1mc3D2299A1r09D0791A230bD01a7D0671D0038D", "0g73A0d49D1kb4A130bD0t25D2q92A1795D1af2A1gd3A1840A1923A1b92D1100D1x07D2r03A0u42D15b7D1n57A2kd9A2eccD", "1i51A1z52D1a14D0gc1A2i47D2h1aD0h0cD1je0A2o31A2411A0nb9D2ba6D1re8A1690A0k84A14d0D1b70D0x70A1ndbD1p17A", "1z83A1126D0q22A0m1aD0oa0A0l30D2n18D0t03D233cD12d0A00a8A2l40A1nc9D1v03A1wd2D2gc6D1570A2ce9A1pcbD1ef2A", "2n71A2q17D2j25D1363D2717A0fc0A2g44A05e3A2f19D01c1D1d21A1b90D0q1cD0u22D0na5A0w01D1n8aA0301A2d99D0yb9A", "0gd2A2a96D0i4aD2bf5A0c52A1s48D0v26D0o25A1a90A2052D1lb3D2d89A0170A064cD0u08D1ua9A1z00A0920D2g02D0076A", "0942A2n22D2p2cD0i61A1o26D0u2aA1081A0j69D2c97A1gb7A0de1A2404D1100A1624A0f95D14d1D22c3A0n08D00bbD0x0bD", "2m61A1z59D0c35D0931D1157D0i33A123cD2218D0812A1qa0A04e9A1tc1A0z1aD0rdbD1n14D0380A1440A0002D29b4A051aA", "0qa2A0j3aD0m27D0e74D1252A2m02D1ad0A2534A0n11A1e1bD0i60D0179A1tbaA10d2D14bbD1w19A266cD0r86A1n30A00c6D", "2mc4A1a5aD1355D0o70A1y20D1z68D16a3A0t8cD1hf4A1459A0k13D2220A1f13A0s05D0217D0353A1539D0y93D1091A1nb1A", "2840A1a09D0l47D2ib4A1725D1ke4A2r23D1u96A1g10D0902A01bbD0n77A0v5bD1mcaA1p0bD2e07D2k94D2g22A0s65A03a1A", "0me2A0b72D0e8bD27a7A09c2A1128D0l50A0f36D2f13D0y80A2q0aD0r09A1ra1A2e13A1b74D0w41D1536A07f0A1x05D16c5D", "2m41A1115D0h21A0l92A0970A1k6cD0n9aD0267D2494D1360D1vd2A0vb7A1tb3A0xd2D0r07D1503D2b07A0sf1A1q22D1b00A", "1361A0n58D0p04D0992A2h42A2j1cD0h20A0f8aD1fb5A1p12D2r62D0e04A1r49A2gb7D03d9A2fe3A0sb0A012aD2b70D1sccD", "0m70A0j14D0p10D0g56D19b4A1kd3A2n32A0h6cD1f99D1j72D0uf7A1t98A1c56A0059D1010A0206D1xa0A1o05A1na0D2d0bD", "0la0A1i09D2n65D28d2A0e35A1q37D2d82D1a04A2i50D1td8D1w89A1jbbD1697D1u6bD1g05D2622A2k73A1n67A2250A00faA", "0ca1A0q74D090aD0b02A2a72D0af3A1h54A2jc4A0r06D0y37D2g89A250cD1r97D15c0A1t58D1s04D2921A2ebcD1e74A1w28A", "28a2A1i06D0m40A2r68D1y23D2q03A208aD0d1cD2320D21a2D02f0A15c1A0026A07caA1494D1v86A1s0aD0363A0z81A2dccD", "0h54A1z4cD0l17D1y86A290aD0md3A13b0A0q20A1e89D2m12D2270A2c09A1vd8D2of3A0udbD1d50D01b1D0710D1u41A2d92A", "0i82A2808D1f2bD0ba4A0n46D2ia6D1t6aA1850A1230D1427A04aaD22f3A1s23D27d2A2004A2p30A2facD0v01D0066A2db2D", "0i33A2q16D2m70A1o60D0t54A2n1bD2g90A0414A1u89A0jc0A0309D10c3D1db7D1je6A2e19A1b89D2de0A15b5D2k63D0s23D", "0l90A1i12D1h60A089aD1ae3A0e00D0o97D2j45D1z22A00c0A0s14D1r19D26b9A10b0D1c58D113cD1bc4A1530A0u45A0v77A", "17a0A0d66D0pc5A0b5bD0l01D2o50A0g01A2jf0A1594D1i31A001cD2f73A0y38D26a2D1gd0A1sa9A1n89A0307D0x2aD1v35D", "0970A1f23D0i01D0t38D1105D0q4aD0oc6A297cD04cbD2fa6D0re4A1e14A1p50A1ma8D0se9A1u10A2p94D03c1A0090A0u9aA", "1ib0A285bD0j64A2q80D1a19D2id7A2487A0g40A0a93D2514A1y02D1v0cD1md2A1s44D2k00A0xa6D1u80A0520D0nf3A1067D", "0960A1i34D2m91A1h10D0dc3A2a89D03c6D1691D01e1A0t28D0o0aD1sf5A1p10A1v33A0v46D1y05A0ra9A1ncbD1e87D0w28A", "1i40A0c48D0h02D09b2A1z64D0896D1f22A120aD0a5cD01f1A1b61A2dbaD1804A0780A1nd2A2f00D0x04D1080D1udaA0r76A", "2862A0d64D0j27D0id3A1f49D183bD0b22A2ab0A1340D2l02D0609D15b8D1kf4A0x01A0384A00ccD0745A1092A0509A0vcaD", "1172A0j59D1251A09d0A1i06D2m73D08f0A1o70D1j12A1334A2699A2c9bD0n06A0202D0sdaD0xfaA1q1bD1la5A0041D2g6cD", "28c2A0i6aD0k86A1z43D0a60A2531D0f43A1s28D2hf7A1ec5D26a0A2k26A0t5cD1n07D1030A0h02A2da9A0724D0086D16b7D", "1i60A092bD2746A2p40D0c46D2o82A2498A0ec1A2kc8D2803D0a12A2e89D10c1D1vcaA0nb4D22e8A0u05D1508D1u31A0re0A", "2584A2q58D1h8bD0dc3A0q25D2me3A03c5D2k52A1k03D1w58A110cD1e71A1na7A2421A0493D2g39A0r11D0190A2c29D1c80D", "2860A0926D1za3A0h5cD2q25A2020D2j29D1p1bD1642D0607D1442A0rc4A0s05D1v20A1u02D0v84A1wc5D0oe4A07caA2d00A", "0i40A2n06D0l22D0mb1A2a38D1y16A2o71A22a9D0o1bD0n04D1691A1q68A1p87A19d4A00dbD28f2A238cD2c30D1n95D1c00A", "0h94A1837D2a65D2737A0pb0A2o80D1z09D0d5bD0n08A0f82D00d9A2443A16d9D1b62A0vb9A2ed2A0y77A0s23D1g05D06b7D", "0je1A23a7D1969D2f77A0i61D2b3bD0p84D2m34A2c60A2k08D0wc0A0y16A1s57D1598A1434D0ab6A0r08A0z42A0sbcD0316D", "1ia0A2j20D0p52D088bD20a8D1ge5A0g44D1c44A2q64A0u20A2g18D26c6A1j87A0416D0501D2925A0ydaA1n89D0z01A2e1aD", "0ca2A2a56D0a82A2824D299aD09e0A0q54A1k0bD0v28A1o80D2q30A1b30D1082D00c0A1w08D2249D2o02D0w11A2c15A1sc8A", "0c72A0d64D1z1bD1ie1A1y32D1896A2r45A2l06D0t08D2fa1D1b96D08c6A2k30A1451A1e14A0301D0r00A01c7D0x08A2dc9D", "0d71A0g62D0c06D0e21A2m40A0b68D2jc4A1o7cD1102A2af1A05aaA1md1A0s0aD0040D1b74D2623D0y2aA1j1cD0690A2kcaD", "1171A0a14D1f46D2j24A1z68D2m90A29d7A1b1cD0f9cD1k40A0z19D0hf3A1p80D2o02D0s94D2db2A1wb5D0u9aA1600A1ud3A", "1252A0l29D1i30A1100D1k74A0o75D1d00A21a7A2fd1A0306D0a93D0rf1A2e8cD1v06A1rc7A010bD1xb3A15caD1n33D2cc8D", "28a1A0j27D2a64A2505D0m22D1k3aD2o01A2babD29e6A1x30A1451A1dc7A0794D0149A1j2cD1sc9D1u89A2d80A0010D0ud6D", "0d43A2n0aD0k25A0865A2413D0j68D2c96A1kc3A19e0A1y91D0x06D1s91A0rc3D1004A1n72D1xcaD1u86D0w08A1j70A0y08D", "0bb1A2j64D2q60A0m00D0qe1A2m06D0j84A2a16A170cD1j20A1r04D1q19D1d5aD1e02D0u80A048cD1n38A0xd8D2c40A1545A", "0bc4A1i37D2560A1k5aD2h44A0q02D2ra2A28e1A0y50D1079A2cc1D01c9D2484A0o01A14d3D1u84D1v31A0x29D2l9cD0wc0A", "1i61A2765D0f33D231cD0k28D2b87A1zb0A0v25A2141D1y06D023aD0g02A1sa7D2rd3A143aA0ua2D1ed5D0hf0A2d43A0794A", "1174A1h1bD1d74D2h47A0i90A2467D2o70D2812A1ec0A02c1D2cf1A1599D16b9A0v04D1qbaD2112D2pe6A0o50A2ed8D1g30A", "1h94A123aD0p63A1o96D0m43A17f1A09b2A1j2cD1fd1A208cD0217D1c25A0r09D1b48D0y19A1063D0792D0x05D0690A1n13A", "1980A0k56D0t64D2518D1d26A1j68A2a0cD2q60D2pb6A0a9aD1b09A0nb8D0m22D23d0A1m06D1c40A0r24D20e6A2b01A0y60A", "0982A0c5cD0866D2mb0A1a08D2ff7A1k50D2a7aD2r32A2660A0i01A2ga8D1va4D1557A2453D1u53A1bd7A1028A0x2aD2l02D", "0m50A0c34D1384A0t06D2910D1806A1087D0nc4A2422D2b38D1sc8D1ef6A0u0bD0q6bD0291A0p71D1q29A0ra6A0wdaA0s32A", "1930A2m06D0e30D2n84A1810A0g59D0qa4A2q32D0fa6D273bD17f1A1h9cD2gc4A2e4aA1052A1x70A2kc1D1nd8A2603D0018D", "0c32A0906D2550A122aD1j94A2i51D0305A2o94D1gd0A2ga9A1mb0D1y74A0f6cD1530D07c4A062cD0ve4A0yd7D1l14D1wd7A", "1i60A1k16D0a00D2m39D2q02D1cb8A0l44D12d0A1l3bD1g35A27b0A0y98A14bbD15d9D2j10A0391A1pf8A1ud2D07f1A2k8cD", "0ca2A0l47D0k46A0e83D2n6aD1k1cD1380A0v16D1edaA1le0A2521A2314D0z53A0008D1111D1408A1v40A1xc1D1ne6A26ccD", "1273A1a78D2j5bD1i51A2131D2ra2A0m31A010aD1y15A11c0A1q24D1xb0D0sc3D2l96D0vf6A1ue3A0y37D2edaA1e3cD0zaaA", "1z83A2524D1a4cD19a1A2ga6D1371D2o20A0i40A1n01D2p69D1vd5A1q67A2600A20a3D02c0A0728D1w05D2e63A2q05A1u36D", "0m72A2m46D1h6aD1l98A1i24D1j52A1dc0A0f20A1446A0701D0820D03b9A2lbcD1ba4A2db2D2008D0z27A1104A0s0cD1xb0D", "0l32A0i32D0p80A1a60D0a2bD1d07D1175D1812A08d4A1lf1A07b7D2258A0r51A1tc9D2129D2e8aA2db2A2605D2n8cD1ufaA", "1k50A1h17D2141D2n75A0h5bD2a96A2p96D2q23A18d3A0k93D0yc1A03c1D0605D1g19D1nc9D1b23D1rf0A0u71A2c47A15baA", "1z73A0958D0b50A1k01D0g2bD0td4A1h16D169aA1af3A17a2A0814A1r43D1g82D1p09D1tc1A1m94D1020A2e96D04c1D0z34A", "0dc0A0i61D1h97D0k60A1f06D0c02A2p45A2b4aD2j93A0u25A01c4D0y02D0029D2ge6A0233D1510A1x68A0440A0rc9D0s9bD", "0g92A0i33D0b71A1158D2r9bD2p40A1j00D25d4A1db6D21f3A1rc0A0256A07baA04b1D0d00A0w02D1t08D0s61D1n39D1x39A", "11b4A0l37D2830A0fabD0q64A2j31D213cD13d0A0u69D1n71A1410D16b5D1sf9A1w13D2eb0A1b13A1q09D1r86A0218A0w94D", "1i60A0j09D0b32A0m80A2180D0d65D1p6bD0806A0o00D00e3A1bc3D0ub0A0v10A1662D2aa4A1s0cD26a7D0nd7A0xcaD1rf0A", "0i53A0l44D125cD0h81A0jb0A2oa6D0a06D1104A0v28D242aD1c36A1v2aA14e6A2p31D0rcaA0zaaA0024A2790D2kcaD03a2D", "0970A1a39D1f23D0pa4A2851D2a65D1sd0A1y17D1w45A2317A0f20A05abD2k0bD0nc4A2cc7D0te6A1ma0A1q00D0o00A1nd3D", "0990A1374D1i47D2q44A2f90D0o19D1kd2A2g72A1q19A1c35D2h22D1v27A1007D0n0bD1405A1m22A0wb7A0u50A2e8aD2240D", "0ga2A2859D2m2bD1232A0k92D0o65A08e1A1oc6A0e02D2609D2d84D1nc0A1002A2p80D1pe9A0017A0w34D1d67D1e40A2710D", "1z70A0d07D2j51D1742A0g21A1id1A2paaD0fa3D2o07A1j59D1wd5D22b8A2745D1vd8D0zb6D0u89A070aD0rfaA2c69A1ra0A", "0c71A0945D1h43D0m52A1z92A0n98D17c0A003bD1pb7A03c3D1df0A1nb1D1b39A0r1aD0t07D1j24A0z04D1sd8A26cbD0y07A", "0ca0A0909D1o53D1870A1314A1c05D1j96D2qd1A081bD1p34A1651A1va0D1wd1D1bc4D0r60D1m37D2af4A0787A2269A0039A", "28a1A2575D0n81A1949D1cc3A1k37D2m3bD26e4A2k51D103aA0y69A0460A0u89A1y03D1s03A1u31A0s1cD141aD1n06D1683D", "1280A2j59D2526D0jd4A0g62D1g25A2a80D0m4cD2l60A0ff1A0za8A0330D1b09D1d55A1i01A0203D0w05D064aA0u0bD0x32A", "1150A0907D0ja2A1889D2n84D1h01A2782D26c2A1k31A07f3A1j17A29e7A0ud7D1m55D0o8cD2d87A2b0bD1a40D154aA0s53D", "0i80A0h08D2560A1h06D2782D0qb2A2lb9D2j02A2d04D1rf9A0od1A1k40D2a9cD0228A0s22A0x1bD1nd6D1448A2k40A1x9aD", "0h80A2j68D0j41D1oe3A2ac6A0k6cD2506D2d15A1v18D0t53D0n28A2k1bD22c4D086aD1sa5A2453A1x34A1t8aA00cbD0u68A", "0i93A0d24D1366D2n30A0o10D18d0A1ob6A26c3D0802D113bD2957A2gf0A0v06D1502A05e6A1j19D1s74A1wb1D0218A0xd0D", "0db0A2m49D1k43A1f05D0j84A2q60A2091D190cD0h11A22b6D0wb3D0ke5A0zd8D102aA1820D1u91A1jabD0r43D1e30A16a9A", "2852A2n02D1h58D0d90A2395D0nd2A1102A1z50D2k4aD0z76A00c3D0h5cD2r22A0tb4A1w92D0s0aD1q44D1u2aA07caA1e72A", "1a81A0i04D0e34A0l56D1s29D1k52A03b4A0xb4D1ff0A2ha2D0ud0A2l02A1xb0D1y89D0wc9A2c02D1qa8A2k3bD02e8A008bD", "0l90A0i0aD2p94D0855A1id1A1h08D0xcaD1lb0A2d62D1k87D2r9cD2036A1479A2k70A1016D15b7A0sd1D2e56D26f6A0v23A", "28b0A2b91D2j79D0l70A0t22D1967D2f45D0c22A200aD0nd1A074aA0y0aA1506D0z18D2e45A1800A1u93D1bf8A1r50A2d4cD", "0m90A0q27D1i15D1hc5A0l01D0v27A0o49D1q49A1y73D2a4bD2dcaD14d2A1v14A0yfaA0u77A1e2cD2cc8D2k50A0w10A162aD", "1324A0806D0d61A0h6aD0g44D2fb2A1k03A17e5A1o86A1bc9A1s58D0792D1u52D1wa0A0n1bD05a7D0wa0D1qacD1n49A2c43A", "2880A1k75D1941D0m41A2h08D0ae3A2o67D0p24A0y61A0ua3A1pc3D2fa9D2j01A1nc3A2ea9A2cd9A1md7D1e69D1gabD1x22D", "1ib1A1a52D0q6bD0a90A1d77A1175D0j08D0h01A1j52A1t06D0124D1gf3A1m60A0ra8D1p30D0xdaA0738A0s58A2602D0046D", "1184A0b0bD1a66D0t57A2b39D2ac0A1oa4A0g40D0n18A0rc2D0x60A0e32A0a32D22c4D0sa9D1r15D14d6A1t52A178cD2l11A", "0d91A2m62D1974D2970A1869D1fe4A0oc6A209cD0a15D1413A2h40A0531D2k77D1b69A1k0bD003aA0ucaD0s60D1x35A2p06A", "28a0A0p40D0e3aD0a35A2088D2195D1252D2g0bD1415D2ec1A1f64A1ne1A2p14A0582A1s07D10c8A1t7aA2c56D0s0aA1vcaD", "1ia0A1946D2q82A0j2bD0q70D2482D1b66A0h24A0p40A1164D1ve3A2k21D2ca9D0uf0A1e09D0v09A1w33D10c9A1506D1j02A", "0c62A1306D0i42D0da1A1h11A214bD03a4D0l58D1kf5A1t11D01c7A2p34D1sccD1470A0ud0A22c0D2c49A052aD0736A062aA", "1zf2A1178D08d5A1ib1A2o73D193cD0c21D2450A2021A0r04D0y9aD0s5aA1d78A0696A0h04A2k2aD0z96D0208D1025D0x45A", "0la1A2j56D0b71A1h9aD29e7A0k91D2hc6A1jc0A2038D1i31A1l2bD0415D1a11A2ge0A1433D0w62D0z64D2e6aA2d09D0109A", "1z63A0g65D2n90A0o87D1h6cD1f03D1sa9A2220A1o02A190aD0r38A2r83D2g05D0i51D2laaD0y2aA0x1cD1e42A0ub5A1qc0A", "0m43A1719D1z06D1t96A0f15A1943D11b2A2b2bD2290A2k8aD2570D1xe0A0461A1ba5D2eb9D00d4A2g68A0w75A2311D16d4D", "0ca0A1344D0l52D2la6D1974A27a0D0q0aD1221A2i98D232cD1r01D0ue2A03d5A0j00A2ge8A0r80A1003D1qc8A2e27D0550A", "2ma3A1177D1214D0f14A09d2A0o50A0b2bD2710D2k49A25f3A0w32D2e08D0y99D26cbD0x34A2l71A0r49D0s2aA1e86A0vc3D", "0hb3A0i26D1921A0p21D1203D1j85A1h78D1846A02b5D0ee0A1l3bD0u01A1nd3D20a0D1v7aA0009D0781A1t08A279aD1eeaA", "0b72A084aD2554D21d2A1o58D1922D2j16D1d15A1n6aA1730A2o5cD0z08D10d2D04f0A1ea0A1x60A03b3A14a1D0r10D0054A", "2qb0A1z53D0md2A0j5bD0b73A1253A290aD1lb9D1gf7A0f61D2k19A2534A03b0D0r77D0wd7D1x79D0v04D2701A15aaA0n20A", "1260A2m59D1983A0j17D0m35D2pc1A2n15A1750D0o0cD0t12D1cd8A0410A0137A2kc6D2qf3A2l7bD26a3A2eccD1tb2D1n41A", "1160A2j47D1i41D1884A2015D1213A0v85D2lf0A088aD16daA0za0A2od0A1cbcD2f1bD0f09D0133A066aA1pb4A1v53D07d3D", "1i40A1z41D0l27D0c44D1a0bD2n09D17c6A0sa7A2i22A1l00D0wa3A0y83A1567A2ebaD06e3A01ccD1efaA1ub0A1s13D26c8D", "0l72A0j0bD1205D1z07D1h12A0d63D2md0A1759D08b6A1a60D0hf3A2k9cD0u13D1s29A164aA15d5D1r30A1u21D2d90A0709A", "09a2A2a9aD0b22D0gc3A0848D1z54D1926D2630A2oe6A0e10D1n50A2g7cD1ee2A2324A2d58A0t0bD0409A0y5aD1x05D003aA", "1ie1A1z54D09a2A0i22D192bD0gc3A1o71A1727D2ed1D1040A0u21A1q35A1x01D1m25D0z8aA1h01A0449A1p49D26caD0740D", "0g41A0l09D1103D0c80A0m23A1960D29a7A2q7cD08e6A0284D1d03A1rc6D0v10A042cD0f62A1jc8A1ma2A1e10D1x0bD2ha2D", "0q70A1174D0d67D2aa6A0o42D2q4bD0h41A1q16D1lf0A1y15A1te7A1r24D1sc7A1db1D1p92A157aA0708D0v70D2l20A0100D", "1ic0A0m68D0i55D0g73A2pa0D2baaD2kf0A130bD0o26A0u54A0n91A1l51D0z59A0seaA0309A0yb2D1e27D1x34D02a5A0rdcD", "0991A0j71D0o83D2q89D1kb0A1fe5A0m05D2o35A1b55A2512A2313D1j74A1qcbD1l5bD0x7aA0250A1sd0A2a00D0sd7D10d5D", "0d62A0m04D0q83A2936D2i89D1od6A15cbD1n6aD27b5A1j11A2o34A00d7D1hf3A0w02D1qc3D24d0A0v08D2ga1D0341A1417A", "1za3A0l5aD0g16D2862A1h44D2af4A0m22A2c42D1rc4D1x68D20d2A0746A1j0bD0550A1ud2D1008D0ye0A1220D01c9A15b0A", "0j63A1i09D1966D0a90A0e33A2n40D1oe4A1c93D1kc1A1l07D0rc1D1j98A0u17A297cD0t23D1e4bD1625D1021A2ee0A0s09A", "0m70A0h29D2n43A1h61D2ra6A1q63D1a7cD2jc4A1ra7D0t05D2011A0w75D08f6A1lb4D1cf0A1469A2i37D0yd2A1v11D0730A", "2860A0j25D1221D1i39D1f47D2l31A2ic5A1xe9A1853D2438A1y0cD1ba9A0806A1jb6D0kf0A1n83A2203D2k01A0vc0D0yd3D", "0d70A0i52D0j74D0m50D2m09D0g11A0o56A0pa4A1nf4A0c31A237bD0s34D154cD1t96D1ec9A00caD1se7A0zd8D0yb0A01d2A", "0c91A0938D1a61A2112D2qd5A0o92D0j44D2935A1je0A1dbcD00caD260aD24b0D1b07D1n1aA0b0cD0405A2e31A0wb0A1sb6A", "0db3A2f8aD1i24D2g89A0c40A1g29D0v66A0o41D1pd4A0s96D0216D0f4cD05d9A1c20A2380A1503D1x60A14d5D0ef5A2k98D", "09b2A0i3aD1257D1892A0m05D1762D2n00A0he4A1j25A0c2cD0z33A2e02D0533D1e07D1m20A1q70A1960D0u28D1ne0A0y65A", "1i61A0m15D1aa1A2q83D2ad3A192bD0o21A1240A1h81D2c29A1xc1A2387A16c6D1u02D1v02A0r07D2df2A1r19D15d9D0030D", "0jd0A1i28D0b52A0g14D2727A1f32D1z4aD2pa6D0512A2gc0D1m1bD0nf0A1w98A1007D2e7aA0z76A2305A0y34A1a6cD07b2D", "1ia1A1z3aD1a51D2j64D2363A1ge2A1144A1s7cD2r81A0ya8D0f0cD1j08A1bc6D2pf6A2g17D0h20A1m11D1445D1ncaA1ec0A", "28b1A1i0aD0o75D1h36A2j1cD1k78D0v28D1972D0r91A0c01A0301D08f0A1s30A1470A00d8A2l26D1n33D01d0A1658A0s04D", "1i40A0c29D11b1A2574D2a80A0e0bD21f2A0h11D0fd3A1717D1g08A2299A1ta2D0069A1n43D1j23A1e05D1f9bD1w03A2ga7D", "2mc4A0i67D0m70A1o72D124cD0259A1c94D1970D1y13D2i13A0w53A0fe6A0059D1x8aA2da6A1v41A1j07D0s21D0z3aD16b2A", "1952A2m59D2n02D0gd0A2197A2pa1D1114D1806D13b3A0hf1A2h77A0zbbD1h36A1e1aD1xb5D0383A1618D1560A290cD0200A", "0940A0h23D1za2A0b79D0ed5A170aD1hf3A1qc3D1j16A2k80A1w87D1s20D1ndbD0y87A2661D0263A01c7D1be0A2g38D0s0aA", "1ib0A2j7bD1341D0m73A0d49D2446A1l07D2114A2pd4A0t04D2bf7A0yb7D1q32A1073D1e5cD2d51A1s99A0265D0w67D0s02A", "0m40A0i34D2l94A1716D1o42D1h09D0qc2A1x09A1a20D2f12A1q28A2baaD11e2A2r66A2d6cD1sc8D0s8aA1mfaA1n2bD2edcD", "1z93A1k55D2j19D2m31A0b3cD1qc2A0313D0p70A1970D2c9aD0t17A06b8A1hf0A1637D0f01D2605D0sa0A0z77D1m04A0000A", "0m91A2m65D1857D2oc1A09e0A0b21D252aD2463A0p25A1p05D0803A2c20A2d43D0u5aA0n4cD0y00D07c8D15daD0279A1s41A", "2841A0l39D1z03D11b1A1726D18d3A0t31D1qa9A0r4bD1l7cD1gb1D0o00A1u88A0yf0A2g23A10b3D0wd7D1ed4D2692A1565A", "0l82A1i23D0b77D0hf0A1hd3A2b6bD2g20A2l00D0da0A1l45D0u55A1u91D0y63A1b27D1647A0x27A1c29D2d39A1n08D1qc5D", "12b3A0m44D0q53A2bacD2r89D18d1A1ce8A0b81A1d2aD2k72D0yd1D2f16D0714A0o36A0xd5D2g0cD0ub7D2cf4A2209A1uf0A", "0b51A1k55D0ma1A1i27D2572D0a21A1sd0A0j39D0139A0w2bD27f1A0003D0p01A1406D0769A2d6bD2ld6A1570A0vb0D1n60D", "2870A2j71D1kd1A0b16D1f93D1c90A2p23A2n42A1la8D0u03D2lc8A0r7aD01cbD0650D2100A2cc5D0y8aA1s7cD1ueaA1bf0A", "0cb2A2535D2m71A2r19D1sb9D1w37A28e0A0p80D1551D0g10A0a5bD1477D2a51A0s8aA1ma3D0x01D1r29A0v32A1n1cD1p59A", "0990A1z04D0g73A0h10D2j78D2a13A2l4cD0249A1y96D1cf4A0656D0f33A22c4D2e2bD0o82D196aD1rb0A14daA1n60A1ed0A", "2852A0h47D2590A2m30D2g59D0v72D0f77A1cc6A24baD07f9A1ubaA2o05D1o22A032aD0w2aA1q85D1300A1ebcD1n0bD00daA", "0l72A0b72D1306D2m04A1f43A0g2bD1y69D1t26A1524D2ff2A1cc1A01a0A2r40D1n80A0u22A18a5A0243D1d97D0x74D1eb4D", "0db3A1z2bD1257D25d1A0b33A0fa1D2n25D1n99A2c23D0p80A1072D2ff1A1l09D0z69A2kbcD1441A1b21D1x17A1r55A1p60D", "2851A1321D1o71A2i08D0e1aD0b74D0ge1A0a16D0yc2D1kb4A1t7aA0u97D0sc0A0330A15b0D16d8D1ua9D2c18A0090A1414A", "0la0A133aD0j41D1y80A0k44D0t46A0zbaA1g88D0yc7A1m7aA1p27D1h9cD1uc7D2oe2A2cc5D1tc1A0u53A0e21A1401D0005D", "1i61A2516D0m2aD0db2A2f21D1q83A1s34D2d25A072aA2ka3D19d0A0g08D046cD1pb0D22b7D1wd2D2c07A1m40A0vf2A0320A", "0c82A2n4aD2808D2733A2o74D2604D1i42D0f56D2b16A0qe1A07a4A00aaA1wc2A0u50A1h40D1q11A1xc9D1sc6A2e0aD1601D", "2ma1A0g26D1k22A2b92D0h04D1y66A121cD2a02A1q51A21d0A2d84A1m41D0899D1pb0D0fe6A1508D2lbbD07c7A1648D1nb9A", "0mc0A0q54D0h71A0ta8D0b16D2534A1y62D1f14A08e5A043bD1v90A1108D07c0D1edaD1ua8A1w8aD146aA0x8aA260cD01e0A", "2830A0c18D0i72A1300D2m6bD0fe6A0q91A2i05D1sc7D2a93D1u14A1658A1422D0rb3A1g95D1w18A0x53A22c9D1qf1A0y53D", "0i52A0c54D0d73A1o17D1z13A12b3A20d2A1k30A1f93A0nbaD1ud2D1509D07d6D0h30D1df8A260cD0r7cD00daA1xdcD2ea0A", "28a2A0l13D1z55D0qd0A0h5bD1f11A1o01D0216D2767A1v67D2490D0f19D1sc9A1e48A0u89A1519A1t0bD04c7D1b50A1x35A", "0c62A1k14D0j0aD0e80A1h86D2942A1ze3A1t8aA09c2A0g50D0t06A0499D1722A148bD0r02D1m49A0za3D01caD2ca9A0707D", "0l70A0q05D0o51A0f7aD2531A0pa5A132cD0k60D2pc0A0372D0r19D1j12A1568D0wb3D2kc5D2lc7A065aA27f4A2g27D0ya0A", "1262A1358D0d2aD1i31A09a1A2001D2fa1D0f96D1b01A2kd3A02a4D2hf0A1n3cD0w64D2180A1j36D1mc0A0s15D0n15A0zd8A", "0j73A1967D1fd6A2q8cD0k25D1213D2ha0A2050D0m09D2n04A1b10A1tcaD0448A0r00D06aaA0x33A1d52A0v28A2la4D162bD", "1a80A0903D2811A0g48D0c55D0m60D20e2A2p32A0106D0u98A008aD2ed8A1mb7A2d53A1x1aD1taaA10c2D0k8cD1w68A0sd9D", "0c82A0i62D2mb2A0d29D1i30A29a5D2p06D1100D0uf0A0zd0A1r03A1u34D01d5A1p3bD1t22D0w74D1416A0na7D2ef4A0767A", "1282A0b0aD0m34D1z13A2i36A1ic1A2fa1A2457D01aaD1f22D1n6aA1bc5D04a8D29f3A2g91D00acD1v66A0y4cD1530A1662A", "2841A1y23D0m41D1726D2063A1v25A1q1aD27a1A1u07D1dc0A2q85A168bD2279D0y07A1005D0480A1429A0603A2cc3D0r4bD", "0990A0m09D0p86D1y23A0d50D0i43A0q2cD2d66A1kd4A1c63D2905A15baD0372A0746D0sc8D00b9A1xd0A2624D1ndbD1ufaA", "0d33A2813D0g83A0p86D1y7aD1310A2q7cD0911D1cd3A0390A14a6A0r3cD1s0bD1v35D07a8D2957A1x51A2gc4D1u1aA05f6A", "0c50A0k26D2554D0ld1A0e08D24a1A0v23A1rbbD2306A0132D1sc2D2d20D2ec9D1w03D1of0A2936A0u84A1v2bD2k78A1001A", "1i40A0l39D2977A1132D2120D1z05D0b77D1ge4A0a2bD1ed5D0372A1c14A1vb1A0192A1bb1D0rb7A26a9A0y07D16d1A159cD", "11c2A1o83D0i48D0d83A2p4bD21aaD0t63A27e1A1uc6D0x46A1043D1v6aA1la0A1i01D0k06D2e00A2404A1e08D02f8A1b04D", "0q81A0j12D1z24D09b0A1839D2r34A2b57A0w79A03a0D2461A200cD2eb8D22b6D1dd8A1eb2D1v16D1xd2A1u16A2d09A0zcbD", "1i30A1a35D2h92A0a67D2l39D0v02D0767A0y16D0211A1qa7A131bD2951A1x75A0583D2ec6A2g51D04aaD0wcaA1b16A1macD", "0982A115cD0j06D0q28D2500A1720A2q72D2ac2A1g68A1da6D15c8D16e8A1n64A0oa4A1l2aD2kc4D0690A2360D1b23D0u3aA", "0i71A0c05D0d67D2je3A1735A0m32D2705A22b1A2d79D2609D299bD1650A0x99A2kc5A1040D2e3aD1x59A0490A071bD1m27D", "2550A0i11D1928D08a6A1a04D2920A2o70A2b96D1k8bD1zd0A0203A2pf7A2lb2D0s77A1cb4D1b48A1f0aD1e19A1rb0D01a9D", "2m91A0892D2j79D0l70A0kc6A1sabD1r4aD0a18D0j54A0616A14e2A0u60D15f8A1gb6D045cD2gc1A1e36A0t22D0322A0f04D", "1i41A0a3bD0c27D17b3A2045D2383A1o03D2411A2q11D2db9D1t70A04e7A0327A1qb5D0569A01e2A0y0aD27a3D1v0aA0705D", "0m61A1331D0i58D2q40A2m35D0d63D1hd0A2r2aD1ta7A1e4aA1sb3A0n07D0q04A0ud1D2l3cD1qc7A1b93A15e8A2613D2ed5D", "0c62A0l42D1i0aD0q80A2n84D0f27A2o40A2r60D1102A1da6A0ed4A1sa8D1004D055cD15e2A0rdbD070cD1of6A1620D1nbaA", "2881A1i33D2m42A0d0aD0m05D25d0A0ib1A0t17D0z08A1w3aA0160A2ed6D1u1cD1sa7D2901A02f4A0yc0D0k10D2d69A0r5cD", "1i80A251bD1k62D0j44A0f09D0lb1A2i76D1302A23aaD146aA26f9A1l40D1ba4D0r62A16a8D1u79D1jd0A1p27D1s24A05daA", "1231A0d13D2p80A0831D1k0aD0j17D1j05D1s59A230cD2b85D26c2A0w76A1md5A0z11A01b2D1nd0A142aA2l50A1xc7D1qa0D", "0jb1A0m29D2196D0c61A0942A2b0cD0413D2f42D1p13A0s82A0220A0oe4A0x89A1ca1D0n00D0337D1md4D0yd0A2g8bD2ef2A", "2591A2a41D1844D1z67D29d6A1i40A1a0bD1g28A04f7A0ob6A1n26D1670A1q13D1r69A1422A1c00D2408A2eacD0w08D1b89D", "28e0A1i39D2m53A0d1bD1993A1y15A1131A1hc6A0l51D1q94D0613D1b71A0za0A00b3A2d05D1x77D1473D2gbcD22b7D16c0A", "0m83A086cD1269D27e7A0p83D1h66D0e60A1a40D0rd7D0k03D0d40A1z11A0yd2A1x64D1v07D1ta2A0zf3A260aD14b8A0s3aA", "1142A170aD2i27A2505D1a32D2nb1A1ga7D0z30A2k07A1f0cD0s85A0fe4A07c9D0r80A1nd4D0630D2r62A0y11D1sd1A0xa5D", "0la2A1i24D0g2cD1hc3A0a4aD2a46D2g21A1z01D2h27A2b00A1n0bD0x78A04c7D2p07A1jf7A104aA1560A0udbD0r68D01c9D", "0l81A0c54D2f68D0o4aD0vc2A21e2A2o72D0759A2346D2d51A0f01D1z01A1xd6D2p30A1n0aD2i26A0104D14a0A1o90D0saaA", "0m63A0j33D1a2cD1z30A2m90A0h50D1d07D0z2aA1c88D0l5aD1y05D159aA1xe8A0895D1n0bD0ye4A2l01D1r00A2114A2dd0A", "1262A1z09D2i23D0q84A0i00A2m5bD2031A0dc2A1h93D2ba1A29f0A0w31D1rb9D1nd1D22c7D1647A2e39A0u66D0sa5D2d19A", "0982A2m4cD0d4aD1zc1A0b02D0g11A0o91D0k37D2750A17f1A1b35A07b6D1685D1w35D0w31A1ea1A1na8D0y50D0z66A1r59A", "0e73A0l05D0d22A0h7aD17d6A0a98D2f52A0p73D2h00A2gccD0ua8A0v08D2ca0A1k61D0707A1x2aD15c6D2249A294cD1pd1A", "0m53A2505D2m27D0q0bD2370A1y19D2j71D27f0A2fa7A1405A0dc0A2cc7D0633D2ba0A0rc9D2q00D0300A21e7A1mcbD1q29A", "1zc0A1153D2839D0l20D1786D2q45A0f60A2m4bD0n0cD1b93A0w40A1x77A1p27D03e5A0r0aA1s24A01c1D04f1A0y05D2e22D", "0952A1203D1k00A290cD0b0aD0i18D1826D0ea5A2ha6D2d20A2of4A03c4A077aA0j20D1wd9D2l80A1bd9A15dcD0y26A0rb4D", "0990A196aD0g73A2q6cD1z04D1333A2r95D2p04A2ob0A0nd8A2751A1x58D2gb2D1w51D0xb8A07f3A0re0A0408D063bD0u1aD", "0l80A1i02D0k55D0a30A0t5aD2da8A20abD2548D0f12A0be4A0s70D1p10D1t47A00b0A02b0D1415D1w5aA0xcaA0zd5D0u64A", "0m90A2m64D1fc0A0g48D2gc2D1r71A1pb0D2o46A092bD0nb6D1n27D01e4A1066A1o25A0508D1qb8A0342D2305A1s50A1429D", "1i31A0m2bD0i27D1kb4A1101D2053A29a9D1af4A1q04D1c70A2604A0273D0x6aA0fd4A1s86A03a0A0s19D15dbD2ed5D0wa0D", "1z71A0l28D2448A0e41D2d74D2h23A1lb7A1tbaD2p3aD0514D1m51A0445D1va4A0y07D0o3cD0z90A2007A0na5D0rb1A10c4A", "0g93A0l08D2810A0o6bD2j30A2p64D2056D2615D1vcaA1548A2d32D03caD0mf3A166aA0r51A07d8A1y0cD04c6D0y56A1xd4D", "0i73A1i05D1943A1269D0j00A2567D0qa4A0900D1p24A2f7bD2ke4A2o0aD1r19A1630A1x90A0nf8A1ud5D1l82D151cD0u38D", "12c1A1i43D1140A0e35D2pa0A2o01D1cb7D1r10A2q18D1oe6A2lbcD0y83A0f27A172bD1e77A15caD0r5aA0u80D0071A070cD", "0c72A1i32D0h1bD0j18D0db0A2l35A2ia7D0491A1h12A05f5A1b56D0td0A2450A0rb9D2da5D1e5aA1531A1u50D0xd0D1404D", "2860A2a4aD1140D0f97A1844A0q63D2od2A07d5D2l68D1l36D0ub3A0s93A1c8cD1wb7D01f5A1d09D1x17A2d14D26c9A0t10A", "0l62A2m37D0g62D0p92A2j6bD0qe0A2a0cD0k41A1vc2A0214D2eb7A07d0D0h10A1w85D2729D0vc6D0s80A2p60D15eaA1r09A", "0m33A1218D1z82A2765D2m72D2357A0g10A2nf0A0k00D0vc6D1d2bD1w40A24b1A1yd4A1qcaD1x8bD0s63A2ed0D1tfaA0rc8D", "1z93A0m0cD0j74D0gd3A09f0A1i0aD1136D1y91D03ccD2502A1p54A0038A2304D2r71A0751D1ma0A1g21A1t28D1422D1eb8A", "2ma2A2809D0906D2j84A1y23A1f62D1ic1A2cc7D121cD1wf6A1570A02c3D2114D1l43A1300D0sc1D1vc9D2e10A0730A1009A", "1210A0c12D0g71A2n5aD1344D0m66D25e3A1r99A0o6cD0w31A0306D2i35A1wc8A0n09D1ga0A1td3D01d0A0sa8D1n00D00baA", "1153A2855D1fc3A0k09D1z80A2m1bD1gb3D2i14A0357D1820D1r05D2gd0A1kf5A26a5A0sc0D1mb1A1w60A0u33A1edcD0ydaD", "0i13A091bD0ja3A2l14D2p57A1376D1re4A1780A0c50D1t08D2231A1458D1jc6A0r39D1d22D2783D0uc9D0se0A0z89A0y50A", "1ib0A0m46D0h72D2jf0A2r7bD1hd6A1k81A0j08D0r90D2m00A1722A0265A2624D1tdaD1600D1q48A2p0bD079aA1wb4D1c50A", "0i92A0h1aD0m23D1f56A1g78A2i08D2a35A0450A2o65D1b05D0221D0y73A0f9bD00b1A2e14A0k97D1j99D2hf4A0r1aA14b1D", "1110A1z06D2m62A0938D1y40A2bd4A0k1aD27b6A1v03D0x5aA0rd4D2562D0se2A2k80A2c4cD1s98A1qb1A0094D0344D2d30D", "2812A0g0aD0l80A0i62D0c36D12f2A2250D1u55A0204D0y6aA29c1A0d5cD1cb9D07e0A2e78D1t18D0sb8A2ka4A1n32A2dc4D", "0i51A2854D1146D2lb3A2p5aD2je0A2942D2508D2ed8D0p03A1003D1x9aA1s28A0a8cD1da0D0323A261bD0680A166aA0v10A", "0951A2j15D1i08D04b8A262bD0733A2b91A117aD2e07A1gf8A0892D0341D1s70A1e53D0y27A1ke0A2488A1bc6D15dcD1u6cD", "28d1A0c59D0d57D1i70A0p22D1k0bD0o10D2n25A2609D1y34D0y59A22c5D05f3A2e05D1pb1D1nb1A0t01A1499A1540A2cb9A", "0lf0A1264D2j78D0g73A2q2bD29c1A1735A2291D0776D1m27D05d0D2009D0309A15a8A0s35D2i40A2621D1da0A1620A0rd8A", "1z80A1371D0d09D1835A2735D0ea1A2n15A0k50A0323D25d1A1040D1s77D2a3bD0vc6D0ff3A2d20A0s02D1g00A2ec9D01c9A", "0q44A1i36D0p3aD17b3A0oe1A2193D0j90A1074A0g00D0360A0f42D251cD0228D2900A0y27A0x20A1md1D2eb8D0s07D1dd8A", "0cc1A0d68D1k73D1y66A1o85D26e7A2a3bD0ha0A1334A1p08D05bbD1ee1A2l07A1b98A2e35D0e30D0016D0730A1q50A1uc1D", "1z61A1k18D1i3aD1f42A2383A2kc9A178cD1a65D0861D1wa0A2a16A000cD1vb4A1r99A1n06D2214D1td4A1se7A1ud8D1g02D", "1i41A2j0cD0c03D2q90A123aD0k20A11b4A0i01A27acD0191D2273A0s41D03b8D2fe5A2k37D1688A0zb0A1e10D2d25D0y61A", "1z73A2748D1h7cD1kb5A0c5aD1214D1d21A0u54A05f9A1nd8A1s92A2n82D0pe0A1m01D2gc4D1ta7D14c0D1v5aA1u3cD169aA", "1z70A0939D2o74D0j26D1yc1A2291A0p50A0n11D0xc5D1pc9A0f21A0b5bD1014D2ie0A1qb7D1c38A2g0cD161aD0189A0v17A", "19a3A1y65D2a61A2q83D0mc2A1f07D1bc7D1oe6A0v7aD2405A1688A0s81A1w05D1t46A2df2A2o20A0x02D0024D1q10D2p61D", "0h34A0o35D0a74A1c2cD173aD2997A0t07D2a99D15e7A0m02A2jb3A0e02D219bD2db5D0150A2l20D1j83D0y91A0rd4A1rc0A", "0c82A2804D0g49D1z20A1953A09d1A2kb7D1102A0x82D1ndaD0f20D1jb5D1sf9A2h7cD1rf2A05a0A1l2bD0086D1ba9A0s60A", "1ib1A0l12D2r7cD2m70A209aD1751A1930A2je3A0v07D1t60D1696D2l10A0zd8D0s98A2c10D1e07A077aA2g68D1v5bD1059A", "0l91A2554D0o5aD0m56D0c12D0g31A1210A1454A2a08D1550A1ub6A1eb8D1cd0A0000D05b0D2ed1D0u66A0sbaA16d3D04d8A", "0cb2A1i42D1z44D2m7bD1k60A0ff6A1306D1b41A2a15A2509D2448A1sd1A2k60D1xf2A1e4cD0za8D2d11D1pa6D22d9A2g10A", "0i40A2m39D0d62A1y02D1o10D11b2A1382A0ra6D0ta4D1ce3A0316D0724A1620A1s02A1b16A0sbaD1439A1g0bD15d7D1t08D", "0jd0A2m52D1za2A281bD2j28D1826A1f52A1904D2570D1a02A0nf0A2f30A1td8D0476D0wc6D14e8A2l00D1pcaD16daA074aA", "1360A0c10D1ia0A2b14D1k3bD1a07D2m79D07f7A2g36A1l32D1x16A2ca6D29c2A1na3D1559A02d9A1u10A1rccD0023A1685D", "1372A0923D2578D0ee2A1za0A21c1A0i10D2f23A2p07D1706A1t47A0s0aD1p55D067aD1615D1v2aA1jc8A2q7cD0v2cD0053A", "0g50A0c52D2739D1i31A1h3cD2nc1A0m06D2q12A1jb5D0s82A2c40D0nf4A1wa8D1q79A2ga0A0u90D2ee1A1ua8A0vaaD0r74D", "12c0A1a77D0ha0A0l03D1925D2045A0g03A0cf0A2g30A0629D1o00D0x37D0j0cD1c75A0y6aA1e8aA0210A1f8bD00b9D26a1D", "0c81A2504D0j42D1929D0da1A1c01A2a36A1o54A2ia6D02e3A1jc0A0717D221bD26d6A2e02D1bc9D0yc9A1m20A2h20D2kbbD", "1750A0l24D0g73A0b06D2b10D2203A1j48D2l16A1la0A0a3aD136cD1gc8A1nc3A0182D0wa8D0u4aA1bbaD1pc3D04a6A0y32A", "1154A0m56D2058D0lc1A2m7bD2114D0d52D0va0A26e5A2o11A1080A2433A1650A1c84A0k0aD0201D290cD15b9D1sf9A1vb4D", "2m71A1145D0q41A0h78D1ha0A2308D0bf3A2pd6A0731D1qaaD1d17A16b8A1pa0D1492D0a0bD1n33D1md0A1v6aA1t97A1e6cD", "0ca2A2853D0l5aD0905D2j03A0gc3A0830A1oe1A1r10D0y88D2l08D1m0aD2265A0r79A24b1D2eccD1w81A1qf8A1t57D0753A", "0c52A1a0bD0l04D0g19D1y20A1g82A0p10D0s37A2ea9A0y76D2c29A1ja0A2oa0D02e0A1na2D1b79A0a01A1dabD0zd3D0r42D", "0m53A1729D0f84A212bD2f85D1121A1a11D20b3A1ub3D2d90A2r90D2o47D09f0A1v60A29aaD1nc9A0zd7D07eaA0603D2e79A", "1z40A1a13D0g37D09c2A2097A2167A0l00D2gb2D2q65D2639D1ncbD23e7A2405D1x5bD2ee1A1715A1v8aD1q39A0s63A1483A", "09e1A0a8bD2395D0d90A2m61D0g04D2793D1y20A1o01A1x52A2q64A1r39D2047A2d10D1u87D1sc9D142bD1t2aA0ubaA06c5A", "0b93A1z26D2m64D0q24A0k48D13e3A2i41A121bD1d21D1jb0A0xa1D1rcaD0r07D1v04D0u72A2l78A1x20A14d8D0s02A2k07A", "1230A0m05D0q84A0c11D2q11A0b5bD0eb5A0td7A0n29D0wdcD0r54A07b5D0sa1A0z70A1mfaA03a3D0yd7D0xf6A1v77D1xb9D", "1i41A1z42D1229D1f60A2565D0m3bD01a9A2k11D1xc0A0vb4A2920A14b7D2307D1w90A2lb0D1e50D0d02A2294A1ve4A0s25D", "1a94A2528D0j66D0932A19c0A1f9bD2n12D1y04D200cD2o90D18e3A2614A2d09A1j78A1t71A2e3aD05b9A0sc3D1s06D00faA", "0c80A0e38D0h64D2h7aD1ce3A0m42D2n33A24a2A1sb9A236cD2r30D270aD0l12A1vd7D0256D0u02D1x00A1ef7A1wd7A2bc0A", "2j82A0d06D2564A1242D293aD2o06A1l48A0m20A2r84D2q00D0jb4A27a9D2fe7A0744A1w00A1vdbD1s8cD1413D0ta7D1bd4A", "2j60A0h66D0ia1A1h12D1g48D0fe1A2o41A2h7aD2821A0ac0A2a0bD1805A0581D0uc1D2gc3D0y09D0v83A1ja8D1e5aA15e8A", "1i40A1924D0991A1239D0b16D1h0bD0j71D2mc4A2lf0A2f00D1p32D1nb5D0rcbD2g16A1rd0A16b0A0wb7D2d00A15eaA142aA", "0mc0A0j67D0la0A2cc4D0b62A2r0aD20e0A2n85A2p16D1j48A1s53D1v6cD1r1cD0180A2o22A10c0D1o20D1pe7A1q38D2l07A", "0j94A0e3cD0m2aD0p24A2r64D11b0A1k06D2c45A1ta1D01b6D29d5A1c63A10d9D1404D1g00A0001D1r69A0543D0wf9A0r06A", "2862A0c0aD2j32A0m53D0bc0A0e86D2o83A2f91D1599A1806A1q15D07a8D0z27D2le5A0390A1j02D1n10A004aA0410D1070D", "2jb3A0h5bD0o67D1a91A2o91D2pd0A1473D008aA2r55D166aA0753A0rd5D1gf3A2ld8A1w34D0i32A2k28D1b0bD0615D2471A", "1i60A1152D0b36D2i31A1864D0aa6A285aD03d7A2r18D0202D0q7cD0f17A1vd1A2d1cD2140D1500A0wd1D1xf0A1neaA07b0A", "1231A0q1aD0t15D0l91A2715A2093D0807D2kb2A1u22D0id0A2a9bD1778D0s4aA1jf7A0xb0D0zc6D0176D0753A2eb7A16caA", "1333A1h18D0m36D1ka1A0d10A2q54D1o56A1j01D2ba1D04c6A0wc8D0040A1c80A084cD1t42D21e3A145aD1wd0A2ed5D077aA", "2n21A2m27D1z50A2g43D0p85A116bD0ic3A2je3A0f50D0t75D0201D0ua3A1g00A0039D0raaA0606D1w08D1u08A0s73A1e0aD", "1z51A0d48D1205D0ac6A0980A1f33D2j02A2r80D1a7cD0nf8A2fe0A2da7A1e3aD01c3D1531A1w25A004aA2p0cD1m09D0u11D", "1z60A0j61D0gc0A0l57D1o03D0ka4A0i33A1a0bD19e3A1y05A2211A2k89A1tdaD2684A0r25D1ma0A0s8cD1e65D0v08D1b30D", "1i60A0k62D0l91A2nb0A0t14D285aD09e1A2a01D1814A1m88D0s47D2b43A2cc9A1n0aD1ed4D0r08D1501A1630A1t0aA1xa0D", "1i81A1a13D0e3aD2n41A0g65D0ff4A20c5A0c07D0d0cD1v07A0410A1n25D0s81D0y1aA2eb8D1mcaD1xb3A2k60A103aA2600D", "0980A0m67D0i11D2p60A2519D2n23D0ld2A0f16A1f7cD1d48A0yb7A2ka5D02b2A0of2A043bD1n06D1vcaD2d43A1s03A0wd4D", "0d92A1975D0g72A0j39D2b9bD2hd1A0c13D2p30A1720D1211A1508D2e59A06c2D00b7A1m3bD1wcaA1jf3A1406D1p52A2297D", "0992A1925D2j77D1860A0cc1A2f5cD2gf4A0b1aD0463D2c23A0v38A0103D1bbaD2a02A26c2D2eb4D2he7A0rf0A0k20D1u45A", "0d80A1k89D1908D1z61A0hf4A0facD0ib0A2716D1bb2D0734A1l3aD16d2A2618A10a5D14a7D1cb0D2r32D0s26A0xd8A2d13A"];
var ICON_PNG = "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";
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
.lhead{display:flex;align-items:center;gap:16px;margin-bottom:12px}
.lhead .kicker{margin:0}.lhead h1{margin:2px 0 0}
.gicon{width:78px;height:78px;flex:none;filter:drop-shadow(0 8px 14px rgba(0,74,173,.3));animation:gfloat 4s ease-in-out infinite}
@keyframes gfloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.gicon{animation:none}}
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
      <button class="btn" id="b-other" style="margin-top:10px">Play another game: Word Search</button>
      <button class="btn share" id="b-share">Share my result</button>
      <button class="btn ghost" id="b-dash">Dashboard</button>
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
$('b-other').addEventListener('click', function(){ startGame($('b-other'), 'm-result', lastGame === 'crossword' ? 'wordsearch' : 'crossword'); });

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
  $('r-note').textContent = res.correctWords === total ? 'All words found. Well done!' : 'Every found word has its own colour, matching its clue. Red words were missed. The right answer is shown under every clue.';
  $('b-again').textContent = 'Play a new word search'; $('b-other').textContent = 'Play another game: Crossword';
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
  $('rgrid').className = 'grid'; $('b-again').textContent = 'Play a new crossword'; $('b-other').textContent = 'Play another game: Word Search';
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
.ahero{position:relative;overflow:hidden;color:#fff;border-radius:18px;padding:18px 20px;margin-top:16px;background:linear-gradient(135deg,#0056C7 0%,#004AAD 45%,#0A2A5E 100%);box-shadow:0 12px 28px rgba(0,50,120,.22);display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px}
.ahero::before{content:"";position:absolute;right:-60px;top:-90px;width:230px;height:230px;border-radius:50%;background:rgba(81,173,229,.28)}
.ahero > *{position:relative;z-index:1}
.ahero p{margin:0;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.85}
.ahero h1{margin:2px 0 0;font-size:24px;color:#fff}
.ahero span{font-size:13.5px;opacity:.92}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0 0}
.tile{background:#fff;border:1px solid var(--line);border-top:4px solid var(--navy);border-radius:12px;padding:12px 14px;box-shadow:0 4px 14px rgba(0,50,120,.05)}
.tile:nth-child(2){border-top-color:#0A2A5E}.tile:nth-child(3){border-top-color:var(--sky)}.tile:nth-child(4){border-top-color:#157F47}.tile:nth-child(5){border-top-color:#6B7C93}.tile:nth-child(6){border-top-color:#E0A800}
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
        <select class="field" id="game"><option value="">All games</option><option value="crossword">Crossword</option><option value="wordsearch">Word Search</option></select>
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
function gname(g){ return g === 'wordsearch' ? 'Word Search' : 'Crossword'; }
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
    if(tab === 'leaderboard' && !res.game){
      // overall: both games side by side, ranked on the total out of 35
      h = '<tr><th>Rank</th><th>Distributor</th><th>Contact</th><th class="num">Crossword best</th><th class="num">Word Search best</th><th class="num">Total</th><th class="num">Total time</th><th class="num">Games</th><th>Reward</th></tr>' +
        rows.map(function(r){ return '<tr><td>' + medal(r.rank) + '</td><td>' + who(r) + '</td><td>' + contact(r) + '</td><td class="num">' + sc(r.cw, 20) + (r.cw == null ? '' : '<span class="sub">' + mmss(r.cw_time) + '</span>') + '</td><td class="num">' + sc(r.ws, 15) + (r.ws == null ? '' : '<span class="sub">' + mmss(r.ws_time) + '</span>') + '</td><td class="num"><span class="sc tot">' + r.correct + '/35</span></td><td class="num">' + mmss(r.time_sec) + '</td><td class="num">' + r.plays + '</td><td><label style="white-space:nowrap"><input type="checkbox" data-reward="' + esc(r.arn) + '"' + (r.rewarded ? ' checked' : '') + '> Rewarded</label></td></tr>'; }).join('');
    } else if(tab === 'leaderboard'){
      h = '<tr><th>Rank</th><th>Distributor</th><th>Contact</th><th class="num">' + (res.game === 'wordsearch' ? 'Word Search' : 'Crossword') + ' best</th><th class="num">Time</th><th class="num">Games</th><th>Achieved (IST)</th><th>Reward</th></tr>' +
        rows.map(function(r){ return '<tr><td>' + medal(r.rank) + '</td><td>' + who(r) + '</td><td>' + contact(r) + '</td><td class="num">' + sc(r.correct, res.total) + '</td><td class="num">' + mmss(r.time_sec) + '</td><td class="num">' + r.plays + '</td><td>' + ist(r.at) + '</td><td><label style="white-space:nowrap"><input type="checkbox" data-reward="' + esc(r.arn) + '"' + (r.rewarded ? ' checked' : '') + '> Rewarded</label></td></tr>'; }).join('');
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
  if (action === "leaderboard" && !game) {
    const best = day ? `SELECT arn,
           MAX(CASE WHEN game = 'crossword' THEN correct_words END) AS cw, MAX(CASE WHEN game = 'crossword' THEN time_sec END) AS cw_time,
           MAX(CASE WHEN game = 'wordsearch' THEN correct_words END) AS ws, MAX(CASE WHEN game = 'wordsearch' THEN time_sec END) AS ws_time,
           SUM(correct_words) AS correct, SUM(time_sec) AS time_sec, MAX(submitted_at) AS at, SUM(plays) AS plays
         FROM (SELECT arn, game, correct_words, time_sec, submitted_at,
                 ROW_NUMBER() OVER (PARTITION BY arn, game ORDER BY correct_words DESC, time_sec ASC) AS rn,
                 COUNT(*) OVER (PARTITION BY arn, game) AS plays
               FROM attempts WHERE status = 'submitted' AND started_at >= ?1 AND started_at < ?2)
         WHERE rn = 1 GROUP BY arn` : `SELECT arn,
           CASE WHEN plays > 0 THEN best_correct END AS cw, CASE WHEN plays > 0 THEN best_time END AS cw_time,
           CASE WHEN ws_plays > 0 THEN ws_best END AS ws, CASE WHEN ws_plays > 0 THEN ws_time END AS ws_time,
           (CASE WHEN plays > 0 THEN best_correct ELSE 0 END) + (CASE WHEN ws_plays > 0 THEN ws_best ELSE 0 END) AS correct,
           (CASE WHEN plays > 0 THEN COALESCE(best_time, 0) ELSE 0 END) + (CASE WHEN ws_plays > 0 THEN COALESCE(ws_time, 0) ELSE 0 END) AS time_sec,
           MAX(COALESCE(best_at, ''), COALESCE(ws_at, '')) AS at, plays + ws_plays AS plays
         FROM distributors WHERE (plays > 0 OR ws_plays > 0) AND ?1 = ?1 AND ?2 = ?2`;
    const sql = `SELECT * FROM (
        SELECT b.arn, b.cw, b.cw_time, b.ws, b.ws_time, b.correct, b.time_sec, b.at, b.plays,
          d.name, d.city, d.mobile, d.email, d.source, d.rewarded, d.reward_note,
          ROW_NUMBER() OVER (ORDER BY b.correct DESC, b.time_sec ASC, b.at ASC) AS rank
        FROM (${best}) b JOIN distributors d ON d.arn = b.arn)
      WHERE (?3 = '' OR name LIKE ?4 OR arn LIKE ?4 OR city LIKE ?4) ORDER BY rank LIMIT ?5 OFFSET ?6`;
    const b = day || ["", ""];
    const rows = (await DB.prepare(sql).bind(b[0], b[1], q, like, size, off).all()).results;
    if (csv) return csvOut(
      "overall-leaderboard" + (day ? "-" + date : ""),
      ["Rank", "ARN", "Name", "City", "Mobile", "Email", "Crossword best (of 20)", "Crossword time (sec)", "Word Search best (of 15)", "Word Search time (sec)", "Total (of 35)", "Total time (sec)", "Games played", "Last best at (IST)", "ARN source", "Rewarded", "Reward note"],
      rows.map((r) => [r.rank, "ARN-" + r.arn, r.name, r.city, r.mobile, r.email, r.cw, r.cw_time, r.ws, r.ws_time, r.correct, r.time_sec, r.plays, ist(r.at), r.source, r.rewarded ? "Yes" : "No", r.reward_note])
    );
    return json({ ok: true, rows, page, size, game: "", total: 35 });
  }
  if (action === "leaderboard") {
    const lbGame = game;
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
