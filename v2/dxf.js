/**
 * Lector DXF para ESMA v2.
 * LINE, LWPOLYLINE, POLYLINE, ARC, CIRCLE, SPLINE (aprox.).
 * Unidades: INSUNITS; si falta, milímetros.
 * Devuelve piezas en cm, con caja y área.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.EsmaDxf = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function parseDXF(txt, unidadForzada) {
    const L = String(txt || "").split(/\r?\n/);
    const P = [];
    for (let i = 0; i + 1 < L.length; i += 2) P.push([L[i].trim(), L[i + 1].trim()]);
    let ins = 0;
    for (let i = 0; i < P.length - 1; i++) {
      if (P[i][0] === "9" && P[i][1] === "$INSUNITS" && P[i + 1][0] === "70") { ins = Number(P[i + 1][1]); break; }
    }
    // 1=in, 2=ft, 4=mm, 5=cm, 6=m. Sin dato → mm.
    const porUnidad = { mm: 1, cm: 10, in: 25.4, pulgadas: 25.4 };
    const facMm = unidadForzada && porUnidad[unidadForzada] ? porUnidad[unidadForzada] : ({ 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 }[ins] || 1);
    let k = P.findIndex((p) => p[0] === "2" && p[1] === "ENTITIES");
    if (k < 0) k = 0;
    const ents = [];
    let cur = null;
    for (let i = k + 1; i < P.length; i++) {
      const [c, v] = P[i];
      if (c === "0") {
        if (v === "ENDSEC") break;
        cur = { type: v, g: [] };
        ents.push(cur);
      } else if (cur) cur.g.push([Number(c), v]);
    }
    const num = (e, c, d) => { const x = e.g.find((p) => p[0] === c); return x ? Number(x[1]) : d; };
    const arco = (cx, cy, r, a0, a1) => {
      if (a1 <= a0) a1 += 360;
      const n = Math.max(8, Math.ceil((a1 - a0) / 5)), o = [];
      for (let i = 0; i <= n; i++) {
        const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
        o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
      return o;
    };
    const bulge = (p, q, b) => {
      if (!b) return [q];
      const ang = 4 * Math.atan(b), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!d) return [q];
      const r = d / (2 * Math.sin(Math.abs(ang) / 2));
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      const h = Math.sqrt(Math.max(0, r * r - d * d / 4)) * Math.sign(b) * (Math.abs(ang) > Math.PI ? -1 : 1);
      const ux = -(q[1] - p[1]) / d, uy = (q[0] - p[0]) / d, cx = mx + ux * h, cy = my + uy * h;
      let a0 = Math.atan2(p[1] - cy, p[0] - cx), a1 = Math.atan2(q[1] - cy, q[0] - cx);
      if (b > 0) { while (a1 <= a0) a1 += 2 * Math.PI; } else { while (a1 >= a0) a1 -= 2 * Math.PI; }
      const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / (5 * Math.PI / 180))), o = [];
      for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.abs(r) * Math.cos(a), cy + Math.abs(r) * Math.sin(a)]); }
      return o;
    };
    const vertices = (lista, cerrado) => {
      if (!lista.length) return null;
      const o = [[lista[0].x, lista[0].y]];
      for (let i = 1; i < lista.length; i++) o.push(...bulge([lista[i - 1].x, lista[i - 1].y], [lista[i].x, lista[i].y], lista[i - 1].b));
      if (cerrado) { const a = lista[lista.length - 1]; o.push(...bulge([a.x, a.y], [lista[0].x, lista[0].y], a.b)); }
      return { pts: o, cerrado };
    };
    const deBoor = (ctrl, knots, deg, n) => {
      const o = [], t0 = knots[deg], t1 = knots[knots.length - deg - 1];
      for (let s = 0; s <= n; s++) {
        const t = Math.min(t1 - 1e-9, t0 + (t1 - t0) * s / n);
        let kk = deg;
        while (kk < knots.length - deg - 2 && t >= knots[kk + 1]) kk++;
        const d = [];
        for (let j = 0; j <= deg; j++) d.push([...ctrl[Math.min(ctrl.length - 1, Math.max(0, j + kk - deg))]]);
        for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) {
          const i = j + kk - deg, den = knots[i + deg - r + 1] - knots[i];
          const a = den ? (t - knots[i]) / den : 0;
          d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1]];
        }
        o.push(d[deg]);
      }
      return o;
    };
    const trazos = [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.type === "LINE") trazos.push({ pts: [[num(e, 10, 0), num(e, 20, 0)], [num(e, 11, 0), num(e, 21, 0)]], cerrado: false });
      else if (e.type === "CIRCLE") trazos.push({ pts: arco(num(e, 10, 0), num(e, 20, 0), num(e, 40, 0), 0, 360), cerrado: true });
      else if (e.type === "ARC") trazos.push({ pts: arco(num(e, 10, 0), num(e, 20, 0), num(e, 40, 0), num(e, 50, 0), num(e, 51, 360)), cerrado: false });
      else if (e.type === "LWPOLYLINE") {
        const lista = []; let v = null;
        e.g.forEach(([c, val]) => {
          if (c === 10) { v = { x: Number(val), y: 0, b: 0 }; lista.push(v); }
          else if (c === 20 && v) v.y = Number(val);
          else if (c === 42 && v) v.b = Number(val);
        });
        const t = vertices(lista, (num(e, 70, 0) & 1) === 1);
        if (t) trazos.push(t);
      } else if (e.type === "POLYLINE") {
        const cerr = (num(e, 70, 0) & 1) === 1, lista = [];
        let j = i + 1;
        while (j < ents.length && ents[j].type === "VERTEX") {
          const vx = ents[j];
          if (!(num(vx, 70, 0) & 16)) lista.push({ x: num(vx, 10, 0), y: num(vx, 20, 0), b: num(vx, 42, 0) });
          j++;
        }
        const t = vertices(lista, cerr);
        if (t) trazos.push(t);
        i = j;
      } else if (e.type === "SPLINE") {
        const deg = num(e, 71, 3), knots = e.g.filter((p) => p[0] === 40).map((p) => Number(p[1])), ctrl = [], fit = [];
        let c = null, f = null;
        e.g.forEach(([cd, val]) => {
          if (cd === 10) { c = [Number(val), 0]; ctrl.push(c); }
          else if (cd === 20 && c) c[1] = Number(val);
          else if (cd === 11) { f = [Number(val), 0]; fit.push(f); }
          else if (cd === 21 && f) f[1] = Number(val);
        });
        const pts = ctrl.length > deg && knots.length === ctrl.length + deg + 1 ? deBoor(ctrl, knots, deg, Math.max(24, ctrl.length * 8)) : (fit.length ? fit : ctrl);
        trazos.push({ pts, cerrado: (num(e, 70, 0) & 1) === 1 });
      }
    }
    const tol = 0.05 / (facMm || 1) + 0.05;
    const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const lazos = trazos.filter((t) => t.cerrado || (t.pts.length > 2 && d2(t.pts[0], t.pts[t.pts.length - 1]) < tol)).map((t) => t.pts);
    let abiertos = trazos.filter((t) => !(t.cerrado || (t.pts.length > 2 && d2(t.pts[0], t.pts[t.pts.length - 1]) < tol))).map((t) => t.pts.slice());
    while (abiertos.length) {
      let cad = abiertos.shift(), cambio = true;
      while (cambio) {
        cambio = false;
        for (let i = 0; i < abiertos.length; i++) {
          const s = abiertos[i], a = cad[0], b = cad[cad.length - 1];
          if (d2(b, s[0]) < tol) cad = cad.concat(s.slice(1));
          else if (d2(b, s[s.length - 1]) < tol) cad = cad.concat(s.slice(0, -1).reverse());
          else if (d2(a, s[s.length - 1]) < tol) cad = s.slice(0, -1).concat(cad);
          else if (d2(a, s[0]) < tol) cad = s.slice(1).reverse().concat(cad);
          else continue;
          abiertos.splice(i, 1); cambio = true; break;
        }
      }
      if (cad.length > 2 && d2(cad[0], cad[cad.length - 1]) < Math.max(tol, 1 / facMm)) lazos.push(cad);
    }
    const aCm = facMm / 10;
    return {
      insunits: ins,
      unidad: unidadForzada || (ins === 1 ? "in" : ins === 5 ? "cm" : ins === 6 ? "m" : ins === 4 ? "mm" : "mm (sin INSUNITS)"),
      lazos: lazos.map((l) => l.map(([x, y]) => [x * aCm, y * aCm])),
    };
  }

  function areaPoly(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(a) / 2;
  }

  function caja(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(([x, y]) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); });
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  }

  function piezasDesdeDXF(txt, nombre, unidadForzada) {
    const parsed = parseDXF(txt, unidadForzada);
    if (!parsed.lazos.length) throw new Error("El DXF no trae figuras cerradas.");
    // Cada lazo grande es una pieza. Huecos (lazos dentro de otro) se restan del área.
    const items = parsed.lazos.map((pts, i) => ({ pts, area: areaPoly(pts), box: caja(pts), i }));
    items.sort((a, b) => b.area - a.area);
    const usados = new Set();
    const piezas = [];
    items.forEach((it) => {
      if (usados.has(it.i)) return;
      let area = it.area;
      const huecos = [];
      items.forEach((otro) => {
        if (otro.i === it.i || usados.has(otro.i)) return;
        const c = otro.box;
        if (c.minX >= it.box.minX - 1e-6 && c.maxX <= it.box.maxX + 1e-6 && c.minY >= it.box.minY - 1e-6 && c.maxY <= it.box.maxY + 1e-6 && otro.area < it.area * 0.98) {
          area -= otro.area;
          huecos.push(otro.pts);
          usados.add(otro.i);
        }
      });
      usados.add(it.i);
      const pts = it.pts.map(([x, y]) => [x - it.box.minX, y - it.box.minY]);
      piezas.push({
        label: (nombre || "DXF") + (piezas.length ? " " + (piezas.length + 1) : ""),
        w: Math.round(it.box.w * 100) / 100,
        h: Math.round(it.box.h * 100) / 100,
        areaCm2: Math.round(Math.max(0, area) * 100) / 100,
        qty: 1,
        forma: "dxf",
        pts,
        huecos: huecos.map((h) => h.map(([x, y]) => [x - it.box.minX, y - it.box.minY])),
      });
    });
    return { piezas, unidad: parsed.unidad, insunits: parsed.insunits };
  }

  return { parseDXF, piezasDesdeDXF, areaPoly, caja };
});
