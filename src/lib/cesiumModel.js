export function resolveShowcaseModelType(showcase) {
  const stored = (showcase?.model_type || '').toLowerCase();
  if (stored && stored !== 'zip') return stored;

  const url = (showcase?.model_url || '').toLowerCase();
  if (url.includes('.glb')) return 'glb';
  if (url.includes('.gltf')) return 'gltf';
  if (url.includes('.obj')) return 'obj';
  if (url.includes('.fbx')) return 'fbx';
  if (url.includes('.zip') || url.includes('%2fzip')) return 'zip';
  return stored || '';
}

export function isZipModelUrl(url = '') {
  const normalized = url.toLowerCase();
  return normalized.includes('.zip') || normalized.includes('%2fzip');
}

export async function resolveModelUriForMap(showcase) {
  if (!showcase?.model_url) return null;

  let modelUri = showcase.model_url;
  if (modelUri.startsWith('/') && typeof window !== 'undefined') {
    modelUri = new URL(modelUri, window.location.origin).href;
  }
  let resolvedType = resolveShowcaseModelType(showcase);
  const zipLike = resolvedType === 'zip' || isZipModelUrl(showcase.model_url);

  if (zipLike) {
    const { unzip } = await import('fflate');
    const buf = await fetch(showcase.model_url).then((r) => {
      if (!r.ok) throw new Error(`Failed to fetch model (${r.status})`);
      return r.arrayBuffer();
    });
    const files = await new Promise((resolve, reject) => {
      unzip(new Uint8Array(buf), (err, result) => (err ? reject(err) : resolve(result)));
    });

    const modelExts = ['glb', 'gltf', 'obj', 'fbx'];
    let entry = null;
    for (const ext of modelExts) {
      const name = Object.keys(files).find(
        (n) => n.toLowerCase().endsWith(`.${ext}`) && !n.startsWith('__MACOSX'),
      );
      if (name) {
        entry = { name, ext };
        break;
      }
    }

    if (!entry) throw new Error('No supported 3D model found in ZIP archive');

    const mimeMap = {
      glb: 'model/gltf-binary',
      gltf: 'model/gltf+json',
      obj: 'text/plain',
      fbx: 'application/octet-stream',
    };
    const blob = new Blob([files[entry.name]], {
      type: mimeMap[entry.ext] || 'application/octet-stream',
    });
    modelUri = URL.createObjectURL(blob);
    resolvedType = entry.ext;
  }

  return { modelUri, resolvedType, revoke: zipLike ? () => URL.revokeObjectURL(modelUri) : null };
}
