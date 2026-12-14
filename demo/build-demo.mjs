// Builds demo/index.html: the real player and admin pages, running in one page against the
// pretend in-page server (demo-server.js) with made-up sample data.   node demo/build-demo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error('Expected text not found: ' + from.slice(0, 60)); return text.split(from).join(to); };
const between = (text, a, b) => { const i = text.indexOf(a) + a.length; return text.slice(i, text.indexOf(b, i)); };
const lastSwap = (text, from, to) => { const i = text.lastIndexOf(from); if (i < 0) throw new Error('not found: ' + from); return text.slice(0, i) + to + text.slice(i + from.length); };

const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'assets/logo.png')).toString('base64');
const words = read('data/words.json');
const engine = read('src/crossword.js').replace(/^export /gm, '') + '\n' + read('src/wordsearch.js').replace(/^export /gm, '');

// The two pages share one document, so each page's styles are limited to its own box (#P or #A).
function scopeCss(css, scope) {
  let out = '', i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) { out += css.slice(i); break; }
    const prelude = css.slice(i, open).replace(/\/\*[\s\S]*?\*\//g, '').trim();
    let depth = 1, j = open + 1;
    while (depth > 0 && j < css.length) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
    const body = css.slice(open + 1, j - 1);
    if (prelude.startsWith('@media')) out += prelude + '{' + scopeCss(body, scope) + '}\n';
    else if (prelude.startsWith('@')) out += prelude + '{' + body + '}\n';
    else if (prelude !== 'html') out += prelude.split(',').map(sel => {
      sel = sel.trim();
      if (sel === ':host') return scope;
      const m = /^:host\(([^)]*)\)(.*)$/.exec(sel);
      return m ? scope + m[1] + m[2] : scope + ' ' + sel;
    }).join(',') + '{' + body + '}\n';
    i = j;
  }
  return out;
}

function parts(file) {
  const t = read(file).split('__LOGO__').join(logo);
  let css = between(t, '<style>', '</style>');
  css = swap(css, ':root{', ':host{');
  css = swap(css, 'body{margin:0;', ':host{display:block;');
  return { css, html: between(t, '<body>', '<script>'), js: between(t, '<script>', '</script>') };
}

/* ---- player ---- */
const p = parts('src/player.html');
p.css = swap(p.css, 'body.playing .logo', ':host(.playing) .logo');
p.css = swap(p.css, 'body.playing .top .wrap', ':host(.playing) .top .wrap');
p.css += `
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.chips button{border:1px solid var(--line);background:#fff;border-radius:99px;padding:5px 10px;font-size:13px;font-variant-numeric:tabular-nums;color:var(--navy)}
.chips button:hover{background:var(--hl)}
.demotip{margin:0 0 10px;font-size:13px;color:var(--muted)}
.demotip button{border:1px dashed var(--navy);background:#fff;color:var(--navy);border-radius:8px;padding:5px 10px;font-weight:700;font-size:13px}
`;
p.html = swap(p.html, '<div class="msg" id="m-login" hidden role="alert"></div>',
  '<div class="msg" id="m-login" hidden role="alert"></div>\n    <p class="small muted" style="margin:16px 0 0">Demo: tap any sample ARN to fill it with its registered email ID (all made up), then press Continue. 900001 has the longest game history. On the live portal both are checked against AMFI data.</p><div class="chips" id="demo-chips"></div>');
p.html = swap(p.html, '<div class="play">\n      <div class="gridbox"><div class="grid" id="grid"',
  '<p class="demotip">Demo: <button type="button" id="b-demofill">Auto-fill answers</button> (leaves 2 words for you)</p>\n    <div class="play">\n      <div class="gridbox"><div class="grid" id="grid"');
p.html = swap(p.html, '<p class="wshelp">', '<p class="demotip">Demo: <button type="button" id="b-demofind">Auto-find words</button> (leaves 2 words for you)</p>\n    <p class="wshelp">');
p.js = swap(p.js, 'var $ = function(id){ return document.getElementById(id); };', "var $ = function(id){ return host.querySelector('#' + id); };");
p.js = swap(p.js, "document.body.classList.toggle('playing'", "host.classList.toggle('playing'");
p.js = swap(p.js, "if(!S || $('s-game').hidden || !$('modal').hidden || ev.ctrlKey", "if(host.hidden || !S || $('s-game').hidden || !$('modal').hidden || ev.ctrlKey");
p.js = lastSwap(p.js, '})();', `
/* demo-only additions */
demoServer.arns().forEach(function(a){
  var b = document.createElement('button'); b.type = 'button'; b.textContent = a;
  b.onclick = function(){ $('arn').value = a; $('em').value = demoServer.emailOf(a); msg('m-login',''); $('em').focus(); };
  $('demo-chips').appendChild(b);
});
$('sh-save').hidden = true;
canShareFile = function(){ return false; };      // phone sharing and file saving work on the live portal, not inside this demo viewer
(function(){ var n = document.createElement('p'); n.className = 'demotip'; n.style.marginTop = '10px';
  n.textContent = 'Demo: the live portal also has "Share picture from this phone" (opens the share list of the phone, including Instagram and WhatsApp Status) and "Save picture". The link in the message is this demo page; the live portal shares its own address.';
  $('sh-copy').parentNode.insertBefore(n, $('sh-copy')); })();
$('b-demofind').onclick = function(){
  if(!S || S.game !== 'ws') return;
  demoServer.wsHints(S.attemptId).forEach(function(h){ wsTry({r:h.r, c:h.c}, {r:h.r + (h.d==='D'?h.len-1:0), c:h.c + (h.d==='A'?h.len-1:0)}); });
};
$('b-demofill').onclick = function(){
  var g = S && demoServer.almostSolved(S.attemptId); if(!g) return;
  for(var r=0;r<g.length;r++) for(var c=0;c<g[r].length;c++) if(cells[r][c]){ S.fills[r][c] = g[r][c] || ''; cells[r][c].txt.textContent = g[r][c] || ''; }
  refreshProgress(); selectEntry(entries.length - 1, false);
};
})();`);

/* ---- admin ---- */
const a = parts('src/admin.html');
a.html = swap(a.html, '</form>', '</form>\n    <p class="small muted" style="margin:10px 0 0">Demo password: <b>demo</b></p>');
a.html = swap(a.html, '<div class="tablebox"><table id="table">',
  '<div class="msg" id="demo-note" hidden style="background:var(--hl);color:var(--navy-d);margin:0 0 10px">Demo: the Excel (CSV) download is switched off here. On the live portal this button downloads the list shown below.</div>\n    <div class="tablebox"><table id="table">');
a.js = swap(a.js, 'var $ = function(id){ return document.getElementById(id); };', "var $ = function(id){ return host.querySelector('#a-' + id); };");
// the admin page's ids get an "a-" prefix so they never clash with the player page's ids
a.html = a.html.replace(/\bid="([^"]+)"/g, 'id="a-$1"');
a.js = swap(a.js, "document.querySelector('.tabs')", "root.querySelector('.tabs')");
a.js = lastSwap(a.js, '})();', `
/* demo-only additions */
$('b-csv').onclick = function(){ $('demo-note').hidden = false; };
host.__refresh = function(){ if(token) refresh(); };
})();`);

const safe = s => s.replace(/<\/script/gi, '<\\/script');
const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Financial Crossword - Demo</title>
<meta name="claude:search" content="Clickable demo of two games for mutual fund distributors by The Excelist: a financial crossword and a 12 by 12 word search with 15 clues. Switch between the player portal, where you log in with a sample ARN and its registered email ID, see your past games, play either game and see the right answers, and the admin portal with leaderboards, all games and onboarded distributors. Blue and white, mobile friendly, uses made-up sample data only.">
<style>
/* Demo shell: a slim bar on top, then the real player page or the real admin page below it. */
body{margin:0;background:#F2F6FC;color:#0B1F3A;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
[hidden]{display:none!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<style>
.demobar{background:#0B1F3A;color:#fff;padding:8px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font-size:13px}
.demobar .tag{background:#FFD452;color:#0B1F3A;font-weight:800;letter-spacing:.1em;border-radius:6px;padding:2px 8px;font-size:12px}
.demobar .note{flex:1 1 220px;opacity:.9;line-height:1.3}
.seg{display:flex;border:1.5px solid #51ADE5;border-radius:9px;overflow:hidden}
.seg button{border:0;background:transparent;color:#fff;font:inherit;font-weight:700;padding:7px 14px;cursor:pointer}
.seg button.on{background:#51ADE5;color:#0B1F3A}
.seg button:focus-visible{outline:3px solid #FFD452;outline-offset:-3px}
</style>
<div class="demobar">
  <span class="tag">DEMO</span>
  <span class="note">Sample data only: 25 made-up distributors. Nothing is saved and AMFI is not contacted.</span>
  <div class="seg" role="tablist" aria-label="Choose portal">
    <button id="v-player" class="on" role="tab">Player portal</button>
    <button id="v-admin" role="tab">Admin portal</button>
  </div>
</div>
<style>${scopeCss(p.css, '#P')}</style>
<div id="P">${p.html}</div>
<style>${scopeCss(a.css, '#A')}</style>
<div id="A" hidden>${a.html}</div>


<script>
const WORDS = ${words.trim()};
${safe(engine)}
</script>
<script>
${safe(read('demo/demo-server.js'))}
</script>
<script>
// nothing is kept in the browser in demo mode
window.FX_SHARE_URL = 'https://claude.ai/artifact/2HUQaurQxZvQZa6fHesVBE';   // in the demo, shared messages point to this demo page
var noStore = { getItem: function(){ return null; }, setItem: function(){}, removeItem: function(){} };
function mountPlayer(root, host, fetch, localStorage){
${safe(p.js)}
}
function mountAdmin(root, host, fetch, sessionStorage){
${safe(a.js)}
}
(function(){
  var P = document.getElementById('P'), A = document.getElementById('A');
  mountPlayer(P, P, demoServer.fetch, noStore);
  mountAdmin(A, A, demoServer.fetch, noStore);
  function view(v){
    var admin = v === 'admin';
    P.hidden = admin; A.hidden = !admin;
    document.getElementById('v-player').classList.toggle('on', !admin);
    document.getElementById('v-admin').classList.toggle('on', admin);
    if(admin && A.__refresh) A.__refresh();
    window.scrollTo(0, 0);
  }
  document.getElementById('v-player').onclick = function(){ location.hash = 'player'; view('player'); };
  document.getElementById('v-admin').onclick = function(){ location.hash = 'admin'; view('admin'); };
  window.addEventListener('hashchange', function(){ view(location.hash === '#admin' ? 'admin' : 'player'); });
  view(location.hash === '#admin' ? 'admin' : 'player');
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'demo/index.html'), page);
console.log('Built demo/index.html (' + (page.length / 1024).toFixed(0) + ' KB)');
