"use strict";

// Orquestación del «Informe inicial» de un grupo (T6 de
// odd/tasks/informe-inicial.md; S3, S6 y S7; de REQUISITOS.md: RF-15, RF-17,
// RF-18, RF-19, RF-21, RP-04, RP-05 y RP-07).
//
// Recorre el grupo alumno a alumno y devuelve, EN MEMORIA, los datos que
// imprimirá la plantilla (T5): la ficha con la foto, el expediente, el último
// curso realizado y la nota media. No guarda nada, no registra nada y no habla
// con nadie: las peticiones se inyectan.
//
// Cómo se pide (S7, RF-19): un GET detrás de otro —nunca dos a la vez—, con una
// pausa breve entre peticiones y como mucho dos reintentos por petición
// fallida. Si una respuesta es la pantalla de acceso, se para en seco (RF-18).
// El docente puede cancelar entre peticiones con un `AbortSignal` (RF-23).
//
// Qué se pide por alumno (L23): ficha → foto (solo si HAY_FOTO=S, si su
// dirección es de Séneca y si la respuesta es una imagen) → expediente →
// detalle del curso que se cursa (RegDetExpEle o, con PRUACC=1,
// RegDetExpElePruAcc) → notas medias de la enseñanza anterior cuando el curso
// actual es el primero de la suya (L25, L29, L31, L37) → detalle de cada fila
// de ciclo o bachillerato para leer la especialidad de su etiqueta «Curso»
// (L42).
//
// Qué pantallas hacen falta (A3): las cuatro de la ruta por alumno (lista,
// ficha, expediente y notas) son obligatorias; las dos del detalle del
// expediente pueden faltar —Séneca no siempre las compone— y entonces el
// informe sigue y solo se quedan sin dato la media, el último curso y la
// especialidad, con «—» (RF-17).
//
// La construcción de las direcciones es la de Séneca (seneca/ruta-alumno.js) y
// la lectura de cada pantalla, la de los adaptadores de T4
// (seneca/informe-datos.js): aquí no se reimplementa ninguna de las dos.

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const ruta = enNode ? require("../seneca/ruta-alumno.js") : raiz.SenecaRutaAlumno;
  const informe = enNode ? require("../seneca/informe-datos.js") : raiz.SenecaInformeDatos;
  const grupos = enNode ? require("../seneca/grupos-alumnos.js") : raiz.SenecaGruposAlumnos;
  const peticion = enNode ? require("../seneca/peticion.js") : raiz.SenecaPeticion;

  const { SIN_DATO } = informe;

  // Las pantallas que puede componer el menú de Séneca: las cuatro de la ruta
  // por alumno y las dos del detalle del expediente (L23).
  const PAGINAS = { ...ruta.PAGINAS, ...ruta.PAGINAS_DETALLE };
  const NOMBRES = [
    PAGINAS.lista,
    PAGINAS.ficha,
    PAGINAS.expediente,
    PAGINAS.detalle,
    PAGINAS.detallePruAcc,
    PAGINAS.notas,
  ];

  // A3 (L33, L36): solo estas cuatro pantallas hacen falta siempre. Las dos del
  // detalle son opcionales: si Séneca no sabe componerlas, el informe sigue y
  // se degradan solo la media, el último curso y la especialidad (RF-17).
  const OBLIGATORIAS = [PAGINAS.lista, PAGINAS.ficha, PAGINAS.expediente, PAGINAS.notas];
  const CLAVES_OBLIGATORIAS = ["lista", "ficha", "expediente", "notas"];

  // Cómo se llama cada pantalla de Séneca en el aviso al docente (RU-01). Son
  // nombres de pantalla, nunca datos del alumnado (S6).
  const ETIQUETAS_PANTALLA = {
    lista: "Alumnado del grupo",
    ficha: "Ficha del alumno",
    expediente: "Expediente",
    notas: "Notas medias",
  };
  const PANTALLAS = Object.fromEntries(
    Object.entries(ETIQUETAS_PANTALLA).map(([clave, etiqueta]) => [PAGINAS[clave], etiqueta])
  );

  // RF-19: en serie y con una pausa breve entre peticiones.
  const PAUSA_MS = 400;
  // RF-19: dos reintentos como mucho por petición fallida, sin bucles.
  const REINTENTOS = 2;
  // Tope de la foto (L47): una imagen mayor que esto no se queda en memoria.
  const MAX_BYTES_FOTO = 5 * 1024 * 1024;

  const TEXTO_PREPARANDO = "Preparando el informe…";

  // Mensajes en español llano (RU-01, RF-24): qué pasó, qué hacer y qué no se
  // ha perdido. Ninguno lleva un dato del alumnado (S6).
  const SIN_GRUPO =
    "No se ha elegido ningún grupo. Vuelve al panel, elige el grupo y pulsa «Generar PDF» otra vez.";
  const SIN_GRUPO_EN_LISTA =
    "No encuentro ese grupo entre los de tu cuenta de Séneca. Vuelve al panel, pulsa «Actualizar datos» y repite la tarea.";
  const SIN_ALUMNOS = "Ese grupo no tiene ningún alumno que leer. No se ha generado ningún PDF.";
  const SIN_DIRECCIONES =
    "No se han podido preparar las direcciones de Séneca. Abre una pantalla de Séneca y pulsa «Generar PDF» otra vez. " +
    "No se ha generado ningún PDF.";
  const SESION =
    "No se ha podido generar el PDF porque tu sesión de Séneca ha caducado. " +
    "Vuelve a entrar en Séneca e inténtalo de nuevo con «Generar PDF».";
  const CANCELADO = "Has cancelado el informe. No se ha generado ningún PDF.";

  // Lo que ha cambiado: nada. Solo se ha dejado de leer.
  const NO_SE_PIERDE = "No se ha perdido nada de lo que ya había en tu navegador.";

  // --- Ayudantes puros ---

  // El aviso de una pantalla cuya dirección no se ha podido preparar: dice qué
  // pantalla es y qué hacer, sin un solo dato del alumnado (A3, RU-01, S6).
  function avisoDePantallas(faltan) {
    const etiquetas = [];
    for (const nombre of faltan || []) {
      const etiqueta = PANTALLAS[nombre];
      if (etiqueta && !etiquetas.includes(etiqueta)) etiquetas.push(etiqueta);
    }
    if (etiquetas.length === 0) return SIN_DIRECCIONES;
    const citadas = etiquetas.map((etiqueta) => `«${etiqueta}»`);
    const lista =
      citadas.length === 1
        ? citadas[0]
        : `${citadas.slice(0, -1).join(", ")} y ${citadas[citadas.length - 1]}`;
    const cuantas = citadas.length === 1 ? "la pantalla" : "las pantallas";
    return (
      `No se ha podido preparar ${cuantas} ${lista} de Séneca. Abre una pantalla de Séneca y pulsa «Generar PDF» otra vez. ` +
      "No se ha generado ningún PDF."
    );
  }

  // El texto del progreso (RU-04, design/system.md §7): «Alumno 7 de 26…».
  function textoDeProgreso(paso) {
    if (!paso || !paso.total || !paso.indice) return TEXTO_PREPARANDO;
    return `Alumno ${paso.indice} de ${paso.total}…`;
  }

  // El aviso de los alumnos que no se han podido leer: dice la POSICIÓN, nunca
  // el nombre (S6). Sin incidencias no hay aviso.
  function mensajeIncidencias(incidencias, total) {
    const posiciones = (incidencias || [])
      .map((incidencia) => (incidencia && incidencia.posicion) || 0)
      .filter((posicion) => Number.isFinite(posicion) && posicion > 0);
    if (posiciones.length === 0) return "";
    const cuantos = posiciones.length;
    const quienes = cuantos === 1 ? "1 alumno" : `${cuantos} alumnos`;
    const donde =
      cuantos === 1
        ? `en la posición ${posiciones[0]} de ${total}`
        : `en las posiciones ${posiciones.slice(0, -1).join(", ")} y ${posiciones[posiciones.length - 1]} de ${total}`;
    return (
      `No se han podido leer los datos de ${quienes} (${donde}): en el informe aparecen con «${SIN_DATO}». ` +
      "El resto está completo. " +
      NO_SE_PIERDE
    );
  }

  // --- Nombre del archivo (RF-21) ---

  function fechaEnIso(valor) {
    let fecha = null;
    if (valor instanceof Date && !Number.isNaN(valor.getTime())) fecha = valor;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor || "").trim())) return String(valor).trim();
    if (!fecha) fecha = new Date();
    const dia = String(fecha.getDate()).padStart(2, "0");
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }

  // Un nombre de archivo que cualquier sistema acepta: fuera los caracteres
  // prohibidos en Windows y los de control, espacios colapsados y sin puntos
  // al final (RF-21).
  function limpiarNombre(texto) {
    return String(texto === undefined || texto === null ? "" : texto)
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.\s]+$/, "")
      .slice(0, 80)
      .trim();
  }

  // «Informe inicial - <grupo> - <materia> - <aaaa-mm-dd>.pdf» (RF-21).
  function nombreDeArchivo(datos) {
    const ajustes = datos || {};
    const partes = ["Informe inicial"];
    const grupo = limpiarNombre(ajustes.grupo);
    const materia = limpiarNombre(ajustes.materia);
    if (grupo !== "") partes.push(grupo);
    if (materia !== "") partes.push(materia);
    partes.push(fechaEnIso(ajustes.fecha));
    return partes.join(" - ") + ".pdf";
  }

  // El título de la pestaña del informe: «Informe inicial · <grupo - materia>».
  function tituloDeInforme(grupo) {
    const ajustes = grupo || {};
    const etiqueta = [ajustes.grupo, ajustes.materia]
      .map((parte) => String(parte === undefined || parte === null ? "" : parte).trim())
      .filter((parte) => parte !== "")
      .join(" - ");
    return etiqueta === "" ? "Informe inicial" : `Informe inicial · ${etiqueta}`;
  }

  // --- Ayudantes del recorrido ---

  // Las filas del expediente en orden ascendente de año (y, con empate, en el
  // orden de la pantalla): la última es la enseñanza que se cursa (L34).
  function ordenarPorAnno(filas) {
    return (filas || [])
      .map((fila, orden) => ({ fila, orden }))
      .sort((a, b) => informe.primerAnno(a.fila.cAnno) - informe.primerAnno(b.fila.cAnno) || a.orden - b.orden)
      .map((cada) => cada.fila);
  }

  function pruAccDe(emergente) {
    const crudo = String((emergente && emergente.valor) || "");
    let texto = crudo;
    try {
      texto = decodeURIComponent(crudo);
    } catch (e) {
      texto = crudo;
    }
    return /(?:^|[&;?])PRUACC=1(?:&|$)/.test(texto);
  }

  // Los parámetros de una fila del expediente, como los compone Séneca: el
  // valor de `OpEmergenteN` se añade tal cual (L23).
  function parametrosDeFila(alumno, emergente) {
    return `X_ALUMNO=${alumno}&${emergente.valor}`;
  }

  // La dirección del detalle que le toca a una fila (L23): la de pruebas de
  // acceso si la fila trae PRUACC=1. Puede no existir (A3): entonces esa fila se
  // queda sin detalle y no se pide nada.
  function baseDeDetalle(urls, fila) {
    const base = pruAccDe(fila && fila.emergente) ? urls.detallePruAcc : urls.detalle;
    return typeof base === "string" ? base : "";
  }

  // La especialidad es la etiqueta «Curso» del último curso de su detalle
  // (L42); sin detalle no se inventa nada.
  function especialidadDe(html) {
    const cursos = informe.cursosConCentro(html || "");
    const ultimo = cursos[cursos.length - 1];
    return ultimo ? ultimo.curso : "";
  }

  // Un alumno que no se ha podido leer: todo vacío, para que la plantilla
  // escriba «—» (RF-17) y no invente ni un dato.
  function alumnoVacio() {
    return { ficha: {}, foto: null, expediente: [], ultimoCurso: {}, nota: { valor: SIN_DATO, origen: "ninguna", repetidor: false } };
  }

  // --- Orquestación ---

  // `generarInforme(opciones)`:
  //   grupo        { grupo, materia } elegido en el panel.
  //   direcciones  async () => ({ ok, frameId, urls: { lista, ficha, ... }, error }).
  //   pedir(url)   async => ({ ok, estado, html, motivo, error }).
  //   pedirImagen(url) async => ({ ok, bytes, tipo, motivo, error }).
  //   esperar(ms)  pausa entre peticiones (inyectable para los tests).
  //   pausaMs      por omisión, PAUSA_MS (400 ms).
  //   reintentos   por omisión, REINTENTOS (2).
  //   senal        AbortSignal: cancelar entre peticiones.
  //   alProgreso({ indice, total })  un aviso por alumno.
  // Devuelve { ok, motivo, error, cancelado, grupo, total, alumnos, incidencias }.
  async function generarInforme(opciones) {
    const ajustes = opciones || {};
    const pedir = ajustes.pedir;
    const pedirImagen = ajustes.pedirImagen;
    const esperar = ajustes.esperar || ((ms) => new Promise((listo) => setTimeout(listo, ms)));
    const pausaMs = ajustes.pausaMs === undefined ? PAUSA_MS : ajustes.pausaMs;
    const reintentos = ajustes.reintentos === undefined ? REINTENTOS : ajustes.reintentos;
    const senal = ajustes.senal || null;
    const alProgreso = ajustes.alProgreso || function () {};
    const grupo = ajustes.grupo || {};
    const etiqueta = [grupo.grupo, grupo.materia].filter((parte) => parte).join(" - ");

    const resultado = {
      ok: false,
      motivo: null,
      error: "",
      cancelado: false,
      grupo: { grupo: String(grupo.grupo || ""), materia: String(grupo.materia || ""), etiqueta },
      total: 0,
      alumnos: [],
      incidencias: [],
    };
    const parar = (motivo, error) => {
      resultado.motivo = motivo;
      resultado.error = error;
      return resultado;
    };

    if (!resultado.grupo.grupo || !resultado.grupo.materia) return parar("sin-grupo", SIN_GRUPO);
    if (typeof pedir !== "function" || typeof pedirImagen !== "function") {
      throw new TypeError("generarInforme necesita pedir y pedirImagen");
    }

    // --- El portón de las peticiones: una cada vez, con pausa y cancelables ---

    let pedidas = 0;

    function cancelar() {
      const error = new Error(CANCELADO);
      error.cancelado = true;
      throw error;
    }

    function fatal(motivo, mensaje) {
      const error = new Error(mensaje);
      error.fatal = { motivo, error: mensaje };
      throw error;
    }

    // Un alumno que no se puede leer no para el informe (RF-19).
    function falloDeAlumno() {
      const error = new Error("alumno incompleto");
      error.estudiante = true;
      throw error;
    }

    async function antesDePedir() {
      if (senal && senal.aborted) cancelar();
      if (pedidas > 0 && pausaMs > 0) await esperar(pausaMs);
      if (senal && senal.aborted) cancelar();
    }

    async function unaPeticion(peticion, url) {
      await antesDePedir();
      pedidas += 1;
      return peticion(url);
    }

    // Un fallo de red o un error HTTP se reintenta; un cambio de pestaña, una
    // dirección ajena o la sesión caducada paran el informe (RF-18, RP-07).
    const FATALES = ["pestana", "bloqueado", "fuera-de-seneca", "direcciones"];

    function esPantallaDeSesion(respuesta) {
      return Boolean(
        respuesta &&
          (respuesta.motivo === "sesion" || respuesta.estado === 401 || respuesta.estado === 403 ||
            grupos.esPantallaDeAcceso(String(respuesta.html || "")))
      );
    }

    async function pedirPantalla(url) {
      for (let intento = 0; intento <= reintentos; intento += 1) {
        const respuesta = (await unaPeticion(pedir, url)) || {};
        if (esPantallaDeSesion(respuesta)) fatal("sesion", SESION);
        if (respuesta.ok) return respuesta;
        if (FATALES.includes(respuesta.motivo)) fatal(respuesta.motivo, respuesta.error || SIN_DIRECCIONES);
      }
      // Se ha agotado el margen de reintentos: este alumno se queda sin datos.
      return falloDeAlumno();
    }

    // La foto no puede tumbar el informe: si no se puede leer, su hueco queda
    // para la plantilla (S6, RF-17). Vale como imagen lo que Séneca dice
    // (`image/*`) y también lo que dicen sus bytes (JPEG, PNG, GIF o WebP):
    // puede contestar `application/octet-stream` o no decir el tipo (L47).
    function esImagen(respuesta) {
      const bytes = respuesta.bytes;
      if (!(bytes instanceof Uint8Array) || bytes.length === 0) return false;
      if (bytes.length > MAX_BYTES_FOTO) return false;
      const tipo = String(respuesta.tipo || "").trim().toLowerCase();
      return tipo.startsWith("image/") || peticion.tipoDeImagen(bytes) !== "";
    }

    async function pedirFoto(url) {
      let respuesta = null;
      try {
        respuesta = (await unaPeticion(pedirImagen, url)) || {};
      } catch (e) {
        if (e && (e.cancelado || e.fatal)) throw e;
        return null;
      }
      if (FATALES.includes(respuesta.motivo)) fatal(respuesta.motivo, respuesta.error || SIN_DIRECCIONES);
      if (!respuesta.ok) return null;
      return esImagen(respuesta) ? respuesta.bytes : null;
    }

    try {
      if (senal && senal.aborted) cancelar();

      let resuelto = null;
      try {
        resuelto = await ajustes.direcciones();
      } catch (e) {
        if (e && e.cancelado) throw e;
        fatal("pestana", (e && e.error) || (e && e.message) || SIN_DIRECCIONES);
      }
      if (!resuelto || !resuelto.ok || !resuelto.urls) {
        return parar((resuelto && resuelto.motivo) || "direcciones", (resuelto && resuelto.error) || SIN_DIRECCIONES);
      }
      const urls = resuelto.urls;

      // A3: las cuatro pantallas de siempre son obligatorias. Si falta una, se
      // para y se dice cuál; las del detalle pueden faltar sin parar nada.
      const faltan = CLAVES_OBLIGATORIAS.filter(
        (clave) => typeof urls[clave] !== "string" || urls[clave] === ""
      ).map((clave) => PAGINAS[clave]);
      if (faltan.length > 0) return parar("direcciones", avisoDePantallas(faltan));

      // 1. La lista, sin parámetros, para leer el desplegable del grupo.
      const lista = await pedirPantalla(urls.lista);
      const opcion = ruta.opcionDeGrupo(lista.html, resultado.grupo);
      if (opcion.error) return parar("sin-grupo", SIN_GRUPO_EN_LISTA);
      const curso = ruta.cAnnoSeleccionado(lista.html);
      if (curso.error) return parar("sin-grupo", SIN_GRUPO_EN_LISTA);

      // 2. La lista del grupo: una fila por alumno con sus parámetros.
      const delGrupo = await pedirPantalla(
        ruta.conParametros(urls.lista, ruta.parametrosDeLista({ valor: opcion.valor, cAnno: curso.valor }))
      );
      const emergentes = ruta.filasDeLista(delGrupo.html).emergentes;
      if (emergentes.length === 0) return parar("sin-alumnos", SIN_ALUMNOS);
      resultado.total = emergentes.length;

      const contexto = {
        urls,
        aluUni: ruta.aluUniDe(opcion.valor),
        cAnno: curso.valor,
      };

      // 3. Un alumno detrás de otro: su ficha, su foto, su expediente y sus
      //    detalles. Un fallo suyo no para a los demás (RF-19).
      for (let indice = 0; indice < emergentes.length; indice += 1) {
        const posicion = indice + 1;
        alProgreso({ indice: posicion, total: resultado.total });
        if (senal && senal.aborted) cancelar();
        try {
          resultado.alumnos.push(await alumnoDe(emergentes[indice], contexto));
        } catch (e) {
          if (e && (e.cancelado || e.fatal)) throw e;
          if (!(e && e.estudiante)) throw e;
          resultado.alumnos.push(alumnoVacio());
          resultado.incidencias.push({ posicion });
        }
      }

      async function alumnoDe(emergente, datos) {
        // Ficha (DatPersAlum): los datos personales, los médicos y la foto.
        const urlFicha = ruta.conParametros(
          datos.urls.ficha,
          ruta.parametrosDeFicha({ aluUni: datos.aluUni, cAnno: datos.cAnno, emergente })
        );
        const ficha = informe.datosDeFicha((await pedirPantalla(urlFicha)).html);

        // Foto (L13, L21): solo si la hay, solo de Séneca y solo imágenes. Su
        // dirección se descodifica y se resuelve contra la de la ficha (L47) y
        // nunca sale de Séneca.
        const foto = await fotoDe(ficha.foto, urlFicha);

        // Expediente (RegExpEleTipExp): una fila por enseñanza (L34).
        const expediente = await pedirPantalla(ruta.conParametros(datos.urls.expediente, emergente.valor));
        const filas = informe.filasDeExpedienteInforme(expediente.html);
        if (filas.length === 0) falloDeAlumno();
        const alumno = ruta.valorOculto(expediente.html, "X_ALUMNO");
        if (alumno === "") falloDeAlumno();

        const ordenadas = ordenarPorAnno(filas);
        const actual = ordenadas[ordenadas.length - 1];
        const previa = ordenadas.length > 1 ? ordenadas[ordenadas.length - 2] : null;

        // Detalle del curso que se cursa (RegDetExpEle / RegDetExpElePruAcc).
        // A3: sin esa pantalla se sigue; solo se quedan sin dato la media, el
        // último curso y la especialidad (RF-17). Si la petición falla, se
        // degrada exactamente lo mismo y el alumno sigue entero (R3-002).
        const urlDelActual = baseDeDetalle(datos.urls, actual);
        const detalles = new Map();
        const delActual = urlDelActual === "" ? "" : await pedirDetalleOpcional(alumno, actual);
        if (delActual !== "") detalles.set(actual.emergente.nombre, delActual);

        // ¿Hay curso del año académico anterior en el detalle actual? Si lo
        // hay, la media se calcula con él (L29, L31); si no, es el primer
        // curso de la enseñanza y se lee la media de Séneca (L25, L37).
        const cursos = informe.cursosConCentro(delActual);
        const ultimo = cursos[cursos.length - 1];
        const hayAnterior =
          ultimo !== undefined &&
          cursos.some(
            (cada) => informe.primerAnno(cada.anno) === informe.primerAnno(ultimo.anno) - 1
          );

        let notasMedias = "";
        if (delActual !== "" && !hayAnterior && previa) {
          const notas = await pedirPantalla(
            ruta.conParametros(
              datos.urls.notas,
              ruta.parametrosDeNotas({ alumno, emergente: previa.emergente })
            )
          );
          notasMedias = notas.html;
        }

        const nota = informe.resolverNotaMedia({ detalleActual: delActual, notasMediasAnterior: notasMedias });

        // La especialidad está en el detalle de cada ciclo o bachillerato
        // (L42): se pide el de las demás filas que la tienen. La fila del
        // curso actual no la necesita: su curso ya va en `ultimoCurso`.
        const especialidades = new Map();
        for (const fila of filas) {
          if (fila === actual) continue;
          if (!informe.esCicloOBachillerato(fila.estudios)) continue;
          if (baseDeDetalle(datos.urls, fila) === "") {
            especialidades.set(fila.emergente.nombre, "");
            continue;
          }
          const html = detalles.has(fila.emergente.nombre)
            ? detalles.get(fila.emergente.nombre)
            : await pedirDetalleOpcional(alumno, fila);
          detalles.set(fila.emergente.nombre, html);
          especialidades.set(fila.emergente.nombre, especialidadDe(html));
        }

        return {
          ficha,
          foto,
          expediente: filas.map((fila) => ({
            centro: fila.centro,
            estudios: fila.estudios,
            estado: fila.estado,
            especialidad: especialidades.get(fila.emergente.nombre) || "",
          })),
          ultimoCurso: delActual === "" ? {} : ultimoCursoDe({ hayAnterior, cursos, previa, detalles }),
          nota,
        };
      }

      async function pedirDetalle(alumno, fila) {
        const base = baseDeDetalle(contexto.urls, fila);
        if (base === "") return "";
        const respuesta = await pedirPantalla(ruta.conParametros(base, parametrosDeFila(alumno, fila.emergente)));
        return respuesta.html;
      }

      // El detalle es opcional (A3): si tras los reintentos no llega, se queda
      // sin dato solo lo que vive en él (R3-002). La sesión caducada, la
      // pestaña cerrada y la cancelación sí paran (RF-18, RF-23).
      async function pedirDetalleOpcional(alumno, fila) {
        try {
          return await pedirDetalle(alumno, fila);
        } catch (e) {
          if (e && (e.cancelado || e.fatal)) throw e;
          return "";
        }
      }

      async function fotoDe(foto, base) {
        if (!foto || !foto.hay || !foto.src) return null;
        // Las entidades HTML del `src` se descodifican antes de resolverlo (L47).
        const resuelta = ruta.urlDe(ruta.desescapar(foto.src), base);
        if (!resuelta.ok || !resuelta.url) return null;
        return pedirFoto(resuelta.url);
      }

      resultado.ok = true;
      return resultado;
    } catch (e) {
      if (e && e.cancelado) {
        resultado.cancelado = true;
        return parar("cancelado", CANCELADO);
      }
      if (e && e.fatal) return parar(e.fatal.motivo, e.fatal.error);
      throw e;
    }
  }

  // El último curso realizado con su centro (L40). Si la media se ha calculado,
  // es el curso del año anterior del detalle actual; si es la de Séneca, el
  // último curso del detalle de la fila anterior (cuando se ha pedido) y, si
  // no, el centro y los estudios de esa fila.
  function ultimoCursoDe(datos) {
    const { hayAnterior, cursos, previa, detalles } = datos || {};
    if (hayAnterior && Array.isArray(cursos) && cursos.length > 0) {
      const ultimo = cursos[cursos.length - 1];
      const anterior = cursos.find(
        (cada) => informe.primerAnno(cada.anno) === informe.primerAnno(ultimo.anno) - 1
      );
      if (anterior) return { curso: anterior.curso, anno: anterior.anno, centro: anterior.centro };
      return {};
    }
    if (!previa) return {};
    const delDetalle = detalles && detalles.get(previa.emergente.nombre);
    if (delDetalle) {
      const cursosDeLaFila = informe.cursosConCentro(delDetalle);
      const ultimo = cursosDeLaFila[cursosDeLaFila.length - 1];
      if (ultimo) return { curso: ultimo.curso, anno: ultimo.anno, centro: ultimo.centro };
    }
    return { curso: previa.estudios, anno: previa.cAnno, centro: previa.centro };
  }

  const api = {
    PAGINAS,
    NOMBRES,
    OBLIGATORIAS,
    CLAVES_OBLIGATORIAS,
    ETIQUETAS_PANTALLA,
    PANTALLAS,
    PAUSA_MS,
    REINTENTOS,
    MAX_BYTES_FOTO,
    TEXTO_PREPARANDO,
    SIN_GRUPO,
    SIN_GRUPO_EN_LISTA,
    SIN_ALUMNOS,
    SIN_DIRECCIONES,
    SESION,
    CANCELADO,
    NO_SE_PIERDE,
    generarInforme,
    tituloDeInforme,
    textoDeProgreso,
    mensajeIncidencias,
    avisoDePantallas,
    nombreDeArchivo,
    limpiarNombre,
    fechaEnIso,
    ordenarPorAnno,
    pruAccDe,
    baseDeDetalle,
    parametrosDeFila,
    especialidadDe,
    ultimoCursoDe,
    alumnoVacio,
  };
  if (enNode) module.exports = api;
  else raiz.SenecaGenerarInforme = api;
})(globalThis);
