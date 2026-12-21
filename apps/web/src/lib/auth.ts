import { scryptSync, timingSafeEqual } from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export interface AuthTokenPayload {
  sub: string;
  phone: string;
  role: 'buyer' | 'admin';
  wallet_address: string | null;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'halaitrade-dev-only-ephemeral-secret';
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  return scryptSync(password, 'halaitrade-salt-v1', 32).toString('hex');
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const computed = hashPassword(password);
  if (computed.length !== storedHash.length) return false;
  return timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(storedHash, 'hex'));
}

export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({
    phone: payload.phone,
    role: payload.role,
    wallet_address: payload.wallet_address,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifyAuthToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      sub: String(payload.sub || ''),
      phone: String(payload.phone || ''),
      role: payload.role === 'admin' ? 'admin' : 'buyer',
      wallet_address: payload.wallet_address ? String(payload.wallet_address) : null,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth-token')?.value;
  if (!token) return null;
  return verifyAuthToken(token);
}
