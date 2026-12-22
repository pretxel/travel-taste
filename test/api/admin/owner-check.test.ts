// @vitest-environment node
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { signOwnerJwt } from '@/lib/auth/owner';
import { signViewerJwt } from '@/lib/auth/viewer';
import { OWNER_COOKIE, VIEWER_COOKIE } from '@/lib/constants';
import * as codes from '@/app/api/admin/codes/route';
import * as code from '@/app/api/admin/codes/[id]/route';
import * as posts from '@/app/api/admin/posts/route';
import * as post from '@/app/api/admin/posts/[id]/route';
import * as logout from '@/app/api/admin/logout/route';

const { jar, supabaseServiceRole } = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  supabaseServiceRole: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}));
vi.mock('@/lib/supabase/server', () => ({ supabaseServiceRole }));

const req = (method: string) => new Request('http://localhost/api/admin', { method });
const ctx = { params: Promise.resolve({ id: 'some-id' }) };

const handlers: Array<[string, () => Promise<Response>]> = [
  ['GET /api/admin/codes', () => codes.GET()],
  ['POST /api/admin/codes', () => codes.POST(req('POST'))],
  ['DELETE /api/admin/codes/[id]', () => code.DELETE(req('DELETE'), ctx)],
  ['GET /api/admin/posts', () => posts.GET()],
  ['POST /api/admin/posts', () => posts.POST(req('POST'))],
  ['DELETE /api/admin/posts/[id]', () => post.DELETE(req('DELETE'), ctx)],
  ['POST /api/admin/logout', () => logout.POST()],
];

beforeAll(() => {
  process.env.OWNER_JWT_SECRET = 'b'.repeat(43);
  process.env.VIEWER_JWT_SECRET = 'a'.repeat(43);
});

beforeEach(() => {
  jar.clear();
  supabaseServiceRole.mockReset();
});

describe.each(handlers)('%s', (_name, call) => {
  async function expectDenied() {
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
    expect(supabaseServiceRole).not.toHaveBeenCalled();
  }

  it('rejects a request with no cookie', async () => {
    await expectDenied();
  });

  it('rejects a garbage owner cookie', async () => {
    jar.set(OWNER_COOKIE, 'garbage');
    await expectDenied();
  });

  it('rejects a viewer token', async () => {
    const token = await signViewerJwt({ viewer_code_id: 'x', label: 'v' });
    jar.set(VIEWER_COOKIE, token);
    jar.set(OWNER_COOKIE, token);
    await expectDenied();
  });

  it('lets the owner through', async () => {
    jar.set(OWNER_COOKIE, await signOwnerJwt());
    const result = { data: { storage_path: 'p' }, error: null };
    const query: Record<string, unknown> = {
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
      single: async () => result,
    };
    for (const m of ['select', 'order', 'eq', 'update', 'delete', 'insert']) query[m] = () => query;
    supabaseServiceRole.mockReturnValue({
      from: () => query,
      storage: { from: () => ({ remove: async () => result }) },
    });
    expect((await call()).status).not.toBe(401);
  });
});
