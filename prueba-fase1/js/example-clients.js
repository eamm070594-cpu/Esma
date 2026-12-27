/**
 * Directorio de clientes de EJEMPLO. No lee Firebase ni datos reales.
 * El prototipo lo copia a localStorage la primera vez.
 */
(function (root) {
  const EXAMPLE_CLIENTS = [
    { name: "María López", phone: "4491234567", example: true },
    { name: "Carlos Ruiz", phone: "4499876543", example: true },
  ];

  root.ESMA_EXAMPLE_CLIENTS = EXAMPLE_CLIENTS;
  if (typeof module !== "undefined" && module.exports) module.exports = EXAMPLE_CLIENTS;
})(typeof globalThis !== "undefined" ? globalThis : this);
