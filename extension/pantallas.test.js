"use strict";

// Modelos de vista de las pantallas (S1, S2, S3 y S6). Código puro: sin DOM ni
// chrome.*, para que las pruebas en Node observen lo mismo que pinta el panel.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  AYUDA_GRUPOS,
  SECCION_GRUPOS,
  MOTIVO_SIN_GRUPO,
  MOTIVO_SIN_SENECA,
  NOTA_PESTANA_NUEVA,
  TITULO_INFORME,
  urlInforme,
  vistaInicio,
  vistaGrupo,
  vistaInformeInicial,
  vistaQueIncluye,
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

test("la pantalla del grupo reúne sus opciones: «Informe inicial» disponible y el resto «Próximamente» con su motivo (S2, S5)", () => {
  const vista = vistaGrupo({ etiqueta: "1BACA - TECN1", alumnos: 26 });

  assert.equal(vista.titulo, "1BACA - TECN1");
  assert.equal(vista.cuenta, "26 alumnos");
  assert.match(vista.notaDesde, /^Desde dónde: Grupos de alumnos\/as\.$/);
  // S5: fuera el párrafo que explicaba «Próximamente»: cada botón ya lo dice.
  assert.equal("notaFuturas" in vista, false);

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

  // S5: la privacidad del grupo, más corta, con las mismas garantías (S6).
  assert.equal(
    vista.privacidad,
    "Los datos del alumnado solo están en memoria mientras dura la tarea: no se guardan ni se envían a ningún sitio."
  );
  assert.match(vista.privacidad, /memoria/);
  assert.match(vista.privacidad, /no se guardan/);
  assert.match(vista.privacidad, /se envían/);
});

test("la pantalla «Informe inicial» deja el resumen en una frase, el enlace al detalle y la privacidad corta (S3, S5, S6)", () => {
  const vista = vistaInformeInicial();

  assert.equal(vista.titulo, TITULO_INFORME);
  assert.equal(vista.titulo, "Informe inicial");

  // S5: una sola frase de 11 palabras, sin la explicación larga de antes.
  assert.equal(vista.explicacion, "Ficha, datos médicos y expediente de cada alumno, con su nota media.");
  assert.equal(vista.explicacion.indexOf(". "), -1);

  // S5: el detalle completo vive en su pantalla, y este enlace la abre.
  assert.equal(vista.detalle.id, "abrir-que-incluye");
  assert.equal(vista.detalle.etiqueta, "¿Qué incluye el informe?");

  // Nota de privacidad (S6) en 22 palabras: solo memoria, nada se guarda ni se envía.
  assert.equal(
    vista.privacidad,
    "Los datos, también los de salud, solo están en memoria: no se guardan ni se envían. " +
      "Solo salen en el PDF que descargas."
  );
  assert.match(vista.privacidad, /memoria/);
  assert.match(vista.privacidad, /no se guardan/);
  assert.match(vista.privacidad, /se envían/);

  // «Generar PDF» existe, pero sin grupo no se ofrece y dice por qué.
  assert.equal(vista.accion.etiqueta, "Generar PDF");
  assert.equal(vista.accion.disponible, false);
  assert.equal(vista.accion.motivo, MOTIVO_SIN_GRUPO);
  assert.equal(vista.accion.nota, MOTIVO_SIN_GRUPO);
});

// --- S5: el detalle largo en su propia pantalla, «Qué incluye el informe» ---

test("«Qué incluye el informe» dice los tres apartados del PDF, con sus listas y «Desde dónde» (S4, S5)", () => {
  const vista = vistaQueIncluye();

  assert.equal(vista.titulo, "Qué incluye el informe");
  assert.equal(vista.intro, "Para cada alumno del grupo, tres apartados:");
  assert.deepEqual(
    vista.apartados.map((apartado) => apartado.titulo),
    ["Datos personales", "Datos médicos", "Datos académicos"]
  );
  assert.deepEqual(vista.apartados[0].elementos, [
    "Foto",
    "Nombre completo y edad",
    "Nacionalidad",
    "Localidad y municipio de residencia",
    "Si está emancipado",
  ]);
  assert.deepEqual(vista.apartados[1].elementos, [
    "Enfermedades y tratamiento periódico",
    "Alergias a medicamentos",
    "Intolerancias alimenticias",
    "Si no hay nada, lo dice",
  ]);
  assert.deepEqual(vista.apartados[2].elementos, [
    "Expediente electrónico: centro, estudios y si ha titulado",
    "Último curso realizado, con su centro y nota media",
    "Especialidad, si es ciclo o bachillerato",
    "Si es repetidor",
  ]);
  assert.equal(vista.desde, "Desde dónde: Grupos de alumnos/as.");
  // Pantalla de solo lectura: sin acción principal (S5, design/system.md §4).
  assert.equal(vista.accion, undefined);
});

// Revisión S5: lo que ya funcionaba de «Generar PDF» sigue igual.

test("«Generar PDF» sigue diciendo el motivo exacto cuando no se ofrece (S5, T6)", () => {
  const sinGrupo = vistaInformeInicial();
  assert.equal(sinGrupo.accion.disponible, false);
  assert.equal(sinGrupo.accion.motivo, MOTIVO_SIN_GRUPO);
  assert.equal(sinGrupo.accion.nota, MOTIVO_SIN_GRUPO);

  const sinSeneca = vistaInformeInicial({ grupo: "1ESOA", materia: "MATE1" }, { enSeneca: false });
  assert.equal(sinSeneca.accion.disponible, false);
  assert.equal(sinSeneca.accion.motivo, MOTIVO_SIN_SENECA);
  assert.equal(sinSeneca.accion.nota, MOTIVO_SIN_SENECA);

  // Y disponible, la nota dice que el PDF se genera en una pestaña nueva (S5).
  const listo = vistaInformeInicial({ grupo: "1ESOA", materia: "MATE1" });
  assert.equal(listo.accion.disponible, true);
  assert.equal(listo.accion.motivo, "");
  assert.equal(listo.accion.nota, NOTA_PESTANA_NUEVA);
  assert.equal(listo.accion.nota, "Se genera en una pestaña nueva.");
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
