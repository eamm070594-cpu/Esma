/**
 * Arma el borrador, el texto de WhatsApp y los totales.
 * Lee precios y marca desde los objetos de configuración.
 */
(function (root) {
  function money(value) {
    const n = Number(value) || 0;
    return n.toLocaleString("es-MX", {
      style: "currency",
      currency: "MXN",
      minimumFractionDigits: n % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }

  function roundMoney(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
  }

  function productOf(type) {
    const table = root.ESMA_PRICE_TABLE;
    return (table && table.products && table.products[type]) || table.products.otro;
  }

  function namesMatch(a, b) {
    const left = String(a || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
    const right = String(b || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
    return Boolean(left) && left === right;
  }

  function findClientByPhone(phone, directory) {
    const digits = String(phone || "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) return null;
    const list = directory || root.ESMA_EXAMPLE_CLIENTS || [];
    for (let i = 0; i < list.length; i += 1) {
      if (String(list[i].phone || "").replace(/\D/g, "").slice(-10) === digits) return list[i];
    }
    return null;
  }

  function applyClientDirectory(extracted, directory) {
    const next = Object.assign({}, extracted);
    const found = findClientByPhone(next.phone, directory);
    next.matchedClient = found ? { name: found.name, phone: found.phone } : null;
    next.nameConflict = null;
    if (!found) return next;
    if (!next.clientName) {
      next.clientName = found.name;
      return next;
    }
    if (!namesMatch(next.clientName, found.name)) {
      next.nameConflict = {
        askedName: next.clientName,
        existingName: found.name,
        phone: found.phone,
        question: "¿Es la misma persona o actualizo el nombre?",
      };
    }
    return next;
  }

  function sizeStatus(productType, sizeCm) {
    const product = productOf(productType);
    const available = product.availableSizesCm;
    if (!available || !available.length) {
      return { kind: sizeCm ? "ok" : "unspecified", message: "" };
    }
    if (sizeCm == null || sizeCm === "") {
      return { kind: "missing", message: "Falta la medida." };
    }
    if (available.indexOf(Number(sizeCm)) === -1) {
      const list = available.join(" o ");
      return {
        kind: "unavailable",
        message: "Manejamos " + list + " cm, ¿cuál prefieres?",
      };
    }
    return { kind: "ok", message: "" };
  }

  function unitPriceFor(extracted) {
    const product = productOf(extracted.productType);
    const qty = Number(extracted.quantity);
    const sizeCm = extracted.sizeCm || product.defaultSizeCm || null;

    if (extracted.productType === "letrero_neon") {
      const base = Number(product.fromPrice) || 0;
      const baseSize = Number(product.fromSizeCm) || 60;
      const size = Number(sizeCm) || baseSize;
      const scaled = base * (size / baseSize);
      return roundMoney(Math.max(base, scaled));
    }

    const bulkQty = (root.ESMA_PRICE_TABLE && root.ESMA_PRICE_TABLE.bulkQty) || 50;
    if (product.bulkPrice != null && qty >= bulkQty) return Number(product.bulkPrice);
    return Number(product.unitPrice) || 0;
  }

  function lineDescription(extracted) {
    const product = productOf(extracted.productType);
    const parts = [product.label];
    if (extracted.size) parts.push(extracted.size);
    if (extracted.textNames) parts.push("“" + extracted.textNames + "”");
    if (extracted.event) parts.push("para " + extracted.event);
    return parts.join(" · ");
  }

  function inspectDraft(draft) {
    const issues = [];
    const warnings = [];
    const qty = Number(draft.quantity);
    const itemQty = draft.items && draft.items[0] ? Number(draft.items[0].quantity) : qty;
    if (!(qty > 0) || !(itemQty > 0)) {
      issues.push({ code: "quantity", message: "Falta la cantidad. Tiene que ser mayor a 0." });
    }
    const price = draft.items && draft.items[0] ? Number(draft.items[0].unitPrice) : 0;
    if (!(price > 0)) {
      issues.push({
        code: "price",
        message: "Falta el precio. No se puede generar PDF ni WhatsApp hasta confirmarlo.",
      });
    }
    const size = sizeStatus(draft.productType, draft.sizeCm);
    if (size.kind === "unavailable") {
      warnings.push({ code: "size_unavailable", message: size.message });
    } else if (size.kind === "missing") {
      warnings.push({ code: "size_missing", message: size.message });
    }
    if (draft.nameConflict && !draft.nameConflictResolved) {
      issues.push({
        code: "name_conflict",
        message: draft.nameConflict.question,
      });
    }
    return {
      issues: issues,
      warnings: warnings,
      canSend: issues.length === 0,
      size: size,
    };
  }

  function buildDraft(extracted, extras) {
    const brand = root.ESMA_BRAND;
    const withClient = applyClientDirectory(extracted, extras && extras.directory);
    const product = productOf(withClient.productType);
    const qty = Number(withClient.quantity);
    const safeQty = qty > 0 ? qty : 0;
    const unitPrice = unitPriceFor(Object.assign({}, withClient, { quantity: safeQty || 1 }));
    const today = new Date();
    const validUntil = new Date(today);
    validUntil.setDate(validUntil.getDate() + (brand.quoteValidityDays || 15));
    const sizeInfo = sizeStatus(withClient.productType, withClient.sizeCm);

    const draft = {
      id: "borrador-" + today.getTime(),
      folio: "PRUEBA-" + String(today.getMonth() + 1).padStart(2, "0") + String(today.getDate()).padStart(2, "0"),
      status: "borrador",
      createdAt: today.toISOString(),
      rawMessage: withClient.rawMessage || "",
      clientName: withClient.clientName || "",
      phone: withClient.phone || "",
      matchedClient: withClient.matchedClient || null,
      nameConflict: withClient.nameConflict || null,
      nameConflictResolved: false,
      productType: withClient.productType,
      productLabel: product.label,
      quantity: safeQty,
      quantityMissing: !(safeQty > 0),
      size: withClient.size || "",
      sizeCm: withClient.sizeCm || null,
      sizeStatus: sizeInfo.kind,
      sizeMessage: sizeInfo.message,
      textNames: withClient.textNames || "",
      event: withClient.event || "",
      deliveryDate: withClient.deliveryDate || "",
      deliveryDateIso: withClient.deliveryDateIso || "",
      notes: withClient.notes || "",
      validityDays: brand.quoteValidityDays || 15,
      validUntilIso: validUntil.toISOString().slice(0, 10),
      depositPercent: brand.depositPercent || 50,
      items: [
        {
          description: lineDescription(withClient),
          quantity: safeQty,
          unit: product.unit || "pza",
          unitPrice: unitPrice,
          material: (brand.materials && brand.materials[withClient.productType]) || brand.materials.otro,
        },
      ],
    };

    if (extras) {
      const copy = Object.assign({}, extras);
      delete copy.directory;
      Object.assign(draft, copy);
    }
    return recalc(draft);
  }

  function recalc(draft) {
    const items = (draft.items || []).map(function (item) {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice) || 0;
      const safeQty = quantity > 0 ? quantity : 0;
      return Object.assign({}, item, {
        quantity: safeQty,
        unitPrice: unitPrice,
        amount: roundMoney(safeQty * unitPrice),
      });
    });
    const subtotal = roundMoney(
      items.reduce(function (sum, item) {
        return sum + item.amount;
      }, 0)
    );
    const depositPercent = Number(draft.depositPercent) || 50;
    const deposit = roundMoney(subtotal * (depositPercent / 100));
    const next = Object.assign({}, draft, {
      items: items,
      quantity: items[0] ? items[0].quantity : draft.quantity,
      quantityMissing: !(items[0] && items[0].quantity > 0),
      subtotal: subtotal,
      total: subtotal,
      deposit: deposit,
      balance: roundMoney(subtotal - deposit),
    });
    const size = sizeStatus(next.productType, next.sizeCm);
    next.sizeStatus = size.kind;
    next.sizeMessage = size.message;
    next.review = inspectDraft(next);
    return next;
  }

  function formatLongDate(iso) {
    if (!iso) return "";
    const parts = String(iso).split("-");
    if (parts.length !== 3) return iso;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  }

  function greetingFor(draft) {
    const first = String(draft.clientName || "")
      .trim()
      .split(/\s+/)[0];
    return first ? "Hola, " + first + ":" : "Hola:";
  }

  function buildWhatsAppMessage(draft) {
    const review = inspectDraft(draft);
    if (!review.canSend) {
      return "";
    }
    const brand = root.ESMA_BRAND;
    const item = (draft.items && draft.items[0]) || {};
    const benefit =
      (brand.benefits && brand.benefits[draft.productType]) || brand.benefits.otro;
    const lines = [
      greetingFor(draft),
      "",
      benefit,
      "",
      "Así quedaría tu pedido:",
      "• " + (item.quantity || draft.quantity) + " × " + (draft.productLabel || "pieza"),
    ];
    if (draft.size) lines.push("• Medida: " + draft.size);
    if (draft.textNames) lines.push("• Texto / nombres: " + draft.textNames);
    if (item.material) lines.push("• Material: " + item.material);
    if (draft.event) lines.push("• Evento: " + draft.event);
    lines.push("• Precio: " + money(item.unitPrice) + " c/u · Total " + money(draft.total));
    lines.push("");
    lines.push("Vigencia: " + (draft.validityDays || 15) + " días.");
    if (draft.deliveryDate) lines.push("Entrega: " + draft.deliveryDate + ".");
    lines.push(
      "Para arrancar se pide un anticipo del " +
        (draft.depositPercent || 50) +
        "% (" +
        money(draft.deposit) +
        ")."
    );
    lines.push("");
    lines.push("¿Te late que la ajustemos?");
    lines.push("");
    lines.push(brand.name);
    return lines.join("\n");
  }

  function customerFacingText(draft) {
    return buildWhatsAppMessage(draft);
  }

  const api = {
    money: money,
    unitPriceFor: unitPriceFor,
    buildDraft: buildDraft,
    recalc: recalc,
    buildWhatsAppMessage: buildWhatsAppMessage,
    customerFacingText: customerFacingText,
    formatLongDate: formatLongDate,
    lineDescription: lineDescription,
    applyClientDirectory: applyClientDirectory,
    findClientByPhone: findClientByPhone,
    inspectDraft: inspectDraft,
    sizeStatus: sizeStatus,
    greetingFor: greetingFor,
  };

  root.ESMA_QUOTE = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
