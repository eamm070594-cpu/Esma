/**
 * Marca de ejemplo — editable para white-label.
 * No lee Firebase ni archivos de producción.
 */
(function (root) {
  const BRAND = {
    name: "ESMA Industrial",
    shortName: "ESMA",
    tagline: "Corte láser, grabado y letreros",
    logoPlaceholder: "E",
    logoUrl: "",
    colors: {
      accent: "#0d9488",
      accentDark: "#0f766e",
      accentSoft: "#f0fdfa",
      ink: "#14221f",
      muted: "#5b6b67",
      paper: "#f4f7f6",
      card: "#ffffff",
      line: "#d7e3df",
      warn: "#b45309",
      warnSoft: "#fff7ed",
      ok: "#15803d",
      whatsapp: "#128c7e",
    },
    quoteValidityDays: 15,
    depositPercent: 50,
    currency: "MXN",
    locale: "es-MX",
    materials: {
      cake_topper: "Acrílico cortado a láser, acabado limpio (dato de ejemplo)",
      mini_topper: "Acrílico delgado para cupcakes y postres (dato de ejemplo)",
      termo: "Termo de acero con grabado láser del logo o nombre (dato de ejemplo)",
      letrero_neon: "Neón LED flexible sobre base de acrílico (dato de ejemplo)",
      caja_mdf: "Caja de MDF cortada a láser, lista para armar (dato de ejemplo)",
      recuerdo: "Recuerdo de MDF cortado a láser (dato de ejemplo)",
      otro: "Material por confirmar en el taller (dato de ejemplo)",
    },
    benefits: {
      cake_topper:
        "Tu pastel se ve de revista y las fotos de la fiesta quedan con el nombre o la fecha que pediste.",
      mini_topper:
        "Cada postre o cupcake sale personalizado, sin tener que decorar uno por uno a mano.",
      termo:
        "Tus invitados o tu equipo se llevan un termo útil, con tu logo o nombre grabado para que no se borre.",
      letrero_neon:
        "Tu espacio se reconoce de noche y de día: el letrero llama la atención y deja claro el nombre del negocio o del evento.",
      caja_mdf:
        "Tus recuerdos o regalos llegan presentados, listos para entregar, con un acabado de taller.",
      recuerdo:
        "Tus invitados se llevan un recuerdo del evento, listo para entregar.",
      otro:
        "Te armamos una pieza a la medida para que el evento o el negocio se vea como lo imaginaste.",
    },
    exampleBanner: "VERSIÓN DE PRUEBA — datos de ejemplo",
  };

  root.ESMA_BRAND = BRAND;
  if (typeof module !== "undefined" && module.exports) module.exports = BRAND;
})(typeof globalThis !== "undefined" ? globalThis : this);
