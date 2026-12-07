// Executable form of the notification matrix (no browser, no network).
// Fails if someone edits matrix.ts in a way that contradicts the client's rules (Point 144 + 2026-10-22 answers).
import { test, expect } from '@playwright/test';
import { MATRIX, byId } from './matrix';

const active = MATRIX.filter(e => e.inScope);

test.describe('NT-MTX matrix contract', { tag: ['@regression', '@notification'] }, () => {
  test('NT-MTX-01 matrix has 14 events N1..N14 in order, unique ids', () => {
    expect(MATRIX.map(e => e.id)).toEqual(Array.from({ length: 14 }, (_, i) => `N${i + 1}`));
  });

  test('NT-MTX-02 N11 (client response overdue) is struck out: in scope = false, no recipients on any channel', () => {
    const n11 = byId('N11');
    expect(n11.inScope).toBe(false);
    expect(n11.email).toEqual([]);
    expect(n11.inApp).toEqual([]);
  });

  test('NT-MTX-03 N3 personnel change is in-app only (PD, PE); PE/PD never get an email', () => {
    const n3 = byId('N3');
    expect(n3.email).toEqual([]);
    expect(n3.inApp.sort()).toEqual(['PD', 'PE']);
  });

  test('NT-MTX-04 N10 reminder: Super Admin is NOT a recipient (red X removed)', () => {
    expect(byId('N10').inApp).not.toContain('SA');
    expect(byId('N10').inApp.sort()).toEqual(['PD', 'PE']);
  });

  test('NT-MTX-05 Super Admin appears only on N2 and N14', () => {
    expect(active.filter(e => e.inApp.includes('SA')).map(e => e.id)).toEqual(['N2', 'N14']);
  });

  test('NT-MTX-06 Externals receive email only for N9; Plant Owners only for N9 and N13', () => {
    expect(active.filter(e => e.email.includes('EXT')).map(e => e.id)).toEqual(['N9']);
    expect(active.filter(e => e.email.includes('PO')).map(e => e.id)).toEqual(['N9', 'N13']);
  });

  test('NT-MTX-07 Affected Individual User is emailed only for the account / access lifecycle (N1, N4–N7)', () => {
    expect(active.filter(e => e.email.includes('AIU')).map(e => e.id)).toEqual(['N1', 'N4', 'N5', 'N6', 'N7']);
  });

  test('NT-MTX-08 Plant Owners, Externals and Affected Users never get an in-app alert', () => {
    for (const e of active) for (const r of e.inApp) expect(['SA', 'PD', 'PE']).toContain(r);
  });

  test('NT-MTX-09 events that must never be silenced by Email OFF: N1, N5 (revoke), N7', () => {
    expect(active.filter(e => e.emailAlwaysSent).map(e => e.id)).toEqual(['N1', 'N5', 'N7']);
  });

  test('NT-MTX-10 every in-scope event notifies at least one recipient on at least one channel', () => {
    for (const e of active) expect(e.email.length + e.inApp.length, e.id).toBeGreaterThan(0);
  });

  test('NT-MTX-11 N13 emails PD, PE, APP, PO (not Externals, not AIU)', () => {
    expect(byId('N13').email.sort()).toEqual(['APP', 'PD', 'PE', 'PO']);
  });
});
