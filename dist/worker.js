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
var POOL = ["0992A112aD0i23D2r65A0a20A1kb0A1o08D0b70D1l11D179cD2cb5D1v43A1hf6A1c70A1td0A0r06D1scaD1xd7D01f0A2kd9A", "2ac1A2q77D0qa4A2r92D0886A2m09D1a13A1745A1x04D1v84D2p7bD26c4D1n36D23e7A1t68A1pc9D07f0A2g91A0571D0ye2A", "0j73A0m09D2036D2q15A1363D0od0A1h3bD2ga6D0154A1vb1D2rb6A1e97A0facD0bf4A1j48A07d9D0s34A0081A0x15D1g41D", "28a1A0j27D0g60A1k20D2oa3D2a26A1l89D1709D1q30A0l01A0b6bD1ee2A22c0A0x62D1d44D0ua5D0te7A142bD15c5A2g46A", "09a1A0g11D2a99D1oe5A0f6bD0a41A1364A0896D2i20A1g2aD1mc8A1x29A2g44D0va3D0113D0767D0x05D1805A10d2A2e49A", "1ia1A0c11D1230A0g5bD2n18D0ie3A2504D1c86D1x17A2d36D1404A21c4A1093D0u5aA0r10A1r2cD0y56A0x70A0wa9D0sd3D", "0q34A0o24D2n2aD0t62A0f80A232cD0v87A0880D2607D0362D1606A22e0A1cb2D1q78D1sa5A0w42A0jc2A04caD14f9A2i96D", "0l91A2j19D0q75D25c2A2m62D1c38A0e55A0147D0af4A0m11A0635D0203D2g0cD1b60A0r41D1v60D2k79A2ebaD1e75A0ub0A", "0ea2A2854D1a66D1fd6A2q7bD1z18D2c52A2e48A0i20A0x42D0y06D0g20D1p03D1x3aD0100A2382D1nd2A1t3aA2l88A0r05A", "2jb4A1i08D2184D2o24A2790A1z5cD0v14D0qd0A1962A0t52D0506D0k44A1t6aD1v12A0ud5D2pf5A22c1D0470D2cf0A1050A", "2890A1954D0e2aD12b3A0l01D2q21A0268D1id1A2950A1vd9D0k00A2d18D2ec1D0w74A0yd5D1b8cD2ff2A0068A1046A0zb6D", "09e1A1a74D0lc1A2qa3A1z70A0f23D2m20D0x67D0332A1u55D2509D0804A2147A0s89A1s29A1n06D2e2bD2d6bD04b2D0r90A", "0i70A0h55D0b41D2qd4A1309D1f46A2493A2kbbD1g3bD0920A21b3A1r50A0ud8D1073D1b03D0700D0p05A0tf5A060cD1469A", "1k45A1248D1i60A0b03D0p22A2a61D1y96A2fb4A1f01A1ad2A1s1cD1nd6D018bD1df3A1c20D1507D10b0A0794D004bD1m90A", "1i60A2046D1248D2lc5A0g83A1d2aD0m14D2n02D1130D1pc6D088bD2114A2ce4A1x01A2ke9A1506D00a2A14a2D01a8A2239A", "1a94A0j18D2870A1y9cD0o75D2157A0e70D2a9aD1qc2A0ub5A1ff4A2fa2D1210A0n00D1b12D1542A1x4bD0116D2935A0re0A", "0da1A2j4aD2583A0i31D1gc8A0ta3D27e1A1h65A0u30A1md5D0o46A0nacD1e2bD2n24A2d74D14c9D0761A1n08D1q05A1x14D", "0b72A0i65D0q03D0ke0A0a79D2r01A0927D0241A0sd1D0h20A2ga9A2e9cD01c3D1457A07c9A0639D0z39A2dcbD00b5A1c1bD", "1i40A0g27D0b39D1z41D08b6A23c0A0d6cD0k94D2jf1A0e03D1j45D2g10D0703A1xb8D0ua3A1eeaA1q1bD1480A0x25A0196A", "0d71A0e0aD1954D1hb1A1i12D0q20A1892A2b08D2ld3A1x14D2ed6D2r00D2d66D1m1aA1n4aA1u3cD1df6A0yd9D2k45A1wd9A", "1z90A1919D1o94D0bc4A0a25A2j60D0q66D2dccD1d58A2o72D2k78A0605D1jaaD151bD00b2A1n27D1x74A0z05A07f2A0ue8A", "1190A1i14D0g07D1l41A2bb2A0c11A0nb6D0le1A2gb9D2356A0xd2D1081D1b0aD153aA1rcbD0y72A2l5aD1676A2e8aA1m02D", "2581A0h07D0l59D1330A2bd5A2r01D0pb5A1715A297bD1c0bD18f3A1o35D1681D2313D2i83D02c0A103aA00c0D1xe0A0x79A", "0h81A0i35D1g43D2k60A2q55A145bD0za3A2529D0a07D0331D0j04A0lc1A1k81D0o9bD2cc6D2bf3A1te0A1n0cD1vfaA0229A", "0da3A2m7aD2nd4A0b27D0m50A2r05D2a04A0i20D2efaA2382A1442D1t79A2gc6D0of0A2927A0334A0r0cD2kc8D102bD0wd2D", "0ia1A1z68D1ac3A1y63D2m46D2a41A0ef2A0l0aD0t02D1820A0y02A1m72A0u06D0w59A2k19A14d2D0400D0x81D22cbD1b39A", "2ja2A279aD2572D0p70A2n20D17f2A1k15D1z53A2124A0209D1o3cD1cc0A2407A1vc8A1r4aD2kc6D1u97D1ee0A1s30A2g94D", "2842A0908D0i80A0b0cD1262D18a0A230aD2fc2A2bf1A1o02A0wa0D2d74D2o23A1603D1406D0x60D0sa8A0taaD1nd9A1vfaA", "0c80A1i00D0954D13d3A0o29D0i22D11f1A2n46D1d68A2922A0t4cD1e39A1md1D0752A02a6A1q04D0zdbD2e17D0s00A1n30A", "2je0A0954D0o88D0gb0A2f54A0j16D1z13A2i60D0v98A2r62D0a0bD0003D2d36A1pd8A1q20A1c01D1m4aA0s19D156aA07daD", "1a90A0d14D2192D2l24A2o57D1r66A0x44A2jc2A178aD0707D2kc8D1v89A0605A1ge2A2460D0t39D2n1bD1032A0n70A1552D", "0982A0m59D1377D0n65D0ke1A2522D1z2cD2m22A1g56A0yd1D2h04D1m04A1ud4D0z70A1xe9A2251A2ea1A1e18D10a7A0670D", "12c2A1z46D0i63D2n54A0k78D1kf0A1o1aD0d60D1l37A2dcaD2ca8A0weaA2e34D0v19A1e0cD1s32A0f75A0015D0y14A1xdcD", "1151A1z48D1924D0na8A0tc6A0k73A2c76D1g51D2k8cD2dcaD2i31A1494A2rf5A0y12D0s10A2206D0b04A0p0bD1c28A1v00D", "0lc1A2846D1144A0i62D1z1aD0q04D1910A0t00D2ae4A0ucaD1ha6A0w89A2b0cD1n70A0ra4D1t07D1rf0A1490A1690D2e40A", "0h94A2j34D0e39D27b3A0970A2q06D0b20D1c15A0j7cD1039A2659A1kf5A2gc9A2n02D0752A1bb3D1qe1A15d7D1e08D0y3bD", "0cc2A0p87D1785D092bD0i23A0856A1f03D0be0A2503A22b0D2aa2A26c3D0783D2441A0341D1699A2e59D1w25D1u70A0v10A", "0mb3A0o6cD1266D0ad0A1i38D2136A2iaaD1z51D2cf9A1e57A2a60A0q04D1x19D2b12A1m1bD1bf3A0w8aA0v90A2k12D1493D", "1ia1A284cD1z41D1350A2r71A1o93D1fd3A2004D0m3aD0d01A2lf0A1tc7D2o23A1ncaA1496D0uc5D0r98D22c0A15d9D0yf8A", "0cb2A0p66D1172D1f82A209aD0i63A01e2A0s45D0j40A10daA2q30D250bD2lb8D1904A0x59D0623D1n26D1t26A2e4aA1490A", "2882A0i52D0mc0A0d08D1303A2a6cD1i34D2o50A1s7aD04e4A150aD1v33A0746A0321D26b9D0xa4A2ca0D2k66A162aA1006D", "0p14A0m1aD2p06D1i81A086cD0nc8A1j42D1ka3A2485D1e44A00caD2ba3D0w59A2re6A1x62A1mf3A2cd0A02a0D1n67D0y88D", "0g83A1i45D0l1aD0p60A1142A2m0cD13f3A1d78D0640D04d4A23a1A1p17D1a20A0004D1404A2d91D0rc0A0w01D0y3aA0udaD", "11a4A0l27D0m70A0902D256cD2g27A0j52A2n8aD2930D2a01A0kc1A0wc5D1055D1n35A0309D1v09A15e8A1s05D21e0A00d8D", "0e43A2135D0g13D08a2A1p49D2913A1v08D1e28A1u08A2ia8D1he5A117bD0320A00c5D1gc1A1c11D0v77D0699A0w73A15a2D", "0d40A1103D1y20D1362A1f13A0p65D09b2A1d98D1s9aD0j6cD2792D0217D1485A1569D0s05D0w01A0ra0A00eaA1uc0A1ve0A", "0l60A1264D1ab4A1z08D0ef1A1c23D2g23A2dacD0u06A2i21D0k0aD2q84A0337A07b6D2kd1A1xb8D2baaD15e9A02a2D140aA", "1281A0p14D2r57D0l4aD1id0A2j32D1y24A2b90D0vc5D1pf4A1mb9A1r59A1008D04a5A1t40A0f5cD1606D1562A1g05A1j20D", "1i10A0c18D0b06D1h80A1c55A1g02D0m62D24c2A0314D16c4D00f0A0h30D1d0aD2qa5A0faaD2ee9A1062A158bD01a0A0yd0A", "0cd0A2858D2q74D0a53A1870A2791D1994A2n3bD1c19D0k24A0t20D15a0A1t14D1jb6A1030A0412D0x7aA0107D1s05A1x55D", "12a3A1i25D089bD1z71A0f22D2i38D0gc0A1j47A0a90D0wc2D10eaA0t1bD1r20A1550A2r16A1n01D1x01A1qc7D0u03D26f6A", "0ia3A2a9bD1i19D13f4A1r94D2f76A0d41A0212D1o41D1421A1jc0A1a14A2i1cD2lb2D1b43D1x05D0063A0j76D1080A1sd5A", "0d83A0h07D1164A2q85D2n4aD18c0A2b8cD1lb2D25f4A1j33A04c9D0r07A0wc0D23a3A1427A0a0cD0v23D1u21A0i01D26d7A", "0da0A1162D1224D0h21A0a06D0i03A2ba9D2nd0A2358D1tc6D0t77A0j5bD0r21D010bD2e40A0654A1672A0z80D1m60A1ve8A", "0g42A0l0aD1808D1o85A12a1A0m62D2be0A2l77D0424D2271A0n06D2603A0121A0x08A1w2aA0sc0A0ua5D2da9D1u0cD0701D", "0981A2j0bD0h11D1223A1i40A2q76D0ne2A2p74D1h68D1pa8A1mabD0z08D0fa2D1t61A0y04D2d02A0129D07b0A1xb4A15d0A", "1i70A0c19D2j41D0ja4A0d66D28e0A1k03D2a10A0a40A1d9bD14d2D0s49A0319A0r3bD01c8D0wcaA1mb1A0x0cD0490A1t05D", "0l21A0g03D2541A0b03A1a46D0dc0A2q75A0f92A2n6cD2o01D1bc2D10e1A03a9A0ya1D1xc8D152bD1sc5D2e68D1udaA1nf5A", "2j31A0g26D0m21D2nb4A2oa8D0ne6A0d60A276bD0z90A0164D1b04D1701A0r19D1gb4D2d33D0329A2e7aA1tf3A0x86A1u1cD", "09b2A1369D2m7cD0m80A2pa5D2040D2re1A2q40A2114D2g67A0612A1473D2l87D1b26D1l2aD0w26A1nd8A0y07D2707A0z49A", "2j72A0g22D0a52A0q4aD27b0A1q24D1k78D1jc7A0k70D2e74D1ae4A0431A2908D2h03A07a5D14d4D1t76D2c18A1s36A0u5aA", "09b1A0l3bD1151D2966A1f08D2r93D2qe3A2h87A0fa6D2p17A1b46A0t70A0s26D00d8D0o20A0n13D0z42A1u01D07f1A1e05D", "0i92A1a16D1i49D0k70A1y14A0820D0tb4A28d1A0f45A159bD22c2D2cf1A0130A1l12D18f6A1ub4D1g68A1e5cD140aD0s54D", "2n91A1888D19d4A0g52D2472A1qacD0388A0b09D0i33A0q12A0e0cD1rcaD07e0A0265D29a0D0n04D04b6D0y60A00b4A1s57A", "0g41A1227D1k19D1f21A0a91A1c94D01a7A1h66A0i61D1r70A250cD1b43D0yc3A08f1A1paaD1eb0A1mdaA2ebcD0503D15d6D", "1232A0t02D0p12A0o0bD2563A1p6aD2086A1617D2m63D0n90A2jb0A2ia5D1z30D01e3A27a8D0s00A26e8A0wdaD0258D1m0aA", "0l31A0d13D1i25D0b82A137aD0a01D18c0A2oa7A2i08D1s08A1v8cD1cc8A1790D1w65A15eaA2rf0A222aD1n88D0751A2gc8D", "0c70A2j26D0g50D1222A0n79D1h41A0k74D1qd2A1sb9A1j9cD2g1aD0708D0p02A2ka3A0z62D1rd9A01c2D0y24D1nf2A0s4aA", "09e0A1964D0c91A1a18D1hc1A2j1aD0b40A0t05D2r00A1y42D1820A1t5aA0z60A15daD14faA1n23D2g76D2c99D0r7aA06dcD", "0g81A2811D1i43D0m20A2n75D137aD20b3A1253A1pd9A2b4cD02d0A2607D0106A0r77D1mbaA14d0D0z14D10b7D1na1A23f7A", "0lc1A1a74D1y72A2a32D0i08D2990A1ge3A2f15A2l70D186bD0142A2624D2cc6D2pa9D1ne9A2gc1D1t57A0r6aA1c2cD15f0A", "0970A2j58D2510D0ia2A1a03D2r33A1fc5A1u15D0v56D0315A0f9aD264aD2la3D22a6D1n5aA203cD2ge9A1v52A0xc1A0z01A", "1i40A1107D0841D0m3aD25a0A1c14A0295D1263D1pa7D1zf3A26d0A1563A1e23D0x79A0370A0v35D1md7A2e86A00dcD1nd1D", "2m60A0h46D1k13D0881A09c1A1o08D1i1aD0n31A1606A2dc1D18f1A07b3D0r99A2k01D1ga4A0479A1u5aA01c9D2e84D241cD", "1273A0c54D1hb1A0p06D2q20A0h4cD2id0A2851D2m3aD2106A0v68D0fa7D2gf6A0s00D0602D14d7A2238A1p93A0raaA1x04D", "1z73A1a13D0g30A193bD2m01D0851A0b75D09f0A2f39D18d2A1t00A1o90D1lb8A2ka4A00a0A1x15D0nbcD0w9aA1b08D1ud2D", "0dd1A0g45D283aD2r60A1y85A0e82D1100D2036A1h03D2bf2A0308D2ab2A1n03A1016D0w32A2ca9A0r07A1td9D0778D1p0bD", "1ib0A2839D1z46D0i21D2q75A0c0cD0ed2A0j33D15d5D1r43A1kf3A2k80A1b15D2e24A2c37A0u20A04bbD100aA1x00D0nb0D", "0g90A2855D1153A1a0bD0ob0A2a98D0t83D2927A1y05A2kb8A1g14D1c21A1qb0D2bf7A1u57D15abD2g21D0f49D0yd3A1ne0A", "0c82A1a35D0b78D18d5A1fa0A2j0bD2m40D22caD0358A2432A1r38A2d52D0xd5D0ye3A2ga2D1h09D1x09A1w16D0r15A2ca8A", "0qa2A0j55D0i49D1z52A083bD0f70A2289A2573D2ef2A1w37D2a70D2397D1477A0534D0u32D003aA1s0cD0219A1x30A01c9A", "0jc4A0h44D0p82A0tabD1163A23a7D0f1aD2r24A1de4A2fa0A1a70D0589D1n28D164aA0704D0y46A00e0A241cD2o01A0e82D", "1id1A0j7aD0ef4A2551D0q80A1103D2m13A0167D2rb1A2i06D0m4cD1f09D0y48A2732A10aaA2g0bD1m01A1p50A0030D1x65D", "0q71A2j76D2534D1z93A2m34A2f07D1lf2A2g2cD0306A0bd2A087cD2b59D1nd8D0u15D2o21D1420A1e2aD1cb0A1569A2lf8A", "1ib1A2824D0c5aD0e80A0l12D0i21A2p46D04d9A1z2cD1c08D0780D2l06A1098D05f9A2cb7D06d5A0r40A0y78A1r0aD1n60A", "0970A1i44D2527D0dd3A0j2aD1z60D2n21A1hf0A1d02D0053A1rcaD1xaaA01a2A185cD1u15D2dc8D105aA0sc0A0200A1w08D", "1oc6A0e88D17a6A2084A0s64D2162A02caD1ee6A0a62D254bD2cb0A1c48A0080A0k80D2l19D2811A1l02D1t17D1x45D0r40A", "1292A088aD0q23D19d3A1z57D1r41A2b56A2720A11b4A0yd5D01f3A0u76A0r10D1w05D2f1aD1x38D0403A1vacD2l17A07d3D", "0g50A1i12D0909D1z30D0806A0c56D0h94A1oe1A2d9cD2i0cD1sc6A0v78A1v11A0yb4A0728A14d1D1530A2k34D1xc9D0sd4D", "0l72A1z03D1a25D0o00A2j7bD25f3A2967D0ed4A2k4aD1v51A0s31D2a1cD1d35A0w28D00b9A1599D1r19A1o91A0v81D14b1A", "1291A0l51D1k6aD1y75A0815D02b7A1hd6A0m43D0ud7D1714A0f09D2hf4A0743A0r07D2448A0k8cD1e4cD21c0A0460A1657D", "0i30A0927D0ha0A1h65D0e61A0fa3D27f1A2387A0t09D0k5bD2l10D1007A0a61D0v05D0r22D0z13A1qb9A0u29A1vd6D1ed2A", "1i61A0i49D0d57D1ad3A0894A0e04D2b52D092cD0t03A0a20A0u21D0z3aA1v08D2cb5D02c3D0600D15c1A03f0A1n44A1w81A", "2861A0l19D1736A0i31D1z93A0886D0e07D0kd6A0f93D2i40A1g04A0xdaD268cD2cf9A1se1A2e3cD0y24D0422A071bD1e80A", "0l22A0i17D0992A137bD0j72D1he1A1z59D2fb0A1q0cD1r13D1m19D2r50D2g79A2c45A1v74D0u41A0yc7A0r05D1559A0374A", "28c1A0k99D0894A0j16D1710A2700D2j34A1j54D1808D0he1A1u08A0vb3D0s3cD1y02D0n5aD1d80A15f9A0y79A06a1D0261A", "1i91A095cD2834D0q43A2h62D2q08D11f4A1804A2cb4A0z3aD05b0A1l7aD0sd8D1676D1067A2bd4A1g25A15d5D06b0D07d0A", "09d2A0l5cD2566D12b1A1k60A2q02D2r59D0g00A1h41A1420A1j93A2k60D1v06D1ed4D1n45D0o25A2pf0A2edaD29a2D0778A", "28a1A2q65D0k98D0a80A0b6bD1z63D1762A2912D0f41A2g36D0y20A1000D2hf5A0t28D0s6aA0x28A1gc1A0wc7A1c2aD1p60D", "1id1A0i42D1z40A2414D2l47D02b1A0c5aD2723A2j10D094cD2ff5A0s66A0zb6D0n90A0yd8D1u08D1v08A0v0aD1072A0u10A", "2860A2531D1130A1h66D2rc3A0g14D2l07D1r06A1vb0A03c8D0a49D2689A0xf7A2i7bD1049A2211A0yb0D0s2bD0vc5D0n93A", "2892A0d2aD1z45D2jb0A0m30D13d3A0q13D2710A0e2cD0792D0032A1918D1501D2262A1036A0s48A1md7D1xf6A0rbaA0yc9D", "2n65A2546D2q0bD2ja4A1k19D1z80A0j61D11c3A1723D0xc7D2020A1e45A1w20D1pe1A1s17D29e7A1404D1t03A16a0A1vdcD", "1i61A0l57D1z81A280cD0gc0A0a90D1y25D2jf4A0t19D2pa4A2d16A0n21A0y04D0sa2D26ccD0048A1511D0r03A0442A1b51D", "0d72A0926D2q74D0825A1i4aD1f51A21e7A1a72D1q99A1t41D1wcaA0318D2ga1A2h03D10b8A2k0bD2e80A1bc1A16d8D0u05D", "0962A193cD1k45D1jb3A2j90A2f6aD2e88D0808D2a02A0a80D1h24A1ie0A0yd2D2p40A0t10D031aD00cbD0720A1u1aA1ga8A", "0p95A1a16D0a60A0f79D1i32D0jb4A2bd0A2q7bD2511A1r40A1c45A0281A0u14D0y01D1md5D2da0A0048D1497D10daA2e09D", "0m53A1323D203aD12a0A2j70D0ua4D2he0A0o0cD0qc2A2637D1e41A0r87D0f21A0n99D1683A1ua2D2418A1v15D1m8aA1478A", "0961A1z22D0b0aD1ob0A0d07D1304D0419A1j1cD02b1D1gd1A2690A14b4D00d5D0x40A2d10D01f2A08e5A1ec7D0337A0r97A", "0da0A0e68D2fa4D2md1A0l81A0m0aD0a24D1q29A0yc1D2o52A1j0cD2b32A1w6aA0x61D2hf3A1r49A2k06D0r06A0256D1490D", "0l72A2n33D1o92A0a15D2q3bD2l48A2f98D0od2A0y28D2ib5A2e31A2602D0ud6D2d31D2k67D0010A1nf5A0w28A1ed3D1015A", "0e51A2q04D2m26D1902A2ja4A2i69D0i21A136bD2294D1gb0A2b72D0ud9A0o90D2gc4A0s11D1xe0A2pa7D1se4A01c5D0y85A", "2871A2507D1971D0p05A0c59D0e0bD2ff4A1z24D0id3A2g44A2d26A04b8A10e0A1u93A1b21A0y21D0z9bD1nccD1x52D06b6D", "0ic2A2848D0nbbD0m50A2r06D2pa4A1794D2q05A1k82D00f0A0324D0g20D1w24A2ee4A0s08D1632D1ueaA1j85A15a0A230cD", "0b54A134cD2f59D1191A1y74A0a93D2i04D2qf0A00b1A2c14A0nb7D0h33A1895D1bd5A14b1D2609D1p19A1g52D1061A071bD", "0j94A1z39D1954A2i25D1f0bD09c0A1760D2b17D1h9cD0u37A1e0aA1478A1sc6D0x73A12e0A0194D0n21A1q02D07faA0r63D", "2jc0A0g32D2n85D0q81A2aa4A1zf0A0t52A0b32A290aD0m13A2e59A2d37D0660A2l0cD00d9D0205D15aaD1xa0D1d5bD0y40A", "0la2A2j7cD1h73D0t81A1zc0A03b1D2e9aD2m05D1v44A0i00A2cc7D08f3A0c20A2p09D1b20D0ze0A1t49A0065A0y02D0461D", "0c20A1325D1212D1794A1h45A2097D0ac1A094aD1qb9A1a7cD1m65A0d00D1tc3D0y08D2r03A10c1D167aA00a1A26c5D15f4A", "0h60A0d28D0882A0o06D1oa6A1f22D0f9cD2a03A2n4aD0rdaA1k60D0183D0s41A1b20A0w48A1ja6D1ec4A0za2A0400D0vc4D", "1i11A1103D2q80A1819D1f76D0n78A260cD1rd3A1y7cD1ma6A2p31A0d50D2l60A1da4D0y59A257aD1qe7A1t35D0w07D2ea2A", "2nb5A2r87D0d83A1z43D0q41A1a4bD2401D2q01A08e6A0225D2ga0A0438D1ld0A2270D0r75D0n23A2lb9D0x61A1666A0ud1D", "1972A0m66D2md3A2o93D2ha8D2r3aD2534A05b1A2032D0c0cD1495A2227D0451A0y8aA0s30A1cf8A0v15D06b1D0r10D2k10A", "0d80A2576D0af0A2801D1ic1A189cD1y50A0920A2f9aD210aD0u3aA2g74D1b0cD0xc8D2d28D100aA1503D0t00A2ka1A0w58A", "0g80A0m05D2811A1a59D1k40D0k42A0j47D0e83D1le0A1oc5A260aD0t8bD1b39A0n2cD1t32D14c6D0s63A1ec1A16a2A2ka6A", "1381A0b02D0m66D0i11A1231A1a64D2b78D1de2A0060A153aD04f6A1p59A1e50D1cb0A075bD1616D03a1D1mc8A0u35D1na4A", "1ia1A0t8bD0d24D2h30A0j64A1332D2n17D27a8D2e15A0vf8A1s3cD0z80A2rc5A1v59D0y4aA1p00D1t00A0s2aD1e50A2dc5D", "1z83A2m06D282cD1h33A1o87D0l59D2ib2A2n60A1c03A1160D1qb5D2p83D1s18D0z4aA0nf8A2l23D1na7A0801D062aA0se0A", "0la2A0j47D1374A1105D2745A1p23A2b9cD0x82D2101A18c4A1vc8D2ne1A0a01D0u5bD1t23D2d80A2a70D0s61A1m39D14c0A", "1711A0j17D0b40A0g40D0q64A0i2aD1s89A01d0A1k82D0o92A2p95D2oc4A14c8D1w60A1t8cD0002D2k39A0x33D0te7A0sccD", "1951A0q05D0o81A2p84D0db3A1g18D2911D2r7bD1r23A2ad2A079aA1u03A0fa7D0u10A1cf6A1628A1q81D15d2D0z0aD1n59D", "0q60A0c07D2m41A1d64D0a13A1z62D1vb0A2796A28e1A1lbaD0oc6A0wb0D0sc2A1wc4D0391A0u22D1x20A1ec7D1m01D15bcD", "1290A1o95D0k39D2n65A11d4A2r07D1d61D0p1bD1u25A0u71A2c19A2f9cD1797D0y25D1g31A1m11D03caD0ab3A2l04A07f3A", "0l70A0a69D0m22D0p22A0d65D2o42A09e1A2407D0fabD2c60D1103A06b7A0vc3A1667D1qa9A1z1cD1eb0A14d2D0r94A0z29D", "0l92A1933D2515D0c11A2o87D2a9cD1lb0A0o99D0409D1wd5A15f8A0t71A1051A2lb2D1r07D1x7bD0631A0s55A0wd5D0xd0A", "2m74A2q25D0f38D1a32A275cD2812D0hb2A1qb3D2jd0A0o90D0n5aD0u81A0rd6D24f5A1012A1ea0A1519D1l51A2h16A0s0bD", "1zb1A1f51D1cb3D1899D2j37D0o33A1b99A0vd2A132cD2551A2383A29f7A1u14D0d11A1s08D16d5D0y90A1vd9A0z02D05d7D", "1270A2a66D0qc4A0l39D1a10D1120A1jbbD1c17D2072D1824D2302D1ec4D0s57A1s02A0kf5A00e2A2ea1A1ma8A2c89A0a3bD", "0jb3A0c28D1362A2428A23aaD0i35D0p22D1ze3A2i44A0z6aD1480A2r0cD1o06A0487A1t70D00ccD1nd3D0722A0x94A1v03D", "0c40A1119D0824A1i00D1z93A125bD2o97D2q70A1kd1A0xb5D1u32D24b3D1sb9A27f0A1b63D0n00A0ua0A0rd1D1qe9A1e06D", "1ic1A093cD1k75A1y66D0d0aD1h44A2q72D23e2A0v09A0n68D1n44D2c90A0170D0t25A1vc9D1pc4D1x07D1r51A1ee9A10a4A", "0db3A0g27D1931A0i01D2n7aD0pd5A2c00A1jb3D281cD2953A2d85A0x33D061aA15f3A0zdcD1q70A1ed1A14d7D0u35D1ub1D", "0m40A0909D2n22A1za3A253cD0q31D2307D0124D1478A0z87D0u81A2fa4D12d3A0w02D2e09A0s00A1b60A0585D1qc8D1pf8A", "1261A2r39D0m83A2535D1f01D0a83D1k1cD0357D05b1A2g21A0ce0A2m01A0s43D0u8bD1vd9D0r08D1naaA1435A1r49A0nb5A", "1za0A0l57D0hf4A1143D2077A1k70D0a1aD24d6A1l37A0x83A0e6cD0b13A2k70A1b51A1qc9D0t01D1xe0A1r04D0565D1ea5D", "1i91A0e34D184bD2511D1c76D2750A1978D2cc7A0ye7A2a92D2bf1A0734A1f11A0449A1x49D0s03D2gc5D0w57A0171A031aD", "0m41A082aD1a24A2d27D2841D1374A1m90A2ic0A1h94D1q33D2nf2A2h78D0na7A0606D150bD0sc7A2l45D0506A1sabD0770A", "1270A0m01D0q24D2ja4A0c51A2habD1qd9A290aD2316A1l37D2b97D0t00A0r8cD0w99D0339A0723A26d4A0x2cD22f8A01c4D", "2m23A0q08D1224D1790A2b50D1z03A2q86D1r77A1m46A2f72D0gf2A0sd8D1q5aD0r50A2pd6A02a9D2263A16a9A1503D2e2bD", "0i70A0k60D0d38D1233A0o0cD2575D2n15A2ff1A2q53D1ba0A1xb8A0456A2b9aD1pe7A2d51A1r03D0310A0r00D07d1D1n56D", "0c52A2j0aD2a23D2r30A1a00D2087A0e8bD0gb3A0f26D2c58D1785D2g29A1wb9D1072A1hd0A151cD1o00A1sa0D0094A1x08A", "0ga0A1i11D2575D0k75A0mc3A1z21A2704D0l3bD29f0A0d02A2143A1q60A1bc9D0s59D0683D1rf7A0z4aA05d0D26a7D0ud2D", "1i91A1z04D2m67D13b0A0i02D0a8bD0ed0A2d34A1493D0804A0479D07d0D1s0aD1pd9A0x22A0y10A1t3aA2k61A1u36D1nd4D", "0g80A0m22D1i46D1hf2A0924D1318D2cd6A24b6A0f16A1930D011bD1666A1n06D0w3aA0sc4A1m58A07d8D2301A1w9aD1ed2D", "0gd0A0959D2jf1A1991A0856A2l76D0b3cD0f54D22a0D2308D2c26A2q01A1r51A1l32D1te9A1v01D07d3D0yd6D0x3aA0r70A", "2qa2A2n54D1o68D1266D2a60A0488A1uc2A1f00D1c6bD1nf5A0g20A1082D0u08D0s6aA1904A03c2D0w26D07d0A06b0D15d5A", "28a0A2a75D11c4A01caD2n33D2171D1575A2he6A0m19D0n56A0q24A1j88A231cD0f8cD0u25D1w04D2d01A2l50A0031D0783A", "1i91A1975D0c53D1251A1fe5A1a5cD2q01D1801A2730A2h2aD1cc5A0578A0s91D1l18D0re1A1x26A1u87D1edaD2c73A1pb8D", "2584A1914D0k30A2847D2ob5A1311A02b9D0c5cD2459D0va5D2m30D1690A1j92D0619D1d53A1t07D00d5A1039A1rd0A0s70A", "2550A0m43D0da1A0c28D2a8aD1l81A1736A2ia6D0f2bD1r87A2lf4A0p00D0yd9A1sd0A1620A2kc1D0z02D2c12A1014D2e56D", "0ma0A1268D0hc0A1884A0ef5A2a2aD2q63A0o06D2i03A1b33A1ndaD0v92D2g08D00c4D0d6cD1ee2A152aA2e24D2kc0D0r4aA", "2j70A2538D0q05D12b1A0k51D0e8aD2314A1je8A06b4D2od1A1t50A1m43A0x91A1g37A0uccD1xcaA2p2bD0120D0z96D16d5D", "11a4A095aD0i63A1308D0ee4A2926D1rc7D1s54D2e18A156cD2i21A1n05D0412D1640A1qc9A0181A14a5D2c36A0h72D0rd0A", "0b90A0i15D2i92D0dd1A1f61A0k07D1s78D2kc8D0157A2c88A17f4A2035A078aD1o06A2g90D1e51D0543D0222A0z03D0643A", "0j90A2816D0p33D1114A1z60D0o45A2je0A0t18D1qc3D16c2A0zd5D1e52A174bD1079A1x98D1g30A011aD2602D1m01A0ub8A", "0d33A1224D180bD0p29D0o60A2277A0eb1A1qb3D2md2A1s17D0f90A2o11D2gcaD0210A1of5A0v15A1nb5D0599A1j97D0080D", "0qe1A1i42D0cb2A0866D1o70A2k99D268bD0p24D0v60D1f44A1j0aD2ed4D1690A1r19A0r40A0u3aA0xd8D2o21A1g38D1478A", "0c81A0955D1i41D0bd0A1a3aD2pf3A1923D0fa7A2a9cD2d55A0n16D0357D1x49A0y35A0rb0A2715A0621A1m09D1s88D1rc3D", "0c82A1262D2a62A0p47D0h2bD1o03D0qf0A1j03A0fc1A2g33A10b4D0120A1r59A0j20D0zb7A1xa0A02a9D0s85D1507D2l19D", "28b0A2q71D0a75D2md1A0m29D1354A122cD0197A0o06D0477A2i03A1e93A2c04D16d7D1jf7A1w73D1rcbD1g26A1422A1012D", "1i61A1z62D125aD0i48D2rb0A0n84A0te0A092cD04a7A0g05D1p33A2k31D2h00A0s47A2c15A1u40A0rd5D1w08D2l80D1m00D", "0m83A0g53D183bD2l51A19b1A2j01D1i27D1046A1qd1A0q00A2p25A0s69D1475D2g20A0734D1tb9D0u05D00c9A1ncbD0weaA", "0c50A0g17D09a2A1a03D2j2cD0e85A2q50D297aD0202A1w37A0o94D25f0A1p21A23d3A1072A0392D15c9A1sc7D14cbD1v19D", "0g71A0o78D0qb3A0t27D11d0A2727A2m52A0p14D2p42D2lbaD0n20A1q01D2ge9A161bD1m00A0sd3D17f0A0709D1g06A0va1D", "0g53A0c55D17e5A1903D1z2cD1lb3A2459D0y23A2537D2682A2o00A2ff0A1vd9D1ebaA2k30A0h30D0u2aA050bD07d0D1md7D", "2852A2j0aD1204D1a18D1j90A0t37A0e52D0n11A1o90D1kc2A2la6D2b5cD1770A2ef0A16c8D2640D1gb4D1ua5A0u0aA1pa9A", "1z60A1k30D0k37D1796A2q8cD2n43D1fd6A0237A1r82A0y99D2f0aD1eb3A1u45D0408D0x45A0h03A2cc8D0r30A0s11D08f4A", "2ne3A1k89D2j83A2525D2a20A1a47D121bD0q00D1s60A1q19A1ba4A2ec3D0113D1039A0z69A1e00A0u06D2205A07c5D1x63D", "2862A0928D2h2aD0i91A11c0A2j0cD0t43D0435A1d06D0xc4D1ke0A0204A1cb6D1ma0D0r42A1x0aA159aD14baA1604D0z22A", "0p24A2m08D1y25D2r60A1g04A0268A2a50D125bD1re8A1852D0fc7A0482A0s48A07a8D2ca6A2q84D1jd0A1sc1D102aD0z96D", "1280A0j68D0p13D0k63A0d11D0td6A2qb5A1809D1q36A159bD0v19A1vdbD2n0bD0ra1A2db6D1427D0y49A0713A1ua2D1b31A", "1z82A0c58D2a82D1i50A0j00D0m30A2hd4A1c75D2p1bD1r18A2d00A29b7A0y36D1md4D16b1A0s15D0nbcD1v14A1ta4A1s09D", "0g81A2811D0d63D0hf3A1978D0825D1c34A172aD0f07D18b6A1b69A1e41A2la0A2pd5A0e04A02d0A2q1cD15d5D1pc0D0nacD", "0la2A1i47D0bf1A0j5aD2m52A0mc2A2315D0o23D1j6cD2k80A2a60D2122A1m07D0602D0z02A0379A1085A2p09D05d1D2c39A", "28f2A1i48D0h73A0j7bD2a25D29a7A1o1aD2m24A2b73D2eb2A1r80A1n07D0sc6A1558A0d11D1m54A2p03A14d2D270cD1vb6D", "1ae4A1y84D0b82A0f3aD0a89D2j26D18c0A1d22A1908D2cb8A1p06A2b03D04a1A0x62D2640A0wc0D0s7aA1edbD2r2cD1060A", "0c62A0b49D09a0A1k83D1740D1of1A2324D29c6A1y24A1944A0xd2A1w07D2d42D0297D2gc6D0t07A0066D1bbbD2k89A1neaA", "0i43A0o1cD2574A2o34D1778D2309D18a4A0bc0A009aD26a1D0q03A1tbaA0xb3D2dd8A2025A1wdbD2nf4A1v82A1l96D0462D", "1ib1A1179D1366D1h70A27a1D2293D0289A0b5cD15f8A0j01D2g00A0320A0c40A1qd4A2308D16e0A2k06A2p34D053aD0r06D", "1z61A0m59D0he4A0i6cD1801D0j62D0914D0ea0A1rc7D1g43A1a24A1ee0A2d1cD1687A0680D0710A0wc1A0s4aA0u0aD0008D", "1i51A2m2aD1o13D0e93A1938D2r70A1g22A0t37A1c60D045cD1p05D168aA2h94D1eb6A03d1A2ed2D1t05A0wf0A14b7D101cD", "0c62A0j23D0d09D1736A1886A2086D1c2bD1la0A0sb6A2e55D1x81D0u17D0na4D1n81A0f8cD03d1A1bb8D0208A2g22A0rcaA", "2j94A0c19D0q6cD1a44A1k67D2a26A0bd1A2lb1D0e60A1db3D2n10D07d8D27f6A0u0cD1742D0yb5A1q34D1g10A2677A1x0aA", "0g21A0c02D1k40A0q09D0e74A2o04A2491A0n67D0h7bD2660A12f3A28c2A1t9aA05a9D1d58A1x3cD1007D04c8D14b4D07c2D", "0l62A122bD1a06D1y00A0d44D13c2A0g23A0p82D2h48D2ce0A1x08D02c8D0na0A1v9aA2kf7A1ud0D1t08A0r80D1q43A2300D", "0980A0h63D1337D0m51D110aD0d45D1f15A0fa7A0y4aA2dacD2e7aA1s54A1t06D16aaD0w3cD1nb3A0rd5A0zc8A2cc9D2le0A", "2831A1o33D0c80A2m56D1fb5A0k09D0jd4A0f06A0sd9D2480D1yf5A2260A1n65A1v14D0412A2g58A0r3bD0z78D1x12D0u9bD", "1i91A281aD0a15A1z56D1r54A1978D2a32D0h4cD2gb3A1dd5A0715D0s91D26f7A0437A0v70A2n00D1f93D0tf0A2dc0D1u23A", "0q10A0i07D0f12D2b96A0e8bD0p55A291bD1g34A2g61A09c2A0x2aA1ie0A1041A2ed0D07a2D0n64D2o80A0v70D1435D16c5D", "09a1A0e4aD2q75A1875D0oc1A0b21D2037D2a3cD1d54A0y37A2k30A26c1D04e0A1w83D1v83A2g03D2903A074aA1x35D1498D", "0c50A0m18D0g72A0b72D09f2A0q23A260aD1aa4A01a7D2mc4A0430D1sacD0r06D0v94D15aaD1x30A1m09A1u03D07c0A2d00A", "1263A0j6bD1ie0A0m15D0g20A1f0cD1ca0D1k80A2001D2j49D1l57D0v09A1t72D2gc6A1b01A2c99A1m17D0sc4D1ea3A0z43A", "0q70A2043D0v70D2n66D2j78D1vf7A0cc2A284aD1q69A2d41A1o4cD2l11D0g10A2e19D14a0A1jb4D2205D1xe2A0w37A1ra5A", "1ia0A2843D1170D0a43A0m48D192bD1h05D26d2A2ld7A1c23A0sf0A2i87A1bc5D2300A1m3aA2af5A0503D1u96D2200D0r07D", "0l82A1i27D0f45D0db0A1kd0A2749D1o22A0n03D2e02A16d6D1h7bD1v49A0163D02f5A24b2D261aD1sd9A1m19A2kb9D1uf0A", "1i60A0a5aD0f20D0lb2A2195D0h13D1o32A1737D0v06D0od3A2h8cD1u04A0795A1td8D0kf6A1j16A000aD0sa2D160aA1s81A", "2570A1944D0o27D2a51A2mb4A088cD0e89D09e0A03a1A2126A1wa1D10d3D2q01D0r00A1ua7D1b30A2e0aD0708A0070D1d47A", "0lc1A2842D2j52A0a36D2m7bD2p94A2974D2c34A1l1aD0hf4A0r58D0204D1v70A1j14A0370D1r39A2k99D0v01A0u1cD0y7aA", "2j72A0i67D1ic1A0j02D17f6A0ca0A2132A1104D0t50D0xc5D2029D1u29A2k48A1n0aD2r06A0sa9D0na3D1eacD1m54A2e02A", "2570A2n62D2mc2A0o14D0da1A2b38D0a10A280aD1ud0A1vd0D2l02D03a4D01caD2406D2he6A1w06A1g30D1ef0A1x9aA0v29A", "2j92A0e65D1o4aD0f57A2852D090cD2kf2A0g03A2b98D01d0A1780D2o27A2ed7A0y77D1w05D0wb4A0x09D0752A1471A2l28D", "0c71A1263D0d28D2n34A1f75D0fc2A2jf0A1131D1b58A2906D0y40A1r97A0214D1w1bD0u05A1xd0D0593A2p9aD04c9A1cacD", "1i71A1141D0i1aD1o94A08b0A1r29A0b43A1f23D1g22A22b6D2he1A266cD0w02D2q02A2d48D06d2D0y10A0k98D1bd8A1pcaD", "0990A0g05D1z09D2737A1f03A0e1bD2q80D2r20A2o97D0id2A1573D0f10D19b2A0s50A1n77A0712D1e59A2if0A1w37D16b9D", "1i70A1269D0q06D1za1A0i22D1814A09e1A0f30D1g34A1638D1j5bD0454D0u21A0vc7D2gbbD24c3A145aA1wc3D2d40A1x54A", "0g60A1866D1209D1ya2A2017A1o30D2146A0804D2oa4D1fe4A2583A0442D29c4A1b7bD0u02A1l21A14d2A1ndaD10c2D0r07D", "0ja4A0d64D0m62A1h9bD2067D0g32D0c40A1ae0A2499D2g19D1rc6D0f24A0l20D0z86A0n07D1sf9A0o01A1524D0ub0A02c8A", "0912A1a19D1143A0m45D0hd0A1962D1h77D1i4bD1sb4A0382A0y05D0660A0rbaA1j75A1b0cD1x33D2p80D0df3A0130A1m21D", "1a84A2549D2q52A2m07D0cc0A2ha5D1zf3A1y12D2014D0g4cD0x36A26a2D2405A1v40A0d10D1ma5A1e09D0yc0D2da9A1419A", "1171A0q49D1f22D1hb6A1z14D2026D0i3bD23a7D2me4A2pa0A0144A1u26A1v08D1b08A2b90D0x40A0yd4D0s3aA02f1A1800D", "1i80A0d64D0c06D2a41A1a12D1dc2A2j39D08e2A136bD0ycaA2d04A0vc8D1610A2650D0z25A1p00D1l38A1g1cD1n1aD14f8A", "1291A0q71D0g1aD0le0A0e25A0h17D0m33D2b2cD2q55D2ic5A1p31A1512D1r10A0z51A1jb9D0046A1405D1e04A1nd4D2eaaA", "0c70A0b42D1739D0o46A0l50D0h54D12f0A191cD1o96D0s41A0fd3A1023D1hb6A0199A1u27D1l01D1pbaD07daA0r26A1694A", "0962A0d69D1y03D1ze0A0l40D1g4cD2m05D08b3A0w4aA01a9A102aD0n28D1ca6D1u31A1538A2cd9A0ud2D1s83A2l84D0s97A", "0l91A1z1aD2m42A2i05D2793D2o02D0ed1A0h74A2nb1A2c15A1600A00b7D2e2aA0s21A1s5cD0r74D1m0cD1t38D1u50A1v50D", "1364A2m5bD1219D0c21A1967D0mc0A2593A0i01D0w17D1050A1t83D2e14D26e6A1470A0s00A1s45D04b4D22b1D0ue0A0ybaA", "2ma1A1347D2i64D1931D2f57A1o0bD2524A1560A06c7A0s80A1y09D1624D10c9D1ie1A1k7cD0rd5D1s64A0xbaA0yd3D1m87A", "1z72A0b74D2ha0A2n07D254aD1722A2dc4A2gf3A0p51A0q03A00b8A0wc7D1c98A1p70D1ed2A07c2D0u0bD248cD0631D0f23D", "0i72A0909D0ha3A2840A0g10D2ba3D11e0A2m01A1jc0A087bD07c6D2425A0r64D0vd9A00dcD0z22D10c6A1t67D1sf9A0s05D", "2ma2A2809D1176D1z11A1od0A1r73D1y36A0i60D14a8D1cf2A0z88A2o3cD0f02D2re6A2a04D16d4D0r40A2dbbD0054A1x75A", "2840A1326D1i71A0e1cD0d6aD1ac2A0v43D1201D1j10A1g94D1ee8A1d18D1w78D1n90A1h90D0rfaA1pc6D1x17A2ga9A2ef0A", "0ba0A0l53D1245D0k52A2830D0nf2A0o28D0j24A2680A080cD2pd5A0u68A041aD0704D2ec7D0v22D2o01A1b87A1td9D2kd0A", "0d82A2j2bD1i32D0ae0A0j29D2p30A0927D0nc7A1q64A1l04D1rc1A2m20D03a2A2ccaD2ed6D1457A15c8D2213A0y85D1wf9A", "0d62A1206D2842D2784A0ad0A1a00A1k6bD2n80D0qb4A2o00D2e03D2d34D1b26A01d8A1440A1628D1q3aD009aA07d5D2rf5A", "0gc2A115bD2ja4A1a64A1884D1h28D0a92D2926D1qc9D2h21A1x28A26f8A0303D2q03A1vf1A1m21D1490A1080D1644D1c87A", "12b3A2m7aD1h98D1a73A0k19D1z42A2ia4D1de1A2n25D2bacD0t03D0219A2d00A07f6A1v27D0wc1D06b6D2120A0reaA0x27A", "1za1A1177D2h53D1k85A0be2A1p8cD0wd3D0l01D0r20A192aD0628A1846A2g01A0s26D1scaD0zd5D2ea4D1b80A2269A0040A", "0941A0m18D19a0A1z36D1760A1884D0te1A2q1bD20a2D1u84A1524D0023A2380D0y7aA1e05D0u98A0721D2700A1tc6A089aD", "1243A0q37D0b14D2m0aD1i3cD1ke5A1f12A2080A0m30D2p52D23aaD160aA2e66A1db6A1e02D006aA10d7D04c0A0xc2D1v00A", "0l51A0j09D0p33A1o21D0880A1d78A1373D0n4bD1be0A0901A2i86D1pb0A2gd6A1420A03b8D0rd0D0zf3A1033D0ya1D0s0bD", "0l72A1z03D0h15D0d67D0ib3A1k69D279bD1d3bD1c32A2jf1A0239A1sd6A0y29D0s27A1b00A0300D0xa4D0091A1e81D1n47A", "1a73A0e75D0857D2ib7A179aD23c1A1cbcD2j54A1q28D0q61D0i31A0302D1s10A0080A1g93D1b99A29f7A0f06D2p06A0yd8D", "0d53A1z13D0h0bD0b80A0c21D0g33A0p87D2oe4A0wd5D1vb0A1uc9D0f13A0185D2cd9A16a7A1wccD1m1aA1416D0779A1s37D", "0i83A0m35D0b0bD0qb4A2q28D1840A1rabD1j65A2d20D0426A1l32D1qd9A1e06D0509A2o01A0nb7D1tdcD1ue6A0z09D0w3aA", "0i92A0l5bD0847D2551A2b15D2fd7A18f5A2g92D0x94D1724A0p01D0f19D15c1A2d10A2k33D16c3D0v89D0169A0ze1A07a0A", "0j64A0e67D0o94A0c0aD2jd1A0a4cD1y15A2hb3A1z51D0930A0u70A0401D1023D2600A1td5D1vc9D144aA2ed3D0wc9A1xbbD", "2m62A1263D0l36D110aD0938D2bf2A2gd0A0x4aA01b8A2e08A0v32D1640A1raaD2220D1e32A2lb0D14b2A1l04D0a1cD2985A", "1i71A0934D254bD0c57D0g59D2041D2q33A1013D2o10A1w50A0rd2A0v00D1ud3D1q18D1ef3A1sb2A2618A2de9A1526D1rd6A", "0i32A1127D1i60A0d59D1930D2me2A1f12D0kc6A1g05D0f92A2h9cD1xb0A0w03A1510A03c4D1s1aD1n6bD0095D0v18A0y89A", "0j74A1z64D2b39D11c1A0v92D2m32A0ra9D1cb7D2156A2ka9A0f02D10e6A2q11A1b9cD16a0A1xe2A1k40D1570A2e76D1d05D", "0d72A0b57D2m49D2522D11d0A0e0bD2n31A2r24D0wb0D2dc9A10d2D2qf2A1p18A0049A1sb4A16a9A0780A1wccD0616D2c60D", "2891A0i61D1255D0qe3A1z29D1a23A2h52A2o93D0vd0A1xcbD0x75A1603D1k01A02c7D1nf0A2g49A0n4cD1r70A0007D0r01D", "0la0A0i45D0qd3A2n61D0o48D2523D0f20A0k4aD2kcaD2e9aA0af4A0r04D0yc0A0h04A1r00D0n77A2f0cD1608D0v27A1d52A", "0p50A0g20D0h32D2a05D09b2A2l12A1j9bD0z99A1o96D1ze0A2327D2c67A1v94D2029D0s92A07c1D1u29A1472A1w0bD00daA", "0c82A0m22D110bD2n15A1l45D2m67D17e1A2ba0A2i09D0z40A0w61A10c4D2f37A1vd1D00c7A0sa7A1xc9D1p20A2d79D1e00D", "0ic2A0m64D1z58D1h82A0g3aD0j06D1de0A0t02A0823A1mc0D2e24D0u8aA0za3A2le7A1n7cD0y18D1s49A0o32D1e2cD1b55A", "2592A2b5aD0o76A1966D28e0A1z1cD0mc2A2m24A1e82D1k04D2241A0a90D1g60A1d02D101aD2108D1406A0246A2d98D1x10A", "1i91A0g4bD0d65D0c01D1ae1A1260A2917D0k16A22b5A1u09D2cc3D1641A0uc9A151cD0x98D0r00A1q35A10d8D1s20A0059D", "2881A0m19D1i33D2057A13e1A0j15D1qc8D2l12A2ic5A2gc1D0238A0r8bD1r40A0661D0z02D26a8A04b6D2da0A030bD0719A", "0q54A1215D2m14A0l4bD2r92A1l49D0md3A2l62D1qc6D2907D28f0A16baA0t30A1n23D1b30D2g74A1w97D0yd8D1u9aA0580A", "2882A1f69D1h8bD1z06D0ic0A2p06A1d91D1c35A0yb5D2dc8D0269A04e6A2r10A2g00D0662D0e1cD0562A1la0A0038D16a9A", "0l41A2n06D0b21A283aD0f63A2941D2rc6A1b90A0k7cD0896D23f6A1l04D2b83D1n95A0x90D0rc1A1ua8D1408D0008A15e4A", "2870A0902D0b77D13e4A1f8bD2ia6A1d34D1q11A1j90A07c5D1g34A0r16D1y54A1o90D0zc9D1x42A0y58D02d0A2b16A0650D", "1i50A0c57D0b74A2510D12e0A20b5A1f02D2p01A230bD0y36D2db2D2a92A00d9D1g28A2q6cD2k09A1x05D0k29D1nf9A07b0A", "1ic1A0i67D0b90A1125D2941A1j9bD2121A1kf4A2e06D2m63D149aA0601D0f05A1b13D0x65A0y71D2r0aD0w5aA10a9D1u28A", "0cb0A1791D0913D0m20A1id1A0d67D2543A2r9cD273bD2373A0ff0A00b4D2g89D1s50A2k17D0600D0s95A1e09D1m7aA0z00A", "0i63A0h28D0q4cD25a2A1904D2f36A260aD2p80A0716D1c30A1w24A1b61D16a2D2b85D0u20D1p02A0s88A1md5A1n1aA0222D", "0j84A1y38D1206D2764D1910A1z1aD2k71A0d62D20d0A282cD0hf2A2gc8D1l04D03d7A2110D2r80D1u92A0r42A1eb4A1naaA", "1i91A2834D2j74A0p34A2m67D0d69D0g12D1qc1A1436D04e9A2o0aD1l18A1p9cD0s30A0x10A1070A2g4cD16b1D07e5A2c50D", "0i50A1z59D0h35D0g41D08d0A1i07D2f03A26e8A1labD2787A2p26A2290A1n2aD0k83D15d0D1u6cD2e03D16f0A1m21A0083A", "0e91A1k83D0g61D12b3A088bD0k60A2p48D2cd3A1ca9D1h15D0w44A1d24A0y57A2607D1s77A0xc1A15e1A07d5D1x97D0v30D", "1ka4A0d14D1731A0t77D235bD0h02D0gc1A2077A1jb2D12f2A0x69D1s17D0udbD0r60A2k60D2217A1p47A0y09D0182A1xe0A", "0885A1y8bD1907D1f55A0116A16daA2609D2nb4A0fa6D2qd0A2oa2D2g34A1c25D1b2bD0o94D1q09A2079D1890D2960A2df6A", "2md4A177cD1374D0d80A2807D2r35A2082D0910D1213A1p50A2156A1x39D1tcaD1u04D0s1aD0xc7D0v30A2ca2A2da9A06f4A", "1a84A0907D0i63A238cD2f07A1d85D0f34A0l59D1ze1A1f81D0454D10c0A1ub4A2l05D1j2cD15d7D0302A1v02D1mc8A0z2aA", "2m40A1914D2q38D2910A1876A1j01D0h4cD1oc6A1da6A2d5aD2la9D1e92A0k93D0wd3A1u72D1qf1A1re9A1t36D1640D0u63A", "0j82A0e85D2f58D1he1A1152A1g13D2421A1c72D251aD1pc5A0f17A0r11D130cD1ta1A07c7D1517D1u05D0570A1036A06a7A", "0g60A1a39D0932A0d51D2855D1i0bD1893A0a05A13e3A2403D14d8D1w97D0wc0A1512A1m57D0r80A0479A0ucaD0x93D0sc4A", "2842A1203D1k90A0828D132bD2f10A1c94D2472A1ld0A1rc2D2bf1A1x26D1e8aA2j30D0265D2mc4A2h99D2oe7A04b7D1w67A", "0g70A0h09D2r55A0a73D17d3A0c51D1f25A134bD1ka5A0e02A06f0A0sd7D0702D1n98D01c5D1bf7A0091A0w51A1696D1505D", "0942A1i25D2123A2j2aD0eb0A2k1cD2o80D0y83A1ga8A1792D2n27D2p9cD1u95A27f0A0s63A23d7A1403D1k01A07d9D0r01D", "2j62A2852D0926D0ja4A208aD2520A1y86A1cc2A263aD2m20D13e0A0139A1tacD1nd7D001cD1g04D0784D0o02A0v19A06c8A", "0d50A0p45D0890A0m02D0k27D2f77A2q00A177bD0231A1p26A2r91D2c72A2bb7A0bd3A05b3D2kc6D2gf3A07daD0v40D1v00D", "0d83A0e4bD0b69D0mc0A2527D1y63D1lb1D1920A1a00D0g65D1t40A2o00A2k45A1bf0A10d9A1vdbD2cc7D1w91A0008D07e7A", "0l10A1i0aD0931A2862A0t52D0q65D0ae4A0f91A1m57D27a8D0h6cD1lb4A0s0aA1s05D1r99A2edaD0w0cD1x70A1050A0u00D", "2j51A1f28D1h15D2p77A2b7cD126aD17c4A2241D0u70A25e4A1638A040aD1ga4D0wa2A0xa2D0f03D0002A2d97D1w2aA0107A", "2584A0h28D1a05D11a1A0l5cD1730A2720D1ff6A2m0aD1r63A1300A1c72D0na4D1jd3A0122D0019A1e50A0sa9D15d7D2638A", "0d90A1i40D27c0A0q27D1152D1233A2h0cD1q13D2k54A0329D2574A2a10A0y35D2e11D0vc5D16f5A1h7bD1tf0A2b07A0xaaA", "09a2A2846D0k52D0ad4A1l80A2q38D235bD2j04D2oa9D2203A0x38A0323A0746A0209D1418A10d4D0nacD0ve1A1uc1D1550A", "1z82A2m59D0m66D0bf0A190bD2f37A0h13D1hd3A2rb1A1r40A1d11D1653A0609A0rc9A2623A0w15D1gabD1s91D0xd0D1nd3D", "0990A0d55D0p43D0q6aD1hd1A0g08D22b9A0b10D0w17A1038A2177A00b1D2c20A2kd9A0sdcD0602D025cD0r2aD0502A1j55A", "0950A2507D2j35D0lb2A0h09D2a5cD1h00D2c30A0v04A1baaD0f98D2gd5A2o02D2373D2227A2ed6D02f4A1491A15daA0r09A", "0b50A0d41D0h06D1kd1A0836A112bD2i43D0e78D0j12A1ba5A2e14D1ub0A0sc5D1s08D0yc3D0re8A0181A2cc8A2g02D155aA", "1zd3A1243D1h50A0b05D0c5aD0e75A27a8D1y25A1j21D1r48D07a1A1x81A0z07D2ed6D1v5aA1p81D2202A149aA1q20A0xb5D", "1i70A1o75D0ka4A250bD0i22D2q50A13d4A1md8D1c08A1z20A06dcD0r68D1n29D1516D0wf6A1qb0A10caD1u97D1690A2k48A", "1a82A2p46D0l42A0b6aD29e7A2j1cD25b4A1804D0nb8D1701A0t22A0r2aD1472D0x22D2edcD02b4D23e0A0s66A0y30A1570A", "19b1A0j57D2m74D2nf2A2549D1o51A2h04D0h12D0e03A1530A2259A1z3cD0r0aD0020D2e29A2pd3A1t07D0790A1g70A10b1D", "2j51A1k24D0g73A0i46D1yb0A294cD0r39D0191A2a81D1rd4A1v79D1801D1633A1td0A0t01A0x06D0798A1098D15d7D0hf3A", "1280A0j68D2n66D0cc2A1310D1xe8A26c3D1z04D2pf1A06bcD1h42A1k01A1f22A1jbaD0ud1D2e68A15faA024aD10a2D164aA", "0hc1A2q63D0g61A1h0aD1380A2231D0b04A1k43A2pa7D0ae5A0i23A27a9D082cD1ja0A17a6A1vdbD1gb5D0vf2A2eacD0r8aD", "0e85A0j55D0od0A0i2aD2687D1ed1D0237A1lb3A1q28D2a6cD1xf1A0t51A0m01D2b33D1d10A0x4aA2k70A052cD15baA0sd6D", "09b1A285aD1i90A0b66D11e0A0c00D2400A1s63D075aA0k0cD1f40A2263A1j06D2j22A02c0D1ud9A2b28D0v09A2ed3D1b94D", "0cb1A2j34D0d58D2ae6A1i71A250cD2446D1l5aD1qb2D1731D1650A1rd0A10dbD1d38A1v30A1u12D0g10A1nd6D03f3A2g97A", "0h92A0m07D0e22D0c41A2r69D0j04A2a95D0pe0A1764A1x0cD2320A0z71A0a90D1cb2D2k00D04b7A063bD0r00A16c4A1n29D", "0990A0g56D1o83D0i60A2960D1kc5A1h08D0u18A1ce5A1v8aD2n34A0h7cD0214D2gd0A0n12A2d32D0sb2A151aD0v3bD0730A", "1z20A1i26D1309D0hd1A0p05A0d41D2j03D0bb3A210bD2la9D1t45A0u00D1579A0s94A01bbD2g80A167bD149aA1m49A00d3D", "0m63A0956D0c4aD0d38D2n13D1of1A0e0cD2ha4D0830A1q10D1025D2ed9A16d1D2b17A0v83A1w0aD1td0A1pa1A1x12A0y51A", "2j91A2816D2p72A0c09D1e48A2r93D1id0A1p14A2644D29f0A00bbD1851A1b09A1vd7D020bD2702D0s00A0rb0D2279A0wc9D", "0982A1k16D1i60A0o00D0d38D1o22D0ma1A0rc8A2600A07a1D1ja3D2me2A013bD0zd5D1w64D2a14A1x42A1636A0wa6D1m4aA", "1a94A0j18D0c70A1z02D1799D0ld1A2346A1d1aD08f6A1bc4D1lb2D1e90A1u70D0241A0710A0rf0A2g22A1s9cD2h04D2o66D", "12a0A2m71D1o70A0h06D1y15A090bD0836A2294D2k69A1j54A2322D2g98D2rf1A1cc4A2c40A1e18D00c0A0w30D1vd3D0r69D", "0j11A2808D0c80A2m52D0pb0A09d2A126cD2a34D2i46D1j30A0zb9D1n68A1v06D1ff6A0r70D0737A1550A0301D10b0D1xaaA", "0c82A2q19D0q51A2o01D0b21A2974D1j01A0f4bD08a3A22a9D1n43D2gd9A1cc0A0w19A0xa0D2dc1D0vc6A20acD1vf1A1x45D", "0892A0m04D0q13A1y98D2f71A1h11D1a34A2p3aD252cD0z40A1n68A0y54A0le1A1xcaD2oc3A0ud1D0raaA2kb4D1592D1l08D", "2872A1233D0d6aD2m32A1o58D0890A0f81D2re6A2l0aD2a5cD2h06A2db3A0xb5D0y53A1457A1537D0v02D0z10A0510D1bc0A", "0l92A132cD1y54D2j66D0je1A0c0aD2935A0p58D1q17D2822D1u0aA0u25D1m16A004aA2cb6A1p20A2610D0ya0A1e80A1v60D", "1390A1k67D0a43D08d5A26b5A2q6bD0g40A0211D2e9aA0920A1z61D1607D0y06A00daD1775A1jf8A1pf1A1v1aD1qb5D1e04D", "0g72A1a4bD0b56D0q03D0ob1A0j39D1j50A1b20A1od0A2k98A14d1D0400D0sd5D1733A2607D10f3A1q07A0015A15b4D2o50D", "2850A1202D0l57D1yc2A1701A2r19D0hf4A2344D2q30D0738A1u04D2777A0v7cD0xa6A1q26D26caD1v22A16b3D0182A1tdaA", "1id1A1151D0j5cD0g53A2a2aD1k04D0h20A2q18D01b1A1daaD16d3D2673A1e60A0022D2e80A2of3A1nb7D0xd5D2k04A152aA", "0980A0g46D2q70D0i50A2ac0A0b08D2h03A0ob6A1da4D1gb8D0v34D2k37A0x41D1pf7A2b7cD2l18A1r1cD1u32A157aD1xe2A", "12c3A0h4bD09a1A1925D0o93D2pf1A1322A0j50A2a91D2d52D0y18D0v88A1s30D1u84A0302D2702A2247D106aA01c9D0ze8A", "0g21A1a04D2m63A2j0aD0m02A1256D17c2A21a2D2g21D1j48A003cD1ca4A1g88A2ae6A1ndcD1550A1p7cD0wf0A0vcaD0sd0D", "0m61A2539D0q12D0jb4A1a7cD2j15D2qf5A1y27D2ga4D0nd4A1x90A0r40A0239A040aD2l80D1n18A1s2cD0fa6D1t0aA0udaA", "0l91A0c47D2852A1k0aD0hd1A0gb3A1f25A2j04A1p32D2ed9D1073D0r5cD1e30A03acD0x71D1w10D2679A0z34D1u10A0se9A", "1i61A2n03D2q65D08c0A0m09D18a0A0q1bD2l93D0z42A0k37D2751D0201A0322A0607A2dc1D1637A0cf1A29aaD2kb9A1u15D", "2570A1z18D0951A1o0bD1812A2j73D2d93A1kd3A0cf0A1g60D0y95D140aA0w16D0u14D0sd0D238aD0zbaA0731D00b1A0128A", "0981A0d05D1223A2r29D0871D11c0A0b63A1p8aD2217D20a6A1603A1vc4D01c7D1e49A04f7A0u0cD0x43D0ra3D0y51A1we2A", "0b92A1935D0k47D088aD2md4A2lacD2a42A2r13D2kc7D2910A1061A2c93D1naaA1of2A14b1A0s00D1b18D0w18A0r26A1d1aD", "1z43A2a36D190bD1a90A2007A1h94D0920D0mb2A1g29D2je2A0144D1laaD03b7D2f20A1xdaA2e27A1r13D0y7aA0udcD1650A", "0972A1i46D1z24D1723A0cd0A1k0bD24b6A1d58D1xa2A2da0D1m1aA1af2A14d4D1n3aA1v9aD0708D2904A0542A0s7cD0172D", "0i33A2m09D083cD1a02A2836D1kb1A1224D0g42D0540A1o98D1068A01f8A1ndaD2310D00d8A07d0A1ed1D04f1A0z54A16d4D", "0d60A1i01D0854D0j84A0m0bD0a48D1ga6A0w41A0x90A02a7D2b10A23d3A0n26D0s14D06d6D00aaD0pf0A15baA1446A10acD", "0m72A0c59D2855D1890A1k0bD0fa7A1ge7A2951A1a24A0707D0b00A1e91D0vc7A1t28D1x93D0x31D1ud4A0r67D0y59A01acD", "1z53A0947D1k0aD0o82A08a1A0g13A1791D2r1cD0fe0A2nc5A1pbbD1d99D1v15D0rc0A1r33D15d4D0u38A1e83D0y41A1b60A", "1i71A1z0aD135cD0i12A2m62D2n53A29b0A2je0A0fa8D1r03D0k35A0w75D15baA1x94A0y90A01f8A1ud5D0x90D1058D1ndaD", "13d2A0i53D0p83A0g59D2ba7A0835D0zb2A1p7cD0k60A1660D2l57A10d5D0541D0f35A1vf5A2609D0716D0038D0419A1g13A", "0cc0A1k78D1954D1je6A2k78A1i40D2842D0e54A2656D04b6D0u37D0o33A0s7bD1w14D1q08D1417A1660A0y74A00a7A1012A", "0lb0A0918D0o53A0t8aD2r36A24b2D0f17A1g55D1a70A1kd0A2121D1xd7D25f4A1lbcD0rd0D2631A2k04D2a90A080cD1v8aA", "0d91A1i41D0m34D0i73A0h0bD28e0A2c32A1hc4A0e04A0rb0A1p08D0v53A003aA0x13D07d3D0349D1060A1nc8D1qb6D1456D", "0l42A0j09D0i21A0h1cD1924D0901A0m80A1160D1h62D04a4A2dc2A0u64A1wc5D2oa7D00e7A01b9D1u68A079aA1e9bD1sc3D", "0g62A0i62D2r14D0j42A1ib0A2892A24b7D2a13A1he5A1a60D1n09D1080A0409A0wb4D00f1A2o0cD1m06D016bD0722D1v30A", "0lf0A0i64D2578D0hb2A2812D1n72A1w84A0v86D0zd2A0q21A175aD0xd0D0s9aA0205D249cD1405A1r18D1x50A1t50D1udaA", "1120A0e15D0m22D2a45A0l0bD2n39D0aa1A0t96D2jd4A0707D1t75A1jb8D0480A1007A00f7A2p40D1vccD0z1aA0r03D1650A", "0gb0A2r62D0q54D1r72A2998D1853A2m09D2d89A1t08A2o90D2p36A2ge5A038bD0760A0o06D0069A0ve0A0s33D1096D0a10D", "0991A2525D137aD0d40A0e08D08d5A2306A2gc6D2o21A0503D0r63A1mbaA1o92D2ff2A1sb8D1x0bD0211D1jb0A1ed1A0771D", "0863A1706D1z54D2p04A0408D0mc0A1668D1j38A0h0cD1oe2A0l31D2g83A1bc6D18a3A2d33A1t3aD0w40A1n70A0ya7D0713D", "09f0A0g68D0c72A0o9aD18c4A0i14D2r90D2d32A2h6cD15a4A2902D1g66D2l12A0w72D1vd2D0640A2310D1neaA0vb0A0u20A", "0g82A0926D2n43D2r20A28b0A23a1D2le1A0u6aD2a10D2o36A2ia8D29e7A0004D2402A1g55A1cacD1b1aD1u02D1x42A1v1aA", "1za3A0i13D0m80A1k3cD2p62A0b10D0p43A1g19D1b27A2i9aD03d7A1r22A1007D1wd7D2ce4A0x85D0ud5D1p05A1525D057aA", "0981A2a34D195bD0i09D1i10A2q17D2pd7A1f02D1rb7D2f81D26b9A02c4A1n1bD2ec0A10b4D1b00D16a0A0ue5A1459A1550A", "0982A0l5cD0b3aD1y23D2a30A0d38D12f3A0o06D1704A0q10D2f82D2hd1A2ib1A1075D0s66A2kd9A0r62A1md1D2e09D1e10A", "0j13A1k07D0913D2qb0A1y70D0m0aD0k55D2730A1s79A0u46A0395A1g11D10b2D1bd2A1u5aA15d5D1ff5A184cD0vc9D0282A", "0b54A0p46D2n39D2q90A0d51D2p73D1a3bD0he1A2h04D1vd7D1s78A0x60A0f22A1300A1ed5D1522D05b6A0r30A07c9D0vd9A", "0h60A0q36D0ca0A2j00D2f5aD2882A2191D0e1cD1y33A1542D0z15D1017D1dc0A2ne1A1n88D0wd5D141aA2e20A0615A0u00A", "2870A0c58D1ae3A24b3D2p97A1i51A1n5cD07c6D2506D0wb3A032aD29b7A0g31A0t60D0k06A1v2aA0614D0u74D2201D0093A", "0aa0A0o61D2496D1ic1A0q7bD0mf3A1953D0y73A1j88A0i18D1p67A0j22A0rb9D1025D1vaaA1e0aD1s02D1u65D0748A2d01A", "0h54A2805D0ba1A2j52D0a87D0d1cD0jd4A0q10A1d01D0v35A1u30A0xcaD2o84A1o0aD1s70A26ccD03c4D1v03D01f2A1n2aA", "1za2A1178D088bD1332D1y80A0lf0A17d2A0920D0456D0164A10daA2r04D0050A1r14A0x84D0sd2D0702A2da5D2f34A1528D", "0h30A1a07D1z33D0981A1302A2o88D115bD21b0A2k30D07d7A0z0aD0y6aA1r65A1db5D2qf1A2l25D0tb7A01a1D2250A2e86D", "0la0A0c41D0i14D1a84A092cD0p53A0m20A2he0A0bc0A0faaD2678D0z17D1ge8A1602D0w60A1e09D1419A1p00D1080A2ec8D", "1a52A1149D1i02D2m11A1f96A1zc3A132cD2oa5D0ke5A1o07D0w04D2690A0o90D1pe0A1040A1s35D1n60A0ucbD1v78A1576D", "1i50A1a1bD2m41D1984A2057D2937A0h75D1zf2A0n29D02c9D1o93D00c9A0sd5A2k70A0t04D2o11A0x02D0uaaD1n33A141aA", "0ja1A2566D1y76A1d98D0l0bD0p44D2r26A1141D0v28D2ke3A1g41A01c6A0xd4D1u5aA1l03D0y21A2i06A0s01D1s06D1bc0A", "1280A1157D0p65A1i42D0e6bD2lc4A0g00D01b9A13f0A1820A0s04D0n04A1na4D009aA0yd0A1b60A10b0D1445D154aD04c5D", "2560A2r06D1138D0q02D2478A1x10A0a04D0r30A090bD0u82A12b1A05b4D1h96D2ae5A1ra2D1g50D1w29A1009D2e36A0198A", "2r92A2n75D0g02D2171A2oe0A0lb0A1k8aD0k01A1ld8A0v40A2a07D1w05D2kacD2g88D0r8aA265cD1hf6A1x54D2d17A1b19D", "2822A1k17D1h2bD2580A1863D0oc0A12a1A2r05D2b9aD2l02A1gd8A1x03D2929D0facD2a41D1n40A26c0D2ce0A0x55A0159A", "0l52A0m4bD1a05D1f70A0o59D2q23A0k71D19d3A1h03A0403D0n88A0210A1p00D0rc5D10d3D1m73D1d97D03b1A1xa5A2df0A", "0ga0A0l08D2q85A0q2cD2m71D08c1A0t45A1zf0A1f06A2d15D042aD01c9D0271A007aD0746D2ce9A0z52D1ba6D0v23A0652A", "0g53A0l53D2j58D0m05D0q10A2ab6A0o90A2301D1de2A0e70D1c4cD0377A1q34A1ud5D229bD1s07D0y73A0z40A0sd8A1v03D", "0cc0A1a54D1164A0j17D1i40D1hf0A0t80A0a0cD1t97A26a6D2735A0m02D0298D1s15A1u1aD0sc9D1q21A1ve9A1400A2d6bD", "0m61A2j2aD0la2A0g2cD0i47D0hd4A1y04D2o31D0j10A0k92D2229A0484D0z40A1qa9D0ff2A150bD1uc1A2k06D1r09A07e0A", "0la0A1a58D0q64A1806D1794D1102A1e34A0cd1A13f3A1g02D1k1bD2361D1bcaD1430A0030D0v38A0wd1D2270A2g86D1510A", "0db2A0i36D0h6aD1380A0a61A0l41A2f09D0b04A0ke5A1p63D0yd5D2629A2lb3D0xd8D0761D1m79A1c04D0421A22d0A0001D", "2871A1a73D1390A2a46D0lc0A2o24D0pf2A1k0aD1o26A2i30A2f91D1ub5D1mb7D1r59A0201D1100A2h9aD1452A06a9A1t28D", "0cb0A1k68D0j74A1g93D250cD2p4aD2cb6D0754D1h16D2e91A0b10A04d8A1435A1qb1D2i12D2g10D165aA15d1A0x60A1r95A", "0c82A0b69D12e1A2m67D0h25D1a3bD1i02D0i40A2dc3D0x61A00c7A1r10A2ga4A0t08D1018A1eb0A1xc5D0y90A0u30D0r0aD", "1i70A2n39D1a75D17d4A0g17D1lb2A1h3bD2917A2o32D1z10D1597A1445A1e35D0f10A0y03D0xd7D0rb8D0w37A2gf7A0nf1A", "0ga3A122cD2b88D25c0A1354A0c51D2970A2ec6D0i23A1n09D1t90A1k02A0r50A1m9aD0sc4D165aD0we4A1ve0A2g45D0757D", "2n55A2r27D2i49D2115D1f0bD1781A0186D1tb6A0a10A0l13D0v18A0c51D0ne1A0u98A1031A00b7D0wd4D2ld6A1409D1rb0A", "09b1A0g26D1751D2450A2a93A1l7bD1r35A1tb5D2h08D0kd3A0u76A1g12D0yd7D26f5A2d20D1f05A0170A14d3D2g58A1j53D", "1id1A1373D0q5bD12f0A0931D2q30A0k99D0880A2104D1y13A1866A0sb5D0v09D1639A1t75D1597A1nb7D1v8aA0y60A040bD", "0960A0j68D0b04D0he3A1f95D2a20A1z0aD27b7A247cD1pc2A0850D1l92D0q06D1449A2g19A1r00D0752D10a4A0x02A0s36A", "0i82A1i44D1k67D0bd1A0ef0A1y29D2j5bD2041A1q39A03b4A0802D2r12A1l0cD1x1aA0y17D1e20A02a2D0zb0A1u00D2gc9D", "0hf3A0i66D0t95A1o39D0844A1zd2A0g52D0cb2A0o14D2614A05acD2c80A1j70D0z06D1u22A0402D1n10A1630A0y9aD0030D", "1184A0e79D0ia0A2477D0f3bD0k35A21a3D0h65D26c0A1i11D1c05D178cD2d15A0351A1mf1A2c38D1n20A1p56A2k70A071aD", "1i41A0c48D090cD1k63A0a24D28c0A1981A1g90D2o21A07b3D1qc5D0b04A1da5A23f0A1v2aA1601D0172D0r08D1e9aA0s41D", "1z93A0946D2j19D0i14D12c0A2pe4A2h20A1j80D252cD0f02D0371A1n01A2cc1D1s37A2218A0w68A1wf0A1m20D0sa2D0uc4D", "0q70A1302D0c17D0f54A2840D1hd0A1j14D1ca3A1n22A02c2D0436A1619D29f1A2417A0s93D070bD2l97A2a8aD22d8A1495D", "09a0A0q7aD2m43D0jc3A0de3A1148D1h81D0n52A1k05D1n34A0258A1713A0309D2i1bD2680A0u8aA0s86A10c6D1503D007cD", "0l70A1208D0b41D0c12A0i65D1ae2A2p53D1846A29c4A1u12D2e05D1598A173cD149aD07baA0r3aD1v0bD1r50A1e32A2ka3A", "1i91A2524D0m71A137cD0i30A2171D2908D1l16A0t98D2c20D18e4A0zcaA1gc1A2253A2d02D1xb6A0y77D1q4aD0700A02c2D", "0p54A2m38D2j70A1102D0fb3A1f93A0v26D075aD2210A0t50D0sb7D1g30A0wa0A1bd7A2la1D1434D2haaD0uf9A01d1A2g95D", "2820A0d22D0q14D1f07D0hb2A2p67A2ba5D11e2A0720D2149D1e06A0b2cD10d3D2c84A1447A0y90A1caaD1890D00daA0w52A", "19c2A093aD1364A0p07D2m21A2ba6D2ge3A0q02D2pa1A2kb8D123cD2e40A2d40D0249A0z14D0091D2107A0u82A1s45D0y70A", "0oa1A1k36D0h74D0j80A1p55A2af3A1vd3A2008D2j30A2100D15d8D1104A2c28A0m2aD1c22D26a1D0sa7D1r69A2m5cD1uc0A", "0g80A0i66D1jf2A0924D2p51D2kc1A1n50A1h39D0q44A280cD0030D0x68A1b16D2od6A0faaD05b8D0w16A0rc1D03f9A0z2aA", "0la2A1i47D1k54A2199D29a2D1a73A0tc7A07d0A012bD163aA0sa5D1vccD06b0D2ef1A1r49D0u8cD2p04D2621A0042A0o01A", "1i71A0d49D0j21D0g67D2af6A2390A2r3cD0qb2A0446A0116D2f16A1m08D1jbcD0vb2D00e2A1s44D1u53A0320A2603D0zc0A"];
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
