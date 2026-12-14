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
var POOL = ["09a2A0d62D1a28D0g80A197cD2od1A0p42A1k40D0f9aD1w35D2kf2A2ea7D1p68A1427A1660A07e8A1507D0h04A2d0bD1066D", "1z93A0h63D2ae2A0886D0fb5A2748D2g67A1o1aD186cD1k24A0n06D0rc1A0v80A2003A0i11D2d45A2ebaD0y31A00d8D0145D", "0i92A1764D0e48D0d5aD29b1A0n56D1ld7A2kb8A0572D1cb1D1b63A0x7aA0s43D0ye0A2640A1t41D0312D0922A2205D2i05A", "0bc4A2828D2q64A226bD0j65D0k80A0oe0A2gbcD1f61D2ec9D0ea3A2o25A1h46A1md0D1t60A0t0cD00d3D1q30D0y8aA1eb0A", "0b60A2508D0l80A2a8aD1241A1b1aD0ab6A1kd4A2082D1t07A1u1aA1q36D2k8cD180cD1j01D2p84D0s23D0w10A0u6aA1na0A", "1z93A0c09D2964D0927D1c35A25b0A2q50D0x62A1x9cD1805A0233D2p0bD1s79A1jb5D22e4A1641A1u62D1n67A0049A0v11D", "0d73A2q76D2j1cD0i43A0ja1A13d0A0951D1p26D241aD0314D1g08D0zd8D1qf7A0y80A2964D1edaD1bf0A2d11A2e06A16eaA", "2nb4A0q55D1261A1f0aD1z08D2r12A1h32D23d4A05d7D1a94A1m3aA29f7A1j30A0400D021cD0z46A247bD06dbD1s80A1y80D", "2j94A0l1cD0908D1o52A0o04D1z12D0e2aD2f96D1hc3A1g16D1u81A1ea0A0108A2e22A1n6aA1tc3D0x30A1b30D06e5A03b9D", "0i62A0d69D0906D0j04A1864D2q30A0nc3A2l0aD22c9A2901D24abD0u29A1c62D0389A23e4A2da9A2e23D0y48D0092A2cc6D", "0be3A0q74D19c0A0l51D2771A1713D0k9bD2o97A0h32A2q08D2k10A0025D2r0aD0xa0A0zcaA1w7cD1nf0A1t4aA0ya6D2lb8D", "1i50A0c58D0i93A0q20D0p02D0b26D1ae3A2102A2r1bD1s19A09c2A2k35A019bD1u84D1gb5D2l78A0s04D073aA0r44D0ua0A", "0h81A1208D1k81D1763A0j41A1v28A2h05A2bb0A27a4D1a13D1ud0A18f3A1jb9D26c7A2410A1w10D2e41D1t86D0s46D1ed6D", "0d73A0q04D1876D0ea2A1fd0A0fa0D1h3bD1s78D1d47A1l30A0k02D0w27D10c4D1p82D2400A1w27A0080A01f0A2ka9D1bd8A", "1i80A0i67D0c50D0of4A0j1aD25d2A2ab2A1g42D2937A1114A1p05D2264A2e69A1b50A15b2D0y18D0rbaD0xcaA2lacD0s3cD", "0qc4A1z5bD1o77D1381A0l21D2o30A0j03D1wa9A0k55A1m85D0f0aD0ta9D2h07A143aA0vc4D0138D2900A24f2A1nc0A04c0D", "1373A0q5aD1kc5A1104D2530A2lbcD0230D1xa8A1f13A26c6D0rf4A2232D1m54A1v58A2ce6A0017D0s38D0776D1n09D1t09A", "0e33A1h37D0950A1i01D1a94A257cD2gb9A1o94D1b06D0q13A0df0A1nd7D1gd0A1e20A1874A0x90A01baD1x59D0796D0sd2D", "2jd3A2847D2q45A0i0cD1362A0g90A1713D0o20A1c08D1940D1h85D2c07A02b0A0u49D0rd9D066aD1paaD078aA14baA1vf8A", "0ja2A2856D19c1A0924D2782D0q29D2136A2bf6A2l21A0y01D2e58A2440A1j76A0s41D1ee4A0x03D1m1bD2q03A0rdaD1627D", "0c30A0b08D1a64A1y21D1i14D2016A0p66D0g2cD126aD1db0A2da2D04d0A00b6A18f4A0y16D0sdaA0zd6A1wdcD1td0D0750A", "1z51A2j21D1a55D09c2A2a88D0m20A21acD0f7aD0k43D0104D0s57D1ba0A0801A1va0D0079A1qe6A2dc2D2efaA0re1A1075A", "17a6A0h46D0d6cD2m80A1y55A2803D0e51D0922A2qc5A2f88D0z09D0w59D2205D2pf7A1wc5D1b9aD0rc1A1ve3A1401A0509A", "1z80A1y24D1f62D2064A1310D1a44A1ib0A2j7bD02a5D0cf2A2g37D0740A0n0cD1g28A1ud4A0ra7D2907A0yd4D0sb0D2d23A", "0ic0A0h48D0j90A1i36D2a46A0o1cD1872A2723D0n0aD1r17A01e3A0b10D2e32A1sb1D15c9D07c3D0288A1m6aD1pe8A0v53A", "1i60A1947D0hb3A1o10D0b40A1794D01baD1d86A0xd9A0n02D1v01A03f3A1c90A1q16D079bD2p2bD2r91D1b39A2616A0z08D", "1za3A2557D0i4aD0j80A1110D0m30A1705D2002A2l52D1x18D088cD1423D29d2A1t18A0w59A05b2D2gc5D21f3A0y50A15daA", "1292A0b1aD0g46D0j50A1924A0q72D2920D0mf1A0f9bD2l1cD25d0A1474A2g88D1p04D2603A15daA1ca0D0732D2fb4A1x7aA", "0o80A0f46D0p62A2r96A0e60D2c48D1k43A0b4cD011aD268aD0319A29b5A0hd0A2a23D1g05D0va2D15d3D1tf2A1p14A0u21A", "1i60A0a00D2n29D2h26D0m00A0p42D0420A2d49A2p91A0l44D1n6bD0ee1A26c6D0r3cD1587A2g44A1qc6A2cc1D16a7D1x28A", "25a0A1k80D1h46D2o66A2029D0o41A1i21A2p88D1z44D0772A00d2A1u4bD0ac6A0racD1l07D0s05D1c01A1mbaD1698A1j84A", "2m44A1i35D0gd0A0a97D18a5A0t0cD2738D0d61D1s70A1j53D1g0aD1677A0sf7A2kf1A2j7bD1ucaA0r99D06b3D141aA2105A", "1i60A0g48D092bD0q90A2r25A0f92D1y96D0oc5A1c20D2q02D04f3A1pcaD1vd1A0r01A0708D2d44D2c06A1e90D0546A10eaA", "1370A1z61D0ae0A1k16D2a23A2m41A0da1A04a9D0032D2d97D24c0A02d8A1508D1scbD1lf8A0124D2p5aD1p69A1ua4D2k89A", "2j84A2a87D2md1A0j29D0c5cD0g40A0t25A1tc1D1f20D1922D0s05D0l02A2b64D1w46D26a1A2ec5D1420A1m68A0reaA16b6A", "0q74A0c1bD1y44D2337A0a50A2108D0i20D0452D29a6A0899D0p02A1hc4A1ae2A0702D2ea0A1e5aA1b46D1pc4D0122A14d2D", "1i21A1208D1z40A0l42D2m03A1h24D1gc0A0190A0o95A02c4D0f40D1t9aD0xf3A0u2bD2od4A2d68A22b8D0786D0r5aD1x64A", "0ma0A1i08D0c60A0o61D2333A1184A216cD0k12A27a6D1bc0A1t02D0t10D0s08A2c15D07f5A1u0aD00c2D1e2aA18d5A0xc0D", "0c92A1z35D1972D2n43A281aD2916A2o88D0pe0A1db1A2103D1q74A0169A058cD14c0D2c01A0vd8A1u37D2g20A0b20D004cD", "0md0A1k69D0f86A172bD1895D24a1A0h07D2mf0A1a40A0q01D1d10A0333D2k07A0xb8A1o26A0r69A0y93D1535D06b0D0ud1D", "1zd0A2556D0ma3A0d3aD1f52A0k81D03c3D1904D2031A2e7aA0p02D0zb0A2m08D1518A1nacD0if2A1p06D1w5aA1x84A2o0cD", "0h61A2n49D1z64D0gd3A2habD1727D0t90A1330A1pa8A08f2A1m52D2405D0386A1203A0f0cD1s11D1u90D1eb0A00b1D0sfaA", "0i51A0l47D0g51D12d3A1y13D1f7cD0o84A0c22A1j1aD2d90A20aaD27b3A0r05D1ud5D0159D2k05A16c0A061cD1vf3A1mfaA", "0g23A0c25D0q18D1f60A0h1aD17b5A1o51D2987A1wb8D15a0A2l03D0u80A1406D165aA1t05A2ebbD1v7cD0731A1b47A0611D", "1a73A0i2aD0gb2A1k07D1174D0cf1A0k46A2n21A0dd0A1s03D0o01D0y05D1y70D2650A1b1cD0v99A1p92A1e8cD2ebbD2k07A", "1980A0m04D2822A0g50D2n46D1301A0808D1k2cD0t82D2rb4A26a8D2db4D2o1aD009aA15d7A14d9D0ye4A06f7A1n42A0s62A", "0l11A0g06D2852A0944D25e0A2r96A0k49D0t9bD27c2A1j82A1a70D220aD1608D0478A1432D1rc9A0u01D1v04D0z40A2ea0A", "0g10A0i01D1907D0d60A1a34D2nb3A2g09D0487A02b9D2ed7A2ce9A1wdcD01b5D1n90A1x43A1v83A1gb3D1ef2A1p90D29a7D", "1ib1A0i46D0hd3A1a61D0j73A0m09D1c90A1h3bD1y23A2307A0rd3D1q24D0u42A1bf2A2l98A16d7D1t0cD1j48A2edaD0z05D", "0960A1108D0l80A0p13A2a84D1y01D0eb2A2314D02d4A2980D2136A0ta2D0sf0A1420A1b5aD1w5aA074cD2kb9D24e8A279cD", "28b0A1z29D0j93A2181D2927A2775D140bD0806A1o33D1850A0046D2p5bD1q32A0y50D0466A2lb8D17e3A15d3D0vf0A0u48A", "0ia2A0939D0h74A0ld1A1a06D0o50A294cD20a4D1pf1A0140D2l33A1i01A0xb1D2272D1590A1uc6D1ncbD0203D0w21A1448A", "0qc3A0d5aD2q75D0b80A0l31D1y54A2707D1w7aA1722A1ga3A2r5cD0m02A1n63D0vc3D2da9A1lb8D1u40A1se5A1p0bD0u03D", "0i83A1i05D1102A1d02D2f08D28a1A076bD2447A0b79D0ua2D2ce7A0rabD1454A1t24A1w2bD00c1A2630A0563D2120D29c6A", "0p50A1326D0m73A2p4aD1h30A0b1cD0k90A0t94D1q00D1ve4A1b70D2478D1uc6D0v22D0za6A1s04D0329A2n03A2cd6A0u48A", "2560A0d12D2q42A1138D0f30D1lb4A2810A1h92A2lb6D1kd2A1td9D2da8A0waaD1605D2478A076cD106aD0r1aD1w2aA14e9A", "1280A2q30D0o44D2507D2a66A1f03A2m0bD1142D24c1A0z3aA0h59D1x35A1la6A1uc1D18e0A1604D00c3D2dc9A1bcbD07d7A", "1h44A2h07D0a24D1784A2f89D2gc6A0la2A2832D27a4D1430A0516A1g20D2q5cD1yf1A2e4aD0y87D1ec0A07b0D0s5aA1m68A", "1280A1944D09c0A0b08D2526D2r32D1gaaD1ae3A0730A2310D1xa9A1524A1u17A2ka3A0r05D1n68A14b1D2210A16c3D2i2aD", "1z40A2j09D1i46D0ae5A2727A0934D0e70A0j02A1k62D0wc6A0x22D26d1A0q2cD1j00D2170D2kbbD1ma8D2e88A1ucaA0420A", "0l50A1i44D0b41D1y07D0qe3A0e15A12a3A009cD1v84A27c4A1688D1e37A0vc9D041bD1x39D1015D0z70A0288A0y6bD1g21A", "0992A0d57D2m1aD2jc2A2552A2q82D0c0cD1g16A0nb5D1c22D0831A24baD1be0A0ve9A0u55D0ydcD1v08D1080A14a0A0r60A", "1i90A0d64D0q4aD1a64A1922D2q20A0hf4A1897D2170D0zb9A1p46D1l38D0w42A1506D2a00A1ee2A0rd6A1x46A2k4cD1b20D", "0lb2A2n73D257aD0kd5A0915D0h50A1h10A1d73A2141D00d5D0o34A167aA200aD1gf8A0w03D0y97D1n10D0z5cD1w19A2d95A", "0m43A2n0aD2524A0p43D0ja0A1a68D0de3A0nbaD0b50D1p86A0465A1h4cD166aA079aA1b95D10c0A0zd4D1m08A0r0cD0s28D", "0ga2A0l0aD1267D0k61A0hc0A0334D2232D1qf5A0j14A1u65D1r93D1m79A2b36A00c4D16c2D0w59A0261D0ze0A0t40A2fabD", "0972A0j7aD1102D1a20A2n02A177cD0t42A2l66D0b58D1lf7A0o64D2800D1sb1A29a2D03d7A1k0bD0x49A2ef1A1t2aA1x24D", "0l81A0h5bD2j04D12d3A0c02D1da4D1qa8A0j24A2d26D23a6D2109D0607A0y20A1m6aA1tf6A1j0cD1v20D0s00A2479D0444A", "2j74A1269D24d8A2r76D2544D1d52A0sc4A1cbbD264cD1e5aA1692A2112D1o82D1m60A0t11A2g05D1se0A1rf6A0na0D2o0aD", "0c82A1h5aD2804D0j01A1k53A1y31A0i62D1f76D0fd6A12f2A1u48D2c88D26c0A1n09D2i90D2h7cD1m22D1j28A0y70A07a8A", "0c90A2812D2112A2m75D2r40D0a39D11d4A0q44A17f0A2eccD2q0cD1wd8D2266A2gc0D2kb2A2404D062aA0rb7D0vf8A1x20A", "0db1A0935D0i52D2q34A0b7aD0hf3A0fd1A241aD2d17A2378D0z61A1465A1ndaA0q6cD2g07D0v90A1w70D2h02A0u38D1m02D", "0g42A1z22D1848D2r70A1a1bD2m21A2940D0j76D28e2A1l67A2pc4A0xdaD1507D0n06A0794A00b0A1n04D0y8aA1p74D14b0D", "0j70A1237D2r61D2m44A0b0bD1735D0db3A0218A0069A2ia4D0me0A2d97A1549D2g90A1453D26abD2edaA1e08D2703A0y03D", "0981A190aD1174D1826A21f2A1206D0o42A2q71D2668A0ec3A1ea7D0132D2r89D100aA2ge8A0w24D0va9A00acD2ea0A1vdbD", "0i72A2859D0h57D0k43D0p15D0j12A2nd5A0ta0A2o9bD0g40D0z08D26a9A2mf2A1j3bD1u4aA0ua2D0035A2g02D0500A15c2A", "1i70A1266D0e41D0p41A0h23D2nc4A0lf2A0j0aD1o04A01a8D0s5aA0udcD1uabD22c2D1408D15e0A0728A0t0cD2da8A2la0A", "28c2A0g57D1979D1f55A0l33D237bD0oa3A0k32A2660A1b2bD0j20D0z82A1029A1ce6A0205D0717D1e04A0055D150aD1r08A", "28c2A1h88D0e8bD2775D1ya2A2f81A0b01D1350A1b27D0327A2i10A2o1aD11e1A0u05D145aA0z30A105cD1m03D0708D16aaA", "0l51A0b51D0g80A2q86D0ia3A2pacD29a3D2la9D0222D1j32A0h2bD1m3aA1588D0qf0A2718D0416A0104D0uc8A0t00A1nb1A", "1i91A0b67D1k63A2724D280cD1d18A2od4A0q72D2a43A04c5D1cb6A1820A0w20D1w01D2eb0A26e0A0r85D2k8aD0y01A1md0D", "2594A1847D2j73A2n50A0k02D2o99D2l10A1j31A1c3bD1a40D0755D1ye6A0bc2A05a2D2kc6D2db4D0u3aA0se2A0x00D1t80A", "1ib1A0l12D1175D0i12A2mf1A0d4aD0t68D2950A1591A1h7cD1r59A1900D1p07D0bd0A0r35D1078A000bD0v09D1t84A0y20A", "12f2A0p85D09d2A1k6bD0ia0A2821D0g29D1j38A0v51A0n13D1633A0683D01b9A1087A1m70A1b0cD1g56A02c3D1t47D0405D", "0l82A1k56D194bD1z62D0g19D1l27A1r60A1jf0A0va1A1f03D2c22A1n41D1w15D2lc5A04d1A03a8A1c00A0r0bD1b84D01c8D", "1a62A0a64D1382A1g29D2541A1f88D0n02D06b2A0727D1x24D1ec7A1ca8A1v01A0j5cD1qe6A0z8aD1520A0010D0239A1n1cD", "2540A1a16D1i44D13f2A0h60A0vc8D0k86A2q3cD1k60D02d7A038aD1td0A065aA0sb2A0xb9A1c08D2242D1y10A0r04D1402D", "0c41A0915D2h03D2992A1h17D2f67A1u41D1ob0A2i39D02b4D1le2A0ya1D176bD1p17A15aaA2lc8A26a8D2ed6D0760A1gf6A", "0p25A1a05D0q63A2369D1300A2r43D192bD1167D0dd3A1rc4D26cbD1vfaA1427D0s91A2q61D1x02D0r4aA0uf2A1tc0A0ya7A", "2871A0b01D0i69D0mc2A0ca2A0l10A0kf3A2a50A2l31A2k7bD2b0aD2047A1607D2ee9A10c2D1m4cD2495D0r0aA0s0cD1w38D", "1i81A0m1aD1904D0q17D0e52D2q85D0df0A1k1cD1sc8D26a9A0r23A0xa1A0y6aA1004A2od7A0v39A2e46A04c0D07ccD0sd3D", "1i70A2j26D0b41A2a71D2mc1A1cb9D2302D1qa1A0h2bD19e2A2h04D2l98A1m04A0y78D2008D1w08A0620A005aA1na4D0r50D", "0i71A2174D2qa0A2971D1h29D0g67D0248A2gf6A1826A1r0cD2kc9D0326D1053D1o30A15c0A1v07D0405A0s0aD0rc9A1g50A", "0lb0A1g93D0m45D0g42A0j77D0k81D2n03D2f23A0af5A2649D2795A0w01A1r68A00d3A1t80A2ld7A1q50D1w01D0r07D156bD", "1a93A0d17D0m31A2f05D2n8bD1j17A0j01D2a73A2d57A2qe5A2kb8D1b50A1ucaA1n0bD07c6D2o93D1ed2A0f00A1x19D2e74D", "1i71A0c41D093cD0q07D0hb4A2q53A11d4A0j10A1n74D0yd8D0t03D2pf5A0zc0A2e10D1sa0A1g35A0099D05e0A1055D1596D", "0l60A1942D0p26D2534A2a64D2859D2q0cD2id5A1o30D1b14D2g21A1uc6D1xb9A0rf9A1619D1440A00c0A1e18A1j8bD1d98A", "1a60A1y40D0q35D1i47D1of5A1ld5A1gb9D2n12D0v20A0s47A2487A2r6bD0x28D0426A1w80A1xb3A1t79D1609D2a04A1u00D", "2q14A2m1aD0a16D0i92A2494D28d1A1h08D2pb3A0zc9D0097D1575A1w14D147aA0x72D203cD2d70A0k20D1v32A2c50A1n48A", "11b4A2m3aD2a35A0p56D1370A24b8D2n51A2d71D2pd7A296cD0b03D0c11A2rf6A0294D0z78D0w31D1nc2A26b2D0re0A0y31A", "0j61A0l36D0b13D19b3A2o45A1711D1h89D240aD1c13A08d6A0n28A0u99A10b3D222cD1u85A0x0aA2l90A16dbD0z80D0049D", "0la2A0905D1z33D197aD0b00A0k35A179cD0fe7A2hc5A1q1bD2d85A00c1A0428D1c00D15c2D1pe1A0y87D0551A1w81A0r71D", "0k72A2517D0h32D2q54A2327A0i1bD1qa9A2491A2d24D26a9D1hc6A1409D2o94D07e3A1n49D0z7aA0u60A1j30D2k32A2ecbD", "0l92A1i03D1165D285bD1ae0A0k23A21a1D2743A2473A2f79D1g01A1cb7D01b0A1p59A0360A1n19D1s41D1udaA2b0cD1007D", "2570A1233D0qc1A0i20D0ta9D0o27D0gf3A0ka5A1y26A0445D190aD1t8aA0w69A02a5D1s42A160cD2249A07dcD15abD0608A", "2n65A2j47D0j91A1f6bD2r82D1l46A2194D1c0aD0z28A07e0A1eaaA2i05A1mb7A1xc2A2e1aA1s05D2cc0D1w4cD1db9D1n49D", "1ib0A2823D0l30D0b93A2321A0d43A0366D2p0bD1jb5D21e2A2q7aD1d29D1xd7D1n0aA0w7aA10d9A0r65A0778D2g37D1672A", "28c2A1i26D0k62A2m02D0h7bD0ma0A2380D2630A1q79D0ff6A1v25A1k00A2p45A07c2D0r4aD1620D0w85A0029D0494D1s80A", "0k96A0q7cD176aD0i71A1i33D0l30A0tb3A2c61D2200D1g52A1he3A2k08D0r08A14d5D2ebaA0305D002aD1s00A1t4aA2d02D", "19c1A2f97D0f84D2a96A2j6cD2i92D0k36D1k30A2b23D1q99D1s65A0e11D1t7aA0xe0A1na0A1e17D1627A0z09D2ge9A1v15A", "0c42A0b14D2529D1347D0l22D0k21A1c0bD1s71A1j97A0s69A0f9bD1he6A2bb0A2h06A1tcaA0rb0D1501D0zd9D1629A0nb4D", "11c1A0l49D1885D0m52A083bD2790A1g22D2n22A2me4A0s70D0yb2D1v85A1b08D07a7D1i00A0v44D1sccD003aA0r40A1589A", "28c2A0m43D2q86D2r96A0e3aD0f4cD0ke6A1b67A0o08D0491A2341A2d31D1tc8D1v16A2025D1x91D0788D08f0A2608A1023A", "0m91A1a5aD2818D0b11A0931A2ad6A1o93D1y56D124cD1471D2ke0A04b3A2rf3A1q75A0wd1D2g0bD0v33D1t70A0140D0u0aA", "0c80A2802D0m16D1114A0954D0i60D0b58D1c34A2gd7A2l56A04b8A1x40A2re0A1s10D1wc2D057aD1b0cD0sdaD0z7aA0xfaA", "1f86A1177D2m3cD0oa1A2j19D0kd2A2ff3A1d18A1y51D1l56A2d50A0i31A2e83D2201D1s01A03b7A2iaaD0yc2D0w0bD0v06D", "1za3A1224D0q5bD0a63A0m30A1769D0n07D2n86D0o01A1be4A2q10D0v22D1670A1uc5A075aA1517A01c9A0019D0rd4D0f0cD", "1i81A0g29D0l42D2f36A0j04D2pc0A2062A0nb0D2702A2b6bD1ra6A1w02D2la7D0x40A1pc4D1b40D2gd6A0sd9D1mf4A03f9A", "1993A1116D186bD1h71A1a73D2o22A0qc0A2480D0n69D0f42A2me3A1ed9D0x04D1ncaA0uc1D1602D0s69A2i1aD1d18A1500A", "0m60A0j07D1313D2p83A1785D0a43A2a06A0k0bD0cc2A2o30D0scbD0721A1s15D1ya4A20a8D10a2D0z3aA1he0A1401D06a0A", "0la1A1z36D2n62D0i1bD2i16A0904D1179D1f30A03d8A2l01A0x07D0jf4A1o20D1tc1A1p49A1e6aA1s64A1609D07d4D0s22D", "0980A0c5aD0i08D1824A1zd3A2576D2ff2A1200D1f73D0b7cD2l06A0r14D2k46A07c8D10b2A0x20A2g22D1u5aA1500A1v3cD", "09a0A0q46D0d68D2o41A0o70A0h4aD0v91D2je4A2c24D0g23A131cD10c0A0606D157aA1e93D2d09D1621D2g08A1xc4A2ebaA", "0g40A1313D0j49D2a86A1d35D1727D2ka8A25c2A0m01D1sc4D27e2A2e69A211bD1g18A0z93A0u81A1n7cD15a2D0rb0A0scaD", "1i71A1z36D0g2bD1a30A0i58D2p51D13e1A1p91A0s2aA1q04D1hb5A0x54A1lb3D2d49A1c12A100cD1n50A0r0aD0400D03c1D", "0m90A1i16D0l08D13c4A1a42A2851D0t23A0x84D2d3aD0p5cD2kd0A0744D0270A2bf1A1baaD0w23D1xb1A2g08A1404D1502A", "0i91A1a3aD0g55D0b62A2093D2gc0A2ad5A15dbD2p28D1j24A1r87D2of7A0xa0D2ec1D0s8aA114cD0105D0f00A0r46A1638A", "0c80A2n46D0t80D1761A2509D1a11A1953D1ga5A1l38A2q0cD18d0A1ud4D2rf2A1v06D0304D07d8D0132A1458A16a9D0xb2A", "1i70A1301D0k37D2j94A1874D1z10A0ld0A11b0A22c9D0n9cD0249D1g33A232bD1vd2D2if4A0s35D0r9aD1449A0v50A1wf0A", "0q74A2n04D0m40A1z02D0t46D2796A2214A1797D0yc7A2re4A1940D1q19D02b0A0v9bD1t06D1539A1sc4D163bD0x20A0u00A", "28e1A095aD2m84A1324D0h1cD0ic3A0e40A1q69A1e26D1s77D2140D153aA0a02D0p02A14c1D0020A0z09D1nbcD0u92A1m64A", "1i70A0g58D0i22D0c30A2855D19a4A1o8cD0fe7A2c57A1u26D1tdaD0yd3A0z90A1c04D0208D0502A2d10D0n06A1mc7A0rc3D", "09b2A115aD1237D0g22D2b70A0o34A2j10D2m7cD1gd8A2k0aD1v15D0ff7A0217A2764D0455A1p50A2d97A0r0aA14b5D0n0cD", "0m61A1i3aD0a61D2ic6A2q45A01a7D00e8A0953D2le2A1q89A0n0cD1x8cD1w66D2da7A1b19A0y45D0785A1427D24c0A1085D", "2840A0j05D0822A0h4aD0la2A2b9cD0fc5A2140D1e83A1o17D1s03A14c8D20e4A0s92D2288A1u63D0y63A1069A01c6D0rd4D", "0m60A1a40D1928D0j34A0e83A1y02D2a86D2501A181bD15a0A1ne5A1m84D0ic2A2cc3D00bbD1ta8A2d36D1421A06e1A16a9D", "0m51A2j1aD0h94A0p78D13e0A0k91D0l11A1g86D1s02D2a8cD1134A2ca0A0vc3A1036D07d8A2edaD0u52D1515D0n71A0030A", "0c52A1y43D1k0aD0971A0d01A2p35D1z61D2kd0A0448D2o26A26f0A2e79D064cD2i77D20b5A03b5D1re4A1u03D1v21A07b0A", "0i40A1231D2q23D2583A0m06D0o2bD0jb1A2g38D2db3D0le1A2n01A15d9D1rcbD1425A0189D005aA2ca9A162aA1ma5D0u71A", "0i93A2397D1ae3A0c19D1z32A1gb5D0q72A0pc0A1m56D0t02D0s75D1q7cD1058A1w02A0u54D0k15A1sc1D2kcbD0740A1x20A", "1za0A1i08D2j63A1l2bD2n81D1h53D1c04A0j30A0348A2186D2g20D1mc4A2pe0A2488A0613D0o7cD00caA1ebaD0zd3D0wc0A", "1z61A1261D280aD0j43A08f1A1o94D1k85A0vc6D00a4A0l11A0r03D2l7cD16d4A14b0A0x06D2c01D1w81A1ec6A2618D1588D", "0l32A1i3aD2892A2566D2m2cD1zc3A0he0A0307D2g32D0k12A1v34D0r60A2b60D04ccD0v57A1mb0A16d1D0z74D0740A1078A", "0m50A1320D2j07D2583A2m4bD1ca8A2206A17c6A0w44D1t73D2r24A2da9D1vb6D1632D104aA24d2A05a0A0va4D1wd2D09f0A", "2841A0m35D0i48D0hc0A0j11D1i1aD2h27A1y23D2673A1da2A050cD1ncaA0ua3D1z5cD02c4D2lf4A1qe9A1me2A0rc0D2d87A", "2561A1939D0k96A2b25D0f4bD2g97D0803D2362D26c4A1z03A0680A1na0A1o07D1mb4D2c40A0021A1q49A0u0bD2a9cD0592A", "0ca2A0m68D1z45D0h42A2a22D0q20A1hd5A2jf4A2b6bD0t0aD03a2D1t71A1y06A0w04D1nd0A0o80D1002A1j88A0710D2o0cD", "1i61A0p13D0b57D2085A08d6A0c31D29a9D1f33A0i10A231cD06d0A0lf1A04b0A1w85D2cb9A1x2aA0s00D2kc4D0y4aD0v07D", "0m82A1i07D2m59D1k21A2r42A12d3A1l73D1h8bD1na3A1z01A2gb0A05d6D1o80D0xc4D1r66A2e42D1e44D1p0aD102aA1659A", "0i63A1966D110bD2pd5A1z43D2b37A1f58D1c18A0n96A1q41A1td9D2641D2ga0A1482A0391D0412D29b6A0a10A1604D1v06D", "09b1A285aD0cd2A0i31D1240A0q17D0n84A2313D1j45D0490A1h26A1wd2D1n09D2d12A0of1A0j0cD26a5D1x65A05ccD1e8aA", "0h70A2m14D1k70D0c42A1776D0d38D0q1bD1g13A2572D0x8aA27f1A0rc8A1e07D0ya6A2paaD1022D1teaA2ed2A1x29A0wb4D", "0m23A1a03D1k60A0a1bD2955D1y01A25a1A0o49D0499A2g97D0y91D19c4A1xccD1wc6D148cD1q40A0wbaD0ve6A1s83A2i46A", "1a43A2m08D0g0bD1h82A0m45D0lb0A0nb8D29e7A0462A0sb3D1cacD1311A1ra1D1x99D0233D1406D0u0aA0v30A0r6aA008aA", "0j94A1z64D280cD09f0A1y26A27a2D2r66D2o8aD0o19D1h90D20b6A2a43A0zd7D2281A1x62D1j60A0u23D07d9A0166A0531A", "0ca2A2j25D0q24A2m6bD1k70A0t0cD2f45A2re5A0e00D1g32D1x09D2800A0r92D1n7aA2k89D1vc7D2dc5A1tcaA1q47D1567A", "1z43A1a0cD0q48D0g60A2jb3A230aD2o51D1d16A137aD2ba6D0yd9A1691A1x06D2ee5A1e04A2923D0521A2d46D0ub3D0xc1A", "0pa4A0l48D1170A2f33D2j05D12c1A29e6A132bD0t03A1la2D1ve1A1x60D0z57A0739A0107D1t8aA1419D2edbD0324A16a6D", "0990A0j75D1z09D2qe1A1o26A0227D28b0A2473D0v59A1a03A0198D2m10D0rd1D0n50A104cD1l77A1532D0010A1m45A2kbaD", "1994A1z2aD0c07D1k41A2j5cD1i00A2i65D0i21A0n61A22b2A11d4A1md9D1q42D2edbD0v92D15c0A14d5D1v90A1eb8A00b0D", "1i50A2m01D2f81A1j2aD0l34D0mc3A0ja0A0e8cD2d28D03c9D2ge7A1100A1u30A0x46D1s78D148aA008aD1ra1D0726A1nd0A", "1o92A0b48D0kc3A1z04D1703A2a46D0a21A2k66A0462D15c9D1ge8A20abD00c3D1642A1wbaA1ee1A1p01D0y70A0109D0d40D", "1i81A1k37D2m72D0e30A0a6cD20a0A1h5aD1p84D07f0A1r64A0re2A0016D1ua0D2i02D0i11A0309D0s51A2ed4D1gf4A2rd4A", "0c62A0l54D1k06D0ac0A0b5aD0f23A2j00A1b62D0387A23a0D18e2A1sb7A0wa8D0r9aA158cD1ra3A04c2D2f1cD0sc6D2c45A", "1384A2j65D0q60A117aD125cD0ea1A0n26D20e2A0193D0l32A2381D2d04D1u40D2q03A0512D2kc5A1r59A0u3bD1vf9A1sc0A", "1974A2825D0j08D2ja0A0t24A0d62D0m3aD1sc7A1102A2kf2A0e3cD00e0A1461A1004D0480A2dc9D1d02D0z31A1bc0D1x80D", "0c62A0d5aD0l58D1a15D18f2A2o15A0m02D0ad2A2135A0reaA1n70A2edcD26c8A1v8aA0e10D10d2D15e0A00b4D1qc0D2f1cD", "1za0A0d37D1a73D11e2A1941A1o89D2980D2r09D2767A1bc2A1d35D2321D0423D2i3bD0t05A0w60A1x82A0728A2gb9A1g9cD", "0g11A0b02D1h06D2114D1i09D0i93A2h6cD25b2A1975D0ke5A1w49A2e52A1p70A02b2D1ud8D0850D1qcbD1n30A1xd1A1ef3A", "2m74A1208D1a02A0j7cD1330A0821D220aD1y56A142aA0u96A1b5aD2c0cD2jc4A0qe4A1064D1xa4D00a2A1g03D1jb9D1w60A", "1950A1a03D2h05D1172A2076D1q28D2o95A0ab1A2la3D0099D1pb9A1c3aD07d1A2711D2j4cD10d1D1re3A1627A1m05A0w11A", "1i90A1201D1z60A0d64D1o16D0cd2A1h14A04b2D1l33A0a7bD27b7A16d6D1q39D0x10A1790D0v48A152bD2of6A0yc0A1x14D", "1z71A0b73D0i05D1i21A0je0A2549D0f22D0t0bD1lb6A1h80D0za2A2l03A1t54A0v98A1009D0340A1e8bD1da7D0x40D2ec3A", "28b2A0q33D1a78D0b91A1l8bD22f8A0kd2A0d05D0e10A2035A2g60A2319D2l31D00d2D1r58A26f1A0wd6D1m02D1n4bD1x41A", "1262A0c39D0957D0g33A11f4A1cc5A1d04D0u1bD0v84A1v64D2m52D1h13A0sb5D22a9A1o9bD07d0A2oa0D2c16D2e91A1ef0A", "0m70A2m44D2rc1A0g16D0l21A27a1D1y56A2o01D283cD0oe1A1s99A1e59D0ybaA1519D2gb7D1wbaD1q00A1g40A1xc5D0u92A", "1z73A0e2aD0h2cD2890A2561D1854A1c97D0pc5A0t04D0o31A0vb0A0r17D1m21D1x36D1gbaD2d01A04d1A1bf8A1060A1u58D", "1i70A0j20D1266D0fd2A2n12D0932A1ff0A2i69D135bD260cD0n15D2ha2D05b1A2g27D071aD1ncaA04a8A14b5A1x11A0618A", "0b41A1327D1a80A0864D0ic0A0o99D0t72D0270D23e4A0c22A241bD2d49D1506D1q04A0y22D1v79A2gc0D0sf0A0ud9A1n63A", "1z53A1719D1a14A0a4bD1i43D1oa6A20c3A1mc8D08f1A0156D1u75A1t0bD0i61D0r41A0535D0z35A1qd8A1xdbD1s70A2eacD", "1182A2j05D1a41A1o08D0h63D13b1A10a7D0w22D2ne1A0v07A0125A07d8D0367A0420A0y01D0xd5D2ef8A1w01A2k5aD2g91D", "0972A2q15D0q50A2f77D27b6A204cD0j7aD1ze2A1133A2l09D2g0bD0f93D0206A0y37D07a1A1w30D2ed8D24c1A1013A1696A", "1354A0i27D2820A0d22D1920D2ra4A2a0aD2o86A0ta9D11e2A1q08A1pc4D1u03D0x03A0z5cD1nc4A2e55D22c8A0s50A0784D", "0q40A0m38D1795A2831D2ib0A0g0bD1d35D1b33D2d29A0ub8A2oa4D1j58A2h06A2rf2A15baD2374A1m06D14daA1ed6D2cbcD", "2ja3A0g15D1772A0q53D1k20A256bD0fa6D0d38D27f4A0v53A2202D1m91A1d00A01c1A2b20D1r47A106aA1cb1D0007D1ud9D", "0971A1a3aD0m48D19d0A0p24D1d32A2n80D1ba8A1z66D1y92D1m12D00f4A075aA1x16D1q39A1h16A1652D1vb4A1408D1550A", "0m53A1306D1a70A0q0bD0813A1z30D0g38D2qb3A0nb6D0ie0A0y98A1l44D1ud1D1n2aA2d93D0x7aA1495D070aA1513D2e40A", "0la2A2q6bD0i47D0j51A0k03D2p02A1o72D0330A1y99D0td4A0o09D1t81A10d5D1q09A0u49A0xf5A1g74A2a25D2d00D040cD", "1id1A0i42D0k41A1y05D0ca0A0j5cD0v87D1b17D1260A2k03A2q19D2p94D02c6D059aD0319A1c23A0rc8D0wf5A1039A1u85A", "0l92A0c17D0j4aD1z30A0g1cD2r12A0e00D1154D1f72D26c9A0sd4A1t63A0z76A0xd6D1kf2A0ud0A1qc9D051aA2ccbD1xb0D", "0g61A2536D0m83A1269D086cD0940A2q63D1dd1A2181D261aD1y15A2402D1t21A1w02A1vb5A0vb7D0sd9A0ydbD0ub1A0708D", "2m94A0e2bD2788D1i60A0861D2ic1A1x81A1l20D2d38D2p95D1qc8A26bbD1732A0717D0n36D2k02D0w11A1017A1m4aA15eaA", "1i60A1a01D2a30A1h63D13b2A0f88D213aD08d5A1nd7D0mf0A0900A0026D0ta5D0r57D1626A0149A0v55D2dcbD0x92A0796A", "0c72A1914D0q4bD0946D28d0A2j28D1yb0A2720A1nd9D0g00D0s52D2kf8A1e92A2g00A2327A21a1D0x60A000cD26b9A0ud4D", "2m60A1108D1f66D2j30A1z61D2a13A0kb6A0o8cD2od0A1o83A1x10D01d9A0yc4D2ed9D0453D1v9aA2448A1p3aD02a0A073cD", "28a0A0919D0o93D2hc0A1261A1107D0lf0A1s52D2736A1480D1x45D2684A0205A1w1bD2d19A1605D0udaD0rd8D0z23A0080A", "0c61A1i45D0qe0A1z0aD0f41A2957D2g19A0361D0z93A0n1cD1nd2D01c7D1r11D0x20A2699A217cD10b3A0249A07d0D27c5A", "1i91A0q27D2511D0h44A1973A0p73D1kc1A2d30A0f0aD1a04A1h9cD17e6A1013D0sb5D0zbaA1x7bD1m35D1411A0726A2kc1D", "0qd2A1k89D2m82A0p32D1zf0A0i25D0b0aD08a4A1l18A0k90D2638A2d64A1n6aA1r5cD1p30A1490A1s00D0s47D150cD1xb3D", "0990A1a68D0c0aD0l32A1z65D1d78A2od4A2013D2j7cD0g00D07b4A1r1cD1nf5A0408A1882D1u13A1536D0rfaA1xd0A26c0D", "0g60A0859D0d42D0c57D0i24D2be3A1z22A1g08D1m06A1w44A0u50D14a9A0t9bD0479A0yb0A1559A0s90D000bD0381A1xc5D", "0990A0c0aD1333D1i47D0dd0A1g38A1af3A2535D2ed4D1f3cD1wb7A0b10D0119A26b1D1p70A1c10A0nbbD1v04D0x04A0267A", "0q54A0g09D1883A0e26D2p2bD2q83D0td0A19b0A0p20A2i21D26a8D0304D2o07A0yd5D1bd7A0791A1qbaD2cf5A1m50A1ud0D", "1ia1A0i53D1356D1873A1j9aD0h5cD24c0A2k71D0yc0D27a8D0551A1me7A1f19D2236A1o15A1x17D2f02D2e02A1ne2A1s31A", "0i33A0p36D0e0cD2m80A2r58D2j51D1h04D1y1aD0sd1A0t12A1ra0A1cb7A0y5aA02baD2fe7A2g8bD05dcD0wd3D1mf1A0f53A", "1i60A0d38D2q64D0i31A2pc3A2g91A0k36D1q1aD1b50D1y15A2201D2oa7A0vacD1x4aA0784A1jb6D1le5A0207D1s01A2ed9D", "1z72A1924D1302D08a2A2f49D2634A1c50A093bD0dc3A0630A22c8D2qe2A2g07D0v77D0f00A14aaA2e17A0rd2D0b50D0z56D", "2573A0d24D0j79D2cd9A1z20A0t08D1h66D0bf3A1006A0820D2p5bD1u44A1n40A1cc5A1b58A0yd4D1qa1A0502D1682D1wccD", "0l92A1a4aD0o35D2b73A0e03D2794D0ad0A0q7cD2635A0703A2h78D1p10A0f96D03e9A1e41A2p07D0v41D1449A2oa0D1f16A", "0c51A1d27D2m14D2991A0n72A1a0aD1p13A1c91D17d1A09b0A2r01D1o99D1t79A102aA25f3A2e18A2kcbD2d0cD1593D0795D", "2860A0b06D0j10A1k6aD1780A2m38D2pd6A2e10D10c7D2d85D04a3A1q14D1s41A2160D1ta3D0rdbD01b8A1638A008aA15faA", "2jf3A1i47D1k65A280cD190aD0ed2A2na3A2942A0283D1o12D0v11A0z91A1t04D03b0A2gcbD0ra0D2e61A0785D1085A1e99D", "0dd1A1k88D283aD0l41A1z62D1f80A1175D1e6aA1t6cD1q60A2306D1nf8A1g23A1of0A1y06A1wb0A0ra0D0x21D1m03D0138D", "2862A092bD0848D1f42A1h26A2bc7A1a64D17b0A2f70D0pe3A2n92A1x07D0z19D0v13D1621A1l04A1t11D15c8D1mccD074aA", "1zb3A2579D0e7cD2md1A24b1D2bf5A1g75A1906D0m21A0q12D1c04D2106A0x81A0250A1040D0va7D0u46A042aD1q59A01b4D", "1ac4A2574D0ma3A0277D1he0A1i41D1b40A2q6bD1020D2120A0077A1pc8D1818D1x48A0318A0r02D1543D07c6D0s53A1490A", "0992A2806D1971A1o4cD0g02D0225A2g44D2578D1020A1qc7A1j18D0ff4A0600D0500A0v94D164aA1t3aD2kb2A07d5D1p04A", "0l82A2803D2j5cD0h52A0p03A1k79D1h57D2935D09e0A1170D1bc3D03c3A2g35A0ra3A0xc8A1009D0yb0A14d7D0420A1n01D", "1za0A0q58D1kc3A0951D2p80A0n77A081bD2d51A1h25A0y08D1w5aA1d16D0433D2lbaD0w45A2kc3D1e31A00c5D03d0A1b96D", "1ia0A1z36D1a32D13c4A0900D2o76A2j44A1b3cD03a4D1mc8D1s60A1nd2A1o10A2a2aD0we6A06ccD02caD1uf9A0028D1630A", "0l90A0g27D2j64D0b34A1k6aD2rd6A2ib0A2fb7A1c2cD03c6D2q60A2g29D2ed9D1679A1wdbD0205D2203A1o01D0zf5A1e10A", "1i61A0d35D1ka0A0p82D0j07D2qe0A2m3aD0h00A1o4cD1f02D0rc5A1p80A2k00D2e27A03c0A1041A0004D07b8A1bc6D1eb9D", "2892A252bD0q43D1a24A0kb0A0i60D1h52A2999D2306D0900A0u96D15e8A0s73A2g48D2af0A03c8A147aA1w75D1j01D2eb5D", "0j83A194aD0mc1A0i05D20a8D2oe5A0f52A0p61D2q25A2h00A04b5D0w6aA1v18D1373D10a6A0r68D2e4cD1t1bD14baA0633A", "2m40A0d33D1735D0j28D2167A0910D285aD0aa6A2e10A23d6A1c27A1g0bD07d8D0wa2A1609D1b9cD0bf0A1nd1D2d60A1s83A", "0g52A2817D1f85A1y14D0k89D0j20A1a2bD2rd6A2700D1ka0A15a3D24c1A0x00A0wc1D1wdbD2c42D07faA1xe0A2ed6D02f4A", "0g42A133bD1k02D2807D2005D2590A0p70D2f29D2484D00aaA2rc2A0ze0A1t61A2gb8D2666A17e4A1b20A2107A1v20D1scaD", "1i71A0934D2m62D2fb4A2294A135cD1u6aD2732A0ub0A1890D2603D1o11A0458D1va8D0rd2A0o53A2k29D2c39A061bD0y90A", "0ib3A0h3bD0q49D0957D0oe2A1o51A2i04D1bb5D2473A1y04A1z11D0w80A0ua3D0308D0y36A1s94A0010A16d2D1xa1A15bcD", "0l90A1a34D1363A2n09D2ab0A0x70D0f9aD11d2A1c32A0z6bD0q13A10d4D0sf2A2k48A0yd6D1515D1w70A1x07D1l0bD14caA", "0l91A285aD1i06D0k10A1a44D1y42A0482D1qe7A1000D05c8A1706A1c28D0w03D075aA00b4A273cD1tbaA1462A0s0aD16d7D", "1za3A1333D1955D0i37D1129D2b8bD23d0A0150A2a21D21a1D1gf1A1f35A1r0bD0y69A0x1aA0v06D2ecaA2402A1404D1p70A", "0i83A0m14D2q20A1y87D0ad3A0h0bD1a44A1c09D0d00D088cD2d62A0f67A1wb5A15c9D1426D2206A07d3D1sf1A1eaaA2c02D", "0971A0h01D2843D0p43A13d1A1120A1zb1A23a9D00d7D1t7aD1sf4A0s04D0z95D2ce9A2d67D1wdcD1g08D2e03A0218A1x51A", "0l82A2q55D0o89D1760A21e7A2812D0h00D1b5cD2cc7D1e42A0t57A1g28D0477D00b8A0u22A2ab0A1536A2ba0D1d28A010bD", "0cb2A195aD2n78D0d44D0i66D1z40A2o22D1a22A0s8aA0840D0169A1vb2D2k0aD2p05A1ndaA1690A1bf3A0796A046cD15dbD", "1i81A0q62D0c27D2qb4A0b2cD1755D0t89D2r22A2ld2A2ea0A2g90D1j46A0u49D1e06D1w60A0v06A0702D1002A1r1aD03d9A", "0l71A0q02D0g2aD0d66D0cd0A17a1A0k46A2h1cD2924D2jf0A2kc8D1t28D1699A2e40A0720D0v02A03b9A1v91D00d4D1e26A", "0ec4A093aD2937A0t97D0aa2A2q82D2f08D1k73A2p1cD1pa4D1te1A1g35D2k52A2130A0p30D0h01A1xc0A0we7A2602D1n06D", "1z80A2j06D0e33A0871D1fc1A1i50A09a1A197bD2oe7A1202A0f10D1ud8D1042D0v74D00c5D05c9A01e2A1n39D150bD2e20A", "0l60A0g42D1f0aD0b80A2n14A0a87D17c5A2pa5D2980D2j33A2230D0se7A2dcbD145aA1ba2A1s15D105cD2g99D01a9A00e3A", "0i41A0m28D0l41D0916D1ld0A1923D1nb8A2b3aD16b0A1uaaD0u5aA0s7aA0n80A1td3D2d75A1v7cD0395A1421A1501D1r2cD", "2841A1121D2a2bD2r91A1a20A2o43D1h47D2i39D1p95D1e04D1w02A1n2aA20c0A2ea7A000aD1f06A2cc2D1ga9D02b9A1ce6A", "0i81A0e37D1h52D0j34A180cD2gb1A2418A1b5aD0o64A0050A0p00D2100A27a4D1me3A2ba7A0220A0v65D0nabD2pa8D0716D", "0d83A1117D0q29D0o41A0b4cD2701D1d05D0fc7A0t85D16caD1h63D1m67A0ze8A2g20A0x01A0390A1970D1xa3A0rd4A0sd6D", "0972A2853D0gc3A1o1aD0867D0o35A18e0A1sacD1b55D1x91A2i9aD1r08D1t59A0rd0D0ue9A0417A1451A1n91D1041D1wa6A", "0i02A0j0aD1253A0c34D2mc0A2347D2dc8D0t26A0r33A2p5cD0391A0v71A1gb6D1sd8A07baD0w86A10e6A1b91D1u51D1ndbD", "1i70A0g14D1z10D2qa3A0fa8D0k13A0oe2A2g08D2336D1wa3D1saaD1g32D0e1bD07c2A2ec4D1tdaA1l58A2df8A163aA1442A", "0m72A0c56D0ed1A0d48D0p12D1a74D2812A1k30A2q3aD1qb1A075aA0w3aA0r30D2298A0y56A1n1bD04c8A0vbbD10d1D0u09D", "0g52A2j2aD1955D23d0A1i71A2i02D2b93A266cD2h98D2f30A1b61D0s34D03b2A29d7A1l10A05d3D1x28A0rbcD2lf1A07dbD", "1i71A0i58D1a21D0eb3A2j3cD0ge0A1z0aD1734A1804A0sd0D2d51A1p93D0y75D1n93A0556A0220A2e02D0z56D00a6D0700A", "0g51A2m09D0l42D28d1A2d45D2c92A0y57D1609A0hb1A0ud5D00f4A03a9D1c88A1d36A2e16D226bD0o20A0w02D0r70A2p97D", "0ca1A112aD2852D2q50A1974D0bd1A26c7D1e39A1q84A0r33D0x50D0w6aA0sf7A0806D0n05A0731D1t26A1m4cD2g89A1n87D", "1i60A0g08D0990A1130D1912A0p86D2p2bD0ie3A1v14D1jacD1d06D0040A0ud3D01c9A1p83D1xd1A154aA26c1D03c4A1bf0A", "1z62A0e0bD0d43A2a62D29c0A1970D2ia2A0a06A0i09D1n86D10c4D1ca7D0770A1pf0A1gd6A0r82A2fb7A2eabD14daD0214D", "1132A190aD0g13A0m34D0f0cD1g76A2rc0A1a22D0b70D1x8aA1v94A2f38D0a7cD0ee0A1w36D2ha7A06caA0zcaD1440A0yc5D", "0l62A0m27D2j92A180cD2q84D0ed1A0b20A0f2aD0rb2A1c20D2nf3A1nd7D1446A0006D2d12D26b6A1g05A0y42A10d1D0708D", "1ia0A0h53D2rc3A2560D1k62A1o28D2j44A0f83A1c0cD1ec5D1pe5A0227A1a6bD1n0aD1q07A1d04D0u14A0s87D0n20A2402D", "12a0A0g16D0958D2rd5A1772D0k15A0d33A2labD0i10D1r24D1040A1j68A0rf6A156cD046aD2174D030aD1sd0A1u76A2g10A", "1394A0g05D0i41A0a97D2o99D2ic2A1k01A2j6bD1y21A2a82D2f73A0ff3A1x69A1r1aD0790A1u29A2370D2622D1438D1mb5D", "0l90A2a3aD1j85D0i42A0481D2n08D0h20A1163D2ke0A1k87D0ne5A1p25D0206A0ub5A1t72A1cc7A10baD1m11D148aA1g5cD", "0l60A1k34D0b81A0k0aD2j69D2740A1c07A0dc0A0722D0wc3D2pa0A24e8A0n37A0157D0620A1vccD1599A0zb7D1e8bD2ka5D", "1371A1212D0q10A0i44D2856D1ob4A2bf6A2156A2jd1A0w3aD0o00D0542A0y3aA0z07D2ed3D22c1D1d0cD1578D0ua0A1698A", "0l92A255aD132cD0oc5A0d23D1206D1f00A2l16A2m78D0w32A0if0A06d3D2c08D0n76A0s51A22c0D145aA1b41D0000D0v55A", "0ca2A2525D0g33D1951A0p08D0q7bD1zc0A1df7A2306A1qa0D1n0bD0631D0z2aA0t81A077aA0vc5D1g24A0r71D15f3A0w04D", "0l60A0j13D1366D29d4A2b99D1z30A2j11D2lb4D1db8A07e2A0s68D1rabD2d13A04b3A1j08D0v07A1pc2D1q4aD1n7aA1ec0A", "1o81A0907D1za1A2179D2l54A2fa4D2ic1A1q25D0ce1A2m22D1r30A15daD1701A1ud7D0y50A1y24A021aD1v50D141aA101cD", "0m91A0g36D1i38D0l02D23d7A2610A0360A2o94D0j1aD02abD1xdcD1h15A24b8A0041A1r45A1v60D1m00D1ee4A15d2A05daD", "2qa5A0i6cD0p47D0c50A1c13D0m00D1ff6A1yd6A0490A1z22A1ua5D1j79D0s72D2e18D0054D1vc3A0wc3D1me1A2h85A1000A", "0q90A0p86D0l08D2l18A0274D0b1aD2ne1A0a32A1626D1r72D1uc8D1y60D1s04D0r5aA0yc8A0j0cD0n11A1x7aA0x06A1wb5A", "0dc2A0q68D2n61A0902D0m10A2955D2532A19e4A2dc6D0zb3D019aD272aD0407D1s80A0759A0w2aA1n0bD0t00D1va4A0ra0A", "25a4A2q44D1178D1i40A2a66D09e0A1o02D2faaD1f12A1260D2g7cD22c3D0t2aD0s04D0r29A1600A1x82A0020A0x7aA0ua0A", "0c40A0p05D2o32D2001A0b27D1i49D2kd8A1394A0f9bD0y71A0420D25f2A26c6D1x79A1gb2D15d1A2927A1b1cD2eb0A0790D", "0g82A0m07D112bD0d40A0j04A0p85D1z00D09d2A2bb2A1d25D03caD0k02D01f8A1x2aA2d69A1j73D2ka8A1vccD1500A2ed2D", "2830A0m21D0b60A0j65D2q58D0i53D1k3aD1w13D165aA1xe5A0r12A1be0A10c0D1q06D1h3cD22c8A0783A14caD1m05A0oa5A", "2m14A0b07D2551A1i31D2r84A091cD2q7aD0f19D1he1A0ob6A2730A26c4D1ma6D0rb0A0x90A0w71A0s10D2e84D22d8A0712D", "1i50A1205D0l38D0d81A2q83D0805A2ca1A0o03D16e3A1u25A0w21A24b5D1c38A01a7A1b21D1dc7A003bD0ucbD0271D0r1cD", "0ca2A0q75D0l58D1f56A25d4A2b09D2k09A155cD2laaD1i32D1q40A1r16A165aD1n90A1860D2e87A1u07D0y46D1x62A1w38A", "0l60A1a04D0d32D0j34A126aD1he4A0i60D17c5A0203A2397A1o1cD0ra5D1p17D0417A1s41A1x9cD2e58D26c7D00b0A15faA", "1944A1c07D2n0aD1q1cD2j48D1x09A2kc5A1mb8A0t13A2890A1i42D0sc0A0h60A18e0A1gbaD06e8A2284D0135D0w13D1rb6D", "0h61A1952D2j92A1718D1ic0A1804D1h96D0y48A2k90D0304A25f0A2d94D0wb9D2410A1ncbD1j32A1612D0s18A0z3aD0xeaA", "0g72A0p15D0b72D2jf0A0ca0A2p34A0m40D171bD2rc2A1d07D0r39D0u17A2h9aD0xd9A0y53D0353A1040A2d97D1m9aA1g01D", "2ma1A2a88D0i44D1jd0A0c52A1sc1D2c72A1h2aD2kc6A0rc6D2821A1t46D1x02D1nf1A0800A1be5A1581D0y52D0721D0379A", "1184A173bD1i48D2j40A0a86D1a61A2r04D14d4A2n62D0r46D04a1A0v24A0303A2e3aA0w1cD26f7A1x20D2gcaD16d4D15c0A", "1z50A2504D0m17D1aa3A0j31D1829D0z90A2d9bD2rc6A04caD0004A0u49A2h1bD0if3A1v83A2k22A05d3D0x69A10d5D0vc8D", "0qa0A0l18D1134A0g66D2n30D0k65A1763D0bf1A2c16D1yd5A2b5bD1x24D1v9aA2l16A2g0cD1n72A14cbD05d1D2e50A0121A", "1i61A285bD0l22D0h91A0956D1he2A0b22A1l05D2e99D0yd9A1qc0A16b0D1t28D031aD1u1aA02c5A2d40A1xc3D0r59D078aA", "0l80A2508D1h63A088aD13d4A2h41D2a03A1a20A0gb1A1la6D23acD1v47A1ja2D0u64D0z00D0650A1n24D1xd0A1q06D1u43A", "0980A0d36D08b4A0o2aD1854D2q70D23e0A1208D0k02A20a2D0sa0A1n7aA1c03D1pa9D0q0cD1032A1md9A1v0aA0xd4D1u62A", "1i81A2n4aD1965D18a0A2501D2a56A0m30A22d3A0p10A1x8cD2q88D20a0D2dc3D1j1cD1q50A0083D0vf6A1e19D0rf2A0229A", "2852A2q32D2h09D2f14A0c47D1o86A2jc2A1t7aD1030A2b70A2p1bD1sa4D0106D2a50D1e34A2290A0wa6A24baD0ybaA2cbcD", "0la2A0j69D2997D239bD1i34D1131A1952D1ed0A0650A1x64A0yb0A2609D1l16A0169A16d1D0e0cD1vb0D2481A1512D14f0A", "0962A0h16D1840A250aD0o0cD1h43D1920D2ga2A1636A0na5D1gc1A0720A2e89A0u3aA2408D1024D23e5A2paaD1pb9A1w01D", "2m92A0h52D1207D2b06A1b70A2p49D1s85D2027A1050D2qd1A0yd1D0nb7D019aD1tcaA2af3A1a64A2e45D02cbD0rb0A26b4A", "0lb2A091aD0p78D2514A1h07D2m92A0bd1A185cD1j53D1p73A1s44A2ed6D1651A1c21D0x35D0s20A2cc1D0157A1t04D1e3aA", "0db3A2j64D1z81A190aD0m63A2b71D1y26A2hd4A1d06D1608D1c0cD1p6cD0y68D2e04A26e1A0104D0xaaD2245A1wa0A1408A", "0c71A1131D2qa0A0a14D120aD1822A2394D1b07A0u4aA2d97D154cD2id0A1c44A27b7A21abD1jd8A1w2aA03a9D0247D1u0cD", "0ad0A0936D0p95A0o91D0k9aD0d32A0c62A1l0aD22a3D0nf1A0r52D1z12A0ydaA0113D2e5bD26bcD0uf8A1tc6A0w58D0va1A", "1i40A2825D0o61A2n63D1ab1A2029D0e0bD0f88D2d98A0b04A0s27A2b00D1522D1jb1D1zf1A2gd7A1q61D0r00A039bD0u20A", "0i63A0p06D0h22A1158D2qd5A180cD09b0A1913D2kbcD1t93A2640A0441D1p04A0094D1c91D1q5aD0ud9D1vd0A0tf6A0s0aA", "1k72A0948D1j35D0ne8A2habD0143A2592A2e48A0h72D2k19D1ce1A0rc5D0d10A0ua0A0v00D0x12D2q60D05baA00c0A0s96D", "0i70A2800D0j78D2mc4A0q06D094cD0g52D1l32A14a6A0ud0A01e2A0z24D1v04A02caD2p26A1b49D1nf8A0v94D0y09D1w09A", "0c71A2j27D2575D0h54A2nd3A2a42D17f1A1d26A2609D2gc1D0wb3D1b90A1n59D1tc9D0a05A2h97A0r54D0k8cD1r40A0ybaA", "12a3A0j37D2q5cD1o31A0e73D1g70A2365A1909D2905A0f02D1a60D1rc2A2p85A0x14D1u29A0he3A10d7D0u49A0r8aD07caD", "0g61A135aD2r17D0m64D0ia3A2f17A1j6cD0v37A0xc4A1t98D0yd2A0j02D0f01A09f0A0h70D0141A07d8D1e24D15caA1wd2D", "2892A1z45D095bD2q40A0q13D0m22A0878D0ff7A18c0A2o19D1w40D0z05D1uc0D0ve0A0605A2262A1e0bD070aA1va1D14caA", "0m71A1i06D0d43A1o74D2j79D2p04A0lf1A0821A1a51D04b9A031aD0rabD2e2aA1s02D1450A2l96A0124D1x4bD2dd4A1530D", "0l70A0d05D0q69D0b40A2nd5A278cD1872D2h11A2b95A10b0A2167D2c60D2l18D0wb5A16dbD1u31D00d1A0z33D1t28A14faA", "0me0A1i39D23a7D0j61A1f43A1o03D2164D1d90A0t21D1s98A0d03A2k0cD2d82D095bD0525D1pc0D2efaA1u79A0z25A0wb2A", "2a22A0e05D2053A1957D2396A186bD1kc1A2477A1gb3D1cf0A0d31D0p05A2cb5D0w53D0y61A0xd0D060cD160aD1s91A1u40A", "1144A1z1aD0h23A0j93A2n73D0k45D1k87D06c1A0u06D0zd6A243cD2q02A0348D2e71A1nb6A0t31D27e0A1tf7A0rd0D0008D", "19a3A1126D0f52A1k8aD25f3A28d2A0c32A0304D2q0bD1552D0r60A1012D0v68A0588D1s19A06b2D0712A0h60D1b04A1483D", "0q42A0b28D0h14D2b70A0o32D29a5A2ca6D2o26A1k70D0ic3A1rb4D1a6cD1v0bD0s09A1m7aA0z06D249aD1qe2A0086A2e50A", "0980A2732D2525D0m67D03d4A1o24A1y45A070aD1h30D1la1A1369D24c7A0wd4D100aA1e06D0ye2A0s29D0430A143bD06e9A", "0m71A0l56D2j28D2b26A2d48A0q62D0i04D1sd1A2af6A184aD1z02A0nd6A1u8aA0v8cD1jb4D1022A1nb9D0r90A0udcD0722D", "1951A0j12D2n30A1148D1271A0304D0oc2A2la5A1v17D26c2D0le1A2717A0v1cD2a8bD1n92A0y04A2e19D0210D154aA1xa6D", "1a80A0g48D2m45D11a4A2o57A0b03D2323A080bD0v70D0u02A0x17D0nc7A2g7cD039aD0e82D22cbD26e1A2if6A00c0A1e61A", "0d53A1a53D0ob0A1z61D1i2bD2926A0ed5A2r99D1xf1A0095D0107D2501A1cf8A0a73A1n34D16c7D2f57D1s31A0rdcD2d99A", "0i10A1a17D2i01D1964A280cD0l5aD0p04D1yc5A1je7A0346A2a85D0f90A1083D0n80D1u3aA22c0A0009D1w33A02c2D0w40A", "1i11A0l07D2872A2j73D12c2A19f0A0b4aD1c33A1s91A0z54D01c8D15cbD1b01D2k59A0w0aD2e9aA10eaA0r3cD1ra5A2d81D", "0mc1A0q72D1i1aD0ge1A1ga0A1334A0f14D2l26D2281A1j10A0uc9D1m38D1750A0sa7D1886A2602D0r18A1b5cD1x90D0xa9A", "0qa1A2pa3D0t89D1dd0A08c6A0n67D0904D0w89A2r22A0vacD1w27D0f03A2q12D1v66A01c7D1672A1ne5A0s10A0006D025aD", "0g63A0m15D09a1A2oa2D2m82A04aaD1h43A1921A1n5bD1ja8D2pe1A1p01D1ucaA1fc0A1tb0D1508D00c5D0s03D2b07A2600A", "1i91A0o62D2pc0A2f6aD1k24D1p43A1c64A2o87D02c1D090cD2m04A00c7A0df0A0s08D1q49A0ua0D162aD2428A1w70A2d40D", "0j50A0i46D0e18D0ma2A0a76A0d10D2q82D08c5A1y44D0718A0h1cD24e0A0x30A2dc0D030aD2202D1622A2ec8D155aA2i02A", "1i71A2m73D0j17D0cb0A1af0A1z0aD1j32D25d3A1k04D2p3cD2e1aA0391A1xdaD0r04A1t23A1e50A0ud6D04a8D0s71D0v49A", "0l90A0c15D089aD1j34A2p73D2j70A2015A0v52A2c91D2o02D1wd9A1m1aD1eb8A0y10A0qf4A2410D1ud4D1b08D2kc7D02e1A", "2882A2o7aD0b4cD2r48D1e85D1y24D0oa0A2224A054aA0l30D1v52A12d0A0y64A0zd3D0u83D2ed8D0t02D1w02A1gf8A14baA", "0ia2A0m44D2q42A1h5aD0c82A2428D0ed0A2f3cD0422D06b0D0w28A1d06D2621A2e04A15d3D1of2A1sa6D1463A0y09D1w09A", "0d71A0l53D2557D1105D0g22A0tf0A2p2aD1ra2A0479D0w03A2ed2A08c5A00caD070bD0s97A1u28D1ee8A2k59A1x07D1q61D", "0ma1A0b78D1f76A087cD0o62D1354D1k16D0p31A03f7A0zd4A1m80A0731D190aD1bc1A100aA14c6D0xc1D1w2aA1paaD0u59A", "1z63A0i65D1f03D1ya5A2923A232aD0e2cD0y02A0o98D1he0A1u85A0m61D0nc7A26aaD0wc1A1ma3D1e42A1b18D0f16D15f7A", "0c72A1k2aD1a06D0t32A0f52A0g68D0hf1A1lb7A0ld1A0z04A164aA2c74D1w72D1u90A1xbaD1413D1850D15d5D0sb3D1n9aA", "0c61A0m23D0g41D0h25D1907D1y16A2qd0A2m39D1098A1h90A0vb7D0239A0xd0D055bD1421A07d2D16e7A00c5D2ef2A2db9A", "0971A0q73D0b57D1r90A0855D246bD0h09D0k33A22f2A0229A1cd6A1pc9D2l91D0514D2ea7A041cD1j51A1017D0r09A149aA", "0j53A2916D1830A091bD1k09D2pa7A2q30D2a80A0r82D1g98D0pc2A1tb4D1w11D1629A1s03D148aA1p75D0s15A0077A0y11A", "1293A0c34D1k72A0b19D0kb1A0i0cD2m02D0p00A2h26D0e00D1ga1D2eb6D050aA0n9aD1ee0A1tb9A0u97D0x28A0z48A1dd8A", "0p50A0g26D0ha3A2i74D2332A1h4aD1a68D00d8A2eabD1050D1d72A0614D1e48A1x8aA05c2A0m0cD1tdaD1g09D1517A08e2A", "0l42A2q1aD1k02D0884A1o66D27c4A1j66A1s28A0ia1A2o81D2460A167aA1l05D1t21A03c4D003cD13e4A2d30D1u44D1bbbD", "0l30A1i2aD2q32D0e54A0h27D0jd2A0i30D1b04D2f10A1692A1uaaA1nb8D1e75A2d97A2gc2D0ud9D2pf0A0v84D1rf7A2r8cD", "28c0A0c48D1144A1f35D0q1cD1s67A1o84A0492D1d28A1ea6D0za1A1m08D2060A0n32D2b03A1820D2e8aD1504D2fe3A0u40A", "1i61A0q42D0h1cD0j07D25a0A2a44A0n3aD1l84A0mc1A1ncaD0w80A2da6D1v40A2cc8D1c01D2e27A1b80D2r04A0220A1u13D", "1ia1A2j72D0j4aD2he2A2p77D2b70A284cD1o44A2217D0u27A2gc4D2m00D0000A0wd6D1t86A0n13A1v64D1ncaA0rf0A0s13D", "1k82A0q17D2l79D03a8A2f43A0l5bD0135D0cd2A0r82D1mc3D00faA2n10A1x65A2d01D0va6D1rc8D27a1A0559A0w04D1jf4A", "1i90A0l10D1a53D1zb3A0b66D0nb9D0475A2je4A2c20A0q1aD2945A0x25D2127A0722D0o0cD1407D2q01A15c1A1w98D1x62A", "1i60A0h00D0a43D0m43A1q10A0t68D1l3bD2b97A03b8A21a1A1ga5D2qd3A1028D2024A0xd3D1n06D1512D22f0A07a1D1j04A", "1i70A0g66D2m12D1332A0te3A2b5aD1k10A2o05D0x78D1t28D11c2A2040D2e92A1maaA028cD0scaD1weaA0y40A0w74D0r5aA", "0g20A1a03D2581A0d47D0v46A1789D2l00D1t71D2ge8A1ib1A0t67A2pa3D1w26D083bD2e52A1ee1A2kf3A07d1D1q02A1x05D", "0d23A2n07D0n44A1f66A115bD1i44D2102A0md0A0gb2A1j94A01a9D2h62D10d0D1wd6D1n0aD2609A00f2A158aA0r2cD0ud8D", "0981A0c17D0qa4A0851D2r12A2a05D0360A0l5bD1o29D1vdaA0ya0A1jf7A1ea4D0zd7D1n43D1553A0ua9D1439A2g02D1xc4A", "2n74A1216D2q1aD0i68D2ic4A13f1A0va4D1f10A1y32A2m72D1sa8A0s18A0010D2g90A1d52A0rb0A1xabD2260D2408D1614D", "0md3A1i34D0la2A2882A2r60A1o00D2p3cD1l6aD1n20A22cbD0158D1r42A0yd9D03f6A0d00A154aA1p08D0728A0u86D1s06D", "0j94A0a58D2r36D186cD0i3aD1a64D2l38A29c2A22e4A1972D1730A0c00D2i02D0r14D071bD00f0A106aA0yd0A1p19A0s90A", "1z83A0i06D0a7bD0f53A2m73D0qb0A2q34A2n40D2bd7A0m12A13f2A1b79D023aD0712D1w20A2e60A0nd1A1r09D15d8D1mdcD", "1i90A0j13D283bD0b70A0a36A2j11A0k92D0o53A2o89D08e1A1sc4D1l01D0w97D076aA1ed6D0x50D0s90D1mb5A2l30A00c9A", "2564A1138D0990A2q85D1g83D0j4aD0o0cD1341D0gf1A26c9A00d4A0f45A1nd2D209cD1r15D0222A1502D1q00A1w1aA0350A", "0q80A0g02D2q30A2977D2351A21c5A0v17D07c5D1vd3A0fa6A0n25D02a9D1o4bD2de5A1n10A2g02A1649A1f09D0rc3D0410D", "1a92A2q2aD1134A2836D0bc0A0q53D1k80D173cD1u51A0255A2gb8D0w51D27e7A2k07D1515D0322D0u13A0s20A2b07A1pf0A", "0lb0A1i32D0i2aD0j34A1z06D2714A2r34D2m78D1od4A2280D043cD01f8A1e60A1td6D2420D1xd0A2eaaA1m8cD105aA1n74A", "1i81A2j37D0g29D0882D1a61A1ja0A1fd1A1o04D194bD2623A1043A0v90D1c41D0m01A1md4D00d6D1pf6A0s28A0rb5A0465D", "0l80A131aD1h51D2o47A1a33D1977D0hf2A1db6A2927A2d63A0x07D0y65D2r02A04a9D1e4cD0fa0A0105D0vc4D24d1A1x42A", "0h62A0j49D0b07D0m13A0c53D2g80A1k40D06f2A2j35D2pd0A1pc9A0z0aD2f87A2kb2A16caD1ja8A1ec1D1n1cD1x33A1mccD", "2821A1o0aD1307D1960A0i42D17d1A0db2A1sb7D1ra9D0z87A2q40D1814D2a9bD0yeaA1e49A1vd4D0x40A0209A1401D1wf2A", "1i90A125aD1ob4A0h52D1y54D0td6A1r58A0m26D1l50D1v76A1424A2204D2ed2A0sd3D1j1bD0039A07d7D0y7aA1x12A0x6cD", "28d0A0949D0e85A1z51D0p25D0l17D21a4D1o6bD1q90A22a9A0m03D02f2A1j10A0k16A030bD1631A1400D1mb3A0z3aA1u09D", "1i60A0d65D1z61D0e03D2785A1233A23e0A0a00D0bc3A1q40A2i59D0m03A2kc7D02a0A1xc9D2gbbD2408D0sa8A153cD0rf5A", "1za1A0i22D192aD2560A1y45D0q38D2a10D2fa4D2ld4A0y4aA102aA1w36A03c7D150bD0k05A1d87A202cD2kf6A2ge1A0sd1D", "2n90A0h76D0e44D1fb6A194bD0od0A2947A2028D2eb2D2gf5A1442A1i20A0772D1n09D1g00D1cb8D0u9aA0409A1007D157aA", "0922A2803D0l82A1979D13e3A0f1aD2fa5A1b05D1d08D1o61A1j40A1620D2h5cD0357D0xc7A151cD1sc4D0nc0A1401A1x07A", "1i80A1100D0e4bD1za2A2j54A0b79D1hc3A0128D1y33A14e7A2e60A1m42D0210A2df9A1xc3D1w87D1pd9A1v16D10dbD0x84D", "1i91A2817D1a54D2n12A1159D0b3cD0i30A0269A2g61D0w32D0fc1A2200D0892D2df1A1gd7A14dbD1n4aA0af6A1x63A00d8D", "1k60A2r27D1846A2m02D0c4aD1la8A1j31A0d55D1g8cD2hc1A2a40D0z69A1001A1s80A2pe0A1c26A1b1cD1nd0D0r0aD0506D", "1za0A0m19D2554D2n14A2j84A0921D2m77D0df3A0k56A134bD2g20A1s15D0334A1ndaD0500D0yd6A1e41A15c0A16c2D070bD", "2821A0c16D2b02D1f56A2fa2A0o14D2782D2286A125cD2d80A26a4D0t40D2009D1c58D04a9A0309A2kc9A0nd4A107aA1uc7D", "2mf1A0i62D0hb0A0f67D1o74D1766A120bD2h17A1d47A2fd4A0u61A1a90A0789A0k03D1g02A1x41D2kb0D1005D2d39D1670D", "1172A0e74D0929D0ad2A1f55A1ca8A1j1bD0p8bD2992D2122D0r40A10daA1k40D1b76D1q38A1mc6D0t21A2d06D0305A141aA", "0i92A0c26D0g0aD1360A0qb3A1u26A1n07D0243A0k11D0w6aA1894D23e3A2e4cD1010A2p03A1s19A1443D1e28D1j88D0zd7D", "1ia1A0l02D1h7aD0g20A0p14D284cD0q08D20a5D1x5aA0sd5A03c9A2k66A2705A1mf5A0684A0wd7D1u97D2920D16a3D04c0A", "0lb0A0918D2852A0h0bD2h71D1c34D2p93D0b10A1b73A0u56D1q9aD0w01D0z03D1v36A0796A1e2aA2ia5D1ncaA26d5A0680A", "0i70A0j43D2575D0cf2A2800D0h08D08d4A2q42A2p03A2bb1A0rb1D2618A1j20A0z0aD15b9D1x26D2ed0A0nb8A2k9cD0v8aD", "0mc0A1373D0ga0A0l08D1k04A1231A2487A1j91D0q25D275bD0302D1v54A1wc6D07e5A04c9D1ue9A2e6aA1531D0y50A1t0bD", "1i60A0j06D0805A0h42D0921A2p40D2q64D2k59D046bD0ua4A1u03D1m45A000aD25c4A1ca9D1be8A2d00A1vbcD1482A0s89A", "0l82A1i27D1k79D2r53A2h5cD2i73D1dc6A1831A0331D2pb0A1s04D0y12A2le8A2ba0D1v35D0x60A0ne0A2e75D0s27A0409D", "1281A0q75D1a59D0b07D2907A2je0A010aD1pc8A1o51A25a1A1042D1nd3D2224D1s29A0w36A042cD0n20A1b10D1mcbD1xeaA", "0m43A0d45D0ba3A0k17D2i3aD0t81A1961D2j0cD1f12A21aaD2pd0A0398D1sc3D1pf3A1612D0ub0A1xe9A2kc7A0z30A1043D", "1ib1A0e67D2q65A0q4aD1h06D1803A2m62D2690A0v4cD0423A0b40A1k00D01e2A089cD1x89A2g38D0t65D0xd4D0nf8A0rd7A", "0i80A2b79D0e36D1k55A2810D1262D0w4aD2l4cD0m10A2pb7A2dc2A03e1A0v02D0z07D1d64D089bD10eaA0u99A0032A1xa0A", "0d73A0i6aD0m15D2o54A0ec5A0n38D2re4A0177D1v37A2n10A1a00D2m0cD2d12D1463D0440A23a0A21a2D22a0D1b19A02f0A", "2871A1z33D2q35D1835A1269D0n93A1hc3A2cc6D0741A02a0A0y90D2ee9A1q08D0621D1e57D1u16D0107A1ge3A1s97D1014A", "1z92A0g12D2q85D0l21A0ce1A0p51A0a8aD0n1bD0tc3A0u05D0yc3D1u4aA1p46D2204A01c7D2d70A0r78D1w44D07a0A0sb9A", "2q95A2j76D2m4aD1871A1o46A1h08D0054D28b0A0y53A0vb3D0i21A0690D2501A0590A0s51D0t0cD0nf6A1ce0A15d8D2i9cD", "09f0A1979D0lb0A1133D2i86A0g50A0c31D0t06D2990A0y06A26d7A0614A2l6bD0z77D15d3D0x73A1735A07d5D1s1bD0r19D", "2j53A0955D0i80A1o50D1h28D1j26A1yb5A0382D2f9aD1te5A1cf1A01b0A1eb8D154bD1r0aD1460A05d1D0y07D0405A06d1A", "1974A0g16D0f96A2o59D2036A1a54D2ad0A1j90D0451A2d9bD2j72D2618D00d5D014cD0t03D1nf5A0611A10c9A0y03A1x70A", "0ge0A0b73D0h79D0l82A2rc5A0c07D2o26A27abD2407A1sa2A1r5cD1k41A0t14D22b0D1632D1012A002aD1409D1n6aA0x66A", "0o80A2554D1956D0t76A1i0bD0e35A2i50D0m68D0901A0bf2A22c2D0v03D1wc8A1659A2k21A1x72D0z9aA1m27D1nd6A0109D", "2q74A1215D0l47D0q50A237bD1714A0jd0A1b08D2m02D2c99A0xbaA1w30D2e1aD1pb3D0s2aA0w2cD1t01A0n69D00b1A16b6A", "1ia1A1332D1k3cD0j40A0b77D18d4A0q3aD12f1A0810D2a10A0384A1e28D1v35D1rc1D1m03D1062A155aA0727A0r68A2d85D", "0d93A0l44D0q38D090bD2jd4A1160A03c6D1i41D2l08A1gbcD1v36A2e40A0vf9A1w29A1tf1A147aA0720D1016D0w22D2d66D", "0c82A0q18D0836D1z13A0b7aD0gf1A1y73D20b3A1hd1A1sa5D0153A2h7cD1513D2g20A1wa1A0a0bD1644D0u3aA0r91D1g58A"];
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
      if (!env.DB) return fail("SETUP", "The database is not connected yet. Please follow the setup guide (README).", 500);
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
