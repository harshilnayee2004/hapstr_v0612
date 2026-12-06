export function geoFromRequest(req: Request) {
  const cfCountry = req.headers.get('cf-ipcountry') || req.headers.get('CF-IPCountry');
  if (cfCountry && cfCountry !== 'XX' && cfCountry.length === 2) {
    return { country: cfCountry.toUpperCase(), state: '', city: '' };
  }
  return null;
}

export function pickGeo(
  headerGeo: { country: string; state: string; city: string } | null,
  body: Record<string, unknown>,
) {
  return {
    country: headerGeo?.country || String(body.country || '') || undefined,
    state: headerGeo?.state || String(body.state || '') || undefined,
    city: headerGeo?.city || String(body.city || '') || undefined,
  };
}
