/** Extract entity record from SDK invoke body or entity automation payload. */
export function pickAutomationRecord(body: Record<string, unknown>) {
  const payload = body.payload as Record<string, unknown> | undefined;
  const data = payload?.data ?? body.data ?? body.record ?? body;
  if (data && typeof data === 'object' && data !== null && 'id' in data) {
    return data as Record<string, unknown>;
  }
  return null;
}

export function normalizeEmail(email: unknown) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}
