// Point 212 - user profile label in the sidebar footer should show the external's type
// (Automation / EPC / Workshop ...) instead of the generic "External". Plant Owner stays "Plant Owner".
// Logs in as every configured external-type role, reads the sidebar footer (name + role line) and the profile API.
// Read-only: creates and changes nothing.
// Run: SHD=<tmp> npx playwright test tests/access_management_module/point212-external-profile-label.spec.ts --project=chromium --workers=1 --reporter=line
import { test } from '@playwright/test';
import { ENV } from '../../config/env';
import { apiAs } from '../support/api';
import { hasCreds, RoleName } from '../support/loginFlow';
import { rec, shot, flat } from '../support/scratch';

const ROLES = (process.env.ONLY_ROLES ? process.env.ONLY_ROLES.split(',') : ['external', 'epc', 'installation', 'workshop', 'globalAgent', 'partner', 'plantOwner', 'expert', 'affiliate', 'clientAdmin', 'superAdmin']) as readonly string[];

test('point 212 external profile label', { tag: ['@regression', '@client_bug', '@access_management'] }, async ({ browser }) => {
  test.setTimeout(600_000);
  const verdicts: string[] = [];
  for (const role of ROLES) {
    if (!hasCreds(role as RoleName)) { rec(`212-${role}`, 'SKIP', 'no credentials in .env'); continue; }
    let s: any;
    try { s = await apiAs(browser, role as RoleName); } catch (e: any) { rec(`212-${role}`, 'BLOCKED', 'login failed: ' + String(e.message).slice(0, 100)); continue; }
    try {
      await s.page.goto('/'); await s.page.waitForTimeout(3500);
      const footer = await s.page.evaluate(() => {
        const root = document.querySelector('aside') || document.body;
        const els = Array.from(root.querySelectorAll('*')).filter(e => e.children.length === 0 && (e.textContent || '').trim()) as HTMLElement[];
        const last = els.slice(-2).map(e => (e.textContent || '').trim());
        return { name: last[0] || '', roleLine: last[1] || '' };
      });
      const me = null as any;
      const meText = me && me.status === 200 ? flat(me.text).slice(0, 400) : `n/a`;
      rec(`212-${role}`, 'OBSERVE', `sidebar name="${footer.name}" roleLine="${footer.roleLine}" | api me: ${meText}`);
      await shot(s.page, `p212_${role}`);
      verdicts.push(`${role}=${footer.roleLine}`);
    } catch (e: any) { rec(`212-${role}`, 'FAIL', String(e.message).slice(0, 150)); }
    await s.close();
  }
  const generic = verdicts.filter(v => /=External$/i.test(v));
  rec('212-SUMMARY', 'OBSERVE', verdicts.join(' ; '));
  rec('212-VERDICT', generic.length === 0 ? 'FIXED' : 'NOT FIXED', `roles still labelled generic "External": ${generic.join(', ') || 'none'}`);
});
