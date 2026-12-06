import { useEffect } from 'react';

// Toggles physically-accurate sun shadows (Cesium's built-in ephemeris-based sun position,
// driven by the viewer clock EnvironmentControls sets) and renders a ground arrow pointing
// toward the sun's real azimuth/altitude for the property's exact lat/lng.
export function useSunlightAnalysis(viewerRef, showcase, active) {
  useEffect(() => {
    const viewer = viewerRef?.current || viewerRef;
    if (!viewer || typeof viewer.isDestroyed !== 'function' || viewer.isDestroyed()) return;

    let cancelled = false;
    let tickListener = null;

    const findModel = (C) => {
      const primitives = viewer.scene.primitives;
      for (let i = 0; i < primitives.length; i++) {
        const p = primitives.get(i);
        if (p instanceof C.Model && p.id === 'property-model') return p;
      }
      return null;
    };

    const removeIndicator = () => {
      viewer.entities.removeById('sunlight-direction-arrow');
      viewer.entities.removeById('sunlight-label');
    };

    const updateIndicator = (C) => {
      if (!showcase?.lat || !showcase?.lng || viewer.isDestroyed()) return;
      const time = viewer.clock.currentTime;
      const sunEcef = C.Simon1994PlanetaryPositions.computeSunPositionInEarthFixedFrame(time, new C.Cartesian3());
      const propPos = C.Cartesian3.fromDegrees(showcase.lng, showcase.lat, (showcase.elevation_offset || 0) + 10);
      const enuMatrix = C.Transforms.eastNorthUpToFixedFrame(propPos);
      const invMatrix = C.Matrix4.inverseTransformation(enuMatrix, new C.Matrix4());
      const sunFromProp = C.Cartesian3.subtract(sunEcef, propPos, new C.Cartesian3());
      C.Cartesian3.normalize(sunFromProp, sunFromProp);
      const localDir = C.Matrix4.multiplyByPointAsVector(invMatrix, sunFromProp, new C.Cartesian3());
      const azimuth = Math.atan2(localDir.x, localDir.y);
      const altitude = Math.atan2(localDir.z, Math.sqrt(localDir.x * localDir.x + localDir.y * localDir.y));
      const altitudeDeg = C.Math.toDegrees(altitude);

      if (altitudeDeg <= 0) { removeIndicator(); return; }

      const dist = 30;
      const offsetLocal = new C.Cartesian3(
        Math.sin(azimuth) * dist,
        Math.cos(azimuth) * dist,
        Math.max(0, Math.tan(altitude) * dist * 0.3)
      );
      const arrowEnd = C.Matrix4.multiplyByPoint(enuMatrix, offsetLocal, new C.Cartesian3());

      let arrow = viewer.entities.getById('sunlight-direction-arrow');
      if (!arrow) {
        viewer.entities.add({
          id: 'sunlight-direction-arrow',
          polyline: {
            positions: [propPos, arrowEnd],
            width: 5,
            material: new C.PolylineArrowMaterialProperty(C.Color.fromCssColorString('#FFD447')),
          },
        });
      } else {
        arrow.polyline.positions = [propPos, arrowEnd];
      }

      const labelText = `\u2600 Sun \u00b7 ${Math.round(altitudeDeg)}\u00b0 elevation`;
      let label = viewer.entities.getById('sunlight-label');
      if (!label) {
        viewer.entities.add({
          id: 'sunlight-label',
          position: arrowEnd,
          label: {
            text: labelText,
            font: '600 13px sans-serif',
            fillColor: C.Color.fromCssColorString('#FFD447'),
            outlineColor: C.Color.BLACK,
            outlineWidth: 3,
            style: C.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new C.Cartesian2(0, -12),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        });
      } else {
        label.position = arrowEnd;
        label.label.text = labelText;
      }
    };

    const setup = async () => {
      const C = await import('cesium');
      if (cancelled || viewer.isDestroyed()) return;

      if (active) {
        viewer.shadows = true;
        viewer.shadowMap.softShadows = true;
        // Higher-resolution, tighter shadow map + darker occluded areas so sunlight
        // shafts entering through doors/windows read clearly against interior shadow.
        viewer.shadowMap.size = 4096;
        viewer.shadowMap.maximumDistance = 300;
        viewer.shadowMap.darkness = 0.3;

        // Ambient occlusion adds contact shadows around interior geometry (wall/floor
        // junctions, window frames) so the shape of light entering the unit is legible.
        const ao = viewer.scene.postProcessStages.ambientOcclusion;
        if (ao) {
          ao.enabled = true;
          ao.uniforms.intensity = 2.0;
          ao.uniforms.length = 0.3;
        }

        const model = findModel(C);
        if (model) model.shadows = C.ShadowMode.CAST_AND_RECEIVE;

        updateIndicator(C);
        tickListener = () => updateIndicator(C);
        viewer.clock.onTick.addEventListener(tickListener);
      } else {
        viewer.shadows = false;
        const ao = viewer.scene.postProcessStages.ambientOcclusion;
        if (ao) ao.enabled = false;
        const model = findModel(C);
        if (model) model.shadows = C.ShadowMode.DISABLED;
        removeIndicator();
      }
    };

    setup();

    return () => {
      cancelled = true;
      const stillValid = viewer && typeof viewer.isDestroyed === 'function' && !viewer.isDestroyed();
      if (tickListener && stillValid) {
        viewer.clock.onTick.removeEventListener(tickListener);
      }
      if (stillValid) {
        removeIndicator();
      }
    };
  }, [active, viewerRef, showcase?.lat, showcase?.lng, showcase?.elevation_offset]);
}