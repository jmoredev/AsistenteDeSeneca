"use strict";

// Modelos de vista de las tres pantallas (S1, S2, S3 y S6 de
// odd/tasks/informe-inicial.md): qué textos y qué opciones pinta el panel en
// cada una. Código puro, sin DOM ni `chrome.*`: los tests de Node ven lo mismo
// que el docente.
//
// Los grupos de Inicio salen de la carga inicial guardada, con el modelo de
// siempre (alumnado-vista.js), y la fecha con el formateador de la carga
// (carga-inicial.js): aquí no se reimplementa nada de eso.

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const alumnadoVista = enNode ? require("./alumnado-vista.js") : raiz.AlumnadoVista;
  const cargaInicial = enNode ? require("./carga-inicial.js") : raiz.CargaInicial;
  const navegacion = enNode ? require("./navegacion.js") : raiz.Navegacion;

  const TITULO_INICIO = "Ayudante de Séneca";
  const SECCION_GRUPOS = "Tus grupos";
  const AYUDA_GRUPOS = "Elige un grupo para empezar.";

  // La opción disponible hoy (S2). Las futuras se ofrecen deshabilitadas y con
  // el motivo en texto, nunca solo con color (design/system.md §4).
  const OPCION_INFORME = {
    id: "informe-inicial",
    etiqueta: navegacion.TITULO_INFORME,
    nota: "Datos de cada alumno en un PDF.",
    disponible: true,
    motivo: "",
  };

  // Texto exacto de design/system.md §4 y §8: «Próximamente: aún no está
  // disponible» y, en la nota de un botón de 320 px, «Próximamente.».
  const MOTIVO_PROXIMAMENTE = "aún no está disponible.";
  const NOTA_PROXIMAMENTE = "Próximamente.";

  // «Generar PDF» (T6) necesita el grupo elegido y la pestaña de Séneca desde
  // la que se lee: sin uno de los dos no se ofrece y se dice por qué.
  const MOTIVO_SIN_GRUPO = "Elige un grupo en Inicio para generar su informe.";
  const MOTIVO_SIN_SENECA = "Abre Séneca en una pestaña y vuelve a intentarlo.";

  // La página propia donde se genera y se descarga el informe (T6, S6).
  const PAGINA_INFORME = "informe.html";

  const OPCIONES_FUTURAS = [
    { id: "boletin-notas", etiqueta: "Boletín de notas" },
    { id: "listado-faltas", etiqueta: "Listado de faltas" },
  ];

  const NOTA_DESDE = "Desde dónde: Grupos de alumnos/as.";

  // El motivo de las opciones futuras, en texto y a la vista: el botón lleva
  // «Próximamente.» y aquí se explica qué significa.
  const NOTA_FUTURAS =
    "Las opciones marcadas «Próximamente» aún no están disponibles: llegarán en otra versión.";

  const PRIVACIDAD_GRUPO =
    "Los datos del alumnado solo están en memoria mientras dura la tarea: no se guardan en el navegador, " +
    "no se registran y no se envían a ningún sitio, tampoco los de salud.";

  // Una sola frase con lo que incluye el informe (S3), sin jerga (RU-01).
  const EXPLICACION_INFORME =
    "Un PDF con cada alumno del grupo: nombre completo, edad, localidad y municipio de residencia, " +
    "si está emancipado, datos médicos (enfermedades, tratamiento periódico, alergias a medicamentos " +
    "e intolerancias alimenticias), su expediente electrónico (centro, estudios y si ha titulado) " +
    "y la nota media de la última enseñanza cursada que no sea la actual.";

  const PRIVACIDAD_INFORME =
    "Los datos del alumnado, también los de salud, solo están en memoria mientras dura la tarea: " +
    "no se guardan en el navegador, no se registran y no se envían a ningún sitio. " +
    "Solo salen en el PDF cuando lo descargas.";

  // Opciones de la pantalla del grupo: la de hoy disponible y las futuras
  // deshabilitadas con su motivo en texto.
  function opcionesGrupo() {
    return [
      { ...OPCION_INFORME },
      ...OPCIONES_FUTURAS.map((futura) => ({
        id: futura.id,
        etiqueta: futura.etiqueta,
        nota: `Próximamente: ${MOTIVO_PROXIMAMENTE}`,
        notaBoton: NOTA_PROXIMAMENTE,
        disponible: false,
        motivo: MOTIVO_PROXIMAMENTE,
      })),
    ];
  }

  // Inicio: la raíz. Los grupos, sin pantalla intermedia, y de dónde salen.
  function vistaInicio(carga) {
    const grupos = alumnadoVista.vistaDesdeCarga(carga);
    return {
      ...grupos,
      titulo: TITULO_INICIO,
      seccionGrupos: SECCION_GRUPOS,
      ayuda: AYUDA_GRUPOS,
      fecha: carga ? cargaInicial.textoCargadoEl(carga.cargadoEl) : "",
    };
  }

  // Pantalla del grupo: título con las mismas palabras que la fila pulsada,
  // cuántos alumnos tiene y sus opciones de informe (S2).
  function vistaGrupo(grupo) {
    const etiqueta = String((grupo && grupo.etiqueta) || "");
    const alumnos = Number((grupo && grupo.alumnos) || 0);
    return {
      titulo: etiqueta,
      cuenta: alumnadoVista.textoAlumnos(alumnos),
      opciones: opcionesGrupo(),
      notaDesde: NOTA_DESDE,
      notaFuturas: NOTA_FUTURAS,
      privacidad: PRIVACIDAD_GRUPO,
    };
  }

  // Pantalla «Informe inicial»: qué incluye (S3), privacidad (S6) y la acción
  // que lo genera en su propia pestaña (T6). Sin grupo elegido —o sin la
  // pestaña de Séneca— se ve deshabilitada con el motivo en texto (§4).
  function vistaInformeInicial(grupo, opciones) {
    const enSeneca = !opciones || opciones.enSeneca !== false;
    const elegido = Boolean(grupo && grupo.grupo && grupo.materia);
    const disponible = enSeneca && elegido;
    return {
      titulo: navegacion.TITULO_INFORME,
      explicacion: EXPLICACION_INFORME,
      privacidad: PRIVACIDAD_INFORME,
      accion: {
        id: "generar-pdf",
        etiqueta: "Generar PDF",
        disponible,
        motivo: disponible ? "" : enSeneca ? MOTIVO_SIN_GRUPO : MOTIVO_SIN_SENECA,
      },
      // Lo único que viaja a la pestaña del informe: la clave del grupo y la
      // pestaña de Séneca (nunca a la inversa).
      grupo: elegido ? { grupo: String(grupo.grupo), materia: String(grupo.materia) } : null,
    };
  }

  // La dirección de la pestaña del informe, con la clave del grupo y la
  // pestaña de Séneca desde la que se lee (T6). Sin grupo o sin pestaña no hay
  // dirección: no se inventa.
  function urlInforme(datos) {
    const ajustes = datos || {};
    const grupo = String(ajustes.grupo === undefined || ajustes.grupo === null ? "" : ajustes.grupo).trim();
    const materia = String(ajustes.materia === undefined || ajustes.materia === null ? "" : ajustes.materia).trim();
    const pestana = Number(ajustes.pestana);
    if (grupo === "" || materia === "") return "";
    if (!Number.isInteger(pestana) || pestana <= 0) return "";
    return (
      `${PAGINA_INFORME}?grupo=${encodeURIComponent(grupo)}` +
      `&materia=${encodeURIComponent(materia)}` +
      `&pestana=${pestana}`
    );
  }

  const api = {
    TITULO_INICIO,
    SECCION_GRUPOS,
    AYUDA_GRUPOS,
    NOTA_DESDE,
    NOTA_FUTURAS,
    TITULO_INFORME: navegacion.TITULO_INFORME,
    MOTIVO_PROXIMAMENTE,
    NOTA_PROXIMAMENTE,
    MOTIVO_SIN_GRUPO,
    MOTIVO_SIN_SENECA,
    PAGINA_INFORME,
    EXPLICACION_INFORME,
    PRIVACIDAD_INFORME,
    opcionesGrupo,
    vistaInicio,
    vistaGrupo,
    vistaInformeInicial,
    urlInforme,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.Pantallas = api;
})(globalThis);
