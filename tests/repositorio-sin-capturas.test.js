"use strict";

// S8 y L10 de odd/tasks/informe-inicial.md: ningún HTML de pantallas de Séneca
// vive en el repositorio, ni siquiera anonimizado. La carpeta local de
// capturas está ignorada por git y ningún test la lee: las páginas de prueba
// las construye el generador de `tests/sintetico/pantallas-seneca.js` con
// datos inventados.
//
// El nombre de esa carpeta se arma en tiempo de ejecución para que este mismo
// archivo no se delate a sí mismo al escanearse.
//
// Ejecutar: npm test   (o: node --test tests/repositorio-sin-capturas.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const RAIZ = path.join(__dirname, "..");
const CARPETAS = ["extension", "tools", "tests"];
const CARPETA_LOCAL = ["fix", "tures"].join("");

const RE_CARPETA = new RegExp("\\b" + CARPETA_LOCAL + "\\b");
const RE_LECTURA = /\b(readFileSync|readFile|readdirSync|createReadStream|openSync)\b/;

// Todos los .js del proyecto (sin node_modules ni la carpeta de git), para no
// depender de que git esté instalado ni del índice.
function archivosJs(directorio) {
  const encontrados = [];
  for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
    if (entrada.name === "node_modules" || entrada.name === ".git") continue;
    const ruta = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) encontrados.push(...archivosJs(ruta));
    else if (entrada.name.endsWith(".js")) encontrados.push(ruta);
  }
  return encontrados;
}

function esTest(ruta) {
  return ruta.endsWith(".test.js");
}

function relativa(ruta) {
  return path.relative(RAIZ, ruta).split(path.sep).join("/");
}

const FUENTES = CARPETAS.flatMap((carpeta) => archivosJs(path.join(RAIZ, carpeta)));

test("ningún test del repositorio lee la carpeta local de capturas (S8)", () => {
  const culpables = FUENTES.filter(esTest).filter((ruta) => RE_CARPETA.test(fs.readFileSync(ruta, "utf8")));

  assert.deepEqual(
    culpables.map(relativa),
    [],
    "los tests construyen sus páginas con tests/sintetico/pantallas-seneca.js, no con capturas"
  );
});

test("ninguna fuente del proyecto lee capturas: el HTML de Séneca solo lo construye el generador (S8)", () => {
  const culpables = [];
  for (const ruta of FUENTES.filter((r) => !esTest(r))) {
    const lineas = fs.readFileSync(ruta, "utf8").split(/\r?\n/);
    lineas.forEach((linea, i) => {
      // El texto de ayuda de tools/anonymize.js puede nombrar la carpeta local;
      // lo que no puede haber es una lectura de una ruta que esté dentro.
      if (RE_CARPETA.test(linea) && RE_LECTURA.test(linea)) culpables.push(relativa(ruta) + ":" + (i + 1));
    });
  }

  assert.deepEqual(culpables, [], "el HTML de las pruebas se genera en código, nunca se lee de una captura");
});

test("los datos de las pantallas sintéticas son inventados: sin capturas ni nombres reales (S8)", () => {
  const generador = fs.readFileSync(path.join(RAIZ, "tests", "sintetico", "pantallas-seneca.js"), "utf8");

  assert.ok(generador.includes("Estudios Inventados"), "el generador debe declarar sus datos de mentira");
  assert.equal(RE_CARPETA.test(generador), false, "el generador no depende de ninguna captura");
  assert.equal(/<script|data-menulink|https?:\/\//i.test(generador), false, "el generador no arrastra marcado de riesgo");
});
