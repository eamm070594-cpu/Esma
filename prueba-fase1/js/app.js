(function () {
  const STORAGE_KEY = "esma_fase1_prueba_draft";
  const CLIENTS_KEY = "esma_fase1_prueba_clients";
  const brand = window.ESMA_BRAND;
  const prices = window.ESMA_PRICE_TABLE;
  const parser = window.ESMA_PARSER;
  const quoteApi = window.ESMA_QUOTE;
  const samples = window.ESMA_SAMPLES;

  const state = {
    step: 1,
    message: "",
    draft: null,
  };

  const $ = function (id) {
    return document.getElementById(id);
  };

  function applyBrand() {
    const colors = brand.colors || {};
    Object.keys(colors).forEach(function (key) {
      const cssKey = "--" + key.replace(/[A-Z]/g, function (m) { return "-" + m.toLowerCase(); });
      document.documentElement.style.setProperty(cssKey, colors[key]);
    });
    document.documentElement.style.setProperty("--accent", colors.accent);
    document.documentElement.style.setProperty("--accent-dark", colors.accentDark);
    document.documentElement.style.setProperty("--accent-soft", colors.accentSoft);
    $("banner").textContent = brand.exampleBanner;
    $("brandName").textContent = brand.name;
    $("brandTag").textContent = brand.tagline;
    $("logoMark").textContent = brand.logoPlaceholder || "E";
    document.title = brand.name + " · Cotizar (prueba)";
  }

  function loadClients() {
    try {
      const raw = localStorage.getItem(CLIENTS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) {
      localStorage.removeItem(CLIENTS_KEY);
    }
    const seed = (window.ESMA_EXAMPLE_CLIENTS || []).slice();
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(seed));
    return seed;
  }

  function saveClients(list) {
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(list));
  }

  function save() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ step: state.step, message: state.message, draft: state.draft })
    );
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      state.step = data.step || 1;
      state.message = data.message || "";
      state.draft = data.draft || null;
    } catch (err) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  function toast(text) {
    const el = $("toast");
    el.textContent = text;
    el.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.style.display = "none";
    }, 2200);
  }

  function setStep(step) {
    state.step = step;
    save();
    render();
  }

  function fillSamples() {
    const box = $("sampleChips");
    box.innerHTML = "";
    samples.SAMPLES.forEach(function (sample) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = sample.title;
      btn.addEventListener("click", function () {
        $("messageInput").value = sample.message;
        state.message = sample.message;
      });
      box.appendChild(btn);
    });
  }

  function productOptions(selected) {
    return Object.keys(prices.products)
      .map(function (id) {
        const p = prices.products[id];
        return '<option value="' + id + '"' + (id === selected ? " selected" : "") + ">" + p.label + "</option>";
      })
      .join("");
  }

  function readReviewForm() {
    if (!state.draft) return;
    const draft = state.draft;
    draft.clientName = $("fClient").value.trim();
    draft.phone = $("fPhone").value.trim();
    draft.productType = $("fProduct").value;
    draft.productLabel = prices.products[draft.productType].label;
    const qtyRaw = $("fQty").value;
    draft.quantity = qtyRaw === "" ? 0 : Number(qtyRaw);
    draft.size = $("fSize").value.trim();
    const sizeMatch = String(draft.size).match(/(\d+(?:[.,]\d+)?)/);
    draft.sizeCm = sizeMatch ? Number(sizeMatch[1].replace(",", ".")) : null;
    draft.textNames = $("fText").value.trim();
    draft.event = $("fEvent").value.trim();
    draft.deliveryDate = $("fDate").value.trim();
    draft.notes = $("fNotes").value.trim();
    draft.validityDays = Number($("fValidity").value) || brand.quoteValidityDays;
    draft.depositPercent = Number($("fDeposit").value) || brand.depositPercent;
    draft.items[0].description = $("fDesc").value.trim();
    const itemQtyRaw = $("fItemQty").value;
    draft.items[0].quantity = itemQtyRaw === "" ? 0 : Number(itemQtyRaw);
    draft.items[0].unitPrice = $("fPrice").value === "" ? 0 : Number($("fPrice").value);
    draft.items[0].material = $("fMaterial").value.trim();
    state.draft = quoteApi.recalc(draft);
    save();
  }

  function renderNotices() {
    const d = state.draft;
    const review = (d && d.review) || quoteApi.inspectDraft(d);
    const issuesBox = $("reviewIssues");
    const warnBox = $("reviewWarnings");
    const conflictBox = $("nameConflictBox");

    if (review.issues.length) {
      issuesBox.classList.remove("hidden");
      issuesBox.innerHTML = review.issues
        .map(function (issue) {
          return "<p>" + issue.message + "</p>";
        })
        .join("");
    } else {
      issuesBox.classList.add("hidden");
      issuesBox.innerHTML = "";
    }

    if (review.warnings.length) {
      warnBox.classList.remove("hidden");
      warnBox.innerHTML = review.warnings
        .map(function (warning) {
          return "<p>" + warning.message + "</p>";
        })
        .join("");
    } else {
      warnBox.classList.add("hidden");
      warnBox.innerHTML = "";
    }

    if (d.nameConflict && !d.nameConflictResolved) {
      conflictBox.classList.remove("hidden");
      $("nameConflictText").textContent =
        "El teléfono " +
        d.nameConflict.phone +
        " ya está como " +
        d.nameConflict.existingName +
        ". En el mensaje dice " +
        d.nameConflict.askedName +
        ". ¿Es la misma persona o actualizo el nombre?";
    } else {
      conflictBox.classList.add("hidden");
    }

    $("btnToSend").disabled = !review.canSend;
  }

  function renderReview() {
    const d = state.draft;
    $("fClient").value = d.clientName || "";
    $("fPhone").value = d.phone || "";
    $("fProduct").innerHTML = productOptions(d.productType);
    $("fQty").value = d.quantity > 0 ? d.quantity : d.quantity === 0 ? 0 : "";
    $("fSize").value = d.size || "";
    $("fText").value = d.textNames || "";
    $("fEvent").value = d.event || "";
    $("fDate").value = d.deliveryDate || "";
    $("fNotes").value = d.notes || "";
    $("fValidity").value = d.validityDays;
    $("fDeposit").value = d.depositPercent;
    $("fDesc").value = d.items[0].description;
    $("fItemQty").value = d.items[0].quantity;
    $("fPrice").value = d.items[0].unitPrice;
    $("fMaterial").value = d.items[0].material;
    $("priceNote").textContent = prices.label;
    updateTotals();
    renderNotices();
  }

  function updateTotals() {
    const d = state.draft;
    $("sumSubtotal").textContent = quoteApi.money(d.subtotal);
    $("sumDeposit").textContent = quoteApi.money(d.deposit);
    $("sumTotal").textContent = quoteApi.money(d.total);
  }

  function renderSend() {
    const d = state.draft;
    const review = d.review || quoteApi.inspectDraft(d);
    const sendBlock = $("sendBlock");
    if (!review.canSend) {
      sendBlock.classList.remove("hidden");
      sendBlock.innerHTML =
        "<p>Aviso interno: no se genera PDF ni WhatsApp mientras falte un dato.</p>" +
        review.issues
          .map(function (issue) {
            return "<p>" + issue.message + "</p>";
          })
          .join("");
      $("pdfSheet").innerHTML = "<p class='muted'>Completa el borrador para ver la hoja.</p>";
      $("waPreview").textContent = "";
      $("btnPdf").disabled = true;
      $("btnCopy").disabled = true;
      return;
    }

    sendBlock.classList.add("hidden");
    $("btnPdf").disabled = false;
    $("btnCopy").disabled = false;
    const item = d.items[0];
    $("pdfSheet").innerHTML =
      "<header><div><strong>" +
      brand.name +
      "</strong><div class='muted'>" +
      brand.tagline +
      "</div></div><div class='muted'>Folio " +
      d.folio +
      "<br>Borrador de prueba</div></header>" +
      "<p><b>Cliente:</b> " +
      (d.clientName || "Por confirmar") +
      (d.phone ? " · " + d.phone : "") +
      "</p>" +
      "<p><b>Evento:</b> " +
      (d.event || "—") +
      " · <b>Entrega:</b> " +
      (d.deliveryDate || "Por confirmar") +
      "</p>" +
      "<table class='items'><thead><tr><th>Concepto</th><th>Cant.</th><th>Precio</th><th>Importe</th></tr></thead><tbody><tr><td>" +
      item.description +
      "<div class='muted'>" +
      item.material +
      "</div></td><td>" +
      item.quantity +
      "</td><td>" +
      quoteApi.money(item.unitPrice) +
      "</td><td>" +
      quoteApi.money(item.amount) +
      "</td></tr></tbody></table>" +
      "<div class='totals'><div><span>Total</span><b>" +
      quoteApi.money(d.total) +
      "</b></div><div><span>Anticipo " +
      d.depositPercent +
      "%</span><b>" +
      quoteApi.money(d.deposit) +
      "</b></div><div><span>Vigencia</span><b>" +
      d.validityDays +
      " días</b></div></div>" +
      "<p class='hint'>Precios de ejemplo. Esta hoja no se envía sola: usa Imprimir y elige Guardar como PDF.</p>";
    $("waPreview").textContent = quoteApi.buildWhatsAppMessage(d);
  }

  function render() {
    $("step1").classList.toggle("hidden", state.step !== 1);
    $("step2").classList.toggle("hidden", state.step !== 2);
    $("step3").classList.toggle("hidden", state.step !== 3);
    [1, 2, 3].forEach(function (n) {
      const el = $("ind" + n);
      el.classList.toggle("active", state.step === n);
      el.classList.toggle("done", state.step > n);
    });
    $("messageInput").value = state.message;
    if (state.step === 2 && state.draft) renderReview();
    if (state.step === 3 && state.draft) renderSend();
  }

  function createDraft() {
    state.message = $("messageInput").value.trim();
    if (!state.message) {
      toast("Pega primero el mensaje del cliente");
      return;
    }
    const extracted = parser.parseMessage(state.message);
    state.draft = quoteApi.buildDraft(extracted, { directory: loadClients() });
    setStep(2);
  }

  function resolveConflict(keepExisting) {
    if (!state.draft || !state.draft.nameConflict) return;
    if (keepExisting) {
      state.draft.clientName = state.draft.nameConflict.existingName;
    } else {
      const clients = loadClients().map(function (client) {
        if (client.phone === state.draft.nameConflict.phone) {
          return Object.assign({}, client, { name: state.draft.nameConflict.askedName });
        }
        return client;
      });
      saveClients(clients);
      state.draft.clientName = state.draft.nameConflict.askedName;
    }
    state.draft.nameConflictResolved = true;
    state.draft = quoteApi.recalc(state.draft);
    save();
    renderReview();
  }

  function bind() {
    $("btnCreate").addEventListener("click", createDraft);
    $("btnClear").addEventListener("click", function () {
      state.message = "";
      state.draft = null;
      localStorage.removeItem(STORAGE_KEY);
      setStep(1);
    });
    $("btnBack1").addEventListener("click", function () {
      readReviewForm();
      setStep(1);
    });
    $("btnToSend").addEventListener("click", function () {
      readReviewForm();
      if (!state.draft.review.canSend) {
        renderNotices();
        toast("Faltan datos para generar PDF o WhatsApp");
        return;
      }
      setStep(3);
    });
    $("btnBack2").addEventListener("click", function () {
      setStep(2);
    });
    $("btnPdf").addEventListener("click", function () {
      if (!state.draft.review.canSend) {
        toast("Falta un precio o un dato. No se genera el PDF.");
        return;
      }
      window.print();
    });
    $("btnCopy").addEventListener("click", async function () {
      if (!state.draft.review.canSend) {
        toast("Falta un precio o un dato. No se arma el WhatsApp.");
        return;
      }
      const text = quoteApi.buildWhatsAppMessage(state.draft);
      try {
        await navigator.clipboard.writeText(text);
        toast("Mensaje copiado. Nada se envió.");
      } catch (err) {
        $("waPreview").focus();
        toast("Copia el texto de la vista previa");
      }
    });
    $("btnSamePerson").addEventListener("click", function () {
      resolveConflict(true);
    });
    $("btnUpdateName").addEventListener("click", function () {
      resolveConflict(false);
    });
    $("btnRecalc").addEventListener("click", function () {
      readReviewForm();
      const extracted = {
        productType: state.draft.productType,
        quantity: Number($("fQty").value) || 0,
        sizeCm: state.draft.sizeCm,
      };
      $("fPrice").value = quoteApi.unitPriceFor(extracted);
      $("fItemQty").value = extracted.quantity;
      readReviewForm();
      updateTotals();
      toast("Precio de ejemplo recalculado");
    });

    ["fClient", "fPhone", "fProduct", "fQty", "fSize", "fText", "fEvent", "fDate", "fNotes", "fValidity", "fDeposit", "fDesc", "fItemQty", "fPrice", "fMaterial"].forEach(
      function (id) {
        $(id).addEventListener("change", function () {
          readReviewForm();
          if (id === "fProduct" || id === "fQty" || id === "fSize") {
            const extracted = {
              productType: state.draft.productType,
              quantity: Number($("fQty").value) || 0,
              sizeCm: state.draft.sizeCm,
            };
            $("fPrice").value = quoteApi.unitPriceFor(extracted);
            $("fItemQty").value = extracted.quantity;
            state.draft.productLabel = prices.products[state.draft.productType].label;
            readReviewForm();
          }
          updateTotals();
          renderNotices();
        });
      }
    );
  }

  applyBrand();
  fillSamples();
  bind();
  load();
  loadClients();
  if (state.draft && state.step === 1) state.step = 2;
  render();
})();
