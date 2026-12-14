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
var POOL = ["0cb1A2534D1z91A1h89D2j17D01d9A1b61D1573A1s54A1wb1D2f37A18d0A2a09D0yd0D1ndcD1459A075bD2lf0A0t15A0r05D", "12a3A0m45D0gc0A090aD2m82A1823D2957A1970D0e7cD2pe7A1n38D0i02A0zdaD2d20A1tf0A1x53A0s61A0120D15c8D1688D", "0m71A1b76D0k96A0904D0c30A0y30D1v29D0g22D0v13A0w9aD1mb8A1e5aD1j5cD1qb9D1le6A1sb0A1nb3D04d2A0752A0191A", "2q80A1f86D18e0A0a32D2oc2A1a07D2r30D1d17A230bD2n09D0q04D29a6A117bD0sc0D26f8A07d9A1y01A1sb3D108aA1n47A", "0c81A2803D1175D0h52A1f06D09e0A0e35A18b5A20c0A1h0aD1nabD1790D1300A2d01D1v31A0s61D2a1cD0w79D0ra3A0u1aA", "1z11A1i01D0c81A0955D2809D0dd1A29f0A2g04D2b47A1e16D2db4A0y67D0250A0s4bD2kc8D2i43D1rc2D0469A0ra9A2ef7A", "25a3A0b4aD1974A1h3cD1k83D1i06D1702A20d1A2m20A0sb1D08f1A0n11D0654D0128D03c9A1498D1n58A0440A1bb0A0zbcD", "1783A1953D0d56D0m53A1ld0A083cD1635D2ke6A0o91D0pb5A2i1aD1bf0A1a12A1g34A1518D0v02D1vd9D06bcD1ef9A0s71A", "1280A1i02D2850A1o85D1ze2A0h06D0fa8D2a36A0q04D2j0cD0129D189aD0e50D0030A07c3D2k06A0sb4A1ncaA1524A1t1aA", "0c70A1z19D0o13D0l90A1243A1y20A1j0cD1c90D1892D2je2A1xc2A2220D1sb6D2cc6A0018A15daD0z06D0uf0A0sd0A2e4bD", "0970A1115D0823D0m57D29c6A20a7A0o1aD0f60D2pe3A2oa4D1t6aA0735A1s40A2eb0A0211D2i17A0x08D1h79D21abD0049A", "13c4A0b75D2ja0A2528D1i00D2a44A0q2aD20e1A0g12D1c12A2166A1ud3D05ccD0sc1D0w84A16caD0034D0u3aA1n98A0ze8A", "0b34A1a0cD2i36D0k73A1z68D1y06A0ue8A12c1A0l21D0vb6D27a0A262aD0wc3D1e63D1w41A0198A1j8aD1xe2A2204D0s20A", "0g60A2j11D1i40A1791A1808D2183D0j69D1a0bD0717A2nc5A0s24D16a8A00cbD1v23A1jb0A1003D2cb1D01e6A1sc6D1ef4A", "0c61A0l57D0pb3A0o0aD0g03A0d31D1cd3A2p33D0kf1A2445D2h37A2c69D0706D06baD1ua0A2b96A16b5D0ue7A0s2cD10daA", "12c0A0h67D0g70A1920D2353D0de3A1fa6A2145D0p45A2cc1D0m20A1r7cD1g1bD1u40A0104D2e04A0290A0zc3D1n8aA1x01D", "2851A1a53D0917D1836A1382A1211A0e85D1kf5A00c3A1s02D2b79D2ga0A2a91D1j30A0sb9A1ubbD0751D0r5bD1q1cD1nf0A", "2512A1102D1z71A2j79D1240A1866D0864D0of3A2ac0A04b9A01c1D1y9cD0ua0D1q20D1n39D1p39A103bD0ze0A1ba6A0w00A", "0m92A1157D2nb5A0o53D0hd1A1z0bD1f05A2152A2r35A0269D26b0A1td6D1ma0D1ebcD0z75D0w71A1nc4D0r61D075aA0675A", "1ic0A0g67D09a1A0m15D1fe1A1230A1h01D2115A2ff7A1ea3D1s7aD1t01A1x0aD2eb0D2g50A0u2aA2a2cD2d72A01a9D1539D", "1i71A0m18D0ja0A2q75D0c1aD0872D2n54A1l31D0pe4A1u1aA1wd7D15c0A0yd9D1t7cD2240A05b9A0435A0105D1n23A0003D", "0c31A0g11D2860A1k6aD1a94A2967D1zd1A0k10A1qc5D1sb2D257cD2eb6A0y19D0z27D1w19A0v84D08f3A16caA1c05D1n90A", "2891A1171D2qd0A0l05D1a57D0g23A0z89D27f0A0e0aD0s04A0rb0A0j0cD14c7A0252A0u13D0y42D0608A1673D1n6aA2b9bD", "0b64A0p56D2085A2h8aD1ga2A016cD1o93D1nc8A1pc8D0sc2A07f1A2i14D0i10A1u01D1c08D2e47A1ff5A0y52A0352D0r68D", "1i80A2806D0m34D1104A0p62D1ac0A1740D0j0bD2f59D2408D22c8D05f6A1m4aA02e8A2iabD0v25A0s40A0xbaA2d12D1s10A", "0l61A0b61D285aD25b3A2m15D2fd7A0o22A02b3D0443D06ccD1612D1q68D0x90A1sb5D0u9aA0007D03e0A1407A1510A1n43A", "0qe4A0j75D0970A1903D0g21A0l5cD1d42A2r70D1z1aD2kc2A0rc2D23a3A0758D2q01A1e90A15d7D1xa8D1651D1naaA0uc8A", "0m42A1z04D2747D2i70A1i1bD0oc6A1703A2n60D1w06D2m79D10b0A0re9A1q29A1ub2D0vd2A1hf3A0522A1db4D2629D07b7D", "1ab1A1i05D1283A1837D0h0bD2q10A1m1aA0o92D1dd1A1h39D2ef1A0t02D2d42A0ud5D1v10D22b9D088cD1050A0xe7A1s64A", "2ja3A0g53D2537D0i53A0e09D090bD0td0A0p71D1p16A1maaD02c8A0z85A1ud5D14c8D1g33A2e13D0s35D2g20A0709A1ef5A", "0g60A2535D0h33A2f3bD1lb1A2j11D1109D1y57D2310A29a3D0cf0A2rd3A1n40A2ob7A1v9cD1b17A0yd8D0sd0D02bbD0z83A", "2861A0b0aD1y03D2584A0d41A1961D26e0A1d28A1s86D1x67D247cD1pb6A1711A1la3D2e01D2b0cD00b7D0zaaA1od5A0x08A", "0982A0q28D173aD2n21A1874D2hd1A0e26D0b02D1qa1A0r42A0k01A1470A2g5cD2cc6D1691D20f5A1e60D06c2D0s3aA2lc6A", "0m40A0c24D2564A2q20D0d16D0h1bD1z02D1e3aA1d08D06c3A10c5D1ye1A0s68D1s99A0001A2kc1D0y24A0ra6A049cD0zcaA", "0c80A1960D1749D2md0A2n24D29b0A2806D2h42D1303A0s49A2ea9A16d6D0w22A1gabD2669A2o26A0rc9A1409D245cD01b3D", "1ib1A2531D0m68D28d0A0k31A0o6cD0v80A2716D2016A0z24D1qa6D1af4A1b63D1655A038aD0w8aA2409D0485A1e49A07d0D", "25d0A1957D2mb4A281bD1y66A1783A2j03D1370D2n21A1v49D1801A1p43A14baD1u49A0n92D0350A2005D1030D0zf0A1675D", "1z53A0g55D08e4A0a4bD2q03D2l10A1177D2ba3A1h11D2029D1y25A0ra3D0yd9D2kc0A22c2D0391D2eaaA1m8aA0xf0A0w75A", "1i61A0c4aD0l22D092cD0b24A2ac2A2l04D1d01A060bD03a7A1790A24a7D2ne0A1v4aA0w57D2d16D0s40A0x20A2e80D0788D", "1i41A0d37D1z42D0l25D2h20A2n0aD0n16A2ac5A02caD1o2cD2ff7A0u61A0ra0A1r9bD1523D1td2A01a9A0789D1680A1n04D", "0g31A093aD1364A0m67D0cd1A11b3A1891D1c31D1b91A1r09D1w33D1sf4A0z6cD0w18A1685A0614D1v70A0r27D0514A0202D", "0m20A0l06D0k53A1i49D2l04A2nd5A0p8bD1a00D03c7D1j93A1l74D1e43D2eb3A01b3D1469A1q76A0s49A0z02D1sf6A2d1bD", "1zb0A2a50D2p87D0ed0A0d39D0q42A2113D0n95A1c78A2f05D15d3D177cD0804A1qa4D0r70A24f1A1x27D0611A0592D07daA", "0l40A1z20D0h1aD2077A2n05D2r94A0203A2433D2k18D1b99D1ab2A1520A1gb3D0ie0A0v62A0r01D1nc1D1p4cD2i27A0s80A", "2872A0o28D1z34D0ec0A1b31A0d0aD1sa3A2cc5D2602D2p2cD1f52A20e1A1u19A0810A2d06D06a0D0r9aA039bD1072D1w36A", "1i90A0m0bD0c39D1y35A2a42D0a06A2076D0t94D0uc2A0474A2j10D1e54D2cb9A1ue4A0v54A1657D1wacD0s69A05d8A06d8D", "0cc1A2a92D2m91A0k97D2f99D0d08D1f36D29f0A0z17A2h51A2eb4D2q04D2020A2l78A1m51D0r03A121bD0w2aA0400D1x70A", "1z30A2j38D2q06D1904A0f23D0hb2A1793D1ae0A2o87A0zc0D2l01D0r91A0870A275cD2ba5D1g5aD1p0cD1u00A142aA1t52A", "1350A1i47D1z15D2m14A2q0cD156aA0o3aD20d5A1953D2n31D03b7A2rf3A0533A0x07D07d9D0wb2A1vd5D1na5A01d0A0009D", "1971A0l02D0a14D1o68D09c0A0ha4A0d6cD1se9A2010A2654A10b3D0t10D0vb1D0434A0z17D1te0A1x90A0r8aD166aA01c5D", "1290A0c11D1i41A1719D0e0cD1f23A0k64A2384D18d1A0wd1D2nf1A1s70A15d7D1v87D2p99D0sb9A049bD0yd5D0zb4A2ke9A", "25b0A0927D1940D0c42D2r74A1846A0q2cD0f22A2p09D2d7aD2205D2g90A1jb5D2mf4A1040A1s03D1t18A2652A1695A1rc9D", "0930A0l0aD0g73A0a76D0e55A1264D0c12A1c20D1x98A0hf1A1ld0A1d91D17d6A1e32D1s04D050cD2d7cD2edbD26b6A0050A", "2a61A1o26D0852D1z22A0a44A1ka0A0g19D29a4D2mc3A13e1A1sabD0y79A0703D0f81A0j00A2ka0D0x6bD2d00D1n98A1e0bD", "1fc6A2n67D0o9cD0ia1A2992D2a73A2jf4A1104D1840A0911A2232D0v08D2l0aD0t40D10d2A15aaD0069D1x89A2e3aA1469A", "0l70A2533D0m35D2lc4A0t59D1b59A2m41D1f0bD0529A2cc4D0v08A1rc8D0398A0ne7A1m67D29e0A0sd0D1udaD0rb1A1g32A", "1z80A0c56D1k65A0f73D2ac2A0i1bD1f08D2l51D1a01A25e2A1ta2A0x26A15c2D0104D1p89D1n22A1e47A0u1aA1x22D0rcaD", "2mb4A0918D0k55D0e4bD1191A1g51A1h26A1d91D2b13D0y47A1b20A22d0A2lb7D1v11D2od5A2rf6A1edaD1m6aA0uc3D0006D", "28a0A1i48D1a74A0i32D2356D2pd5A2rf4A21a0D0450A0q1cD2g32A2e25D0o00D130aD1464D0308A15c2A0x08D0y16A1x2aA", "09c0A114aD1260D1y86A0i18D1h25A1nc9D1ke4A0n46D1x06D2941A1w80A0ka2A2g34D0u31D253cD1t84D2p02A1g62A1468A", "0j81A0q08D1371D11d0A1gb3D0g53A1o23D1s40A034cD0z21A2mf3A2016D1914A1t89D0x0aD2gc7D0y7aA0k7bD00daA2k35A", "2871A0903D2n21D0c59D25e1A2l00A2ac5A2f56D1e91A29abD0vc3D0q23A2e07D260aD1t98A1b59A1m09A2r50A22c1D0015D", "1770A1811D1h30A1365D2073D0c11A1fc0A0i92A2gc2D0na0D1489D089bD0r50A1bf1A0yeaA1697D270aD0149A0w07D1sc9A", "0j74A0l2aD12a3A0p17D0ic1A0o2cD2227A0t34D1793D2d31A1d50A1013D1509D1971D2pacD1x40D1n08A2rf3A1680A1p11A", "0l30A0d25D0c27D2397A1h9cD1103D1r0aD1369D2m01D0y18A02c9A1511A2pb0A1g03A0xa3D00b1D0u90D07faA2e79A0pe2A", "1ic1A2j7aD0g65D09f0A1z3cD1352D1836A1meaA1u36D2108D1p80A2k74A2l70D0y44A1w3aD0606A0wb7D0r34D2g99A1q18A", "0m83A0b5aD2i55A0fd5A0o3cD2ha5D2043D1u62A2fb0A0sd9D1y48D0xf9A1150D0n26D03e2A2g23A26b9A1041A0503D1421D", "1i81A2q88D0j0cD0aa3A2541D2hd5A0p50A0df3A1b35D016aD1vc0A063aA0b04A0768A1pa5D1ec2D1x84D2d32A0yc0D2pacD", "0961A2q3bD0k64D0g42A1bc1A1h91A1s46D1d07D1t9aA0522D2f96D16c3D1j62D2e05A04e0A24d5A0zb8D2d26A06b8A0s09D", "0q51A2p53D1k08D0g11A2846D0ic0A1cb8D27f7A0391D2472A2b37A0e2cD1e6aA008aA2696A22c4D15e2A0r03D0s01D0741D", "2mf2A2859D1zb0A0916D1i21A0g30D1304D1712D2pd6A010aD0r18D1o0cD1478A0w90A1l98A1n9bD0760A2ga3D0z84A15d2A", "0ma1A0g52D0qd0A2474D1o8aD2l50A03a7D1pc9A0f03D2b02A2533A117cD0e00D1688A200bD0a26D2r09D149aA2d09A1m65A", "0l42A250aD2j16D0j60A0q2cD2740D1h68D0g33D01b8A0v07A0ob0A1jaaD2e6aA0ie1A0sd1D0xd7D0udaA00ccD0r92A1d12A", "1260A0a07D0860D2216A0k09D2845D2384A1609A0z87D2kc4A1ja7A0l42D1n9bD1pa9D1o0bD1b49A0540A1re0A0190A0sc7D", "2871A0l06D0g69D2o04A1fe3A0893D2026A0t61D2a5bD0fc2A0455A0o30A1n23D1v11D01f9A1cb7D1sccD102aD0ub9A0r10A", "1i61A0k3aD0c23D0i82A0f37A03a0A2d38D0u17D0421A1d16A1r42A0891D1f87D1n02D1v51D0sa6A2be6A1te0A2cb9D1pbbD", "2n74A0e79D0c05D1101A0i40A2b91A1s31D2f22A0dd1A1e7bD1ud3D0zb1D2lb8A2rf1A05b1A2dc6D1t61A155aD0u29D2283D", "1z43A1i49D2q0bD0cd1A1375D0m17D0t04D1y00A0k91D0q63D0717A0zf5A2300D1bb9A1tf9A1020A1u61A1x95A0u9cD04c7D", "1z80A0h03D2j49D0c12A2855D1ya0A2q30D23d1A0t30A1d57D0n1bD0y3aA2dc1D1r08D0rc7A2af3A1mb9A1t06D2e9bD1579A", "0h40A0q16D2n75A1o04D0j4aD0mc1A1f02D1k40D186cD1la5D1373D1s28D0wc7D1ge7A0520A0ya8A1x24A2228A1602A1re0A", "0m91A1z19D0h22A2562D0p06D1d70A2002A2i85D1ge0A0397D2623D0bc4A21a0D0149A132cD0rc8D1t55A2e78A10cbD0y41A", "0991A2j79D2m34D0q71A20e4A2k6bD0c30A2ed7D1010D0m62D1jb7A0zd1A1wd5D0y18D2f06D15bbD0sb0A00f0A2l03A0710A", "0h31A1c03D1806D0k02A1j62A1z08D0z77A0096A2a97D1q52D1e80A1kf4A0dd1A2jb1A0v58A0u94D2750D092bD1nd9D2db3D", "09b2A1d98D1jb3D08f3A1ld0A0g2aD1bacD1595D2o57A2c29A1z72A1723D0n32A0115D2k48D0451A18d6A060bD0314A22c1D", "0i91A0g09D1763D0c42A0216A2d22D2575D26e4A2720A1900D1l77D0f0bD1646D1573A1000A0sb7A1407D1c91D2ed0A0329A", "0g71A1154D0c52D1309D2337A1y37D1nd0A2k2bD2dc4A2r13A2hf1A0xc7D0w52A0o80D0y33D2494A0431A2ld7A1sbaD0101D", "1i91A1o7cD0h44D2m67D0153A1ab1A22b9D1n76A2511D1110A2408D0q2aD07e5A0036D0r04D1jb1D1u08A0s5aA26d0A0u3aA", "0980A1378D0b35D0e40A0l0aD1ae2A1s19A2o81D0362A2l0cD29a1A2cc4D0620D15aaA1n58A109cD1ec6D0520A0r38A1u62D", "0g81A0k52D2450A1y10D1978D2fa4A23f3A1qa6D0i0aD1r19A1c57A0p34A0784D2i10A0uc4A2ld8A05baD2c07D1n0cD2o04D", "1za0A1133D1947D2j70D0p41A2767A0y73A1g06D0va5D1h86A1616A2c21D1e6aD1td4A2r8bD0nf0A07e9A1xa9D1w4cD0r24A", "13a0A0d22D0l31A1104D1909D123bD2q57D2h80D2o06A1ncaA1s72A1m02A1pcaD2jf3A2gd0A0z26D15d8A0295D0366A2ed1D", "2841A0m35D0qb0A27a3D082aD17e1A0a18D0k81A0233D1t71D0462A2lb7D2914A2c21D0w20A0s04D0n78A0p6cD1c00A1rf7A", "2890A0c38D0k34A0o95D1372A2050D17c4A1p24D01caD0e53A0207D1re9A2bf1A1h15A1f8cD1bc2D0sc0A1e93D1s21A0z12D", "0i71A2m76D1ha3A0h09D2034D1y30A0347D2227A0cd2A2b9bD2kc8D0459A0n51A2j03A0z3cD0rc2D1sc4D1921D1e90A0sf8A", "0d82A1332D0a50A0k59D2ma1A2n00D0y84D1y10A1459A0703D0x67A0fa6D0206D2lf3A042aD2qd0A2gc1D1l38A1k8bD01d9A", "1i80A0c50D1144D2809D1324A2a56A0b76D1p07A1sf4A1u50A1x8bD1682D0705D2rc6A1n31D2dccD2630A01a4A0603A001bD", "0h60A0j47D1140A1a92A0b7aD2f95D1c08D1d93D2m10A29f7A0y06D0x03D1b44D2k60D05e4A257cD1ed8A1638A02c0A0rbaA", "1i40A1239D2rb6A0q10D1h66D0a2bD2542D1y04D1j24A0x95A0facD03a1A0rc0A0hf4A1x07D0v02A0s82A1p07A1n26D2kc0D", "19e3A095bD0ia3A1k54D1i19D1f35A1lc1A0376A2207D0801A2f02D2630A0y25D1756A15d6D0o30D1663A1n80A0z72D2cc3D", "1ib1A2n77D1kd5A2191D0m24D1d30A0c5aD1r79A0361A130cD2l94A1tdcD0t11D0129A02b3D0724A1y56A0x11A2709D2e62D", "0992A1217D1852A2h14A0m69D2f92D1335D0yb9A1rc1A2nd5A0ef3A0a3cD2g19D07ccD2d22D2e29A0w0bD0v30A1n9bD0r0aA", "0ib0A1945D2798D0h54A1cb0D2a08D0g00A0u85A00e0A2n3bD16d7A1e9aA2h90A1l71A2p23A10b3D1x52D2900D0y06D2204D", "1z33A2q09D1326D0p50A0e93A1950D0318A1g42D25c0A0714D2193D1bb8D1wb8A01c6D1072A0we1A2l2cD1412A15e8A0vbaD", "2880A1160D0j45D1928D0ba2A1736A2e3cD1w63D1ec3A200aD1v0aA21a9D0se0A2g06D1bc8A2r10A14c4D0nbbD1m5aA0wf7A", "2891A0g61D1hb0A1i09D0n18A0p0cD0j31A2p16D1s13D0od1A09f1A01caD1458A1x75D0054A1md9A1077A2l01D0283D15d4D", "0qa2A0g5aD0e65A0k08D0t74D1yc0A1s37A0p84A17e4A0860D1p07A2n32D1445D0230A2210D1mc9A2p1cD0303D0113A1qc5D", "1a84A2j09D1334D0ta1A1727D095bD0af5A2rd5A1p82D2l41A01a9D0l00A0431D0080A1wb7D1e70D1539A1086D0y57A0r25A", "2851A0a3aD2036A2d06D0k01A0b58D0tc7A0201D0934D14a3A1x20A1j72A03ccD0r98A2pc0A10b1D2k09D1r18A1q56D0nbaD", "1i60A0g48D1261D11a4A1y05D092bD2r40A0224A0d00A29c6A2l01D1b85D00f0A03c0A1w81A0r09D2kb3D0ne3A07caD10d5D", "1i61A2m21D2846D0j43A0t84A19c0A2ba4D1wc2D1s1bD1ta6A1p6cD2629A0k21A1xc8D0y04D1ve0A1701A0s48D0r91A10c0D", "1z93A0j76D0944D2742A1y02D087cD1qd1A0i3aD1w5aA1tf6A0zb2A2r78D0m20A1v25D2i02A16c1D2c00D15caA0sc6A0009D", "1972A1744D0p12D2b56D2j3aD0b20A1f00D1407D20b7A1t48A2e5aA0o3cD0r9aA03b7D2rc1A1006A1he4A1u68D1xc5D2g93A", "0l31A2m06D1222D1ib1A2n7aD0o13A2190A24b5D2097D1l8cD2a56A00b3D2k58D1r0bD0a40D27f0A14d5A1x60A1ed1A1td9A", "0p75A0916D0qb3A0b0bD1h56A1190A1b71D2j13D1gb7D2k29A17d3A1x11A1sb9D1e51A2g15A2qf1A0y9aD1v31D1638D10d1D", "1i61A0933D08b2A0o2bD2h27D2b86D2r19D26d0A0h01D0445D1p24A2e49A2790D0ed5A1ucaD1k01A0n95A1e20A07d5D158aA", "0c71A0m07D0o14D2a42D0d69D0497A2p44A2qc2A1h16A18e6A0xc2D1t1aD2d1cD2k95D1f8cD1b90A0r80D1w22A0u40A0se1A", "2j91A0q74D0af3A1i06D1f25A0k72D0f59D1yd4A2d44A1r0bD0wb2A2ea9A1b09D028bD0n58A2470A2k41D2603A0sb8D1q03D", "1i81A0j0cD0m1aD2ra6A2q32D0841A0944D1f06D20e1A2fc4A2n00A2dc1D1068D03abD2c25A0y6aA1udaA1edcD00faA0sc8D", "1i51A2q02D1247D29b2A2fa7A1f92D207bD0td4A2i1aD0x29A1035D0112A2k70A2mf1A1p91A0z04D1m99D0yd4D0s00A0ud6D", "0ja0A1373D2525D1z82A0fe3A0e4bD2i35A1s80D1w67D0n41A2o03D1m6aA220aD1hc1A1tc1D0s65A2p21D2400A2117A0w79D", "0h63A2567D0o09D0ed1A1k05D1p24A1ga1D20a4A0k1bD0yb0A1ba4D2d86A2242A1ma9D1td5D1d48A26b9A1jabD2k63D00eaA", "0ca0A0g31D09c1A1129D1783A0834A2d56D2914D2458A0o4cD1u40A0754A2l07D1k10A2ec9D22c7D0y02D1tc5D2c07A0sf6A", "2551A0957D0ib3A1719D0q44D1gf5A1z13A279bD2c05D2m51D0499A1w49A1q07D03d0A1mdaA0yd0D0003D167cD1sd5A1t86A", "0l52A1125D2j07D1805A0b52D0mc2A0c49D1d4bD1ja8A1u81A0zb6D1sa0A2d27A1f31A0y21D1qb4D0x13D04cbD1n60A07d0A", "0ja0A2o96D1a68D0b50D0o76A2a74D2p3bD0l31A0952D24f1A2609D1x19A0z26D1n12D0nb8A0s34D16d8A1p12A2d52A15d4A", "1z80A1234D0e49D2a66A081bD2i40A20a1A0211D1611A0k26A0562D2bc3A1wa1D0357D1xa9A1t16D1l9bD1403D2edaA0749A", "1zd2A0g52D0i52A0p07D2n05D2590A0822A2470D090aD20b2A0279A2o6cD1t39A2ec8D26cbD0w03A0309A2lb4D0012D07e0A", "0l62A1266D1912D1ib1A0c3aD20d3A0qf4A0g04D2h48D0o3cD1410A0t24A1580A1g00D1tbcD1r60D0s03A1030A0708D0y86A", "2jb2A0o5aD2oa7D1i12D2i71A2532A1754D1659A2qd5A14dbD1taaA0n12A1na0A0880D2k0aD0v27D1j05D06f9A22e0A0wd5D", "09a1A197bD0h36D0b80A2ne5A1h51D2m08D0o15A1t51A22c8A1566A2c38A1p1aD1ea3D26c2A0v22D1v20A1000D1m05D1qc2D", "0c72A1z1bD0g68D0hf0A0da3A1314A0k32D2334D18c4A1n16D1e66D0e80D0209D1va5D0780A1gb2D145aA0x40A15e8A0y60A", "1ia0A0d2bD2pa1D0k66A2843D2m06D1j80A0f24A1hd3A1xd7D1t05A0709D1y20D1qc5D1r59D1009A0s46A2la9D2460A0r4aA", "11a2A1975D1367D0929D0184A1da2D1459A1nd0A2560D1o23A0v13D1rd4A063bD0r08D1b41A2a06A2270A1627D1t62D1v11A", "2q25A1f1bD2j29D2a53A21a7A0954D0nb0A1a51D19f1A1qa8D29c6A0146D0sb6D1r78A0607D1gabD1x60A1e74A2e8cD0507A", "2870A1a36D0db1A0c58D0p10D1i22D0kd5A2144D1698A05f7A2458A2o0cD2g29D1ed0A0409A0w92A15dbD0s28A07c0D00d5D", "2q85A0m09D0g65D2rc0A0h4bD1q28A27f3A2h60A0u43D2f11D0p03A2aa1A1m60D0005D1j40A1vd8D1ud8A2dc3D1rc1D15aaA", "0i83A091aD0b16D2j50A0g0cD1f88D2nc2A0j20A0m40D1cb4D02a2D1lf0A0702D1re6A0sbaA1ubcD1m14D1400A1x5aA0319A", "0m82A0d68D2p56D03d5A1z03D1o20A2660A2h00A2af6A2db5D1421D2r4bD1y50D1666A15dbD2l48A1l19D1d28A1x0cD0te0A", "0d61A2j0aD0980A2l27A1205D1t89D1683D1505A2a70D1840A1w21D0fd0A2ed1D1m7aA1y67D0x21A1vc4D1n4aA2618D1xf0A", "2880A1909D1k55A1z42D0gb1A2o50D0a3cD1c35A1hd2A2l60A2619A0v27D2ed7D0x15D1gf7A0222A0w0bD0u77D1502D1407A", "0qc4A1147D284bD0p61A2341D0da3A2980A0vc4D2m03D0yf3A1j32A1f03A0s85D0649A1r10A1407D1v79A0z01D1509D0uc9D", "1134A2836D0bc0A082aD1o68D1jb3D1961D1e94A2671A0q0cD0ue3A1590A0o14D0e12A1v0aA0418D1b41A0nb8A1l9bD0s21D", "2852A0j22D0l4aD1oc5A0f76A2f97A2424D0vb5D1pc7D0t24A0nd1A0128D1009D1r81A2n04A1584D0u56D1vc1D1ea0A1mf7A", "0m62A1332D0954D0g07D0q10A2mf0A2jd2A1yb4A0h1bD2f39D2h30A1e50A1680A1o70D0737A1qa6D0sdaD2205D1vfaA1b03D", "0g52A1k2aD1114D1z73A2m90A0i40D0db0A1sb5D1f20A1ad2A0r2aA1g0cD0x02D16d9D0016D0t08D1500D1416A1v08A04f6A", "1281A2n42D0pa0A1h39D21a6D27c5A0b07D2m14A1c61A2635D0oe4A1e04D1z0cD1m40A07a0D100aD1s21A1v02A0y02D1n67A", "2ra1A0b45D2a83A1a71D0827D13c4A0g09D2g09A1726A1s49A0j2bD2h40A04c6D1vc0A2of6A0se4A0322D0u63D1tbaD0zccD", "0m52A2j09D1k06D2852D1fc0A1y11A182bD0t90A0ae0A14c5D1j32A1c70A0203D0ua6D29b6A2i20D2208A0r87A1vabD2db9D", "0982A0h0aD1a15D2j62D0ib1A2i17A1l61A1naaD0l5cD1b37A2d07D18f6A10d6D0f40A1t55A1ua7D0721D1ve1A00d9D1613A", "0992A0g07D1a25D1775A1k03A2a82D25c0A1u27A0w33A1vb4D0j7aD18e5A278cD1950D2247A0s3aD1b33D0r41A1ne1A1xc7D", "2890A1z06D2n14A1919D1a70D2pd0A2541A2h72A2b9aD2if0A2l98D2g69A034bD1031D15aaA0sdaA04b0A1e9cD1x04D0ydcD", "1i60A0q41D0a5aD0g93A1cb6A2p23D1y05D2q8cD0o15A02b9D1r20A1dc0A0448D23e5A260aD0s43A0w84D0n01A1539A1s97D", "1a94A2m59D1260A1k3bD0k22D0x30A1n50D2qb3A09d1A1y05D0w45A1j25A0007D1010D1xdaD29a1D27f0A2205A164aA1vb3D", "2jc0A0b64D0p83A0de0A2b56D2n28D2r92D2l68A0832A0e02D2300A2d48A0q40D068aD0j5cD0x4aD1e40A0s2bD1v2aA00daA", "0o81A1y52D0e26D2324A0f84D1zd3A1309D2k50A0y31D0p05A0r50D1p68A100bD0z89A1gb9D1ff4A1w31A2r9cD02b7A16b7D", "0k60A1o05D0n13A0f66D0233D0qa3A0384A018aD1884D1ld3A0810D1c35A1028D15c7D00e7A2e20A0v42A2g89A0x69D2b4cD", "09a2A0d48D2rc4A1l7bD0892D0i41A1s86A2h1aD1044D2kf0A0c20A07c0A1pa0D1n02D1c41D1w64A1x02A0400D0s23D0y70A", "1a52A0g24D0j90A1f09D13b3A299aD0ce1A1k20A2a00D1c80D0800A0xd3D1q42D0009A0sc0A2076D1n0bD10d5D1v76A1x72A", "0g21A2824D0h18D1ib1A0l12D0j5aD1y56D0a9cD29f7A1qd7A0047A1x06D0181A0sb1D1ud1A0y60A2d40D070aD1l03A2e5aA", "1ia0A0c29D1d76D0h53A2o62D0j50D1f07D1b05A2k88A06c8A0f0bD1hd0A2p03D0z32A1x84A1rc3D1n0aA2jf0A0484D1t45D", "1aa2A0907D0895D2n20A0d03A0g6aD1ja2D1l44A25f4A2474A1c12D2b0cD0200D2c39A2j7cD0ycaA2dc5A0s2aD0ue0A1xc0D", "2j94A2564D2o60A0b38D17e4A1f6bD0x47A0j01D2r21A0y7aA0406D1hb2A1443D0892D1ncaA1t06A1c00A2db7D2cccD1u45D", "1a24A0927D1846A0g83A2q89D2804D1102A2r8cD1zc1A1653A01c4D2ec2D1g02D1n67A0r20A2b20D2lf3A1j81D1u90A0u6bD", "0d23A0g1aD0ia2A0b08D0h50A1375D2o14D1780A2770D2ae5A15abD1k2cD1hc3A2205A0y83D2p00D1x68A04c3D1610A1nd1A", "1i61A0g08D1a40A0h1cD0813D0q11A0c4aD0dc3A1g41D03c6D2kf5A1d94D0796A05e9A0y65D1e80A0xa9A1ja1A0z20D2oa1D", "1i50A2a51D2r08D1fa1A1k06D0o1aD0a73D0qd0A1xb8D04b8A2303D1qabD2180A0y99D1l10D1b79A2e38A1e2aA2k01A0r98A", "0l62A2m25D0i07D0h3cD1a1aD17b6A1903D21a8D0180A0td6A0qf4A0u06A1q19A1wd4D008aA0k30D1p01A1t01D0sb6D2ce1A", "1z91A2n74D19c4A2p8cD0k31D27e1A1117D0o15A1sbaD1j69D2644A0r70A150bD1d09D1q15D1ee8A1030A0s12D2e11A0376A", "0ba1A1944D2j84A1k18D0k60A1806D0g21A0l0cD2fa9D1ze3A2ac6A0t01A1qc1A1n82D2e2aD1t50D0x01D0ud5D050aA0642A", "1i60A0g08D0i56D1k13A19b0A1f01D285aD11d0A01a9A2336A0a8cD26e9A2p40A1b64D0u92A00d1D1s33D1005D0yd4D1uf3A", "1i60A280bD0t64D0i12D1c12A0b39D1q96A1k86D0ve3A2432A0h00D0189A2cc5A1wc3D1p09A1615D1hf6A0r57D0ua0A29a1D", "2j70A2i35D1763D0b44A0r92A2n2cD0jb3A0nb8D1ze1A1a0aD1n99D0t50D0196A0i03A1bb1D147aA1tbbD1w50A2k48D0628A", "0952A2833D0a91A0i61D1f05D1c25A1h07D2g2cD134aD1if0A24a8A1y7cD2e19D10d7D1pd5A1513A0678A1eb5D0005A1j70A", "0me3A0j74D2q93A0q3aD0i08D2o35A2g08A14d6D1b86D26c1A0315A0zdaD239cD0116D2fa1D0t70A0k13D0u22A1v53A1l66A", "2m50A0l24D0d33A1z51D2jb4A0j6cD0b71A0k0aD2408A15b7D22d0A1y93A2d06D1g10D0rbaD1td6A1xd6D0020A21f3A1e02D", "0j81A0e29D2m57D19b0A1f53A0ta0D1la4D2ad6A2233D1721D2925A2n7bD2649A2b0cD24b2D0y06D0r05A1wf0A15d0A0wbaA", "1953A1f0aD2r05D1304A2527D2891A2n41D2a7bD2l99D18b0A1o93D1476A2qf2A0733A0s29A15b6D1wb0D1cc8A1x40A1u74D", "1f30A1i14D0901D0mb3A0t54A0a9cD1d8aD1va0A1178D0x73A0047D1sd6A25f4A1r06D1ba0D1w94A0s39D2e01A2r05A0y0aD", "1982A0b78D1o35D0l13D2rc5A2oe5A0i13A267aD1j35A1la6A0y61A2a1cD1wcaD1r09D0n58A0320A1041D0400D00b2A02b2D", "0i81A1z17D1f35A2a8aD2pa3A0o0bD12e1A2g81D0g23D0z55A2e9aA1ud2D0330A2r01D0rc8D1r15A1o29D01b9A0w7cD1m0aA", "0i81A1143D1z48D1326D2m24A21c5A0561D2la0A240aD0na8A10c5D1n07D2a6cD26c0A2de2A2i90D031cD0w41A1q04A0661A", "2872A0e2aD2524D27a3A1950A1qa7D1320D0tc4A2e30A2m0cD1j46D1bc9D2p23A18f3A1n06D0sd9A1vdbD0004A0v09A0772D", "0992A0b12D137bD1z61A2jb4A0k95D2qd5A1j39D2620A1o17D29f3A1m10D1u41A0134A1y15A160aD2c49A22c3D1455D1w3cD", "1150A2n50D1706D0e24A2b02A0m52D0qd1A0j78D2k19D22c6D1ub2A10a0A26b8A0f7bD2454D007aA014cD06a6A1g11D0s31A", "0l61A2j6aD0q45D2o40A0k32D09e0A0a09D1t29A0tc3A1ja8A04b1D0h7cD2294A1524D1q49A0p03A0788A1bc3D2410D2g47D", "0d80A2j29D1962D0e65A0m60D2q25A0941A25d2A1ja5D0v0cD0u0aD1034D0zb4A2ea8A1s21D2667D1d06A1vcaD0yc0A1eeaA", "0m62A1a65D0l19D11d4A1o8cD0c21A2541A0p62D1l97D1b21D1pc0A1890D1n03D2edaD0001A051bD0wf8A0y81A1688A1xa5A", "0d52A1k03D0i49D0gc0A04a2D0s35D1ha6A1s70A1m12A2a84D0xa0D1ne3A26c7D24f6A1g76A278bD2257D2p33A1e17D0v17A", "1z41A0942D0h70A2j0aD0o06A2574D1i0cD2a50D1h24A2oc4A0368D1o96D07b9D01f6A00d0A2dd9A1udbD0s8aA1j01D0x10A", "1zd0A1i38D2i97A281bD2j30A0zb4D2320D2r73A2q52A2cc2D10b6A1x29A0ta0D2k25D1e09D0v16A074aA2d32D0sd6D166aA", "1o60A1106D0m41A2j0aD1k10A0c28D23a4A2561D1hd1A1sc4D0af2A1n03D2281A1va0A0s8aA2g8bD1m01D0u0aA2a0cD2o43D", "09a2A0c1cD0g68D13e1A0kc4A0e73A2j04D0d20A0u56D1h00D0q03A1l48A1w22D1j53A1u3aD03c1D0rc0A0782D14c4D0680A", "0d40A2n35D1923D0i82A0p67D2i01D0g0bD2r26A1ob6A2ca9D0facD0w10A0509A0s69A0hf4A1e28D0r49D1sa0A22a0D02c0A", "2862A1214D0l32A0g32D2792A0e11A2rc2A2lb6D1q1cD1r06D2fe6A1050A06dbD1c69D2330D0ub0A1488A1ba8A0r6cD2e2aD", "2m41A0l34D0aa0A2b32D2496D0d09D2n15A0mc3A2960D0489A070cD1v39A1s59A0tabD0wc8D2p37D147cD1xe7A0rfaA1n77A", "2m90A1k70D0l32D0d50A12d2A0f88D257aD2476D29f5A0sbaA2l30A2i17D1l25A1wb4A05d5D1p79A2b2cD1q01D2d9cD1410A", "1i71A2526D0g6aD0d31A1k53D1958D02a0A12f2A0h2cD00c1A1e19D2401D1jb7A2e10A0ad6A1u17A2d14D2280D1x96A10d4D", "0ja4A0g38D2831A0p31D2p50A0d66D1pacD06caA1984A1l0aD0ae4A1613D0017D1511A08c0A2215A0nb0D0r57A0y6aD1q5cD", "1z51A0m49D0d82A2q76D0oa0A0hd4A2223D0b21A1y90D00d8D1ub8A1e07D2gccD1qe0A2403A26f7A1445D1r73D0vc0A0r8bD", "0l81A0b72D09c2A1a25D124aD1h50A0ee2A0t47A2313D2008D2d2cD1678D2r10D2k27A2eaaA1gacD0za1A00d0A24b0D1104A", "0i33A1116D0a03D1k0cD2q93A0g50A257aD1893D2be1A2j01D1bb9A1ua1A0y19D2kf7A1wa1D0nacD007aA26b5D0774A1580A", "09c0A2571D0l4aD0p90A0j54A1h04D0e1cD2027A2k77A1re7A2275D1007D0a02A0x19D2102D1471A1nc4D1u99A2421A03b8D", "2861A0h56D0a61D2qd5A1i09D0i10A2214D1a63D2432A1c10D2o9bD1429A2c0bD1bc0A1vb5A0296A0r48A0ud9D0wd5D01a0A", "1zd3A0d5cD0954D0o73A2a16D0b32A1a90A2o09D1340D0a02D21f2A1408A1810A22b4A1lbaD0r00D0zc0A1y56A2ed6D1596D", "1263A1k14D0k0cD2848D0ha3A0jd0A089aD1g30A1x84A0u86D2a12A1770D1o1aD2df9A07b2D04c6D16f4A0y21D2ecaA1n3aA", "0m83A1a63D2j3aD09d0A19b0A0d0cD0q32A1j03D1d18D0310A0t10D0167D2p15D0409A16b7D26c9D24f8A2e71A0791A0sbaA", "0d83A1a4bD0829D1231A22b9A2785D1c63D2ka0A2h01D0610A1eb5A1zd0A2cc2D0ud8D0226D1rf5A00c0D2e59A1nb7D0x55A", "0j91A0b13D1116D2m20A1h41D1958D0hc4A0raaD1cbcD2d76A1qc5D2200D1be2A1pf5A1n41A1545A04c2D0yd0A0708D0v18A", "0l50A2849D1123D1y76A0b21D1zc2A090cD1d23A1cb5D2l80A21f3A00b2D0re9A1706A0s0aD1w2aA2795A1u45D1x04D26bbD", "2861A1a2aD1f96A1812D0e07D0q64D2je4A1l31A19b0A1bb2D0zd9D1m26A0j04A0ta0D2g91A1r7cD0104D074aA2edcD15d0A", "0ob4A0m38D1i91A2781D0b31A1gb6D2pf5A1h04D0j1cD2g63A1812A1qb4D1n7aA1ed9D0257A1s4aD1c63D1v95D16c0A0vd9A", "2j53A0m43D0e17D2m80A0950D2f35A0ib2A29a8D0fd7A1caaD244bD0rf6A2k09D1679A2edcD0715D1v23A2c19A0075D0nf0A", "0m80A1265D2841D2ne3A279aD0y9aA2dc5A1ta1A0c07D1q59D1d50A2k8cD2m24A1704A0wc3D1525D1nd1A0r2bD2gb9A0z43D", "0c80A2j03D1i40A2567D2n21A2171D1r39D0je2A1w08D1ac4A1h0bD24a6A2306D2g65D1x01A1tbbD2d05A0s40D1da0A142aA", "0de3A0b67D0m73A0g19D2o46A0i23A17b1A2m94A2961D2l6cD2g23D1q0cD0zdaD0731A1v52A0xd4D0405D0h00A1xc7A0r00D", "1y76A2167D0j90A2m12D0e74D2451A2j70D1me0A0i5aD04b9A1i10A1hd4A0x14D1r09D1539A26c8D0z5cD1472A2k06D0rf6A", "2j92A0d08D1z71A0956D25b4A113cD1i20A0553D2rd0A00b4D0v15D1wb2D0jf1A2dbaD1r51D1vdaA1h06A1e12D2g47A10b0A", "0l62A0b57D0c59D1124D2940A2120A2ba0A0e71D0xc0A122bD24e8A0z3aA1uccD1400D2k86A1600A1ma5D1nb7A2621D2e05D", "1164A0m66D1h1aD1id0A0a0cD0ja0A0k28D28f0A2r42D0f41A0o8bD2l70D1m94D1v99A0v25A00baA1j01D1u10A1x1aA0z06D", "12a3A0l0cD2577D0af1A2m71A1302D2l49D1yc5A0m50A2h00A1db2D1036D2da9D0630A0319A0z94D2g0aD0y34D0wb0A0vd0A", "1ia0A1170D0e56D2l9bD0j53A0h62D0q0aD2g37A1k75A2ca9D0u1aA0sc2A1n0cD2ee2A2908D2h03A0082A1m03D0wc4D07c9A", "0k20A0l13D1315D1zb3A0i47D092cD1h8aD2md2A163aA0p00D1000A1s87A1475A023aD00d8D0jf0A0367A2690A0491D07d0D", "0ca0A1k84D2189D2992D1z36D1830A1j02D2010A1a63A2r46A0k60D011aD1nf4A0319A1v28D0789A2ed7A0sd8D2l1cD0xf8A", "0e53A1337D2853D12d2A0c32A20a9D17a6A2k7aD2190A1ff6A1r89A1n1aD0a51D1s17A15dbD062cD2605D1604A0412D1tb3A", "0972A0l4cD0m59D1a47D0i03D1165D2p10A2be1A0211D1b90A2k15D0y52A0fc0A0x4aA0r80D1dd8A1n2bD0029A1t19D1e17A", "0d90A0o48D0p85D11e3A1746A2811D094bD2r43D1b36D2k1aD1t7aA07c9A2320A0005D1r29A1e04A10c7D0u0cD2l70A1wb4A", "0o70A2046D2364D09b0A1750D124aD2l88D2k59A0y46A0n5cD0w52D0vb2D01b5D00d9A1te5A1g07D1124A1m05A0s50A1ee1A", "1z63A0h1cD0j46D09c2A0f41A1sc8D190aD1he3A2a41D1ra5A1028A0a05A0sccD1u48D07aaD1m85A2d80A1w83D16c5D0u4aA", "0l82A0b53D0c5aD2807D1ad0A1o35D0o13A177cD1rb6D14c0D0551A0432A1b09D0w5aA0309A15e9A2lb2A1lb8A07d2D1m3cD", "1290A0h37D1ob1A0l59D0i00D1de8A1pb3D1k55A0b00A0xdbD2o1bD1y02D0w2aA2d05D1u42A0s89A1gd0A1mc8A2284D038bD", "0m73A0l59D1225D11d1A0c17D0q2bD13f2A0p13D0611A1bb2A1w29A0v30A1e30D1n4aA2d09D0z11D0109A07d3D26c9A2ebcD", "0990A2839D2q75A0ed2A1ib0A0o45A2g80D2f0bD0w27D1u72D2d24A1nd8D14b2D0mf1A1xbbD0709A0093D1006D162aA2002A", "25a0A2817D0875A0a93D1a30D2315A0od3A1g6aD1332A0434D11f0A0f12D0xc1A16aaA0s52A1r09D1q9cD26c8D0011A1md0D", "1a54A0m34D0918D2rc0A1i4aD1326D0p4cD1160D0ne0A0317A22e9A0xa0A0udcD1432A0032D1686A0582D0w0aD0sb8A0473A", "0j82A0q09D0g55D21a2A2036A0f32D0ke0A2g57D2q15A0xd3D048aD2a90D0y61A1r30A1p0bD01c4A1s69A0a4cD2d16D0zb8A", "2q80A1213D1750D0l22A1za3A1y87D0r89D21d6A0x17D1m19D1j63A082cD157aA0643A1e4aA1nacD0ud9D1x0bD2eb0A00f8A", "1i61A0g45D0l22D1a2cD08d4A1f20A1h87D0k44A2a9aD1m91A1p10D1rf8A26b5A159aA0n3aD1t87A1qc0A0u06D0s28D01b0D", "0mb3A1179D0c37D1af4A2j52A2q12D0122A2o96A2393D2737A0o2cD1v1aD1c44D1qe0A1n04D0277A2dd9A2g08D2ed5D0u60A", "1ka0A1333D0m63A2m3aD2q45A2995D2nd0A2800D1h6cD0u10A1xc0D1r87A1y05D2615A0y68D1v08D1b08A1482A03c2D0xf1A", "1250A2m09D0945D1ya5A0o98D0je0A1o71A1k03A1sc2D0v9bD0r03D2lb0D1011A0k36A2452D013bD1u90A1405D16b3A0ycaA", "09b2A2m3aD1257D1350A1ad4A2j12D1k34A2077A2474D0v06D1u04A00dbD1p4cD1lf8A0730A1g90A0w70D1410D1e1bD1099A", "0ca0A1z38D2n66D0n37A2r86A1o94D03f3A1r2aD2k07D1wa0D1i12D0v61A2e11A2l41A1l15A295cD1c34D0s80A1tc8A02c9D", "0ma2A1a6bD2829D1z80A0k20D0t60A1l38A20a7D1cd3A0vc5D1v65D1803D1pf4A2ke9A1u57A2r11A0s3cD07a2D0x43A0r47D", "0i61A0j02D2n00A0k37D1209D2720A0m64D0bd3A0lb2A1hf4A1493A00acD1w20D0886A0w29A2244A1m0bD0y7bD0sa2D07daD", "0g81A1z12D0o88D18c6A0p84D1711A0ne8A1a6cD0t4aD1q51A0u31A06e2A04a6D2956A1n48D1ea0A1bcaD0x36D1505D0zf4A", "0m63A1o65D0l49D1944A0ie0A0e0cD2d16D0593A1cb1A1y87D0714A1ud1D16a5A0ud9A1d08D2697A0z93D2habD2i61D1x07A", "09b2A1142D0l3cD0h50A0j06D1fd6A1o5aD0d22A2q48D2d06A1g44D1eb4D0b10D1u13D0084A1080A1598A0rc0A2kc0D1se0A", "0d81A1a06D1344A2829D2m52D1y00A27d0A0ea4A0wd0D2i00D231cD1bb0A1mc4D1424A1n61A1090D1q30A2babD2eeaA15a7D", "0q31A1i34D2801D1ae0A0888D2m54A095cD1gb2D0m10A1u93A1t4aD1q86A03b7A2pc1A1raaD0s70A14d0D2gf9A0w15D1x19D", "0960A2a55D1a67D0pd5A0m31D2m2aD1i43D0825A0zdcD0708D2c06A1qf0A2ga9A1p89A2e26D00a5A04c1A0348A0ycaD10d5D", "2j93A0e8aD2re6A1z07D1253D0qc0A0d70A0a24A0v60D2215D2o47A1t3bD16a1A1re0A2lbcD1sc6D1q51A2p07A0r0cD0422D", "1i60A2845D0d47D2q02D1o4bD1kc0A1802A0m22A2b20D02c2D00a3A0r99A1u59D0xf1A1583D0w19D0y06D2g90A144aA2cb7A", "1i80A2809D1964D0j61A1fd3A1y36A2a81D0nb8D1u87D1h03D2l02A2cb3A22f8A1c1cD1621A2659A1e11D1x8bD1t43A0xdbD", "0l72A120aD1i40A2p7cD1h43D27a1A1g02D1f11A2120D1q08A1896D1nc6A0va4D0347D1v2aA0w96A29f4A2e65D2d81D1ebaA", "0h04A1207D0j0bD2m92A0p30A2272D1632D0t27A1300D1p25D0s77A2675D1m4aA0110A1u6aA0k98D1x09D2fc5A1se6A05baD", "0940A1i4aD0bf4A1k23D0o75A0d00D0ed5A2a78D0h23A0ja4A008cD1t82A0r09D2m02A1627D0s62A155aA0766D104cD2ea4D", "0c71A1315D1267D01c7A0f3aD1i13D25e1A02a0A1s40A2h01D2kb9D0rc5D0u38A0v91D0358A2209D0z97A0t17A0033A0x1cD", "1374A190aD2945D0f36A2591A067cD1k50A0091D26b0A2i21D1o96D1hf1A0cd2A2c08A1j13D0s99D1s30A1vcbD1412A0zc8D", "1k82A2j49D2m35D0b64A1o0cD0fb0A1s91D0m6bD1zf2A1wd7D0v32A1udaA0337D151aA0h73D0x3aA1v12D0y12A0rd6A2c87D", "0l41A2j1bD2q43D09a0A0i66D25d1A0a63A1z13A0471D0ef3A1j80A0x21D0708D1tc1D1c04D0y86A01a8D0saaD0r20A1ucaA", "0b93A0l44D0g08D1je0A1r86D2m1bD2o17A1860A1g35A0t10D0wd1D2252D0hb3A079aD107aA0u30A1w10A1xb8D2ebbD0x80A", "0c82A1215D0b7aD1360A2a15A1i31A1hc4A0na4A29e6A1x3cD0v03D1u82D2m40D1nc4D2h7cD16a6D2d09D1v01A2ec0A02e1A", "1ac1A0951D1256D1974A0ma3A2a50A2n1bD2l9cD1y03D1g15D1s39A0o13A2he3A0t58D15f0A1r20D1080A0w9aD1l07D0z5aA", "0c72A1377D1945D2850A2p0aD23f4A1804A0h24A2q72D0m50D1td6A1c1cD07a7A00d2A1pb4A0n7bD1e9aA0228D1x31D1w33D", "0m50A0e07D1130D0h34A0c55D0gc1A0d52D1j89D1a0cD2003A0y94A10a7D0se5A1e19D04a9A1w03D2ecaD157aA1v21A0372A", "28e0A0d69D2ma1A2a42D0f42A2506D0qc3A1786A2226A0s19D0p04D16a1D1v39A2e8cD270bD0n10A1t02D1b95D1468A0r0aA", "1351A2506D1f02A1h53D1i48D1ze0A2a80D0190A1sa7A2kb6D1t78A0s86A05c2D0634D0p25A0002D2g31D2ea3A1vc8A240aD", "0q70A0d67D0bd4A2m22D116cD1935D2af5A2840D1q45A0j5aD00b3A1520A1s18D1td0A2o27A0saaA0r01D162bD2b01A1w0cD", "0b63A2545D0eb1A1f82D2j07D2r24A0qe0A0o03A234aD2699A0n9cD1uc0D0u53D0045A0y91A02c9A1xd4D1qbaD2d49A0s09D", "1i30A2m32D0d07D2qb1A0g65D0b74A1302A1z4cD1100D1yd4A0u3aD1091A07f3A0vcaD0nf8A2e79D0r24D24b1D0160A1ed0A", "2574A1k0bD1h67D2095A1904D0hb0A2pa4D1pe4A2810D2m52D1y16A0r32A1d58A2617D1s36A0602A0s7cD03d1A1ud1D1x39D", "0l90A0q7aD1324D0f22A2o81D1h72A2he6A0e54A21b6A1r02D2p0bD2219A14c1A0238A0146D2r01A1e52D10c3D05d7D0038D", "0q81A2n85D0bc4A2504D1fe4A115cD2r61A0j19D0119A1e81D2o46A0w0bD0n10A1701D1xa1A0r30A0317D2da5A1da2D1jaaD", "2520A2p04D1g08D0n46A1d2aD2h01A1j67A0u3aA1z6bD2ecaA1795A0f96D1y22D1he1A1cc3A2171A1sb1D0y10D01c4D1n2cD", "0b80A1a46D1923D0hb4A2q8aD0c21D0a23A0nf6A2308D0f6cD0245A1bd7A0x06D14eaA1sa0A1004A05c0A06c0D2kb4D2gc2D", "0942A2i48D0487A0m6aD2p0bD2kd9A1623D1b21A2n15A0q44D2cb4A0142D1xfaA0696D298cD1r61A1u09D0na0A1dc0A2180D", "2jc4A2n89D0b76D1ha3A0h6cD2i82A1923D1843A0o08D0pe0A2k50A22c2D1j15D0717A2e67A0w41D2cc0D2321A1x02D1n02A", "1i61A285bD0b37D1781A09b2A0q40A0882D2ne1A1ud5D1td7D0o01D00a0A2100A1090D0w24D0zdaA1n97A0x24A07a4D0r59D", "0940A1h04D2822A2f48D0477A2b2cD1s62A1l0aD1a7aD1kb3A13e4A0j20D2603A1c85D0rb3D1ta0A2kd0A0v42D0583A0zc1D", "1i40A0c44D0912D0gc3A0q10D280aD0t47D176cD0427A22c7D2o07A14e7A0xf5A1625D0v0cD2e12A06a6D1na2A0162A0076A", "0972A0i09D250bD1h36D2r90A0880D1ye0A1659A2331A1e74D0w95D0634D2eb0A0v11D0098A2nb5A0rd4D2cb9D1904A14d7A", "1z92A0q72D0le1A1o35D0o38D0d1bD2bc0A2c99D0129A0z33A0v72A1n14D1h10A00dbD0n67A1d01D0747A0ra0A0633D03c7D", "1964A0m58D295aD0tb3A2ba6D0oe0A0b0cD050aA1bb3D0155D1a24A2n71D1q14D1494D0042A1ne8A1522D0r30A0485A1x70A", "12c0A1961D28a0A0o71A2m3aD1c37D0t43A1b79A1a1cD01c6D2rf2A1j15D2o15A1t09D0y23A143aA15c9D2ebaA0s03D1dbcD", "1i80A0q0aD0i21A1267D1360A1zb3A0724D2r41A0501D2a81D2ne5A2707A1xd5D1tdbD0nb9D2259A1pd0A1003D0x3cD0601A", "0cb2A2r62D1i28D0l20A29a4D1b46A05acD00d6A1s60A16d6D2p8aD0g20D24f3A1x09D0m00A1v80A1765A1e43D1096A0y05D", "1i20A0c06D2m11D0j91A0a88D0863D2be4A1904A2fc6A1h2bD1g45A1cb0A01b1D15baD0249D1004D1r40A0z65A1nd5D1ud0A", "2m54A0c1aD0i47D090cD1hc1A1g93A2h25D0e81D2020A2pd7A2272A0t20D0294D0u40A1tc5D1xe1A0479A00d8D0af6A0604D", "2n52A0d14D1a14A0l46D2pc4A2709D0y0bD0n76A1fe0A0xc2D0q12D1n94A1cb0D2d6aD1q49A1l98D1t4cD1v10A0u30A1x60A", "19a4A1z28D1363A088cD1j24A0l80A0q11D2k15D0138A0k0aD0wa6D1009A0030A1mc4A0r43A1qc5D1be2A1vd3D1n65D2caaD", "0gb0A1176D0j93A1a5bD0e61D0te2A2167A1o19D2a24A2904D2db9D2o02A0547A22c9A0773D0s54A1j02D0y10A2410D1b88D", "0l92A0c17D2i36A1165D2813D13d4A0vc9D2b5aD2120A1x51A2641D1cf6A1p00D07d7D2e05D1n69A051bD1u17A1t00A1e56A", "1i71A0p23D0c41D0h2cD205aD1z36D1hc6A1jc0A1b41A03bbD2o20A2ka5A02e8A2d58D0nb4D0y01D2he0A1801A1536A1v05D", "1z63A0j46D12b2A0e82D0h09D1a22A1k8bD1p48A1fe6A0494D0d00A1m85A169aA1480A2m20D1va9D1ud1A0053D0w03D1s05D", "1280A0m55D1303D2qb5A0i30A095cD2711A2m51D0naaD14b1A2h09D1055A1651A1s68D0ta7D0ud5A0y11D0z6aA07b3D0wf7A", "1ib1A0i63D0hf0A0e5cD1390A209aD2cd8A1g56D0b11D0o54A2b1aD0vd2A1d36A2g11A0w16D1b04D2e75A1v16A0yb8D00d5D", "1z71A1k0aD2j52D1h92A0t37A2r56D2251A1l58A0v23D1bd1A0xd1D0d01A0gf1A1j94D1na0A0080D0232A07daD2e98D1xd6D", "11d4A0h77D0df3A0o7cD1990A03caD2663D1ra9A0g21D1b41A01b1A1g03D1w8aA2513A2707D240bD1639A0y8aD0u85D0r77A", "0d81A1i14D0g52A1k8aD19b0A1111A1ld8A1ra6D1o8cD170bD0f31A2e18D1wb2D0358D01f7A2390D0x72D150aA162aA00aaA", "2850A1302D0h45D2p75A1zc2A2309D0g20D2ka2A1ga8D2h00A189bD15e6A2209A0r9aA1qf9A0u70A2993D000bD266cD1o27D", "2md1A1h89D1k84D0qb2A18f1A0h84A252cD110aD0815A2055A1j47D1035D0308D2762D0s60A2h11D0780A0633A01e9A1ncbD", "0l91A2j14D0m56D1333A27b6A1o61D0t0aD0ae4A2r05A0458A0r79D2k79A26baD0052A1070A0w93D156cD1q28D2cc4D0xd2A", "0i63A1909D0m80A2f6bD2360D2i16A1z43D01d0A2q85D1q41A0ye4A1x47A1r3cD2c87D05baA0412D2kb2A0u0bD16c1D1j10A", "2m60A1265D0d82A0c03D0te1A0q30A2j2bD1803A1f50D1j79D2lc2A0307D1q59A0ua5A1xc3D1509D00b8A04baD0xdaA0sccD", "09b2A1263D2856D088aD2783A22d8A2365A1l7cD2h29D2jf0A1db0D2024A0x24D1408D0h04A1b60A0n61D1n32A2g47A2e0bD", "17a6A2n8bD23c7A0k47D2h52A0p14D0i71A0612A0b71D1y24A0wa0A22c7D1ge3A0s08D0512D1ed4D2g05A03c0A1b4aD2d79D", "09b2A1252D2r76D2fd6A1i51A0k2aD1b58D2n24A2gaaD0za0A0o04D2604A1e3cD1j30A2370D2784D1ne1A0f75A1q02D158aA", "0i80A0e83D2q78D2bb6A2341D0m50A1qc0A14b1D0z76D0o09D2i06A02d8A1332A26e2A1vd5D1ma2A0014D1b12A219aD1035D", "2880A0b58D0ia0A1i32D2967A193cD2ic1A0q04D2dd8A00baA0902A0wdaD1oe0A2a24A1e60A14d0D1n86D0r26D2710D152aD", "0c71A1269D0e23D2j50A0be4A0qa4A0m23A0ic1A000cD0w71D1u9bD1800D1605D1c02A1rb2D15a6D1sccD0ue0A1p30A1g08A", "0i60A2163D1708D2f44A0oa1A2497D2i10D0n08A1h95D0j06D1sf3A1ed7A0f69D04c4A00d8D2k80A2e79A0724D0622A0s42D", "0h93A0p47D0l19D2j24A1a6bD0e74D2q50A0j51D2ld3A2ke9A0045D1t05D2604A1m2bD1ub0A0t00D2147A0y00A1432D1530A", "0m92A1a72D0j2aD0f45A1245D27b4A2if2A1f08D1m80A0726D1077D1k02A2j10D1eb0A0o03D0s63A1b79A130cD26b8D2od7A", "0m73A1267D1z0aD25b2A0od1A2j3cD2r14A0g31A2bf6A0302D0653D1x95D0rdaD2931D2492D0z53A0s00A1u58A150aA2d17D", "1253A1k2cD0i35D0qc3A2391A0p81D2p3aD0me1A2h30A0428D0sc6D1473D0204D2ea7D2m04A1e78A1sbaD0026A1wb0A1612A", "0c82A0j35D1z1aD1i42D0l10A2od1A2068D2947A2e08D1l0cD1nf2A0wa1A1pb5A1503D1s01D1r50A0s37D057cD2g34A1e70A", "0g61A1911D2856D0md2A0n41A2p69D0314D2690A1z23A2r9bD2063D10d2D010aD2907A14c4D0yd8D0785A0sf0A16a5A2lf8A", "1273A1i35D0b2bD2m31A2ic4A0ia3A18e2A2l09D2a50A1n14D0j51D1468D1b06D2k08A1e12A0facD1ub0A0x5aA1q53D07d3D", "09b0A0i63D0g28D0ef0A1f26A1i1cD0o5aD2f70A0md1A1710D2040A1c03D0k02A0565D1b06D1g90A101aD0r47A1691D1422A", "2512A0p03D1343A0938D0kb3A2l35D0d92A11d0A1482D1pc1D1g67A0x94D0763A1ud4D2b9bD06a0A2c30A0386D0420D1ef4A", "0c92A122bD0m63A0l48D1zd0A2q80D2lb2D2245A1n2aA1b85D0p03D1g00A2ab5A0f20A0r4aA1527D2f21D1rf2A0y0cD1e0aD", "0972A2853D0c08D2590A2n24A2f3cD0j7aD1ld8A2p80D2cd3A1u0bD1wc6D1t47A2351A2d05A1675D1d12D1vccD10aaA1x11A", "2m84A2a3aD0j27D1s25A0942A2225D1z12D1w60A1l0cD0k84D04b3A0y80A0le0A0008D0rc8D1db1D2kc8A1r10A0x80D0169A", "1i61A0d66D0o32D1za3A2r24D0md2A190aD1j47A1p08A0na9D0k26A1016D22c3D2468D1w40A0088A1n6cD0xf1A0r30D1e80A", "0m53A294aD1133D0lb0A2791A1j3cD2n17D1g17A0735A0ub9D1e0bD0od6A179cD2275A1m31A2mf4A2d61D15d4D2lb1D2g60A", "2852A0g03D0l4aD0j30A0c11A0930D0892A1g87D1je6A1h94D158aA1q73A1mb9A0z09D2oc3A2eb0A0y7cD060bD1t58D1ec8D", "0p31A0906D2890A2n58D2704A1y32D1c50A1l84D1uc6A2e56A0yc6D2268A19e0A2i1bD0w2aA0a90D1tb0A0u40D2b9aD0611D", "0b14A0g05D0h18D0p1bD0990A1i41D0me0A1x53A1qb9D2675A1cc7A21abD1573D0123D106aA24b1A1g37A0xd4D0y57A0rd6D", "12a3A1k7cD197aD0h73D0qd0A2a80A2761D1826D0e52A2gf2A2397D1s28D1m44D0d23A1r1aD0678A0s05D2k02A00eaA1ef8A", "1zc3A0j79D0i33D0l51A0of4A0h2bD2036D2f90A1y08D14a7A0531A2q80D1tccD0902A02e0A0sb5D16a7D0005D1w36A0v71A", "0mc1A1i1aD1h46A0d0cD2l36D1761A2r14D0na7A1z01D0t27A10c1D0za3D1ve1A2g13A0u81A2h85D1k78D0s20A26e7A1408D", "0j51A0b03D1a19D0l26D28b2A23a3D08f1A0d2cD0i70A0k02A2g70D0230A1c00D2cbaD10daA1bc1D1vdcD0w35A0zd3A1x28A", "0k54A2o35D2a70A1818D1i4aD0g12A2b60D1kd5A2ia6D1ef8A2163D1698A0r04D1j35A0o8cD2e1bD22f3A2g12D0sb8A1xa2A", "0ma2A2m79D1z23D1hf4A0i43A1y05D1b28D1l7bD0731A0y28A1c85D0j01D0r97D0b03A2h1cD0vd6A0460A1ed4D1ge0A2680A", "0c80A2808D1223A0954D1k71D1846A1he4A1z4cD1db7D2o05A1jc4A057aD1xcaA0476D0x14D1uc0A1na0A0t50A2r00D2lbaD", "09a0A2n85D2p69D2rf3A1343D1l60A0ed5A1811D2h66A1g87A0t11A1s80D1xdbD1v16D0735A191bD0439A0619A0004D01c7D", "1ha1A0l54D27c0A2m27D2q81A1g26A2662A2o56A19e0A1f1aD1qb8D0zd6D141aA2dc2D0vc7A00caD1m06D1xeaA1dacD071cD", "2590A0d32D1867D0m30A1l09D1224D1b67A1eb0A1z6aD01d8A0w27D1hf6A0554A1030D2470D1qa9A2218A00d6D235cD1je2A", "1i41A0l3aD1263A0id1A0q11D2a86D0a20A0k93D1bb9A2cc1D1a0cD0x80A0sa2A2d18D02c8D0z0aA1sf7A1mb5A0nacD1f03D", "1i60A2j6aD1864D2a01D19a2A2540A0h21A0fe6A1l88D1nd6D0t92D2e8aA1625D2g18D1ue2A1e06D1760D0705A2283A1501A", "0m70A0e19D1955D1hb2A0hd0A0i02D2422A2p47D0b00D2k40A1v06D1638A2c69A076bD01c1D1tf1A0s04A0057A2ed7D0ub3D", "0i42A0j2aD1z83A1k02D1124A2f84D2j66D17e6A1669A10c9D0s08D2b04A0u30A1m11A0n60A2750D1e88D1lc0A1sb2D1505D", "0c70A0i12D0d17D1a54A1d24A0a95A0m20D0v44D2a0bD0w04D0s9bD1779D0r03A27d7A1wd7D1n0aA24f3A10d3D15a2A163aA", "1i21A1222D0ja2A1375D0c28D1h45A1o8aD291aD08d0A0z52A0y07D0x07A1j90D06f5A1td2D1040A0487A1bd9A0r01D2q8cD", "0m50A0h09D2h17D0886A0p6bD1ab4A2f22A0i44D2q30D1z12D27a9D1qd2A1539A2of4A221bD01c2D0u10A2eb7D0ye0A1na2A", "0g93A1155D2o61A2n87D0y99D0u7bD1ge6A1d32D2d9cD0230A1j78A0v00D1o10A03c4A2c83D014aD2l47A0448D06a1A10caA", "1273A1i14D1k32A1a1cD0908D0k50A0896A2951D0tb2A1s06A149bD2eb6D2cb9A1cbaD0vd9A0f10A2bf6A0wb2D0000D0r5aD", "1174A0e69D1kc2A1h2bD0nb5D2ke4A1i31A2j02D2356D0a01A1l50A1d93A0y38D0x5aA1xa9A2d09D0uabD2624D16b3D0109A", "0l41A0q3aD2m04D1103A1ia1A0b77D1j62D1r36D2l81A0pe1A2ec7A2cc1D187cD1sc0A1n22D1e20A0138D0v61A2gc5D0udaA", "0m43A0935D0g28D2bd1A120bD2903D2370A0210A0y00D0fb7A2a05A2650A1x51D2paaD1l77A15d2D01d8A1s70D1ta0A2e06D", "2892A137bD0m64D1z08D2jf0A1y42A1846D0f17A23d0A0n90D1f0aD0p32D2gc8D1tdaA0z24D2f1cD0uc7A0624A1430A0rb3A", "2872A0955D191aD25c0A0g07D1of0A0q10A17a0A2032D1e10D1b49A1g80D2c35A0x51A0ra8D1j0cD2k7cD1tc7D0129A1vb8A", "1153A2855D2jd0A1880D2929D1g77A0i33A1h72D1a0bD0204D1vc8D0y03A19a4A269cD2i9aD0616D0516A0z09A0472A0rf5A", "2j42A0j24D0c82A0d62D2g23A2p06D277bD1176D1k03A2o78D2ne4A26d0A1y80D1v3aD1bb6A07aaA0w3aA2e1cD0ydaD1e5aA", "0i91A0a61D1i13D0q10A1d70A2o87D1z69D0700D0r52A0n68A2d06D0ef5A1xc3A0b4cD1l08D1b31A0x4aA102aD2c28A1edbD", "2881A0d0aD0q54A0l16D1kb3A0i51D2704D17e0A0rd3D1pbaD0s50A0o1cD0u78D0z08A1gd7A1m38D0w3aA1ta0A16a4D2g11A", "1z51A2q42D0h0aD1880A2800A0p25A2d54D11a1A1a78D03a5D0cf1A2kcaD1dd2A0u01D164aA0d4cD1060D0746D0020A0s6aA", "0l80A1925D0d62D0hf2A1a38D2m7aD0t40A1z60D1j62A2ic2A2d10D14daA1g48A0c0cD153aD1d02D0xb6D1x01A01a2A0s0aA", "0ca0A0b72D0d36D1ae0A1954A2959D2n04D1j36A1o3cD0480D0w02A16a4D1x38D2214A2l30A0rc6A0y10D1c88A1r0aD0z19A", "0982A2854D1z57D2050A2r4bD1339D0m00D1c13D2d23A1dd1A1eb2A0wc6A1000A0405D1n05A1te7A1xc1D2l52D2g37A2k0aD", "0c71A120aD1376D1ke3A0q03D2812A1g31A2550A2ha8D1040D1871D26a0A0r38D063aA0099A1qbaD0zc4A15daA1bbcD1635D", "0m62A0d64D122aD1he0A2q42D1y46A2768D1880A1i00D2520A2lb6D1u42A162cD1rf6A1x03D2602A1cd6A0r08D152aA14d2D", "1260A0l42D2515D0i21A1kb1A2ia6D0q44A0m3cD2ba4D2e68D2ce6A02a9A2690A047aD1b30D1ecaA0y02D1v02A2k17D1xd0A", "1231A2825D0b02D08b3A0g02A1974A1a3cD1854A20a7D1pe5A1r93D1d99D0780A1g50D0060A1x98A1na1A2e0bD1ta1D0s38D", "1954A2h09D0c45D2173A23a1A0f2bD0t93D1g78D0841D2de0A0618A0088A0ec0A1541A07c0D1b36A16b8A14aaD0v13D0rc7D", "0841A2a32D2f60A2g34D2m91A1z69D1g06D0kd6A1s84D25f2A0179A0b1cD27b6A2e60D0o04A0vc2D16d0A22b0D1n09D0349A", "0hd3A116aD0j58D2jb3A1o72A0902D2g51A0d12A2f96A15d6D10f5A2k09D1u14D2036A0090A0w36D1w20A0f60D0400D1n74D", "0d62A0g53D0q08D1kc2A0m10A0p10D2le0A2r2aD0k97D0a32A17f6A01c0D2e8aA1j85D1d8cD0ybaA07dbD0x15D1e4aA1xa1A", "0g93A1i04D09b0A2n7cD1y97D1g23A1901A0k60D0i42A177aD1b1bD0y62A0td2A0047D15d5D07d3D1q39D0r1aA1u74A16f5A", "0ba0A0l53D2n61D1o86D0i53A0p08D2pc5A2hf0A120aD0e2cD0n14A1v73A1035D1433A04c9D02f8A2g80A0398D1ndbD150aA", "1y64A2068D1982A0u86D29a4A2la5D0bd0A251aD0l41A01b3D07b1A1c04D1g16A1m73D1t07D1423A0a11D0s9aA0x9cD0502A", "0d90A0b59D0g32D1i40D2j64A2rb5A2m2cD07d7A2l42A1g28A060bD1019D0x24D1w24A1s95D0057D1tf0A01c2A2dbbD1460A", "0g70A1z49D0914D2m44A1g0aD0md0A2j21D1726A1rc7D1af1A1y96A1j9cD0w08A16b2D0712A2k4bD0sb4A0xb8A0n17D2cb0D", "0l52A2j5bD0c49D1ab1A2r04D1261D2i47D2a03A08e0A1493D2k70A1y21A1td5D0x95A1775A0v01D15b7D05e8A0u3cD1x3aA", "0cb0A2539D0957D0qf4A17d1A1y61A2734D0d01D0410A1s59A2237A0x1aD1wd4D0f40A1i2cD0v84A15d2D0s18A0r93D1403D", "0l21A1i29D0972A0c4cD0d51A0od4A0ta7D18f3A1j73D1l90A0102D0z16D2g01A0u91D1s57D1w54D1q0bD2707A06b5A0r98A", "2q82A1z53D1253A095bD290aD21d0A1323A2289D1cf7A1777D2791D1p06D0u09A0103A14caA0761A0641D16d9D2055D2gb0A", "1i91A0904D0q72D1k32A0d27D1o19D1hf1A0801A2k8aD1u70A0uc2A1vb9A0m0cD1418A2eb0A2d54A00d5D1ca0D0t20D0yb9D", "0i63A1913D2583A1f0cD1o6aD0bc2A20a5D1jb3D1231A0h01D04c8D0t15D1668D1qf7A0fa7A2415A150aA0370A2a9cD0uf1A", "0ma0A0e57D0h84A1i01D1c7cD2ac5A1909D0p03A1z33A2dc6D17f3A1j1cD1u60A0293D1n23D0ud4D16caD0021A0655A0r80A", "0962A0d08D0q3cD1db8A0k43A2cbbD0215A085aD1z52D0381A1va0A2bd0A1w28A0y05D1e86A2ec4D1s36D071aD29d7A1g03D", "2842A0h4cD1906D1o84A2n6aD1k61A1122A0i03A0k88D1685D0r61D17d2A0f92D0sd6D1nb6A01c4D04f4A15c0A1b90D07baA", "19a4A1268D0l5aD1374D0n67A2d76D1hc2A0te1A0782A1462D0o07D2607A0a8cD2j34A1670A1g1cD1s54A1k50D04c6D2o12A", "0h53A2q4bD0807D1y44D2oa4A0o04A0l82A21a7D0va9D2ca5D0427A1f62D1rc0A1e05D1gf7A0122A1613D2e49D14d9A1560A", "1z53A1i43D0m4bD0bd0A1a09D0c51D1175D17f5A0i02A0xb5A1c37D26b9A1095A1s70A1g75A0535D1691A1ma9D0w04D150bD", "0981A121bD0e25D1h61A2m09D2r21D2387D25d0A2q03A2h27A1cb5D1bf4A0nb0D00aaA1669A0747D02aaD1xc9A0w03D05b3A", "09a0A0d68D0p83D20d6A0k50D2563A1450A2j2aD0349A1z22A1c06D2af6A0r08D2oe0A2d55D0wd1D1s03D1u3cD2203A1083A", "1260A2845D0g80A0p83D0i42A1z60D0n06D0e13A1cb5A2m3bD00a3A1ta8D0re5A2ed7D0x22D1v7aA1df7A0w08D1e9aA1ndaD", "0h73A0947D0k2aD1kd0A0p25A140bD2164D2q05A1qb6A0fa2D2gf1A0se7A2830D0459A0rd9D0xc5D2l44A1030A1u32D1511D", "0ca2A2824D2o9aD2j80A2q22A0l58D2441A1c58A1h70D2d82D2p3cD2161A0nd8A1k86D0z3aD1r07D0r05D1jf4A1w78A01d0A", "0ja1A0c47D1i61A2m21D1303D0m19D092cD20d4A2r15D0301A0rcaA0021A1ucbD1p17A0wd4D1ra2D0ud0A1mf2A1438A1695D", "0c60A0j02D0g27D09b2A27acD2m34A0l40D2n00A1f24D2db2D02b5D0u19D2r8aD1c2cD03e2A0720A0r86A1wdaA2218A2e8aA", "0qa2A0o92D2bd0A2829D0d40D2l88A1794D0rc9A0f3bD0jf4A2470A2297D2724D0k20A0446A03caD2664A2k37D1w52A0x01D", "2870A0d68D1k7aD0i02D0m32A2mf1A1h76D0c10A2030D0t54D1b98A02c4D2l2bD1teaA0fc1A1ra1D1u54A0ya4A0759A2d07D", "0l80A1k77D1zc0A182aD2p55D1y26A1f60D0m0cD07a3D2f07D1b52A2b13D1te7A2705A1q21A1v46A2ec1D15a7A00a9D1ge1A", "25d1A0i57D0f95D0l62A0b33D0q3aD1h40A1z6cD04a9A1ca1D2289A1p40D1e3aA15c9D07a3A00faA1q0cD1d01D1g01A161aA", "0ld0A0d65D0b74A1109D09a0A0t3cD1740D2k36A1f15A2n32D04c1D1kf5A22c9D14f0A0r36D1n0bD1t05D0s44A0y70A0003A", "1273A2q2cD0p06D2858D0i12A25b1A04e8A064aA0h71D0t43D1893A03e0A1g55A1u14D0xd3D1r08D2c02D1n00A156aD1wd3A", "1130A0e25D0a32D1i38D0gd3A0mb2A1r97A120aD0r29A15dbD1efaA0680A0yd5D02a4D1df2A1658A0x74A0580D1m10D0717D", "2m54A0i47D0l19D1z22A0kd1A095cD0881D0f90A1wd5D1b84D0675A1c24D0rfaA1ja6A2902D1yf2A1u07D0x00A0300D16caA"];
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
    <div class="msg info" id="c-nosave" hidden>Games are not being saved yet, so your history and the leaderboard stay empty. Organiser: FinPlay's own database has to be added once (README, Option A, step 1).</div>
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
async function amfiLookup(digits) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8e3);
  try {
    const res = await fetch(AMFI_URL + encodeURIComponent(digits.padStart(4, "0")) + AMFI_PAGE, {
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
