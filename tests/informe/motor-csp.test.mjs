// Regla: el motor de PDF arranca y compila con la política de seguridad de la
// extensión (T5 de odd/tasks/informe-inicial.md; RT-08, RP-06 y RD-02 de
// REQUISITOS.md).
//
// La CSP de la extensión es `script-src 'self' 'wasm-unsafe-eval'`: el
// navegador prohíbe construir funciones desde cadenas (`EvalError`) y `eval`, y
// solo deja instanciar el WebAssembly empaquetado. Aquí se emula esa política:
// `globalThis.Function` pasa a ser un Proxy cuyas trampas cuentan y lanzan
// EvalError, `globalThis.eval` es un centinela que también lanza y la red queda
// pinchada (si alguien la pidiera, el test lo diría). Con eso puesto, el motor
// tiene que arrancar y devolver un PDF igual que en el navegador.
//
// El glue empaquetado de wasm-bindgen no se toca; el motor pone delante un
// sustituto de `Function` que solo admite la lista blanca de textos constante
// del WASM (VENDOR.md) y devuelve funciones escritas a mano.

import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { crearMotor, conCodigoPermitido, CODIGOS_PERMITIDOS } from "../../extension/informe/motor-typst.js";
import { pngDeUnPixel } from "./imagen-sintetica.mjs";

const require = createRequire(import.meta.url);
const { datosParaPlantilla } = require("../../extension/informe/datos-plantilla.js");

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, "..", "..");
const VENDOR = path.join(RAIZ, "extension", "vendor", "typst");
const PLANTILLA = path.join(RAIZ, "extension", "informe", "plantillas", "informe-inicial.typ");
const MANIFIESTO = path.join(RAIZ, "extension", "manifest.json");

const leer = (...partes) => new Uint8Array(fs.readFileSync(path.join(...partes)));

// --- La CSP, emulada como la aplica el navegador ---

const FUNCTION_DE_LA_PAGINA = globalThis.Function;
const EVAL_DE_LA_PAGINA = globalThis.eval;
const FETCH_DE_LA_PAGINA = globalThis.fetch;

// Lo que la CSP impide: si el motor (o el glue) lo intenta, queda contado aquí.
const intentos = { Function: 0, eval: 0, fetch: 0 };

globalThis.Function = new Proxy(FUNCTION_DE_LA_PAGINA, {
  construct() {
    intentos.Function += 1;
    throw new EvalError("script-src 'self' 'wasm-unsafe-eval': no se puede construir una función desde una cadena");
  },
  apply() {
    intentos.Function += 1;
    throw new EvalError("script-src 'self' 'wasm-unsafe-eval': no se puede construir una función desde una cadena");
  },
});

globalThis.eval = function evalProhibido() {
  intentos.eval += 1;
  throw new EvalError("script-src 'self': eval no está permitido");
};

globalThis.fetch = function fetchProhibido() {
  intentos.fetch += 1;
  throw new Error("la CSP del motor no deja pedir nada por la red (RT-08)");
};

after(() => {
  globalThis.Function = FUNCTION_DE_LA_PAGINA;
  globalThis.eval = EVAL_DE_LA_PAGINA;
  globalThis.fetch = FETCH_DE_LA_PAGINA;
});

// --- Datos sintéticos: un alumno con foto (nada real en el repositorio) ---

const GRUPO = { etiqueta: "1ESOA - MATE1" };
const PNG = pngDeUnPixel();

const ALUMNA = {
  id: "ana",
  ficha: {
    nombreCompleto: "Ana Inventada",
    edad: "14",
    localidad: "Villa Inventada",
    municipio: "Municipio Inventado",
    emancipado: false,
    medicos: [],
    foto: { hay: true, src: "foto.jsp?alumno=1" },
  },
  expediente: [{ centro: "IES Sintético", estudios: "ESO", estado: "Titula" }],
  nota: { valor: "7,45", origen: "seneca", repetidor: false },
  foto: PNG,
};

// --- Regla: el motor arranca y compila sin Function ni eval (RT-08, RP-06) ---

test("el motor compila el informe con la CSP de la extensión: ni Function, ni eval, ni red (RT-08, RP-06)", async () => {
  const motor = await crearMotor({
    wasm: leer(VENDOR, "typst_ts_web_compiler_bg.wasm"),
    fuentes: [leer(VENDOR, "fonts", "LibertinusSerif-Regular.otf"), leer(VENDOR, "fonts", "LibertinusSerif-Bold.otf")],
  });
  const { datos, imagenes } = datosParaPlantilla(GRUPO, [ALUMNA], { fecha: "2026-11-27" });
  const pdf = await motor.compilarPdf({
    plantilla: fs.readFileSync(PLANTILLA, "utf8"),
    datos,
    imagenes,
  });

  assert.ok(pdf instanceof Uint8Array, "el motor devuelve el PDF como bytes");
  assert.equal(new TextDecoder().decode(pdf.subarray(0, 5)), "%PDF-");
  assert.ok(pdf.length > 5_000, `el PDF parece vacío (${pdf.length} bytes)`);

  // Lo que la CSP prohíbe no se ha intentado ni una vez.
  assert.deepEqual(intentos, { Function: 0, eval: 0, fetch: 0 }, "la compilación no ha usado Function, eval ni la red");
});

// --- Regla: el manifiesto pide solo 'wasm-unsafe-eval' (RD-02, RP-06) ---

test("el manifiesto pide 'wasm-unsafe-eval' y nunca 'unsafe-eval' a secas (RD-02, RP-06)", () => {
  const manifiesto = JSON.parse(fs.readFileSync(MANIFIESTO, "utf8"));
  const csp = manifiesto.content_security_policy.extension_pages;

  assert.match(csp, /script-src 'self' 'wasm-unsafe-eval'/);
  // Ni en la directiva ni en ningún otro sitio del manifiesto: la variante que
  // permitiría `new Function` y `eval` de verdad no se pide.
  assert.equal(/(?<!wasm-)'unsafe-eval'/.test(fs.readFileSync(MANIFIESTO, "utf8")), false);
});

// --- Regla: la lista blanca es exactamente la que se midió en el WASM ---

test("la lista blanca del sustituto de Function es la que se midió en el glue (VENDOR.md, RP-06)", () => {
  assert.deepEqual(
    CODIGOS_PERMITIDOS.map((entrada) => entrada.argumentos),
    [
      ["return 0"],
      ["return true"],
      ["path", "return path"],
      ["throw new Error('Dummy AccessModel, please initialize compiler with withAccessModel()')"],
      ["throw new Error('Dummy Registry, please initialize compiler with withPackageRegistry()')"],
    ]
  );
});

// --- Regla: un texto de código desconocido falla cerrado y no deja el sustituto puesto ---

test("el sustituto de Function devuelve el equivalente de la lista blanca y se retira tras el éxito (RP-06, RT-08)", async () => {
  // El «Function real» que el motor tiene que devolver es el que hay en la
  // página: aquí, el centinela que emula la CSP.
  const centinela = globalThis.Function;

  const cero = await conCodigoPermitido(() => new globalThis.Function("return 0"));
  assert.equal(cero(), 0);
  const cierto = await conCodigoPermitido(() => new globalThis.Function("return true"));
  assert.equal(cierto(), true);
  const mismaRuta = await conCodigoPermitido(() => new globalThis.Function("path", "return path"));
  assert.equal(mismaRuta("/main.typ"), "/main.typ");

  // Nunca se ha llamado al Function real: la CSP no ha visto ningún intento.
  assert.equal(intentos.Function, 0, "el sustituto no delega en el Function de la página");
  // El de la página vuelve a estar donde estaba.
  assert.equal(globalThis.Function, centinela, "el Function real se restaura al terminar");
});

test("un texto de código desconocido se rechaza con EvalError y el Function real se restaura tras el fallo (RP-06)", async () => {
  const centinela = globalThis.Function;

  await assert.rejects(
    () => conCodigoPermitido(() => new globalThis.Function("return 1 + 1")),
    (error) => {
      assert.equal(error instanceof EvalError, true, "el fallo es un EvalError de la política");
      assert.match(error.message, /c[oó]digo no permitido por la pol[ií]tica de seguridad/);
      return true;
    }
  );
  assert.equal(globalThis.Function, centinela, "el Function real se restaura aunque la tarea falle");
  assert.equal(intentos.Function, 0, "tampoco al fallar se ha llamado al Function real");

  // También cuando el fallo llega de una tarea asíncrona.
  await assert.rejects(
    () =>
      conCodigoPermitido(async () => {
        await new Promise((seguir) => setImmediate(seguir));
        return new globalThis.Function("path", "return document.cookie");
      }),
    EvalError
  );
  assert.equal(globalThis.Function, centinela, "el Function real se restaura tras un fallo asíncrono");
});

// --- Regla: avisos de la revisión review-e1cd458a4b37f4cf (S6, RP-05, RP-06) ---

test("llamadas anidadas o solapadas al sustituto restauran el Function real al final (RP-06)", async () => {
  const centinela = globalThis.Function;
  let soltarA;
  let soltarB;
  const a = conCodigoPermitido(() => new Promise((resolver) => (soltarA = resolver)));
  const b = conCodigoPermitido(() => new Promise((resolver) => (soltarB = resolver)));
  await conCodigoPermitido(async () => {
    await conCodigoPermitido(() => new Function("return true")());
  });
  // Terminan en el mismo orden en que empezaron (no al revés).
  soltarA();
  await a;
  assert.equal(new Function("return true")(), true, "con B en curso el sustituto sigue puesto");
  soltarB();
  await b;
  assert.equal(globalThis.Function, centinela);
});

test("dos compilaciones a la vez se hacen una tras otra y ambas dan su PDF (RP-06)", async () => {
  const centinela = globalThis.Function;
  const motor = await crearMotor({
    wasm: leer(VENDOR, "typst_ts_web_compiler_bg.wasm"),
    fuentes: [leer(VENDOR, "fonts", "LibertinusSerif-Regular.otf")],
  });
  const [a, b] = await Promise.all([
    motor.compilarPdf({ plantilla: "Primero", datos: {}, imagenes: {} }),
    motor.compilarPdf({ plantilla: "Segundo", datos: {}, imagenes: {} }),
  ]);
  assert.equal(new TextDecoder().decode(a.subarray(0, 5)), "%PDF-");
  assert.equal(new TextDecoder().decode(b.subarray(0, 5)), "%PDF-");
  assert.equal(globalThis.Function, centinela);
});

test("un fallo de compilación no arrastra el error de Typst, que puede citar datos (S6, RP-05)", async () => {
  const motor = await crearMotor({
    wasm: leer(VENDOR, "typst_ts_web_compiler_bg.wasm"),
    fuentes: [leer(VENDOR, "fonts", "LibertinusSerif-Regular.otf")],
  });
  const error = await motor
    .compilarPdf({ plantilla: "#let x = (\nAlumnoSecreto", datos: {}, imagenes: {} })
    .then(() => null, (e) => e);
  assert.ok(error instanceof Error);
  assert.equal("cause" in error, false, "el error no lleva `cause`");
  assert.equal(String(error.message).includes("AlumnoSecreto"), false);
  // Y el motor sigue sirviendo después del fallo.
  const pdf = await motor.compilarPdf({ plantilla: "Bien", datos: {}, imagenes: {} });
  assert.equal(new TextDecoder().decode(pdf.subarray(0, 5)), "%PDF-");
});
