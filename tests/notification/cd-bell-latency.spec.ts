// Bell timing and consistency: badge number vs how many alerts the panel shows, and how long the list takes to appear.
// Read-only. Project Engineer and Project Director (both have several alerts).
import { test, Page } from '@playwright/test';
import fs from 'fs';
import { API, BELL, RoleKey, openRoleSession, getUnreadCount } from './helpers';

const OUT = process.env.SHD || '.';
const log = (k: string, v: unknown) => console.log(`NTF7 | ${k} | ${typeof v === 'string' ? v : JSON.stringify(v)}`);

for (const role of ['engineer', 'pd'] as RoleKey[]) {
  test(`bell latency ${role}`, { tag: ['@regression', '@notification'] }, async ({ browser, request }) => {
    test.setTimeout(400_000);
    const calls: Array<{ url: string; t0: number; ms?: number; status?: number }> = [];
    const s = await openRoleSession(browser, role, p => {
      p.on('request', r => { if (r.url().startsWith(`${API}/api/notifications`)) calls.push({ url: r.url().replace(API, ''), t0: Date.now() }); });
      p.on('response', r => { const c = calls.find(x => r.url().endsWith(x.url) && x.ms === undefined); if (c) { c.ms = Date.now() - c.t0; c.status = r.status(); } });
    });
    const p: Page = s.page;
    const rows = async () => p.evaluate(() => {
      const h = Array.from(document.querySelectorAll('*')).find(e => /^notifications$/i.test((e.textContent || '').trim()) && e.children.length === 0);
      let n: Element | null = h || null; for (let i = 0; i < 4 && n && n.parentElement; i++) n = n.parentElement;
      const t = (n as HTMLElement | null)?.innerText ?? '';
      return t.split('\n').filter(l => /was |has |recorded|changed|assigned/i.test(l) && !/GMT/.test(l)).length;
    });
    const badge = async () => (await p.locator(BELL).first().locator('span').allInnerTexts().catch(() => [])).join(',') || '-';
    const api = (await getUnreadCount(request, s.token)).count;
    log(`${role} unread (API)`, api);
    const trials: Array<Record<string, unknown>> = [];
    for (let k = 1; k <= 4; k++) {
      calls.length = 0;
      const b0 = await badge();
      const t0 = Date.now();
      await p.locator(BELL).first().click();
      const samples: Array<[number, number]> = [];
      let full = -1, last = -1;
      for (let i = 0; i < 80; i++) {
        const n = await rows(); const ms = Date.now() - t0;
        if (n !== last) { samples.push([ms, n]); last = n; }
        if (n >= 3 && full < 0) full = ms;
        if (ms > 9000) break;
        await p.waitForTimeout(100);
      }
      if (k === 1) await p.screenshot({ path: `${OUT}/lat_${role}_panel.png` });
      trials.push({ trial: k, badgeBefore: b0, firstRowsTimeline: samples.slice(0, 6), msUntil3Rows: full, listCalls: calls.filter(c => !c.url.includes('unread')).map(c => `${c.url} ${c.status} ${c.ms}ms`) });
      await p.locator(BELL).first().click().catch(() => {});
      await p.waitForTimeout(1500);
    }
    for (const t of trials) log(`${role} trial`, t);
    fs.writeFileSync(`${OUT}/lat_${role}.json`, JSON.stringify({ api, trials }, null, 2));
    await s.context.close();
  });
}
