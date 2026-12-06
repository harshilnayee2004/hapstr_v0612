import { base44 } from '@/api/base44Client';

function getModelTypeFromFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (['glb', 'gltf', 'obj', 'fbx', 'spz', 'dwg', 'dxf', 'rvt', 'skp', '3ds', 'max', 'zip'].includes(ext)) return ext;
  return 'glb';
}

export function isTemporaryModelUrl(url) {
  if (!url || typeof url !== 'string') return true;
  const normalized = url.trim().toLowerCase();
  return normalized.startsWith('blob:') || normalized.startsWith('data:');
}

export function isHostedModelUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (isTemporaryModelUrl(url)) return false;
  return /^https?:\/\//i.test(url.trim());
}

/**
 * Upload a 3D model (or ZIP with textures) to permanent public storage.
 * Never returns blob: URLs — callers must persist only the returned file_url.
 *
 * When the original file is a ZIP, persist the ZIP (not just the extracted mesh)
 * so textures / sidecars remain available via useZipModel at view time.
 */
export async function uploadModelFileToHost(modelFile, zipModelEntry = null) {
  if (!modelFile) {
    throw new Error('No model file to upload');
  }

  let uploadFile = modelFile;
  let modelType = zipModelEntry?.ext || getModelTypeFromFile(modelFile);

  if (modelFile.name.toLowerCase().endsWith('.zip')) {
    // Keep the full archive — preview still uses zipModelEntry locally.
    uploadFile = modelFile;
    modelType = 'zip';
  } else if (zipModelEntry?.blobUrl) {
    const blob = await fetch(zipModelEntry.blobUrl).then((r) => r.blob());
    const fileName = zipModelEntry.name.split('/').pop() || `model.${zipModelEntry.ext}`;
    uploadFile = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
    modelType = zipModelEntry.ext;
  }

  const { file_url } = await base44.integrations.Core.UploadFile({ file: uploadFile });
  if (!isHostedModelUrl(file_url)) {
    throw new Error('Model upload did not return a permanent URL');
  }

  return { file_url, model_type: modelType };
}

export function resolvePersistedModelUrl(existingUrl, existingType) {
  if (isHostedModelUrl(existingUrl)) {
    return { model_url: existingUrl, model_type: existingType || null };
  }
  return { model_url: null, model_type: null };
}