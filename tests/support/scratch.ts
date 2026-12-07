import { Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Kit for throw-away zz-*.spec.ts scripts, so each one starts with an import instead of ~40 lines.
 * Output (screenshots, JSON) goes to the SHD folder — the session scratchpad — never the repo root.
 * Evidence worth keeping goes to user-stories/evidence/ by hand.
 *
 *   import { rec, shot, saveJson } from '../support/scratch';
 *   import { apiAs } from '../support/api';
 */
export const OUT = process.env.SHD || '.';

/** One result line in a greppable format: RESULT | id | PASS/FAIL/OBSERVE | note */
export const rec = (id: string, verdict: string, note: string) => console.log(`RESULT | ${id} | ${verdict} | ${note}`);

/** Collapse whitespace. */
export const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Replace every email address in the visible page with "[email hidden]" (do this before any screenshot you will share). */
export async function maskEmails(page: Page) {
  await page.evaluate(() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const re = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    let n: Node | null;
    while ((n = w.nextNode())) {
      if (re.test(n.nodeValue || '')) n.nodeValue = (n.nodeValue || '').replace(re, '[email hidden]');
      re.lastIndex = 0;
    }
  });
}

/** Screenshot to OUT/<name>.png with emails masked first. */
export async function shot(page: Page, name: string, fullPage = false) {
  await maskEmails(page);
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage });
  rec(`shot-${name}`, 'OBSERVE', 'saved');
  return file;
}

/** Write any value as pretty JSON to OUT/<name>.json. */
export function saveJson(name: string, value: unknown) {
  const file = path.join(OUT, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}
