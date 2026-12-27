/**
 * Tabla de precios de EJEMPLO. Valores ficticios para el prototipo.
 * Editar solo este objeto para cambiar tarifas; el resto del código las lee de aquí.
 */
(function (root) {
  const PRICE_TABLE = {
    example: true,
    label: "PRECIOS DE EJEMPLO — no son tarifas reales de producción",
    currency: "MXN",
    bulkQty: 50,
    products: {
      cake_topper: {
        id: "cake_topper",
        label: "Cake topper",
        unit: "pza",
        unitPrice: 85,
        bulkPrice: 70,
        defaultSizeCm: 15,
        sizeNote: "Precio de ejemplo para 15 cm",
        keywords: [
          "cake toppers",
          "cake topper",
          "toppers de pastel",
          "topper de pastel",
          "toppers para pastel",
          "topper para pastel",
          "cake-toppers",
          "cake-topper",
          "toppers",
          "topper",
        ],
      },
      mini_topper: {
        id: "mini_topper",
        label: "Mini topper",
        unit: "pza",
        unitPrice: 25,
        bulkPrice: 20,
        defaultSizeCm: 8,
        keywords: [
          "mini toppers",
          "mini topper",
          "minitoppers",
          "minitopper",
          "mini-toppers",
          "mini-topper",
          "toppers mini",
          "topper mini",
        ],
      },
      termo: {
        id: "termo",
        label: "Termo grabado",
        unit: "pza",
        unitPrice: 180,
        bulkPrice: 150,
        keywords: [
          "termos grabados",
          "termo grabado",
          "termos",
          "termo",
          "vasos termicos",
          "vaso termico",
        ],
      },
      letrero_neon: {
        id: "letrero_neon",
        label: "Letrero neón",
        unit: "pza",
        fromPrice: 1800,
        fromSizeCm: 60,
        defaultSizeCm: 60,
        sizeNote: "Desde $1,800 de ejemplo para 60 cm; otras medidas se escalan",
        keywords: [
          "letreros de neon",
          "letrero de neon",
          "letreros neon",
          "letrero neon",
          "letreros de neón",
          "letrero de neón",
          "letrero neón",
          "letreros neón",
          "neon led",
          "neón led",
          "neon",
          "neón",
        ],
      },
      caja_mdf: {
        id: "caja_mdf",
        label: "Caja MDF",
        unit: "pza",
        unitPrice: 60,
        keywords: [
          "cajas de mdf",
          "caja de mdf",
          "cajas mdf",
          "caja mdf",
          "cajitas mdf",
          "cajita mdf",
          "cajas de madera mdf",
        ],
      },
      otro: {
        id: "otro",
        label: "Otro",
        unit: "pza",
        unitPrice: 0,
        keywords: [],
      },
    },
  };

  root.ESMA_PRICE_TABLE = PRICE_TABLE;
  if (typeof module !== "undefined" && module.exports) module.exports = PRICE_TABLE;
})(typeof globalThis !== "undefined" ? globalThis : this);
