#!/usr/bin/env node
// Guard: every real spec must carry a group tag and its module tag, every module must be registered and have a smoke test.
// Runs automatically: before `npm test` (pretest), before every `npm run suite`, and in the git pre-commit hook.
//   node scripts/check-tags.js            check everything
//   node scripts/check-tags.js --staged   check only staged spec files (used by the hook)
// zz-* probes are exempt on purpose: they are not part of any suite.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { MODULES, NON_SUITE_FOLDERS } = require('./suites.config');

const root = path.join(__dirname, '..');
const testsDir = path.join(root, 'tests');
const byFolder = Object.fromEntries(Object.entries(MODULES).map(([tag, m]) => [m.folder, tag]));
const errors = [];
const smokeCount = Object.fromEntries(Object.keys(MODULES).map(t => [t, 0]));

function specsIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return NON_SUITE_FOLDERS.includes(e.name) ? [] : specsIn(p);
    return e.name.endsWith('.spec.ts') && !e.name.startsWith('zz-') ? [p] : [];
  });
}

let files = specsIn(testsDir);
if (process.argv.includes('--staged')) {
  const staged = execSync('git diff --cached --name-only --diff-filter=ACM', { cwd: root }).toString().split('\n').map(s => s.trim()).filter(Boolean).map(s => path.join(root, s));
  files = files.filter(f => staged.includes(f));
}

for (const f of specsIn(testsDir)) { // smoke counting always over the full set
  const tag = byFolder[path.relative(testsDir, f).split(path.sep)[0]];
  if (tag && /@smoke\b/.test(fs.readFileSync(f, 'utf8'))) smokeCount[tag]++;
}

for (const f of files) {
  const rel = path.relative(testsDir, f).split(path.sep);
  const folder = rel[0];
  const shown = rel.join('/');
  if (rel.length === 1) { errors.push(`${shown}: spec loose in tests/ root. Put it in its module folder (tests/<module>/).`); continue; }
  const tag = byFolder[folder];
  if (!tag) { errors.push(`${shown}: folder "${folder}" is not a registered module. Add it to scripts/suites.config.js (tag, name, folder) and give it a @smoke test.`); continue; }
  const src = fs.readFileSync(f, 'utf8');
  if (!/@(smoke|regression|load)\b/.test(src)) errors.push(`${shown}: no group tag. Add { tag: ['@regression', '@${tag}'] } (or @smoke / @load) to the test or its describe.`);
  if (!new RegExp(`@${tag}\\b`).test(src)) errors.push(`${shown}: missing module tag @${tag}.`);
}

if (!process.argv.includes('--staged')) {
  for (const [tag, m] of Object.entries(MODULES)) {
    if (!fs.existsSync(path.join(testsDir, m.folder))) { errors.push(`module "${tag}": folder tests/${m.folder} does not exist.`); continue; }
    if (!smokeCount[tag]) errors.push(`module "${tag}": no @smoke test. Every module needs at least one fast smoke check (see tests/SUITES.md).`);
  }
}

if (errors.length) {
  console.error(`\ncheck-tags: ${errors.length} problem(s)\n` + errors.map(e => '  - ' + e).join('\n') + '\n\nSee tests/SUITES.md for the tagging rules.');
  process.exit(1);
}
console.log(`check-tags: OK (${files.length} spec file(s) checked, ${Object.keys(MODULES).length} modules each with a smoke test)`);
