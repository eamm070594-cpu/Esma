#!/usr/bin/env node
"use strict";

const path = require("path");
const brand = require("./brand-config.js");
const prices = require("./price-table.js");
const clients = require("./example-clients.js");
const parser = require("./parser.js");
const quote = require("./quote.js");
const samples = require("./samples.js");

global.ESMA_BRAND = brand;
global.ESMA_PRICE_TABLE = prices;
global.ESMA_EXAMPLE_CLIENTS = clients;

const results = samples.runAll(parser, quote);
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

console.log("");
console.log(
  results.length +
    " pruebas · " +
    results.filter(function (r) { return r.ok; }).length +
    " OK"
);
if (failed) {
  console.log(failed + " prueba(s) fallaron");
  process.exit(1);
}
console.log("Todas las pruebas pasaron");
console.log("config:", path.basename(require.resolve("./price-table.js")));
