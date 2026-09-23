require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\48d0e2f8-9f91-4fde-8613-5ee3ba2a1fc3\\scratchpad';
const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const SA_EMAIL = process.env.USER_EMAIL;
const SA_PASSWORD = process.env.USER_PASSWORD;
const ENG_EMAIL = process.env.ENGINEER_EMAIL;
const ENG_PASSWORD = process.env.ENGINEER_PASSWORD;
const CLIENT_EMAIL = process.env.CLIENT_ADMIN_EMAIL;
const CLIENT_PASSWORD = process.env.CLIENT_ADMIN_PASSWORD;

// Drawing already built by repro_bug88_approval_register.js's Phase 1:
// 2609-01-LA20 — R00 Active (client APPROVED), R01 Rejected (client REJECTED, latest revision).
const TITLE = 'AUTOMATION BUG88 PROJ 1790159208366';
const DRAWING_NO = '2609-01-LA20';

let SS_COUNTER = 0;
async function shot(page, label) {
  SS_COUNTER++;
  const fname = `bug88chk_${String(SS_COUNTER).padStart(2, '0')}_${label}.png`;
  await page.screenshot({ path: path.join(OUT_DIR, fname), fullPage: true }).catch(() => {});
  console.log('  [screenshot]', fname);
  return fname;
}

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button:has-text("Continue to Verification")').catch(async () => {
    await page.click('button[type="submit"]').catch(() => {});
  });
  await page.waitForURL(u => !u.href.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
}

async function goToProject2609(page) {
  const alreadyIn = await page.locator('text=Overall Equipment').count();
  if (alreadyIn > 0) return;
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.locator('text=Overall Equipment').first().waitFor({ state: 'visible', timeout: 15000 });
}

async function checkDrawingRegisterRow(page, titleFragment, labelPrefix) {
  await goToProject2609(page);
  await page.locator('text=/All Project Drawings|^Drawings$/i').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
  if (await titleFilter.count()) {
    await titleFilter.fill(titleFragment);
    await page.waitForTimeout(1200);
  }
  const row = page.locator(`tr:has-text("${titleFragment}")`).first();
  const exists = await row.count();
  let text = 'NOT FOUND';
  if (exists) text = (await row.innerText()).replace(/\n/g, ' | ');
  await shot(page, `${labelPrefix}_drawingregister_row`);
  return text;
}

async function checkApprovalRegisterTabs(page, drawingNoOrTitle, labelPrefix) {
  await goToProject2609(page);
  const approvalsTab = page.locator('text=Approvals').first();
  if (await approvalsTab.count() === 0) return { error: 'NO APPROVALS TAB VISIBLE FOR THIS ROLE' };
  await approvalsTab.click();
  await page.waitForTimeout(1500);
  const tabs = ['All', 'Outstanding', 'Approved-Active', 'Rejected', 'Superseded'];
  const results = {};
  for (const tab of tabs) {
    const tabLocator = page.locator(`[role="tab"]:has-text("${tab}"), button:has-text("${tab}")`).first();
    if (await tabLocator.count() === 0) { results[tab] = 'TAB NOT FOUND'; continue; }
    await tabLocator.click();
    await page.waitForTimeout(1200);
    const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    if (await titleFilter.count()) {
      await titleFilter.fill(drawingNoOrTitle);
      await page.waitForTimeout(1000);
    }
    const rowCount = await page.locator(`tr:has-text("${drawingNoOrTitle}")`).count();
    results[tab] = rowCount > 0 ? 'PRESENT' : 'absent';
    if (rowCount > 0) {
      const rowText = await page.locator(`tr:has-text("${drawingNoOrTitle}")`).first().innerText();
      results[tab + '_text'] = rowText.replace(/\n/g, ' | ');
    }
    await shot(page, `${labelPrefix}_approvalregister_${tab}`);
  }
  return results;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const report = { title: TITLE, drawingNo: DRAWING_NO };

  console.log('\n=== SUPER ADMIN checks ===');
  try {
    const saPage = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await login(saPage, SA_EMAIL, SA_PASSWORD);
    report.drawingRegister_SA = await checkDrawingRegisterRow(saPage, TITLE, 'SA');
    console.log('Drawing Register row (SA):', report.drawingRegister_SA);
    report.approvalRegister_SA = await checkApprovalRegisterTabs(saPage, TITLE, 'SA');
    console.log('Approval Register tabs (SA):', JSON.stringify(report.approvalRegister_SA, null, 2));

    // Revision History sanity check
    await goToProject2609(saPage);
    await saPage.locator('text=/All Project Drawings|^Drawings$/i').first().click().catch(() => {});
    await saPage.waitForTimeout(1500);
    const titleFilter = saPage.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
    if (await titleFilter.count()) { await titleFilter.fill(TITLE); await saPage.waitForTimeout(1200); }
    const row = saPage.locator(`tr:has-text("${TITLE}")`).first();
    await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
    await saPage.waitForTimeout(2000);
    await saPage.locator('text=Revision History').first().click();
    await saPage.waitForTimeout(1500);
    const revHistText = await saPage.locator('body').innerText();
    report.revisionHistory_hasR00 = revHistText.includes('R00');
    report.revisionHistory_hasR01 = revHistText.includes('R01');
    await shot(saPage, 'revision_history_tab');
    console.log('Revision History shows R00:', report.revisionHistory_hasR00, 'R01:', report.revisionHistory_hasR01);
    await saPage.context().close();
  } catch (e) {
    console.log('SA phase error:', e.message);
    report.saError = e.message;
  }

  console.log('\n=== TPS ENGINEER checks ===');
  try {
    const engPage = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await login(engPage, ENG_EMAIL, ENG_PASSWORD);
    report.drawingRegister_ENG = await checkDrawingRegisterRow(engPage, TITLE, 'ENG');
    console.log('Drawing Register row (ENG):', report.drawingRegister_ENG);
    report.approvalRegister_ENG = await checkApprovalRegisterTabs(engPage, TITLE, 'ENG');
    console.log('Approval Register tabs (ENG):', JSON.stringify(report.approvalRegister_ENG, null, 2));
    await engPage.context().close();
  } catch (e) {
    console.log('ENG phase error:', e.message);
    report.engError = e.message;
  }

  console.log('\n=== CLIENT checks ===');
  try {
    const cliPage = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await login(cliPage, CLIENT_EMAIL, CLIENT_PASSWORD);
    await shot(cliPage, 'client_after_login');
    await cliPage.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
    await cliPage.waitForTimeout(1200);
    const proj = cliPage.locator('text=2609-01').first();
    report.client_sees_2609_01 = (await proj.count()) > 0;
    console.log('Client can see project 2609-01:', report.client_sees_2609_01);
    if (report.client_sees_2609_01) {
      await proj.click();
      await cliPage.waitForTimeout(1500);
      await shot(cliPage, 'client_project_landing');
      const approvalsTab = cliPage.locator('text=Approvals').first();
      report.client_has_approvals_tab = (await approvalsTab.count()) > 0;
      console.log('Client has Approvals tab:', report.client_has_approvals_tab);
      if (report.client_has_approvals_tab) {
        await approvalsTab.click();
        await cliPage.waitForTimeout(1500);
        await shot(cliPage, 'client_approvals_tab');
        report.client_approval_register_snippet = (await cliPage.locator('body').innerText()).slice(0, 1000);
        const titleFilter = cliPage.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
        if (await titleFilter.count()) { await titleFilter.fill(TITLE); await cliPage.waitForTimeout(1000); }
        const row = cliPage.locator(`tr:has-text("${TITLE}")`).first();
        report.client_sees_our_drawing = (await row.count()) > 0;
        console.log('Client sees our drawing in Approval Register:', report.client_sees_our_drawing);
        if (report.client_sees_our_drawing) {
          await row.locator('button').last().click().catch(() => {});
          await cliPage.waitForTimeout(1500);
          await shot(cliPage, 'client_drawing_approval_detail');
          const detailText = await cliPage.locator('body').innerText();
          report.client_authority_blocked = detailText.includes('do not have Client Approval Authority') || detailText.includes('not authorised to approve');
          report.client_detail_snippet = detailText.slice(0, 800);
          console.log('Client authority blocked (BUG-C1 check):', report.client_authority_blocked);
        }
      } else {
        await shot(cliPage, 'client_project_no_approvals_tab');
        report.client_project_snippet = (await cliPage.locator('body').innerText()).slice(0, 800);
      }
    }
    await cliPage.context().close();
  } catch (e) {
    console.log('CLIENT phase error:', e.message);
    report.clientError = e.message;
  }

  console.log('\n\n=== FULL REPORT JSON ===');
  console.log(JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'bug88_checks_report.json'), JSON.stringify(report, null, 2));

  await browser.close();
})();
