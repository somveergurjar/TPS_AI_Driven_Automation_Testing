/**
 * Expert Categories — Nov 2026 change: (1) confirmation popup before Archive, (2) no editing of an archived category.
 * Re-run: SHD=<tmp> npx playwright test tests/expert_categories_module/expert-categories-archive.spec.ts --project=chromium --workers=1 --reporter=list
 * Super Admin only. Creates "QAEC <run> ARC" records, restores/deletes them by exact id. One Playwright process at a time.
 * Output: RESULT | ARC-xx | PASS/FAIL/OBSERVE | note, then VERDICT Expert Categories archive.
 */
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { loginAs } from '../support/loginFlow';
import { Api, watchToken } from '../support/api';
import { rec, shot, flat } from '../support/scratch';
import { Tracker, nm, verdict, BASE, list, flatten } from './helpers';

test.describe.configure({ mode: 'serial' });
const TAGS = ['@regression', '@expert_categories'];
let page: Page;
let api: Api;
let fails = 0;
const T = new Tracker();
const check = (id: string, ok: boolean, note: string) => { if (!ok) fails++; rec(id, ok ? 'PASS' : 'FAIL', note); };
const modal = () => page.locator('div.fixed').filter({ has: page.locator('h2, h3') }).last();
const rowOf = (n: string) => page.locator('tbody tr', { has: page.getByText(n, { exact: true }) }).first();
const NAME = nm('ARC');
let id: number | undefined;
const calls: { method: string; url: string; status: number; body?: string }[] = [];

async function dismiss() {
  for (let i = 0; i < 4; i++) {
    const ov = page.locator('div.fixed.inset-0');
    if (!(await ov.count())) return;
    const b = ov.last().locator('button', { hasText: /^(Close|Cancel|No)/ }).last();
    if (await b.count()) await b.click({ timeout: 3000 }).catch(() => {}); else await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
}
async function openEC() {
  await dismiss();
  for (let i = 0; i < 5; i++) {
    if (page.url().includes('/login') || page.url() === 'about:blank') await loginAs(page, 'superAdmin');
    await page.locator('aside, nav').getByText('Expert Categories', { exact: true }).first().click().catch(() => {});
    if (await page.locator('tbody tr').first().waitFor({ timeout: 25000 }).then(() => true).catch(() => false)) return;
    await page.goto(ENV.baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  }
  throw new Error('could not open Expert Categories');
}
const status = async () => flat(await rowOf(NAME).innerText().catch(() => ''));

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300000);
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  ctx.setDefaultTimeout(20000);
  page = await ctx.newPage();
  page.on('response', async r => {
    const q = r.request();
    if (r.url().includes('/api/expert-categories') && q.method() !== 'GET') {
      calls.push({ method: q.method(), url: r.url().replace(/^.*\/api/, '/api'), status: r.status(), body: (await r.text().catch(() => '')).slice(0, 200) });
    }
  });
  const token = watchToken(page);
  await loginAs(page, 'superAdmin');
  for (let i = 0; i < 10 && !token(); i++) await page.waitForTimeout(1000);
  api = new Api(ctx.request, token());
  const c = await T.create(api, NAME, null, 'QA archive test category');
  id = c.id;
});

test.afterAll(async () => {
  await T.cleanup(api);
  const left = flatten(await list(api).catch(() => [])).some(c => c.name === NAME);
  rec('ARC-CLEAN', left ? 'OBSERVE' : 'PASS', left ? `${NAME} left in place` : 'test category removed');
  verdict('Expert Categories archive', fails);
  await page.context().close();
});

test('ARC-01..05 confirmation popup before Archive', { tag: TAGS }, async () => {
  check('ARC-00', !!id, `created ${NAME} (id ${id})`);
  await openEC();
  await rowOf(NAME).locator('button[title="Archive"]').click();
  await page.waitForTimeout(600);
  const m = modal();
  const mtxt = flat(await m.innerText().catch(() => ''));
  const shown = (await m.count()) > 0 && (await m.getByRole('button', { name: /^Archive/ }).count()) > 0;
  check('ARC-01', shown, `clicking Archive opens a confirmation popup: "${mtxt.slice(0, 160)}"`);
  await shot(page, 'arc-confirm-popup');
  check('ARC-02', (await m.getByRole('button', { name: /Cancel/ }).count()) > 0, 'popup has a Cancel button');
  check('ARC-03', /archive/i.test(mtxt), 'popup text mentions the archive action');
  const before = calls.length;
  check('ARC-03b', before === 0, 'no write request fired before confirming (only the test create used the API client)');
  await m.getByRole('button', { name: /Cancel/ }).click();
  await page.waitForTimeout(1000);
  check('ARC-04', calls.length === before && !/ARCHIVED/i.test(await status()), `Cancel keeps it active, no request sent. Row: ${(await status()).slice(0, 100)}`);
  await rowOf(NAME).locator('button[title="Archive"]').click();
  await page.waitForTimeout(500);
  // reason is mandatory: confirm with it empty must not archive
  await modal().getByRole('button', { name: /^Archive/ }).last().click({ force: true }).catch(() => {});
  await page.waitForTimeout(1200);
  check('ARC-04b', (await modal().count()) > 0 && !/ARCHIVED/i.test(await status()), `Archive with empty REASON is refused (popup stays, still active): "${flat(await modal().innerText().catch(() => '')).slice(0, 120)}"`);
  await modal().locator('textarea, input').last().fill('QA archive test');
  await modal().getByRole('button', { name: /^Archive/ }).last().click();
  await page.waitForTimeout(2000);
  check('ARC-05', /ARCHIVED/i.test(await status()), `Confirm archives it. Row: ${(await status()).slice(0, 100)}. Calls: ${JSON.stringify(calls.slice(-2))}`);
});

test('ARC-06..12 archived category cannot be edited', { tag: TAGS }, async () => {
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await openEC();
  const row = rowOf(NAME);
  check('ARC-06', /ARCHIVED/i.test(await status()), 'row shows ARCHIVED after reload');
  const titles = await row.locator('button').evaluateAll(b => b.map(x => `${x.getAttribute('title')}${(x as HTMLButtonElement).disabled ? '(disabled)' : ''}`));
  rec('ARC-07', 'OBSERVE', `action buttons on archived row: ${titles.join(', ') || 'none'}`);
  check('ARC-08', !titles.some(t => /^(Edit|Add Sub)/i.test(t) && !/\(disabled\)/.test(t)), 'no enabled Edit / Add Sub action on an archived row');
  await row.getByText(NAME, { exact: true }).click().catch(() => {});
  await page.waitForTimeout(800);
  const m = modal();
  const open = (await m.count()) > 0;
  const txt = flat(await m.innerText().catch(() => ''));
  const editable = open && (await m.locator('input:not([disabled]):not([readonly])').count()) > 0 && (await m.getByRole('button', { name: /Save Changes/ }).count()) > 0;
  check('ARC-09', !editable, open ? `name click opened a popup: "${txt.slice(0, 140)}" editable=${editable}` : 'name click opens no edit popup');
  await shot(page, 'arc-archived-name-click');
  await dismiss();
  const r = await api.write('PUT', `${BASE}/${id}`, { name: NAME + ' X' }, 'attempt rename of own archived QAEC category (expect refusal)');
  check('ARC-10', !r.ok && r.status >= 400 && r.status < 500, `API PUT on archived id -> ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await openEC();
  await rowOf(NAME).waitFor({ timeout: 25000 }).catch(() => {});
  check('ARC-11', (await rowOf(NAME).count()) > 0 && (await page.getByText(NAME + ' X', { exact: true }).count()) === 0, 'name unchanged after the attempted rename');
  const s = await api.write('POST', BASE, { name: nm('ARC SUB'), parentCategoryId: id }, 'attempt to add sub under own archived QAEC category (observe)');
  if (s.ok) T.add(s.body?.id);
  rec('ARC-12', 'OBSERVE', `API add sub-category under archived parent -> ${s.status} ${JSON.stringify(s.body).slice(0, 120)}`);
});

test('ARC-13..14 restore makes it editable again', { tag: TAGS }, async () => {
  const row = rowOf(NAME);
  await row.waitFor({ timeout: 25000 }).catch(() => {});
  const restore = row.locator('button[title^="Unarchive"], button[title^="Restore"]');
  if (!(await restore.count())) { rec('ARC-13', 'OBSERVE', 'no Unarchive/Restore action on the row; skipped'); return; }
  await restore.first().click();
  await page.waitForTimeout(600);
  if (await modal().count()) await modal().getByRole('button', { name: /Unarchive|Restore|Confirm/i }).last().click().catch(() => {});
  await page.waitForTimeout(1800);
  check('ARC-13', !/ARCHIVED/i.test(await status()), `restored: ${(await status()).slice(0, 100)}`);
  await rowOf(NAME).getByText(NAME, { exact: true }).click();
  await page.waitForTimeout(700);
  check('ARC-14', (await modal().getByRole('button', { name: /Save Changes/ }).count()) > 0, 'after restore, name click opens the Edit popup again');
  await dismiss();
});
