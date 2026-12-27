#!/usr/bin/env node
/**
 * Prueba de acomodo y merma: algoritmo viejo (filas) vs nuevo (MaxRects).
 * Uso: node v2/test-acomodo.js
 */
const nest = require("./nest.js");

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
console.log("  Nuevo cobra", nuevoDemo.cobrar, "hoja (franja acomodada; merma de catálogo: falta dato).");
console.log("");
console.log(process.exitCode ? "Hubo fallos." : "Todas las comprobaciones de geometría pasaron.");
