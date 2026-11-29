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
const { execFileSync } = require("node:child_process");

const RAIZ = path.join(__dirname, "..");
const CARPETAS = ["extension", "tools", "tests"];
const CARPETA_LOCAL = ["fix", "tures"].join("");

const RE_CARPETA = new RegExp("\\b" + CARPETA_LOCAL + "\\b");
const RE_LECTURA = /\b(readFileSync|readFile|readdirSync|createReadStream|openSync)\b/;

// S8 también para los .html: una captura de Séneca guardada como archivo
// (con cualquier extensión de página web) no puede estar en el repositorio,
// ni dentro de las carpetas de código ni suelta en cualquier otro sitio.
const RE_PAGINA = /\.html?$/i;
// Los únicos .html con derecho a estar: el panel de la extensión, su pestaña
// del informe (T6) y las maquetas de design/ (artboards inventados, sin datos
// de nadie).
const PAGINAS_PERMITIDAS = [/^extension\/popup\.html$/, /^extension\/informe\.html$/, /^design\//];
// Carpetas que no se recorren: dependencias, git y las capturas locales, que
// ni siquiera se miran.
const CARPETAS_IGNORADAS = ["node_modules", ".git", CARPETA_LOCAL, CARPETA_LOCAL + "-entrada"];

// Recorre el árbol de archivos sin depender de que git esté instalado.
// `ignoradas` son nombres de carpeta que no se visitan.
function recorrer(directorio, ignoradas) {
  const encontrados = [];
  for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
    if (ignoradas.includes(entrada.name)) continue;
    const ruta = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) encontrados.push(...recorrer(ruta, ignoradas));
    else encontrados.push(ruta);
  }
  return encontrados;
}

// Todos los .js del proyecto (sin node_modules ni la carpeta de git), para no
// depender de que git esté instalado ni del índice.
function archivosJs(directorio) {
  return recorrer(directorio, ["node_modules", ".git"]).filter((ruta) => ruta.endsWith(".js"));
}

// Archivos que git tiene en el índice; null si git (o el repositorio) no está.
function archivosDelIndice() {
  try {
    const salida = execFileSync("git", ["ls-files", "-z"], {
      cwd: RAIZ,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return salida.split("\0").filter(Boolean);
  } catch (e) {
    return null;
  }
}

function esTest(ruta) {
  return ruta.endsWith(".test.js");
}

function relativa(ruta) {
  return path.relative(RAIZ, ruta).split(path.sep).join("/");
}

const FUENTES = CARPETAS.flatMap((carpeta) => archivosJs(path.join(RAIZ, carpeta)));

// Todas las páginas web que hay en el repositorio, miradas desde el árbol de
// trabajo y desde el índice de git (para que también cuenten las que ya están
// en el historial aunque estén en una carpeta ignorada).
function paginasDelRepositorio() {
  const delArbol = recorrer(RAIZ, CARPETAS_IGNORADAS).map(relativa);
  const delIndice = archivosDelIndice() || [];
  return [...new Set([...delArbol, ...delIndice])].filter((ruta) => RE_PAGINA.test(ruta)).sort();
}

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

test("ninguna página de Séneca vive en el repositorio fuera de la lista permitida (S8)", () => {
  // R1-guard-solo-js: mirar solo los .js dejaba pasar una captura guardada
  // como .html, en la carpeta de tests o en cualquier otra.
  const paginas = paginasDelRepositorio();

  // La guarda no puede pasar por no mirar: encuentra los .html que sí están.
  assert.ok(paginas.includes("extension/popup.html"), "el escaneo encuentra los .html permitidos");

  const culpables = paginas.filter((ruta) => !PAGINAS_PERMITIDAS.some((permitida) => permitida.test(ruta)));
  assert.deepEqual(
    culpables,
    [],
    "solo extension/popup.html y design/** pueden ser .html: las capturas se quedan fuera del repositorio"
  );
});
