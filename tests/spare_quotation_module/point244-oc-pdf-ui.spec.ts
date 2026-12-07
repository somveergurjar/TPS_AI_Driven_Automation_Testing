/**
 * Point 244 (UI side): opens Spare Quotes > Orders > an issued OC in the browser, clicks the PDF button the user sees,
 * captures the PDF the UI actually fetches and checks the header column split. Read-only.
 * Run: SHD=<tmp> npx playwright test tests/spare_quotation_module/point244-oc-pdf-ui.spec.ts --project=chromium --workers=1 --reporter=line
 * Prints "244UI-VERDICT". Needs pdftotext on PATH.
 */
import { test } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { openRoleSession, openSpareQuotes } from './helpers';

const OUT = process.env.SHD ?? '.';
test.setTimeout(240_000);
const FIELDS = ['Contact', 'OC Number', 'Issue date', 'Quotation', 'Client PO', 'PO Date', 'Project', 'Basis', 'Delivery', 'Lead time'];

test('244 UI: OC PDF from the Orders screen', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  const S = await openRoleSession(browser, 'superAdmin'); const p = S.page;
  await openSpareQuotes(p, 'History');
  const main = p.locator('main').first();
  console.log('244UI list text: ' + (await main.innerText()).replace(/\s+/g, ' ').slice(0, 300));
  await p.getByText(/OC-0002/).first().click();
  await p.waitForURL(/order-confirmations\/\d+/, { timeout: 20_000 }); await p.waitForTimeout(2500);
  const btns = (await main.locator('button, a').allInnerTexts()).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  console.log('244UI buttons on OC page: ' + btns.join(' / '));
  await p.screenshot({ path: path.join(OUT, 'oc-detail-ui.png') });
  const pdfBtn = main.getByRole('button', { name: /^\s*Export PDF\s*$/i }).or(main.getByRole('link', { name: /^\s*Export PDF\s*$/i })).first();
  const hasBtn = await pdfBtn.isVisible().catch(() => false);
  console.log('244UI PDF button visible: ' + hasBtn);
  let verdict = 'NOT-FIXED/UNVERIFIED (no PDF button reachable in UI)';
  if (hasBtn) {
    const respP = p.waitForResponse(r => /order-confirmations\/\d+\/pdf/.test(r.url()), { timeout: 30_000 }).catch(() => null);
    const popP = p.context().waitForEvent('page', { timeout: 15_000 }).catch(() => null);
    await pdfBtn.click();
    const resp = await respP; const pop = await popP;
    if (pop) { await pop.waitForTimeout(2500); await pop.screenshot({ path: path.join(OUT, 'oc-pdf-popup.png') }).catch(() => {}); console.log('244UI popup url: ' + pop.url()); }
    if (resp && resp.status() === 200) {
      const f = path.join(OUT, 'OC-ui.pdf'); fs.writeFileSync(f, await resp.body());
      const txt = execFileSync('pdftotext', ['-f', '1', '-l', '1', '-layout', f, '-'], { encoding: 'utf8' });
      const lines = txt.split('\n'); const head = lines.slice(0, Math.max(10, lines.findIndex(l => /TPS ID/.test(l))));
      const right: string[] = [], left: string[] = [];
      for (const fl of FIELDS) for (const l of head) { const m = new RegExp(fl + ':', 'i').exec(l); if (m) (m.index > 50 ? right : left).push(fl); }
      console.log(`244UI header fields RIGHT (${right.length}): ${right.join(', ')} | LEFT (${left.length}): ${left.join(', ')}`);
      verdict = right.length <= 5 ? `FIXED in UI (right ${right.length}, left ${left.length}; client shot: 10 right)` : `NOT FIXED in UI (right ${right.length})`;
    } else verdict = `PDF request from UI -> ${resp ? resp.status() : 'none captured'}`;
  }
  console.log('244UI-VERDICT | ' + verdict);
  await S.context.close();
});
