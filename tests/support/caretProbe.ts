// GC point 32 helper: detects the "caret jumps to end after one character" bug.
import { Locator, Page } from '@playwright/test';

export interface CaretResult {
  label: string;
  verdict: 'PASS' | 'FAIL' | 'SKIPPED';
  detail: string;
}

/**
 * Types a known value, then edits in the middle one key at a time.
 * Correct behaviour: text lands at the caret and the caret stays after it.
 * Bug: after the first typed char the caret jumps to the end.
 * Never saves or submits anything; the field is cleared afterwards.
 */
export async function probeCaret(page: Page, field: Locator, label: string): Promise<CaretResult> {
  try {
    await field.scrollIntoViewIfNeeded({ timeout: 5000 });
    if (!(await field.isEditable({ timeout: 3000 }))) return { label, verdict: 'SKIPPED', detail: 'not editable' };
    await field.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('abcde fghij', { delay: 60 });
    const initial = await field.inputValue();
    await page.keyboard.press('Home');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Backspace');           // "abde fghij", caret 2
    for (const ch of 'xyz') await page.keyboard.type(ch, { delay: 200 });
    const value = await field.inputValue();
    const caret = await field.evaluate((e: HTMLInputElement) => e.selectionStart);
    const ok = value.toLowerCase() === 'abxyzde fghij' && caret === 5;
    await field.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    return {
      label,
      verdict: ok ? 'PASS' : 'FAIL',
      detail: `typed="${initial}" -> after mid-edit="${value}" caret=${caret} (expected "abxyzde fghij", caret 5)`,
    };
  } catch (e) {
    return { label, verdict: 'SKIPPED', detail: String(e).split('\n')[0] };
  }
}

export function report(r: CaretResult) {
  console.log(`P32 | ${r.verdict} | ${r.label} | ${r.detail}`);
}

/** Label of a field: nearest preceding <label>/text in its container, else placeholder. */
export async function fieldLabel(f: Locator, i: number): Promise<string> {
  return f.evaluate((e: HTMLElement, i: number) => {
    const ph = e.getAttribute('placeholder') || e.getAttribute('aria-label') || '';
    let n: HTMLElement | null = e;
    for (let d = 0; d < 4 && n; d++, n = n.parentElement) {
      const l = n.querySelector('label');
      if (l && l.textContent) return l.textContent.trim().replace(/\s+/g, ' ');
    }
    return ph || `field#${i}`;
  }, i);
}

/** Probes every visible, editable, non-filter text field inside `scope`. */
export async function probeAll(page: Page, scope: Locator, prefix: string) {
  const fields = scope.locator('input[type="text"], input:not([type]), textarea')
    .filter({ visible: true })
    .filter({ hasNot: page.locator('[placeholder="Filter..."], [placeholder^="Search" i]') });
  const n = await fields.count();
  console.log(`P32 | INFO | ${prefix}: ${n} candidate fields`);
  for (let i = 0; i < n; i++) {
    const f = fields.nth(i);
    const ph = (await f.getAttribute('placeholder').catch(() => '')) ?? '';
    if (/^(filter|search)/i.test(ph)) continue;
    report(await probeCaret(page, f, `${prefix} > ${await fieldLabel(f, i)} [${ph || 'no placeholder'}]`));
  }
}
