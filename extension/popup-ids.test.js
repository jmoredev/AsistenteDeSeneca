"use strict";

// Cableado del panel: los elementos que popup.js busca por id existen en
// popup.html y los módulos que la página carga están en disco. Es una prueba
// estructural (no ejecuta la extensión) y evita que un id renombrado o una
// etiqueta <script> mal escrita dejen media pantalla sin funcionar.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "popup.html"), "utf8");
const popup = fs.readFileSync(path.join(__dirname, "popup.js"), "utf8");

function idsDelPanel() {
  return new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]));
}

function idsQueBuscaElPanel() {
  return Array.from(popup.matchAll(/getElementById\(\s*"([^"]+)"\s*\)/g), (m) => m[1]);
}

test("cada id que popup.js busca con getElementById existe en popup.html (RU-04)", () => {
  const existentes = idsDelPanel();
  const faltan = idsQueBuscaElPanel().filter((id) => !existentes.has(id));
  assert.deepEqual(faltan, []);
  // Y busca algo: si el regex dejara de encontrar nada, la prueba no valdría.
  assert.ok(idsQueBuscaElPanel().length >= 20);
});

test("«← Volver» es el primer control del documento y lleva ese rótulo (design/system.md §5)", () => {
  // El orden del documento es el orden del tabulador: el primer botón tiene
  // que ser «← Volver», con esas palabras y no una flecha sola.
  const botones = Array.from(html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g), (m) => m[0]);
  assert.ok(botones.length >= 8, "el panel declara sus controles en el HTML");
  assert.match(botones[0], /id="volver"/);
  assert.match(botones[0], /← Volver/);
  // Ningún otro control repite la salida ni usa otro rótulo («Atrás», «‹»).
  for (const boton of botones.slice(1)) assert.equal(/Volver|Atrás/.test(boton), false);
  assert.equal(/Atrás/.test(html), false);
});

test("ninguna clave se repite en el objeto `dom` de popup.js (R2-001)", () => {
  // `dom` es un objeto literal: una clave repetida no falla, la segunda
  // asignación sobrescribe la primera y el panel se queda con un elemento a
  // medias (`inicioTitulo` estaba declarado dos veces).
  const inicio = popup.indexOf("const dom = {");
  assert.ok(inicio >= 0, "popup.js declara el objeto dom");
  const fin = popup.indexOf("\n  };", inicio);
  assert.ok(fin > inicio, "el objeto dom se cierra donde se espera");

  const claves = Array.from(popup.slice(inicio, fin).matchAll(/^ {4}([A-Za-z_$][\w$]*):/gm), (m) => m[1]);
  const repetidas = claves.filter((clave, i) => claves.indexOf(clave) !== i);

  assert.deepEqual(repetidas, [], "una clave repetida en dom sobrescribe la anterior");
  assert.ok(claves.length >= 40, "el objeto dom declara todos los elementos del panel");
});

test("los módulos que carga popup.html existen y las pantallas están todas (S1)", () => {
  const fuentes = Array.from(html.matchAll(/<script src="([^"]+)"><\/script>/g), (m) => m[1]);
  for (const fuente of fuentes) {
    assert.ok(fs.existsSync(path.join(__dirname, fuente)), `falta ${fuente}`);
  }
  for (const modulo of [
    "navegacion.js",
    "pantallas.js",
    "preferencia-texto.js",
    "almacen-local.js",
    "olvidar-confirmacion.js",
    "popup.js",
  ]) {
    assert.ok(fuentes.includes(modulo), `popup.html no carga ${modulo}`);
  }
  const ids = idsDelPanel();
  for (const pantalla of [
    "pantalla-inicio",
    "pantalla-grupo",
    "pantalla-informe",
    "pantalla-que-incluye",
    "cabecera",
    "volver",
  ]) {
    assert.ok(ids.has(pantalla), `falta el elemento ${pantalla}`);
  }
});

// --- S5: la acción primero y el detalle en su propia pantalla ---

test("en «Informe inicial» el botón va antes del resumen, y el enlace y la privacidad después (S2, S5)", () => {
  const inicio = html.indexOf('id="pantalla-informe"');
  assert.ok(inicio >= 0, "falta la pantalla del informe");
  const seccion = html.slice(inicio, html.indexOf("</section>", inicio));

  const orden = ["generar-pdf", "informe-explicacion", "abrir-que-incluye", "informe-privacidad"];
  const posiciones = orden.map((id) => seccion.indexOf(`id="${id}"`));
  assert.deepEqual(
    posiciones.filter((posicion) => posicion < 0),
    [],
    "los cuatro elementos del informe están en la pantalla"
  );
  // La acción principal va primero; la explicación, debajo (S2).
  assert.deepEqual([...posiciones].sort((a, b) => a - b), posiciones);

  // El detalle se abre con un enlace terciario y es solo lectura (S5).
  assert.match(seccion, /id="abrir-que-incluye" class="terciario"/);
  // La privacidad va separada por un filete, con su clase propia (S5).
  assert.match(seccion, /id="informe-privacidad" class="privacidad"/);
});

test("en el primer uso «Cargar datos» va antes de la explicación (S5)", () => {
  const inicio = html.indexOf('id="primer-uso"');
  assert.ok(inicio >= 0, "falta el primer uso");
  const bloque = html.slice(inicio, html.indexOf('id="inicio-datos"', inicio));
  const cargar = bloque.indexOf('id="cargar-datos"');
  const explicacion = bloque.indexOf('id="primer-uso-explicacion"');
  assert.ok(cargar >= 0, "falta «Cargar datos»");
  assert.ok(explicacion >= 0, "falta la explicación del primer uso");
  assert.ok(cargar < explicacion, "«Cargar datos» va antes de la explicación (S5)");
});

test("la pantalla «Qué incluye el informe» tiene su contenido y ninguna acción principal (S5)", () => {
  const inicio = html.indexOf('id="pantalla-que-incluye"');
  assert.ok(inicio >= 0, "falta la pantalla del detalle");
  const seccion = html.slice(inicio, html.indexOf("</section>", inicio));

  // La pinta popup.js desde el modelo de vista: intro, apartados y «Desde dónde».
  for (const id of ["que-incluye-intro", "que-incluye-apartados", "que-incluye-desde"]) {
    assert.match(seccion, new RegExp(`id="${id}"`));
  }
  // Solo lectura: aquí no hay acción principal ni secundaria (S5).
  assert.equal(/class="(primario|secundario|destructivo)"/.test(seccion), false);
});

test("el enlace «¿Qué incluye el informe?» abre la pantalla nueva y le pasa su origen (S5)", () => {
  // El rótulo sale del modelo de vista de pantallas.js, no del HTML.
  assert.match(popup, /dom\.abrirQueIncluye\.textContent = informe\.detalle\.etiqueta/);
  assert.match(popup, /dom\.abrirQueIncluye\.addEventListener\("click"/);
  assert.match(popup, /irA\("que-incluye",\s*\{\s*origen:\s*dom\.abrirQueIncluye\.id/);
  assert.match(popup, /"que-incluye":\s*dom\.pantallaQueIncluye/);
});

test("la pantalla del grupo ya no lleva el párrafo que explicaba «Próximamente» (S5)", () => {
  // Cada botón ya dice «Próximamente.»: fuera la nota y su constante.
  assert.equal(html.includes("grupo-futuras"), false);
  assert.equal(popup.includes("grupo-futuras"), false);
});

// --- T6: el panel abre el informe en su propia pestaña (S2, S7, RU-02) ---

test("«Generar PDF» abre el informe en una pestaña nueva de la extensión con la clave del grupo y la pestaña de Séneca (T6, RU-02)", () => {
  // Una pestaña nueva de la extensión, sin permiso `tabs` ni `downloads`: basta
  // `chrome.tabs.create` con una dirección propia del paquete.
  assert.match(popup, /chrome\.tabs\.create\(/);
  assert.match(popup, /chrome\.runtime\.getURL\(\s*Pantallas\.urlInforme\(/);
  // La dirección lleva la pestaña de Séneca desde la que se lee (tab.id).
  assert.match(popup, /Pantallas\.urlInforme\(\{\s*[\s\S]{0,120}pestana:\s*tab\.id/);
  // Y el botón de la pantalla del informe es el que la abre.
  assert.match(popup, /dom\.generarPdf\.addEventListener\("click"/);
  // El grupo elegido en Inicio es el que viaja al informe.
  assert.match(popup, /grupoElegido/);
});
