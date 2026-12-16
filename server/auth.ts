import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

const SESSION_SECRET: Buffer = (() => {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return crypto.randomBytes(32);
})();

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const revokedTokens = new Map<string, number>();

export async function hashSecretScrypt(
  secret: string,
  saltHex?: string
): Promise<{ hash: string; salt: string }> {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(secret, salt, 64)) as Buffer;
  return { hash: derived.toString('hex'), salt };
}

export async function verifySecretScrypt(
  secret: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  if (!secret || !saltHex || !expectedHashHex) return false;
  try {
    const derived = (await scryptAsync(secret, saltHex, 64)) as Buffer;
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function generateNumericCode(): string {
  const num = crypto.randomInt(100000, 1000000);
  return String(num);
}

export interface SessionPayload {
  uid: string;
  jti: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signSegment(data: string): string {
  return base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SECRET).update(data).digest()
  );
}

export function createSessionToken(userId: string): string {
  const now = Date.now();
  const payload: SessionPayload = {
    uid: userId,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signSegment(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  const expectedSig = signSegment(encodedPayload);
  if (!timingSafeEqualString(signature, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number' || typeof parsed.jti !== 'string') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    if (revokedTokens.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): void {
  const payload = verifySessionToken(token);
  if (!payload) return;
  revokedTokens.set(payload.jti, payload.exp);
  // Prune expired revocations lazily
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(jti);
    }
  }
}
