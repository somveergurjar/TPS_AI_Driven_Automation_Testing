/**
 * UI retest, second pass: the cases where the first pass was inconclusive (B-02/T-07 persisted values after a long wait, B-03 locked Standard, D-01 qty box
 * that snaps back when cleared, D-02 read from the QTY column) plus G-01 as TPS Engineer. Drafts created through the API only as a starting point; deleted afterwards.
 * G-01 leaves ONE Pending TPS Review quote behind (cannot be deleted) - no client e-mail is sent for Pending.
 */
import { test, request as pwRequest, Page } from '@playwright/test';
import { API, QuoteApi, openQuoteFromList, openRoleSession } from './helpers';

const SHOT = process.env.SQ_EVIDENCE ?? '.';
const flat = (s: string) => s.replace(/\n+/g, ' | ').replace(/\t/g, ' ');
const log = (id: string, msg: string) => console.log(`RESULT ${id} :: ${msg}`);

test('UI retest pass 2', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const S = await openRoleSession(browser, 'superAdmin'); const E = await openRoleSession(browser, 'engineer');
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  const api = new QuoteApi(ctx, S.token); const eApi = new QuoteApi(ctx, E.token);
  const add = (tok: string, rev: number, part: number, qty: number) => ctx.post(`${API}/api/spare-part-quotes/${rev}/lines?confirmIncrease=true`, { headers: { authorization: tok }, data: { pidId: 97, masterSparePartId: part, qty } });
  const step = async (id: string, fn: () => Promise<void>) => { try { await fn(); } catch (e: any) { log(id, 'SCRIPT ERROR ' + String(e.message).split('\n')[0]); } };
  const closeDialog = async (p: Page) => { await p.getByRole('button', { name: /^cancel$/i }).first().click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(500); };
  /** Everything the page shows that looks like a message (toast / inline error), excluding the sidebar. */
  const messages = async (p: Page) => (await p.locator('main [class*=red], main [class*=error], [role=alert], [role=status], [class*=oast]').allInnerTexts().catch(() => [])).map(flat).filter(Boolean).join(' / ') || 'none';

  try {
    // ---- B-02 / T-07 / B-03: type, Save Override, wait 4s, then RELOAD and read what was really saved
    await step('B-02', async () => {
      const p = S.page; const main = () => p.locator('main').first();
      const q = (await api.create('CustomSelection')).body; await add(S.token, q.sparePartQuoteRevisionId, 1035, 2);
      const cases: Array<[string, number, string]> = [['price -5', 1, '-5'], ['price 1,000,000,000,000', 1, '1000000000000'], ['price 2,000,000', 1, '2000000'], ['discount 150', 2, '150'], ['discount -2', 2, '-2'], ['price 55 (valid)', 1, '55']];
      for (const [label, box, v] of cases) {
        await openQuoteFromList(p, q.quoteNumber);
        const input = main().locator('tbody tr').first().locator('input').nth(box); await input.fill(''); await input.pressSequentially(v); await input.press('Tab'); await p.waitForTimeout(1200);
        await p.locator('.fixed textarea, .fixed input[type=text]').last().fill('retest').catch(() => {});
        await p.getByRole('button', { name: /save override/i }).click({ timeout: 4000 }).catch(() => {});
        await p.waitForTimeout(4000);
        const dialogText = flat(await p.locator('.fixed').last().innerText().catch(() => ''));
        const stuck = /Save Override|Saving/.test(dialogText) ? dialogText.slice(-60) : 'dialog closed';
        const msg = await messages(p);
        await p.screenshot({ path: `${SHOT}/ui2_B02_${label.replace(/\W+/g, '_')}.png` });
        await closeDialog(p);
        await openQuoteFromList(p, q.quoteNumber);
        const saved = await main().locator('tbody tr').first().locator('input').evaluateAll(els => els.map(e => (e as HTMLInputElement).value).join(' / '));
        log('B-02/T-07', `${label}: after Save -> ${stuck}; message: ${msg}; SAVED after reload (qty / price / discount) = ${saved}`);
      }
    });
    await step('B-03', async () => {
      const p = S.page; const main = () => p.locator('main').first();
      const q = (await api.create('TwoYearOperating')).body; await openQuoteFromList(p, q.quoteNumber);
      const boxes = main().locator('tbody tr').first().locator('input');
      log('B-03', `Standard draft: banner "Recommended parts and quantities are locked", boxes per line = ${await boxes.count()}, disabled = ${await boxes.evaluateAll(els => els.map(e => (e as HTMLInputElement).disabled).join(','))}`);
      const before = await boxes.evaluateAll(els => els.map(e => (e as HTMLInputElement).value).join(' / '));
      await boxes.nth(0).fill(''); await boxes.nth(0).pressSequentially('1'); await boxes.nth(0).press('Tab'); await p.waitForTimeout(1200);
      await p.locator('.fixed textarea, .fixed input[type=text]').last().fill('retest B-03').catch(() => {});
      await p.getByRole('button', { name: /save override/i }).click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(3500);
      const dialogText = flat(await p.locator('.fixed').last().innerText().catch(() => ''));
      const msg = await messages(p); await p.screenshot({ path: `${SHOT}/ui2_B03.png` }); await closeDialog(p);
      await openQuoteFromList(p, q.quoteNumber);
      const after = await main().locator('tbody tr').first().locator('input').evaluateAll(els => els.map(e => (e as HTMLInputElement).value).join(' / '));
      log('B-03', `price 1 typed on locked Standard line: dialog after Save: ${dialogText.slice(-70)}; message: ${msg}; boxes before = ${before}, after reload = ${after}; header: ${flat(await main().innerText()).slice(0, 60)}`);
    });

    // ---- D-01: qty box replaced via select-all (clearing it makes the box snap back, which corrupted pass 1)
    await step('D-01', async () => {
      const p = S.page; const main = () => p.locator('main').first();
      const q = (await api.create('CustomSelection')).body; await add(S.token, q.sparePartQuoteRevisionId, 1036, 2);
      for (const v of ['0', '-1', '1000000000', '1.5', '3']) {
        await openQuoteFromList(p, q.quoteNumber);
        const input = main().locator('tbody tr').first().locator('input').nth(0);
        await input.click(); await p.keyboard.press('Control+A'); await p.keyboard.type(v); await input.press('Tab'); await p.waitForTimeout(2500);
        const shown = await input.inputValue(); const dlg = flat(await p.locator('.fixed').last().innerText().catch(() => '')); const msg = await messages(p);
        await p.screenshot({ path: `${SHOT}/ui2_D01_${v.replace(/\W+/g, '_')}.png` });
        await p.getByRole('button', { name: /^(cancel|no)$/i }).first().click({ timeout: 1500 }).catch(() => {});
        await openQuoteFromList(p, q.quoteNumber);
        const saved = await main().locator('tbody tr').first().locator('input').nth(0).inputValue();
        log('D-01', `qty "${v}": box shows ${shown}; popup/dialog: ${/Dashboard/.test(dlg) ? '(none)' : dlg.slice(0, 150)}; message: ${msg}; SAVED after reload = ${saved}`);
      }
    });

    // ---- D-02: QTY column text of a Strategic Standard draft
    await step('D-02', async () => {
      const p = S.page; const main = () => p.locator('main').first();
      const q = (await api.create('Strategic')).body; await openQuoteFromList(p, q.quoteNumber);
      const rows = await main().locator('tbody tr').evaluateAll(trs => trs.map(tr => { const td = Array.from(tr.querySelectorAll('td')); return `${(td[0]?.textContent ?? '').trim().slice(0, 6)}=${(td[2]?.textContent ?? '').trim()}`; }));
      log('D-02', `Strategic Standard draft, TPS ID=QTY per row: ${rows.join(', ')}`);
      await p.screenshot({ path: `${SHOT}/ui2_D02.png`, fullPage: true });
    });

    // ---- G-03 exact UI text
    await step('G-03', async () => {
      const p = S.page; const q = (await api.create('CustomSelection')).body; await openQuoteFromList(p, q.quoteNumber);
      await p.getByRole('button', { name: /Generate Quotation/ }).click(); await p.waitForTimeout(600);
      log('G-03', `empty quote, click Generate Quotation -> on screen: ${flat(await p.locator('body').innerText()).match(/Failed[^|]*|Add at least[^|]*|Cannot issue[^|]*/g)?.join(' / ') ?? 'nothing found'}`);
      await p.screenshot({ path: `${SHOT}/ui2_G03.png` });
    });

    // ---- G-01 as TPS Engineer: unpriced part with a typed price, then Generate
    await step('G-01', async () => {
      const p = E.page; const main = () => p.locator('main').first();
      const q = (await eApi.create('CustomSelection')).body; await add(E.token, q.sparePartQuoteRevisionId, 1038, 1);
      await openQuoteFromList(p, q.quoteNumber);
      const price = main().locator('tbody tr').first().locator('input').nth(1); await price.fill(''); await price.pressSequentially('5'); await price.press('Tab'); await p.waitForTimeout(1200);
      await p.locator('.fixed textarea, .fixed input[type=text]').last().fill('retest G-01').catch(() => {});
      await p.getByRole('button', { name: /save override/i }).click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(2500);
      await openQuoteFromList(p, q.quoteNumber);
      log('G-01', `Engineer typed price 5 on unpriced S01038 -> line shows: ${flat(await main().locator('tbody tr').first().innerText()).slice(0, 140)}`);
      await main().getByRole('button', { name: /Generate Quotation/ }).click(); await p.waitForTimeout(1000);
      const confirm = p.getByRole('button', { name: /^(generate|confirm|yes|issue)/i }).last();
      if (await confirm.isVisible().catch(() => false)) await confirm.click(); await p.waitForTimeout(3500);
      const t = flat(await p.locator('body').innerText());
      log('G-01', `after Generate -> status line: ${flat(await main().innerText()).slice(0, 70)}; messages: ${await messages(p)}; body mentions: ${t.match(/pending[^|]*|issued[^|]*|review[^|]*/gi)?.slice(0, 4).join(' / ') ?? 'n/a'}`);
      await p.screenshot({ path: `${SHOT}/ui2_G01.png`, fullPage: true });
      eApi.created.splice(0);   // Pending quotes cannot be deleted - nothing to clean
    });
  } finally { await api.cleanup(); await eApi.cleanup(); await ctx.dispose(); await S.context.close(); await E.context.close(); }
});
