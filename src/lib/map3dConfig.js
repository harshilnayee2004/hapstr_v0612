import { googleMapsApiKey } from '@/lib/addressLookup';
import { resolveCesiumIonAccessToken } from '@/lib/cesiumIonAccess';
import { can3DMapLoad } from '@/lib/mapAvailability';

/** True when this build has a Google Maps key or a Cesium token, so the 3D viewer can start. */
export const MAP_3D_CONFIGURED = can3DMapLoad({
  googleKey: googleMapsApiKey(),
  ionToken: resolveCesiumIonAccessToken(),
});
