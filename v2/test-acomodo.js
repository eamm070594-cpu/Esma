#!/usr/bin/env node
/**
 * Prueba de acomodo y merma: algoritmo viejo (filas) vs nuevo (MaxRects).
 * Uso: node v2/test-acomodo.js
 */
const nest = require("./nest.js");
const dxf = require("./dxf.js");
const fs = require("fs");
const path = require("path");

const HOJA = { W: 122, H: 244, sep: 0.5, mermaVieja: 10 };

const CASOS = [
  {
    nombre: "Hueco bajo piezas bajitas: 3 de 90×80 + 6 de 30×25",
    piezas: [
      { label: "alta", w: 90, h: 80, qty: 3 },
      { label: "baja", w: 30, h: 25, qty: 6 },
    ],
  },
  {
    nombre: "Relleno lateral: 2 de 80×60 + 12 de 40×40",
    piezas: [
      { label: "panel", w: 80, h: 60, qty: 2 },
      { label: "cuadro", w: 40, h: 40, qty: 12 },
    ],
  },
  {
    nombre: "Letras planas 30×30 (10 pzas)",
    piezas: [{ label: "letra", w: 30, h: 30, qty: 10 }],
  },
  {
    nombre: "Mezcla letrero: frente + laterales",
    piezas: [
      { label: "frente", w: 80, h: 40, qty: 1 },
      { label: "lado", w: 40, h: 12, qty: 4 },
      { label: "tapa", w: 20, h: 20, qty: 3 },
    ],
  },
  {
    nombre: "Piezas que casi llenan la hoja",
    piezas: [
      { label: "A", w: 60, h: 120, qty: 2 },
      { label: "B", w: 60, h: 120, qty: 2 },
    ],
  },
];

function assert(cond, msg) {
  if (!cond) {
    console.error("FALLO:", msg);
    process.exitCode = 1;
  }
}

console.log("ESMA v2 · prueba de acomodo y merma");
console.log("Hoja", HOJA.W + "×" + HOJA.H, "cm · sep", HOJA.sep, "cm · merma vieja", HOJA.mermaVieja + "%");
console.log("");

const filas = [];
for (const c of CASOS) {
  const r = nest.resumenCaso(c.nombre, c.piezas, HOJA.W, HOJA.H, HOJA.sep, HOJA.mermaVieja);
  filas.push(r);
  console.log("▸", c.nombre);
  console.log("  Viejo  hojas:", r.viejo.hojas, " aprov:", r.viejo.aprov + "%", " cobra área+10%:", r.viejo.cobrarArea, " cobra franja+10%:", r.viejo.cobrarFranja);
  console.log("  Nuevo  hojas:", r.nuevo.hojas, " aprov:", r.nuevo.aprov + "%", " cobra (franja, merma falta dato):", r.nuevo.cobrar);
  if (r.nuevo.hojas < r.viejo.hojas) console.log("  → el acomodo nuevo usa menos hojas");
  else if (r.nuevo.hojas === r.viejo.hojas && r.nuevo.aprov > r.viejo.aprov) console.log("  → mismas hojas, mejor aprovechamiento (área neta vs área con sep)");
  else if (r.nuevo.hojas === r.viejo.hojas) console.log("  → mismas hojas físicas");
  else console.log("  → revisar: el nuevo usó más hojas");
  console.log("");

  const packed = nest.acomodarMaxRects(c.piezas, HOJA.W, HOJA.H, HOJA.sep, true);
  packed.hojas.forEach((h, i) => {
    h.piezas.forEach((p) => {
      assert(p.x >= -1e-6 && p.y >= -1e-6, c.nombre + " pieza fuera de origen");
      assert(p.x + p.w <= HOJA.W + 1e-6 && p.y + p.h <= HOJA.H + 1e-6, c.nombre + " pieza sale de la hoja " + (i + 1));
    });
    for (let a = 0; a < h.piezas.length; a++) {
      for (let b = a + 1; b < h.piezas.length; b++) {
        const A = h.piezas[a], B = h.piezas[b];
        const sep = HOJA.sep;
        const overlap = A.x < B.x + B.w + sep - 1e-6 && A.x + A.w + sep > B.x + 1e-6 && A.y < B.y + B.h + sep - 1e-6 && A.y + A.h + sep > B.y + 1e-6;
        assert(!overlap, c.nombre + " piezas encimadas en hoja " + (i + 1));
      }
    }
  });
}

const hueco = filas[0];
assert(hueco.nuevo.hojas <= hueco.viejo.hojas, "el caso de huecos no debe usar más hojas que el viejo");
assert(filas[0].nuevo.hojas < filas[0].viejo.hojas || filas[1].nuevo.hojas < filas[1].viejo.hojas,
  "al menos un caso de huecos debe usar menos hojas con MaxRects");

const letras = CASOS.find((c) => /Letras planas/.test(c.nombre));
const mermaDemo = nest.cobroViejo(
  nest.acomodarFilas(letras.piezas, HOJA.W, HOJA.H, HOJA.sep, true),
  HOJA.W, HOJA.H, 10, "area"
);
const nuevoDemo = nest.cobroNuevo(
  nest.acomodarMaxRects(letras.piezas, HOJA.W, HOJA.H, HOJA.sep, true),
  HOJA.W, HOJA.H, null
);
console.log("Merma doble (caso letras 30×30):");
console.log("  Viejo cobra", mermaDemo.cobrar, "hoja (área con sep + 10%).");
console.log("  Nuevo cobra", nuevoDemo.cobrar, "hoja (área + sobrante no reutilizable; merma de catálogo: falta dato).");
console.log("");

// Bug de costo: 200×40 no debe cobrar la franja completa (0.83).
const tira = nest.acomodarMaxRects([{ label: "tira", w: 200, h: 40, qty: 1 }], HOJA.W, HOJA.H, HOJA.sep, true);
const cobroTira = nest.cobroNuevo(tira, HOJA.W, HOJA.H, null);
const areaHoja = HOJA.W * HOJA.H;
const esperadoTira = Math.ceil((200 * 40) / areaHoja * 100 - 1e-9) / 100;
console.log("Costo pieza 200×40:");
console.log("  Antes (franja) 0.83 hoja. Ahora cobra", cobroTira.cobrar, "· franja geométrica", cobroTira.franja, "· área pieza", 200 * 40, "cm²");
assert(tira.hojas.length === 1, "la tira 200×40 debe caber en 1 hoja girada");
assert(cobroTira.cobrar < 0.4, "200×40 no debe cobrar la franja completa");
assert(Math.abs(cobroTira.cobrar - esperadoTira) <= 0.02, "200×40 debe cobrar cerca del área de la pieza (" + esperadoTira + "), no 0.83");
assert(cobroTira.franja >= 0.8, "la franja geométrica sigue cerca de 0.83; el cobro ya no la usa");

const lado = nest.acomodarMaxRects([{ label: "lado", w: 40, h: 30, qty: 1 }], HOJA.W, HOJA.H, HOJA.sep, true);
const cobroLado = nest.cobroNuevo(lado, HOJA.W, HOJA.H, null);
console.log("Costo pieza 40×30 (deja sobrante reusable al lado): cobra", cobroLado.cobrar);
assert(cobroLado.cobrar < 0.2, "40×30 no debe cobrar toda la franja de alto");

const lleno = nest.acomodarMaxRects([{ label: "lleno", w: 120, h: 40, qty: 1 }], HOJA.W, HOJA.H, 0.5, true);
const cobroLleno = nest.cobroNuevo(lleno, HOJA.W, HOJA.H, null);
console.log("Costo pieza casi de todo el ancho 120×40: cobra", cobroLleno.cobrar, "(el sobrante lateral es menor a 10 cm y sí se cobra)");
assert(cobroLleno.cobrar > cobroLado.cobrar, "si el sobrante lateral no se puede reutilizar, se cobra más que una pieza angosta");

const dxfTxt = fs.readFileSync(path.join(__dirname, "ejemplos", "pieza-prueba.dxf"), "utf8");
const dxfPiezas = dxf.piezasDesdeDXF(dxfTxt, "prueba");
console.log("DXF de prueba:", dxfPiezas.piezas.map((p) => p.w + "×" + p.h + " cm área " + p.areaCm2).join(" · "), "unidad", dxfPiezas.unidad);
assert(dxfPiezas.unidad === "mm", "INSUNITS 4 debe leerse como mm");
assert(dxfPiezas.piezas.length === 2, "el DXF de prueba debe dar 2 piezas");
assert(Math.abs(dxfPiezas.piezas[0].w - 20) < 0.2 && Math.abs(dxfPiezas.piezas[0].h - 8) < 0.2, "rectángulo 200×80 mm = 20×8 cm");
assert(dxfPiezas.piezas[1].w > 4.5 && dxfPiezas.piezas[1].w < 5.5, "círculo radio 25 mm ≈ 5 cm de caja");
const dxfCm = dxf.piezasDesdeDXF(dxfTxt, "prueba", "cm");
assert(Math.abs(dxfCm.piezas[0].w - 200) < 1, "si se fuerza cm, 200 unidades = 200 cm");

const varias = [
  { label: "a", w: 34, h: 57, qty: 1 },
  { label: "b", w: 25, h: 62, qty: 1 },
  { label: "c", w: 30, h: 144, qty: 1 },
  { label: "d", w: 63, h: 89, qty: 1 },
  { label: "e", w: 98, h: 57, qty: 1 },
  { label: "sil", w: 40, h: 34, qty: 2 },
];
const nestVarias = nest.acomodarMaxRects(varias, HOJA.W, HOJA.H, HOJA.sep, true);
assert(!nest.hayTraslape(nestVarias.hojas, HOJA.sep), "el acomodo no debe traslapar piezas ni saltarse la separación");
nestVarias.hojas.forEach((h) => h.piezas.forEach((p) => {
  assert(p.x >= -1e-6 && p.y >= -1e-6 && p.x + p.w <= HOJA.W + 1e-6 && p.y + p.h <= HOJA.H + 1e-6, "pieza fuera de la hoja");
}));
const cobroVarias = nest.cobroNuevo(nestVarias, HOJA.W, HOJA.H, 10);
console.log("Varias piezas + 2 siluetas: hojas", nestVarias.hojas.length, "traslape", nest.hayTraslape(nestVarias.hojas, HOJA.sep), "aprov", cobroVarias.aprov + "%", "cobra", cobroVarias.cobrar);
assert(cobroVarias.cobrar + 1e-9 >= cobroVarias.aprov / 100, "el cobro no puede ser menor que el área de las piezas");
assert(cobroVarias.explicacion.indexOf("Aprovechamiento real") >= 0, "el cobro debe explicar el aprovechamiento real");

const siluetas = Array.from({ length: 11 }, (_, i) => ({ label: "sil" + i, w: 40, h: 40, qty: 1, areaCm2: 1100 }));
const nestSil = nest.acomodarMaxRects(siluetas, HOJA.W, HOJA.H, HOJA.sep, true);
assert(nestSil.hojas.length === 1, "11 siluetas 40×40 deben caber en 1 hoja");
assert(!nest.hayTraslape(nestSil.hojas, HOJA.sep), "las siluetas 40×40 no deben traslaparse");
const filasY = {};
nestSil.hojas[0].piezas.forEach((p) => {
  const k = String(Math.round(p.y * 2) / 2);
  filasY[k] = (filasY[k] || 0) + 1;
});
const maxFila = Math.max(...Object.values(filasY));
console.log("11 siluetas 40×40: hojas", nestSil.hojas.length, "máximo por fila", maxFila, "filas", filasY);
assert(maxFila >= 3, "en hoja 122 cm deben caber 3 siluetas de 40 cm por fila");
const cobroSil = nest.cobroNuevo(nestSil, HOJA.W, HOJA.H, null);
const aprovReal = Math.round((11 * 1100) / (HOJA.W * HOJA.H) * 100);
assert(cobroSil.areaPiezas === 11 * 1100, "el aprovechamiento debe usar el área real de la silueta, no el rectángulo");
assert(cobroSil.aprov === aprovReal, "el % debe salir del área real");
assert(cobroSil.cobrar + 1e-9 >= cobroSil.areaPiezas / (HOJA.W * HOJA.H), "el cobro no puede ser menor que el área real");
if (cobroSil.restos && cobroSil.restos.length) {
  assert(cobroSil.restos.every((r) => Math.min(r.w, r.h) >= 20), "solo se descuenta un rectángulo reusable de al menos 20 cm");
  assert(cobroSil.cobrar < 1, "si queda sobrante reusable, no se cobra la hoja completa");
} else {
  assert(cobroSil.cobrar >= 1 - 1e-9, "si no queda sobrante reusable, se cobra la hoja");
}
console.log("  área real", cobroSil.areaPiezas, "cm² · aprov", cobroSil.aprov + "% · cobra", cobroSil.cobrar, "·", cobroSil.explicacion);

const pato = nest.acomodarMaxRects([{ label: "pato", w: 40, h: 50, qty: 1, areaCm2: 1000, forma: "foto" }], HOJA.W, HOJA.H, HOJA.sep, true);
const cobroPato = nest.cobroNuevo(pato, HOJA.W, HOJA.H, null);
const cajaPato = 40 * 50;
console.log("Silueta irregular ~50% de su caja:", "real", cobroPato.aprov + "%", "a cobrar", cobroPato.aprovCobrar + "%", "caja", cobroPato.areaCaja, "cobra", cobroPato.cobrar);
assert(cobroPato.areaPiezas === 1000, "el aprovechamiento real sigue usando el área de la silueta");
assert(cobroPato.areaCaja === cajaPato, "el aprovechamiento a cobrar debe usar el área de la caja");
assert(cobroPato.aprov === Math.round(1000 / (HOJA.W * HOJA.H) * 100), "el % real sale del área de la silueta");
assert(cobroPato.aprovCobrar === Math.round(cajaPato / (HOJA.W * HOJA.H) * 100), "el % a cobrar sale del rectángulo de la pieza");
assert(cobroPato.aprovCobrar > cobroPato.aprov, "en una figura irregular, a cobrar debe ser mayor que el área real");
assert(cobroPato.cobrar + 1e-9 >= cajaPato / (HOJA.W * HOJA.H), "el costo no puede cobrar menos que la caja de la figura");
assert(cobroPato.explicacion.indexOf("Aprovechamiento a cobrar") >= 0, "el cobro debe explicar el aprovechamiento a cobrar");

const dxfNest = nest.acomodarMaxRects(dxfPiezas.piezas, HOJA.W, HOJA.H, HOJA.sep, true);
assert(!nest.hayTraslape(dxfNest.hojas, HOJA.sep), "las piezas DXF no deben traslaparse");

console.log("");
console.log(process.exitCode ? "Hubo fallos." : "Todas las comprobaciones de geometría, costo y DXF pasaron.");
