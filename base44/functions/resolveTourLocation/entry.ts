import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { latitude, longitude } = body;
    if (typeof latitude !== 'number' || typeof longitude !== 'number' || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      return Response.json({ error: 'Valid coordinates are required.' }, { status: 400 });
    }
    const user = await base44.auth.me().catch(e => [401, 403].includes(e.status) ? null : Promise.reject(e));
    if (!user) {
      // Guests must hold an existing open-house invitation, not an unrestricted public lookup.
      const token = typeof body.open_house_token === 'string' ? body.open_house_token.trim() : '';
      if (!token) return Response.json({ error: 'An open-house invitation is required.' }, { status: 401 });
      const houses = await base44.asServiceRole.entities.OpenHouse.filter({ share_token: token, status: 'active' }, '-created_date', 1);
      if (!houses.length) return Response.json({ error: 'This open-house invitation is unavailable.' }, { status: 403 });
    }
    const result = await base44.asServiceRole.connectors.callApi('google_maps', {
      method: 'GET', host: 'geocode', path: '/v4/geocode/location',
      query: { 'location.latitude': latitude, 'location.longitude': longitude },
    });
    if (!result.success) return Response.json({ error: 'Google Maps could not find the address. Please enter it manually.' }, { status: 502 });
    const address = result.data?.results?.[0]?.formattedAddress;
    if (!address) return Response.json({ error: 'No nearby address was found. Please enter it manually.' }, { status: 404 });
    return Response.json({ address });
  } catch (error) {
    return Response.json({ error: error.message || 'Unable to find your address.' }, { status: 500 });
  }
}