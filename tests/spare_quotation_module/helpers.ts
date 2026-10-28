import { APIRequestContext, Page } from '@playwright/test';
import { API, LEAK_PATTERN, ROLE_USERS, RoleKey, hasCreds, loginAndCaptureToken, openRoleSession } from '../notification/helpers';

export { API, LEAK_PATTERN, ROLE_USERS, hasCreds, loginAndCaptureToken, openRoleSession };
export type { RoleKey };

/**
 * The only project this module's tests may create or change anything on
 * (user decision 2026-10-27: "SG automation"). Override with SQ_PROJECT_* if it moves.
 */
export const SQ_PROJECT = {
  id:     parseInt(process.env.SQ_PROJECT_ID ?? '43'),
  number: process.env.SQ_PROJECT_NUMBER ?? '2609-01',
  name:   process.env.SQ_PROJECT_NAME ?? "SG_INSURE'S_AUTOMATION",
  client: 'ROGGER CLIFF',
};

/** Quotation Basis options exactly as deployed (value sent to the API → label shown in the dialog), in dropdown order. */
export const BASES: ReadonlyArray<{ value: string; label: string; standard: boolean }> = [
  { value: 'AllProjectSpareParts', label: 'All Project Spare Parts',    standard: true },
  { value: 'TwoYearOperating',     label: 'Two-Year Operating Spares',  standard: true },
  { value: 'ConsumableWearPart',   label: 'Consumables and Wear Parts', standard: true },
  { value: 'Replacement',          label: 'Replacement Spares',         standard: true },
  { value: 'Overhaul',             label: 'Overhaul Spares',            standard: true },
  { value: 'Critical',             label: 'Critical Spares',            standard: true },
  { value: 'Strategic',            label: 'Strategic Spares',           standard: true },
  { value: 'Commissioning',        label: 'Commissioning Spares',       standard: true },
  { value: 'CustomSelection',      label: 'Custom Selection',           standard: false },
];

/** Lifecycle statuses named in the client document (§10). Only Draft is reachable without issuing. */
export const STATUSES = ['Draft', 'PendingTpsReview', 'Issued', 'Expired', 'Withdrawn'] as const;

/**
 * ID RULE (inconsistent API, finding F-SQ-21): GET, charges, lines, clear, issue, pdf and revisions take the REVISION id in the path;
 * DELETE, customize and restore take the QUOTE id plus ?revisionId=. The {id} in /api/spare-part-quotes/{id}… for the first group is the REVISION id (GET /{id} returns the quote whose sparePartQuoteRevisionId = id).
 * It equals sparePartQuoteId only while no corrective revision has ever been created. Every quote created through QuoteApi is
 * registered here so callers can keep passing sparePartQuoteId.
 */
export const REV = new Map<number, number>();
export const rid = (id: number | string) => (typeof id === 'number' ? REV.get(id) ?? id : id);

export interface ApiResult<T = any> { status: number; body: T | null; text: string; headers: Record<string, string> }

async function wrap<T = any>(r: { status(): number; text(): Promise<string>; headers(): Record<string, string> }): Promise<ApiResult<T>> {
  const text = await r.text();
  let body: T | null = null;
  try { body = JSON.parse(text); } catch { /* empty or non-JSON body */ }
  return { status: r.status(), body, text, headers: r.headers() };
}

/** Thin wrapper over the quote API with automatic tracking of every draft it creates so specs can clean up. */
export class QuoteApi {
  /** Pass one shared array per spec file so drafts created in any test are removed in afterAll. */
  constructor(
    private request: APIRequestContext,
    public token: string,
    readonly created: Array<{ id: number; revisionId: number; number: string }> = [],
  ) {}

  private h(extra: Record<string, string> = {}) { return { authorization: this.token, ...extra }; }

  async create(basis: string, projectId: number = SQ_PROJECT.id) {
    const r = await wrap(await this.request.post(`${API}/api/spare-part-quotes`, { headers: this.h(), data: { projectId, quotationBasis: basis } }));
    if (r.status === 200 && r.body?.sparePartQuoteId) {
      this.created.push({ id: r.body.sparePartQuoteId, revisionId: r.body.sparePartQuoteRevisionId, number: r.body.quoteNumber });
      REV.set(r.body.sparePartQuoteId, r.body.sparePartQuoteRevisionId);
    }
    return r;
  }
  async createRaw(data: unknown, headers: Record<string, string> = {}) {
    const r = await wrap(await this.request.post(`${API}/api/spare-part-quotes`, { headers: this.h(headers), data: data as any }));
    if (r.status === 200 && r.body?.sparePartQuoteId) {
      this.created.push({ id: r.body.sparePartQuoteId, revisionId: r.body.sparePartQuoteRevisionId, number: r.body.quoteNumber });
      REV.set(r.body.sparePartQuoteId, r.body.sparePartQuoteRevisionId);
    }
    return r;
  }
  async get(id: number | string) { return wrap(await this.request.get(`${API}/api/spare-part-quotes/${rid(id)}`, { headers: this.h() })); }
  async list(query = '') { return wrap(await this.request.get(`${API}/api/spare-part-quotes${query}`, { headers: this.h() })); }
  async eligible(projectId: number | string = SQ_PROJECT.id, forRevisionId?: number) {
    const q = `projectId=${projectId}${forRevisionId ? `&forRevisionId=${forRevisionId}` : ''}`;
    return wrap(await this.request.get(`${API}/api/spare-part-quotes/eligible-parts?${q}`, { headers: this.h() }));
  }
  async del(id: number | string, revisionId?: number | string) {
    const q = revisionId === undefined ? '' : `?revisionId=${revisionId}`;
    return wrap(await this.request.delete(`${API}/api/spare-part-quotes/${id}${q}`, { headers: this.h() }));
  }
  async override(id: number, chargeId: number | string, data: unknown) {
    return wrap(await this.request.put(`${API}/api/spare-part-quotes/${rid(id)}/charges/${chargeId}/override`, { headers: this.h(), data: data as any }));
  }
  async addCharge(id: number, data: unknown) {
    return wrap(await this.request.post(`${API}/api/spare-part-quotes/${rid(id)}/charges/manual`, { headers: this.h(), data: data as any }));
  }
  async customize(id: number | string, revisionId?: number | string) {
    const q = revisionId === undefined ? '' : `?revisionId=${revisionId}`;
    return wrap(await this.request.post(`${API}/api/spare-part-quotes/${id}/customize${q}`, { headers: this.h() }));
  }
  async restore(id: number | string, revisionId?: number | string) {
    const q = revisionId === undefined ? '' : `?revisionId=${revisionId}`;
    return wrap(await this.request.post(`${API}/api/spare-part-quotes/${id}/restore-recommended${q}`, { headers: this.h() }));
  }
  async clear(id: number) { return wrap(await this.request.post(`${API}/api/spare-part-quotes/${rid(id)}/clear`, { headers: this.h() })); }
  async pricingRules() { return wrap(await this.request.get(`${API}/api/spare-part-quotes/pricing-rules`, { headers: this.h() })); }

  /** Delete every draft this instance created (never anything else). Safe to call twice. */
  async cleanup() {
    for (const q of this.created.splice(0)) {
      await this.request.delete(`${API}/api/spare-part-quotes/${q.id}?revisionId=${q.revisionId}`, { headers: this.h() }).catch(() => {});
    }
  }
}

/** Bare request without any Authorization header. */
export async function anon(request: APIRequestContext, method: 'get' | 'post' | 'put' | 'delete', path: string, data?: unknown, headers: Record<string, string> = {}) {
  return wrap(await (request as any)[method](`${API}${path}`, { headers, data }));
}

export interface AuditRow {
  id: number; projectId: number | null; projectNumber: string | null; module: string; section: string; entityId: number | null;
  entity: string; actionType: string; userId: number; userName: string; contextData: string | null; auditData: string | null; createdAt: string;
}

/** Audit rows newer than `sinceId` (ids are monotonic). Default: today's window, all modules except Users logins. */
export async function auditSince(request: APIRequestContext, token: string, sinceId: number, moduleFilter?: string): Promise<AuditRow[]> {
  const today = new Date().toISOString().slice(0, 10);
  const out: AuditRow[] = [];
  let lastId = 0;
  for (let i = 0; i < 10; i++) {
    const r = await wrap(await request.get(`${API}/api/auditlog?fromDate=${today}&toDate=${today}&lastId=${lastId}&pageSize=200`, { headers: { authorization: token } }));
    const items: AuditRow[] = r.body?.items ?? [];
    out.push(...items.filter(x => x.id > sinceId));
    if (!r.body?.hasMore || !items.length || items[items.length - 1].id <= sinceId) break;
    lastId = r.body.lastAuditId ?? r.body.lastId;
  }
  return out.filter(x => (moduleFilter ? x.module === moduleFilter : x.module !== 'Users'));
}

/** Highest audit id right now — take it BEFORE the action under test. */
export async function auditMarker(request: APIRequestContext, token: string): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const r = await wrap(await request.get(`${API}/api/auditlog?fromDate=${today}&toDate=${today}&lastId=0&pageSize=1`, { headers: { authorization: token } }));
  return r.body?.items?.[0]?.id ?? 0;
}

/** Sidebar navigation only — a full page.goto() after login bounces the dev session to /login. */
export async function openSpareQuotes(page: Page, item: 'Quotations' | 'History') {
  const side = page.locator('aside, nav').first();
  const group = side.getByText('Spare Quotes', { exact: true }).first();
  // Clicking the menu entry of the page you are already on does not refetch the list (observed) - bounce through the other page first.
  const here = /spare-parts\/(quotations|orders-history)/.exec(page.url())?.[1];
  const target = item === 'Quotations' ? 'quotations' : 'orders-history';
  if (here === target) await openSpareQuotes(page, item === 'Quotations' ? 'History' : 'Quotations');
  if (!(await side.getByText(item, { exact: true }).first().isVisible().catch(() => false))) await group.click();
  await side.getByText(item, { exact: true }).first().click();
  await page.waitForURL(u => /spare-parts\/(quotations|orders-history)/.test(u.href), { timeout: 20_000 });
  await page.waitForTimeout(1500);
}

/** Opens a quote from the Quotations list by its number (e.g. PQ0007). */
export async function openQuoteFromList(page: Page, quoteNumber: string) {
  await openSpareQuotes(page, 'Quotations');
  await page.getByText(quoteNumber, { exact: false }).first().click();
  await page.waitForURL(/spare-parts\/quote\/\d+/, { timeout: 20_000 });
  await page.waitForTimeout(2000);
}

/** Server errors must never leak internals (re-exported pattern + convenience). */
export const leaks = (text: string) => LEAK_PATTERN.test(text);

export const charge = (q: any, type: string) => (q?.chargeLines ?? []).find((c: any) => c.chargeType === type);
export const money = (n: number) => Math.round(n * 100) / 100;
