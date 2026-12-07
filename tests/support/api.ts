import { APIRequestContext, Browser, BrowserContext, Page } from '@playwright/test';
import { ENV } from '../../config/env';
import { RoleName, loginAs } from './loginFlow';

export interface ApiResult<T = any> {
  status: number;
  ok: boolean;
  /** Parsed JSON, or null when the response is empty / not JSON. */
  body: T | null;
  text: string;
}

export type WriteMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Starts listening for the bearer token the app sends to the API. Call BEFORE logging in;
 * call the returned function afterwards to read the token (empty string if none was seen yet).
 */
export function watchToken(page: Page): () => string {
  let token = '';
  page.on('request', r => {
    if (r.url().startsWith(ENV.apiUrl)) {
      const a = r.headers()['authorization'];
      if (a && !token) token = a;
    }
  });
  return () => token;
}

/**
 * Thin authenticated API client. Reads are free; every write must say WHY (a non-empty reason),
 * so a stray call cannot silently change shared dev data. Set API_READONLY=1 to refuse all writes.
 *
 *   const a = new Api(request, token);
 *   const users = (await a.get('/api/users', { page: 1, pageSize: 100 })).body;
 *   await a.write('PUT', `/api/projects/${id}/personnel`, body, 'restore PE after test');
 *
 * Never replay a captured request body; build writes from the target's own record.
 */
export class Api {
  constructor(private readonly request: APIRequestContext, readonly token: string, readonly base: string = ENV.apiUrl) {}

  private headers() { return { authorization: this.token }; }

  private static async wrap(r: { status(): number; text(): Promise<string> }): Promise<ApiResult> {
    const text = await r.text().catch(() => '');
    let body: any = null;
    try { body = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    const status = r.status();
    return { status, ok: status >= 200 && status < 300, body, text };
  }

  async get(path: string, query?: Record<string, string | number | boolean>): Promise<ApiResult> {
    const qs = query ? '?' + new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString() : '';
    return Api.wrap(await this.request.get(`${this.base}${path}${qs}`, { headers: this.headers() }));
  }

  async write(method: WriteMethod, path: string, data: unknown, reason: string, timeoutMs?: number): Promise<ApiResult> {
    if (!reason || !reason.trim()) throw new Error(`API write ${method} ${path} needs a reason`);
    if (process.env.API_READONLY === '1') throw new Error(`API_READONLY=1: refused ${method} ${path} (${reason})`);
    console.log(`API WRITE | ${method} ${path} | ${reason}`);
    const r = await this.request.fetch(`${this.base}${path}`, { method, headers: this.headers(), data, ...(timeoutMs ? { timeout: timeoutMs } : {}) });
    return Api.wrap(r);
  }
}

/** A role's browser session plus an API client using that session's token. */
export interface RoleApi {
  api: Api;
  page: Page;
  context: BrowserContext;
  token: string;
  close: () => Promise<void>;
}

/**
 * One call for "be this role and talk to the API":
 *   const sa = await apiAs(browser, 'superAdmin');
 *   const r = await sa.api.get('/api/notifications/unread-count');
 *   await sa.close();
 * One login per role per file is far more reliable than many in sequence.
 */
export async function apiAs(browser: Browser, role: RoleName): Promise<RoleApi> {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const readToken = watchToken(page);
  await loginAs(page, role);
  // The first authenticated request can lag the redirect; give the app a moment to make one.
  for (let i = 0; i < 10 && !readToken(); i++) await page.waitForTimeout(1000);
  const token = readToken();
  if (!token) throw new Error(`Signed in as ${role} but no API token was seen`);
  return { api: new Api(context.request, token), page, context, token, close: () => context.close() };
}
