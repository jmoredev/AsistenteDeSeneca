"use strict";

// Modelos de vista de las pantallas (S1, S2, S3 y S6). Código puro: sin DOM ni
// chrome.*, para que las pruebas en Node observen lo mismo que pinta el panel.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  AYUDA_GRUPOS,
  SECCION_GRUPOS,
  MOTIVO_SIN_GRUPO,
  NOTA_FUTURAS,
  TITULO_INFORME,
  urlInforme,
  vistaInicio,
  vistaGrupo,
  vistaInformeInicial,
} = require("./pantallas.js");

function cargaConGrupos(grupos) {
  const cargadoEl = new Date(2025, 10, 27, 9, 5).toISOString();
  return {
    version: 1,
    cargadoEl,
    elementos: { grupos: { ok: true, datos: { grupos }, avisos: [], error: "" } },
  };
}

test("Inicio lista los grupos guardados como «Grupo - Materia» con su número de alumnos (S2, RU-02)", () => {
  const vista = vistaInicio(
    cargaConGrupos([
      { grupo: "1ESOA", materia: "MATE1", alumnos: 28, etiqueta: "1ESOA - MATE1" },
      { grupo: "2BACB", materia: "FISQ1", alumnos: 7, etiqueta: "2BACB - FISQ1" },
      { grupo: "4ESOY", materia: "MUSI1", alumnos: 1, etiqueta: "4ESOY - MUSI1" },
    ])
  );

  assert.equal(vista.titulo, "Ayudante de Séneca");
  assert.equal(vista.seccionGrupos, SECCION_GRUPOS);
  assert.equal(vista.ayuda, AYUDA_GRUPOS);
  assert.equal(vista.fecha, "Datos cargados el 27/11/2025 09:05");
  assert.deepEqual(
    vista.grupos.map((grupo) => grupo.etiqueta),
    ["1ESOA - MATE1", "2BACB - FISQ1", "4ESOY - MUSI1"]
  );
  assert.deepEqual(
    vista.grupos.map((grupo) => grupo.textoAlumnos),
    ["28 alumnos", "7 alumnos", "1 alumno"]
  );
  assert.equal(vista.error, "");
  assert.equal(vista.vacio, "");
});

test("Inicio sin grupos guardados lo dice en español y remite a «Actualizar datos» (RU-04)", () => {
  const vista = vistaInicio(cargaConGrupos([]));
  assert.deepEqual(vista.grupos, []);
  assert.match(vista.vacio, /No se han encontrado grupos/);

  const sinCarga = vistaInicio(null);
  assert.deepEqual(sinCarga.grupos, []);
  assert.match(sinCarga.error, /Actualizar datos/);
  assert.equal(sinCarga.fecha, "");
});

test("la pantalla del grupo reúne sus opciones: «Informe inicial» disponible y el resto «Próximamente» con su motivo (S2)", () => {
  const vista = vistaGrupo({ etiqueta: "1BACA - TECN1", alumnos: 26 });

  assert.equal(vista.titulo, "1BACA - TECN1");
  assert.equal(vista.cuenta, "26 alumnos");
  assert.match(vista.notaDesde, /^Desde dónde: Grupos de alumnos\/as\.$/);
  // El motivo de lo que aún no existe, en texto y a la vista (RU-04).
  assert.equal(vista.notaFuturas, NOTA_FUTURAS);
  assert.match(vista.notaFuturas, /Próximamente/);
  assert.match(vista.notaFuturas, /aún no están disponibles/);

  const informe = vista.opciones.find((opcion) => opcion.id === "informe-inicial");
  assert.equal(informe.etiqueta, "Informe inicial");
  assert.equal(informe.disponible, true);
  assert.equal(informe.motivo, "");

  const futuras = vista.opciones.filter((opcion) => opcion.id !== "informe-inicial");
  assert.ok(futuras.length >= 1, "al menos una opción futura");
  for (const futura of futuras) {
    assert.equal(futura.disponible, false);
    assert.match(futura.etiqueta, /\S/);
    // El estado se dice con texto, no solo con color (design/system.md §2, §4).
    assert.match(futura.nota, /^Próximamente/);
    assert.match(futura.motivo, /aún no está disponible/);
    // En la nota de un botón de 320 px el sistema abrevia el texto (§4).
    assert.equal(futura.notaBoton, "Próximamente.");
    assert.ok(futura.nota.includes(futura.motivo));
  }

  assert.match(vista.privacidad, /no se guardan/i);
  assert.match(vista.privacidad, /no se envían/i);
});

test("la pantalla «Informe inicial» explica en una frase qué incluye y avisa de que aún no hay grupo elegido (S3, S6)", () => {
  const vista = vistaInformeInicial();

  assert.equal(vista.titulo, TITULO_INFORME);
  assert.equal(vista.titulo, "Informe inicial");

  // Una sola frase (S3) que nombra lo que incluye el informe.
  assert.equal(vista.explicacion.indexOf(". "), -1);
  assert.match(vista.explicacion, /\.$/);
  for (const dato of [
    /nombre completo/,
    /edad/,
    /localidad y municipio de residencia/,
    /emancipado/,
    /alergias a medicamentos/,
    /intolerancias alimenticias/,
    /expediente electrónico/,
    /nota media/,
  ]) {
    assert.match(vista.explicacion, dato);
  }

  // Nota de privacidad (S6): solo memoria, nada se guarda ni se envía.
  assert.match(vista.privacidad, /memoria/);
  assert.match(vista.privacidad, /no se guardan/);
  assert.match(vista.privacidad, /no se envían/);

  // «Generar PDF» existe, pero sin grupo no se ofrece y dice por qué.
  assert.equal(vista.accion.etiqueta, "Generar PDF");
  assert.equal(vista.accion.disponible, false);
  assert.equal(vista.accion.motivo, MOTIVO_SIN_GRUPO);
  assert.match(vista.accion.motivo, /grupo/i);
});

// --- T6: «Generar PDF» abre el informe en su propia pestaña (S2, S7, RU-02) ---

test("«Generar PDF» se habilita con un grupo elegido en Séneca y lleva su clave y la pestaña al informe (S2, T6)", () => {
  const sinGrupo = vistaInformeInicial(null);
  assert.equal(sinGrupo.accion.disponible, false);
  assert.match(sinGrupo.accion.motivo, /grupo/i);

  // Sin la pestaña de Séneca no se ofrece: no habría de dónde leer.
  const sinSeneca = vistaInformeInicial({ grupo: "1ESOA", materia: "MATE1" }, { enSeneca: false });
  assert.equal(sinSeneca.accion.disponible, false);
  assert.match(sinSeneca.accion.motivo, /Séneca/);

  const listo = vistaInformeInicial({ grupo: "1ESOA", materia: "MATE1", etiqueta: "1ESOA - MATE1" });
  assert.equal(listo.accion.disponible, true);
  assert.equal(listo.accion.motivo, "");

  // La dirección del informe: la clave del grupo y la pestaña de Séneca.
  assert.equal(
    urlInforme({ grupo: "1ESOA", materia: "MATE1", pestana: 42 }),
    "informe.html?grupo=1ESOA&materia=MATE1&pestana=42"
  );
  // Los valores que lleva la clave se escapan, no se cuelan en la dirección.
  assert.equal(
    urlInforme({ grupo: "1 ES&O", materia: "M/A", pestana: 7 }),
    "informe.html?grupo=1%20ES%26O&materia=M%2FA&pestana=7"
  );
  // Sin pestaña no hay dirección: no se inventa.
  assert.equal(urlInforme({ grupo: "1ESOA", materia: "MATE1", pestana: 0 }), "");
});

// Revisión R3-001: la pantalla del grupo recibe la misma fila que pinta Inicio
// (popup.js construye las filas con AlumnadoVista.vistaDesdeCarga) y debe
// mostrar su número de alumnos, no «0 alumnos».
test("la pantalla del grupo muestra los alumnos de la fila de Inicio que se pulsó", () => {
  const { vistaDesdeCarga } = require("./alumnado-vista.js");
  const filas = vistaDesdeCarga(
    cargaConGrupos([
      { grupo: "1BACA", materia: "TECN1", alumnos: 26, etiqueta: "1BACA - TECN1" },
      { grupo: "2BACB", materia: "FISQ1", alumnos: 1, etiqueta: "2BACB - FISQ1" },
    ])
  ).grupos;

  assert.deepEqual(
    filas.map((fila) => [fila.textoAlumnos, vistaGrupo(fila).cuenta]),
    [["26 alumnos", "26 alumnos"], ["1 alumno", "1 alumno"]]
  );
});
