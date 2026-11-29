"use strict";

// Regla: la pestaña del «Informe inicial» es una página de la extensión con
// progreso, cancelar, resultado y errores, y nada de lo que hace sale del
// navegador (T6 de odd/tasks/informe-inicial.md; S6, RF-15, RF-20, RF-21,
// RP-01, RP-04, RP-05 y RT-08 de REQUISITOS.md). Es una prueba estructural: no
// ejecuta la página, comprueba que lo que viaja en la extensión solo puede
// hacer lo permitido.
// Ejecutar: npm test   (o: node --test tests/informe/pagina-informe.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const EXTENSION = path.join(__dirname, "..", "..", "extension");
const HTML = path.join(EXTENSION, "informe.html");
const CSS = path.join(EXTENSION, "informe.css");
const PAGINA = path.join(EXTENSION, "informe", "informe-pagina.js");
const GENERAR = path.join(EXTENSION, "informe", "generar-informe.js");

const html = fs.readFileSync(HTML, "utf8");
const css = fs.readFileSync(CSS, "utf8");
const pagina = fs.readFileSync(PAGINA, "utf8");
const generar = fs.readFileSync(GENERAR, "utf8");

function idsDelDocumento() {
  return new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]));
}

test("la pestaña del informe es una página de la extensión en español con hoja propia y módulos que existen (RU-01, RT-08)", () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<link rel="stylesheet" href="informe\.css">/);

  // Todo el guion va en ficheros de la extensión: nada incrustado (RP-06).
  const etiquetas = Array.from(html.matchAll(/<script\b([^>]*)>/gi), (m) => m[1]);
  assert.ok(etiquetas.length >= 5, "la página carga sus módulos");
  for (const atributos of etiquetas) {
    const src = /\bsrc="([^"]+)"/.exec(atributos);
    assert.ok(src, "ningún <script> sin src (la CSP no permite incrustados)");
    assert.equal(fs.existsSync(path.join(EXTENSION, src[1])), true, `falta ${src[1]}`);
  }

  // Y los textos del contrato: título, cancelar y los dos botones del final.
  for (const texto of ["Informe inicial", "Cancelar", "Descargar de nuevo", "Cerrar"]) {
    assert.ok(html.includes(texto), `la página tiene que decir «${texto}»`);
  }
  // Barra de avance determinada (RF-23, design/system.md §7).
  assert.match(html, /<progress\b[^>]*\bid="barra"/);
});

test("mientras se genera, un aviso fijo pide no navegar ni cerrar la pestaña de Séneca (L58)", () => {
  // El aviso vive en el estado «trabajando» y no se oculta: se ve durante toda
  // la generación, porque las peticiones salen de la pestaña de Séneca.
  const trabajando = /<section id="trabajando"[\s\S]*?<\/section>/.exec(html);
  assert.ok(trabajando, "falta el estado «trabajando»");
  const aviso = /<p id="aviso-seneca"([^>]*)>([\s\S]*?)<\/p>/.exec(trabajando[0]);
  assert.ok(aviso, "el estado «trabajando» tiene que llevar el aviso sobre la pestaña de Séneca");
  assert.equal(/\bhidden\b/.test(aviso[1]), false, "el aviso no puede estar oculto");
  assert.equal(
    aviso[2].replace(/\s+/g, " ").trim(),
    "No cierres la pestaña de Séneca ni navegues por ella hasta que termine: " +
      "el informe lee los datos a través de ella. Puedes seguir usando otras pestañas."
  );
  // Y la página no lo toca: es fijo, no depende del progreso.
  assert.equal(pagina.includes("aviso-seneca"), false);
});

test("cada id que la página busca con getElementById existe en informe.html (RU-04)", () => {
  const existentes = idsDelDocumento();
  const buscados = Array.from(pagina.matchAll(/getElementById\(\s*"([^"]+)"\s*\)/g), (m) => m[1]);
  assert.ok(buscados.length >= 8, "la página busca sus elementos por id");
  assert.deepEqual(
    buscados.filter((id) => !existentes.has(id)),
    []
  );
});

test("la página no escribe nada, no registra nada y no habla con ningún servidor propio (S6, RP-01, RP-04, RP-05)", () => {
  for (const fuente of [pagina, generar]) {
    const nombre = path.basename(fuente);
    assert.equal(/console\./.test(fuente), false, `${nombre} no puede registrar datos`);
    assert.equal(/XMLHttpRequest/.test(fuente), false, `${nombre} solo usa la petición de Séneca`);
    assert.equal(/storage\.local\.set|storage\.local\.clear|storage\.local\.remove/.test(fuente), false, `${nombre} no guarda nada`);
    // Ninguna dirección de red: solo rutas de la propia extensión.
    assert.equal(/https?:\/\//.test(fuente), false, `${nombre} no trae ninguna URL de red`);
  }
});

test("la descarga se hace con un Blob y un enlace de descarga, sin permisos nuevos (RF-20, RF-21, RP-03)", () => {
  // «Descargar» usa un objeto URL y un <a download>: no hay permiso `downloads`.
  assert.match(pagina, /new Blob\(/);
  assert.match(pagina, /createObjectURL\(/);
  assert.match(pagina, /\.download\s*=/);
  // Y se libera al cerrar (S6): los bytes dejan de estar en memoria.
  assert.match(pagina, /revokeObjectURL\(/);
  // La página compila con el motor de T5 y arma los datos con el adaptador.
  assert.match(pagina, /crearMotor\(/);
  assert.match(pagina, /cargarRecursosMotor\(/);
  assert.match(pagina, /datosParaPlantilla\(/);
});

test("la hoja del informe respeta el sistema de diseño: rem, tamaños de la escala y foco visible (RU-03, RU-06)", () => {
  const tamanos = Array.from(css.matchAll(/font-size\s*:\s*([^;}]+)/g), (m) => m[1].trim());
  assert.ok(tamanos.length >= 4, "informe.css declara sus tamaños");
  for (const tamano of tamanos) {
    // O un token del sistema o un valor en rem: nunca px, % ni em, que no
    // escalarían con la raíz.
    if (/^var\(--fuente-(xs|sm|md|lg|xl)\)$/.test(tamano)) continue;
    const rem = /^(\d+(?:\.\d+)?)rem$/.exec(tamano);
    assert.ok(rem, `el tamaño «${tamano}» no escala con la raíz (RU-06)`);
    assert.ok(Number(rem[1]) >= 0.875, `el tamaño «${tamano}» baja de 14 px`);
  }
  assert.match(css, /:focus-visible\s*\{[^}]*outline\s*:\s*3px solid/);
  assert.equal(/[^-]outline\s*:\s*none/.test(css), false);
});

test("un fallo al componer el PDF enseña un aviso fijo y nunca el texto de la excepción (RU-01, A5)", () => {
  // El aviso es una constante en español llano: qué pasó y qué hacer.
  const aviso = /const MENSAJE_COMPILACION =\s*\n\s*"([^"]+)"/.exec(pagina);
  assert.ok(aviso, "la página tiene que tener un aviso fijo para los fallos de composición");
  assert.match(aviso[1], /No se ha podido componer el PDF/);
  assert.match(aviso[1], /Vuelve a intentarlo/);

  // La compilación no puede volcar el texto de la excepción en pantalla.
  assert.match(pagina, /pdf = await compilar\([^;]*;\s*\} catch \(e\) \{\s*return mostrarError\(MENSAJE_COMPILACION\);/);
  assert.equal(/mostrarError\(e && e\.message/.test(pagina), false);
  assert.equal(/mostrarError\(e\.message\)/.test(pagina), false);
  assert.equal(/textContent\s*=\s*e\.(message|stack)/.test(pagina), false);
});
