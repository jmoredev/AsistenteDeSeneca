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
const glue = fs.readFileSync(path.join(INFORME, "..", "vendor", "typst", "typst_ts_web_compiler.mjs"), "utf8");

// Tabla de la lista blanca: los ÚNICOS textos de código con los que el WASM
// llama a `new Function` (medidos con una sonda sobre el glue empaquetado; ver
// `extension/vendor/typst/VENDOR.md`). Son constantes del propio WASM, no
// datos. El motor los compara con `JSON.stringify` y devuelve una función
// escrita a mano; cualquier otra lista falla cerrado con `EvalError`. Se
// escriben sin espacios porque son exactamente el JSON de la lista de
// argumentos (`JSON.stringify`).
const LISTA_BLANCA = [
  ["return 0"],
  ["return true"],
  ["path","return path"],
  ["throw new Error('Dummy AccessModel, please initialize compiler with withAccessModel()')"],
  ["throw new Error('Dummy Registry, please initialize compiler with withPackageRegistry()')"],
];

test("el motor no trae red, ni eval, ni almacenamiento, ni registros (RP-06, S6)", () => {
  for (const prohibido of ["fetch(", "eval(", "chrome.storage", "console.", "XMLHttpRequest", "import("]) {
    assert.equal(motor.includes(prohibido), false, `motor-typst.js no puede contener «${prohibido}»`);
  }

  // Tampoco construye funciones desde cadenas: `new Function(...)` es justo lo
  // que la CSP de la extensión prohíbe, y el sustituto de la lista blanca vive
  // aquí sin llamar nunca al Function real. Ni construir ni llamar a Function.
  assert.equal(/\bnew\s+(?:globalThis\.)?Function\s*\(/.test(motor), false, "motor-typst.js no puede escribir «new Function(»");
  assert.equal(/\bFunction\s*\(/.test(motor), false, "motor-typst.js no puede llamar a Function con cadenas");

  // Tampoco toca la API del navegador ni el almacenamiento de la extensión: los
  // bytes del motor y las fuentes se los da quien llama (en la extensión, el
  // cargador; en los tests, el sistema de ficheros).
  assert.equal(/chrome\b|browser\.|localStorage|sessionStorage|indexedDB/.test(motor), false);

  // El WASM se instancia desde bytes empaquetados: no se le pasa una URL.
  assert.match(motor, /WebAssembly\.instantiate|module_or_path/);
});

test("el motor solo admite la lista blanca de código del glue y falla cerrado con lo demás (RP-06, VENDOR.md)", () => {
  // Cada lista de la tabla está escrita tal cual en el motor: si alguien la
  // cambia o la amplía, este test lo dice.
  for (const argumentos of LISTA_BLANCA) {
    assert.ok(
      motor.includes(JSON.stringify(argumentos)),
      `falta en motor-typst.js la entrada de la lista blanca ${JSON.stringify(argumentos)}`
    );
  }

  // La comparación es por el JSON de los argumentos y lo desconocido es un
  // EvalError: nunca se compila ninguna cadena.
  assert.match(motor, /JSON\.stringify/);
  assert.match(motor, /EvalError/);
  assert.match(motor, /c[oó]digo no permitido por la pol[ií]tica de seguridad/);

  // `new Function` solo aparece en el glue empaquetado, que no se toca (byte a
  // byte: `vendor.test.js` comprueba sus hashes): exactamente las dos llamadas
  // documentadas, una por cada importación puente de wasm-bindgen.
  assert.equal((glue.match(/new Function\(/g) || []).length, 2, "el glue tiene las dos llamadas documentadas");
  assert.match(glue, /__wbg_new_no_args_/);
  assert.match(glue, /__wbg_new_with_args_/);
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
