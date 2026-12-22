import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyOwnerJwt } from '@/lib/auth/owner';
import { OWNER_COOKIE } from '@/lib/constants';

/**
 * Owner check for route handlers, independent of `proxy.ts`.
 * Returns the 401 response to send, or null when the caller is the owner.
 */
export async function requireOwner(): Promise<NextResponse | null> {
  const token = (await cookies()).get(OWNER_COOKIE)?.value;
  if (token) {
    try {
      await verifyOwnerJwt(token);
      return null;
    } catch {
      /* fall through */
    }
  }
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
