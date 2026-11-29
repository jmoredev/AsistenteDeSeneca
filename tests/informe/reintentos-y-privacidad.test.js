"use strict";

// Regresión pedida por el verificador independiente de T6 (S6, S7; RF-17, RF-18
// y RF-19 de REQUISITOS.md y L13/L21/L23 de odd/tasks/informe-inicial.md):
// reintentos acotados con «—» y solo la posición, parada en seco si caduca la
// sesión y foto únicamente si es de Séneca y es una imagen.
// Pantallas sintéticas con datos inventados (S8): ningún dato real.
// Ejecutar: npm test   (o: node --test tests/informe/reintentos-y-privacidad.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");
const generar = require("../../extension/informe/generar-informe.js");
const sintetico = require("../sintetico/pantallas-seneca.js");

const B = "https://seneca.juntadeandalucia.es/seneca/jsp/acciones/";
const URLS = {
  lista: B + "RegMisAlu",
  ficha: B + "DatPersAlum",
  expediente: B + "RegExpEleTipExp",
  detalle: B + "RegDetExpEle",
  detallePruAcc: B + "RegDetExpElePruAcc",
  notas: B + "RegNotaMediaExpAlu",
};
const OK = (html) => ({ ok: true, estado: 200, html, motivo: null, error: null });
const LOGIN = '<form><input type="password" name="clave"></form>';

function correr(extra = {}) {
  const pedidos = [];
  const imagenes = [];
  const pedir = async (url) => {
    pedidos.push(url);
    if (extra.pedir) {
      const suya = await extra.pedir(url, pedidos.length);
      if (suya !== undefined) return suya;
    }
    if (url.includes("RegMisAlu")) return OK(sintetico.listaDeAlumnos({ alumnos: 2 }));
    if (url.includes("DatPersAlum")) return OK(sintetico.fichaDeAlumno({ hayFoto: "S" }));
    if (url.includes("RegExpEleTipExp")) return OK(sintetico.expedienteDeAlumno({}));
    if (url.includes("RegDetExpEle")) return OK(sintetico.detalleDeExpediente({ cursos: [] }));
    return OK(sintetico.notasMediasDeAlumno({ filas: 0 }));
  };
  const pedirImagen = async (url) => {
    imagenes.push(url);
    return { ok: true, estado: 200, tipo: "image/png", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]) };
  };
  return generar
    .generarInforme({
      grupo: { grupo: "1ESOA", materia: "MATE1" },
      direcciones: async () => ({ ok: true, frameId: 1, urls: URLS }),
      pedir,
      pedirImagen,
      esperar: async () => {},
    })
    .then((resultado) => ({ resultado, pedidos, imagenes }));
}

test("dos reintentos como mucho, y el alumno imposible va con «—» y solo su posición (RF-19, RF-17, S6)", async () => {
  const { resultado, pedidos } = await correr({
    pedir: (url) =>
      url.includes("RegExpEleTipExp") && /X_ALUMNO=420001/.test(url)
        ? { ok: false, estado: 500, html: "", motivo: "http", error: "HTTP 500" }
        : undefined,
  });
  assert.equal(pedidos.filter((u) => /RegExpEleTipExp.*X_ALUMNO=420001/.test(u)).length, 3);
  assert.deepEqual(resultado.incidencias, [{ posicion: 1 }]);
  assert.equal(resultado.alumnos[0].nota.valor, "—");
  const aviso = generar.mensajeIncidencias(resultado.incidencias, resultado.total);
  assert.equal(/posición 1 de 2/.test(aviso), true);
  assert.equal(/420001|Alumno\/a/.test(aviso), false);
});

test("la pantalla de acceso detiene el informe con el mensaje de RF-18 (S7)", async () => {
  const { resultado, pedidos } = await correr({ pedir: (url, n) => (n === 4 ? OK(LOGIN) : undefined) });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, "sesion");
  assert.equal(resultado.error, generar.SESION);
  assert.equal(pedidos.length, 4, "no se pide nada después de detectar la sesión caducada");
});

test("la foto solo se usa si es de Séneca y una imagen (S6, L13, L21)", async () => {
  const { imagenes, resultado } = await correr();
  // Una petición de foto por alumno con HAY_FOTO=S (el grupo de este caso tiene 2).
  assert.equal(imagenes.length, resultado.total);
  for (const url of imagenes) assert.equal(new URL(url).origin, "https://seneca.juntadeandalucia.es");
  for (const alumno of resultado.alumnos) assert.equal(alumno.foto instanceof Uint8Array, true);
});
