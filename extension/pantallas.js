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

  // S5 de odd/tasks/panel-compacto.md: el párrafo que explicaba «Próximamente»
  // sobra, porque cada botón ya lo dice en su nota.
  const PRIVACIDAD_GRUPO =
    "Los datos del alumnado solo están en memoria mientras dura la tarea: no se guardan ni se envían a ningún sitio.";

  // Una sola frase con lo que incluye el informe (S3), sin jerga (RU-01). El
  // detalle completo ya no se cuenta aquí: vive en su pantalla (S5).
  const EXPLICACION_INFORME = "Ficha, datos médicos y expediente de cada alumno, con su nota media.";

  // El enlace terciario que abre el detalle, en vez de alargar esta pantalla.
  const ENLACE_QUE_INCLUYE = "¿Qué incluye el informe?";

  // La nota de «Generar PDF» cuando sí se ofrece: dice qué pasará (RU-01).
  const NOTA_PESTANA_NUEVA = "Se genera en una pestaña nueva.";

  const PRIVACIDAD_INFORME =
    "Los datos, también los de salud, solo están en memoria: no se guardan ni se envían. " +
    "Solo salen en el PDF que descargas.";

  // Pantalla «Qué incluye el informe» (S5): el detalle largo de la utilidad, en
  // su propia pantalla y sin acción principal. Los textos son los de la
  // maqueta elegida (design/textos-compactos/01-enlace-bajo-boton.html, L4) y
  // cubren los datos que nombraba la explicación larga (S3, S4).
  const TITULO_QUE_INCLUYE = navegacion.TITULO_QUE_INCLUYE;
  const INTRO_QUE_INCLUYE = "Para cada alumno del grupo, tres apartados:";
  const APARTADOS_QUE_INCLUYE = [
    {
      titulo: "Datos personales",
      elementos: [
        "Foto",
        "Nombre completo y edad",
        "Nacionalidad",
        "Localidad y municipio de residencia",
        "Si está emancipado",
      ],
    },
    {
      titulo: "Datos médicos",
      elementos: [
        "Enfermedades y tratamiento periódico",
        "Alergias a medicamentos",
        "Intolerancias alimenticias",
        "Si no hay nada, lo dice",
      ],
    },
    {
      titulo: "Datos académicos",
      elementos: [
        "Expediente electrónico: centro, estudios y si ha titulado",
        "Último curso realizado, con su centro y nota media",
        "Especialidad, si es ciclo o bachillerato",
        "Si es repetidor",
      ],
    },
  ];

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
      privacidad: PRIVACIDAD_GRUPO,
    };
  }

  // Pantalla «Informe inicial»: el resumen en una frase (S3), el enlace al
  // detalle (S5), la privacidad (S6) y la acción que lo genera en su propia
  // pestaña (T6). Sin grupo elegido —o sin la pestaña de Séneca— se ve
  // deshabilitada con el motivo en texto (§4).
  function vistaInformeInicial(grupo, opciones) {
    const enSeneca = !opciones || opciones.enSeneca !== false;
    const elegido = Boolean(grupo && grupo.grupo && grupo.materia);
    const disponible = enSeneca && elegido;
    const motivo = disponible ? "" : enSeneca ? MOTIVO_SIN_GRUPO : MOTIVO_SIN_SENECA;
    return {
      titulo: navegacion.TITULO_INFORME,
      explicacion: EXPLICACION_INFORME,
      detalle: { id: "abrir-que-incluye", etiqueta: ENLACE_QUE_INCLUYE },
      privacidad: PRIVACIDAD_INFORME,
      accion: {
        id: "generar-pdf",
        etiqueta: "Generar PDF",
        disponible,
        motivo,
        // La nota del botón: si se ofrece, qué pasará; si no, por qué no.
        nota: disponible ? NOTA_PESTANA_NUEVA : motivo,
      },
      // Lo único que viaja a la pestaña del informe: la clave del grupo y la
      // pestaña de Séneca (nunca a la inversa).
      grupo: elegido ? { grupo: String(grupo.grupo), materia: String(grupo.materia) } : null,
    };
  }

  // Pantalla «Qué incluye el informe» (S5): solo lectura. Devuelve una copia de
  // los apartados para que nadie cambie el modelo pintando el panel.
  function vistaQueIncluye() {
    return {
      titulo: TITULO_QUE_INCLUYE,
      intro: INTRO_QUE_INCLUYE,
      apartados: APARTADOS_QUE_INCLUYE.map((apartado) => ({
        titulo: apartado.titulo,
        elementos: apartado.elementos.slice(),
      })),
      desde: NOTA_DESDE,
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
    TITULO_INFORME: navegacion.TITULO_INFORME,
    TITULO_QUE_INCLUYE,
    MOTIVO_PROXIMAMENTE,
    NOTA_PROXIMAMENTE,
    MOTIVO_SIN_GRUPO,
    MOTIVO_SIN_SENECA,
    PAGINA_INFORME,
    EXPLICACION_INFORME,
    ENLACE_QUE_INCLUYE,
    NOTA_PESTANA_NUEVA,
    PRIVACIDAD_INFORME,
    opcionesGrupo,
    vistaInicio,
    vistaGrupo,
    vistaInformeInicial,
    vistaQueIncluye,
    urlInforme,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.Pantallas = api;
})(globalThis);
