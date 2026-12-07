#!/usr/bin/env node
// Nightly / on-change runner. Runs each module's tests (smoke, then regression), then reports what is NEW
// compared with the previous run: new failures (something broke), fixed tests, build change, and which
// dependent modules are at risk. Deterministic: no AI tokens are used here; the AI agents read the output.
//
//   node scripts/nightly.js                              all modules, smoke + regression
//   node scripts/nightly.js --groups smoke               smoke only (fast)
//   node scripts/nightly.js --modules equipment,tag      only these modules
//   node scripts/nightly.js --changed equipment          equipment + everything that depends on it
//   node scripts/nightly.js --out reports/nightly/x      custom output folder
// Output: reports/nightly/<date>/{summary.md,<module>.json}, reports/nightly/latest.json (the baseline for the next run).
// Exit codes: 0 no new failures | 1 new failures | 3 dev unhealthy (BLOCKED, nothing run) | 2 bad usage
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
try { require('dotenv').config(); } catch (_) { /* dotenv optional */ }

const { MODULES, dependentsOf } = require('./modules.manifest');
const cfg = require('./suites.config');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const list = (v) => (v ? v.split(',').map(s => s.trim()).filter(Boolean).map(s => cfg.ALIAS[s] || s) : []);
const groups = list(opt('groups', 'smoke,regression'));
const onlyMods = list(opt('modules'));
const changed = list(opt('changed'));
for (const g of groups) if (!cfg.GROUPS.includes(g)) { console.error(`Unknown group ${g}`); process.exit(2); }
for (const m of [...onlyMods, ...changed]) if (!MODULES[m]) { console.error(`Unknown module ${m}`); process.exit(2); }

let modules = Object.keys(MODULES);
let reason = 'all modules';
if (onlyMods.length) { modules = onlyMods; reason = 'named modules'; }
if (changed.length) { modules = [...new Set([...changed, ...dependentsOf(changed)])]; reason = `changed: ${changed.join(', ')} + dependents`; }

const root = path.join(__dirname, '..');
const nightlyDir = path.join(root, 'reports', 'nightly');
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const outDir = path.resolve(root, opt('out', path.join('reports', 'nightly', stamp)));
fs.mkdirSync(outDir, { recursive: true });
const latestFile = path.join(nightlyDir, 'latest.json');
let prev = null;
try { prev = JSON.parse(fs.readFileSync(latestFile, 'utf8')); } catch (_) {}

const base = process.env.BASE_URL || 'https://dev.liveaccess.ai';

// Build fingerprint: hash of the script bundles the login page loads. Changes when the front end is redeployed.
async function fingerprint() {
  try {
    const html = await (await fetch(`${base}/login`, { signal: AbortSignal.timeout(30000) })).text();
    const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]).sort();
    return { ok: true, hash: crypto.createHash('sha1').update(srcs.join('|') || html).digest('hex').slice(0, 12), scripts: srcs.length };
  } catch (e) { return { ok: false, error: e.message }; }
}

// flatten a Playwright JSON report into [{id, file, title, status}]
function collect(report) {
  const out = [];
  const walk = (suite, file) => {
    for (const s of suite.specs || []) {
      const last = s.tests?.[0]?.results?.at(-1);
      const st = s.tests?.[0]?.status; // expected | unexpected | flaky | skipped
      out.push({ id: `${s.file || file} › ${s.title}`, file: s.file || file, title: s.title,
        status: st === 'expected' ? 'pass' : st === 'unexpected' ? 'fail' : st === 'flaky' ? 'flaky' : 'skip',
        error: st === 'unexpected' ? String(last?.error?.message || '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').find(l => l.trim()) || '' : '' });
    }
    for (const c of suite.suites || []) walk(c, c.file || file);
  };
  for (const s of report.suites || []) walk(s, s.file);
  return out;
}

(async () => {
  const fp = await fingerprint();
  if (!fp.ok) {
    const msg = `NIGHTLY: BLOCKED, dev not reachable (${fp.error}). No tests were run.`;
    console.log(msg); fs.writeFileSync(path.join(outDir, 'summary.md'), `# Nightly ${stamp}\n\n${msg}\n`); process.exit(3);
  }
  if (spawnSync('node', [path.join(__dirname, 'check-tags.js')], { stdio: 'inherit' }).status) { console.log('NIGHTLY: tag check failed.'); process.exit(4); }

  const buildChanged = prev?.build && prev.build !== fp.hash;
  console.log(`Build fingerprint ${fp.hash} (${buildChanged ? 'CHANGED since last run' : prev ? 'same as last run' : 'first run'}); running ${modules.length} module(s): ${reason}; groups: ${groups.join(', ')}`);

  const results = {};   // module -> { tests: {id: status}, counts, failures[] }
  const t0 = Date.now();
  for (const m of modules) {
    const tests = [];
    for (const g of groups) {
      const out = path.join(os.tmpdir(), `nightly-${g}-${m}.json`);
      try { fs.unlinkSync(out); } catch (_) {}
      console.log(`\n===== ${MODULES[m].name}  [@${g} @${m}] =====`);
      spawnSync('npx', ['playwright', 'test', '--project=chromium', '--grep', `"(?=.*@${g})(?=.*@${m})"`, '--reporter=json'],
        { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: out }, maxBuffer: 1 << 28 });
      try { for (const t of collect(JSON.parse(fs.readFileSync(out, 'utf8')))) tests.push({ ...t, group: g }); } catch (_) { console.log('no readable result'); }
    }
    const map = {}; for (const t of tests) map[t.id] = t.status === 'fail' ? 'fail' : (map[t.id] === 'fail' ? 'fail' : t.status);
    const c = { pass: 0, fail: 0, flaky: 0, skip: 0 }; for (const s of Object.values(map)) c[s]++;
    results[m] = { counts: c, tests: map, failures: tests.filter(t => t.status === 'fail').map(t => ({ id: t.id, error: t.error })) };
    fs.writeFileSync(path.join(outDir, `${m}.json`), JSON.stringify({ module: m, ...results[m] }, null, 1));
    console.log(`${MODULES[m].name}: pass ${c.pass}, fail ${c.fail}, flaky ${c.flaky}, skip ${c.skip}`);
  }

  // diff against previous run (only for modules run this time)
  const newFail = {}, fixed = {};
  for (const m of modules) {
    const before = prev?.results?.[m]?.tests; if (!before) continue;
    const now = results[m].tests;
    newFail[m] = Object.keys(now).filter(id => now[id] === 'fail' && before[id] !== 'fail');
    fixed[m] = Object.keys(now).filter(id => now[id] === 'pass' && before[id] === 'fail');
  }
  const brokenMods = modules.filter(m => (newFail[m] || []).length);
  const atRisk = [...new Set(dependentsOf(brokenMods))].filter(m => !brokenMods.includes(m));

  const L = [];
  L.push(`# Nightly run ${stamp}`, '', `Scope: ${reason}. Groups: ${groups.join(', ')}. Duration: ${Math.round((Date.now() - t0) / 60000)} min.`,
    `Build: \`${fp.hash}\` ${buildChanged ? '**CHANGED since last run** (front end redeployed)' : prev ? '(unchanged)' : '(first run, no baseline yet)'}`, '',
    '| Module | Pass | Fail | Flaky | Skip | New failures | Fixed |', '|---|---|---|---|---|---|---|');
  for (const m of modules) { const c = results[m].counts; L.push(`| ${MODULES[m].name} | ${c.pass} | ${c.fail} | ${c.flaky} | ${c.skip} | ${prev ? (newFail[m] || []).length : 'n/a'} | ${prev ? (fixed[m] || []).length : 'n/a'} |`); }
  L.push('');
  if (!prev) L.push('First run: this becomes the baseline. "New failures" are counted from the next run.', '');
  if (brokenMods.length) {
    L.push('## Existing functionality that broke (passed last run, fails now)');
    for (const m of brokenMods) { L.push(`### ${MODULES[m].name}`); for (const id of newFail[m]) L.push(`- ${id}${(results[m].failures.find(f => f.id === id) || {}).error ? `: ${results[m].failures.find(f => f.id === id).error}` : ''}`); }
    L.push('');
    if (atRisk.length) L.push('## Integration risk (modules that depend on a broken one)', atRisk.map(m => `- ${MODULES[m].name}${modules.includes(m) ? '' : ' (not run this time, run it next)'}`).join('\n'), '');
  } else if (prev) L.push('No existing functionality broke since the last run.', '');
  const stillFail = modules.filter(m => results[m].counts.fail).map(m => `${MODULES[m].name} (${results[m].counts.fail})`);
  if (stillFail.length) L.push(`Failing now (new or known): ${stillFail.join(', ')}`, '');
  fs.writeFileSync(path.join(outDir, 'summary.md'), L.join('\n'));

  // update baseline: merge so a partial run does not erase other modules' history
  fs.mkdirSync(nightlyDir, { recursive: true });
  fs.writeFileSync(latestFile, JSON.stringify({ at: new Date().toISOString(), build: fp.hash, results: { ...(prev?.results || {}), ...results } }, null, 1));

  console.log('\n' + L.join('\n'));
  console.log(`\nRESULT | NIGHTLY | ${brokenMods.length ? 'NEW-FAILURES | ' + brokenMods.map(m => MODULES[m].name).join(', ') : 'NO-NEW-FAILURES'} | ${path.relative(root, outDir)}`);
  process.exit(brokenMods.length ? 1 : 0);
})();
