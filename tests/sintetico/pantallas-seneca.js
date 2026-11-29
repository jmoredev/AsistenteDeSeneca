"use strict";

// Generador de pantallas sintéticas de Séneca para los tests (S8 y L10 de
// odd/tasks/informe-inicial.md).
//
// En el repositorio no vive ningún HTML de Séneca, ni siquiera anonimizado: la
// carpeta local de capturas está ignorada por git y las capturas solo se usan
// en el ordenador del docente. Los tests construyen aquí las páginas que
// necesitan, siempre con datos inventados.
//
// Sin dependencias y sin DOM: solo cadenas.
//
// Uso:
//   const { grupoDeAlumnos, grupoDeAlumnosBytes, GRUPOS } =
//     require("../sintetico/pantallas-seneca.js");
//   const html = grupoDeAlumnos();        // texto
//   const bytes = grupoDeAlumnosBytes();  // Buffer en Windows-1252
//
// Ejecutar: npm test

// Cabeceras de la pantalla «Grupo de alumnos/as», en su orden.
const CABECERAS = ["Alumnado de", "Descripción personalizada", "Materia", "Actividad", "Fecha de creación"];

// Los 8 grupos inventados del diseño (L4): curso, materia, grupo y número de
// alumnos son ficticios. `curso` es una lista de líneas cuando la celda de
// Séneca parte el nombre en dos renglones (se unen con <br>).
const GRUPOS = [
  { curso: ["1º G.D.C.F.G.M.(Estudios Inventados", "y"], materia: "MATE1", grupo: "1ESOA", alumnos: 28 },
  {
    curso: ["1º G.D.C.F.G.S.(Desarrollo de Aplicaciones", "We"],
    materia: "LENG1",
    grupo: "1BACA",
    alumnos: 20,
  },
  {
    curso: ["1º G.D.C.F.G.S.(Desarrollo de Aplicaciones", "We"],
    materia: "INGL1",
    grupo: "1BACA",
    alumnos: 23,
  },
  {
    curso: ["1º G.D.C.F.G.S.(Desarrollo de Aplicaciones", "We"],
    materia: "TECN1",
    grupo: "1BACA",
    alumnos: 26,
  },
  { curso: ["2º G.D.C.F.G.M.(Estudios Inventados", "y"], materia: "HIST1", grupo: "2ESOB", alumnos: 12 },
  {
    curso: ["2º G.D.C.F.G.S.(Desarrollo de Aplicaciones", "We"],
    materia: "FISQ1",
    grupo: "2BACB",
    alumnos: 7,
  },
  { curso: "4º de E.S.O.", materia: "MUSI1", grupo: "4ESOX", alumnos: 19 },
  { curso: "4º de E.S.O.", materia: "MUSI1", grupo: "4ESOY", alumnos: 28 },
];

// Séneca separa las palabras con espacios duros; así se ve igual y el texto
// visible conserva los separadores « / » que lee el adaptador.
function conEspaciosDuros(texto) {
  return String(texto).split(" ").join("&nbsp;");
}

function escapar(texto) {
  return String(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Texto visible de la celda «Alumnado de»: «… / materia / grupo / N alumnos\as».
function alumnadoDe({ curso, materia, grupo, alumnos }) {
  const lineas = Array.isArray(curso) ? curso : [curso];
  return [
    lineas.map(conEspaciosDuros).join("<br>"),
    conEspaciosDuros(materia),
    conEspaciosDuros(grupo),
    conEspaciosDuros(alumnos) + "&nbsp;alumnos\\as",
  ].join("&nbsp;/&nbsp;");
}

function celdaTexto(contenido, clase) {
  return '<td class="text-left ' + clase + '">\n<div class="d-block">\n\t' + contenido + "\n</div>\n</td>";
}

// Columna «Descripción personalizada»: el <input> que rellena el docente. Su
// valor va vacío, como en una captura ya anonimizada (RT-05).
function celdaDescripcion(numero, clase, valor) {
  const atributos = ' name="T_DESCPERS_' + numero + '" size="35" id="T_DESCPERS_' + numero + '" type="text"';
  return (
    '<td class="text-left ' + clase + '">\n<div class="d-block text-center">\n \n\n' +
    "<input" + atributos + ' value="' + escapar(valor) + '" class="form-control">' +
    "\n\n</div>\n</td>"
  );
}

function filaDeGrupo(fila, numero, indice, opciones) {
  const clase = indice % 2 === 0 ? "cuerpo1" : "cuerpo2";
  // La fila puede traer ya el marcado de «Alumnado de» (una cadena) cuando el
  // test quiere probar una celda rara.
  const alumnado = typeof fila === "string" ? fila : alumnadoDe(fila);
  const materia = typeof fila === "string" ? "" : escapar(fila.materia);
  const descripcion = typeof fila === "string" ? "" : fila.descripcion || "";
  const actividad = (typeof fila === "string" ? "" : fila.actividad) || opciones.actividad;
  const fecha = (typeof fila === "string" ? "" : fila.fecha) || opciones.fecha;

  return [
    '<tr class="menuContextual">',
    celdaTexto('<span class="texto-SNC">' + alumnado + "</span>", "snc-col-0 " + clase),
    celdaDescripcion(numero, "snc-col-1 " + clase, descripcion),
    celdaTexto('<span class="texto-SNC">' + materia + "</span>", "snc-col-2 " + clase),
    celdaTexto('<span class="texto-SNC">' + escapar(actividad) + "</span>", "snc-col-3 " + clase),
    celdaTexto('<span class="texto-SNC">' + escapar(fecha) + "</span>", "snc-col-4 " + clase),
    "</tr>",
  ].join("\n");
}

// Página de la pantalla «Grupo de alumnos/as»: una única tabla de datos
// (class TableData) con las cinco cabeceras y una fila por grupo.
//
// Opciones: `cabeceras`, `idTabla`, `titulo`, `actividad`, `fecha` y `bytes`
// (devolver un Buffer en Windows-1252 en vez de texto).
function grupoDeAlumnos(filas, opciones = {}) {
  const datos = filas || GRUPOS;
  const cabeceras = opciones.cabeceras || CABECERAS;
  const idTabla = opciones.idTabla || "Gen_Id_000002";
  const titulo = opciones.titulo || "Pantalla sintética de Séneca";
  const actividad = opciones.actividad || "Docencia";
  const fecha = opciones.fecha || "01/09/2025";

  const cabecera = cabeceras
    .map((texto) => '<th class="text-left cabecera">\n<div class="d-block">\n\t' + texto + "\n</div>\n</th>")
    .join("\n");
  const cuerpo = datos.map((fila, i) => filaDeGrupo(fila, i + 1, i, { actividad, fecha })).join("\n");

  const html = [
    "<!doctype html>",
    '<html lang="es-ES">',
    "<head>",
    '<meta charset="windows-1252">',
    "<title>" + titulo + "</title>",
    "</head>",
    "<body>",
    '<table id="' +
      idTabla +
      '" class="table table-header-sticky-top table-hover table-bordered table-striped table-collapsable-SNC tabla-SNC TableData">',
    "<thead>",
    '<tr class="menuContextual">',
    cabecera,
    "</tr>",
    "</thead>",
    "<tbody>",
    cuerpo,
    "</tbody>",
    "</table>",
    "</body>",
    "</html>",
    "",
  ].join("\n");

  return opciones.bytes ? Buffer.from(html, "latin1") : html;
}

// La captura de Séneca viene en Windows-1252 («º», «í», «ñ» en un solo byte):
// cuando el test mira los bytes, se pide así.
function grupoDeAlumnosBytes(filas, opciones = {}) {
  return grupoDeAlumnos(filas, Object.assign({}, opciones, { bytes: true }));
}

module.exports = {
  CABECERAS,
  GRUPOS,
  alumnadoDe,
  escapar,
  grupoDeAlumnos,
  grupoDeAlumnosBytes,
};
