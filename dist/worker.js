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
var POOL = ["0c62A0m02D1241A0d09D1880A2a86D15e6A0w80D1gd2A16d3D2j14A2ib3A0ua8D2ka4D02f2A2h5cD2e0cD0xaaA27aaD0z20A", "1i61A0b37D0l5aD0hd4A2031D0c23D1h8cD0a95D2c36A1qf8A0rf3A1u23A1n04D1045D2kb0A1t04A2ia1D0xe0A04a9A231cD", "1i71A0l27D2a12D0gb2A0a93A2m34A1954A1cb2D1r09D22e0A1m41A1j18A1799D0880D2dbbD1473D047cD0wb4D2re6A1n11A", "1i81A2q89D1fe4A0q51D2260A2j4cD035aD0768A0yd5D0g25D1913D1jc0A00a4A0s43A0w77D2d30A1055A1pb7D2c11A0t07D", "0c52A2n49D1852D0pa4A0e04D1k23A0i01A2ia5D19d4A1h86A0kf4A0490A2830D1v4bD1rcaD0rd0A26ccD1ud1D1030A1e46D", "0d83A2n4aD2p54D0t51A0ba0A0351D0f05D2713A0e1cD1q17D14aaA1x33D0k90D1e31A2ia2D1s88D1537A1zf0A26d2A0768A", "0d41A0i07D0h80A2m73D2727A2i02D12c3A0j7aD01f3A1y04D1ha0A161bD04a0D2204A2e7aA03c5D0x66A0vb8D10aaA0r5bD", "0q60A2a62D1790A2784D1h58D2i87A1l23D0x42A0u7cD197aD1jf8A1v40D1p58A200bD2hd6A0z2aA0409A0s90D05c7D24b0A", "2m82A137aD0ba3A1a12D2a87D0m32A0911A1ca3D14daA1t3bD0a50A2ia5D0re1A1614D1u38D2d07D0g20D0zc1A05faA0u70A", "0h91A1834D1h38D2440A1g02D1y56A1376D1kd4A0v4cD2512A2f72D0r20A12f3A0s1aD2e00A2hb6A1v5aD0n16D0y40D06c1A", "1z90A1344D2809D2h42A2j71D0m11A0b67D2ae6A0l4cD0062A0nf1A1tc7A1j05D0r07D1011D1658A2g79A0wc0A15d3D1403D", "0p55A1k37D1f93A1789D2i72A2a0aD0c53D2pb0A0g30D1r08A1sd7A1639A26a9A1d7bD2ge0A1c30A2k04D2402D2dc7D0rb5D", "0b93A0j78D0g0bD0cd2A1o72A2h25D1g38A0lb1A0239D08f6A0054A0119A0wd2D2020A2602D2420D1y01A0ua1D0z52D1n74D", "1i81A0l42D086cD0eb0A2062A1k14D280aD2n05A1ld1A0107D0r78D0229A0sd5D04f3A2p33A0690D0y50A1810D1u10A0702D", "1z82A0e52D0l08D0916D0ab0A0n38A201bD2h34D0ta0D10b5D1p31A1n56A24d5A16d7D15a8A0wf0A0116A1hf5A1l01D1ed9D", "25a0A1263D1h85D2m62A23a1D1k37D2842A1d03D0na8D0k1aD0x28A29d7A2oabD0zbaA0o01A1uf9A2d80A0f30D1x06D161aA", "28d0A0d4aD1z68D0jf0A1s59A1p5cD2o83D0b90A0x81D1k26D1j52A1ub6A2r14D0r26A1c32D1nd6D1446A1xcaA1007D2c05A", "0i61A0d68D0h26D0p44A1863D1ae4A17a0A1tdbD1l82A1w88A1pc6D2i11D1b90D1o09D1x29A0406A1640A2db7A0raaD14d4D", "1371A2n52D1768D1la4A1z36D10b1A1a43A2i4bD1j09D0q12A0x8aA0004D0702D0w50A01c8A2ccaD29e6A0t00D0y90A1g44D", "0d70A0q07D1134A2850D1872D2r05A2j54D2kb4A1p09D2pd2A2d3bD2bf0A1059A0h79D04c9A249cD0750A0w14D0f02D1cf8A", "2882A1y24D2r48D2n23A25a2A0p82D0f47A2g3cD1r17D1ja7D1gd1A2be6A0k60A04c7A1k40D1509D0w03D0y11A1w11D1n08A", "0g50A1215D1c50D2q94A2l25A0h7aD29f7A28c1A1x78D0y31D1w52D0175A23a1D1033A0507D14b3D0xe0A1r12A1mb6D0r7aA", "1a80A0i48D1164A1h0aD2n81D1yb6A2r83D0d02A2841A049aD1ea3A1g11D03d3A169cD1q29A1t20A1433D1sc0A0y05D1v5cD", "1866A0g06D1s46A1d5bD1190A0i62D1g90D1723A2k71A2mf1A1k02A03c4D1rc6D1n69D1m95D1524D0s74D01d4A16d0A0v41A", "2j93A1z07D1q05A0f96D0246A0t73D2675A0h3bD1ba0A0de2A1r39D1t7aA2k71D0ic1A2224A1s24D0052A10c4D1c22D03b9D", "2872A2m0cD1z0aD2j76D0mc2A0h32A0904D2o92D0wb9D1la0A0sf6A1e98A1pcbD1j06A2e54A1452D0411A1we0A0058D0rd0D", "1923A0i05D1k60A2j27D2562D1s45A2k80A0h0aD02b1A08d0A0603D1ec5D0u43D2g05A2l77A2659A2e4cD15d0D1va6A2p10D", "1za2A281bD0l59D0cd0A0m23A2pa2D2af0A0f55D1415D0085A2g64A0603D1l07D1nf8A0t80D1rc6D1009D1u80A074aA2e46A", "1i41A283bD2543D1o93A0d15D1k20A2md4A2q89D2kc7D1n27D0u03D14d4D04e1A1y09D2f01D2275A2gc0A0v07A2680A07a1A", "1283A0m07D0h53D1zc2A2q05A080aD1ca6D1f2cD0v70A0145A0z25A0465D2baaD2n00D0se6A1j71D1mfaA1la0A1p59A2edcD", "0c90A1h62D0o39D0m71A1y46A282cD1890D2297D00baA01b2A2707D2g14A08f0A0w07A062aA14baD2c04D0y76D0v64D1n02A", "2q65A0j18D1356D0g83A0b74D08c6A1230A1k00D2b00A07a9D1f2bD0060A0u34D1babD0tf0A10a9A1db2D0wb0A04a3A0381D", "0gd0A1179D0lf1A0a94A0q15D2324A2008D2k42A0w33D1ib1A1z2cD2g81D1m58A0406A2d74A0sc0D10d3D0x77D2e3aD0u80A", "0i30A0c16D1a13D0h09D2m01D0na6A1c80A2g88A2la9D17d3A0r09A0459A0xd6D0851A22f3A242cD1ra4D1e00A1v7bD2980D", "0i23A0c04D1202A2m28D171cD2091A1a2aD1o40A1s63A2791D2gb0A1q30D26d1A2957A0sd4D1m96D1xb5A2df2A0ub7D0726D", "0q82A0928D0t24A1824D2pc6A255aD1t54A1e82D1v32A29a6D2d02D2f02A0hf0A005aA0o0cD0vc2D02b3A15d4D0d60D0u3aA", "0942A1z03D2r0bD0j11A1a49D2ac5A0896D23f6A1890A1p35D0t90D1j87A2671A0769A00bbD2e11D1u07D1667D0we0A1na8A", "1343A0e1aD1964A1866D17a3A0p14A2fa9D1b93D0s91A2551D1ld7A15cbD0y50A0r8aA1006D2d20D06f8A1w8bD0u86A265cD", "2m71A1302D0929D2n10A0854A0t31A28b0A0a96D1af1A2id3A0129A1v93D2c90D16d1D1l0bD1x00D1r04D0707D0v98A1007A", "1i41A0d25D0p74A1l01D1169D2h91A2je1A0682D1c13D2210A2r0cD1b98A26c6D1rc4D2428A0f07A2c47D03c8A04bbD2lc0A", "0972A0c08D1a05D1i00A2853D2md0A0n00D0ab1A014bD1p23A2p96A1m5aA1j90A1qb5D00d0D2gc8D0s38A2b9bD1vdaA0460D", "0c60A0i02D0j82A0934D2rc0A1x8aD21a7A2k39D1gabD08e6A1cb0D0y47A1730D2c12A1m8cD2d17D00e0A1ec2D2e17A14a3A", "0e25A1o09D1h2bD2r63A0o55D11b2A1db2D0k13D2192A18f0A0pd1A1649A1q08A0240A2m40D0r9aD0z21D1m26D0y68D1waaA", "0l92A256bD1937D2m63D2be7A0h61A1kb0A2q05D1l31A2cb5D1y01A0w23D1037A1xc9D0s19D1v18A0b70D2ef0A1m89D2lc8A", "0l80A1a2aD1154A0j0cD2a84D2747D2r06A1962D0hd0A2235D2e38A1gb6D1ef5A07b8D2h30D2da9A20abD15daA0v33A0xb0A", "0c82A0i62D1z25D0qf0A280aD0a05A2348D0dd2A27a0D1730A0zc9D1900D2427A1000A26b4A1s53A2f3cD1n6aA1m22D0wd4D", "0930A2817D0b94A1y02D0889D205bD19d2A0a82D05b0A0v61A2q15A0xd4D2985D1u7aA0sf3A0r5aA2c80A1s10D1t0bD1l09D", "28c0A0q44D0b50D0864A0f17D1716A2na3A2h35A0o82A2a0cD1pc6D0rcaD10e6A1672D14b2D2d5aD1x66D1udaA0y8aA1w42A", "0md0A2569D2da5D2pa7A0c82A1i02D2i61A1wd6D2701A2090D0030A1g68A1b10D0t42A0s27D1924A2664D0y90A1x2cD2c19D", "2r74A0h04D0j10A0l59D2be7A2o06D2j7cD0ka6A1q51A1x18D0y96D0d52D2e12D1db0A04d2A2160D0110D0s80A1mc8A2g59A", "0d70A2m41D0i67D0ke2A1y33D2b79D2q95A2p8bD0fc0A03b5D1s33A1ta0A2l05D1812A0r02D15c0D0n08D0028A2d47A0s08A", "0971A1i45D0b1aD1z23A0q73D1o40A0h01D02e0A1417D2n67D2qb5A1l48A10d0D1gabD0ub9D1mb1A0x05D1610A1tf5A0yeaA", "0d93A0i58D0e5bD1976D1i34D2b30A0h30D1l22D2p60A2ea0A167aA0u57A1hd3A1j19D0k26A0x07D070bD1x80A1076A152cD", "0h70A0i22D1314D1ib1A1z47D18d4A0q3bD2f24A1ub5D0z90A0r08D1n30A1450A1s00D156aA1099D0sb1D1vd4D2g56A2rf2A", "0c52A0m1aD0i06D1a90A1o74D0920D0e11A17c0A1036A1y03D0p88D2e70A1qc2D0zf8A04f2A0y38D2229A02d8A2h4cD01bbD", "1i70A0c19D0g66D1zf3A2q21D2b45A2503D2rc1A1s23A2dc1D0sa9A2l94D1j06D1v19A2450A0v05A1ndaD1wabD1ud8D00a2A", "0g73A0917D1940A251cD2a4aD2fb3A0i10D2c20A21a5D2g59A1460A01b3D0464D2914A1v09D1ee1A07d1D0s35D1ge5A1w09A", "0ib3A2843D0g3cD1od1A1y71D2q75A2516D0n22A1sb7D1a1aD1ne7A1j50A2693A2d99A1ea1A0wd9D0v19A2204D00d5D2k48D", "0ea0A2983D2ba7D0m65D2kd0A19c3A0j4bD2hf7A1l74A0680D0o27D1w35A0r99A2d05D23f0A1s03A0056A1y03D0wb9D05dcD", "0950A2m1aD2l44D1o16A1301D2j38D2kb5A1sb7D1d36D17d1A2620A2e9aA030cD0rb5D2ia3D1bc1D0va1A1pe7A147aA2gf3A", "0l50A1z5aD0qd2A0m15D1887D2p33D2q13A21a3D1d21D2c79A0wf1A0p4cD1neaA0sd5D06a1A0u31A1t09D1m47D0v99A0473A", "0mc0A1z57D0b62A2r89D0c05D2i21A1f40A1y01A2c63D1uc5D2de9A1ca2D2980D0f1aD2221D0y49A0728A0rdbD0va9A24e1A", "0d80A0m32D0b77D2330A1hc2A2i85D0y14D2fa4A2230D0g12A2b0aD1650A1j62A2af6A0k9cD1w18D1ncaA1o80D1m5aA0uc3D", "1240A1842D2n26D1f86A0o04D2m30D2e22A2p7bD1z68D1de4A2kc5A1702A1pf8A15a2A0y94D1g26A1u94A220aD14daD1xd4D", "1z30A0d27D0m93A0j1cD1c21D1761A2i5aD0404D1n12A1m53D1093D071aA0va0A1ub3A1555D1eb5D1w80D1sd2A0y80A2k69A", "1i41A0l3aD1701D2q60A1h0cD13d3A0k05D1vb9A0762D1d87A1u60D0109A2d18D1xd5D25f2A1004A00d9D2278D1500A2ia3A", "0qd2A1o85D1i49D0m83A0l41A1a62A20a7A21a3D0312D0i10A0u2bD0009D0y05D0s00D1609A1nf9A136cD14a1A1091D2ef1A", "1hb2A0b37D0k36A1y94D170aD2a86A0td4A0f8cD1i02D2060A0i40D0vf3A0rcaA002cD2924D1xb6D1679D0n02A1v09A1n32A", "2jc1A2q81D0o69D2a66A1a93A1g2bD1806D2pe0A0m40A1ub6D01c3D0v16A1c23D2111D239bD1x2aA00e9A0675D0s04A1pb9A", "0982A2j46D1233D0b68D1l45A2me0A2l7bD2pa1A1v39D0032A0339A0v02D1u00A1w00D1nd5D011cD0f17A0uc1A0yd0D0r52A", "0c60A2m04D1f04A1730D1939D14a9A1i02D0l56D08f6A1ua5A1od1A1p8bD0xb4D2o36A1n32A1xd3D2ccaD1v1bD1eb0A0190A", "1ie0A1f81D0q79D257bD0oa3A2774A2n07D1090A1354A0g13A2pc0A04c4D1m0aD2g45D1ud6D1e4aD0s03D2d20A2k00A1xc7A", "0ba3A1i16D0c70A089bD1af3A2a24D2929D0m02D1y30D2l78D0k36A0zd3D1v15A2h0cD00c4A0ye1A0702A0rd1D1wdaA1p09A", "0e65A1a08D1h3aD0j40A0q14A0m65D18e3A0h6cD2q23D1330D01b9A1ub5A07daA04c3D1021A1401D05b0A2r97D1l05D02d0A", "1i40A0b19D2a41D1o63A08a1A0q22A1f96D0he4A0i6bD1dc8A1w02D1664D0y02A2da2D2610D1vc2A2447D1lb9D1m70A1n79A", "2850A0l08D0i20D2534A2n14A0a74A0g93A0242D173cD1w95D2p9bD0od6A27b2A0nb3D0xe2A1nc9D15baA2g20A1e1bD0r5aD", "2jb1A0919D1942A1104D1f10A0a95D2a97D0pe5A1pcbD0g61D0169A15e1A0z5bD1s93D0y00D0873A1na9A0r80A0228A0s02D", "0le2A0945D2f45A0f09D0p70A1caaD1jacD0o06A0g31D0u30A2c43D1w91A23a7D03b9A1b02D1422A1p0bD01c3D0y02A0x51A", "1i81A1951D1z1aD0ib0A0g28D1jb7D2qf2A2pd3A0456D2e2aA0363A0o0cD1b63D2225A0v05D1h8cD2702A1w02D0721A1ecaA", "0c80A1260D09e0A0l25D0d12D2808D2157A2bc4A2n03A0120A1n64A1m3cD2ka2A0z34A1q27A1e0aD1uc2D1vdaD2g10D057aD", "0b90A0a97D1o35D0p73A1230A2f01D28d2A0901A25b0A2qf4A1f70D1p59D0r94D1n0aD03aaD10d2D0z33D2658A1waaA0sf0A", "28b0A2i85D0d2aD2l67A1l38A260cD1k90A1n68D0l21D1pb9D14d7A2a33D0vb3D10e2A1u99A00d7D1r30A2d43A1v45D1ef5A", "2m91A1934D0c57D1ae2A0b19D0k26A0h51D0f2cD1ib1A1j9cD1b06D0632A1w06A1660A2g13A1s76A1xd3D1uaaD0r53A1td9D", "1ya6A0q46D116aD0gc1A0m63D13f1A255cD1566A1z41A2n08D1o22A1da0A1482A2291D1e04D011aD1602D1n31D0w06A2e1aA", "0i22A1105D2m1bD0919D28a0A2980A2r83D0td3A1qc0A0f64A1b52D1f27D0450A1wd8D1yf5A2e03A1l20D0103D07e1A0zdbD", "0l91A0h65D1r6bD0fd4A1sb2A1169D0y93D24b7D01c9A0a71A0651D22b2D1eacD1k03D1c43A0223A2ccbD1xc0A2a01A0xe0A", "0mc3A1i3aD0e77D0c31A2194D2n54A0b70A0d01D0n15D00a6A189cD2ee2A1q00A0s15A1uaaA1489A0x63D1n19D0y17D0z23D", "1i31A1219D0m51A1a53D2a13A0d36D0880A2m70D2r76A0f6cD0jf0A0na3A07baA1sc8D2g01D1ud7A1513D1l0cD0yc2A0rd5D", "1144A133aD2846D1228D23d1A0o92D1y60A1i4cD0900D2r00A0zd4D0432D0ydaA1w64D1525D24f1A2ke6A1r23A1n40A1ea2A", "0l61A2j12D0d56D0k20A0j28D29c5A24baD0s92A2a0bD0re6A0719A0220D2086A1s05D2g93D1wbaA1efaA2205A1554D1u9cD", "0l81A2965D2m7bD08d6A0d12D0y42A0c20A2c26D1jb8D2l28D1rf5A1b20D0xaaA1vb4A051aD2e58A2262A1504D0wb4D061aA", "0d90A0958D1h66A2f6bD0ae6A1i13D2811D2lc2A2p26D1p35A0353A2edcD05baA16daD231aD2r0cD2gc4D0rf2A1n71A0v30A", "0j72A2q62D0d68D0ae6A2o45D1340A29abD08b2A1g13D1i21A1r17D0409D1dd0A1591A221bD1xb4D20a6D0r97A1060A0zbaA", "28b2A0l26D2a9cD0h50A0j38D2935A12f3A2m03D0e6aD0141D1o02A076aA1w4bD1p92D0619D0ud3D22e0A15a0A0321A0z19A", "0h60A0925D0e33D19c2A2q24A2lbaD1s48D1g1aD0478A0n98D0631A0uc6D1k60D1na7A1x08D26c3D0105A074aA0sf3A0280A", "1i41A0m0aD1y05D0991A2776D0i28D0243D2k03A2219A0k94D1l01D2ne2A2r61D0w20A1u6aA1qb6A179bD1vdaA1e6cD1424A", "0980A195aD0qb3A1120D1a55D0h08D2h35A2ad1A2117A1k23D1p58A0x7aA0526D16d6D2c6cD0vf5A0sa0A03c2D1042A1x0cD", "09b2A089bD0l91A1i06D0o00A1x7aD2g64D2830A2r71A00b5D2c38D1ce8A2a16A26d4A0222D0730D0r3aD1t7aA0109D1v4aA", "0gb1A2m69D2891A1i43D0q40A2a06D29d2A1k03A2p4bD0u41D0b22A1n73A0n78A1409D2400D01f0A2ge8A2edbD07d6D1x28D", "2872A0c1aD1z34D1ac0A0841A2n22D0950D2la4A2458A0n07D0x99A0w1aA0z39A1e26A22c8D1200A07c2D1500D1667D29a6D", "0gc3A2853D2j93A111bD1a51A1k27D0y75A0m21D2230A0d09D1cbcD2kf3A0z07A15eaA0035D1qcaD1ee1A2d95D1lb8D1w81A", "2q85A0h6bD0i06D1ib0A1a42D0d23A1p60A2190D2g06A1n04D0w65A1e0bD2c2aD1x69D1q41A2oa9D0494D2nf2A07d9A104aA", "0j62A0m59D2j44D2p91A0k92D1lc0A2cc9A1ee7A2f27D1c26A2r02D0506D2209D2k98A15f2A2e8bD1vc7D1x42A0rd5A1wbcD", "0h93A121aD0c55D2hf4A0ed0A2090D2j70A1i21A1u17D2e11D0t50A2ia2D2cb5A1e0cD1497D2648D0u5aA22c9D02e9A1sc9A", "1351A2q08D0j52D0972A0b1bD1111A0lb1A2h97D23aaD2g35A04e9A2p94D14dcD0680A0y02D1v04D1ud6A1q92A1m97A1e33D", "0m63A0c4aD1o86A2163D2680A1361D0t45A2bd0A1h2cD0yc8A0s25D1ma1A1d07D2fa7A1bc8D2g22A18f2A1s03D0729D1pa5D", "0m73A0l2aD0e73D0950A0q33A0f40D1a76D0zc2A2ae1A0y78D2k06D2ea9A0n13A005cD0ua1A1rc8A2cc9D15cbD1x54D1wf8A", "1130A1z07D1i33D1g65A0bc0A1wa3A2n30D0816A2d0cD1he3A0n49D0290A1nc6D0v01D1jb1D2c79A0r72A0s14D1a5bD00baA", "0ba1A1927D1a79D1zc3A2805D2me3A2047A0tabD2gc5D1f81D2b0aD1e80A1403A2127A0x73A0yd0A0s53D2n10D1c77A2e6bD", "1260A2854D0ha3A1937D2m50D1he4A0m02D1745A0k86A1a00A1y20A0u6cD0zd7D0sa9D03c9A2cccD2ed0A1s2aD2k28A0404D", "0p92A1269D1i70A0b1bD2jd1A2530D0ib2A0q24A1y40A2649A0rd7D1m08D1nd5D0412D1p05A03f2A1e10A0s57D1x05D1472D", "1i80A2j00D136bD19c4A1k62D2f20A1za0A2b62A1s79D1l03D1542A00d0A14d0D0af0A0515D1c35A2418D0r17A0y87D0sa6D", "0c62A0d58D1k53D0h26D2f34A2ae6A172bD2kc7A1ha0A1o80D00dcD0s86A2e98A1v2aA01a5D1w0cD0714D2g08D164aA0612A", "0g41A1i39D0960A0i93A0850D2n87D1y07D1715A04e9A2l94D10cbD0212D14a0A132cD1c20A1uf5A07c2A1b43D0x00D2e80A", "1283A0o2aD0c24D2m50A2j21D1f06D0801A1gb2A296cD26b9A04baD1m36A1ea6D0rd9A1xc6A1478D1629A2269A1db2D0z0bD", "0i52A2546D0f0aD2q72A0qc3A2198D0b23D2ra0A0tabD0rfaA0x21A2l70D0s01D1c37A1b00A1114A0vc3D1615D2e0cD02e6A", "0972A2517D1i4bD1290A0l50D2m11A0tc6A1db8D2144A1m35D1e01D02e5A26c0A1rb2D1n5aA0x04D0waaA0yd5D0z53D0ue0A", "28b2A1k6aD0ta2D2ne0A0l26D2548D2j5cD1o23A1n74A1504D2902A21a0D0048A0144D0742A0z94D26d9A0y62A0xd4D10a0A", "0m73A0q2bD0a55A2855D0g58D2pf0A1da7A1890D0yd3D0ub0A0x90A2307D0t15A21c7A0p13D0537A1561A1v15D1f01D1xbcD", "0l81A0p47D0ba0A2ba4D2504D0i20A2l61A2m7bD1s57A13f0A0z16D0042D23a2D1vbaA1c49D2g20D1g00A1tdaA0s02D14c0A", "0q60A2j61D0i07D1334A2855D1i11A023aD1zc3A255cD1789D1se7A2143D16a8A1ve0A1ub0A1e03D1441A1501D1ma4A0u1bD", "1i80A0j03D0d68D09b2A1150D2id7A183aD0820A1nbbD2l00A0ef1A2346D0438A0z1bD0260A16b5D2ga2D0r9cD1j68A1m42A", "1270A1300D0848D0h94A1z6bD0i52D0e45A19f3A1s19D2q12A1wb9A04b1A0714D2id7A1q1bD1x54D0w12D0f66D1cd1A1n20A", "1y61A0q01D2f46D2q83A1179D1720A1pc6A1w44D08e6A0d63D2oabD2kd2A2d03D15a7D0j03A29a0A2744A2c90D0706D1x40A", "12a2A2faaD0e53D0h80A0937D2n35A2j20D1f66A130aD0cf0A0u20A1x25D0nd7A1p60A1q02D15d4D0718A1v1cD0sd0D2602A", "0i73A1908D0d45D0l11A23b1A1a7aD0851D176cD1d93A1oe6A0406D1n53A2pd0A0z02D0rc8A1v04D109aA14d1D1td7D07a8A", "1ib1A2m62D2a72A0o7bD2196A1jb6D03b8D0e04D1de5A1g01A0w91A2o53A0j20A0f10D0rd2A0008D1u16D167aA26a4D155aD", "2q92A0g64D2072A0656D1bc4A0939D0069A1pb6D2m31A0t92D280bD14a0A2n40D1i11A1s50A0se0A1vd0D1xc9A1n14D0ucbD", "1i30A0h12D2p09D0992A2398D0f16A1376D2f9aD2g74A0vd3A2420D1l5cD2d17D0w34D0r12A16b4D1x6aA0252A0sdaA1gb0A", "28a0A0d1aD2p66D1924A0a94D0932D1o42A24f3A2q80D0j48D2688A0604D1b60A0r07D0y4aA1e0cD1nc8A1040D1476A1qd4A", "0c61A0l19D1366D1i20A1a94A0d41D2hd3A1pa3D0k9bD1g47A2e10D0y43D1605D1jf7A1004A0w27D2202D14b5A0xcaA2g80A", "1aa4A0m18D2n84A1da5D0h06D0oe1A2850A0na9D1o52D0u28A0g20D2l30A0yc8A22acD15d7D1v6bD0vc3A1r0aD0x80A2p01A", "12a0A0h28D2786D0b24A1840D17c4A1i22D0478A000aD2m42A2b84D1p09A1566A1e50A0z5bD01c9D2e2cD2pf5A1v62A0504D", "0la2A0g26D1z33D133cD252aD0860A1101D0x46A0y10A01c0A0788A16b1D0r68A0u25A1b30A26a9D1cd5A02c7D0sc5D1x05D", "0qa3A1c66D0a94D0ed2A0971A1g34D1bf3A2cb2D229bD05c0A250aD1t43A1304A1s51D2e49A0n26A1h98D2df8A1527D0z58D", "0g70A2j21D0167D1s94A2933D0i33A1y94D1369D1hf2A1rd7A1g06D1f15A1438D0zb7A1i2cD24c0A1bc0D161aD0340A005aA", "0b64A250cD2r09D0940A0i64D0fe3A1ob0A1788D1h90D1a92A1y9aD1q82D2910D1b23D1627D0wdaA1xd0A2ef0A0t05A0y23A", "2871A093aD1235D0q62D0e40A29b7A2ia8D17d6A0v49A2000D19f3A1q23D1ma0A1f0cD1ld0A0c00A2667D1va4A2k8cD2c08D", "0970A1z65D1ia0A1108D2534A1f92D02d2A2a13A1h10D1d9aD1g1cD0f04D1m58A1e63D20a7D2490D1nf1A10e7A04c9A0r42A", "12a1A0l01D1i31A250bD1z66D1of4A0b59D2bc2A0i10A2gd8A1p34D1m70A0y0aA15c3D0s83D2950A0406D2ecbD0ve0A1uc0D", "0p42A0c04D1o37D1d21A1l90A2851D1kf1A1100A0z49D0201D2486A1c67A03c6D18c6A0wcaD29acD1470A1bc4D2k3bD26b0A", "0991A0i57D2a89D2f64A1883D2q81D1qb9A1xb3A00d9A1b8bD1h04D1233A1428D1c2bD0e00A0ue5A2100D0y5aA1ndbD0xfaA", "1i60A280bD2m51D2i80A1947D1ac3A1d17A1y05D1gbaD0w8aA15a1A1la5A10c5D2d09D16a3D1tf9A0re4A0n01A0z59D0y64D", "1k71A0d66D0cd0A0g02D1f00A1o58D2o94D1932A0000D1y90D043aD2496A2bf6A0u52A1u5aA1e5cD078aD1sb6A0s27D1668A", "0c91A0d27D1i11D0q64D2057A0oe0A0l49D1db0A2l40A2o2bD0w70A0t03D1q26A1vd6D1013A1ne8A24c8A1xd2D16d0D1eccD", "2m90A1920D2j78D2nc4A2q36D1836A0e0cD1of3A1k43D087aD2d0aD1v65A1sc5D0708A0259A00b1A1w17D0s15A0u78A16d3D", "0l30A1234D0d90A0c11D1378D0h0aD2r56A2j04A1ke5A1hc6A2273A2f5cD162aA05b0A0r13D1s96D1ncaD1e50A1cb2D0zb0D", "0jc1A1h97D2j93A1215D2321A0b01D2ne5A0h3bD1q64A0z45A0d09D0s00A2c19A2259A1607A1023D1sa1D2dc3D1vccD1nc9D", "1280A2528D2374D0c31A2q0aD0l40D1v60A2r05A0fe0A1a56D1d03D2e01A1b82D0u58A146aA0kc6A03bbD02e8A1p4cD2d01D", "2821A0q12D0t05D2b90A1203A0f91D2174D2fe1A2o08D2p47A0e74A1p7aD05d6D1h78D29f6A1ec0A00b6A2dc8A1n2aD16d3D", "0d71A0l28D1f26A1a71D0b56D1253D220aD2d09A1t16D1xb6A2lb0A1z2cD2k7aD0u51A1q13A075aA15c8A1d11D0r47A0204D", "0da1A2819D2f67A2m72D2ia6D2ke5A1107D0b25D1g16A22d0A1w47A0252A1v5bD0u80A0wa4D2gf1A1443D0m00D0vb0D2100A", "09d0A1z44D0q42A120aD1y91A0e15A23b0A1jb9D0gf1A2l71A0n08D1579A1c77D0z3aA1sb0D1v22D2d20A0f10D1x36D0s03D", "1zc1A1375D0b72D0pa5A0a5bD0h67D0180A0r67A0o09D0za1A1p59A1y16A2617D160bD14e0A1o20D0234A2de7A2414D1ed0D", "2j51A0b46D2139D2r90A1ab4A2h24D2la8D0533A299aD2q4cD1v72D1s70D1h94D1437A1801D0seaA2ge3A03c1A2001A0x72A", "28b1A0l22D1937D0h6aD1z64D2q35A18f1A0f0bD0i13A29d3A1c87A2e51A1566A0w04D2ge9A2630A0y35D1vdcD1j09D10d1D", "1z43A132cD0b3aD0o38D0l03D0j46D1f01A2pc2A0323A2k30A0nb2D2ce2A0201D07b8A1672A1k30D1eb9D1l92A2ld8A2gcbD", "2871A1z58D0l06D1y22A1he4A2m53A1fa0A0p80D2fc5A1n7aD1414D0y94D1d02D2g06A05f0A0xd2D1653D073bD2c39A1m00A", "1ia0A1255D0qc2A1a50D1k33D0c49D2667A2b33A0ta7D1088A2727D0ue3A0349A0k1cD1b04D2f10A0rf6A2e10D1u75A1m02D", "1aa4A0d5cD0957D2n70A2pf5A1d70D2189D1s55A2f72D2ed7A2308D2924A2c14D05c1A2k06A0369A06c1D1487A1rc5D0w64D", "28a2A194aD2m3cD2572A0813D0o10A0n16D0v94D1y00D2r18D1xa8D2oc0A07c3D2490D2fe3A1w52A0y6aA1r28A0u8aA1lc7A", "0mc3A2576D12a2A1h48D0of0A2p75A2m0aD1md2D0i11A2o02D0u58A1xccD1e46A0y06D0wc8D1430A1t20D0042A01aaD1s39A", "2871A0b69D09b1A12e1A2545D2n21D0840A0e0bD1s98A2j14A1j09D1693A0zd2D1n07D0057D14d6D0w5aA0v63D1x20A0u39A", "2ma4A0o48D1h4cD0a44A1z80A2j06D1d05A2f81D1820D2252D2babD0724A0v74D2kb0A1429D1xc9A1t28A0s4aD1v20A0fe7A", "0g72A0m03D0i51A1z6bD1101A2556D0fd2A23f6A0932A1y38D260cD12b0A1s90A1na9D0u41D0zdaA071aD2ed3D0wf1A15b0D", "2891A0g42D2bc1A2q62A087aD2n08D0f23A0644D0n06D1m86D2104A1r38A0y50A1tc9A2h0bD1720D0704D1bb5D051aA0s5aA", "0941A0q43D0g07D2f14A0f31D2mb0A132aD2292A0x75D1b90D06aaA296cD16b6D1hd4A0ud5D0lf1A0s73A0r66A2gc9D0279A", "19c3A0h66D12e0A0g60D093bD2q80A2n32D1pa5A2l38A0m04D2k99A1d08D1j11A1u59A1s78A0y59D1rb9D1l17A0rd2D1401D", "0da0A1772D0m18D0q23A200aD1874A0f94D2416D2mc4A299cD1d14D0443A03e3A1u0aA1pbaD0u80A104aA059aA0sc8D2550D", "1ib0A0893D0b5bD0kd6A2991A1116D0g04D2136A0ydaD1g16A04f9A2261D0ne1A0xb7D1ba0D1x52A0032D0356A1d88A021aD", "2882A2556D1h88D0hd0A185bD0p82D2i39D2q32A2k64A1ea1A2c14D0i13A10c4D2de8A000cD0w32D1tc8A2e50A1c40D1ja8A", "0m50A1i02D2n14D0ab0A0q10A1o39D2gb3D13d3A2686A0s36D1pc9D1649A0w91A2330D1c2bD1td5D0u2aA1b72A1x87D0re1A", "11a4A0m48D2p85A1kd1A0e1aD0d41D2i50A0p14A1t06D1sc6D2a9bD0t47A22b3D10eaA16caA0s2cD2e81A1jf4A1585D0134D", "2574A1a2cD2f7aD0l48D2ae2A2q14D0j22A0f40A2c47A0e10D0v56D1cc4A27a5D0y08D2d06A1rc2D0ta0A0093D0uf0A1x70A", "0ca1A2827D1y54A1h73D0j30A1c22D2dd3A0820D27a1D0e75A2la9D0xd6D2p2cD0149D1b29A2605D03d8A0uf5A07f0A1e13A", "1i31A2q39D1101D0p53A2511A1953D1cc0A1o1cD2d71A2aa5A0xa0D2ba7D1x77A13f3A0307D16aaD0095D1589A1qc9A1tccD", "1a92A0m06D2a5aD0o12A1o92D1331A1788D24d0A1y90D2c74D1se6A2kc5A1803D0y66A1r60A14aaA0a5cD1b08D0308A1ed4D", "0q44A2j45D283cD13b1A2r81A0i01D2021A1829D0fa2D0l01A1pd1A0467A2ef2A2998D05aaA0w60A1md4D0773D0y03D150bD", "0l42A1237D2505D2qa4A0k05A0p8aD1pe8A1872A0z33D173cD2472D1590A0w09D2d69A27a4D0890D00c6A078aA16e0A14d2D", "1263A0i54D17e3A0c3aD2pb7A1a0cD1ga0A0397A1e91D0z66D0w1aA1vd7D14c3A1d27D2e25A1c88D1s05D0149A2d04A0rbcD", "0d92A0m0aD0e75A2o92D2906A1zb0A1l48A0qe2A0k50D1p46D0y73D0250A0i23A00d4D1508D1v95D0u13D1x11A2p2cD1r30A", "1za0A2a93D0d37D0m43A2o13D0912A1i1cD12f3A1741D2287A1t05D16c2A0fa0D1v80A1e63A0rdaD1r3aD1u85D1b67A1xbaA", "0l80A2m7aD28a2A0b6cD2980D12f2A1f24D2o20A0n62A0z00D0ec0A1z42A2p68D1n29D2628A0y0aD2r05A14daA0ua3D0737D", "28a2A0b48D0i4aD1z55D2573D1j51A1d22D02c2A0t30A0s10D2j4cD0714D1vf2A0a14A04e5A1m08D0rd7D2d67A0x46A1nd9A", "0ca2A2853D2r81A112bD1350A1oc0A0ae1A2l21D0v26D2004D1069A0s02A16a0D2d99D1u20A2675D1wc9A0649A14c1D1ecbD", "0be0A0956D13c1A1762D1z53A2r24D0o0cD2921A0l0aD1l02D1m79A1686A2k37A0508A1v74A1090A1j88D0a40D0r06D0ud0D", "0l71A0d53D0q06D1811A1z30A0a19D20c1A04a1D23a5D2e31D1q59A1nf5A2678D2a7bD1ecaA15a7A1r2bD0yd7D02e7A1j53A", "2832A0h27D2aa6A0g39D11c2A0b54D2i60A2182D0x59A158bD1614D0wd0A1mc7D1s0bD1890D0ff0A1g10A1n19A0u89A0141D", "0lc0A0e71D2n85D2ra5A0b2bD2978D2337A1z63D2108D1406A1x57A1fe5A0771A0006D1u87A1e24A15caD0225D1v04D2k11A", "0l50A2n15D0c31D0j33A2ob0A2hd0A125aD2pa4D1t74A2903D2kf4A1d15A0za8A1md0D26c7D058aA2l6cD1r90A010bD0s58D", "1a61A2146D0k14D0g43A1s2cD2841D1113A12c0A1qb5D2d19D2280A1te5A2e06D0w94A0268D0ua9D1xa1A05c3D1d88A2gb9A", "0952A0h06D0d53D1k15A2r86A208bD0bc0A2b35A1cb8D2i81D04c6D1x1cD1uaaA2d80A1be6A2m00D0200A2e93A015aD0778D", "1z50A0l52D2528D0c31A2j94A1a4cD2d01D0f16D1yc1A12f2A2e01A07daD2g0aD2a50D1n15A1u72A0277A0s09A16b6D0r9aD", "2862A1y35D0i0aD0k26A2590A0f60D2g89A1n1cD1h97D0x08A01b0A07e5A0q13D1j20A1xb3D0048D2ic6A0r6cD26c9D2ce9A", "1190A1a21D0c08D1941A0e85D2o67A2af3A2q0bD1d05D0md1A1803D07d1D1v3aA1xb2D1617A0s01A1saaD04b9A1nb4A0ud9D", "0bb2A2987D0c55D1g91A1k72D0f6aD0t50A2h67A1bd0A0u33D2j33A1r06D2m13A2o4cD0430D1p37D2g0bD0w74A05f4A0nd7A", "0l32A0c34D2n50A1i3aD2b2cD0udaA06d3A2ob3A05d3D0h77D1d50D2k99A1qbcD0068A0z93A0kf2A2g05D1t73A2202D1536D", "0qe0A1163D1i71A0i06D2j11A2q3bD1879D2ia7D1p34A0f31D1456A2lc0A0439A1058D1wa3A15d9A0sdaD1na0D1xc1D0rf9A", "0q72A1775D0c08D2p25A0l52A1hd0A0223D2j7aD1804A2gb2A2q0cD0m40D0af4A1521A0r02D0y90A1xbaA2b9cD1cb2D2k2aD", "0ia1A0b29D1374D2777A2i24A17e3A2q42A2362D1022D2997D1n05D0h00A0fc6A2r5cD1k00D1420A1x70A01cbD0s45D0782A", "1ia1A0c4aD0m37D0901D25c0A1h6cD2033A06e9A1s69A02c0D1b33D1300A1q74D0x4aA168aA2dc6D10f4A0uc3D0y2bD0429A", "1i91A0d65D2jd0A1937D280cD0a32A0e4aD2f51D2bf5A2608D1rb3D2r14A1d23D0350A1xb0D2d20D1670A0169A1j74A0r56A", "1354A0d59D1293A0a07D1g04A0e63D1ic0A2pa0D0205D0661A2q0bD2e23A2331D153aA019bD2g13D1bc7D0uf5A1n27A0511A", "0ge0A0b69D2891A0j25D1z42A0813D1h0bD1561A1816A1q67D1md7D0yc1D1bc1A04c9A03cbD1r11A07b7A0wfaA1gb3D2e38D", "2n64A0l58D25d0A2m0aD1i31A2la6D0i11A1960D1616D0r86A0y80A0352D21a3D140aA2e8aA00f7A262cD178bD1r02D0wf1A", "0c92A0m58D2555D1z3bD0j53D0850A0kb0A0t11D0g33A2411A1ne8A0204D1590D2k17D0u5aA00d1A0xdaD0419D1p19A0zc7A", "1i50A0g46D0p70A2m29D1f72D17d1A2900D1l2bD0ra5A0590A2k99A1g12D1tb1A1wd4D1s9bD1520A0v26A01c8A0sd1D1u06D", "2j54A1k27D2n19D0g30A2732D0a00D1l94A244cD1798D16b7A0u10A01e8A0xdaD0od2A1ed3D2eb4D1w80A0374A1nf3A1d14D", "2q25A0h0bD1i50A2m52D2425D1184A0t76D01b6A10b1A1nb9D1b40D1v91A1c31A1q23D1407D1p06A27d0A1jd8A0sd1D1u49D", "2r86A0i09D0936D0k66A1zd0A0q12A2cc2D2j13D0161A1eb9D2a0cD2q8bD0042A1j90D0351D27b4A1wf1A0vf9A1v92A2e05D", "0h91A2m18D1y82D17d0A2o14A1p85D2966A0j1bD1bc0D0f36A2r99D2dc9A12f3A1wb7A1u05D10acD07b1A0u56D0s97D1x54A", "0pb1A0l55D1182A0a2aD2o53A18e3A2a07D1300A2da2D0z33D077aA2l4cD0uc9D0w62D10d0A0633A0101D0x20A14d1D1n4aA", "28b2A1i08D0j46D2500A1364D2r43A1y01D0f25A089bD2ae6A0v20A2478A00d3A1492D272cD1u5aA1b5aD1590A2p90D070aD", "0m43A0k17D1h61A2r21D2b2bD1849D0ia0A1904D1o95D0tf1A0vd2A0181A1004A29c5A2ga0D2d21A0r88A0scaD2c83D15c7D", "0h53A1i28D1a32A2o87A1o7bD0e34D0mc0A1pa0D1bc6D22e4A0w13D2380A0106D1m15A1tbaA1na0A0n40D10a6A1s3aD0u81D", "1z90A1k29D1a30D1yb0A0k76A172bD0g03D1d10A2o30A1q39A24b4D0u98D2rf2A2md4A1ecaD1sbcD2d60A2h27D26b1D0xd0A", "0p70A0e76D2n12D28d0A2i22A0na8D2pa6A0m1aD21a1D1d57A0730A0o94D2f05D1g00D1r89A1xf0A0239A2d05A0u6cD0z2cD", "2j74A2q66D09d0A0883D0k80D120cD2pb6A1d48A1u69D0f92A0u0aA2k2aD1sa9D2lb0A0228D1526A2ed5D1r06D0y14A1xf4A", "12a0A0c21D0907D0a45A2367A0099D0806A2o15D1461A265cD2fa6D0bd3A2023D29abD05c0A03c8D220cD0y23A2efaA0785A", "1261A1z61D0l43D0c38D2825D0a20A1a0aD1hb5A0v09A1jd0A1p00D1s9bD0390A250cD1u97A0400A0x41A0r06D06d7A07d9D", "0i63A2m08D1h4aD1i25D1901A0gc0A1o90D2101D2381A086cD17a2A2403D2fa7D2df0A06f6A0w37A0sa2D1t4aA1x50A2gb9D", "0c72A1264D0hf1A0g68D0q0aD1k56D2fd0A2q25A03c8A1742D0wbbD1b41A1g03D0y12A1518D0vb3A2k0cD0790A066cD0594A", "1991A0l47D1171D13e0A0909D0b54A1203A0j5cD1z34D1g38A0t31A0411D1bc6A14d5D1x70A0050D0rb0A1edaA0u07D16dbD", "0931A190bD0q64A1z66D0j31D0p05A1290A1kd1A1of4A0faaD0rd1D1612D0z93D03b9A1uacD0n10A2e00D2g50A2214D07b5A", "1i81A2m57D1885D2n51A0g69D0a7bD2418D1l24A1w18A0tc0A10c1D27f7A1ne4A2101D0z45D2606D1ra3D1520A2fd7A1438A", "1z61A0i08D0p32A0k53D1h80A134aD0j12A17b2A0fa7D21e5A0ra5D1c04D16aaA0sb2D047cD1ud2A2l70D0u41D2e5aA06caA", "0ib0A2q55D2n63A0k72D0o89D17e5A0p08D1a10A1y97D1960D271aD0f9bD0w1aA1g11D1p14D2g82A15d2A1v30A0734A1e4aA", "0l60A0k31D0p26D1383A1f89D1d34A2nc3A0ie0A068bD26c1D1b3aD1w3aA05a7A1y0cD2c40A1cb5D2e14D0n08A1l28D0712A", "2872A2524D1152D17a4A2r3bD0e18D2316A1d32A0o50A2pa5D1090A0670D01aaD1rc9A1qacD0fc1A0z0aD1ee3A2e12D1s10A", "0992A1a18D0b43A2j72D1o99D2ic4A0t70A0g50D1y16A2d4bD07f7A0k95D278cD1q0cD0523D0ua0A2k25D15f1A0se9A1n77A", "0ma2A284bD0ed5A2q63D1760A0j10D2086D1ba8D1u86A22c1A0b44A011aD1r20A2917A0u02D0k15D0z08D1nd9D2hf5A1w79A", "1z63A1h14D0q5bD0b41A18d6A2o18D0ma3A0a11D1d20A0ydaD1088D1n14A26f8A2e66D2927A1s0aD0v95D1b1cD1v8aA15c3A", "2r93A1k27D1h49D2q83D2bc1A1ie1A2m20A1udaD0n00D0x65A0j6cD0047A2p71D0sc5D1700A0zd7D0u59A0y03D1s40A0rbaA", "1970A0g01D0a50A2577D2i10A1yc5A1bc9D2831A2397A2e91A0k09D0z8bD2l17A00e9A12f0A0n92D0va5D0r3bD1rc0D1s07D", "1i70A0i69D0c32D2855D2af3A2m30D1747D232bD0n27A06d1A26c7A01b0A0r07D1n0aD2432A0y24D1449A1t0aA2p02A0zd1D", "1f71A0t47D2797A1905D1d41A0s63D2m19D2571D1xe1A0019A2eb0A1403A188cD1sb9A0y47A1n1bD1re9A0zdaD0w21D1603D", "1kb3A0e68D1a45D1i40A1374A181bD2f00D2r00A2laaD2a93D0nf2A2o26A1522D1409D0097A1q20A0vd1A1n43D1ub1D1008A", "0d63A0m43D1340A2n59D1h2bD18d0A0p00D1f20A02b9A1l9cD04b0D0029A0s91A0o95D0700A2qf2A1526D1019D2d67D1va3A", "0l82A0b57D0q60A1k5cD1979D2q84D0o25D2bb0A2lf8A0k02D2p01A15e2A2a90D1xb7A1v40D1y24A1nd2D0s08D1u31A0n08A", "2m61A1904D1262D13e1A1f97D0x24A2247D0i01A2347A1g21D16b0A011cD1590D2hc7A26abD1e30A1ba5A0629D1x84A2c4bD", "1a50A0d50D1256D0oe3A0i18D1lc2A1i31A2b1bD2152D2d98A1x94A0x9bD0074D0406D2601D1v5aA1t11A2gb9D0z86A2e90A", "1z91A0h37D11b0A1201D2b66A252aD01b6D19d0A2m14D162aA1553A0z0cD07d0D1xd8D0y73A0p05A1wd2D0t21A2e8aA1a7cD", "2m30A1z35D2j63A0a0bD09c1A2i58D1y93D0ee1A0w97A0l12A2ebbD0831D1516D01c6D0y80A26a3A1m09D164aA0v00D0784A", "0la0A0i1aD1945D1i21A2041A2q78D2b12D2ae4A1j91D0uc1A1h2cD1v65A0z17D1x83A1ndaD0648A0y78A006aA0s05D2673D", "0p23A1i05D1h62A0f57D0r03A1t62D1409D1qb2A0z2aD0307D1687A1043A2k94A1o89D1570A2h40D2407A0ie1A22c6D1ud2D", "0g80A2564D0888D1i42D2i30D2be0A1h29D2p25A1344A231cD2eb8A0w86D1xaaD22e8A0r07D0ucaA1664A1b9cD0e00A1la0A", "0db3A0958D1151A2q24D1f84A2iaaD27d6A0t30A2909D2cb4D0o26A2206A151cD1vd6D1b71A0w71D1x90A0r20D0s76D14d2A", "0cc0A0g60D0l43D0j66D2q85A0m09D1a1bD0a04A0i43A1u92A0xb8D06baD1627A2d66A00e2A0704D1572A0zbaA0r35D0vacD", "0h83A137aD2828D0q60A1f85D2r40D2he2A0g33A2oa7A0f2cD1015D00daA2g33D15c3A22a2A079cD2n10A2d01D1m2aD06faA", "2852A1a32D230bD2h09D2781A0r5cD24a0A0p25A0z34D1m40A2679A1876D20b6A2md1A0xa0D069aD0wc4D2p88D0760A2b04A", "0j54A0l29D1i2cD12c0A2h90D1oa4A2017D1edaA0m62D1585D1xf2A0x78A1n35A2g29A14dbD0af6A0t12A01c8D1v12D070aD", "0la0A2i61D0e87D1f4aD1c47A1zd0A0903D2mf0A0u37D0568A2365D1y20A1t89A1a00A0r2bD1e41A1629D15d0D0470A03c3D", "2820A1100D0l27D0d22D0qa4A0c4bD0t42A2r84D0s49A18d0A1h99D0z76A2da0D1g00A2619D108aA1n69A1545D1s82A0ud2D", "0m93A2q73D0d71A1fd2A1o96D0ra1A0479D2r15D0f44A1g07D1a5cD2nf4A0342D0750A0ubaA0z5aA0812A0y3bD2e13D1430D", "1i70A0l57D2m49D1af1A0gc0A1f11D1j53D0e1bD03a4A0a16A2da2D2445D0221A2e03D2g02A05a0D00a9A1pabD1651A0r44A", "1ic0A1z4aD0c30D2q30A2957A2o02D2fa6A2n86D2b1cD08e1A2l90A0g11A0009D1535D0x72D1u72A1q89A1r48D0v52A0193D", "1ic1A0b6cD0i67D2n73A1a09D2840A2mf2A2971D1g26A1s74D22a7A1eb3D1c22D03c5D1d04D2e02A0w80A0620D1408A0520A", "0ca0A1i46D09f2A1z32D1755A1o64D0v71A0l29D1sd5A24a0D0n31A117cD2037A0u51A1017D2c15A0zd3D1u24D0484A2601D", "0g72A087aD2j77D2mc4A0b05D0of1A0k32A0y22D2907D0z63D1x9aA0ua5A2oa2D2202A01b0A2r1bD0f60D1me7A2dccD14d0A", "28a1A0b6bD0e67D1371D1gd0A0q25D0x7aA0l41A1709D0n18A0z0bD0va4D14d9A0u31D1tc9D06f1A1x73A0s23D1e25A1sc4A", "0g30A0b01D1a13D2m83A1329D2n6bD2i07D08c6A0t15D1cb7D0qf4A1s07A0y15A1u76D1vd4D0s63A1t49A1le0A23a2D0u00A", "0m62A1127D0p35A1923D0955D0oe0A0319D2f97A235aD25c0A0441A24b8D2p01D1n81A0093A16d8A2b00A061bD02caD1t81D", "0991A2m5bD1z58D1ob3A1161A0o04D2a12D2141A0w26D1y03A105aA1dd4A0ud5D0720A1826A0881D1v07D0yd0A1r0cD1j09D", "0l52A0o59D0c54D0dd3A0e07D0p01A0m4bD2b80A0n88A2k80D2ga2A2ed7D2935A1n33D0u61D1419D1619A0rb7A06f3A1001D", "0ca0A2828D0g63A2r6cD2543A1860D1h72D1l85A1d06D0fd1A1o94D01f4A2326A0y0aD2102A03c6D1v0aA1002D059aD1510A", "0l90A2815D2j6aD2a62A1z33D1kb5A0817D1i0cD17e6A0s4aA1md8D2981D1vd0A2g09A1t37A2ed6D1r30A1wd0D2k21D0wf4A", "0d82A190aD1116D2803D1k8bD1y52A1if0A0k26A0wdaA1s88D2o00A1p08A1t08D0ud1D0z69A23d0A2c01D152cD2pb4A00b5D", "1y70A1a76D2bc2A1194A0nb3D0z52D0v50D122cD0t47A1v47D173aD2if6A0r55A05dbD2p05D2123A1e43A0l01A1ne1A1078D", "2qd1A1i35D0e61A2093D0p01D2n10A0q43A1y91D1s3aD0467D0t87A1c7bD1x28D1ba9A15b7D0z04D1w30A2d90A02b0A14f0A", "0jd0A0q66D1i28D2q42A0g64D1y02D0k80A1170D2p26A24a8A2302A2b2bD029bD1q21A29a2D1w5aA1e0aD1ucaA1vcaD0s96A", "2q30A0h05D1i33D2f85A1109D0612D03b3A28d2A05b9D1t18A1ja6D1910D1qabD2237D0w92A2d69A0r05A1y2cD1maaA2662A", "0ha0A0b27D2n53A1k84D0pe2A1705D1oc1A0i09D2900A0w33D1s18A0y35A041bD1039A2d89A1502D2g00D0x8cD0v72D1w70A", "0q93A2m6aD0l55D1kc4A21e2A2i50A0a13D1111A0z41D006aA1u15D06c2D1l3cD2a07D1v09D0y09A1657A0u78A0s73A1e93D", "0j74A0c5aD1kb5A1214D2j11A1zd3A2151A2r3cD1ndcD2i48D2851D2e94A1y30A0406D1w5aA1470A2ff5A1qb3D0s19D16b7D", "1ia0A0p52D0m69D2584A1867D1hf5A1a05D1c34A1200A1s5bD2180D2e54A1qc5D1pabD2a00D1e71A1027D16d3A2k20A1450A", "0m81A282aD2n25A2q86D0j63A2hd3A1bb5A0z48A1n09D1o03D0i51D1g42A0202A0pf5A10a0A06c4D150bD137cD1446D0v2cD", "0i80A0938D2574D1i02D08c6A19f1A1z12A1o8bD2f15D0y67A1u76D1m34A2810D0x09D2660A1p1bD1e9aA00b6D1xa0A14a7A", "0b81A0i06D1229D0p30A1ab3A0j10A2a7bD1l62D1gb4D21d2A0ud9A2c39A2254A09f1A061bD1c02D0559A0w74D0730D2eb6D", "1i41A1h4cD0t49D0m61A1s14D0d37D2q90A1nb7A0423A1d0bD1u90D2a95D0a92D0ke5A0xd8D1c01D1eb0A0w09A2ef1A2k29A", "1964A1y15D0g11A0k01D2o35A0l37D1a2cD1s30A1dc3A2q84D06a2A23f4A16a6A2g69D1ge0A10d1D1ed9D1519D1x33D1n60A", "0ia2A0g1aD0429A1i43D1l70A2p97D0s78A0m0cD2385D2442A1ef1A1q35D1sd2A2d59A15abD1v68D0ycaA2be7A2261D1022D", "1i81A2807D0c51D0g42A291bD1h63A1d13A0ld0A20a3D21a9D1w85D0z2aA1s33D1t8cD2ef7A1va3A1rc5D0707A01b8A0x7aD", "0d61A0m03D1z35D1ac1A1795A0k40A2r9bD2h28D0521D0vb1D0g00A12f3A1m87D0x06D1q90A2e89D07baA1680D0z21A1te0A", "2m44A0b17D1h92A1372D2544D2l15A0p2aD0yd1A0d0cD1tb4A1j05D0122A2702D0r10A2k10D05f2A160aA2r98D0se6A1vd6D", "2md1A0h59D0ba3A2fabD0k76D0fa1D1cf0A0e52A1s26D2o35A1103D2c21A1r11D1a02A1u94D1o75A2g80A15eaA16d7D0560D", "0c70A1375D0917D0e51A1y34A1aa3A1p9aD1ed4A2914A1mcaA23f2A2b02D0nb2D0v2aD1b70D0ye0A0rd0D1554D1v69D1490A", "1k91A1o53D1i61A084cD1ab0A2p41D2l6aD1gb1D1r86D2r15D0k10A14f1A1c44A27d0A1u03D22b8D0s48D1pd7A1n40A2c89A", "0o31A2f11D2h04D1107D0d73A2447A1875D1kd2A2db3A0y39D1p16A281bD1xd9D0w9aA1rc7D16d4D1550A04f1A1j92A0263D", "0mb3A0g59D0q93A13d2A1i60A1801D2i26D0k33A0o1bD1760D1s18D07b3D1u01A26acD0u24D10d5D0tf0A161aA004aA0r40A", "1z90A0m64D0p64A2f91D13f2A0805D2n13A0b30A0h49D1w57D0u70D0k01D0289A1yb0A2gc8A0rabD0wd3A0x72D1t00A1009D", "0cc0A0a81D2881A2979D2275D1907D1ta1A1rb6D1304A0qe4A020aD2634A2i52A2da9A15e0A0w43D0105D0u47A050cD0xdbD", "0i53A0928D0j26D2a5cD0e04D0ha1A2302A2m31D24c7A1bc7D1ld3A0w60A163aD0zc5D1030A1nf6A1t93D1qbaD0r74A003aA", "1343A2b3aD0t36D2n24D2490A2r40D0k92D1qf0A2828D2120A10d0A1hb4A2f76A1pb4D0va6D1e60A1512D1m05D0s97A0e04A", "1253A1k04D0b00A1y38D1z5cD2f1aD2p70A2kb9A0t31A2m71D0kd1A0ub7D2l73D2iaaD1b40D1786A1se9A01a3A1rc4D00f3A", "1i90A1345D1960D090bD2478A0p41A1898D1w29A1nb4A1p27D2p82D2dd6A1af2A2r05A1643D0409D2322A0r59D14d4D1q62A", "0c62A2q62D0o0bD1792A2f97D20c5A1k06D1830A22c0A2730D1x49A1y11A07c9D1da0D0yc5D0029D0334D1ne3A01e9A160aA", "1282A0m67D0j64A11b3A0ld2A2r34D2919D1914A1l3cD0hf2A0r06D2450A0746D2621D0t50D1e0bD0wa0A2gaaD1n38A1620A", "0960A1344D1ka2A1708D0h0aD1f81A1o00D0n48A2a25A1r05D2o12D06c4A2699D2e8aA0o6cD10c6D20e6A2ba2D1ge0A1vc8A", "0942A0c05D1a90A1i40D2m0cD0l20A0m00A2a83D2r4aD1c67D16b2A1460A12e3A0uccD1x09D1nf0A1s75A03a9A07c9D04c5D", "0981A0c5bD2q76D2767A1h62D0de0A0i34D1209D0j13A1k30A0yb9A24b0D1436D0305D2i01D0xdaA260bD1p62A0sa6A05faA", "2m90A0p70D1835D0d33A0372D1s78D2d77A207aD2907D0i11A1t3bD0w02D25c0A1vb4D2lb7D2ae6A2b53A1070A0ze0A0saaA", "1i70A2j33D0e26D0d48D0a26A2da7A08c6A0l40D2f0aD16cbD2eb2A2504A2l50A2pe0A1vd2D00b6D1t7bD0s4aA1u4cD2b31A", "2581A1227D2na5A2j05D1a02D1j02A0i5bD11d4A2e10A0110D0347A0281D14d5D0f27A1gf2A1q60A0708D1s83D0z6aA0r0bD", "0m52A2504D2o00A1249D1d88A1j00D0j22D1h5bD26b6A29d7A1ta2A0sdcD2r07D16a3D1e27A0107A2p70A0tf7A1570D1ma6D", "1290A1117D1931D0m65D0o41A0h23A0xd4A1of3A2kc8D1r69D0u71A04b3A2j0bD1505D1u5aA2ld8A0s29D1n04A1sbbD1q24D", "0970A0b20D1z68D2jd3A0895A1h15D2q13D1qf5A0n7aD22c3D0vb8A1j35A0t09D1011A1n15A0y59A1x37D013bD1b09A1s76D", "0ba1A0d53D1a53A0cc1A0p0aD1324A2906A2ke3A0399D0260A2q00D2g46D1sc8D0yc1D26f7A2d81A05bbD1na7D0s58D1v99A", "0l91A0m22D0c60A2m45D13c4A1gbaD1pe8A1l29D0440D1x37A1s07D1589D0d01A0w04D1r7bD1t44A2c49A080cD1eb0A1420A", "0971A1z61D2843D2j53A177bD2bb7A2797A1qa0A0735D0641A1l1bD0ub9D2ke3A2639A1x75D2307D1sd0A0c00A0004D0x00D", "1282A0b73D11e1A2a2bD0h18D0jc3A0p15D1ha0A1533A26bbD0170D2kb9D2h03D1m5aA1n2aA2p64A0551A02c1D2e8aD1p00A", "0980A1200D2m05D1i37D25d4A2n23D0mb2A0k05A2009D0065A2p0bD0r6aD1e9bD0ta2D0y7aA1tdbD0wf2A2k28A1500A2g42A", "1zc0A0c36D0j58D2m70A0m03D0i00A2a20D0d33A2dc3D15c0D131bD0gf1A0xa2D008aA0353A10a0A16a4D0sa8A07daD1eeaA", "0i63A2m1cD0g59D17e3A2993D0q07D0h31A0fc2A2gb7D1w05A1ha0A1622D1851D0ua9A1x85A0w54D1qc9A1pccD1e25D151aA", "0ma1A1h84D0e80A0l12D284aD2rd6A0a30D1y64A2lacD2q32A1g04D1414A1ed8D0v08D1u98D00f6A07d2A0u8aA0x10A2a2cD", "0i80A2806D0j21D1104A1k55A0e83D2r34A0n79D1jd2A1g4bD0hf3A0wa8A07daD1qc8D1660A1xb5D2g20A10daA0x39D15bbD", "2m72A2578D1z16D2j24A0id0A18a3A1g0cD2a22D0nf8A02a1D0008D1e07A2c29D089cD1d14D0xd2D0uf1A1w58A14b0A0730A", "1ia0A0p82D2oa5D2882A0na0D1d43D190bD1cc5A1oe4A1g08A2445D1s58D0f37A1nabD2e41A0141D1r17D0y25A0w67A0s5aA", "0i51A1113D2n13A0b35D1i4aD2rb5A2fd7A1h38D09f1A24b3D1o21D1w8aA1vc2A166aA1y0cD06ccD0w07D1t09D0s4aA0v20A", "09c2A0g3aD2r67D1y94D1944A02f3A2d97A2o14D2320A2m42D2e81A1402D2p0cD1552A2b8cD1s20D0v19A1v85A1001A22c8D", "1i90A0l49D0qd4A0j40D0i25D2925A0f62D1g77A0r44A2fb7A15d6D1cf3A007bD1j58A0u07D1r3cD2q03A1b03D1409D2610A", "2881A0m05D2r47D0k42A0e05A2669D0q72D0vd0A0tf0A0s33D1j25A0r0cD1d11A1u65A2eb0A2b8bD0oc5A15c8D0u28D1mb5D", "2q35A2n16D2781A1i11D0933D2166A0jb3A2lb9D0fa5D2f97D0v60A0a9bD1l59D1n20A2e14A1c0bD1x19D0tf1A04a0A0u0aA", "0b44A0l44D0cc1A1k77D2j0aD2f70A24baD0922A1m86A04e7A26c2D1h10D2e22D10a1D1ne0A0m02A2d4cD0w93A00a6A0127D", "0l80A1a38D2b7aD2n53A0931A2q82D1k40D22e0A14a0A2975D1q0aD0i13A0716D0r7aA215cD1n0cD15c4A0060A16c6D1mcaA", "0la2A1i17D133cD0g51A1z4aD1914A1175D2h01D1f33A2272D0cf2A0510A1xdaA0td1A0rc1D1e0bD2k70A1434D0yd8D1590A", "1160A1o07D0i42A1i3bD0f14A23c7A0de3A1t51D0xd4D0z9aA1w64D0004D1d88D0w86A0va6A1079A1g00A2k33D0s02D1439D", "1a83A0g09D0q43A0b6bD1j05D0418A2713D09c2A0665D1gb5D2of1A2g20A1c11D2le8A2677D1qb9D16a3D1ta2A0204A1va6A", "1344A1a15D0b93A0a9aD0l62A1d25A0k83D2ob2A0vb7D1q69D29d0A04c1D2ef9A2327D1b1bD10e6A26b9A1x09D24acD1l06A", "0ha0A0d25D2a43D0m23A2007D121aD2687A1h2cD02a2D0t40A15aaA0id1A1g11D2l78D0603D1pc6D2bf1A1w07A1q69A0503A", "2880A0p80D0g34D0ha3A0b34A0q01D2jc2A2164A19e0A2k16D231bD2257D1v30A1d10A1s19D0scaD0z5aA1nc6D1ueaA0w03D", "0c51A1a0aD0l47D1oc2A2142D1124D0ee4A2926A1lbaD0506D1x70A1r96A0470D167aA1v76A15a3A0v6cD0z06A1qb2D1pc4D", "2862A0l1aD0j24A1293A2r45D2n12D1k6cD1qd9A0v88D2a93D0tf0A2ic0A0145A1mc9D0391D15b6A000cD0s4aA1s30A2330D", "0m52A0d28D0944D0ed0A0i22D1k06D1oa6A1h1bD2oa0D279bD0130A2n10D0n35A2d87A0b02A0074A0vf0A1we9A04c9D1496D", "0992A0i58D123aD2he5A2346D1hb5A1i43D1c60A0sb1A24a1D0z49A2r01D0q21A1v14D2e8cD1u18D1x06D02d0A056aA2g00A", "2592A0a3aD2n83D1z42A0j25D2qd1A1y60A18f2A1c77D0800D2l22A0y02D0x04D0179A1g28D1h7cD1qb9A04b1D2704A07daA", "0c80A0i47D2j09D11c0A1324D2b07A1k32D0141A0826A02c1D0u60A1mc5D1w80D222cD0wa6A1xe4A04f0A15b3D1n16D0r69A", "2832A1k3cD1i08D0i51A0j92A1201A2a82D1lb5A22d0A057aA2dc0D0x53D0nb9D1ue8A1076A0u41D1mb1A0v35D1e1bD1501D", "0980A0l0aD1a55D2160A11c4A0h18D0e11A0j7cD0x2aA1wc8D2dcaD26a2A2k06D1ve6A2g32D1603D0530A0s09A2p57A0760D", "0980A1o28D2a46D0ea3A0846A1c1bD1i31D0bc0A0n40A2cc3D2303D1x11A0064D1483D0raaD2i03A1h26A1pe1A2ec8D0ybaA", "2j81A1373D2n46D1id1A2r66A0e0aD274cD1b37A2551D0p04A1ud8D1lbaD0y50A2428D1pa5A1v9aA2205D2d20D06f3A0533A", "0j84A0p87D1374D20a0A0m40D2140A2m5aD2p22D1s92D05f7A005aA1z22A1606D2e25D1ne3A2q00A1pb9A10d6A1e3cD2609D", "1a33A0l08D0ga0A2q83D0d11A1941D12d3A2k57A2f76A2d76D1wd5D0vc8D2edbD0361A1d34D1u02D10f7A1xc1A1bacD0rbaA", "0m33A2816D2504D1aa2A0k0aD0e70A0b00D0a1cD1652A1r88D1ja2D1009A2me1A2202A1tc2A0u68A0yd7D1d8aD2d18D0716A", "0m61A0953D0qf0A1141D0h1aD0ja1A0835A1nd7D2e96D2p35D165aA1xd7A24c0A1q07D2i04A1r58D0d5cD0r1aA0ycaA150cD", "0c62A0h05D1i0aD1242D2aa1A0l07D2nc0A1n41A0499A0313D1q11D02c6D0w4aA1rf5A1m2cD1tbaA2e09A26a4D16bbD1p29A", "0k70A2a76D0d63D2la0A1921D0ld2A0o9bD1021A0y23D2533A2bf3A2p1bD001aA2607D02b9A2e39D0r96A1y02A1588D0u36D", "2j22A0a06D0q12D0j03A1g64A0t90A1158D1i2aD2a84D2dc3A0g30D1je0A0r86A164aA0w50A0yc6D01b8A143cD0zd1D2e44D", "1i81A2807D0d1aD2r35A1o73D2fd3A2o04A0q51D0xc6D1m56A2l05D1h8cD0s65D2h20A06c8D10e8A1n13D00b3A1e51A2kc0A", "0c72A0d19D1872D1753A2h6cD0o94A0f97D11d4A2821A0a15D22b5D0601D0349A0501A1w80A0m30D1xc0A2edaD0sdcD1mf8A", "0mb2A0j43D0c59D0o83A2fe5A0q07D092bD2960A1699A1y04A1726A0g60D2204D1md7D1x12A2145D0za6D15e0A1ed2D1tf2A", "1i80A2j36D1100D0e63A17b6A1h83D0facD26b1A2ke9A0y48D27e1A1ma8D1d32A0k10A0nbaD0w48A0305D1n69D07d6D2ef6A", "0l72A1z07D0g09D193bD0db3A0h15D2o52D0y60A0w60D2lb4D1fd2A2nf1A0u43A1e91A14d6D0rbcD2g09A2p10A0s0cD0199A", "0q83A0a74D1106D2051A23c2A2m5aD0f32A1fa2A1r02D0k16A00a7D2b0cD1l10A2451D0409D0u88D2gd9A0sdcD1eb9A1n69A", "1z51A0i48D0o0aD2na4A0j52D1a80A0ad0A1o9aD0f04D0811A0kf5A2d07D0wb1A1470D0302D0y30A0s6aA0ud1D1n39A1v6cD", "1z83A1o87D2q33D0aa5A0fe2A2b6bD2255D0pc2A0l31A2k04D1g19D2g60A2p11A0g60D1x18A1sc3D1n2bD0y58A0zc9D0u65A", "0g83A0c04D0a78D2004A0e5bD2ha3A11d0A0h42A1ca1D1223A1qb8A0xd4D2ed7D1x47D001cD0n61A1df7A1ndaD1b51D0sf3A", "1ia0A2813D253bD1761A0m30A2108D0117A2790D0295D1h79D1wa7D0415D0581A2dd9A0ydbD0611A0xfaA2g56D1ee0A2678A", "0d93A0c1aD2m17D0m63D1910A2r45D2ld3A2db0A2cc5D2a71D06b9A0277A0344A0s05D0r02D1e59A08f1A2k39A2110D10bbD", "0j93A2j73D0i15D0g42A0l0aD1228D1eb1A2qf0A1qb6A0x33D1064A0ud5D0sd0D0419A1w91D1u24A020cD1tb9D1x71A00c9A", "0ca1A2j24D2192D1j21A0naaD1fc5A1z43A2q19D2967A1y01D2k84A00c6D2500A0x19A0u0bD0z27D263cD08e4A02d0A14d0D", "1a64A1966D0m81A2808D1242D0q40A0o3aD1fd5A2115D1624A0i2cD0606A2gc1A0v40D1md8D22baD0u18A07a0A0sb5A1x21D", "0jc3A2q8aD0qf4A2j48D0h61A0a22D1o40A2822A2b2cD010aD0v14D1h95A1705A0s82A0z20D03b3D2db0A1sb1D1xdcD1ne1A", "2n20A0l14D1a10D0c62A0909D1o56D0t05A065cD1242D15d2A24a8A0xa8D1x49A1jabD1e29A0ke5A0388A0sd6D1bb1A0702D", "0980A0b08D0p76D1151A2514D0kc6A0i3cD2i37A2g08A1370D1e42D16aaA01cbD02e8A1wa5A04b9D07a0A2412A1g6aD0r02D", "0d73A0b44D0ab4A1g9aD1117D1qa1A1cb7D2851D1920A16d5A26f4A014bD0n39D1x99A1rd0A0s02D1b46A0600D14e7A00d5D", "0980A0c5aD0p33D28d2A0b30D2ff5A1d66D0g30A2g78D1q18D2j7cD2eb0A0zb4D0301D2c60A07d2D0r00A2i15A1x65A1we0A", "0982A0i07D1z10A2r82D0t36A0b64A2234D1g50A1x8bD19d0A0801D2d0bD1rc6D1ja8A1td8D1sb0A00e8A2g5cD1naaD1bf3A", "0981A0l5bD0j69D0b61A1706D0d33A1k13A0y42D29b4A1cb4D16d2A25f0A2d81D0u5aA0ra0A00a6D2614D1xe9A1n1aD1ed7D", "1z10A0k02D0810D0b07D1475A1h34A032aD1t67A1w2aA0v2cD0434D2575D07d3A11f2A2r98D1ja2A0x93D0rdaD1n30A0y42A", "1ab0A1260D0h77D2882A1hf2A11d4A2p3cD0x7aD2edbD10b2D1f36A0a56A1560A0sd0A0z64D0o01D1g26D0v11A1l40A2gacD", "2qa4A0p5aD1374A27a4D1a57D2454A2o08D1h15A05caA2034A09f2A0g62D2gccD1490A2d1bD0z7cD0f60D0yc6A0ue0A16d9D", "1id1A0j54D1182A238cD0i66D18f0A14b6A0a2aD0b08D02b1A10b8D2q21A0s01D0w62D1scaD2i03A0u3aA0723D0y70A1jf8A", "0g60A1109D1z40D0b22A1a84A2jc0A2i8cD2r92D1s15D24e2A1443D0s47A2g17D1bb8D1ub8A2e87D0u12D0043A1x10A0wa5A", "1ib0A197aD0g83A1265D1a51D0b0cD08e2A0j18D2kd9A0a43A2eccD2512A0064A0s73D1ed7D1n3aA1t02D1450A1v06D075aA", "0b92A1h4aD2967D1i71A2a12D0048A2r3cD2o08D1740A1407A2i94D2fb3A0t05D1ld2A1g20D1003A0u27A0y75D0sd6D1ce6A", "0l80A2m74D1a2aD2jc1A0m41D2n45A2af3A0n06D0h00A092cD2ca4A1578D0r00D169aA1c23A2250A2e47D1vb9D0u43D1m65A", "0c92A0h35D2n89D1hb0A0k55A2j70D2p30A1b2bD2211D2i11A1me0A1nb4D0s9bD0104D1675A27f6A0z48D23d7A1y52D1ud3A", "2860A0846D2048D0t43A2n10D2p1aD0952D2q24D13d1A1t5aA0nf2A0s22A162aA1j16A1sa0A1ec7D2e12D1088A038aD0x07D", "0h82A0c58D0dd1A2q24D2p32D1766A0b1cD2ob7A2la5D0836A2fa2D2hf7A1g41A1r06D0z15A1s19D0070A2219A1670D1tabD", "1i61A1262D0l80A1949D1ab2A092cD1c80D2re2A2687D0t15D0w15A0a01D0647A1g23D0rd7D0z3aA0uf0A0701A1x07D1t07A", "09c2A0h7bD0la1A1z36D1l64D11e4A2992D2n44A2028D2428A0z0bD0re0A144aD0p04A1x72A0142D0w24D1n60A1022A0040D", "2881A2m59D13a2A1907D08d6A2ha6D2fa3D0k23A1r66A1xd8D1q09D1ud2A0vbcD1842A1n39A1d0bD1461D0x04D1e60A0s02A", "1a84A0q59D0937D2444A2p7bD2n85D0jd2A2lb1A1k42D18f4A2g15D1q70A0723A2ed2D2c03D0a30D1n01A1w44D2915A0v64A", "28a2A1z64D2n72A0j2bD25c0A2a70D0b23A2jf0A1144A2698D2laaD1x62D1n04D140aD2kacD1l01A160aA2gd9A0w66D0z8aA", "0981A2j0bD0j66D2nc2A28e0A2q24D0oa6A0f39D2651A1q22D1gb0D2424A2g71D0y16D0z30A2h57A0nacD1w08D0r07A0sa1A", "0g20A0c26D0i02D1g54A1f00A2a92A0hb0A02b2D1le0A1s09D2k40A2eb8D1458D1n60A0nc8A195aD1dacD2c19A1t60D15d4D", "0c72A0b68D1a06D1y00A0e2aD0g64D1v55A1952D2gb7A2022A102aA2300D1sf2A040cD14d6A1x90A1p50A0y04D0a70D1tc6D", "1i80A0g27D0l50D2n52A0j0bD0h04A2979D2o85D0ff0A0n34A0232D05a3A1wd3A0z6aA15c8A2ea9A1t09D2k04D14caD2d54D", "0ob0A0g33D1893A1790D0l08D2i03A2b47A191bD01e0A1m2aA0366A1w53A04b5D0661A20d5A0z61D2cb9D1ud2D0wc7D2686D", "0d80A1374D1gd3A0b66D0j08D1q48A2g27A2341D1pb1A1b1aD1l50A1w1aA1t4bD0033D0706A2db6A1e1cD0yb9D1032A1xb1D", "0c72A1i02D0i64D0h20A0lf0A1h4aD0g91A0v46D2i68D2f2cD2p00A2eaaA1sc3A2g18D00b0A0nabD0x42A1xd9D0yd1D0rd0A", "0j71A2148D2l43D0l05D1l13A1z41D1n53A22c0A1d98A2n8aD2ea0A10e9A0xc9A184cD1w5aA0r4aD00a4A04a6D1507D2cb3D", "12a2A0909D0n65A1k07D2n63D0g2bD2980A0od2A0545A2d89A00c5D0a50D0e00A1t04D1q02D2e09A1bc8D14e8A1537A06caD", "0i62A0q06D0g62D0k20A1o0aD1ze2A2q82A20c2A1i00D0e8bD1db9D1g46A0z13D2418A0w40A1sa2A1xb0A0v1cD1488D0r08D", "1i70A0g17D0ha0A0i54D2a71D1oc4A0l22A2q45A2o02D1b1aD1q01A0a10D0s25D01caD2fe7A1tc0A266bD00e3A0w69D2e9aA", "0i93A2m64D1o60A2312D0q7cD1ce3A1820A1y40D1v80A2297D0e49D1df8A0542A1000D1gc0A0x24D0yb1D0078A1m59A1716D", "1i61A0g48D0hd0A0d5aD0e0cD0a91D1216D2h22A0va4D1091A2ef0A0y53D0sd6D060aA03f6A1m22D0546A0r84A1v51D04b1A", "1z52A1904D2m42D0jc0A0i40D0p04A2f29D1022A1s2bD2o56D1lb7D26e6A1p84A0578A00a2A07c3D2i37A2ed9D15b5D2dd9A", "0ca1A0e53D0k61D1345D1p60A0d37D2h9bD2310D26d9A1d79D0x57A2i10A1030A0404D1j37A1n18D0753A0n2bD2e77A1x18A", "1i70A0i69D1z06D1o10A2j34A0n52D1bb7A2b30D0454D0r30A1d09D1l18A0xb7D13f2A2l6bD23a4D1pc2A2602D1e56A0799A"];
var ICON_PNG = "iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAIAAACyr5FlAABBr0lEQVR4Xu19B5hcZ3X27dNndrZ3SSutVr13Wx0XYRubYMxvUwKGYAJJSIIJ5ieUn2AIJgnwU/ITuoMNhmBh4yLLsiRLlq3e6xZtb7O702duv/d/zvfduXu3z+zOrmSY9+EhxLbWs3Pfe77znfOe95C6rhM55DAaqNzXksNYyJEjhxw5csgcuciRQy5y5JA5cpEjh1zkyCFz5CJHDrnIkUPmyEWOHHKRI4fMkYscOeQiRw6ZIxc5cshFjhwyRy5y5JCLHDlkjlzkyCEXOXLIHLnIkcOfQeTI6aSzjrd95NAJAuvnSfTdaHqOJVkDk7WfNOMwOEECLyRV5xVd0XQnS9kZzJMcpgry7Ti3oqFQQSEOdMWV7rjqYIgyN+PmKBb/1RyygbdZ5NDRqYEJcGVAOhcQixz00mJbsZMe9m2Yx02OLZPG2ylyaLrxpOuD8lOXo34bdf8CT6XH4DdOSDF7yBSBcpgK3h7kMGnRk1B+eyW+53rizrmuv1udRxCEoukkCYnHsAiRlPXL/eIrzcmNFfYds5zmT8ghfbwNjhX8XBVN310f//21eFBQ3Sz10CIP/iUZCykSst4Rk+uD8tUB6eqA1JtQIqIma/qOWc5cJjIJ3OyRAzOjKSz/4FT4Qp/oYimWJmSVqPQwa8rslR5G0fSIqPUl1Y6oEuDVgaTKKxpFEhxNcjSp6YSDIb9/e4nfTuHjJof0cVOTAzPjtZbkD06HBUV3caSmGSmFqOqSplsfNk2SDEWwFEmRRjaKU9e4pH1+Y8HWakfuZMkUN++xoiNmPNcQ/+HpsJOhXCypasZvpxOEjSEdBImTUEwRfD3RCUK11EpRLkKe7hW2VjsmETY0HX4CZDR/lrhJyYHf8iMd/H+eDrs5KONaHzm+lahjPzD8REmCUHRC0vTjXUJc0txcBicL/gB/5tfgm5QcFEnwiv7Li1GWgvcWV70mBIUIocMVhhAUXdf1fDu9dpZza5WDo+H1nzAE4PBj0uK11mSJk15SZPvzPJJuRnLoOrz3A7waSCh2htJ0yC2G0QM/alQ6N84UVQc+KZpOk2S+nVpdattQ7lhRYisaUR8bFSYtSJSynOgWnm+IH2rn31PnXlJkm5CXf5K4GcmBH0+Rk67N5052Cx6OokhIMyGGpPpqqk6omq5qhAoBAi60bo6a42MXFHDLim11+ZzfbvQUrUXVUWEW40kS8tzD7fxLTYmrAxJJEH4bfblfElXdRkN+M2Hg+RPDDb6t4CAxEvhJRETtd1djp3qEkKCJqi6rOkkSFEHSFNxUvRxV4KBL3XSVl63yMJUepsw9yHVdJzQCms5jpZPDSBPk1UPt/CvNyeawTFNwAcZJrqjo39xeuLjwz/FkuWHkMGkxFj9MyJoeFrSoqEUllSZJliadDMQJ12gNWBwGcDY6zvFhvYNc6pf2tySPdfOBpGqjSRvKTvDPoUkg6PsXe/9yqVfV4f/9s8KNIYem6yjRJF6/0L9irs/nZMfPA8aCeX3Fycc4d86RfbhAQj3azR9q4+uDcHA4GIqlINhY3RVJEhLbWj/37zuL/tyYAdXnmX8VNE2nKDKclB/7yYUHtlT6nOxYdwH8vOEdHirhMS8e6RQhzFoFps4Ar57pFd/s5C/3SyFBZUjSzkC00PTht2V8YbbRZGtUbo3INXljfs4/Vcw0OTAzOoPCzn84cM/myh0rilVNp8etJ5gXk8kB/+z+pHq+TzzWJVzsEwd4jSR1O015UeVjVFqYoEkiKmnnAmJN3ujh7U8YM3qs4NOkuTd522df7wry3c/c40UHyhRLkCi1hDuLrhM0hVq0CDirPdTO77meaAnLA4JKEoSdoRh0j8EJ6YRgKCIm6fPz2W/vLB4nlfmTxMxpSCHxJMhQTLr3S0eamsKzKj0+F6uhi2imgJuIrsNVVtU1aNlDjZymSIYGZpg/D//kppB0uD0pqrqHo9wcRZMQKtKRmuKSWlTUbDS5qJBT0Y/L/MPClXsSv+PNgBk6VlD0hrDxgW+dvHA1yBY5GpsjL5/o2bW2FErj6OvDb/yQQqbl5TYVoxAa4LENXkhEWWsNJK+0Rt+8OnDwZOBLH15017oyFek8CILYVu38Y2PCvIBMCCwNUXXo2HE0uW2W84EFnsmdKSiYTXBo3syYIXJoKLH4j2cbXjrQxvhtCkh0iP/1+NF/+fCSh7ZXFfrGKEGOcXUMx+XOAf5qe+x8c+TC9fCltlhbPy/EJOBgUt5dm3fXujJTZFrtYyo8THNYtjHk+G8wpoWsETFJ83DUztnOu+e5FxZwmFgZ9Vmg/6fqKJKRr53tWzHXV+Dh3nZltJnIOVD9m2ztTSz/631xUdEp9JBI1EwTlJJS16ZFBZsWFtRVefLdnNvBeJwMRZKCpIqKJstqQlA7BoTOfr5zgG/rS3YNCO39fCAkqLwCP4EiCJYmGJKiKZoiVVGZVea6+P9ud9poXAejSeKn5yLPXI35OGpY984EPkFEVRdUvdBBb6ly7KpxzfJBPjSocU8bZord0c9/+clLP/tD4x+e2HLvhvIJU++bDTMROaCVRRFff+ZadICn82wafkQ6QdIk5eZ6Q8Lu19p272uF3I8iCZZ22qBeDsxQoEiOS+Xw3/jVpkj4JxmKdrGQYaA8VNch+YCrEEM3d8RP1Ie2Li0EUqKTZXWpfXd9fGS6gH+epoOmUNX1Sg+7c7bzttlO3I6xatzThKrB0UlTpKLp//l80+NPX+nt5wmKfPl4z70bytP8IRNixiLQtJNDQzeIrgHhmUMdpIvVLA1WaLvrOslQlIcm0UPCjzkpoG48zixYimBTjZXUe6yhm4Y6Wq+WoghNVF841r11aSEmJUEQdQVcqYvpTSocZbRIcH4joVDhYMhlRbbtsxy3VjlcLPwBXBrJ6BxBKQ78pgRBvHCs+2tPXTl2ro9wMJyHk3hl39lAUlQhmGWjQYPbkDNQrZ1+cmg6RZMvneiO9vO0j1NHRHZMEevrQuJiJMpG8RVhrONgJDSNIDj65dO9X1cXM7TxpB0MubSYa2+SnQwUu2SNEGQQDlV42A3l9i3Vjrp8SCwMWmQo47DSYv+ZwDd+c3XfyR6CIGkfp2m6pGgkRze1x05cC25dVoRzrwljw/gIi1qeLQNtyqQx7eTA7+j+c30QCNK7CE7l4gdBxUZfbY5caI6umpcHgQp9grVl9hcbE3EZevr5dnpdmfPWKseqUpsbhQrMwqnQ4tDF/ieeufbi0S5C1SkXJCvma0BThCKpL5/s3bqsaCq/mpkX1welpKxtq552Sf20kwO/KA2dcZ2hUjK/6QVDk2pc3nuqd9W8PPNkWVxom+1jS1z0LZWO1aV2U+Rh7denCVxloSnILaA9dL7vP37f8PxbXYSski4OrsFDzzsIZiy951TP4x9eTGejQ1PkpD93ILgAnZUTti2ngmknBy5vuB0g2plqPB0XEJkM2Qep0+RvD7U/ev98M4Z7bdS3dhT5bEbRz2zeZhTjoRyjETRNQopEEK+c7P3O7vo9J3oRLVjKRkNdbkR0hLzYRl9qjlxqjS6b4zObjpODTkAvsD+p/fJC9HMb8qc1+Zh2cuhwmyTev73q4JFO1sOhrDO902UioK4bKojhoqei6bKqyRpBEQ4P53Gw0aSS72HxtZkkCB86p1GhNjNO4FCB67AETYTi0v8c6vjJnpbjlwcITSedTIoWY/5eNE0qYemlEz1ADo2ghs9uZgCSII51CRxDHukQzgfEZcXTKDSZdnLQNFQ1Hr5j9v7zfb9+ronwcDRHoV6I0RBJB6neG7qZovgDMwqarssqDLGoOsFSLp+tbq57da1/y5LCDQvz55W78U8e1mrJqI8DVNZ0M1Rcao3+al/rUwfb29tjBE1RTlAEoWgxAd3h7zPU3tO9jz1QN+mEFJ8gUVF7rSXhZMikrL98PbGseBoljNNODvR8CFInn/rsuvW1/m8+c627OzFYuYKKxnhiLcNyA3VOdVUF6TDOXDiKszOzSt0Lq70r5/nXzPcvn+OrKnKMQ7VJHGpw6NBkQlD2nuz9+aste071yjGJsDO0l4NwkqbuGcKVTjvZA2cCl9uii6q9kztZYAyHIJ68GA0kNZ+NtDHkpT4JF3On6XCZCXKY7ZJPv7v2oR3Vu4907TnRfbYl2hMU+IQMz3vUDqk5X8BQjJ3xuJiyfHtNiWtehXt+uXtuubu62Fld7HTahsRoSAZ1goRyWsZkGDIFg17Tqx2xp/e1PXOoo74lAh/SyTI+G274pRPwMGiaVCWN4KWta0tx3TbjT5aq3+9rSb7YFPdwlKJBITAoqM1hZVkxMDXzX3dizET53IS1fixIaldQaOlNtvcle0JCNKkoyuBthiTJPDdb6LMVerkCD5fv5Yq8tnwPx4zI9jWojeJsdDKEMO+xZi8GQ0Gdkb//f+e+++PzRJET+35ocFHOADRFQg4bkwuLHF/+4KJP3TtvcvUr/Oz7kuqn9gYkVadR55kioQf092v9u2pcmbZ+0sRMRA4TNOqqoBozYefomlJXTakrzQ+KAY8HmywgNpAECcL0SeV3VuEgfu1CgkaShFFfQn/lXRvKvv9sA8FRGYUKxDNIj9SETDDUh++u+fKHFs0ucZmfPGOgD+PhqHw71RVX8F0JeKYTYQHeqIwomz5mlBw4PcRv/2BCOq7oxujjp3r0VEZXzxEwNae404Z/eFzSLvVLJ7qFg23JO2tcH1vuQy8i/L11dfkVZa62ngTFUmkmGHCdpghVgEx586qSr/7l4m3LirAsIdNUFDcTUFYGqbGdIVeW2JsjMRtNZnKsTR7ZJ4eqQU1wQgzTZEwrzJTGGH5B6OfVy/3S8W7hUp/YmwBJCUmS5wKiounY1kHVdLeD2bms6OetUcpGG/3CsYF7K4qoqoJSNzfvCw8u/OBts/DPIVE3LqPfESetg7I2hFWltucaBzuIJAn1m4x+bEbIMjmSitYUkpcW2aYpf04fZpCgjQMIIKl6S0Q+HxDPBcSmsBwU4BJqo0kn9HdJjSDaokpzRKn1g5YY4671ZT9/8fr4YcOghaQpvFRe4fmHv6h95K4aj4MBiVPmAcPMeMIJ+WxTeBsquuMgt6iQK3XS/YLGknBpYyiyAhkbZca7tJE1cuCxjjfaBVHVgBzTkz+PjyERwlLh6I4rVwekc33i1X6pK64ICkR4G00ajRWkGsRTKrysneoRav3QHMEny5alhf4iZygikqNphSDmk4QqqoqglJa5P/7Qwr+5d16RD9p4+ByZRMCAmQCavNgSefBrR0WCuPJft2NdrKYTLpZaUmR7pTlhs9Gyqvts1CxvFkS4YyFr5KDQp//9tdiWKidkjuhSPt2wzq3gI8N8hwZ4tTksX+yXLvdLLRE5KsIxDY4uFGmzQQfQ5IQJVKkiT/cI71vgwW+qpulFPtuWxQXPH2ijWENGigHJNUFogkJIWmWV5+O75nz8rjkleXbccqMyp4UZMAiC+OELTY/9+EIsLtmc7MWWyPKaIR3Evc0JJE3SVpc6ptWUJjvkwFeps73i9bDMUvwDC9wsSppw3pctmAMspiWcNTwoGtGbUK6H5fqQVB+U2qNKWICSOoODBPJxwJwYK5vTdLD9uB6WO+JKlYfBOmQK3Vmee60N/yZwYaZIKHUkZIIgls/3f2zXnId2Vue7UbTAtMi8u4bDDEOTjV3xR390/rmD7YST4bycOCC8crIXyAGyGPgAS4tsBQ6aV+A72DkbvYfTNoqXHXJgBuy5nmBpsjki//uJ0KfX+PG4qXlap6nrN876EVNMxh8fyraoqHXElMaQ1BCSmsNKb0KJy5A4MiR4PuFMYtQgMWYgRVMqZ3vFKg9kDPhytHN5sctv42WNoUlF1tSYTDiY29eXffydc+7ZWM6hSQdFRYdI5rTA+nsch77/XONXnrwUDApYC6IqMCH+0omef0JFd3x3zbNTCwu5/S388mLbmlK7jk7DaUIWyIGrDgO8ej4gchR4L73elmyLyvfXedaV2fEraw3dYxWS8OM3ftMRIUcnCF7WBwS1N650xJXWiNwRVXoSEB5ENGDNUjBG60LVqowIMezjUSR5ske4Z54LXy90XZ9V4lxXl3/gSKfG0v58+3tun/2xXXPWL8jHfxBHi5HVuQmBSz7wB0no+3/h5xePnAkQDob2GJIoKLnZ6eP1oeaexJxSF5bo0wSxptS+53rywcUebHo2HbVRjCyQA4e1s71iUFC9SMTrYqm2iPKto8EyD7Ok0LaixFblZQsdlIejQDo8NtM13ZDuxUUtLGphQQ0k1UBSCfJagFfjEvwVXjHG7RkgIkQIO4PCw2hpRKZAj4OsH5CCvJrvAFWfqhEMTexaU9LaFn3k3bUPbq+qKoJgjlu1kztETFowNHm9O/H401d+/kqLrmq0FwWM1LEHUYGh+LD42pnAx3bN0VI1glo/984a17oyO/aZmT5koXyOE45/Px7a25zwcEaxCIcBSdVRIkg4GMrJkn477eUoBwtJgJ2B56ojNmDnclHVk7KWkPWErOE/KKN2J/oKwHaBRoUE9KYZp0+aU2sZgaGIuKR/doN/u0VqFU0qNE26UB8H6hapEydT4HYdPn36o9J3dzd87w+NkaBAesDCaKQqFvT0cemebVXPf3mT2a5TNF1UCRc7nbzISuTARX5VJ1oiMosOTgz82Fj0ZuPMIynrUVHGWd7QWXYj1cPXDRq1SEiSgGsFLhQPpcL4JYdJAzl/wA8XFD0qaW91CturIUJgeJ0QYo3EYlJv66B+jCajSfknLzV/Z3dDe0eMcLJYWjtq3x+pHpnDlwYCYbE4zygQoJA56V80A2ThWCEIIiKo/UkVCotDq/xm/wJXEWjGPFLMTu3wvoD1SpJZm2tSMDiBgpyk6DaGnO1j37fQvqkCuv+DWhD0e00isTC87VBuQZNAi1/sbf3u7obrLRHCzkzY44VclaXCffzB830PbKkEeSL6TDNTY5wqOXCxKyxCVjiCG0Mw0knhBgLfsTUdjHskVWdpssrLrCm1b6iwLyzgUgFr8B4+6aTPvKOG4tIvXmn5wfNNTS1RwkbTPpum6Up6PRKKIP54rOuBLZXmQTL+iZKtCuRUyYEhI+3k9N2psgKr/yTOau0MOcvHriixrSsDTuATENtajuMXlRHQzA7/0z0tP97T3N4WQ7TgdG1Qmz4hSIpUCeLo5aAkaxyblq5n0lQehqmSA3+dbhZscfBM2k0FkxAaZAxQVdSh900vLuSWF3MrS+y1+ay5osVUok+a5Wa0x8dQKC49/vSVX+5rG+hNwB01Q1rAQcaQSlSsKHX/4tE1LGi0J76eaLoeiEileVmQD06ZHIgOxS662Em3xxRskXNjYRICX0QlFWZVGIosctALCuyrSu2Li7gKi7Xc5JTowzDSs5AkCVnRvvfCdVlQWL8dUs70DhEMnJUrIXHTyuInP79+bqkL2vcTxQQsM/vpi9c/cc/cAu9UR7enSg58E2Ep8p557n87HnKg7tTM08MaIYAQ2JCUIn02ap6XXVxoW1Zkq81nPZaKnBknJnX5MGDK2Y2ru6YzKVdMTdNL/Pb7Npb//tUWmOPNJLsGZaGoErL26QcXPPFXyziGSl8OQpLk04c65lW637e1anI9YRNZIAfkoTpxR42rKSzvro/7bIZByrRSxCynYt8mWdNlDbI/libz7PQCD13r5xYWcnPzuBLXoFAMe7bgfGIqnLCOWeOXuTuuHGjl3+jgv7Apv8IDs0a4L3PnqpLf7W1J/5wytEJRqbzM9e2/XvHAlkr070pLKITHuC+0RC5fHth7OvC+rVVTDOFZIId55fub1XlFTvq3V2MRUXOwJHamNhunkwa+9eLKOq6EahpigwqidIoiHDRV5GJme5n5+dz8fG62jzUdajGycnBgmLYOmFsJWTvTKx5s488FhJiki4p2NiBWeBhoSuO+zKpid749ziukpQg0FnDAUEX1vTurv/3JFRUFDvy8JzxNzM9GUsRXnrpCqNqx+pCsaCyTVgI7FrJDDkPSSBDvW+jZVOl4sTHxZicfSCrYW5jFZc1Uu2T8iDKs6gWJJLoKqRCZkcqQIl0sWeoAS5ZZXnaWj630MKUuxmmpGOJwYvpPTjFIDG4Hw2U69F1eHpCOtPPHuvjOuEIQUPD1cWSMoE52C3fNhb4M7pPNKnaur8t/7Vg35WJHtQXAoLC6NgIB4xsfXfqhlIQs/YIbVkT/7lDHs/vbSb+9qTveMSDMKXHqKR+KSSBr5MD80HSiysN8YqXvocWecwHxUp/UGAJ9TVzSFA0es8VBdkiTBZ/I5jgcZVTKSRtN5DnoPDtdCjkvEKLYSZe46CInbd3RZDWAwyxMP5KPgyEiZPTPtUWVo5380S6hIQTupXbU6sPBSdZAL3ItKA3waoHRl4EHdtfa0tfe7BwrlTQ0AEmFIImP3DP38YeXlOXb0fy3MWacDjAzLrdFH/n2KYqDuQwhqbQFkogckxeKZZMcWN2PE1IvR22udGyuhDpjX1INCVogofTxalhQI6LGK7BKRwHfcvS7o2I5S0P+6LPRbg6+ca+N8ttoJ0t6bWD0NvKSjBMI/NdTYvTsYKQwvS+pnuwW3uzkrwxIUUljKdJOw39S3QADLJolOd8nbq+Gp4I/9B1rSlg3J4+4qqTEhaqaVFYtKfzGR5fevrpkElJkuIvRZMcA/64vHQnFJJjDg8URaiQhTfHryDI5zMBg/X6LnPCiz8+fko+n9YaMs5CpHxbDYE1X8YseFNSzveJbneBeGhTAXNsGx8eY7qW4Cnyiy+jL4MNiQZV3xby8ExcHaCeDTxbo29GkqmhKTCovcz/68bpPvWsuvpJgY6D0HyqOGdd7Evf88xtN7THaxapIWZLBrOnYyD45MKwaLfNyOyzCWSOtedGzjp2Z5oKZjj5PDuZDwdqUE93C+T6xL2m4l6bjaIvkytSlfsnc/YO7KrtWl544GyBJkD8BLVRdjUjuPNsj76/97HvrSvxQsEr/smoCM+N0Q+jdX3mrrSeOmWEk4AzlckzpbcyOnmNCpKMBm6i6k00YUoyhun9Z0ztjyvk+8WyPeDUIeg4COdri0sg44kIroBFNE4GkenlAwnoL/HvtWlPytacYgiR1Qlejks3FfvC+eY8+UFdXAdPe0OylMwsYuGrC0OTzR7s+9K/HIwnZZAYkwprO2JnKgiG9w0lguiLHzQbDVA49LSQKGQzd+BH+6EzkxaYEzu0HNacpYXr6wHP3J7sFIEfqQruyNm9epaf+8gBXYH/vHbM/8966lfNgKS4+RzJt9sLBgfLtx3995Yu/uKSTBGVnzPIrmOjJWnmRq7oYJAdTUfFOlRx4FiiDQ3IGMYwQUF9C//akqJ6/Hq6r8vjdUGBGBiJEuYdRdD3fBkq2SXDCBFYpnwuI5gofVdNtLH3vpvLmas8/f3Dx8hpfatIpg/sIhiEKocn2Pv6R75x6+XAH6eVg4saSkUFVRFI31OU7kZlMRhnMMEyVHL1hsTQPXpGbhCBYr2vsaUMnByaEJGuX26JvXR44eL7vVFO4qSH80y+sf/jOOUb6RhDry+xPXaSQj9yUgAcguuNKU0heVAjz7/jxfO0vF2MpMn6Qk3tmSAwFxYy//+HZrp4Ek2dTQSM0vHKkE8S9G8GmN5OS/SiYPDkwKw+c7Ztb7l5f58fJ0ZS+18yBbweYEPi8QHYfxg/iJbWhM36yPvT6hb5jV0MNXXEtCfME4C7IkC+d6H34zjnw4JBEqdzD1OSxlwckUKROtvKP03CKJPpF7WBbclGhYVIIfiIMhWkxuXFf/JG6BvgvPXn5Zy80ESxFe7mRchCwVRXVyioP9nCeHAVNTJ4cGKG49NEnjr/5vZ1eJ6Mgvc/kfvl0YMiFUHHEZAMUiyxRq7U3eak1erohdLIhdL4l0hLg9aSMXmdY/UV7OfyaqTbm0KX+gZgErtMpo+OVpfZzAdHJgH4iU2BFmaIRSRmqIKtL7dhzZ1BLNllaYKg6NJb/5ekrP/vNFabMpaqjK0JIitJ46W/vmetDBdkbRw70Lee52UuX+nd87vUf/s2qdXV+UxVnWiRM4rhJacaMEpnh4oVl68gVznxyqqb3hsTG7villujJ+tCZ6+HGrngsKoEXFDJDxm8YstaAH2dmbRRL9QUShy/037epfNDouMT2DNJMpA/zxi6quqjoeXb6HZXO22a7VpQYcoo0tVsjYW6rxMDq3O3Li378PChJR/VVg2krXq6d7//ku+ZOzjxoGKYQOdDvDae7kz11LXTrPxx4+I7Zj9xds3JunvV8wYYnEwZq84kbN8yhexGMt0fVAxGxq5+/0h5r6Ixfaote64i39SWjUZGQULIAdscU5WBIJ2PYjlkIYQWEX1X/4/Hu+zaB6zT+t8/1s9VepjkysYU+rgWTIIEDv1uKJKt9zJYqx/Zqp7mEMB1hzljAfxavB8H0Mtp4K4r9BY6BsQZ3CfilvvfXK9x2qLZh9+apYArkQGBoOEpZByMr2o+ebfjp3paNCwp2rCxav6BgYZW7vMCBs7CMICl6nJf7o1LXAN8TFJp6Ep19yaaeZFdfsjsiBaOiLqig2oDYACbopI2hkRkYtipMx6oL/hkb89q5voSguuyGhT5DkctLbNeCkmPsk8UUqWOhod9Bbyh3bpvlXFlis24OnPQ2a3MTtqTqf6iPN4flf9qYj+OTphGFPtutiwueO9BGccO9oBmGUoLCP35o0R2rS6Z+oBgPN6PHNhJwqsHnRqMcPkiRDp/tPXyym2Boh4etKnLWFDvLCx2VBQ6/i+E42g7jBqj2jzYiKIouSFpUkKNJpT8mxeJyjFd6IuJARIwJqsTL8G7iYyY1uELQJO22WOIDH3QlwzQBCh4c3doRP3YtuGN5kXmyrBnfQp8A4ooarABbkM/dWuW4pcJRnNKLTMIx3QqTFqpGHGxPPnstVh+UXSzVFVNSAhFYPnH3ejS4OxTAjJBw59bKbz68FMWM7NwMpkoOJqWkwRtGgCJoRFXTCV5U61si9Y2hwZ2LVgXfkEaqRbKBZ1doaC1SNoa0GzHf2I6AhmjH6X2nD8N1+nj3juXgvINPlgUFXJmbCSRUFuwwjbK9nprOYiiy2susLbNvrHAsKIBUZupiEeuCdJ0gDrfzz16LXR2QGAr2akfEIQIRkiBuW1ns9NuSkorfMaQzpZSwuGZ50a8fW8+gObHsUGPq45DYfN4Ekm0aGR2UIenBp4sxmHyMnIZNZYLYEQrfUSdQf0wB8DE5as+p3q9/RGNwBQJZKy0t4l6OJhwMVMPw4B1NkmVuelUpDLMsKeKsguSpNH2sC9IVjTjSwT/fGL/cL4LhM+rtgWCbJE6NJhA5cKIHC0RAgRwSblld8uxXNuW5YS1amsqgdDDlyGF1UhoK8xnfnICjkKOvtEQvtICFPnAaRY/VpfbnGxIRUaMpstzNLC+GwYXFRRzWbVgFgpMO3qYaGS9IP9TOv9AYvzYg0aBjMmiKYaOpq0FYceq348FdKCa9c23pgbe6KBQklKD4rh1Vv3psvcfB4M2bWfy2p0oOj5Ml0jZTu9kAsryEvPe0YaGPg+DiQtvKEts8P7u+3LGwgLMjI4mscGKI8hQtYz/QmnylOdEclhnKcBCxXqSRmQxuEUtbqx3m9efONaVf9NmEpELo+mMPL/n6R5YgmVWWmTGlYwWHrwVVbr/PFo5JJCLy2wKGYynWJan6f7/W9pn31DKpl85vp57YXmS+gVnRnw5b2dEVV15tTh5oTXYlFNtotDCBiXmyR9ha7YCEDQlRF1V75pS5IiHxp59be+ea0lQcGhIzpqD/GsTkIwd4YWl6odd2x8ri3+xpZvLsVpfZmw2YEIaFvqypEtoP56DnzPGune8XJY11UGaHHe/2Mnx8phanh63suNQvvXI9cbRLCAuqA+mGNIu/zUjAjZumLvaJCVlzoXE3AkWIb31s6ZI5vllFTtzuH/kZp/apDUzJggGObYq80hpd86l9vKLTLGiZbhJamDsV0E2b0BUYb4LEj6NKCp2r5+VtW1a0eUnh0po8l31SJrfjYlh9MyppRzuF/a2Jy/2gPHWixcfp7LbF1bakon/11oI1ZfZhhbWx6hmKqgdjUvGUh96mRA7cY6Qo8lcH2j/09aM6STIORgVLzxvAkOEbNrDkV1Lh8OBof559YbVny5LC7cuKVs7LK7IsK81WyWhYaoJxLSi93sa/2cF3J8B52MGA00Qmk29wr4/L2r217k+sBGcwHMmwAnnkxQQ3nho64w1dibvXlU7xV5v8sYKB3dM+sL3K62Q++e1TnV1xwsXSLITozIa8MoRRGTEWECOllmrZsEFTrIudU+VZUeNbO9+/qta/aJa31A9Wf6lHCGt18P6eKXanLD9zsDAa5NU3O4VD7clrAxKv6g6axIoytP0hg18VF4YUjTjVA94m5i16rFsJ8iEif/TC9TvWwDbnKR4uU40cGJihPSHhW89c+8WrrcF+HvJsG02jVB83iiYXTlLlMaPdhtsNuIsG35mK/huJJlgXW1XkWFTtXVnjWzbHt6jaW1PusrODRwY2WzKTj+mArOnnA+Lr7fzpHqEvqTIkzLPgDCYTShigSULRiYSkLSzkHl7mW1pkG19wiVUTL5/u/eA3jl372Z244TyJxqeJ7JDDqo/t7Od/e6jj94c7TjWFhShSx9PQD4OyN6q1T0hnXC7HY4Cw6Anr/2HTCh4yhMEm2kaX5tnK8h0LKt0Lqr2LZ3kXVnlmlTjt3JAEAhvp4wg8la9pGPCPxVo9fC9Iyvrvr8Xe6uRbIjBx4WDAdgDPVk0C+OyISZqXo9493/PehW4zZowFrB1s6k6s/fje5QsLDjyxZYrMQK3gyb3Ro8F0NsJ/81p77I1L/W9eCZ5vjlzvTQZjIsGjDMB8+MN5ktqHYKjXQa3L2Gi3jfF72Yp8e0WBs7bcVVHgqClzlefbK4ocfuT+aQUaWcbnxbD2/lQBOaaFEyYwORKy9lcv9wZ51Tw+JsUKgxZJGZQxt1Y5HlrkrfbC0T9+jxfbCHQHhTseO3ThfN/3Pr/hU/fOxfvSp/JrZ5McGFZPNBP9UaktAKtVAmFxIC6HYlIiKfPSkPPXxlBOWLrD+l1snpv1u9k8N1eANq14ncywkGAC0t/pYcPgr4POROsXfbYpfOJa6AM7qx3IQg4/uR+eDj/fAJtyMsoqTOB+L6/A7OeSQu6hxZ6VJZAkGVwf+yHj06SxO3HvF49cbgo5/fYLP3hHTVkWlrBMNSEdCWicGSZxxpocmiILvVyhl1uFJNeTAw5LOMwZI/bo/2QrnRwegVL/LlOqruvE6cbwnhPdLx3vOd4YUqLSshrf+gX5eCkCWmlg/6NlpUH6MGkha3pdPveeOs8WVPKasM1rWlYevRq8//+82TkgUBR524piYEY2SunZJ4cJ65ocIycdqvoZngRYsjach5o7y/H/GK3Yk02Y/LNqUaNJ5VR98JVTvXtO9567HiGSMsHQtIuhaHLPqd71C/Itq2u5IicTETVmuG/emMCKIR65icz1s/fVerbPcmIBzPjniJnkMTT5q/1tn/jOqYSgsk5Gjst/d++8bK3nmUZyWIEvjdl8klkC4utghDP519yTOHypf+/J3jcuDbR2x6FewtKEjWZ8sKoTOsYU+dKJni89tNA0nvZw1KIC7mBbkuXgJj8+cMoJtFD1efnsu2rd26udpi3nhFohfJQIsvaFn134j2euETYamBGVtqwu2b6sME0/jwkxQ+S4qTDKPAu64sR55XRjeP/ZwL5zgdONYT4swl+10UhphnzyU/5/8GRtzJnG8LXO2IJKD16KThLEmjL7wbbk+L8sjW62CRm0LwsLuF1zXVuqHOnTwpyDOtUQ/sR3T5280E8h1bSmQOLzlQ8sIkk0xpKNNzHL5MhKv2c6MNaAk6rp19pjR68OvHam78jlgdaeBCEocPHmaNoDVyGIKyOUZtAvZUg5Ir5yqhfIkVppsLzYlmenBQXuGsNgytOjssbR5JpS+93zwKIax1OcdY7fxzEvg5pO/Ntvr33pl5cEQcEGt9Bejojvv2fu9uVFU6yKWpE1cqgoYcQmxtlgbZZhLDNHP1WUtfrO2KmG8JHLA0evDFztAP8QI0hwNI0lpbo+fp8IDg6afOl496fvnYfXsOkE+AnM97MnekQXO2ichx856IYU3Wen76hy3VnjMkdaTHXgOIB6CZ6nJckjlwYe++mFN073Ek6WcsLkNEWRmqiWlrn//aNL0Thn1r667JADn7AvNCbuqHHB3MeN8CQ1s11T3mfFQFS61hE7eS345pXg6cbw9d4ELExBDtzjB4mxgCXKR6+E2vv4qiIQW+DtFmvK7Ee7BJxiUUjNlZAgLlR66c2VznfMduLFW1Z14PgwNj7RZFdQ+Jf/vvxfL1/XZMNC35iSIghF0n7wtytL/PYsho0p6TmsgHIhCQ2Fr74x8KVbCrADk2G8lD0iD/k3pi4+oy7mGfbZSJL4q++e2r2vDR4XmlccPs+SeSETqMBS0SB/4Gzgg7fNMq+OK0vsHhv01nGo8HDUhgrHjlnO1aV282sxJhsm+mZMuw5J0X780vXHn77a3Z0g3SzN0uYADhadf/Yji//ilorsMiNr5MBYW2Z/6lLsM/sDDy7ybq50DNPLWM020oGR76fut/j/NW2+rP4fGDFJ6+fVzpjSHlV64spHlvny7EiJiaR1a2r9u/e12kB0godpM3MFHQskQbx4ovtDt83C9wudICo9TIWbudAnLiywbaq0b65y4DVs5tuSjkDEavu0+0jn1566cvrSAOEA92Pw9khRGUmLhXt2VD2RVdG5iexUSPHrG5e0T+8LdMdVkiQW5HPbZznXltmtTo/DXuhRr3upTtt4UDU9Jul9vBJIqB0xpSuudMaUAV4Ni5oAzx4WdDy+tfDWSoj2WB0DQtFP7lPTrkCkA+gCKnp5oePqj2+HXZCpAt3hdl7T9Y0Vxh1kcEtyGj/Uuq/jwLm+b/z66qsnugmSpJ0gEbXekIEZEXH1ksJ9/7rF55qWNYDZyTlwOc/NUStL7J2xuI8DWezFftFvoyu8zMICriaPLXczeXaw/LLRxvaM8b8sWdMTsh6XtKSsBXktKKghUQ0kwF4syKshQY3LYO1oWgzSKaNBGIwhtRPdwq3IkQx7Ly2q9iyt8Z25GqTszNT1Jsa+FZLQGLKrKfzCse4Ht1WZ1YXNVWjEynKwpkuLVMH38IW+f/uf+uff7CJUnUIPfpj7MTAjKq5aVPDS47ci0XlaASlTZIccJm6b7XylOaHoMMhOEqSo6lcHpAsBkNvjpWseDqYV3Rw45thg2H3IB4bpQgWO6rgMpnJJWUvKuqhqKjIeTen2DB7QJNBx2GIeNPQGM5EX+yRe1h0s3J7wyXLn6pIzF/ooJ6NlOAE1GGaxvoYkVAUtAFQ1zmtbu6bE52KtUXByEkPcBzh8sf8//qf+D291EZKKdpKNsqHHGFRZWvjC124tRtsXsis6N5E1cmAfwboCbk2p/WgX72Kh/0SRwBJsb6ejPTdJGfwm0X9GryKi9fTGpR/5s+KNPoQTvX74GaQmrUdviGPvJdglG5RWlgxuuN21pvQbv76qZujAgQVmFIUaGYqmiiA+tftsG1aX3L2+7J3ryxZWefC3aXZ50skqhp2wsqodPNf3nd0NL5/oMWjBgfXKsA092JdSCQo7N5X/7osb/e4sjNKPg6yRw1Q2PLjIc7pXwG/PsGYK3sNltk1GSpWs75/JgHTmsIcBuSHoJ3sEIEdqCnnNfP+8Sk9jR4xK7RobB4NBQtXh9JJUgibz8h1rVxTfta5s19qS+ZUGJ/B4TkajRFYXfdxSjvPK//rGsVBvkvLZyNFogcmnqpoalz9+//zvfWoFGH6kZ3s9aWSTHFjyND+fu2eu+5mrMb+dUoa+pqaQY6LOw1ShIXuds72D0jpV0x02+rZVxU1NYco++mL6oQp1VRU1QtNIJ7tgjm/L0sLbVpZsXFhQXmBoDXFHlIKpzXQM8QyY13vzOEUT0nq+h9u5qmT3vlaSgr7JyN+foSklKTvs9Lf/ae0j76zBSqiMGDkJZJMcOCfQdeKhxd7TAbE1IuOC2MwDb6jviMIO4rp8zqxivHNd6X/ubhhiaZpKI7BCHUYWQKFOFxc51szN27GieNvyoqVzfKZXAO6wYE6kL6UxQwU+cdqiyv7WxB1zXGVutO8eWejftbb0f/a2wFzbUOCEWgkLSxfk/+Qza9bVgUggfUP0qSDb5EBHiZMlP7ve/7kD/aICfYQbwg+KJHgVFtPX5UOLBL9kmxcXlpS6+4I8y9FQ6tAIXVZVtG+B4OiifMeS2d5bFhduXVq4cm5egXdQZoZLCzgHgqUQ6WGYOzY66cRXmxPnA1J3Qi50MHfPgwswPmrfsTJloZ8aDxt0vqbITz5Q982PLQXjjZSV4NRVgBMiy+TAwUPTiTk+9vMb8798uF9QdDtLZpoGTh14N+XpHvHBhcb7qmq6z8VuW1LwzHNNmpOBCGGjS4ucK+b4Ni3M37CoYPmcvGLkF4uhoVY+ZMcZLqYf6Y7dHVeOdPCvt/ONIVkndDdL5dnokz3C3fNc+EzSdKKy0LFxQcGrb3VRblYjQLCtiKoqqGuXFvzrx5bvWAFWAFADTW3bzDTtnQSyTw5cG9Z0YmWJ7atbCr97ItQZU9wcWsKShsXPFGHW0EjkC9cckdtjSrUXGu4Y92+uvFQfWr20cMUc3+pa/5LZXqsQ1apQt4qV0sFIToRF2Hz+Zgd/LiCGRJVD+x6QbheMYuqRFS5ebQxHFbLQf/VIJ8NQoqAoMams3P359y145O6aYc7XuKrRHJF9HJ3vmNLSjPGRnQrpqMC/Q1jQnrwYOdjGxyXNhhYN4/6GeRmZHIzIbtlwjp8NmlUwVnDQFKhp/mGt/95at9kLRDZUsMLYGiFA4z5ZhbqVExiiql8IiIfb+TO9Qi+4Y8MsE4y4Wd4NioR6/+c35m+rdqLdeJBGXGmLLnnkVS0h+wocj9xV84/3zy9BU2tm08Qsdu1tTkZF7b75LlTxm9xXODGmkRxWrVtLRN7XkjzRLXTFFBHlU6y5XhrLASf+qINFDmwiC111uDIY7RckViedLFVgh50b0OPA/3Ez+O20/itMWfJURhbMOVgMWYOK37Eu4WSP0B6BHo4dDShYXWpM0CTMSL5jtvOz6/NNCbGmEbu+eHhuievRB+pqSl2GxXHqToKZoRPE/z0Z6o6rX9tSMGypSNYxveSw9qaxpqE+KF0ekBqCcmdcCfFqQoY2kgKCmlF6adZ6F7ZJwS8KLrY6GFi1UeiAknyxiy5xMgUOqtjF+O3U+FMe2VWcCApw4kS3cLpXaI8qkqaDdgyPtIw9ywRzbCqR76C+f3uJC5VxMXcFWcWDWPhKgt8cs2vTEVO+eTQYEbUf3lHsTm+N6FQw7eTAGLk8UdH0oKBFBC0iqgNoCUtCgv2/w65yuMZqZ0gbTbk5qL67Odgo4uYoN0vBeuDRYg62FjWXN6QTlsYB1v4M83yVVP1in3i8WzzTK3TGDE7gQzOd1IpE3hshQfvnWwq2VA16b5jO12YNwzxKXm1J/uh0WNWJH9xRXO6GLGq6c9JpSUhHAufk5vGMvhqy2AkLRwliSpsfhr2dRkKaWrY1aYwlPDYLwbyiP3Es1JdUXSwsYXEQJObEhH0b/ERFVY/Lut8ONXLrhzRvttY3qp9Xf3I2sr816WDJf91WNDPMyLKeY0IME2FY97BgjPqKm1+e9e+amUoG5cmJgAmBYxdoykkSC4+Tonr8avBaV/yjt89mkD5d1wmfjVpZYjvUztsYuKhPyAn8u+s6wctwjFZ72XfMdt42x5Vvh6zEjAFmIMQZNEkQr7fxv7wQ6YgpdoZ6bIN/YQE3Y0K7GYocoyKLz3XSGCk8xhxUVL2+I/bWleC+s71vXQm2dsUJndi6pHBB1RCt+f7WJBhAjgvTzpaXNY4iFxZyd9a4bql0OPCU+YhXAp8XNAm7w35+IXqwNUlTIBj99Fr/xgrHjDFjpiMHBn5Bp7svMBYGw4MOizZRgDA2K2ia3tiVOHp14NDF/qNXgtc6Y0ocGelzNONktaj0yqmeBVUec4ppebHNP4bW3NjVhS03FRhlK7DTW6tdO2c5sSf6qHOOZmamaPqLjYnfXYsP8GAApGrEZ9b5N1fNKDNuDDlwExzLpqfvjm7COmyH1TTWTllCUK51xE+A8HjgZGO4oSsuRyVgkGmkD/PTMEKtkcSLx3s+fV8tXvOqE0Shg67L5453gz7BzBzMoxNrSDmGrPVz26odt1Y6CiHBGqSFNZ0ctJ0kiNO94n9fjFzqk9wchXcMfm6jf9PMxgyMGT1WcCNx3+lAsd+2bI6xk8bc2z514O65sYU0tWRj2LCdpuvtffz565FTjaHT9aELrdGWQJJAmzuRdTqMq2AvaavOFO6aNvro1WB7X7KqCDY/wgofklhdanurk8fnisUNHZ51mRvsbDdXORYX2gw7HpTNDJtmw403vHe3I6b85nL0YBuv60S+g8YWDP97U8HSopnLM6yYUXLgVG5ehfvOf37jg1srP/GueWZzC9etzSFpfPCP9PIw/BtSOergXHWqvjnSACQcl1sCycau2KXW2IWWSH1HvKk3kYyI0FuhkHEIS9E+y2aF0ZToWGseCwr7z/X95TtmmRbSK0rsXqQ1h7xVBm2O306vK7NvrnasLLG5U9alWPc07OZp0oImwXby+Yb4HxsTERFMHGiSDAlqrZ/7pw351V5mJvMMK2aozmECV4J/83r7g4++XlmX/+5N5fdtLF82N6/Q0gKdNMIJORSVOoN8W2+yoTve1BFv7Em29ia6wgLBI/tAZPwCKkLkLGlYZqdnUULTpBaV3nPbrN99YQP+LXAH4B9f6zvVK5Q4mbl+9pYK+/oKB7qfG8eH9SYy5KRL3VBikvZiU+KlpkRvXHGgyo2q61FR21bt+Pu1fnxgTXc9YyzMNDnMTsHnfnbxiR+fJ5wMQZHFRc7acvfyOb6F1Z45Ja6SPJvHybrstNtOs6mlC6oKo+i8qEZ5Jc4rsaQciEiBsNAXEbuCQme/0B8RkKO+JAgKIarGNQDJjsEJCOU3OOObnAcVPCFVLy6wX/nR7Xku1gxar7fx/by6ocJe4TbCsKkhHf8aExTUfc3JPdcTHTHFgbpOJEnyCtTbHlzkff9iUJrdQGZk2dknTRhNSJJ8/xPHf/1SM+u3yYJq+EBiV3yOsnGMnaUcHMXC1hDIH1Q0nygqWlJUZWwaCY5QaKcCHjOFqIAK7JZlXsbemklZcqUKrMYSINB/yxoREp5+YuuD26tGnSBKZ45L14nOuLLneuJgazKQVFHx17C4j0lahYf565V5a9FmyTRbTtOHGc05MFCXBF6qJx9dSxLE0y9ep302ygbqG3NniqhooqxGEkOfqmnagjTHo+w1Tm3/G1GFzwCGZSVqmIGAVELE1QnKzS6el7d9ccHCag86FIy4gJNTKkVRK7DJEdbsmGGgPiQ9drA/KWsOhvKl8hURxcVdNa6Hl/m8tht5lFhxA8hhqgkZmnzqc+tqy91fffKSqhMM2uZthmsUx40nMLTCnIoH2YMxZo3OHfgMomLseXEyNeXuNbV525cX37K4YPFs72B5JnVmjCzVW3sxWJtjvBXof5a5GC9KVPHfUTXwE5uTx35oqe+WCsPn6UYlGcNwA3IOE6Zu+8C5wGd+dP7MxX7CydAg4DP2a04fzNuNsQNEQW6FsgY+Ui52HhDCf+vigvV1+XWVHqfF4hiWHKLS2cjPNrI/1x0Udh/pvNAa/f4nV2AtIM4hnjgWOtiadHFkVNR8HPWu+e6/mO9xosH8m6FqPMjm9FL1aQQ+vAVZ++6zDT94rrG9MwZjJ3aaQcJa05trckgJw7C1oHGXhssqpoKKjGptdFGefXaJc1mN75ZFQIjaSjdrkQPhOUSSgtrdSFIYakILYwai0oGzgd8e7njtbF+wN0mw5IWf3rlkthdP51EkcaCV/8ob/X47vbnK8b6Fnko0d39jc89RcePJYVU6DUSlJ19t/dX+1tNNYShMIX8EEsYnjbuGqfAYBWZVxNIBhueBXYMNXRB6c+1Mid9eV+FePMu7osa3dLavpsxVYvE3xh8J/7PYJHkYjCCRsiLF6BoQDl7oe+Fo9+vn+7p6EvDvdTA2Gy2HxW/+7apH31Nrmtj3JtT/Oht+93z3kiIopQ8TDd08uCnIYRhUWkZ0jl8Lvnis59UzvZfbY5GohFNCozQNFxNcITNrYaicjVvm5jQVgYSaLO10MMVerijPVlvunlPmWjLbN6/cNbfMnYdmUK2AiDJ2hBjWxDf/4NX22GtnAy8d73nz6kC4n4d/zk5TLGQUxmgJr+xYV7r365tNvbi12ZYQFEHS8iBUjXJU3VjcLOTAGOlh2t6XbOlJXuuMtfYkG3vioagUTMgJUZVQPQADTgaWdnCUz8F47IzPw1UWOMrz7aWF9tlFzjw3V5xnczuGp97mmTW+4bWRAA31tEyK6qn60Kune1893Xv6ekSKSigg0bSxDsywRoWRE03XkgpBk42/3DW33I0/NE5ZBFnrGuAdHF3o5cxyzk2Fm4scBkWQV7A21Bd22CuOdrgPkgPcQid68wbtbFHnL9Oen6brDZ3xo1eC+8/1vXGx/3pXnBAVSI84ZPFu2ZpuDFtLGpRl7fSGhQXv31H9gZ3VHtSkx9fakw2hcEJeOttbkjdo13+z4WYkhxV4VeywHspYX6J5X7B62RrJ6Ngx2zqLa70s4FOgLZA8cCbw1rXg8Wuhy+1REfdsbTTJQdUVPh6KBpYBfA27eJeWue7bUP7QjurNSwutH/jNKwNnmyLzK9xblhZyzDQOFkwdN6bOkT4sxY5BoNwAlqxaagjG+TKOka0RaXAFHf0wXLkaaRKEgY0bDp7v+/AXjxBuFj4KshjEPVtkMZgqcIEpg6YK0L5x+W3bVpc+sLVy19pS61YXgiD2nurde7p3brn7/s0VxWjhywxMrU0FNzs5hkHXoZiIlvIZxDB6qGMUyE32DIaEoa1eTSdCghpIgl9UR0y52CfeNtt5Rw0yDkfx/7ZVJf453hj4hoK/J3beISmSQWFDk2EojSAIp8+2aWnRPRvL71pXOrfcbf3YcV559lDH/nOB6mLXx3fNweP5OFfN9GibYbydyIHf+O640hiS3Rw5N48rdk2YaQxC1nRe1iOiFhLU7rjSHVc64mpvQgnyakzSRBXMQ3lFt9PkHTUuY0O4rpfl2zfU5e95o5NBMQOKZgr4SmmyRrBUaZFj06KCd64t27a8aG4ZTJpYcaYp/OQrLacbwusX5n/h/YtqK4A0uN1/o4RwGeHtRA78wObksS6OeqODf64hFJO0IieMMOXbaTd06VArEX0BGuxtAuOomKSFBS0sqkE0JsMr4BmkoISXJmEQDS68qFdDEtAkbgzLgYRa7MJTigRFE/esK3v5QLssKISgEiRh93LL5hVsXVq0fUXR2jp/oXdwvBajq5/ffaTrmYNt4bj8znVlv3xs3ewSpzmKkgGdbzRu9oR0JMwigaTqb3Xye5uTF/th6FSDVW4wPG2OiKG01OhugmQXFTGxdhcfN/jvWfufNJpS/Mz6/J2zBqcUG7ri6/5uf2WhY818/9YlhZsWFcyrcI989VsCyZdP9Dx7qKOxMz671PXh22c9sA2Mq4dNKL2N8PYjx7ApOoKAcdwLfeLZXrEpLPUk1LikgcgLsQE2pg9JXIcA31PwHUcx6md6TNR2znb9n80F1m17HQN8md8+shohKdqp+tBLx7tfPtHT2J0oz7e/+5aKD98xuzaVdsyYVHY68LYkh4lhhWdV03sSamtUbo1AdhlIKCFRQ1zRUSMFQol13RqDDMdYmnAylA85HZa66FIXM8vHrCwGvyjTos761QuSdqU9evhC/+sX+k7Wh+KCUlvufseK4vu3VK6YayyUQePaUxrEvRnw9iYHxsg5dxO8oieQJaGgQMqpaKD6N5Vadhr5GtpgshJPkYwKQVI7+vj6ztjxq6ETDaHGrrgkqVVFzjV1/m3LizcszMf3UgxV1fHEw83wdKeIPwVyWGEIAQ1JUVpfjoLMTEHFIWuCogmimhDVQFgIhMTOAaEvyPeERUlUKYYq9duqS1xr5/vrqjzW1oxp8zJNlo83Cn9q5BgGMyUdYbVlQFI0XgTLZViNI6oJQYkklSSY30LWku/hvE7G54L/HvaTMSGmdRHpDcefODmyhcEuHS6q3vT1q6wgRw5LUEHhxai1ov+dWnU8VROHtyly5MhhTFi8sXLIYShy5MghFzlyyBy5yJFDLnLkkDlykSOHXOTIIXPkIkcOuciRQ+bIRY4ccpEjh8yRixw55CJHDpkjFzlyyEWOHDJHLnLkkIscOWSOXOTIIRc5csgcuciRw5j4/zCWhoLzsumUAAAAAElFTkSuQmCC";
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
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <img class="logo" src="data:image/png;base64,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" alt="The Excelist - Educate, Elevate, Excel">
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
        <button class="abtn a-share" id="b-share"><span class="ai"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1"/></svg></span><span class="at">Share my result</span><span class="as">WhatsApp and more</span></button>
        <button class="abtn a-dash" id="b-dash"><span class="ai"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.8 11.2L12 4l8.2 7.2"/><path d="M6 9.8V19.5h4.3v-5.2h3.4v5.2H18V9.8"/></svg></span><span class="at">Dashboard</span><span class="as">Scores and past games</span></button>
      </div>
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
  ['s-load','s-login','s-confirm','s-game','s-ws','s-result'].forEach(function(s){ $(s).hidden = s !== id; });
  document.body.classList.toggle('playing', id === 's-game' || id === 's-ws');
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
function logout(){ D = null; S = null; SESSION = null; forget(); store(null); $('who').hidden = true; $('arn').value = ''; $('em').value = ''; msg('m-login',''); show('s-login'); }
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
  if(res.game === 'wordsearch') showResultWS(res, res.puzzle, res.playedAt); else showResult(res, res.puzzle, res.fills, res.playedAt);
}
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
// score ring and headline on the result screen
function resultRing(correct, total){
  var pct = total ? correct / total : 0, len = 2 * Math.PI * 52;
  $('r-of').textContent = 'of ' + total;
  $('r-ring').style.strokeDasharray = (len * pct).toFixed(1) + ' ' + len.toFixed(1);
  $('r-ring').style.opacity = pct ? 1 : 0;
  $('r-title').textContent = pct === 1 ? 'Perfect score!' : pct >= .75 ? 'Excellent!' : pct >= .5 ? 'Well played!' : pct > 0 ? 'Good try!' : 'Keep practising!';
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
  $('r-total').textContent = 'words found'; resultRing(res.correctWords, total);
  $('r-time').textContent = mmss(res.timeSec);
  $('r-cells-l').textContent = 'Words missed'; $('r-cells').textContent = total - res.correctWords;
  $('r-best').textContent = res.bestCorrect + '/' + total;
  $('r-note').textContent = res.correctWords === total ? 'All words found. Well done!' : 'Every found word has its own colour, matching its clue. Red words were missed. The right answer is shown under every clue.';
  $('b-again-s').textContent = 'New word search'; $('b-other-s').textContent = 'Crossword';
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
    var done = S; S = null; keep('result', done.attemptId);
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
var saved = load(), login = kept();
if(saved && saved.puzzle && saved.token && Date.now() - saved.t0 < 6*3600*1000){ S = saved; if(S.game === 'ws') openWS(); else { S.game = 'cw'; openGame(); } }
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
<link rel="icon" type="image/png" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAXcklEQVR4XuVbCXBcV5U9v/dNau2bZVuSd8uWvDtx7NiEAWxMSGaALJBipiDsTIpUwgBVk7BvybBMMUCACVSSCgMTwiSTyWpns40Tr7Edebds2bJ2tVpL79ufOvf/1+6WWrJCMjAUt6pLUqv7/3e3c8+9730NBUTXdQ2Apmlahv/WdX0DgK0ArgbQDKCYb/Mzhb7/ZxC1llEARwHsAPCkpmk7zfVbuF5N0/i5qUXX5cMiuq7fqOv6Dl3XM/pfnnDNXPuNOfpkdSsouq5bTcXrdF1/epzOKV3X038BduAaudZcoS51pm6io5JsCFN5TdP45dUAHgdQCyBtfjDvS5eT/0e5kbv+HgDXaZq2T+lKPcQADHvmu67rawA8A6AUQAqA7XLK5opuaq6sqgzB97U/L1ooXYIANmuatlfprOXkfBWAw4D8pHXekNczOmAxlRyMGob32jW4rJY/t/JKlE79AFoB+QmCgkL7B0zlaa03pDw9TeV7Qim8cD6CdAaocFvhthnK90fSSKQvD8D/x0KdqBsd/IBZ4YzA1HX9/QAe+WPCXsmT7WH8++ERrK9349q5XvSH0+gYTeL0UBJtg3HcfVU5WquceZGihNEj3vjTpIlKhw9omvY7pgBv+yoAgh/r/rS9z3VnMsB9h4bx2KkQih0W0NHpjC4XSmV0wYPheAa3NBfjsytL5P9WzSARxIY/kdK5wlRg5O8DcAVBbj2AFdNFewVoKuf39kTxUNsoqjxWxNO6vJ8RNARcNg3VHhu2VDqwaZZblKao7ypg3NEZFaO9bbanYIS8xUIHcynUeT0N8F4T7S8LfLlozsXzKvPKHPhQczHOjyTlb6/dgkqPFTOLbZhf6kBTiV0MoYTep0SSOvZ0R/HM2Qj29cSwtNIhBvgTVQsGqOjOFPgDgHVm+E/KlJTX9pwcwtIGPzzOaWdK9ru8xolAAru7oni1K4rOsRRsFg0euzBvfP+aSjFcbkXJlbewnNIA1HU3rdBi3mRy5TM6LBYNX/pVG1ob/Vi7oAzJtC75q3LZrlxbQPiZh4+OYndXDJ2jScRSukSF3zRiPJ3BUDQtYEkDjK8XKqUsb114KF1b+ItvqhxjblL5R3d24Tv3HcaBM8MYGkuIwlaLJh5UyodiKZy6OIYnXu3B1x4+juu+shsdfREx1OH+OI4H4qJ4qdsKp1VDOJnBSDyNKo8Nd6wpxYZ6AyeULenxlBhak9fAcHyqpeZHy/Q+6WMKMBwKFiC5iA6MRZNY/PFt6B6IQE/rqK50Y+HMIpQXOUgiEIqnMBCMo38kjr7hOJLhpAHx4SR+8bWrcOvmRjzVHsKPDgwLN6DiNk3D/DIHNs/x4OqZHrhzcIJfpeFtpiU6ByL4ws+OoGskjpfv3TjtVJgGJdeZApNW33TaWMRTe3vR1R2C1WcHzdUXjKGvL2IkN4WhycXyZbPA5rPDabcgZbPgyb29YoDWKhfsku8WbJzlwcZZbiyrcmb9lKbW5uUksqya3Ocn/92OHz/RjkB/BE6/E+d6w2is8UpaTJYSJGLBeFrI2GVEmxbX7xuOiTe1Ijs0C2B12mBxjQs502s0WiqWRmosASQyeOHQgKRMXZEDX11fgcZSO0qcl+CGNjTsp2Vdcb4vgl8+fQ4/e/os+nrCLC1wlruQCMbx/KF+MSj5h6WAfpJCFkhpvmFhEWYUGZgymZenNAA9QcVuuWYWnt3Xh6df7Sa7yR+FqGSjAg4L3B47ZtZ60dJQjLULy7GuuRxel00WsLzG8DgJkpHrzG3jcgTaXW2D+OWzHXhsdzdGhqKA2w5biVOU5Yf0VAYPv9ApBihEoFT1ICV/9lwE1V4bPri4SN6fDKMnNYBYzTRbebETT31zPfYcD+Dg6WG090cQiTLPAYfDiqoSJ2pLXZhT58OsSjfqKtxw2PKLChfBMGfuEziVSOTrOt739Vfw2EudhjXcNlj9Tkk3wzgZxIeSaGzw41Nbm0wMyPcpMUOl488PjSCazOD0UELemmoKMqkBeHllUZPYYe2icnlNR1gmmaf0MvOZOqucpYeODCSw40IEH15ShAXlTngYJTRoqRPJpEGhRamxBIr8Tnz275vx+RsXoNTnyANBrk3uk2NUphi/n8waZfIVTzCAyhcSlrmljrxvckHKGJc8aISzOUQkBkplMEqjcWei/plgEkf643h9II5zw0mEkjrGEhksKneIAW7cOBP/8VyHoVAqg0wkCbffiVuum4s7b1iI+fVGteYalLLqdxqZpZcV6NbNDbiyzoXfnQyhxmuoNxWByjOAUoSt608ODuOTy0uwuOKSEQqjbr55eTPOA0iNTweTODWUwNnhJAYiaYkKhr/TpqHIocGqWYQf3AJgQ3M5fCVOjPVGUF1fhFuun4uPbW3CgplFhuLkAxaDe1BxAU6Lhkg8je/85gS+fv/rWNZSKQZYXOlEtdeKK+rclw3WfAOYiHxsMCER8I3dAWyc6UZLlUsuyBJmtxipwcYnksxgOJYRhalgbziFrrGU9P+j8YyAHRfpsBiNkcemGczR9ArfO2kaqKnEgU9uaUKZx4aPvrsJlSUGYGaVtZqKC8obRv+vXV24+4GjaDs1BK3IgRMXRtHeHcacOi9ubfWjtdq4xlQdJ4lQljSpVvXho2N4sG0EPrtFwpQ3JHNzWFnmNfkcGRpzLJkxc9W8Ef9vvIwEUAqrhODfjDAakFlS6rLizrVlWFbtzIslepwlt1DUPf9aP777mxPYtq9X4N3qNqpMZjSBH3xuJW67fu4Ez0+WBnkRoIJ5IJLKchu/02IgsQ4k08bilbIkNjSKZn5TWXIilze+JylgZYtsxdJKJ66oc2FZtctshoxcVdRbYwk21eD78VQaLx0awA9/fxrPUnFSdK9dLJxJ67CTeMVS2H08IAaggxSTpEzWRkzAAEpjiR3RpA6f/RKBkDCaBE1ziYbwdzGWjhTZGpsNhwXzS+1YUukULrCgzCnzwkJCxXM4URboXj83ii2ff1niWfPYZT0CglYNGTomEMPma2bhnluXyhpUmijGuOtYQBq5Inc+7uf9pSY1727yonOUZCKMeMro+hiKZFhq2YLWZmTwJirEmColTitqfDbMK7UL359XZkedL//GqkIJSpu25X0UuesYSeL58xEB0y9fVYEls4vR1FSC890hsO5wkCW4EErC5bLh7k8vwxdvXphNO0k/4RjGxe+47zB+etsKrJhbIqSLgEqZUAb5NksYx1db53ixvzcmKD4YSSOUJLAZfmOOc/hB7zJNar021HitmFFkR43PiiIi3ziR7DE5fCFgIpByOLLzYhQnBhNSPunJU0NxLKpw4u3LKnH/2WHYS12Ih5KSk29fU4N7P96K5XNLsk7htWUyZTZUX37wGPbu6UHPUCxrcCUTeYByh26kAl9KiOq8sEFjDUCcTBRucFWSy4rzj/sODctS+Ep3FG0DCZkL8LqsEGUuC4LxDA70Gga4dk0tfvHIScSDMSxq8uOLNy/Ch98xW5ZA0GREKALF+1isGr760DF87YGj0Hx2JJX3cmRiBJCbm+ijlOVFue5CCqtQZjHJgp/5i6TOOIU5M7BbLdIt3n94BP9zJoxYKiNfcdmMaFLGI5Y4rFqWK1zVXI41K2pw04YZ+MR75sDjsmapNJUXO5v5PxpJ4h//7TU8+OQ5WIsd0kc01Xon+CtrAOX4YxfGsHiWQT4YQqpLzaiaVkAUKSkkoWgKp7vGsPdEEDvbBrFjfy++/Znl+NDbZsoMgGW2wm0RZaUKZLtD43dWj+OBBLpDKekod/9g0wQmyAUYjiCF1vDykQF8+l8P4tiZYYNah5JoWVAqeuUCZB4GqN7/1y9ewGAgiq9/ZGmWjExLdGAolMSF/jBOXhzDkXOjOHgmiKPnR2WggWjKAI5oGk+82i0GuKreLZQ1kTHKlOQuWPJ0UbzIaZEp0buavNLbS+qRh5iskNGluAu/z66R3OH3f+jCsaODcNZ6pUTqyQzuvnkRbFaLUTlyauKEFGDr+s2Hj+Px/X24YmEZljX50VDlgd/nkJxKpzKIxtMYiaSkz784GEHnYBQXB6LoHophYCQOxFKG+1g2CIY2i3R3bFFS9jReen1QQnSW344Gv13oMiM4mtIl5Pneuno3rp7pRn1R/hJpBK5DWlwTi8hIHzkRkmvcsqQYN1w9Ez9+7IxUimQgio/duAB/t35GXh8xKQhKrhc70DsSx2MvXMBj282Y5D+y1M6M17z6RUWFoMPq46hMlSEjjcQTmg6704qBgQh2tgWwdU2NjMMP9Mak5+DUaN0MF5orndn+PXfXKPd3Ksv02d4RwVPtYZwOJrCgzIGbFhdh1bwSzKz1oePYID70vvn46WeWGwSrABuaEAEVxU6kUhm4HFakFLCYKJ4nlwY4WZwQVm2WH/5fhpkmo2PY6okMEukUt4pk6EEDvLPBg5Yqp7zILJUwgGTj0pzXU9S/2WtsOxcW5dl7sGJwsNobSuNsMIn55Q68Z3UN3Otqcc/HW6fsBrO9gEL+wdE41t72As61D0MrcUkUKwOMb4UpyqjqpwFkWTpo0EKK24aGKrek1aaWKmxsrZTBaq7kkqNCFZatNDdfX+mKSbmk4iRe/B7hJRjLSAR8pMWPeDIjlcbwiY5EipGow03uniPZCBAQ0XVU+p3Y9u0NuP0nh/DUgT6kRpOG6RkNkgY5td+YRlx6SYJqgMuKcr8Tc2t9aG3wY/X8UqycX4IF9UUy+MgVVfI03eAYuaWTf5McvdIVle0zYgUbME6WWS7l1uYtOV/g0mgQCpVX8wv2BA9u68BNm2bC7cif6OV1gxLpOYcZ2jpG8PzBfuw7FcSZvjBGxpKIJtNmKQE8Tht8Hhsqi52oL3ehsdaLxmov5tR6Mbvai/Li/IEKRS0qN2KI7Ll2DYwlZPITTWVw27Z+dIwYYc4X00INUqkqgZNGaa5w4sNLi2XSLEY1w4nX/spDx9A1GMUvbl+ZJUyTgqCKBF5lSYNfXkrIpNhlqdC3E90vxwZNLpFLsArxhvaeEHYcGcTju7ux73QQO763SQw5q9iG3nBamieZx5pBSMXJTDm1+tv5Plwz2zOBAlO+8tBRfPXnr+PArzYbaowjrwVngoKWmtHzK2X5HhW2j/uGkQXjRmU5AMnxGHFkvJAgvXZmWHr77Yf6cKB9BDHu/LCSxNPY/lofmmqbsKrGJVtqxpSP4zVpKATxt87xYdNsdxY82YGyj2GZ7OiN4HP3HcLjT7TjA++bn22Cxjus4EiMNyERKXUZKzfS/NLGxQQxx9u5bez4PI/GU9h/Mog9J4N45VgA+88E0dkbFmVlzOS0wup3yAKTmQSe2teHT7y7CSs4L7BZMBjLyPmDNbUubJnjlZ8q+Kg4U5/KM8Xue6Jdtub6e8IobyrBvR81WuRC7XzBgQgv9qP9QWyY6RZCIsBSoIYWEuajGpOxJNFbW+f6MDCcwDVf3In0GL1MgmSF5rTJNCcbRTIG16G5bbIB0h2Ioq7cLdzA77LiXY0ezPZfas4UaKq9yWf29kq+72kbEINaXDb86o5VmF3tyWuBc2VCCjDqCTa80V07B9FS6UKD34b6IjtKXBa47QQiIxw51mLLGoylMRQ1fnI+OBLPyPs8A0C0phG5iA1LK7DrYB8sHruZXkZfnyVNiTQyjAirhiKvDRcGDAPcubZUUklFI8ss6azq/F46MoB7fnsSz+3tESLGgQkj6/5/WoNrr6idMB2a0gBqp+a6eT5s64jIOZ9zI0mkMhFz9H2JEFIUNzC4vDEL5OJIaRm6o4kMDvfFsWm2B1tW1WDHnh75DDdZ2aEhLkNF4Qnz6n1Yv6QC711bi42tVSjlSMoEIQIehR1pLqP71q9P4O6fHqLXYC9yIBlKwG+z4f4vrRX6O340Nl4KDkR4L3r71tZifGv3kDQldotBKszDwwXDXwwyLvvppYN9MTHA5tXV+IIGxAIxwGlDTaUbyxv92NhSibe1VmLZnBI4iAem5FJf1Yozup45G0a5y4K/afSiocYLC88ZuG1IDsWwfkU17rt9JZpnF2cHIlPJJFXAAL5NszwIJTL45ZHR7KBCeXg8JJjDHgFL46CUkc/EhP29cUkHjrXu+OAilHntuLqlEksailHim7j5QpGBhlmyeI3XBxL4w8Uo9vcYE6orZ7jEAKTTNg/T04q7ProKn7h2jmDCQDgFt0ysJh/aSHDljsXHiwIZ9uIvno+gbTCB/nAKoYQx1lbe5i0MXDPCnmOyMrdFDk4RO9jRLapwZFlariTTGbMVt+RNcRnyJ4aS2NMVlWapYzQlCM+9CYdFkyr1o3dWybV/t/MirlxcjhnlxkYImWMglpE+g8aYygRTGkCBTi7XITsbixvglxuiorzdIiNuRUcnGlSXnCQ5oofJK3JlLJqSqS3L8F07BnAikBSluZPEaRGFrS8jgju/X7qyTPiAWh8/y7OKVJ4nTiZbR65c9nyAAkXpvzWmmgVuK/nyJIcP1DlBc9eXwo5QgZcj5yQIydCxjlEZWW8/2IeT3SHs/N4m1Ja5BEh5P7/bKqyPR2nYLVLhtzfwVIlbIk3JyUAC398XlFT45tXlcr9JSv8EA1z+c9QXwP5TQTQ3FE/oqPLEPOxgmOdS8LE7uzgYxcnOMew/HcTek0M4cnYEnf0RY4BCZRIZocM3baqXHOdpMhqSx+7eQaVnuWVDJVeGYmn89tgY/vPEmBjmn9cZu9eT7QSNk6mPyCgRcqJpiCfSWH/7i9Jrr1taiboyF4q9dpkdMKyjiTRCkRSC4SR6OCUKRHG2J4z23rBw/YuBGOI8OcLyZ5Ihm8sGq9cgQ4n+CB7Yfl4MsLLGhffM9cnYjA1Occ6pEgrb4ec6Inj05Jgcy/3U8hJphbO4NDX2KdGIAWOXOykmWGBuJjyy4yJuuGuXEA1bhQdulzW7Y8tBSiyRlsGHlAHVthk8FRa7CXRUlkZIpLmJL7WT54rmVntx/foZ+MY/NJud90QtqOCuzih+uC+InnBaJkncw6CRcrvEaUpo2gclKWo//tj5UdlpeYZ7dGRu9CZzmz+ltc1hd1wVjUGF1ejXYYWv2IGmKi9WzivB+uYKrF5Qivn1RdLHjxcejHr0xU74S5z42JZG7OyM4J49QTmhSsLG6bKqWNOU7EFJGuBeAHdO9xmB3AMKLx8ewO93dWH3iSF0BiIYCaeymw80AkmNz8V5gR215W40VXuweFYxljT6MW+GD3Vl7rzSl005HTjaMYLtr/Xj6f29cv1Q+zCqFpXj4sNbZQ+gZyyJGdxuM0fiU22BFxB1LPhfaAA+EfaCeUp8WplDssPqmhuhw6EkgqEEEom0OJv/cztt8PvsUtqmOknK0tg/HMerxwPYdTSAl9sGcOjsCDKBqBE1fgeuaqnERzY34saN9bLF5bJbUFHigtN8JuENCjOJRrjmTR2XV9MdtSVFieuAcwoz8vAS6exQjMdmErKnuLrOhUd3deH9t794qXD4XWidV4Lrr6jF9etmYFa1R06ddg9FsWBGkezyTDWMmULyj8vzWTozDfjAxOQkv4CoBai5XjxlnAXi8JKTW0WU2L2RCvO5geGY0S1yozUQTWNFlRMra2uMXmB1DRqrPdiyugZXLipHdakLvcEYjpwbkbLZ0uTH5pU1BdPmDYgq+/dSd2qvnhZ7FsA738xTI0pIk8nXjw8m0D6ckJHWWNxgcGr3mWWNp0NIZW9eXAzuCHYFoojF0zIHaO8KIzgWR22FG2sWlgtm5GLENMvceFFPizynadq7RPe36qGp6SwuO1micJtch2yWnhuIykHoGLffk2k5l8hzPpwF5F6XfORNnBgv+NCUZOtb9dhcrqjWmTeQ1zhcUFMgVkjZjSpwlFN9hkr/kR5XMvljc5cs/NY9ODmV5HaQ4yV70sR4lO3NKk257IOTWdZhPjVKPODDRKvMByhl/9FcKC9mng/540VFRCExjuEY22lvwuNcY67iXD8fBl01/qnRgvLX9vB0wYr91/T4/P8CDv3H7Yng3GkAAAAASUVORK5CYII=">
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
