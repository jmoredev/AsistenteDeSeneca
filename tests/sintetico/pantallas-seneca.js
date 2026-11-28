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

// --- T10: las cuatro pantallas de la ruta por alumno (L18, L21-L23, L26) ---
//
// Markup inventado con los ids, nombres y clases que documenta la
// funcionalidad: `X_OFERTAMATRIG` y `C_ANNO` (lista), los campos de la ficha
// con `img#B_FOTO.foto-ficha`, las filas del expediente con su `OpEmergenteN`
// y la tabla de «Notas medias». Ningún dato de nadie: ni nombres, ni fechas,
// ni notas. Los únicos valores son códigos y cursos ficticios.

// Códigos de oferta educativa inventados. El primero lleva «-» a propósito:
// ALU_UNI vale S si el valor de la oferta contiene «-» y N si no (L18).
const OFERTAS = ["7001-1ESOA", "7002", "7003", "7004", "7005", "7006", "7007", "7008"];

// Cursos académicos inventados, del más nuevo al más antiguo.
const CURSOS = ["2025", "2024", "2023"];

// Los 16 campos de la ficha que el diagnóstico comprueba (L16, L21). La foto
// va aparte porque de ella solo se mira la forma de su `src`.
const CAMPOS_FICHA = [
  "NOMBRE_ALUM",
  "APELLIDO1_ALUM",
  "FECHA_NACIMIENTO",
  "EDAD",
  "L_EMANCIPADO",
  "MUNICIPIO_ALUM",
  "LOCALIDAD_ALUM",
  "L_RESPUESTA_1",
  "L_RESPUESTA_2",
  "L_RESPUESTA_3",
  "L_RESPUESTA_4",
  "T_RESPUESTA_1",
  "T_RESPUESTA_2",
  "T_RESPUESTA_3",
  "T_RESPUESTA_4",
  "HAY_FOTO",
];

// Cabeceras de la tabla de «Notas medias» (L26).
const CABECERAS_NOTAS = ["Nota media", "Valor calculado (por el Sistema)", "Valor final (indicado por el usuario)"];

// Los dos desplegables de país de la ficha (L56), con países inventados:
// `PAIS_ALUM` es la nacionalidad —la única que va al informe— y
// `PAIS_ALUM_NAC` el país de nacimiento, que no se usa.
const PAISES = [
  { valor: "P01", texto: "País Inventado Uno" },
  { valor: "P02", texto: "País Inventado Dos" },
  { valor: "P03", texto: "País Inventado Tres" },
];

function opcionesDeOferta(grupos) {
  return (grupos || GRUPOS).map((grupo, i) => ({
    valor: OFERTAS[i] || String(7001 + i),
    texto: alumnadoDe(grupo),
  }));
}

function select(nombre, cuerpo) {
  return '<select name="' + nombre + '" id="' + nombre + '" class="form-control">\n' + cuerpo + "\n</select>";
}

function opcion(valor, texto, seleccionada) {
  return '<option value="' + escapar(valor) + '"' + (seleccionada ? " selected" : "") + ">" + texto + "</option>";
}

// Un campo oculto, como los que llevan los parámetros de cada fila.
function oculto(nombre, valor) {
  return '<input type="hidden" name="' + nombre + '" id="' + nombre + '" value="' + escapar(valor) + '">';
}

function campoTexto(nombre, tipo, valor, extra) {
  return (
    '<input type="' +
    (tipo || "text") +
    '" name="' +
    nombre +
    '" id="' +
    nombre +
    '" value="' +
    escapar(valor === undefined ? "" : valor) +
    '"' +
    (extra ? " " + extra : "") +
    ' class="form-control">'
  );
}

// Opciones de un desplegable; la que coincide con `elegida` sale marcada.
function opcionesDeSelect(lista, elegida) {
  return (lista || []).map((cada) => opcion(cada.valor, cada.texto, cada.valor === elegida)).join("\n");
}

function pagina(titulo, cuerpo) {
  return [
    "<!doctype html>",
    '<html lang="es-ES">',
    "<head>",
    '<meta charset="windows-1252">',
    "<title>" + titulo + "</title>",
    "</head>",
    "<body>",
    cuerpo,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

// Pantalla «RegMisAlu»: el desplegable de ofertas, el del curso y una fila de
// datos por alumno. Como en la pantalla real (L33, L34), la fila de cabecera
// también lleva `class="menuContextual"` pero solo trae `<th>`, las filas de
// datos no llevan ningún campo y los `OpEmergenteN` van FUERA de la tabla,
// numerados por orden de fila.
//
// Opciones: `grupos`, `ofertas`, `seleccionada` (índice de la oferta marcada),
// `cursos`, `curso` (curso marcado), `alumnos` y `sinOferta`.
function listaDeAlumnos(opciones = {}) {
  const ofertas = opciones.ofertas || opcionesDeOferta(opciones.grupos);
  const elegida = opciones.seleccionada === undefined ? 0 : opciones.seleccionada;
  const cursos = opciones.cursos || CURSOS;
  const cursoElegido = opciones.curso || cursos[1];
  const alumnos = opciones.alumnos === undefined ? 3 : opciones.alumnos;

  const filas = [];
  const parametrosDeFila = [];
  for (let i = 0; i < alumnos; i += 1) {
    const numero = i + 1;
    const parametros = [
      "X_MATRICULA=" + (900000 + numero),
      "X_ALUMNO=" + (420000 + numero),
      "PROFESOR_TUTOR=N",
      "X_GRUALUPROMAT=" + (7000 + numero),
      "HEREDAR_ACC=S",
      "NUM_FILA=" + numero,
      "C_ANNO=" + cursoElegido,
    ].join("&");
    filas.push(
      [
        '<tr class="menuContextual">',
        '<td class="text-left cuerpo1"><div class="d-block"><span class="texto-SNC">Alumno/a ' + numero + "</span></div></td>",
        "</tr>",
      ].join("\n")
    );
    parametrosDeFila.push(oculto("OpEmergente" + numero, parametros));
  }

  const cuerpo = [
    '<form method="POST" action="#">',
    opciones.sinOferta
      ? ""
      : select(
          "X_OFERTAMATRIG",
          ofertas.map((oferta, i) => opcion(oferta.valor, oferta.texto, i === elegida)).join("\n")
        ),
    select(
      "C_ANNO",
      cursos.map((curso) => opcion(curso, curso + "/" + (Number(curso) + 1), curso === cursoElegido)).join("\n")
    ),
    '<table id="Gen_Id_000010" class="table table-hover tabla-SNC TableData">',
    "<thead>",
    '<tr class="menuContextual"><th class="text-left cabecera">Alumnado</th></tr>',
    "</thead>",
    "<tbody>",
    filas.join("\n"),
    "</tbody>",
    "</table>",
    parametrosDeFila.join("\n"),
    "</form>",
  ].join("\n");

  return pagina("Alumnado sintético", cuerpo);
}

// Las cuatro preguntas de la pestaña médica, en el orden de S3. Es el respaldo
// cuando la página no trae el texto de la pregunta junto a sus radios (L16).
const ETIQUETAS_MEDICAS = [
  "Padece alguna enfermedad",
  "Sigue algún tratamiento periódico",
  "Presenta alergia a medicamentos",
  "Presenta intolerancias alimenticias",
];

// Una fila de la pestaña médica: la pregunta, los dos radios de la respuesta
// (Sí / No) y el texto libre. `sinEtiquetas` deja la fila sin la pregunta, para
// probar el respaldo por orden de S3.
function filaMedica(numero, respuesta, opciones) {
  const celdas = [];
  if (!opciones.sinEtiquetas) {
    celdas.push(
      '<td class="text-left"><div class="d-block"><span class="texto-SNC">' +
        escapar(respuesta.etiqueta || "") +
        "</span></div></td>"
    );
  }
  if (!opciones.sinRadios) {
    const radio = (valor) =>
      '<input type="radio" name="L_RESPUESTA_' +
      numero +
      '" id="L_RESPUESTA_' +
      numero +
      "_" +
      valor +
      '" value="' +
      valor +
      '"' +
      (respuesta.si === (valor === "S") ? " checked" : "") +
      ">";
    celdas.push('<td class="text-left">' + radio("S") + radio("N") + "</td>");
  }
  if (!opciones.sinTexto) {
    celdas.push(
      '<td class="text-left"><textarea name="T_RESPUESTA_' +
        numero +
        '" id="T_RESPUESTA_' +
        numero +
        '" rows="2">' +
        escapar(respuesta.texto || "") +
        "</textarea></td>"
    );
  }
  return '<tr class="menuContextual">' + celdas.join("") + "</tr>";
}

// Pantalla «DatPersAlum»: todos los campos de la ficha y la pestaña médica, y
// la foto que escribe el servidor (L16, L21), siempre con datos inventados.
//
// Opciones:
//   `faltan`       nombres de campo que no se pintan.
//   `foto`         valor de `src`; con `null` la imagen no aparece.
//   `hayFoto`      valor del campo oculto `HAY_FOTO` («S» por defecto).
//   `valores`      valor de cada campo de texto, por nombre.
//   `emancipado`   marca la casilla `L_EMANCIPADO`.
//   `municipios` / `localidades`  opciones del desplegable: [{ valor, texto }].
//   `municipio` / `localidad`     valor de la opción marcada.
//   `paises` / `pais`             opciones y valor marcado de `PAIS_ALUM` (L56).
//   `paisesNacimiento` / `paisNacimiento`  lo mismo para `PAIS_ALUM_NAC`.
//   `respuestas`   una por pregunta médica: [{ etiqueta, si, texto }].
//   `sinEtiquetas` la pregunta médica no se pinta (respaldo de S3).
function fichaDeAlumno(opciones = {}) {
  const faltan = opciones.faltan || [];
  const valores = opciones.valores || {};
  const valor = (nombre) => (valores[nombre] === undefined ? "" : valores[nombre]);
  const foto = opciones.foto === undefined ? "../fotos/2024/900123/foto.jpg" : opciones.foto;
  const hayFoto = opciones.hayFoto === undefined ? "S" : opciones.hayFoto;
  const partes = [];
  const anadir = (nombre, html) => {
    if (!faltan.includes(nombre)) partes.push(html);
  };

  anadir("NOMBRE_ALUM", campoTexto("NOMBRE_ALUM", "text", valor("NOMBRE_ALUM")));
  anadir("APELLIDO1_ALUM", campoTexto("APELLIDO1_ALUM", "text", valor("APELLIDO1_ALUM")));
  anadir("APELLIDO2_ALUM", campoTexto("APELLIDO2_ALUM", "text", valor("APELLIDO2_ALUM")));
  anadir("FECHA_NACIMIENTO", campoTexto("FECHA_NACIMIENTO", "text", valor("FECHA_NACIMIENTO")));
  anadir("EDAD", campoTexto("EDAD", "text", valor("EDAD")));
  anadir("L_EMANCIPADO", campoTexto("L_EMANCIPADO", "checkbox", "S", opciones.emancipado ? "checked" : ""));
  anadir("MUNICIPIO_ALUM", select("MUNICIPIO_ALUM", opcionesDeSelect(opciones.municipios, opciones.municipio)));
  anadir("LOCALIDAD_ALUM", select("LOCALIDAD_ALUM", opcionesDeSelect(opciones.localidades, opciones.localidad)));
  anadir("PAIS_ALUM", select("PAIS_ALUM", opcionesDeSelect(opciones.paises || PAISES, opciones.pais)));
  anadir(
    "PAIS_ALUM_NAC",
    select("PAIS_ALUM_NAC", opcionesDeSelect(opciones.paisesNacimiento || PAISES, opciones.paisNacimiento))
  );

  // Pestaña médica: una fila por pregunta con sus radios y su texto libre.
  const respuestas = opciones.respuestas || ETIQUETAS_MEDICAS.map((etiqueta) => ({ etiqueta, si: false, texto: "" }));
  const filasMedicas = respuestas.map((respuesta, indice) =>
    filaMedica(indice + 1, respuesta, {
      sinEtiquetas: opciones.sinEtiquetas === true,
      sinRadios: faltan.includes("L_RESPUESTA_" + (indice + 1)),
      sinTexto: faltan.includes("T_RESPUESTA_" + (indice + 1)),
    })
  );
  if (filasMedicas.length > 0) {
    partes.push('<table class="table tabla-SNC">\n<tbody>\n' + filasMedicas.join("\n") + "\n</tbody>\n</table>");
  }

  anadir("B_FOTO", foto === null ? "" : '<img id="B_FOTO" class="foto-ficha" src="' + escapar(foto) + '" alt="">');
  anadir("HAY_FOTO", oculto("HAY_FOTO", hayFoto));

  return pagina(
    "Ficha sintética",
    ['<form method="POST" action="#">', partes.filter(Boolean).join("\n"), "</form>"].join("\n")
  );
}

// Las cinco filas del expediente que describe L34, de la más antigua a la más
// nueva: la última es la enseñanza que se cursa (sin nota media todavía) y la
// anterior, ya terminada, es la que sale como «Titula». Años y estados
// inventados.
const CURSOS_EXPEDIENTE = [
  { anno: "2016", tipo: "1", estado: "No titula" },
  { anno: "2017", tipo: "2", estado: "Titula" },
  { anno: "2019", tipo: "3", estado: "No titula" },
  { anno: "2022", tipo: "4", estado: "Titula" },
  { anno: "2024", tipo: "5", estado: "*" },
];

// Cabeceras de la tabla del expediente, tal y como las pinta Séneca (L47): la
// primera columna es la casilla de selección de la fila y NO es un dato del
// expediente; después van Centro, Estudios y Estado.
const CABECERAS_EXPEDIENTE = ["Seleccionar", "Centro", "Estudios", "Estado"];

// Pantalla «RegExpEleTipExp»: una tabla de datos con cabecera + una fila de
// datos por enseñanza, y los `OpEmergenteN` FUERA de la tabla, numerados por
// orden de fila (L34), cada uno con su `C_ANNO`. También el `X_ALUMNO` oculto
// de la pantalla (L23).
//
// Opciones: `cursos` (`[{ anno, tipo, estado, estudios, centro, pruAcc }]`),
// `alumno`, `pruAcc` (números de fila, desde 1, que llevan `PRUACC=1`; L23:
// ese expediente se detalla con `RegDetExpElePruAcc`) y `cabeceras` (para
// probar una tabla a la que le falta una columna).
function expedienteDeAlumno(opciones = {}) {
  const cursos = opciones.cursos === undefined ? CURSOS_EXPEDIENTE : opciones.cursos;
  const alumno = opciones.alumno || "420001";
  const cabeceras = opciones.cabeceras || CABECERAS_EXPEDIENTE;

  const filas = cursos.map((curso, i) => {
    const numero = i + 1;
    const centro = curso.centro || "Centro inventado " + numero;
    const estudios = curso.estudios || "Estudios inventados " + numero;
    return [
      '<tr class="menuContextual">',
      '<td class="text-center cuerpo0"><input type="checkbox" name="C_SELECCION_' +
        numero +
        '" id="C_SELECCION_' +
        numero +
        '" value="S"></td>',
      '<td class="text-left cuerpo1"><span class="texto-SNC">' + escapar(centro) + "</span></td>",
      '<td class="text-left cuerpo2"><span class="texto-SNC">' + escapar(estudios) + "</span></td>",
      '<td class="text-left cuerpo3"><span class="texto-SNC">' + escapar(curso.estado || "Titula") + "</span></td>",
      "</tr>",
    ].join("\n");
  });

  // Como en la pantalla real, los parámetros de cada fila van en un campo
  // oculto fuera de la tabla: `OpEmergenteN` para la fila N. `PRUACC=1` marca
  // los expedientes de pruebas de acceso (L23).
  const filasPruAcc = opciones.pruAcc || [];
  const parametrosDeFila = cursos.map((curso, i) => {
    const numero = i + 1;
    const pruAcc = curso.pruAcc === true || filasPruAcc.includes(numero) ? "1" : "0";
    return oculto(
      "OpEmergente" + numero,
      [
        "X_TIPOEXP=" + curso.tipo,
        "PRUACC=" + pruAcc,
        "C_ANNO=" + curso.anno,
        "HEREDAR_ACC=S",
        "NUM_FILA=" + numero,
      ].join("&")
    );
  });

  const cuerpo = [
    '<form method="POST" action="#">',
    oculto("X_ALUMNO", alumno),
    '<table id="Gen_Id_000020" class="table tabla-SNC TableData">',
    "<thead>",
    '<tr class="menuContextual">' +
      cabeceras.map((cabecera) => '<th class="text-left cabecera">' + cabecera + "</th>").join("") +
      "</tr>",
    "</thead>",
    "<tbody>",
    filas.join("\n"),
    "</tbody>",
    "</table>",
    parametrosDeFila.join("\n"),
    "</form>",
  ].join("\n");

  return pagina("Expediente sintético", cuerpo);
}

// Pantalla «RegNotaMediaExpAlu»: la tabla de «Notas medias» (L26), con una fila
// por media («con religión», «sin religión»…). Por defecto los valores van
// vacíos, como los deja el diagnóstico en vivo, que no lee ninguno.
//
// Opciones: `cabeceras`, `filas` (número de filas vacías) y `datos` (filas con
// contenido: [{ etiqueta, calculado, final }], todas inventadas).
function notasMediasDeAlumno(opciones = {}) {
  const cabeceras = opciones.cabeceras || CABECERAS_NOTAS;
  const cuerpoFilas = [];

  if (Array.isArray(opciones.datos)) {
    opciones.datos.forEach((fila, i) => {
      const valores = [fila.etiqueta, fila.calculado, fila.final].map((valor) =>
        '<td class="text-left"><div class="d-block"><span class="texto-SNC">' +
        escapar(valor === undefined ? "" : valor) +
        "</span></div></td>"
      );
      cuerpoFilas.push('<tr class="cuerpo' + ((i % 2) + 1) + '">' + valores.join("") + "</tr>");
    });
  } else {
    const filas = opciones.filas === undefined ? 1 : opciones.filas;
    for (let i = 0; i < filas; i += 1) {
      cuerpoFilas.push(
        '<tr class="cuerpo' + ((i % 2) + 1) + '">' + cabeceras.map(() => '<td class="text-left"></td>').join("") + "</tr>"
      );
    }
  }

  const cuerpo = [
    oculto("T_ALUMNO", "420001"),
    oculto("D_TIPOEXP", "Enseñanza inventada"),
    '<table id="Gen_Id_000030" class="table tabla-SNC TableData">',
    "<thead>",
    '<tr class="menuContextual">' +
      cabeceras.map((cabecera) => '<th class="text-left cabecera">' + cabecera + "</th>").join("") +
      "</tr>",
    "</thead>",
    "<tbody>",
    cuerpoFilas.join("\n"),
    "</tbody>",
    "</table>",
  ].join("\n");

  return pagina("Notas medias sintéticas", cuerpo);
}

// --- T4: el detalle del expediente (`RegDetExpEle`, L30) ---
//
// La tabla real trae diez columnas: «Tipo de expediente | Curso | Año académico
// | Estado de matrícula | Centro» agrupadas con `rowspan` para toda la
// matrícula y, después, una fila por materia («Grupo de materias | Materias |
// Convocatoria | ACS | Calificaciones»). Los cursos van en orden ascendente de
// año, la enseñanza que se cursa sale sin calificar, un mismo curso puede
// traer dos matrículas del mismo año (una de ellas sin notas) y una materia
// puede llevar varias convocatorias. Todo inventado.

const CABECERAS_DETALLE = [
  "Tipo de expediente",
  "Curso",
  "Año académico",
  "Estado de matrícula",
  "Centro",
  "Grupo de materias",
  "Materias",
  "Convocatoria",
  "ACS",
  "Calificaciones",
];

// Estados de matrícula de cada año académico (L49, L50): «Repite» no supera el
// curso, «Promociona» sí y «Obtiene Título» cierra la enseñanza. El año que se
// cursa llega con el estado vacío y sin calificar (L30).
const ESTADOS_MATRICULA = {
  repite: "Repite",
  promociona: "Promociona",
  titulo: "Obtiene Título",
  enCurso: "",
};

// Un año de FP «Promociona» solo trae reevaluadas las materias suspensas: las
// demás llegan con la calificación vacía y conservan la del año anterior
// (L49, L50). Un año de ESO o Bachillerato se repite entero.
const CURSOS_DETALLE = [
  {
    tipo: "1",
    curso: "1ESO",
    anno: "2022",
    estado: ESTADOS_MATRICULA.promociona,
    centro: "Centro Inventado Uno",
    materias: [
      { grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "7" },
      { grupo: "Grupo A", materia: "Lengua", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "8" },
      { grupo: "Grupo A", materia: "Historia", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "4" },
      { grupo: "Grupo A", materia: "Historia", convocatoria: "2ª Ordinaria", acs: "N", calificacion: "6" },
    ],
  },
  {
    tipo: "2",
    curso: "2ESO",
    anno: "2023",
    estado: ESTADOS_MATRICULA.promociona,
    centro: "Centro Inventado Uno",
    materias: [
      { grupo: "Grupo B", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "Exento" },
      { grupo: "Grupo B", materia: "Lengua", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "5" },
    ],
  },
  {
    // Segunda matrícula del mismo curso y año, sin calificar y sin estado: no
    // es un curso superado (L30).
    tipo: "3",
    curso: "2ESO",
    anno: "2023",
    estado: ESTADOS_MATRICULA.enCurso,
    centro: "Centro Inventado Uno",
    materias: [{ grupo: "Grupo C", materia: "Lengua", convocatoria: "", acs: "N", calificacion: "" }],
  },
  {
    // La enseñanza que se cursa: sin calificar.
    tipo: "4",
    curso: "3ESO",
    anno: "2024",
    estado: ESTADOS_MATRICULA.enCurso,
    centro: "Centro Inventado Uno",
    materias: [
      { grupo: "Grupo D", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "" },
      { grupo: "Grupo D", materia: "Lengua", convocatoria: "", acs: "N", calificacion: "" },
    ],
  },
];

// El caso de FP de L50, con datos inventados: un curso «Repite» con las ocho
// materias calificadas (algunas suspensas) y el año siguiente «Promociona» con
// esas ocho más una nueva, de las que solo dos están reevaluadas, seis llegan
// vacías (conservan la nota anterior) y una es no numérica. Después, el curso
// que se está cursando, sin estado y sin notas.
const CURSOS_DETALLE_FP = [
  {
    tipo: "1",
    curso: "1.º GM - Informática",
    anno: "2022",
    estado: ESTADOS_MATRICULA.repite,
    centro: "Centro Inventado FP",
    materias: [
      { grupo: "Grupo A", materia: "Sistemas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "4" },
      { grupo: "Grupo A", materia: "Redes", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "5" },
      { grupo: "Grupo A", materia: "Bases de datos", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "6" },
      { grupo: "Grupo A", materia: "Programación", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "7" },
      { grupo: "Grupo A", materia: "Entornos de desarrollo", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "8" },
      { grupo: "Grupo A", materia: "Formación y orientación laboral", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "9" },
      { grupo: "Grupo A", materia: "Hardware", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "3" },
      { grupo: "Grupo A", materia: "Ofimática", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "6" },
    ],
  },
  {
    tipo: "2",
    curso: "1.º GM - Informática",
    anno: "2023",
    estado: ESTADOS_MATRICULA.promociona,
    centro: "Centro Inventado FP",
    materias: [
      { grupo: "Grupo A", materia: "Sistemas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "10" },
      { grupo: "Grupo A", materia: "Redes", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "7" },
      { grupo: "Grupo A", materia: "Bases de datos", convocatoria: "", acs: "N", calificacion: "" },
      { grupo: "Grupo A", materia: "Programación", convocatoria: "", acs: "N", calificacion: "" },
      { grupo: "Grupo A", materia: "Entornos de desarrollo", convocatoria: "", acs: "N", calificacion: "" },
      { grupo: "Grupo A", materia: "Formación y orientación laboral", convocatoria: "", acs: "N", calificacion: "" },
      { grupo: "Grupo A", materia: "Hardware", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "Convalidada" },
      { grupo: "Grupo A", materia: "Ofimática", convocatoria: "", acs: "N", calificacion: "" },
      { grupo: "Grupo A", materia: "Módulo nuevo", convocatoria: "", acs: "N", calificacion: "" },
    ],
  },
  {
    tipo: "3",
    curso: "2.º GM - Informática",
    anno: "2024",
    estado: ESTADOS_MATRICULA.enCurso,
    centro: "Centro Inventado FP",
    materias: [{ grupo: "Grupo B", materia: "Proyecto", convocatoria: "", acs: "N", calificacion: "" }],
  },
];

function celdaDetalle(texto, extra) {
  return (
    '<td class="text-left"' +
    (extra ? " " + extra : "") +
    '><div class="d-block"><span class="texto-SNC">' +
    escapar(texto === undefined || texto === null ? "" : texto) +
    "</span></div></td>"
  );
}

// Pantalla «RegDetExpEle»: una `table.TableData` con las diez cabeceras y una
// fila por materia; las cinco primeras columnas de cada matrícula llevan
// `rowspan`. Cada matrícula trae su «Estado de matrícula» (`estado`: «Repite»,
// «Promociona», «Obtiene Título» o vacío; ver ESTADOS_MATRICULA) y sus materias
// pueden llegar sin calificar (`calificacion: ""`, como el año «Promociona» de
// FP de L50 y el curso que se cursa).
// Opciones: `cursos` ([{ tipo, curso, anno, estado, centro, materias: [{
// grupo, materia, convocatoria, acs, calificacion }] }]).
function detalleDeExpediente(opciones = {}) {
  const cursos = opciones.cursos === undefined ? CURSOS_DETALLE : opciones.cursos;
  const filas = [];

  for (const curso of cursos) {
    const materias = curso.materias || [];
    const agrupadas = [curso.tipo, curso.curso, curso.anno, curso.estado, curso.centro];
    materias.forEach((materia, indice) => {
      const celdas = [];
      if (indice === 0) {
        for (const valor of agrupadas) {
          celdas.push(celdaDetalle(valor, 'rowspan="' + materias.length + '"'));
        }
      }
      celdas.push(
        celdaDetalle(materia.grupo),
        celdaDetalle(materia.materia),
        celdaDetalle(materia.convocatoria),
        celdaDetalle(materia.acs),
        celdaDetalle(materia.calificacion)
      );
      filas.push('<tr class="menuContextual">' + celdas.join("") + "</tr>");
    });
  }

  const cuerpo = [
    '<table id="Gen_Id_000040" class="table tabla-SNC TableData">',
    "<thead>",
    '<tr class="menuContextual">' +
      CABECERAS_DETALLE.map((cabecera) => '<th class="text-left cabecera">' + cabecera + "</th>").join("") +
      "</tr>",
    "</thead>",
    "<tbody>",
    filas.join("\n"),
    "</tbody>",
    "</table>",
  ].join("\n");

  return pagina("Detalle del expediente sintético", cuerpo);
}

module.exports = {
  CABECERAS,
  CABECERAS_DETALLE,
  CABECERAS_EXPEDIENTE,
  CABECERAS_NOTAS,
  CAMPOS_FICHA,
  CURSOS,
  CURSOS_DETALLE,
  CURSOS_DETALLE_FP,
  CURSOS_EXPEDIENTE,
  ESTADOS_MATRICULA,
  ETIQUETAS_MEDICAS,
  GRUPOS,
  OFERTAS,
  PAISES,
  alumnadoDe,
  detalleDeExpediente,
  escapar,
  expedienteDeAlumno,
  fichaDeAlumno,
  grupoDeAlumnos,
  grupoDeAlumnosBytes,
  listaDeAlumnos,
  notasMediasDeAlumno,
  opcionesDeOferta,
};
