// Texterkennung im Browser: findet Textzeilen (PP-OCR det) und liest sie (PP-OCR rec). Alles läuft auf dem Gerät.
'use strict';
importScripts('ort.wasm.min.js');
const OPT = Object.assign({ det: 'det.onnx', rec: 'rec.onnx', zeichen: 'zeichen.json', kante: 1600, schwelle: 0.2, kasten: 0.45, weiten: 1.4, stand: 1, summe: 28.9e6 }, JSON.parse(new URL(self.location.href).searchParams.get('o') || '{}'));
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
ort.env.wasm.wasmPaths = new URL('./', self.location.href).href;
let bereit = null;
const laden = () => bereit || (bereit = (async () => {
  const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  // Die großen Dateien bleiben gespeichert, damit sie nur einmal geladen werden
  let da = 0; const lager = await caches.open('justwork-ocr-' + OPT.stand).catch(() => null);
  const hole = async n => {
    const alt = lager && await lager.match(n); if (alt) return alt;
    const r = await fetch(n, { cache: 'no-cache' }); if (!r.ok) throw new Error('Datei fehlt: ' + n);
    const l = r.body.getReader(), t = []; for (;;) { const { done, value } = await l.read(); if (done) break; t.push(value); da += value.length; self.postMessage({ lade: da / OPT.summe }); }
    const x = new Blob(t); if (lager) await lager.put(n, new Response(x)).catch(() => {}); return new Response(x);
  };
  const [d, r, z, w] = await Promise.all([hole(OPT.det).then(x => x.arrayBuffer()), hole(OPT.rec).then(x => x.arrayBuffer()), hole(OPT.zeichen).then(x => x.json()), hole('ort-wasm-simd-threaded.wasm').then(x => x.arrayBuffer())]);
  ort.env.wasm.wasmBinary = w;
  return { det: await ort.InferenceSession.create(d, o), rec: await ort.InferenceSession.create(r, o), z: [''].concat(z, ' ') };
})().catch(e => { bereit = null; throw e; }));

// Verkleinern mit Flächenmittel, damit dünne Schrift nicht verschwindet
function kleiner(p, W, H, w, h) {
  const o = new Float32Array(w * h * 3), fx = W / w, fy = H / h, nx = Math.max(1, Math.round(fx)), ny = Math.max(1, Math.round(fy));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const X = Math.min(W - 1.001, Math.max(0, (x + (i + 0.5) / nx) * fx - 0.5)), Y = Math.min(H - 1.001, Math.max(0, (y + (j + 0.5) / ny) * fy - 0.5));
      const u = X | 0, v = Y | 0, a = X - u, c = Y - v, k = (v * W + u) * 4, n = k + W * 4, q = (1 - a) * (1 - c), s = a * (1 - c), t = (1 - a) * c, m = a * c;
      r += p[k] * q + p[k + 4] * s + p[n] * t + p[n + 4] * m; g += p[k + 1] * q + p[k + 5] * s + p[n + 1] * t + p[n + 5] * m; b += p[k + 2] * q + p[k + 6] * s + p[n + 2] * t + p[n + 6] * m;
    }
    const z = (y * w + x) * 3, q = nx * ny; o[z] = r / q; o[z + 1] = g / q; o[z + 2] = b / q;
  }
  return o;
}

// Kleinstes gedrehtes Rechteck um eine Punktwolke
function rechteck(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), halb = l => { const h = []; for (const p of l) { while (h.length > 1 && kr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const h = halb(P).concat(halb([...P].reverse())); let b = null;
  if (h.length < 3) return null;
  for (let i = 0; i < h.length; i++) {
    const p = h[i], q = h[(i + 1) % h.length]; let w = Math.atan2(q[1] - p[1], q[0] - p[0]); w -= Math.round(w / (Math.PI / 2)) * Math.PI / 2;
    const c = Math.cos(w), s = Math.sin(w); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of h) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const f = (x1 - x0 + 1) * (y1 - y0 + 1); if (!b || f < b.f) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; b = { f, w, cx: u * c - v * s, cy: u * s + v * c, b: x1 - x0 + 1, h: y1 - y0 + 1 }; }
  }
  return b;
}

async function finde(M, p, W, H) {
  const f = Math.min(1, OPT.kante / Math.max(W, H)), w = Math.max(32, Math.round(W * f / 32) * 32), h = Math.max(32, Math.round(H * f / 32) * 32);
  const b = kleiner(p, W, H, w, h), t = new Float32Array(3 * w * h), n = w * h, m = [0.485, 0.456, 0.406], s = [0.229, 0.224, 0.225];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) t[c * n + i] = (b[i * 3 + 2 - c] / 255 - m[c]) / s[c];
  const e = await M.det.run({ [M.det.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, h, w]) }), q = e[M.det.outputNames[0]].data, da = new Uint8Array(n), st = [], K = [], sx = W / w, sy = H / h;
  for (let i = 0; i < n; i++) {
    if (da[i] || q[i] < OPT.schwelle) continue;
    let sum = 0, z = 0; const rand = []; st.push(i); da[i] = 1;
    while (st.length) {
      const k = st.pop(), x = k % w, y = (k - x) / w; sum += q[k]; z++; let r = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) { r = true; continue; } const l = Y * w + X; if (q[l] < OPT.schwelle) r = true; else if (!da[l]) { da[l] = 1; st.push(l); } }
      if (r) rand.push([x * sx, y * sy]);
    }
    if (z < 8 || sum / z < OPT.kasten) continue;
    const r = rechteck(rand); if (!r || Math.min(r.b, r.h) < 3) continue;
    const d = r.b * r.h * OPT.weiten / (2 * (r.b + r.h)); r.kern = r.h; r.b += 2 * d; r.h += 2 * d; r.rand = d; K.push(r);
  }
  return K;
}

async function lese(M, p, W, H, k) {
  const h = 48, f = h / k.h, b = Math.max(16, Math.round(k.b * f)), w = Math.max(64, Math.ceil(b / 8) * 8), t = new Float32Array(3 * h * w), n = h * w, c = Math.cos(k.w), s = Math.sin(k.w), ss = Math.max(1, Math.round(1 / f));
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
    let R = 0, G = 0, B = 0;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
      const u = (x + (i + 0.5) / ss) / f - k.b / 2, v = (y + (j + 0.5) / ss) / f - k.h / 2, X = Math.min(W - 1.001, Math.max(0, k.cx + u * c - v * s)), Y = Math.min(H - 1.001, Math.max(0, k.cy + u * s + v * c));
      const g = X | 0, l = Y | 0, a = X - g, e = Y - l, o = (l * W + g) * 4, q = o + W * 4, A = (1 - a) * (1 - e), C = a * (1 - e), D = (1 - a) * e, E = a * e;
      R += p[o] * A + p[o + 4] * C + p[q] * D + p[q + 4] * E; G += p[o + 1] * A + p[o + 5] * C + p[q + 1] * D + p[q + 5] * E; B += p[o + 2] * A + p[o + 6] * C + p[q + 2] * D + p[q + 6] * E;
    }
    const i = y * w + x, z = ss * ss * 127.5; t[i] = B / z - 1; t[n + i] = G / z - 1; t[2 * n + i] = R / z - 1;
  }
  const e = (await M.rec.run({ [M.rec.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, h, w]) }))[M.rec.outputNames[0]], T = e.dims[1], C = e.dims[2], d = e.data, Z = []; let vor = 0;
  for (let i = 0; i < T; i++) {
    let m = 0, v = -1; for (let j = i * C, q = 0; q < C; q++, j++) if (d[j] > v) { v = d[j]; m = q; }
    if (m && m !== vor) Z.push({ c: M.z[m] || '', x0: i, x1: i + 1, q: v }); else if (m && Z.length) Z[Z.length - 1].x1 = i + 1;
    vor = m;
  }
  for (const z of Z) z.x = (z.x0 + z.x1) / 2 * w / T / f;
  return Z;
}

async function erkenne(p, W, H) {
  const M = await laden(), t0 = performance.now(), K = await finde(M, p, W, H), t1 = performance.now(), aus = [];
  // Steht die Schrift hochkant, lohnt das Lesen nicht: Das Bild wird gedreht noch einmal versucht
  const fl = K.reduce((s, k) => s + k.b * k.h, 0), hoch = K.filter(k => k.h > k.b * 1.6).reduce((s, k) => s + k.b * k.h, 0);
  if (hoch > fl * 0.5) return { W: [], hoch: true, zeit: [t1 - t0, 0], n: K.length };
  let guete = 0, zahl = 0;
  for (const k of K) {
    if (k.h > k.b * 3) continue;
    const Z = await lese(M, p, W, H, k); if (!Z.length) continue;
    for (const z of Z) { guete += z.q; zahl++; }
    const c = Math.cos(k.w), s = Math.sin(k.w), hh = k.kern + k.rand * 0.7; let g = [];
    const ab = () => {
      if (!g.length) return; const q = g.reduce((u, z) => u + z.q, 0) / g.length, a = g[0].x, b = g[g.length - 1].x, br = g.length > 1 ? (b - a) / (g.length - 1) : hh * 0.5, h = Math.min(br * 0.55, hh * 0.45), l = Math.max(k.rand * 0.4, a - h), r = Math.min(k.b - k.rand * 0.4, b + h), u = (l + r) / 2 - k.b / 2;
      // „II“ und „III“ verwechselt das Modell gern: unsichere weglassen, dann zählt die App die Striche
      const strich = /^[Il|]{1,4}$/.test(g.map(z => z.c).join('')) && q < 0.93;
      if (q > 0.35 && !strich) aus.push({ t: g.map(z => z.c).join('').replace(/[·•]/g, '-'), x: Math.round(k.cx + u * c - (r - l) / 2), y: Math.round(k.cy + u * s - hh / 2), w: Math.round(r - l), h: Math.round(hh), q: Math.round(q * 100) / 100 }); g = [];
    };
    for (const z of Z) { if (z.c === ' ' || z.c === '\u3000') { ab(); continue; } if (g.length && z.x - g[g.length - 1].x > hh * 1.7) ab(); g.push(z); }
    ab();
  }
  return { W: zahl && guete / zahl < 0.55 ? [] : aus, guete: guete / zahl, zeit: [t1 - t0, performance.now() - t1], n: K.length };
}
// Wo ist oben? Die größten Textstücke in allen vier Richtungen lesen; richtig herum ist sich das Modell am sichersten
async function richtung(p, W, H) {
  const M = await laden(), K = (await finde(M, p, W, H)).sort((a, b) => b.b * b.h - a.b * a.h).slice(0, 16), g = [0, 0, 0, 0];
  for (const k of K) for (let v = 0; v < 4; v++) {
    const q = v % 2 ? Object.assign({}, k, { b: k.h, h: k.b, w: k.w - v * Math.PI / 2 }) : Object.assign({}, k, { w: k.w - v * Math.PI / 2 });
    if (q.h > q.b * 1.8) continue;
    const Z = await lese(M, p, W, H, q); if (Z.length) g[v] += Z.reduce((s, z) => s + z.q, 0) / Z.length * Math.min(8, Z.length);
  }
  return g;
}
let kette = Promise.resolve();
self.onmessage = e => { const { id, p, w, h, nurLaden, oben } = e.data; kette = kette.then(async () => { try { self.postMessage({ id, r: nurLaden ? (await laden(), true) : oben ? await richtung(p, w, h) : await erkenne(p, w, h) }); } catch (x) { self.postMessage({ id, fehler: String(x && x.message || x) }); } }); };
