"use strict";

// Regla: lo que se empaqueta de terceros es lo que dice el expediente, byte a
// byte (T5 de odd/tasks/informe-inicial.md; RP-06, RT-08 y RD-02 de
// REQUISITOS.md). El registro `extension/vendor/typst/VENDOR.md` es la fuente
// de la justificación ante la tienda; si un fichero cambia sin que cambien sus
// hashes, este test falla.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const VENDOR = path.join(__dirname, "..", "..", "extension", "vendor", "typst");
const REGISTRO = path.join(VENDOR, "VENDOR.md");
const markdown = fs.readFileSync(REGISTRO, "utf8");

const HASH = /`([0-9a-f]{64})`/;
const TAMANO = /\|\s*([\d][\d\s\u00a0]*)\s*\|?\s*$/;
const RUTA = /`((?:fonts\/)?[\w.-]+)`/;

// Ficheros empaquetados (todo lo que hay bajo extension/vendor/typst salvo el
// propio registro), con rutas relativas a esa carpeta y con «/».
function ficherosEmpaquetados(directorio, prefijo) {
  const encontrados = [];
  for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
    const relativa = prefijo === "" ? entrada.name : `${prefijo}/${entrada.name}`;
    if (entrada.isDirectory()) {
      encontrados.push(...ficherosEmpaquetados(path.join(directorio, entrada.name), relativa));
    } else if (relativa !== "VENDOR.md") {
      encontrados.push(relativa);
    }
  }
  return encontrados.sort();
}

function sha256(fichero) {
  return crypto.createHash("sha256").update(fs.readFileSync(fichero)).digest("hex");
}

// Filas del registro: ruta + hash + tamaño, en tablas de Markdown.
function filasDelRegistro(texto) {
  const filas = new Map();
  for (const linea of texto.split(/\r?\n/)) {
    const hash = HASH.exec(linea);
    const ruta = RUTA.exec(linea);
    if (!hash || !ruta) continue;
    const tamano = TAMANO.exec(linea);
    if (!tamano) continue;
    filas.set(ruta[1], { hash: hash[1], bytes: Number(tamano[1].replace(/\s/g, "")) });
  }
  return filas;
}

test("cada fichero empaquetado tiene en VENDOR.md su SHA-256 y su tamaño, y coinciden (RP-06, RT-08)", () => {
  const ficheros = ficherosEmpaquetados(VENDOR, "");
  const filas = filasDelRegistro(markdown);

  // El registro no puede olvidarse de nada ni inventarse ficheros.
  assert.deepEqual([...filas.keys()].sort(), ficheros);

  for (const fichero of ficheros) {
    const fila = filas.get(fichero);
    const absoluta = path.join(VENDOR, ...fichero.split("/"));
    assert.equal(fila.hash, sha256(absoluta), `SHA-256 de ${fichero}`);
    assert.equal(fila.bytes, fs.statSync(absoluta).size, `tamaño de ${fichero}`);
  }
});

test("VENDOR.md deja por escrito el origen, las versiones y las licencias de lo empaquetado (RP-06, RD-02)", () => {
  // Paquete, versión, versión de Typst, tarball e integridad de npm.
  assert.match(markdown, /`@myriaddreamin\/typst-ts-web-compiler`/);
  assert.match(markdown, /`0\.7\.0`/);
  assert.match(markdown, /Typst version inside the WASM \| \*\*0\.14\.2\*\*/);
  assert.match(
    markdown,
    /https:\/\/registry\.npmjs\.org\/@myriaddreamin\/typst-ts-web-compiler\/-\/typst-ts-web-compiler-0\.7\.0\.tgz/
  );
  // El integrity se copia del registro de npm; el del tarball descargado es
  // exactamente ese (se comprobó al empaquetar).
  assert.match(markdown, /sha512-nMwMcfOBy5pABPDuVM7\/u8425SxhPUM\+OJe6daqqgVOT3\+neCTz4JKwx2L8XasfEHTNvd0cUI07LR9q5ADo7Gw==/);

  // Fuente de cada fuente tipográfica, con su etiqueta fija.
  assert.match(markdown, /typst-assets\/v0\.14\.2\/files\/fonts\/LibertinusSerif-Regular\.otf/);
  assert.match(markdown, /typst-assets\/v0\.14\.2\/files\/fonts\/LibertinusSerif-Bold\.otf/);
  assert.match(markdown, /SIL Open Font License/);

  // La justificación que pide la tienda: WASM local, sin red, sin eval y con
  // 'wasm-unsafe-eval' como único permiso extra de CSP (RT-08, RP-06, RD-02).
  assert.match(markdown, /RD-02/);
  assert.match(markdown, /RP-06/);
  assert.match(markdown, /RT-08/);
  assert.match(markdown, /'wasm-unsafe-eval'/);

  // Licencias dentro de la carpeta (Apache-2.0 del compilador y OFL de la
  // tipografía): si se empaqueta el binario, se empaqueta su licencia.
  const licencia = fs.readFileSync(path.join(VENDOR, "LICENSE"), "utf8");
  assert.match(licencia, /Apache License/);
  assert.match(licencia, /Version 2\.0/);
  const ofl = fs.readFileSync(path.join(VENDOR, "OFL.txt"), "utf8");
  assert.match(ofl, /SIL OPEN FONT LICENSE Version 1\.1/);
});

// La lista blanca del sustituto de `Function` (§3 del registro): los únicos
// textos de código que el WASM construye —constantes suyas— mapeados a
// funciones escritas a mano. Se escriben como los serializa `JSON.stringify`.
const LISTA_BLANCA = [
  ["return 0"],
  ["return true"],
  ["path","return path"],
  ["throw new Error('Dummy AccessModel, please initialize compiler with withAccessModel()')"],
  ["throw new Error('Dummy Registry, please initialize compiler with withPackageRegistry()')"],
];

test("el registro documenta el sustituto de Function y lo que sí escribe en la consola (RP-06, RD-02)", () => {
  // El sustituto: por qué existe, qué importaciones del glue lo alcanzan, la
  // lista blanca exacta y que falla cerrado.
  assert.match(markdown, /`Function` shim/);
  assert.match(markdown, /__wbg_new_no_args_/);
  assert.match(markdown, /__wbg_new_with_args_/);
  assert.match(markdown, /EvalError/);
  assert.match(markdown, /fails closed/);
  for (const argumentos of LISTA_BLANCA) {
    assert.ok(
      markdown.includes(JSON.stringify(argumentos)),
      `VENDOR.md no documenta la entrada de la lista blanca ${JSON.stringify(argumentos)}`
    );
  }

  // El WASM sí escribe en la consola al fallar una compilación: el README no
  // puede decir lo contrario, y las rutas que se ven son opacas.
  const readme = fs.readFileSync(path.join(__dirname, "..", "..", "README.md"), "utf8");
  assert.equal(readme.includes("no escribe nada en la consola"), false, "el README no puede afirmar que no escribe nada");
  assert.match(markdown, /tinymist-vfs/);
  assert.match(readme, /tinymist-vfs/);
  assert.match(readme, /\/fotos\/alumno-/);
});
