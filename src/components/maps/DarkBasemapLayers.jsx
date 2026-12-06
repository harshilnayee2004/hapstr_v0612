import { TileLayer } from "react-leaflet";

/**
 * Dark raster basemap that does not need an API key.
 *
 * CARTO's public `basemaps.cartocdn.com` URLs now stamp every tile with
 * "API KEY REQUIRED" unless a `key` query param is present. This app never
 * stored a CARTO key, so those URLs cannot be fixed from `.env.local`.
 * Esri Canvas Dark Gray is the drop-in replacement (base + place labels).
 */
const BASE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const LABELS_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";

export const DARK_BASEMAP_MAX_ZOOM = 16;

export default function DarkBasemapLayers() {
  return (
    <>
      <TileLayer
        url={BASE_URL}
        maxZoom={DARK_BASEMAP_MAX_ZOOM}
        attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, DeLorme, NAVTEQ'
      />
      <TileLayer url={LABELS_URL} maxZoom={DARK_BASEMAP_MAX_ZOOM} />
    </>
  );
}
