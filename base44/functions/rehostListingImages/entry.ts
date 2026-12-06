import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/** Zillow serves multiple sizes — if a large crop 403s, try smaller ones. */
function candidateUrls(url: string): string[] {
  const out = [url];
  const ft = url.match(/(-cc_ft_)(\d+)/i);
  if (ft) {
    for (const size of [1536, 1024, 768, 576, 384]) {
      const next = url.replace(ft[0], `${ft[1]}${size}`);
      if (!out.includes(next)) out.push(next);
    }
  }
  const uncropped = url.match(/(-uncropped_scaled_within_)(\d+)_(\d+)/i);
  if (uncropped) {
    for (const [w, h] of [[1536, 1152], [1024, 768], [768, 576], [576, 432]] as const) {
      const next = url.replace(uncropped[0], `${uncropped[1]}${w}_${h}`);
      if (!out.includes(next)) out.push(next);
    }
  }
  // Strip query/size params some CDNs use for signed crops.
  try {
    const u = new URL(url);
    if (u.search) {
      u.search = '';
      if (!out.includes(u.toString())) out.push(u.toString());
    }
  } catch { /* ignore */ }
  return out;
}

function refererFor(url: string): string {
  if (/zillow/i.test(url)) return 'https://www.zillow.com/';
  if (/rdcpix|realtor\.com/i.test(url)) return 'https://www.realtor.com/';
  if (/redfin/i.test(url)) return 'https://www.redfin.com/';
  return 'https://www.google.com/';
}

function proxyCandidates(url: string): string[] {
  const bare = url.replace(/^https?:\/\//i, '');
  return [
    `https://images.weserv.nl/?url=${encodeURIComponent(bare)}&output=jpg&n=-1`,
    `https://wsrv.nl/?url=${encodeURIComponent(bare)}&output=jpg&n=-1`,
    `https://images.weserv.nl/?url=${encodeURIComponent(bare)}&w=1280&output=jpg`,
  ];
}

async function fetchOnce(url: string): Promise<{ buffer: ArrayBuffer; contentType: string }> {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: refererFor(url),
    },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Fetch failed with status ${res.status}`);
  const contentType = res.headers.get('content-type') || 'image/jpeg';
  if (!/^image\//i.test(contentType) && !/octet-stream/i.test(contentType)) {
    throw new Error(`Unexpected content-type ${contentType}`);
  }
  const buffer = await res.arrayBuffer();
  if (!buffer || buffer.byteLength < 500) throw new Error('Image payload too small');
  return { buffer, contentType };
}

/** Direct CDN → size variants → image proxies (hotlink / webp / redirects). */
async function fetchImageBuffer(url: string): Promise<{ buffer: ArrayBuffer; contentType: string }> {
  let lastError: unknown = null;
  for (const candidate of candidateUrls(url)) {
    try {
      return await fetchOnce(candidate);
    } catch (err) {
      lastError = err;
    }
    for (const proxied of proxyCandidates(candidate)) {
      try {
        return await fetchOnce(proxied);
      } catch (err) {
        lastError = err;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError || 'fetch failed'));
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Guests publish listings without login; rehost via service role UploadFile.
    const integrations = base44.asServiceRole.integrations;

    const { urls } = await req.json();
    if (!Array.isArray(urls) || urls.length === 0) {
      return Response.json({ error: 'Missing urls array' }, { status: 400 });
    }

    const uniqueUrls = [...new Set(
      urls.filter((u) => {
        if (typeof u !== 'string' || !u.startsWith('http')) return false;
        // Never rehost Zillow agent headshots (-h_*) or stock placeholders.
        if (/photos\.zillowstatic\.com\/fp\/[^"'\\\s]*-h_[a-z0-9]+/i.test(u)) return false;
        if (/unsplash\.com|picsum\.photos|placeholder\.com|placehold\.it/i.test(u)) return false;
        if (/listing\s*agent|premier\s*agent|\/agents?\/|\/profiles?\//i.test(u)) return false;
        return true;
      }),
    )].slice(0, 25);
    console.log(`[rehostListingImages] received ${uniqueUrls.length} urls`);

    const results = await Promise.all(uniqueUrls.map(async (url) => {
      let lastError = 'unknown';
      try {
        const { buffer, contentType } = await fetchImageBuffer(url);
        const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
        const fileName = `listing-photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        // Uint8Array is more reliable than raw ArrayBuffer for File in Deno.
        const bytes = new Uint8Array(buffer);
        const file = new File([bytes], fileName, { type: contentType.startsWith('image/') ? contentType : `image/${ext}` });
        const uploaded = await integrations.Core.UploadFile({ file });
        const file_url = uploaded?.file_url || uploaded?.url || null;
        if (!file_url) throw new Error('UploadFile returned no file_url');
        console.log(`[rehostListingImages] ok ${url.slice(0, 80)} → ${String(file_url).slice(0, 80)}`);
        return { original: url, url: file_url };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
      console.error(`[rehostListingImages] failed ${url}: ${lastError}`);
      return { original: url, url: null, error: lastError };
    }));

    const failed = results.filter((r) => !r.url).length;
    if (failed > 0) {
      console.error(`[rehostListingImages] ${failed}/${results.length} images failed to rehost`);
    }

    return Response.json({ results });
  } catch (error) {
    console.error('[rehostListingImages]', error instanceof Error ? error.message : error);
    return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
});
