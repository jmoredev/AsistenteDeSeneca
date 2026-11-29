"use strict";

// Regla: de los datos que extraen los adaptadores salen, sin inventar nada, los
// datos que imprime la plantilla (T5 de odd/tasks/informe-inicial.md; RF-16,
// RF-17 y S6 de REQUISITOS.md). Datos inventados: nada real en el repositorio.

const test = require("node:test");
const assert = require("node:assert/strict");

const plantilla = require("../../extension/informe/datos-plantilla.js");

const GRUPO = { etiqueta: "1ESOA - MATE1" };
const SIN_DATO = "—";

// Solo importan los primeros bytes (la firma del formato), que es lo que mira
// el constructor: aquí no se decodifica ninguna imagen.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

function alumno(extra) {
  return {
    id: "ana",
    ficha: {
      nombreCompleto: "Ana Inventada",
      edad: "14",
      fechaNacimiento: "12/03/2011",
      localidad: "Villa Inventada",
      municipio: "Municipio Inventado",
      emancipado: false,
      nacionalidad: "País Inventado",
      medicos: [],
      foto: { hay: false, src: "" },
    },
    expediente: [{ centro: "IES Sintético", estudios: "ESO", estado: "Titula", finalizacion: "2022/2023" }],
    nota: { valor: "7,45", origen: "seneca", repetidor: false },
    foto: null,
    ...extra,
  };
}

// --- Regla: la forma del documento que lee la plantilla ---

test("datosParaPlantilla arma el documento de la plantilla con el grupo, la fecha y un alumno por alumno (S3, RF-16)", () => {
  const { datos } = plantilla.datosParaPlantilla(GRUPO, [alumno()], { fecha: "2026-11-27" });

  assert.equal(datos.grupo, "1ESOA - MATE1");
  assert.equal(datos.fecha, "27/11/2026");
  assert.equal(datos.total, 1);
  assert.deepEqual(datos.alumnos, [
    {
      id: "alumno-1",
      nombreCompleto: "Ana Inventada",
      edad: "14",
      localidad: "Villa Inventada",
      municipio: "Municipio Inventado",
      emancipado: "No",
      nacionalidad: "País Inventado",
      medicos: [],
      expediente: [
        {
          centro: "IES Sintético",
          estudios: "ESO",
          especialidad: SIN_DATO,
          estado: "Titula",
          finalizacion: "2022/2023",
          noTitula: false,
        },
      ],
      ultimoCurso: { curso: SIN_DATO, anno: SIN_DATO, centro: SIN_DATO },
      notaMedia: "7,45",
      notaMediaOrigen: "Séneca",
      repetidor: false,
      foto: "",
    },
  ]);
});

// --- Regla: lo que falta se señala, nunca se rellena (RF-17) ---

test("datosParaPlantilla cambia por «—» todo lo que el adaptador no ha extraído (RF-17)", () => {
  const vacio = alumno({
    ficha: {
      nombreCompleto: "",
      edad: "",
      fechaNacimiento: "",
      localidad: "",
      municipio: "",
      emancipado: false,
      medicos: [],
      foto: { hay: false, src: "" },
    },
    expediente: [],
    nota: { valor: SIN_DATO, origen: "ninguna", repetidor: false },
  });
  const [datos] = plantilla.datosParaPlantilla(GRUPO, [vacio], { fecha: "2026-11-27" }).datos.alumnos;

  assert.equal(datos.nombreCompleto, SIN_DATO);
  assert.equal(datos.edad, SIN_DATO);
  assert.equal(datos.localidad, SIN_DATO);
  assert.equal(datos.municipio, SIN_DATO);
  assert.equal(datos.nacionalidad, SIN_DATO);
  assert.equal(datos.notaMedia, SIN_DATO);
  assert.equal(datos.notaMediaOrigen, "");
  // Sin expediente no se inventa una fila: se imprime una fila de «—».
  assert.deepEqual(datos.expediente, [
    { centro: SIN_DATO, estudios: SIN_DATO, especialidad: SIN_DATO, estado: SIN_DATO, finalizacion: SIN_DATO, noTitula: false },
  ]);
  // Sin último curso, sus tres datos se señalan (L40).
  assert.deepEqual(datos.ultimoCurso, { curso: SIN_DATO, anno: SIN_DATO, centro: SIN_DATO });

  // Un dato médico sin texto también se señala.
  const conMedico = alumno({
    ficha: {
      ...alumno().ficha,
      medicos: [{ etiqueta: "Padece alguna enfermedad", texto: "" }],
    },
  });
  const [medico] = plantilla.datosParaPlantilla(GRUPO, [conMedico], { fecha: "2026-11-27" }).datos.alumnos;
  assert.deepEqual(medico.medicos, [{ etiqueta: "Padece alguna enfermedad", texto: SIN_DATO }]);
});

// --- Regla: el último curso y la especialidad, y qué fila se resalta (L40, L42) ---
test("datosParaPlantilla lleva el último curso, la especialidad de cada fila y marca solo las no tituladas (L40, L42)", () => {
  const conDatos = alumno({
    expediente: [
      { centro: "IES Sintético", estudios: "ESO", estado: "Titula", finalizacion: "2021/2022" },
      { centro: "IES Sintético", estudios: "Ciclo", especialidad: "Informática Inventada", estado: " No Titula ", finalizacion: "2023/2024" },
    ],
    ultimoCurso: { curso: "1.º GM - Informática Inventada", anno: "2024/2025", centro: "IES Sintético" },
  });
  const [datos] = plantilla.datosParaPlantilla(GRUPO, [conDatos], { fecha: "2026-11-27" }).datos.alumnos;
  assert.deepEqual(datos.ultimoCurso, { curso: "1.º GM - Informática Inventada", anno: "2024/2025", centro: "IES Sintético" });
  assert.deepEqual(datos.expediente, [
    { centro: "IES Sintético", estudios: "ESO", especialidad: SIN_DATO, estado: "Titula", finalizacion: "2021/2022", noTitula: false },
    { centro: "IES Sintético", estudios: "Ciclo", especialidad: "Informática Inventada", estado: "No Titula", finalizacion: "2023/2024", noTitula: true },
  ]);
  // Solo «No titula» se resalta: ni su contrario ni otros estados se marcan.
  for (const estado of ["Titula", "No matriculado", "Matriculado", ""]) {
    const otra = alumno({ expediente: [{ centro: "IES Sintético", estudios: "ESO", estado }] });
    const [fila] = plantilla.datosParaPlantilla(GRUPO, [otra], { fecha: "2026-11-27" }).datos.alumnos[0].expediente;
    assert.equal(fila.noTitula, false, `estado ${JSON.stringify(estado)}`);
  }
});

// --- Regla: la enseñanza que se cursa no se resalta como no titulada (L51) ---

test("una fila que se está cursando nunca se resalta como «No titula», diga lo que diga su estado (L51, L40)", () => {
  // El caso en vivo de L51: Séneca pone «No titula, no tituló» en la enseñanza
  // del año académico actual porque todavía no ha terminado; no es una
  // enseñanza no titulada y no se resalta.
  const conActual = alumno({
    expediente: [
      { centro: "IES Sintético", estudios: "E.O.I. - Inglés", estado: "No Titula", finalizacion: "2024" },
      { centro: "IES Sintético", estudios: "Ciclo", estado: "No titula", finalizacion: "En curso" },
    ],
  });
  const [datos] = plantilla.datosParaPlantilla(GRUPO, [conActual], { fecha: "2026-11-27" }).datos.alumnos;
  assert.deepEqual(
    datos.expediente.map((fila) => [fila.estado, fila.finalizacion, fila.noTitula]),
    [
      ["No Titula", "2024", true],
      ["No titula", "En curso", false],
    ]
  );
});

// --- Regla: el año académico de finalización de cada enseñanza (L48) ---

test("datosParaPlantilla lleva el año de finalización de cada fila y señala su hueco con «—» (L48, RF-17)", () => {
  const conAnno = alumno({
    expediente: [
      { centro: "IES Sintético", estudios: "ESO", estado: "Titula", finalizacion: "2022/2023" },
      { centro: "IES Sintético", estudios: "Ciclo", estado: "*", finalizacion: "En curso" },
      { centro: "IES Sintético", estudios: "Bachillerato", estado: "Titula" },
    ],
  });
  const [datos] = plantilla.datosParaPlantilla(GRUPO, [conAnno], { fecha: "2026-11-27" }).datos.alumnos;
  assert.deepEqual(datos.expediente.map((fila) => fila.finalizacion), ["2022/2023", "En curso", SIN_DATO]);
});

// --- Regla: la fecha de nacimiento no viaja al informe (S3, RP-05) ---

test("datosParaPlantilla no lleva la fecha de nacimiento al documento: S3 pide la edad (RP-05)", () => {
  // El adaptador de la ficha sí extrae la fecha de nacimiento, pero el informe
  // no la necesita: minimización de datos (RP-05) y S3 pide «edad».
  const [datos] = plantilla.datosParaPlantilla(GRUPO, [alumno()], { fecha: "2026-11-27" }).datos.alumnos;

  assert.equal("fechaNacimiento" in datos, false, "el documento no lleva fecha de nacimiento");
  assert.equal(datos.edad, "14", "la edad sí se imprime");
  assert.equal(JSON.stringify(datos).includes("12/03/2011"), false, "la fecha no se cuela por ningún sitio");
});

// --- Regla: «Emancipado» dice Sí, No o «—» (RF-17) ---

test("datosParaPlantilla escribe «Sí» o «No» en «Emancipado», y «—» cuando el dato no ha llegado (RF-17)", () => {
  const casos = [
    [true, "Sí"],
    [false, "No"],
    [undefined, SIN_DATO],
    [null, SIN_DATO],
    ["", SIN_DATO],
  ];

  for (const [emancipado, esperado] of casos) {
    const conEmancipado = alumno({ ficha: { ...alumno().ficha, emancipado } });
    const [datos] = plantilla.datosParaPlantilla(GRUPO, [conEmancipado], { fecha: "2026-11-27" }).datos.alumnos;
    assert.equal(datos.emancipado, esperado, `emancipado ${JSON.stringify(emancipado)}`);
  }
});

// --- Regla: la nota media con coma y con su origen (L20, L25, L31) ---

test("datosParaPlantilla deja la nota media con dos decimales y coma, y su origen en castellano (L20, L25, L31)", () => {
  const casos = [
    [{ valor: 7.45, origen: "calculada" }, "7,45", "calculada"],
    [{ valor: "8.1", origen: "seneca" }, "8,10", "Séneca"],
    [{ valor: "10", origen: "calculada" }, "10,00", "calculada"],
    [{ valor: "6,5", origen: "seneca" }, "6,50", "Séneca"],
    [{ valor: "", origen: "calculada" }, SIN_DATO, "calculada"],
    [{ valor: SIN_DATO, origen: "ninguna" }, SIN_DATO, ""],
  ];

  for (const [nota, valorEsperado, origenEsperado] of casos) {
    const [datos] = plantilla.datosParaPlantilla(GRUPO, [alumno({ nota })], { fecha: "2026-11-27" }).datos.alumnos;
    assert.equal(datos.notaMedia, valorEsperado, `nota ${JSON.stringify(nota)}`);
    assert.equal(datos.notaMediaOrigen, origenEsperado, `origen de ${JSON.stringify(nota)}`);
    assert.equal(datos.repetidor, false);
  }

  // El repetidor se marca tal cual lo dice el adaptador (L31).
  const [repetidor] = plantilla.datosParaPlantilla(GRUPO, [alumno({ nota: { valor: "7,45", origen: "calculada", repetidor: true } })], {
    fecha: "2026-11-27",
  }).datos.alumnos;
  assert.equal(repetidor.repetidor, true);
});

// --- Regla: la foto va aparte del documento y solo si hay bytes (S6, L13) ---

test("datosParaPlantilla entrega las fotos como imágenes del motor, con su extensión, y nunca dentro del documento (S6, L13)", () => {
  const conPng = plantilla.datosParaPlantilla(GRUPO, [alumno({ foto: PNG })], { fecha: "2026-11-27" });
  assert.equal(conPng.datos.alumnos[0].foto, "/fotos/alumno-1.png");
  assert.deepEqual(conPng.imagenes, { "/fotos/alumno-1.png": PNG });
  // El documento que se le pasa a la plantilla es JSON: los bytes no viajan ahí.
  assert.equal(typeof conPng.datos.alumnos[0].foto, "string");
  assert.equal(JSON.stringify(conPng.datos).includes("iVBORw0KGgo"), false);

  const conJpeg = plantilla.datosParaPlantilla(GRUPO, [alumno({ foto: JPEG })], { fecha: "2026-11-27" });
  assert.equal(conJpeg.datos.alumnos[0].foto, "/fotos/alumno-1.jpg");
  assert.deepEqual(Object.keys(conJpeg.imagenes), ["/fotos/alumno-1.jpg"]);

  // También se reconoce lo que el informe acepta como imagen (L47): GIF y WebP.
  const GIF = new Uint8Array(Buffer.from("GIF89a\x01\x00\x01\x00", "latin1"));
  const WEBP = new Uint8Array(Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8L", "latin1"));
  const conGif = plantilla.datosParaPlantilla(GRUPO, [alumno({ foto: GIF })], { fecha: "2026-11-27" });
  assert.equal(conGif.datos.alumnos[0].foto, "/fotos/alumno-1.gif");
  assert.deepEqual(conGif.imagenes, { "/fotos/alumno-1.gif": GIF });
  const conWebp = plantilla.datosParaPlantilla(GRUPO, [alumno({ foto: WEBP })], { fecha: "2026-11-27" });
  assert.equal(conWebp.datos.alumnos[0].foto, "/fotos/alumno-1.webp");
  assert.deepEqual(conWebp.imagenes, { "/fotos/alumno-1.webp": WEBP });

  // Sin bytes, o con un formato que no se reconoce, no hay foto: la plantilla
  // pone su recuadro de «—».
  for (const foto of [null, undefined, new Uint8Array([1, 2, 3, 4])]) {
    const sinFoto = plantilla.datosParaPlantilla(GRUPO, [alumno({ foto })], { fecha: "2026-11-27" });
    assert.equal(sinFoto.datos.alumnos[0].foto, "");
    assert.deepEqual(sinFoto.imagenes, {});
  }

  // La ruta de la foto es opaca (`alumno-<n>`): ni el nombre ni el
  // identificador de Séneca viajan al sistema de ficheros de Typst, que escribe
  // en la consola las rutas que no puede leer (S6).
  const conNombre = plantilla.datosParaPlantilla(GRUPO, [alumno({ id: "Ana Inventada", foto: PNG })], { fecha: "2026-11-27" });
  assert.equal(conNombre.datos.alumnos[0].foto, "/fotos/alumno-1.png");
  assert.deepEqual(Object.keys(conNombre.imagenes), ["/fotos/alumno-1.png"]);
  assert.equal(conNombre.datos.alumnos[0].id, "alumno-1");
  assert.equal(conNombre.datos.alumnos[0].foto.includes("Ana"), false, "la ruta de la sombra no lleva el nombre");

  // Dos alumnos, cada uno con su ruta, numeradas por orden.
  const dos = plantilla.datosParaPlantilla(GRUPO, [alumno({ foto: PNG }), alumno({ id: "bruno", foto: JPEG })], { fecha: "2026-11-27" });
  assert.deepEqual(Object.keys(dos.imagenes), ["/fotos/alumno-1.png", "/fotos/alumno-2.jpg"]);
});

// --- Regla: la fecha del informe es la del día, en el formato de España ---

test("datosParaPlantilla fecha el informe en dd/mm/aaaa: el día de hoy si no se le dice otra cosa (S3)", () => {
  const hoy = new Date();
  const esperado = `${String(hoy.getDate()).padStart(2, "0")}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;
  assert.equal(plantilla.datosParaPlantilla(GRUPO, [], {}).datos.fecha, esperado);

  // El grupo puede llegar como texto y el alumnado como lista vacía.
  const vacio = plantilla.datosParaPlantilla("2BACHB - HIST1", [], { fecha: new Date(2026, 10, 27) });
  assert.equal(vacio.datos.grupo, "2BACHB - HIST1");
  assert.equal(vacio.datos.fecha, "27/11/2026");
  assert.equal(vacio.datos.total, 0);
  assert.deepEqual(vacio.datos.alumnos, []);
});
