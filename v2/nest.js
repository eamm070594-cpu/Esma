/**
 * Acomodo de piezas y cobro de hoja — ESMA v2.
 * Sirve en el navegador y en Node (script de prueba).
 *
 * Viejo: filas + merma 10 % encima de la separación de corte.
 * Nuevo: MaxRects (rellena huecos) + UNA merma por material.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.EsmaNest = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function expandPieces(pieces) {
    const items = [];
    (pieces || []).forEach((p, i) => {
      const qty = Math.max(0, Number(p.qty) || 0);
      for (let k = 0; k < qty; k++) {
        items.push({
          w: Number(p.w) || 0,
          h: Number(p.h) || 0,
          label: p.label || `${p.w}×${p.h}`,
          color: i,
          src: i,
          areaCm2: p.areaCm2 != null ? Number(p.areaCm2) : (Number(p.w) || 0) * (Number(p.h) || 0),
          forma: p.forma || null,
          pts: p.pts || null,
          huecos: p.huecos || null,
          img: p.img || null,
        });
      }
    });
    return items;
  }

  function fits(w, h, W, H, sep) {
    return w + sep <= W + 1e-9 && h + sep <= H + 1e-9;
  }

  /** Acomodo original: filas. Copia fiel de _acomodarPiezas de la app actual. */
  function acomodarFilas(pieces, W, H, sep, girar) {
    const items = expandPieces(pieces);
    items.forEach((it) => {
      if (girar && it.h > it.w && fits(it.h, it.w, W, H, sep)) {
        const t = it.w; it.w = it.h; it.h = t; it.rot = true;
      }
      if (!fits(it.w, it.h, W, H, sep) && girar && fits(it.h, it.w, W, H, sep)) {
        const t = it.w; it.w = it.h; it.h = t; it.rot = !it.rot;
      }
    });
    const imposibles = items.filter((it) => !fits(it.w, it.h, W, H, sep));
    const ok = items.filter((it) => fits(it.w, it.h, W, H, sep)).sort((a, b) => b.h - a.h || b.w - a.w);
    const hojas = [];
    const nuevaHoja = () => { const s = { rows: [], usedY: 0, piezas: [] }; hojas.push(s); return s; };
    ok.forEach((it) => {
      const pw = it.w + sep, ph = it.h + sep;
      let placed = false;
      for (const s of hojas) {
        for (const r of s.rows) {
          if (r.x + pw <= W + 1e-9 && ph <= r.h + 1e-9) {
            s.piezas.push({ ...it, x: r.x, y: r.y }); r.x += pw; placed = true; break;
          }
          if (girar && r.x + ph <= W + 1e-9 && pw <= r.h + 1e-9) {
            s.piezas.push({ ...it, w: it.h, h: it.w, rot: !it.rot, x: r.x, y: r.y }); r.x += ph; placed = true; break;
          }
        }
        if (placed) break;
        if (s.usedY + ph <= H + 1e-9) {
          const r = { y: s.usedY, h: ph, x: pw };
          s.rows.push(r); s.usedY += ph; s.piezas.push({ ...it, x: 0, y: r.y }); placed = true; break;
        }
      }
      if (!placed) {
        const s = nuevaHoja();
        const r = { y: 0, h: ph, x: pw };
        s.rows.push(r); s.usedY = ph; s.piezas.push({ ...it, x: 0, y: 0 });
      }
    });
    const areaPiezas = ok.reduce((a, it) => a + (it.w + sep) * (it.h + sep), 0);
    return { hojas, imposibles, areaPiezas, totalPiezas: ok.length };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w - 1e-9 && a.x + a.w > b.x + 1e-9 && a.y < b.y + b.h - 1e-9 && a.y + a.h > b.y + 1e-9;
  }
  function contained(a, b) {
    return a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.h <= b.y + b.h + 1e-9;
  }
  function pruneFree(free) {
    const out = [];
    for (let i = 0; i < free.length; i++) {
      if (free[i].w <= 1e-6 || free[i].h <= 1e-6) continue;
      let skip = false;
      for (let j = 0; j < free.length; j++) {
        if (i !== j && contained(free[i], free[j]) && (free[j].w * free[j].h > free[i].w * free[i].h + 1e-9 || j < i)) {
          skip = true; break;
        }
      }
      if (!skip) out.push(free[i]);
    }
    return out;
  }
  function splitFree(free, used) {
    const next = [];
    for (const f of free) {
      if (!rectsOverlap(f, used)) { next.push(f); continue; }
      if (used.x > f.x + 1e-9) next.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
      if (used.x + used.w < f.x + f.w - 1e-9) next.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - (used.x + used.w), h: f.h });
      if (used.y > f.y + 1e-9) next.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y });
      if (used.y + used.h < f.y + f.h - 1e-9) next.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - (used.y + used.h) });
    }
    return pruneFree(next);
  }

  function placeOnSheet(sheet, it, W, H, sep, girar) {
    const cands = [{ w: it.w, h: it.h, rot: !!it.rot }];
    if (girar && Math.abs(it.w - it.h) > 1e-9) cands.push({ w: it.h, h: it.w, rot: !it.rot });
    let best = null;
    for (const c of cands) {
      const pw = c.w + sep, ph = c.h + sep;
      if (pw > W + 1e-9 || ph > H + 1e-9) continue;
      for (const f of sheet.free) {
        if (pw <= f.w + 1e-9 && ph <= f.h + 1e-9) {
          const leftoverW = f.w - pw, leftoverH = f.h - ph;
          const shortSide = Math.min(leftoverW, leftoverH);
          const longSide = Math.max(leftoverW, leftoverH);
          const score = shortSide * 1e6 + longSide + f.y * 0.01 + f.x * 0.001;
          if (!best || score < best.score) best = { x: f.x, y: f.y, w: c.w, h: c.h, rot: c.rot, pw, ph, score };
        }
      }
    }
    if (!best) return false;
    sheet.piezas.push({ ...it, w: best.w, h: best.h, rot: best.rot, x: best.x, y: best.y });
    sheet.free = splitFree(sheet.free, { x: best.x, y: best.y, w: best.pw, h: best.ph });
    sheet.usedY = Math.max(sheet.usedY, best.y + best.ph);
    return true;
  }

  function orientar(it, girar, modo) {
    const base = { w: it.w, h: it.h, rot: !!it.rot };
    if (!girar || Math.abs(it.w - it.h) < 1e-9) return [base];
    const girada = { w: it.h, h: it.w, rot: !it.rot };
    if (modo === "ancho") return base.w >= girada.w ? [base, girada] : [girada, base];
    if (modo === "bajo") return base.h <= girada.h ? [base, girada] : [girada, base];
    return [base, girada];
  }

  function resultadoDe(hojas, imposibles) {
    const areaPiezas = hojas.reduce((a, s) => a + s.piezas.reduce((b, p) => b + (p.areaCm2 != null ? p.areaCm2 : p.w * p.h), 0), 0);
    hojas.forEach((s) => { delete s.free; delete s.filas; });
    return { hojas, imposibles, areaPiezas, totalPiezas: hojas.reduce((a, s) => a + s.piezas.length, 0) };
  }

  function puntaje(res, W, H) {
    const alto = res.hojas.reduce((a, s) => a + (s.usedY || 0), 0);
    return res.hojas.length * 1e9 + res.imposibles.length * 1e7 + alto;
  }

  /** Estante: llena cada fila de izquierda a derecha, probando giro. */
  function acomodarEstante(ok, W, H, sep, girar, modoGiro) {
    const hojas = [];
    const imposibles = [];
    const nueva = () => { const s = { piezas: [], filas: [], usedY: 0 }; hojas.push(s); return s; };
    ok.forEach((it) => {
      const opts = orientar(it, girar, modoGiro).filter((c) => c.w <= W + 1e-9 && c.h <= H + 1e-9);
      if (!opts.length) { imposibles.push(it); return; }
      let puesto = false;
      for (const s of hojas) {
        for (const c of opts) {
          for (const fila of s.filas) {
            if (fila.x + c.w <= W + 1e-9 && c.h <= fila.h + 1e-9) {
              s.piezas.push({ ...it, w: c.w, h: c.h, rot: c.rot, x: fila.x, y: fila.y });
              fila.x += c.w + sep;
              puesto = true; break;
            }
          }
          if (puesto) break;
          if (s.usedY + c.h <= H + 1e-9) {
            s.filas.push({ x: c.w + sep, y: s.usedY, h: c.h });
            s.piezas.push({ ...it, w: c.w, h: c.h, rot: c.rot, x: 0, y: s.usedY });
            s.usedY += c.h + sep;
            puesto = true; break;
          }
        }
        if (puesto) break;
      }
      if (!puesto) {
        const s = nueva();
        const c = opts[0];
        s.filas.push({ x: c.w + sep, y: 0, h: c.h });
        s.piezas.push({ ...it, w: c.w, h: c.h, rot: c.rot, x: 0, y: 0 });
        s.usedY = c.h + sep;
      }
    });
    return resultadoDe(hojas, imposibles);
  }

  function acomodarMaxRectsUna(ok, W, H, sep, girar, orden) {
    const lista = ok.slice().sort(orden);
    const hojas = [];
    const imposibles = [];
    const nuevaHoja = () => {
      const s = { rows: [], usedY: 0, piezas: [], free: [{ x: 0, y: 0, w: W, h: H }] };
      hojas.push(s);
      return s;
    };
    lista.forEach((it) => {
      let placed = false;
      for (const s of hojas) {
        if (placeOnSheet(s, it, W, H, sep, girar)) { placed = true; break; }
      }
      if (!placed) {
        const s = nuevaHoja();
        if (!placeOnSheet(s, it, W, H, sep, girar)) imposibles.push(it);
      }
    });
    return resultadoDe(hojas, imposibles);
  }

  /** Prueba estante y MaxRects, con giro, y se queda con menos hojas y menos alto usado. */
  function acomodarMaxRects(pieces, W, H, sep, girar) {
    const items = expandPieces(pieces);
    const imposiblesBase = [];
    const ok = [];
    items.forEach((it) => {
      const cabe = fits(it.w, it.h, W, H, sep) || (girar && fits(it.h, it.w, W, H, sep)) || (it.w <= W && it.h <= H) || (girar && it.h <= W && it.w <= H);
      if (!cabe) imposiblesBase.push(it);
      else ok.push(it);
    });
    const ordenLado = (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h;
    const ordenAncho = (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w - a.w;
    const ordenArea = (a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h);
    const candidatos = [
      acomodarEstante(ok.slice().sort(ordenLado), W, H, sep, girar, "bajo"),
      acomodarEstante(ok.slice().sort(ordenAncho), W, H, sep, girar, "ancho"),
      acomodarEstante(ok.slice().sort(ordenArea), W, H, sep, girar, "bajo"),
      acomodarMaxRectsUna(ok, W, H, sep, girar, ordenLado),
      acomodarMaxRectsUna(ok, W, H, sep, girar, ordenArea),
    ];
    candidatos.sort((a, b) => puntaje(a, W, H) - puntaje(b, W, H));
    const best = candidatos[0];
    best.imposibles = imposiblesBase.concat(best.imposibles);
    return best;
  }

  /** Un sobrante rectangular se puede guardar y reutilizar si su lado menor mide esto (cm). */
  const UMBRAL_REUSO_CM = 20;

  function hayTraslape(hojas, sep) {
    const s = Number(sep) || 0;
    for (const h of hojas || []) {
      const ps = h.piezas || [];
      for (let a = 0; a < ps.length; a++) {
        for (let b = a + 1; b < ps.length; b++) {
          const A = ps[a], B = ps[b];
          const overlap = A.x < B.x + B.w + s - 1e-6 && A.x + A.w + s > B.x + 1e-6 && A.y < B.y + B.h + s - 1e-6 && A.y + A.h + s > B.y + 1e-6;
          if (overlap) return true;
        }
      }
    }
    return false;
  }

  function mayorRectanguloVacio(empty, cols, rows) {
    const alturas = new Array(cols).fill(0);
    let best = null;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) alturas[x] = empty[y * cols + x] ? alturas[x] + 1 : 0;
      const stack = [];
      for (let x = 0; x <= cols; x++) {
        const h = x === cols ? 0 : alturas[x];
        while (stack.length && alturas[stack[stack.length - 1]] > h) {
          const hh = alturas[stack.pop()];
          const left = stack.length ? stack[stack.length - 1] + 1 : 0;
          const ww = x - left;
          const area = ww * hh;
          if (!best || area > best.area) best = { x: left, y: y - hh + 1, w: ww, h: hh, area };
        }
        stack.push(x);
      }
    }
    return best;
  }

  function cabeCuadrado(empty, cols, rows, x0, y0, x1, y1, lado) {
    const L = Math.max(1, Math.round(lado));
    for (let y = y0; y <= y1 - L; y++) {
      for (let x = x0; x <= x1 - L; x++) {
        let ok = true;
        for (let dy = 0; dy < L && ok; dy++) {
          for (let dx = 0; dx < L; dx++) {
            if (!empty[(y + dy) * cols + (x + dx)]) { ok = false; break; }
          }
        }
        if (ok) return true;
      }
    }
    return false;
  }

  /**
   * Área que se cobra en una hoja:
   * piezas + sobrantes que ya no se pueden reutilizar.
   * No se cobra la franja completa si al lado queda material usable.
   */
  function areaCobradaHoja(sheet, W, H, umbral) {
    const cols = Math.max(1, Math.ceil(W));
    const rows = Math.max(1, Math.ceil(H));
    const occ = new Uint8Array(cols * rows);
    (sheet.piezas || []).forEach((p) => {
      const x0 = Math.max(0, Math.floor(p.x));
      const y0 = Math.max(0, Math.floor(p.y));
      const x1 = Math.min(cols, Math.ceil(p.x + p.w));
      const y1 = Math.min(rows, Math.ceil(p.y + p.h));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) occ[y * cols + x] = 1;
    });
    const empty = new Uint8Array(cols * rows);
    for (let i = 0; i < occ.length; i++) empty[i] = occ[i] ? 0 : 1;
    const areaPiezas = (sheet.piezas || []).reduce((a, p) => a + (p.areaCm2 != null ? Number(p.areaCm2) : p.w * p.h), 0);
    const minLado = umbral || UMBRAL_REUSO_CM;
    let reuso = 0;
    const restos = [];
    // Solo un rectángulo grande y limpio se puede guardar. Lo demás se cobra.
    for (let paso = 0; paso < 8; paso++) {
      const rect = mayorRectanguloVacio(empty, cols, rows);
      if (!rect || Math.min(rect.w, rect.h) < minLado) break;
      restos.push({ w: rect.w, h: rect.h });
      reuso += rect.area;
      for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) empty[y * cols + x] = 0;
    }
    let vacio = 0;
    for (let i = 0; i < empty.length; i++) if (empty[i]) vacio++;
    const cobrada = Math.max(0, cols * rows - reuso);
    return { cobrada, reuso, areaPiezas, areaHoja: W * H, restos, sobranteInutil: vacio, hojaCompleta: reuso <= 0 };
  }

  function ceil2(n) {
    return Math.ceil(n * 100 - 1e-9) / 100;
  }

  /**
   * Cobro viejo (simulador actual):
   * área de piezas CON separación + 10 % extra. Tres modos.
   */
  function cobroViejo(result, W, H, mermaPct, modo) {
    const areaHoja = W * H;
    const fracArea = result.hojas.length ? ceil2(result.areaPiezas * (1 + mermaPct / 100) / areaHoja) : 0;
    const ult = result.hojas[result.hojas.length - 1];
    const fracFranja = result.hojas.length ? ceil2(((result.hojas.length - 1) + (ult.usedY / H)) * (1 + mermaPct / 100)) : 0;
    const completas = result.hojas.length;
    const cobrar = modo === "completa" ? completas : modo === "franja" ? fracFranja : fracArea;
    const aprov = result.hojas.length ? Math.round(result.areaPiezas / (result.hojas.length * areaHoja) * 100) : 0;
    return { fracArea, fracFranja, completas, cobrar, aprov };
  }

  /**
   * Cobro nuevo: una sola regla.
   * Se cobra el área de las piezas más el sobrante que ya no se puede reutilizar.
   * No se cobra la franja completa (todo el ancho de la hoja) si al lado queda material usable.
   * Si el material tiene mermaPct en catálogo, se aplica ESA merma una sola vez.
   */
  function cobroNuevo(result, W, H, mermaPct) {
    const areaHoja = W * H;
    const n = result.hojas.length;
    const mermaFalta = mermaPct == null || mermaPct === "" || Number.isNaN(Number(mermaPct));
    const m = mermaFalta ? 0 : Number(mermaPct);
    let cobrada = 0, reuso = 0, areaPiezas = 0, hojaCompleta = true;
    const restos = [];
    (result.hojas || []).forEach((s) => {
      const a = areaCobradaHoja(s, W, H, UMBRAL_REUSO_CM);
      cobrada += a.cobrada;
      reuso += a.reuso;
      areaPiezas += a.areaPiezas;
      if (!a.hojaCompleta) hojaCompleta = false;
      (a.restos || []).forEach((r) => restos.push(r));
    });
    let areaCaja = 0;
    (result.hojas || []).forEach((s) => {
      (s.piezas || []).forEach((p) => { areaCaja += (Number(p.w) || 0) * (Number(p.h) || 0); });
    });
    // La caja ya está ocupada en la hoja. Si el raster quedó corto, el cobro no baja de las cajas.
    const cobradaFinal = Math.max(cobrada, areaCaja);
    const fraccion = areaHoja > 0 ? cobradaFinal / areaHoja : 0;
    const cobrar = n ? ceil2(fraccion * (1 + m / 100)) : 0;
    const aprov = n ? Math.round(areaPiezas / (n * areaHoja) * 100) : 0;
    const aprovCobrar = n ? Math.round(areaCaja / (n * areaHoja) * 100) : 0;
    const ult = n ? result.hojas[n - 1] : null;
    const franja = n ? (n - 1) + ((ult.usedY || 0) / H) : 0;
    const restoTxt = restos.length ? restos.map((r) => r.w + "×" + r.h + " cm").join(", ") : "";
    let explicacion;
    if (hojaCompleta) {
      explicacion = `Aprovechamiento real ${aprov}% (área de las siluetas). Aprovechamiento a cobrar ${aprovCobrar}% (cada figura cuenta como su caja). El sobrante no se puede reutilizar (no queda un rectángulo de ${UMBRAL_REUSO_CM} cm). Se cobra la hoja completa.`;
    } else {
      explicacion = `Aprovechamiento real ${aprov}% (área de las siluetas). Aprovechamiento a cobrar ${aprovCobrar}% (cada figura cuenta como su caja; lo que sobra alrededor del contorno no se reutiliza). Sobrante reutilizable: ${restoTxt}. Se cobra la hoja menos ese sobrante (${cobrar} hoja), incluidos los pedazos que ya no sirven.`;
    }
    if (m) explicacion += ` Merma ${m}% aplicada una sola vez.`;
    return {
      franja: ceil2(franja),
      completas: n,
      cobrar,
      aprov,
      aprovCobrar,
      areaPiezas: Math.round(areaPiezas),
      areaCaja: Math.round(areaCaja),
      areaCobrada: Math.round(cobradaFinal),
      areaReuso: Math.round(reuso),
      hojaCompleta,
      restos,
      mermaFalta,
      mermaPct: mermaFalta ? null : m,
      explicacion,
    };
  }

  function resumenCaso(nombre, pieces, W, H, sep, mermaVieja) {
    const viejo = acomodarFilas(pieces, W, H, sep, true);
    const nuevo = acomodarMaxRects(pieces, W, H, sep, true);
    const cv = cobroViejo(viejo, W, H, mermaVieja, "area");
    const cn = cobroNuevo(nuevo, W, H, null);
    return {
      nombre,
      viejo: {
        hojas: viejo.hojas.length,
        aprov: cv.aprov,
        cobrarArea: cv.cobrar,
        cobrarFranja: cobroViejo(viejo, W, H, mermaVieja, "franja").cobrar,
        areaConSep: Math.round(viejo.areaPiezas),
      },
      nuevo: {
        hojas: nuevo.hojas.length,
        aprov: cn.aprov,
        cobrar: cn.cobrar,
        franja: cn.franja,
        areaCobrada: cn.areaCobrada,
        areaNeta: Math.round(nuevo.areaPiezas),
      },
    };
  }

  return {
    acomodarFilas,
    acomodarMaxRects,
    cobroViejo,
    cobroNuevo,
    resumenCaso,
    expandPieces,
    areaCobradaHoja,
    hayTraslape,
    UMBRAL_REUSO_CM,
  };
});
