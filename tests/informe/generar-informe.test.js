"use strict";

// Regla: el «Informe inicial» de un grupo se extrae alumno a alumno con GET en
// serie, pausas y cancelación (T6 de odd/tasks/informe-inicial.md; RF-15,
// RF-17, RF-18, RF-19, RF-21, RP-04, RP-07, RU-01 y RU-04 de REQUISITOS.md).
// Pantallas sintéticas con datos inventados (S8) y `chrome` simulado: ni la
// pestaña ni el navegador se tocan. Un test por regla de la tarea.
// Ejecutar: npm test   (o: node --test tests/informe/generar-informe.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");

const generar = require("../../extension/informe/generar-informe.js");
const plantilla = require("../../extension/informe/datos-plantilla.js");
const sintetico = require("../sintetico/pantallas-seneca.js");

const ORIGEN = "https://seneca.juntadeandalucia.es";
const BASE = `${ORIGEN}/seneca/jsp/acciones/`;
const URLS = {
  lista: BASE + "RegMisAlu",
  ficha: BASE + "DatPersAlum",
  expediente: BASE + "RegExpEleTipExp",
  detalle: BASE + "RegDetExpEle",
  detallePruAcc: BASE + "RegDetExpElePruAcc",
  notas: BASE + "RegNotaMediaExpAlu",
};

const GRUPO = { grupo: "1ESOA", materia: "MATE1" };
const SIN_DATO = "—";

// Solo importan los primeros bytes: los que miran la firma del formato.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02]);

// La pantalla de acceso (RF-18): pide la contraseña, así que la sesión caducó.
const LOGIN = '<!doctype html><html><body><form><input type="text" name="usuario">' +
  '<input type="password" name="clave"></form></body></html>';

// Las dos filas de «Notas medias» de L37, con datos inventados.
const NOTAS = [
  { etiqueta: "Nota media con religión", calculado: "6.10", final: "" },
  { etiqueta: "Nota media sin religión", calculado: "7.45", final: "" },
];

function materia(nombre, calificacion, convocatoria) {
  return {
    grupo: "Grupo A",
    materia: nombre,
    convocatoria: convocatoria === undefined ? "1ª Ordinaria" : convocatoria,
    acs: "N",
    calificacion,
  };
}

// Tres alumnos inventados (nombres, cursos, centros, notas y fotos ficticios).
//   A: repetidor; la media se calcula con el curso del año anterior.
//   B: primer curso de la enseñanza; la media es la de Séneca (sin religión) y
//      su expediente es de pruebas de acceso (`PRUACC=1`, L23).
//   C: una fila de ciclo y otra de bachillerato (especialidad, L42) y una fila
//      «No titula» (L40).
const ALUMNOS = {
  420001: {
    nombre: "Ana",
    apellido1: "Inventada A",
    edad: "15",
    foto: true,
    filas: [
      { tipo: "1", anno: "2023", estudios: "ESO", estado: "Titula", centro: "Centro A Uno" },
      { tipo: "2", anno: "2024", estudios: "4ESO", estado: "*", centro: "Centro A Dos" },
    ],
    detalles: {
      2: [
        {
          tipo: "1",
          curso: "4ESO",
          anno: "2023",
          estado: "Matriculado",
          centro: "Centro A Uno",
          materias: [materia("Matemáticas", "7"), materia("Lengua", "8")],
        },
        {
          tipo: "2",
          curso: "4ESO",
          anno: "2024",
          estado: "Matriculado",
          centro: "Centro A Dos",
          materias: [materia("Matemáticas", "", "")],
        },
      ],
    },
    notas: {},
  },
  420002: {
    nombre: "Berta",
    apellido1: "Inventada B",
    edad: "16",
    foto: false,
    filas: [
      { tipo: "3", anno: "2023", estudios: "ESO", estado: "Titula", centro: "Centro B Uno" },
      {
        tipo: "4",
        anno: "2024",
        estudios: "Bachillerato",
        estado: "*",
        centro: "Centro B Dos",
        pruAcc: true,
      },
    ],
    detalles: {
      4: [
        {
          tipo: "4",
          curso: "1BACH",
          anno: "2024",
          estado: "Matriculado",
          centro: "Centro B Dos",
          materias: [materia("Filosofía", "", "")],
        },
      ],
    },
    notas: { 3: sintetico.notasMediasDeAlumno({ datos: NOTAS }) },
  },
  420003: {
    nombre: "Carla",
    apellido1: "Inventada C",
    edad: "17",
    foto: true,
    filas: [
      {
        tipo: "6",
        anno: "2020",
        estudios: "Ciclo Formativo de Grado Medio",
        estado: "No titula",
        centro: "Centro C Uno",
      },
      { tipo: "7", anno: "2023", estudios: "Bachillerato", estado: "Titula", centro: "Centro C Dos" },
      {
        tipo: "8",
        anno: "2024",
        estudios: "Ciclo Formativo de Grado Superior",
        estado: "*",
        centro: "Centro C Tres",
      },
    ],
    detalles: {
      6: [
        {
          tipo: "6",
          curso: "1.º GM - Informática",
          anno: "2020",
          estado: "Matriculado",
          centro: "Centro C Uno",
          materias: [materia("Sistemas", "6")],
        },
      ],
      7: [
        {
          tipo: "7",
          curso: "1.º BACH - Ciencias",
          anno: "2023",
          estado: "Matriculado",
          centro: "Centro C Dos",
          materias: [materia("Biología", "8")],
        },
      ],
      8: [
        {
          tipo: "8",
          curso: "1.º GS - Informática",
          anno: "2024",
          estado: "Matriculado",
          centro: "Centro C Tres",
          materias: [materia("Programación", "", "")],
        },
      ],
    },
    // La enseñanza anterior no trae tabla de medias: la nota es «—» (RF-17).
    notas: { 7: sintetico.notasMediasDeAlumno({ filas: 0 }) },
  },
};

function paginaDe(url) {
  return url.split("?")[0].slice(BASE.length);
}

function alumnoDe(url) {
  const encontrado = /[?&]X_ALUMNO=(\d+)/.exec(url);
  return encontrado ? encontrado[1] : "";
}

function tipoDe(url) {
  const encontrado = /[?&]X_TIPOEXP=([^&]*)/.exec(url);
  return encontrado ? encontrado[1] : "";
}

function ok(html, estado) {
  return { ok: true, estado: estado === undefined ? 200 : estado, html, motivo: null, error: null };
}

function fichaDe(alumno, opciones) {
  const datos = ALUMNOS[alumno];
  return sintetico.fichaDeAlumno({
    valores: {
      NOMBRE_ALUM: datos.nombre,
      APELLIDO1_ALUM: datos.apellido1,
      APELLIDO2_ALUM: "",
      EDAD: datos.edad,
    },
    hayFoto: datos.foto ? "S" : "N",
    foto: datos.foto ? "../fotos/2024/900123/foto.jpg" : "../fotos/2024/900123/foto.jpg",
    municipios: [{ valor: "01", texto: "Municipio Inventado" }],
    municipio: "01",
    localidades: [{ valor: "0101", texto: "Localidad Inventada" }],
    localidad: "0101",
    ...(opciones || {}),
  });
}

// La respuesta por defecto de cada pantalla, con los datos inventados.
function responder(url, opciones) {
  const ajustes = opciones || {};
  const pagina = paginaDe(url);
  const alumno = alumnoDe(url);
  const datos = ALUMNOS[alumno];

  if (pagina === "RegMisAlu") return ok(ajustes.lista || sintetico.listaDeAlumnos({ alumnos: 3 }));
  if (!datos) return { ok: false, estado: 404, html: "", motivo: "http", error: "Séneca respondió con un error (HTTP 404)." };
  if (pagina === "DatPersAlum") return ok(fichaDe(alumno, ajustes.ficha));
  if (pagina === "RegExpEleTipExp") return ok(sintetico.expedienteDeAlumno({ cursos: datos.filas, alumno }));
  if (pagina === "RegDetExpEle" || pagina === "RegDetExpElePruAcc") {
    const cursos = datos.detalles[tipoDe(url)];
    if (!cursos) return { ok: false, estado: 500, html: "", motivo: "http", error: "Séneca respondió con un error (HTTP 500)." };
    return ok(sintetico.detalleDeExpediente({ cursos }));
  }
  if (pagina === "RegNotaMediaExpAlu") {
    return ok(datos.notas[tipoDe(url)] || sintetico.notasMediasDeAlumno({ filas: 0 }));
  }
  return { ok: false, estado: 404, html: "", motivo: "http", error: "Séneca respondió con un error (HTTP 404)." };
}

// Ejecuta la orquestación con la petición simulada. `pedir` y `pedirImagen`
// pueden devolver una respuesta para ese intento o `undefined` para seguir con
// la de por defecto; nunca se toca el navegador.
async function ejecutar(opciones) {
  const ajustes = opciones || {};
  const pedidos = [];
  const imagenes = [];
  const esperas = [];
  const progreso = [];

  const pedir = async (url) => {
    pedidos.push({ url, pagina: paginaDe(url), alumno: alumnoDe(url), tipo: tipoDe(url) });
    if (ajustes.pedir) {
      const suya = await ajustes.pedir(url, pedidos.length);
      if (suya !== undefined) return suya;
    }
    return responder(url, ajustes);
  };
  const pedirImagen = async (url) => {
    imagenes.push(url);
    if (ajustes.pedirImagen) {
      const suya = await ajustes.pedirImagen(url, imagenes.length);
      if (suya !== undefined) return suya;
    }
    return { ok: true, estado: 200, tipo: "image/png", bytes: PNG, motivo: null, error: null };
  };

  const resultado = await generar.generarInforme({
    grupo: ajustes.grupo || GRUPO,
    direcciones: ajustes.direcciones || (async () => ({ ok: true, frameId: 1, urls: URLS })),
    pedir,
    pedirImagen,
    esperar: async (ms) => {
      esperas.push(ms);
      if (ajustes.alEsperar) await ajustes.alEsperar(esperas.length);
    },
    senal: ajustes.senal,
    alProgreso: (paso) => {
      progreso.push({ ...paso });
      if (ajustes.alProgreso) ajustes.alProgreso(paso);
    },
  });

  return { resultado, pedidos, imagenes, esperas, progreso };
}

function fotoPng() {
  return { ok: true, estado: 200, tipo: "image/png", bytes: PNG, motivo: null, error: null };
}

// --- Regla: el recorrido completo de un grupo ---

test("el informe recorre un grupo de tres alumnos con GET en serie y arma los datos de cada uno (S3, S7, L23, L31, L37, L40, L42)", async () => {
  const { resultado, pedidos, imagenes, progreso } = await ejecutar();

  assert.equal(resultado.ok, true);
  assert.equal(resultado.error, "");
  assert.equal(resultado.cancelado, false);
  assert.equal(resultado.total, 3);
  assert.deepEqual(resultado.incidencias, []);
  assert.deepEqual(resultado.grupo, { grupo: "1ESOA", materia: "MATE1", etiqueta: "1ESOA - MATE1" });

  const [ana, berta, carla] = resultado.alumnos;

  // A: repetidor; la media se calcula con el curso del año anterior (L31).
  assert.equal(ana.ficha.nombreCompleto, "Ana Inventada A");
  assert.equal(ana.ficha.edad, "15");
  assert.deepEqual(ana.nota, { valor: "7,50", origen: "calculada", repetidor: true });
  assert.deepEqual(ana.ultimoCurso, { curso: "4ESO", anno: "2023", centro: "Centro A Uno" });
  assert.deepEqual(ana.expediente, [
    { centro: "Centro A Uno", estudios: "ESO", estado: "Titula", especialidad: "" },
    { centro: "Centro A Dos", estudios: "4ESO", estado: "*", especialidad: "" },
  ]);
  assert.equal(ana.foto instanceof Uint8Array, true);

  // B: primer curso de la enseñanza; la media es la de Séneca (sin religión).
  assert.equal(berta.ficha.nombreCompleto, "Berta Inventada B");
  assert.deepEqual(berta.nota, { valor: "7,45", origen: "seneca", repetidor: false });
  assert.deepEqual(berta.ultimoCurso, { curso: "ESO", anno: "2023", centro: "Centro B Uno" });
  // HAY_FOTO=N: no se pide ninguna imagen.
  assert.equal(berta.foto, null);

  // C: especialidad del ciclo y del bachillerato (L42) y la fila «No titula».
  assert.equal(carla.ficha.nombreCompleto, "Carla Inventada C");
  assert.deepEqual(carla.nota, { valor: SIN_DATO, origen: "ninguna", repetidor: false });
  assert.deepEqual(carla.ultimoCurso, { curso: "1.º BACH - Ciencias", anno: "2023", centro: "Centro C Dos" });
  assert.deepEqual(
    carla.expediente.map((fila) => [fila.estudios, fila.especialidad, fila.estado]),
    [
      ["Ciclo Formativo de Grado Medio", "1.º GM - Informática", "No titula"],
      ["Bachillerato", "1.º BACH - Ciencias", "Titula"],
      ["Ciclo Formativo de Grado Superior", "", "*"],
    ]
  );

  // Lo que ve la plantilla: la nota con su origen, las no tituladas
  // resaltadas y las fotos como sombras con ruta opaca (S6, RF-17).
  const { datos, imagenes: sombras } = plantilla.datosParaPlantilla(
    { etiqueta: "1ESOA - MATE1" },
    resultado.alumnos,
    { fecha: "2026-11-27" }
  );
  assert.equal(datos.total, 3);
  assert.equal(datos.alumnos[0].notaMediaOrigen, "calculada");
  assert.equal(datos.alumnos[1].notaMediaOrigen, "Séneca");
  assert.equal(datos.alumnos[2].expediente[0].noTitula, true);
  assert.deepEqual(Object.keys(sombras), ["/fotos/alumno-1.png", "/fotos/alumno-3.png"]);
  assert.equal(JSON.stringify(datos).includes("Inventada"), true);

  // Progreso: un aviso por alumno, con su posición y el total.
  assert.deepEqual(progreso, [
    { indice: 1, total: 3 },
    { indice: 2, total: 3 },
    { indice: 3, total: 3 },
  ]);

  // Orden exacto de las peticiones: lista, lista del grupo y, por alumno,
  // ficha → expediente → detalle del curso actual → (notas) → (detalles de
  // ciclo/bachillerato). Una sola petición detrás de otra.
  assert.deepEqual(
    pedidos.map((peticion) => peticion.pagina),
    [
      "RegMisAlu",
      "RegMisAlu",
      "DatPersAlum",
      "RegExpEleTipExp",
      "RegDetExpEle",
      "DatPersAlum",
      "RegExpEleTipExp",
      "RegDetExpElePruAcc",
      "RegNotaMediaExpAlu",
      "DatPersAlum",
      "RegExpEleTipExp",
      "RegDetExpEle",
      "RegNotaMediaExpAlu",
      "RegDetExpEle",
      "RegDetExpEle",
    ]
  );
  assert.deepEqual(
    pedidos.map((peticion) => peticion.alumno).filter(Boolean),
    ["420001", "420001", "420001", "420002", "420002", "420002", "420002", "420003", "420003", "420003", "420003", "420003", "420003"]
  );
  // La foto se resuelve contra la ficha y solo se pide si HAY_FOTO=S.
  assert.equal(imagenes.length, 2);
  for (const url of imagenes) assert.equal(url.startsWith(ORIGEN + "/seneca/jsp/fotos/"), true);
});

// --- Regla: el detalle usa RegDetExpElePruAcc con PRUACC=1 (L23) ---

test("el detalle del expediente se pide a RegDetExpElePruAcc cuando la fila trae PRUACC=1 (L23)", async () => {
  const { pedidos } = await ejecutar();
  const detalles = pedidos.filter((peticion) => peticion.pagina.startsWith("RegDetExpEle"));
  const deBerta = detalles.filter((peticion) => peticion.alumno === "420002");
  assert.deepEqual(deBerta.map((peticion) => peticion.pagina), ["RegDetExpElePruAcc"]);
  assert.match(deBerta[0].url, /PRUACC=1/);
  // El resto de expedientes usa la pantalla normal.
  for (const peticion of detalles.filter((candidata) => candidata.alumno !== "420002")) {
    assert.equal(peticion.pagina, "RegDetExpEle");
    assert.match(peticion.url, /PRUACC=0/);
  }
});

// --- Regla: una sola petición en vuelo y pausa entre peticiones (RF-19) ---

test("nunca hay más de una petición en vuelo y entre peticiones se espera PAUSA_MS (RF-19)", async () => {
  let enVuelo = 0;
  let maximo = 0;
  const { resultado, esperas, pedidos, imagenes } = await ejecutar({
    pedir: async (url) => {
      enVuelo += 1;
      maximo = Math.max(maximo, enVuelo);
      await new Promise((listo) => setTimeout(listo, 1));
      enVuelo -= 1;
      return responder(url);
    },
    pedirImagen: async () => {
      enVuelo += 1;
      maximo = Math.max(maximo, enVuelo);
      await new Promise((listo) => setTimeout(listo, 1));
      enVuelo -= 1;
      return fotoPng();
    },
  });

  assert.equal(resultado.ok, true);
  assert.equal(maximo, 1, "dos peticiones a la vez rompen RP-07 y RF-19");
  assert.equal(generar.PAUSA_MS, 400);
  assert.ok(esperas.length >= 1);
  for (const ms of esperas) assert.equal(ms, generar.PAUSA_MS);
  // La pausa va entre petición y petición: una menos que peticiones.
  assert.equal(esperas.length, pedidos.length + imagenes.length - 1);
});

// --- Regla: cancelar detiene las peticiones (RF-23, RU-04) ---

test("Cancelar detiene el informe entre peticiones, no pide más y no genera nada (RF-23, RU-04)", async () => {
  const control = new AbortController();
  const { resultado, pedidos } = await ejecutar({
    senal: control.signal,
    alProgreso: (paso) => {
      if (paso.indice === 2) control.abort();
    },
  });

  assert.equal(resultado.ok, false);
  assert.equal(resultado.cancelado, true);
  assert.equal(resultado.motivo, "cancelado");
  assert.match(resultado.error, /No se ha generado ningún PDF/);
  // El primero se leyó entero; el segundo no llegó a pedir nada.
  assert.ok(pedidos.some((peticion) => peticion.alumno === "420001"));
  assert.equal(pedidos.filter((peticion) => peticion.alumno === "420002").length, 0);
});

// --- Regla: la sesión caducada para todo (RF-18) ---

test("si una respuesta es la pantalla de acceso, el informe para con el mensaje de RF-18 y no pide nada más", async () => {
  const { resultado, pedidos } = await ejecutar({
    pedir: async (url) => {
      if (paginaDe(url) === "RegExpEleTipExp" && alumnoDe(url) === "420002") return ok(LOGIN);
      return undefined;
    },
  });

  assert.equal(resultado.ok, false);
  assert.equal(resultado.cancelado, false);
  assert.equal(resultado.motivo, "sesion");
  // L45: sin PDF parcial; se dice que no se ha podido generar, por qué y qué hacer.
  assert.match(resultado.error, /^No se ha podido generar el PDF porque tu sesión de Séneca ha caducado\./);
  assert.match(resultado.error, /Vuelve a entrar en Séneca e inténtalo de nuevo/);
  // Ni el tercer alumno ni nada más: la tarea se detiene en seco.
  assert.equal(pedidos.filter((peticion) => peticion.alumno === "420003").length, 0);
});

// --- Regla: la pestaña de Séneca cerrada o cambiada para todo (RU-01) ---

test("si se cierra la pestaña de Séneca el informe para con un mensaje claro y no sigue", async () => {
  const MENSAJE = "Se ha cerrado la pestaña de Séneca. Vuelve a abrirla y repite la tarea.";
  const { resultado, pedidos } = await ejecutar({
    pedir: async (url) =>
      paginaDe(url) === "RegExpEleTipExp"
        ? { ok: false, estado: 0, html: "", motivo: "pestana", error: MENSAJE }
        : undefined,
  });

  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, "pestana");
  assert.equal(resultado.error, MENSAJE);
  assert.equal(pedidos.filter((peticion) => peticion.alumno === "420002").length, 0);
});

// --- Regla: dos reintentos y luego «—» sin parar el informe (RF-19, RF-17) ---

test("una petición fallida se reintenta dos veces; si no hay forma, ese alumno va con «—» y el resto sigue (RF-19, RF-17)", async () => {
  const { resultado, pedidos } = await ejecutar({
    pedir: async (url) =>
      paginaDe(url) === "DatPersAlum" && alumnoDe(url) === "420002"
        ? { ok: false, estado: 0, html: "", motivo: "red", error: "No se pudo pedir la pantalla de Séneca (sin respuesta)." }
        : undefined,
  });

  const intentos = pedidos.filter(
    (peticion) => peticion.pagina === "DatPersAlum" && peticion.alumno === "420002"
  );
  assert.equal(intentos.length, 3, "la petición inicial y dos reintentos como máximo");
  assert.equal(generar.REINTENTOS, 2);

  // El informe sigue y el alumno que falla queda señalado, no inventado.
  assert.equal(resultado.ok, true);
  assert.equal(resultado.total, 3);
  assert.deepEqual(resultado.incidencias, [{ posicion: 2 }]);
  const berta = resultado.alumnos[1];
  assert.equal(berta.ficha.nombreCompleto, undefined);
  assert.equal(berta.edad, undefined);
  assert.deepEqual(berta.nota, { valor: SIN_DATO, origen: "ninguna", repetidor: false });

  // El tercero sí se lee.
  assert.equal(resultado.alumnos[2].ficha.nombreCompleto, "Carla Inventada C");

  // El aviso dice la posición y cuántos son; nunca el nombre.
  const aviso = generar.mensajeIncidencias(resultado.incidencias, resultado.total);
  assert.match(aviso, /posición 2 de 3/);
  assert.match(aviso, /«—»/);
  assert.equal(aviso.includes("Inventada"), false);
});

// --- Regla: la foto, solo de Séneca y solo si es una imagen (S6, L13) ---

test("la foto solo se pide si su dirección es de Séneca y solo se usa si la respuesta es una imagen (S6, L13)", async () => {  const unaSola = { lista: sintetico.listaDeAlumnos({ alumnos: 1 }) };

  // 1) Un src de otro origen no se pide: no se envía nada fuera de Séneca.
  const ajeno = await ejecutar({
    ...unaSola,
    ficha: { foto: "https://ejemplo.com/foto.jpg" },
  });
  assert.equal(ajeno.imagenes.length, 0);
  assert.equal(ajeno.resultado.alumnos[0].foto, null);

  // 2) Séneca contesta algo que no es una imagen: se descarta sin ruido.
  const noImagen = await ejecutar({
    ...unaSola,
    pedirImagen: async () => ({ ok: true, estado: 200, tipo: "text/html", bytes: new Uint8Array([1, 2, 3]), motivo: null, error: null }),
  });
  assert.equal(noImagen.imagenes.length, 1);
  assert.equal(noImagen.resultado.alumnos[0].foto, null);
  assert.equal(noImagen.resultado.error, "");

  // 3) Una imagen de Séneca se queda en memoria.
  const buena = await ejecutar(unaSola);
  assert.equal(buena.imagenes.length, 1);
  assert.equal(buena.imagenes[0].includes("/seneca/jsp/fotos/"), true);
  assert.deepEqual(buena.resultado.alumnos[0].foto, PNG);
});

// --- Regla: la foto se reconoce por su tipo o por su firma (L47) ---

// Firmas de los formatos que puede servir Séneca (los primeros bytes bastan).
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c,
]);
const HTML = new Uint8Array(Buffer.from("<!doctype html><html><body>hola</body></html>", "latin1"));

function respuestaFoto(tipo, bytes) {
  return { ok: true, estado: 200, tipo, bytes, motivo: null, error: null };
}

test("la foto se acepta por su tipo o por su firma: Séneca puede contestar application/octet-stream o sin tipo (L47)", async () => {
  const unaSola = { lista: sintetico.listaDeAlumnos({ alumnos: 1 }) };
  const conFoto = (tipo, bytes) =>
    ejecutar({ ...unaSola, pedirImagen: async () => respuestaFoto(tipo, bytes) });

  // application/octet-stream con la firma de un JPEG: es la foto y se usa.
  const octet = await conFoto("application/octet-stream", JPEG);
  assert.equal(octet.imagenes.length, 1);
  assert.deepEqual(octet.resultado.alumnos[0].foto, JPEG);

  // Sin tipo (`""`) también manda la firma; y vale cualquier formato conocido.
  for (const bytes of [JPEG, PNG, GIF, WEBP]) {
    const sinTipo = await conFoto("", bytes);
    assert.deepEqual(sinTipo.resultado.alumnos[0].foto, bytes, `la firma ${bytes[0]} tiene que valer sin tipo`);
  }

  // Una respuesta que dice image/* se acepta aunque la firma no se reconozca
  // (el formato lo decide luego el motor, que es quien lo entiende).
  const diceImagen = await conFoto("image/jpeg", new Uint8Array([1, 2, 3, 4]));
  assert.deepEqual(diceImagen.resultado.alumnos[0].foto, new Uint8Array([1, 2, 3, 4]));

  // Un cuerpo HTML no es una imagen, ni con tipo genérico ni sin tipo.
  for (const tipo of ["text/html", "text/html;charset=ISO-8859-1", "application/octet-stream", ""]) {
    const html = await conFoto(tipo, HTML);
    assert.equal(html.resultado.alumnos[0].foto, null, `un cuerpo HTML con tipo «${tipo}» no es una foto`);
    assert.equal(html.resultado.error, "");
  }

  // Una foto enorme no se queda en memoria (tope de 5 MB).
  const enorme = new Uint8Array(generar.MAX_BYTES_FOTO + 1);
  enorme.set([0xff, 0xd8, 0xff], 0);
  const grande = await conFoto("image/jpeg", enorme);
  assert.equal(grande.resultado.alumnos[0].foto, null);
  assert.equal(grande.resultado.ok, true, "una foto demasiado grande no tumba el informe");
});

test("la dirección de la foto se descodifica antes de resolverla contra la ficha (L47, L21)", async () => {
  // El `src` real es relativo, con consulta y con entidades HTML (`&amp;` y
  // `&#38;`): sin descodificarlas, «#» abre el fragmento y la consulta se pierde.
  const ficha = fichaDe("420001").replace(
    /src="[^"]*"/,
    'src="../fotos/2024/900123/foto.jsp?x=1&amp;y=2&#38;z=3"'
  );
  const { resultado, imagenes } = await ejecutar({
    lista: sintetico.listaDeAlumnos({ alumnos: 1 }),
    pedir: async (url) => (paginaDe(url) === "DatPersAlum" ? ok(ficha) : undefined),
  });

  assert.equal(resultado.ok, true);
  assert.equal(imagenes.length, 1);
  assert.equal(imagenes[0], `${ORIGEN}/seneca/jsp/fotos/2024/900123/foto.jsp?x=1&y=2&z=3`);
  assert.equal(/&amp;|&#38;/.test(imagenes[0]), false);
});

// --- Regla: un detalle opcional que falla no vacía al alumno (R3-002, A3) ---

test("si falla el detalle del expediente solo se quedan sin dato la media, el último curso y la especialidad (R3-002, A3, RF-17)", async () => {
  const { resultado } = await ejecutar({
    pedir: async (url) =>
      paginaDe(url).startsWith("RegDetExpEle") && alumnoDe(url) === "420001"
        ? { ok: false, estado: 500, html: "", motivo: "http", error: "Séneca respondió con un error (HTTP 500)." }
        : undefined,
  });

  assert.equal(resultado.ok, true);
  assert.deepEqual(resultado.incidencias, [], "el alumno se ha leído: no es una incidencia");

  const ana = resultado.alumnos[0];
  // Lo que no depende del detalle sigue entero: los datos personales, la foto
  // y el expediente.
  assert.equal(ana.ficha.nombreCompleto, "Ana Inventada A");
  assert.equal(ana.ficha.edad, "15");
  assert.equal(ana.foto instanceof Uint8Array, true);
  assert.equal(ana.expediente.length, 2);
  assert.deepEqual(ana.expediente.map((fila) => [fila.centro, fila.estudios, fila.estado]), [
    ["Centro A Uno", "ESO", "Titula"],
    ["Centro A Dos", "4ESO", "*"],
  ]);

  // Lo único que se degrada es lo que solo vive en el detalle (L40, RF-17).
  assert.deepEqual(ana.nota, { valor: SIN_DATO, origen: "ninguna", repetidor: false });
  assert.deepEqual(ana.ultimoCurso, {});
  for (const fila of ana.expediente) assert.equal(fila.especialidad, "");

  // Los demás alumnos se leen completos.
  assert.equal(resultado.alumnos[2].ficha.nombreCompleto, "Carla Inventada C");
  assert.deepEqual(resultado.alumnos[2].expediente.map((fila) => fila.especialidad), [
    "1.º GM - Informática",
    "1.º BACH - Ciencias",
    "",
  ]);
});

// --- Regla: el nombre del archivo (RF-21) ---

test("el nombre del archivo lleva grupo, materia y fecha y no tiene caracteres prohibidos (RF-21)", () => {
  assert.equal(
    generar.nombreDeArchivo({ grupo: "1ESOA", materia: "MATE1", fecha: new Date(2026, 10, 27) }),
    "Informe inicial - 1ESOA - MATE1 - 2026-11-27.pdf"
  );
  assert.equal(
    generar.nombreDeArchivo({ grupo: "1E/S:O A", materia: 'MA"TE1', fecha: "2026-11-27" }),
    "Informe inicial - 1E-S-O A - MA-TE1 - 2026-11-27.pdf"
  );
  // Sin grupo no se inventa un nombre: se señala (RF-17).
  assert.equal(generar.nombreDeArchivo({ grupo: "", materia: "", fecha: "2026-11-27" }), "Informe inicial - 2026-11-27.pdf");
});

// --- Regla: el texto del progreso y de las incidencias (RU-01, RU-04) ---

test("el progreso y los avisos se dicen en español llano y sin nombres (RU-01, S6)", () => {
  assert.equal(generar.textoDeProgreso({ indice: 7, total: 26 }), "Alumno 7 de 26…");
  assert.equal(generar.textoDeProgreso({ indice: 1, total: 1 }), "Alumno 1 de 1…");
  assert.equal(generar.textoDeProgreso(null), generar.TEXTO_PREPARANDO);

  assert.equal(generar.mensajeIncidencias([], 3), "");
  const uno = generar.mensajeIncidencias([{ posicion: 3 }], 26);
  assert.match(uno, /1 alumno/);
  assert.match(uno, /posición 3 de 26/);
  assert.match(uno, /«—»/);
  const dos = generar.mensajeIncidencias([{ posicion: 1 }, { posicion: 2 }], 3);
  assert.match(dos, /2 alumnos/);
  assert.match(dos, /posiciones 1 y 2 de 3/);
});

// --- Regla: nada se guarda en el almacenamiento de la extensión (S6, RP-04) ---

test("el informe no escribe nada en el almacenamiento ni abre pestañas (S6, RP-04, RP-05)", async () => {
  const escrituras = [];
  const original = globalThis.chrome;
  globalThis.chrome = {
    storage: {
      local: {
        async get() {
          return {};
        },
        async set(valor) {
          escrituras.push(valor);
        },
        async clear() {
          escrituras.push("clear");
        },
        async remove(clave) {
          escrituras.push(clave);
        },
      },
    },
    tabs: {
      async create(opciones) {
        escrituras.push(opciones);
      },
    },
    runtime: { getURL: (ruta) => ruta },
  };

  try {
    const { resultado } = await ejecutar();
    assert.equal(resultado.ok, true);
  } finally {
    if (original === undefined) delete globalThis.chrome;
    else globalThis.chrome = original;
  }

  assert.deepEqual(escrituras, [], "los datos del alumnado solo viven en memoria");
});

// --- Regla: cuatro pantallas de siempre y dos del detalle que pueden faltar
// (A3; RF-17, RU-01) ---

test("sin la dirección del detalle el informe sigue y solo se queda sin media, último curso ni especialidad (RF-17)", async () => {
  const urls = { lista: URLS.lista, ficha: URLS.ficha, expediente: URLS.expediente, notas: URLS.notas };
  const { resultado, pedidos } = await ejecutar({ direcciones: async () => ({ ok: true, frameId: 1, urls }) });

  assert.equal(resultado.ok, true);
  assert.equal(resultado.total, 3);
  assert.deepEqual(resultado.incidencias, []);

  // Las pantallas de siempre sí están: los datos personales y el expediente.
  assert.equal(resultado.alumnos[0].ficha.nombreCompleto, "Ana Inventada A");
  assert.equal(resultado.alumnos[0].expediente.length, 2);
  assert.equal(resultado.alumnos[0].foto instanceof Uint8Array, true);

  // Lo único que se queda sin dato es lo que solo vive en el detalle: la
  // media, el último curso y la especialidad, siempre con «—» (RF-17).
  for (const alumno of resultado.alumnos) {
    assert.deepEqual(alumno.nota, { valor: SIN_DATO, origen: "ninguna", repetidor: false });
    assert.deepEqual(alumno.ultimoCurso, {});
    for (const fila of alumno.expediente) assert.equal(fila.especialidad, "");
  }

  // No se pide el detalle que no se sabe componer ni «Notas medias» a ciegas.
  assert.deepEqual(
    pedidos.filter((peticion) => peticion.pagina.startsWith("RegDetExpEle")),
    []
  );
  assert.deepEqual(
    pedidos.filter((peticion) => peticion.pagina === "RegNotaMediaExpAlu"),
    []
  );
});

test("solo las cuatro pantallas de siempre son obligatorias; si falta una, para y la nombra (A3, RU-01)", async () => {
  const ruta = require("../../extension/seneca/ruta-alumno.js");
  assert.deepEqual(generar.OBLIGATORIAS, ["RegMisAlu", "DatPersAlum", "RegExpEleTipExp", "RegNotaMediaExpAlu"]);
  assert.deepEqual(
    generar.NOMBRES.slice().sort(),
    generar.OBLIGATORIAS.concat(["RegDetExpEle", "RegDetExpElePruAcc"]).sort()
  );

  const menu = (nombres) => ({
    frameId: 2,
    result: {
      base: BASE,
      origen: ORIGEN,
      menu: true,
      urls: Object.fromEntries(nombres.map((nombre) => [nombre, `../acciones/${nombre}?rndval=1`])),
      error: "",
    },
  });

  // Si Séneca no sabe componer las dos del detalle, la ruta sigue valiendo.
  const sinDetalle = ruta.urlsResueltas(menu(generar.OBLIGATORIAS), generar.NOMBRES, generar.OBLIGATORIAS);
  assert.equal(sinDetalle.ok, true);
  assert.deepEqual(sinDetalle.faltan.slice().sort(), ["RegDetExpEle", "RegDetExpElePruAcc"]);

  // Si falta una de las cuatro de siempre, no vale y se sabe cuál.
  const sinFicha = ruta.urlsResueltas(
    menu(generar.OBLIGATORIAS.filter((nombre) => nombre !== "DatPersAlum")),
    generar.NOMBRES,
    generar.OBLIGATORIAS
  );
  assert.equal(sinFicha.ok, false);
  assert.deepEqual(sinFicha.faltan.slice().sort(), ["DatPersAlum", "RegDetExpEle", "RegDetExpElePruAcc"]);

  // El aviso nombra las pantallas que faltan, nunca datos del alumnado.
  assert.match(generar.avisoDePantallas(["DatPersAlum"]), /«Ficha del alumno»/);
  assert.match(generar.avisoDePantallas(["DatPersAlum", "RegExpEleTipExp"]), /«Ficha del alumno» y «Expediente»/);
  assert.equal(generar.avisoDePantallas(["DatPersAlum"]), generar.avisoDePantallas(["DatPersAlum"]));

  // Y la orquestación para en seco, sin pedir nada.
  const { resultado, pedidos } = await ejecutar({
    direcciones: async () => ({
      ok: true,
      frameId: 1,
      urls: { ficha: URLS.ficha, expediente: URLS.expediente, detalle: URLS.detalle, detallePruAcc: URLS.detallePruAcc, notas: URLS.notas },
    }),
  });
  assert.equal(resultado.ok, false);
  assert.equal(resultado.motivo, "direcciones");
  assert.match(resultado.error, /«Alumnado del grupo»/);
  assert.match(resultado.error, /Vuelve|Abre/);
  assert.match(resultado.error, /No se ha generado ningún PDF/);
  assert.equal(resultado.error.includes("Inventada"), false);
  assert.deepEqual(pedidos, [], "sin las cuatro pantallas de siempre no se pide nada");
});

// --- Regla: el año académico se lee de su texto (A4; L29, L31) ---

test("la media del curso anterior se calcula también con el año en «2022/2023» o «2022-23» (A4, L29, L31)", async () => {
  const detalle = (annoAnterior, annoActual) =>
    sintetico.detalleDeExpediente({
      cursos: [
        {
          tipo: "1",
          curso: "4ESO",
          anno: annoAnterior,
          estado: "Matriculado",
          centro: "Centro A Uno",
          materias: [materia("Matemáticas", "7"), materia("Lengua", "8")],
        },
        {
          tipo: "2",
          curso: "4ESO",
          anno: annoActual,
          estado: "Matriculado",
          centro: "Centro A Dos",
          materias: [materia("Matemáticas", "", "")],
        },
      ],
    });

  const calcular = async (annoAnterior, annoActual) => {
    const { resultado } = await ejecutar({
      pedir: async (url) =>
        paginaDe(url) === "RegDetExpEle" && alumnoDe(url) === "420001"
          ? ok(detalle(annoAnterior, annoActual))
          : undefined,
    });
    return resultado.alumnos[0];
  };

  // Primer año con barra y segundo con guion: se toma el primer año de cuatro
  // cifras del texto, así que el curso anterior es el del año anterior.
  const conBarra = await calcular("2022/2023", "2023/2024");
  assert.deepEqual(conBarra.nota, { valor: "7,50", origen: "calculada", repetidor: true });
  assert.equal(conBarra.ultimoCurso.anno, "2022/2023");
  assert.equal(conBarra.ultimoCurso.curso, "4ESO");

  const conGuion = await calcular("2022-23", "2023-24");
  assert.deepEqual(conGuion.nota, { valor: "7,50", origen: "calculada", repetidor: true });
  assert.equal(conGuion.ultimoCurso.anno, "2022-23");
});
