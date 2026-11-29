"use strict";

// Generador de pantallas sintéticas de Séneca (S8 y L10 de
// odd/tasks/informe-inicial.md): los tests construyen aquí el HTML que
// necesitan con datos inventados; en el repositorio no hay ninguna captura.
// Ejecutar: npm test   (o: node --test tests/sintetico/pantallas-seneca.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");

const { CABECERAS, GRUPOS, alumnadoDe, grupoDeAlumnos, grupoDeAlumnosBytes } = require("./pantallas-seneca.js");
const { extraerGrupos } = require("../../extension/seneca/grupos-alumnos.js");
const { partirAlumnadoDe, textoVisible } = require("../../extension/diagnostico-analisis.js");
const { verify } = require("../../tools/anonymize.js");

test("la página por defecto es una sola tabla de datos con los 8 grupos inventados (S8)", () => {
  const html = grupoDeAlumnos();

  assert.equal((html.match(/<table\b/gi) || []).length, 1, "debe haber exactamente una tabla");
  assert.ok(/class="[^"]*\bTableData\b[^"]*"/.test(html), "la tabla no es TableData");
  assert.equal((html.match(/<th\b/gi) || []).length, CABECERAS.length, "faltan cabeceras");
  for (const cabecera of CABECERAS) assert.ok(html.includes(cabecera), "falta la cabecera " + cabecera);
  assert.equal((html.match(/name="T_DESCPERS_/gi) || []).length, GRUPOS.length, "falta una descripción por fila");
  assert.equal(verify(html).ok, true, JSON.stringify(verify(html).problems));

  assert.deepEqual(extraerGrupos(html), {
    grupos: [
      { grupo: "1ESOA", materia: "MATE1", alumnos: 28, etiqueta: "1ESOA - MATE1" },
      { grupo: "1BACA", materia: "LENG1", alumnos: 20, etiqueta: "1BACA - LENG1" },
      { grupo: "1BACA", materia: "INGL1", alumnos: 23, etiqueta: "1BACA - INGL1" },
      { grupo: "1BACA", materia: "TECN1", alumnos: 26, etiqueta: "1BACA - TECN1" },
      { grupo: "2ESOB", materia: "HIST1", alumnos: 12, etiqueta: "2ESOB - HIST1" },
      { grupo: "2BACB", materia: "FISQ1", alumnos: 7, etiqueta: "2BACB - FISQ1" },
      { grupo: "4ESOX", materia: "MUSI1", alumnos: 19, etiqueta: "4ESOX - MUSI1" },
      { grupo: "4ESOY", materia: "MUSI1", alumnos: 28, etiqueta: "4ESOY - MUSI1" },
    ],
    avisos: [],
  });
});

test("«Alumnado de» sale como en la pantalla: curso partido con <br> y separadores con &nbsp;", () => {
  const celda = alumnadoDe({ curso: ["1º G.D.C.F.G.M.(Estudios Inventados", "y"], materia: "MATE1", grupo: "1ESOA", alumnos: 28 });

  assert.equal(celda, "1º&nbsp;G.D.C.F.G.M.(Estudios&nbsp;Inventados<br>y&nbsp;/&nbsp;MATE1&nbsp;/&nbsp;1ESOA&nbsp;/&nbsp;28&nbsp;alumnos\\as");
  // El texto visible conserva los espacios duros y los separadores « / », y el
  // adaptador lo entiende.
  assert.equal(
    textoVisible(celda),
    "1º\u00a0G.D.C.F.G.M.(Estudios\u00a0Inventados y\u00a0/\u00a0MATE1\u00a0/\u00a01ESOA\u00a0/\u00a028\u00a0alumnos\\as"
  );
  assert.deepEqual(partirAlumnadoDe(textoVisible(celda)), {
    grupo: "1ESOA",
    materia: "MATE1",
    alumnos: 28,
    elementos: 4,
  });
});

test("los bytes son Windows-1252 y las opciones cambian la página sin tocar el resto (S8)", () => {
  const bytes = grupoDeAlumnosBytes();

  assert.ok(Buffer.isBuffer(bytes), "la forma en bytes debe ser un Buffer");
  // «º» y «ó» ocupan un solo byte: nada de UTF-8.
  assert.ok(bytes.includes(Buffer.from([0xba])), "falta el byte latin1 del «º»");
  assert.equal(bytes.includes(Buffer.from([0xc2, 0xba])), false, "el «º» se ha recodificado en UTF-8");
  assert.ok(bytes.toString("latin1").includes("Descripción personalizada"), "faltan los acentos en latin1");

  const aMedida = grupoDeAlumnos(["<span>texto&nbsp;raro</span>"], { idTabla: "Gen_Id_9", cabeceras: ["Alumnado de", "Materia"] });
  assert.ok(aMedida.includes('id="Gen_Id_9"'), "no cambia el id de la tabla");
  assert.equal((aMedida.match(/<th\b/gi) || []).length, 2, "no cambia el número de cabeceras");
  assert.ok(aMedida.includes("<td"), "no pinta la fila que se le pasa");
});
