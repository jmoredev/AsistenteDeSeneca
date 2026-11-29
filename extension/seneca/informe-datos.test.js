"use strict";

// Adaptadores del «Informe inicial» (T4, S3 y S6 de
// odd/tasks/informe-inicial.md; RF-17 y RP-04 de REQUISITOS.md). Son funciones
// puras —HTML de una pantalla de Séneca -> datos del informe— que devuelven
// todo EN MEMORIA a quien las llama: no guardan, no registran y no piden nada.
// Se prueban con las pantallas sintéticas del generador
// (`tests/sintetico/pantallas-seneca.js`: datos inventados, S8) y un test por
// regla de la tarea.
// Ejecutar: npm test   (o: node --test extension/seneca/informe-datos.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const informe = require("./informe-datos.js");
const sintetico = require("../../tests/sintetico/pantallas-seneca.js");

// RF-17: el hueco se señala, no se rellena.
const SIN_DATO = "—";

// Una ficha inventada con todos los campos llenos: sirve para comprobar que el
// adaptador devuelve cada dato en su sitio y solo los que están.
const FICHA = {
  valores: {
    NOMBRE_ALUM: "Nombre & Apellido",
    APELLIDO1_ALUM: "O'Connor",
    APELLIDO2_ALUM: "De la Prueba",
    FECHA_NACIMIENTO: "01/02/2010",
    EDAD: "15",
  },
  emancipado: true,
  municipios: [
    { valor: "01", texto: "Municipio Inventado" },
    { valor: "02", texto: "Otro Municipio" },
  ],
  municipio: "01",
  localidades: [{ valor: "0101", texto: "Ca&#241;ada &amp; Vera" }],
  localidad: "0101",
  paises: [
    { valor: "P01", texto: "País Inventado Uno" },
    { valor: "P02", texto: "País Inventado Dos" },
  ],
  pais: "P02",
  paisesNacimiento: [{ valor: "P03", texto: "País de Nacimiento Inventado" }],
  paisNacimiento: "P03",
  respuestas: [
    { etiqueta: "Padece alguna enfermedad", si: true, texto: "Texto médico inventado" },
    { etiqueta: "Sigue algún tratamiento periódico", si: false, texto: "" },
    { etiqueta: "Presenta alergia a medicamentos", si: true, texto: "" },
    { etiqueta: "Presenta intolerancias alimenticias", si: false, texto: "" },
  ],
};

// Las dos filas de «Notas medias» de L37: con religión y sin religión, con el
// valor calculado por el Sistema y el final vacío. Inventadas.
const NOTAS = [
  { etiqueta: "Nota media con religión", calculado: "6.10", final: "" },
  { etiqueta: "Nota media sin religión", calculado: "7.45", final: "" },
];

// Los estados de matrícula de cada año académico (L49, L50): «Repite» no
// supera el curso, «Promociona» sí y «Obtiene Título» cierra la enseñanza.
const ESTADOS = sintetico.ESTADOS_MATRICULA;

// El alumnado que repite el curso que está cursando: un año anterior del mismo
// curso con «Repite» (L49).
const CURSOS_REPETIDOR = [
  {
    tipo: "1",
    curso: "4ESO",
    anno: "2023",
    estado: ESTADOS.repite,
    centro: "Centro Inventado Uno",
    materias: [
      { grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "3" },
      { grupo: "Grupo A", materia: "Lengua", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "4" },
    ],
  },
  {
    tipo: "2",
    curso: "4ESO",
    anno: "2024",
    estado: ESTADOS.enCurso,
    centro: "Centro Inventado Uno",
    materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "" }],
  },
];

// Ningún curso superado todavía (el primero de la enseñanza): la media sale de
// Séneca, de la enseñanza anterior (L25, L27, L37).
const CURSOS_SIN_SUPERAR = [
  {
    tipo: "1",
    curso: "1ESO",
    anno: "2024",
    estado: ESTADOS.enCurso,
    centro: "Centro Inventado Uno",
    materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "" }],
  },
];

// --- Regla: la ficha se convierte en los datos del informe ---

test("la ficha da nombre completo, edad, residencia, nacionalidad, emancipación y foto, con las entidades descodificadas (S3, L16, L21, L56)", () => {
  assert.deepEqual(informe.datosDeFicha(sintetico.fichaDeAlumno(FICHA)), {
    nombre: "Nombre & Apellido",
    apellido1: "O'Connor",
    apellido2: "De la Prueba",
    nombreCompleto: "Nombre & Apellido O'Connor De la Prueba",
    fechaNacimiento: "01/02/2010",
    edad: "15",
    emancipado: true,
    municipio: "Municipio Inventado",
    localidad: "Cañada & Vera",
    nacionalidad: "País Inventado Dos",
    medicos: [
      { etiqueta: "Padece alguna enfermedad", texto: "Texto médico inventado" },
      { etiqueta: "Presenta alergia a medicamentos", texto: "" },
    ],
    foto: { hay: true, src: "../fotos/2024/900123/foto.jpg" },
  });

  // Lo que la ficha no trae queda vacío (la plantilla pondrá «—»), nunca
  // inventado ni con la casilla marcada por defecto.
  assert.deepEqual(informe.datosDeFicha(sintetico.fichaDeAlumno({ foto: null, hayFoto: "N" })), {
    nombre: "",
    apellido1: "",
    apellido2: "",
    nombreCompleto: "",
    fechaNacimiento: "",
    edad: "",
    emancipado: false,
    municipio: "",
    localidad: "",
    nacionalidad: "",
    medicos: [],
    foto: { hay: false, src: "" },
  });

  // Sin respuesta afirmativa no hay datos médicos que llevar al informe.
  assert.deepEqual(informe.datosDeFicha(sintetico.fichaDeAlumno()).medicos, []);
});

// --- Regla: la nacionalidad es el texto de la opción elegida de `PAIS_ALUM` (L56) ---

test("la nacionalidad es el texto elegido en PAIS_ALUM; el país de nacimiento no se lee y sin elegir queda vacía (L56, RF-17)", () => {
  // El TEXTO de la opción marcada, ya desescapado, no su `value`.
  const conNacionalidad = informe.datosDeFicha(
    sintetico.fichaDeAlumno({
      paises: [
        { valor: "", texto: "Selecciona un país" },
        { valor: "P01", texto: "Ca&#241;ada &amp; País" },
      ],
      pais: "P01",
      paisesNacimiento: [{ valor: "P09", texto: "País de Nacimiento Inventado" }],
      paisNacimiento: "P09",
    })
  );
  assert.equal(conNacionalidad.nacionalidad, "Cañada & País");

  // Sin ninguna opción marcada no se supone la primera: no hay dato.
  const sinMarcar = informe.datosDeFicha(sintetico.fichaDeAlumno({ paises: sintetico.PAISES }));
  assert.equal(sinMarcar.nacionalidad, "");

  // El hueco («Selecciona un país», con `value` vacío) tampoco es un dato,
  // aunque esté marcado.
  const conHueco = informe.datosDeFicha(
    sintetico.fichaDeAlumno({
      paises: [
        { valor: "", texto: "Selecciona un país" },
        { valor: "P01", texto: "País Inventado Uno" },
      ],
      pais: "",
    })
  );
  assert.equal(conHueco.nacionalidad, "");

  // `PAIS_ALUM_NAC` es el país de nacimiento, no la nacionalidad: aunque esté
  // marcado y la nacionalidad no esté, no se lee (L56).
  const soloNacimiento = informe.datosDeFicha(
    sintetico.fichaDeAlumno({
      faltan: ["PAIS_ALUM"],
      paisesNacimiento: [{ valor: "P09", texto: "País de Nacimiento Inventado" }],
      paisNacimiento: "P09",
    })
  );
  assert.equal(soloNacimiento.nacionalidad, "");
  assert.equal(
    JSON.stringify(soloNacimiento).includes("País de Nacimiento Inventado"),
    false,
    "el país de nacimiento no entra en los datos del informe"
  );

  // Sin el desplegable en la página tampoco hay dato.
  assert.equal(informe.datosDeFicha(sintetico.fichaDeAlumno({ faltan: ["PAIS_ALUM"] })).nacionalidad, "");
});

// --- Regla: la dirección de la foto llega utilizable (L47) ---

test("la dirección de la foto se descodifica entera antes de resolverla contra la ficha (L47, L21)", () => {
  // El `src` real es relativo y lleva consulta; Séneca la escribe con entidades
  // (`&amp;` y también `&#38;`). Si se queda una entidad, la consulta se rompe
  // —`#` abre la parte de fragmento de la dirección— y la foto no llega.
  const html = [
    '<img id="B_FOTO" class="foto-ficha" src="../fotos/2024/900123/foto.jsp?x=1&amp;y=2&#38;z=3" alt="">',
    '<input type="hidden" name="HAY_FOTO" value="S">',
  ].join("\n");

  const { foto } = informe.datosDeFicha(html);
  assert.equal(foto.hay, true);
  assert.equal(foto.src, "../fotos/2024/900123/foto.jsp?x=1&y=2&z=3");
  assert.equal(/&amp;|&#38;/.test(foto.src), false);
});

// --- Regla: los datos médicos van con su pregunta y solo si la respuesta es «Sí» ---

test("los datos médicos llevan la pregunta de la página como etiqueta y el respaldo de S3 si no está (S3, L16)", () => {
  const propia = informe.datosDeFicha(
    sintetico.fichaDeAlumno({
      respuestas: [
        { etiqueta: "¿Tiene alguna enfermedad?", si: true, texto: "asma inventada" },
        { etiqueta: "¿Sigue un tratamiento?", si: false, texto: "" },
        { etiqueta: "¿Es alérgico a algún medicamento?", si: false, texto: "" },
        { etiqueta: "¿Tiene intolerancias?", si: false, texto: "" },
      ],
    })
  );
  assert.deepEqual(propia.medicos, [{ etiqueta: "¿Tiene alguna enfermedad?", texto: "asma inventada" }]);

  // Sin el texto de la pregunta en la página, la etiqueta sale del orden de S3.
  const sinPreguntas = informe.datosDeFicha(
    sintetico.fichaDeAlumno({
      sinEtiquetas: true,
      respuestas: [
        { etiqueta: "", si: true, texto: "texto inventado" },
        { etiqueta: "", si: false, texto: "" },
        { etiqueta: "", si: false, texto: "" },
        { etiqueta: "", si: false, texto: "" },
      ],
    })
  );
  assert.deepEqual(sinPreguntas.medicos, [{ etiqueta: sintetico.ETIQUETAS_MEDICAS[0], texto: "texto inventado" }]);
});

// --- Regla: las filas del expediente para el informe ---

test("las filas del expediente del informe traen Centro, Estudios y Estado y van con su OpEmergente (L23, L34, L47)", () => {
  const filas = informe.filasDeExpedienteInforme(sintetico.expedienteDeAlumno());

  assert.equal(filas.length, 5);
  assert.deepEqual(filas.map((fila) => fila.cAnno), ["2016", "2017", "2019", "2022", "2024"]);
  assert.deepEqual(
    filas.map((fila) => fila.emergente.nombre),
    ["OpEmergente1", "OpEmergente2", "OpEmergente3", "OpEmergente4", "OpEmergente5"]
  );
  assert.deepEqual(filas[0].emergente.valor.includes("C_ANNO=2016"), true);

  // La cabecera de la tabla no es una fila: los datos empiezan en la primera
  // enseñanza y la última es la que se cursa (L34).
  assert.deepEqual(
    filas.map((fila) => ({
      centro: fila.centro,
      estudios: fila.estudios,
      estado: fila.estado,
    })),
    [
      { centro: "Centro inventado 1", estudios: "Estudios inventados 1", estado: "No titula" },
      { centro: "Centro inventado 2", estudios: "Estudios inventados 2", estado: "Titula" },
      { centro: "Centro inventado 3", estudios: "Estudios inventados 3", estado: "No titula" },
      { centro: "Centro inventado 4", estudios: "Estudios inventados 4", estado: "Titula" },
      { centro: "Centro inventado 5", estudios: "Estudios inventados 5", estado: "*" },
    ]
  );

  // Sin ninguna fila de datos no se devuelve nada inventado.
  assert.deepEqual(informe.filasDeExpedienteInforme(sintetico.expedienteDeAlumno({ cursos: [] })), []);
});

// --- Regla: las columnas del expediente se leen por su CABECERA (L47) ---

test("las columnas del expediente se mapean por el texto de su cabecera, no por su posición (L47)", () => {
  // La tabla real lleva delante la columna de la casilla («Seleccionar»): leer
  // por posición 0/1/2 devolvía Centro en «Estudios» y Estudios en «Estado».
  assert.deepEqual(sintetico.CABECERAS_EXPEDIENTE, ["Seleccionar", "Centro", "Estudios", "Estado"]);

  const filas = informe.filasDeExpedienteInforme(sintetico.expedienteDeAlumno());
  assert.deepEqual(
    filas.map((fila) => [fila.centro, fila.estudios, fila.estado]),
    [
      ["Centro inventado 1", "Estudios inventados 1", "No titula"],
      ["Centro inventado 2", "Estudios inventados 2", "Titula"],
      ["Centro inventado 3", "Estudios inventados 3", "No titula"],
      ["Centro inventado 4", "Estudios inventados 4", "Titula"],
      ["Centro inventado 5", "Estudios inventados 5", "*"],
    ]
  );

  // El texto de la cabecera se reconoce sin importar mayúsculas ni espacios de más.
  const otraCaja = sintetico.expedienteDeAlumno({ cabeceras: ["SELECCIONAR", " CENTRO ", "Estudios", "estado"] });
  const unaFila = informe.filasDeExpedienteInforme(otraCaja)[0];
  assert.deepEqual([unaFila.centro, unaFila.estudios, unaFila.estado], [
    "Centro inventado 1",
    "Estudios inventados 1",
    "No titula",
  ]);

  // Si falta una cabecera, ese campo se señala con «—»; no se toma la de al lado.
  const sinEstado = informe.filasDeExpedienteInforme(sintetico.expedienteDeAlumno({ cabeceras: ["Seleccionar", "Centro", "Estudios"] }));
  assert.deepEqual([sinEstado[0].centro, sinEstado[0].estudios, sinEstado[0].estado], [
    "Centro inventado 1",
    "Estudios inventados 1",
    SIN_DATO,
  ]);
});

// --- Regla: los cursos del detalle del expediente ---

test("el detalle del expediente expande los rowspan y deja un curso por curso+año, con su estado de matrícula, en orden ascendente (L30, L49)", () => {
  const cursos = informe.cursosDelDetalle(sintetico.detalleDeExpediente());

  assert.deepEqual(cursos, [
    {
      tipo: "1",
      curso: "1ESO",
      anno: "2022",
      estado: ESTADOS.promociona,
      materias: [
        { materia: "Matemáticas", convocatoria: "1ª Ordinaria", calificacion: "7" },
        { materia: "Lengua", convocatoria: "1ª Ordinaria", calificacion: "8" },
        { materia: "Historia", convocatoria: "1ª Ordinaria", calificacion: "4" },
        { materia: "Historia", convocatoria: "2ª Ordinaria", calificacion: "6" },
      ],
    },
    {
      tipo: "2",
      curso: "2ESO",
      anno: "2023",
      estado: ESTADOS.promociona,
      materias: [
        { materia: "Matemáticas", convocatoria: "1ª Ordinaria", calificacion: "Exento" },
        { materia: "Lengua", convocatoria: "1ª Ordinaria", calificacion: "5" },
        { materia: "Lengua", convocatoria: "", calificacion: "" },
      ],
    },
    {
      tipo: "4",
      curso: "3ESO",
      anno: "2024",
      estado: ESTADOS.enCurso,
      materias: [
        { materia: "Matemáticas", convocatoria: "", calificacion: "" },
        { materia: "Lengua", convocatoria: "", calificacion: "" },
      ],
    },
  ]);

  // Los años suben aunque la tabla llegue desordenada.
  const alReves = informe.cursosDelDetalle(
    sintetico.detalleDeExpediente({ cursos: sintetico.CURSOS_DETALLE.slice().reverse() })
  );
  assert.deepEqual(alReves.map((curso) => curso.anno), ["2022", "2023", "2024"]);

  // Sin tabla de detalle no hay cursos.
  assert.deepEqual(informe.cursosDelDetalle(""), []);
});

// --- Regla: las columnas del detalle se leen por su CABECERA (L30, L47) ---

test("las columnas del detalle se mapean por el texto de su cabecera, no por su posición (L30, L47)", () => {
  // Una tabla con «Centro» delante y «Tipo de expediente» al final: leer por
  // posición daría el centro como tipo y el estado como centro.
  const html = [
    '<table id="Gen_Id_000099" class="table tabla-SNC TableData">',
    "<thead><tr class=\"menuContextual\">",
    [
      "Centro",
      "Tipo de expediente",
      "Curso",
      "Año académico",
      "Estado de matrícula",
      "Grupo de materias",
      "Materias",
      "Convocatoria",
      "ACS",
      "Calificaciones",
    ]
      .map((cabecera) => "<th>" + cabecera + "</th>")
      .join(""),
    "</tr></thead>",
    "<tbody><tr class=\"menuContextual\">",
    [
      "Centro Inventado",
      "9",
      "1ESO",
      "2022",
      "Promociona",
      "Grupo A",
      "Matemáticas",
      "1ª Ordinaria",
      "N",
      "7",
    ]
      .map((celda) => "<td>" + celda + "</td>")
      .join(""),
    "</tr></tbody></table>",
  ].join("");

  assert.deepEqual(informe.cursosConCentro(html), [
    {
      tipo: "9",
      curso: "1ESO",
      anno: "2022",
      estado: "Promociona",
      centro: "Centro Inventado",
      materias: [{ materia: "Matemáticas", convocatoria: "1ª Ordinaria", calificacion: "7" }],
    },
  ]);

  // El texto de la cabecera se reconoce sin mayúsculas ni tildes de más.
  const otraCaja = html
    .replace("Año académico", "AÑO ACADEMICO")
    .replace("Estado de matrícula", " estado de MATRICULA ");
  const [curso] = informe.cursosDelDetalle(otraCaja);
  assert.deepEqual([curso.curso, curso.anno, curso.estado], ["1ESO", "2022", "Promociona"]);

  // Sin cabeceras se sigue leyendo por las posiciones documentadas de L30, que
  // es como se leía antes: el mismo resultado.
  const detalle = sintetico.detalleDeExpediente();
  const sinCabeceras = detalle.replace(/<thead>[\s\S]*?<\/thead>/, "");
  assert.deepEqual(informe.cursosDelDetalle(sinCabeceras), informe.cursosDelDetalle(detalle));
  assert.deepEqual(informe.cursosConCentro(sinCabeceras), informe.cursosConCentro(detalle));
});

// --- Regla: la media de un curso ---

test("la media del curso cuenta la última convocatoria de cada materia y descarta las notas no numéricas (L20, L30, L49)", () => {
  const cursos = informe.cursosDelDetalle(sintetico.detalleDeExpediente());

  // Historia va dos veces (4 y 6): cuenta la última, 6. Media: (7 + 8 + 6) / 3.
  assert.equal(informe.mediaDeCurso(cursos[0]), 7);
  // «Exento» y la calificación vacía no cuentan: solo queda el 5 de Lengua.
  assert.equal(informe.mediaDeCurso(cursos[1]), 5);
  // La enseñanza que se cursa no tiene ninguna nota todavía.
  assert.equal(informe.mediaDeCurso(cursos[2]), null);

  assert.equal(informe.mediaDeCurso({ curso: "1ESO", anno: "2022", materias: [] }), null);
  assert.equal(informe.mediaDeCurso(null), null);
  assert.equal(
    informe.mediaDeCurso({
      materias: [
        { materia: "A", calificacion: "No presentado" },
        { materia: "B", calificacion: "Convalidada" },
        { materia: "C", calificacion: "" },
      ],
    }),
    null
  );
});

// --- Regla: qué curso está superado y cuál es el último curso realizado (L49) ---

test("un curso está superado con «Promociona» u «Obtiene Título», y el último curso realizado es el superado más reciente (L49)", () => {
  // El estado se reconoce sin mayúsculas, sin tildes y sin espacios de más.
  assert.equal(informe.clasificarEstado("Repite"), "repite");
  assert.equal(informe.clasificarEstado(" repite "), "repite");
  assert.equal(informe.clasificarEstado("PROMOCIONA"), "promociona");
  assert.equal(informe.clasificarEstado("Obtiene Título"), "titulo");
  assert.equal(informe.clasificarEstado("obtiene titulo"), "titulo");
  assert.equal(informe.clasificarEstado("Matriculado"), "otro");
  assert.equal(informe.clasificarEstado(""), "");
  assert.equal(informe.clasificarEstado(undefined), "");

  assert.equal(informe.esCursoSuperado({ estado: ESTADOS.repite }), false);
  assert.equal(informe.esCursoSuperado({ estado: ESTADOS.promociona }), true);
  assert.equal(informe.esCursoSuperado({ estado: ESTADOS.titulo }), true);
  assert.equal(informe.esCursoSuperado({ estado: ESTADOS.enCurso }), false);

  const cursos = informe.cursosConCentro(sintetico.detalleDeExpediente());
  const superado = informe.cursoSuperadoDe(cursos);
  assert.deepEqual([superado.curso, superado.anno, superado.centro], ["2ESO", "2023", "Centro Inventado Uno"]);

  // Sin ningún curso superado no se devuelve nada inventado.
  assert.equal(informe.cursoSuperadoDe([]), null);
  assert.equal(
    informe.cursoSuperadoDe([
      { curso: "1ESO", anno: "2024", estado: ESTADOS.repite, materias: [] },
      { curso: "1ESO", anno: "2025", estado: ESTADOS.enCurso, materias: [] },
    ]),
    null
  );
});

// --- Regla: la media del curso superado en ESO, Bachillerato y Primaria (L49) ---

test("en ESO, Bachillerato y Primaria la media es solo la del año que promociona: los años «Repite» no cuentan (L49)", () => {
  const detalle = sintetico.detalleDeExpediente({
    cursos: [
      {
        tipo: "1",
        curso: "4ESO",
        anno: "2022",
        estado: ESTADOS.repite,
        centro: "Centro Inventado Uno",
        materias: [
          { grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "2" },
          { grupo: "Grupo A", materia: "Lengua", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "3" },
          { grupo: "Grupo A", materia: "Optativa", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "10" },
        ],
      },
      {
        tipo: "2",
        curso: "4ESO",
        anno: "2023",
        estado: ESTADOS.titulo,
        centro: "Centro Inventado Uno",
        materias: [
          { grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "7" },
          { grupo: "Grupo A", materia: "Lengua", convocatoria: "2ª Ordinaria", acs: "N", calificacion: "8" },
        ],
      },
    ],
  });
  const cursos = informe.cursosDelDetalle(detalle);

  // (7 + 8) / 2: ni el 2, ni el 3, ni el 10 del año «Repite».
  assert.equal(informe.mediaDeCursoSuperado({ cursos, estudios: "4ESO" }), 7.5);
  assert.equal(informe.formatearNota(informe.mediaDeCursoSuperado({ cursos, estudios: "4ESO" })), "7,50");

  // Sin curso superado no hay media que calcular: null, nunca una estimación.
  assert.equal(
    informe.mediaDeCursoSuperado({
      cursos: informe.cursosDelDetalle(sintetico.detalleDeExpediente({ cursos: CURSOS_SIN_SUPERAR })),
      estudios: "1ESO",
    }),
    null
  );
  assert.equal(informe.mediaDeCursoSuperado({}), null);
});

// --- Regla: la media del curso superado en FP (L49, L50) ---

test("en FP la media del curso superado junta los años de ese curso y, por materia, cuenta la nota numérica más reciente (L49, L50)", () => {
  // El caso de L50: un año «Repite» con las ocho materias calificadas y el año
  // «Promociona» con esas ocho más una nueva, de las que solo dos están
  // reevaluadas, seis llegan vacías y una es no numérica. Datos inventados.
  const cursos = informe.cursosDelDetalle(sintetico.detalleDeExpediente({ cursos: sintetico.CURSOS_DETALLE_FP }));
  const estudios = "Ciclo Formativo de Grado Medio";

  // Sistemas 10 y Redes 7 del año «Promociona»; el resto conserva la nota del
  // año «Repite» (6, 7, 8, 9, 3 y 6); «Hardware» es no numérica y el módulo
  // nuevo llega vacío, así que ninguno de los dos cuenta.
  // (10 + 7 + 6 + 7 + 8 + 9 + 3 + 6) / 8 = 7.
  assert.equal(informe.mediaDeCursoSuperado({ cursos, estudios }), 7);
  assert.equal(informe.formatearNota(informe.mediaDeCursoSuperado({ cursos, estudios })), "7,00");

  // El mismo detalle leído como ESO: solo cuenta el año que promociona.
  assert.equal(informe.mediaDeCursoSuperado({ cursos, estudios: "ESO" }), 8.5);

  // Si el módulo nuevo tiene nota numérica, sí cuenta.
  const conNuevo = sintetico.CURSOS_DETALLE_FP.map((curso) =>
    curso.anno === "2023"
      ? {
          ...curso,
          materias: curso.materias.map((materia) =>
            materia.materia === "Módulo nuevo" ? { ...materia, calificacion: "5" } : materia
          ),
        }
      : curso
  );
  const cursosNuevo = informe.cursosDelDetalle(sintetico.detalleDeExpediente({ cursos: conNuevo }));
  // (10 + 7 + 6 + 7 + 8 + 9 + 3 + 6 + 5) / 9.
  assert.equal(informe.formatearNota(informe.mediaDeCursoSuperado({ cursos: cursosNuevo, estudios })), "6,78");
});

// --- Regla: cómo se reconoce la FP (L49) ---

test("la FP se reconoce por los textos de la enseñanza (ciclo, C.F., F.P., formación profesional, grado medio/superior, técnico) y no por ESO o Bachillerato (L49)", () => {
  const sonFP = [
    "Ciclo Formativo de Grado Medio",
    "Ciclos Formativos de Grado Superior",
    "C.F. Grado Medio",
    "C. F. de Grado Superior",
    "F.P. Básica",
    "F. P. de Grado Medio",
    "Formación Profesional Básica",
    "Grado Medio",
    "Grado Superior",
    "Técnico Superior en Desarrollo de Aplicaciones",
  ];
  for (const texto of sonFP) {
    assert.equal(informe.esFormacionProfesional([texto]), true, `«${texto}» tiene que reconocerse como FP`);
  }

  const noSonFP = ["ESO", "4ESO", "1ESO", "Bachillerato", "1BACH", "", "  ", "Tecnología", "Primaria"];
  for (const texto of noSonFP) {
    assert.equal(informe.esFormacionProfesional([texto]), false, `«${texto}» no es FP`);
  }

  // Se mira cualquiera de los textos de la enseñanza (estudios, curso, tipo).
  assert.equal(informe.esFormacionProfesional(["4ESO", "Ciclo Formativo de Grado Medio"]), true);
  assert.equal(informe.esFormacionProfesional("Ciclo Formativo de Grado Medio"), true);
  assert.equal(informe.esFormacionProfesional([]), false);
});

// --- Regla: quién es repetidor (L49) ---

test("el alumnado es repetidor cuando el curso que cursa ya aparece en un año anterior con «Repite» (L49)", () => {
  const cursos = informe.cursosDelDetalle(sintetico.detalleDeExpediente({ cursos: CURSOS_REPETIDOR }));
  assert.equal(informe.esRepetidor(cursos), true);

  const promociona = informe.cursosDelDetalle(
    sintetico.detalleDeExpediente({
      cursos: [
        { ...CURSOS_REPETIDOR[0], estado: ESTADOS.promociona },
        { ...CURSOS_REPETIDOR[1], curso: "1BACH" },
      ],
    })
  );
  // Otro curso y un año anterior que promociona: no es repetidor.
  assert.equal(informe.esRepetidor(promociona), false);
  assert.equal(informe.esRepetidor([]), false);

  // Sin «Repite», un año anterior del mismo curso no basta.
  assert.equal(
    informe.esRepetidor([
      { curso: "4ESO", anno: "2023", estado: ESTADOS.promociona, materias: [] },
      { curso: "4ESO", anno: "2024", estado: ESTADOS.enCurso, materias: [] },
    ]),
    false
  );
});

// --- Regla: la nota media que da Séneca ---

test("de «Notas medias» se usa la fila sin religión, con el valor final antes que el calculado (L26, L27, L37)", () => {
  assert.equal(informe.notaMediaDeSeneca(sintetico.notasMediasDeAlumno({ datos: NOTAS })), "7.45");

  // El valor final, si el docente lo escribió, manda sobre el calculado.
  const conFinal = NOTAS.map((fila, i) => (i === 1 ? { etiqueta: fila.etiqueta, calculado: fila.calculado, final: "8.25" } : fila));
  assert.equal(informe.notaMediaDeSeneca(sintetico.notasMediasDeAlumno({ datos: conFinal })), "8.25");

  // La etiqueta se reconoce sin tildes.
  assert.equal(
    informe.notaMediaDeSeneca(
      sintetico.notasMediasDeAlumno({ datos: [{ etiqueta: "Nota media sin religion", calculado: "6.70", final: "" }] })
    ),
    "6.70"
  );

  // Con una sola fila se usa esa, diga lo que diga de religión.
  assert.equal(
    informe.notaMediaDeSeneca(
      sintetico.notasMediasDeAlumno({ datos: [{ etiqueta: "Nota media", calculado: "5.50", final: "" }] })
    ),
    "5.50"
  );

  // Con varias filas y ninguna «sin religión» no se elige a ciegas.
  assert.equal(
    informe.notaMediaDeSeneca(
      sintetico.notasMediasDeAlumno({
        datos: [
          { etiqueta: "Nota media con religión", calculado: "6.10", final: "" },
          { etiqueta: "Otra media", calculado: "5.00", final: "" },
        ],
      })
    ),
    null
  );

  // Sin ningún valor, sin tabla de notas y sin pantalla: no hay dato.
  assert.equal(
    informe.notaMediaDeSeneca(
      sintetico.notasMediasDeAlumno({ datos: [{ etiqueta: "Nota media", calculado: "", final: "" }] })
    ),
    null
  );
  assert.equal(informe.notaMediaDeSeneca(sintetico.grupoDeAlumnos()), null);
  assert.equal(informe.notaMediaDeSeneca(""), null);
});

// --- Regla: el formato de la nota ---

test("la nota se muestra con dos decimales, con coma y redondeando hacia arriba el medio (L20, L31)", () => {
  assert.equal(informe.formatearNota(7.45), "7,45");
  assert.equal(informe.formatearNota(7.5), "7,50");
  assert.equal(informe.formatearNota(7), "7,00");
  assert.equal(informe.formatearNota(10), "10,00");
  // 2,675 con el punto flotante daría 2,67: el medio sube.
  assert.equal(informe.formatearNota(2.675), "2,68");
  assert.equal(informe.formatearNota(2.67), "2,67");
  assert.equal(informe.formatearNota(Number.NaN), "");
});

// --- Regla: de dónde sale la nota media del informe ---

test("la media es la del último curso superado; si no hay ninguno, la de Séneca de la enseñanza anterior (L49, L25, L27, L37)", () => {
  // Con un curso superado manda la media calculada: la de Séneca no se usa.
  assert.deepEqual(
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente(),
      notasMediasAnterior: sintetico.notasMediasDeAlumno({ datos: NOTAS }),
    }),
    { valor: "5,00", origen: "calculada", repetidor: false }
  );

  // Repetidor: el curso que cursa ya apareció en un año anterior con «Repite»
  // (L49) y, sin ningún curso superado, la media es la de Séneca.
  assert.deepEqual(
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente({ cursos: CURSOS_REPETIDOR }),
      notasMediasAnterior: sintetico.notasMediasDeAlumno({ datos: NOTAS }),
    }),
    { valor: "7,45", origen: "seneca", repetidor: true }
  );

  // Un año del mismo curso que se cursa con «Promociona» sí está superado: se
  // calcula su media; no es repetidor porque ningún año dice «Repite» (L49).
  const superadoYRepite = sintetico.detalleDeExpediente({
    cursos: [
      { ...CURSOS_REPETIDOR[0], estado: ESTADOS.promociona },
      CURSOS_REPETIDOR[1],
    ],
  });
  assert.deepEqual(informe.resolverNotaMedia({ detalleActual: superadoYRepite }), {
    valor: "3,50",
    origen: "calculada",
    repetidor: false,
  });
});

test("sin ningún curso superado se usa la nota media de Séneca de la enseñanza anterior, normalizada a coma (S3, L25, L27, L37)", () => {
  const sinSuperar = (notas) =>
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente({ cursos: CURSOS_SIN_SUPERAR }),
      notasMediasAnterior: notas,
    });

  assert.deepEqual(sinSuperar(sintetico.notasMediasDeAlumno({ datos: NOTAS })), {
    valor: "7,45",
    origen: "seneca",
    repetidor: false,
  });

  // El valor final de Séneca también se normaliza.
  const conFinal = NOTAS.map((fila, i) => (i === 1 ? { etiqueta: fila.etiqueta, calculado: fila.calculado, final: "8.25" } : fila));
  assert.deepEqual(sinSuperar(sintetico.notasMediasDeAlumno({ datos: conFinal })), {
    valor: "8,25",
    origen: "seneca",
    repetidor: false,
  });

  // Un valor suelto con punto, como lo da Séneca, se muestra con coma.
  assert.deepEqual(sinSuperar("7.45"), { valor: "7,45", origen: "seneca", repetidor: false });
});

test("sin expediente, sin notas del año anterior y sin notas medias la nota es «—», nunca inventada (RF-17)", () => {
  assert.deepEqual(informe.resolverNotaMedia({}), { valor: SIN_DATO, origen: "ninguna", repetidor: false });
  assert.deepEqual(informe.resolverNotaMedia({ detalleActual: "", notasMediasAnterior: "" }), {
    valor: SIN_DATO,
    origen: "ninguna",
    repetidor: false,
  });
  assert.deepEqual(
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente({ cursos: [] }),
      notasMediasAnterior: sintetico.notasMediasDeAlumno(),
    }),
    { valor: SIN_DATO, origen: "ninguna", repetidor: false }
  );

  // Un curso superado sin ninguna nota numérica: no hay media y NO se cae a la
  // de Séneca, porque la enseñanza sí tiene un curso superado (L49).
  const sinNumeros = sintetico.detalleDeExpediente({
    cursos: [
      {
        tipo: "1",
        curso: "2ESO",
        anno: "2023",
        estado: ESTADOS.promociona,
        centro: "Centro Inventado Uno",
        materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "Exento" }],
      },
      {
        tipo: "2",
        curso: "3ESO",
        anno: "2024",
        estado: ESTADOS.enCurso,
        centro: "Centro Inventado Uno",
        materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "" }],
      },
    ],
  });
  assert.deepEqual(
    informe.resolverNotaMedia({ detalleActual: sinNumeros, notasMediasAnterior: sintetico.notasMediasDeAlumno({ datos: NOTAS }) }),
    { valor: SIN_DATO, origen: "ninguna", repetidor: false }
  );
});

// --- Regla: la enseñanza «en curso» es la del año académico actual (L51) ---

test("una fila está «en curso» cuando su año académico es el que se eligió en la lista del grupo, no por ser la última (L51)", () => {
  // El caso en vivo de L51: una enseñanza de E.O.I. terminada en 2024 en la
  // ÚLTIMA fila y el ciclo que se cursa este año en el medio.
  const filas = [
    { estudios: "ESO", cAnno: "2022", annoDetalle: "2022" },
    { estudios: "Ciclo Formativo de Grado Medio", cAnno: "2025", annoDetalle: "2025" },
    { estudios: "E.O.I. - Inglés", cAnno: "2024", annoDetalle: "2024" },
  ];
  assert.deepEqual(filas.map((fila) => informe.esFilaEnCurso(fila, "2025")), [false, true, false]);

  // El año académico también puede llegar de la última entrada del detalle
  // (L48): la fila dice 2024 y su detalle llega a 2025.
  assert.equal(informe.esFilaEnCurso({ cAnno: "2024", annoDetalle: "2025" }, "2025"), true);
  assert.equal(informe.esFilaEnCurso({ cAnno: "2024", annoDetalle: "2022/2023" }, "2025"), false);

  // Sin año de la lista no hay fila «en curso» que inventar (RF-17).
  assert.equal(informe.esFilaEnCurso(filas[1], ""), false);
  assert.equal(informe.esFilaEnCurso(filas[1], undefined), false);
  assert.equal(informe.esFilaEnCurso(null, "2025"), false);
});

// --- Regla: cuál es la enseñanza principal y cuál la anterior (L51) ---

test("la enseñanza principal es la «en curso» que no es de régimen especial y la anterior, la terminada más reciente que tampoco lo es (L51)", () => {
  const filas = [
    { estudios: "ESO", cAnno: "2022", annoDetalle: "2022" },
    { estudios: "Ciclo Formativo de Grado Medio", cAnno: "2025", annoDetalle: "2025" },
    { estudios: "E.O.I. - Inglés", cAnno: "2025", annoDetalle: "2025" },
  ];

  const eleccion = informe.elegirEnsenanzas(filas, { annoActual: "2025" });
  assert.deepEqual(
    eleccion.enCurso.map((fila) => fila.estudios),
    ["Ciclo Formativo de Grado Medio", "E.O.I. - Inglés"]
  );
  assert.equal(eleccion.actual.estudios, "Ciclo Formativo de Grado Medio");
  assert.equal(eleccion.previa.estudios, "ESO");

  // Varias «en curso» que no son de régimen especial: manda la última por
  // posición, no la de año más nuevo.
  const dosCiclos = [
    { estudios: "Ciclo Formativo de Grado Medio", cAnno: "2025", annoDetalle: "2025" },
    { estudios: "Bachillerato", cAnno: "2025", annoDetalle: "2025" },
  ];
  assert.equal(informe.elegirEnsenanzas(dosCiclos, { annoActual: "2025" }).actual.estudios, "Bachillerato");

  // Solo «en curso» de régimen especial: se usa la última, no se queda sin
  // enseñanza actual.
  const soloEspecial = [
    { estudios: "Música", cAnno: "2025", annoDetalle: "2025" },
    { estudios: "Danza", cAnno: "2025", annoDetalle: "2025" },
  ];
  assert.equal(informe.elegirEnsenanzas(soloEspecial, { annoActual: "2025" }).actual.estudios, "Danza");

  // La anterior NO es «la fila de antes de la última»: el régimen especial se
  // salta.
  const conEspecialEnMedio = [
    { estudios: "ESO", cAnno: "2022", annoDetalle: "2022" },
    { estudios: "Escuela Oficial de Idiomas", cAnno: "2023", annoDetalle: "2023" },
    { estudios: "Ciclo Formativo de Grado Medio", cAnno: "2025", annoDetalle: "2025" },
  ];
  assert.equal(informe.elegirEnsenanzas(conEspecialEnMedio, { annoActual: "2025" }).previa.estudios, "ESO");

  // Sin ninguna fila «en curso» no hay enseñanza actual (L51) y la anterior es
  // la terminada más reciente que no es de régimen especial.
  const sinActual = [
    { estudios: "ESO", cAnno: "2019", annoDetalle: "2019" },
    { estudios: "Bachillerato", cAnno: "2023", annoDetalle: "2023" },
    { estudios: "E.O.I. - Inglés", cAnno: "2024", annoDetalle: "2024" },
  ];
  const sinNada = informe.elegirEnsenanzas(sinActual, { annoActual: "2025" });
  assert.equal(sinNada.actual, null);
  assert.deepEqual(sinNada.enCurso, []);
  assert.equal(sinNada.previa.estudios, "Bachillerato");

  // Sin filas no hay nada que elegir (RF-17).
  assert.deepEqual(informe.elegirEnsenanzas([], { annoActual: "2025" }), { enCurso: [], actual: null, previa: null });
  assert.deepEqual(informe.elegirEnsenanzas(undefined), { enCurso: [], actual: null, previa: null });
});

// --- Regla: cómo se reconoce el régimen especial (L51) ---

test("el régimen especial se reconoce por el texto de la enseñanza, sin mayúsculas ni tildes (L51)", () => {
  const especiales = [
    "E.O.I",
    "e.o.i.",
    "EOI",
    "Escuela Oficial de Idiomas",
    "Enseñanzas de Idiomas",
    "Música",
    "MÚSICA",
    "Danza",
    "Artes Plásticas",
    "Diseño",
    "Enseñanzas Deportivas",
    "Técnico Deportivo",
  ];
  for (const texto of especiales) {
    assert.equal(informe.esRegimenEspecial([texto]), true, `«${texto}» es de régimen especial`);
  }

  const corrientes = ["ESO", "4ESO", "Bachillerato", "Ciclo Formativo de Grado Medio", "Formación Profesional Básica", "Primaria", "", "  "];
  for (const texto of corrientes) {
    assert.equal(informe.esRegimenEspecial([texto]), false, `«${texto}» no es de régimen especial`);
  }

  // Cualquiera de los textos vale, como en la FP (L49).
  assert.equal(informe.esRegimenEspecial("Danza"), true);
  assert.equal(informe.esRegimenEspecial(["ESO", "Música"]), true);
  assert.equal(informe.esRegimenEspecial([]), false);
});

// --- Regla: sin enseñanza del año actual (L51) ---

test("sin ninguna enseñanza en curso, el curso superado más reciente de todo el expediente y, si no hay, la media de Séneca de la última terminada (L51)", () => {
  const detalles = {
    eso: sintetico.detalleDeExpediente({
      cursos: [
        {
          tipo: "1",
          curso: "4ESO",
          anno: "2019",
          estado: ESTADOS.titulo,
          centro: "Centro Inventado Uno",
          materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "5" }],
        },
      ],
    }),
    ciclo: sintetico.detalleDeExpediente({
      cursos: [
        {
          tipo: "2",
          curso: "1.º GM - Informática",
          anno: "2023",
          estado: ESTADOS.promociona,
          centro: "Centro Inventado Dos",
          materias: [{ grupo: "Grupo A", materia: "Sistemas", convocatoria: "", acs: "N", calificacion: "9" }],
        },
      ],
    }),
  };
  const filas = [
    { id: "eso", estudios: "ESO", cAnno: "2019", annoDetalle: "2019" },
    { id: "ciclo", estudios: "Ciclo Formativo de Grado Medio", cAnno: "2023", annoDetalle: "2023" },
  ];
  const cursosDe = (fila) => informe.cursosConCentro(detalles[fila.id]);

  const reciente = informe.ensenanzaSuperadaMasReciente(filas, cursosDe);
  assert.equal(reciente.fila.id, "ciclo");
  assert.equal(reciente.superado.curso, "1.º GM - Informática");

  // Sin detalle no hay curso superado que devolver.
  assert.equal(informe.ensenanzaSuperadaMasReciente(filas, () => []), null);
  assert.equal(informe.ensenanzaSuperadaMasReciente([], cursosDe), null);

  // La media de Séneca es la de la última enseñanza terminada (L25, L27, L37).
  assert.deepEqual(informe.notaDeSeneca(sintetico.notasMediasDeAlumno({ datos: NOTAS })), {
    valor: "7,45",
    origen: "seneca",
    repetidor: false,
  });
  assert.deepEqual(informe.notaDeSeneca("7.45"), { valor: "7,45", origen: "seneca", repetidor: false });
  assert.deepEqual(informe.notaDeSeneca(""), { valor: SIN_DATO, origen: "ninguna", repetidor: false });
});

// --- Regla: los datos viven solo en memoria (S6, RP-04) ---

test("el módulo no guarda, no registra y no pide nada: solo transforma HTML en datos en memoria (S6, RP-04)", () => {
  const fuente = fs.readFileSync(path.join(__dirname, "informe-datos.js"), "utf8");
  const prohibidos = [
    [/\bchrome\s*\./, "ninguna interfaz de la extensión"],
    [/\bfetch\s*\(/, "ninguna petición de red"],
    [/\bconsole\s*\./, "ningún registro por consola"],
    [/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/, "ningún almacenamiento"],
    [/\bXMLHttpRequest\b|\bsendBeacon\b|\bWebSocket\b/, "ninguna comunicación de red"],
  ];
  for (const [patron, motivo] of prohibidos) {
    assert.equal(patron.test(fuente), false, "el módulo no usa " + motivo);
  }

  // Las funciones son puras: el mismo HTML da siempre el mismo resultado.
  const ficha = sintetico.fichaDeAlumno(FICHA);
  assert.deepEqual(informe.datosDeFicha(ficha), informe.datosDeFicha(ficha));
});
