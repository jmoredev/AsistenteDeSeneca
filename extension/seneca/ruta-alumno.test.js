"use strict";

// Diagnóstico en vivo de la ruta por alumno (T10, S6 y S7 de
// odd/tasks/informe-inicial.md; RF-15, RF-19 y RP-07 de REQUISITOS.md).
// Se prueban las partes puras con pantallas sintéticas del generador
// (`tests/sintetico/pantallas-seneca.js`: datos inventados, S8) y la
// orquestación con `chrome.scripting` simulado: ni la pestaña ni el navegador
// se tocan. Un test por regla de la tarea.
// Ejecutar: npm test   (o: node --test extension/seneca/ruta-alumno.test.js)

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const ruta = require("./ruta-alumno.js");
const sintetico = require("../../tests/sintetico/pantallas-seneca.js");

const ORIGEN = "https://seneca.juntadeandalucia.es";
const BASE = `${ORIGEN}/seneca/jsp/portal/`;
const BASE_FOTO = `${ORIGEN}/`;

// --- Regla: el grupo guardado se casa por el TEXTO de la opción ---

test("el grupo guardado se casa por el texto de la opción, no por su posición (L17, S6)", () => {
  const html = sintetico.listaDeAlumnos();

  const octavo = ruta.opcionDeGrupo(html, { grupo: "4ESOY", materia: "MUSI1" });
  assert.deepEqual(octavo, { cuantas: sintetico.GRUPOS.length, indice: 8, valor: "7008" });

  // «4ESOX - MUSI1» comparte materia: no vale por materia sola.
  assert.equal(ruta.opcionDeGrupo(html, { grupo: "4ESOX", materia: "MUSI1" }).indice, 7);

  // El que no está lo dice sin copiar el texto de las opciones.
  const falta = ruta.opcionDeGrupo(html, { grupo: "9ZZZ", materia: "MUSI1" });
  assert.deepEqual(falta, { cuantas: sintetico.GRUPOS.length, error: ruta.SIN_GRUPO });
  assert.equal(JSON.stringify(falta).includes("MATE1"), false);

  // Sin el desplegable tampoco se inventa nada.
  assert.deepEqual(ruta.opcionDeGrupo(sintetico.listaDeAlumnos({ sinOferta: true }), { grupo: "1ESOA", materia: "MATE1" }), {
    cuantas: 0,
    error: "No encuentro el desplegable «X_OFERTAMATRIG».",
  });
});

// --- Regla: extracción de los parámetros OpEmergente ---

test("los parámetros OpEmergente se extraen con su valor sin escapar (L18, L23)", () => {
  const { filas, emergentes } = ruta.filasDeLista(sintetico.listaDeAlumnos({ alumnos: 2 }));

  assert.equal(filas, 2);
  assert.deepEqual(
    emergentes.map((e) => e.nombre),
    ["OpEmergente1", "OpEmergente2"]
  );
  // El valor del atributo llega con &amp; y se entrega utilizable en una URL.
  assert.equal(emergentes[0].valor.startsWith("X_MATRICULA=900001&X_ALUMNO=420001&"), true);
  assert.equal(emergentes[0].valor.includes("&amp;"), false);
  // Y se cuenta la fila del encabezado como lo que es: no hay filas si no las hay.
  assert.equal(ruta.filasDeLista(sintetico.listaDeAlumnos({ alumnos: 0 })).filas, 0);
});

// --- Regla: en la lista solo cuentan las filas de datos ---

test("la lista del grupo cuenta solo filas de datos: la cabecera también lleva class menuContextual pero solo trae th (L33, L34)", () => {
  // Tres filas de alumnado más la fila de cabecera: tres, no cuatro.
  const { filas, emergentes } = ruta.filasDeLista(sintetico.listaDeAlumnos({ alumnos: 3 }));
  assert.equal(filas, 3);
  assert.equal(emergentes.length, 3);

  // Sin alumnado solo queda la cabecera, que no es una fila de datos.
  assert.equal(ruta.filasDeLista(sintetico.listaDeAlumnos({ alumnos: 0 })).filas, 0);
});

// --- Regla: ALU_UNI y los parámetros de cada paso ---

test("ALU_UNI es S si el valor de la oferta contiene «-» y N si no; los parámetros van en el orden de Séneca (L18, L23)", () => {
  assert.equal(ruta.aluUniDe("7001-1ESOA"), "S");
  assert.equal(ruta.aluUniDe("7002"), "N");
  assert.equal(ruta.aluUniDe(""), "N");

  assert.equal(ruta.parametrosDeLista({ valor: "7001-1ESOA", cAnno: "2024" }), "X_OFERTAMATRIG=7001-1ESOA&C_ANNO=2024");

  assert.equal(
    ruta.parametrosDeFicha({
      aluUni: ruta.aluUniDe("7001-1ESOA"),
      cAnno: "2024",
      emergente: { nombre: "OpEmergente1", valor: "X_MATRICULA=900001&X_ALUMNO=420001" },
    }),
    "ALU_UNI=S&NOMBRE_PARAMS_ADICIONALES_=ALU_UNI&C_ANNO=2024&NOMBRE_PARAMS_ADICIONALES_=C_ANNO" +
      "&X_MATRICULA=900001&X_ALUMNO=420001"
  );

  // El curso sale del desplegable que ya viene marcado en la pantalla.
  assert.deepEqual(ruta.cAnnoSeleccionado(sintetico.listaDeAlumnos()), { valor: "2024" });
  assert.equal(ruta.cAnnoSeleccionado("<p>nada</p>").error, "No encuentro el desplegable «C_ANNO».");

  // Los parámetros se añaden a la dirección que dio Séneca, con «?» o «&».
  assert.equal(ruta.conParametros(`${ORIGEN}/seneca/jsp/acciones/RegMisAlu?rndval=1`, "A=1"), `${ORIGEN}/seneca/jsp/acciones/RegMisAlu?rndval=1&A=1`);
  assert.equal(ruta.conParametros(`${ORIGEN}/seneca/jsp/acciones/RegMisAlu`, "A=1"), `${ORIGEN}/seneca/jsp/acciones/RegMisAlu?A=1`);
  assert.equal(ruta.conParametros(`${ORIGEN}/x`, ""), `${ORIGEN}/x`);
});

// --- Regla: el informe de la ficha son booleanos, nunca valores ---

test("la ficha informa solo de qué campos están (booleanos), nunca de sus valores (S6)", () => {
  const completo = ruta.presenciaFicha(sintetico.fichaDeAlumno());

  assert.equal(completo.login, false);
  assert.deepEqual(
    completo.campos.map((campo) => campo.nombre),
    [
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
    ]
  );
  for (const campo of completo.campos) {
    assert.deepEqual(Object.keys(campo), ["nombre", "presente"]);
    assert.equal(typeof campo.presente, "boolean");
    assert.equal(campo.presente, true);
  }
  assert.equal(completo.presentes, 16);

  // Lo que falta se informa como false, sin más texto.
  const parcial = ruta.presenciaFicha(sintetico.fichaDeAlumno({ faltan: ["EDAD", "T_RESPUESTA_3", "HAY_FOTO"] }));
  assert.deepEqual(
    parcial.campos.filter((campo) => !campo.presente).map((campo) => campo.nombre),
    ["EDAD", "T_RESPUESTA_3", "HAY_FOTO"]
  );
  assert.equal(parcial.presentes, 13);

  // La pantalla de acceso se reconoce para parar (RF-18).
  assert.equal(ruta.presenciaFicha('<form><input type="password" name="pwd"></form>').login, true);
});

// --- Regla: de la foto solo se informa de la FORMA de su src ---

test("de la foto solo se informa de la forma de su src, nunca de la dirección (L21, S6)", () => {
  const ficha = ruta.presenciaFicha(sintetico.fichaDeAlumno());
  assert.deepEqual(ficha.foto, { presente: true, forma: "relativa /fotos/<n>/<n>/foto.jpg" });

  // Nunca un número de expediente, un nombre ni una consulta.
  assert.equal(/\d/.test(ficha.foto.forma), false);
  assert.equal(ficha.foto.forma.includes("900123"), false);

  assert.equal(
    ruta.formaDeSrc(`${ORIGEN}/fotos/2024/900123/foto.jpg?X_ALUMNO=420001`),
    "absoluta /fotos/<n>/<n>/foto.jpg"
  );
  assert.equal(ruta.formaDeSrc("fotos/BBBBBBBBBBBBBBBBBBBB/1.jpg"), "relativa /fotos/<texto>/<n>.jpg");
  assert.equal(ruta.formaDeSrc(""), "sin dirección");

  // Sin imagen en la pantalla se dice que no está, sin inventar una forma.
  assert.deepEqual(ruta.presenciaFicha(sintetico.fichaDeAlumno({ foto: null })).foto, {
    presente: false,
    forma: "",
  });
});

test("la forma del src de la foto no deja escapar un nombre del alumnado (S6, RP-05)", () => {
  assert.equal(ruta.formaDeSrc("../fotos/MARIANOMBRE.jpg"), "relativa /fotos/<texto>.jpg");
  assert.equal(ruta.formaDeSrc("/fotos/GARCIA/1.jpg"), "relativa /fotos/<texto>/<n>.jpg");
  assert.equal(ruta.formaDeSrc("/seneca/imagenes/fotoAlumno.jpg").includes("fotoAlumno"), false);
  assert.equal(ruta.formaDeSrc("/x/Ana.jpg").includes("Ana"), false);
});

// --- Regla: la fila del expediente de la enseñanza anterior ---

test("las filas del expediente son las filas de datos de su tabla y se emparejan por índice con los OpEmergente de fuera (L34)", () => {
  const html = sintetico.expedienteDeAlumno();
  const { filas, renglones, emergentes } = ruta.filasDeExpediente(html);

  // La tabla tiene cabecera + 5 filas de datos y hay 5 OpEmergente fuera.
  assert.equal(renglones, 5);
  assert.equal(emergentes, 5);
  assert.deepEqual(
    filas.map((fila) => fila.cAnno),
    ["2016", "2017", "2019", "2022", "2024"]
  );
  // La fila k va con `OpEmergentek`, y el curso se lee del valor de ese campo.
  assert.deepEqual(
    filas.map((fila) => fila.emergente.nombre),
    ["OpEmergente1", "OpEmergente2", "OpEmergente3", "OpEmergente4", "OpEmergente5"]
  );
  assert.deepEqual(
    filas.map((fila) => fila.posicion),
    [1, 2, 3, 4, 5]
  );
  assert.equal(filas[0].emergente.valor.includes("C_ANNO=2016"), true);

  // Con solo la cabecera no hay filas de datos ni cursos inventados.
  assert.deepEqual(ruta.filasDeExpediente(sintetico.expedienteDeAlumno({ cursos: [] })), {
    filas: [],
    renglones: 0,
    emergentes: 0,
  });

  // El X_ALUMNO oculto de la pantalla acompaña al OpEmergente elegido.
  assert.equal(ruta.valorOculto(html, "X_ALUMNO"), "420001");
  assert.equal(ruta.valorOculto(html, "T_ALUMNO"), "");
});

// --- Regla: cuál de las filas del expediente se usa ---

test("se elige la fila más reciente anterior al curso actual, la última si empatan, y sin fila se informa (L34)", () => {
  const { filas } = ruta.filasDeExpediente(sintetico.expedienteDeAlumno());

  // La última fila es la enseñanza que se cursa y no vale; la anterior sí.
  const elegida = ruta.elegirEnsenanzaAnterior(filas, "2024");
  assert.equal(elegida.fila.cAnno, "2022");
  assert.equal(elegida.fila.emergente.nombre, "OpEmergente4");
  assert.equal(elegida.posicion, 4);

  // Dos matrículas del mismo año (L30): con empate cuenta la última.
  const empatadas = ruta.filasDeExpediente(
    sintetico.expedienteDeAlumno({
      cursos: [
        { anno: "2016", tipo: "1" },
        { anno: "2020", tipo: "2" },
        { anno: "2022", tipo: "3" },
        { anno: "2022", tipo: "4" },
        { anno: "2024", tipo: "5" },
      ],
    })
  );
  const conEmpate = ruta.elegirEnsenanzaAnterior(empatadas.filas, "2024");
  assert.equal(conEmpate.fila.cAnno, "2022");
  assert.equal(conEmpate.fila.emergente.nombre, "OpEmergente4");
  assert.equal(conEmpate.posicion, 4);

  // Sin ninguna fila anterior al curso actual se dice, no se usa la primera.
  assert.deepEqual(ruta.elegirEnsenanzaAnterior(filas, "2016"), { error: ruta.SIN_ENSENANZA_ANTERIOR });
});

// --- Regla: detección de la tabla de «Notas medias» ---

test("se reconoce la tabla de notas medias por sus tres cabeceras (L26)", () => {
  assert.deepEqual(ruta.notasMedias(sintetico.notasMediasDeAlumno()), {
    encontrada: true,
    cabeceras: 3,
    filas: 1,
    faltan: [],
  });
  assert.deepEqual(ruta.notasMedias(sintetico.notasMediasDeAlumno({ filas: 2 })), {
    encontrada: true,
    cabeceras: 3,
    filas: 2,
    faltan: [],
  });

  // Sin la columna del valor final no se da por encontrada.
  const rara = ruta.notasMedias(
    sintetico.notasMediasDeAlumno({ cabeceras: ["Nota media", "Valor calculado (por el Sistema)"] })
  );
  assert.deepEqual(rara, { encontrada: false, cabeceras: 2, filas: 1, faltan: ["Valor final"] });

  // Otra tabla de datos no se confunde con la de notas medias.
  assert.equal(ruta.notasMedias(sintetico.grupoDeAlumnos()).encontrada, false);
});

// --- Regla: dirección de Séneca a partir de `llamada` y comprobación de origen ---

test("cada dirección se resuelve contra su marco y solo se acepta si es de Séneca (L22, RP-07)", () => {
  assert.deepEqual(ruta.urlDe("../acciones/RegMisAlu?X_OFERTAMATRIG=1&rndval=2", BASE), {
    ok: true,
    url: `${ORIGEN}/seneca/jsp/acciones/RegMisAlu?X_OFERTAMATRIG=1&rndval=2`,
  });
  assert.deepEqual(ruta.urlDe("https://ejemplo.com/robar", BASE), {
    ok: false,
    motivo: "fuera-de-seneca",
    url: "https://ejemplo.com/robar",
  });
  assert.deepEqual(ruta.urlDe("http://seneca.juntadeandalucia.es/x", BASE), {
    ok: false,
    motivo: "fuera-de-seneca",
    url: "http://seneca.juntadeandalucia.es/x",
  });
  assert.deepEqual(ruta.urlDe("", BASE), { ok: false, motivo: "sin-direccion" });
});

// --- Regla: solo se construyen direcciones, nunca se navega ---

test("la función inyectada llama a llamada(nombre, \"\", false) y jamás navega (L22, RP-07)", () => {
  const llamadas = [];
  const navegaciones = [];
  const menu = {
    llamada(nombre, parametros, conSalto) {
      llamadas.push([nombre, parametros, conSalto]);
      return `../acciones/${nombre}?rndval=1`;
    },
    cargarPagina(url) {
      navegaciones.push(url);
    },
    llamadaDesdeMenu(url) {
      navegaciones.push(url);
    },
  };

  const originales = {
    top: globalThis.top,
    document: globalThis.document,
    location: globalThis.location,
    tieneTop: Object.prototype.hasOwnProperty.call(globalThis, "top"),
  };
  globalThis.top = { inferior: { menu } };
  globalThis.document = { baseURI: `${ORIGEN}/seneca/jsp/portal/index.jsp` };
  globalThis.location = { origin: ORIGEN, href: `${ORIGEN}/seneca/jsp/portal/index.jsp` };
  try {
    const resultado = ruta.construirConMenu(ruta.NOMBRES);

    assert.equal(resultado.menu, true);
    assert.equal(resultado.error, "");
    // Devuelve también el documento del marco: es la base del `src` relativo
    // de la foto (L52).
    assert.equal(resultado.href, `${ORIGEN}/seneca/jsp/portal/index.jsp`);
    assert.deepEqual(Object.keys(resultado.urls), ruta.NOMBRES);
    assert.deepEqual(
      llamadas,
      ruta.NOMBRES.map((nombre) => [nombre, "", false])
    );
    assert.deepEqual(navegaciones, []);

    // Una página que Séneca no sabe construir se informa, no se inventa.
    menu.llamada = (nombre) => {
      if (nombre === "DatPersAlum") throw new Error("sin código de página");
      return `../acciones/${nombre}?rndval=1`;
    };
    const incompleto = ruta.construirConMenu(ruta.NOMBRES);
    assert.equal(incompleto.menu, true);
    assert.equal("DatPersAlum" in incompleto.urls, false);
    assert.equal(incompleto.error, "sin dirección para DatPersAlum");

    // Y sin la función de Séneca se dice, no se rompe.
    globalThis.top = { inferior: { menu: {} } };
    assert.deepEqual(ruta.construirConMenu(ruta.NOMBRES), {
      base: `${ORIGEN}/seneca/jsp/portal/index.jsp`,
      href: `${ORIGEN}/seneca/jsp/portal/index.jsp`,
      origen: ORIGEN,
      menu: false,
      urls: {},
      error: "sin menu.llamada",
    });
  } finally {
    if (originales.tieneTop) globalThis.top = originales.top;
    else delete globalThis.top;
    if (originales.document === undefined) delete globalThis.document;
    else globalThis.document = originales.document;
    if (originales.location === undefined) delete globalThis.location;
    else globalThis.location = originales.location;
  }
});

test("se elige el marco de Séneca que tiene la función y se descartan los marcos ajenos (S8.1)", () => {
  const ajeno = { frameId: 0, result: { base: `${BASE}`, origen: "https://ejemplo.com", menu: true, urls: { RegMisAlu: "../x" } } };
  const sinMenu = { frameId: 1, result: { base: BASE, origen: ORIGEN, menu: false, urls: {}, error: "sin menu.llamada" } };
  const completo = {
    frameId: 3,
    result: {
      base: BASE,
      origen: ORIGEN,
      menu: true,
      urls: Object.fromEntries(ruta.NOMBRES.map((nombre) => [nombre, `../acciones/${nombre}?rndval=1`])),
      error: "",
    },
  };

  const eleccion = ruta.elegirMarcoDeMenu([ajeno, sinMenu, completo]);
  assert.equal(eleccion.utilizable.frameId, 3);
  assert.equal(eleccion.propios.length, 1);
  assert.equal(eleccion.ajenos.length, 1);

  const resuelto = ruta.urlsResueltas(eleccion.utilizable);
  assert.equal(resuelto.ok, true);
  assert.equal(resuelto.frameId, 3);
  assert.deepEqual(Object.keys(resuelto.urls), ruta.NOMBRES);
  assert.equal(resuelto.urls.RegMisAlu, `${ORIGEN}/seneca/jsp/acciones/RegMisAlu?rndval=1`);

  // Un marco que solo trae parte de las direcciones no sirve si hay otro completo.
  const parcial = {
    frameId: 5,
    result: { base: BASE, origen: ORIGEN, menu: true, urls: { RegMisAlu: "../acciones/RegMisAlu?rndval=1" }, error: "" },
  };
  assert.equal(ruta.elegirMarcoDeMenu([parcial, completo]).utilizable.frameId, 3);

  // Y con uno incompleto se informa de lo que falta en vez de pedirlo a ciegas.
  const soloParcial = ruta.urlsResueltas(parcial);
  assert.equal(soloParcial.ok, false);
  assert.deepEqual(soloParcial.faltan, ["DatPersAlum", "RegExpEleTipExp", "RegNotaMediaExpAlu"]);
});

test("el grupo de partida es el primero de la carga guardada (S6, D13)", () => {
  const carga = {
    elementos: {
      grupos: {
        ok: true,
        datos: {
          grupos: [
            { grupo: "1ESOA", materia: "MATE1", alumnos: 28, etiqueta: "1ESOA - MATE1" },
            { grupo: "1BACA", materia: "LENG1", alumnos: 20, etiqueta: "1BACA - LENG1" },
          ],
        },
      },
    },
  };
  assert.deepEqual(ruta.primerGrupo(carga), { grupo: "1ESOA", materia: "MATE1", etiqueta: "1ESOA - MATE1" });
  assert.deepEqual(ruta.primerGrupo(null), { error: ruta.SIN_GRUPOS });
  assert.deepEqual(ruta.primerGrupo({ elementos: { grupos: { ok: false, datos: {} } } }), { error: ruta.SIN_GRUPOS });
});

// --- La orquestación completa: solo GET, en serie y sin datos del alumnado ---

const URLS_DEL_MENU = Object.fromEntries(
  ruta.NOMBRES.map((nombre) => [nombre, `../acciones/${nombre}?rndval=1`])
);

// Firma de un JPEG: basta para reconocer la foto por sus bytes.
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

// La foto no es una pantalla: se contesta como bytes (lo que devuelve
// `leerBytes` dentro de la página), nunca como HTML.
function sondaDeFoto(url, extra) {
  return {
    final: url,
    estado: 200,
    ok: true,
    tipo: "image/jpeg",
    base64: Buffer.from(JPEG).toString("base64"),
    ...(extra || {}),
  };
}

function sondaDe(url, html) {
  if (html === undefined && url.includes("/fotos/")) return sondaDeFoto(url);
  const pantalla = html === undefined ? pantallaDe(url) : html;
  const vista = { url: `${ORIGEN}/seneca/jsp/portal/`, historial: 2, titulo: "Séneca" };
  return {
    antes: vista,
    despues: vista,
    salto: {
      final: url,
      estado: 200,
      ok: true,
      redirigida: false,
      tipo: "text/html;charset=ISO-8859-1",
      bytes: pantalla.length,
      html: pantalla,
    },
  };
}

// Pantalla que responde cada dirección, según el paso (la lista se pide dos
// veces: sin parámetros y con el grupo).
function pantallaDe(url) {
  if (url.includes("/acciones/RegMisAlu")) {
    return sintetico.listaDeAlumnos();
  }
  if (url.includes("/acciones/DatPersAlum")) return sintetico.fichaDeAlumno();
  if (url.includes("/acciones/RegExpEleTipExp")) return sintetico.expedienteDeAlumno();
  return sintetico.notasMediasDeAlumno();
}

const CARGA = {
  elementos: {
    grupos: { ok: true, datos: { grupos: [{ grupo: "1ESOA", materia: "MATE1", alumnos: 28 }] } },
  },
};

async function conSenecaSimulada(opciones, hacer) {
  const pedidos = [];
  const esperas = [];
  const original = globalThis.chrome;
  globalThis.chrome = {
    scripting: {
      async executeScript(peticion) {
        // El mundo MAIN es la función que solo construye direcciones.
        if (peticion.world === "MAIN") return opciones.marcos;
        const url = peticion.args[0];
        pedidos.push({ frameId: peticion.target.frameIds[0], url });
        return [{ result: opciones.sonda(url) }];
      },
    },
  };
  const base = {
    tabId: 42,
    leerCarga: async () => (opciones.carga === undefined ? CARGA : opciones.carga),
    esperar: async (ms) => {
      esperas.push(ms);
    },
  };
  try {
    const resultado = await hacer(Object.assign(base, opciones.entrada), pedidos, esperas);
    return { resultado, pedidos, esperas };
  } finally {
    if (original === undefined) delete globalThis.chrome;
    else globalThis.chrome = original;
  }
}

function marcosDelMenu(urls) {
  return [
    { frameId: 0, result: { base: BASE, href: `${BASE}Principal.jsp`, origen: "https://ejemplo.com", menu: true, urls, error: "" } },
    { frameId: 1, result: { base: BASE, href: `${BASE}Principal.jsp`, origen: ORIGEN, menu: false, urls: {}, error: "sin menu.llamada" } },
    { frameId: 3, result: { base: BASE, href: `${BASE}Principal.jsp`, origen: ORIGEN, menu: true, urls, error: "" } },
  ];
}

test("el diagnóstico recorre los pasos con GET en serie y solo informa de estructura (S6, S7, RF-19)", async () => {
  const { resultado, pedidos, esperas } = await conSenecaSimulada(
    { marcos: marcosDelMenu(URLS_DEL_MENU), sonda: sondaDe },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, true);
  assert.equal(resultado.error, null);
  assert.deepEqual(resultado.lineas, [
    "Grupo de prueba: 1ESOA - MATE1 (el primero de tus grupos guardados).",
    "1. Direcciones de Séneca resueltas (marco 3):",
    "   RegMisAlu → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "   DatPersAlum → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "   RegExpEleTipExp → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "   RegNotaMediaExpAlu → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "2. RegMisAlu (lista): HTTP 200 · 8 ofertas · grupo encontrado en la opción 1",
    "3. RegMisAlu (grupo): HTTP 200 · 3 filas · 3 parámetros OpEmergente",
    "4. DatPersAlum (ficha): HTTP 200 · 16 de 16 campos · foto relativa /fotos/<n>/<n>/foto.jpg",
    "   " + ruta.CAMPOS_FICHA.map((nombre) => `${nombre} ✔`).join(" · "),
    "   foto: HTTP 200 · image/jpeg · 8 bytes · JPEG",
    "5. RegExpEleTipExp (expediente): HTTP 200 · 5 filas · 5 cursos en C_ANNO",
    "6. RegNotaMediaExpAlu (notas medias): HTTP 200 · tabla encontrada · 1 fila",
    "   Expediente: 5 cursos; uso la fila 4, la más reciente anterior al curso actual.",
    "7. ✔ Tu pantalla no ha cambiado durante la prueba.",
    "   Comprobación manual: en Séneca pulsa «Volver» o abre otra opción del menú y confirma que todo sigue como esperabas.",
  ]);

  // Seis GET, todos desde el marco de Séneca y en serie, con pausa entre pasos
  // (la foto va por el camino de bytes, después de la ficha).
  assert.deepEqual(
    pedidos.map((pedido) => pedido.frameId),
    [3, 3, 3, 3, 3, 3]
  );
  assert.equal(pedidos.length, 6);
  assert.deepEqual(esperas, [
    ruta.ESPERA_ENTRE_PASOS_MS,
    ruta.ESPERA_ENTRE_PASOS_MS,
    ruta.ESPERA_ENTRE_PASOS_MS,
    ruta.ESPERA_ENTRE_PASOS_MS,
    ruta.ESPERA_ENTRE_PASOS_MS,
  ]);

  // El informe no lleva ningún dato del alumnado: ni el nombre del campo de la
  // ficha con su valor, ni el año de la oferta, ni la nota, ni la foto entera.
  const texto = resultado.lineas.join("\n");
  assert.equal(/900123|420001|Alumno\/a|value=/.test(texto), false);
  assert.equal(/\b(?:19|20)\d\d\b/.test(texto), false);
});

test("cada petición lleva los parámetros que documenta Séneca (L23, RP-07)", async () => {
  const { pedidos } = await conSenecaSimulada({ marcos: marcosDelMenu(URLS_DEL_MENU), sonda: sondaDe }, (entrada) =>
    ruta.ejecutarDiagnostico(entrada)
  );

  // Paso 2: la lista sin parámetros (solo el rndval que puso Séneca).
  assert.equal(pedidos[0].url, `${ORIGEN}/seneca/jsp/acciones/RegMisAlu?rndval=1`);
  // Paso 3: la lista del grupo, con la oferta y el curso marcado.
  assert.equal(pedidos[1].url, `${ORIGEN}/seneca/jsp/acciones/RegMisAlu?rndval=1&X_OFERTAMATRIG=7001-1ESOA&C_ANNO=2024`);
  // Paso 4: la ficha del primer alumno, con ALU_UNI=S (la oferta lleva «-»).
  assert.equal(
    pedidos[2].url,
    `${ORIGEN}/seneca/jsp/acciones/DatPersAlum?rndval=1` +
      "&ALU_UNI=S&NOMBRE_PARAMS_ADICIONALES_=ALU_UNI&C_ANNO=2024&NOMBRE_PARAMS_ADICIONALES_=C_ANNO" +
      "&X_MATRICULA=900001&X_ALUMNO=420001&PROFESOR_TUTOR=N&X_GRUALUPROMAT=7001&HEREDAR_ACC=S&NUM_FILA=1&C_ANNO=2024"
  );
  // Paso 5: el expediente con el OpEmergente del primer alumno.
  assert.equal(
    pedidos[4].url,
    `${ORIGEN}/seneca/jsp/acciones/RegExpEleTipExp?rndval=1&X_MATRICULA=900001&X_ALUMNO=420001&PROFESOR_TUTOR=N&X_GRUALUPROMAT=7001&HEREDAR_ACC=S&NUM_FILA=1&C_ANNO=2024`
  );
  // Paso 6: las notas medias con el X_ALUMNO y el OpEmergente de esa fila.
  assert.equal(
    pedidos[5].url,
    `${ORIGEN}/seneca/jsp/acciones/RegNotaMediaExpAlu?rndval=1` +
      "&X_ALUMNO=420001&X_TIPOEXP=4&PRUACC=0&C_ANNO=2022&HEREDAR_ACC=S&NUM_FILA=4"
  );
});

test("si ninguna fila del expediente es anterior al curso actual se informa y no se piden notas medias (L34)", async () => {
  const { resultado, pedidos } = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) =>
        sondaDe(
          url,
          url.includes("/acciones/RegExpEleTipExp")
            ? sintetico.expedienteDeAlumno({
                cursos: [
                  { anno: "2024", tipo: "1" },
                  { anno: "2025", tipo: "2" },
                ],
              })
            : pantallaDe(url)
        ),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, false);
  assert.equal(
    resultado.lineas[resultado.lineas.length - 1],
    `✖ Paso 6 (RegNotaMediaExpAlu): ${ruta.SIN_ENSENANZA_ANTERIOR}`
  );
  // Ni se pide la pantalla de notas medias ni se cae a la primera fila.
  assert.equal(pedidos.some((pedido) => pedido.url.includes("RegNotaMediaExpAlu")), false);
  assert.equal(pedidos.length, 5);
});

test("un paso que no responde por GET se para con una línea ✖ que dice el paso y el motivo (S7, RF-18)", async () => {
  const { resultado, pedidos } = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) => {
        const html = pantallaDe(url);
        if (!url.includes("/acciones/RegExpEleTipExp")) return sondaDe(url, html);
        // El expediente contesta con un error HTTP.
        return {
          antes: { url: BASE, historial: 2, titulo: "Séneca" },
          despues: { url: BASE, historial: 2, titulo: "Séneca" },
          salto: { final: url, estado: 500, ok: false, redirigida: false, tipo: "text/html", bytes: 10, html: "" },
        };
      },
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, false);
  assert.equal(
    resultado.lineas[resultado.lineas.length - 1],
    "✖ Paso 5 (RegExpEleTipExp): Séneca respondió con un error (HTTP 500). Vuelve a intentarlo dentro de un momento."
  );
  // Y no se pide nada más: ni las notas medias ni el resto.
  assert.equal(pedidos.some((pedido) => pedido.url.includes("RegNotaMediaExpAlu")), false);
  assert.equal(pedidos.length, 5);
});

test("si la sesión ha caducado se para en el acto (RF-18)", async () => {
  const acceso = '<form><input type="password" name="pwd"></form>';
  const { resultado, pedidos } = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) => sondaDe(url, url.includes("/acciones/DatPersAlum") ? acceso : pantallaDe(url)),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, false);
  assert.equal(
    resultado.lineas[resultado.lineas.length - 1],
    "✖ Paso 4 (DatPersAlum): La respuesta es la pantalla de acceso: tu sesión ha caducado. " +
      "Vuelve a entrar en Séneca y repite la prueba."
  );
  assert.equal(pedidos.length, 3);
});

// --- Regla: el paso 4 prueba la foto una vez y solo dice su forma (L47, S6) ---

// La línea de la foto de un diagnóstico ya ejecutado.
function lineaDeFoto(resultado) {
  return resultado.lineas.find((linea) => linea.startsWith("   foto: ")) || "";
}

test("el paso 4 pide la foto una vez por el camino de bytes e informa de estado, tipo, tamaño y formato (L47, S6)", async () => {
  const { resultado, pedidos } = await conSenecaSimulada(
    { marcos: marcosDelMenu(URLS_DEL_MENU), sonda: sondaDe },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, true);
  assert.equal(lineaDeFoto(resultado), "   foto: HTTP 200 · image/jpeg · 8 bytes · JPEG");

  // Una sola vez y desde el marco de Séneca, por el camino de bytes (GET).
  const fotos = pedidos.filter((pedido) => pedido.url.includes("/fotos/"));
  assert.equal(fotos.length, 1);
  assert.equal(fotos[0].frameId, 3);
  assert.equal(fotos[0].url, `${ORIGEN}/seneca/jsp/fotos/2024/900123/foto.jpg`);

  // La línea no lleva ni la imagen ni su dirección: solo los cuatro datos.
  const linea = lineaDeFoto(resultado);
  for (const prohibido of ["900123", "foto.jpg", "jsp", "?", "base64", "data:"]) {
    assert.equal(linea.includes(prohibido), false, `la línea de la foto no puede llevar «${prohibido}»`);
  }

  // Y en todo el informe no hay ninguna imagen ni su contenido.
  const texto = resultado.lineas.join("\n");
  assert.equal(/base64|data:image|iVBOR|\/9j\//.test(texto), false);
});

test("si la foto no es una imagen o no se puede leer, la línea dice el motivo sin la dirección (L47, RF-17)", async () => {
  const cuerpoHtml = "<!doctype html><html></html>";

  // 1) Séneca contesta HTML con un tipo genérico: no es una imagen.
  const noImagen = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) =>
        url.includes("/fotos/")
          ? sondaDeFoto(url, {
              tipo: "application/octet-stream",
              base64: Buffer.from(cuerpoHtml, "latin1").toString("base64"),
            })
          : sondaDe(url),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );
  assert.equal(noImagen.resultado.ok, true);
  assert.equal(
    lineaDeFoto(noImagen.resultado),
    `   foto: HTTP 200 · application/octet-stream · ${cuerpoHtml.length} bytes · no es imagen`
  );

  // 2) La foto contesta con un error HTTP: se dice tal cual, sin inventar nada.
  const conError = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) =>
        url.includes("/fotos/")
          ? sondaDeFoto(url, { estado: 500, ok: false, tipo: "text/html", base64: "" })
          : sondaDe(url),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );
  assert.equal(conError.resultado.ok, true);
  assert.equal(
    lineaDeFoto(conError.resultado),
    "   foto: ✖ Séneca respondió con un error (HTTP 500). Vuelve a intentarlo dentro de un momento."
  );

  // 3) La ficha no trae foto: se dice y no se pide nada.
  const sinFoto = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) =>
        sondaDe(url, url.includes("/acciones/DatPersAlum") ? sintetico.fichaDeAlumno({ foto: null }) : pantallaDe(url)),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );
  assert.equal(lineaDeFoto(sinFoto.resultado), "   foto: sin foto en la ficha.");
  assert.equal(sinFoto.pedidos.some((pedido) => pedido.url.includes("/fotos/")), false);

  // 4) Una foto de otra web no se pide (RP-07).
  const ajena = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) =>
        sondaDe(
          url,
          url.includes("/acciones/DatPersAlum")
            ? sintetico.fichaDeAlumno({ foto: "https://ejemplo.com/foto.jpg" })
            : pantallaDe(url)
        ),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );
  assert.equal(
    lineaDeFoto(ajena.resultado),
    "   foto: ✖ la dirección de la foto no es de Séneca; no se ha pedido nada."
  );
  assert.equal(ajena.pedidos.some((pedido) => pedido.url.includes("ejemplo.com")), false);
});

test("una dirección que no es de Séneca no se pide (RP-07)", async () => {  const urls = Object.assign({}, URLS_DEL_MENU, { DatPersAlum: "https://ejemplo.com/robar" });

  const { resultado, pedidos } = await conSenecaSimulada({ marcos: marcosDelMenu(urls), sonda: sondaDe }, (entrada) =>
    ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, false);
  assert.deepEqual(resultado.lineas, [
    "Grupo de prueba: 1ESOA - MATE1 (el primero de tus grupos guardados).",
    "1. Direcciones de Séneca resueltas (marco 3):",
    "   RegMisAlu → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "   DatPersAlum → ✖ no es de Séneca",
    "   RegExpEleTipExp → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "   RegNotaMediaExpAlu → https://seneca.juntadeandalucia.es/seneca/jsp/acciones/<token>?rndval=<valor>",
    "✖ Paso 1 (direcciones): alguna de las direcciones que da Séneca no es de Séneca; no se ha pedido nada.",
  ]);
  assert.deepEqual(pedidos, []);
});

test("sin la función de Séneca en ningún marco no se pide nada (S8.1)", async () => {
  const marcos = [
    { frameId: 0, result: { base: BASE, origen: "https://ejemplo.com", menu: true, urls: URLS_DEL_MENU, error: "" } },
    { frameId: 1, result: { base: BASE, origen: ORIGEN, menu: false, urls: {}, error: "sin menu.llamada" } },
  ];

  const { resultado, pedidos } = await conSenecaSimulada({ marcos, sonda: sondaDe }, (entrada) =>
    ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, false);
  assert.equal(
    resultado.lineas[resultado.lineas.length - 1],
    "✖ Paso 1 (direcciones): Solo encuentro la función de Séneca en marcos que no son de Séneca; no se ha pedido nada."
  );
  assert.deepEqual(pedidos, []);
});

test("sin grupos guardados se explica y no se pide nada (S6, D13)", async () => {
  const { resultado, pedidos } = await conSenecaSimulada(
    { marcos: marcosDelMenu(URLS_DEL_MENU), sonda: sondaDe, carga: null },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, false);
  assert.deepEqual(resultado.lineas, [`✖ ${ruta.SIN_GRUPOS}`]);
  assert.deepEqual(pedidos, []);
});

// --- Regla: la foto se resuelve contra el documento del marco (L52) ---

// El `src` real de `img#B_FOTO` es relativo (L52): el navegador lo resuelve
// contra el documento donde se muestra la página —el marco de Séneca, bajo
// `/seneca/jsp/…`—, no contra la dirección con la que se pide la ficha
// (`/seneca/acciones/<token>`). Con datos inventados (S8).
const SRC_RELATIVO = "alumnos/VerFotAlu.jsp?FOTO=X&amp;Y=1";
const FOTO_RELATIVA = `${ORIGEN}/seneca/jsp/alumnos/VerFotAlu.jsp?FOTO=X&Y=1`;

function conFichaQueTrae(src) {
  return (url) => {
    if (url.includes("/acciones/DatPersAlum")) return sondaDe(url, sintetico.fichaDeAlumno({ foto: src }));
    if (url.includes("VerFotAlu")) return sondaDeFoto(url);
    return sondaDe(url);
  };
}

test("la foto se resuelve contra el documento del marco de Séneca, no contra la dirección de la ficha (L52, S3)", async () => {
  // El marco está en `/seneca/jsp/Principal.jsp` y el src es relativo a él.
  const marcos = [
    {
      frameId: 3,
      result: {
        base: BASE,
        href: `${ORIGEN}/seneca/jsp/Principal.jsp`,
        origen: ORIGEN,
        menu: true,
        urls: URLS_DEL_MENU,
        error: "",
      },
    },
  ];
  const { resultado, pedidos } = await conSenecaSimulada(
    { marcos, sonda: conFichaQueTrae(SRC_RELATIVO) },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );

  assert.equal(resultado.ok, true);
  // Se pide UNA vez y en la dirección que resolvería el navegador: la del
  // documento del marco, con las entidades del `src` ya descodificadas.
  const fotos = pedidos.filter((pedido) => pedido.url.includes("VerFotAlu"));
  assert.equal(fotos.length, 1);
  assert.equal(fotos[0].url, FOTO_RELATIVA);
  assert.equal(fotos[0].frameId, 3);
  // La sub-línea del diagnóstico mantiene su formato.
  assert.equal(lineaDeFoto(resultado), "   foto: HTTP 200 · image/jpeg · 8 bytes · JPEG");
});

test("sin base conocida la foto se resuelve contra las páginas de Séneca y el fallo nunca lleva el src (L52, S6)", async () => {
  // Un marco que no dice en qué documento está: se resuelve contra
  // `https://seneca.juntadeandalucia.es/seneca/jsp/`, la raíz de las páginas.
  const sinBase = [{ frameId: 3, result: { base: BASE, origen: ORIGEN, menu: true, urls: URLS_DEL_MENU, error: "" } }];
  const { resultado, pedidos } = await conSenecaSimulada(
    { marcos: sinBase, sonda: conFichaQueTrae(SRC_RELATIVO) },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );
  assert.equal(resultado.ok, true);
  assert.equal(pedidos.filter((pedido) => pedido.url.includes("VerFotAlu"))[0].url, FOTO_RELATIVA);

  // Si la foto no se puede leer, la línea de fallo dice el motivo y sigue sin
  // llevar la dirección ni el src (S6).
  const { resultado: rota } = await conSenecaSimulada(
    {
      marcos: marcosDelMenu(URLS_DEL_MENU),
      sonda: (url) =>
        url.includes("/fotos/") || url.includes("VerFotAlu")
          ? sondaDeFoto(url, { estado: 500, ok: false, tipo: "text/html", base64: "" })
          : conFichaQueTrae(SRC_RELATIVO)(url),
    },
    (entrada) => ruta.ejecutarDiagnostico(entrada)
  );
  const linea = lineaDeFoto(rota);
  assert.match(linea, /^   foto: ✖ /);
  for (const prohibido of ["VerFotAlu", "FOTO=", "alumnos"]) {
    assert.equal(linea.includes(prohibido), false, `el fallo de la foto no puede llevar «${prohibido}»`);
  }
});

// --- Regla: las funciones inyectadas viajan solas (L52, chrome.scripting) ---
//
// `chrome.scripting.executeScript({ func })` serializa la función con
// `toString()`: en el marco de Séneca solo existen los globales del navegador.
// Se reproduce igual: SOLO el código de `construirConMenu` en un contexto
// nuevo de `node:vm` con esos globales, y se la llama.

const DOCUMENTO_SENECA = `${ORIGEN}/seneca/jsp/portal/Principal.jsp`;

function contextoDeNavegador(extra) {
  return vm.createContext({
    location: { href: DOCUMENTO_SENECA, origin: ORIGEN },
    document: { baseURI: DOCUMENTO_SENECA, title: "Séneca" },
    history: { length: 2 },
    Uint8Array,
    URL,
    setTimeout,
    clearTimeout,
    ...(extra || {}),
  });
}

function inyectar(funcion, contexto) {
  return vm.runInContext(`(${funcion.toString()})`, contexto);
}

test("construirConMenu funciona sola en el marco: su cuerpo no depende del módulo (L52)", () => {
  const contexto = contextoDeNavegador({
    top: {
      inferior: {
        menu: {
          llamada: (nombre, parametros, desdeMenu) => `../acciones/${nombre}?rndval=1`,
        },
      },
    },
  });

  const salida = inyectar(ruta.construirConMenu, contexto)(["RegMisAlu", "DatPersAlum"]);
  assert.equal(salida.menu, true);
  assert.equal(salida.error, "");
  assert.equal(salida.urls.RegMisAlu, "../acciones/RegMisAlu?rndval=1");
  assert.equal(salida.urls.DatPersAlum, "../acciones/DatPersAlum?rndval=1");
  // La función devuelve también el documento del marco: es la base con la que
  // el navegador resuelve el src relativo de la foto (L52).
  assert.equal(salida.base, DOCUMENTO_SENECA);
  assert.equal(salida.href, DOCUMENTO_SENECA);
  assert.equal(salida.origen, ORIGEN);
});
