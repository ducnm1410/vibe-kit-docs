// Mermaid flowchart → inline SVG, laid out by the elkjs copy that code-map ships. No network, no browser.
// Covers what flow docs use: all box shapes, `&`, chains, labelled / dotted / thick arrows, subgraphs, and the stroke
// part of classDef / style. Anything else (sequenceDiagram, a syntax it does not know) throws: the page then shows the
// source, so a diagram is never dropped or drawn wrong without anyone noticing.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let ELK;
const engine = () => (ELK ||= require('../../../code-map/assets/vendor/elk.bundled.js'));

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' };
export const decode = (s) => s.replace(/[&#](lt|gt|amp|quot|apos|nbsp);/g, (_, n) => ENT[n])
  .replace(/&?#(\d{1,7});/g, (m, n) => (Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : m));

// ---------- parse ----------
const SHAPES = [['(((', [')))'], 'round'], ['((', ['))'], 'round'], ['([', ['])'], 'round'], ['[[', [']]'], 'box'], ['[(', [')]'], 'store'],
  ['{{', ['}}'], 'box'], ['{', ['}'], 'decision'], ['[/', ['/]', '\\]'], 'person'], ['[\\', ['\\]', '/]'], 'person'], ['(', [')'], 'round'], ['[', [']'], 'box'], ['>', [']'], 'box']];
const label = (s) => {
  let t = s.trim();
  if (/^"[\s\S]*"$/.test(t)) t = t.slice(1, -1);
  t = t.replace(/^`([\s\S]*)`$/, '$1').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:b|i|u|em|strong|small|code|span|sub|sup)(?:\s[^>]*)?>/gi, '').replace(/\*\*(.+?)\*\*/g, '$1');
  return decode(t).split('\n').map((x) => x.trim()).join('\n').trim();
};

export function parseFlowchart(src) {
  const text = src.replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^\s*%%.*$/gm, '');
  const head = text.match(/^\s*(?:flowchart|graph)(?:[ \t]+(TB|TD|BT|LR|RL))?[ \t]*(?:;|\n|$)/);
  if (!head) throw new Error(`not a flowchart: ${text.trim().split(/\s/)[0] || 'empty'}`);
  const nodes = new Map();
  const groups = new Map();
  const edges = [];
  const classes = {};
  const styles = {}; // node id → stroke declarations
  const stack = [];
  const strokes = (s) => Object.fromEntries(s.split(/,(?=\s*[a-z-]+\s*:)/).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()])
    .filter(([k, v]) => /^stroke(-width|-dasharray)?$/.test(k) && /^(?:#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d\s.,%]+\)|[\d\s.,]+(?:px)?)$/i.test(v)));
  let i = head[0].length;
  const fail = (why) => { throw new Error(`${why} at "${text.slice(i, i + 30).split('\n')[0]}"`); };
  const blank = () => { while (/[ \t]/.test(text[i] || '')) i++; };
  const eat = (re) => { const m = text.slice(i).match(re); if (m) i += m[0].length; return m; };

  /** Text up to one of `ends`, skipping over a quoted part. */
  const until = (ends) => {
    const from = i;
    blank();
    if (text[i] === '"') { const q = text.indexOf('"', i + 1); if (q < 0) fail('unclosed quote'); i = q + 1; }
    let at = -1, end = '';
    for (const e of ends) { const p = text.indexOf(e, i); if (p >= 0 && (at < 0 || p < at)) { at = p; end = e; } }
    if (at < 0) fail('unclosed label');
    i = at + end.length;
    return label(text.slice(from, at));
  };
  const node = () => {
    const id = eat(/^[\p{L}\p{N}_]+(?:[-.][\p{L}\p{N}_]+)*/u)?.[0];
    if (!id) fail('unknown syntax');
    let n = groups.get(id) || nodes.get(id);
    if (!n) nodes.set(id, n = { id, text: id, shape: 'box', group: stack.at(-1), classes: [] });
    const s = SHAPES.find(([open]) => text.startsWith(open, i));
    if (s) { i += s[0].length; n.text = until(s[1]); n.shape = s[2]; }
    const c = eat(/^:::([\w-]+)/);
    if (c) n.classes?.push(c[1]);
    return id;
  };
  const nodeList = () => {
    const ids = [node()];
    for (;;) { const back = i; blank(); if (text[i] !== '&') { i = back; return ids; } i++; blank(); ids.push(node()); }
  };
  const link = () => {
    const full = eat(/^(<)?(-{2,}[->]|-\.+->?|={2,}[=>]|~{3,}|-{2,}[xo](?=[\s|]))/);
    if (full) {
      const e = { arrow: /[>xo]$/.test(full[2]), back: !!full[1], dotted: full[2][1] === '.', thick: full[2][0] === '=', hidden: full[2][0] === '~', text: '' };
      blank();
      if (text[i] === '|') { i++; e.text = until(['|']); }
      return e;
    }
    const m = eat(/^(<)?--[ \t]*("[^"]*"|[^\n]+?)[ \t]*-{2,}([->xo])/) || eat(/^(<)?-\.[ \t]*("[^"]*"|[^\n]+?)[ \t]*\.+-(>)?/) || eat(/^(<)?==[ \t]*("[^"]*"|[^\n]+?)[ \t]*={2,}(>)?/);
    if (!m) return null;
    return { arrow: !!m[3] && m[3] !== '-', back: !!m[1], dotted: /^<?-\./.test(m[0]), thick: /^<?=/.test(m[0]), text: label(m[2]) };
  };

  while (i < text.length) {
    if (/[\s;]/.test(text[i])) { i++; continue; }
    let m;
    if ((m = eat(/^classDef[ \t]+([\w,-]+)[ \t]+([^\n]+)/))) { for (const c of m[1].split(',')) classes[c] = strokes(m[2].replace(/;\s*$/, '')); continue; }
    if ((m = eat(/^class[ \t]+([^\n]+?)[ \t]+([\w-]+)[ \t]*(?=;|\n|$)/))) { for (const id of m[1].split(',')) styles[id.trim()] = { ...styles[id.trim()], ...classes[m[2]], $class: m[2] }; continue; }
    if ((m = eat(/^style[ \t]+(\S+)[ \t]+([^\n]+)/))) { styles[m[1]] = { ...styles[m[1]], ...strokes(m[2].replace(/;\s*$/, '')) }; continue; }
    if (eat(/^(?:linkStyle|click|direction|accTitle|accDescr)\b[^\n]*/)) continue;
    if ((m = eat(/^subgraph\b[ \t]*([^\n]*)/))) {
      const g = m[1].replace(/;\s*$/, '').match(/^([^\s["]+)?\s*(?:\[([\s\S]*)\]|("[^"]*"))?$/);
      const id = g?.[1] || `sub-${groups.size}`;
      groups.set(id, { id, text: g ? label(g[2] ?? g[3] ?? g[1] ?? '') : label(m[1]), parent: stack.at(-1) });
      nodes.delete(id);
      stack.push(id);
      continue;
    }
    if (eat(/^end\b(?=[ \t]*(?:;|\n|$))/)) { if (!stack.length) fail('"end" without a subgraph'); stack.pop(); continue; }
    let from = nodeList();
    for (;;) {
      blank();
      const e = link();
      if (!e) break;
      blank();
      if (text[i] === '\n') while (/\s/.test(text[i] || '')) i++;
      const to = nodeList();
      for (const a of from) for (const b of to) edges.push({ ...e, from: a, to: b });
      from = to;
    }
    blank();
    if (i < text.length && !/[\n;]/.test(text[i])) fail('unknown syntax');
  }
  if (stack.length) throw new Error('a subgraph without "end"');
  if (!nodes.size) throw new Error('no boxes');
  for (const n of nodes.values()) {
    const { $class, ...own } = styles[n.id] || {};
    n.style = Object.assign({}, ...n.classes.map((c) => classes[c]), classes[$class], own);
  }
  return { direction: head[1] || 'TB', nodes: [...nodes.values()], groups: [...groups.values()], edges };
}

// ---------- measure: no browser here, so a width per kind of letter, a little on the wide side ----------
const FONT = 14, LINE = 19, SMALL = 12.5;
const wide = (c) => /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60\u{1f000}-\u{1faff}]/u.test(c);
const width = (s, size = FONT) => [...s.normalize('NFC')].reduce((w, c) => w + (wide(c) ? 1.05 : /[mwMW@%—⇒→①-⑳]/.test(c) ? 0.95 : /\p{Lu}/u.test(c) ? 0.73 : /[iljtfrI.,:;'|()[\]! /]/.test(c) ? 0.38 : 0.6), 0) * size;
function wrap(s, max, size) {
  const out = [];
  for (const line of s.split('\n')) {
    let cur = '';
    for (let word of line.split(/\s+/)) {
      while (width(word, size) > max) { // one long word (a path, Chinese or Japanese text): cut it
        let n = 1;
        const chars = [...word];
        while (n < chars.length && width(chars.slice(0, n + 1).join(''), size) <= max) n++;
        if (cur) { out.push(cur); cur = ''; }
        out.push(chars.slice(0, n).join(''));
        word = chars.slice(n).join('');
      }
      const next = cur ? `${cur} ${word}` : word;
      if (cur && width(next, size) > max) { out.push(cur); cur = word; } else cur = next;
    }
    out.push(cur);
  }
  return out;
}

// ---------- draw ----------
const r1 = (n) => Math.round(n * 10) / 10;
function rounded(pts, r = 8) {
  let d = `M${r1(pts[0].x)} ${r1(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const cut = (p) => { const l = Math.hypot(p.x - b.x, p.y - b.y) || 1; const k = Math.min(r, l / 2) / l; return `${r1(b.x + (p.x - b.x) * k)} ${r1(b.y + (p.y - b.y) * k)}`; };
    d += `L${cut(a)}Q${r1(b.x)} ${r1(b.y)} ${cut(c)}`;
  }
  return d + `L${r1(pts.at(-1).x)} ${r1(pts.at(-1).y)}`;
}
const textAt = (lines, cx, cy, lh, cls) => `<text class="${cls}" text-anchor="middle">${lines.map((l, i) => `<tspan x="${r1(cx)}" y="${r1(cy + (i - (lines.length - 1) / 2) * lh + lh * 0.26)}">${esc(l)}</tspan>`).join('')}</text>`;
function outline(shape, x, y, w, h) {
  const poly = (...p) => `<polygon points="${p.map(([a, b]) => `${r1(x + a)},${r1(y + b)}`).join(' ')}"`;
  if (shape === 'person') return poly([12, 0], [w, 0], [w - 12, h], [0, h]);
  if (shape === 'decision') return poly([18, 0], [w - 18, 0], [w, h / 2], [w - 18, h], [18, h], [0, h / 2]);
  if (shape === 'store') return `<path d="M${r1(x)} ${r1(y + 6)}a${r1(w / 2)} 6 0 0 1 ${r1(w)} 0v${r1(h - 12)}a${r1(w / 2)} 6 0 0 1 ${r1(-w)} 0zm0 0a${r1(w / 2)} 6 0 0 0 ${r1(w)} 0"`;
  return `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${shape === 'round' ? r1(Math.min(h / 2, 22)) : 8}"`;
}

/** { svg, width, height, person }: `person` says whether a box marks something a person does. `id` keeps the arrowhead ids of several diagrams on a page apart. */
export async function flowchartSvg(src, { id = 'd', title = '' } = {}) {
  const g = parseFlowchart(src);
  const pad = { decision: [52, 24], person: [48, 22], store: [32, 32], round: [36, 20], box: [28, 20] };
  const elk = new Map();
  for (const n of g.nodes) {
    n.lines = wrap(n.text, 230, FONT);
    const [px, py] = pad[n.shape];
    elk.set(n.id, { id: `n:${n.id}`, width: Math.max(56, Math.ceil(Math.max(...n.lines.map((l) => width(l))) + px)), height: n.lines.length * LINE + py });
  }
  const root = { id: 'root', children: [], edges: [], layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': { TB: 'DOWN', TD: 'DOWN', BT: 'UP', LR: 'RIGHT', RL: 'LEFT' }[g.direction], 'elk.edgeRouting': 'ORTHOGONAL',
    'elk.hierarchyHandling': 'INCLUDE_CHILDREN', 'elk.spacing.nodeNode': '28', 'elk.layered.spacing.nodeNodeBetweenLayers': '40', 'elk.spacing.edgeNode': '18',
    'elk.spacing.edgeEdge': '14', 'elk.layered.spacing.edgeNodeBetweenLayers': '18', 'elk.spacing.edgeLabel': '4', 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER', // a loop back to an earlier step must not push the first step down
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.padding': '[top=12,left=12,bottom=12,right=12]' } };
  for (const s of g.groups) elk.set(s.id, { id: `n:${s.id}`, children: [], layoutOptions: { 'elk.padding': '[top=40,left=16,bottom=16,right=16]' } });
  for (const s of g.groups) (s.parent ? elk.get(s.parent) : root).children.push(elk.get(s.id));
  for (const n of g.nodes) (n.group ? elk.get(n.group) : root).children.push(elk.get(n.id));
  for (const s of g.groups) if (!elk.get(s.id).children.length) Object.assign(elk.get(s.id), { width: width(s.text) + 32, height: 44 });
  g.edges.forEach((e, k) => {
    e.lines = e.text ? wrap(e.text, 170, SMALL) : [];
    root.edges.push({ id: `e:${k}`, sources: [`n:${e.from}`], targets: [`n:${e.to}`],
      labels: e.lines.length ? [{ text: e.text, width: Math.ceil(Math.max(...e.lines.map((l) => width(l, SMALL))) + 10), height: e.lines.length * 16 + 4, layoutOptions: { 'elk.edgeLabels.inline': 'true' } }] : [] });
  });
  const out = await new (engine())().layout(root);

  const at = new Map([['root', { x: 0, y: 0 }]]);
  const place = (n, ox, oy) => { for (const c of n.children || []) { const p = { x: ox + c.x, y: oy + c.y, w: c.width, h: c.height }; at.set(c.id, p); place(c, p.x, p.y); } };
  place(out, 0, 0);
  const body = [];
  for (const s of g.groups) { const p = at.get(`n:${s.id}`); body.push(`<rect class="grp" x="${r1(p.x)}" y="${r1(p.y)}" width="${r1(p.w)}" height="${r1(p.h)}" rx="10"/><text class="gt" x="${r1(p.x + 16)}" y="${r1(p.y + 24)}">${esc(s.text)}</text>`); }
  const labels = [];
  out.edges.forEach((o, k) => {
    const e = g.edges[k];
    const c = at.get(o.container) || at.get('root');
    if (e.hidden) return;
    for (const s of o.sections || []) {
      const pts = [s.startPoint, ...(s.bendPoints || []), s.endPoint].map((p) => ({ x: p.x + c.x, y: p.y + c.y }));
      body.push(`<path class="ln${e.dotted ? ' dot' : ''}${e.thick ? ' thick' : ''}" d="${rounded(pts)}"${e.arrow ? ` marker-end="url(#${id}-a)"` : ''}${e.back ? ` marker-start="url(#${id}-a)"` : ''}/>`);
    }
    const l = o.labels?.[0];
    if (l) labels.push(`<rect class="lb" x="${r1(l.x + c.x)}" y="${r1(l.y + c.y)}" width="${r1(l.width)}" height="${r1(l.height)}" rx="4"/>${textAt(e.lines, l.x + c.x + l.width / 2, l.y + c.y + l.height / 2, 16, 'lt')}`);
  });
  for (const n of g.nodes) {
    const p = at.get(`n:${n.id}`);
    const style = Object.entries(n.style).map(([k, v]) => `${k}:${v}`).join(';');
    body.push(`${outline(n.shape, p.x, p.y, p.w, p.h)} class="nd ${n.shape}"${style ? ` style="${esc(style)}"` : ''}/>${textAt(n.lines, p.x + p.w / 2, p.y + p.h / 2 + (n.shape === 'store' ? 4 : 0), LINE, `nt ${n.shape}`)}`);
  }
  const w = Math.ceil(out.width), h = Math.ceil(out.height);
  const first = at.get(`n:${g.nodes[0].id}`);
  return { width: w, height: h, top: first.x + first.w / 2, person: g.nodes.some((n) => n.shape === 'person'),
    svg: `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><defs><marker id="${id}-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ah" d="M0 0L10 5L0 10z"/></marker></defs><g id="${id}">${body.join('')}${labels.join('')}</g></svg>` };
}
