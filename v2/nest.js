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

  /** MaxRects: rellena huecos bajo piezas bajitas. */
  function acomodarMaxRects(pieces, W, H, sep, girar) {
    const items = expandPieces(pieces);
    const imposibles = [];
    const ok = [];
    items.forEach((it) => {
      const cabe = fits(it.w, it.h, W, H, sep) || (girar && fits(it.h, it.w, W, H, sep));
      if (!cabe) imposibles.push(it);
      else ok.push(it);
    });
    ok.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
    const hojas = [];
    const nuevaHoja = () => {
      const s = { rows: [], usedY: 0, piezas: [], free: [{ x: 0, y: 0, w: W, h: H }] };
      hojas.push(s);
      return s;
    };
    ok.forEach((it) => {
      let placed = false;
      for (const s of hojas) {
        if (placeOnSheet(s, it, W, H, sep, girar)) { placed = true; break; }
      }
      if (!placed) {
        const s = nuevaHoja();
        if (!placeOnSheet(s, it, W, H, sep, girar)) imposibles.push(it);
      }
    });
    const areaPiezas = ok.reduce((a, it) => a + it.w * it.h, 0);
    hojas.forEach((s) => { delete s.free; });
    return { hojas, imposibles, areaPiezas, totalPiezas: ok.length - imposibles.filter((x) => ok.includes(x)).length };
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
   * Se cobra la franja acomodada. Si el material tiene mermaPct en catálogo,
   * se aplica ESA merma una sola vez. La separación de corte solo acomoda;
   * no se suma otra vez al área.
   */
  function cobroNuevo(result, W, H, mermaPct) {
    const areaHoja = W * H;
    const n = result.hojas.length;
    const ult = n ? result.hojas[n - 1] : null;
    const franja = n ? (n - 1) + (ult.usedY / H) : 0;
    const mermaFalta = mermaPct == null || mermaPct === "" || Number.isNaN(Number(mermaPct));
    const m = mermaFalta ? 0 : Number(mermaPct);
    const cobrar = n ? ceil2(franja * (1 + m / 100)) : 0;
    const areaNeta = result.areaPiezas;
    const aprov = n ? Math.round(areaNeta / (n * areaHoja) * 100) : 0;
    return {
      franja: ceil2(franja),
      completas: n,
      cobrar,
      aprov,
      mermaFalta,
      mermaPct: mermaFalta ? null : m,
      explicacion: mermaFalta
        ? `Se cobra la franja acomodada (${ceil2(franja)} hoja). Merma del material: falta dato en Catálogo; no se inventa un %.`
        : `Se cobra la franja acomodada (${ceil2(franja)} hoja) + merma ${m}% del catálogo, una sola vez. La separación de corte solo sirve para acomodar.`,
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
  };
});
