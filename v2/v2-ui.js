/**
 * ESMA v2 — dashboard, mundo de cotizaciones, acomodo, merma y cotizar rápido.
 * Evolución de la app actual: mismas pantallas, mismos datos.
 */
(function () {
  "use strict";

  const MAPA_ESTADOS = {
    por_cotizar: "Sin pipelineStatus, no autorizada, no perdida (borrador / por enviar). Proyecto en etapa cotizar si no hay cotización con monto.",
    enviadas: "pipelineStatus sent, negotiating o no_response; no autorizada.",
    autorizadas: "status authorized y el proyecto aún no está en producción (sin anticipo/pago y no terminado).",
    produccion: "status authorized, proyecto no terminado, y ya hay anticipo o pago (payStatus anticipo o pagado).",
    entregadas: "proyecto terminado (manualDone o tareas completas) y cotización autorizada.",
    dormidas: "no autorizada, no perdida, y más de 20 días sin movimiento (misma regla PV2_SIN_MOV_DIAS) o pipelineStatus no_response.",
    todas: "todas las cotizaciones, incluidas perdidas.",
  };
  window.V2_MAPA_ESTADOS = MAPA_ESTADOS;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return typeof escapeHTML === "function" ? escapeHTML(s) : String(s ?? ""); }
  function moneyN(n) { return typeof money === "function" ? money(n) : String(n); }
  function hoy() { return typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10); }
  function diasDesde(iso) { return typeof _hoyDiasDesde === "function" ? _hoyDiasDesde(iso) : null; }
  function qTotal(q) { return typeof _hoyQuoteTotal === "function" ? _hoyQuoteTotal(q) : 0; }

  function banner() {
    if ($("v2Banner")) return;
    const b = document.createElement("div");
    b.id = "v2Banner";
    b.innerHTML = "VERSIÓN 2 — PRUEBA<small>Modo prueba: no se guardan cambios</small>";
    document.body.prepend(b);
    document.body.classList.add("v2-on");
    document.title = "ESMA Industrial · v2 prueba";
  }

  // ── Indicadores ──────────────────────────────────────────
  function puntoEquilibrio() {
    const be = (db.settings && db.settings.breakEven) || {};
    const v = (n) => Number(n || 0);
    const fixedOp = Object.values(be.fixedOp || {}).reduce((s, x) => s + v(x), 0);
    const fixedAdmin = Object.values(be.fixedAdmin || {}).reduce((s, x) => s + v(x), 0);
    const totalFijos = fixedOp + fixedAdmin;
    const varsBE = v(be.varCosts && be.varCosts.thirdparty) + v(be.varCosts && be.varCosts.rawMaterial) + v(be.varCosts && be.varCosts.directLabor) + v(be.varCosts && be.varCosts.factoryIndirect)
      + v(be.salesVars && be.salesVars.commissions) + v(be.salesVars && be.salesVars.freight) + v(be.salesVars && be.salesVars.marketing) + v(be.salesVars && be.salesVars.others)
      + v(be.opVars && be.opVars.productWarranty) + v(be.opVars && be.opVars.prototypes) + v(be.opVars && be.opVars.liquidations);
    const mes = hoy().slice(0, 7);
    let ventas = 0, costoVar = 0;
    (db.projects || []).forEach((p) => {
      const pay = p.payStatus || "";
      const done = typeof projectIsDone === "function" ? projectIsDone(p.id) : false;
      if (!done && pay !== "pagado" && pay !== "anticipo") return;
      const fechaRef = p.deliveryDate || p.delivery || p.createdAt || "";
      if (!fechaRef || String(fechaRef).slice(0, 7) !== mes) return;
      (db.quotes || []).filter((q) => q.projectId === p.id && q.status === "authorized").forEach((q) => {
        const qty = Number(q.qty) || 1;
        const t = quoteSellTotals(q);
        ventas += t.venta * qty;
        costoVar += (t.mp + t.ruta) * qty;
      });
    });
    const cmRatio = ventas > 0 ? (ventas - varsBE) / ventas : 0;
    const pe = cmRatio > 0 && totalFijos > 0 ? totalFijos / cmRatio : 0;
    return { pe, totalFijos, ventas, varsBE, mes };
  }

  function cobradoMes() {
    // No hay fecha de cobro en el proyecto. Se usa la misma regla que Ventas:
    // proyectos con pago/anticipo o terminados, filtrados por fecha de entrega (o alta) del mes.
    const mes = hoy().slice(0, 7);
    let cobrado = 0, anticipos = 0, n = 0, sinFecha = 0;
    (db.projects || []).forEach((p) => {
      const pay = p.payStatus || "";
      if (pay !== "pagado" && pay !== "anticipo") return;
      const fechaRef = p.deliveryDate || p.createdAt || "";
      if (!fechaRef) { sinFecha++; return; }
      if (String(fechaRef).slice(0, 7) !== mes) return;
      const venta = typeof projectAuthorizedTotal === "function" ? projectAuthorizedTotal(p.id) : 0;
      if (!(venta > 0)) return;
      n++;
      if (pay === "pagado") cobrado += venta;
      else {
        const ant = Math.min(Number(p.anticipo || 0), venta);
        cobrado += ant;
        anticipos += ant;
      }
    });
    return { cobrado, anticipos, n, sinFecha, hayFechaCobro: false };
  }

  function saldosPorCobrar() {
    let anticiposPend = 0, saldos = 0, nAnt = 0, nSaldo = 0;
    (db.projects || []).forEach((p) => {
      if (typeof _pm !== "function") return;
      const m = _pm(p);
      const pend = typeof _pendCobro === "function" ? _pendCobro(m) : 0;
      if (!(pend > 0)) return;
      if (!p.payStatus) { anticiposPend += pend; nAnt++; }
      else { saldos += pend; nSaldo++; }
    });
    return { anticiposPend, saldos, nAnt, nSaldo, total: anticiposPend + saldos };
  }

  function tasaCierre() {
    const enviadas = (db.quotes || []).filter((q) => q.pipelineStatus || q.status === "authorized" || q.sentAt);
    const autorizadas = (db.quotes || []).filter((q) => q.status === "authorized");
    const nEnv = enviadas.length;
    const nAuth = autorizadas.filter((q) => q.pipelineStatus || q.sentAt || q.authorizedAt).length;
    // Autorizadas / enviadas. Si una autorizada nunca se marcó enviada, igual cuenta en el numerador
    // solo si hubo envío; si no hay enviadas, falta dato.
    const num = autorizadas.length;
    const den = (db.quotes || []).filter((q) => q.pipelineStatus && q.pipelineStatus !== "lost" || q.status === "authorized" || q.sentAt).length;
    if (!den) return { ok: false, txt: "falta dato", sub: "No hay cotizaciones enviadas ni autorizadas." };
    return { ok: true, pct: Math.round((num / den) * 1000) / 10, num, den, sub: num + " autorizadas / " + den + " enviadas o autorizadas" };
  }

  function sinSeguimiento() {
    const buckets = { d2: 0, d5: 0, d10: 0, m2: 0, m5: 0, m10: 0 };
    (db.quotes || []).forEach((q) => {
      if (q.status === "authorized" || q.pipelineStatus === "lost") return;
      if (!q.pipelineStatus && !q.sentAt) return;
      const base = q.lastFollowUp || q.sentAt || q.createdAt;
      const d = diasDesde(base);
      if (d == null) return;
      const monto = qTotal(q);
      if (d > 10) { buckets.d10++; buckets.m10 += monto; }
      else if (d > 5) { buckets.d5++; buckets.m5 += monto; }
      else if (d > 2) { buckets.d2++; buckets.m2 += monto; }
    });
    return buckets;
  }

  function kpisHTML() {
    if (!db) return "";
    const D = typeof _hoyDatos === "function" ? _hoyDatos() : { pipeline: 0, faltante: 0, ticket: 0, meta: 0 };
    const cob = cobradoMes();
    const pe = puntoEquilibrio();
    const tasa = tasaCierre();
    const seg = sinSeguimiento();
    const cobro = saldosPorCobrar();
    const peTxt = pe.pe > 0 ? "$" + moneyN(pe.pe) : (pe.totalFijos > 0 ? "falta dato" : "falta dato");
    const peSub = pe.pe > 0
      ? "Punto de equilibrio $" + moneyN(pe.pe)
      : "Punto de equilibrio: falta dato (gastos fijos o margen en Costos / PE)";
    const cobSub = "Aprox. con fecha de entrega (no hay fecha de cobro)";
    return `<div id="v2Kpis">
      <div class="v2k"><div class="l">1 · Cobrado del mes</div><div class="v">$${moneyN(cob.cobrado)}</div><div class="s">vs PE ${pe.pe > 0 ? "$" + moneyN(pe.pe) : peTxt}<br>${cobSub}</div></div>
      <div class="v2k"><div class="l">2 · Cotizado vivo</div><div class="v">$${moneyN(D.pipeline)}</div><div class="s">Falta para meta: ${D.meta ? "$" + moneyN(D.faltante) : "falta dato"}</div></div>
      <div class="v2k"><div class="l">3 · Tasa de cierre</div><div class="v">${tasa.ok ? tasa.pct + "%" : "falta dato"}</div><div class="s">${esc(tasa.sub)}</div></div>
      <div class="v2k"><div class="l">4 · Ticket promedio</div><div class="v">${D.ticket > 0 ? "$" + moneyN(D.ticket) : "falta dato"}</div><div class="s">Autorizadas de los últimos 180 días</div></div>
      <div class="v2k"><div class="l">5 · Sin seguimiento</div><div class="v">${seg.d2 + seg.d5 + seg.d10}</div><div class="s">&gt;2 días: ${seg.d2} · &gt;5: ${seg.d5} · &gt;10: ${seg.d10}</div></div>
      <div class="v2k"><div class="l">6 · Por cobrar</div><div class="v">$${moneyN(cobro.total)}</div><div class="s">Anticipos ${cobro.nAnt} · $${moneyN(cobro.anticiposPend)}<br>Saldos ${cobro.nSaldo} · $${moneyN(cobro.saldos)}</div></div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:-4px 0 12px;">
      <button class="btn primary" type="button" onclick="v2OpenCotizarRapido()">⚡ Cotizar rápido</button>
      <button class="btn" type="button" onclick="showPage('tablero')">📋 Mundo de cotizaciones</button>
    </div>`;
  }

  // ── Mundo de cotizaciones ────────────────────────────────
  let _mundoFiltro = "todas";
  let _mundoBusca = "";
  let _mundoVista = "lista";

  function estadoCotiz(q) {
    const p = (db.projects || []).find((x) => x.id === q.projectId);
    const done = p && typeof projectIsDone === "function" ? projectIsDone(p.id) : false;
    if (q.pipelineStatus === "lost") return "perdida";
    if (q.status === "authorized") {
      if (done) return "entregadas";
      if (p && (p.payStatus === "anticipo" || p.payStatus === "pagado")) return "produccion";
      return "autorizadas";
    }
    const qs = p ? (db.quotes || []).filter((x) => x.projectId === p.id) : [q];
    const ultimo = p && typeof _ultimoMovimiento === "function" ? _ultimoMovimiento(p, qs) : (q.lastFollowUp || q.sentAt || q.createdAt || "");
    const quieto = ultimo ? diasDesde(ultimo) : null;
    const dormida = (quieto != null && quieto > (typeof PV2_SIN_MOV_DIAS === "number" ? PV2_SIN_MOV_DIAS : 20)) || q.pipelineStatus === "no_response";
    if (dormida) return "dormidas";
    if (q.pipelineStatus) return "enviadas";
    return "por_cotizar";
  }

  function diasSinRespuesta(q) {
    if (q.status === "authorized") return null;
    const base = q.lastFollowUp || q.sentAt || q.createdAt;
    return diasDesde(base);
  }

  function siguientePaso(q, p) {
    const e = estadoCotiz(q);
    if (e === "por_cotizar") return qTotal(q) > 0 ? "Enviar cotización" : "Armar cotización";
    if (e === "enviadas") {
      const due = q.nextFollowUp || "";
      if (due && due <= hoy()) return "Dar seguimiento hoy";
      return "Esperando respuesta";
    }
    if (e === "autorizadas") return "Cobrar anticipo";
    if (e === "produccion") return p && p.deliveryDate && p.deliveryDate < hoy() ? "Entrega vencida" : "En producción";
    if (e === "entregadas") return p && p.payStatus === "anticipo" ? "Cobrar saldo" : "Entregada";
    if (e === "dormidas") return "Reactivar o cerrar";
    if (e === "perdida") return "Perdida";
    return "—";
  }

  function esUrgente(q, p) {
    const e = estadoCotiz(q);
    if (e === "autorizadas") return true;
    if (e === "entregadas" && p && p.payStatus === "anticipo") return true;
    if (e === "enviadas") {
      const due = q.nextFollowUp || "";
      if (due && due <= hoy()) return true;
    }
    if (e === "produccion" && p && p.deliveryDate && p.deliveryDate < hoy()) return true;
    return false;
  }

  function productoDe(q, p) {
    const linea = p && typeof _lineaDe === "function" ? _lineaDe(p) : "";
    const nom = (typeof LINEAS !== "undefined" && LINEAS.find((x) => x[0] === linea) || ["", ""])[1];
    return (nom ? nom + " · " : "") + (q.name || p && p.name || "Cotización");
  }

  function waSeguimiento(q) {
    const p = (db.projects || []).find((x) => x.id === q.projectId);
    if (!p) return;
    let tel = typeof _hoyPhone === "function" ? _hoyPhone(p) : "";
    if (!tel) {
      const t = prompt("WhatsApp de " + (p.client || "el cliente") + " (10 dígitos):", p.phone || "");
      if (t === null) return;
      tel = String(t).replace(/\D/g, "");
      if (tel.length === 10) tel = "52" + tel;
      if (tel.length !== 12) { alert("Número no válido: escribe 10 dígitos"); return; }
    }
    const n = typeof _hoyNombre === "function" ? _hoyNombre(p) : "";
    const hola = n ? "Hola " + n : "Hola";
    const proy = (q.name && !/^Cotizaci[oó]n( \d+)?$/i.test(q.name)) ? q.name : (p.name || "tu proyecto");
    const tot = "$" + moneyN(qTotal(q));
    const dias = diasSinRespuesta(q);
    const msg = q.status === "authorized"
      ? `${hola}, te escribo por ${proy}. ¿Cómo vamos con el anticipo o el saldo?`
      : `${hola}, ¿cómo vas? ¿Pudiste revisar la cotización de ${proy} por ${tot}?${dias != null ? " Te escribí hace " + dias + " días." : ""} Cualquier duda aquí estoy.`;
    window.open("https://wa.me/" + tel + "?text=" + encodeURIComponent(msg), "_blank");
  }
  window.v2Wa = waSeguimiento;

  function filasMundo() {
    return (db.quotes || []).map((q) => {
      const p = (db.projects || []).find((x) => x.id === q.projectId) || {};
      return { q, p, estado: estadoCotiz(q), monto: qTotal(q), dias: diasSinRespuesta(q), paso: siguientePaso(q, p), urgente: esUrgente(q, p) };
    });
  }

  function renderMundo() {
    const el = $("tableroContent");
    if (!el || !db) return;
    const page = $("page-tablero");
    if (page) {
      const h1 = page.querySelector("h1");
      if (h1) h1.textContent = "Cotizaciones";
      const sub = page.querySelector(".sub");
      if (sub) sub.textContent = "Una sola lista: por cotizar, enviadas, autorizadas, producción, entregadas y dormidas.";
    }
    const todas = filasMundo();
    const cuenta = (k) => todas.filter((r) => k === "todas" || r.estado === k);
    const filtros = [
      ["por_cotizar", "Por cotizar"],
      ["enviadas", "Enviadas"],
      ["autorizadas", "Autorizadas"],
      ["produccion", "Producción"],
      ["entregadas", "Entregadas"],
      ["dormidas", "Dormidas"],
      ["todas", "Todas"],
    ];
    const t = _mundoBusca.trim().toLowerCase();
    let items = t
      ? todas.filter((r) => [r.p.client, r.p.name, r.p.phone, r.q.name, r.q.code, r.paso].join(" ").toLowerCase().includes(t))
      : cuenta(_mundoFiltro);
    items.sort((a, b) => (b.urgente - a.urgente) || ((b.dias || 0) - (a.dias || 0)) || (b.monto - a.monto));

    const chips = filtros.map(([k, l]) => {
      const arr = cuenta(k);
      const tot = arr.reduce((s, r) => s + r.monto, 0);
      return `<button type="button" class="v2-f ${_mundoFiltro === k ? "on" : ""}" data-mf="${k}"><b>${arr.length}</b>${l}<span>$${moneyN(tot).split(".")[0]}</span></button>`;
    }).join("");

    const filaHTML = (r) => `<div class="v2-row ${r.urgente ? "v2-urg" : ""}" data-qid="${esc(r.q.id)}" data-pid="${esc(r.p.id || "")}">
      <div><b>${esc(r.p.client || "Sin cliente")}</b><div class="v2-hide" style="font-size:11px;color:var(--muted);">${esc(r.p.name || "")}</div>
        <div class="v2-mob">${esc(productoDe(r.q, r.p))}<br>${r.dias == null ? "" : r.dias + " días · "}${esc(r.paso)}</div></div>
      <div class="v2-hide">${esc(productoDe(r.q, r.p))}</div>
      <div style="font-weight:800;text-align:right;">${r.monto ? "$" + moneyN(r.monto).split(".")[0] : "—"}</div>
      <div class="v2-hide" style="text-align:center;">${r.dias == null ? "—" : r.dias + " d"}</div>
      <div class="v2-hide" style="font-size:12px;font-weight:700;">${esc(r.paso)}</div>
      <button class="btn small" type="button" data-waq="${esc(r.q.id)}" style="background:#16a34a;color:#fff;border-color:#16a34a;">✆</button>
    </div>`;

    let cuerpo;
    if (_mundoVista === "kanban") {
      cuerpo = `<div class="v2-kanban">${filtros.filter((f) => f[0] !== "todas").map(([k, l]) => {
        const arr = items.filter((r) => r.estado === k);
        return `<div class="v2-col"><div style="font-size:12px;font-weight:800;margin-bottom:6px;">${l} · ${arr.length}</div>${arr.map((r) => `<div class="card" data-qid="${esc(r.q.id)}" data-pid="${esc(r.p.id || "")}" style="padding:8px;margin-bottom:6px;cursor:pointer;${r.urgente ? "border-left:3px solid var(--amber);" : ""}"><b style="font-size:12px;">${esc(r.p.client || "Sin cliente")}</b><div style="font-size:11px;color:var(--muted);">${esc(r.q.name || "")}</div><div style="font-size:12px;font-weight:800;">${r.monto ? "$" + moneyN(r.monto).split(".")[0] : "—"} · ${esc(r.paso)}</div></div>`).join("") || `<div style="font-size:12px;color:var(--muted);">Nada aquí.</div>`}</div>`;
      }).join("")}</div>`;
    } else {
      cuerpo = `<div class="card" style="padding:0;overflow:hidden;">
        <div class="v2-row v2-hide" style="font-size:10.5px;font-weight:800;text-transform:uppercase;color:var(--muted);background:var(--bg3);cursor:default;">
          <span>Cliente</span><span>Producto</span><span style="text-align:right;">$</span><span style="text-align:center;">Días</span><span>Siguiente paso</span><span></span>
        </div>
        ${items.length ? items.map(filaHTML).join("") : `<div style="padding:24px;text-align:center;color:var(--muted);">No hay cotizaciones en este filtro.</div>`}
      </div>`;
    }

    el.innerHTML = `<div id="v2Mundo">
      <div class="card" style="padding:10px 12px;margin-bottom:10px;">
        <div class="field" style="margin-bottom:8px;"><span class="ico">🔎</span><input id="v2MundoBusca" placeholder="Buscar cliente, producto, folio…" value="${esc(_mundoBusca)}"></div>
        <div class="v2-filtros">${chips}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button class="btn small ${_mundoVista === "lista" ? "primary" : ""}" type="button" id="v2VistaLista">Lista</button>
          <button class="btn small ${_mundoVista === "kanban" ? "primary" : ""}" type="button" id="v2VistaKanban">Columnas</button>
          <span style="font-size:11px;color:var(--muted);">Arriba: por cobrar o por seguir hoy. Lo urgente lleva borde ámbar.</span>
        </div>
      </div>
      ${cuerpo}
    </div>`;

    $("v2MundoBusca").addEventListener("input", (e) => { _mundoBusca = e.target.value; renderMundo(); const inp = $("v2MundoBusca"); if (inp) { inp.focus(); inp.selectionStart = inp.value.length; } });
    el.querySelectorAll("[data-mf]").forEach((b) => b.onclick = () => { _mundoFiltro = b.dataset.mf; renderMundo(); });
    $("v2VistaLista").onclick = () => { _mundoVista = "lista"; renderMundo(); };
    $("v2VistaKanban").onclick = () => { _mundoVista = "kanban"; renderMundo(); };
    el.querySelectorAll("[data-waq]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); const q = db.quotes.find((x) => x.id === b.dataset.waq); if (q) waSeguimiento(q); });
    el.querySelectorAll("[data-qid]").forEach((row) => row.addEventListener("click", (e) => {
      if (e.target.closest("[data-waq]")) return;
      const q = db.quotes.find((x) => x.id === row.dataset.qid);
      if (q && typeof _hoyAbrirQuote === "function") _hoyAbrirQuote(q.id);
      else if (row.dataset.pid && typeof openProjectDetail === "function") openProjectDetail(row.dataset.pid);
    }));
  }

  // ── Merma por material ───────────────────────────────────
  function mermaDeMaterial(desc) {
    const m = typeof materialByDesc === "function" ? materialByDesc(desc) : null;
    if (m && m.mermaPct != null && m.mermaPct !== "") return Number(m.mermaPct);
    return null;
  }

  function svgHojaV2(s, W, H, idx) {
    if (typeof _svgHoja === "function") return _svgHoja(s, W, H, idx);
    return "";
  }

  function openNestSimV2(onAdd) {
    const old = document.getElementById("_nestModal"); if (old) old.remove();
    const mats = (db.settings.materialDB || []).filter((m) => /hoja|acr[ií]l|mdf|melamina|trovicel|l[aá]mina|alumin/i.test((m.uom || "") + " " + (m.desc || "") + " " + (m.cat || "")));
    const st = { mat: mats[0] ? mats[0].desc : "", W: 122, H: 244, sep: 0.5, girar: true, piezas: [{ label: "", w: 80, h: 40, qty: 1 }] };
    const setMat = (d) => { st.mat = d; const h = _hojaDeMaterial(d); st.W = h.w; st.H = h.h; };
    setMat(st.mat);
    const ov = document.createElement("div"); ov.id = "_nestModal";
    ov.style.cssText = "position:fixed;inset:0;background:rgba(2,6,23,.6);display:flex;align-items:center;justify-content:center;z-index:9999;padding:12px;";
    document.body.appendChild(ov);
    const calc = () => {
      const pz = st.piezas.filter((p) => p.w > 0 && p.h > 0 && p.qty > 0);
      const r = EsmaNest.acomodarMaxRects(pz, st.W, st.H, st.sep, st.girar);
      const m = materialByDesc(st.mat); const precio = m ? Number(m.cost || 0) : 0;
      const merma = mermaDeMaterial(st.mat);
      const c = EsmaNest.cobroNuevo(r, st.W, st.H, merma);
      return { r, precio, cobrar: c.cobrar, aprov: c.aprov, costo: c.cobrar * precio, m, c, merma };
    };
    const render = () => {
      const c = calc();
      ov.innerHTML = `<div style="background:var(--card);border-radius:16px;width:980px;max-width:100%;max-height:94vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);">
        <div style="display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--border);">
          <div style="font-size:16px;font-weight:900;flex:1;">📐 Acomodo de hoja (v2)</div>
          <button class="btn small" id="_nsClose">✕</button>
        </div>
        <div style="display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:16px;padding:14px 18px;overflow:auto;" class="quote-editor-grid">
          <div>
            <div class="field-label">Material (del catálogo)</div>
            <div class="field" style="padding:0 10px;"><select id="_nsMat" style="background:transparent;border:none;color:var(--text);font-family:inherit;font-size:13px;width:100%;padding:9px 0;">
              ${mats.map((m) => `<option ${m.desc === st.mat ? "selected" : ""}>${esc(m.desc)}</option>`).join("")}</select></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
              <div><div class="field-label">Hoja ancho (cm)</div><div class="field"><input id="_nsW" type="number" value="${st.W}"></div></div>
              <div><div class="field-label">Hoja largo (cm)</div><div class="field"><input id="_nsH" type="number" value="${st.H}"></div></div>
              <div><div class="field-label">Separación de corte (cm)</div><div class="field"><input id="_nsSep" type="number" step="0.1" value="${st.sep}"></div></div>
              <div><div class="field-label">Merma del material</div><div class="field" style="padding:9px 10px;">${c.merma == null ? '<span class="v2-falta">falta dato</span>' : c.merma + " %"}</div></div>
            </div>
            <div style="font-size:11px;color:var(--muted);margin-top:6px;">La merma se edita en Catálogo, una por material. Aquí no se suma otra vez.</div>
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:8px;"><input type="checkbox" id="_nsGirar" ${st.girar ? "checked" : ""}> Permitir girar piezas</label>
            <div class="field-label" style="margin-top:12px;">Piezas (cm)</div>
            <table style="width:100%;font-size:12px;border-collapse:collapse;">
              <tr style="color:var(--muted);"><th style="text-align:left;width:42%;">Nombre</th><th>Ancho</th><th>Alto</th><th>Cant.</th><th></th></tr>
              ${st.piezas.map((p, i) => `<tr>
                <td><input data-np="${i}" data-f="label" value="${escapeAttr(p.label)}" placeholder="opcional" style="width:100%;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px 6px;color:var(--text);font-family:inherit;"></td>
                <td><input data-np="${i}" data-f="w" type="number" value="${p.w}" style="width:62px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px 6px;color:var(--text);font-family:inherit;"></td>
                <td><input data-np="${i}" data-f="h" type="number" value="${p.h}" style="width:62px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px 6px;color:var(--text);font-family:inherit;"></td>
                <td><input data-np="${i}" data-f="qty" type="number" value="${p.qty}" style="width:48px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px 6px;color:var(--text);font-family:inherit;"></td>
                <td><button class="btn small danger" data-npdel="${i}">✕</button></td></tr>`).join("")}
            </table>
            <button class="btn small" id="_nsAdd" style="margin-top:6px;">＋ Pieza</button>
            <div class="kpi-box" style="padding:12px;margin-top:12px;">
              <div class="kl">Recomendado a cobrar</div>
              <div class="kv" style="font-size:22px;color:var(--accent);">${c.cobrar} hoja</div>
              <div style="font-size:12px;color:var(--muted);margin-top:4px;">${esc(c.c.explicacion)}</div>
            </div>
          </div>
          <div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;">
              <div class="kpi-box" style="padding:8px 10px;"><div class="kl">Hojas físicas</div><div class="kv">${c.c.completas}</div></div>
              <div class="kpi-box" style="padding:8px 10px;"><div class="kl">Aprovechamiento</div><div class="kv" style="color:${c.aprov >= 70 ? "var(--green)" : c.aprov >= 40 ? "var(--amber)" : "var(--red)"};">${c.aprov}%</div></div>
              <div class="kpi-box" style="padding:8px 10px;"><div class="kl">Costo material</div><div class="kv" style="color:var(--accent);">$${moneyN(c.costo)}</div><div style="font-size:10px;color:var(--muted);">${c.m ? "hoja a $" + moneyN(c.precio) : "falta dato"}</div></div>
            </div>
            ${c.r.imposibles.length ? `<div style="color:var(--red);font-size:12px;font-weight:700;margin-bottom:8px;">⚠️ ${c.r.imposibles.length} pieza(s) no caben en la hoja de ${st.W}×${st.H} cm.</div>` : ""}
            <div style="max-height:56vh;overflow:auto;">${c.r.hojas.map((s, i) => svgHojaV2(s, st.W, st.H, i)).join("") || `<div style="color:var(--muted);font-size:13px;">Agrega piezas para ver el acomodo.</div>`}</div>
            <div style="font-size:11px;color:var(--muted);">Gris = hoja que sobra. ↻ = pieza girada. El acomodo rellena huecos (MaxRects).</div>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid var(--border);">
          <button class="btn" id="_nsCancel">Cerrar</button>
          <button class="btn primary" id="_nsOk" ${!c.m || !c.cobrar ? "disabled" : ""}>Agregar a la cotización · ${c.cobrar} hoja = $${moneyN(c.costo)}</button>
        </div>
      </div>`;
      const $n = (id) => document.getElementById(id);
      $n("_nsClose").onclick = $n("_nsCancel").onclick = () => ov.remove();
      $n("_nsMat").onchange = (e) => { setMat(e.target.value); render(); };
      [["_nsW", "W"], ["_nsH", "H"], ["_nsSep", "sep"]].forEach(([id, k]) => { $n(id).onchange = (e) => { st[k] = Number(e.target.value || 0); render(); }; });
      $n("_nsGirar").onchange = (e) => { st.girar = e.target.checked; render(); };
      ov.querySelectorAll("[data-np]").forEach((el) => el.onchange = () => { const p = st.piezas[Number(el.dataset.np)]; const f = el.dataset.f; p[f] = f === "label" ? el.value : Number(el.value || 0); render(); });
      ov.querySelectorAll("[data-npdel]").forEach((b) => b.onclick = () => { st.piezas.splice(Number(b.dataset.npdel), 1); if (!st.piezas.length) st.piezas.push({ label: "", w: 0, h: 0, qty: 1 }); render(); });
      $n("_nsAdd").onclick = () => { st.piezas.push({ label: "", w: 0, h: 0, qty: 1 }); render(); };
      $n("_nsOk").onclick = () => {
        const resumen = st.piezas.filter((p) => p.w && p.h && p.qty).map((p) => `${p.qty}× ${p.w}×${p.h}`).join(", ");
        onAdd({ id: uid(), matPick: st.mat, desc: `${st.mat} · piezas: ${resumen} cm`, qty: c.cobrar, unitPrice: c.precio,
          nest: { W: st.W, H: st.H, sep: st.sep, merma: c.merma, modo: "recomendado", piezas: st.piezas, resumen } });
        ov.remove();
        if (typeof _showSaveToast === "function") _showSaveToast(`📐 Agregado: ${c.cobrar} hoja de ${st.mat} (${resumen})`, "success");
      };
    };
    render();
  }

  // ── Cotizar rápido ───────────────────────────────────────
  function buscarMat(re) {
    return (db.settings.materialDB || []).filter((m) => re.test((m.desc || "") + " " + (m.cat || "")));
  }
  function plantillasDe(re) {
    const saved = db.settings.quoteTemplates || [];
    const base = typeof PLANTILLAS_ESMA !== "undefined" ? PLANTILLAS_ESMA : [];
    return [...saved, ...base].filter((t) => re.test(t.name || ""));
  }

  function calcMDF(ancho, alto, cant) {
    const mats = buscarMat(/mdf/i);
    const mat = mats[0];
    const hoja = typeof _hojaDeMaterial === "function" ? _hojaDeMaterial(mat ? mat.desc : "MDF 6mm") : { w: 122, h: 244 };
    const piezas = [{ label: "pieza", w: Number(ancho) || 0, h: Number(alto) || 0, qty: Number(cant) || 0 }];
    const nest = EsmaNest.acomodarMaxRects(piezas, hoja.w, hoja.h, 0.5, true);
    const merma = mat ? mermaDeMaterial(mat.desc) : null;
    const cobro = EsmaNest.cobroNuevo(nest, hoja.w, hoja.h, merma);
    const faltan = [];
    if (!mat) faltan.push("MDF (hoja) en catálogo");
    const precio = mat ? Number(mat.cost || 0) : 0;
    const areaM2 = (Number(ancho) || 0) * (Number(alto) || 0) * (Number(cant) || 0) / 10000;
    const per = 2 * ((Number(ancho) || 0) + (Number(alto) || 0)) * (Number(cant) || 0) / 100;
    const R = typeof WIZ_REGLAS !== "undefined" ? WIZ_REGLAS : { routerBaseH: 0.5, routerHporM: 0.12, habBaseH: 1, habHporPieza: 0.25 };
    const products = [{ desc: mat ? mat.desc : "MDF 6mm", qty: cobro.cobrar, unitPrice: precio }];
    const routes = [];
    const rRouter = typeof routeByName === "function" ? (routeByName("Router de Cama") || routeByName("Router")) : null;
    const rHab = typeof routeByName === "function" ? (routeByName("Habilitado de letreros") || routeByName("Habilitado")) : null;
    if (rRouter) routes.push({ routeName: rRouter.name, hours: Math.round((R.routerBaseH + per * R.routerHporM) * 10) / 10, rate: Number(rRouter.costPerHour || 0) });
    else faltan.push("ruta de router");
    if (rHab) routes.push({ routeName: rHab.name, hours: Math.round((R.habBaseH + (Number(cant) || 0) * R.habHporPieza) * 2) / 2, rate: Number(rHab.costPerHour || 0) });
    return { products, routes, extras: [], faltan, cobro, nest, mat, areaM2, utilidad: 60 };
  }

  function calcTermo(cant, grabado, modelo) {
    const mats = buscarMat(/termo|vaso/i);
    const tpls = plantillasDe(/termo|vaso/i);
    const faltan = [];
    const products = [];
    const routes = [];
    let mat = mats.find((m) => modelo && m.desc === modelo) || mats[0];
    if (tpls[0] && (tpls[0].products || []).length) {
      (tpls[0].products || []).forEach((r) => {
        const m = typeof materialByDesc === "function" ? materialByDesc(r.desc) : null;
        products.push({ desc: r.desc, qty: Number(r.qty || 0) * (Number(cant) || 1), unitPrice: m ? Number(m.cost || 0) : Number(r.unitPrice || 0) });
        if (!m && !(Number(r.unitPrice) > 0)) faltan.push(r.desc);
      });
      (tpls[0].routes || []).forEach((r) => {
        const rt = typeof routeByName === "function" ? routeByName(r.routeName) : null;
        routes.push({ routeName: r.routeName, hours: Number(r.hours || 0) * (Number(cant) || 1), rate: rt ? Number(rt.costPerHour || 0) : Number(r.rate || 0) });
      });
      return { products, routes, extras: tpls[0].extras || [], faltan, utilidad: Number(tpls[0].marginPct ?? 60), fuente: "plantilla " + tpls[0].name };
    }
    if (!mat) faltan.push("termo o vaso en catálogo");
    else products.push({ desc: mat.desc, qty: Number(cant) || 0, unitPrice: Number(mat.cost || 0) });
    if (grabado) {
      const laser = typeof routeByName === "function" ? (routeByName("Láser") || routeByName("Laser") || routeByName("Grabado")) : null;
      if (laser) routes.push({ routeName: laser.name, hours: Math.max(0.25, (Number(cant) || 1) * 0.15), rate: Number(laser.costPerHour || 0) });
      else faltan.push("ruta de láser/grabado (horas no inventadas)");
    }
    return { products, routes, extras: [], faltan, utilidad: 60, fuente: mat ? "catálogo" : "falta dato" };
  }

  function calcLetrero(tipo, dato2, dato3) {
    if (typeof _asisCalcular !== "function") return { faltan: ["asistente de letreros"], products: [], routes: [], extras: [], utilidad: 60 };
    if (tipo === "caja") {
      const s = { caja: typeof ASIS_CAJAS !== "undefined" ? ASIS_CAJAS[1][0] : "", colores: Number(dato3) || 2, kit: true, bandera: true, instalacion: 0, negocio: String(dato2 || ""), utilidad: 60 };
      return Object.assign(_asisCalcular("caja", s), { utilidad: 60 });
    }
    const partes = String(dato3 || "60x30").toLowerCase().split(/[x×]/);
    const s = { texto: String(dato2 || ""), lineas: 1, ancho: Number(partes[0]) || 60, alto: Number(partes[1]) || 30, estilo: "manuscrita", color: "blanco", base: "transparente", uso: "interior", montaje: "pared", instalacion: 0, utilidad: 60 };
    return Object.assign(_asisCalcular("neon", s), { utilidad: 60 });
  }

  function ventaDe(calc) {
    const q = { products: (calc.products || []).map((p, i) => ({ id: "p" + i, desc: p.desc, qty: p.qty, unitPrice: p.unitPrice })),
      routes: (calc.routes || []).map((r, i) => ({ id: "r" + i, routeName: r.routeName, hours: r.hours, rate: r.rate })),
      extras: calc.extras || [], marginPct: calc.marginPct || calc.utilidad || 60, qty: 1 };
    try { return quoteSellTotals(q); } catch (e) { return { venta: 0, mp: 0, ruta: 0, extra: 0 }; }
  }

  function v2OpenCotizarRapido() {
    const old = $("_v2Quick"); if (old) old.remove();
    const ov = document.createElement("div"); ov.id = "_v2Quick";
    ov.style.cssText = "position:fixed;inset:0;background:rgba(2,6,23,.6);display:flex;align-items:center;justify-content:center;z-index:9999;padding:12px;";
    document.body.appendChild(ov);
    let prod = "letrero";
    const st = {
      letrero: { tipo: "neon", d2: "", d3: "60x30" },
      mdf: { d1: 40, d2: 30, d3: 1 },
      termo: { d1: 12, d2: "si", d3: "" },
    };
    const render = () => {
      let calc, campos;
      if (prod === "letrero") {
        campos = `<div class="field-label">Tipo</div><div class="field" style="padding:0 10px;"><select id="qTipo"><option value="neon" ${st.letrero.tipo === "neon" ? "selected" : ""}>Neón LED</option><option value="caja" ${st.letrero.tipo === "caja" ? "selected" : ""}>Caja de luz</option></select></div>
          <div class="field-label">${st.letrero.tipo === "caja" ? "Nombre del negocio" : "Texto del letrero"}</div><div class="field"><input id="qD2" value="${esc(st.letrero.d2)}"></div>
          <div class="field-label">${st.letrero.tipo === "caja" ? "Colores de vinil" : "Medidas ancho x alto (cm)"}</div><div class="field"><input id="qD3" value="${esc(st.letrero.d3)}"></div>`;
        calc = calcLetrero(st.letrero.tipo, st.letrero.d2, st.letrero.d3);
      } else if (prod === "mdf") {
        campos = `<div class="field-label">Ancho (cm)</div><div class="field"><input id="qD1" type="number" value="${st.mdf.d1}"></div>
          <div class="field-label">Alto (cm)</div><div class="field"><input id="qD2" type="number" value="${st.mdf.d2}"></div>
          <div class="field-label">Cantidad</div><div class="field"><input id="qD3" type="number" value="${st.mdf.d3}"></div>`;
        calc = calcMDF(st.mdf.d1, st.mdf.d2, st.mdf.d3);
      } else {
        const mats = buscarMat(/termo|vaso/i);
        campos = `<div class="field-label">Cantidad</div><div class="field"><input id="qD1" type="number" value="${st.termo.d1}"></div>
          <div class="field-label">¿Grabado?</div><div class="field" style="padding:0 10px;"><select id="qD2"><option value="si" ${st.termo.d2 === "si" ? "selected" : ""}>Sí</option><option value="no" ${st.termo.d2 === "no" ? "selected" : ""}>No</option></select></div>
          <div class="field-label">Modelo (catálogo)</div><div class="field" style="padding:0 10px;"><select id="qD3"><option value="">${mats.length ? "El primero del catálogo" : "falta dato"}</option>${mats.map((m) => `<option ${st.termo.d3 === m.desc ? "selected" : ""}>${esc(m.desc)}</option>`).join("")}</select></div>`;
        calc = calcTermo(st.termo.d1, st.termo.d2 === "si", st.termo.d3);
      }
      const tot = calc.totales || ventaDe(calc);
      const venta = tot.venta != null ? tot.venta : 0;
      ov.innerHTML = `<div id="v2Quick" style="background:var(--card);border-radius:16px;width:560px;max-width:100%;max-height:94vh;overflow:auto;padding:16px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><b style="font-size:16px;">⚡ Cotizar rápido</b><button class="btn small" id="qClose">✕</button></div>
        <div style="display:flex;gap:6px;margin-bottom:10px;">
          <button class="btn small ${prod === "letrero" ? "primary" : ""}" data-p="letrero">Letrero</button>
          <button class="btn small ${prod === "mdf" ? "primary" : ""}" data-p="mdf">MDF</button>
          <button class="btn small ${prod === "termo" ? "primary" : ""}" data-p="termo">Termo</button>
        </div>
        ${campos}
        <div class="kpi-box" style="padding:12px;margin-top:12px;">
          <div class="kl">Precio de venta</div>
          <div class="kv" style="font-size:24px;color:var(--accent);">${venta > 0 ? "$" + moneyN(venta) : "falta dato"}</div>
          <div style="font-size:12px;color:var(--muted);">Materiales $${moneyN(tot.mp || 0)} · Mano de obra $${moneyN(tot.ruta || 0)} · Utilidad ${calc.marginPct || calc.utilidad || 60}%</div>
        </div>
        ${(calc.faltan || []).length ? `<div class="v2-falta" style="margin-top:8px;">Falta dato: ${esc((calc.faltan || []).join(", "))}</div>` : ""}
        ${calc.notas && calc.notas.length ? `<div style="font-size:12px;color:var(--muted);margin-top:6px;">${esc(calc.notas.join(" · "))}</div>` : ""}
        ${calc.cobro ? `<div style="font-size:12px;color:var(--muted);margin-top:6px;">${esc(calc.cobro.explicacion)} · ${calc.cobro.cobrar} hoja</div>` : ""}
        <div style="font-size:11px;color:var(--muted);margin-top:8px;">Usa precios y reglas que ya están en la app. En modo prueba no se crea la cotización en la nube.</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;"><button class="btn" id="qCancel">Cerrar</button></div>
      </div>`;
      $("qClose").onclick = $("qCancel").onclick = () => ov.remove();
      ov.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => { prod = b.dataset.p; render(); });
      const bind = (id, fn) => { const el = $(id); if (el) el.onchange = () => { fn(el); render(); }; };
      if (prod === "letrero") {
        bind("qTipo", (el) => { st.letrero.tipo = el.value; });
        bind("qD2", (el) => { st.letrero.d2 = el.value; });
        bind("qD3", (el) => { st.letrero.d3 = el.value; });
      } else if (prod === "mdf") {
        bind("qD1", (el) => { st.mdf.d1 = Number(el.value || 0); });
        bind("qD2", (el) => { st.mdf.d2 = Number(el.value || 0); });
        bind("qD3", (el) => { st.mdf.d3 = Number(el.value || 0); });
      } else {
        bind("qD1", (el) => { st.termo.d1 = Number(el.value || 0); });
        bind("qD2", (el) => { st.termo.d2 = el.value; });
        bind("qD3", (el) => { st.termo.d3 = el.value; });
      }
    };
    render();
  }
  window.v2OpenCotizarRapido = v2OpenCotizarRapido;

  function inyectarMermaCatalogo() {
    const list = $("smMatList");
    if (!list || !db) return;
    if (list.dataset.v2merma) return;
    list.dataset.v2merma = "1";
    const mats = db.settings.materialDB || [];
    list.querySelectorAll(".sec-item").forEach((row) => {
      const title = row.querySelector(".si-title");
      if (!title) return;
      const m = mats.find((x) => x.desc === title.textContent);
      if (!m) return;
      const wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12px;";
      const falta = m.mermaPct == null || m.mermaPct === "";
      wrap.innerHTML = `<span>Merma:</span><input type="number" step="0.1" data-merma-id="${esc(m.id)}" value="${falta ? "" : m.mermaPct}" placeholder="falta dato" style="width:80px;background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:4px 6px;font-family:inherit;"><span>%</span>${falta ? '<span class="v2-falta">falta dato</span>' : ""}`;
      row.querySelector(".si-body").appendChild(wrap);
    });
    list.querySelectorAll("[data-merma-id]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const m = mats.find((x) => x.id === inp.dataset.mermaId);
        if (!m) return;
        m.mermaPct = inp.value === "" ? null : Number(inp.value);
        if (typeof save === "function") save();
      });
    });
  }

  function hook() {
    banner();
    if (typeof renderHoyPage === "function" && !renderHoyPage._v2) {
      const orig = renderHoyPage;
      window.renderHoyPage = function () {
        orig.apply(this, arguments);
        const el = $("hoyContent");
        if (el && db) el.insertAdjacentHTML("afterbegin", kpisHTML());
      };
      window.renderHoyPage._v2 = true;
    }
    if (typeof renderTableroPage === "function" && !renderTableroPage._v2) {
      window.renderTableroPage = function () { renderMundo(); };
      window.renderTableroPage._v2 = true;
    }
    if (typeof _acomodarPiezas === "function" && window.EsmaNest) {
      window._acomodarPiezas = function (pieces, W, H, sep, girar) {
        return EsmaNest.acomodarMaxRects(pieces, W, H, sep, girar);
      };
    }
    if (typeof openNestSim === "function") window.openNestSim = window.openNestSimV2 || openNestSimV2;
    if (typeof _renderSecMateriales === "function" && !_renderSecMateriales._v2) {
      const orig = _renderSecMateriales;
      window._renderSecMateriales = function () {
        orig.apply(this, arguments);
        setTimeout(inyectarMermaCatalogo, 0);
      };
      window._renderSecMateriales._v2 = true;
    }
    if (typeof showSection === "function" && !showSection._v2) {
      const orig = showSection;
      window.showSection = function () {
        orig.apply(this, arguments);
        setTimeout(inyectarMermaCatalogo, 50);
      };
      window.showSection._v2 = true;
    }
    try { if (typeof currentPage !== "undefined" && currentPage === "hoy" && typeof renderHoyPage === "function") renderHoyPage(); } catch (e) {}
    try { if (typeof currentPage !== "undefined" && currentPage === "tablero") renderMundo(); } catch (e) {}
    engancharCotizacion();
  }

  function recientes() {
    try { return JSON.parse(localStorage.getItem("esma_v2_mat_recientes") || "[]"); } catch (e) { return []; }
  }
  function favoritos() {
    try { return JSON.parse(localStorage.getItem("esma_v2_mat_fav") || "[]"); } catch (e) { return []; }
  }
  function recordarMaterial(desc) {
    if (!desc) return;
    const next = [desc].concat(recientes().filter((x) => x !== desc)).slice(0, 8);
    localStorage.setItem("esma_v2_mat_recientes", JSON.stringify(next));
  }
  function grupoMaterial(m) {
    return (m.cat || m.uom || "Otros").trim() || "Otros";
  }

  function ajustarCantidades() {
    document.querySelectorAll("#tbProd tr[data-id]").forEach((tr) => {
      const qty = tr.querySelector('input[data-f="qty"]');
      const pick = tr.querySelector(".matPickerInput");
      if (!qty) return;
      const mat = pick && typeof materialByDesc === "function" ? materialByDesc(pick.value) : null;
      const paso = window.EsmaPlantillas ? EsmaPlantillas.pasoCantidad(mat && mat.uom) : "1";
      qty.step = paso;
      qty.title = paso === "1" ? "Piezas: sube de 1 en 1" : "Este material admite decimales";
    });
  }

  function mejorarPicker(picker) {
    if (!picker || picker.dataset.v2) return;
    picker.dataset.v2 = "1";
    const input = picker.querySelector(".matPickerInput");
    const drop = picker.querySelector(".matPickerDropdown");
    if (!input || !drop) return;
    input.addEventListener("change", () => recordarMaterial(input.value));
    const obs = new MutationObserver(() => {
      if (!drop.classList.contains("open") && drop.parentElement !== document.body) return;
      if (drop.querySelector(".v2-mat-atajos")) return;
      const bar = document.createElement("div");
      bar.className = "v2-mat-atajos";
      const fav = favoritos();
      const rec = recientes();
      const add = (label, desc) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn small";
        b.textContent = label;
        b.onmousedown = (e) => {
          e.preventDefault();
          const opt = Array.from(drop.querySelectorAll(".matPickerOption")).find((o) => o.dataset.val === desc);
          if (opt) opt.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          else { input.value = desc; recordarMaterial(desc); }
        };
        bar.appendChild(b);
      };
      rec.slice(0, 4).forEach((d) => add("Reciente: " + d, d));
      fav.slice(0, 4).forEach((d) => add("★ " + d, d));
      const star = document.createElement("button");
      star.type = "button";
      star.className = "btn small";
      star.textContent = "Marcar favorito";
      star.onmousedown = (e) => {
        e.preventDefault();
        const d = input.value.trim();
        if (!d) return;
        const next = [d].concat(favoritos().filter((x) => x !== d)).slice(0, 12);
        localStorage.setItem("esma_v2_mat_fav", JSON.stringify(next));
      };
      bar.appendChild(star);
      const search = drop.querySelector(".matPickerSearch");
      if (search) drop.insertBefore(bar, search.nextSibling);
      else drop.insertBefore(bar, drop.firstChild);
      drop.querySelectorAll(".matPickerOption").forEach((opt) => {
        opt.addEventListener("mousedown", () => recordarMaterial(opt.dataset.val));
      });
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function plantillasV2() {
    if (!window.EsmaPlantillas || typeof db === "undefined" || !db) return [];
    return EsmaPlantillas.armarPlantillas(db.quotes || []);
  }

  function aplicarPlantilla(q, tpl) {
    q.products = (tpl.products || []).map((r) => ({ id: uid(), matPick: r.matPick || "", desc: r.desc || "", qty: Number(r.qty || 1), unitPrice: Number(r.unitPrice || 0) }));
    q.routes = (tpl.routes || []).map((r) => ({ id: uid(), routeName: r.routeName || "", hours: Number(r.hours || 0), rate: Number(r.rate || 0) }));
    q.extras = (tpl.extras || []).map((r) => ({ id: uid(), label: r.label || "", amount: Number(r.amount || 0) }));
    if (tpl.marginPct != null) q.marginPct = tpl.marginPct;
    q.name = tpl.name;
    if (typeof saveQuote === "function") saveQuote(q);
  }

  function abrirPlantillas(q) {
    const tpls = plantillasV2();
    const guardadas = (db.settings && db.settings.quoteTemplates) || [];
    if (!tpls.length && !guardadas.length) {
      alert((db.quotes || []).length ? "Todavía no hay un producto repetido en al menos 2 cotizaciones." : "Inicia sesión para armar plantillas con las cotizaciones reales.");
      return;
    }
    const lineas = tpls.map((t, i) => `${i + 1}. ${t.name} · ${t.fuentes.length} cotizaciones`).concat(guardadas.map((t, i) => `${tpls.length + i + 1}. ${t.name} (guardada)`));
    const n = Number(prompt("Elige plantilla:\n" + lineas.join("\n"), "1"));
    if (!n) return;
    const tpl = n <= tpls.length ? tpls[n - 1] : guardadas[n - tpls.length - 1];
    if (!tpl) return;
    if (!confirm("¿Cargar \"" + tpl.name + "\"? Luego solo ajustas cantidad, cliente y personalización.")) return;
    aplicarPlantilla(q, tpl);
    if (typeof openQuoteEditorPage === "function") openQuoteEditorPage(q);
  }

  function engancharCotizacion() {
    if (typeof openQuoteEditorPage === "function" && !openQuoteEditorPage._v2uso) {
      const orig = openQuoteEditorPage;
      window.openQuoteEditorPage = function (q) {
        orig.apply(this, arguments);
        setTimeout(() => {
          document.querySelectorAll(".matPicker").forEach(mejorarPicker);
          ajustarCantidades();
          const tools = document.querySelector(".qe-menu-list");
          if (tools && !document.getElementById("btnPlantillaV2")) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "qe-mi";
            b.id = "btnPlantillaV2";
            const tpls = plantillasV2();
            b.innerHTML = `<b>Plantillas de lo que ya se cotizó</b><span>${tpls.length ? tpls.map((t) => t.name).join(" · ") : "Se arman al iniciar sesión, con precios de cotizaciones reales"}</span>`;
            b.onclick = () => abrirPlantillas(q);
            tools.appendChild(b);
          }
        }, 30);
      };
      window.openQuoteEditorPage._v2uso = true;
    }
    if (typeof createMatPicker === "function" && !createMatPicker._v2) {
      const orig = createMatPicker;
      window.createMatPicker = function () {
        const picker = orig.apply(this, arguments);
        setTimeout(() => { mejorarPicker(picker); ajustarCantidades(); }, 0);
        const input = picker.querySelector(".matPickerInput");
        if (input) input.addEventListener("change", () => setTimeout(ajustarCantidades, 0));
        return picker;
      };
      window.createMatPicker._v2 = true;
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(hook, 0));
  else setTimeout(hook, 0);
  window.addEventListener("load", () => setTimeout(hook, 50));
})();
