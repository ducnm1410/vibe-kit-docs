#!/usr/bin/env node
// Inspect a repo to pick a docs tier and the files to create. Read-only.
// node detect.mjs [root] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const json = args.includes('--json');
const root = path.resolve(args.find((a) => !a.startsWith('--')) || '.');

function listFiles() {
  try {
    return execFileSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).split('\n').filter(Boolean);
  } catch {
    const out = [];
    const walk = (d, rel = '') => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (['node_modules', '.git', 'dist', 'build', '.next', 'venv', '.venv'].includes(e.name)) continue;
        const r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(r);
      }
    };
    walk(root);
    return out;
  }
}
const files = listFiles();
const has = (re) => files.filter((f) => re.test(f));
const read = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
const pkg = (() => { try { return JSON.parse(read('package.json')); } catch { return null; } })();
const deps = pkg ? Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }) : [];
const anyDep = (...n) => n.some((x) => deps.some((d) => d === x || d.startsWith(x + '/')));

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|rb|php|cs|swift|vue|svelte|sql)$/;
const code = files.filter((f) => CODE.test(f) && !/(^|\/)(node_modules|dist|build|vendor)\//.test(f));
const tests = code.filter((f) => /(\.test\.|\.spec\.|(^|\/)tests?\/|__tests__)/.test(f));

const githubActions = has(/^\.github\/workflows\/.+\.ya?ml$/).filter((f) => !/docs-gate\.ya?ml$/.test(f)).length > 0;
const signals = {
  githubActions,
  backend: has(/(^|\/)(api|server|routes|controllers|handlers)\//).length > 0 || anyDep('express', 'fastify', 'koa', '@nestjs', 'hono', 'next') || has(/(app|main|server)\.(py|go)$/).length > 0,
  database: has(/(^|\/)(migrations|supabase|prisma|drizzle|db|sql)\//).length > 0 || has(/\.sql$/).length > 0 || anyDep('@supabase/supabase-js', 'prisma', '@prisma/client', 'drizzle-orm', 'pg', 'mysql2', 'mongoose', 'typeorm', 'sequelize', 'knex'),
  jobs: has(/(^|\/)(jobs|workers|cron|pipeline|queues?)\//).length > 0 || anyDep('node-cron', 'bullmq', 'bull', 'agenda', 'celery') || has(/railway.*cron|cron.*\.json$/i).length > 0,
  frontend: has(/\.(tsx|jsx|vue|svelte)$/).length > 0,
  deploy: has(/(^|\/)(Dockerfile|docker-compose\.ya?ml|railway.*\.json|vercel\.json|fly\.toml|netlify\.toml|render\.yaml|Procfile)$/).length > 0 || has(/^\.github\/workflows\//).length > 0,
  externalApis: [...new Set((code.filter((f) => !tests.includes(f)).slice(0, 3000).map(read).join('\n').match(/https:\/\/[a-z0-9.-]+\.(?:com|io|ai|net|org|cloud)/gi) || []).map((u) => u.replace('https://', '')))].slice(0, 25),
  scripts: pkg?.scripts ? Object.keys(pkg.scripts).length : has(/^scripts\//).length,
};

const services = [signals.backend, signals.jobs, signals.database].filter(Boolean).length;
let tier = 'small';
if (code.length > 60 || services >= 2) tier = 'medium';
if (code.length > 400 || (services >= 3 && signals.deploy)) tier = 'large';

const existing = ['README.md', 'CLAUDE.md', 'AGENTS.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md', '.env.example', '.docs-kit.json']
  .filter((f) => files.includes(f));
const existingDocs = files.filter((f) => /^docs\/.*\.md$/i.test(f));

const plan = ['README.md', 'CLAUDE.md', 'CHANGELOG.md', '.docs-kit.json', 'scripts/docs-gate.mjs'];
if (tier !== 'small') plan.push('docs/README.md', 'docs/ARCHITECTURE.md', 'docs/flows/README.md', 'docs/flows/_TEMPLATE.md', 'docs/DECISIONS.md', 'docs/COMMANDS.md', 'CONTRIBUTING.md', '.claude/rules/docs-process.md');
if (signals.backend) plan.push('docs/API.md');
if (signals.database) plan.push('docs/DATA_MODEL.md');
if (signals.deploy || tier !== 'small') plan.push('docs/RUNBOOK.md');
if (tier === 'large' || (signals.jobs && signals.backend)) plan.push('docs/SYSTEM_DESIGN.md');
if (tier === 'large' && signals.database) plan.push('docs/DATABASE_CHANGES.md');
if (tier === 'large') plan.push('docs/EXECUTION_PLAN.md', 'docs/HANDOFF_LOG.md', 'docs/specs/_TEMPLATE.md', 'SECURITY.md');
// CI only where the repo already runs GitHub Actions — never introduce CI to a repo that has none.
if (githubActions) plan.push('.github/workflows/docs-gate.yml');

// A doc that already exists under another name counts (e.g. API_ARCHITECTURE.md ⇔ docs/API.md).
const ALIASES = {
  'docs/API.md': /^docs\/[^/]*API[^/]*\.md$/i,
  'docs/ARCHITECTURE.md': /^docs\/[^/]*ARCHITECT[^/]*\.md$/i,
  'docs/DATA_MODEL.md': /^docs\/[^/]*(DATA[_-]?MODEL|SCHEMA)[^/]*\.md$/i,
  'docs/DATABASE_CHANGES.md': /^docs\/[^/]*(DATABASE|MIGRATION|DB)[^/]*\.md$/i,
  'docs/SYSTEM_DESIGN.md': /^docs\/[^/]*SYSTEM[^/]*\.md$/i,
  'docs/RUNBOOK.md': /^docs\/[^/]*(RUNBOOK|DEPLOY|OPERATION|OPS)[^/]*\.md$/i,
  'docs/DECISIONS.md': /^docs\/([^/]*DECISION[^/]*\.md|adr\/)/i,
  'docs/COMMANDS.md': /^docs\/[^/]*(COMMAND|SCRIPT)[^/]*\.md$/i,
  'docs/HANDOFF_LOG.md': /^docs\/[^/]*HANDOFF[^/]*\.md$/i,
  'docs/EXECUTION_PLAN.md': /^docs\/[^/]*(EXECUTION|ROADMAP|PLAN)[^/]*\.md$/i,
};
const equivalent = (f) => files.includes(f) ? f : (ALIASES[f] && files.find((x) => ALIASES[f].test(x))) || null;

const result = {
  root, tier, files: files.length, codeFiles: code.length, testFiles: tests.length,
  stack: { node: !!pkg, python: files.some((f) => /(pyproject\.toml|requirements\.txt)$/.test(f)), go: files.includes('go.mod'), packageManager: files.includes('pnpm-lock.yaml') ? 'pnpm' : files.includes('yarn.lock') ? 'yarn' : files.includes('bun.lockb') ? 'bun' : pkg ? 'npm' : null },
  signals, existing, existingDocs: existingDocs.length, plan: [...new Set(plan)],
  existingAs: Object.fromEntries([...new Set(plan)].map((f) => [f, equivalent(f)]).filter(([, v]) => v)),
};

if (json) { console.log(JSON.stringify(result, null, 2)); process.exit(0); }
const yes = (b) => (b ? 'yes' : 'no');
console.log(`Repo: ${root}`);
console.log(`Suggested tier: ${tier}  (${code.length} code files · ${tests.length} test files · ${files.length} files)`);
console.log(`GitHub Actions: ${yes(githubActions)} ⇒ docs-gate CI ${githubActions ? 'will be added' : 'skipped (add later with install-gate --ci)'}`);
console.log(`Backend: ${yes(signals.backend)} · DB: ${yes(signals.database)} · Background jobs: ${yes(signals.jobs)} · Frontend: ${yes(signals.frontend)} · Deploy config: ${yes(signals.deploy)}`);
if (signals.externalApis.length) console.log(`External services seen in code: ${signals.externalApis.join(', ')}`);
console.log(`Already present: ${existing.join(', ') || '—'} · docs/*.md: ${existingDocs.length}`);
console.log('File plan:');
for (const f of result.plan) {
  const eq = result.existingAs[f];
  console.log(`  ${eq ? '= ' : '+ '}${f}${eq ? `  (exists${eq !== f ? ` as ${eq}` : ''} — fill gaps only, never overwrite)` : ''}`);
}
