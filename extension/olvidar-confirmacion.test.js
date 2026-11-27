"use strict";

// Confirmación de «Olvidar todo» (RP-08, decisión del propietario en L7): sin
// confirmar no se borra nada; al confirmar se borra todo, también el ajuste
// de tamaño de texto (RP-04 lo nombra borrable con «Olvidar todo»).

const test = require("node:test");
const assert = require("node:assert/strict");

const CargaInicial = require("./carga-inicial.js");
const PreferenciaTexto = require("./preferencia-texto.js");
const { borrarTodo } = require("./almacen-local.js");
const { TEXTOS, ESCAPE, pedir, alCambiarDePantalla, alPulsarEscape, resolver } = require("./olvidar-confirmacion.js");

const CARGA = { version: 1, cargadoEl: "2025-11-27T09:05:00.000Z", elementos: { grupos: { ok: true } } };

function almacenCon(datos) {
  return {
    datos: { ...datos },
    async remove(claves) {
      for (const clave of [].concat(claves)) delete this.datos[clave];
    },
  };
}

test("«Olvidar todo» pide confirmación con un texto claro y un botón destructivo (RP-08)", () => {
  const modelo = pedir();
  assert.equal(modelo.confirmando, true);
  assert.equal(modelo.pregunta, TEXTOS.pregunta);
  assert.match(modelo.pregunta, /¿Seguro que quieres olvidar todo\?/);
  assert.match(modelo.pregunta, /No se puede deshacer/);
  assert.equal(modelo.confirmar, "Sí, borrar todo");
  assert.equal(modelo.cancelar, "Cancelar");
});

test("cancelar la confirmación no borra nada: los datos y el ajuste siguen guardados (RP-08)", async () => {
  const almacen = almacenCon({
    [CargaInicial.CLAVE]: CARGA,
    [PreferenciaTexto.CLAVE]: "grande",
  });

  const resultado = await resolver({ accion: "cancelar", carga: CARGA, borrar: () => borrarTodo(almacen) });

  assert.equal(resultado.borrado, false);
  assert.equal(resultado.confirmando, false);
  assert.equal(resultado.carga, CARGA);
  assert.equal(resultado.mensaje, "");
  assert.deepEqual(almacen.datos, {
    [CargaInicial.CLAVE]: CARGA,
    [PreferenciaTexto.CLAVE]: "grande",
  });
});

test("al confirmar se borran los datos y también el tamaño de texto, con el mensaje de siempre (RP-08)", async () => {
  const almacen = almacenCon({
    [CargaInicial.CLAVE]: CARGA,
    [PreferenciaTexto.CLAVE]: "grande",
  });

  const resultado = await resolver({ accion: "confirmar", carga: CARGA, borrar: () => borrarTodo(almacen) });

  assert.equal(resultado.borrado, true);
  assert.equal(resultado.carga, null);
  assert.equal(resultado.mensaje, CargaInicial.MENSAJE_OLVIDADO);
  assert.equal(CargaInicial.MENSAJE_OLVIDADO, "Se han borrado los datos guardados en este navegador.");
  assert.deepEqual(almacen.datos, {});
});

test("si el navegador no deja borrar, se dice y los datos se mantienen (RP-08, RF-24)", async () => {
  const resultado = await resolver({
    accion: "confirmar",
    carga: CARGA,
    borrar: async () => {
      throw new Error("denegado");
    },
  });

  assert.equal(resultado.borrado, false);
  assert.equal(resultado.carga, CARGA);
  assert.equal(resultado.mensaje, CargaInicial.MENSAJE_SIN_BORRAR);
});

test("ir a otra pantalla cierra la confirmación abierta (R3-003)", () => {
  // Dejarla abierta detrás de otra pantalla la dejaba colgada: Escape
  // cancelaba algo que no se veía y volver a Inicio la reabría entera. Se
  // elige lo más simple: cambiar de pantalla la cancela, sin borrar nada.
  const abierta = pedir();
  const tras = alCambiarDePantalla(abierta);

  assert.equal(abierta.confirmando, true);
  assert.equal(tras.confirmando, false);
  assert.equal(tras.pregunta, TEXTOS.pregunta);
});

test("Escape solo cancela la confirmación si está a la vista; si no, vuelve (R3-003)", () => {
  assert.deepEqual(ESCAPE, { CANCELAR: "cancelar", VOLVER: "volver" });
  // A la vista: Escape cierra la confirmación, que es lo que el docente ve.
  assert.equal(alPulsarEscape({ confirmando: true, visible: true }), ESCAPE.CANCELAR);
  // Abierta pero no a la vista (otra pantalla): Escape vuelve un paso.
  assert.equal(alPulsarEscape({ confirmando: true, visible: false }), ESCAPE.VOLVER);
  // Sin confirmación abierta, Escape vuelve un paso, esté donde esté.
  assert.equal(alPulsarEscape({ confirmando: false, visible: true }), ESCAPE.VOLVER);
  assert.equal(alPulsarEscape({ confirmando: false, visible: false }), ESCAPE.VOLVER);
});
