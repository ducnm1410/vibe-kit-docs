#!/usr/bin/env node
// Keeps a code map up to date after every commit: a git post-commit hook that starts `refresh.mjs --auto`
// in the background. That run costs no tokens: it re-scans, carries descriptions over, flags what changed and
// rebuilds the map; what needs a model (new descriptions, flows to re-read) waits in codemap/.cache/pending.json
// for the next "update the code map".
//
// usage: node hook.mjs install|uninstall|status [root] [--json]
//
// The hook goes in each mapped repo's shared .git/hooks (so every worktree gets it). An existing post-commit
// hook is kept as post-commit.local and runs first. The hook finds the map in the repo or up to 3 folders
// above it (a map of several repos side by side), and the skill through codemap/.cache/skill.json, which every
// build writes. It does nothing when either is missing, and is turned off per repo with
// `git config codemap.auto false` or for one command with CODEMAP_AUTO=0.
import fs from 'node:fs';
import path from 'node:path';
import { git, mapDir, parseArgs, printJson, readJsonFile } from './lib/common.mjs';

import { fileURLToPath } from 'node:url';
const MARK = 'vibe-kit code-map hook';
const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];
const root = path.resolve(args._[1] || '.');
if (!['install', 'uninstall', 'status'].includes(cmd)) {
  console.error('usage: node hook.mjs install|uninstall|status [root] [--json]');
  process.exit(2);
}

const HOOK = `#!/bin/sh
# ${MARK} (post-commit): refreshes the code map in the background after each commit (no tokens).
# Written by the code-map skill's hook.mjs; edits are overwritten. An earlier hook was kept as post-commit.local.
# Off for this repo: git config codemap.auto false · off for one commit: CODEMAP_AUTO=0 git commit …
hookdir=$(dirname "$0")
if [ -x "$hookdir/post-commit.local" ]; then "$hookdir/post-commit.local" "$@"; fi
[ "$CODEMAP_AUTO" = "0" ] && exit 0
[ "$(git config --get codemap.auto)" = "false" ] && exit 0
d=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
i=0
while [ ! -f "$d/codemap/graph.json" ] && [ $i -lt 3 ]; do d=$(dirname "$d"); i=$((i+1)); done
[ -f "$d/codemap/graph.json" ] && [ -f "$d/codemap/.cache/skill.json" ] || exit 0
skill=$(sed -n 's/.*"dir"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p' "$d/codemap/.cache/skill.json")
[ -f "$skill/scripts/refresh.mjs" ] || exit 0
grep -q -- "--auto" "$skill/scripts/refresh.mjs" || exit 0  # an older skill without background refreshes
command -v node >/dev/null 2>&1 || exit 0
if [ -n "$CODEMAP_HOOK_WAIT" ]; then node "$skill/scripts/refresh.mjs" "$d" --auto; exit 0; fi
( cd "$d" && node "$skill/scripts/refresh.mjs" "$d" --auto </dev/null >/dev/null 2>&1 & )
exit 0
`;

/** The git repos the map covers (one, or several side by side), as absolute paths. */
function mappedRepos() {
  const out = new Set();
  try {
    const g = readJsonFile(path.join(mapDir(root, { migrate: false }), 'graph.json'));
    for (const r of g.meta?.repos || []) out.add(path.join(root, r.path));
  } catch {}
  if (!out.size) out.add(root);
  return [...out].filter((r) => git(r, ['rev-parse', '--git-dir']));
}

function hookFile(repo) {
  const hooksPath = git(repo, ['config', '--get', 'core.hooksPath']);
  if (hooksPath) return { managed: hooksPath };
  const common = path.resolve(repo, git(repo, ['rev-parse', '--git-common-dir']) || '.git');
  return { file: path.join(common, 'hooks', 'post-commit') };
}
const isOurs = (f) => fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(MARK);
const rel = (p) => path.relative(root, p) || '.';

const results = [];
const repos = mappedRepos();
if (!repos.length) results.push({ repo: '.', ok: false, note: 'not a git repo: nothing to hook (the SessionStart hook still refreshes the map when it falls behind)' });
for (const repo of repos) {
  const h = hookFile(repo);
  const r = { repo: rel(repo) };
  if (h.managed) {
    Object.assign(r, { ok: false, installed: false, note: `core.hooksPath is "${h.managed}" (another hook manager): add this to its post-commit hook instead — node "${path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'refresh.mjs')}" "${root}" --auto &` });
  } else if (cmd === 'install') {
    const f = h.file;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (fs.existsSync(f) && !isOurs(f)) {
      if (fs.existsSync(f + '.local')) { Object.assign(r, { ok: false, installed: false, note: `${f} and ${f}.local both exist: merge them by hand, then run this again` }); results.push(r); continue; }
      fs.renameSync(f, f + '.local');
      r.kept = 'post-commit.local';
    }
    const was = isOurs(f) && fs.readFileSync(f, 'utf8') === HOOK;
    fs.writeFileSync(f, HOOK, { mode: 0o755 });
    fs.chmodSync(f, 0o755);
    Object.assign(r, { ok: true, installed: true, note: was ? 'already installed' : `installed post-commit hook${r.kept ? ' (the existing hook was kept as post-commit.local and runs first)' : ''}` });
  } else if (cmd === 'uninstall') {
    const f = h.file;
    if (isOurs(f)) {
      fs.rmSync(f);
      if (fs.existsSync(f + '.local')) fs.renameSync(f + '.local', f);
      Object.assign(r, { ok: true, installed: false, note: 'removed the post-commit hook' });
    } else Object.assign(r, { ok: true, installed: false, note: 'no code-map hook here' });
  } else {
    const on = isOurs(h.file), off = git(repo, ['config', '--get', 'codemap.auto']) === 'false';
    Object.assign(r, { ok: true, installed: on, disabled: off, note: on ? (off ? 'installed, but turned off (git config codemap.auto false)' : 'installed') : 'not installed' });
  }
  results.push(r);
}
if (args.json) await printJson({ schema: 'codemap/hook-result@1', ok: results.every((r) => r.ok), command: cmd, repos: results });
else for (const r of results) console.log(`${r.ok ? '✓' : '!'} ${r.repo}: ${r.note}`);
