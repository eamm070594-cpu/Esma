/**
 * Simulador de hoja v2: DXF, foto, zoom, arrastre y acomodo sin traslapes.
 */
(function () {
  "use strict";

  function esc(s) { return typeof escapeHTML === "function" ? escapeHTML(s) : String(s ?? ""); }
  function moneyN(n) { return typeof money === "function" ? money(n) : String(n); }
  function fmtCm(n) {
    const x = Math.round(Number(n) * 10) / 10;
    return Number.isFinite(x) ? String(x) : "falta dato";
  }
  function textoPaso(st) {
    if (st.procesando) return st.fotoMsg || "Procesando silueta…";
    if (st.fotoPaso === 2) return "Paso 2: da un clic sobre la pieza.";
    if (st.fotoPaso === 3) return "Paso 3: revisa la silueta y escribe el ancho real.";
    if (st.fotoPaso === 4) return "Paso 4: la pieza ya está en la hoja. Quedó marcada.";
    return "Paso 1: sube la foto del cliente.";
  }

  function ptsRotados(pts, w0, rot) {
    if (!pts) return null;
    if (!rot) return pts;
    return pts.map(([x, y]) => [y, w0 - x]);
  }

  function pathLocal(pts, huecos, h) {
    if (!pts || !pts.length) return "";
    const flip = (arr) => arr.map((pt, i) => (i ? "L" : "M") + pt[0].toFixed(2) + " " + (h - pt[1]).toFixed(2)).join(" ") + " Z";
    return flip(pts) + " " + (huecos || []).map(flip).join(" ");
  }

  function openNestSimV2(onAdd) {
    const old = document.getElementById("_nestModal"); if (old) old.remove();
    const mats = (db.settings.materialDB || []).filter((m) => /hoja|acr[ií]l|mdf|melamina|trovicel|l[aá]mina|alumin/i.test((m.uom || "") + " " + (m.desc || "") + " " + (m.cat || "")));
    const st = {
      mat: mats[0] ? mats[0].desc : "",
      W: 122, H: 244, sep: 0.5, girar: true,
      merma: 10,
      piezas: [],
      layout: [],
      unidadDxf: "",
      dxfInfo: "",
      foto: null,
      fotoMsg: "",
      fotoPaso: 1,
      procesando: false,
      recorte: null,
      anchoFoto: 40,
      cantFoto: 1,
      piezaNueva: -1,
      hover: -1,
      zoom: 1,
      panX: 0,
      panY: 0,
      sel: -1,
    };
    const setMat = (d) => {
      st.mat = d;
      if (typeof _hojaDeMaterial === "function") { const h = _hojaDeMaterial(d); st.W = h.w; st.H = h.h; }
      const m = typeof materialByDesc === "function" ? materialByDesc(d) : null;
      if (m && m.mermaPct != null && m.mermaPct !== "") st.merma = Number(m.mermaPct);
    };
    setMat(st.mat);

    const ov = document.createElement("div");
    ov.id = "_nestModal";
    ov.style.cssText = "position:fixed;inset:0;background:rgba(2,6,23,.6);display:flex;align-items:stretch;justify-content:center;z-index:9999;padding:8px;";
    document.body.appendChild(ov);

    function acomodar() {
      const pz = st.piezas.filter((p) => p.w > 0 && p.h > 0 && p.qty > 0);
      const r = EsmaNest.acomodarMaxRects(pz, st.W, st.H, st.sep, st.girar);
      st.layout = [];
      r.hojas.forEach((h, hi) => h.piezas.forEach((p) => {
        const src = pz[p.src] || pz[p.color] || {};
        st.layout.push({
          hoja: hi, x: p.x, y: p.y, w: p.w, h: p.h, rot: !!p.rot,
          label: p.label, color: p.color, src: p.src,
          areaCm2: src.areaCm2 != null ? src.areaCm2 : p.w * p.h,
          pts: ptsRotados(src.pts, src.w, !!p.rot),
          huecos: (src.huecos || []).map((hh) => ptsRotados(hh, src.w, !!p.rot)),
          img: src.img || null,
          w0: src.w,
        });
      }));
      st.imposibles = r.imposibles || [];
      st.hojasN = Math.max(1, r.hojas.length);
    }

    function resultadoActual() {
      const hojas = [];
      const n = Math.max(1, ...(st.layout.map((p) => p.hoja + 1)), 1);
      for (let i = 0; i < n; i++) hojas.push({ piezas: st.layout.filter((p) => p.hoja === i), usedY: 0 });
      hojas.forEach((h) => { h.usedY = h.piezas.reduce((a, p) => Math.max(a, p.y + p.h), 0); });
      const areaPiezas = st.layout.reduce((a, p) => a + (p.areaCm2 || p.w * p.h), 0);
      return { hojas, imposibles: st.imposibles || [], areaPiezas };
    }

    function choca(pieza, otras) {
      const s = Number(st.sep) || 0;
      if (pieza.x < -1e-6 || pieza.y < -1e-6 || pieza.x + pieza.w > st.W + 1e-6 || pieza.y + pieza.h > st.H + 1e-6) return true;
      return otras.some((B) => pieza.x < B.x + B.w + s - 1e-6 && pieza.x + pieza.w + s > B.x + 1e-6 && pieza.y < B.y + B.h + s - 1e-6 && pieza.y + pieza.h + s > B.y + 1e-6);
    }

    const render = () => {
      if (!st.layout.length && st.piezas.length) acomodar();
      const r = resultadoActual();
      const m = typeof materialByDesc === "function" ? materialByDesc(st.mat) : null;
      const precio = m ? Number(m.cost || 0) : 0;
      const c = EsmaNest.cobroNuevo(r, st.W, st.H, st.merma);
      const costo = c.cobrar * precio;
      const tras = EsmaNest.hayTraslape(r.hojas, st.sep);

      ov.innerHTML = `<div style="background:var(--card);border-radius:16px;width:min(1280px,100%);height:min(96vh,100%);display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);">
        <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--border);">
          <div style="font-size:16px;font-weight:900;flex:1;">📐 Acomodo de hoja (v2)</div>
          <button class="btn small" id="_nsClose">✕</button>
        </div>
        <div style="display:grid;grid-template-columns:minmax(280px,340px) minmax(0,1fr);gap:12px;padding:10px 14px;overflow:hidden;flex:1;min-height:0;" class="quote-editor-grid">
          <div style="overflow:auto;min-height:0;">
            <div class="field-label">Material</div>
            <div class="field" style="padding:0 10px;"><select id="_nsMat" style="background:transparent;border:none;width:100%;padding:8px 0;font-family:inherit;">
              ${mats.map((mm) => `<option ${mm.desc === st.mat ? "selected" : ""}>${esc(mm.desc)}</option>`).join("")}</select></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
              <div><div class="field-label">Hoja ancho (cm)</div><div class="field"><input id="_nsW" type="number" value="${st.W}"></div></div>
              <div><div class="field-label">Hoja largo (cm)</div><div class="field"><input id="_nsH" type="number" value="${st.H}"></div></div>
              <div><div class="field-label">Separación (cm)</div><div class="field"><input id="_nsSep" type="number" step="0.1" value="${st.sep}"></div></div>
              <div><div class="field-label">Merma (%)</div><div class="field"><input id="_nsMerma" type="number" step="0.1" value="${st.merma}"></div></div>
            </div>
            <div style="font-size:11px;color:var(--muted);margin-top:4px;">Merma por defecto 10%, la misma del simulador anterior. Cámbiala aquí o en Catálogo.</div>
            <label style="display:flex;gap:6px;align-items:center;font-size:12px;margin-top:8px;"><input type="checkbox" id="_nsGirar" ${st.girar ? "checked" : ""}> Permitir girar</label>

            <div class="field-label" style="margin-top:10px;">Piezas</div>
            <table style="width:100%;font-size:12px;border-collapse:collapse;">
              <tr style="color:var(--muted);"><th align="left">Nombre</th><th>Ancho</th><th>Alto</th><th>Cant.</th><th></th></tr>
              ${st.piezas.map((p, i) => `<tr id="_nsPieza${i}" class="${st.piezaNueva === i ? "v2-pieza-nueva" : ""}" data-npick="${i}">
                <td><input data-np="${i}" data-f="label" value="${escapeAttr(p.label || "")}" style="width:100%;"></td>
                <td><input data-np="${i}" data-f="w" type="number" value="${p.w}" style="width:54px;"></td>
                <td><input data-np="${i}" data-f="h" type="number" value="${p.h}" style="width:54px;"></td>
                <td><input data-np="${i}" data-f="qty" type="number" value="${p.qty}" style="width:42px;"></td>
                <td><button class="btn small danger" data-npdel="${i}">✕</button></td></tr>
                <tr class="${st.piezaNueva === i ? "v2-pieza-nueva" : ""}"><td colspan="5" style="font-size:12px;font-weight:800;">Caja ${fmtCm(p.w)} × ${fmtCm(p.h)} cm</td></tr>
                <tr><td colspan="5" style="font-size:11px;color:var(--muted);">${esc(p.medida || ((p.forma || "rect") + " · área " + Math.round(p.areaCm2 || p.w * p.h) + " cm²"))}</td></tr>`).join("") || `<tr><td colspan="5" style="color:var(--muted);">Sin piezas. Agrega un rectángulo, un DXF o una foto.</td></tr>`}
            </table>
            <button class="btn small" id="_nsAdd" style="margin-top:6px;">＋ Rectángulo</button>
            <button class="btn small primary" id="_nsNest" style="margin-top:6px;">Acomodar solo</button>

            <div class="field-label" style="margin-top:10px;">Importar DXF</div>
            <input type="file" id="_nsDxf" accept=".dxf" style="font-size:12px;">
            <div style="display:flex;gap:6px;align-items:center;margin-top:4px;font-size:12px;">Unidad
              <select id="_nsUnidad"><option value="">La del archivo</option><option value="mm" ${st.unidadDxf === "mm" ? "selected" : ""}>mm</option><option value="cm" ${st.unidadDxf === "cm" ? "selected" : ""}>cm</option><option value="in" ${st.unidadDxf === "in" ? "selected" : ""}>pulgadas</option></select>
            </div>
            <div style="font-size:11px;color:var(--muted);">${esc(st.dxfInfo || "Si el DXF no trae unidades, se leen milímetros. Revisa las medidas de cada pieza.")}</div>

            <div class="field-label" style="margin-top:10px;">Foto del cliente</div>
            <div class="v2-pasos" id="_nsPasos">${[1, 2, 3, 4].map((n) => `<span class="${st.fotoPaso === n ? "on" : st.fotoPaso > n ? "ok" : ""}">${n}<br>${["Subir", "Clic", "Revisar", "Hoja"][n - 1]}</span>`).join("")}</div>
            <div id="_nsFotoPaso" style="font-size:12px;font-weight:800;margin-bottom:4px;">${esc(textoPaso(st))}</div>
            <input type="file" id="_nsFoto" accept="image/*" style="font-size:12px;" ${st.procesando ? "disabled" : ""}>
            <div id="_nsFotoBox"></div>
            <div style="font-size:11px;color:var(--muted);">${esc(st.fotoMsg || "Paso 1: sube la foto de la pieza.")}</div>

            <div class="kpi-box" style="padding:10px;margin-top:10px;">
              <div class="kl">Área de piezas</div><div>Siluetas ${Math.round(c.areaPiezas || 0)} cm² · real ${c.aprov}%</div>
              <div>Cajas ${Math.round(c.areaCaja || 0)} cm² · a cobrar ${c.aprovCobrar}%</div>
              <div class="kl" style="margin-top:6px;">Recomendado a cobrar</div>
              <div class="kv" style="font-size:22px;color:var(--accent);">${c.cobrar} hoja</div>
              <div style="font-size:12px;color:var(--muted);margin-top:4px;">${esc(c.explicacion)}</div>
              ${tras ? `<div style="color:var(--red);font-weight:800;margin-top:6px;">Hay piezas encimadas. Pulsa Acomodar solo.</div>` : `<div style="color:var(--green);font-size:12px;margin-top:6px;">Sin traslapes. Separación ${st.sep} cm.</div>`}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;min-width:0;min-height:0;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
              <button class="btn small" id="_nsZm">−</button>
              <button class="btn small" id="_nsZp">+</button>
              <button class="btn small" id="_nsZf">Ajustar</button>
              <button class="btn small" id="_nsRot">Girar 90°</button>
              <span style="font-size:12px;color:var(--muted);">Rueda o pellizco: zoom. Arrastra el fondo: mover vista. Arrastra una pieza: acomodarla a mano.</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:6px;">
              <div class="kpi-box" style="padding:8px;"><div class="kl">Hojas usadas</div><div class="kv">${c.completas}</div></div>
              <div class="kpi-box" style="padding:8px;"><div class="kl">Costo material</div><div class="kv" style="color:var(--accent);">$${moneyN(costo)}</div></div>
              <div class="kpi-box" style="padding:8px;"><div class="kl">Aprovechamiento real</div><div class="kv">${c.aprov}%</div><div style="font-size:11px;color:var(--muted);">Área de las siluetas. Solo informa.</div></div>
              <div class="kpi-box" style="padding:8px;"><div class="kl">Aprovechamiento a cobrar</div><div class="kv">${c.aprovCobrar}%</div><div style="font-size:11px;color:var(--muted);">Cada figura cuenta como su caja. El costo usa este número y los sobrantes que no se reutilizan.</div></div>
            </div>
            ${(st.imposibles || []).length ? `<div style="color:var(--red);font-size:12px;font-weight:700;">⚠️ ${st.imposibles.length} pieza(s) no caben en la hoja.</div>` : ""}
            <div id="_nsVista" style="flex:1;min-height:280px;overflow:hidden;background:#e2e8f0;border-radius:8px;position:relative;">
              <canvas id="_nsCanvas" style="width:100%;height:100%;display:block;touch-action:none;cursor:grab;"></canvas>
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:10px 14px;border-top:1px solid var(--border);">
          <button class="btn" id="_nsCancel">Cerrar</button>
          <button class="btn primary" id="_nsOk" ${!m || !c.cobrar || tras ? "disabled" : ""}>Agregar · ${c.cobrar} hoja = $${moneyN(costo)}</button>
        </div>
      </div>`;

      const $n = (id) => document.getElementById(id);
      $n("_nsClose").onclick = $n("_nsCancel").onclick = () => ov.remove();
      $n("_nsMat").onchange = (e) => { setMat(e.target.value); acomodar(); render(); };
      [["_nsW", "W"], ["_nsH", "H"], ["_nsSep", "sep"], ["_nsMerma", "merma"]].forEach(([id, k]) => {
        $n(id).onchange = (e) => { st[k] = Number(e.target.value || 0); acomodar(); render(); };
      });
      $n("_nsGirar").onchange = (e) => { st.girar = e.target.checked; acomodar(); render(); };
      ov.querySelectorAll("[data-np]").forEach((el) => el.onchange = () => {
        const p = st.piezas[Number(el.dataset.np)];
        const f = el.dataset.f;
        p[f] = f === "label" ? el.value : Number(el.value || 0);
        if ((f === "w" || f === "h") && (!p.forma || p.forma === "rect")) p.areaCm2 = p.w * p.h;
        acomodar(); render();
      });
      ov.querySelectorAll("[data-npdel]").forEach((b) => b.onclick = () => { st.piezas.splice(Number(b.dataset.npdel), 1); acomodar(); render(); });
      $n("_nsAdd").onclick = () => { st.piezas.push({ label: "Rectángulo", w: 20, h: 20, qty: 1, areaCm2: 400, forma: "rect" }); acomodar(); render(); };
      $n("_nsNest").onclick = () => { acomodar(); render(); };
      $n("_nsUnidad").onchange = (e) => { st.unidadDxf = e.target.value; };
      $n("_nsDxf").onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const r = EsmaDxf.piezasDesdeDXF(await f.text(), f.name.replace(/\.dxf$/i, ""), st.unidadDxf || undefined);
          r.piezas.forEach((p) => {
            p.medida = `Leído: ${p.w} × ${p.h} cm · área ${p.areaCm2} cm² · unidad ${r.unidad}`;
            st.piezas.push(p);
          });
          st.dxfInfo = `${f.name}: ${r.piezas.length} pieza(s), unidad ${r.unidad}. Revisa ancho × alto.`;
          acomodar(); render();
        } catch (err) { alert(err.message || "No se pudo leer el DXF"); }
      };
      $n("_nsFoto").onchange = (e) => {
        const f = e.target.files[0]; if (!f || st.procesando) return;
        const img = new Image();
        img.onload = () => {
          st.foto = img;
          st.recorte = null;
          st.fotoPaso = 2;
          st.fotoMsg = "Paso 2: da un clic sobre la pieza. Un solo clic.";
          render();
        };
        img.src = URL.createObjectURL(f);
      };
      ov.querySelectorAll("[data-npick]").forEach((row) => {
        row.onclick = (ev) => {
          if (ev.target.closest("input,button")) return;
          const i = Number(row.dataset.npick);
          const idx = st.layout.findIndex((p) => p.src === i || (st.piezas[i] && p.label === st.piezas[i].label));
          st.sel = idx;
          st.piezaNueva = i;
          dibujar();
        };
      });
      $n("_nsZm").onclick = () => { st.zoom = Math.max(0.4, st.zoom / 1.2); dibujar(); };
      $n("_nsZp").onclick = () => { st.zoom = Math.min(8, st.zoom * 1.2); dibujar(); };
      $n("_nsZf").onclick = () => { st.zoom = 1; st.panX = 0; st.panY = 0; dibujar(); };
      $n("_nsRot").onclick = () => {
        if (st.sel < 0 || !st.layout[st.sel]) return;
        const p = st.layout[st.sel];
        const prev = { w: p.w, h: p.h, rot: p.rot, pts: p.pts, huecos: p.huecos };
        const nw = p.h, nh = p.w;
        p.w = nw; p.h = nh; p.rot = !p.rot;
        p.pts = ptsRotados(p.pts, prev.w, true);
        p.huecos = (p.huecos || []).map((hh) => ptsRotados(hh, prev.w, true));
        const otras = st.layout.filter((q, i) => i !== st.sel && q.hoja === p.hoja);
        if (choca(p, otras)) { Object.assign(p, prev); alert("Así se encima con otra pieza."); }
        render();
      };
      $n("_nsOk").onclick = () => {
        const resumen = st.piezas.filter((p) => p.w && p.h && p.qty).map((p) => `${p.qty}× ${p.w}×${p.h}`).join(", ");
        onAdd({ id: uid(), matPick: st.mat, desc: `${st.mat} · piezas: ${resumen} cm`, qty: c.cobrar, unitPrice: precio,
          nest: { W: st.W, H: st.H, sep: st.sep, merma: st.merma, modo: "recomendado", piezas: st.piezas, resumen } });
        ov.remove();
      };
      if (st.foto || st.fotoPaso > 1) pintarFoto(st.foto);
      requestAnimationFrame(() => {
        ajustarCanvas(); dibujar(); bindCanvas();
        if (st.piezaNueva >= 0) {
          const row = document.getElementById("_nsPieza" + st.piezaNueva);
          if (row) row.scrollIntoView({ block: "nearest" });
        }
      });
    };

    let vista = { escala: 1, ox: 0, oy: 0 };
    function ajustarCanvas() {
      const cv = document.getElementById("_nsCanvas");
      const box = document.getElementById("_nsVista");
      if (!cv || !box) return;
      cv.width = Math.max(320, box.clientWidth);
      cv.height = Math.max(280, box.clientHeight);
    }
    function dibujar() {
      const cv = document.getElementById("_nsCanvas");
      if (!cv) return;
      const ctx = cv.getContext("2d");
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "#e2e8f0"; ctx.fillRect(0, 0, cv.width, cv.height);
      const hojas = Math.max(1, st.hojasN || 1);
      const margen = 16;
      const escala0 = Math.min((cv.width - margen * 2) / st.W, (cv.height - margen * 2) / (st.H * hojas + 12 * (hojas - 1)));
      const escala = escala0 * st.zoom;
      const ox = (cv.width - st.W * escala) / 2 + st.panX;
      let oy = margen + st.panY;
      vista = { escala, ox, oy };
      const colores = ["#2563eb", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
      for (let hi = 0; hi < hojas; hi++) {
        ctx.fillStyle = "#fff";
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 2;
        ctx.fillRect(ox, oy, st.W * escala, st.H * escala);
        ctx.strokeRect(ox, oy, st.W * escala, st.H * escala);
        st.layout.filter((p) => p.hoja === hi).forEach((p) => {
          const idx = st.layout.indexOf(p);
          const x = ox + p.x * escala, y = oy + p.y * escala, w = p.w * escala, h = p.h * escala;
          ctx.save();
          ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
          if (p.img) {
            const im = imagenCache(p.img);
            if (im && im.complete) ctx.drawImage(im, x, y, w, h);
          } else if (p.pts && p.pts.length) {
            ctx.fillStyle = colores[(p.color || 0) % colores.length] + "55";
            ctx.strokeStyle = colores[(p.color || 0) % colores.length];
            ctx.beginPath();
            p.pts.forEach((pt, i) => {
              const px = x + pt[0] * escala, py = y + (p.h - pt[1]) * escala;
              if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
            });
            ctx.closePath(); ctx.fill(); ctx.stroke();
          } else {
            ctx.fillStyle = colores[(p.color || 0) % colores.length] + "44";
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = colores[(p.color || 0) % colores.length];
            ctx.strokeRect(x, y, w, h);
          }
          ctx.restore();
          if (idx === st.sel || idx === st.hover) { ctx.strokeStyle = "#0f766e"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); }
        });
        const marcada = st.layout[st.sel] || st.layout[st.hover];
        if (marcada && marcada.hoja === hi) {
          const txt = (marcada.label || "Pieza") + " · " + fmtCm(marcada.w) + "×" + fmtCm(marcada.h) + " cm";
          ctx.font = "13px sans-serif";
          const tw = ctx.measureText(txt).width + 12;
          let lx = ox + marcada.x * escala;
          let ly = oy + marcada.y * escala - 8;
          if (ly < oy + 16) ly = oy + marcada.y * escala + marcada.h * escala + 18;
          if (lx + tw > ox + st.W * escala) lx = ox + st.W * escala - tw;
          ctx.fillStyle = "rgba(15,23,42,.88)";
          ctx.fillRect(lx, ly - 16, tw, 20);
          ctx.fillStyle = "#fff";
          ctx.fillText(txt, lx + 6, ly - 2);
        }
        oy += st.H * escala + 12;
      }
    }
    const imgs = {};
    function imagenCache(src) {
      if (!imgs[src]) { const im = new Image(); im.onload = () => dibujar(); im.src = src; imgs[src] = im; }
      return imgs[src];
    }

    function bindCanvas() {
      const cv = document.getElementById("_nsCanvas");
      if (!cv) return;
      let modo = null, last = null, pieza0 = null;
      const hojaEn = (mx, my) => {
        const hojas = Math.max(1, st.hojasN || 1);
        for (let hi = 0; hi < hojas; hi++) {
          const oy = vista.oy + hi * (st.H * vista.escala + 12);
          if (my >= oy && my <= oy + st.H * vista.escala && mx >= vista.ox && mx <= vista.ox + st.W * vista.escala) {
            return { hi, x: (mx - vista.ox) / vista.escala, y: (my - oy) / vista.escala };
          }
        }
        return null;
      };
      cv.onwheel = (ev) => {
        ev.preventDefault();
        st.zoom = Math.max(0.4, Math.min(8, st.zoom * (ev.deltaY < 0 ? 1.1 : 0.9)));
        dibujar();
      };
      cv.onpointerdown = (ev) => {
        cv.setPointerCapture(ev.pointerId);
        const rect = cv.getBoundingClientRect();
        const mx = (ev.clientX - rect.left) * (cv.width / rect.width);
        const my = (ev.clientY - rect.top) * (cv.height / rect.height);
        const hit = hojaEn(mx, my);
        st.sel = -1;
        if (hit) {
          for (let i = st.layout.length - 1; i >= 0; i--) {
            const p = st.layout[i];
            if (p.hoja === hit.hi && hit.x >= p.x && hit.x <= p.x + p.w && hit.y >= p.y && hit.y <= p.y + p.h) {
              st.sel = i; modo = "pieza"; pieza0 = { x: p.x, y: p.y, hx: hit.x, hy: hit.y }; break;
            }
          }
        }
        if (st.sel < 0) { modo = "pan"; last = { x: ev.clientX, y: ev.clientY }; }
        dibujar();
      };
      cv.onpointermove = (ev) => {
        if (!modo) {
          const rect = cv.getBoundingClientRect();
          const mx = (ev.clientX - rect.left) * (cv.width / rect.width);
          const my = (ev.clientY - rect.top) * (cv.height / rect.height);
          const hit = hojaEn(mx, my);
          let hover = -1;
          if (hit) {
            for (let i = st.layout.length - 1; i >= 0; i--) {
              const p = st.layout[i];
              if (p.hoja === hit.hi && hit.x >= p.x && hit.x <= p.x + p.w && hit.y >= p.y && hit.y <= p.y + p.h) { hover = i; break; }
            }
          }
          if (hover !== st.hover) { st.hover = hover; dibujar(); }
          return;
        }
        if (modo === "pan" && last) {
          st.panX += ev.clientX - last.x; st.panY += ev.clientY - last.y;
          last = { x: ev.clientX, y: ev.clientY }; dibujar(); return;
        }
        if (modo === "pieza" && st.sel >= 0 && pieza0) {
          const rect = cv.getBoundingClientRect();
          const mx = (ev.clientX - rect.left) * (cv.width / rect.width);
          const my = (ev.clientY - rect.top) * (cv.height / rect.height);
          const p = st.layout[st.sel];
          const hit = hojaEn(mx, my);
          if (!hit || hit.hi !== p.hoja) return;
          const nx = pieza0.x + (hit.x - pieza0.hx);
          const ny = pieza0.y + (hit.y - pieza0.hy);
          const prueba = { ...p, x: nx, y: ny };
          const otras = st.layout.filter((q, i) => i !== st.sel && q.hoja === p.hoja);
          if (!choca(prueba, otras)) { p.x = nx; p.y = ny; }
          dibujar();
        }
      };
      cv.onpointerup = () => { modo = null; pieza0 = null; };
    }

    function pintarFoto(img) {
      const box = document.getElementById("_nsFotoBox");
      if (!box) return;
      if (st.fotoPaso === 3 && st.recorte) {
        const med = st.anchoFoto > 0 ? EsmaCutout.medidas(st.recorte, st.anchoFoto) : null;
        box.innerHTML = `<div style="margin-top:6px;padding:8px;border:1px solid var(--border);border-radius:10px;background:repeating-conic-gradient(#e2e8f0 0% 25%, #fff 0% 50%) 50% / 14px 14px;">
            <div id="_nsPrev" style="display:flex;justify-content:center;"></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:end;">
            <label style="font-size:12px;">Ancho real (cm)<br><input id="_nsAnchoFoto" type="number" value="${st.anchoFoto}" style="width:80px;"></label>
            <div style="font-size:12px;">Alto calculado<br><b id="_nsAltoFoto">${med ? fmtCm(med.h) + " cm" : "falta dato"}</b></div>
            <label style="font-size:12px;">Cant.<br><input id="_nsCantFoto" type="number" value="${st.cantFoto}" style="width:56px;"></label>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button class="btn small primary" id="_nsUsarFoto">Usar esta silueta</button>
            <button class="btn small" id="_nsOtraFoto">Volver a intentar</button>
          </div>`;
        const prev = document.getElementById("_nsPrev");
        st.recorte.canvas.style.width = "100%";
        st.recorte.canvas.style.maxWidth = "280px";
        st.recorte.canvas.style.height = "auto";
        prev.appendChild(st.recorte.canvas);
        document.getElementById("_nsAnchoFoto").oninput = (e) => {
          st.anchoFoto = Number(e.target.value || 0);
          const m2 = st.anchoFoto > 0 ? EsmaCutout.medidas(st.recorte, st.anchoFoto) : null;
          document.getElementById("_nsAltoFoto").textContent = m2 ? fmtCm(m2.h) + " cm" : "falta dato";
        };
        document.getElementById("_nsCantFoto").onchange = (e) => { st.cantFoto = Math.max(1, Number(e.target.value || 1)); };
        document.getElementById("_nsOtraFoto").onclick = () => {
          st.recorte = null;
          st.fotoPaso = 2;
          st.fotoMsg = "Paso 2: da un clic sobre la pieza.";
          render();
        };
        document.getElementById("_nsUsarFoto").onclick = () => confirmarSilueta();
        return;
      }
      if (!img) { box.innerHTML = ""; return; }
      box.innerHTML = `<div style="position:relative;margin-top:6px;">
          <canvas id="_nsFotoCv" style="width:100%;max-width:280px;border:1px solid var(--border);border-radius:8px;cursor:${st.procesando ? "wait" : "crosshair"};"></canvas>
          ${st.procesando ? `<div style="margin-top:6px;font-size:12px;font-weight:800;">${esc(st.fotoMsg || "Procesando silueta…")}</div><div class="v2-prog"><i></i></div>` : ""}
        </div>
        <div style="margin-top:6px;"><button class="btn small" id="_nsFondo" ${st.procesando ? "disabled" : ""}>Fondo plano</button></div>`;
      const cv = document.getElementById("_nsFotoCv");
      const escale = Math.min(1, 280 / img.width);
      cv.width = Math.round(img.width * escale);
      cv.height = Math.round(img.height * escale);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      const procesar = async (fn) => {
        if (st.procesando) return;
        st.procesando = true;
        const primera = !(EsmaCutout.modeloListo && EsmaCutout.modeloListo());
        st.fotoMsg = primera && fn === "clic" ? "Cargando el modelo… la primera vez tarda unos segundos." : "Procesando silueta…";
        render();
        try {
          const rec = fn === "clic" ? await st._clicFoto : EsmaCutout.recortarFondoPlano(img);
          st.recorte = rec;
          st.fotoPaso = 3;
          st.fotoMsg = "Paso 3: revisa el contorno. Si está bien, escribe el ancho y pulsa Usar esta silueta.";
        } catch (err) {
          st.fotoPaso = 2;
          st.fotoMsg = err.message || "No se pudo recortar. Vuelve a dar clic sobre la pieza.";
        }
        st.procesando = false;
        st._clicFoto = null;
        render();
      };
      cv.onclick = (ev) => {
        if (st.procesando || st.fotoPaso !== 2) return;
        const rect = cv.getBoundingClientRect();
        const nx = (ev.clientX - rect.left) / rect.width;
        const ny = (ev.clientY - rect.top) / rect.height;
        st._clicFoto = EsmaCutout.recortarClic(img, nx, ny);
        procesar("clic");
      };
      const fondo = document.getElementById("_nsFondo");
      if (fondo) fondo.onclick = () => procesar("fondo");
    }

    function confirmarSilueta() {
      if (!st.recorte || st.procesando) return;
      const inp = document.getElementById("_nsAnchoFoto");
      if (inp) st.anchoFoto = Number(inp.value || 0);
      const cantInp = document.getElementById("_nsCantFoto");
      if (cantInp) st.cantFoto = Math.max(1, Number(cantInp.value || 1));
      const ancho = Number(st.anchoFoto || 0);
      const cant = Math.max(1, Number(st.cantFoto || 1));
      if (!(ancho > 0)) { alert("Escribe el ancho real en cm."); return; }
      const med = EsmaCutout.medidas(st.recorte, ancho);
      st.piezas.push({
        label: "Silueta", w: med.w, h: med.h, qty: cant, areaCm2: med.areaCm2, forma: "foto",
        img: st.recorte.canvas.toDataURL("image/png"),
        medida: `Caja ${fmtCm(med.w)} × ${fmtCm(med.h)} cm · área de silueta ${med.areaCm2} cm² · ${cant} copia(s)`,
      });
      st.piezaNueva = st.piezas.length - 1;
      st.fotoPaso = 4;
      st.fotoMsg = "Paso 4: la silueta quedó en la hoja y en la lista, marcada.";
      st.recorte = null;
      acomodar();
      st.sel = -1;
      for (let i = st.layout.length - 1; i >= 0; i--) {
        if (st.layout[i].src === st.piezaNueva) { st.sel = i; break; }
      }
      if (st.sel < 0) st.sel = st.layout.length - 1;
      render();
    }

    render();
  }

  window.openNestSimV2 = openNestSimV2;
})();
