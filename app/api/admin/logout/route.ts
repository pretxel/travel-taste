import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/auth/require-owner';
import { OWNER_COOKIE } from '@/lib/constants';
import { expiredCookieOptions } from '@/lib/auth/cookies';

export async function POST() {
  const denied = await requireOwner();
  if (denied) return denied;

  const res = NextResponse.json({ ok: true });
  res.cookies.set(OWNER_COOKIE, '', expiredCookieOptions());
  return res;
}
