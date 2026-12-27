#!/usr/bin/env node
const p = require("./plantillas.js");
function assert(cond, msg) { if (!cond) { console.error("FALLO:", msg); process.exitCode = 1; } }

assert(p.pasoCantidad("pza") === "1", "las piezas suben de 1 en 1");
assert(p.pasoCantidad("pieza") === "1", "pieza usa paso 1");
assert(p.pasoCantidad("m2") === "0.01", "m2 admite decimales");
assert(p.pasoCantidad("kg") === "0.01", "kg admite decimales");

const quotes = [
  { id: "a", name: "Termo logo", code: "0001", marginPct: 40, products: [{ matPick: "Termo", desc: "Termo", qty: 10, unitPrice: 80 }], routes: [{ routeName: "Grabado", hours: 1, rate: 200 }], extras: [] },
  { id: "b", name: "Termos evento", code: "0002", marginPct: 50, products: [{ matPick: "Termo", desc: "Termo", qty: 20, unitPrice: 90 }], routes: [{ routeName: "Grabado", hours: 2, rate: 200 }], extras: [{ label: "Envío", amount: 150 }] },
  { id: "c", name: "Letrero neón", code: "0003", products: [{ matPick: "Neón", desc: "Neón", qty: 1, unitPrice: 500 }], routes: [], extras: [] },
];
const tpls = p.armarPlantillas(quotes);
assert(tpls.length === 1, "solo arma plantilla si el producto se repite");
assert(tpls[0].name === "Cotización de termo genérica", "la plantilla de termo tiene nombre claro");
assert(tpls[0].products[0].unitPrice === 85, "el precio es la mediana de las cotizaciones reales");
assert(tpls[0].fuentes.length === 2, "guarda de qué cotizaciones salió");
assert(tpls[0].extras.length === 0, "un extra que no se repite no entra a la plantilla");
console.log(process.exitCode ? "Hubo fallos." : "Plantillas y paso de cantidad: ok");
