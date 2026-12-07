// UI: Ticket Settings page (Super Admin): fixed statuses, category add / rename / delete / validation / discard / in-use.
// Cases: TKT-SET-* in TICKET_MANAGEMENT_MASTER_TEST_CASES.md
// Writes only categories named "QA TKT ..." which are removed again by exact name.
// Run: SHD=<tmp> npx playwright test tests/ticket_management_module/ticket-settings-ui.spec.ts --project=chromium --workers=1 --reporter=list --trace=off --timeout=900000
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { shot } from '../support/scratch';
import { T, apiSessions, base, create, patch, closeMine, go, uiSession, expect, check, observe, finish, Sess, UiSess } from './helpers';

test.describe.configure({ mode: 'serial' });
let sa: UiSess; let api: Sess;
let original: any[] = [];
const NAME = T('ui cat'); const RENAMED = T('ui cat renamed');
const catList = async () => (await api.api.get('/api/ticket-settings/categories')).body as any[];
const openPage = async () => { await go(sa.page, 'superAdmin', `${ENV.baseUrl}/ticket-settings`); await sa.page.getByText(/^categories$/i).first().waitFor({ timeout: 30000 }); await sa.page.waitForTimeout(1200); };
const save = async () => { await sa.page.getByRole('button', { name: /Save changes/i }).click({ timeout: 8000 }); await sa.page.waitForTimeout(2500); };
const nameInput = (p: Page) => p.locator('main input[type=text][placeholder=""]').last();

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  api = (await apiSessions(browser, ['superAdmin'])).superAdmin!; sa = await uiSession(browser, 'superAdmin');
  original = await catList();
});
test.afterAll(async () => {
  try {   // remove leftovers by exact name
    const live = await catList(); const junk = live.filter(c => [NAME, RENAMED].includes(c.name));
    if (junk.length) await api.api.write('PUT', '/api/ticket-settings/categories', { items: live.filter(c => !junk.includes(c)).map(c => ({ id: c.id, name: c.name, sortOrder: c.sortOrder })) }, 'cleanup: QA TKT ui categories');
  } catch { /* best effort */ }
  await closeMine(api); await sa?.close(); await api?.close();
});

test.describe('Ticket Settings (UI)', { tag: ['@regression', '@ticket_management'] }, () => {

  test('TKT-SET-01 page: three fixed statuses with explanations (Awaiting Response marked AUTOMATIC), category list with rename / delete, Add Category', { tag: '@smoke' }, async () => {
    await openPage();
    const txt = (await sa.page.locator('main').innerText()).replace(/\s+/g, ' ').toUpperCase();
    for (const k of ['STATUSES', 'IN PROGRESS', 'AWAITING RESPONSE', 'AUTOMATIC', 'CLOSED', 'CATEGORIES', 'ADD CATEGORY']) expect(txt, k).toContain(k);
    for (const c of original) expect(await sa.page.getByRole('button', { name: `Rename ${c.name}` }).count(), `rename ${c.name}`).toBe(1);
    expect(await sa.page.getByRole('button', { name: /Rename (In Progress|Closed|Awaiting)/i }).count(), 'statuses must not be editable here').toBe(0);
    await shot(sa.page, 'tkt-settings');
  });

  test('TKT-SET-04 add a category: Save changes, it is stored, and selectable in the Create Ticket pop-up', { tag: '@smoke' }, async () => {
    await openPage();
    await sa.page.getByRole('button', { name: /Add Category/i }).click(); await sa.page.waitForTimeout(500);
    await sa.page.locator('input[placeholder="Add Category"]').fill(NAME); await sa.page.getByRole('button', { name: /^Add$/ }).click(); await sa.page.waitForTimeout(500);
    await save();
    check('SET-04', (await catList()).some(c => c.name === NAME), 'category stored after Save changes');
    await go(sa.page, 'superAdmin', `${ENV.baseUrl}/projects/${ENV.testProject.id}/tickets?number=${ENV.testProject.number}&name=x`);
    await sa.page.getByRole('button', { name: /New Ticket/i }).first().click(); await sa.page.waitForTimeout(1500);
    await sa.page.locator('input[placeholder="Select category"]').click(); await sa.page.waitForTimeout(500);
    expect(await sa.page.locator('li', { hasText: NAME.toUpperCase() }).count(), 'new category not offered when creating a ticket').toBeGreaterThan(0);
  });

  test('TKT-SET-04 rename the category in the UI; Discard throws away an unsaved change', async () => {
    await openPage();
    await sa.page.getByRole('button', { name: `Rename ${NAME}` }).click(); await sa.page.waitForTimeout(400);
    await nameInput(sa.page).fill(RENAMED); await nameInput(sa.page).press('Enter').catch(() => {}); await sa.page.waitForTimeout(500);
    await sa.page.getByRole('button', { name: /Discard/i }).click({ timeout: 8000 }); await sa.page.waitForTimeout(1200);
    expect((await catList()).some(c => c.name === RENAMED), 'discarded rename was saved').toBe(false);
    expect(await sa.page.getByRole('button', { name: `Rename ${NAME}` }).count(), 'discard did not restore the list').toBe(1);
    await sa.page.getByRole('button', { name: `Rename ${NAME}` }).click(); await nameInput(sa.page).fill(RENAMED); await nameInput(sa.page).press('Enter').catch(() => {});
    await save();
    check('SET-04', (await catList()).some(c => c.name === RENAMED), 'rename saved');
  });

  test('TKT-SET-05 validation in the UI: duplicate, empty and very long names are refused with a message', async () => {
    await openPage();
    for (const [label, name] of [['duplicate', original[0].name], ['empty', ''], ['300 chars', 'x'.repeat(300)]] as const) {
      await sa.page.getByRole('button', { name: /Add Category/i }).click(); await sa.page.waitForTimeout(400);
      await sa.page.locator('input[placeholder="Add Category"]').fill(name); await sa.page.getByRole('button', { name: /^Add$/ }).click().catch(() => {}); await sa.page.waitForTimeout(500);
      await save().catch(() => {});
      const stored = (await catList()).filter(c => c.name.toLowerCase() === name.toLowerCase() && name).length;
      const msg = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
      observe('SET-05', `${label}: stored ${stored}, message "${(msg.match(/(already|required|cannot|invalid|too long|must)[^.]{0,80}/i) ?? [''])[0]}"`);
      check('SET-05', label === 'duplicate' ? stored === 1 : (await catList()).length === original.length + 1, `${label} name refused`);
      await openPage();
    }
  });

  test('TKT-SET-06 delete a category that tickets use: blocked with a message naming the tickets; deleting an unused one works', async () => {
    const mine = (await catList()).find(c => c.name === RENAMED)!;
    const t = await create(api, base('uses ui cat', { categoryId: mine.id }));
    await openPage();
    await sa.page.getByRole('button', { name: `Delete ${RENAMED}` }).click(); await sa.page.waitForTimeout(600);
    const confirm = sa.page.getByRole('button', { name: /^(Delete|Yes|Confirm)/ }).last(); if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await save();
    const body = (await sa.page.locator('body').innerText()).replace(/\s+/g, ' ');
    observe('SET-06', body.match(/(still used|in use|move those|not deleted)[^.]{0,120}/i)?.[0] ?? 'no message');
    check('SET-06', (await catList()).some(c => c.name === RENAMED), 'category in use was deleted');
    check('SET-06', /still used|in use|move|cannot|not deleted/i.test(body), 'no message explaining why it was not deleted');
    await patch(api, t.body.ticketCode, { categoryId: original[0].id });
    await openPage();
    await sa.page.getByRole('button', { name: `Delete ${RENAMED}` }).click(); await sa.page.waitForTimeout(600);
    const c2 = sa.page.getByRole('button', { name: /^(Delete|Yes|Confirm)/ }).last(); if (await c2.isVisible().catch(() => false)) await c2.click();
    await save();
    check('SET-06', !(await catList()).some(c => c.name === RENAMED), 'unused category deleted');
  });

  test('TKT-SET-04 the original categories are untouched at the end', async () => {
    expect((await catList()).map(c => c.name)).toEqual(original.map(c => c.name));
  });

  test('TKT-ZZ findings', async () => { finish(); });
});
void patch;
