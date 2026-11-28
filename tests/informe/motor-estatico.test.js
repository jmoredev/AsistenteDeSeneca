"use strict";

// Regla: el motor de PDF no puede hacer nada que RP-06 y S6 prohíben (T5 de
// odd/tasks/informe-inicial.md; RP-06 y RT-08 de REQUISITOS.md): sin red, sin
// `eval`/`new Function`, sin almacenamiento y sin registrar datos. Como eso no
// se ve en una prueba de comportamiento (nunca ocurre), se comprueba el código
// empaquetado: es una regla sobre lo que viaja en la extensión.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const INFORME = path.join(__dirname, "..", "..", "extension", "informe");
const MOTOR = path.join(INFORME, "motor-typst.js");
const RECURSOS = path.join(INFORME, "recursos-motor.js");

const motor = fs.readFileSync(MOTOR, "utf8");
const recursos = fs.readFileSync(RECURSOS, "utf8");

test("el motor no trae red, ni eval, ni almacenamiento, ni registros (RP-06, S6)", () => {
  for (const prohibido of ["fetch(", "new Function", "eval(", "chrome.storage", "console.", "XMLHttpRequest", "import("]) {
    assert.equal(motor.includes(prohibido), false, `motor-typst.js no puede contener «${prohibido}»`);
  }

  // Tampoco toca la API del navegador ni el almacenamiento de la extensión: los
  // bytes del motor y las fuentes se los da quien llama (en la extensión, el
  // cargador; en los tests, el sistema de ficheros).
  assert.equal(/chrome\b|browser\.|localStorage|sessionStorage|indexedDB/.test(motor), false);

  // El WASM se instancia desde bytes empaquetados: no se le pasa una URL.
  assert.match(motor, /WebAssembly\.instantiate|module_or_path/);
});

test("el cargador de los ficheros empaquetados vive aparte del motor (RP-06, RT-08)", () => {
  // `chrome.runtime.getURL` y el `fetch` del propio paquete están SOLO aquí, de
  // modo que el motor se puede cargar desde Node sin `chrome` (y así lo prueban
  // los tests).
  assert.match(recursos, /globalThis\.chrome/);
  assert.match(recursos, /runtime\.getURL\(/);
  assert.match(recursos, /fetch\(/);
  assert.equal(/new Function|eval\(/.test(recursos), false);
  assert.equal(/console\./.test(recursos), false);
  assert.equal(/chrome\.storage/.test(recursos), false);

  // Solo pide las rutas del paquete: una ruta de red o un host no aparecen.
  assert.equal(/https?:\/\//.test(recursos), false);

  for (const ruta of [
    ["vendor", "typst", "typst_ts_web_compiler_bg.wasm"],
    ["vendor", "typst", "fonts", "LibertinusSerif-Regular.otf"],
    ["vendor", "typst", "fonts", "LibertinusSerif-Bold.otf"],
  ]) {
    assert.ok(recursos.includes(ruta.join("/")), `el cargador pide ${ruta.join("/")}`);
    assert.ok(fs.existsSync(path.join(__dirname, "..", "..", "extension", ...ruta)), `existe ${ruta.join("/")}`);
  }
});
