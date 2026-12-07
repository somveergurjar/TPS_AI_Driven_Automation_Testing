#!/usr/bin/env node
// TestNG-style suite runner: run a GROUP (smoke | regression | client_bug) for every module, or for the modules you name.
//   npm run suite -- smoke                      all modules, smoke group
//   npm run suite -- regression documents sq    two modules, regression group
//   npm run suite -- client_bug                 every client-point regression test
//   npm run suite -- smoke --workers=1          extra flags go to Playwright
// Groups and modules are the tags in the test titles (see tests/SUITES.md). A module with no test in the
// group is reported as EMPTY, never silently skipped. Dev is health-checked first: if the login page
// does not answer, the whole run is BLOCKED (not FAIL), so an outage is not read as a regression.
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
try { require('dotenv').config(); } catch (_) { /* dotenv optional */ }

const cfg = require('./suites.config');
const MODULES = Object.fromEntries(Object.entries(cfg.MODULES).map(([k, v]) => [k, v.name]));
const ALIAS = cfg.ALIAS;
const GROUPS = cfg.GROUPS;

const args = process.argv.slice(2);
const group = args.find(a => GROUPS.includes(a));
if (!group) { console.error(`Usage: npm run suite -- <${GROUPS.join('|')}> [module ...] [playwright flags]\nModules: ${Object.keys(MODULES).join(', ')} (aliases: ${Object.keys(ALIAS).join(', ')})`); process.exit(2); }
const flags = args.filter(a => a.startsWith('-'));
const named = args.filter(a => !a.startsWith('-') && a !== group).map(a => ALIAS[a] || a);
const bad = named.filter(m => !MODULES[m]);
if (bad.length) { console.error('Unknown module(s): ' + bad.join(', ')); process.exit(2); }
const modules = named.length ? named : Object.keys(MODULES);

async function health() {
  const base = process.env.BASE_URL || 'https://dev.liveaccess.ai';
  try { const r = await fetch(`${base}/login`, { signal: AbortSignal.timeout(30000) }); return r.ok ? '' : `login page returned HTTP ${r.status}`; }
  catch (e) { return `login page unreachable (${e.message})`; }
}

(async () => {
  // fail fast if a spec or module is missing its group/module tag
  if (spawnSync('node', [path.join(__dirname, 'check-tags.js')], { stdio: 'inherit' }).status) { console.log('SUITE: tag check failed, fix the tags first.'); process.exit(4); }
  const down = await health();
  if (down) { console.log(`\nSUITE ${group}: BLOCKED, dev not healthy: ${down}. No tests were run.`); process.exit(3); }
  const rows = [];
  for (const m of modules) {
    const out = path.join(os.tmpdir(), `suite-${group}-${m}.json`);
    try { fs.unlinkSync(out); } catch (_) {}
    console.log(`\n===== ${MODULES[m]}  [@${group} @${m}] =====`);
    const grep = `(?=.*@${group})(?=.*@${m})`;
    const r = spawnSync('npx', ['playwright', 'test', '--project=chromium', '--grep', `"${grep}"`, '--reporter=json', ...flags],
      { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: out }, maxBuffer: 1 << 28 });
    let s = null;
    try { s = JSON.parse(fs.readFileSync(out, 'utf8')).stats; } catch (_) {}
    if (!s || (s.expected + s.unexpected + s.flaky + s.skipped) === 0) { rows.push({ m, status: 'EMPTY', p: 0, f: 0, fl: 0, sk: 0 }); console.log('no tests in this group'); continue; }
    rows.push({ m, status: s.unexpected ? 'FAIL' : s.flaky ? 'FLAKY' : 'PASS', p: s.expected, f: s.unexpected, fl: s.flaky, sk: s.skipped });
    console.log(`${rows.at(-1).status}: passed ${s.expected}, failed ${s.unexpected}, flaky ${s.flaky}, skipped ${s.skipped}`);
  }
  console.log(`\n================ SUITE ${group.toUpperCase()} SUMMARY ================`);
  console.log('Module'.padEnd(22) + 'Status'.padEnd(8) + 'Passed'.padEnd(8) + 'Failed'.padEnd(8) + 'Flaky'.padEnd(7) + 'Skipped');
  for (const r of rows) console.log(MODULES[r.m].padEnd(22) + r.status.padEnd(8) + String(r.p).padEnd(8) + String(r.f).padEnd(8) + String(r.fl).padEnd(7) + r.sk);
  const failed = rows.filter(r => r.status === 'FAIL');
  const empty = rows.filter(r => r.status === 'EMPTY').map(r => MODULES[r.m]);
  if (empty.length) console.log(`\nNo ${group} tests yet for: ${empty.join(', ')}`);
  console.log(failed.length ? `\nRESULT | SUITE-${group} | FAIL | ${failed.map(r => MODULES[r.m]).join(', ')}` : `\nRESULT | SUITE-${group} | PASS | ${rows.length - empty.length} module(s) green`);
  process.exit(failed.length ? 1 : 0);
})();
