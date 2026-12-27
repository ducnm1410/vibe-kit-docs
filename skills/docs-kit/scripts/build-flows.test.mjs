import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPage, writePage } from './build-flows.mjs';
import { flowsHash, pageHash, runGate } from './docs-gate.mjs';
import { parseFlowchart, flowchartSvg } from './lib/mermaid-svg.mjs';
import { inline, markdown } from './lib/md-html.mjs';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'build-flows.mjs');
const site = (files) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'flows-'));
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  return d;
};
const FLOW = '# Refund\n\n> Last updated: 2026-01-02\n\nYou ask, a person approves.\n\n```mermaid\nflowchart TD\n  A[/"You click Refund"/] --> B{"Over 50?"}\n  B -- Yes --> C["Waits"]\n```\n\nSee [exports](export.md), [plan](../PLAN.md#x).\n';
const FILES = { 'docs/flows/refund.md': FLOW, 'docs/flows/export.md': '# Export\n\nRuns nightly.\n', 'docs/flows/_TEMPLATE.md': '# {{T}}',
  'docs/flows/README.md': '# What it does\n\n| Flow | Answers |\n|---|---|\n| [Refund](refund.md) | Who approves? |\n' };
const edges = (s) => parseFlowchart(s).edges.map((e) => [e.from, e.to, e.text]);

test('page: features in the order of the index, its questions, links between flows, no template', async () => {
  const d = site(FILES);
  const { html, warnings, flows } = await buildPage(d);
  assert.deepEqual([flows, warnings], [2, []]);
  assert.ok(html.indexOf('id="refund"') < html.indexOf('id="export"'));
  assert.match(html, /<title>What it does<\/title>/);
  assert.match(html, /<b>Refund<\/b><span>Who approves\?<\/span><\/a>/);
  assert.match(html, /<b>Export<\/b><span>Runs nightly\.<\/span>/);
  assert.match(html, /<a href="#export">exports<\/a>/);
  assert.match(html, /<a href="\.\.\/PLAN\.md#x">plan<\/a>/);
  assert.match(html, /class="nd person"/);
  assert.match(html, /You do this/);
  assert.doesNotMatch(html, /2026-01-02/);
  assert.doesNotMatch(html, /\{\{T\}\}/);
  assert.match((await buildPage(d, { language: 'vi' })).html, /<html lang="vi">[\s\S]*Tìm tính năng[\s\S]*Bạn làm/);
});

test('page: only the feature is open; diagram and steps side by side, what a person does is marked; sections are folded', async () => {
  const { html } = await buildPage(site({ 'docs/flows/x.md': '# X\n\nIt sorts.\n\n1. AI sorts.\n2. **You click "Add"**: done.\n\n```mermaid\nflowchart TD\n  A --> B\n```\n\n```\n## not a heading\n```\n\n## Limits\n\nTen a day.\n\n1. **Bold** here\n' }));
  assert.match(html, /<div class="intro"><p>It sorts\.<\/p><\/div>\n<div class="flow side"><figure>[\s\S]*<\/figure><ol class="steps"><li>AI sorts\.<\/li><li class="you"><strong>You click/);
  assert.match(html, /<a href="#x"><svg class="pic"[^>]*><use href="#d1"\/><\/svg><b>X<\/b><span>It sorts\./);
  assert.match((await buildPage(site({ 'docs/flows/x.md': '```mermaid\nflowchart LR\n A["one long label here"] --> B["two long label here"] --> C["three long label here"] --> D["four long label here"]\n```\n\n1. x\n' }))).html, /<div class="flow"><figure>/);
  assert.match(html, /<pre><code>## not a heading/);
  assert.match(html, /<details><summary>Limits<\/summary><p>Ten a day\.<\/p>\n<ol><li><strong>Bold/);
  assert.doesNotMatch(html, /<details open/);
});

test('page: same source ⇒ same bytes, also with CRLF; written once; a stranger\'s file is never overwritten', async () => {
  const a = site(FILES), b = site(Object.fromEntries(Object.entries(FILES).map(([f, t]) => [f, t.replace(/\n/g, '\r\n')])));
  assert.equal((await buildPage(a)).html, (await buildPage(b)).html);
  assert.equal((await writePage(a)).changed, true);
  assert.equal((await writePage(a)).changed, false);
  const c = site({ ...FILES, 'docs/flows/index.html': '<h1>mine</h1>' });
  await assert.rejects(writePage(c), /was not built from the flow docs/);
  assert.equal(fs.readFileSync(path.join(c, 'docs/flows/index.html'), 'utf8'), '<h1>mine</h1>');
  await assert.rejects(writePage(a, { flows: { page: '../out.html' } }), /inside the repo/);
  await assert.rejects(writePage(a, { flows: { page: 'docs/flows/refund.md' } }), /\.html/);
});

test('page: text in a doc never becomes markup or a script link', async () => {
  const evil = '# <script>alert(1)</script>\n\n<img src=x onerror=alert(1)> [a](javascript:alert(1)) [b](data:text/html,x) `</code><b>`\n\n| a"onx |\n|---|\n| <i>x</i> |\n\n```mermaid\nflowchart TD\n  A["<script>alert(2)</script>"] --> B["x"]\n  style A stroke:url(javascript:x),stroke-width:2px\n```\n\n```mermaid\nsequenceDiagram\n  A->>B: </pre><script>\n```\n';
  const { html, warnings } = await buildPage(site({ 'docs/flows/x.md': evil }));
  assert.equal((html.match(/<script/g) || []).length, 1); // the page's own
  assert.doesNotMatch(html, /<img src=x|href="(?:javascript|data):|url\(java/);
  assert.equal(warnings.length, 1);
  assert.match(html, /class="raw"[\s\S]*sequenceDiagram/); // shown as text, not dropped
});

test('gate: warns when the page is behind; the page needs no date line', async () => {
  const d = site(FILES);
  const cfg = { code: ['src/**'], docs: ['docs/**'], ignore: [], always: [], rules: [], flows: { page: 'docs/flows/index.html' }, stamp: { pattern: 'Last updated: (\\d{4}-\\d{2}-\\d{2})' } };
  const run = (f) => runGate({ root: d, cfg, files: [f], now: '2026-01-02' });
  assert.deepEqual(run('docs/flows/refund.md').warnings.map((w) => w.kind).filter((k) => k === 'page'), ['page']);
  await writePage(d, cfg);
  assert.deepEqual(run('docs/flows/refund.md').warnings.filter((w) => w.kind === 'page'), []);
  assert.equal(runGate({ root: d, cfg, files: ['docs/flows/index.html'], now: '2030-01-01' }).ok, true);
  assert.equal(pageHash(fs.readFileSync(path.join(d, 'docs/flows/index.html'), 'utf8')), flowsHash(d));
  fs.appendFileSync(path.join(d, 'docs/flows/export.md'), 'More.\n');
  const r = run('docs/flows/export.md');
  assert.equal(r.ok, true);
  assert.equal(r.warnings.filter((w) => w.kind === 'page').length, 1);
});

test('gate: the page is never code, and "./" in its path changes nothing', async () => {
  const d = site(FILES);
  const cfg = { code: ['**/*'], docs: ['**/*.md'], ignore: [], always: ['CHANGELOG.md'], rules: [], flows: { page: './docs/flows/index.html' }, stamp: { pattern: 'Last updated: (\\d{4}-\\d{2}-\\d{2})' } };
  assert.equal((await writePage(d, cfg)).page, 'docs/flows/index.html');
  const r = runGate({ root: d, cfg, files: ['docs/flows/index.html'], now: '2030-01-01' });
  assert.deepEqual([r.problems, r.warnings], [[], []]);
  assert.equal(runGate({ root: d, cfg: { ...cfg, docs: ['docs/**'] }, files: ['docs/flows/index.html'], now: '2030-01-01' }).ok, true);
});

test('CLI: builds, --check tells whether the page is current', () => {
  const d = site(FILES);
  const run = (...a) => spawnSync(process.execPath, [CLI, d, ...a], { encoding: 'utf8' });
  assert.equal(run('--check').status, 1);
  assert.match(run().stdout, /docs\/flows\/index\.html · 2 flow\(s\)/);
  assert.equal(run('--check').status, 0);
  assert.match(run().stdout, /no change/);
});

test('flowchart: arrows, labels, chains, &, shapes, entities', () => {
  assert.deepEqual(edges('flowchart TD\nA-->B\nB -- yes --> C\nC -->|"no | maybe"| D\nD -. "a -- b" .-> E\nE == t ==> F\nF --- G & H --> I'),
    [['A', 'B', ''], ['B', 'C', 'yes'], ['C', 'D', 'no '], ['D', 'E', 'a -- b'], ['E', 'F', 't'], ['F', 'G', ''], ['F', 'H', ''], ['G', 'I', ''], ['H', 'I', '']].map((e) => (e[1] === 'D' ? ['C', 'D', 'no | maybe'] : e)));
  const n = Object.fromEntries(parseFlowchart('graph LR\r\n%% note\r\nA[(Kho dữ liệu)] --> B{{h}}; C([s]) --> D((r))\r\nE[/"x &lt;tên&gt;<br/>y (z)"/]:::hot\r\nclassDef hot stroke:#f00,stroke-width:3px,fill:#000\r\nđích-1["ok"]').nodes.map((x) => [x.id, x]));
  assert.deepEqual([n.A.shape, n.A.text, n.C.shape, n.E.shape, n.E.text, n['đích-1'].text], ['store', 'Kho dữ liệu', 'round', 'person', 'x <tên>\ny (z)', 'ok']);
  assert.deepEqual(n.E.style, { stroke: '#f00', 'stroke-width': '3px' });
});

test('flowchart: subgraphs are drawn, loops keep the first step on top, unknown syntax is refused', async () => {
  const s = await flowchartSvg('flowchart TD\nsubgraph S["Nhóm một"]\n A --> B\nend\nB --> C\nC --> A');
  assert.match(s.svg, /class="grp"[\s\S]*Nhóm một/);
  const loop = await flowchartSvg('flowchart TD\nA["first"] --> B["second"] --> C["third"] --> A\nC --> B');
  const y = (t) => Number(loop.svg.match(new RegExp(`y="([\\d.]+)">${t}<`))[1]);
  assert.ok(y('first') < y('second') && y('second') < y('third'));
  for (const bad of ['sequenceDiagram\nA->>B: x', 'flowchart TD\nA["x --> B', 'flowchart TD\nA@{ shape: doc }', 'flowchart TD\nsubgraph S\nA-->B', 'flowchart TD']) await assert.rejects(flowchartSvg(bad), undefined, bad);
});

test('markdown: tables with escaped pipes, nested and numbered lists, emphasis, code', async () => {
  const ctx = { href: (t) => t, fence: async (l, c) => `[${l}:${c}]` };
  assert.match(await markdown('| A | B |\n|:--|--:|\n| a \\| b | **c** |', ctx), /<td data-h="A">a \| b<\/td><td data-h="B"><strong>c<\/strong><\/td>/);
  assert.equal(await markdown('- a\n  - b\n- c', ctx), '<ul><li>a\n<ul><li>b</li></ul></li><li>c</li></ul>');
  assert.equal(await markdown('3. x\n4. y', ctx), '<ol start="3"><li>x</li><li>y</li></ol>');
  assert.equal(await markdown('1. x\n\n   ```js\n   1 < 2\n   ```\n2. y', ctx), '<ol><li>x\n[js:1 < 2]</li><li>y</li></ol>');
  assert.equal(inline('snake_case_name `a*b*` *em* 2 * 3 * 4 a&lt;b <', (t) => t), 'snake_case_name <code>a*b*</code> <em>em</em> 2 * 3 * 4 a&lt;b &lt;');
});

test('page: "##" headings in the flows README group the menu and the front page', async () => {
  const files = { 'docs/flows/a.md': '# A\n\nx\n', 'docs/flows/b.md': '# B\n\nx\n', 'docs/flows/c.md': '# C\n\nx\n' };
  const { html } = await buildPage(site({ ...files, 'docs/flows/README.md': '# T\n\n## Money <b>\n\n| Flow | Answers |\n|---|---|\n| [B](b.md) | q |\n\n## Posts\n\n| Flow | Answers |\n|---|---|\n| [A](a.md) | q |\n' }));
  const seen = [...html.split('<main>')[0].matchAll(/<h2>(.*?)<\/h2>|<li><a href="#(\w)">/g)].map((m) => m[1] || m[2]);
  assert.deepEqual(seen, ['Money &lt;b&gt;', 'b', 'Posts', 'a', 'Other', 'c']);
  assert.equal(html.split('<section id="home">')[1].split('</section>')[0].match(/<h2>/g).length, 3);
  const one = await buildPage(site({ ...files, 'docs/flows/README.md': '# T\n\n## Flows\n\n| [A](a.md) | q |\n| [B](b.md) | q |\n| [C](c.md) | q |\n' }));
  assert.ok(!one.html.includes('<h2>'), 'a single group needs no title');
});
