"use strict";

// Manifiesto de la extensión (RP-03 y RC-02 de REQUISITOS.md, T9 de
// odd/tasks/informes-alumnado-grupo.md): permisos mínimos, un solo host de
// Séneca y los ajustes que Firefox necesita para instalar y ejecutar el mismo
// Manifest V3. El manifiesto es un dato: se lee tal cual, sin ejecutarlo.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const RUTA = path.join(__dirname, "manifest.json");
const manifiesto = JSON.parse(fs.readFileSync(RUTA, "utf8"));

test("el manifiesto pide solo Séneca como host y los permisos imprescindibles (RP-03, T9)", () => {
  assert.equal(manifiesto.manifest_version, 3);

  // Un único host: el de Séneca, no todo juntadeandalucia.es.
  assert.deepEqual(manifiesto.host_permissions, ["https://seneca.juntadeandalucia.es/*"]);

  // activeTab y scripting para leer la pantalla desde la propia pestaña,
  // storage para la carga inicial de D13: nada de «tabs» ni «history».
  assert.deepEqual(manifiesto.permissions, ["activeTab", "scripting", "storage"]);

  // Sin service worker: el trabajo ocurre en la pestaña y en el panel (RT-02).
  assert.equal("background" in manifiesto, false);
});

test("Firefox recibe un identificador estable y una versión mínima con MV3, scripting y storage (RC-02, T9)", () => {
  const ajustes = manifiesto.browser_specific_settings;
  assert.ok(ajustes && typeof ajustes === "object");
  assert.deepEqual(Object.keys(ajustes), ["gecko"]);

  const gecko = ajustes.gecko;
  // Identificador con forma de dirección, pero de un dominio no enrutable y
  // sin buzón real: vale igual en cada versión y en AMO.
  assert.equal(gecko.id, "ayudante-seneca@asistentedeseneca.local");
  assert.match(gecko.id, /^[^@\s]+@[^@\s]+\.[a-z]+$/);
  assert.equal(/gmail|hotmail|outlook|yahoo/i.test(gecko.id), false);

  // Firefox 115 (ESR) soporta Manifest V3 con chrome.scripting y storage.
  assert.equal(gecko.strict_min_version, "115.0");
  const minima = Number(gecko.strict_min_version.split(".")[0]);
  assert.ok(minima >= 109, "MV3 es la versión por defecto desde Firefox 109");
});

test("la inyección en el mundo MAIN no añade permisos ni hosts (T10, RP-03)", () => {
  // La función de Séneca (`top.inferior.menu.llamada`) vive en la página, así
  // que el diagnóstico se inyecta con `world: "MAIN"`: eso solo necesita
  // `scripting` y el host de Séneca que ya está declarado. El manifiesto no
  // cambia y no se declaran scripts de contenido ni recursos públicos.
  const ruta = fs.readFileSync(path.join(__dirname, "seneca", "ruta-alumno.js"), "utf8");
  assert.match(ruta, /world: "MAIN"/);
  assert.deepEqual(manifiesto.permissions, ["activeTab", "scripting", "storage"]);
  assert.deepEqual(manifiesto.host_permissions, ["https://seneca.juntadeandalucia.es/*"]);
  assert.equal("content_scripts" in manifiesto, false);
  assert.equal("web_accessible_resources" in manifiesto, false);
  assert.equal("background" in manifiesto, false);
});

// --- T6: el informe no añade permisos (RP-03, RP-07, RF-20) ---

test("el informe se descarga sin pedir «downloads» ni «tabs»: Blob y enlace en la pestaña (T6, RP-03, RF-20)", () => {
  // La descarga usa un objeto URL y un <a download> dentro de la pestaña de la
  // extensión, y la pestaña se abre con `chrome.tabs.create`: ningún permiso
  // nuevo, y menos aún `downloads` o `tabs` (RP-03).
  assert.deepEqual(manifiesto.permissions, ["activeTab", "scripting", "storage"]);
  assert.equal(manifiesto.permissions.includes("downloads"), false);
  assert.equal(manifiesto.permissions.includes("tabs"), false);
  assert.deepEqual(manifiesto.host_permissions, ["https://seneca.juntadeandalucia.es/*"]);

  // La página del informe viaja en el paquete: existe y no se declara como
  // recurso accesible desde la web (nadie de fuera la abre).
  const ruta = path.join(__dirname, "informe.html");
  assert.equal(fs.existsSync(ruta), true);
  assert.equal("web_accessible_resources" in manifiesto, false);
  assert.equal("content_scripts" in manifiesto, false);
  assert.equal("background" in manifiesto, false);
});

// --- CSP estricta para compilar el PDF en la propia extensión (T5, S5) ---

test("la CSP de las páginas de la extensión pide solo 'wasm-unsafe-eval', nunca 'unsafe-eval' (T5, RT-08, RP-06, RD-02)", () => {
  // El motor Typst compila el PDF con WebAssembly dentro de una página de la
  // extensión (RT-08). `WebAssembly.instantiate` necesita `'wasm-unsafe-eval'`;
  // cualquier otra concesión (`'unsafe-eval'`, código remoto, orígenes de
  // terceros) queda fuera de RP-06, así que se fija la cadena exacta.
  assert.deepEqual(Object.keys(manifiesto.content_security_policy), ["extension_pages"]);
  assert.equal(
    manifiesto.content_security_policy.extension_pages,
    "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';"
  );

  // `'wasm-unsafe-eval'` contiene el texto `unsafe-eval`: lo que se prohíbe es
  // el permiso suelto, sin el prefijo `wasm-` (y escrito en cualquier sitio del
  // manifiesto, no solo en la CSP).
  const bruto = fs.readFileSync(RUTA, "utf8");
  assert.equal(/(?<!wasm-)'unsafe-eval'/.test(bruto), false);
  assert.equal(bruto.includes("allow-eval"), false);

  // La CSP no trae permisos ni hosts nuevos: es la única línea del manifiesto
  // que cambia (RP-03, RD-02).
  assert.deepEqual(manifiesto.permissions, ["activeTab", "scripting", "storage"]);
  assert.deepEqual(manifiesto.host_permissions, ["https://seneca.juntadeandalucia.es/*"]);
});
