// Plant Owner → Sites (new) + Project Details → Delivery Site (address auto-fill). Purchase Guidance & Delivery Planning, "Site location".
// Add Site form: required fields, maxlengths, Country type-ahead, whitespace/duplicate names, case; save, edit, deactivate, "Show deactivated";
// Edit Project → Delivery Site dropdown lists active sites only and fills the address read-only (dialog is CANCELLED, project 2609-01 is not changed).
// Cases: PURCHASE_GUIDANCE_MASTER_TEST_CASES.md section D.
//
// Run:  SHD=<tmp> npx playwright test tests/purchase_guidance_module/site-location.spec.ts --project=chromium --workers=1 --trace=off --reporter=line
// Data: sites named "QA PG2 SITE <stamp>…" on the 2609-01 client (ROGGER CLIFF). Sites cannot be hard-deleted (DELETE = deactivate), so they end deactivated.
import { test, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { shot, flat } from '../support/scratch';
import { P, STAMP, chk, verdict, step, stepPage, openProject, toastText, watchErrors, isUpper } from './setup';

const NAME = `QA PG2 SITE ${STAMP}`;
const LIMITS: Record<string, number> = { 'SITE NAME': 200, 'DELIVERY ADDRESS': 500, COUNTRY: 100, 'STATE/REGION': 100, 'POSTAL CODE': 20, 'NEAREST PORT OR AIRPORT': 200, 'TIME ZONE': 64, 'DAP NAMED DESTINATION': 200, 'DELIVERY INSTRUCTIONS': 1000 };
const ORDER = ['SITE NAME', 'DELIVERY ADDRESS', 'COUNTRY', 'STATE/REGION', 'POSTAL CODE', 'NEAREST PORT OR AIRPORT', 'TIME ZONE', 'DAP NAMED DESTINATION', 'DELIVERY INSTRUCTIONS'];
const siteForm = (page: Page) => page.locator('main div').filter({ has: page.getByRole('button', { name: /Save Site|Save/ }) }).filter({ hasText: 'DELIVERY INSTRUCTIONS' }).last();
const field = (page: Page, label: string) => siteForm(page).locator('input:not([type=checkbox]):not([type=radio]), textarea').nth(ORDER.indexOf(label));

async function openSites(page: Page, client: string, _clientId: number) {
  await page.goto(ENV.urls.plantOwners); await page.waitForTimeout(2500);
  const link = page.locator('tbody tr td').getByText(client, { exact: true }).first();
  for (let i = 0; i < 15 && !(await link.isVisible().catch(() => false)); i++) { await page.mouse.move(700, 500); await page.mouse.wheel(0, 1500); await page.waitForTimeout(700); }
  await link.click(); await page.waitForTimeout(2500);
  const head = flat(await page.locator('main').innerText()).slice(0, 200);
  chk('SITE-NAV', head.includes(client), `opened plant owner ${client}: "${head.slice(0, 60)}"`);
  if (!head.includes(client)) throw new Error(`wrong plant owner opened — stop before writing (${head.slice(0, 60)})`);
  await page.locator('main button', { hasText: /^Sites$/ }).first().click(); await page.waitForTimeout(1500);
}
async function openForm(page: Page) {
  if (!(await page.getByText('New site', { exact: true }).isVisible().catch(() => false))) await page.getByRole('button', { name: 'Add Site' }).click();
  await page.getByText('New site', { exact: true }).waitFor({ timeout: 10000 });
}
async function country(page: Page, q: string, pick: string) {
  const c = field(page, 'COUNTRY'); await c.fill(q); await page.waitForTimeout(800);
  const o = page.locator('[role=option], li, button, div[class*=cursor-pointer]').filter({ hasText: new RegExp(`^\s*${pick}\s*$`, 'i') }).first();
  if (await o.count()) await o.click(); else { await shot(page, 'site_country_list'); await page.getByText(pick, { exact: true }).first().click().catch(() => c.press('Enter')); }
  await page.waitForTimeout(400);
}

test('Plant Owner Sites + project delivery site (Super Admin)', { tag: ['@regression', '@purchase_guidance'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const sa = await apiAs(browser, 'superAdmin'); const api = sa.api; const page = sa.page;
  const errs = watchErrors(page); stepPage(page);
  const proj = (await api.get(`/api/projects/${P}`)).body;
  const clientId = proj?.clientId ?? 1; const clientName = String(proj?.clientName ?? 'ROGGER CLIFF');
  const SITES = `/api/clients/${clientId}/sites`;
  const list = async (inactive = true) => { const b = (await api.get(SITES, { includeInactive: inactive })).body; return (Array.isArray(b) ? b : b?.items ?? b?.sites ?? []) as any[]; };
  const mine = async () => (await list()).filter(s => String(s.siteName ?? s.name).startsWith(NAME));
  for (const x of await list()) if (String(x.siteName).startsWith('QA PG2 SITE') && x.isActive !== false) await api.write('DELETE', `${SITES}/${x.clientSiteId}`, undefined, 'purchase guidance v2: deactivate leftover own QA site');
  chk('SITE-00', Array.isArray(await list()), `GET ${SITES} works for ${clientName} (${(await list()).length} sites incl. inactive)`);

  await openSites(page, clientName, clientId);
  await step('SITE-01', async () => {
    const t = flat(await page.locator('main').innerText());
    chk('SITE-01', /SITES \d+ active/.test(t) && /When a project is set up, the engineer picks its delivery site from this list and the address is filled in automatically/.test(t), `Sites tab header + explanation`);
    chk('SITE-02', ['Overview', 'Sites', 'Users', 'Projects', 'Audit'].every(x => t.includes(x)), `plant owner tabs incl. new Sites`);
    await openForm(page);
    const ft = flat(await page.locator('main').innerText());
    const labels = Object.keys(LIMITS);
    chk('SITE-03', labels.every(l => ft.includes(l)) && labels.every(isUpper), `form labels (upper case): ${labels.filter(l => !ft.includes(l)).join(', ') || 'all present'}`);
    chk('SITE-04', /SITE NAME \*/.test(ft) && /DELIVERY ADDRESS \*/.test(ft) && /COUNTRY \*/.test(ft) && !/POSTAL CODE \*/.test(ft), `required: Site Name, Delivery Address, Country only`);
    for (const [l, n] of Object.entries(LIMITS)) {
      const ml = await field(page, l).getAttribute('maxlength').catch(() => null);
      chk(`SITE-05-${l.replace(/\W+/g, '')}`, ml === String(n), `EDGE: ${l} maxlength ${ml} (expected ${n})`);
    }
  });
  await step('SITE-10', async () => {
    const save = page.getByRole('button', { name: 'Save Site' });
    const n0 = (await mine()).length;
    const tryStatus = async () => { const d = await save.isDisabled(); if (!d) { await save.click(); await page.waitForTimeout(1500); } return d || (await mine()).length === n0; };
    chk('SITE-10', await tryStatus(), `NEG: empty form not saved; msg "${flat(await page.locator('main').innerText()).match(/[^.]*required[^.]*/i)?.[0] ?? ''}"`);
    await field(page, 'SITE NAME').fill('   '); await field(page, 'DELIVERY ADDRESS').fill('QA street 1'); await country(page, 'Denm', 'Denmark');
    chk('SITE-11', await tryStatus(), `NEG: whitespace-only Site Name not saved`);
    await field(page, 'SITE NAME').fill(NAME); await field(page, 'DELIVERY ADDRESS').fill('');
    chk('SITE-12', await tryStatus(), `NEG: missing Delivery Address not saved`);
    await field(page, 'SITE NAME').fill(`${NAME} NARNIA`); await field(page, 'DELIVERY ADDRESS').fill('QA street 1'); await field(page, 'COUNTRY').fill('Narnia'); await page.waitForTimeout(800);
    const n13 = (await mine()).length; const d13 = await save.isDisabled(); if (!d13) { await save.click(); await page.waitForTimeout(1500); }
    const narnia = (await mine()).find(x => String(x.siteName ?? x.name) === `${NAME} NARNIA`);
    chk('SITE-13', d13 || (await mine()).length === n13, `NEG: free-text country not in the list ("Narnia") not saved — stored: ${narnia ? `country "${narnia.country}"` : 'no'}`);
    if (narnia) await api.write('DELETE', `${SITES}/${narnia.clientSiteId ?? narnia.id}`, undefined, 'purchase guidance v2: deactivate own Narnia site');
    await openForm(page); await field(page, 'SITE NAME').fill(NAME); await field(page, 'DELIVERY ADDRESS').fill('QA street 1');
    await country(page, 'denm', 'Denmark');
    chk('SITE-14', /Denmark/.test(await field(page, 'COUNTRY').inputValue()), `CASE: country search is case-insensitive ("denm" → ${await field(page, 'COUNTRY').inputValue()})`);
    await field(page, 'POSTAL CODE').fill('8000'); await field(page, 'NEAREST PORT OR AIRPORT').fill('Port of Aarhus / AAR');
    await field(page, 'TIME ZONE').fill('Europe/Copenhagen'); await field(page, 'DAP NAMED DESTINATION').fill('DAP QA gate 2');
    await field(page, 'DELIVERY INSTRUCTIONS').fill('QA PG2 — unloading 08:00-15:00, ring security');
    await field(page, 'DELIVERY ADDRESS').fill('QA street 1\nAarhus');
    await save.click(); for (let k = 0; k < 10 && !(await mine()).some(x => String(x.siteName).toUpperCase() === NAME.toUpperCase()); k++) await page.waitForTimeout(1500);
    const s = (await mine()).find(x => String(x.siteName ?? x.name).toUpperCase() === NAME.toUpperCase());
    chk('SITE-15', !!s && (s.isActive ?? true) === true, `site saved + active (API: ${JSON.stringify(s ?? {}).slice(0, 200)}); toast: ${await toastText(page)}`);
    chk('SITE-16', (await page.locator('main').getByText(NAME).count()) > 0 && /SITES \d+ active/.test(flat(await page.locator('main').innerText())), `new site listed; active counter updated`);
    // duplicate name (case-insensitive)
    await openForm(page);
    await field(page, 'SITE NAME').fill(NAME.toLowerCase()); await field(page, 'DELIVERY ADDRESS').fill('dup'); await country(page, 'Denm', 'Denmark');
    await save.click(); await page.waitForTimeout(2000);
    const dups = (await list()).filter(x => String(x.siteName ?? x.name).toLowerCase() === NAME.toLowerCase());
    chk('SITE-17', dups.length === 1, `NEG: duplicate site name differing only in case refused (${dups.length} with that name); msg "${await toastText(page) || flat(await page.locator('main').innerText()).match(/[^.]*already[^.]*/i)?.[0] || ''}"`);
    await page.getByRole('button', { name: 'Cancel' }).first().click().catch(() => {});
    await shot(page, 'site_created');
  });
  await step('SITE-20', async () => {
    // edit
    const row = page.locator('main').locator('div, tr').filter({ hasText: NAME }).filter({ has: page.getByRole('button', { name: /Edit/ }) }).last();
    await row.getByRole('button', { name: /Edit/ }).first().click(); await page.waitForTimeout(800);
    await field(page, 'POSTAL CODE').fill('8200'); await page.getByRole('button', { name: /Save/ }).first().click(); await page.waitForTimeout(2000);
    const s = (await mine()).find(x => String(x.siteName ?? x.name).toUpperCase() === NAME.toUpperCase());
    chk('SITE-20', String(s?.postalCode) === '8200', `edit saved (postal ${s?.postalCode})`);
    const r = await api.write('POST', SITES, { siteName: `${NAME} API`, deliveryAddress: 'x', country: 'Denmark', postalCode: '1'.repeat(25) }, 'purchase guidance v2: postal code too long');
    chk('SITE-21', r.status >= 400, `NEG API: postal code 25 chars (> 20) refused (${r.status})`);
    const r2 = await api.write('POST', SITES, { siteName: '', deliveryAddress: 'x', country: 'Denmark' }, 'purchase guidance v2: empty site name');
    chk('SITE-22', r2.status >= 400, `NEG API: empty site name refused (${r2.status})`);
  });

  // ---------------------------------------------------------------- project delivery site (dialog cancelled, nothing saved)
  await step('SITE-30', async () => {
    await openProject(page);
    let eb = page.getByRole('button', { name: /Edit Project/ }).first();
    if (!(await eb.count())) {   // fall back to the pencil on the Projects list row
      await page.goto(ENV.urls.projects); await page.waitForTimeout(2500);
      const row = page.locator('tbody tr', { hasText: (await api.get(`/api/projects/${P}`)).body?.projectNumber ?? '2609-01' }).first();
      eb = row.locator('button[title*="Edit" i], button[aria-label*="Edit" i], button:has(svg.lucide-pencil), button:has(svg.lucide-square-pen)').first();
    }
    if (!(await eb.count())) { await shot(page, 'site_no_edit_project'); chk('SITE-30', 'OBSERVE', 'Edit Project entry not found (project page or list pencil)'); return; }
    await eb.click(); await page.waitForTimeout(2500); await shot(page, 'site_edit_project');
    const ds = page.locator('select').filter({ has: page.locator('option', { hasText: NAME }) }).first();
    chk('SITE-30', (await ds.count()) === 1, `Delivery Site dropdown lists the new active site`);
    if (!(await ds.count())) return;
    await ds.selectOption({ label: NAME }); await page.waitForTimeout(800);
    const t = flat(await page.locator('body').innerText());
    chk('SITE-31', /QA street 1/.test(t) && /Denmark/.test(t), `address auto-filled from the site (street + country)`);
    const addr = page.locator('textarea, input').filter({ hasText: /QA street 1/ }).first();
    const ro = (await addr.count()) ? (await addr.isDisabled().catch(() => false)) || (await addr.getAttribute('readonly')) !== null : true;
    chk('SITE-32', ro, `auto-filled address is read-only (edit it on the site)`);
    await page.getByRole('button', { name: 'Cancel' }).last().click().catch(() => page.keyboard.press('Escape'));
    const after = (await api.get(`/api/projects/${P}`)).body;
    chk('SITE-33', JSON.stringify(after?.siteId ?? after?.deliverySiteId ?? null) === JSON.stringify(proj?.siteId ?? proj?.deliverySiteId ?? null), `Cancel leaves project 2609-01 unchanged`);
  });

  // ---------------------------------------------------------------- deactivate
  await step('SITE-40', async () => {
    await openSites(page, clientName, clientId);
    const row = page.locator('main').locator('div, tr').filter({ hasText: NAME }).filter({ has: page.getByRole('button', { name: /Deactivate/ }) }).last();
    page.once('dialog', d => d.accept().catch(() => {}));
    await row.getByRole('button', { name: /Deactivate/ }).first().click(); await page.waitForTimeout(800);
    const c = page.locator('div.fixed.inset-0').last().getByRole('button', { name: /Deactivate|Confirm/ }).last(); if (await c.isVisible().catch(() => false)) await c.click();
    await page.waitForTimeout(2000);
    const s = (await mine()).find(x => String(x.siteName ?? x.name).toUpperCase() === NAME.toUpperCase());
    chk('SITE-40', s && s.isActive === false, `site deactivated (isActive ${s?.isActive})`);
    chk('SITE-41', (await page.locator('main').getByText(NAME, { exact: true }).count()) === 0, `deactivated site hidden by default`);
    await page.getByText('Show deactivated').click(); await page.waitForTimeout(1200);
    chk('SITE-42', (await page.locator('main').getByText(NAME).count()) > 0, `"Show deactivated" reveals it`);
    chk('SITE-43', !(await list(false)).some(x => String(x.siteName ?? x.name).toUpperCase() === NAME.toUpperCase()), `API without includeInactive omits it (so the project dropdown cannot offer it)`);
  });
  for (const s of await mine()) if (s.isActive !== false) await api.write('DELETE', `${SITES}/${s.clientSiteId ?? s.id}`, undefined, 'purchase guidance v2: deactivate own QA site');
  chk('SITE-99', errs.length === 0, `no console / page errors (${errs.slice(0, 3).join(' | ')})`);
  await sa.close();
  verdict('SITE');
});
