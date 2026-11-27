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
  const MOTIVO_EN_DESARROLLO = "En desarrollo: todavía no genera el PDF.";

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

  // Pantalla «Informe inicial»: qué incluye (S3), privacidad (S6) y la acción,
  // que hoy está en desarrollo y lo dice (T5 y T6 aún no existen).
  function vistaInformeInicial() {
    return {
      titulo: navegacion.TITULO_INFORME,
      explicacion: EXPLICACION_INFORME,
      privacidad: PRIVACIDAD_INFORME,
      accion: {
        id: "generar-pdf",
        etiqueta: "Generar PDF",
        disponible: false,
        motivo: MOTIVO_EN_DESARROLLO,
      },
    };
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
    MOTIVO_EN_DESARROLLO,
    EXPLICACION_INFORME,
    PRIVACIDAD_INFORME,
    opcionesGrupo,
    vistaInicio,
    vistaGrupo,
    vistaInformeInicial,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.Pantallas = api;
})(globalThis);
