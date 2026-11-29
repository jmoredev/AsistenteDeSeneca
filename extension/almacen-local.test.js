"use strict";

// «Olvidar todo» se ofrece siempre que la extensión tenga algo guardado
// (RP-08), también cuando lo único guardado es el tamaño de texto elegido
// (R3-002 de la revisión review-4250118de14a7e28, T9): el docente no puede
// quedarse sin forma de borrar la única clave que hay. La decisión vive en
// almacen-local.js, que es quien conoce todas las claves, y recibe la lectura
// del almacén inyectada.

const test = require("node:test");
const assert = require("node:assert/strict");

const CargaInicial = require("./carga-inicial.js");
const PreferenciaTexto = require("./preferencia-texto.js");
const AlmacenLocal = require("./almacen-local.js");

const CARGA = { version: CargaInicial.VERSION, cargadoEl: "2025-11-27T09:05:00.000Z", elementos: { grupos: { ok: true } } };

// Almacén mínimo con la forma que usa el panel: `get(claves)` devuelve lo
// guardado de esas claves y `remove(claves)` las borra.
function almacenCon(datos) {
  return {
    datos: { ...datos },
    async get(claves) {
      const salida = {};
      for (const clave of [].concat(claves)) {
        if (clave in this.datos) salida[clave] = this.datos[clave];
      }
      return salida;
    },
    async remove(claves) {
      for (const clave of [].concat(claves)) delete this.datos[clave];
    },
  };
}

function leerDe(almacen) {
  return { leer: (claves) => almacen.get(claves) };
}

test("con solo el tamaño de texto guardado, «Olvidar todo» se ofrece igual (RP-08, R3-002)", async () => {
  // El caso del hallazgo: un perfil nuevo cambia el tamaño del texto, no ha
  // cargado datos y aun así tiene una clave propia que debe poder borrar.
  const almacen = almacenCon({ [PreferenciaTexto.CLAVE]: "grande" });

  assert.equal(await AlmacenLocal.hayAlgoGuardado(leerDe(almacen)), true);
});

test("cualquier clave propia con valor cuenta, también las que se añadan después (RP-08)", async () => {
  assert.deepEqual(AlmacenLocal.claves(), [CargaInicial.CLAVE, PreferenciaTexto.CLAVE]);

  for (const clave of AlmacenLocal.claves()) {
    const almacen = almacenCon({ [clave]: clave === PreferenciaTexto.CLAVE ? "muy-grande" : CARGA });
    assert.equal(
      await AlmacenLocal.hayAlgoGuardado(leerDe(almacen)),
      true,
      `«${clave}» guardada es un dato que el docente debe poder borrar`
    );
  }
});

test("sin nada guardado (o con claves vacías) no hay nada que ofrecer (RP-08)", async () => {
  assert.equal(await AlmacenLocal.hayAlgoGuardado(leerDe(almacenCon({}))), false);

  // Un valor nulo o una cadena vacía no son un dato guardado.
  const soloVacios = almacenCon({ [CargaInicial.CLAVE]: null, [PreferenciaTexto.CLAVE]: "" });
  assert.equal(await AlmacenLocal.hayAlgoGuardado(leerDe(soloVacios)), false);
});

test("si no se puede leer el almacén, se ofrece borrar de todas formas (RP-08, S8.4)", async () => {
  // No se sabe qué hay guardado: quitar el botón dejaría datos sin borrar.
  const leerQueFalla = async () => {
    throw new Error("denegado");
  };

  assert.equal(await AlmacenLocal.hayAlgoGuardado({ leer: leerQueFalla }), true);
});

test("la lectura pide todas las claves propias de una vez (RP-08)", async () => {
  const pedidas = [];
  await AlmacenLocal.hayAlgoGuardado({
    leer: async (claves) => {
      pedidas.push(claves);
      return {};
    },
  });

  assert.deepEqual(pedidas, [AlmacenLocal.claves()]);
});

test("«Olvidar todo» sigue borrando todas las claves propias y solo esas (RP-08, L9)", async () => {
  const almacen = almacenCon({
    [CargaInicial.CLAVE]: CARGA,
    [PreferenciaTexto.CLAVE]: "grande",
    otraCosa: "de otro sitio, no es nuestra",
  });

  await AlmacenLocal.borrarTodo(almacen);

  assert.deepEqual(almacen.datos, { otraCosa: "de otro sitio, no es nuestra" });
});

test("después de borrar de verdad, «Olvidar todo» ya no se ofrece (RP-08)", async () => {
  const almacen = almacenCon({ [CargaInicial.CLAVE]: CARGA, [PreferenciaTexto.CLAVE]: "grande" });

  await AlmacenLocal.borrarTodo(almacen);

  assert.equal(await AlmacenLocal.hayAlgoGuardado(leerDe(almacen)), false);
});
