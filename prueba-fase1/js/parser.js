/**
 * Parser determinista de mensajes de WhatsApp en español.
 * Sin APIs externas: reglas, palabras clave y expresiones regulares.
 */
(function (root) {
  const MONTHS = {
    enero: 1,
    febrero: 2,
    marzo: 3,
    abril: 4,
    mayo: 5,
    junio: 6,
    julio: 7,
    agosto: 8,
    septiembre: 9,
    setiembre: 9,
    octubre: 10,
    noviembre: 11,
    diciembre: 12,
  };

  const MONTH_NAMES = [
    "",
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ];

  const WEEKDAYS = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miercoles: 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
  };

  const WEEKDAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

  const NUMBER_WORDS = {
    un: 1,
    uno: 1,
    una: 1,
    dos: 2,
    tres: 3,
    cuatro: 4,
    cinco: 5,
    seis: 6,
    siete: 7,
    ocho: 8,
    nueve: 9,
    diez: 10,
    once: 11,
    doce: 12,
    trece: 13,
    catorce: 14,
    quince: 15,
    dieciseis: 16,
    diecisiete: 17,
    dieciocho: 18,
    diecinueve: 19,
    veinte: 20,
    veintiuno: 21,
    veintiun: 21,
    veintiuna: 21,
    veintidos: 22,
    veintitres: 23,
    veinticuatro: 24,
    veinticinco: 25,
    veintiseis: 26,
    veintisiete: 27,
    veintiocho: 28,
    veintinueve: 29,
    treinta: 30,
    cuarenta: 40,
    cincuenta: 50,
    sesenta: 60,
    setenta: 70,
    ochenta: 80,
    noventa: 90,
    cien: 100,
    ciento: 100,
    doscientos: 200,
    doscientas: 200,
    trescientos: 300,
    trescientas: 300,
    cuatrocientos: 400,
    cuatrocientas: 400,
    quinientos: 500,
    quinientas: 500,
    seiscientos: 600,
    seiscientas: 600,
    setecientos: 700,
    setecientas: 700,
    ochocientos: 800,
    ochocientas: 800,
    novecientos: 900,
    novecientas: 900,
  };

  const EVENT_PATTERNS = [
    { id: "boda", re: /\bbodas?\b/ },
    { id: "xv años", re: /\bxv\s*anos\b|\bquince\s*anos\b|\bxv\b/ },
    { id: "bautizo", re: /\bbautizos?\b|\bbautismos?\b/ },
    { id: "baby shower", re: /\bbaby\s*showers?\b/ },
    { id: "cumpleaños", re: /\bcumpleanos\b/ },
    { id: "graduación", re: /\bgraduacion(?:es)?\b/ },
    { id: "aniversario", re: /\baniversarios?\b/ },
    { id: "primera comunión", re: /\bprimera\s+comunion\b|\bcomuniones\b|\bcomunion\b/ },
    { id: "revelación de género", re: /\brevelacion\s+de\s+genero\b|\bgender\s+reveal\b/ },
  ];

  const NAME_STOP = new Set([
    "hola",
    "buenas",
    "buenos",
    "quiero",
    "necesito",
    "cotiza",
    "cotizame",
    "para",
    "de",
    "el",
    "la",
    "los",
    "las",
    "un",
    "una",
    "mi",
    "me",
    "por",
    "favor",
    "gracias",
    "cliente",
  ]);

  function stripAccents(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function collapse(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function normalize(value) {
    return collapse(stripAccents(value).toLowerCase());
  }

  function titleCaseName(value) {
    return collapse(value)
      .split(" ")
      .filter(Boolean)
      .map(function (word) {
        if (/^(y|e|de|del|la|las|los)$/i.test(word)) return word.toLowerCase();
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(" ");
  }

  function maskRange(text, start, end) {
    return text.slice(0, start) + " ".repeat(Math.max(0, end - start)) + text.slice(end);
  }

  function extractPhone(original) {
    const re = /(?:\+?52[\s.\-]*)?(?:\d[\s.\-]?){9}\d/g;
    let match;
    while ((match = re.exec(original))) {
      const digits = match[0].replace(/\D/g, "");
      let phone = digits;
      if (phone.length === 12 && phone.indexOf("52") === 0) phone = phone.slice(2);
      if (phone.length === 10) {
        return { phone: phone, start: match.index, end: match.index + match[0].length };
      }
    }
    return { phone: "", start: -1, end: -1 };
  }

  function resolveYear(day, month, year, now) {
    if (year) {
      if (year < 100) return 2000 + year;
      return year;
    }
    const today = now || new Date();
    let candidate = today.getFullYear();
    const stamp = new Date(candidate, month - 1, day);
    const todayStamp = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (stamp < todayStamp) candidate += 1;
    return candidate;
  }

  function isoDate(year, month, day) {
    const mm = String(month).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return year + "-" + mm + "-" + dd;
  }

  function dateFromParts(day, month, year, now, source, start, end) {
    return {
      deliveryDate: day + " de " + MONTH_NAMES[month],
      deliveryDateIso: isoDate(year, month, day),
      start: start,
      end: end,
      source: source,
    };
  }

  function addDays(now, days) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return date;
  }

  function extractRelativeDate(norm, now) {
    const today = now || new Date();
    const relative = [
      { re: /\bhoy\b/, days: 0, label: "hoy" },
      { re: /\bpasado\s+manana\b/, days: 2, label: "pasado mañana" },
      { re: /\bmanana\b/, days: 1, label: "mañana" },
    ];
    for (let i = 0; i < relative.length; i += 1) {
      const match = relative[i].re.exec(norm);
      if (!match) continue;
      const date = addDays(today, relative[i].days);
      return {
        deliveryDate: relative[i].label + " " + date.getDate() + " de " + MONTH_NAMES[date.getMonth() + 1],
        deliveryDateIso: isoDate(date.getFullYear(), date.getMonth() + 1, date.getDate()),
        start: match.index,
        end: match.index + match[0].length,
        source: "relative",
      };
    }

    const weekdayAlt = Object.keys(WEEKDAYS).join("|");
    const weekdayRe = new RegExp(
      "\\b(?:para\\s+)?(?:el\\s+|este\\s+|proximo\\s+|siguiente\\s+)?(" + weekdayAlt + ")\\b"
    );
    const weekdayMatch = weekdayRe.exec(norm);
    if (weekdayMatch) {
      const target = WEEKDAYS[weekdayMatch[1]];
      const current = today.getDay();
      let delta = (target - current + 7) % 7;
      if (delta === 0) delta = 7;
      const date = addDays(today, delta);
      return {
        deliveryDate: WEEKDAY_NAMES[target] + " " + date.getDate() + " de " + MONTH_NAMES[date.getMonth() + 1],
        deliveryDateIso: isoDate(date.getFullYear(), date.getMonth() + 1, date.getDate()),
        start: weekdayMatch.index,
        end: weekdayMatch.index + weekdayMatch[0].length,
        source: "weekday",
      };
    }
    return null;
  }

  function extractDate(original, now) {
    const norm = normalize(original);
    const monthAlt = Object.keys(MONTHS).join("|");
    const longRe = new RegExp(
      "\\b(\\d{1,2})\\s+de\\s+(" + monthAlt + ")(?:\\s+de(?:l)?\\s+(\\d{4}))?\\b"
    );
    const longMatch = longRe.exec(norm);
    if (longMatch) {
      const day = Number(longMatch[1]);
      const month = MONTHS[longMatch[2]];
      const year = resolveYear(day, month, longMatch[3] ? Number(longMatch[3]) : 0, now);
      return dateFromParts(day, month, year, now, "long", longMatch.index, longMatch.index + longMatch[0].length);
    }

    const numRe = /\b(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?\b/;
    const numMatch = numRe.exec(norm);
    if (numMatch) {
      const day = Number(numMatch[1]);
      const month = Number(numMatch[2]);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        const year = resolveYear(day, month, numMatch[3] ? Number(numMatch[3]) : 0, now);
        return dateFromParts(day, month, year, now, "numeric", numMatch.index, numMatch.index + numMatch[0].length);
      }
    }

    const relative = extractRelativeDate(norm, now || new Date());
    if (relative) return relative;

    return {
      deliveryDate: "",
      deliveryDateIso: "",
      start: -1,
      end: -1,
      source: "",
    };
  }

  function extractSize(original) {
    const norm = normalize(original);
    const digit = /\b(\d+(?:[.,]\d+)?)\s*(?:cm|cms|centimetros)\b/.exec(norm);
    if (digit) {
      const sizeCm = Number(String(digit[1]).replace(",", "."));
      return {
        sizeCm: sizeCm,
        size: String(sizeCm).replace(".", ",") + " cm",
        start: digit.index,
        end: digit.index + digit[0].length,
      };
    }

    const words = Object.keys(NUMBER_WORDS)
      .sort(function (a, b) {
        return b.length - a.length;
      })
      .join("|");
    const wordRe = new RegExp("\\b(" + words + ")\\s*(?:cm|cms|centimetros)\\b");
    const wordMatch = wordRe.exec(norm);
    if (wordMatch) {
      const sizeCm = NUMBER_WORDS[wordMatch[1]];
      return {
        sizeCm: sizeCm,
        size: sizeCm + " cm",
        start: wordMatch.index,
        end: wordMatch.index + wordMatch[0].length,
      };
    }

    return { sizeCm: null, size: "", start: -1, end: -1 };
  }

  function productCatalog() {
    const table = root.ESMA_PRICE_TABLE || (typeof require === "function" ? require("./price-table.js") : null);
    return (table && table.products) || {};
  }

  function detectProduct(original) {
    const norm = normalize(original);
    const products = productCatalog();
    const order = ["mini_topper", "cake_topper", "termo", "letrero_neon", "caja_mdf", "recuerdo"];
    for (let i = 0; i < order.length; i += 1) {
      const product = products[order[i]];
      if (!product) continue;
      const keywords = (product.keywords || []).slice().sort(function (a, b) {
        return b.length - a.length;
      });
      for (let k = 0; k < keywords.length; k += 1) {
        const key = normalize(keywords[k]);
        const re = new RegExp("\\b" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
        const found = re.exec(norm);
        if (found) {
          return {
            productType: product.id,
            productLabel: product.label,
            keyword: keywords[k],
            start: found.index,
            end: found.index + found[0].length,
          };
        }
      }
    }
    return {
      productType: "otro",
      productLabel: (products.otro && products.otro.label) || "Otro",
      keyword: "",
      start: -1,
      end: -1,
    };
  }

  function parseSpanishNumberPhrase(normSlice) {
    const tokens = collapse(normSlice).split(" ").filter(Boolean);
    if (!tokens.length) return null;
    let total = 0;
    let current = 0;
    let used = false;
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (token === "y") continue;
      if (token === "mil") {
        current = (current || 1) * 1000;
        total += current;
        current = 0;
        used = true;
        continue;
      }
      if (NUMBER_WORDS[token] == null) {
        if (used) break;
        return null;
      }
      current += NUMBER_WORDS[token];
      used = true;
    }
    if (!used) return null;
    return total + current;
  }

  function findWordNumber(norm) {
    const words = Object.keys(NUMBER_WORDS)
      .concat(["y", "mil"])
      .sort(function (a, b) {
        return b.length - a.length;
      });
    const re = new RegExp("\\b(?:" + words.join("|") + ")(?:\\s+(?:y\\s+)?(?:" + words.join("|") + "))*\\b", "g");
    let match;
    const hits = [];
    while ((match = re.exec(norm))) {
      const value = parseSpanishNumberPhrase(match[0]);
      if (value != null) hits.push({ value: value, start: match.index, end: match.index + match[0].length, raw: match[0] });
    }
    return hits;
  }

  function parseQuantityToken(raw) {
    const token = String(raw || "").trim();
    if (/^\d{1,3}(?:[.,]\d{3})+$/.test(token)) return Number(token.replace(/[.,]/g, ""));
    if (/^\d{1,3}(?:\s\d{3})+$/.test(token)) return Number(token.replace(/\s/g, ""));
    if (/^\d+$/.test(token)) return Number(token);
    return null;
  }

  function extractDozen(norm) {
    const media = /\bmedia\s+docena\b/.exec(norm);
    if (media) return { value: 6, start: media.index, end: media.index + media[0].length };
    const digit = /\b(\d+)\s+docenas?\b/.exec(norm);
    if (digit) return { value: Number(digit[1]) * 12, start: digit.index, end: digit.index + digit[0].length };
    const words = findWordNumber(norm);
    const dozen = /\bdocenas?\b/.exec(norm);
    if (dozen) {
      const before = words.filter(function (hit) {
        return hit.end <= dozen.index && dozen.index - hit.end <= 4;
      });
      const count = before.length ? before[before.length - 1].value : 1;
      return { value: count * 12, start: before.length ? before[before.length - 1].start : dozen.index, end: dozen.index + dozen[0].length };
    }
    return null;
  }

  function extractQuantity(maskedNorm, product) {
    const dozen = extractDozen(maskedNorm);
    if (dozen) return dozen.value;

    const digitHits = [];
    const digitRe = /\b(\d{1,3}(?:[.,]\d{3})+|\d{1,3}(?:\s\d{3})+|\d+)\b/g;
    let match;
    while ((match = digitRe.exec(maskedNorm))) {
      const value = parseQuantityToken(match[1]);
      if (value == null) continue;
      digitHits.push({
        value: value,
        start: match.index,
        end: match.index + match[0].length,
      });
    }
    const wordHits = findWordNumber(maskedNorm).filter(function (hit) {
      return !(hit.value === 1 && /^(un|uno|una)$/.test(hit.raw));
    });
    const ones = findWordNumber(maskedNorm).filter(function (hit) {
      return hit.value === 1;
    });

    function nearProduct(hit) {
      if (!product || product.start < 0) return false;
      return hit.end <= product.start + 2 && product.start - hit.end <= 28;
    }

    const preferred = digitHits.concat(wordHits).filter(nearProduct);
    if (preferred.length) return preferred[0].value;

    const strong = digitHits.concat(wordHits).filter(function (hit) {
      return hit.value >= 2 || hit.value === 0;
    });
    if (strong.length) return strong[0].value;

    const oneNear = ones.filter(nearProduct);
    if (oneNear.length) return 1;

    if (digitHits.length === 1) return digitHits[0].value;
    return 1;
  }

  function extractClientName(original) {
    const patterns = [
      /\b(?:me llamo|mi nombre es)\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+){0,3})/i,
      /\bsoy\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+){0,2})/i,
      /\bde parte de\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+){0,3})/i,
    ];
    for (let i = 0; i < patterns.length; i += 1) {
      const match = patterns[i].exec(original);
      if (!match) continue;
      const raw = collapse(match[1]).replace(/[.,;:!?].*$/, "");
      const first = normalize(raw.split(" ")[0] || "");
      if (!first || NAME_STOP.has(first)) continue;
      return titleCaseName(raw);
    }
    return "";
  }

  function extractEvent(original) {
    const norm = normalize(original);
    for (let i = 0; i < EVENT_PATTERNS.length; i += 1) {
      if (EVENT_PATTERNS[i].re.test(norm)) return EVENT_PATTERNS[i].id;
    }
    return "";
  }

  function cleanExtractedPhrase(value) {
    let phrase = collapse(value)
      .replace(/^["'«»“”]+|["'«»“”]+$/g, "")
      .replace(/[.,;:!?]+$/g, "")
      .replace(/\s+(por favor|gracias|mi cel|mi celular|mi whats(?:app)?|tel(?:efono)?|whats(?:app)?).*$/i, "")
      .trim();
    phrase = phrase.split(/\s+(?:para|el|la|los|las|del|mi|cel|tel|entrega|whatsapp|boda|bautizo)\b/i)[0];
    return collapse(phrase).replace(/[.,;:!?]+$/g, "");
  }

  function extractTextNames(original, eventName, productType) {
    const patterns = [
      /\bque diga\s+["'«»“”]?([^"'«»“”\n.]+?)["'«»“”]?(?=\s*(?:\.|,|$|entrega|para el|el \d|mi cel|tel))/i,
      /\bque diga\s+["'«»“”]?([^"'«»“”\n.]+)/i,
      /\bcon (?:el |los |las )?(?:texto|nombres?|leyenda)\s+["'«»“”]?(.+?)(?=\s+para\b|\s+el\s+\d|\s*,|\s+cel\b|\s+tel\b|$)/i,
      /\btexto:\s*["'«»“”]?([^"'«»“”\n.]+)/i,
    ];
    for (let i = 0; i < patterns.length; i += 1) {
      const match = patterns[i].exec(original);
      if (match) {
        const phrase = cleanExtractedPhrase(match[1]);
        if (phrase) return phrase;
      }
    }

    if (productType === "cake_topper" || productType === "mini_topper") {
      const theme = /\b(?:cake\s+)?topp?ers?\s+de\s+(.+)$/i.exec(original);
      if (theme) {
        let phrase = cleanExtractedPhrase(theme[1]);
        phrase = phrase.replace(/^\d+(?:[.,]\d+)?\s*cm\b/i, "").trim();
        if (phrase && !/^\d/.test(phrase) && !/^(pastel|boda|bautizo)$/i.test(normalize(phrase))) {
          return titleCaseName(phrase);
        }
      }
    }

    if (eventName) {
      const eventNorm = normalize(eventName).replace(/\s+/g, "\\s+");
      const eventRe = new RegExp(
        "\\b" + eventNorm + "\\s+de\\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\\s yYeE]{0,40})",
        "i"
      );
      const match = eventRe.exec(original);
      if (match) {
        const phrase = cleanExtractedPhrase(match[1]);
        if (phrase && !/^(el|la|los|las|un|una)$/i.test(phrase)) return titleCaseName(phrase);
      }
    }
    return "";
  }

  function extractNotes(original, extracted) {
    const notes = [];
    const norm = normalize(original);
    if (/\bgrabados?\b/.test(norm)) notes.push("grabado");
    if (/\bcon logo\b|\blogotipo\b|\bmi logo\b/.test(norm)) notes.push("con logo");
    if (/\burgente\b|\blo antes posible\b|\bpara ayer\b/.test(norm)) notes.push("urgente");
    if (/\bdorado\b|\bdorada\b/.test(norm)) notes.push("color dorado");
    if (/\bnegro\b|\bnegra\b/.test(norm)) notes.push("color negro");
    if (/\bblanco\b|\bblanca\b/.test(norm)) notes.push("color blanco");
    if (/\brojo\b|\broja\b/.test(norm)) notes.push("color rojo");
    if (extracted.productType === "otro") {
      const leftover = collapse(
        original
          .replace(extracted.phone || "", "")
          .replace(/\b(hola|buenas|buenos dias|buenas tardes|cotiza(?:me)?|quiero|necesito|por favor)\b/gi, "")
      );
      if (leftover) notes.push(leftover);
    }
    return notes.join("; ");
  }

  function parseMessage(text, options) {
    const original = collapse(text);
    const now = (options && options.now) || new Date();
    const empty = {
      rawMessage: original,
      clientName: "",
      phone: "",
      productType: "otro",
      productLabel: "Otro",
      quantity: 1,
      quantityMissing: false,
      size: "",
      sizeCm: null,
      textNames: "",
      event: "",
      deliveryDate: "",
      deliveryDateIso: "",
      notes: "",
    };
    if (!original) return empty;

    const phoneHit = extractPhone(original);
    const dateHit = extractDate(original, now);
    const sizeHit = extractSize(original);
    const productHit = detectProduct(original);

    let masked = normalize(original);
    if (phoneHit.start >= 0) {
      const phoneNorm = extractPhone(masked);
      if (phoneNorm.start >= 0) masked = maskRange(masked, phoneNorm.start, phoneNorm.end);
    }
    if (dateHit.start >= 0) masked = maskRange(masked, dateHit.start, dateHit.end);
    if (sizeHit.start >= 0) masked = maskRange(masked, sizeHit.start, sizeHit.end);

    const eventName = extractEvent(original);
    const textNames = extractTextNames(original, eventName, productHit.productType);
    if (textNames) {
      const textNorm = normalize(textNames);
      const textAt = masked.indexOf(textNorm);
      if (textAt >= 0) masked = maskRange(masked, textAt, textAt + textNorm.length);
    }
    const queDiga = /\bque diga\b/.exec(masked);
    if (queDiga) masked = maskRange(masked, queDiga.index, masked.length);

    const productOnMasked = detectProduct(masked);
    const quantity = extractQuantity(masked, productOnMasked.start >= 0 ? productOnMasked : productHit);
    const extracted = {
      rawMessage: original,
      clientName: extractClientName(original),
      phone: phoneHit.phone,
      productType: productHit.productType,
      productLabel: productHit.productLabel,
      quantity: quantity,
      quantityMissing: !(Number(quantity) > 0),
      size: sizeHit.size,
      sizeCm: sizeHit.sizeCm,
      textNames: textNames,
      event: eventName,
      deliveryDate: dateHit.deliveryDate,
      deliveryDateIso: dateHit.deliveryDateIso,
      notes: "",
    };
    extracted.notes = extractNotes(original, extracted);
    return extracted;
  }

  const api = {
    parseMessage: parseMessage,
    normalize: normalize,
    extractPhone: function (text) {
      return extractPhone(text).phone;
    },
  };

  root.ESMA_PARSER = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
