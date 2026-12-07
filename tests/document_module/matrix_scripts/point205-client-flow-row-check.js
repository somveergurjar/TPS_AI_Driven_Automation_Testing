// Point 205 - "Document count does not match between the Projects list and the Documents tab" (project 2609-01, id 43 only).
// Client flow in ONE Super Admin session: expand the project row (count N) -> Documents tab -> upload one Project document ->
// header back arrow -> read the row WITHOUT reload. FIXED when the row shows N+1 and equals the Documents tab and the API.
// Cleans up: deletes ONLY documents whose exact name starts with "QA205 " (this run's doc + any names in CLEAN_NAMES, comma separated).
//
// Run:   node tests/document_module/matrix_scripts/point205-client-flow-row-check.js
// Notes: inside a project the sidebar "Projects" does nothing - the way back to the list is the header arrow (mouse click at 218,83).
//        Screenshots go to $SHD (session scratchpad) or the OS temp folder, never the repo.
const fs = require('fs'), path = require('path'), os = require('os');
const L = require('./lib.js');
const PROJ = '2609-01', PID = 43;
const NAME = 'QA205 CLIENTFLOW ' + Date.now();
const EXTRA = (process.env.CLEAN_NAMES || '').split(',').map(s => s.trim()).filter(Boolean);
const PDF = path.resolve(__dirname, '../../../test-data/calibration-certificate-rev1.pdf');
const SHOTS = process.env.SHD || os.tmpdir();
const uniq = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'c205-')); const f = path.join(d, 'point205-count-check.pdf'); fs.writeFileSync(f, Buffer.concat([fs.readFileSync(PDF), Buffer.from(`\n%uniq205 ${Date.now()}-${Math.random()}\n`)])); return f; };
const say = (...a) => console.log(a.join(' '));
const rowCount = async p => { const t = await p.locator('body').innerText(); const m = t.match(/(\d+)\s*EQUIPMENT\s*[·•.]\s*(\d+)\s*DRAWINGS?\s*[·•.]\s*(\d+)\s*DOCUMENTS?/i); return m ? { line: m[0], docs: Number(m[3]) } : { line: '(row line not visible)', docs: null }; };

(async () => {
  for (const n of EXTRA) if (!/^QA205 /.test(n)) throw new Error('refusing CLEAN_NAMES entry that is not a QA205 test doc: ' + n);
  const { b, ctx, page, H } = await L.login('SUPER');
  const api = async () => (await (await ctx.request.get(L.API + `/api/projects/${PID}/overview-counts`, { headers: H, timeout: 60000 })).json()).documentCount;
  const openList = async () => { await page.getByText('Projects', { exact: true }).first().click(); await page.waitForTimeout(3500); await page.getByPlaceholder(/Search Projects/i).fill(PROJ); await page.waitForTimeout(2500);
    // the row is a toggle: only click it when it is not already expanded
    if (!(await page.getByText('PROJECT OVERALL').first().isVisible().catch(() => false))) { await page.getByText(PROJ, { exact: true }).first().click(); }
    await page.waitForTimeout(4000); };
  const filter = () => page.locator('th:has-text("DOCUMENT NAME") input[placeholder="Filter..."]').first();
  const gotoDocs = async () => { if (await filter().isVisible().catch(() => false)) return; await page.getByText('PROJECT OVERALL').first().click(); await page.waitForTimeout(3000); await page.getByText('Documents', { exact: true }).first().click(); await page.waitForTimeout(4000); };
  const del = async name => {
    if (!/^QA205 /.test(name)) throw new Error('refusing to delete a non-QA205 document: ' + name);
    await gotoDocs(); await filter().fill(''); await filter().fill(name); await page.waitForTimeout(2500);
    const rows = page.locator('table tbody tr').filter({ hasText: name }); const n = await rows.count();
    if (n === 0) { say('  not found, nothing to delete:', name); return; }
    if (n !== 1) throw new Error(n + ' rows match ' + name + ' - refusing to delete');
    await rows.first().locator('button[title*="Delete" i], button:has(svg.lucide-trash2), button:has(svg.lucide-trash-2)').first().click(); await page.waitForTimeout(1200);
    await page.locator('button:has-text("Delete")').last().click(); await page.waitForTimeout(3500);
    say('  deleted', name, '| API count now', await api());
  };

  let a0, verdict = 'NOT FIXED', detail = '';
  try {
    await openList(); a0 = await api(); const r0 = await rowCount(page); say('S1 row BEFORE:', r0.line, '| API', a0);
    await gotoDocs();
    await page.getByRole('button', { name: 'Upload Document' }).click(); await page.waitForTimeout(2500);
    await page.getByPlaceholder('ENTER DOCUMENT NAME').fill(NAME);
    const s = page.locator('select');
    await s.nth(0).selectOption({ label: 'PROJECT REQUIREMENTS' }); await page.waitForTimeout(800);
    await s.nth(1).selectOption({ label: 'USER REQUIREMENT SPECIFICATION' }); await s.nth(2).selectOption({ label: 'TPS' }); await s.nth(3).selectOption({ label: 'AUTHORIZED ACCESS' });
    await page.locator('input[type="file"]').first().setInputFiles(uniq()); await page.waitForTimeout(2500);
    await page.getByRole('button', { name: 'Save Document' }).click();
    await page.getByText('Saving...').waitFor({ state: 'detached', timeout: 40000 }).catch(() => {}); await page.waitForTimeout(3500);
    const a1 = await api(); say('S2 API after upload:', a1, '(expected', a0 + 1 + ')');
    const tab = (await page.locator('body').innerText()).match(/(\d+)\s*documents?/i); const tabN = tab ? Number(tab[1]) : null; say('S3 Documents tab header:', tab ? tab[0] : '(n/a)');
    await page.mouse.click(218, 83); await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(SHOTS, 'p205_after_back_arrow.png') }).catch(() => {});
    const r1 = await rowCount(page); say('S4 row right after the back arrow (no reload, no click):', r1.line);
    detail = `row=${r1.docs} tab=${tabN} api=${a1} expected=${a0 + 1}`;
    verdict = r1.docs === a0 + 1 && r1.docs === tabN && r1.docs === a1 ? 'FIXED' : 'NOT FIXED';
  } catch (e) { say('SCRIPT PROBLEM (not a product verdict):', String(e.message).split('\n')[0]); verdict = 'INCONCLUSIVE'; await page.screenshot({ path: path.join(SHOTS, 'p205_fail.png') }).catch(() => {}); }

  try { await openList(); await page.getByText('PROJECT OVERALL').first().click(); await page.waitForTimeout(3000); await page.getByText('Documents', { exact: true }).first().click(); await page.waitForTimeout(4000); } catch (e) { say('  (could not reach the Documents tab for cleanup:', String(e.message).split('\n')[0] + ')'); }
  for (const n of [NAME, ...EXTRA]) { try { await del(n); } catch (e) { say('  !! delete failed (remove by hand):', n, String(e.message).split('\n')[0]); } }
  say('FINAL API count', await api(), '| baseline before run', a0);
  say(`VERDICT 205: ${verdict} (${detail})`);
  await b.close();
})().catch(e => { console.log('FATAL', String(e.message).split('\n')[0]); process.exit(1); });
