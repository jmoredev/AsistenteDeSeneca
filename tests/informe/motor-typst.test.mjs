// Reglas del motor Typst del «Informe inicial» (T5 de
// odd/tasks/informe-inicial.md; RF-16, RF-17, RT-08, RP-06 de REQUISITOS.md).
//
// Se compila de verdad: el motor es el WASM empaquetado en la extensión y la
// plantilla es la que viaja en la extensión, con datos sintéticos inventados
// (S6, S8: nada real en el repositorio).
//
// Para leer el texto del PDF se usa tests/informe/pdf-texto.mjs: el PDF de
// Typst lleva el texto comprimido (FlateDecode) y en identificadores de glifo,
// así que se descomprime y se traduce con la tabla `/ToUnicode` que el propio
// PDF incluye. Es la única forma de comprobar lo que de verdad se imprime, en
// lugar de suponerlo a partir de los datos de entrada.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { crearMotor } from "../../extension/informe/motor-typst.js";
import { textoDelPdf, textoPlanoDelPdf } from "./pdf-texto.mjs";
import { pngDeUnPixel } from "./imagen-sintetica.mjs";

const require = createRequire(import.meta.url);
// El constructor de datos se carga como script clásico en la extensión (deja
// `globalThis.SenecaDatosPlantilla`), así que en Node se pide con `require`.
const { datosParaPlantilla } = require("../../extension/informe/datos-plantilla.js");

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, "..", "..");
const VENDOR = path.join(RAIZ, "extension", "vendor", "typst");
const PLANTILLA = path.join(RAIZ, "extension", "informe", "plantillas", "informe-inicial.typ");

const leer = (...partes) => new Uint8Array(fs.readFileSync(path.join(...partes)));

// PNG de 1 × 1 píxel generado aquí (no es una foto).
const PNG = pngDeUnPixel();

// --- Datos sintéticos: tres perfiles distintos (S3, L38) ---

const GRUPO = { etiqueta: "1ESOA - MATE1" };

// 1) Alumno con foto, todos los datos y la nota media de Séneca.
const ANA = {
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
    foto: { hay: true, src: "foto.jsp?alumno=1" },
  },
  expediente: [{ centro: "IES Sintético", estudios: "ESO", especialidad: "", estado: "Titula" }],
  // El último curso realizado: su «Curso» lleva la especialidad (L40, L42).
  ultimoCurso: { curso: "GM - Informática Inventada", anno: "2024/2025", centro: "IES Sintético" },
  nota: { valor: "7,45", origen: "seneca", repetidor: false },
  foto: PNG,
};

// 2) Alumno con datos médicos, emancipado y nota media calculada.
const BRUNO = {
  id: "bruno",
  ficha: {
    nombreCompleto: "Bruno Sintético",
    edad: "15",
    fechaNacimiento: "01/09/2010",
    localidad: "Otra Villa",
    municipio: "Otro Municipio",
    emancipado: true,
    nacionalidad: "Otro País Inventado",
    medicos: [
      { etiqueta: "Padece alguna enfermedad", texto: "asma inventada" },
      { etiqueta: "Presenta alergia a medicamentos", texto: "penicilina inventada" },
    ],
    foto: { hay: false, src: "" },
  },
  expediente: [
    { centro: "IES Sintético", estudios: "ESO", estado: "Titula" },
    { centro: "IES Sintético", estudios: "Ciclo", especialidad: "Informática Inventada", estado: "No titula" },
  ],
  ultimoCurso: { curso: "Ciclo Formativo de Grado Medio", anno: "2023/2024", centro: "IES Sintético" },
  nota: { valor: "8,10", origen: "calculada", repetidor: false },
  foto: null,
};

// 3) Repetidora con huecos: lo que falta se imprime «—» (RF-17).
const CARLA = {
  id: "carla",
  ficha: {
    nombreCompleto: "Carla Ejemplo",
    edad: "",
    fechaNacimiento: "",
    localidad: "",
    municipio: "",
    emancipado: false,
    medicos: [],
    foto: { hay: false, src: "" },
  },
  expediente: [],
  nota: { valor: "—", origen: "ninguna", repetidor: true },
  foto: null,
};

// --- Compilación compartida: una sola vez para todo el fichero ---

let compilacion = null;

function pdfDelInforme() {
  if (!compilacion) {
    compilacion = (async () => {
      const motor = await crearMotor({
        wasm: leer(VENDOR, "typst_ts_web_compiler_bg.wasm"),
        fuentes: [leer(VENDOR, "fonts", "LibertinusSerif-Regular.otf"), leer(VENDOR, "fonts", "LibertinusSerif-Bold.otf")],
      });
      const { datos, imagenes } = datosParaPlantilla(GRUPO, [ANA, BRUNO, CARLA], { fecha: "2026-11-27" });
      const plantilla = fs.readFileSync(PLANTILLA, "utf8");
      const inicio = process.hrtime.bigint();
      const pdf = await motor.compilarPdf({ plantilla, datos, imagenes });
      const milisegundos = Number(process.hrtime.bigint() - inicio) / 1e6;
      return { motor, pdf, milisegundos };
    })();
  }
  return compilacion;
}

// --- Regla: el motor compila la plantilla y devuelve un PDF ---

test("el motor empaquetado compila la plantilla con datos sintéticos y devuelve un PDF (S5, RT-08)", async (t) => {
  const { pdf, milisegundos } = await pdfDelInforme();

  assert.ok(pdf instanceof Uint8Array, "el PDF se devuelve como bytes");
  assert.equal(new TextDecoder().decode(pdf.subarray(0, 5)), "%PDF-");
  // Tres alumnos con foto y datos: un PDF de una sola página vacía pesaría
  // unos cientos de bytes; esto confirma que se ha maquetado algo.
  assert.ok(pdf.length > 10_000, `el PDF parece vacío (${pdf.length} bytes)`);

  // Coste de la compilación: se informa en el test para detectar regresiones
  // de rendimiento (una compilación de varios alumnos debe seguir siendo de
  // segundos, no de minutos).
  t.diagnostic(`compilación de 3 alumnos: ${milisegundos.toFixed(0)} ms; PDF: ${pdf.length} bytes`);
  assert.ok(milisegundos < 20_000, `la compilación ha tardado ${milisegundos.toFixed(0)} ms`);
});

// --- Regla: el PDF imprime los datos y señala lo que falta (S3, RF-17) ---

test("el texto del PDF trae los nombres inventados, la nota media, los datos médicos y «—» en los huecos (S3, RF-17)", async () => {
  const { pdf } = await pdfDelInforme();
  const texto = textoPlanoDelPdf(pdf);

  // Una página de portada y una por alumno.
  assert.equal(textoDelPdf(pdf).length, 4, "portada + una página por alumno");
  assert.ok(texto.includes("1ESOA - MATE1"), "la portada nombra el grupo y la materia");
  assert.ok(texto.includes("3 alumnos"), "la portada cuenta el alumnado del informe");

  assert.ok(texto.includes("Ana Inventada"));
  assert.ok(texto.includes("Bruno Sintético"));
  assert.ok(texto.includes("Carla Ejemplo"));

  // Nota media con su origen (L25, L31): la de Séneca y la calculada.
  assert.ok(texto.includes("7,45"), "la nota media de Séneca, con coma");
  assert.ok(texto.includes("Séneca"), "el origen de la nota de Séneca se ve");
  assert.ok(texto.includes("8,10"));
  assert.ok(texto.includes("calculada"));

  // Datos médicos: solo los del alumno que los tiene, con su pregunta (L38).
  assert.ok(texto.includes("asma inventada"));
  assert.ok(texto.includes("Presenta alergia a medicamentos"));
  assert.equal((texto.match(/asma inventada/gu) || []).length, 1, "los datos médicos no se repiten por página");

  // RF-17: los huecos de Carla se ven «—» (edad, localidad, municipio,
  // expediente y nota media).
  const paginaCarla = textoDelPdf(pdf).find((pagina) => pagina.includes("Carla Ejemplo")) || "";
  const huecos = (paginaCarla.match(/—/gu) || []).length;
  assert.ok(huecos >= 5, `la página de Carla solo tiene ${huecos} «—»`);

  // La fecha de nacimiento no se imprime: S3 pide la edad y lo que no hace
  // falta no viaja al PDF (RP-05, minimización).
  assert.equal(texto.includes("12/03/2011"), false, "la fecha de nacimiento de Ana no se imprime");
  assert.equal(texto.includes("01/09/2010"), false, "la fecha de nacimiento de Bruno no se imprime");
  assert.ok(texto.includes("Edad"), "la edad sí se imprime");

  // El marcas de repetidor solo aparece en la alumna repetidora (L31).
  const paginasRepetidor = textoDelPdf(pdf).filter((pagina) => pagina.includes("Repetidor"));
  assert.equal(paginasRepetidor.length, 1, "«Repetidor» solo en una página");
  assert.ok(paginasRepetidor[0].includes("Carla Ejemplo"));

  // La nacionalidad de la ficha (L56), con su rótulo y el texto inventado.
  assert.ok(texto.includes("Nacionalidad"), "el informe imprime «Nacionalidad»");
  const paginaAna = textoDelPdf(pdf).find((pagina) => pagina.includes("Ana Inventada")) || "";
  assert.ok(paginaAna.replace(/\s+/g, " ").includes("Nacionalidad: País Inventado"), "la nacionalidad va junto a su rótulo");
  assert.ok(
    (textoDelPdf(pdf).find((pagina) => pagina.includes("Bruno Sintético")) || "").replace(/\s+/g, " ").includes("Otro País Inventado")
  );
});

// --- Regla: los tres apartados de L40, siempre, con lo resaltado que pide ---
test("cada alumno lleva «Datos personales», «Datos médicos» (siempre) y «Datos académicos» con el último curso y las no tituladas (S3 L40, L41, L42)", async () => {
  const { pdf } = await pdfDelInforme();
  // El texto de cada página, con los espacios normalizados: las frases largas
  // pueden quedar partidas en dos líneas al envolver dentro de la celda.
  const paginas = textoDelPdf(pdf).map((pagina) => pagina.replace(/\s+/g, " "));
  const paginaDe = (nombre) => paginas.find((pagina) => pagina.includes(nombre)) || "";
  const SIN_MEDICOS = "No consta información médica en Séneca.";
  const NOMBRES = ["Ana Inventada", "Bruno Sintético", "Carla Ejemplo"];
  const APARTADOS = ["Datos personales", "Datos médicos", "Datos académicos"];

  // Los tres apartados, en la página de cada alumno (L40).
  for (const nombre of NOMBRES) for (const apartado of APARTADOS) {
    assert.ok(paginaDe(nombre).includes(apartado), `la página de ${nombre} tiene «${apartado}»`);
  }

  // Sin datos médicos se dice; con ellos no se añade la frase.
  assert.ok(paginaDe("Ana Inventada").includes(SIN_MEDICOS));
  assert.ok(paginaDe("Carla Ejemplo").includes(SIN_MEDICOS));
  assert.equal(paginaDe("Bruno Sintético").includes(SIN_MEDICOS), false, "Bruno sí tiene datos médicos");

  // El último curso realizado, con el curso (que lleva la especialidad), el año
  // académico y el centro (L40, L42); la especialidad del expediente, también (L41).
  assert.ok(textoPlanoDelPdf(pdf).includes("Último curso realizado"));
  assert.ok(paginaDe("Ana Inventada").includes("GM - Informática Inventada"), "la especialidad va en la etiqueta «Curso»");
  assert.ok(paginaDe("Ana Inventada").includes("2024/2025"));
  assert.ok(paginaDe("Bruno Sintético").includes("Ciclo Formativo de Grado Medio"));
  assert.ok(paginaDe("Bruno Sintético").includes("Informática Inventada"));

  // Solo se resalta la enseñanza no titulada: una marca, en la página de quien la tiene (L40).
  const resaltadas = paginas.filter((pagina) => pagina.includes("No tituló"));
  assert.equal(resaltadas.length, 1, "la marca de no titulada aparece una sola vez");
  assert.ok(resaltadas[0].includes("Bruno Sintético"));
});

// --- Regla: la plantilla es un recurso versionado (RF-16) ---

test("la plantilla lleva su versión y solo lee datos de sys.inputs (RF-16, S6)", () => {
  const plantilla = fs.readFileSync(PLANTILLA, "utf8");
  assert.match(plantilla, /^\/\/ plantilla informe-inicial v\d+$/m, "la primera línea declara la versión de la plantilla");
  assert.match(plantilla, /sys\.inputs/);
  assert.match(plantilla, /"Libertinus Serif"/);
  assert.match(plantilla, /paper:\s*"a4"/);
  // Los datos llegan por `sys.inputs` y nada más: sin ficheros ni red.
  assert.equal(/read\(|fetch\(|plugin/.test(plantilla), false);
});

// --- Regla: los apartados se distinguen de los campos (L47) ---

test("la plantilla distingue cada apartado de las etiquetas de campo y el PDF sigue compilando (L47, L40)", async () => {
  const plantilla = fs.readFileSync(PLANTILLA, "utf8");

  // v7: el cambio de esta versión y su motivo (RF-16, L56: la nacionalidad de
  // la ficha). Las versiones anteriores siguen diciendo por qué cambiaron.
  assert.match(plantilla, /^\/\/ plantilla informe-inicial v7$/m);
  assert.match(plantilla, /^\/\/ v7: .*[Nn]acionalidad.*$/m, "la versión dice por qué cambia");
  assert.match(plantilla, /^\/\/ v6: .*Séneca.*$/m, "la versión anterior conserva su motivo");
  assert.match(plantilla, /^\/\/ v5: .*finalización.*$/m, "la versión anterior conserva su motivo");
  assert.match(plantilla, /Finalización/, "la tabla del expediente lleva el año de finalización (L48)");

  // Dos tamaños distintos: el rótulo del apartado, mayor; la etiqueta del
  // campo, menor. Sin esto, «Datos personales» y «Edad» se leerían igual (L47).
  const apartado = /apartado:\s*([\d.]+)pt/.exec(plantilla);
  const campo = /campo:\s*([\d.]+)pt/.exec(plantilla);
  assert.ok(apartado && campo, "la plantilla declara el tamaño de los apartados y el de los campos");
  assert.ok(
    Number(apartado[1]) > Number(campo[1]),
    `el apartado (${apartado[1]}pt) tiene que ser mayor que el campo (${campo[1]}pt)`
  );

  // Los apartados van por su función (rótulo en negrita con banda) y los
  // campos por `dato`, cada uno con su tamaño.
  assert.match(plantilla, /#let apartado\(titulo\)/);
  assert.match(plantilla, /tamano\.apartado/);
  assert.match(plantilla, /tamano\.campo/);
  assert.match(plantilla, /weight: "bold"/);
  assert.equal((plantilla.match(/#apartado\[/g) || []).length, 3, "los tres apartados de L40");
  for (const titulo of ["Datos personales", "Datos médicos", "Datos académicos"]) {
    assert.ok(plantilla.includes(`#apartado[${titulo}]`), `el apartado «${titulo}» va con su función`);
  }

  // Libertinus en redonda y negrita: nada de cursivas (L39).
  assert.equal(/style:\s*"(?:italic|oblique)"|italic\(/.test(plantilla), false);

  // Y el PDF sigue compilando con todo lo que piden S3 y L40.
  const { pdf } = await pdfDelInforme();
  const texto = textoPlanoDelPdf(pdf);
  for (const esperado of [
    "Datos personales",
    "Datos médicos",
    "Datos académicos",
    "Último curso realizado",
    "No consta información médica en Séneca.",
    "Nota media",
    "Edad",
    "Emancipado",
    "Nacionalidad",
    "No tituló",
    "Finalización",
  ]) {
    assert.ok(texto.includes(esperado), `el PDF tiene que seguir diciendo «${esperado}»`);
  }
  assert.equal(textoDelPdf(pdf).length, 4, "portada + una página por alumno");
});

// --- Regla: entre compilaciones no queda nada en memoria (S6) ---

test("el motor no conserva los datos ni las imágenes de la compilación anterior (S6)", async () => {
  const { motor } = await pdfDelInforme();
  const plantilla = fs.readFileSync(PLANTILLA, "utf8");
  const otra = datosParaPlantilla(GRUPO, [{ ...CARLA, id: "dario", ficha: { ...CARLA.ficha, nombreCompleto: "Darío Aislado" }, nota: { valor: "5,00", origen: "calculada", repetidor: false } }]);

  const pdf = await motor.compilarPdf({ plantilla, datos: otra.datos, imagenes: otra.imagenes });
  const texto = textoPlanoDelPdf(pdf);

  assert.ok(texto.includes("Darío Aislado"));
  assert.equal(texto.includes("Ana Inventada"), false, "los nombres de la compilación anterior no se filtran");
  assert.equal(texto.includes("asma inventada"), false, "los datos de salud no se filtran");
  assert.equal(texto.includes("Repetidor"), false);

  // La foto: este documento pide la sombra opaca "/fotos/alumno-1.png" y no
  // recibe ninguna imagen. Si el mapa de sombras de la primera compilación
  // siguiera vivo, compilaría igual; como se ha soltado, Typst no encuentra el
  // fichero y el motor devuelve un error.
  const conFoto = datosParaPlantilla(GRUPO, [{ ...CARLA, id: "ana", foto: PNG }]);
  await assert.rejects(
    () => motor.compilarPdf({ plantilla, datos: conFoto.datos, imagenes: {} }),
    (error) => {
      assert.equal(error instanceof Error, true);
      // Un error accionable y sin datos del alumnado dentro (S6, RF-24).
      assert.equal(/Darío|Carla|Ana|asma|foto\.jsp/.test(error.message), false);
      return true;
    }
  );
});

// --- Regla: los errores de siempre siguen diciendo qué ha pasado (RP-06) ---

// Estos mensajes ya existían y son los que ve el docente: el sustituto de
// `Function` no los cambia (ni los tapa).
test("el motor sigue rechazando lo que no puede usar con su mensaje accionable (RP-06, RF-24)", async () => {
  await assert.rejects(
    () => crearMotor({ wasm: new Uint8Array(0) }),
    /faltan los bytes del compilador/
  );

  const { motor } = await pdfDelInforme();
  await assert.rejects(() => motor.compilarPdf({ plantilla: "" }), /falta la plantilla del informe/);
  await assert.rejects(
    () => motor.compilarPdf({ plantilla: "#set page(\n#esto_no_existe(", datos: { grupo: "1ESOA - MATE1" } }),
    (error) => {
      assert.match(error.message, /No se ha podido generar el PDF del informe\. Vuelve a intentarlo/);
      assert.equal(/esto_no_existe/.test(error.message), false, "el mensaje no copia la plantilla");
      return true;
    }
  );
});
