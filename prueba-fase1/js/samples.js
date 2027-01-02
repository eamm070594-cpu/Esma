/**
 * Mensajes de ejemplo y campos esperados para las pruebas del parser.
 * La fecha de referencia fija evita que “14 de febrero” cambie de año según el día.
 */
(function (root) {
  const NOW = "2026-01-10T12:00:00";

  const SAMPLES = [
    {
      id: "cake-boda",
      title: "Cake toppers para boda",
      message:
        "Hola buenas, quiero 50 cake toppers de 15 cm para boda de Ana y Luis para el 14 de febrero, mi cel 449 123 4567",
      expected: {
        clientName: "",
        phone: "4491234567",
        productType: "cake_topper",
        quantity: 50,
        sizeCm: 15,
        textNames: "Ana y Luis",
        event: "boda",
        deliveryDate: "14 de febrero",
        deliveryDateIso: "2026-02-14",
      },
    },
    {
      id: "termos-logo",
      title: "Termos grabados con logo",
      message: "Cotízame 100 termos grabados con logo",
      expected: {
        clientName: "",
        phone: "",
        productType: "termo",
        quantity: 100,
        sizeCm: null,
        textNames: "",
        event: "",
        deliveryDate: "",
        notesIncludes: ["grabado", "logo"],
      },
    },
    {
      id: "neon-cafe",
      title: "Letrero neón con texto",
      message: "un letrero neón de 60 cm que diga Café Luna",
      expected: {
        clientName: "",
        phone: "",
        productType: "letrero_neon",
        quantity: 1,
        sizeCm: 60,
        textNames: "Café Luna",
        event: "",
        deliveryDate: "",
      },
    },
    {
      id: "mini-bautizo",
      title: "Mini toppers con cantidad en letra",
      message:
        "Necesito cincuenta mini toppers de 8 cm para el bautizo de Sofía el 3 de marzo, soy Laura, tel 4499876543",
      expected: {
        clientName: "Laura",
        phone: "4499876543",
        productType: "mini_topper",
        quantity: 50,
        sizeCm: 8,
        textNames: "Sofía",
        event: "bautizo",
        deliveryDate: "3 de marzo",
        deliveryDateIso: "2026-03-03",
      },
    },
    {
      id: "caja-xv",
      title: "Cajas MDF para XV años",
      message:
        "Hola, me llamo Pedro García. Quiero 20 cajas MDF para recuerdos de XV años el 20 de abril. Mi whatsapp es 449 555 1212",
      expected: {
        clientName: "Pedro García",
        phone: "4495551212",
        productType: "caja_mdf",
        quantity: 20,
        sizeCm: null,
        textNames: "",
        event: "xv años",
        deliveryDate: "20 de abril",
        deliveryDateIso: "2026-04-20",
      },
    },
    {
      id: "cake-fecha-num",
      title: "Cake toppers con fecha numérica",
      message:
        "Buenas tardes, 30 cake toppers de 20 cm con los nombres María y José para boda el 14/02/2026, cel 4491112233",
      expected: {
        clientName: "",
        phone: "4491112233",
        productType: "cake_topper",
        quantity: 30,
        sizeCm: 20,
        textNames: "María y José",
        event: "boda",
        deliveryDate: "14 de febrero",
        deliveryDateIso: "2026-02-14",
      },
    },
    {
      id: "termo-uno",
      title: "Un termo con nombre",
      message: "Quiero un termo grabado que diga Juan, para el 5 de mayo",
      expected: {
        clientName: "",
        phone: "",
        productType: "termo",
        quantity: 1,
        sizeCm: null,
        textNames: "Juan",
        event: "",
        deliveryDate: "5 de mayo",
        deliveryDateIso: "2026-05-05",
        notesIncludes: ["grabado"],
      },
    },
    {
      id: "otro-llaveros",
      title: "Producto no catalogado",
      message: "Cotización de 10 llaveros de acrílico por favor, mi cel 4490001122",
      expected: {
        clientName: "",
        phone: "4490001122",
        productType: "otro",
        quantity: 10,
        sizeCm: null,
        textNames: "",
        event: "",
        deliveryDate: "",
      },
    },
    {
      id: "neon-carmen",
      title: "Neón con nombre, medida y +52",
      message:
        "Soy Carmen, necesito un letrero de neón de 80 cm que diga Open 24 hrs. Entrega el 1 de junio. Teléfono +52 449 222 3344",
      expected: {
        clientName: "Carmen",
        phone: "4492223344",
        productType: "letrero_neon",
        quantity: 1,
        sizeCm: 80,
        textNames: "Open 24 hrs",
        event: "",
        deliveryDate: "1 de junio",
        deliveryDateIso: "2026-06-01",
      },
    },
    {
      id: "toppers-babyshower",
      title: "Toppers informales para baby shower",
      message: "hola qiero 25 toppers para baby shower de Regina, entrega 10 de marzo",
      expected: {
        clientName: "",
        phone: "",
        productType: "cake_topper",
        quantity: 25,
        sizeCm: null,
        textNames: "Regina",
        event: "baby shower",
        deliveryDate: "10 de marzo",
        deliveryDateIso: "2026-03-10",
      },
    },
    {
      id: "miles-coma",
      title: "Mil toppers con coma de miles",
      message: "1,000 toppers de 15 cm",
      expected: { productType: "cake_topper", quantity: 1000, sizeCm: 15 },
    },
    {
      id: "miles-punto",
      title: "Mil toppers con punto de miles",
      message: "1.000 toppers de 15 cm",
      expected: { productType: "cake_topper", quantity: 1000, sizeCm: 15 },
    },
    {
      id: "miles-junto",
      title: "Mil toppers sin separador",
      message: "1000 toppers de 15 cm",
      expected: { productType: "cake_topper", quantity: 1000, sizeCm: 15 },
    },
    {
      id: "typo-toper",
      title: "Typo toper",
      message: "12 toper",
      expected: { productType: "cake_topper", quantity: 12 },
    },
    {
      id: "typo-topers",
      title: "Typo topers",
      message: "quiero 12 topers de 15 cm",
      expected: { productType: "cake_topper", quantity: 12, sizeCm: 15 },
    },
    {
      id: "cien-toppers",
      title: "Cien toppers en palabra",
      message: "cien toppers",
      expected: { productType: "cake_topper", quantity: 100 },
    },
    {
      id: "docena-toppers",
      title: "Una docena de toppers",
      message: "una docena de toppers",
      expected: { productType: "cake_topper", quantity: 12 },
    },
    {
      id: "topper-feliz-cumple",
      title: "Topper de feliz cumpleaños",
      message: "topper de feliz cumpleaños",
      expected: {
        productType: "cake_topper",
        quantity: 1,
        textNames: "Feliz Cumpleaños",
        event: "cumpleaños",
      },
    },
    {
      id: "recuerdos-bautizo",
      title: "Recuerdos para bautizo",
      message: "recuerdos para bautizo",
      expected: { productType: "recuerdo", event: "bautizo", quantity: 1 },
    },
    {
      id: "para-el-viernes",
      title: "Fecha relativa el viernes",
      message: "20 toppers para el viernes",
      expected: {
        productType: "cake_topper",
        quantity: 20,
        deliveryDateIso: "2026-01-16",
      },
    },
    {
      id: "cantidad-cero",
      title: "Cantidad cero",
      message: "Quiero 0 toppers",
      expected: { productType: "cake_topper", quantity: 0, quantityMissing: true },
    },
    {
      id: "medida-18",
      title: "Medida no disponible 18 cm",
      message: "50 toppers de 18 cm",
      expected: { productType: "cake_topper", quantity: 50, sizeCm: 18 },
    },
    {
      id: "neon-barberia",
      title: "Neón que diga Barbería",
      message: "Un neón que diga Barbería",
      expected: { productType: "letrero_neon", quantity: 1, textNames: "Barbería" },
    },
    {
      id: "laura-perez-conflicto",
      title: "Nombre distinto con teléfono ya registrado",
      message: "soy Laura Pérez, mi cel 449 123 4567, quiero 10 toppers",
      expected: {
        clientName: "Laura Pérez",
        phone: "4491234567",
        productType: "cake_topper",
        quantity: 10,
      },
    },
  ];

  function valuesEqual(actual, expected) {
    if (expected === null) return actual === null || actual === "" || actual === undefined;
    return actual === expected;
  }

  function runSample(sample, parser) {
    const parsed = parser.parseMessage(sample.message, { now: new Date(NOW) });
    const failures = [];
    Object.keys(sample.expected).forEach(function (key) {
      if (key === "notesIncludes") {
        const notes = String(parsed.notes || "").toLowerCase();
        sample.expected.notesIncludes.forEach(function (piece) {
          if (notes.indexOf(String(piece).toLowerCase()) === -1) {
            failures.push('notes debía incluir "' + piece + '" y quedó "' + parsed.notes + '"');
          }
        });
        return;
      }
      if (!valuesEqual(parsed[key], sample.expected[key])) {
        failures.push(
          key + ": se esperaba " + JSON.stringify(sample.expected[key]) + " y salió " + JSON.stringify(parsed[key])
        );
      }
    });
    return { id: sample.id, title: sample.title, parsed: parsed, failures: failures, ok: failures.length === 0 };
  }

  function runQuoteChecks(parser, quoteApi) {
    const now = new Date(NOW);
    const directory = root.ESMA_EXAMPLE_CLIENTS || [];
    const checks = [];

    function add(id, title, ok, detail, parsed) {
      checks.push({
        id: id,
        title: title,
        parsed: parsed || {},
        failures: ok ? [] : [detail],
        ok: ok,
      });
    }

    const cake = parser.parseMessage(SAMPLES[0].message, { now: now });
    const cakeDraft = quoteApi.buildDraft(cake, { directory: directory });
    add(
      "precio-50",
      "Precio cake topper 50+",
      cakeDraft.items[0].unitPrice === 70 && cakeDraft.total === 3500,
      "se esperaba 70 c/u y total 3500, salió " + cakeDraft.items[0].unitPrice + " / " + cakeDraft.total,
      cakeDraft
    );

    const miles = parser.parseMessage("1,000 toppers de 15 cm", { now: now });
    const milesDraft = quoteApi.buildDraft(miles, { directory: directory });
    add(
      "miles-total",
      "1,000 toppers no queda en 0 piezas",
      milesDraft.quantity === 1000 && milesDraft.items[0].quantity === 1000 && milesDraft.total > 0,
      "cantidad/total incorrectos: " + milesDraft.quantity + " / " + milesDraft.total,
      milesDraft
    );

    const neon = parser.parseMessage(SAMPLES[2].message, { now: now });
    const neonDraft = quoteApi.buildDraft(neon, { directory: directory });
    add(
      "precio-neon",
      "Precio letrero 60 cm",
      neonDraft.items[0].unitPrice === 1800,
      "se esperaba 1800 y salió " + neonDraft.items[0].unitPrice,
      neonDraft
    );

    const wa = quoteApi.buildWhatsAppMessage(cakeDraft);
    const anticipoCount = (wa.match(/anticipo/gi) || []).length;
    add(
      "wa-saludo",
      "WhatsApp: saludo primero, sin lenguaje interno",
      /^Hola, María:/.test(wa) &&
        /pastel se ve de revista/i.test(wa) &&
        anticipoCount === 1 &&
        !/escal[oó]n/i.test(wa) &&
        !/pendiente de Edgar/i.test(wa) &&
        !/Precio pendiente/i.test(wa),
      "mensaje inesperado:\n" + wa,
      { wa: wa }
    );

    const otro = parser.parseMessage(SAMPLES[7].message, { now: now });
    const otroDraft = quoteApi.buildDraft(otro, { directory: directory });
    const otroWa = quoteApi.buildWhatsAppMessage(otroDraft);
    add(
      "precio-faltante",
      "Sin precio no hay PDF/WhatsApp al cliente",
      otroDraft.review.canSend === false &&
        otroWa === "" &&
        otroDraft.review.issues.some(function (issue) { return issue.code === "price"; }),
      "debía bloquear el envío por precio faltante",
      otroDraft
    );

    const cero = parser.parseMessage("Quiero 0 toppers", { now: now });
    const ceroDraft = quoteApi.buildDraft(cero, { directory: directory });
    add(
      "cantidad-faltante",
      "Cantidad 0 se marca faltante y bloquea envío",
      ceroDraft.quantity === 0 &&
        ceroDraft.quantityMissing === true &&
        ceroDraft.review.canSend === false,
      "la cantidad 0 no se marcó como faltante",
      ceroDraft
    );

    const laura = parser.parseMessage("soy Laura Pérez, mi cel 449 123 4567, quiero 10 toppers", { now: now });
    const lauraDraft = quoteApi.buildDraft(laura, { directory: directory });
    add(
      "conflicto-nombre",
      "Teléfono existente con otro nombre pregunta, no pisa",
      lauraDraft.clientName === "Laura Pérez" &&
        lauraDraft.nameConflict &&
        lauraDraft.nameConflict.existingName === "María López" &&
        /misma persona o actualizo el nombre/i.test(lauraDraft.nameConflict.question) &&
        lauraDraft.review.canSend === false,
      "no preguntó el conflicto de nombre o pisó el dato",
      lauraDraft
    );

    const medida = parser.parseMessage("50 toppers de 18 cm", { now: now });
    const medidaDraft = quoteApi.buildDraft(medida, { directory: directory });
    add(
      "medida-no-disponible",
      "18 cm avisa medidas disponibles, no dice que falta",
      medidaDraft.sizeStatus === "unavailable" &&
        medidaDraft.sizeMessage === "Manejamos 15 o 20 cm, ¿cuál prefieres?",
      "aviso de medida: " + medidaDraft.sizeStatus + " / " + medidaDraft.sizeMessage,
      medidaDraft
    );

    const neonBarber = parser.parseMessage("Un neón que diga Barbería", { now: now });
    const neonBarberDraft = quoteApi.buildDraft(neonBarber, { directory: directory });
    add(
      "neon-texto",
      "Neón conserva el texto Barbería",
      neonBarberDraft.textNames === "Barbería" && /Barbería/.test(neonBarberDraft.items[0].description),
      "se perdió el texto del neón",
      neonBarberDraft
    );

    return checks;
  }

  function runAll(parser, quoteApi) {
    const parsed = SAMPLES.map(function (sample) {
      return runSample(sample, parser);
    });
    if (quoteApi) return parsed.concat(runQuoteChecks(parser, quoteApi));
    return parsed;
  }

  const api = { NOW: NOW, SAMPLES: SAMPLES, runSample: runSample, runQuoteChecks: runQuoteChecks, runAll: runAll };
  root.ESMA_SAMPLES = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
