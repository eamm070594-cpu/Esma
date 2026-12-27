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

  function unitPriceFor(extracted) {
    const product = productOf(extracted.productType);
    const qty = Number(extracted.quantity) || 1;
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

  function buildDraft(extracted, extras) {
    const brand = root.ESMA_BRAND;
    const product = productOf(extracted.productType);
    const qty = Number(extracted.quantity) || 1;
    const unitPrice = unitPriceFor(extracted);
    const today = new Date();
    const validUntil = new Date(today);
    validUntil.setDate(validUntil.getDate() + (brand.quoteValidityDays || 15));

    const draft = {
      id: "borrador-" + today.getTime(),
      folio: "PRUEBA-" + String(today.getMonth() + 1).padStart(2, "0") + String(today.getDate()).padStart(2, "0"),
      status: "borrador",
      createdAt: today.toISOString(),
      rawMessage: extracted.rawMessage || "",
      clientName: extracted.clientName || "",
      phone: extracted.phone || "",
      productType: extracted.productType,
      productLabel: product.label,
      quantity: qty,
      size: extracted.size || (product.defaultSizeCm ? product.defaultSizeCm + " cm" : ""),
      sizeCm: extracted.sizeCm || product.defaultSizeCm || null,
      textNames: extracted.textNames || "",
      event: extracted.event || "",
      deliveryDate: extracted.deliveryDate || "",
      deliveryDateIso: extracted.deliveryDateIso || "",
      notes: extracted.notes || "",
      validityDays: brand.quoteValidityDays || 15,
      validUntilIso: validUntil.toISOString().slice(0, 10),
      depositPercent: brand.depositPercent || 50,
      items: [
        {
          description: lineDescription(extracted),
          quantity: qty,
          unit: product.unit || "pza",
          unitPrice: unitPrice,
          material: (brand.materials && brand.materials[extracted.productType]) || brand.materials.otro,
        },
      ],
    };

    if (extras) Object.assign(draft, extras);
    return recalc(draft);
  }

  function recalc(draft) {
    const items = (draft.items || []).map(function (item) {
      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      return Object.assign({}, item, {
        quantity: quantity,
        unitPrice: unitPrice,
        amount: roundMoney(quantity * unitPrice),
      });
    });
    const subtotal = roundMoney(
      items.reduce(function (sum, item) {
        return sum + item.amount;
      }, 0)
    );
    const depositPercent = Number(draft.depositPercent) || 50;
    const deposit = roundMoney(subtotal * (depositPercent / 100));
    return Object.assign({}, draft, {
      items: items,
      subtotal: subtotal,
      total: subtotal,
      deposit: deposit,
      balance: roundMoney(subtotal - deposit),
    });
  }

  function formatLongDate(iso) {
    if (!iso) return "";
    const parts = String(iso).split("-");
    if (parts.length !== 3) return iso;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  }

  function buildWhatsAppMessage(draft) {
    const brand = root.ESMA_BRAND;
    const item = (draft.items && draft.items[0]) || {};
    const benefit =
      (brand.benefits && brand.benefits[draft.productType]) || brand.benefits.otro;
    const hello = draft.clientName ? "Hola " + draft.clientName.split(" ")[0] + "," : "Hola,";
    const lines = [
      hello,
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
    lines.push("Esta cotización es de prueba, con precios de ejemplo. ¿Te late que la ajustemos?");
    lines.push("");
    lines.push(brand.name);
    return lines.join("\n");
  }

  const api = {
    money: money,
    unitPriceFor: unitPriceFor,
    buildDraft: buildDraft,
    recalc: recalc,
    buildWhatsAppMessage: buildWhatsAppMessage,
    formatLongDate: formatLongDate,
    lineDescription: lineDescription,
  };

  root.ESMA_QUOTE = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
