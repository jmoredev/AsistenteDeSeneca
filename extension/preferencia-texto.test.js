"use strict";

// Ajuste del tamaño de texto (RU-06, decisión del propietario en L7). Es una
// preferencia local sin datos del alumnado (RP-04), en su propia clave de
// chrome.storage.local y borrable con «Olvidar todo» (RP-08).

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  CLAVE,
  POR_DEFECTO,
  OPCIONES,
  MENSAJE_SIN_GUARDAR,
  normalizar,
  raizDe,
  etiquetaDe,
  leer,
  guardar,
} = require("./preferencia-texto.js");

test("el ajuste vive en su propia clave y empieza en Normal (RU-06, RP-04)", () => {
  assert.equal(CLAVE, "preferenciaTexto");
  assert.equal(POR_DEFECTO, "normal");
  assert.deepEqual(OPCIONES.map((opcion) => opcion.etiqueta), ["Normal", "Grande", "Muy grande"]);
});

test("cada opción fija la raíz del panel en 16, 20 y 24 px (RU-06)", () => {
  assert.deepEqual(
    OPCIONES.map((opcion) => [opcion.id, opcion.raiz]),
    [
      ["normal", "16px"],
      ["grande", "20px"],
      ["muy-grande", "24px"],
    ]
  );
  assert.equal(raizDe("normal"), "16px");
  assert.equal(raizDe("grande"), "20px");
  assert.equal(raizDe("muy-grande"), "24px");
  assert.equal(etiquetaDe("muy-grande"), "Muy grande");
});

test("un valor no válido se ignora: no se escribe nada y se usa Normal (RU-06)", async () => {
  assert.equal(normalizar("gigante"), "normal");
  assert.equal(normalizar(undefined), "normal");
  assert.equal(normalizar(null), "normal");
  assert.equal(normalizar(24), "normal");
  assert.equal(raizDe("gigante"), "16px");

  const escritos = [];
  const resultado = await guardar("gigante", { guardar: async (valor) => escritos.push(valor) });
  assert.deepEqual(escritos, []);
  assert.deepEqual(resultado, { valor: "normal", guardado: false });
});

test("una opción válida se guarda y se vuelve a leer igual (RU-06)", async () => {
  let guardado = null;
  const resultado = await guardar("grande", {
    guardar: async (valor) => {
      guardado = valor;
    },
  });
  assert.deepEqual(resultado, { valor: "grande", guardado: true });
  assert.equal(guardado, "grande");

  assert.equal(await leer({ leer: async () => guardado }), "grande");
  assert.equal(await leer({ leer: async () => "muy-grande" }), "muy-grande");
});

test("si el navegador no deja guardar, el ajuste se aplica igual pero se avisa (RU-06)", async () => {
  const resultado = await guardar("muy-grande", {
    guardar: async () => {
      throw new Error("sin espacio");
    },
  });
  assert.deepEqual(resultado, { valor: "muy-grande", guardado: false });
  assert.match(MENSAJE_SIN_GUARDAR, /No se ha podido guardar el tamaño del texto/);
});

test("si no se puede leer lo guardado, o no hay nada, se usa Normal (RU-06)", async () => {
  assert.equal(
    await leer({
      leer: async () => {
        throw new Error("almacén roto");
      },
    }),
    "normal"
  );
  assert.equal(await leer({ leer: async () => null }), "normal");
  assert.equal(await leer({ leer: async () => "gigante" }), "normal");
});
