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
  for (const pantalla of ["pantalla-inicio", "pantalla-grupo", "pantalla-informe", "cabecera", "volver"]) {
    assert.ok(ids.has(pantalla), `falta el elemento ${pantalla}`);
  }
});
