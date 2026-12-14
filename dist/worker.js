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
var POOL = ["2870A0p10D0h29D0m64D0e22A29d3A1if1A2ma1A1dbbD0o56A2c02D2i01A1s2bD0146D15a2D0x17D1c77D1xbaA2d99A2639A", "1kd4A2q7aD1876A130cD1ib0A1h16A0e81D0d33D2606D0hf1A1l41A2d56D0n36A2c98A0r62A2e56A0xb8D00d6D0v08D0z95D", "2mb2A1h6aD2r66A2375D2182A2d6cD1u48D1o06D0o83D1y00A1b48A2o02D2i00D2ba7D0732A2hf7A1616A1ld0A2ecaA1r1bD", "0991A2m16D0844D0g01D0q24A1o98D0ac5A2je0A2a66A2c00A1s6aD260bD0r60A2g53A2lb2D1n5cD1xc0D0zb1A24bbD160aA", "0g73A0h4bD0d27D2ja3A2757A1h93D2gf2A2243D00d1A1z23A1s04D1w08D1q90A1y04A1680D2d59D0395D1ec1D1561A07c9A", "0c40A0g07D1a94A0a96D0l19D2h02A093cD0od6A1i20A0udaD0464D2bf2A2c42D23b1A1v40D06b4D2da1D00b8A1nf9A0y67A", "1i51A0l12D1a14D2q32A1k07D2o4aD1o3cD0qb0A1db4D0uf4A2b07A0nd0A1898D24d8A14cbD0v96D16d2D1u98A1n20A0r90A", "1280A2j59D0q54A0t50D1gd7A137bD2r32D2ca9A180cD1j85D1c31A1d28A1w50A2d09A2605D2701A1mb7D1ea3A16d8D0r37D", "0m62A0d64D0b56D0l59D29f7A1d23D1j30A1hd1A0o1bD1v29A0e71D26c9A0z21D04a8A0s09D029bD0f05A2e88A0106D1690A", "2892A0l06D0g62D0e74A0jf0A2a46A1344D049bD2614A2709D1h90D10b9A1q2cD1v09A0ub2A0yd6D0x60A1ed8D1m04D1p01A", "0d51A0j35D2501D0h74A111cD0qa0A1l98D0w1aA1033D2qd5A1580A2a17D2kbcD1p00A0733A2gc6D1u14D0ff2A0326A0va0D", "0c41A1i25D1y01D2123A1191A0lb0A1263A2cb1D2p6cD2d00A1c0aD2a87D0fe7A1x06D1vdbD00d3A0nb3D2e1aA1t06A1naaD", "0ca0A1i46D1173D0909D0b04A0j41A0m0bD0278A2ld0A0y27D0ue6A0r90D1e65A0s25A0t01D2e71A1s23D00d8D1xf8A1td1D", "0991A0d47D0b54A2q89D2542D2kb6A0v60A291bD1694D1e41A0k09D0z45D0x17A179bD1q13D1r38A1u21D1m12A0rc0A1af1A", "0ga3A2824D184bD1c42A2l83A2o22D1089D2m06D23a7D0bc0A1e05A1nf7A0sb0D1sc2D00f0A1560A1u59A1466A26aaD1j20D", "0g63A1a0bD0942A0b63D2m90A0t65D1ze0A1y29D1jb8D2cc8A1591D00d0D2408A0n25A1wbbD1623D0270A0z51D0v20A2db3A", "0m71A1i23D2q20A0q05D0i57D2je4A1c11D0t59D15a5A1jc7A1u03A1071D1db0A1s97A1tc5D1ed1A1x53A1vdcD0uabD0v07D", "0md2A0k98D0d5bD0i93A1i04D0l10A2n46D1h61A2k01D0x6aA2651D01b1A1l09D2qf3A0439A0w44A1v80A1u80D142cD1607D", "0ia3A0g2cD0b74D1zf1A08c3A1891D2q65A2b28D2r06D2341A2f06A0n0aD2a01D0310A0s8aA1n82A1486D2903D0rd0A02c8D", "2520A2a16D1803D0q74A2q0aD1110D1i90A1o95D0o46A1pd4A2d01A1t93D1md7D26e7A072aA1u98D1w0aA049bD1572D2ef5A", "0c82A0j24D0a60A0p00D0b5aD1a16D2100A25d4A0m18D0n02D1xbaA1b82D2kb5D15a0A2b90D057cD1me0A1n56A0718A0y68A", "1i70A0e13D0a13A0t08D2530D1n53A0x77D085bD0sb0A0445D0d69D2mf2A1wb2D2cd9A0595A2g47A0yd5D0695D18d1A1632A", "1za0A0j56D1929D09d2A2b90D0l32A2o12D255cD1c55A1r06D2r05A2082A00d5D1440A1jf3A0u1cD0n20D1xdbD1q11A1e62A", "1962A0g67D0qb2A2449D1z05D0w49A0115A0a12D1x18D0y2aD2c10A1w87A25f1A1na4D0b00D0rd5D0t9aD2gd9A0244A10aaA", "0d82A1264D2q17D1ab4A0f43A2a6bD2hf1A1gd2A2f27A1d59D0325D061cD0t20A1q72D0nb9D0704D2420D1ed8A2df8A00a0A", "0c72A0m08D2840A0j10D0h63D2ae2A2o05A0i6aD1dc7A0110A0s75D1jb1A1u02D16d5D1h26A1nf9A056cD0uc8D2e2cD1p98A", "0mf0A1k89D2na3A0k55D0952A2p3cD28d1A1h02D1300A2m82A0x31A0429D14b1D2r25A1nd7D100aD0n77D070aA0yb0A0rdbD", "0l81A0e5bD0k71D1a34D2ha7A0a56A1s28D1q33A290cD2bd0A0016D0319A1015A2oa0A0ud2D1rf0A073aA2g59D0x76D1ma7D", "2j83A0q33D1907D0l10A0h2bD1z55D0d01D1r59A08e3A0zc4A2c88D1g35A1td8D0165A1v31A0ta7A0wacD00d3D1xb1A1nb1D", "0m81A136aD0c05D0p40A2q87D0b22A1o83D0g03A2h61A0fc0A2ne1A090cD1b90D0729D2c20D10c9A2ec1D0258D1vb6A0149A", "0g40A2j18D0j62A0h92A0o93D2r9aD1ye6A1k00D1db3A0k20A1s44D1gf1A0r00A0u06D0zc8D22d2A1x97D1004D14dcD07b9A", "0c92A1965D281aD0pd0A1y52D0e48D2n43A1g17A2h8cD0zb0A0o75A0y08D1m61A07d0D01f0A06d7D0sb4A0u5aA0n04D004cD", "1z83A0c59D0i04D1824A0t6bD0ae3A2i60A0d51D1c04A1xc4D1t27D1y67D1q0aD1n12A0s08D04c4A2da0A2cd9A1432A0ya5D", "2880A2q41D0a66D0g63A2aa3A2pa9D1f0bD0me0A0j6cD0t41A1j04D0022A2cc0D0529A0401A2gc3A01c4D0xd7D1g07A0629D", "0m61A0c48D0db3A1141D0k8aD2n25D2j5cD17d4A0223A2403D0303A1w48A0y81A15d5D1cf2A0794A1e4aD2c19D1vc0A1bc0D", "1i80A0g28D0m0aD2823D0j30D1335D1g07A1e53A1ra2A0fb7A1u5aA27abD24d7A14d9D1c28A1vd7D29e2A2d45A00d4D151cD", "2830A0g28D17b3A0i00D0t76A1a54D0nb7D195bD0df2A0l00A2kd2A1q22D2p90A0uaaA1v82D0yd9D1n36D1697A1x63A0sd5D", "1z60A1351D2858D2nd4A1103D0910A08b6A0p8aD2216D1436A1q01D2181A06faA078aA2l5cD10b0A150aD2630A02b4D2ed6D", "0q84A0886D0d2aD2m62A1z0cD1kd0A0268D2636D0o41A2jb4A0a91D15f0A0sbcD2cb9D0ua1A1806A2402D0z28A1n09D1t21A", "0d80A1908D0k65A0910D2o05A2083D0n45D1ha0A2qc1A0m22A0r89D1l13D1t2bD1z6bD1kf4A1b52A22c8D03c1D1vcaA0xf0A", "1261A0c38D1746A1k31D0e93A291cD0a55D0329A2pc6A1q41A1l06D1u25A0z80A1tcaD0t13D2g1aD0s11A15c6D2oe2A26c3D", "2m34A0c08D0m61A2532D093cD2j90A1zc3A24b9D2i55D2618A15c3D0t03A1wf7A0u90D1n6aD1ee2A1024D03b6D0zaaA2d41A", "0b84A1i25D2n69D2hb1A1927D0e8bD0c12D1xd5A2654A00c9A2g60A1541A076cD1u47A1mb1D1na7A2409D0309A2c0cD0u50D", "1i70A1200D0p22D1o75D1kb3A2822A254aD1f45A0kd0A1sa8D1n95A0wd4D24b0D1q99A11f4A1z00A1lbcD1j0bD0s54D1ef0A", "1i80A0d03D0o51D1k39D0t23A2ra5A0n68A2o03A0v61A24aaD1ra6D2g42A0y4bD0sb1A1u87D1ec9A1bb3D0127D1we8A1n66D", "0p24A0h06D1963A0i59D08d6A2m40A1q21D02a9A1p0aD2n84A1d84D1rb6D1je2A0x9cD0008A0na0A2490D1tcbD2c43D1xc2A", "0i93A0c14D0q41A0a96D1i10A0h78D2n7bD0p60A1y61D14c0A0ra0A07e6A1b00D0u1aD0318D02b8A1cf2A16c0D0x06D153aA", "19a2A1i24D1262A2o98D1121A1o8aD21a2D2m44A2h80A0e70D0317D1489A072cD1m01D2eeaA0a96D1b19D1u19A1vf5A00caA", "0m70A2m47D0e39D0h94A0b00D0o95D11f2A0g00A0302D2n7cD0rdaD1s04D2659A2g2cD21b0A1b54A1weaA0s55D1jd2A2e50A", "0l61A1256D09b1A2763D0a9aD20f7A1g49D2k34D25d0A1s81A0k0bD1n42A1tc0D2h16A1c98D1q12D0x3aA2295A0607D079aA", "1z92A1125D2m58D0kd3A2g52A0d1bD2cc4D0h31A2i02D2l09D08f0A0z08A1890D1xc0A2k00A1n82D1b65A16b8A0yb6D2e27D", "0cc0A0d56D1253D2je0A0o69D24a0A0901D0k31A0300A1da8A1h9cD0v55A2776A0y14D1r07D0416A2n0bD1409D0149A1u35D", "1ia0A196aD1774D0p82D2pc7A0376D24a8D0l20D2l30A2202D0q11A1679A0408D0rccD0v37A2ce0A2ed4A1ee8A102aD0n50A", "1i70A0c59D2503D0a32A1ae4A1z10D1jb8A1l4bD1g07D2k66D0p12A1pa0A06c6D04b4D0t92D2e95A0uc0A1q52A1r9cD10e0A", "12a3A2m2bD1775D08d2A1a70A2n17D2o42D1589A1i20D2324D0336A1w90A0209D1640A0009A2659A2ea9D2k22A2pacD1td4D", "1z83A0q63D0i17D0e22A0c59D29d2A0o4bD1db2A2g90A2f04D2c02D2i40D1543A1u59A2dc8A0u75D0fa7A0510A1vcbD2ed5D", "0d50A2j07D0q02A1z24D2a39D1ib1A2m71D1labD26e8A1j20A0z93A2pd0A2df1A0y70A0u0aD152aA1k0cD0ra8D1600D1e02D", "0e41A0907D17a3A0d69D28d1A2765D2501A0o43D1nd7D2o22A0190A1r70A2r60D14c3D10d1D1b89A007cD0yb0A1sb9A0rdbD", "1i61A2j24D1128D0e1aD0d66D25a0A1j21A2480D2id2A0bf2A280cD1536A0t40A0v82D1n02D1300A0u42D1u80A07daD1eeaA", "0da3A0m34D2q39D2930A0n01D2d37A1o64A13c2A1n66D0b6cD07eaA14c8D1mc6D1v00A0we4A0271A0v62D2605D0y84A2l07D", "0m52A1a32D0b29D2b91A2nb1A1o3bD0876A1727D1ea7D1c30A1513D0a00D2eb3D1gb1D11f0A0r25A1t72A0s06D0799A1v05A", "2554A2817D1y55D0b10A0k00D1z33A0d59D2me2A1373D262cD0zc1A0389A1uc8A1j7cD020aD1009A1nd7D06a1A0y95A1r03D", "0d40A1102D2a05D0m20D0b09D1237D09b2A188bD0t93A1l17A13e4A0w00A270bD1n04A14d9D0fa2D0re0A0ua0A0674D2d89A", "0c82A0929D1223A1i42D2m67D0b54D195bD1ce6A2217D0u50A2b30D1tf2A0405D2p01A0067A0r0aD10b0A1459A1nb9A0ta0D", "2m94A1z27D28b1A2f37A2b92D0k35D2k0bD0d02A1qb6D2d57A2le5A0362A2c03D2e63D1042D1u75A0rd0A0x59D1p21A077cD", "0l90A1204D0d62D25b1A0i0aD1826A1he2A0q0cD0r78D2026D0003A1022A0wd5D1d43A0u80D1nd0A26c0D2k71A1w07D1558A", "2550A0q24D1346D1fa6A179cD0c10D0922A2a12D1ld8A0588D02aaD0ff7A2f2aD1649A0v08D2e69A2703A000bD0sa0A1e0aA", "1ia0A2m76D1a63D1168D0l1aD0i11D0t31A2911A2l18A0s16D1w3aA1661A22d1A0v3cD0408D2dd8A1vdaD0135D0re6A1s54A", "0c71A0q18D0j24D1376D2p46A08d1A2050A0l02D2327A03c2D2o00A2ed4D056bD1nf0A2hb6A0waaD000cD2d20D150aA1x96A", "0d81A0q18D1823A1375D1k8aD0o56A202cD2lc8A0m42D2c40A08e5A1e06D1u30D00d0A2o01A1bb0D0yb0A1m46D1q61A1x3aD", "1hb2A0h38D2q95A2m16D1o5bD1310A2i45A2db7D26a2D1z01D1r63A0u81A0ke3A1nd9D0w54D1c30A0rd0A052aD0y95D2cf9A", "0i62A0d2aD0g62D0hd1A1k47D2390A2af1A1lb1A2685D2427A1518D2gc9D0v70D0rbaA2d34D0x4aA1g9cD0t30A1j02D2010A", "2n60A0i21D0h46D2b46A0p19D0d23A0g54D2qe3A0104D130bD2g03A0uc8D0x30A1u80A0s06D00b0A17a6A1nb2D2facD0yd0A", "0e75A2q28D1y24A1155D21d3A2a5cD2ba0A02b8D0g6aD1446A0w53A0p73D1m15D1211D1511A2ka0D0z0aD03f9A1u31A0ubaA", "2ja0A2825D0q20D1383A0g0aD1y52A2618A0bc1A1tc7D0z38D1x33A2cc4D1wf3A1s03D0638A01a2D1n11A0x6aA2dc9D223cD", "0952A2824D1a22A0ma0A1961D0b0aD2h05A2m77D2bc6A1l1cD1881A1uc0A0kf2A107aA1nd5D15baD1m03D1w7cD05d3D1p00A", "1za1A0d62D25c0A281aD1a74D1y65A0i33A0t0cD2f04D2l88A0j7cD0303A1eb0D01f9A2ec6D0z60A0ydaA0sc8D0660D0w82A", "1i51A0d35D0c58D2qe5A0b2aD2a03D182cD0ob0A1702A2621D1k83D00f1A1v91D1sc8A0zd2A1n38A1g97A2k83A1qb0D0s06D", "0992A0d52D1a52A2m17D1970A2a09D2j7aD2be5A0k21A1340D1v8cD2ic6A0z14D1sb2A1e11D2d19A0t1cD1xd2A0095D0sfaA", "1202A1i09D0p24A2a02D1y85A2lb8A0o86D19e3A0ud8D0e64A1cbaD2d41A1bb3A1024D052bD0s93D0r91A0026D0710A16d4D", "1280A0936D1962D2b70D1od1A2jb4A0835A2q8cD1ua9D2p65A14d5D1c0aD0i12A1ge8A2g12D1d74D0s42A1pf3A0720A0017D", "2890A1z06D0g41D2qd0A0909D2o24A1kb0A0v14D00d6D2jf2A1u73D1q78A1071A1565A2gcaD2l48A1wd0D2410A0w10D1t02D", "1a80A1y60D2m03D1k01A0957D25c2A1752A2h21A0qf4A0da3A14c2D0j2bD0408D0r45D0s85D2kacD0w8aA2ce0A1s49A1m21D", "2593A2q33D2170A0h29D0c0bD2m57D2nd5A0e51D1eb6A2d08A2f37A0zc9D0s31A0w55D0x12D1xc5D0r11A1vbcD1de1A1567A", "0m90A1i16D0l01D2m73A111bD2434A0219A2l94D1s10A0079D1753A1t09D2jc2A2paaD2e4aA1je8A1qccD1v15A1673D22b2D", "1260A0c37D2854D1f00D0l29D27a0A0hf4A2500A1jb6A0m32A0g6cD2g92D1ee2A010bD1425D0s59A20a0D05d6A0r52D0783A", "0d81A1i44D12a3A089bD0c41A1801D2rf0A1d67D2dc2A1g05D0k15A0439D0x72D1v01A1n23D0z08D1t63A1wdaA0fa0D2kf9A", "0c72A0g12D0ja0A1i1aD1a06D0t32A0d60D2kf0A2397D18e4A0640A0y54D2l10A1u68D2f2cD0194D00c2A0205A1tcaA0w00D", "2871A0937D0d69D2752A0h7bD2le8A1kc0A1231A26a5D0406D1q11D0719D24a2D22b9A1m10A0x15A1we0A1b99A1e74D153aD", "1ib0A092bD0i45D1o42A0a93D21f1A1a51D2465A1223A1e69D0095A0709D2005A0fd5A1523D0673A0sd9D149aA2ed6D0u0cD", "2881A0m19D2q42D1k54A2c60A24a0A1g16D1h87D2fe7A2320D2jc3A0e1bD1s20A0y01D1t25A1ba0D1e03D1qa6A2gb5D1le1A", "0qb3A0j66D209aD0ad5A1260A0y62D0k09D2r44A1409A2b50D1v9aA2917D0x15A274cD2e68D0vb3D0r05D04c0A1ma0A2p00A", "0m43A2514D0k08D0o0bD0a82A2o16A0g52D27e0A2187D1v6aA2r90D1xc6A0461A0236D1ub2A0ra5A206aD1e6cD10aaA0tacD", "0h91A0c07D1f95D20c0A1z69D0d20A0g01A1w23D2cd9A2pf5A0210D0704D0sa0D0u74D1o46A2752D2bacD0r60A16d5A1r66A", "0d21A0l04D2l54A2002D1z47D12c3A1a6cD17a3A0469A2dc9D079aA2k06D2e83A03c5D0sf7A0r2aD1e09D1x69D0y3aA0640A", "0d82A0o3aD1a08D1k41A0m62D0b36D1g18A2jb4A2ia9D1jf0A2ne5A0s64D1p0cD22a4D0v13D0z06A10c0A1u11A1edbD1x70A", "0l40A1z44D11a1A0p06D0i12A2q42D1id1A238cD2fa7D2p4aD2hf6A1v69A0sd1D0z76A2210D03f1A0x03D1nbaD1460A1x80A", "0h34A0q0aD2m36D1ab3A1i10A1o68D1263D0x72A2hf0A1511D1gd1A1c2cD1paaD1b18D0r34D0u8aA0y30A1xa1A1v30D0465A", "0g83A1a66D0de1A1f2bD0c04D0k00A0h40A1721D0n21A24b1D0fc6A2918D0u88D1bc0A1e3aA018cD1t6aA2c17A00c9D0rd4D", "0991A0c54D280aD1i10A23d0A1lb2A0a56A1h31D1y78D2e4cD1v00D0vd7A1136D0w60A1tcaD0739A2hf3A0234A2dc0D1e02D", "2872A0g42D12a0A2q50D1y45D2ac2A0q0aD2406A0o28D22c6D2gf6A0y50A0306D2m0cD1710A1m54A1b00D1602D15e4A0u5aA", "28a1A0l12D0m1aD0j84A0d0cD2140A2i58D2a76D0120A1310D2jd3A1sc8D1of6A2e25D1418A1e08D2o03A22c3D0ve0A2c62A", "09a2A1253D2j50A0p85D1o4aD0cc0A0q00D2a20A0ee5A1718D2717A0v1cD148aA0787D2205D1e00A0xc0D1x6aA0683A0r56D", "2574A0m49D2837D0h1cD1k90A0g21D2p17A1xc7A0635A1pd9A1mdcD040aD1s30A2a93D2623D2jf0A00daD1008D1dd1A0xa9A", "1a82A0g54D0d63A1787D1o07D1da0A1y05A0h6cD08d4A2o35A1ca9D01b9A1h91D1e29D0xc0A1425D2ef1A004bD1523A1r03D", "0l50A1z5aD0m15D19e2A0b82A0f13D0p15A0441D1ha1A1e0aD0ec5A0nb8D0z1cD1b10A1u10D1548D2cc2D1nc0A07a9A2e6aA", "1k54A1735D1c31A1908D0i0aD0932D0780A02a1A1gd0A0185A1xc0D1678A1w2aA0660D2e8aA2201D2l87D2301A1v0cD1a7cD", "0cb1A0d47D1342A0e19D2574D0p13A0v92A1g9aD1ub1D2pf2A1b72A0t03D0479A1w72D07d0A00daA1ndcD1e05D165cD2d00A", "2mc4A1i37D1230A282bD2560A1150D2i96A2o84D0111D02caD05a2A2405D1003A04f9A1r19D1ee5A1vd2A0yd2D1uf1A1m89D", "2870A0939D2n03D0i42A2h1bD13a4A2a95D1jc7A1h61D0vd3A2i13A062aA2qf0A2gb0A0s08D1s46D0w01A0y01D15cbD1m06D", "0ga3A092cD1o26A23a7D2ie6A1h74D0p07D2003A1950A1g1aD27a9D1b52D1320D2e30A0577A2lc1A1tc2D0072A1486D07c7A", "0b80A1115D2m08D2382D0lc1A0j32A0p87D0k6bD106aA1930D0zf7A1u9aA1c22D1q0aD1ta6A1ga4D0057A0ye3A152aA1p1cD", "0m70A0j17D0c54D2fe0A1231A291aD2p93A0gb3A2b98D1j7bD0a61D0u19A1vd7A1b01D1m56A0413D1n13A075aA2l2cD2ebcD", "0i73A0d55D2nb4A0m09D251bD2803D1ad1A1h21A1y71D1g06A1q90A0421D1taaD1rb7D0v57D1j48A10d3D0601A0rb0A2df0A", "13a4A2j7bD0916D2q40A1260A0f84D0141D1lf7A0t12A2pd6A1j29D1s38A1d04D1n3bD0vb1A1020D0z89D0482D07d2A0y90A", "0c30A1909D0j81A0o85D0k66A25e1A2oa1D0q4cD2q73D1ec8D0422D0x30D0z26D1q19A1ga5A0034D1nbaA0607A1x9aA07c7A", "2870A1k09D0i40D2715A0m52D18a2A0ta6D2qe5A0k56A2oabD1l94D0r05D0fa8D0n38A0zbaA1m65D2k22A1052A2603D1xc4A", "2861A0l59D2f85A1y03D1ff3A25d1A24b1D2p1bD2r31A2ca9A1l05D1v3aA0n93D2b7cD0rb5D2112A2k90A2687D1q19A0137D", "1i40A0d24D2936D2374A0b19D0291A1700D1h4bD2027A0m62D00f0A1423A1gb0D1510A2ld2A2bb4A1mb9D1xd8A1wa7D1nd8D", "2mc2A0g47D2ha4D1764A1cbaD0c80A1g44D1wa7A1de1A0v51A0s60D1pa1A22e8A1632D0y31A2509D1e08A0303D1xd1D1011D", "0990A2j59D1zd3A0g00D0o70A1f13D1cb7D2o91D2r35D2g78A1sb4D24f6A1l58A2e35A264bD1022A01acD0sb0A0217D0p15A", "1i81A192aD0j63A0f53D2d65D1sa1A2931D0z40A23a1D12e0A0o08D1q08A01a7A0mc1A1j34A2l7cD2713A1e16D04b5D0r03D", "2m94A0h7aD2870A1c8cD0348D2kd7A1151A1p26D25f4A0895D2e31D0kc0A00c0D2n03D1t35A0s98D2d12A05a1D0za1A1xe0A", "1ia0A192bD1170D1255D1zd2A2i99D2f62A2502D0h00A0204D03c3D0t46A27a7D1541A1uf2A0r00D0s7aA1026D0a26A0z85A", "0cd0A2856D0o79D1154A2009D1805A1972D0l31A0fa4D0s90A1l12D1na8A0wd0D1u84A2114D2g60D2679A2kf6A015bD1xb0A", "1ia0A27a4D1868D2ae1A2r63A0c10D2j6bD1sc2A2q10A0v72D0n40A1o06D1y80A2g36A0r19D1u29A1v0bD10d6D2eeaA00d1D", "2592A2j16D1h31A2o24D0a54A2394D11b2A12d3A1q01D0f1aD136cD0329A06d6D0292D2215A1e79D0za0A1m00A0w1cD1u72A", "0i63A095aD0qb4A0l2cD2md2A12f3A0n27D1z21A2n72D0268D0365D0y46A2702D1u94A0141A0c02A14c0A0v90D1v94D16d8D", "08a0A0e70D2fa3D2m45D24e2A1o44A0k72A0d0aD1z13A2b68D1b52D260cD1n8aA0r51A0116D2c8cD1mb8A0v18D2ec5A2k68A", "0a80A2l63D2962A1l27D1p57A0244A0j29D2d29A0s0bD032cD1na9A2f7bD0r09A2040D1f04D2h12D2166D0wb4A1404A05caA", "13a3A2j65D0b80A1a4aD0i21D25e1A2k30A1ma7D1n8aA2g03D2ed9D1l64A016cD076aA1q37D0f12A1g05D1645A0249A10d1D", "0j84A2q74D2ba0A1i2aD2172D0c21A0h78D185cD08f5A0058A1l03D1xc8A1072A1mc0A0w21D0f06D2e45A1w6aA07d6D0v08D", "0lb2A0915D1z3bD0i40A2r65A1cb2D2i01D10e1A0h19D0t91A07c0A0r81D1ub4D2k10A0xa7D1x73D2e15A2g98A1ed4A14d5D", "1i50A281aD0j72A0c58D29d7A2303D2o20A0437A2pb5A179cD1410D0208D1g94A0041D1c05A05f7A0u2aA2e74D2r72D1q0cD", "2m62A0j6aD0lb2A2n02D1321A1f92D2f87D2040A1q9cD2af2A2r84A2ea5D1v40D1a01A1091A0yd1A0z29D0068D1507D1xeaA", "0l30A0i21D0834D0j64A1y58D2aa5A2n86D1dc3A13e0A0e0cD1x19D1e70A2p3aD004aA1q16A0wa3D03c0D2b9bD2edaA1490A", "0g60A1z68D0p03D0qe0A29c3A1y26D13a3A2041D2q01A2d25A0v20A2g88A2cd8A1pf8A0r6bD0w28D24a0D07a6D00d2D0394D", "0l80A2801D0q15D0h77D0ec1A08e4A1103D0k2aD0f27A0vcaD2j0cD2ba6A1q07D0ra1A0106A0y58A00faA1edcD1m53A2lb5D", "1ib0A2j7bD0h93A0e66D0m08D0b53D2n44A2317A1o60D09f1A0551A1e3aD07d9D2f02D0301A0130A0w0bD0v25D1066A1sd1A", "2554A0c14D1923A1y56D1j59D1d17D244cD1b96A0109D2d09A0k98D0he1A2841D0zc7A0wc0A22c5D0770A0yd3D1690A0479A", "0q43A1k15D1o74A2403D136aD20a5A1ad4A26c8D021aD2jf0A161aA0v0cD2m72D1db0D087cD0081A0uc0A2107D2d01A0wa1A", "1z62A0q42D0d59D28c1A2fa6D0h1bD2me2A1x90A1f44D0v38A1c46D0900D0100A1786A1e20A1619D1517A1n07D0y25A0r15D", "0cb2A091bD21a3D0m52A2q74A2332D0b30A0of1A1o00D1a00A0f96A2ea5D1u74D1jd0A22b9D16b0D2ge9A1037D0z29A1r49D", "1i70A0c56D1301D0mb2A0a9bD1878D2831A0v50A14e9A1x5aD2d11A2ff1A1t73D02a4D1u14D1s0aD1r19A2659A0107D03d1A", "1z61A1k18D0g40A2j84A0o2cD1712D2b8aD0la1A27a3D08c0A1v46D1d05D15a5D2dc1D0n21A0x81D0rc8A2k18A1wf1A1m03A", "0bb3A2817D2372A0d12D0i30A0h69D1o5bD1g14A2dd9A0j50A2f50D0675D0xdbD2200D145aA0fe4A1ja4D10d7D1599A1dd0A", "09d2A2m75D0h62D1ka0A0d5bD1cf4A0o57D0e30D0p30A2h14D0275A0169A1e22D2r09D24a9D2707A0s89A0x53A2d39A1p16D", "0m50A2m27D1k74A0k7aD1i02D2100A0a00D1qd8A1736A1ua9A0h74D1ld0A2jf2A2k0aD1s1cD0s80A1n59D16b4A0224D00d6D", "0qa3A1z46D0j54A182cD1270A0d61D0t27A1h98D2bf1A0f04D0x9aD0zd0A2j01A1dc5A2de8A2o30A1ea3D1u21D10cbD1b49D", "0df1A0b75D1z73A1a77D1i1aD2r55A2707D1221A1jd3A0o43D1s90A2e61A2290D16d1D0wa9A1t7cD0u01D1d00A0r06A0741D", "0ib2A1947D0m64D1270A0ae3A2n31D0e55A2h8bD1a19D0o0bD1493A0sdaA2124A0604D0r06D1udcD1x30A2g50A1m0aA1s00D", "0mb2A0j59D1z2bD0c56D2m33A0e04D1y94D0i01A2699A2o82D0206D0yd4A0161A1xd9A0xa0A2l31D0wa0D2e85A0udbD0zf2A", "1960A2854D0q93A1z2aD0b32A0p00D2af2A1jb2D2cd4A2pb6A2e5aA1b86D1x4cD1l08D152aA1qb1A0y62D0779A0n05D0203D", "2810A0l17D1i30A0i61A1964D2q59D0f90A2a81D0v02D00e0A1x3bD16b0A1gd3A10d6D2dc8A20f6A0ua7A0z52D0sabD1n19D", "0db3A2834D1kd4A0990A0b18D1o30D2j74A0n25A1p4bD2906D14d6D2452D0gf3A1j91D0s05A00d0A1t5aA0632A16d0D0r7aD", "0g93A1958D0ed2A113cD2n53A0k05D28b0A0m31D0u14A1u3aD1x43D2k34A0w3aA1476D1qb5D107aA030bD2l18A0z70A1md3D", "0p33A1y34D1o28D1170A120aD2352D0z19A1w26D1z66D0ge1A2gc3A1c58A22b1D0613D0vb6A0w50D0491A1v4cD1n99A0513A", "0g52A2855D1118D1ya0A1i4aD1qe2A1sd9A1jbcD0o16A1h23D0i60D0u33A16c3D1m06D0021A2001A1x1bD2d88A0za9A1b01D", "1i70A0h23D0m27D2o57A0i05D2m21D01b4A1553A1h7bD0k49D1v3cD1o02A0gd2A04c3D0ua7A02f2A0yd8D1rf7A103aA0v0bD", "1zc3A0i6aD1377D0l23D1950A0n30A2h16D2oa5D093cD1r72A2p18D0e15A0w0aD2d87A15e3A0750D0z4aA0ra1A2a81D1td0A", "0h43A1919D0c34D2mc0A1o80D2317A2r4bD2da3A2061A260cD01c8D08f6A2h82A0t11D1w11A1ba6D1037D2ee0A0703D0499A", "0m72A1z09D1k25A1853D0d91A2544A1o91D0o06A24e0A0s4cD1uc4D20c4A1jb6D15f6A1mc9D26d9A2b9cD1051A1g12D2k25D", "0l71A0d53D0952A1a1bD2j91A0429D1k22A2c39A2204D2mc0A1u17D03b8D2le8A1tb6D0udaD2a00A1pb0D141aA0re3A1500D", "1i40A0c44D2500D1y20A2ab0A1l3aD0i28D0ld1A0z63A2habD1083A06baA0v12D1vc9D0791D1q97A1n70A1606D0206A0na6D", "0cc1A1z59D1k77D1250A0ka1A2124D26c2D0h33A2f21D1a0bD1se1A2k94D0r19D1r06D140aA1697A0570A2l02A0va9A1e9cD", "0ca0A2826D0i48D1124A2pc1A2953D0j0aD0h03A2cc4D0u7aA0o4cD0t50D14e2A1qa1D0183A0z62A0nd7A0y68A0xcaD0sd7D", "0q94A1k4bD1206D0m21A2569D0bd3A1f00A2dc5D1h60A0o42A1vf5A1qb8A2cc3D1830D000aD1m5aA02c0A1j62D10b0D1604D", "0b33A2o26D2p04D2472A2q1aD2n18D0d42D1hc2A1v1aA1s92A0v88A0897D1jb5D22f7A2h01A0xdaD156aA008bD0780A2940D", "0m62A1923D1k32A1o4bD1i09D1101A0l56D08f6A2ic3A1qa0A26a0D0vcbD07d9D0229A1xe4A2k98A0z81D0w1cD1ua5A0025D", "0gb2A1h5bD1o82D13e1A1977D0p55D2353A2a13D0w8aA0q11A2206D0v60A0u35A1573A00a0A1090D1x69A1l09D0701D16a9D", "1281A1a59D0j15D0a51A0t83D1gc8A0930A136cD1ja0A1z12A0e51D1bd3A2e87D0sd4D15d6D10f2A14f6A1s09D0033D1x68A", "2860A0i08D0g90A1725A2193D1l85D0506A2bc1A1j31D1w43D1ae2A2j0aD0u80D2p26D1cb9D0xb7A1t4aA2ec9A15d7D1430A", "1261A0i52D0d29D1i30A2n95A1707D1104A010bD0q55D0ad4A188cD10a1A2g87D1re0A2k00D0013D1xd6D1hf5A14c1A1p80A", "1172A1205D1368D2j10A0pc3A0f3aD0o52D2947A212cD2e12D0ze8A1u60A16c5D0m00D1v08D0094A1ma8A07c3D2408A0u80A", "0l40A0c13D1i48D1af4A17b5A0k15D1d09D1jd7A0d31D0370A1b13A1y96A15dbD0z7cD0u19A107aD04c4D0se2A1n0bD1t67A", "28b2A1973D0i70A1718D0m36D1b96A2oaaD15e1A0634A1h41D0uc1D1d50A0b7cD0o12A2638A1tb8D2f0aD14eaA27f5A0703D", "1i70A0c59D0g53A2572D2ad1A1940D1y15D2f23A0h2bD1877D1bf1A0w74D0vb5D0yb7A1040A2cd9A1m3aA1517D1s03D06f8A", "0p55A0m5bD0g25D0t73A0je3A2ha9D1o17D2a92A1920A2f01D0339D2g00A1u39A1743D0z9aA1497D1sc3D02d0A00f1A1pc6D", "09b1A1i0aD0l10A1z63D1151D0g05D0qe2A0j32A1585A0267A1xd6D1698D1w8aA1458D244cD0u00D0zd9D0s0aA002aA0771A", "0m82A1887D0g33D25d4A1kb0A1r79D2933A2118D1x57A1jbbD2o60A1b05D190bD2430D1v3aA1m1aA2r00A1e02D0ua7A1791D", "0g52A0d24D1ha0A0876D0438D0z22A2472D170bD0id2A1t96A0b40D2habD2k08A1n03D05baA1rc3D2pf3A1x03A0r80A0yb8D", "0b70A0936D0g92A2p9aD1k30D0ec0A01b2D2j34A1p0bD1y53A1f16A1894D0ff4A15b9A2d78D077bD00e0A1jd8A1nccD1x14D", "0db3A1176D0q59D19f3A1i24D281cD0834A2ld3A0381A2522D2907D0ra0A2i02A1l51A0wa1D0v09D1n78A1520A0010D1edbD", "1394A0j67D178bD12d3A0g05D1y21A1d01D2240A04c4D10b9A2345A1442D0319D2765A0660A1u19A0560D0vf3A07b9D1603D", "0h91A2n35D2544A0e72D2m0cD1r19A2l1aD2ae0A2974A0bc1A03b9D1538D1je8A0778D0wb9A1nd0D1m9bD0670A2f21D1s50A", "0941A191bD2r05D2o20A0378A0j79D18e4A2d41D0502D17c5A0y71A1s63D2727A1b96D1va5A0z00D2418D0190A0rd4D26f1A", "1i81A1z46D0j54A0b7aD1888D2h52D1704D1sb5A0q01A1v49D0a20A2gf9A1n84D0o0cD0u3aA1lbcD1xd6A1w1aA05a0A2120D", "0h94A0e67D0p61A2m03D2921D0qb0A0a3aD1f02A0b30A1h4cD1y80D1qd0A1x5aA15d2D0yf1A2ad5A1ncbD2ed6D2dc9D0rf8A", "2850A0i57D0j15D1r25A1o39D0mb3A1cd6A1130D1i0cD0y70A0693D16d9D1b77A1qf8A0r0aA1n17D0422D1s97A152aA0ub4D", "1993A0k88D1895D283bD0l42A17d2A1363D2f05D2q04A1ubaA2k66D1v69A1pa0A0w37D16a1D0213D1q80A1nf4A0v10A0451D", "0c50A2h16D1248D2387A2pb6A0b7bD1c13D2801D2o80A2lf8A18d2A1ja4D0775D0sb2D1m16A2210A1vd6D064aD0xc0A0z4aA", "0l52A0q3cD0i52D0e82A25a2A202aD1re0A1o05D1hc0A1d27D2320A2c02D1u01A0j40D2676D04a9D02d8A14d8D1m7aA0ze6A", "0ha0A0d68D2q76D0m71A093aD18c0A1d32D0k35A0wc4D006aA1025D1y91D2e30A2r00D084cD1ncaA1t17D1qf0A1p17A2f00A", "0i71A2q16D0d62D0j33A1154D1ld0A0t16A0179D0713D0hf2A00d7D26a8A0yd6A1g8bD1tcaA1sb2A1658D1w21A043bD2d01D", "0b70A0m03D2831A2r78D1od2A0e16D2l71D0a16A1jb4D0nf3A0h3bD0wc8A02b3A2c11D1r69A1003A0550D0797A010aD14c2D", "28d2A2n82D1182A0h2aD25a4A0qf2A0b08D1903A0j60A1s40D2240A1u05D0a4cD144aA1v23A07a0A21a0D1x21D0r45D1003D", "0g80A0l48D1f46A0e83D2555D2i71D113bD0r67A1dd7A1rb0A1g51A1ucaD1se0A1c22D0k21A2604D1527D2700A1mb7A1p19D", "0ga3A1k54D0l80A1a7cD2508D09c0A1r71D0q33A1y56A1o04A04c9D0723D2de6A02c3D0we1A1sc6D1421A0z02D1b5aD167aA", "1290A2854D2id0A0899D2j17D1a34A0m63A1c0bD2rc6A0fe6A0q70D1e70A0509A265cD1812A01a9A2e29D0w92D2412D0z5aD", "0jb3A2q7aD2b78D2o86D2m33D0t40A1941D2e8aA16daA0425D2624A2d10D1rb4D1ne3A1m6cD2p07D0k01A2l37A0293A0u81A", "0c42A0h06D2a09D1714A1280A2j50D1j85D2g63A0422D1g2bD29c3A23a7D1tf7A1n30A0x82D1e10D1569A2e04D1sa7A0sd0A", "0m92A2q5aD1k46D13b4A1870A0a92D2p41A1950D1g02D1x73D2h04D26d2A1478A05bcD0s58A1m04A2e00A21f0A10b7D1l18D", "1394A1i49D1242A0g67D17f1A0o91D0ud1A0195D0h6bD1s76A0424D0e20A0006D1o05A1ea1A0t10D1k12D1472A072aD0y60A", "0lb0A0913D1351A1f07D2m6aD1960D1he0A0e95A0y16A2lb5D0b5cD1q22A0sb8D2273A0zd3D2h37A0n0bD1n1aA1p25D14caA", "0c92A1i08D0jb0A0b6aD2106A0i30D2h8cD2792D0ub7D1d0bD0o33A1457A1y70A00d6A2050A0v66D0w15D1ve0A1td8D1013A", "0i60A0m47D0j01D12c3A176bD2m19D0t26A1c20A0p03D20a4D0v35D0384A0y2bD1ff1A2103A04a2A1gb1D01c9D2d99A2ed0A", "1z92A0j39D0b51A1782D1233A2n75D0f2bD27e0A0t90D2r77D1u42D1b03D1g11A04b9A10c5A0z18D2dd7A0ydaD2ff7A0518A", "1i51A284bD0m05D1330A0e07D0de2A0i03D0qc4A2459D2h17A1ua4D1w97A151aD0781A0u0cD0y11A2181D1db9D1va0A1xc0A", "2qb1A1781D0g65D0jd1A1c65A0a09D1193A2c07A2l07D206bD27f3A0372A0015A0t22D1e05D1032A1x40A2r00D0w34D07b3D", "0l61A2n26D0j02D2484A2k34A285aD0be4A1y58D117cD0102A0yc5D1qb7A0080A2p70D0zd7D2dc2A0x84D27a2D1s20A1wf0A", "0b92A0i33D0a99D08b0A2r3aD2m40A0p20D25f1A0o75A2ga1D0t08D0718A1u58A2k96D1vd0A1526D10e9A0rd5D04b9A1qacD", "1973A250bD1f06A1h49D2926D1343D1kb0A2j77D0795A2l50A0jf2A0320D2g08D1v20A2bd7A0z91A1n51D26abD1l34A1qb1D", "0c62A1254D2f2bD1o25A1862D1k06D1aa4A2he1A02abD1v70A1x92A2409D1j88D1i00D1510A0zdaA1g02D0v87A0732A10a6D", "09b2A0p65D1a38D285bD0880A0t64A2435A0h32D1se8A0zd9D2k06D2a04A2p80D1n97A0u60A1044D05d5A1d20D1jb3D0of0A", "0i50A2837D0e29D1973A2r02D0ac5A1f30D24bbD2f02A0p73D1p92A1q49A2nf4A1535D06d1A2gb1A0r99A0zd1D1t4cD1b1bD", "0b73A1118D0h0bD2540A1266D0c14D0ad0A0p31D1qf4A1y10A1g27A1jb2D2cb0D1ob6A0n9aD1s9cD1402D2kd8A0y80A1t4aA", "1930A2m06D1832D2b55A2j84A277cD0g00D0b79D1p05A11f2A1kd2A1ua8A0ub5D0yb7D1xb3A2603D200aD2k29A104aA14d4D", "1i71A2m13D2856D0ld1A0823A2habD0bb0A2156A1s06D1c31D2e3aD2lb1D2k04A1l95A0rb4D0yd3D266cD05f9A06baA0v10A", "0l42A0i42D2580A190bD0db2A0m65D1o9aD0fd7A1f40D1rd0A2rf1A2907A0z37D1sb8D2279A0r25D2d28A2p20A1n03D2edcD", "1i70A0e41D0d09D2543A2r24A1a75D0gf1A0704D0208A1747D1t7bD0w90A2kc2A2e3bD1p02A0zb3D2p33D1n02D0u10A08d5A", "0qb0A1971D0i57D0m71A2rd4A0b1aD2850A1k25A2o03D2655D0631A1507D1sbaD0006A14e1A1va3D080cD0n10A1teaA2e00D", "1z40A0b17D0e09D1a94A0m64D2960A17c1A0n99D0i4bD2091D00f2A0331D2i26A2gb6D0x0bD16b9A0469A1562D1wa0A0se6A", "2861A0j09D1925D0h02A0q52D2021A1i37D1ae3A1c28A089aD03c4A0290A0484A0k90D2e1cD1043A1v21D2gc9A1l8cD0wc4D", "1160A0c21D1h06D27b0A2m28D0i83A0a03D0n7cD2c01A1628A26b4D2l58A1be3A03a7A00d6D141aD027aD1p06A0423A0xa7D", "1233A0h0cD1i3aD1kc5A0l56D0i24D19e2A1e68A0e05A1596A1rb1A0q42D1nccD0u60A0g10D0nb8D0758D1vaaA0rd4D2g10A", "1id0A0j53D0bb0A0i80A1208D0835D1b28A0161D21aaD2p1aD1d47A1xf9A1nb6D15d1D0xd7D0007A1q33A02f1A0r6aA1e16D", "0l90A0q74D2m4aD1a54A1i12D0822A2488D2le4A1u79A2h40D1b07D1y03A1vc6A1xc2A0rbaA1g9cD1056D2k3cD0424D1df0A", "0c62A0i54D17e3A0t96D0g90A2q3bD1i22D1d38D0f98D2b31A1t56D2l70D14c8A2605D0a13A0r3aA1n8aA0050A2g0cD1ed0A", "0981A0p34D0e2aD1h66A2q71D2o27A23e1A1zc1A1ec6D1c07D2746A2g07A15a0A1711A1tcaD1u0cD1p32A1na8D1v01D0432D", "0j70A0h02D1i31A2m0aD1266D2fd2A2r40D1cb4A2n04A1j1cD0a58D1qf4A1m64D0y35D0r7aA2la2D1611A0n7cD07a8A01a0A", "1290A2n51D0g06D0p45A2r98D1zb3A27f6A2b18D0hd3A0v1aD054cD0k22A2e71A2l03D1064A07c0A0rd3D0200A1l8cD2o95D", "2850A1339D2m93A1797D2b74A2150D1of1A0f75D2o03D2912A1493D0036D1s7bD16d1D01e7A1g30A1ed0A2dc5A06b1A1ud9D", "12d2A0g52D2l50A0f03D0ma1A2940D0o5aD1h78D1q01A0p31A1g07D1r54D0n15A2c64A0yd4D0t56D2edaD0xf3A0159A158aA", "0972A2q15D086aD0p35A2853D230cD1811A1kf3A1y78D0g50A1f96D1eb1A1696A1dd0A0z41D0u13D00baA04bcD1t2aD1j90A", "1240A1917D1102D1894A0m34D2f25A0l00D1ic1A1dbbD1b19D0ne8A0s82A2c66A0yc5D2eb1D01e3A0012A0wb7D0u7aD1na2A", "2870A0q21D1a36D1o36A0a56A0j04D2a96A1y9aD1la0A04a3D290cD2b98D1s02A14d2A02f9A1v50A1n58D0018D07d4D0rd6A", "0ld2A0935D2jb3A0a5bD1o61A0e03D1q78A2a91A0i09D1wd4D2l07A0637A1s40A1vf2A1003A0211D15dcD0n81D1r0bD1nb7D", "2852A2j0aD1h18D2b5cD2m70A1204D0n03A2o30D0z36A1372D0ue0A2209A1cc0A1pa0A24b4D0r77D1bb4A0s22A02b6D1512D", "09d0A1i29D0m63A2j17D2n13D1780D0nb6A0g1bD2p94D0350A1y05D0k01D1449A0u1aA1vb0A1ta3A1000A1ed2D0s97A2ed8D", "1950A0g46D2f13D1y86A1fc0A1k82D253cD22a0A0a00D1nf2A1478D208aD2q12A0y08D10b4D1sa9A1b05D1pc8A0674A0ra5A", "2q90A2397D1o43D0jb4A1g52A0g30D0806D2199D2510A2270A1q8cD2a35A02d4A1t2aD16d4D1718D14f3A15b0A1c77A1v04D", "0i70A0p73D20a2A2795D1g35D0c52A1c70D0y38D2f0cD0z4aD2ha7D0uf6A2130A06d1A0s32D1x13D1o06A1s10A1qd5A0r37A", "2n40A1i26D13d4A2r42D1g40D04a4A2425A1o9aD0299A0c1cD1c74A0tf6A0r58D2k49A0u64D0770A2c4aD2l03D0g02A1005D", "1i80A124aD2fb6A0q50D2j43D0t47A1w6aA1ad4A0s2cD1807D0i15D1d09D07d6D0kf1A0w07A0u19A0222A1b02D0y02A01a8D", "1243A1105D1827D2h13D0949D1qd6A2260A1l81A072bD0a96D2a4cD26f3A0629A0u82D1na1A1f10A2ic1A2k40D1u67A1sc1D", "1k51A0k45D1394A0g1bD2j70A1p47D0q60D2ic0A16b3D0519A2p01D0000A1489D1j30A0619D1r04D0172D0x13A0r7aA1039A", "1id0A0j6aD1z43D1h81A1k15D1898D2r41D2bb6A0b11A0f45A1t38D00f7A16d2D2ga0A0yd4D0w02D02f1A15c0D079aA2e6aA", "2870A0m08D1755D0j90A0h7aD0be2A1914A1j0aD1w53D2f90D03b4A22b2D0z36A169aA041cD1y7cD1d31D0r57A2d50A1x30A", "0m70A0g55D1i23D18a3A2re5A2pa9D2j71D0833A1s05D24a7D1c55A0z14A0b6bD2620A1x21D0w9aA1bf0A0s6aA104cD0v08D", "1z43A2n0aD0l45D1a70A11c2A0a2cD0qe3A0g21A2j90A0z50D1p67D0102D0f01A2g9aD1404D0208A1xb2D1eb0A03a9A1mc7D", "1i80A0h20D1887D0qd2A0c09D1z22A1a42A086bD1o42D1c65D0m03A04c9D1tbaA14f8A22c3D0s64A0703D1r68A0xf1A1bc5D", "0d81A0b78D0e1aD28d2A2n65D1883D2q45A1331D2g40A0g0cD03f7A0f03D2l10A1ebbD07baA1g17D0wa7A0s25D1pb3A1x64A", "0g40A1i06D2m20A2n62A12a2A0j01A2p89D0k4bD1792D0ff1A1nc9A0xa4D0u5aA1o10D1b86A07d6D1vd1A1548D1s44D2ccbD", "1381A0i37D2m44A0h12D25b1A0t0cD2184D1f0aD2pa1D1c14D1p65A1kf1A0zd0A1g06A1va9D1e60A0ya9A0n7bD1w40D141aA", "2852A0l0aD0a84A1o35A1l75D0t42D2618A2qb2A0h78D2lf5A2ga3D1040A2320D0ub6D0r5cD2pd6A2kd0A1516D1rc1D1s20A", "0qa0A2m77D13d1A2o50D2p87A1ga4D1109D2j31A1724D0j0bD0206D1q82D1v63A0zd9D0169A1p56A1k00A2b8cD0729A2cb9A", "1ib0A1365D1k81D0o7aD0a93D1gd8A0s97D0f63A1s48D1h04D1j11A0331A0yccD0ze5A0wb8D2195A1e8aA2l58A1w31D14e1A", "0m72A0j19D0h94A0c56D2l6bD0t51A0zd5A29b5A0i11A0735D0x07D0u01D1c38A1658A1b2cD0a72D1e90A2ff1A0sbaD1y60D", "1a93A0m07D1k7aD1153A0cc2A0q70A0j01D1c1bD0121A1gb6D0z35A2mf0A0rb2D1s39D2003A0vc0D0wb4D0x19A0y03D1neaA", "2862A0954D0ib0A1i3bD0q16D2j33A2lb1D0e89D2i60D03d3A2c42D0x28D0715A1x94A1p0aD1bf3A0y40A1019A1jd8A2d10D", "1za2A1225D0b80A2fa3D0h22A217aD0i43A0560D2od2A0709D2ec8A0sc9D173cD1n63D0a04A2g78D1be9A1x63A0yc6D06f2A", "2861A0d59D2513D1793A09d0A2j0bD2n11D1h26A27a2D2gc0D2317D1x09A1m85D0sb2A1qc7D2ed5D2db8A1613A0u43A10a0A", "1i80A0b79D0ma2A1z20D0ta7D0950A290aD2a20A21a2D1pd9A0v52D0k08D1s24D10f5A1ja4D0016D0wf0A2ef9A1xd0A1n36A", "12b3A0i23D0c81A1a15D2q81D1oe0A1d59D2220A1g25A1801D0s27D1019D2667D0x39A1u01A1qa8D067bD07a1A1nd8A2d45A", "0jb0A1i08D2j63A0d91A1k15A2832A2b9aD0n56D1j03D1qb4D1ne4A2e5bD0fa0D2982D1vd9A1601A01f0A0xd6D0ubaA1401D", "0i81A0b52D0c46D2j69D1l60A24e8A2914D1k10A1rb8A2184D0x46A1002D1d68A1xb2A07dcD0n2aD164aA2ed2A041cD0u9bD", "0d43A2i49D1j2bD1a43D25c1A2c61A0j01D1ba0A03b7D2b85D0597A0800A1n24D1re6A0s26D1629A1m78A14c1D0121A0r90D", "2534A0q27D1250A211cD0g72A1i40D0d90A1xf0A1v92D1ub0A006aD2l0aD2774D2k99D0307A1sb9A2gc6A1l8cD2dc7D1we7A", "0m83A2q44D1k37D136cD0t50A0c50D1i09D0u17A1u49A2ad6A0n66A1w2bD1db2A1j22D2ld0A04b9A0v21A1m92D15d6D1v01D", "1ze0A1171D0q77D12c3A0e94A1y74A2q04D252aD1o26A1l43A070cD2gbbD1804A1681A0ua3D1wc5D1422A0xb1A1t12D1058D", "0jb4A1o56D0h34D2m90A2g72D2270D2a88D269aD1ed7A0o6cD0074A1552A1u7aA0b30A0z21D1466A0106D1k15A290aD1v59A", "2861A1h27D1k19D0944D2ia4A2nc2A2ge1A1q29A0ud1D1j0cD0o22D0z0aA1m21A1x89A2f96D2b6bD0r80A16c8D0025A1e15D", "0j64A1206D0h03A0l5aD1780A1h2cD0n09D09d0A1vb2D01a8A1xd4D0of0A0424A2g54D0xb2A0u61D1u38A0zb7D0383D15faA", "0c60A1y67D0ga1A0l52D089aD17f1A2o24D21d0A2n30A1x20D0o09D1pe9A1t26D1e19A1v60D209cD2gc9A0712D1685A0u49A", "0i50A2n38D1246D2052D2ra6A0p44D0m5bD1jd2A0ud5D1ee9A1k10D1dc8A2620A2e13D04c3D2d13A0r06D2b06A1694A0zf1A", "11a2A1k83D2oc1A0k59D1a55D18f0A0z53A1l87A2j0bD2m23A0j04A0x67A14b1D0y13D1528D0330A1010D2d31D0106D0r60A", "1i50A0h03D1937D0m4aD1zd1A23b2A1205D2l15A2970A1sb2D04b9A14acD2j21D0279A1rc8D1ed6D2ed4D0635A0n94A15f8A", "19d0A0j76D1af2A1i28D2lb8A1w68A1d94D0k32A1h05D2d96A1mc1D1512D242aD03abD2933D1x05A164aA0y2aA0r20A2b20D", "0d70A0q07D0924D1ib1A0i00D1726A2a1cD1d56A089cD2403A1j98A0k32D0sb1D2lbaD2cd9A1y96D0zf4A0wd1A0329D1632A", "2n30A0c14D2r02D1293A091bD2857D0f16A20d5A0ef0A1a20D2l69D1q76A1s00A1619D0yd5D2ebaA1e4aA10d9D1rc3D0xf9A", "1364A1105D0d43A1f6aD1a80A0m50D2i88D2ab5A1m9aA0h13A0j52D0750A1007D1ca6D0uc2A1509D1ve5A2411D011bD1e30A", "2852A0944D0q06D13c3A0c70A1i30D1o29D1r23A0o9aD2703A17f6A1xe0A1va0A2k5cD1f97D003bD0ya6A2332D07dcD1eaaA", "0g83A0e6aD1i05D1k60A1z63D2m14A0i43A0a21D276cD1sa7A2e08D0bd0A2gc8D1nf3A0w39D03a1D1eb3A0y0aD0sf8A0721A", "2m50A0d18D1134A2j21D190cD1d85A0l43D2220A2g2aD2415A1a75D2k70A140aA1yf5A15e3A2dc9D01b2A16dbD0zd7D0503D", "0l82A2j0aD1z62D1ya0A13f0A0o5cD2a60D0862A0941A0044D0k25A1w23D0id1A1rc7D1sa9A2d20A1d06A0700D1ncaD0s02D", "2880A1k19D0d06D0k41A2n65A1o01D1873D1y3cD0mc2A2d23A1405A0p80D1ca5D2cc9D23e7A05f0A0200A0r8aD1ncbD1038A", "0e55A2i27D0l32A1223D1p59D0p55D1m89A1a7bD08a0A1671A2k05D00daA1k05A1q80D1lb8A0v41D0zc5A2qf4A1xd8D0sd4D", "0c82A1973D0la0A0p66D1164A1h0bD2019D1c45A0ve0A0y68D0417D1u91D21c6A1n25A1xbbD0005D1f00A2500D2e60A0sc2A", "11a3A090bD0g52A1375D1l47D1706A2he2A12c0A0t04D0532D0309D1a60D2659D0s02A2223A2982A0u72D15c9D1n77A16e9A", "0m50A0l47D0919D0b94A1h13A253cD0i35D2ae1A2811D1ta1A1c33D0w06D1md4D2670A2fb5A1nd1D0v39A0ud7A15d9D02f9A", "0m31A0d06D1a11D1i70A2j7aD2774D1tbaA2rc2A0ua8A0k9cD1d08D20e5A2dc5D0403A2k54A1cb2D1be0A1n59D1e1aD07a3A", "2j94A2838D0p32A1954D135bD0fc1A2312D1l80A2050A0nb1D2b05D04e0A0zb7A00caA0t00D2ec6D0v07D2o17A1x76A2l66D", "1153A0i37D0h14D0b10A095aD13c0A2561D23e5A03a9A0n7cD0v31A290bD0y60A10c3D1f86A002aA2ea0A16a5D0739D0u00D", "1i80A1z19D0p62D19c2A1780D2832A1d56D2q14A22b6D0g64D2cc8D0r3cD20f7A1g02D1m00A0660A1na9A006bD2lf1A1540A", "0b13A0l13D0808D2040A29b1A2q86D0gf2A1840D1u06D2hd3A2g0bD2i88D0k9aD0d62A1c37A1592A1n21A0001D149aA2c7cD", "1i70A281bD0g66D2917A1k03D0qb1A11f0A2g17D26d6A2b99D0o10D0z39A0458D1u52A0694A10d4D0wd0D1n32A1v91D0112A", "1i40A2n06D1241D1120A0c44D2fa1A0gc3A0x48D2j0bD2r9cD22b8D01baD1c87A2102A0w00D05e6A1x09A0s04D1nd0A0r60A", "2880A1975D1i28D0j23A1y62D0t0aD24a8A0af3A06d3D23c7A0458A0315D2643A2r8cD0r09A0g50D0zcaD15a4A0s66A1x44D", "2870A0p10D0i68D12d3A0g05D0h7aD2d23A2af2A2703D1s45A187cD15b6A03a4D2o72D2efaA0x03A1vc0A1e28D10a2A0wc0D", "0i61A2p37D294aD1330A2405D1y01A2063D0z82A1aa1A1f98D2c49A080cD1e2aA078aA1ge4A0wc4D1w0aD1q02D2g10D0xc4A", "0i33A093bD0tb7A1h04D2o88D2b12A0q91A2562D0v68A1794D0209D0jf4A0zb0A1vdaA0u1cD0ydaD2dc2A1560A2g31D06b0D", "0g82A0b73D0i0bD11e1A2ma0A1a06D1z50A0850D2l33A0303D0jc1A1m79D0x6aA2309D1s11A2ec1D1405A0731D0639A26b9D", "0e40A1y32D2935D2q64A2o2aD2427A1767D0m40D2rc4A04d0A1ud2D18f1A2682A0qa4A1xc8D0s07D0515A0y8bD0n07A1saaD", "1z90A1a30D0c17D0959D2p34A08d6A0lf1A0a62D2r12A0o04D26c4D0xd1D0302D1n75A0289A2kbcD2i4cD2ea9A1x70A0s00A", "0db0A1d96D2j59D0g70A1ua1D2i31D2o40A1g04D12d2A1k12A2907D1vd4D0o94A2g36A0vf4A1rabD0yb3D2edaD0u59A1xf9A", "0id3A0j79D0q77D0aa1A1i02D1842A0k7cD1k20A2772A1y95D1702A2a00D0038D2edbD1080A0uc3D1re0A1p58A291aD1650A", "0d20A1203D0i11D1z93A2n5aD0803A2f94D1wc8A2hc0A0z77D0h4cD0u43A0008D03c8D26f6A2c27D2265D06e3A1na0A2k70A", "0h50A2554D1oa4A0m83A1f02D2qd1A1s25D2l27D1602A15d6D0d0cD1ud1D0i2aD10f5A1y06A1k50D00b0A07f0A0520A1b88D", "1i51A284bD2j07D2b72A1h22A2hb6A23d6A1903A1n0bD0u99D0873D0zd9D1yf3A0190A2691D1x54D16c3A1w59D0y05D1u2aA", "1ia1A1z3aD1kc3A2521D2n30A284cD20a8D1ge5A2p26D02c5D0k04D0154A1560A1p03A03f2A1c80A0039A10d2D1q0bD1n87D", "0p70A0c35D1h92A1k44A2p0bD2r98D2q01D1j07A2bc1A2f27A0bf3A0x01A0fabD0s31A2kc1D1ra8A2629D0770D0072D1b7aD", "0lb2A1i44D0i57D1a6aD0o8cD1o82D2ld4A1q69A1c61A0541D0r76A1f0bD1v43A07e0A00daA1692A1nf4A0s23D20a0D1u25D", "1z93A2n76D0f44D1ib0A0m0cD1fd6A2570D2l51A2i11D0z2aA1j20A0xb8D0sf0A16dbD1tb3D106aA062aD1ve4A0u04D0274A", "2890A0q28D1150A0956D0d0aD1836A2023D1w23A2dd6A2431D21f4A04c3A2384D0h0cD1090D0282D1u05D0s03A0z08A0yb0A", "0ha2A0j27D2541A2j75D1120A0q74A2nc1A0o3cD1of0A0w00D2a9aD0706D2q04A1v39D0041D22e8A2ka2D16d0D1x61A0y00A", "0c72A0d04D1377D1130A0m3aD0t22D10d6A0g13A23f4A1c0cD1pb4A1ea5D1ua9A1459A1ncaA0o10D1s17D0wbcD1556D0u50A", "0g71A136aD1oc6A0d62D299cD1892A1957D1jd1A2q05D2r00A2531A1l08D2af0A1631D0u94D07a0A2e00D1d17A230bD0x4aA", "1724A1z25D13b3A2i40A081aD2h01D2n91A0n28D1p87D2o70A1007D2268A0r04D02b9D2fe6A151aA1g0cD2db4D0610A0sd2A", "0ed3A1k67D1381A2j15D0930A2g28D2l00D0lb2A1b8cD0s58A2p62A0410A1nd9D0w5aD0yf7A260aD1v12D07d3D0u15A03f2A", "0950A0b08D0d51D0c32A0l2aD1ke1A2071A2pa8D0f90A1bc7A1d15A0ud5D2kf8A1rc0A2e95D052cD15c3D1v32D0rdbD1xb4A", "0c91A2578D1k75D1le2A0j4aD1i03D0t46A1703A0130A1g77A1d60A1eb1A1te8A0223A0x46D1621D2d1bD0y06D1w91D2e09D", "2jb1A1253D0he0A0919D0c56D1o13A1d71D2l58A1pa9A1y36A1r5cD0v03D0373A1c30A1s11D0y95A21abD0052A0z1cD16d1D", "09b0A1i09D2m23A1267D0f05D0ad1A0p90A1j01A2hf4A1l41A012bD0274A0389A1b17D1470D2472D1n6cD10d1D00b3D0s09A", "1i40A0h11D0d36D18b3A2q0aD0e89D2514A0be3A1104D0k9bD1p69A1m02A1b0cD1620A0390A2490D0ud3D2e70A1508D2d64A", "0lb0A0918D1z33A0o84D1951D0856A0e8aD1o12A1dd7A0w71A0793A1ge2A2k76A001cD0rfaA2l04D2i5cD030aD2e53D1402D", "2591A1115D1o96D28b0A1i51A231aD12f0A2nd0A2q02D0b70A264cD0620A0z20D1g24A0w02A0y18D1tb9D0s60D2c38A1n98D", "1a71A2559D0ia2A2933D17d5A2m5bD2o31A0a55D1b50A0202D0sd5D0m10A1if1A1v16D1x19D2c92D2238A0u57D0y90A1wc1A", "0l70A1376D0m01D1hc4A2o31A0a18D181aD17e5A1q94D0x5aA2310A1rb1A1t96A1x38A0726D1b51A0513D190cD2gb9D2ia2D", "0i43A0h28D0e46D1i3cD0g43D1y2aD1g70A1zd0A1901D29a1D0321A0p01A1uc7D1eeaA07c5D1406D2la5A10baA15f0A2685A", "1221A0l03D0c72A0q0aD1377D0k50A1ae1A2108D1k30D1na2A1o00A0u5aA02c2D0na9D04c4A1556D2cd9A1pbbD0095A1r2cD", "1354A2n07D0e2bD0m29D0la0A1973D0j41D24e1A0v15A29c3A1u75A10c7D0705D0xe7A0sd9D0y79A0603A2d55D2e41A2g12D", "28c2A0l33D2q86D1750A0e88D0i33A1120D1o3aD0204D0p02A0q1cD26bbD00e6A0568A1e28D1w1aA1ma2A08f0A2h70A0ud0D", "1i80A2q88D1ae1A0b23D2p4bD08a0A2b67A1808D1210D1l27A0m02A1dc7A0wbaD0x52A2cc3D0v75D1r32A1b48A15d6D16c1D", "0le2A0g6cD2j6aD1291A1127D2565D2m31A1hc0A1k02D2111A2650A0r83D1q50D1v56A0wd7D1pc0D2269A2l09D1t19A0yb8A", "0q62A0h05D2r85A1909D2857D2ia4A0id1A1852D2g7bD2a20A03c9D1m18A1n10D2d90A0wd3D1e44A02f1A2e90D1b38A002bD", "0m40A1208D0l26D28b2A1k95A0a31D2j5cD1802A1s34D1w28A0ta2D1qd0A0rdaA2ia0D03f2A0y7aD2k75A0u60A1nb8D0x02D", "1826A2b08D1206D0k61A2a06A0j04D0931D0t2aD1id1A2h9aD0722A0o8cD26b7D2o93D0wd5D1xf4A0369A1440A1596A02a0A", "0qa4A1z2cD2j27D1350A2505D1j32D1104A094aD0md1A2cb1D0seaA2kb0A1uc5D1vd7D2e0aD1ef7A2g30D1d23A1n75A2689A", "2m73A2n36D1150A1a03D1za1A0892D0o11A01a4D0f2bD1hd4A1451D1uc7D1b48D002aA2e07D0ud5D15e0A0y5aA1s31A07c0A", "1164A0g36D2qb1A1z0cD1y92A2b19D24b1D2c46A10d0A1n28A2124D0832D2g41A0qf1A0yd8D2d6aD03d8A0u0aA1dabD0rd4D", "0g50A2q15D1z30D0m10A1174A0q4cD1737D1852D02b9A1h9aD0kf5A0fb2A2pd6A2db3D10a5D2609D1v4aA04e1A0x92A1433D", "2m91A0i06D0m73A1139D0k91D0840A0o2cD1l14A0je1A1pc4D04c4A0331D1x38A0723D0wc0A1d64D01a9A1r9bD0x60A1v60D", "0g50A2m21D2q49D1h45D0j17D2f17A2l23A1db7A270bD0505D0w13D0y80A0u89A2cbaD20d6A0793A1m09D007bD1n73A1x85A", "0g82A0l33D0p25D2r8bD0b33A19b0A1l09D0ke6A0c60A00c9A2g2bD1490D1040D1qd1A1ua9A0za6D1nd4D01f2A1x17A0sd7D", "1i81A0q0bD0e52D0k25A2m57D2ld4A2ba6A1j64D2n04A0x29D2205D1450A26c5D0421D1056A2ff1A0533A2k69A1650D0saaD", "0c91A2514D0p88D2j44A1o10A0m41D1a64A2k39D1hc0A07e8A1xc4D1b8aD1p1bD03b6D1e19A0v00D1l50A1n12D15baA1470A", "2560A0l38D0mc0A0q13D0i82A0c40A0f8bD1y86D2r11A2980D1jb4D1tbaA14b2D063aD1qf2A075aA0s20D0z3aA040cD000aA", "0l92A0m23D0h35D2473A2a3cD0v52A1l5aD2fb5A1eb1A0sb9D0gd3A0wd5D1g20A2n07D0200D1b39A1sbcD0ud8D2d16A0nf7A", "0ma3A0b77D1z2bD1kd0A0l14D1f12A2c76A0hf0A2d31A2780A1n56D1h56A1wa9D2651D0t37A1r63A1e06D1b80D1sc5D15b2D", "1353A0j54D1107D2a76A0ed0A0cb2A1733A1d99D2m7bD2g03D2rf5A0125D0y16A10d0D1bf0A0501A0t62D0u90A1x70D1596D", "0l70A0i65D2je3A0m22D2800D0o8bD1859D1a20A1967D0e00A1627D2444A0s97A0x59A0424D022aD002aA1t2cD1n90A0yc3A", "2871A1971D11e0A0d09D1a37D0fa3D2m0bD1h65D0434A23b7A1y03A2ed8D1x34D009cD06baD1gf8A0r90A1r94A0w42A0y39A", "1ad4A0g47D0b70A1z01D0d03D0jb3A2947A243cD0a96A10d6D1105D0mf1A1r19D0y27A1u7aA0310A2d4aD14d1D1td0A1sa0D", "1i60A1k42D1hb2A2520D1b67D1487A004bD2q45A1ca8D1r94A0896D1l08D2026A0220A0103D0ub3D2l00A0se8A15e4A2c69D", "2q64A1146D1g46A0i44D0q18D29c1A2327A010bD1la2D0n80A2k50D15e1A2fb6A2lb9D226bD0u9aA08e6A1n52A1s22D1edbD", "0qa0A0j31D0k77D0ed4A1h9aD1ga4D0ve1A1z30A0823D0439D0o25D16c2D1d07D1v59A0a16A0ff5A1e5bD1n9aA02b9A0073A", "0cb2A0m62D0p77D1i24D0d4aD1k31A1690A2417D1pf2A1sd1A1q49A1l1cD2d99A0f60D0w64A0s7cD1b17A1t09D1068A0r31D", "0l60A0p26D1z6aD28f1A0j01D2i36A12c3A2o83A2453D2g00A0y1aD1b9cD0624A2758D2e7aA0xb4D1m40A0r19A0524D1xd2D", "2j84A2b77D1h59D1z50A2i02D1w35D2o11A0rb5A265cD1u35A1i40D0xc0A2ca0A1631A1t70A1j54D2db9A0ybbD2kb5D2gc2D", "0gb2A2q6aD2ia3D0be0A2b96A2574A1a04D2m50A2o10D1j04A0wd1D2c22A2dd9A0u77D0738D1wdcD1vfaA1l3cD2k96D1436A", "0ca2A0i4aD0q34D0o80A2q61A27a2D0ee0A1k07D2f15A1509D1ec6D2c49A0rb0A1u61D0498D0y6aA1h02D059cD0000A1x42A", "0id0A0g48D2354A0o15D0na6D0t77A1a4bD2k72A2822A2093D1sc1D0sa6A1jb2A0w1aD1x03D0ybaA1091A1l00A0722D0008D", "1184A0h1aD0o2cD1a74D0bf2A1hb0A0t76D2r70D2m13A1nd3A1s06D1i48D1x6aA0yc8A1ubaD1wbaA1l33A2c35D1edaA2482D", "0l60A0i55D0h08D23b1A0t84A2b23D08e5A0c41D0nabD2936A0ra9A2c93D2ed0A0j14A2lb8D1t80A005aD1587D1x7aA214cD", "0c82A1i24D2j0bD2544A12c0A0q18D2b20A20a1D1k20D2312D0086D1w64A1v16A1x09A0ua9D2ec8D1me6A07e1A2gb9A27acD", "0b13A0g06D1952A0d48D2852D1fc0A0f90D1h5aD2fa0A2c34A15c6D1670A2eaaA1u54D071aD22e4A0u6aA0188A1dacD0s03D", "0c41A201aD2303D1y16A0l21D1q91A1ic0A2h89D1l64D0p06D0766A1s48D1rb6D1pc3D0060A15e6A2ga7A2lbbD1ge0A2k01A", "1ab0A0i33D2i73A0l92A2h6cD1sb8D0nb5D2453A0c0aD1260D0x0aA2933A2kf3A2o07D2ed8A0y14D1c0cD1535D1td4A0w16A", "1i90A2803D2a50A1y75D20b5A2p5bD1g15D0v22A2270A1t6aA1n79D1790D1vc0A2d67D01e0A2lb7D0s35A0u71D0601A10b9D", "1ya6A0d56D0j6bD0b63A1o90A1708D1036A1h92D07e0A2q05A1899D0280D2p84D230cD0334D150aD0w86A2d31A1le8A01f2A", "0d83A0j2aD1za1A2p3cD0f92D13e1A2ea4D02c2A0i22A1qc8D1w86D1b24D1d06D1f02D0658A0s65D2200A1540A16c7A1r60A", "1k43A0b47D21b7A2i14D1139D0g10A1607D0l01D2ba0A1p75D1gbcD1n75A0p73D12e0A0vc0A15faA0379A2d99A0ubaD0zc5D", "0q53A0c3aD2q18D1oc5A1ca5D0ne5A2l25A1a80A1162D2703D0910D1s99A0x3aA1j15D2e60A016cD220cD1487D0s01A1e33A", "0i63A0k1bD0d45D0mb1A0980A1340A2911D2h26A2o81D1c11A1kd5A24b7D1vf5A1h9cD1004D22a9D0x4aA14a3D1n19D07d0A", "0m63A0956D0g08D25b4A0a13D1ad3A1k1aD2r92A2o10A1h2cD2632A27f5A0v00D0s26A0382D14c3D009bD0u07A1080A1p60D", "2891A0l49D0i61D2he6A2q55D0d52A0f06D0nb3A1c73D0j14A2m30A2l0cD03e0A1e20D05d7D073aA1075A0zd3D1uc0A0r5bD", "1k81A0948D0q16D0ad6A1173D0ib1A0v68A26acD2r14A2m11D1o2bD2pf1A1010A2k43A0r09D1r34D2ld0A0148A14b6D0u9aD", "2892A1172D2528D0h24A1h9bD0c41A2ic7A1g72A1o94D0te7A0s21D1506D2q01A2767A1xb4A075cD1v20A2cc8D1s0cD0r24D", "1ia1A1z3aD0m45D2jd1A1143A1o8cD0c11D1920A1l06D1474A1x04D1050A0rd7D1e02A1t93D0jf2A0768A2d88D0008D0x70A", "25a3A0907D1k31A0h31D0c1bD2fa9D0216A21e7A0861A2984A1xdbD1u09D1o93D06c7D2p23D1ed2A154aA2e57A2rf0A0s25D", "0e95A1175D09e0A2p6aD1328D0p52A0d0cD0v77A0j22D1fc2A0b60D2d22A15daD0319A2g0aD0404D1801A0s3aA0rbaA0nbcD", "09b1A1o6bD1h51D0h36D1268D2j30A0ld0A1kf5A1f74D0n23D0084A1j00D0s9aA2cc0D0305D1p07D0w80A1n51A1c14A1t55A", "0g83A1z63D1oa3A21e0A0h0cD1d48D1y91D1954A013aD2a8bD1r60A0ydaA2d36D1434D0f31A17c3A2g05D0b10A0sc7D16baA", "0m51A0q02D1z14D1ia1A0d37D0ec0A1n5aD26c2D1514A27f1A0z79A1va9D0a8cD1d81A0236A1m18D1u00A1le8A10c0D0300D", "0962A2565D0q90A1793D0b0bD2lf0A0x09A2f67D1a23A1y03D2kd0A1sc1D0343A1q59D1d01A1v70D1hd5A1w31A0r21D0zc8D", "09a2A1253D1z69D0p85D1k50A0cc0A0k80D0q7cD2d71A1o16D2q20A0r10D1p02D0zf5A1n02A0u88A0068A1e4aD165aA042cD", "0lc1A0m52D1355D0864A2q8aD1fe6A2i98D1c39D2da0A1934A0z70A1v27D0v0bD2n04A0650A1s98A2o82A1g04D1x3cD1ndcD", "1270A0h17D0c51D2q51A1a75D2md4A0k8cD2f25A22baD1lb7D0zd0A05f0A1g09D1491A0673D0r34D1eb3A0795A0249A1579D", "1i71A2j3cD0e95A0b6aD1201D0ie2A2n13D23c5A1y23A22b2D1e26D15d0A1x3aA1ba0D1n57D0000A0s07D2004A1m1bD0250A", "09c1A0g31D1961A0e09D0q15D2b93A2pabD0c07D2k79A1ke4A120cD01c9D1r40A1w13A16a0A0t13D07b3D0u33A0047A1cb6D", "09c1A1i1aD0i63A2i54D2b5cD1221A1c06D0r13D22a1A2572D1oe0A143aA0za8D1q84A1n11D0048A1g08D26b5D1570A0s1aA", "1ze3A2569D0l90A0a60D0i04D0j31A0e8cD0b04A1852D210bD1d77A1v2aA0zb7A0sd5D01c9A1m57D0211A1qc3D14d7D1b52A", "1i41A0l29D0a95A181cD1f03D1102A1a75D2rb1A1q74A2c22A0od2A0df0A2h07D1u93D1s91D2d90A158bD2e31D0zd0D1n68A", "2560A0b42D0c34D1384A0e5bD0i10D2038D03a8A07c0A0sc4A27a8D1h06D2812A1vf6A0w0aD2k1cD2da6D26e8A0y34A1wd6A", "1i90A0p42D1z0bD2m13A0l46D12d2A1f09D2060D0n04D1894D1b60A1s89D1qb6A1jf0A2gcaD0sfaA1u33A0r65A1v07D1649A", "0g50A0m06D0a94A0q6aD18e5A1241D1d12A1b28D04c5D1z32A21b7A2c74D1m9cD1490A0zf3A1006A2279A1l0bD055cD1qb8D", "1273A1955D0q94A1a53A0lb0A1f90D2307D0c00A2af0A0004D1hd5A2d82D0ud6D1v00D2edaD1e20A0637A017bD1x22D14d0A", "1i91A0904D0h30A0j37D1899D0k32D0f03A2af3A0b3cD0269A1xb7A0r30D03d9A1y0aD1bc3D2gd0A0y4aA0119A0uc0D0s91D", "12a3A090aD0i1cD2n23A1793D0h02A0g51A2l31D0fe2A1h97D1m48D0rc2A0wc6A0z30A1l46D2eabD2g90A1r71A0k80D1n07D", "0ga3A0j6aD1i44D21e1A2564A2hc6A0n26D0f28D2b2cD0b71D2dc1A0y84A0s70A0o10D1q10A0u3aA0r42A0002D1mc6D1j0aD"];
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
.zone{border-color:#F0C4BF;margin-bottom:40px}
.zone h2{color:var(--bad)}
.btn.red{background:var(--bad)}
.btn.red:hover{background:#9E241B}
.rs label{display:block;font-weight:700;font-size:14px;margin:14px 0 6px}
.rs .field{width:100%}
.msg.fine{background:var(--ok-bg);color:var(--ok)}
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

    <div class="card zone">
      <h2>Start afresh</h2>
      <p class="muted small">Deletes every distributor record, every game, the history and the leaderboards, for example after testing and before the real event. This cannot be undone. Download the lists first if you want to keep a copy.</p>
      <button class="btn red" id="b-reset" type="button">Delete all data</button>
      <div class="msg fine" id="m-reset" hidden role="status"></div>
    </div>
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

// Start afresh: a second, deliberate step (the word DELETE plus the admin password) before anything is removed
$('b-reset').onclick = function(){
  $('m-reset').hidden = true;
  api('overview').then(function(o){
    var games = o.total.crossword.started + o.total.wordsearch.started;
    $('detail').innerHTML = '<div class="rs"><h2>Delete all data and start afresh?</h2>' +
      '<p>This will permanently delete <b>' + o.all.registered + ' distributor ' + (o.all.registered === 1 ? 'record' : 'records') + '</b> and <b>' + games + (games === 1 ? ' game' : ' games') + '</b>, including history, best scores, leaderboards and reward ticks. It cannot be undone.</p>' +
      '<label for="a-rs-word">Type DELETE to confirm</label><input class="field" id="a-rs-word" autocomplete="off" autocapitalize="characters">' +
      '<label for="a-rs-pw">Admin password</label><input class="field" id="a-rs-pw" type="password" autocomplete="current-password">' +
      '<button class="btn red" id="a-rs-go" type="button" style="margin-top:16px;width:100%">Delete everything</button>' +
      '<div class="msg" id="a-rs-msg" hidden role="alert"></div></div>';
    $('modal').hidden = false;
    document.getElementById('a-rs-word').focus();
  }).catch(function(){});
};
$('detail').addEventListener('click', function(ev){
  if(!ev.target.closest('#a-rs-go')) return;
  var btn = document.getElementById('a-rs-go'), m = document.getElementById('a-rs-msg');
  btn.disabled = true; m.hidden = true;
  api('reset', {method:'POST', body:JSON.stringify({confirm:document.getElementById('a-rs-word').value, password:document.getElementById('a-rs-pw').value})}).then(function(res){
    btn.disabled = false;
    if(!res.ok){ m.hidden = false; m.textContent = res.message || 'Could not delete. Nothing was changed.'; return; }
    $('modal').hidden = true;
    $('m-reset').hidden = false;
    $('m-reset').textContent = 'Done. Deleted ' + res.distributors + ' distributor ' + (res.distributors === 1 ? 'record' : 'records') + ' and ' + res.games + (res.games === 1 ? ' game' : ' games') + '. FinPlay is starting afresh.';
    page = 1; refresh();
  }).catch(function(){ btn.disabled = false; m.hidden = false; m.textContent = 'No connection. Nothing was changed.'; });
});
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
  if (action === "reset" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    if (String(body.confirm || "").trim() !== "DELETE") return fail("CONFIRM", "Type the word DELETE in capital letters to confirm.");
    const pwOk = await hmac(env, "pw." + String(body.password || "")) === await hmac(env, "pw." + env.ADMIN_PASSWORD);
    if (!pwOk) {
      await new Promise((r) => setTimeout(r, 600));
      return fail("PASSWORD", "Wrong admin password. Nothing was deleted.", 403);
    }
    const [games, people] = await DB.batch([
      DB.prepare("SELECT COUNT(*) AS n FROM attempts"),
      DB.prepare("SELECT COUNT(*) AS n FROM distributors")
    ]);
    await DB.batch([DB.prepare("DELETE FROM attempts"), DB.prepare("DELETE FROM distributors")]);
    try {
      await DB.prepare("DELETE FROM sqlite_sequence WHERE name = 'attempts'").run();
    } catch (e) {
    }
    return json({ ok: true, games: games.results[0].n, distributors: people.results[0].n });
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
