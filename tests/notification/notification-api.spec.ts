// Notification API + security tests. Runs against what is deployed today:
//   GET /api/notifications?pageSize=&lastId=   → { items[], hasMore, lastId, pageSize }
//   GET /api/notifications/unread-count        → { count }
// Endpoints that are not built yet (mark-read, preferences) are test.fixme with the intended contract.
// Read-only: nothing here creates or changes data.
import { test, expect, Browser } from '@playwright/test';
import {
  API, RoleKey, hasCreds, openRoleSession, getNotifications, getUnreadCount,
  authHeaders, LEAK_PATTERN,
} from './helpers';


test.describe.configure({ mode: 'serial' });

const sessions: Partial<Record<RoleKey, string>> = {};
const closers: Array<() => Promise<void>> = [];

async function tokenFor(browser: Browser, role: RoleKey): Promise<string> {
  if (sessions[role]) return sessions[role]!;
  const s = await openRoleSession(browser, role);
  sessions[role] = s.token;
  closers.push(() => s.context.close());
  return s.token;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000); // dev login can be slow; retried once inside openRoleSession
  await tokenFor(browser, 'superAdmin');
});
test.afterAll(async () => { for (const c of closers) await c().catch(() => {}); });

test.describe('NT-API list endpoint (GET /api/notifications)', { tag: ['@regression', '@notification'] }, () => {
  test('NT-API-01 valid token → 200 and page shape {items, hasMore, lastId, pageSize}', { tag: '@smoke' }, async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const { status, body } = await getNotifications(request, token);
    expect(status).toBe(200);
    expect(Array.isArray(body!.items)).toBe(true);
    expect(typeof body!.hasMore).toBe('boolean');
    expect(typeof body!.lastId).toBe('number');
    expect(typeof body!.pageSize).toBe('number');
  });

  test('NT-API-02 default page size is 20; explicit pageSize=10 is honoured', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    expect((await getNotifications(request, token)).body!.pageSize).toBe(20);
    expect((await getNotifications(request, token, '?pageSize=10')).body!.pageSize).toBe(10);
  });

  test('NT-API-03 returned items never exceed pageSize; hasMore=false when list is exhausted', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const { body } = await getNotifications(request, token, '?pageSize=1');
    expect(body!.items.length).toBeLessThanOrEqual(1);
    if (body!.items.length === 0) expect(body!.hasMore).toBe(false);
  });

  for (const ps of ['0', '-1', 'abc', '1.5', '999999', '2147483648', '%00', ' ']) {
    test(`NT-API-04 boundary/invalid pageSize="${ps}" → never a 5xx, never more than a sane page`, async ({ browser, request }) => {
      const token = await tokenFor(browser, 'superAdmin');
      const { status, body, raw } = await getNotifications(request, token, `?pageSize=${encodeURIComponent(ps)}`);
      expect(status, `body: ${raw.slice(0, 200)}`).toBeLessThan(500);
      expect(raw).not.toMatch(LEAK_PATTERN);
      if (status === 200) expect(body!.items.length).toBeLessThanOrEqual(100);
    });
  }

  for (const id of ['0', '-5', 'abc', '99999999999999999999', "1;DROP TABLE Notifications--"]) {
    test(`NT-API-05 invalid cursor lastId="${id}" → never a 5xx`, async ({ browser, request }) => {
      const token = await tokenFor(browser, 'superAdmin');
      const { status, raw } = await getNotifications(request, token, `?lastId=${encodeURIComponent(id)}`);
      expect(status, `body: ${raw.slice(0, 200)}`).toBeLessThan(500);
      expect(raw).not.toMatch(LEAK_PATTERN);
    });
  }

  test('NT-API-06 response is JSON and responds in < 3 s', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const t0 = Date.now();
    const r = await request.get(`${API}/api/notifications`, { headers: authHeaders(token) });
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(r.headers()['content-type']).toContain('application/json');
  });

  test('NT-API-07 cursor pagination: walking all pages yields unique ids and terminates', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const seen = new Set<unknown>();
    let lastId: number | undefined;
    for (let i = 0; i < 50; i++) {
      const { body } = await getNotifications(request, token, `?pageSize=5${lastId ? `&lastId=${lastId}` : ''}`);
      for (const it of body!.items) {
        expect(seen.has(it.notificationId ?? it.id), `duplicate id ${String(it.id)}`).toBe(false);
        seen.add(it.notificationId ?? it.id);
      }
      if (!body!.hasMore) return;
      lastId = body!.lastId;
    }
    throw new Error('pagination did not terminate within 50 pages');
  });
});

test.describe('NT-API unread count (GET /api/notifications/unread-count)', { tag: ['@regression', '@notification'] }, () => {
  test('NT-API-10 valid token → 200 and {count: integer >= 0}', { tag: '@smoke' }, async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const { status, count } = await getUnreadCount(request, token);
    expect(status).toBe(200);
    expect(Number.isInteger(count)).toBe(true);
    expect(count!).toBeGreaterThanOrEqual(0);
  });

  test('NT-API-11 count is consistent with the list (count == unread items across all pages)', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const { count } = await getUnreadCount(request, token);
    let unread = 0; let lastId: number | undefined;
    for (let i = 0; i < 50; i++) {
      const { body } = await getNotifications(request, token, `?pageSize=50${lastId ? `&lastId=${lastId}` : ''}`);
      unread += body!.items.filter(it => it.isRead === false).length;
      if (!body!.hasMore) break;
      lastId = body!.lastId;
    }
    // Item field name is not yet known (list is empty today); this only bites once items exist.
    if (unread > 0) expect(count).toBe(unread);
  });
});

test.describe('NT-SEC authentication and authorisation', { tag: ['@regression', '@notification'] }, () => {
  for (const path of ['/api/notifications', '/api/notifications/unread-count', '/api/notifications?pageSize=5']) {
    test(`NT-SEC-01 no token → 401 on GET ${path}`, async ({ request }) => {
      expect((await request.get(`${API}${path}`)).status()).toBe(401);
    });
  }

  for (const [label, header] of [
    ['garbage bearer', 'Bearer invalid.token.value'],
    ['empty bearer', 'Bearer '],
    ['wrong scheme', 'Basic dXNlcjpwYXNz'],
    ['null string', 'null'],
    ['alg=none JWT', 'Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxIiwicm9sZSI6IlN1cGVyIEFkbWluIn0.'],
  ] as const) {
    test(`NT-SEC-02 ${label} → 401`, async ({ request }) => {
      const r = await request.get(`${API}/api/notifications`, { headers: { authorization: header } });
      expect(r.status()).toBe(401);
      expect(await r.text()).not.toMatch(LEAK_PATTERN);
    });
  }

  test('NT-SEC-03 tampered signature (last char changed) → 401', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const last = token.slice(-1);
    const tampered = token.slice(0, -1) + (last === 'A' ? 'B' : 'A');
    const r = await request.get(`${API}/api/notifications`, { headers: { authorization: tampered } });
    expect(r.status()).toBe(401);
  });

  // The session token is opaque (≈750 chars, no dots — not a JWT), so claim-editing does not apply.
  // Instead: any modification of the token body must be rejected.
  for (const [label, mutate] of [
    ['middle character flipped', (r: string) => r.slice(0, r.length >> 1) + (r[r.length >> 1] === 'A' ? 'B' : 'A') + r.slice((r.length >> 1) + 1)],
    ['truncated by 10 characters', (r: string) => r.slice(0, -10)],
    ['extra characters appended', (r: string) => r + 'AAAA'],
    ['first character flipped', (r: string) => (r[0] === 'A' ? 'B' : 'A') + r.slice(1)],
  ] as const) {
    test(`NT-SEC-04 modified token body (${label}) → 401`, async ({ browser, request }) => {
      const token = await tokenFor(browser, 'superAdmin');
      const raw = token.replace(/^Bearer\s+/i, '');
      const r = await request.get(`${API}/api/notifications`, { headers: { authorization: `Bearer ${mutate(raw)}` } });
      expect(r.status()).toBe(401);
    });
  }

  test('NT-SEC-05 token via query string is not accepted as authentication', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const r = await request.get(`${API}/api/notifications?access_token=${encodeURIComponent(token.replace(/^Bearer\s+/i, ''))}`);
    expect(r.status()).toBe(401);
  });

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
    test(`NT-SEC-06 unauthenticated ${method} /api/notifications is rejected (never 2xx)`, async ({ request }) => {
      const r = await request.fetch(`${API}/api/notifications`, { method, data: {} });
      expect([401, 403, 404, 405]).toContain(r.status());
    });
  }

  test('NT-SEC-07 unauthenticated mutation of a notification id is rejected (never 2xx)', async ({ request }) => {
    for (const [m, p] of [['PUT', '/api/notifications/1/read'], ['POST', '/api/notifications/1/read'], ['PATCH', '/api/notifications/1'], ['DELETE', '/api/notifications/1'], ['POST', '/api/notifications/mark-all-read']] as const) {
      const r = await request.fetch(`${API}${p}`, { method: m, data: {} });
      expect([401, 403, 404, 405], `${m} ${p}`).toContain(r.status());
    }
  });

  test('NT-SEC-08 userId / recipient override parameters are ignored (IDOR on list)', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const base = await getNotifications(request, token);
    for (const q of ['?userId=1', '?userId=2', '?recipientId=1', '?email=someone@example.com', '?all=true']) {
      const r = await getNotifications(request, token, q);
      expect(r.status).toBeLessThan(500);
      if (r.status === 200) expect(r.body!.items.map(i => i.notificationId ?? i.id)).toEqual(base.body!.items.map(i => i.notificationId ?? i.id));
    }
  });

  test('NT-SEC-09 error bodies do not leak stack traces / SQL / framework details', async ({ request }) => {
    for (const p of ['/api/notifications/abc', '/api/notifications/-1', "/api/notifications/1'", '/api/notifications/%00']) {
      const r = await request.get(`${API}${p}`, { headers: { authorization: 'Bearer x.y.z' } });
      expect(await r.text()).not.toMatch(LEAK_PATTERN);
    }
  });

  test('NT-SEC-10 injection / XSS payloads in query params are neither reflected nor cause 5xx', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const payloads = ["' OR '1'='1", '"; DROP TABLE x;--', '<script>alert(1)</script>', '${7*7}', '{{7*7}}', '../../etc/passwd'];
    for (const pl of payloads) {
      const { status, raw } = await getNotifications(request, token, `?pageSize=5&search=${encodeURIComponent(pl)}&type=${encodeURIComponent(pl)}`);
      expect(status).toBeLessThan(500);
      expect(raw).not.toContain('<script>');
    }
  });

  test('NT-SEC-11 CORS: a foreign Origin is never granted credentialed (cookie) access', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    const r = await request.get(`${API}/api/notifications`, { headers: { ...authHeaders(token), origin: 'https://evil.example' } });
    const h = r.headers();
    expect(h['access-control-allow-credentials']).not.toBe('true');
    // Observation (2026-10-22): the API answers "Access-Control-Allow-Origin: *" for every origin on every endpoint.
    // Not exploitable while auth is a bearer header (no cookies), but worth tightening to the portal origin(s).
    if (h['access-control-allow-origin'] === '*')
      test.info().annotations.push({ type: 'observation', description: 'ACAO is * for foreign origin (hardening: restrict to portal origin)' });
  });

  test('NT-SEC-14 authenticated notification responses are not publicly cacheable', async ({ browser, request }) => {
    const token = await tokenFor(browser, 'superAdmin');
    for (const p of ['/api/notifications', '/api/notifications/unread-count']) {
      const r = await request.get(`${API}${p}`, { headers: authHeaders(token) });
      expect(r.headers()['cache-control'] ?? '', p).not.toMatch(/public|max-age=[1-9]/i);
    }
  });

  test('NT-SEC-15 plain-HTTP API URL is refused or redirected to HTTPS (token never sent in clear)', async ({ request }) => {
    const r = await request.get(API.replace(/^https:/, 'http:') + '/api/notifications/unread-count', { maxRedirects: 0, failOnStatusCode: false }).catch(() => null);
    if (r === null) return; // connection refused is acceptable
    expect([301, 302, 307, 308, 400, 401, 403, 404]).toContain(r.status());
    if (r.status() >= 300 && r.status() < 400) expect(r.headers()['location'] ?? '').toMatch(/^https:/);
  });

  test('NT-SEC-12 per-user isolation: each role gets its own unread count and its own items', async ({ browser, request }) => {
    test.setTimeout(300_000); // up to five role logins
    const roles = (['superAdmin', 'engineer', 'affiliate', 'clientAdmin', 'external'] as RoleKey[]).filter(hasCreds);
    test.skip(roles.length < 2, 'need at least two role logins in .env');
    const ids = new Map<RoleKey, Set<unknown>>();
    for (const role of roles) {
      const token = await tokenFor(browser, role);
      const { status, body } = await getNotifications(request, token, '?pageSize=100');
      expect(status, role).toBe(200);
      ids.set(role, new Set(body!.items.map(i => i.notificationId ?? i.id)));
      expect((await getUnreadCount(request, token)).status, role).toBe(200);
    }
    const list = [...ids.entries()];
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        for (const id of list[i][1]) expect(list[j][1].has(id), `${list[i][0]} and ${list[j][0]} share notification ${String(id)}`).toBe(false);
  });

  test('NT-SEC-13 a role-A token cannot read a notification id that belongs to role B (404/403, never 200)', async ({ browser, request }) => {
    test.setTimeout(180_000);
    const a = await tokenFor(browser, 'superAdmin');
    const otherRole = (['engineer', 'affiliate', 'clientAdmin', 'external'] as RoleKey[]).find(hasCreds);
    test.skip(!otherRole, 'need a second role');
    const b = await tokenFor(browser, otherRole!);
    const bItems = (await getNotifications(request, b, '?pageSize=20')).body!.items;
    test.skip(bItems.length === 0, 'second role has no notifications yet — rerun once events exist');
    const r = await request.get(`${API}/api/notifications/${String(bItems[0].notificationId ?? bItems[0].id)}`, { headers: authHeaders(a) });
    expect([403, 404]).toContain(r.status());
  });
});

test.describe('NT-API endpoints not built yet (intended contract — enable when the dev delivers them)', () => {
  test.fixme('NT-API-20 mark one notification as read → unread-count decreases by 1, item.isRead=true', async () => {});
  test.fixme('NT-API-21 mark an already-read notification as read → idempotent 200, count unchanged', async () => {});
  test.fixme('NT-API-22 mark one as unread → unread-count increases by 1', async () => {});
  test.fixme('NT-API-23 mark all as read → count = 0 for the caller only (other users unchanged)', async () => {});
  test.fixme('NT-API-24 mark another user\'s notification as read → 403/404, target unchanged', async () => {});
  test.fixme('NT-API-25 GET preferences → {emailEnabled, inAppEnabled} (defaults true)', async () => {});
  test.fixme('NT-API-26 PUT preferences with non-boolean values → 400', async () => {});
  test.fixme('NT-API-27 PUT preferences for another user id → ignored/403', async () => {});
  test.fixme('NT-API-28 preferences persist across logout/login and across two sessions', async () => {});
  test.fixme('NT-API-29 in-app OFF: event still creates a list item + increments unread-count (silent)', async () => {});
});
