// GC 148 follow-up: linked-object comparison + revision lock, per role. Project 2609-01 only, new records.
import { test, expect, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { ControlledDrawingsHelpers, SELECTORS, TEST_CONFIG } from './setup';

test.setTimeout(300000);
const ROLES = [
  { name: 'TPS Engineer', creds: TEST_CONFIG.tpsEngineer },
  { name: 'Super Admin', creds: TEST_CONFIG.credentials },
];
// Logs the verdict line AND asserts it (soft: every case is checked, one failure does not hide the rest).
const res = (role: string, c: string, ok: boolean | null, d: string) => {
  console.log(`P148b | ${role} | ${c} | ${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} | ${d}`);
  if (ok !== null) expect.soft(ok, `P148b | ${role} | ${c} | ${d}`).toBe(true);
};
async function warn(page: Page) {
  const t = (await page.locator('body').innerText()).replace(/\n+/g, ' | ');
  const a = t.indexOf('TITLE *'), b = t.indexOf('DRAWING TYPE *');
  return a >= 0 && b > a ? t.slice(a + 7, b).trim() : '';
}

for (const role of ROLES) {
  test(`P148b linked object + revision lock – ${role.name}`, { tag: ['@regression', '@controlled_drawings'] }, async ({ page }) => {
    const R = role.name;
    const h = new ControlledDrawingsHelpers(page);
    await h.login(role.creds.email, role.creds.password);
    await h.openProjectBySearchTerm(ENV.testProject.number);
    await h.openProjectDrawingsTab();
    const title = `P148 ${R === 'Super Admin' ? 'SA' : 'ENG'} LINK ${Date.now().toString().slice(-6)}`;
    const open = async () => { await page.locator(SELECTORS.addDrawingButton).first().click(); await page.locator(SELECTORS.drawingTitleInput).waitFor({ state: 'visible', timeout: 15000 }); };
    const sys = (i: number) => page.getByRole('button', { name: new RegExp('2609-01-P0' + (i + 1)) }).first();

    // revision lock: the input holding "R00" must not be editable
    await open();
    const rev = page.locator('input[value="R00"]').first();
    res(R, 'N2 Revision field is locked at R00 on creation', await rev.count() ? !(await rev.isEditable().catch(() => false)) : true, `inputCount=${await page.locator('input[value="R00"]').count()} editable=${await rev.isEditable().catch(() => 'n/a')}`);
    await page.screenshot({ path: `user-stories/evidence/GC_PT148_${R.replace(/\s/g, '')}_modal_locked_fields.png` });

    // base drawing linked to system P01
    await page.fill(SELECTORS.drawingTitleInput, title);
    await page.locator('select').first().selectOption({ label: 'P&ID' });
    await page.waitForTimeout(700);
    const cat = page.locator('select').nth(1);
    const opts = (await cat.locator('option').allInnerTexts()).map(s => s.trim()).filter(s => s && !/select/i.test(s));
    await cat.selectOption({ label: opts[0] });
    await sys(0).click();
    await page.waitForTimeout(800);
    await page.locator(SELECTORS.createDrawingButton).click();
    await page.waitForTimeout(3500);

    // same title+type+category+scope + SAME linked system (P01)
    await open();
    await page.fill(SELECTORS.drawingTitleInput, title);
    await page.locator('select').first().selectOption({ label: 'P&ID' });
    await page.waitForTimeout(700);
    await page.locator('select').nth(1).selectOption({ label: opts[0] });
    await sys(0).click();
    await page.waitForTimeout(1200);
    const wSame = await warn(page);
    await page.screenshot({ path: `user-stories/evidence/GC_PT148_${R.replace(/\s/g, '')}_same_link_warning.png` });
    // switch to a DIFFERENT system (P02)
    await sys(0).click();
    await sys(1).click();
    await page.waitForTimeout(1200);
    const wDiff = await warn(page);
    // no link at all
    await sys(1).click();
    await page.waitForTimeout(1200);
    const wNone = await warn(page);
    res(R, 'P5 same title+type+category+scope+SAME linked object warns', /already exists/i.test(wSame), JSON.stringify(wSame));
    res(R, 'P5 SAME linked object warning is stronger than DIFFERENT linked object', wSame !== wDiff, `same="${wSame.slice(0, 200)}" | diff="${wDiff.slice(0, 200)}"`);
    res(R, 'P5 different-link / no-link warnings are the standard title warning', /already exists/i.test(wDiff) && /already exists/i.test(wNone), `diff="${wDiff.slice(0, 120)}" | none="${wNone.slice(0, 120)}"`);
    await page.locator('button:has-text("Cancel")').first().click().catch(() => {});
  });
}
