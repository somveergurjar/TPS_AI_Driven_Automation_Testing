/**
 * UI retest, third pass: D-01 on the line Qty box. The part picker has no quantity field (parts are added with their default quantity), so the Qty box on
 * the quote line is the only place a user can type a quantity. Keystroke by keystroke, own throwaway draft only.
 */
import { test, request as pwRequest } from '@playwright/test';
import { API, QuoteApi, openQuoteFromList, openRoleSession } from './helpers';

const SHOT = process.env.SQ_EVIDENCE ?? '.';
const flat = (s: string) => s.replace(/\n+/g, ' | ').replace(/\t/g, ' ');
const log = (id: string, msg: string) => console.log(`RESULT ${id} :: ${msg}`);

test('UI retest pass 3 - line quantity box', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(400_000);
  const S = await openRoleSession(browser, 'superAdmin'); const p = S.page; const main = () => p.locator('main').first();
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true }); const api = new QuoteApi(ctx, S.token);
  try {
    const q = (await api.create('CustomSelection')).body;
    await ctx.post(`${API}/api/spare-part-quotes/${q.sparePartQuoteRevisionId}/lines?confirmIncrease=true`, { headers: { authorization: S.token }, data: { pidId: 97, masterSparePartId: 1036, qty: 2 } });
    await openQuoteFromList(p, q.quoteNumber);
    const box = () => main().locator('tbody tr').first().locator('input').nth(0);
    log('D-01', `qty box attributes: ${await box().evaluate(e => `type=${e.getAttribute('type')} min=${e.getAttribute('min')} max=${e.getAttribute('max')} step=${e.getAttribute('step')}`)}`);
    for (const v of ['0', '-1', '1000000000', '1.5', '7']) {
      await box().focus(); for (let i = 0; i < 12; i++) await p.keyboard.press('Backspace'); await p.waitForTimeout(300);
      const afterClear = await box().inputValue();
      let shown = '';
      for (const ch of v) { await p.keyboard.press(ch); shown += `[${ch}→${await box().inputValue()}]`; }
      await p.keyboard.press('Tab'); await p.waitForTimeout(2500);
      const msgs = (await p.locator('[role=alert], [role=status], [class*=oast]').allInnerTexts().catch(() => [])).map(flat).join(' / ') || 'none';
      await p.screenshot({ path: `${SHOT}/ui3_qty_${v.replace(/\W+/g, '_')}.png` });
      await openQuoteFromList(p, q.quoteNumber);
      log('D-01', `typing "${v}": after clearing box = "${afterClear}"; keystrokes ${shown}; messages: ${msgs}; SAVED after reload = ${await box().inputValue()}`);
    }
  } finally { await api.cleanup(); await ctx.dispose(); await S.context.close(); }
});
