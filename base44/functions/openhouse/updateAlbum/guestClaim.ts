/** Shared guest-claim helpers (copied into each function folder for bundling). */

const CLAIM_TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidClaimToken(token: unknown): token is string {
  return typeof token === 'string' && CLAIM_TOKEN_RE.test(token.trim());
}

export async function hashClaimToken(token: string): Promise<string> {
  const data = new TextEncoder().encode(token.trim());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
