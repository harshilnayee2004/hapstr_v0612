import { useState, useEffect } from 'react';
import { unzip } from 'fflate';

function buildZipBlobUrls(files) {
  const blobMap = {};
  for (const [name, data] of Object.entries(files)) {
    if (data.length === 0 && name.endsWith('/')) continue;
    const ext = name.split('.').pop().toLowerCase();
    const mimeMap = {
      glb: 'model/gltf-binary', gltf: 'model/gltf+json',
      obj: 'text/plain', mtl: 'text/plain', fbx: 'application/octet-stream',
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
      webp: 'image/webp', bmp: 'image/bmp', tga: 'image/x-tga',
    };
    const mime = mimeMap[ext] || 'application/octet-stream';
    const blob = new Blob([data], { type: mime });
    const baseName = name.split('/').pop();
    const blobUrl = URL.createObjectURL(blob);
    blobMap[baseName] = blobUrl;
    blobMap[name] = blobUrl;
  }
  return blobMap;
}

function findModelFile(files) {
  const modelExts = ['glb', 'gltf', 'obj', 'fbx', 'spz'];
  for (const ext of modelExts) {
    const found = Object.keys(files).find(n => n.toLowerCase().endsWith(`.${ext}`) && !n.startsWith('__MACOSX'));
    if (found) return { name: found, ext };
  }
  return null;
}

/**
 * Given a model URL and model_type from the database:
 * - If it's a ZIP (detected by URL or hint), fetches + extracts it and returns { modelUrl, modelType, zipBlobUrls, loading, error }
 * - Otherwise returns the original URL/type as-is
 */
export default function useZipModel(storedUrl, storedType) {
  const [state, setState] = useState({
    modelUrl: storedUrl,
    modelType: storedType,
    zipBlobUrls: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!storedUrl) {
      setState({ modelUrl: null, modelType: storedType, zipBlobUrls: null, loading: false, error: null });
      return;
    }

    const isZip = storedUrl.toLowerCase().includes('.zip') ||
      storedUrl.toLowerCase().includes('%2Fzip') ||
      storedType === 'zip';

    if (!isZip) {
      setState({ modelUrl: storedUrl, modelType: storedType, zipBlobUrls: null, loading: false, error: null });
      return;
    }

    setState(s => ({ ...s, loading: true, error: null }));

    let cancelled = false;
    const blobUrls = [];

    fetch(storedUrl)
      .then(r => r.arrayBuffer())
      .then(buf => new Promise((resolve, reject) => {
        unzip(new Uint8Array(buf), (err, files) => {
          if (err) return reject(err);
          resolve(files);
        });
      }))
      .then(files => {
        if (cancelled) return;
        const blobMap = buildZipBlobUrls(files);
        Object.values(blobMap).forEach(u => blobUrls.push(u));
        const modelEntry = findModelFile(files);
        if (!modelEntry) throw new Error('No supported 3D model found in ZIP');
        const resolvedUrl = blobMap[modelEntry.name] || blobMap[modelEntry.name.split('/').pop()];
        setState({ modelUrl: resolvedUrl, modelType: modelEntry.ext, zipBlobUrls: blobMap, loading: false, error: null });
      })
      .catch(err => {
        if (cancelled) return;
        setState(s => ({ ...s, loading: false, error: err.message }));
      });

    return () => {
      cancelled = true;
      // Revoke blob URLs when no longer needed
      blobUrls.forEach(u => URL.revokeObjectURL(u));
    };
  }, [storedUrl, storedType]);

  return state;
}