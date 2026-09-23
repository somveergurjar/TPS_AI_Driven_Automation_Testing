require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\48d0e2f8-9f91-4fde-8613-5ee3ba2a1fc3\\scratchpad';
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const SA_EMAIL = process.env.USER_EMAIL;
const SA_PASSWORD = process.env.USER_PASSWORD;
const ENG_EMAIL = process.env.ENGINEER_EMAIL;
const ENG_PASSWORD = process.env.ENGINEER_PASSWORD;
const CLIENT_EMAIL = process.env.CLIENT_ADMIN_EMAIL;
const CLIENT_PASSWORD = process.env.CLIENT_ADMIN_PASSWORD;

const ISSUE_PDF = path.resolve(__dirname, 'test-data/calibration-certificate-rev1.pdf');
const LAYOUT_DWG = path.resolve(__dirname, 'test-data/primary-pid-source-file/DRAWING-SOURCE.dwg');
const DUMMY_DECISION_FILE = path.join(OUT_DIR, '_bug88_decision_evidence.txt');
fs.writeFileSync(DUMMY_DECISION_FILE, 'QA decision record evidence file for BUG-88 verification.');

let SS_COUNTER = 0;
async function shot(page, label) {
  SS_COUNTER++;
  const fname = `bug88_${String(SS_COUNTER).padStart(2, '0')}_${label}.png`;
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

async function confirmUpload(page) {
  const confirmBtn = page.locator('button:has-text("Confirm Upload")').first();
  await confirmBtn.waitFor({ state: 'visible', timeout: 15000 });
  await confirmBtn.click();
}

async function uploadFiles(page, sourceFile) {
  const pdfInput = page.locator('input[type="file"][accept=".pdf"]').first();
  await pdfInput.setInputFiles(ISSUE_PDF);
  await page.waitForTimeout(800);
  await confirmUpload(page);
  await page.waitForTimeout(1500);

  const srcInput = page.locator('input[type="file"]:not([accept=".pdf"])').first();
  await srcInput.setInputFiles(sourceFile);
  await page.waitForTimeout(800);
  await confirmUpload(page);
  await page.waitForTimeout(2000);
}

async function goToProject2609(page) {
  const alreadyIn = await page.locator('text=Overall Equipment').count();
  if (alreadyIn > 0) return;
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.locator('text=Overall Equipment').first().waitFor({ state: 'visible', timeout: 15000 });
}

async function createDrawing(page, { titlePrefix }) {
  const title = `${titlePrefix} ${Date.now()}`;
  await goToProject2609(page);
  await page.locator('text=/All Project Drawings|^Drawings$/i').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Add Drawing")').first().click();
  await page.waitForTimeout(1000);
  await page.fill('input[placeholder="Enter drawing title" i]', title);
  await page.locator('select').first().selectOption({ label: 'Layout' });
  await page.waitForTimeout(500);
  await page.locator('select').nth(1).selectOption({ index: 1 });
  await page.waitForTimeout(500);
  // Client Approval Required = YES (need R04-active vs R08-rejected history, which requires client decisions)
  await page.getByText('Client Approval RequiredNO').locator('button').click();
  await page.waitForTimeout(400);
  await page.locator('button:has-text("Create Drawing")').click();
  await page.waitForTimeout(2500);
  return title;
}

async function openDrawingByTitleFragment(page, fragment) {
  await goToProject2609(page);
  await page.locator('text=/All Project Drawings|^Drawings$/i').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
  if (await titleFilter.count()) {
    await titleFilter.fill(fragment);
    await page.waitForTimeout(1200);
  }
  const row = page.locator(`tr:has-text("${fragment}")`).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  await row.getByText(/^\d{4}-\d{2}-[A-Z]+\d+$/).first().click();
  await page.waitForTimeout(2000);
}

/** Navigates to Approval Register via drawing title filter, clicks Review, returns the drawing no found in row. */
async function openApprovalReviewByTitle(page, titleFragment) {
  await goToProject2609(page);
  await page.locator('text=Approvals').first().click();
  await page.waitForTimeout(1500);
  const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
  if (await titleFilter.count()) {
    await titleFilter.fill(titleFragment);
    await page.waitForTimeout(1200);
  }
  const row = page.locator(`tr:has-text("${titleFragment}")`).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });
  const rowText = await row.innerText();
  await row.locator('button').last().click();
  await page.waitForTimeout(2000);
  await page.locator('text=Approval Details').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1000);
  return rowText;
}

async function tpsApproveAndReleaseForClientReview(page) {
  await page.locator('text=Approval Details').first().click().catch(() => {});
  await page.waitForTimeout(1000);
  await page.locator('text=Approval Details').first().waitFor({ state: 'visible', timeout: 15000 });

  // Generic "Approve" button (No-Client-Approval route)
  const approveBtn = page.locator('button:has-text("Approve")').first();
  if (await approveBtn.count()) {
    await approveBtn.click();
    await page.waitForTimeout(2000);
  }

  // Yes-Client-Approval-Required route: "TPS Release for Client Review"
  const tpsReleaseBtn = page.locator('button:has-text("TPS Release for Client Review")').first();
  if (await tpsReleaseBtn.count()) {
    await tpsReleaseBtn.click();
    await page.waitForTimeout(1500);
    // confirmation dialog/modal if any
    const confirmBtn = page.locator('button:has-text("Confirm")').last();
    if (await confirmBtn.count()) { await confirmBtn.click(); await page.waitForTimeout(2000); }
  }

  // Super Admin override to skip the 6-hour hold, if present
  const overrideBtn = page.locator('button:has-text("Override - Release Now"), button:has-text("Release Now")').first();
  if (await overrideBtn.count()) {
    await overrideBtn.click();
    await page.waitForTimeout(1000);
    const reasonBox = page.locator('textarea').first();
    if (await reasonBox.count()) {
      await reasonBox.fill('QA BUG-88 verification: overriding 6-hour hold to build revision history quickly.').catch(() => {});
    }
    const confirmOverride = page.locator('button:has-text("Confirm Override")').first();
    if (await confirmOverride.count()) { await confirmOverride.click(); await page.waitForTimeout(2000); }
  }
}

/** Uses the Super Admin "Record Decision Received Outside LiveAccess" modal to record a client decision. */
async function recordClientDecisionOutsideLA(page, decision /* 'APPROVED' | 'REJECTED' */, note) {
  await page.locator('text=Approval Details').first().click().catch(() => {});
  await page.waitForTimeout(1000);
  const btn = page.locator('button:has-text("Record Decision Received Outside LiveAccess")').first();
  await btn.waitFor({ state: 'visible', timeout: 15000 });
  await btn.click();
  await page.waitForTimeout(1000);
  await page.locator(`button:has-text("${decision}")`).first().click();
  await page.locator('text=CLIENT REPRESENTATIVE *').locator('xpath=following::input[1]').fill('QA Automation (BUG-88 verification)').catch(() => {});
  const today = new Date().toISOString().slice(0, 10);
  await page.locator('text=DECISION DATE *').locator('xpath=following::input[1]').fill(today).catch(() => {});
  await page.locator('select').first().selectOption({ label: 'Email' }).catch(() => {});
  if (decision === 'REJECTED') {
    // Rejection adds REASON(S) checkboxes and a required COMMENTS field
    const reasonCheckbox = page.locator('input[type="checkbox"]').first();
    if (await reasonCheckbox.count()) { await reasonCheckbox.check({ force: true }).catch(() => {}); }
    const commentsBox = page.locator('text=COMMENTS *').locator('xpath=following::textarea[1]');
    if (await commentsBox.count()) { await commentsBox.fill(note).catch(() => {}); }
  }
  const summaryBox = page.locator('text=DECISION SUMMARY / CONVERSATION RECORD').locator('xpath=following::textarea[1]');
  if (await summaryBox.count()) { await summaryBox.fill(note).catch(() => {}); }
  const fileInput = page.locator('input[type="file"]').first();
  if (await fileInput.count() > 0) {
    await fileInput.setInputFiles(DUMMY_DECISION_FILE).catch(() => {});
  }
  await page.waitForTimeout(500);
  const recordBtn = page.locator('button:has-text("Record Decision")').last();
  await recordBtn.click();
  await page.waitForTimeout(2500);
  const stillOpen = await page.locator('text=DECISION SUMMARY / CONVERSATION RECORD').count();
  if (stillOpen > 0) {
    await shot(page, `ERROR_decision_modal_stuck_${decision}`);
    const errText = await page.locator('body').innerText();
    console.log('--- MODAL STUCK BODY SNIPPET ---');
    console.log(errText.slice(0, 3000));
    throw new Error(`Record Decision modal still open after submit attempt (validation likely failed) for decision=${decision}`);
  }
}

async function createRevisionWithFiles(page) {
  await page.locator('text=Revision History').first().click();
  await page.waitForTimeout(1500);
  await page.locator('button:has-text("Create New Revision")').first().click();
  await page.waitForTimeout(1500);
  const fileInputs = page.locator('input[type="file"]');
  await fileInputs.nth(0).setInputFiles(ISSUE_PDF);
  await page.waitForTimeout(500);
  await fileInputs.nth(1).setInputFiles(LAYOUT_DWG);
  await page.waitForTimeout(500);
  const reasonSelect = page.locator('select').first();
  if (await reasonSelect.count()) {
    await reasonSelect.selectOption({ label: 'Design update' }).catch(() => {});
  }
  await page.waitForTimeout(500);
  const createBtn = page.locator('button:has-text("Create R0"), button:has-text("Create Revision")').first();
  await createBtn.click();
  await page.waitForTimeout(2500);
}

async function checkApprovalRegisterTabs(page, drawingNoOrTitle, labelPrefix) {
  await goToProject2609(page);
  await page.locator('text=Approvals').first().click();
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

(async () => {
  const browser = await chromium.launch({ headless: true });
  const report = {};

  // ===== PHASE 1: Super Admin builds the revision history =====
  const saPage = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
  await login(saPage, SA_EMAIL, SA_PASSWORD);
  console.log('\n=== PHASE 1: Super Admin builds drawing history (project-scope) ===');

  const title = await createDrawing(saPage, { titlePrefix: 'AUTOMATION BUG88 PROJ' });
  console.log('Created drawing:', title);
  report.title = title;

  await openDrawingByTitleFragment(saPage, title);
  await uploadFiles(saPage, LAYOUT_DWG);
  await shot(saPage, 'after_r00_upload');

  // R00: TPS approve -> release for client review -> record client APPROVED (becomes the "Active" revision)
  const r00RowText = await openApprovalReviewByTitle(saPage, title);
  console.log('R00 approval row before action:', r00RowText.replace(/\n/g, ' | '));
  await shot(saPage, 'r00_approval_review_open');
  await tpsApproveAndReleaseForClientReview(saPage);
  await shot(saPage, 'r00_after_tps_approve_release');
  await recordClientDecisionOutsideLA(saPage, 'APPROVED', 'QA BUG-88: recording client APPROVED decision for R00 to establish the Active revision.');
  await shot(saPage, 'r00_after_client_approved');
  console.log('R00 approved and made Active.');

  // R01: create new revision, TPS approve, release, record client REJECTED
  await openDrawingByTitleFragment(saPage, title);
  await createRevisionWithFiles(saPage);
  await shot(saPage, 'after_r01_created');
  console.log('R01 created.');

  await openApprovalReviewByTitle(saPage, title);
  await tpsApproveAndReleaseForClientReview(saPage);
  await shot(saPage, 'r01_after_tps_approve_release');
  await recordClientDecisionOutsideLA(saPage, 'REJECTED', 'QA BUG-88: recording client REJECTED decision for R01 while R00 remains Active — verifying Approval Register secondary-active-revision UI + tab placement.');
  await shot(saPage, 'r01_after_client_rejected');
  console.log('R01 rejected. History now: R00 Active, R01 Rejected (latest).');

  // ===== PHASE 2: Checks as Super Admin =====
  console.log('\n=== PHASE 2: Super Admin verification ===');
  report.drawingRegister_SA = await checkDrawingRegisterRow(saPage, title, 'SA');
  console.log('Drawing Register row (SA):', report.drawingRegister_SA);

  report.approvalRegister_SA = await checkApprovalRegisterTabs(saPage, title, 'SA');
  console.log('Approval Register tabs (SA):', JSON.stringify(report.approvalRegister_SA, null, 2));

  // Revision History tab sanity check
  await openDrawingByTitleFragment(saPage, title);
  await saPage.locator('text=Revision History').first().click();
  await saPage.waitForTimeout(1500);
  const revHistText = await saPage.locator('body').innerText();
  report.revisionHistory_hasR00 = revHistText.includes('R00');
  report.revisionHistory_hasR01 = revHistText.includes('R01');
  await shot(saPage, 'revision_history_tab');
  console.log('Revision History tab shows R00:', report.revisionHistory_hasR00, 'R01:', report.revisionHistory_hasR01);

  await saPage.context().close();

  // ===== PHASE 3: Checks as TPS Engineer =====
  console.log('\n=== PHASE 3: TPS Engineer verification ===');
  try {
    const engPage = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await login(engPage, ENG_EMAIL, ENG_PASSWORD);
    report.drawingRegister_ENG = await checkDrawingRegisterRow(engPage, title, 'ENG');
    console.log('Drawing Register row (ENG):', report.drawingRegister_ENG);
    report.approvalRegister_ENG = await checkApprovalRegisterTabs(engPage, title, 'ENG');
    console.log('Approval Register tabs (ENG):', JSON.stringify(report.approvalRegister_ENG, null, 2));
    await engPage.context().close();
  } catch (e) {
    console.log('ENGINEER phase error:', e.message);
    report.engineerError = e.message;
  }

  // ===== PHASE 4: Checks as Client =====
  console.log('\n=== PHASE 4: Client verification ===');
  try {
    const cliPage = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await login(cliPage, CLIENT_EMAIL, CLIENT_PASSWORD);
    await shot(cliPage, 'client_after_login');
    const bodyText = await cliPage.locator('body').innerText();
    report.client_landing_snippet = bodyText.slice(0, 500);
    // Try to reach project 2609-01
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
        const clientApprovalRegisterText = await cliPage.locator('body').innerText();
        report.client_approval_register_snippet = clientApprovalRegisterText.slice(0, 800);
        // check for our drawing + BUG-C1 authority wall
        const titleFilter = cliPage.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
        if (await titleFilter.count()) {
          await titleFilter.fill(title);
          await cliPage.waitForTimeout(1000);
        }
        const row = cliPage.locator(`tr:has-text("${title}")`).first();
        report.client_sees_our_drawing = (await row.count()) > 0;
        if (report.client_sees_our_drawing) {
          await row.locator('button').last().click().catch(() => {});
          await cliPage.waitForTimeout(1500);
          await shot(cliPage, 'client_drawing_approval_detail');
          const detailText = await cliPage.locator('body').innerText();
          report.client_authority_blocked = detailText.includes('do not have Client Approval Authority') || detailText.includes('not authorised to approve');
          report.client_detail_snippet = detailText.slice(0, 600);
        }
      }
    }
    await cliPage.context().close();
  } catch (e) {
    console.log('CLIENT phase error:', e.message);
    report.clientError = e.message;
  }

  console.log('\n\n=== FULL REPORT JSON ===');
  console.log(JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'bug88_report.json'), JSON.stringify(report, null, 2));

  await browser.close();
})();
