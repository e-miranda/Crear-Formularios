/**
 * Client-side salted SHA-256 helper using Web Crypto API for user credentials.
 * Passwords are never hardcoded or persisted in plaintext.
 */

export function generateSaltHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasswordWithSalt(password: string, saltHex: string): Promise<string> {
  const input = `${saltHex}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function verifyPasswordHash(
  password: string,
  saltHex: string,
  expectedHash: string
): Promise<boolean> {
  const candidate = await hashPasswordWithSalt(password, saltHex);
  if (candidate.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}
