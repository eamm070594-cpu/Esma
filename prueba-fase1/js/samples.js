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

  function runAll(parser) {
    return SAMPLES.map(function (sample) {
      return runSample(sample, parser);
    });
  }

  const api = { NOW: NOW, SAMPLES: SAMPLES, runSample: runSample, runAll: runAll };
  root.ESMA_SAMPLES = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
