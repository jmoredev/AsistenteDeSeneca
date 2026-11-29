"use strict";

// Panel de la extensión: detección de Séneca (RF-01, RF-03 de REQUISITOS.md),
// carga inicial de datos (S7 y D13) y utilidades. Nada sale del navegador: la
// carga lee Séneca en segundo plano (seneca/peticion.js) y su resultado se
// guarda solo en `chrome.storage.local`, nunca se sincroniza ni se envía.
//
// El panel navega por pantallas (S1 de odd/tasks/informe-inicial.md): Inicio
// (raíz, con los grupos), Grupo, «Informe inicial» y «Qué incluye el informe»
// (S5 de odd/tasks/panel-compacto.md), con una cabecera fija «← Volver» y el
// título como ubicación (dirección 01, L8). La pila vive en navegacion.js y
// los textos en pantallas.js, ambos puros y probados en Node; aquí solo se
// pinta y se conectan los botones.

// La detección del host y la lectura de la pestaña viven en sitio-seneca.js:
// solo `seneca.juntadeandalucia.es`, y sin errores sin capturar si la consulta
// de pestañas falla (T9).

// Almacenamiento local de la propia extensión (RP-04, D13): la carga inicial y
// el ajuste de tamaño de texto (RU-06), las dos claves de almacen-local.js,
// borrables con «Olvidar todo» (RP-08).
const Almacen = {
  async leer() {
    const guardado = await chrome.storage.local.get(CargaInicial.CLAVE);
    return (guardado && guardado[CargaInicial.CLAVE]) || null;
  },
  async guardar(carga) {
    await chrome.storage.local.set({ [CargaInicial.CLAVE]: carga });
  },
  async borrar() {
    // Una sola función borra todas las claves: «Olvidar todo» no deja nada.
    await AlmacenLocal.borrarTodo(chrome.storage.local);
  },
  async leerPreferencia() {
    const guardado = await chrome.storage.local.get(PreferenciaTexto.CLAVE);
    return guardado ? guardado[PreferenciaTexto.CLAVE] : null;
  },
  async guardarPreferencia(valor) {
    await chrome.storage.local.set({ [PreferenciaTexto.CLAVE]: valor });
  },
  // Lectura de todas las claves propias, para saber si «Olvidar todo» tiene
  // algo que borrar aunque sea solo el tamaño de texto (RP-08, R3-002).
  async leerTodas(claves) {
    return chrome.storage.local.get(claves);
  },
};

// El tamaño del texto es una preferencia del panel, no de Séneca: se aplica
// antes de saber si la pestaña es de Séneca (RU-06).
async function aplicarTamanoGuardado() {
  const tamano = await PreferenciaTexto.leer({ leer: Almacen.leerPreferencia });
  document.documentElement.style.fontSize = PreferenciaTexto.raizDe(tamano);
  return tamano;
}

async function main() {
  const estado = document.getElementById("estado");
  const aviso = document.getElementById("aviso");
  const tamanoGuardado = await aplicarTamanoGuardado();

  // `chrome.tabs.query` puede fallar o no traer pestaña o dirección: se
  // explica en español en vez de dejar un error sin capturar (T9, RF-24).
  const leida = await SitioSeneca.leerPestanaActiva(() =>
    chrome.tabs.query({ active: true, currentWindow: true })
  );
  if (!leida.ok) {
    estado.textContent = leida.mensaje;
    aviso.textContent = leida.ayuda;
    aviso.hidden = false;
    return;
  }

  if (!SitioSeneca.esUrlSeneca(leida.url)) {
    estado.textContent = SitioSeneca.MENSAJE_NO_SENECA;
    aviso.textContent = SitioSeneca.AYUDA_NO_SENECA;
    aviso.hidden = false;
    return;
  }

  const tab = leida.pestana;
  estado.textContent = "Séneca detectado: la extensión está activa.";
  // El diagnóstico se conecta antes de leer el almacén y no depende de la
  // carga inicial: su salida es la misma que antes (T7, T10).
  conectarDiagnostico(tab);
  const panel = conectarPanel(tab, tamanoGuardado);
  await panel.iniciar();
}

function conectarDiagnostico(tab) {
  const boton = document.getElementById("diagnostico");
  const salida = document.getElementById("diagnostico-salida");
  boton.addEventListener("click", async () => {
    boton.disabled = true;
    salida.hidden = false;
    salida.textContent = "";
    try {
      await Diagnostico.ejecutar(tab.id, salida);
    } finally {
      boton.disabled = false;
    }
  });

  // T10: la ruta por alumno (lista, ficha, expediente y notas medias) con GET
  // en segundo plano. Parte del primer grupo guardado, así que lee la carga del
  // almacén al pulsar; el informe solo se pinta aquí (S6).
  const botonFicha = document.getElementById("diagnostico-ficha");
  const salidaFicha = document.getElementById("diagnostico-ficha-salida");
  botonFicha.addEventListener("click", async () => {
    botonFicha.disabled = true;
    salidaFicha.hidden = false;
    salidaFicha.textContent = "";
    try {
      await DiagnosticoFicha.ejecutar(tab.id, salidaFicha, { leerCarga: Almacen.leer });
    } finally {
      botonFicha.disabled = false;
    }
  });
}

// Carga inicial (S7), pantallas (S1) y utilidades. La petición a Séneca se
// sigue haciendo con `SenecaPeticion.obtenerPantalla`, en serie y solo al
// cargar o actualizar.
function conectarPanel(tab, tamanoGuardado) {
  const dom = {
    // Cabecera fija de las pantallas que no son la raíz.
    cabecera: document.getElementById("cabecera"),
    volver: document.getElementById("volver"),
    cabeceraTitulo: document.getElementById("cabecera-titulo"),

    // Inicio.
    pantallaInicio: document.getElementById("pantalla-inicio"),
    inicioTitulo: document.getElementById("inicio-titulo"),
    progreso: document.getElementById("carga-progreso"),
    fallos: document.getElementById("carga-fallos"),
    mensaje: document.getElementById("carga-mensaje"),
    primerUso: document.getElementById("primer-uso"),
    primerUsoTitulo: document.getElementById("primer-uso-titulo"),
    primerUsoExplicacion: document.getElementById("primer-uso-explicacion"),
    cargar: document.getElementById("cargar-datos"),
    inicioDatos: document.getElementById("inicio-datos"),
    fecha: document.getElementById("carga-fecha"),
    gruposTitulo: document.getElementById("inicio-grupos-titulo"),
    ayuda: document.getElementById("inicio-ayuda"),
    avisos: document.getElementById("alumnado-avisos"),
    error: document.getElementById("alumnado-error"),
    lista: document.getElementById("alumnado-lista"),
    vacio: document.getElementById("alumnado-vacio"),
    confirmacion: document.getElementById("olvidar-confirmacion"),
    pregunta: document.getElementById("olvidar-pregunta"),
    confirmar: document.getElementById("olvidar-confirmar"),
    cancelar: document.getElementById("olvidar-cancelar"),
    utilidades: document.getElementById("inicio-utilidades"),
    actualizar: document.getElementById("actualizar-datos"),
    actualizarEtiqueta: document.getElementById("actualizar-datos-etiqueta"),
    olvidar: document.getElementById("olvidar-todo"),
    olvidarEtiqueta: document.getElementById("olvidar-todo-etiqueta"),
    olvidarPrimerUso: document.getElementById("olvidar-todo-primer-uso"),
    olvidarPrimerUsoEtiqueta: document.getElementById("olvidar-todo-primer-uso-etiqueta"),
    tamano: {
      normal: document.getElementById("tamano-normal"),
      grande: document.getElementById("tamano-grande"),
      "muy-grande": document.getElementById("tamano-muy-grande"),
    },
    tamanoAviso: document.getElementById("tamano-aviso"),

    // Pantalla del grupo.
    pantallaGrupo: document.getElementById("pantalla-grupo"),
    grupoCuenta: document.getElementById("grupo-cuenta"),
    informeInicial: document.getElementById("informe-inicial"),
    informeInicialEtiqueta: document.getElementById("informe-inicial-etiqueta"),
    informeInicialNota: document.getElementById("informe-inicial-nota"),
    grupoDesde: document.getElementById("grupo-desde"),
    boletinNotas: document.getElementById("boletin-notas"),
    boletinNotasEtiqueta: document.getElementById("boletin-notas-etiqueta"),
    boletinNotasNota: document.getElementById("boletin-notas-nota"),
    listadoFaltas: document.getElementById("listado-faltas"),
    listadoFaltasEtiqueta: document.getElementById("listado-faltas-etiqueta"),
    listadoFaltasNota: document.getElementById("listado-faltas-nota"),
    grupoPrivacidad: document.getElementById("grupo-privacidad"),

    // Pantalla «Informe inicial».
    pantallaInforme: document.getElementById("pantalla-informe"),
    informeExplicacion: document.getElementById("informe-explicacion"),
    informePrivacidad: document.getElementById("informe-privacidad"),
    generarPdf: document.getElementById("generar-pdf"),
    generarPdfEtiqueta: document.getElementById("generar-pdf-etiqueta"),
    generarPdfNota: document.getElementById("generar-pdf-nota"),
    abrirQueIncluye: document.getElementById("abrir-que-incluye"),

    // Pantalla «Qué incluye el informe» (S5): solo lectura.
    pantallaQueIncluye: document.getElementById("pantalla-que-incluye"),
    queIncluyeIntro: document.getElementById("que-incluye-intro"),
    queIncluyeApartados: document.getElementById("que-incluye-apartados"),
    queIncluyeDesde: document.getElementById("que-incluye-desde"),
  };

  // Una sección por pantalla, para no repetir la lista en cada pintado.
  const pantallas = {
    inicio: dom.pantallaInicio,
    grupo: dom.pantallaGrupo,
    "informe-inicial": dom.pantallaInforme,
    "que-incluye": dom.pantallaQueIncluye,
  };

  let navegacion = Navegacion.crear(); // pila de pantallas (navegacion.js)
  let carga = null; // última carga guardada (o null si no hay ninguna útil)
  let grupoElegido = null; // la fila de Inicio que se pulsó (T6: viaja al informe)
  let progreso = []; // estado de cada elemento mientras se carga
  let vista = null; // lo último pintado en Inicio
  let ocupado = false; // hay una carga o un borrado en marcha
  let errorGuardado = ""; // aviso si el navegador no dejó guardar
  let errorLectura = ""; // aviso si no se pudo leer lo guardado (S8.4)
  let lecturaFallida = false; // no se sabe qué hay guardado: no se escribe encima
  let conservada = false; // la última carga falló y se mantienen los datos anteriores
  let avisoConservada = ""; // qué falló y de cuándo son los datos que se mantienen
  let confirmandoOlvidar = false; // «Olvidar todo» está pidiendo confirmación (RP-08)
  let origenOlvidar = ""; // botón que abrió la confirmación, para devolverle el foco
  let hayGuardado = false; // hay algo en las claves propias: se puede borrar (RP-08)
  let tamanoTexto = PreferenciaTexto.normalizar(tamanoGuardado); // RU-06

  dom.mensaje.hidden = true;
  pintarTextosFijos();
  aplicarTamanoTexto(tamanoTexto);

  // Textos que no dependen de los datos, con los ayudantes ya probados.
  function pintarTextosFijos() {
    dom.primerUsoTitulo.textContent = CargaInicial.TITULO_PRIMER_USO;
    dom.primerUsoExplicacion.textContent = CargaInicial.EXPLICACION_PRIMER_USO;
    dom.cargar.textContent = CargaInicial.TEXTO_CARGAR;
    dom.actualizarEtiqueta.textContent = CargaInicial.TEXTO_ACTUALIZAR;
    dom.olvidarEtiqueta.textContent = CargaInicial.TEXTO_OLVIDAR;
    dom.olvidarPrimerUsoEtiqueta.textContent = CargaInicial.TEXTO_OLVIDAR;

    const textos = OlvidarConfirmacion.TEXTOS;
    dom.pregunta.textContent = textos.pregunta;
    dom.confirmar.textContent = textos.confirmar;
    dom.cancelar.textContent = textos.cancelar;

    dom.gruposTitulo.textContent = Pantallas.SECCION_GRUPOS;
    dom.ayuda.textContent = Pantallas.AYUDA_GRUPOS;

    pintarOpcionesDeGrupo();
    pintarQueIncluye();
    // La pantalla del informe se pinta con el grupo elegido al entrar; aquí
    // queda sin grupo, que es su estado inicial (T6).
    pintarInformeInicial(null);
  }

  // Pantalla «Informe inicial»: la acción principal (con su nota), el resumen
  // en una frase, el enlace al detalle y la privacidad (S2, S3, S5, S6).
  // «Generar PDF» solo se habilita con un grupo elegido en Séneca y abre el
  // informe en su propia pestaña (T6).
  function pintarInformeInicial(grupo) {
    const informe = Pantallas.vistaInformeInicial(grupo);
    dom.generarPdfEtiqueta.textContent = informe.accion.etiqueta;
    dom.generarPdfNota.textContent = informe.accion.nota;
    dom.generarPdf.disabled = !informe.accion.disponible;
    dom.informeExplicacion.textContent = informe.explicacion;
    dom.abrirQueIncluye.textContent = informe.detalle.etiqueta;
    dom.informePrivacidad.textContent = informe.privacidad;
  }

  // Pantalla «Qué incluye el informe» (S5): el detalle completo, en apartados
  // con sus listas, y «Desde dónde». Sin acción principal: es solo lectura.
  function pintarQueIncluye() {
    const modelo = Pantallas.vistaQueIncluye();
    dom.queIncluyeIntro.textContent = modelo.intro;
    dom.queIncluyeApartados.textContent = "";
    for (const apartado of modelo.apartados) {
      const titulo = document.createElement("h2");
      titulo.className = "seccion";
      titulo.textContent = apartado.titulo;

      const lista = document.createElement("ul");
      lista.className = "lista";
      for (const elemento of apartado.elementos) {
        const item = document.createElement("li");
        item.textContent = elemento;
        lista.append(item);
      }
      dom.queIncluyeApartados.append(titulo, lista);
    }
    dom.queIncluyeDesde.textContent = modelo.desde;
  }

  // Opciones de la pantalla del grupo: la de hoy y las futuras con su motivo.
  function pintarOpcionesDeGrupo() {
    const porId = new Map(Pantallas.opcionesGrupo().map((opcion) => [opcion.id, opcion]));
    const destinos = [
      [dom.informeInicial, dom.informeInicialEtiqueta, dom.informeInicialNota, "informe-inicial"],
      [dom.boletinNotas, dom.boletinNotasEtiqueta, dom.boletinNotasNota, "boletin-notas"],
      [dom.listadoFaltas, dom.listadoFaltasEtiqueta, dom.listadoFaltasNota, "listado-faltas"],
    ];
    for (const [boton, etiqueta, nota, id] of destinos) {
      const opcion = porId.get(id);
      etiqueta.textContent = opcion.etiqueta;
      // En un botón de 320 px la nota se abrevia, como pide el sistema (§4).
      nota.textContent = opcion.disponible ? opcion.nota : Pantallas.NOTA_PROXIMAMENTE;
      boton.disabled = !opcion.disponible;
    }
  }

  // --- Pantallas y navegación (S1) ---

  function pintarPantalla(opciones) {
    const actual = Navegacion.actual(navegacion);
    for (const [nombre, seccion] of Object.entries(pantallas)) {
      seccion.hidden = nombre !== actual.pantalla;
    }
    const raiz = Navegacion.esRaiz(navegacion);
    // En Inicio no hay «Volver»: es la raíz (§5).
    dom.cabecera.hidden = raiz;
    dom.cabeceraTitulo.textContent = raiz ? "" : Navegacion.titulo(navegacion);
    // Al cambiar de pantalla el foco va al título, para que el lector de
    // pantalla anuncie dónde estamos (§9).
    if (!raiz && opciones && opciones.foco) dom.cabeceraTitulo.focus();
  }

  function irA(pantalla, datos) {
    if (ocupado) return;
    // Cambiar de pantalla cierra una confirmación abierta (R3-003): si se
    // quedaba detrás, Escape cancelaba algo que no se veía y volver a Inicio
    // la reabría tal cual.
    confirmandoOlvidar = OlvidarConfirmacion.alCambiarDePantalla().confirmando;
    pintarConfirmacion();
    const activo = document.activeElement;
    const origen = (datos && datos.origen) || (activo && activo.id) || "";
    navegacion = Navegacion.ir(navegacion, {
      pantalla,
      grupo: (datos && datos.grupo) || "",
      origen,
    });
    pintarPantalla({ foco: true });
  }

  // «Volver» nunca se oculta ni se deshabilita y sube un solo paso (§5).
  function volver() {
    const resultado = Navegacion.volver(navegacion);
    if (!resultado.desde) return;
    navegacion = resultado.estado;
    pintarPantalla();
    enfocar(resultado.desde.origen);
  }

  // Devuelve el foco al elemento que abrió la pantalla y, si ya no existe,
  // al título de la pantalla en la que estamos.
  function enfocar(id) {
    const elemento = id ? document.getElementById(id) : null;
    if (elemento && typeof elemento.focus === "function" && !elemento.hidden) {
      elemento.focus();
      return;
    }
    if (Navegacion.esRaiz(navegacion)) dom.inicioTitulo.focus();
    else dom.cabeceraTitulo.focus();
  }

  // --- Carga inicial ---

  async function pedirPantalla(textoEnlace) {
    try {
      const r = await SenecaPeticion.obtenerPantalla(tab.id, textoEnlace);
      return { ok: r.ok, html: r.html, error: r.error || "" };
    } catch (e) {
      return { ok: false, html: "", error: SenecaPeticion.ERROR_INESPERADO };
    }
  }

  function pintarProgreso() {
    dom.progreso.textContent = "";
    for (const linea of CargaInicial.lineasDeProgreso(progreso)) {
      const parrafo = document.createElement("p");
      parrafo.className = `progreso-linea progreso-${linea.estado}`;
      parrafo.textContent = linea.texto;
      dom.progreso.append(parrafo);
    }
    dom.progreso.hidden = progreso.length === 0;
  }

  function pintarCarga() {
    const completa = CargaInicial.estaCompleta(carga);
    dom.primerUso.hidden = completa;
    // Inicio: los grupos sustituyen a «Preparar la extensión» (S2, RU-02).
    dom.inicioDatos.hidden = !completa;
    dom.utilidades.hidden = !completa;

    if (completa) {
      dom.fecha.textContent = CargaInicial.textoCargadoEl(carga.cargadoEl);
      vista = AlumnadoVista.vistaDesdeCarga(carga);
    } else {
      dom.fecha.textContent = "";
      vista = null;
    }

    // Qué falló (o si el navegador no dejó guardar), para poder reintentar.
    const fallos = CargaInicial.fallosDeCarga(carga);
    const partes = [CargaInicial.textoFallos(fallos), errorGuardado, errorLectura, avisoConservada].filter(Boolean);
    dom.fallos.textContent = partes.join(" ");
    dom.fallos.hidden = partes.length === 0;
    dom.cargar.textContent = fallos.length === 0 ? CargaInicial.TEXTO_CARGAR : CargaInicial.TEXTO_REINTENTAR;

    pintarProgreso();
    pintarAlumnado();
    pintarConfirmacion();
  }

  async function cargarDatos() {
    if (ocupado) return;
    // Con la lectura del almacén fallida no se escribe nada: podría borrar
    // datos buenos que no hemos podido leer (S8.4).
    if (lecturaFallida) {
      dom.fallos.textContent = CargaInicial.MENSAJE_SIN_LEER;
      dom.fallos.hidden = false;
      return;
    }
    ocupado = true;
    bloquear(true);
    errorGuardado = "";
    conservada = false;
    avisoConservada = "";
    dom.mensaje.hidden = true;
    dom.mensaje.textContent = "";
    reiniciarAlumnado();

    progreso = CargaInicial.progresoInicial();
    pintarProgreso();

    let nueva = null;
    let sinCarga = false;
    try {
      nueva = await CargaInicial.ejecutarCarga({
        pedir: pedirPantalla,
        ahora: () => new Date(),
        alProgreso: (lineas) => {
          progreso = lineas;
          pintarProgreso();
        },
      });
    } catch (e) {
      nueva = null;
      sinCarga = true;
    }

    // Una carga nueva que falla no borra la anterior si era buena (T9) y un
    // fallo del almacén tampoco (S8.3): se conserva lo que ya funcionaba y se
    // explica qué pasó y de cuándo son los datos.
    let decision;
    try {
      decision = await CargaInicial.aplicarCarga({
        anterior: carga,
        nueva,
        guardar: Almacen.guardar,
        lecturaFallida,
      });
    } catch (e) {
      decision = { carga: null, conservada: false, aviso: "", errorGuardado: CargaInicial.MENSAJE_SIN_GUARDAR };
    }

    carga = decision.carga;
    conservada = decision.conservada;
    avisoConservada = decision.aviso;
    errorGuardado = decision.errorGuardado || "";
    // Si la carga ni siquiera pudo empezar y no hay datos que conservar, el
    // panel lo dice como siempre.
    if (sinCarga && !conservada) errorGuardado = CargaInicial.MENSAJE_SIN_CARGA;

    // Con la carga completa el progreso deja paso a los grupos.
    if (CargaInicial.estaCompleta(carga)) progreso = [];

    ocupado = false;
    bloquear(false);
    await refrescarHayGuardado();
    pintarCarga();

    // Los datos nuevos se leen en Inicio, así que la pila vuelve a la raíz.
    navegacion = Navegacion.crear();
    pintarPantalla();
    if (CargaInicial.estaCompleta(carga)) enfocarPrimerGrupo();
    else dom.cargar.focus();
  }

  function enfocarPrimerGrupo() {
    const primera = dom.lista.querySelector("button.fila-grupo");
    if (primera) primera.focus();
    else dom.actualizar.focus();
  }

  // --- «Olvidar todo» con confirmación (RP-08) ---

  // Relee si queda algo en las claves propias de la extensión (R3-002). No
  // pinta: quien llama pinta después, con el resto del estado ya al día.
  async function refrescarHayGuardado() {
    hayGuardado = await AlmacenLocal.hayAlgoGuardado({ leer: Almacen.leerTodas });
  }

  function pintarConfirmacion() {
    // RP-08: «Olvidar todo» se ofrece con cualquier dato guardado, también si
    // lo único que hay es el tamaño de texto (R3-002), y con la lectura
    // fallida, porque no se sabe qué hay (S8.4).
    const hayQueOlvidar = hayGuardado || CargaInicial.hayDatosQueOlvidar(carga) || lecturaFallida;
    dom.confirmacion.hidden = !confirmandoOlvidar;
    // Al pedir confirmación, los dos botones que la abren desaparecen.
    dom.olvidar.hidden = confirmandoOlvidar;
    dom.olvidarPrimerUso.hidden = confirmandoOlvidar || !hayQueOlvidar;
    dom.actualizar.disabled = ocupado || lecturaFallida || confirmandoOlvidar;
  }

  function pedirOlvidar(origen) {
    if (ocupado) return;
    origenOlvidar = origen;
    confirmandoOlvidar = OlvidarConfirmacion.pedir().confirmando;
    pintarConfirmacion();
    dom.confirmar.focus();
  }

  function cancelarOlvidar() {
    confirmandoOlvidar = OlvidarConfirmacion.estadoInicial().confirmando;
    pintarConfirmacion();
    enfocar(origenOlvidar);
  }

  async function confirmarOlvidar() {
    if (ocupado) return;
    confirmandoOlvidar = false;
    await olvidarTodo();
  }

  async function olvidarTodo() {
    ocupado = true;
    bloquear(true);
    try {
      const resultado = await OlvidarConfirmacion.resolver({
        accion: "confirmar",
        carga,
        borrar: Almacen.borrar,
      });
      if (resultado.borrado) {
        carga = resultado.carga;
        vista = null;
        progreso = [];
        errorGuardado = "";
        conservada = false;
        avisoConservada = "";
        // Tras borrar de verdad ya no hay nada que proteja el guardado de la
        // lectura fallida: se vuelve a poder cargar (S8.4).
        lecturaFallida = false;
        errorLectura = "";
        // El borrado se llevó también el ajuste de tamaño: vuelve a Normal.
        aplicarTamanoTexto(PreferenciaTexto.POR_DEFECTO);
        dom.tamanoAviso.hidden = true;
        dom.tamanoAviso.textContent = "";
        navegacion = Navegacion.crear();
      }
      // Lo que haya quedado en el almacén decide si se sigue ofreciendo.
      await refrescarHayGuardado();
      dom.mensaje.textContent = resultado.mensaje;
      dom.mensaje.hidden = resultado.mensaje === "";
    } finally {
      ocupado = false;
      bloquear(false);
      pintarCarga();
      pintarPantalla();
      if (!CargaInicial.estaCompleta(carga)) dom.cargar.focus();
      else enfocarPrimerGrupo();
    }
  }

  function bloquear(si) {
    // Con la lectura fallida no se ofrece cargar ni actualizar: no se sabe qué
    // hay guardado y una escritura podría perderlo (S8.4). «Olvidar todo»
    // (RP-08) sigue disponible.
    dom.cargar.disabled = si || lecturaFallida;
    dom.actualizar.disabled = si || lecturaFallida;
    dom.olvidar.disabled = si;
    dom.olvidarPrimerUso.disabled = si;
    dom.confirmar.disabled = si;
    dom.cancelar.disabled = si;
  }

  // --- Inicio: los grupos de la carga guardada, sin pedir nada a Séneca ---

  function pintarLista() {
    dom.lista.textContent = "";
    if (!vista) return;
    vista.grupos.forEach((grupo, indice) => {
      const fila = document.createElement("button");
      fila.type = "button";
      fila.className = "fila-grupo";
      // Id propio para que «Volver» devuelva el foco a esta fila (§9).
      fila.id = `grupo-${indice}`;

      const etiqueta = document.createElement("span");
      etiqueta.className = "grupo-etiqueta";
      etiqueta.textContent = grupo.etiqueta;

      const cuenta = document.createElement("span");
      cuenta.className = "grupo-alumnos";
      cuenta.textContent = grupo.textoAlumnos;

      fila.append(etiqueta, cuenta);
      fila.addEventListener("click", () => abrirGrupo(grupo, fila.id));
      dom.lista.append(fila);
    });
  }

  function pintarAlumnado() {
    dom.avisos.textContent = "";
    const avisos = vista ? vista.avisos : [];
    dom.avisos.hidden = avisos.length === 0;
    for (const aviso of avisos) {
      const parrafo = document.createElement("p");
      parrafo.className = "aviso";
      parrafo.textContent = `⚠ ${aviso}`;
      dom.avisos.append(parrafo);
    }

    dom.error.hidden = !vista || vista.error === "";
    dom.error.textContent = vista ? vista.error : "";

    dom.vacio.textContent = vista ? vista.vacio : "";
    dom.vacio.hidden = !vista || vista.vacio === "";

    pintarLista();
    dom.lista.hidden = !vista || vista.grupos.length === 0;
  }

  function reiniciarAlumnado() {
    vista = null;
    pintarAlumnado();
  }

  function abrirGrupo(grupo, origen) {
    if (ocupado) return;
    const modelo = Pantallas.vistaGrupo(grupo);
    grupoElegido = grupo;
    dom.grupoCuenta.textContent = modelo.cuenta;
    dom.grupoDesde.textContent = modelo.notaDesde;
    dom.grupoPrivacidad.textContent = modelo.privacidad;
    irA("grupo", { grupo: modelo.titulo, origen });
  }

  function abrirInformeInicial() {
    pintarInformeInicial(grupoElegido);
    irA("informe-inicial", { origen: dom.informeInicial.id });
  }

  // «¿Qué incluye el informe?»: el detalle largo, en su propia pantalla (S5).
  // «Volver» devuelve el foco a este enlace por el `origen` de la pila.
  function abrirQueIncluye() {
    irA("que-incluye", { origen: dom.abrirQueIncluye.id });
  }

  // «Generar PDF»: abre el informe en una pestaña NUEVA de la extensión, con la
  // clave del grupo y la pestaña de Séneca (T6). No se pide ningún permiso
  // nuevo: `chrome.tabs.create` basta y la descarga se hace dentro de esa
  // pestaña con un Blob y un enlace `download` (RF-20, RP-03).
  function generarInforme() {
    const elegido = grupoElegido || {};
    if (!elegido.grupo || !elegido.materia) return;
    chrome.tabs.create({
      url: chrome.runtime.getURL(
        Pantallas.urlInforme({ grupo: elegido.grupo, materia: elegido.materia, pestana: tab.id })
      ),
    });
  }

  // --- Tamaño del texto (RU-06) ---

  function aplicarTamanoTexto(id) {
    tamanoTexto = PreferenciaTexto.normalizar(id);
    // Solo cambia la raíz: todo el panel está en rem (§11).
    document.documentElement.style.fontSize = PreferenciaTexto.raizDe(tamanoTexto);
    for (const [clave, boton] of Object.entries(dom.tamano)) {
      boton.textContent = PreferenciaTexto.etiquetaDe(clave);
      boton.setAttribute("aria-pressed", String(clave === tamanoTexto));
    }
  }

  async function elegirTamano(id) {
    const resultado = await PreferenciaTexto.guardar(id, { guardar: Almacen.guardarPreferencia });
    aplicarTamanoTexto(resultado.valor);
    dom.tamanoAviso.textContent = resultado.guardado ? "" : PreferenciaTexto.MENSAJE_SIN_GUARDAR;
    dom.tamanoAviso.hidden = resultado.guardado;
    // Guardar el tamaño es guardar un dato: «Olvidar todo» pasa a ofrecerse
    // aunque no haya ninguna carga (RP-08, R3-002).
    await refrescarHayGuardado();
    pintarConfirmacion();
  }

  dom.cargar.addEventListener("click", cargarDatos);
  dom.actualizar.addEventListener("click", cargarDatos);
  dom.olvidar.addEventListener("click", () => pedirOlvidar(dom.olvidar.id));
  dom.olvidarPrimerUso.addEventListener("click", () => pedirOlvidar(dom.olvidarPrimerUso.id));
  dom.confirmar.addEventListener("click", confirmarOlvidar);
  dom.cancelar.addEventListener("click", cancelarOlvidar);
  dom.volver.addEventListener("click", volver);
  dom.informeInicial.addEventListener("click", abrirInformeInicial);
  dom.abrirQueIncluye.addEventListener("click", abrirQueIncluye);
  dom.generarPdf.addEventListener("click", generarInforme);
  for (const [clave, boton] of Object.entries(dom.tamano)) {
    boton.addEventListener("click", () => elegirTamano(clave));
  }
  // Escape también vuelve un paso (y cancela la confirmación): teclado completo
  // sin ratón (§9). La confirmación se dibuja en Inicio, así que solo está a la
  // vista si estamos en la raíz; si no, Escape vuelve un paso (R3-003).
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape") return;
    const enRaiz = Navegacion.esRaiz(navegacion);
    const accion = OlvidarConfirmacion.alPulsarEscape({ confirmando: confirmandoOlvidar, visible: enRaiz });
    if (accion === OlvidarConfirmacion.ESCAPE.CANCELAR) {
      evento.preventDefault();
      cancelarOlvidar();
      return;
    }
    if (!enRaiz) {
      evento.preventDefault();
      volver();
    }
  });

  return {
    async iniciar() {
      // «No hay nada guardado» y «no se pudo leer» son estados distintos
      // (S8.4): solo el primero lleva al primer uso.
      const leida = await CargaInicial.leerCarga({ leer: Almacen.leer });
      carga = leida.carga;
      lecturaFallida = leida.lecturaFallida;
      errorLectura = leida.mensaje;
      // Por si solo hay guardado el tamaño de texto (R3-002).
      await refrescarHayGuardado();
      bloquear(false);
      pintarCarga();
      pintarPantalla();
    },
  };
}

main();
