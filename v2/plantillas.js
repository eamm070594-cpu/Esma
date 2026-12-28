/**
 * Plantillas genéricas y paso de cantidad — ESMA v2.
 * Los precios salen solo de cotizaciones ya existentes. No inventa precios.
 */
(function (root) {
  "use strict";

  function pasoCantidad(uom) {
    const u = String(uom || "").toLowerCase();
    if (/m2|m²|m\^2|metro|kg|kilo|litro|\blt\b|\bml\b|\bcm\b|\bm\b/.test(u)) return "0.01";
    return "1";
  }

  function textoCotizacion(q) {
    const prods = (q.products || []).map((p) => (p.desc || "") + " " + (p.matPick || "")).join(" ");
    return ((q.name || "") + " " + (q.clientDesc || "") + " " + prods).toLowerCase();
  }

  function familiaDeCotizacion(q) {
    const t = textoCotizacion(q);
    if (/termo/.test(t)) return "termo";
    if (/ne[oó]n/.test(t)) return "neon";
    if (/\bmdf\b/.test(t)) return "mdf";
    if (/acr[ií]lico/.test(t)) return "acrilico";
    if (/letrero|caja de luz|anuncio/.test(t)) return "letrero";
    return "";
  }

  const NOMBRES = {
    termo: "Cotización de termo genérica",
    neon: "Cotización de letrero neón genérica",
    mdf: "Cotización de MDF genérica",
    acrilico: "Cotización de acrílico genérica",
    letrero: "Cotización de letrero genérica",
  };

  function mediana(nums) {
    const a = nums.filter((n) => Number.isFinite(n)).slice().sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : Math.round(((a[m - 1] + a[m]) / 2) * 100) / 100;
  }

  function frecuentes(listas, clave, minimo) {
    const mapa = {};
    listas.forEach((items) => {
      const vistos = {};
      (items || []).forEach((it) => {
        const k = clave(it);
        if (!k || vistos[k]) return;
        vistos[k] = true;
        if (!mapa[k]) mapa[k] = [];
        mapa[k].push(it);
      });
    });
    return Object.keys(mapa).filter((k) => mapa[k].length >= minimo).map((k) => ({ key: k, items: mapa[k] }));
  }

  function armarPlantillas(quotes) {
    const grupos = {};
    (quotes || []).forEach((q) => {
      const f = familiaDeCotizacion(q);
      if (!f) return;
      if (!grupos[f]) grupos[f] = [];
      grupos[f].push(q);
    });
    const out = [];
    Object.keys(grupos).forEach((f) => {
      const qs = grupos[f];
      if (qs.length < 2) return;
      const minimo = Math.max(2, Math.ceil(qs.length / 2));
      const products = frecuentes(qs.map((q) => q.products), (p) => (p.matPick || p.desc || "").trim().toLowerCase(), minimo).map((g) => {
        const precio = mediana(g.items.map((p) => Number(p.unitPrice)));
        const qty = mediana(g.items.map((p) => Number(p.qty)));
        if (precio == null) return null;
        const base = g.items[0];
        return { matPick: base.matPick || "", desc: base.desc || base.matPick || "", qty: qty == null ? 1 : qty, unitPrice: precio };
      }).filter(Boolean);
      const routes = frecuentes(qs.map((q) => q.routes), (r) => (r.routeName || "").trim().toLowerCase(), minimo).map((g) => {
        const hours = mediana(g.items.map((r) => Number(r.hours)));
        const rate = mediana(g.items.map((r) => Number(r.rate)));
        if (rate == null) return null;
        return { routeName: g.items[0].routeName || "", hours: hours == null ? 1 : hours, rate: rate };
      }).filter(Boolean);
      const extras = frecuentes(qs.map((q) => q.extras), (e) => (e.label || "").trim().toLowerCase(), minimo).map((g) => {
        const amount = mediana(g.items.map((e) => Number(e.amount)));
        if (amount == null) return null;
        return { label: g.items[0].label || "", amount: amount };
      }).filter(Boolean);
      if (!products.length && !routes.length) return;
      const margin = mediana(qs.map((q) => Number(q.marginPct)).filter((n) => Number.isFinite(n)));
      out.push({
        id: "v2-" + f,
        familia: f,
        name: NOMBRES[f],
        generica: true,
        products: products,
        routes: routes,
        extras: extras,
        marginPct: margin == null ? null : margin,
        fuentes: qs.map((q) => ({ id: q.id, name: q.name || "Cotización", code: q.code || "" })),
      });
    });
    return out;
  }

  const api = { pasoCantidad: pasoCantidad, familiaDeCotizacion: familiaDeCotizacion, armarPlantillas: armarPlantillas };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.EsmaPlantillas = api;
})(typeof self !== "undefined" ? self : this);
