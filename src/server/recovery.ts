import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { getServerEnv } from '@/lib/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const recoveryCookie = 'sitecare-recovery';
export const recoveryLifetime = 600;

export function recoveryProof(token: string, key: string, expires: number) {
  if (!token || !key) throw new Error('Recovery unavailable');
  const mac = createHmac('sha256', key)
    .update('sitecare-recovery-v1:' + expires + ':' + token)
    .digest('hex');
  return expires + '.' + mac;
}

export function verifyProof(value: string, token: string, key: string, now: number) {
  if (!key || !token || !/^\d{13}\.[0-9a-f]{64}$/.test(value)) return false;
  const expires = Number(value.split('.')[0]);
  if (
    !Number.isSafeInteger(expires) ||
    expires < 1000000000000 ||
    expires <= now ||
    expires > now + recoveryLifetime * 1000
  )
    return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(recoveryProof(token, key, expires)));
}

export async function recoverySession() {
  const proof = (await cookies()).get(recoveryCookie)?.value;
  if (!proof) return null;
  const db = await createServerSupabaseClient();
  const {
    data: { session },
  } = await db.auth.getSession();
  if (
    !session ||
    !verifyProof(proof, session.access_token, getServerEnv().supabaseServiceRoleKey, Date.now())
  )
    return null;
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  return user && !error ? db : null;
}
