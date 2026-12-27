/**
 * Recorte de foto en el navegador para ESMA v2.
 * MediaPipe Interactive Segmenter (magic_touch) — objeto genérico, no selfie.
 * Respaldo: quitar fondo plano por color.
 * Motor y modelo se cargan solo al subir una foto.
 */
(function (root) {
  "use strict";

  let carga = null;
  let segmenter = null;

  function base() {
    const s = document.querySelector('script[src*="cutout.js"]');
    if (s && s.src) return s.src.replace(/cutout\.js.*$/, "");
    return "./";
  }

  async function cargarMotor() {
    if (segmenter) return segmenter;
    if (carga) return carga;
    carga = (async () => {
      const url = base() + "vendor/mediapipe/vision_bundle.mjs";
      const mod = await import(url);
      const vision = await mod.FilesetResolver.forVisionTasks(base() + "vendor/mediapipe/wasm");
      const crear = (delegate) => mod.InteractiveSegmenter.createFromOptions(vision, {
        baseOptions: { modelAssetPath: base() + "vendor/mediapipe/magic_touch.tflite", delegate },
        outputCategoryMask: true,
        outputConfidenceMasks: true,
      });
      try { segmenter = await crear("GPU"); }
      catch (e) { segmenter = await crear("CPU"); }
      return segmenter;
    })().catch((err) => { carga = null; throw err; });
    return carga;
  }

  function canvasDe(img) {
    const c = document.createElement("canvas");
    const max = 900;
    const esc = Math.min(1, max / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * esc));
    c.height = Math.max(1, Math.round(img.height * esc));
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function blurAlpha(alpha, W, H, radio) {
    const tmp = new Float32Array(alpha.length);
    const r = Math.max(1, radio | 0);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let s = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const xx = x + k;
          if (xx < 0 || xx >= W) continue;
          s += alpha[y * W + xx]; n++;
        }
        tmp[y * W + x] = s / n;
      }
    }
    const out = new Float32Array(alpha.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let s = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const yy = y + k;
          if (yy < 0 || yy >= H) continue;
          s += tmp[yy * W + x]; n++;
        }
        out[y * W + x] = s / n;
      }
    }
    return out;
  }

  function mascaraACanvas(src, alpha) {
    const W = src.width, H = src.height;
    const suave = blurAlpha(alpha, W, H, 2);
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const ctx = out.getContext("2d");
    const img = ctx.createImageData(W, H);
    const srcData = src.getContext("2d").getImageData(0, 0, W, H).data;
    let minX = W, minY = H, maxX = -1, maxY = -1, area = 0;
    for (let i = 0; i < W * H; i++) {
      let a = suave[i];
      // Borde suave: transición corta, sin dientes.
      a = a <= 0.35 ? 0 : a >= 0.7 ? 1 : (a - 0.35) / 0.35;
      img.data[i * 4] = srcData[i * 4];
      img.data[i * 4 + 1] = srcData[i * 4 + 1];
      img.data[i * 4 + 2] = srcData[i * 4 + 2];
      img.data[i * 4 + 3] = Math.round(a * 255);
      if (a > 0.5) {
        area++;
        const x = i % W, y = (i / W) | 0;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    ctx.putImageData(img, 0, 0);
    if (maxX < 0) throw new Error("No quedó pieza recortada. Da clic sobre la pieza.");
    const pad = 2;
    const cw = maxX - minX + 1 + pad * 2, ch = maxY - minY + 1 + pad * 2;
    const crop = document.createElement("canvas");
    crop.width = cw; crop.height = ch;
    crop.getContext("2d").drawImage(out, minX - pad, minY - pad, cw, ch, 0, 0, cw, ch);
    return { canvas: crop, areaPx: area, boxPx: { w: cw, h: ch } };
  }

  async function recortarClic(img, nx, ny) {
    const seg = await cargarMotor();
    const src = canvasDe(img);
    const result = seg.segment(src, { keypoint: { x: nx, y: ny } });
    const mask = result.confidenceMasks && result.confidenceMasks[0] ? result.confidenceMasks[0] : result.categoryMask;
    const W = mask.width || src.width, H = mask.height || src.height;
    const floats = mask.getAsFloat32Array ? mask.getAsFloat32Array() : null;
    const cats = !floats && mask.getAsUint8Array ? mask.getAsUint8Array() : null;
    if (!floats && !cats) throw new Error("El recorte no devolvió máscara.");
    const alpha = new Float32Array(src.width * src.height);
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const mx = Math.min(W - 1, Math.round(x * (W - 1) / Math.max(1, src.width - 1)));
        const my = Math.min(H - 1, Math.round(y * (H - 1) / Math.max(1, src.height - 1)));
        alpha[y * src.width + x] = floats ? floats[my * W + mx] : (cats[my * W + mx] ? 1 : 0);
      }
    }
    if (mask.close) mask.close();
    return mascaraACanvas(src, alpha);
  }

  function recortarFondoPlano(img) {
    const src = canvasDe(img);
    const W = src.width, H = src.height;
    const data = src.getContext("2d").getImageData(0, 0, W, H).data;
    const muestras = [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3], [(W / 2) | 0, 2], [(W / 2) | 0, H - 3]];
    let r = 0, g = 0, b = 0;
    muestras.forEach(([x, y]) => { const i = (y * W + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; });
    r /= muestras.length; g /= muestras.length; b /= muestras.length;
    const dist = (i) => Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b);
    const fondo = new Uint8Array(W * H);
    const cola = [];
    const meter = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const k = y * W + x;
      if (fondo[k]) return;
      if (dist(k * 4) > 42) return;
      fondo[k] = 1; cola.push(k);
    };
    for (let x = 0; x < W; x++) { meter(x, 0); meter(x, H - 1); }
    for (let y = 0; y < H; y++) { meter(0, y); meter(W - 1, y); }
    while (cola.length) {
      const k = cola.pop(), x = k % W, y = (k / W) | 0;
      meter(x + 1, y); meter(x - 1, y); meter(x, y + 1); meter(x, y - 1);
    }
    const alpha = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) alpha[i] = fondo[i] ? 0 : 1;
    return mascaraACanvas(src, alpha);
  }

  function medidas(recorte, anchoCm) {
    const escala = anchoCm / recorte.boxPx.w;
    return {
      w: Math.round(anchoCm * 100) / 100,
      h: Math.round(recorte.boxPx.h * escala * 100) / 100,
      areaCm2: Math.round(recorte.areaPx * escala * escala * 100) / 100,
    };
  }

  function modeloListo() { return !!segmenter; }

  root.EsmaCutout = { cargarMotor, recortarClic, recortarFondoPlano, medidas, modeloListo };
})(typeof self !== "undefined" ? self : this);
