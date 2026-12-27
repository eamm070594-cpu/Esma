/**
 * Simulador de hoja v2: DXF, foto, rectángulos a mano y acomodo automático.
 */
(function () {
  "use strict";

  function esc(s) { return typeof escapeHTML === "function" ? escapeHTML(s) : String(s ?? ""); }
  function moneyN(n) { return typeof money === "function" ? money(n) : String(n); }
  function mermaDe(desc) {
    const m = typeof materialByDesc === "function" ? materialByDesc(desc) : null;
    if (m && m.mermaPct != null && m.mermaPct !== "") return Number(m.mermaPct);
    return null;
  }

  function pathDe(p) {
    if (p.pts && p.pts.length) {
      const d = p.pts.map((pt, i) => (i ? "L" : "M") + pt[0] + " " + pt[1]).join(" ") + " Z";
      const huecos = (p.huecos || []).map((h) => h.map((pt, i) => (i ? "L" : "M") + pt[0] + " " + pt[1]).join(" ") + " Z").join(" ");
      return d + " " + huecos;
    }
    return null;
  }

  function dibujarHoja(sheet, W, H, idx, piezasCat) {
    const escale = 520 / Math.max(W, H);
    const colores = ["#2563eb", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
    const cuerpos = (sheet.piezas || []).map((p) => {
      const c = colores[(p.color || 0) % colores.length];
      const src = piezasCat && piezasCat[p.color];
      const forma = pathDe(p) || (src && pathDe(src));
      const label = esc(p.label || "") + (p.rot ? " ↻" : "");
      if (p.img) {
        return `<image href="${p.img}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" preserveAspectRatio="none"/>
          <text x="${p.x + p.w / 2}" y="${p.y + 4}" font-size="3.2" text-anchor="middle" fill="#0f172a">${Math.round(p.w)}×${Math.round(p.h)}</text>`;
      }
      if (forma) {
        return `<g transform="translate(${p.x} ${p.y}) ${p.rot ? `translate(${p.w} 0) rotate(90)` : ""}">
          <path d="${forma}" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width="0.6" fill-rule="evenodd"/>
        </g>
        <text x="${p.x + p.w / 2}" y="${p.y + p.h / 2}" font-size="3.4" text-anchor="middle" fill="${c}" font-weight="700">${label}</text>`;
      }
      return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="0.6"/>
        <text x="${p.x + p.w / 2}" y="${p.y + p.h / 2}" font-size="3.4" text-anchor="middle" fill="${c}" font-weight="700">${label}</text>
        <text x="${p.x + p.w / 2}" y="${p.y + p.h / 2 + 5}" font-size="3" text-anchor="middle" fill="${c}">${Math.round(p.w)}×${Math.round(p.h)} cm</text>`;
    }).join("");
    return `<div style="margin-bottom:10px;">
      <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">Hoja ${idx + 1} · ${(sheet.piezas || []).length} pieza(s)</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${Math.round(W * escale)}px;background:#f8fafc;border:2px solid #94a3b8;border-radius:4px;display:block;">
        ${cuerpos}
      </svg></div>`;
  }

  function openNestSimV2(onAdd) {
    const old = document.getElementById("_nestModal"); if (old) old.remove();
    const mats = (db.settings.materialDB || []).filter((m) => /hoja|acr[ií]l|mdf|melamina|trovicel|l[aá]mina|alumin/i.test((m.uom || "") + " " + (m.desc || "") + " " + (m.cat || "")));
    const st = {
      mat: mats[0] ? mats[0].desc : "",
      W: 122, H: 244, sep: 0.5, girar: true,
      piezas: [{ label: "Pieza", w: 80, h: 40, qty: 1, areaCm2: 3200, forma: "rect" }],
      vista: "auto",
      manual: [],
      foto: null,
      fotoMsg: "",
    };
    const setMat = (d) => { st.mat = d; if (typeof _hojaDeMaterial === "function") { const h = _hojaDeMaterial(d); st.W = h.w; st.H = h.h; } };
    setMat(st.mat);
    const ov = document.createElement("div");
    ov.id = "_nestModal";
    ov.style.cssText = "position:fixed;inset:0;background:rgba(2,6,23,.6);display:flex;align-items:center;justify-content:center;z-index:9999;padding:12px;";
    document.body.appendChild(ov);

    const calc = () => {
      const pz = st.piezas.filter((p) => p.w > 0 && p.h > 0 && p.qty > 0);
      const r = st.vista === "mano" && st.manual.length
        ? { hojas: [{ piezas: st.manual, usedY: Math.max(0, ...st.manual.map((p) => p.y + p.h)) }], imposibles: [], areaPiezas: st.manual.reduce((a, p) => a + (p.areaCm2 || p.w * p.h), 0) }
        : EsmaNest.acomodarMaxRects(pz, st.W, st.H, st.sep, st.girar);
      // pasar forma a las piezas acomodadas
      r.hojas.forEach((h) => h.piezas.forEach((p) => {
        const src = pz[p.color];
        if (!src) return;
        p.pts = src.pts; p.huecos = src.huecos; p.img = src.img; p.areaCm2 = src.areaCm2;
        if (p.rot && src.pts) {
          p.pts = src.pts.map(([x, y]) => [y, src.w - x]);
          p.huecos = (src.huecos || []).map((hh) => hh.map(([x, y]) => [y, src.w - x]));
        }
      }));
      const m = typeof materialByDesc === "function" ? materialByDesc(st.mat) : null;
      const precio = m ? Number(m.cost || 0) : 0;
      const merma = mermaDe(st.mat);
      const c = EsmaNest.cobroNuevo(r, st.W, st.H, merma);
      return { r, precio, cobrar: c.cobrar, aprov: c.aprov, costo: c.cobrar * precio, m, c, merma, pz };
    };

    const render = () => {
      const c = calc();
      ov.innerHTML = `<div style="background:var(--card);border-radius:16px;width:1040px;max-width:100%;max-height:94vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);">
        <div style="display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--border);">
          <div style="font-size:16px;font-weight:900;flex:1;">📐 Acomodo de hoja (v2)</div>
          <button class="btn small" id="_nsClose">✕</button>
        </div>
        <div style="display:grid;grid-template-columns:minmax(0,400px) minmax(0,1fr);gap:16px;padding:14px 18px;overflow:auto;" class="quote-editor-grid">
          <div>
            <div class="field-label">Material (del catálogo)</div>
            <div class="field" style="padding:0 10px;"><select id="_nsMat" style="background:transparent;border:none;width:100%;padding:9px 0;font-family:inherit;">
              ${mats.map((m) => `<option ${m.desc === st.mat ? "selected" : ""}>${esc(m.desc)}</option>`).join("")}</select></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
              <div><div class="field-label">Hoja ancho (cm)</div><div class="field"><input id="_nsW" type="number" value="${st.W}"></div></div>
              <div><div class="field-label">Hoja largo (cm)</div><div class="field"><input id="_nsH" type="number" value="${st.H}"></div></div>
              <div><div class="field-label">Separación (cm)</div><div class="field"><input id="_nsSep" type="number" step="0.1" value="${st.sep}"></div></div>
              <div><div class="field-label">Merma</div><div class="field" style="padding:9px 10px;">${c.merma == null ? '<span class="v2-falta">falta dato</span>' : c.merma + " %"}</div></div>
            </div>
            <label style="display:flex;gap:6px;align-items:center;font-size:12px;margin-top:8px;"><input type="checkbox" id="_nsGirar" ${st.girar ? "checked" : ""}> Permitir girar</label>

            <div class="field-label" style="margin-top:12px;">Piezas</div>
            <table style="width:100%;font-size:12px;border-collapse:collapse;">
              <tr style="color:var(--muted);"><th align="left">Nombre</th><th>Ancho</th><th>Alto</th><th>Cant.</th><th></th></tr>
              ${st.piezas.map((p, i) => `<tr>
                <td><input data-np="${i}" data-f="label" value="${escapeAttr(p.label || "")}" style="width:100%;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px;"></td>
                <td><input data-np="${i}" data-f="w" type="number" value="${p.w}" style="width:58px;"></td>
                <td><input data-np="${i}" data-f="h" type="number" value="${p.h}" style="width:58px;"></td>
                <td><input data-np="${i}" data-f="qty" type="number" value="${p.qty}" style="width:44px;"></td>
                <td><button class="btn small danger" data-npdel="${i}">✕</button></td></tr>
                <tr><td colspan="5" style="font-size:11px;color:var(--muted);padding-bottom:4px;">${p.forma === "dxf" ? "DXF" : p.forma === "foto" ? "Silueta" : "Rectángulo"} · área ${Math.round(p.areaCm2 || p.w * p.h)} cm² · caja ${p.w}×${p.h} cm</td></tr>`).join("")}
            </table>
            <button class="btn small" id="_nsAdd" style="margin-top:6px;">＋ Rectángulo</button>

            <div class="field-label" style="margin-top:12px;">Importar DXF</div>
            <input type="file" id="_nsDxf" accept=".dxf" style="font-size:12px;">
            <div style="font-size:11px;color:var(--muted);">Lee la forma real. Si el DXF no trae unidades, se toman milímetros.</div>

            <div class="field-label" style="margin-top:12px;">Foto del cliente</div>
            <input type="file" id="_nsFoto" accept="image/*" style="font-size:12px;">
            <div id="_nsFotoBox" style="margin-top:6px;"></div>
            <div style="font-size:11px;color:var(--muted);">${esc(st.fotoMsg || "Sube la foto, da clic sobre la pieza y escribe el ancho real en cm.")}</div>

            <div style="display:flex;gap:6px;margin-top:12px;">
              <button class="btn small ${st.vista === "auto" ? "primary" : ""}" id="_nsAuto">Acomodar solo</button>
              <button class="btn small ${st.vista === "mano" ? "primary" : ""}" id="_nsMano">A mano</button>
            </div>
            <div class="kpi-box" style="padding:12px;margin-top:12px;">
              <div class="kl">Recomendado a cobrar</div>
              <div class="kv" style="font-size:22px;color:var(--accent);">${c.cobrar} hoja</div>
              <div style="font-size:12px;color:var(--muted);margin-top:4px;">${esc(c.c.explicacion)}</div>
            </div>
          </div>
          <div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;">
              <div class="kpi-box" style="padding:8px 10px;"><div class="kl">Hojas usadas</div><div class="kv">${c.c.completas}</div></div>
              <div class="kpi-box" style="padding:8px 10px;"><div class="kl">Aprovechamiento</div><div class="kv">${c.aprov}%</div></div>
              <div class="kpi-box" style="padding:8px 10px;"><div class="kl">Costo material</div><div class="kv" style="color:var(--accent);">$${moneyN(c.costo)}</div></div>
            </div>
            ${c.r.imposibles && c.r.imposibles.length ? `<div style="color:var(--red);font-size:12px;font-weight:700;">⚠️ ${c.r.imposibles.length} pieza(s) no caben.</div>` : ""}
            <div id="_nsVista" style="max-height:56vh;overflow:auto;">
              ${st.vista === "mano" ? `<canvas id="_nsCanvas" width="488" height="976" style="width:100%;max-width:360px;background:#f8fafc;border:2px solid #94a3b8;border-radius:4px;touch-action:none;"></canvas>
                <div style="font-size:11px;color:var(--muted);margin-top:6px;">Arrastra para crear. Clic en una pieza para moverla. Esquina para cambiar tamaño. Botón Girar 90°.</div>
                <button class="btn small" id="_nsRot" style="margin-top:6px;">Girar 90°</button>`
                : (c.r.hojas.map((s, i) => dibujarHoja(s, st.W, st.H, i, c.pz)).join("") || `<div style="color:var(--muted);">Agrega piezas.</div>`)}
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid var(--border);">
          <button class="btn" id="_nsCancel">Cerrar</button>
          <button class="btn primary" id="_nsOk" ${!c.m || !c.cobrar ? "disabled" : ""}>Agregar · ${c.cobrar} hoja = $${moneyN(c.costo)}</button>
        </div>
      </div>`;

      const $n = (id) => document.getElementById(id);
      $n("_nsClose").onclick = $n("_nsCancel").onclick = () => ov.remove();
      $n("_nsMat").onchange = (e) => { setMat(e.target.value); render(); };
      [["_nsW", "W"], ["_nsH", "H"], ["_nsSep", "sep"]].forEach(([id, k]) => { $n(id).onchange = (e) => { st[k] = Number(e.target.value || 0); render(); }; });
      $n("_nsGirar").onchange = (e) => { st.girar = e.target.checked; render(); };
      ov.querySelectorAll("[data-np]").forEach((el) => el.onchange = () => {
        const p = st.piezas[Number(el.dataset.np)];
        const f = el.dataset.f;
        p[f] = f === "label" ? el.value : Number(el.value || 0);
        if (f === "w" || f === "h") p.areaCm2 = p.forma === "rect" || !p.forma ? p.w * p.h : p.areaCm2;
        render();
      });
      ov.querySelectorAll("[data-npdel]").forEach((b) => b.onclick = () => { st.piezas.splice(Number(b.dataset.npdel), 1); render(); });
      $n("_nsAdd").onclick = () => { st.piezas.push({ label: "Pieza", w: 20, h: 20, qty: 1, areaCm2: 400, forma: "rect" }); render(); };
      $n("_nsAuto").onclick = () => { st.vista = "auto"; render(); };
      $n("_nsMano").onclick = () => { st.vista = "mano"; if (!st.manual.length) st.manual = []; render(); setTimeout(bindCanvas, 0); };
      $n("_nsDxf").onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const r = EsmaDxf.piezasDesdeDXF(await f.text(), f.name.replace(/\.dxf$/i, ""));
          r.piezas.forEach((p) => st.piezas.push(p));
          st.vista = "auto";
          render();
        } catch (err) { alert(err.message || "No se pudo leer el DXF"); }
      };
      $n("_nsFoto").onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        const img = new Image();
        img.onload = () => { st.foto = img; st.fotoMsg = "Cargando recorte… da clic sobre la pieza."; render(); setTimeout(() => pintarFoto(img), 0); };
        img.src = URL.createObjectURL(f);
      };
      if (st.foto) setTimeout(() => pintarFoto(st.foto), 0);
      if (st.vista === "mano") setTimeout(bindCanvas, 0);
      $n("_nsOk").onclick = () => {
        const resumen = st.piezas.filter((p) => p.w && p.h && p.qty).map((p) => `${p.qty}× ${p.w}×${p.h}`).join(", ");
        onAdd({ id: uid(), matPick: st.mat, desc: `${st.mat} · piezas: ${resumen} cm`, qty: c.cobrar, unitPrice: c.precio,
          nest: { W: st.W, H: st.H, sep: st.sep, merma: c.merma, modo: "recomendado", piezas: st.piezas, resumen } });
        ov.remove();
        if (typeof _showSaveToast === "function") _showSaveToast(`📐 Agregado: ${c.cobrar} hoja de ${st.mat}`, "success");
      };
    };

    function pintarFoto(img) {
      const box = document.getElementById("_nsFotoBox");
      if (!box) return;
      box.innerHTML = `<canvas id="_nsFotoCv" style="width:100%;max-width:280px;border:1px solid var(--border);border-radius:8px;cursor:crosshair;"></canvas>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center;">
          <button class="btn small" id="_nsFondo">Fondo plano</button>
          <label style="font-size:12px;">Ancho real (cm) <input id="_nsAnchoFoto" type="number" value="40" style="width:70px;"></label>
          <button class="btn small primary" id="_nsUsarFoto" disabled>Usar silueta</button>
        </div>
        <div id="_nsPrev" style="margin-top:6px;"></div>`;
      const cv = document.getElementById("_nsFotoCv");
      const max = 280;
      const escale = Math.min(1, max / img.width);
      cv.width = Math.round(img.width * escale);
      cv.height = Math.round(img.height * escale);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      let ultimo = null;
      const mostrar = (rec) => {
        ultimo = rec;
        const prev = document.getElementById("_nsPrev");
        prev.innerHTML = "";
        rec.canvas.style.width = "140px";
        rec.canvas.style.background = "repeating-conic-gradient(#e2e8f0 0% 25%, #fff 0% 50%) 50% / 12px 12px";
        prev.appendChild(rec.canvas);
        document.getElementById("_nsUsarFoto").disabled = false;
        st.fotoMsg = "Silueta lista. Revisa el borde y pon el ancho real.";
      };
      cv.onclick = async (ev) => {
        const rect = cv.getBoundingClientRect();
        const nx = (ev.clientX - rect.left) / rect.width;
        const ny = (ev.clientY - rect.top) / rect.height;
        st.fotoMsg = "Recortando…";
        try { mostrar(await EsmaCutout.recortarClic(img, nx, ny)); }
        catch (err) {
          try { mostrar(EsmaCutout.recortarFondoPlano(img)); st.fotoMsg = "La IA no cargó o no recortó. Se usó fondo plano."; }
          catch (e2) { st.fotoMsg = err.message || "No se pudo recortar."; }
          render();
          setTimeout(() => pintarFoto(img), 0);
        }
      };
      document.getElementById("_nsFondo").onclick = () => {
        try { mostrar(EsmaCutout.recortarFondoPlano(img)); }
        catch (err) { alert(err.message); }
      };
      document.getElementById("_nsUsarFoto").onclick = () => {
        if (!ultimo) return;
        const ancho = Number(document.getElementById("_nsAnchoFoto").value || 0);
        if (!(ancho > 0)) { alert("Escribe el ancho real en cm."); return; }
        const med = EsmaCutout.medidas(ultimo, ancho);
        st.piezas.push({
          label: "Foto", w: med.w, h: med.h, qty: 1, areaCm2: med.areaCm2, forma: "foto",
          img: ultimo.canvas.toDataURL("image/png"),
        });
        st.vista = "auto";
        render();
      };
    }

    let sel = -1;
    function bindCanvas() {
      const cv = document.getElementById("_nsCanvas");
      if (!cv) return;
      const ctx = cv.getContext("2d");
      const sx = cv.width / st.W, sy = cv.height / st.H;
      const dib = () => {
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, cv.width, cv.height);
        st.manual.forEach((p, i) => {
          ctx.fillStyle = i === sel ? "rgba(13,148,136,.35)" : "rgba(37,99,235,.25)";
          ctx.strokeStyle = i === sel ? "#0f766e" : "#2563eb";
          ctx.lineWidth = 2;
          ctx.fillRect(p.x * sx, p.y * sy, p.w * sx, p.h * sy);
          ctx.strokeRect(p.x * sx, p.y * sy, p.w * sx, p.h * sy);
          ctx.fillStyle = "#0f172a";
          ctx.font = "12px sans-serif";
          ctx.fillText(Math.round(p.w) + "×" + Math.round(p.h) + " cm", p.x * sx + 4, p.y * sy + 14);
          if (i === sel) {
            ctx.fillStyle = "#0f766e";
            ctx.fillRect((p.x + p.w) * sx - 8, (p.y + p.h) * sy - 8, 10, 10);
          }
        });
      };
      const pos = (ev) => {
        const r = cv.getBoundingClientRect();
        return { x: (ev.clientX - r.left) / r.width * st.W, y: (ev.clientY - r.top) / r.height * st.H };
      };
      let modo = null, ox = 0, oy = 0, start = null;
      cv.onpointerdown = (ev) => {
        cv.setPointerCapture(ev.pointerId);
        const p = pos(ev);
        sel = -1;
        for (let i = st.manual.length - 1; i >= 0; i--) {
          const q = st.manual[i];
          if (p.x >= q.x + q.w - 3 && p.x <= q.x + q.w + 1 && p.y >= q.y + q.h - 3 && p.y <= q.y + q.h + 1) { sel = i; modo = "resize"; break; }
          if (p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h) { sel = i; modo = "move"; ox = p.x - q.x; oy = p.y - q.y; break; }
        }
        if (sel < 0) { modo = "new"; start = p; st.manual.push({ label: "Mano", x: p.x, y: p.y, w: 1, h: 1, areaCm2: 1, forma: "rect", color: st.manual.length }); sel = st.manual.length - 1; }
        dib();
      };
      cv.onpointermove = (ev) => {
        if (!modo) return;
        const p = pos(ev);
        const q = st.manual[sel];
        if (!q) return;
        if (modo === "move") { q.x = Math.max(0, Math.min(st.W - q.w, p.x - ox)); q.y = Math.max(0, Math.min(st.H - q.h, p.y - oy)); }
        if (modo === "resize") { q.w = Math.max(1, Math.min(st.W - q.x, p.x - q.x)); q.h = Math.max(1, Math.min(st.H - q.y, p.y - q.y)); q.areaCm2 = q.w * q.h; }
        if (modo === "new") { q.w = Math.max(1, p.x - start.x); q.h = Math.max(1, p.y - start.y); q.areaCm2 = q.w * q.h; }
        dib();
      };
      cv.onpointerup = () => { modo = null; render(); setTimeout(bindCanvas, 0); };
      const rot = document.getElementById("_nsRot");
      if (rot) rot.onclick = () => {
        if (sel < 0 || !st.manual[sel]) return;
        const q = st.manual[sel];
        const t = q.w; q.w = q.h; q.h = t; q.rot = !q.rot;
        if (q.x + q.w > st.W) q.x = Math.max(0, st.W - q.w);
        if (q.y + q.h > st.H) q.y = Math.max(0, st.H - q.h);
        render(); setTimeout(bindCanvas, 0);
      };
      dib();
    }

    render();
  }

  window.openNestSimV2 = openNestSimV2;
})();
