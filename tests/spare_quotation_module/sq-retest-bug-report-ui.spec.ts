/**
 * UI retest of the "Spare Quotation Bug Report" (28 Oct 2026): every case is driven through the builder screen (type, click, read dialogs/toasts/page text).
 * The API is used ONLY to create the starting draft quickly and to delete the drafts afterwards. Nothing is issued except G-01 (one Engineer Generate that
 * is expected to be refused/pending). Evidence PNGs go to SQ_EVIDENCE (scratchpad), never into the repo.
 */
import { test, request as pwRequest, Page } from '@playwright/test';
import { API, QuoteApi, openQuoteFromList, openRoleSession, openSpareQuotes } from './helpers';

const SHOT = process.env.SQ_EVIDENCE ?? '.';
const flat = (s: string) => s.replace(/\n+/g, ' | ').replace(/\t/g, ' ');
const log = (id: string, msg: string) => console.log(`RESULT ${id} :: ${msg}`);

test.describe.configure({ mode: 'serial' });

test('UI retest - Super Admin', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(900_000);
  const S = await openRoleSession(browser, 'superAdmin'); const h = { authorization: S.token };
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true }); const api = new QuoteApi(ctx, S.token); const p: Page = S.page;
  const main = () => p.locator('main').first();
  const add = (rev: number, part: number, qty: number, pid = 97) => ctx.post(`${API}/api/spare-part-quotes/${rev}/lines?confirmIncrease=true`, { headers: h, data: { pidId: pid, masterSparePartId: part, qty } });
  const toasts = async () => (await p.locator('[role=status], [role=alert], [class*=oast], [class*=nackbar]').allInnerTexts().catch(() => [])).map(flat).join(' / ') || 'no toast';
  const step = async (id: string, fn: () => Promise<void>) => { try { await fn(); } catch (e: any) { log(id, 'SCRIPT ERROR ' + String(e.message).split('\n')[0]); } };
  const rowInputs = () => main().locator('tbody tr').first().locator('input');
  const summary = async () => { const t = flat(await main().innerText()); return t.slice(t.indexOf('Summary')).slice(0, 520); };
  /** Types into one line box, tabs out, answers the reason dialog if it appears, returns what the screen then shows. */
  const edit = async (box: number, value: string, reason: string | null = 'retest') => {
    const input = rowInputs().nth(box); await input.fill(''); await input.pressSequentially(value); await input.press('Tab'); await p.waitForTimeout(1200);
    const dlg = p.locator('.fixed').last(); let dialog = 'no dialog', stillOpen = 'closed', toastNow = '';
    if (await dlg.getByText(/override/i).first().isVisible().catch(() => false)) {
      dialog = flat(await dlg.innerText()).slice(0, 160);
      if (reason === null) { await dlg.getByRole('button', { name: /cancel/i }).click({ timeout: 4000 }).catch(() => {}); }
      else { await dlg.locator('textarea, input[type=text]').last().fill(reason); await dlg.getByRole('button', { name: /save override/i }).click({ timeout: 4000 }).catch(() => {}); }
      await p.waitForTimeout(700); toastNow = await toasts();
      // a dialog that is still open after Save = the screen refused the value; record its text, then close it
      if (await dlg.getByText(/override/i).first().isVisible().catch(() => false)) {
        stillOpen = flat(await dlg.innerText()).slice(0, 220);
        await p.screenshot({ path: `${SHOT}/ui_dialog_stuck_${Date.now()}.png` });
        await dlg.getByRole('button', { name: /cancel/i }).click({ timeout: 3000 }).catch(() => p.keyboard.press('Escape'));
      }
      await p.waitForTimeout(800);
    }
    return { dialog, afterSave: stillOpen, toast: toastNow || await toasts(), boxes: await rowInputs().evaluateAll(els => els.map(e => (e as HTMLInputElement).value).join(' / ')) };
  };

  try {
    // ---------- B-01 / B-02 / T-07: price and discount boxes on a Custom draft
    await step('B-01', async () => {
      const q = (await api.create('CustomSelection')).body; await add(q.sparePartQuoteRevisionId, 1035, 2);
      await openQuoteFromList(p, q.quoteNumber);
      log('B-01', `line boxes: ${await rowInputs().count()} (enabled: ${await rowInputs().evaluateAll(els => els.map(e => !(e as HTMLInputElement).disabled).join(','))})`);
      let r = await edit(1, '77', null); log('B-01', `price 77, dialog cancelled without reason -> ${JSON.stringify(r)}`);
      await p.screenshot({ path: `${SHOT}/ui_B01_dialog.png` });
      await openQuoteFromList(p, q.quoteNumber);
      r = await edit(1, '77', 'retest B-01'); log('B-01', `price 77 with reason -> ${JSON.stringify(r)} | ${await summary()}`);
      await p.screenshot({ path: `${SHOT}/ui_B01_saved.png`, fullPage: true });
    });
    await step('B-02', async () => {
      const q = (await api.create('CustomSelection')).body; await add(q.sparePartQuoteRevisionId, 1035, 2);
      for (const [label, box, v] of [['price -5', 1, '-5'], ['price 1e12', 1, '1000000000000'], ['price 2000000', 1, '2000000'], ['discount 150', 2, '150'], ['discount -2', 2, '-2']] as const) {
        await openQuoteFromList(p, q.quoteNumber);
        const r = await edit(box, v, 'retest B-02');
        log('B-02/T-07', `${label} -> ${JSON.stringify(r)} | ${(await summary()).slice(0, 200)}`);
        await p.screenshot({ path: `${SHOT}/ui_B02_${label.replace(/\W+/g, '_')}.png` });
      }
    });
    await step('B-03', async () => {
      const q = (await api.create('TwoYearOperating')).body; await openQuoteFromList(p, q.quoteNumber);
      log('B-03', `Standard draft header: ${flat(await main().innerText()).slice(0, 220)}`);
      log('B-03', `line boxes enabled: ${await rowInputs().evaluateAll(els => els.map(e => `${(e as HTMLInputElement).disabled ? 'DISABLED' : 'enabled'}`).join(','))}`);
      const r = await edit(1, '1', 'retest B-03'); log('B-03', `typed price 1 -> ${JSON.stringify(r)}`);
      await p.screenshot({ path: `${SHOT}/ui_B03.png`, fullPage: true });
    });

    // ---------- B-04 / T-09 / T-10 / G-02 / D-04 / NEW-1: summary label, separators, dash, price missing badge, tag
    await step('B-04', async () => {
      const q = (await api.create('CustomSelection')).body; for (const [pt, n] of [[1035, 15], [1038, 1]] as const) await add(q.sparePartQuoteRevisionId, pt, n);
      await openQuoteFromList(p, q.quoteNumber);
      const t = flat(await main().innerText()); const row1 = flat(await main().locator('tbody tr').nth(0).innerText());
      log('T-09/T-10/G-02/D-04', `row1="${row1.slice(0, 160)}" | PRICE MISSING badges=${(t.match(/PRICE MISSING/g) ?? []).length} (priced S01035 + unpriced S01038) | summary: ${await summary()}`);
      await edit(2, '50', 'retest B-04'); await openQuoteFromList(p, q.quoteNumber);
      log('B-04', `discount 50% on S01035 -> ${await summary()}`);
      await p.screenshot({ path: `${SHOT}/ui_B04.png`, fullPage: true });
    });

    // ---------- D-01 quantity box, D-02 Strategic zero rows
    await step('D-01', async () => {
      const q = (await api.create('CustomSelection')).body; await add(q.sparePartQuoteRevisionId, 1036, 2);
      for (const v of ['0', '-1', '1000000000', '1.5']) {
        await openQuoteFromList(p, q.quoteNumber);
        const input = rowInputs().nth(0); await input.fill(''); await input.pressSequentially(v); await input.press('Tab'); await p.waitForTimeout(1500);
        const dlg = p.locator('.fixed').last(); let d = 'no dialog'; if (await dlg.isVisible().catch(() => false)) { d = flat(await dlg.innerText()).slice(0, 140); await dlg.getByRole('button', { name: /cancel|no|close/i }).first().click().catch(() => {}); }
        await openQuoteFromList(p, q.quoteNumber);
        log('D-01', `qty "${v}" -> dialog: ${d} | toast: ${await toasts()} | box after reload: ${await rowInputs().nth(0).inputValue()}`);
      }
    });
    await step('D-02', async () => {
      const q = (await api.create('Strategic')).body; await openQuoteFromList(p, q.quoteNumber);
      const zero = await main().locator('tbody tr').evaluateAll(trs => trs.filter(tr => { const i = tr.querySelectorAll('input')[0] as HTMLInputElement | undefined; return i && Number(i.value) === 0; }).map(tr => (tr.textContent ?? '').slice(0, 8)));
      log('D-02', `Strategic Standard draft rows with qty 0: ${zero.length} ${JSON.stringify(zero)}`);
      await p.screenshot({ path: `${SHOT}/ui_D02.png`, fullPage: true });
    });

    // ---------- G-03 empty quote Generate, G-01/NEW-1 priced quote Generate
    await step('G-03', async () => {
      const q = (await api.create('CustomSelection')).body; await openQuoteFromList(p, q.quoteNumber);
      await main().getByRole('button', { name: /Generate Quotation/ }).click(); await p.waitForTimeout(1200);
      const dlg = p.locator('.fixed').last(); log('G-03', `confirm dialog: ${flat(await dlg.innerText().catch(() => 'none')).slice(0, 200)}`);
      await dlg.getByRole('button', { name: /generate|confirm|yes|issue/i }).last().click().catch(() => {}); await p.waitForTimeout(2000);
      log('G-03', `after confirm -> toast: ${await toasts()} | status now: ${flat(await main().innerText()).slice(0, 60)}`);
      await p.screenshot({ path: `${SHOT}/ui_G03.png` });
    });

    // ---------- T-04 / T-05 manual charge form
    await step('T-04', async () => {
      const q = (await api.create('CustomSelection')).body; await openQuoteFromList(p, q.quoteNumber);
      for (const v of ['0', '-5', '0001', '5e2', '12.50']) {
        await main().getByText('Add Charge', { exact: false }).first().click().catch(() => {}); await p.waitForTimeout(600);
        const amount = main().getByPlaceholder(/Amount/i), addBtn = main().getByRole('button', { name: /^Add$/ });
        await amount.fill(''); await amount.pressSequentially(v); await p.waitForTimeout(300);
        const enabled = !(await addBtn.isDisabled()); if (enabled) await addBtn.click().catch(() => {}); await p.waitForTimeout(1500);
        const t = flat(await main().innerText());
        log('T-04/T-05', `amount "${v}": field shows ${JSON.stringify(await amount.inputValue().catch(() => '(closed)'))}, Add ${enabled ? 'enabled' : 'DISABLED'}, toast: ${await toasts()}, freight rows: ${(t.match(/Freight[^|]*\|[^|]*/g) ?? []).join(' ; ') || 'none'}`);
      }
      await p.screenshot({ path: `${SHOT}/ui_T04.png`, fullPage: true });
    });

    // ---------- I-01 / I-02: existing Issued quote PQ1439 as the user sees it
    await step('I-01', async () => {
      await openQuoteFromList(p, 'PQ1439');
      const buttons = await main().getByRole('button').allInnerTexts();
      const t = flat(await main().innerText());
      log('I-01/I-02', `status/header: ${t.slice(0, 80)}`);
      log('I-01/I-02', `buttons: ${buttons.map(b => b.trim()).filter(Boolean).join(' | ')}`);
      log('I-01/I-02', `Override links: ${(t.match(/Override/g) ?? []).length}, "Add Charge": ${/Add Charge/.test(t)}, "Add Spare Parts": ${/Add Spare Parts/.test(t)}, "Clear Quote": ${/Clear Quote/.test(t)}, "Generate Quotation": ${/Generate Quotation/.test(t)}, line boxes: ${await main().locator('tbody input').count()}`);
      await p.screenshot({ path: `${SHOT}/ui_I01.png`, fullPage: true });
    });
  } finally { await api.cleanup(); await ctx.dispose(); await S.context.close(); }
});

test('UI retest - TPS Engineer + Audit Log', { tag: ['@regression', '@client_bug', '@spare_quotation'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await openRoleSession(browser, 'superAdmin'); const E = await openRoleSession(browser, 'engineer');
  const ctx = await pwRequest.newContext({ ignoreHTTPSErrors: true });
  const adminApi = new QuoteApi(ctx, A.token); const engApi = new QuoteApi(ctx, E.token);
  const p = E.page; const main = () => p.locator('main').first();
  const toasts = async () => (await p.locator('[role=status], [role=alert], [class*=oast], [class*=nackbar]').allInnerTexts().catch(() => [])).map(flat).join(' / ') || 'no toast';
  const step = async (id: string, fn: () => Promise<void>) => { try { await fn(); } catch (e: any) { log(id, 'SCRIPT ERROR ' + String(e.message).split('\n')[0]); } };
  try {
    await step('E-01', async () => {
      await openSpareQuotes(p, 'Quotations');
      const t = flat(await main().innerText());
      log('E-01', `Engineer list: ${await main().locator('tbody tr').count()} rows; mentions CLIENT: ${/CLIENT/i.test(t)}; projects: ${[...new Set(t.match(/\d{4}-\d{2}(?=-PQ)/g) ?? [])].join(',')}`);
      await p.screenshot({ path: `${SHOT}/ui_E01.png`, fullPage: true });
    });
    await step('E-02', async () => {
      const q = (await adminApi.create('CustomSelection')).body;   // Super Admin's own draft
      await openQuoteFromList(p, q.quoteNumber);
      const t = flat(await main().innerText());
      const btn = async (re: RegExp) => { const b = main().getByRole('button', { name: re }).first(); return (await b.count()) ? ((await b.isDisabled()) ? 'DISABLED' : 'enabled') : 'absent'; };
      log('E-02', `Engineer opens Super Admin draft ${q.quoteNumber}: Delete Draft ${await btn(/Delete Draft/)}, Clear Quote ${await btn(/Clear Quote/)}, Generate ${await btn(/Generate Quotation/)}, Add Charge visible ${/Add Charge/.test(t)}, Override links ${(t.match(/Override/g) ?? []).length}`);
      await main().getByText('Add Charge', { exact: false }).first().click().catch(() => {}); await p.waitForTimeout(600);
      const amount = main().getByPlaceholder(/Amount/i); await amount.fill('3').catch(() => {}); await main().getByRole('button', { name: /^Add$/ }).click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1500);
      log('E-02', `Engineer adds charge 3 on admin draft -> toast: ${await toasts()} | charges now: ${(flat(await main().innerText()).match(/Freight[^|]*\|[^|]*/g) ?? []).join(' ; ') || 'none'}`);
      await p.screenshot({ path: `${SHOT}/ui_E02.png`, fullPage: true });
    });
    await step('E-04', async () => {
      const q = (await engApi.create('CustomSelection')).body; await openQuoteFromList(p, q.quoteNumber);
      const overrideLink = main().getByText('Override', { exact: true }).first(); await overrideLink.click().catch(() => {}); await p.waitForTimeout(800);
      const dlg = p.locator('.fixed').last(); log('E-04', `override dialog: ${flat(await dlg.innerText().catch(() => 'none')).slice(0, 200)}`);
      await dlg.locator('input[type=number], input').first().fill('111').catch(() => {}); await dlg.locator('textarea, input[type=text]').last().fill('retest audit').catch(() => {});
      await dlg.getByRole('button', { name: /save|apply|confirm|override/i }).last().click().catch(() => {}); await p.waitForTimeout(1500);
    });
    for (const [who, S] of [['Engineer', E], ['Super Admin', A]] as const) {
      await step('E-03/E-04', async () => {
        const pg = S.page; const side = pg.locator('aside, nav').first();
        await side.getByText('Audit Log', { exact: false }).first().click(); await pg.waitForTimeout(3000);
        const mod = pg.locator('select').first();
        log('E-03/E-04', `${who} Audit Log page opened: filters ${await pg.locator('select').count()} selects, ${await pg.locator('input').count()} inputs`);
        const sel = pg.locator('select'); for (let i = 0; i < await sel.count(); i++) { const opts = await sel.nth(i).locator('option').allInnerTexts(); if (opts.some(o => /Spare Part/i.test(o))) { await sel.nth(i).selectOption({ label: opts.find(o => /Spare Part/i.test(o))! }); break; } }
        await pg.waitForTimeout(2500);
        const t = flat(await pg.locator('main').first().innerText());
        const actions = [...new Set(t.match(/(ISSUE QUOTE|CREATE REVISION|WITHDRAW[A-Z ]*|OVERRIDE LINE PRICING|OVERRIDE CHARGE LINE|CHARGE OVERRIDE)/gi) ?? [])];
        log('E-03/E-04', `${who} Spare Part Quotes rows -> actions seen: ${actions.join(', ') || 'none'}; "No audit logs found": ${/No audit logs found/i.test(t)}`);
        await pg.screenshot({ path: `${SHOT}/ui_audit_${who.replace(' ', '')}.png`, fullPage: true });
      });
    }
  } finally { await adminApi.cleanup(); await engApi.cleanup(); await ctx.dispose(); await A.context.close(); await E.context.close(); }
});
