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

// El mismo curso que el año anterior: el alumnado repetidor (L31).
const CURSOS_REPETIDOR = [
  {
    tipo: "1",
    curso: "4ESO",
    anno: "2023",
    estado: "Matriculado",
    centro: "Centro Inventado Uno",
    materias: [
      { grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "6" },
      { grupo: "Grupo A", materia: "Lengua", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "7" },
    ],
  },
  {
    tipo: "2",
    curso: "4ESO",
    anno: "2024",
    estado: "Matriculado",
    centro: "Centro Inventado Uno",
    materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "" }],
  },
];

// El primer curso de una enseñanza: no hay año anterior cursado en ella.
const CURSOS_PRIMERO = [
  {
    tipo: "1",
    curso: "1ESO",
    anno: "2024",
    estado: "Matriculado",
    centro: "Centro Inventado Uno",
    materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "", acs: "N", calificacion: "" }],
  },
];

// --- Regla: la ficha se convierte en los datos del informe ---

test("la ficha da nombre completo, edad, residencia, emancipación y foto, con las entidades descodificadas (S3, L16, L21)", () => {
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
    medicos: [],
    foto: { hay: false, src: "" },
  });

  // Sin respuesta afirmativa no hay datos médicos que llevar al informe.
  assert.deepEqual(informe.datosDeFicha(sintetico.fichaDeAlumno()).medicos, []);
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

test("el detalle del expediente expande los rowspan y deja un curso por curso+año, en orden ascendente (L30)", () => {
  const cursos = informe.cursosDelDetalle(sintetico.detalleDeExpediente());

  assert.deepEqual(cursos, [
    {
      curso: "1ESO",
      anno: "2022",
      materias: [
        { materia: "Matemáticas", convocatoria: "1ª Ordinaria", calificacion: "7" },
        { materia: "Lengua", convocatoria: "1ª Ordinaria", calificacion: "8" },
        { materia: "Historia", convocatoria: "1ª Ordinaria", calificacion: "4" },
        { materia: "Historia", convocatoria: "2ª Ordinaria", calificacion: "6" },
      ],
    },
    {
      curso: "2ESO",
      anno: "2023",
      materias: [
        { materia: "Matemáticas", convocatoria: "1ª Ordinaria", calificacion: "Exento" },
        { materia: "Lengua", convocatoria: "1ª Ordinaria", calificacion: "5" },
        { materia: "Lengua", convocatoria: "", calificacion: "" },
      ],
    },
    {
      curso: "3ESO",
      anno: "2024",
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

// --- Regla: la media de un curso ---

test("la media del curso cuenta la última convocatoria de cada materia y descarta las notas no numéricas (L20, L30, L31)", () => {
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

test("la nota media sale del curso del año académico anterior y avisa si el alumnado repite (L29, L31)", () => {
  // Repetidor: el año anterior cursó el mismo nivel.
  assert.deepEqual(
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente({ cursos: CURSOS_REPETIDOR }),
      notasMediasAnterior: sintetico.notasMediasDeAlumno({ datos: NOTAS }),
    }),
    { valor: "6,50", origen: "calculada", repetidor: true }
  );

  // No repetidor: la media del curso del año anterior, y no la de Séneca.
  assert.deepEqual(
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente(),
      notasMediasAnterior: sintetico.notasMediasDeAlumno({ datos: NOTAS }),
    }),
    { valor: "5,00", origen: "calculada", repetidor: false }
  );
});

test("en el primer curso de la enseñanza se usa la nota media de Séneca de la anterior, normalizada a coma (S3, L25, L27, L37)", () => {
  const enPrimero = (notas) =>
    informe.resolverNotaMedia({
      detalleActual: sintetico.detalleDeExpediente({ cursos: CURSOS_PRIMERO }),
      notasMediasAnterior: notas,
    });

  assert.deepEqual(enPrimero(sintetico.notasMediasDeAlumno({ datos: NOTAS })), {
    valor: "7,45",
    origen: "seneca",
    repetidor: false,
  });

  // El valor final de Séneca también se normaliza.
  const conFinal = NOTAS.map((fila, i) => (i === 1 ? { etiqueta: fila.etiqueta, calculado: fila.calculado, final: "8.25" } : fila));
  assert.deepEqual(enPrimero(sintetico.notasMediasDeAlumno({ datos: conFinal })), {
    valor: "8,25",
    origen: "seneca",
    repetidor: false,
  });

  // Un valor suelto con punto, como lo da Séneca, se muestra con coma.
  assert.deepEqual(enPrimero("7.45"), { valor: "7,45", origen: "seneca", repetidor: false });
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

  // Año anterior cursado sin ninguna nota numérica: tampoco hay media.
  const sinNumeros = sintetico.detalleDeExpediente({
    cursos: [
      {
        tipo: "1",
        curso: "2ESO",
        anno: "2023",
        estado: "Matriculado",
        centro: "Centro Inventado Uno",
        materias: [{ grupo: "Grupo A", materia: "Matemáticas", convocatoria: "1ª Ordinaria", acs: "N", calificacion: "Exento" }],
      },
      {
        tipo: "2",
        curso: "3ESO",
        anno: "2024",
        estado: "Matriculado",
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
