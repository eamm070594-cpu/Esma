#!/usr/bin/env node
"use strict";

const path = require("path");
const brand = require("./brand-config.js");
const prices = require("./price-table.js");
const parser = require("./parser.js");
const quote = require("./quote.js");
const samples = require("./samples.js");

global.ESMA_BRAND = brand;
global.ESMA_PRICE_TABLE = prices;

const results = samples.runAll(parser);
let failed = 0;

results.forEach(function (result) {
  if (result.ok) {
    console.log("OK  " + result.id + " — " + result.title);
  } else {
    failed += 1;
    console.log("FAIL " + result.id + " — " + result.title);
    result.failures.forEach(function (line) {
      console.log("     " + line);
    });
    console.log("     parsed:", JSON.stringify(result.parsed, null, 2));
  }
});

const cake = parser.parseMessage(samples.SAMPLES[0].message, { now: new Date(samples.NOW) });
const draft = quote.buildDraft(cake);
if (draft.items[0].unitPrice !== 70) {
  failed += 1;
  console.log("FAIL precio cake topper 50+: se esperaba 70 y salió " + draft.items[0].unitPrice);
} else {
  console.log("OK  precio cake topper 50+ = 70 (ejemplo)");
}

const neon = parser.parseMessage(samples.SAMPLES[2].message, { now: new Date(samples.NOW) });
const neonDraft = quote.buildDraft(neon);
if (neonDraft.items[0].unitPrice !== 1800) {
  failed += 1;
  console.log("FAIL precio letrero 60 cm: se esperaba 1800 y salió " + neonDraft.items[0].unitPrice);
} else {
  console.log("OK  precio letrero neón 60 cm = 1800 (ejemplo)");
}

const wa = quote.buildWhatsAppMessage(draft);
if (!/pastel se ve de revista/i.test(wa) || !/Total/i.test(wa)) {
  failed += 1;
  console.log("FAIL mensaje de WhatsApp no empieza por el beneficio o no incluye total");
} else {
  console.log("OK  mensaje de WhatsApp: beneficio primero y precio después");
}

console.log("");
console.log(results.length + " mensajes de ejemplo · " + (results.length - results.filter(function (r) { return !r.ok; }).length) + " parser OK");
if (failed) {
  console.log(failed + " prueba(s) fallaron");
  process.exit(1);
}
console.log("Todas las pruebas pasaron");
console.log("config:", path.basename(require.resolve("./price-table.js")));
