require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const OUT_DIR = 'C:\\Users\\dell\\AppData\\Local\\Temp\\claude\\c--Users-dell-Documents-GitHub-TPS-AI-Driven-Automation-Testing\\59f0d3a5-daf9-47de-8e2c-be7e34a7e63a\\scratchpad';

const BASE_URL = process.env.BASE_URL || 'https://dev.liveaccess.ai';
const EMAIL = process.env.USER_EMAIL;
const PASSWORD = process.env.USER_PASSWORD;

const ISSUE_PDF = path.resolve(__dirname, 'test-data/calibration-certificate-rev1.pdf');
const LAYOUT_DWG = path.resolve(__dirname, 'test-data/primary-pid-source-file/DRAWING-SOURCE.dwg');
const COMPONENT_STP = path.resolve(__dirname, 'test-data/component-source-file/DRAWING-SOURCE.stp');

async function login(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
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
  // If already inside the project (any tab), do nothing — the sidebar "Projects"
  // link is a no-op when that route is already active (confirmed finding).
  const alreadyIn = await page.locator('text=Overall Equipment').count();
  if (alreadyIn > 0) return;

  // Otherwise force a guaranteed-clean re-entry via the dashboard (SPA back-nav is unreliable).
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01').first().click();
  await page.locator('text=Overall Equipment').first().waitFor({ state: 'visible', timeout: 15000 });
}

/** Reaches System P01's own Drawings tab via the Projects LIST page's expandable tree (the only place Systems are listed), always starting from a clean dashboard entry. */
async function goToSystemP01DrawingsTab(page) {
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await page.locator('text=Projects').first().click();
  await page.waitForTimeout(1000);
  const search = page.locator('input[placeholder="Search Projects..."]').first();
  if (await search.count()) {
    await search.fill('2609-01');
    await page.waitForTimeout(800);
  }
  await page.locator('text=2609-01').first().click();
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01-P01').first().click();
  await page.waitForTimeout(1000);
  await page.locator('text=2609-01-P01-R00').first().click();
  await page.locator('text=Overview').first().waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForTimeout(500);
  await page.locator('text=Drawings').first().click();
  await page.waitForTimeout(1200);
}

async function checkChangeRoute(page, title, label) {
  // Navigate to Approval Register and find the drawing
  await goToProject2609(page);
  await page.locator('text=Approvals').first().click();
  await page.waitForTimeout(1500);
  const titleFilter = page.locator('th:has-text("Title") input[placeholder="Filter..."]').first();
  if (await titleFilter.count()) {
    await titleFilter.fill(title);
    await page.waitForTimeout(1200);
  }
  const row = page.locator(`tr:has-text("${title}")`).first();
  await row.waitFor({ state: 'visible', timeout: 15000 });

  const targetPage = page;
  await row.locator('button:has-text("Review")').first().click();
  await targetPage.waitForTimeout(1800);

  const bodyText = await targetPage.locator('body').innerText();
  const hasChangeRoute = bodyText.includes('Change Route');
  const clientReviewLine = (bodyText.match(/Client Review Required:\s*\w+/) || [])[0] || 'NOT FOUND';

  const changeRouteBtn = targetPage.locator('button:has-text("Change Route")').first();
  const isDisabled = await changeRouteBtn.isDisabled().catch(() => 'N/A');

  console.log(`\n=== ${label} ===`);
  console.log('Title:', title);
  console.log('URL:', targetPage.url());
  console.log('Has Change Route button:', hasChangeRoute);
  console.log('Client Review Required line:', clientReviewLine);
  console.log('Change Route disabled?:', isDisabled);

  await targetPage.screenshot({ path: path.join(OUT_DIR, `route_${label.replace(/\s+/g, '_')}_before_click.png`), fullPage: true });

  if (hasChangeRoute && isDisabled === false) {
    await changeRouteBtn.click();
    await targetPage.waitForTimeout(1500);
    await targetPage.screenshot({ path: path.join(OUT_DIR, `route_${label.replace(/\s+/g, '_')}_after_click.png`), fullPage: true });
    const bodyAfter = await targetPage.locator('body').innerText();
    const modalOpened = bodyAfter.length !== bodyText.length || bodyAfter.includes('Reason') || bodyAfter.includes('reason');
    console.log('Modal/dialog appears to have opened:', modalOpened);
    // Close without confirming — don't mutate this test drawing's actual route.
    const cancelBtn = targetPage.locator('button:has-text("Cancel")').first();
    if (await cancelBtn.count()) {
      await cancelBtn.click();
      await targetPage.waitForTimeout(800);
    }
  } else {
    console.log('Skipped click (button disabled or not found) — screenshot taken for evidence.');
  }
}

async function createDrawing(page, { scope, drawingType, clientApprovalRequired, titlePrefix }) {
  const title = `${titlePrefix} ${Date.now()}`;

  if (scope === 'project') {
    await goToProject2609(page);
    await page.locator('text=/All Project Drawings|^Drawings$/i').first().click().catch(() => {});
    await page.waitForTimeout(1500);
    await page.locator('button:has-text("Add Drawing")').first().click();
  } else {
    // System scope: only Component GA/3D allowed, via System P01's own Drawings tab
    await goToSystemP01DrawingsTab(page);
    await page.locator('button:has-text("Add Drawing")').first().click();
  }
  await page.waitForTimeout(1000);
  await page.fill('input[placeholder="Enter drawing title" i]', title);
  if (scope === 'project') {
    // System-scope creation has Drawing Type/Category pre-locked to Component GA/3D — no dropdowns to fill.
    await page.locator('select').first().selectOption({ label: drawingType });
    await page.waitForTimeout(500);
    await page.locator('select').nth(1).selectOption({ index: 1 });
    await page.waitForTimeout(500);
  }

  if (clientApprovalRequired) {
    await page.getByText('Client Approval RequiredNO').locator('button').click();
    await page.waitForTimeout(400);
  }

  await page.locator('button:has-text("Create Drawing")').click();
  await page.waitForTimeout(2500);
  return title;
}

async function openDrawingByTitleFragment(page, fragment, scope) {
  if (scope === 'project') {
    await goToProject2609(page);
    await page.locator('text=/All Project Drawings|^Drawings$/i').first().click().catch(() => {});
  } else {
    await goToSystemP01DrawingsTab(page);
  }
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

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await login(page);

  const scenarios = [
    { scope: 'project', drawingType: 'Layout', clientApprovalRequired: false, titlePrefix: 'AUTOMATION CHROUTE PROJ NO', sourceFile: LAYOUT_DWG, label: 'Project_ClientNo' },
    { scope: 'project', drawingType: 'Layout', clientApprovalRequired: true,  titlePrefix: 'AUTOMATION CHROUTE PROJ YES', sourceFile: LAYOUT_DWG, label: 'Project_ClientYes' },
    { scope: 'system',  drawingType: 'Component GA/3D', clientApprovalRequired: false, titlePrefix: 'AUTOMATION CHROUTE SYS NO', sourceFile: COMPONENT_STP, label: 'System_ClientNo' },
    { scope: 'system',  drawingType: 'Component GA/3D', clientApprovalRequired: true,  titlePrefix: 'AUTOMATION CHROUTE SYS YES', sourceFile: COMPONENT_STP, label: 'System_ClientYes' },
  ];

  // Both Project-scope cases (No and Yes) confirmed working. Run the two System-scope cases.
  for (const sc of scenarios.slice(2)) {
    try {
      console.log(`\n>>> Creating scenario: ${sc.label}`);
      const title = await createDrawing(page, sc);
      console.log('Created:', title);
      await openDrawingByTitleFragment(page, title, sc.scope);
      await uploadFiles(page, sc.sourceFile);
      await checkChangeRoute(page, title, sc.label);
    } catch (e) {
      console.log(`ERROR in scenario ${sc.label}:`, e.message);
      await page.screenshot({ path: path.join(OUT_DIR, `error_${sc.label}.png`), fullPage: true }).catch(() => {});
    }
  }

  await browser.close();
})();
