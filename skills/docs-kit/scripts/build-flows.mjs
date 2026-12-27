#!/usr/bin/env node
// docs/flows/*.md → one HTML page people can open and read: a list of features, search, drawn diagrams.
//   node build-flows.mjs [root] [--check]
// The Markdown stays the only source; never edit the page. It is one file with no network requests, and the same
// source always gives the same bytes (no build time in it), so it can be committed. `flowsHash` (docs-gate.mjs) is
// stored in the page, which is how the gate knows a page is older than its source.
// Where it goes: "flows": { "page": "docs/flows/index.html" } in .docs-kit.json (that path is also the default here).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadConfig, flowsHash, pageHash } from './docs-gate.mjs';
import { flowchartSvg, esc } from './lib/mermaid-svg.mjs';
import { markdown, blocks, inline } from './lib/md-html.mjs';

const WORDS = {
  en: { title: 'How each feature works', find: 'Find a feature', all: 'All features', none: 'No feature matches.', empty: 'No flows written yet.', you: 'You do this', auto: 'Runs by itself', ask: 'Decides the branch', raw: 'This diagram cannot be drawn here. Its source:', fit: 'Fit to width', full: 'Full size', menu: 'Features', next: 'Next' },
  vi: { title: 'Từng tính năng chạy thế nào', find: 'Tìm tính năng', all: 'Tất cả tính năng', none: 'Không có tính năng nào khớp.', empty: 'Chưa có luồng nào.', you: 'Bạn làm', auto: 'Tự chạy', ask: 'Rẽ nhánh', raw: 'Sơ đồ này không vẽ được ở đây. Nguyên văn:', fit: 'Vừa khung', full: 'Cỡ thật', menu: 'Tính năng', next: 'Tiếp theo' },
};

/** The top of a feature's own diagram, as its picture on the front page. */
function thumb(d) {
  if (!d) return '';
  const w = 520, h = 300;
  const x = d.width <= w ? (d.width - w) / 2 : Math.max(0, Math.min(d.top - w / 2, d.width - w));
  return `<svg class="pic" viewBox="${Math.round(x)} -14 ${w} ${h}" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><use href="#${d.id}"/></svg>`;
}

/** [{ title, text }]: the part above the first "##", then one entry per "##", leaving fences alone. */
function sections(body) {
  const out = [{ title: '', text: '' }];
  let fence = null;
  for (const l of body.split('\n')) {
    const m = l.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (m && (!fence || m.startsWith(fence))) fence = fence ? null : m;
    const h = !fence && l.match(/^##\s+(.*?)\s*#*\s*$/);
    if (h) out.push({ title: h[1], text: '' }); else out.at(-1).text += l + '\n';
  }
  return out;
}

const posix = (p) => p.split(path.sep).join('/');

/** { html, warnings, flows } for the flow docs in <root>/<dir>; `page` is where the file will be, for relative links. */
export async function buildPage(root, { dir = 'docs/flows', page = `${dir}/index.html`, language = 'en', stamp } = {}) {
  const abs = path.join(root, dir);
  const lang = String(language).toLowerCase().split(/[-_]/)[0];
  const w = WORDS[lang] || WORDS.en;
  const warnings = [];
  const read = (f) => fs.readFileSync(path.join(abs, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const all = fs.existsSync(abs) ? fs.readdirSync(abs, { recursive: true }).map((f) => posix(String(f))).filter((f) => /\.mdx?$/i.test(f) && !/(^|\/)_/.test(f)).sort() : [];
  const index = all.find((f) => /^README\.mdx?$/i.test(f));
  const files = all.filter((f) => !/(^|\/)README\.mdx?$/i.test(f));
  const idOf = (f) => f.replace(/\.mdx?$/i, '').replace(/[^\p{L}\p{N}_-]+/gu, '--');

  // the index table gives the order and the question each flow answers
  const listed = new Map();
  const readme = index ? read(index) : '';
  for (const m of readme.matchAll(/^\s*\|\s*\[((?:[^[\]]|\[[^\]]*\])+)\]\(([^)\s]+)\)\s*\|(.*)$/gm)) {
    const f = posix(path.posix.normalize(m[2].split('#')[0]));
    if (files.includes(f) && !listed.has(f)) listed.set(f, m[3].split(/(?<!\\)\|/)[0].trim().replace(/\\\|/g, '|'));
  }
  const order = [...listed.keys(), ...files.filter((f) => !listed.has(f))];

  const pageDir = path.posix.dirname(page);
  const hrefFrom = (file) => (target) => {
    if (/^(?:https?:|mailto:)/i.test(target)) return target;
    if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(target)) return null; // javascript:, data:, file:, //host
    if (target.startsWith('#')) return file ? `#${idOf(file)}` : null;
    const [p, hash] = target.split('#');
    let clean = p;
    try { clean = decodeURI(p); } catch { /* keep it as written */ }
    const inRepo = clean.startsWith('/') ? clean.slice(1) : path.posix.join(dir, path.posix.dirname(file || 'README.md'), clean);
    const flow = path.posix.relative(dir, inRepo);
    if (files.includes(flow)) return `#${idOf(flow)}`;
    if (index && flow === index) return '#';
    return encodeURI(path.posix.relative(pageDir, inRepo) || '.') + (hash ? `#${hash}` : '');
  };

  let n = 0;
  const stampRe = stamp?.pattern ? new RegExp(stamp.pattern) : null;
  const isDate = (l) => (stampRe?.test(l) && l.length < 80) || /^>?\s*_?Last updated: \d{4}-\d{2}-\d{2}_?\s*$/.test(l);
  const flows = [];
  for (const f of order) {
    const text = read(f).replace(/^---\n[\s\S]*?\n---\n/, '');
    const title = (text.match(/^#\s+(.*?)\s*#*\s*$/m) || [])[1] || idOf(f);
    let pic = null; // the first diagram: also the picture on the front page
    let dated = false; // the date line is for whoever keeps the file, not for its readers
    const body = text.replace(/^#\s+.*$/m, '').split('\n').filter((l, i) => { if (i < 12 && !dated && isDate(l)) { dated = true; return false; } return true; }).join('\n');
    const fence = async (kind, code) => {
      if (kind !== 'mermaid') return `<pre><code>${esc(code)}</code></pre>`;
      try {
        const d = await flowchartSvg(code, { id: `d${++n}`, title });
        pic ||= { id: `d${n}`, ...d };
        const key = d.person ? `<p class="key"><span class="k you"></span>${w.you}<span class="k auto"></span>${w.auto}${d.svg.includes('nd decision') ? `<span class="k ask"></span>${w.ask}` : ''}</p>` : '';
        return `<figure><div class="cv" tabindex="0">${d.svg}</div>${key}</figure>`;
      } catch (e) {
        warnings.push(`${dir}/${f}: a diagram is shown as text (${e.message})`);
        return `<figure class="raw"><p>${w.raw}</p><pre><code>${esc(code)}</code></pre></figure>`;
      }
    };
    const href = hrefFrom(f);
    const ctx = { href, fence };
    // The feature is what stands above the first "##": description, diagram, steps. Everything below is folded.
    const [lead, ...rest] = sections(body);
    const parts = await blocks(lead.text, ctx);
    const draw = parts.findIndex((p) => p.startsWith('<figure'));
    const list = parts.findIndex((p) => p.startsWith('<ol'));
    const cut = Math.min(...[draw, list].filter((k) => k >= 0), parts.length);
    const steps = list < 0 ? '' : parts[list].replace(/^<ol/, '<ol class="steps"').replace(/<li>(?=<strong>)/g, '<li class="you">');
    const side = draw >= 0 && list >= 0 && pic && pic.width <= 720; // a wider diagram would shrink until nobody can read it: it gets the full width, steps below
    let html = `<div class="intro">${parts.slice(0, cut).join('\n')}</div>`
      + (draw >= 0 || list >= 0 ? `\n<div class="flow${side ? ' side' : ''}">${draw >= 0 ? parts[draw] : ''}${steps}</div>` : '')
      + parts.filter((_, k) => k >= cut && k !== draw && k !== list).map((p) => `\n${p}`).join('');
    for (const s of rest) html += `\n<details><summary>${inline(s.title, () => null)}</summary>${await markdown(s.text, ctx)}</details>`;
    const about = listed.get(f) || (body.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(?:[#>|`\-*]|<|\d+\.)/.test(p)) || '').replace(/\s+/g, ' ');
    flows.push({ id: idOf(f), title: inline(title, () => null), about: inline(about, () => null), html, pic });
  }

  const heading = (readme.match(/^#\s+(.*?)\s*#*\s*$/m) || [])[1] || w.title;
  const plain = esc(heading.replace(/[*`_]/g, ''));
  const script = PAGE_JS.replace('__TEXT__', () => JSON.stringify({ fit: w.fit, full: w.full }));
  const hash = createHash('sha256').update(script).digest('base64');
  const html = `<!DOCTYPE html>
<html lang="${esc(/^[a-z-]+$/i.test(language) ? language : 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline'; script-src 'sha256-${hash}'">
<meta name="flows-source" content="${flowsHash(root, dir)}">
<title>${plain}</title>
<!-- Built from ${esc(dir)}/*.md by vibe-kit. Edit those files, not this page. -->
<style>${CSS}</style>
</head>
<body>
<nav aria-label="${esc(w.menu)}">
<a class="home" href="#">${plain}</a>
<input type="search" placeholder="${esc(w.find)}" aria-label="${esc(w.find)}" hidden>
<ul>
${flows.map((f) => `<li><a href="#${f.id}">${f.title}</a></li>`).join('\n')}
</ul>
</nav>
<main>
<section id="home">
<h1>${plain}</h1>
${flows.length ? `<ul class="list">
${flows.map((f) => `<li><a href="#${f.id}">${thumb(f.pic)}<b>${f.title}</b><span>${f.about}</span></a></li>`).join('\n')}
</ul>
<p class="none" hidden>${w.none}</p>` : `<p>${w.empty}</p>`}
</section>
${flows.map((f, k) => `<article id="${f.id}">
<a class="back" href="#">← ${w.all}</a>
<h1>${f.title}</h1>
${f.html}
${flows[k + 1] ? `<a class="next" href="#${flows[k + 1].id}">${w.next}<b>${flows[k + 1].title}</b></a>` : ''}
</article>`).join('\n')}
</main>
<script>${script}</script>
</body>
</html>
`;
  return { html, warnings, flows: flows.length };
}

const PAGE_JS = `(function(){
var T=__TEXT__,d=document,arts=[].slice.call(d.querySelectorAll('article')),home=d.getElementById('home'),box=d.querySelector('input'),links=[].slice.call(d.querySelectorAll('nav li a'));
d.documentElement.className='js';box.hidden=false;
function show(){var id='';try{id=decodeURIComponent(location.hash.slice(1))}catch(e){}
var hit=null;arts.forEach(function(a){var on=a.id===id;a.hidden=!on;if(on)hit=a});home.hidden=!!hit;
links.forEach(function(l){if(hit&&decodeURIComponent(l.hash.slice(1))===id)l.setAttribute('aria-current','page');else l.removeAttribute('aria-current')});
d.title=hit?hit.querySelector('h1').textContent+' · '+home.querySelector('h1').textContent:home.querySelector('h1').textContent;
if(hit)hit.querySelectorAll('figure').forEach(fit);window.scrollTo(0,0)}
function start(f){var c=f.querySelector('.cv'),n=c.querySelector('.nd'),r=n.getBoundingClientRect(),o=c.getBoundingClientRect();c.scrollLeft+=r.left+r.width/2-o.left-o.width/2;c.scrollTop+=r.top-o.top-12}
function fit(f){var c=f.querySelector('.cv');if(!c||!c.clientWidth||f.querySelector('button'))return;var part=c.clientWidth/c.scrollWidth;if(part>=.99)return;
var b=d.createElement('button');b.type='button';f.insertBefore(b,f.firstChild);
function set(on){f.classList.toggle('fit',on);b.textContent=on?T.full:T.fit;if(!on)start(f)}
b.onclick=function(){set(!f.classList.contains('fit'))};set(part>=.55)}
function key(s){return s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/đ/gi,'d').toLowerCase()}
var texts={};arts.forEach(function(a){texts[a.id]=key(a.textContent)});
box.oninput=function(){var q=key(box.value).split(/\\s+/).filter(Boolean),n=0;
d.querySelectorAll('nav li,.list li').forEach(function(li){var t=texts[decodeURIComponent(li.firstElementChild.hash.slice(1))]+' '+key(li.textContent);
var ok=q.every(function(x){return t.indexOf(x)>=0});li.hidden=!ok;if(ok)n++});
var none=d.querySelector('.none');if(none)none.hidden=n>0;if(q.length&&location.hash.length>1&&home.hidden)location.hash=''};
d.addEventListener('toggle',function(e){if(e.target.open)e.target.querySelectorAll('figure').forEach(fit)},true);window.addEventListener('hashchange',show);show()})();`;

const CSS = `
:root{color-scheme:light;--bg:#fff;--field:#ffe7df;--ink:#1c1716;--soft:#645753;--line:#ecd9d2;--link:#0a6670;--rail:#0b4f57;--rail-2:#0a424a;--rail-ink:#fff;--rail-soft:#b9dadd;--you:#a3123f;--you-ink:#fff;--you-text:#a3123f;--box:#fff;--box-line:#7fa3a6;--ask:#cfe8e8;--ask-line:#0b7480;--ln:#6f8f92}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#1a1312;--field:#2a1d1b;--ink:#f6ebe7;--soft:#bfaaa3;--line:#43302c;--link:#7fd0d6;--rail:#08363c;--rail-2:#0c464e;--you:#c42a5a;--you-text:#ff8bab;--box:#352724;--box-line:#7d9c9e;--ask:#0f4a50;--ask-line:#5db3ba;--ln:#86a3a5}}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;display:grid;grid-template-columns:272px minmax(0,1fr);min-height:100vh;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif}
a{color:var(--link)}
nav{background:var(--rail);color:var(--rail-ink);padding:30px 16px;position:sticky;top:0;height:100vh;overflow:auto}
nav .home{display:block;padding:0 12px 20px;font-size:21px;font-weight:750;line-height:1.2;color:inherit;text-decoration:none;text-wrap:balance}
nav input{width:100%;height:44px;padding:0 13px;margin-bottom:16px;font:inherit;font-size:16px;color:var(--rail-ink);background:var(--rail-2);border:1px solid var(--ask-line);border-radius:8px}nav input::placeholder{color:var(--rail-soft);opacity:1}
nav ul,.list{list-style:none;margin:0;padding:0}
nav li{margin:0}nav li a{display:block;padding:9px 12px;border-radius:8px;color:var(--rail-soft);text-decoration:none;font-size:16px;line-height:1.35}
nav li a:hover{color:var(--rail-ink);background:var(--rail-2)}
nav li a[aria-current]{background:var(--bg);color:var(--ink);font-weight:650}
main{padding:clamp(26px,4vw,56px) clamp(16px,4vw,60px) 72px;min-width:0;container-type:inline-size}
main>*{max-width:1240px;margin-inline:auto}article{scroll-margin-top:300px}
h1{font-size:clamp(32px,4.4vw,50px);font-weight:800;line-height:1.08;letter-spacing:-.018em;margin:0 0 18px;text-wrap:balance}
h2{font-size:22px;margin:34px 0 12px}h3{font-size:18px;margin:26px 0 8px}
p,ul,ol,blockquote{max-width:68ch}p{margin:0 0 14px}li{margin:5px 0}
.intro{font-size:19px;line-height:1.55;margin-bottom:30px}.intro p{max-width:62ch}
.list{max-width:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:34px 26px;margin-top:34px}.list li{margin:0}
.list a{display:block;color:var(--ink);text-decoration:none}
.pic{display:block;width:100%;aspect-ratio:26/15;margin-bottom:14px;background:var(--field);border-radius:10px}.list a:hover .pic{outline:3px solid var(--you)}
.list b{display:block;font-size:20px;font-weight:750;line-height:1.25;margin-bottom:5px}.list a:hover b{text-decoration:underline;text-underline-offset:3px}.list span{color:var(--soft);font-size:16px;line-height:1.45;display:block}
.back{display:none}
.flow{display:grid;gap:34px;align-items:start}.flow>*{min-width:0}
.steps{list-style:none;counter-reset:s;padding:0;margin:0;max-width:74ch}.steps>li{counter-increment:s;position:relative;margin:0;padding:3px 0 24px 56px}
.steps>li::before{content:counter(s);position:absolute;left:0;top:0;width:36px;height:36px;border-radius:50%;background:var(--ask);color:var(--ink);font-size:16px;font-weight:750;line-height:36px;text-align:center;z-index:1}
.steps>li:not(:last-child)::after{content:"";position:absolute;left:17px;top:36px;bottom:0;width:2px;background:var(--ask)}
.steps>.you::before{background:var(--you);color:var(--you-ink)}.steps>.you>strong:first-child{color:var(--you-text)}
@container (min-width:900px){.flow.side{grid-template-columns:minmax(0,1.9fr) minmax(290px,1fr);gap:40px}.flow.side .steps{position:sticky;top:30px;padding-top:6px}}
.next{display:block;margin-top:52px;padding-top:20px;border-top:2px solid var(--ink);color:var(--soft);text-decoration:none}.next b{display:block;color:var(--ink);font-size:24px;line-height:1.25}.next:hover b{color:var(--link)}
details{max-width:none;margin-top:10px;border-top:1px solid var(--line)}summary{padding:12px 0;cursor:pointer;color:var(--soft)}details[open]>summary{color:var(--ink);font-weight:650}
code{font:.88em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--field);padding:1px 5px;border-radius:4px;overflow-wrap:anywhere}
pre{overflow:auto;padding:14px;background:var(--field);border-radius:8px}pre code{padding:0;background:none;overflow-wrap:normal}
blockquote{margin:0 0 14px;padding:10px 16px;background:var(--field);border-radius:8px}blockquote>:last-child{margin-bottom:0}
hr{border:0;border-top:1px solid var(--line);margin:28px 0}img{max-width:100%;height:auto}
.tw{overflow-x:auto;margin:0 0 18px}table{border-collapse:collapse;width:100%;font-size:16px}
th,td{padding:10px 12px 10px 0;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}th{color:var(--soft);font-weight:650}
figure{margin:0;padding:18px;background:var(--field);border-radius:14px}
.cv{overflow:auto;max-height:88vh}.side .cv{max-height:none}.cv svg{display:block;margin:0 auto;max-width:none}.fit .cv svg{max-width:100%;height:auto}
figure button{float:right;font:inherit;font-size:15px;min-height:40px;padding:0 14px;margin:0 0 10px 10px;color:var(--ink);background:var(--bg);border:0;border-radius:8px;cursor:pointer}figure button+.cv{clear:both}
.key{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:16px 0 0;font-size:15px}.k{width:24px;height:15px;border:1.5px solid var(--box-line);background:var(--box);border-radius:4px}.k:not(:first-child){margin-left:14px}.k.you{background:var(--you);border-color:var(--you);transform:skewX(-14deg);border-radius:2px}.k.ask{background:var(--ask);border-color:var(--ask-line)}
:focus-visible{outline:3px solid var(--you);outline-offset:2px}nav :focus-visible{outline-color:#fff}
/* no "svg" in front of these: the front page reuses the drawings through <use>, where such a selector does not reach */
.nt,.lt,.gt{font:14px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;fill:var(--ink)}.lt{font-size:12.5px}.gt{font-weight:650;fill:var(--soft)}.nt.person{font-weight:600;fill:var(--you-ink)}
.nd{fill:var(--box);stroke:var(--box-line);stroke-width:1.4}.nd.person{fill:var(--you);stroke:var(--you)}.nd.decision{fill:var(--ask);stroke:var(--ask-line)}
.grp{fill:none;stroke:var(--box-line);stroke-dasharray:3 4}.ln{fill:none;stroke:var(--ln);stroke-width:1.7}.ln.dot{stroke-dasharray:4 4}.ln.thick{stroke-width:3.2}.ah{fill:var(--ln)}.lb{fill:var(--field)}
@media (max-width:760px){body{display:block;font-size:16px}nav{position:static;height:auto;padding:18px 16px}.js nav ul{display:none}nav .home{padding:0 0 12px;font-size:19px}nav input{margin:0}.js .back{display:inline-block;margin-bottom:16px;padding:6px 0}.intro{font-size:18px}figure{margin-inline:calc(-1*clamp(16px,4vw,60px));border-radius:0;padding:16px}
thead{display:none}table,tbody,tr,td{display:block}tr{padding:10px 0;border-bottom:1px solid var(--line)}td{border:0;padding:3px 0}td::before{content:attr(data-h);display:block;color:var(--soft);font-size:14px}}
@media print{nav,.back,.next,figure button{display:none}body{display:block}.cv{max-height:none;overflow:visible}.cv svg{max-width:100%;height:auto}}
`.trim();

/** Build and write the page if it changed. Written next to the target first, then moved, so a reader never gets half a page. */
export async function writePage(root, cfg = {}) {
  const dir = String(cfg.flows?.dir || 'docs/flows').replace(/^\.\//, '').replace(/\/+$/, '');
  const page = path.posix.normalize(String(cfg.flows?.page || `${dir}/index.html`));
  if (!/\.html?$/i.test(page) || page.startsWith('../') || path.isAbsolute(page)) throw new Error(`flows.page must be an .html file inside the repo, not "${page}"`);
  const abs = path.join(root, page);
  const res = await buildPage(root, { dir, page, language: cfg.language || 'en', stamp: cfg.stamp });
  const old = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
  if (old !== null && !pageHash(old)) throw new Error(`${page} exists and was not built from the flow docs: set another "flows.page"`);
  const changed = old?.replace(/\r\n/g, '\n') !== res.html;
  if (changed) {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    const tmp = `${abs}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, res.html);
    fs.renameSync(tmp, abs);
  }
  return { ...res, page, changed };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const root = path.resolve(args.find((a) => !a.startsWith('--')) || '.');
  try {
    let cfg = {};
    try { cfg = loadConfig(root) || {}; } catch (e) { if (fs.existsSync(path.join(root, '.docs-kit.json'))) throw e; }
    if (args.includes('--check')) {
      const dir = cfg.flows?.dir || 'docs/flows', page = path.join(root, cfg.flows?.page || `${dir}/index.html`);
      const ok = fs.existsSync(page) && pageHash(fs.readFileSync(page, 'utf8')) === flowsHash(root, dir);
      console.log(ok ? 'flows page: up to date' : 'flows page: missing or older than the flow docs');
      process.exit(ok ? 0 : 1);
    }
    const r = await writePage(root, cfg);
    console.log(`flows page: ${r.page} · ${r.flows} flow(s)${r.changed ? '' : ' · no change'}`);
    for (const x of r.warnings) console.log(`  ! ${x}`);
  } catch (e) { console.error(`flows page: ${e.message}`); process.exit(1); }
}
