"use strict";

// Navegación por pantallas (S1 de odd/tasks/informe-inicial.md, dirección 01
// elegida en L8: cabecera con «← Volver»). Pila pura, sin DOM ni chrome.*: se
// prueba en Node lo que el panel usa para saber dónde está y adónde vuelve.

const test = require("node:test");
const assert = require("node:assert/strict");

const { crear, actual, esRaiz, profundidad, titulo, ir, volver } = require("./navegacion.js");

test("el panel empieza en Inicio, que es la raíz y no lleva «Volver» (S1)", () => {
  const estado = crear();
  assert.deepEqual(actual(estado), { pantalla: "inicio", grupo: "", origen: "" });
  assert.equal(esRaiz(estado), true);
  assert.equal(profundidad(estado), 1);
  assert.equal(titulo(estado), "Inicio");
});

test("entrar en un grupo y en «Informe inicial» apila pantallas con su título (S1, S2)", () => {
  let estado = crear();
  estado = ir(estado, { pantalla: "grupo", grupo: "1BACA - TECN1", origen: "grupo-3" });
  assert.equal(profundidad(estado), 2);
  assert.equal(esRaiz(estado), false);
  // El título usa las mismas palabras que la opción pulsada (design/system.md §5).
  assert.equal(titulo(estado), "1BACA - TECN1");

  estado = ir(estado, { pantalla: "informe-inicial", origen: "informe-inicial" });
  assert.equal(profundidad(estado), 3);
  assert.equal(titulo(estado), "Informe inicial");
  assert.equal(actual(estado).origen, "informe-inicial");
});

test("«Volver» sube un solo paso y dice de dónde se viene, para devolver el foco (S1)", () => {
  let estado = crear();
  estado = ir(estado, { pantalla: "grupo", grupo: "1BACA - TECN1", origen: "grupo-3" });
  estado = ir(estado, { pantalla: "informe-inicial", origen: "informe-inicial" });

  const primero = volver(estado);
  assert.equal(primero.desde.pantalla, "informe-inicial");
  // Al volver a la pantalla del grupo el foco regresa a su botón «Informe inicial».
  assert.equal(primero.desde.origen, "informe-inicial");
  assert.equal(titulo(primero.estado), "1BACA - TECN1");
  assert.equal(profundidad(primero.estado), 2);

  const segundo = volver(primero.estado);
  assert.equal(segundo.desde.pantalla, "grupo");
  assert.equal(segundo.desde.origen, "grupo-3");
  assert.equal(esRaiz(segundo.estado), true);
  assert.equal(titulo(segundo.estado), "Inicio");
});

test("en Inicio «Volver» no hace nada: la raíz no se desapila (S1)", () => {
  const estado = crear();
  const resultado = volver(estado);
  assert.equal(resultado.desde, null);
  assert.equal(resultado.estado, estado);
  assert.equal(profundidad(resultado.estado), 1);
});

test("una pantalla desconocida, un grupo sin nombre o la propia raíz no se apilan (S1)", () => {
  const estado = crear();
  assert.equal(ir(estado, { pantalla: "ajustes" }), estado);
  assert.equal(ir(estado, { pantalla: "grupo", grupo: "" }), estado);
  assert.equal(ir(estado, { pantalla: "grupo" }), estado);
  assert.equal(ir(estado, { pantalla: "inicio" }), estado);
  assert.equal(ir(estado, {}), estado);
  assert.equal(profundidad(estado), 1);
});
