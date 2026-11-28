"use strict";

// Petición en segundo plano compartida por el diagnóstico y el selector de
// grupos (S3, S5 y S6 de odd/tasks/informes-alumnado-grupo.md) y selección de
// marcos de Séneca (S8.1). Se prueban las partes puras y la orquestación con
// `chrome.scripting` inyectado: ni la pestaña ni el navegador se tocan.
// Ejecutar: npm test

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  TEXTO_ENLACE_GRUPOS,
  MAX_SALTOS,
  ESPERA_MS,
  origenPermitido,
  destinoDe,
  evaluarSalto,
  textoDePaso,
  obtenerPantalla,
  pedirDireccion,
  vistaIntacta,
  localizarEnlace,
  ERROR_INESPERADO,
  AVISO_DIRECCION_AJENA,
  AVISO_RESPUESTA_AJENA,
} = require("./peticion.js");

const BASE = "https://seneca.juntadeandalucia.es/seneca/jsp/portal/";
const NAV = "https://seneca.juntadeandalucia.es/seneca/nav/Tok3nDePrueba_x-3";
const TOKEN = "Tok3nDePrueba_x-3";
const ORIGEN_SENECA = "https://seneca.juntadeandalucia.es";
const ORIGEN_AJENO = "https://ejemplo.com";

test("las salvaguardas de la petición no cambian: solo Séneca, 2 saltos y 20 s (S3, S5, S6)", () => {
  assert.equal(TEXTO_ENLACE_GRUPOS, "Grupos de alumnos/as");
  assert.equal(MAX_SALTOS, 2);
  assert.equal(ESPERA_MS, 20000);
  assert.equal(origenPermitido("https://seneca.juntadeandalucia.es/seneca/nav/x"), true);
  assert.equal(origenPermitido("https://otra.juntadeandalucia.es/seneca/nav/x"), false);
  assert.equal(origenPermitido("http://seneca.juntadeandalucia.es/seneca/nav/x"), false);
  assert.equal(origenPermitido("no es url"), false);
});

test("destinoDe prefiere data-menulink y resuelve la dirección contra la base (S3)", () => {
  assert.equal(
    destinoDe({ menulink: "../menus/AbC123_-z", href: "#", base: BASE }),
    "https://seneca.juntadeandalucia.es/seneca/jsp/menus/AbC123_-z"
  );
  assert.equal(
    destinoDe({ menulink: null, href: "../nav/abc", base: BASE }),
    "https://seneca.juntadeandalucia.es/seneca/jsp/nav/abc"
  );
  assert.equal(destinoDe({ menulink: null, href: "#", base: BASE }), "");
  assert.equal(destinoDe({ menulink: null, href: null, base: BASE }), "");
  assert.equal(destinoDe({ menulink: "x", href: null, base: "no es url" }), "");
});

test("evaluarSalto descarta lo que llega fuera de Séneca y no sigue tras un error HTTP (S5, S6)", () => {
  const sano = {
    final: "https://seneca.juntadeandalucia.es/seneca/nav/abc",
    ok: true,
    estado: 200,
    html: '<table class="table TableData"></table>',
  };
  assert.deepEqual(evaluarSalto(sano), { valida: true, motivo: null, siguiente: null });

  const conSalto = { ...sano, html: '<a href="../nav/def">x</a>' };
  assert.deepEqual(evaluarSalto(conSalto), {
    valida: true,
    motivo: null,
    siguiente: "https://seneca.juntadeandalucia.es/seneca/nav/def",
  });

  assert.deepEqual(evaluarSalto({ ...sano, final: "https://ejemplo.com/robar" }), {
    valida: false,
    motivo: "fuera-de-seneca",
    siguiente: null,
  });

  assert.deepEqual(evaluarSalto({ ...sano, ok: false, estado: 500 }), {
    valida: true,
    motivo: "http",
    siguiente: null,
  });
});

test("textoDePaso reproduce las líneas del diagnóstico actual, con los tokens tapados (S6)", () => {
  const casos = [
    [{ tipo: "buscando", texto: TEXTO_ENLACE_GRUPOS }, "1. Busco el enlace «Grupos de alumnos/as» en la página…"],
    [
      { tipo: "sin-enlace", texto: TEXTO_ENLACE_GRUPOS },
      "✖ No encuentro «Grupos de alumnos/as». Entra en una pantalla de Séneca con el menú lateral y repite.",
    ],
    [{ tipo: "sin-destino", cuantos: 2 }, "✖ Hay 2 enlaces, pero ninguno tiene destino (ni data-menulink ni href)."],
    [{ tipo: "varios-marcos", cuantos: 2 }, "⚠ Aparece en 2 marcos; uso el primero con destino."],
    [{ tipo: "marco", frameId: 0, menulink: "../menus/AbC123_-z", href: "#" }, "   Marco 0; data-menulink=../menus/<token> href=#"],
    [{ tipo: "pidiendo" }, "2. Pido la pantalla en segundo plano (GET, mismo origen)…"],
    [
      { tipo: "salto-bloqueado", numero: 1, url: "https://ejemplo.com/robar" },
      "✖ Salto 1 bloqueado: https://ejemplo.com/robar no es Séneca. No se ha pedido.",
    ],
    [
      { tipo: "salto-error", numero: 2, url: NAV, motivo: "sin respuesta en 20 s" },
      "✖ Salto 2: https://seneca.juntadeandalucia.es/seneca/nav/<token>\n     Error en la petición: sin respuesta en 20 s",
    ],
    [
      {
        tipo: "salto",
        numero: 1,
        url: NAV,
        estado: 200,
        contentType: "text/html;charset=ISO-8859-1",
        bytes: 120517,
        redirigida: false,
        final: NAV,
      },
      "   Salto 1: HTTP 200 · text/html;charset=ISO-8859-1 · 120517 bytes\n" +
        "     https://seneca.juntadeandalucia.es/seneca/nav/<token>\n" +
        "     → https://seneca.juntadeandalucia.es/seneca/nav/<token>",
    ],
    [
      {
        tipo: "salto",
        numero: 2,
        url: NAV,
        estado: 302,
        contentType: "",
        bytes: 12,
        redirigida: true,
        final: NAV,
      },
      "   Salto 2: HTTP 302 · sin tipo · 12 bytes · redirigida\n" +
        "     https://seneca.juntadeandalucia.es/seneca/nav/<token>\n" +
        "     → https://seneca.juntadeandalucia.es/seneca/nav/<token>",
    ],
    [{ tipo: "fuera-de-seneca" }, "✖ La respuesta terminó fuera de Séneca: se descarta."],
  ];

  for (const [paso, esperado] of casos) {
    assert.equal(textoDePaso(paso), esperado);
    assert.equal(esperado.includes(TOKEN), false);
  }
});

test("un fallo inesperado se explica en español llano (RU-01, RF-24)", () => {
  assert.equal(
    ERROR_INESPERADO,
    "No se pudo completar la petición en segundo plano. Comprueba que Séneca sigue abierto y vuelve a intentarlo."
  );
  assert.equal(ERROR_INESPERADO.includes("Error"), false);
});

// --- S8.1: la búsqueda del enlace y la petición solo ocurren en marcos cuyo
// documento es del origen de Séneca. Se simula `chrome.scripting`: los marcos
// llegan como los devolvería la función inyectada y la sonda se resuelve aquí.

const VISTA = { url: `${ORIGEN_SENECA}/seneca/jsp/portal/`, historial: 3, titulo: "Séneca" };

function marcoConEnlace(frameId, origen, enlace) {
  return {
    frameId,
    result: {
      menulink: enlace === undefined ? "../menus/AbC123_-z" : enlace,
      href: "#",
      base: `${ORIGEN_SENECA}/seneca/jsp/portal/`,
      origin: origen,
    },
  };
}

// Sonda que responde con la tabla de datos (un salto, sin redirección).
function sondaConTabla() {
  return {
    antes: VISTA,
    despues: VISTA,
    salto: {
      final: NAV,
      estado: 200,
      ok: true,
      redirigida: false,
      tipo: "text/html;charset=ISO-8859-1",
      bytes: 120517,
      html: '<table class="table TableData"><tr><td>x</td></tr></table>',
    },
  };
}

async function conScriptingSimulado(marcos, sonda, hacer) {
  const pedidos = [];
  const original = globalThis.chrome;
  globalThis.chrome = {
    scripting: {
      async executeScript(peticion) {
        if (peticion.target.allFrames) return marcos;
        const frameId = peticion.target.frameIds[0];
        pedidos.push({ frameId, url: peticion.args[0] });
        return [{ result: sonda({ frameId, url: peticion.args[0] }) }];
      },
    },
  };
  try {
    return await hacer(pedidos);
  } finally {
    if (original === undefined) delete globalThis.chrome;
    else globalThis.chrome = original;
  }
}

function textosDe(pasos) {
  return pasos.map(textoDePaso);
}

test("S8.1: se elige el marco de Séneca aunque un marco ajeno con el mismo enlace aparezca antes", async () => {
  const marcos = [marcoConEnlace(0, ORIGEN_AJENO), marcoConEnlace(7, ORIGEN_SENECA)];

  const resultado = await conScriptingSimulado(marcos, sondaConTabla, (pedidos) =>
    obtenerPantalla(42, TEXTO_ENLACE_GRUPOS)
  );

  assert.equal(resultado.ok, true);
  assert.equal(resultado.frameId, 7);
  assert.equal(resultado.motivo, null);
  assert.equal(resultado.error, null);
  assert.equal(resultado.vistaIntacta, true);
  assert.match(resultado.html, /TableData/);
  assert.deepEqual(textosDe(resultado.pasos), [
    "1. Busco el enlace «Grupos de alumnos/as» en la página…",
    "   Marco 7; data-menulink=../menus/<token> href=#",
    "2. Pido la pantalla en segundo plano (GET, mismo origen)…",
    "   Salto 1: HTTP 200 · text/html;charset=ISO-8859-1 · 120517 bytes\n" +
      "     https://seneca.juntadeandalucia.es/seneca/jsp/menus/<token>\n" +
      "     → https://seneca.juntadeandalucia.es/seneca/nav/<token>",
  ]);
  // Solo se pidió desde el marco de Séneca, nunca desde el ajeno.
  assert.deepEqual(
    await conScriptingSimulado(marcos, sondaConTabla, async (pedidos) => {
      await obtenerPantalla(42, TEXTO_ENLACE_GRUPOS);
      return pedidos;
    }),
    [{ frameId: 7, url: "https://seneca.juntadeandalucia.es/seneca/jsp/menus/AbC123_-z" }]
  );
});

test("S8.1: si el enlace solo aparece en marcos ajenos, no se pide nada y se explica en español", async () => {
  const marcos = [marcoConEnlace(0, ORIGEN_AJENO), marcoConEnlace(3, ORIGEN_AJENO)];

  const resultado = await conScriptingSimulado(marcos, sondaConTabla, (pedidos) =>
    obtenerPantalla(42, TEXTO_ENLACE_GRUPOS).then((r) => ({ ...r, pedidos }))
  );

  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, "marco-ajeno");
  assert.equal(
    resultado.error,
    "Solo encuentro el menú «Grupos de alumnos/as» en marcos que no son de Séneca, " +
      "así que no se ha pedido nada. Abre la pantalla en la pestaña de Séneca y vuelve a intentarlo."
  );
  assert.equal(resultado.html, "");
  assert.equal(resultado.frameId, null);
  assert.equal(resultado.vistaIntacta, null);
  assert.deepEqual(textosDe(resultado.pasos), [
    "1. Busco el enlace «Grupos de alumnos/as» en la página…",
    "✖ Solo encuentro «Grupos de alumnos/as» en marcos que no son de Séneca; no se ha pedido nada.",
  ]);
  assert.deepEqual(resultado.pedidos, []);
});

test("S8.1: sin el enlace en ningún marco se mantiene el mensaje de siempre", async () => {
  const marcos = [
    { frameId: 0, result: null },
    { frameId: 5, result: null },
    { frameId: 9, result: null },
  ];

  const resultado = await conScriptingSimulado(marcos, sondaConTabla, (pedidos) =>
    obtenerPantalla(42, TEXTO_ENLACE_GRUPOS).then((r) => ({ ...r, pedidos }))
  );

  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, "sin-enlace");
  assert.equal(
    resultado.error,
    "No encuentro el menú «Grupos de alumnos/as». Abre una pantalla de Séneca con el menú lateral y vuelve a intentarlo."
  );
  assert.deepEqual(textosDe(resultado.pasos), [
    "1. Busco el enlace «Grupos de alumnos/as» en la página…",
    "✖ No encuentro «Grupos de alumnos/as». Entra en una pantalla de Séneca con el menú lateral y repite.",
  ]);
  assert.deepEqual(resultado.pedidos, []);
});

test("S8.1: la búsqueda inyectada devuelve el origen de su propio marco (S6)", () => {
  const originales = { document: globalThis.document, location: globalThis.location };
  globalThis.document = {
    baseURI: `${ORIGEN_AJENO}/pagina/`,
    querySelectorAll: () => [
      { textContent: "  Grupos de\n alumnos/as ", getAttribute: (nombre) => (nombre === "data-menulink" ? "../menus/AbC123_-z" : "#") },
    ],
  };
  globalThis.location = { origin: ORIGEN_AJENO };
  try {
    assert.deepEqual(localizarEnlace(TEXTO_ENLACE_GRUPOS), {
      menulink: "../menus/AbC123_-z",
      href: "#",
      base: `${ORIGEN_AJENO}/pagina/`,
      origin: ORIGEN_AJENO,
    });
    // Sin enlace en el documento, nada que devolver.
    globalThis.document.querySelectorAll = () => [];
    assert.equal(localizarEnlace(TEXTO_ENLACE_GRUPOS), null);
  } finally {
    if (originales.document === undefined) delete globalThis.document;
    else globalThis.document = originales.document;
    if (originales.location === undefined) delete globalThis.location;
    else globalThis.location = originales.location;
  }
});

// PRESERVE: los marcos de Séneca con el enlace siguen eligiéndose igual.
test("PRESERVE: con dos marcos de Séneca con el enlace se usa el primero con destino y se avisa", async () => {
  const marcos = [marcoConEnlace(0, ORIGEN_SENECA, null), marcoConEnlace(4, ORIGEN_SENECA)];

  const resultado = await conScriptingSimulado(marcos, sondaConTabla, (pedidos) =>
    obtenerPantalla(42, TEXTO_ENLACE_GRUPOS).then((r) => ({ ...r, pedidos }))
  );

  assert.equal(resultado.ok, true);
  assert.equal(resultado.frameId, 4);
  assert.deepEqual(textosDe(resultado.pasos), [
    "1. Busco el enlace «Grupos de alumnos/as» en la página…",
    "⚠ Aparece en 2 marcos; uso el primero con destino.",
    "   Marco 4; data-menulink=../menus/<token> href=#",
    "2. Pido la pantalla en segundo plano (GET, mismo origen)…",
    "   Salto 1: HTTP 200 · text/html;charset=ISO-8859-1 · 120517 bytes\n" +
      "     https://seneca.juntadeandalucia.es/seneca/jsp/menus/<token>\n" +
      "     → https://seneca.juntadeandalucia.es/seneca/nav/<token>",
  ]);
  assert.deepEqual(resultado.pedidos, [
    { frameId: 4, url: "https://seneca.juntadeandalucia.es/seneca/jsp/menus/AbC123_-z" },
  ]);
});

// --- T10: un único GET a una dirección ya construida (RP-07, RF-15) ---------

// Ejecuta `pedirDireccion` con `chrome.scripting` simulado y devuelve el
// resultado junto con lo que se pidió.
async function conSondaSimulada(sonda, hacer) {
  const pedidos = [];
  const original = globalThis.chrome;
  globalThis.chrome = {
    scripting: {
      async executeScript(peticion) {
        pedidos.push({
          frameId: peticion.target.frameIds[0],
          url: peticion.args[0],
          espera: peticion.args[1],
          metodo: peticion.method,
        });
        return [{ result: sonda(peticion.args[0]) }];
      },
    },
  };
  try {
    return { resultado: await hacer(), pedidos };
  } finally {
    if (original === undefined) delete globalThis.chrome;
    else globalThis.chrome = original;
  }
}

const VISTA_SENECA = { url: `${ORIGEN_SENECA}/seneca/jsp/portal/`, historial: 3, titulo: "Séneca" };

test("pedirDireccion hace un solo GET, con el tiempo de espera de siempre y solo a Séneca (T10, RP-07)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/acciones/AbC?rndval=1`;
  const { resultado, pedidos } = await conSondaSimulada(
    (pedida) => ({
      antes: VISTA_SENECA,
      despues: { ...VISTA_SENECA },
      salto: { final: pedida, estado: 200, ok: true, redirigida: false, tipo: "text/html", bytes: 3, html: "<p>" },
    }),
    () => pedirDireccion(42, 7, url)
  );

  assert.deepEqual(resultado, {
    ok: true,
    html: "<p>",
    estado: 200,
    final: url,
    motivo: null,
    error: null,
    vista: { antes: VISTA_SENECA, despues: VISTA_SENECA },
  });
  // Un solo GET: sin método (fetch es GET por omisión), 20 s y desde el marco
  // de Séneca que construyó la dirección.
  assert.deepEqual(pedidos, [{ frameId: 7, url, espera: ESPERA_MS, metodo: undefined }]);
  assert.equal(ESPERA_MS, 20000);
  assert.equal(vistaIntacta(resultado.vista), true);

  // Una dirección de otra web no se pide nunca.
  const ajena = await conSondaSimulada(
    () => {
      throw new Error("no se debe pedir");
    },
    () => pedirDireccion(42, 7, "https://ejemplo.com/robar")
  );
  assert.equal(ajena.resultado.ok, false);
  assert.equal(ajena.resultado.motivo, "bloqueado");
  assert.equal(ajena.resultado.error, AVISO_DIRECCION_AJENA);
  assert.deepEqual(ajena.pedidos, []);
});

test("pedirDireccion informa del error HTTP y descarta lo que llega fuera de Séneca (RP-07, RF-18)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/acciones/AbC?rndval=1`;

  const conError = await conSondaSimulada(
    (pedida) => ({
      antes: VISTA_SENECA,
      despues: VISTA_SENECA,
      salto: { final: pedida, estado: 500, ok: false, redirigida: false, tipo: "text/html", bytes: 1, html: "" },
    }),
    () => pedirDireccion(42, 7, url)
  );
  assert.equal(conError.resultado.ok, false);
  assert.equal(conError.resultado.motivo, "http");
  assert.equal(conError.resultado.estado, 500);
  assert.equal(conError.resultado.error, "Séneca respondió con un error (HTTP 500). Vuelve a intentarlo dentro de un momento.");

  const fuera = await conSondaSimulada(
    () => ({
      antes: VISTA_SENECA,
      despues: VISTA_SENECA,
      salto: { final: "https://ejemplo.com/otra", estado: 200, ok: true, redirigida: false, tipo: "text/html", bytes: 1, html: "<p>" },
    }),
    () => pedirDireccion(42, 7, url)
  );
  assert.equal(fuera.resultado.ok, false);
  assert.equal(fuera.resultado.html, "");
  assert.equal(fuera.resultado.motivo, "fuera-de-seneca");
  assert.equal(fuera.resultado.error, AVISO_RESPUESTA_AJENA);

  const sinRed = await conSondaSimulada(
    () => ({ antes: VISTA_SENECA, despues: VISTA_SENECA, error: "sin respuesta en 20 s" }),
    () => pedirDireccion(42, 7, url)
  );
  assert.equal(sinRed.resultado.ok, false);
  assert.equal(sinRed.resultado.motivo, "red");
  assert.match(sinRed.resultado.error, /^No se pudo pedir la pantalla de Séneca \(sin respuesta en 20 s\)\./);
});

// PRESERVE: la pantalla de «Grupos de alumnos/as» se sigue pidiendo igual
// (mismas líneas, mismos marcos) después de añadir pedirDireccion.
test("PRESERVE: obtenerPantalla mantiene su informe y su petición tras T10 (S3, S6)", async () => {
  const marcos = [marcoConEnlace(7, ORIGEN_SENECA)];

  const resultado = await conScriptingSimulado(marcos, sondaConTabla, () =>
    obtenerPantalla(42, TEXTO_ENLACE_GRUPOS)
  );

  assert.equal(resultado.ok, true);
  assert.deepEqual(textosDe(resultado.pasos), [
    "1. Busco el enlace «Grupos de alumnos/as» en la página…",
    "   Marco 7; data-menulink=../menus/<token> href=#",
    "2. Pido la pantalla en segundo plano (GET, mismo origen)…",
    "   Salto 1: HTTP 200 · text/html;charset=ISO-8859-1 · 120517 bytes\n" +
      "     https://seneca.juntadeandalucia.es/seneca/jsp/menus/<token>\n" +
      "     → https://seneca.juntadeandalucia.es/seneca/nav/<token>",
  ]);
});

// --- T6: un GET que devuelve bytes (la foto), con las mismas salvaguardas ---

const { pedirBytes, leerBytes, bytesDeBase64, tipoDeImagen, MENSAJE_PESTANA } = require("./peticion.js");

// Un PNG inventado: solo la firma del formato.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

function respuestaDeBytes(extra) {
  return {
    type: "basic",
    status: 200,
    ok: true,
    url: `${ORIGEN_SENECA}/seneca/jsp/fotos/f.jpg`,
    headers: { get: (nombre) => (nombre === "content-type" ? "image/png" : null) },
    async arrayBuffer() {
      return PNG.buffer.slice(0);
    },
    ...(extra || {}),
  };
}

async function conFetchSimulado(respuestas, hacer) {
  const llamadas = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, opciones) => {
    llamadas.push({ url, opciones });
    const siguiente = respuestas[llamadas.length - 1];
    if (siguiente instanceof Error) throw siguiente;
    return siguiente;
  };
  try {
    return { resultado: await hacer(), llamadas };
  } finally {
    if (original === undefined) delete globalThis.fetch;
    else globalThis.fetch = original;
  }
}

test("bytesDeBase64 devuelve los mismos bytes que se codificaron (RP-07)", () => {
  assert.deepEqual(bytesDeBase64(""), new Uint8Array(0));
  assert.deepEqual(bytesDeBase64(Buffer.from(PNG).toString("base64")), PNG);
  assert.deepEqual(bytesDeBase64(null), new Uint8Array(0));
});

test("tipoDeImagen reconoce la firma de los formatos de foto y nada más (L47)", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const gif89 = new Uint8Array(Buffer.from("GIF89a\x01\x00\x01\x00", "latin1"));
  const gif87 = new Uint8Array(Buffer.from("GIF87a\x01\x00\x01\x00", "latin1"));
  const webp = new Uint8Array(Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8L", "latin1"));

  assert.equal(tipoDeImagen(jpeg), "JPEG");
  assert.equal(tipoDeImagen(PNG), "PNG");
  assert.equal(tipoDeImagen(gif89), "GIF");
  assert.equal(tipoDeImagen(gif87), "GIF");
  assert.equal(tipoDeImagen(webp), "WebP");

  // Un cuerpo que no es una imagen, o que no llega, no se reconoce.
  for (const basura of [
    new Uint8Array(0),
    new Uint8Array([1, 2, 3, 4]),
    new Uint8Array(Buffer.from("<!doctype html><html></html>", "latin1")),
    new Uint8Array(Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ", "latin1")),
    null,
    undefined,
    "texto",
  ]) {
    assert.equal(tipoDeImagen(basura), "", `no es una imagen: ${JSON.stringify(basura)}`);
  }
});

test("la foto se pide con un GET sin POST, sin seguir saltos a ciegas y con la respuesta en base64 (RF-15, RP-07, R3-003)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/jsp/fotos/f.jpg`;
  const { resultado, llamadas } = await conFetchSimulado([respuestaDeBytes()], () => leerBytes(url, ESPERA_MS));

  // Un único GET desde el marco de Séneca: sin método, con la cookie de sesión
  // y sin caché. Primero con `redirect: "manual"` (R3-003): un salto no se
  // sigue sin comprobar antes el origen.
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].url, url);
  assert.equal(llamadas[0].opciones.method, undefined);
  assert.equal(llamadas[0].opciones.redirect, "manual");
  assert.equal(llamadas[0].opciones.credentials, "include");
  assert.equal(llamadas[0].opciones.cache, "no-store");

  assert.equal(resultado.ok, true);
  assert.equal(resultado.tipo, "image/png");
  assert.deepEqual(bytesDeBase64(resultado.base64), PNG);
});

test("si Séneca redirige la foto se sigue una vez y el origen final se comprueba fuera (R3-003)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/jsp/fotos/f.jpg`;
  const opaca = { type: "opaqueredirect", status: 0, ok: false, url: "", headers: { get: () => null } };
  const { resultado, llamadas } = await conFetchSimulado([opaca, respuestaDeBytes()], () => leerBytes(url, ESPERA_MS));

  assert.deepEqual(
    llamadas.map((llamada) => llamada.opciones.redirect),
    ["manual", "follow"]
  );
  assert.equal(resultado.ok, true);
  assert.equal(resultado.final, `${ORIGEN_SENECA}/seneca/jsp/fotos/f.jpg`);
});

test("pedirBytes solo pide direcciones de Séneca, descarta respuestas de fuera y no toca el POST (RP-07)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/acciones/Foto?rndval=1`;
  // La función inyectada devuelve ya el salto leído (sin la vista: una foto no
  // cambia la pantalla del docente).
  const sonda = (extra) => ({
    final: url,
    estado: 200,
    ok: true,
    tipo: "image/png",
    base64: Buffer.from(PNG).toString("base64"),
    ...(extra || {}),
  });

  const sano = await conSondaSimulada(
    () => sonda(),
    () => pedirBytes(42, 7, url)
  );
  assert.equal(sano.resultado.ok, true);
  assert.equal(sano.resultado.tipo, "image/png");
  assert.deepEqual(sano.resultado.bytes, PNG);
  // El mismo camino de siempre: un GET de 20 s desde el marco de Séneca.
  assert.deepEqual(sano.pedidos, [{ frameId: 7, url, espera: ESPERA_MS, metodo: undefined }]);

  // Una dirección de otra web no se pide nunca.
  const ajena = await conSondaSimulada(
    () => {
      throw new Error("no se debe pedir");
    },
    () => pedirBytes(42, 7, "https://ejemplo.com/foto.jpg")
  );
  assert.equal(ajena.resultado.ok, false);
  assert.equal(ajena.resultado.motivo, "bloqueado");
  assert.deepEqual(ajena.pedidos, []);

  // Una respuesta que acaba fuera de Séneca se descarta sin leer sus bytes.
  const fuera = await conSondaSimulada(
    () => sonda({ final: "https://ejemplo.com/foto.jpg" }),
    () => pedirBytes(42, 7, url)
  );
  assert.equal(fuera.resultado.ok, false);
  assert.equal(fuera.resultado.motivo, "fuera-de-seneca");
  assert.equal(fuera.resultado.bytes.length, 0);
  assert.equal(fuera.resultado.error, AVISO_RESPUESTA_AJENA);
});

test("si la pestaña de Séneca ya no está, pedirBytes lo dice sin inventar nada (RF-18, RU-01)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/acciones/Foto?rndval=1`;
  const original = globalThis.chrome;
  globalThis.chrome = {
    scripting: {
      async executeScript() {
        throw new Error("No tab with id: 42.");
      },
    },
  };
  try {
    const resultado = await pedirBytes(42, 7, url);
    assert.equal(resultado.ok, false);
    assert.equal(resultado.motivo, "pestana");
    assert.equal(resultado.error, MENSAJE_PESTANA);
    assert.match(resultado.error, /pestaña de Séneca/);
  } finally {
    if (original === undefined) delete globalThis.chrome;
    else globalThis.chrome = original;
  }
});

// --- Regla: las funciones inyectadas viajan solas (L52, chrome.scripting) ---
//
// `chrome.scripting.executeScript({ func })` no lleva el módulo: serializa la
// función con `toString()` y la evalúa en la página. Allí solo existen los
// globales del navegador, así que un ayudante del módulo (como el antiguo
// `aBase64`) no está y la función revienta con «aBase64 is not defined» (L52).
// Se reproduce tal y como lo hace el navegador: SOLO el código de la función,
// en un contexto nuevo de `node:vm` con los globales que puede usar, y se la
// llama para ver que funciona.

const vm = require("node:vm");
// El módulo entero, para inyectar cada función por su nombre: `sondear` y
// `localizarEnlace` solo se usan aquí.
const peticionModulo = require("./peticion.js");

const DOCUMENTO_SENECA = `${ORIGEN_SENECA}/seneca/jsp/portal/Principal.jsp`;

// Un contexto nuevo, como el de la página: solo globales del navegador.
function contextoDeNavegador(extra) {
  return vm.createContext({
    fetch: async () => {
      throw new Error("fetch no simulado");
    },
    AbortController,
    btoa,
    atob,
    Uint8Array,
    URL,
    TextDecoder,
    setTimeout,
    clearTimeout,
    location: { href: DOCUMENTO_SENECA, origin: ORIGEN_SENECA },
    document: { baseURI: DOCUMENTO_SENECA, title: "Séneca", querySelectorAll: () => [] },
    history: { length: 2 },
    ...(extra || {}),
  });
}

// La función tal y como llega a la página: su código, sin nada alrededor.
function inyectar(funcion, contexto) {
  return vm.runInContext(`(${funcion.toString()})`, contexto);
}

function bufferDe(bytes) {
  return Uint8Array.from(bytes).buffer;
}

test("localizarEnlace funciona sola en la página: su cuerpo no depende del módulo (L52)", () => {
  const enlace = {
    textContent: "  Grupos de   alumnos/as ",
    getAttribute: (nombre) => (nombre === "data-menulink" ? "../menus/Tok3n" : nombre === "href" ? "#" : null),
  };
  const contexto = contextoDeNavegador({
    document: { baseURI: DOCUMENTO_SENECA, title: "Séneca", querySelectorAll: () => [enlace] },
  });

  const resultado = inyectar(peticionModulo.localizarEnlace, contexto)(TEXTO_ENLACE_GRUPOS);
  assert.equal(resultado.menulink, "../menus/Tok3n");
  assert.equal(resultado.href, "#");
  assert.equal(resultado.base, DOCUMENTO_SENECA);
  assert.equal(resultado.origin, ORIGEN_SENECA);
});

test("sondear funciona sola en la página: un GET con límite de tiempo y la vista intacta (L52, RF-15)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/jsp/menus/Tok3n`;
  const cuerpo = "<!doctype html><html><body>Séneca</body></html>";
  const contexto = contextoDeNavegador({
    fetch: async () => ({
      url: `${ORIGEN_SENECA}/seneca/nav/Tok3n`,
      status: 200,
      ok: true,
      redirected: false,
      headers: { get: () => "text/html;charset=ISO-8859-1" },
      arrayBuffer: async () => bufferDe(Buffer.from(cuerpo, "latin1")),
    }),
  });

  const resultado = await inyectar(peticionModulo.sondear, contexto)(url, ESPERA_MS);
  assert.equal(resultado.error, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(resultado.antes)), {
    url: DOCUMENTO_SENECA,
    historial: 2,
    titulo: "Séneca",
  });
  assert.deepEqual(JSON.parse(JSON.stringify(resultado.despues)), {
    url: DOCUMENTO_SENECA,
    historial: 2,
    titulo: "Séneca",
  });
  assert.equal(resultado.salto.estado, 200);
  assert.equal(resultado.salto.html, cuerpo);
  assert.equal(resultado.salto.bytes, cuerpo.length);
  assert.equal(resultado.salto.tipo, "text/html;charset=ISO-8859-1");
});

test("leerBytes funciona sola en la página y devuelve el base64 de los bytes (L52, RF-15)", async () => {
  const url = `${ORIGEN_SENECA}/seneca/jsp/alumnos/VerFotAlu.jsp?FOTO=X`;
  const esperado = Buffer.from(PNG).toString("base64");
  const respuesta = {
    type: "basic",
    status: 200,
    ok: true,
    url,
    headers: { get: () => "image/png" },
    arrayBuffer: async () => bufferDe(PNG),
  };

  // Camino normal: un GET con los bytes de la foto, codificados en la propia
  // función inyectada (no hay ningún ayudante del módulo a mano).
  const normal = contextoDeNavegador({ fetch: async () => respuesta });
  const resultado = await inyectar(peticionModulo.leerBytes, normal)(url, ESPERA_MS);
  assert.equal(resultado.ok, true);
  assert.equal(resultado.estado, 200);
  assert.equal(resultado.tipo, "image/png");
  assert.equal(resultado.base64, esperado);
  assert.deepEqual(bytesDeBase64(resultado.base64), PNG);

  // Camino del salto (R3-003): la primera respuesta es opaca y la segunda trae
  // los bytes; las dos llamadas salen de la misma función inyectada.
  const opaca = { type: "opaqueredirect", status: 0, ok: false, url: "", headers: { get: () => null } };
  const respuestas = [opaca, respuesta];
  const contexto = contextoDeNavegador({ fetch: async () => respuestas.shift() });
  const seguida = await inyectar(peticionModulo.leerBytes, contexto)(url, ESPERA_MS);
  assert.equal(seguida.ok, true);
  assert.equal(seguida.base64, esperado);
});
