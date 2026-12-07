import { Api, ApiResult } from '../support/api';

export const BASE = '/api/expert-categories';
export const RUN = Date.now().toString().slice(-7);
/** Every record this suite creates starts with this prefix so cleanup is by exact id only. */
export const PFX = 'QAEC';
/** Names are stored UPPERCASE since the Nov 2026 change (client point 9), so build them uppercase. */
export const nm = (s: string) => `${PFX} ${RUN} ${s}`.toUpperCase();

export interface Cat { id: number; name: string; usageCount: number; subCategories: Cat[] }

export const flatten = (cats: Cat[]): Cat[] => cats.flatMap(c => [c, ...flatten(c.subCategories ?? [])]);

export async function list(api: Api): Promise<Cat[]> {
  const r = await api.get(BASE);
  if (!r.ok) throw new Error(`GET ${BASE} -> ${r.status}`);
  return r.body as Cat[];
}

/** Tracks ids this run created and removes them (newest first, so children go before parents) by exact id. */
export class Tracker {
  private ids: number[] = [];
  add(id: number | undefined | null) { if (id) this.ids.push(id); }
  async create(api: Api, name: string, parentCategoryId: number | null = null, why = 'QA create'): Promise<ApiResult & { id?: number }> {
    const r = await api.write('POST', BASE, { name, parentCategoryId }, why);
    const id = r.ok ? r.body?.id : undefined;
    this.add(id);
    return Object.assign(r, { id });
  }
  async cleanup(api: Api) {
    for (const id of [...this.ids].reverse()) {
      await api.write('DELETE', `${BASE}/${id}`, undefined, `cleanup QAEC record ${id} created by this run`).catch(() => {});
    }
    this.ids = [];
  }
}

export const pct = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};
export const verdict = (name: string, fails: number) =>
  console.log(`VERDICT ${name}: ${fails === 0 ? 'ALL PASS' : fails + ' FAILED'}`);
