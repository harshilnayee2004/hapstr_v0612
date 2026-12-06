// CAD-accurate floor-plan vectorizer.
// Detects wall centerlines directly from the floor-plan image pixels and
// builds a wall graph (segments). It NEVER uses AI room detection to generate
// geometry — rooms are derived afterwards as informational labels only.
//
// Pipeline: rasterize → threshold walls → drop text/dim components →
// distance transform (for thickness) → skeletonize → trace centerline
// graph → simplify polylines (preserve corners/angles) → wall segments.

const MAX_DIM = 900;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load floor plan image'));
    img.src = url;
  });
}

function rasterize(img) {
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  const scale = MAX_DIM / Math.max(w, h);
  if (scale < 1) { w = Math.max(1, Math.round(w * scale)); h = Math.max(1, Math.round(h * scale)); }
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  return { w, h, data };
}

function toGray(data, n) {
  const g = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3];
    if (a < 128) { g[i] = 255; continue; }
    g[i] = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) | 0;
  }
  return g;
}

function otsu(g, n) {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) hist[g[i]]++;
  let total = n, sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let wB = 0, sumB = 0, maxVar = -1, thr = 160;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (wB === 0) continue;
    const wF = total - wB; if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > maxVar) { maxVar = v; thr = t; }
  }
  return Math.min(thr, 190); // never let light-gray reads become "walls"
}

function buildMask(g, n, thr) {
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = g[i] < thr ? 1 : 0;
  return mask;
}

// Drop small dark blobs (text, dimension marks, north arrows) — keep long wall strokes.
function dropSmallComponents(mask, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  const comps = [];
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (mask[i] === 1 && label[i] === -1) {
      const id = comps.length;
      const cells = [];
      stack.push(i); label[i] = id;
      while (stack.length) {
        const idx = stack.pop();
        cells.push(idx);
        const x = idx % w, y = (idx / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (mask[ni] === 1 && label[ni] === -1) { label[ni] = id; stack.push(ni); }
        }
      }
      comps.push(cells);
    }
  }
  const minArea = Math.max(30, ((w * h) * 0.0006) | 0);
  comps.forEach((cells) => { if (cells.length < minArea) cells.forEach((idx) => { mask[idx] = 0; }); });
  return mask;
}

// Multi-source BFS distance transform (chessboard) → wall half-thickness in px.
function distanceTransform(mask, w, h) {
  const dist = new Int32Array(w * h).fill(-1);
  const q = [];
  for (let i = 0; i < w * h; i++) if (mask[i] === 0) { dist[i] = 0; q.push(i); }
  let head = 0;
  while (head < q.length) {
    const idx = q[head++];
    const d = dist[idx];
    const x = idx % w, y = (idx / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (dist[ni] === -1) { dist[ni] = d + 1; q.push(ni); }
    }
  }
  return dist;
}

// Zhang-Suen thinning → 1px centerline skeleton.
function skeletonize(mask, w, h) {
  let changed = true, guard = 0;
  while (changed && guard++ < 2000) {
    changed = false;
    for (let sub = 0; sub < 2; sub++) {
      const toRemove = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask[i] !== 1) continue;
        const p2 = y - 1 >= 0 ? mask[(y - 1) * w + x] : 0;
        const p3 = (x + 1 < w && y - 1 >= 0) ? mask[(y - 1) * w + x + 1] : 0;
        const p4 = x + 1 < w ? mask[y * w + x + 1] : 0;
        const p5 = (x + 1 < w && y + 1 < h) ? mask[(y + 1) * w + x + 1] : 0;
        const p6 = y + 1 < h ? mask[(y + 1) * w + x] : 0;
        const p7 = (x - 1 >= 0 && y + 1 < h) ? mask[(y + 1) * w + x - 1] : 0;
        const p8 = x - 1 >= 0 ? mask[y * w + x - 1] : 0;
        const p9 = (x - 1 >= 0 && y - 1 >= 0) ? mask[(y - 1) * w + x - 1] : 0;
        const ns = [p2, p3, p4, p5, p6, p7, p8, p9];
        let count = 0; for (let k = 0; k < 8; k++) if (ns[k] === 1) count++;
        if (count < 2 || count > 6) continue;
        let trans = 0; for (let k = 0; k < 8; k++) if (ns[k] === 0 && ns[(k + 1) % 8] === 1) trans++;
        if (trans !== 1) continue;
        if (sub === 0) { if (p2 * p4 * p6 !== 0) continue; if (p4 * p6 * p8 !== 0) continue; }
        else { if (p2 * p4 * p8 !== 0) continue; if (p2 * p6 * p8 !== 0) continue; }
        toRemove.push(i);
      }
      toRemove.forEach((idx) => { mask[idx] = 0; changed = true; });
    }
  }
  return mask;
}

function countN(mask, w, h, x, y) {
  let c = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (mask[ny * w + nx] === 1) c++;
  }
  return c;
}

function nbrsOf(mask, w, h, x, y) {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (mask[ny * w + nx] === 1) out.push([nx, ny]);
  }
  return out;
}

// Trace the skeleton into graph edges (arrays of [x,y] pixels), then split
// each edge into straight wall segments at real corners (RDP). Preserves every
// segment — never merges walls, never averages corners.
function traceEdges(mask, w, h) {
  const visited = new Uint8Array(w * h);
  const nodes = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[y * w + x] !== 1) continue;
    const d = countN(mask, w, h, x, y);
    if (d !== 2) nodes.push([x, y]);
  }
  const edges = [];
  const edgeSet = new Set();
  const keyOf = (ax, ay, bx, by) => (ax < bx || (ax === bx && ay < by)) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;

  const walkFrom = (sx, sy) => {
    for (const [nx, ny] of nbrsOf(mask, w, h, sx, sy)) {
      if (visited[ny * w + nx]) continue;
      const path = [[sx, sy], [nx, ny]];
      visited[ny * w + nx] = 1;
      let px = sx, py = sy, cx = nx, cy = ny, guard = 0;
      while (guard++ < 200000) {
        const d = countN(mask, w, h, cx, cy);
        if (d !== 2) break; // reached a node → end edge (corner preserved)
        const opts = nbrsOf(mask, w, h, cx, cy).filter(([qx, qy]) => !(qx === px && qy === py));
        if (!opts.length) break;
        const [qx, qy] = opts[0];
        px = cx; py = cy; cx = qx; cy = qy;
        visited[cy * w + cx] = 1;
        path.push([cx, cy]);
      }
      const k = keyOf(path[0][0], path[0][1], path[path.length - 1][0], path[path.length - 1][1]);
      if (!edgeSet.has(k)) { edgeSet.add(k); edges.push(path); }
    }
  };
  nodes.forEach(([x, y]) => walkFrom(x, y));

  // pure cycles with no node
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[y * w + x] === 1 && visited[y * w + x] === 0) {
      const path = [[x, y]];
      const stx = x, sty = y;
      let px = -1, py = -1, cx = x, cy = y, guard = 0;
      visited[cy * w + cx] = 1;
      while (guard++ < 200000) {
        const opts = nbrsOf(mask, w, h, cx, cy).filter(([qx, qy]) => !(qx === px && qy === py));
        if (!opts.length) break;
        const next = opts.find(([qx, qy]) => visited[qy * w + qx] === 0) || opts[0];
        if (next[0] === stx && next[1] === sty) break;
        px = cx; py = cy; cx = next[0]; cy = next[1];
        visited[cy * w + cx] = 1;
        path.push([cx, cy]);
      }
      if (path.length > 1) edges.push(path);
    }
  }
  return edges;
}

function perpDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = ((px - ax) * dx + (py - ay) * dy) / len2;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function rdp(pts, eps) {
  if (pts.length < 3) return pts.slice();
  let maxD = -1, idx = -1;
  const a = pts[0], b = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1]);
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps) {
    const l = rdp(pts.slice(0, idx + 1), eps);
    const r = rdp(pts.slice(idx), eps);
    return l.slice(0, -1).concat(r);
  }
  return [a, b];
}

function dilate(mask, w, h, r) {
  let cur = mask.slice();
  for (let k = 0; k < r; k++) {
    const next = cur.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = 0;
      for (let dy = -1; dy <= 1 && !v; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (cur[ny * w + nx] === 1) { v = 1; break; }
      }
      next[y * w + x] = v;
    }
    cur = next;
  }
  return cur;
}

// Rooms = enclosed background regions (informational labels only).
function detectRooms(mask, w, h) {
  const closed = dilate(mask, w, h, 2);
  const visited = new Uint8Array(w * h);
  const comps = [];
  const touchesBorder = (cells) => cells.some((idx) => {
    const x = idx % w, y = (idx / w) | 0;
    return x === 0 || y === 0 || x === w - 1 || y === h - 1;
  });
  for (let i = 0; i < w * h; i++) {
    if (closed[i] === 1 || visited[i]) continue;
    const cells = [];
    const q = [i]; visited[i] = 1; let head = 0;
    while (head < q.length) {
      const idx = q[head++]; cells.push(idx);
      const x = idx % w, y = (idx / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (closed[ni] === 0 && !visited[ni]) { visited[ni] = 1; q.push(ni); }
      }
    }
    if (!touchesBorder(cells)) comps.push(cells);
  }
  const minArea = w * h * 0.004;
  return comps
    .filter((c) => c.length > minArea)
    .sort((a, b) => b.length - a.length)
    .map((cells, i) => {
      let sx = 0, sy = 0;
      cells.forEach((idx) => { sx += idx % w; sy += (idx / w) | 0; });
      return { name: `Room ${i + 1}`, cx: sx / cells.length / w, cy: sy / cells.length / h, w: 0, h: 0 };
    });
}

export async function vectorizeFloorPlan(url) {
  const img = await loadImage(url);
  // let the UI paint the "vectorizing" state first
  await new Promise((r) => setTimeout(r, 60));

  const { w, h, data } = rasterize(img);
  const n = w * h;
  const gray = toGray(data, n);
  const thr = otsu(gray, n);
  let mask = buildMask(gray, n, thr);
  dropSmallComponents(mask, w, h);

  const dt = distanceTransform(mask, w, h); // on thick walls, for thickness

  skeletonize(mask, w, h); // thins mask to 1px centerlines

  // median half-thickness in px (distance from skeleton to background)
  const halfs = [];
  for (let i = 0; i < n; i++) if (mask[i] === 1 && dt[i] > 0) halfs.push(dt[i]);
  halfs.sort((a, b) => a - b);
  const halfThickPx = halfs.length ? halfs[halfs.length >> 1] : 2;

  const edges = traceEdges(mask, w, h);
  const eps = 1.5; // px — small so angled/short walls are preserved
  const maxDim = Math.max(w, h);
  const mpp = 15 / maxDim; // target ~15 m on the longest side
  const thicknessM = Math.min(0.5, Math.max(0.1, (halfThickPx * 2) * mpp));

  const walls = [];
  edges.forEach((path) => {
    const poly = rdp(path, eps);
    for (let i = 0; i < poly.length - 1; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[i + 1];
      walls.push({
        x1: x1 / w, y1: y1 / h,
        x2: x2 / w, y2: y2 / h,
        thickness_m: thicknessM,
        height_m: 3,
      });
    }
  });

  const rooms = detectRooms(mask, w, h);

  return {
    plan_width_m: w * mpp,
    plan_height_m: h * mpp,
    walls,
    rooms,
  };
}