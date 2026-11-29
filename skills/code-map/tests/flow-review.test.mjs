import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts');
const run = (script, root, ...args) => execFileSync('node', [path.join(SCRIPTS, script), root, ...args], { encoding: 'utf8', env: { ...process.env, CODEMAP_UNATTENDED: '' }, stdio: ['ignore', 'pipe', 'pipe'] });

test('refresh flags flows whose steps pass through edited, moved or deleted code', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-flows-'));
  const w = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
  w('src/ui.js', "import { save } from './store.js';\nexport function onClick() { return save(1); }\n");
  w('src/store.js', "import { log } from './log.js';\nexport function save(x) { log(x); return x; }\n");
  w('src/log.js', 'export function log(x) { return x; }\n');
  w('src/other.js', 'export const other = 1;\n');
  execFileSync('git', ['init', '-q'], { cwd: root });
  run('scan.mjs', root);
  w('codemap/architecture.json', JSON.stringify({
    project: { name: 'T', summary: 'Test app.' },
    nodes: [{ id: 'app', label: 'App', kind: 'service', summary: 'The app.', paths: ['src'] }],
    flows: [
      { id: 'save', title: 'Save', steps: [{ node: 'src/ui.js', note: 'click' }, { node: 'src/store.js', note: 'save' }] },
      { id: 'other', title: 'Other', steps: [{ node: 'src/log.js', note: 'a' }, { node: 'src/other.js', note: 'b' }] },
    ],
  }));
  run('build.mjs', root);
  // change the logic of a step of "save" only
  w('src/store.js', "import { log } from './log.js';\nexport function save(x) { log(x * 2); return x * 2; }\n");
  const out = JSON.parse(run('refresh.mjs', root, '--json'));
  assert.equal(out.changes.flowsToReview, 1);
  const item = out.next.find((n) => n.code === 'review_flows');
  assert.ok(item, 'review_flows in NEXT');
  assert.deepEqual(item.flows.map((f) => f.id), ['save']);
  assert.match(item.flows[0].changed[0], /src\/store\.js edited/);
  const changes = JSON.parse(fs.readFileSync(path.join(root, 'codemap/.cache/changes.json'), 'utf8'));
  assert.equal(changes.flowsToReview.length, 1);
  // nothing changed ⇒ nothing to review
  const again = JSON.parse(run('refresh.mjs', root, '--json'));
  assert.equal(again.changes.flowsToReview, 0);
  assert.ok(!again.next.some((n) => n.code === 'review_flows'));
});
