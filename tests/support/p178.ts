import { Page } from '@playwright/test';
import * as fs from 'fs';
export const OUT = process.env.SHD || '.';
export const found: any[] = [];
export let n = 0;

export const SCAN = () => {
  const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
  const good = /\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2,4}\b/;
  const numeric = /\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/;
  const textual = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{2,4}\b|\b\d{1,2}(?:st|nd|rd|th)? (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,? \d{4}\b/;
  const time = /\b\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?\b/i;
  const out: any[] = [];
  document.querySelectorAll('[data-p178]').forEach(e => { (e as HTMLElement).style.outline = ''; e.removeAttribute('data-p178'); });
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  const seen = new Set<Element>();
  while ((node = w.nextNode())) {
    const t = (node.nodeValue || '').trim();
    if (!t || t.length > 400) continue;
    const el = node.parentElement; if (!el || seen.has(el)) continue;
    const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    const pt = (el.parentElement?.textContent || '').replace(/\s+/g, ' ');
    const ctx = (pt.length > 0 && pt.length < 90 ? pt : t).slice(0, 160);
    let issue = '';
    const tm = time.exec(t) || (time.test(ctx) && !good.test(t) ? time.exec(ctx) : null);
    const hasTime = !!time.exec(t);
    if (numeric.test(t)) issue = 'numeric date';
    else if (textual.test(t) && !good.test(t)) issue = 'non-standard textual date';
    else if (hasTime && !/GMT|UTC/i.test(ctx)) issue = 'time without GMT';
    else if (good.test(t) && hasTime && !/GMT/.test(ctx)) issue = 'time without GMT';
    else if (/\bGMT/.test(t) && numeric.test(ctx)) issue = 'numeric date';
    if (issue) { seen.add(el); (el as HTMLElement).style.outline = '2px solid red'; el.setAttribute('data-p178', issue); out.push({ issue, text: t.slice(0, 120), ctx }); }
  }
  document.querySelectorAll('input').forEach((i: any) => {
    const v = i.value || '', p = i.placeholder || '';
    if (/^(mm|dd)[-/](dd|mm)[-/]yyyy$/i.test(p) || numeric.test(v) || (i.type === 'date')) {
      const r = i.getBoundingClientRect(); if (r.width === 0) return;
      i.style.outline = '2px solid red'; i.setAttribute('data-p178', 'date input');
      out.push({ issue: 'date input format', text: `placeholder="${p}" value="${v}"`, ctx: i.name || i.type });
    }
  });
  return out;
};

export async function scan(page: Page, label: string) {
  await page.waitForTimeout(1200);
  const res = await page.evaluate(SCAN).catch(() => []);
  let shot = '';
  if (res.length) {
    n++; shot = `p178/${process.env.RES || 'x'}_${String(n).padStart(2, '0')}.jpg`;
    await page.locator('[data-p178]').first().scrollIntoViewIfNeeded().catch(() => {});
    await page.screenshot({ path: `${OUT}/${shot}`, type: 'jpeg', quality: 70 }).catch(() => {});
  }
  console.log(`S ${label} -> ${res.length}`, JSON.stringify(res.slice(0, 3)).slice(0, 300));
  found.push({ label, count: res.length, shot, items: res.slice(0, 8) });
  fs.writeFileSync(`${OUT}/p178/results_${process.env.RES || 'x'}.json`, JSON.stringify(found, null, 1));
}

export const TABS = ['Overview', 'Users', 'Projects', 'Audit', 'Profile', 'Project Access', 'Requests', 'Documents', 'Drawings', 'Approvals', 'Details', 'History', 'Activity', 'Systems', 'Equipment', 'Revisions'];
export async function tabs(page: Page, label: string) {
  for (const t of TABS) {
    const b = page.locator(`[role="tab"]:text-is("${t}"), button:text-is("${t}")`).last();
    if (await b.count() && await b.isVisible().catch(() => false)) {
      await b.click({ timeout: 4000 }).catch(() => {});
      await scan(page, `${label} > ${t}`);
    }
  }
}
export const nav = async (page: Page, name: string) => { await page.getByText(name, { exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(2000); };

