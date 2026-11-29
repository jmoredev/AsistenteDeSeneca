// Página propia del «Informe inicial» (T6 de odd/tasks/informe-inicial.md;
// S6, S7; RF-15, RF-18, RF-19, RF-20, RF-21 y RU-04 de REQUISITOS.md).
//
// Aquí se conecta todo lo que ya está probado en Node: la orquestación
// (informe/generar-informe.js), la construcción de direcciones y los
// adaptadores de Séneca (seneca/ruta-alumno.js, seneca/informe-datos.js), la
// petición en segundo plano (seneca/peticion.js), los datos de la plantilla
// (informe/datos-plantilla.js) y el motor Typst empaquetado (T5).
//
// Privacidad (S6, RP-04, RP-05): los datos del alumnado, los de salud y la foto
// solo viven en la memoria de esta página. Aquí no se guarda nada —el único
// `chrome.storage` que se lee es el tamaño de texto, una preferencia sin datos
// del alumnado—, no se registra nada y no se pide nada fuera de Séneca. Al
// descargar se sueltan los datos y las fotos, y al cerrar se libera el objeto
// URL del PDF. Solo se descarga cuando se pulsa el botón (RF-22).

import { cargarRecursosMotor } from "./recursos-motor.js";
import { crearMotor } from "./motor-typst.js";

const RUTA_PLANTILLA = "informe/plantillas/informe-inicial.typ";

const TEXTO_PREPARANDO = "Preparando el informe…";
const TEXTO_COMPILANDO = "Maquetando el PDF…";
const TEXTO_PDF = "Preparando la descarga…";
const TEXTO_CANCELANDO = "Cancelando…";

const MENSAJE_SIN_PARAMETROS =
  "Esta pestaña no sabe de qué grupo es el informe. Vuelve al panel, elige el grupo y pulsa «Generar PDF» " +
  "otra vez. No se ha generado ningún PDF.";
const MENSAJE_INESPERADO =
  "No se pudo generar el informe. Vuelve al panel y pulsa «Generar PDF» otra vez. " +
  "No se ha perdido nada de lo que ya había en tu navegador. No se ha generado ningún PDF.";
const MENSAJE_PLANTILLA =
  "No se ha podido leer la plantilla del informe. Reinstala la extensión y vuelve a intentarlo. " +
  "No se ha generado ningún PDF.";
// A5: un fallo del compilador nunca se enseña tal cual. El aviso es fijo, en
// español llano, y no lleva ni una palabra del error técnico (RU-01).
const MENSAJE_COMPILACION =
  "No se ha podido componer el PDF. Vuelve a intentarlo y, si se repite, avisa al desarrollador. " +
  "No se ha perdido nada de lo que ya había en tu navegador. No se ha generado ningún PDF.";

const dom = {
  titulo: document.getElementById("titulo"),
  subtitulo: document.getElementById("subtitulo"),
  trabajando: document.getElementById("trabajando"),
  progreso: document.getElementById("progreso"),
  barra: document.getElementById("barra"),
  avisoIncidencias: document.getElementById("aviso-incidencias"),
  cancelar: document.getElementById("cancelar"),
  resultado: document.getElementById("resultado"),
  nombreArchivo: document.getElementById("nombre-archivo"),
  avisoParcial: document.getElementById("aviso-parcial"),
  descargar: document.getElementById("descargar"),
  cerrarResultado: document.getElementById("cerrar-resultado"),
  error: document.getElementById("error"),
  mensajeError: document.getElementById("mensaje-error"),
  cerrarError: document.getElementById("cerrar-error"),
  cancelado: document.getElementById("cancelado"),
  mensajeCancelado: document.getElementById("mensaje-cancelado"),
  cerrarCancelado: document.getElementById("cerrar-cancelado"),
};

// Lo único que sobrevive entre acciones: el PDF ya maquetado (para «Descargar
// de nuevo») y su objeto URL (para liberarlo al cerrar).
const descarga = { pdf: null, nombre: "", url: "" };
let control = null; // AbortController de la tarea en curso
let marco = 0; // marco de Séneca desde el que se pide

// --- Arranque ---

async function main() {
  await aplicarTamanoDeTexto();
  const datos = parametrosDeLaDireccion(location.search);
  dom.titulo.textContent = datos.ok ? SenecaGenerarInforme.tituloDeInforme(datos) : "Informe inicial";
  dom.subtitulo.textContent =
    "El informe se prepara en esta pestaña. No la cierres hasta que termine: tarda un poco.";

  dom.cancelar.addEventListener("click", cancelar);
  dom.descargar.addEventListener("click", descargarDeNuevo);
  dom.cerrarResultado.addEventListener("click", cerrar);
  dom.cerrarError.addEventListener("click", cerrar);
  dom.cerrarCancelado.addEventListener("click", cerrar);
  window.addEventListener("pagehide", liberarDescarga);

  if (!datos.ok) {
    mostrar("error");
    dom.mensajeError.textContent = datos.error;
    return;
  }

  dom.titulo.focus();
  await generar(datos);
}

// La dirección lleva la clave del grupo y la pestaña de Séneca (T6). Si falta
// algo no se inventa nada: se explica y se para.
function parametrosDeLaDireccion(busqueda) {
  const datos = new URLSearchParams(busqueda);
  const grupo = (datos.get("grupo") || "").trim();
  const materia = (datos.get("materia") || "").trim();
  const pestana = Number(datos.get("pestana"));
  if (grupo === "" || materia === "" || !Number.isInteger(pestana) || pestana <= 0) {
    return { ok: false, error: MENSAJE_SIN_PARAMETROS };
  }
  return { ok: true, grupo, materia, pestana, etiqueta: `${grupo} - ${materia}` };
}

// RU-06: el tamaño de texto elegido en el panel se aplica aquí también. Es la
// única lectura del almacén de la extensión y no contiene datos del alumnado.
async function aplicarTamanoDeTexto() {
  let guardado = null;
  try {
    const leido = await chrome.storage.local.get(PreferenciaTexto.CLAVE);
    guardado = leido ? leido[PreferenciaTexto.CLAVE] : null;
  } catch (e) {
    guardado = null;
  }
  document.documentElement.style.fontSize = PreferenciaTexto.raizDe(guardado);
}

// --- Estados (RU-04) ---

function mostrar(cual) {
  dom.trabajando.hidden = cual !== "trabajando";
  dom.resultado.hidden = cual !== "resultado";
  dom.error.hidden = cual !== "error";
  dom.cancelado.hidden = cual !== "cancelado";
}

function mostrarError(mensaje) {
  mostrar("error");
  dom.mensajeError.textContent = mensaje || MENSAJE_INESPERADO;
  dom.cerrarError.focus();
}

function pintarProgreso(paso) {
  dom.progreso.textContent = SenecaGenerarInforme.textoDeProgreso(paso);
  if (paso && paso.total) {
    dom.barra.max = paso.total;
    dom.barra.value = Math.max(0, paso.indice - 1);
  }
}

// --- Peticiones: las de siempre, desde el marco de Séneca (RF-15, RP-07) ---

async function direccionesDe(pestana) {
  const nombres = SenecaGenerarInforme.NOMBRES;
  let marcos = null;
  try {
    marcos = await chrome.scripting.executeScript({
      target: { tabId: pestana, allFrames: true },
      world: "MAIN",
      func: SenecaRutaAlumno.construirConMenu,
      args: [nombres],
    });
  } catch (e) {
    return { ok: false, motivo: "pestana", error: SenecaPeticion.MENSAJE_PESTANA };
  }

  const eleccion = SenecaRutaAlumno.elegirMarcoDeMenu(
    marcos,
    nombres,
    SenecaGenerarInforme.OBLIGATORIAS
  );
  if (!eleccion.utilizable) {
    return { ok: false, motivo: "pestana", error: SenecaPeticion.MENSAJE_PESTANA };
  }
  // A3: las cuatro pantallas de siempre son obligatorias; las dos del detalle
  // son opcionales, así que se sigue sin ellas y solo se degrada lo suyo.
  const resuelto = SenecaRutaAlumno.urlsResueltas(
    eleccion.utilizable,
    nombres,
    SenecaGenerarInforme.OBLIGATORIAS
  );
  if (!resuelto.ok) {
    const faltan = resuelto.faltan.concat(resuelto.bloqueadas.map((bloqueada) => bloqueada.nombre));
    return { ok: false, motivo: "direcciones", error: SenecaGenerarInforme.avisoDePantallas(faltan) };
  }
  marco = resuelto.frameId;
  // La orquestación trabaja con las claves de la ruta (lista, ficha…): se
  // entregan así, nombre de pantalla de Séneca → clave.
  const urls = {};
  for (const clave of Object.keys(SenecaGenerarInforme.PAGINAS)) {
    const url = resuelto.urls[SenecaGenerarInforme.PAGINAS[clave]];
    if (typeof url === "string" && url !== "") urls[clave] = url;
  }
  // `base` es el documento del marco de Séneca: contra él se resuelve el `src`
  // relativo de la foto (L52).
  return { ok: true, frameId: resuelto.frameId, urls, base: resuelto.base };
}

async function pedirHtml(pestana, url) {
  try {
    const respuesta = await SenecaPeticion.pedirDireccion(pestana, marco, url);
    return {
      ok: respuesta.ok,
      estado: respuesta.estado,
      html: respuesta.html,
      motivo: respuesta.motivo,
      error: respuesta.error,
    };
  } catch (e) {
    return { ok: false, estado: 0, html: "", motivo: "pestana", error: SenecaPeticion.MENSAJE_PESTANA };
  }
}

async function pedirImagen(pestana, url) {
  try {
    const respuesta = await SenecaPeticion.pedirBytes(pestana, marco, url);
    return {
      ok: respuesta.ok,
      estado: respuesta.estado,
      bytes: respuesta.bytes,
      tipo: respuesta.tipo,
      motivo: respuesta.motivo,
      error: respuesta.error,
    };
  } catch (e) {
    return { ok: false, estado: 0, motivo: "pestana", error: SenecaPeticion.MENSAJE_PESTANA };
  }
}

// --- La tarea ---

async function generar(datos) {
  control = new AbortController();
  mostrar("trabajando");
  dom.cancelar.disabled = false;
  dom.barra.max = 1;
  dom.barra.value = 0;
  pintarProgreso(null);

  let resultado = null;
  try {
    resultado = await SenecaGenerarInforme.generarInforme({
      grupo: { grupo: datos.grupo, materia: datos.materia },
      direcciones: () => direccionesDe(datos.pestana),
      pedir: (url) => pedirHtml(datos.pestana, url),
      pedirImagen: (url) => pedirImagen(datos.pestana, url),
      alProgreso: pintarProgreso,
      senal: control.signal,
    });
  } catch (e) {
    return mostrarError(MENSAJE_INESPERADO);
  }

  if (!resultado) return mostrarError(MENSAJE_INESPERADO);
  if (!resultado.ok) {
    if (resultado.cancelado) {
      mostrar("cancelado");
      dom.mensajeCancelado.textContent = resultado.error;
      dom.cerrarCancelado.focus();
      return;
    }
    return mostrarError(resultado.error);
  }

  dom.barra.value = dom.barra.max;
  dom.progreso.textContent = TEXTO_COMPILANDO;

  let pdf = null;
  try {
    pdf = await compilar(resultado, datos);
  } catch (e) {
    return mostrarError(MENSAJE_COMPILACION);
  }

  // S6: el PDF ya está hecho; los datos del alumnado y las fotos se sueltan
  // aquí mismo. En memoria solo queda el documento que el docente descarga.
  const aviso = SenecaGenerarInforme.mensajeIncidencias(resultado.incidencias, resultado.total);
  resultado.alumnos = [];
  resultado = null;

  const nombre = SenecaGenerarInforme.nombreDeArchivo({ grupo: datos.grupo, materia: datos.materia, fecha: new Date() });
  descarga.pdf = pdf;
  descarga.nombre = nombre;
  descargarPdf();

  mostrar("resultado");
  dom.nombreArchivo.textContent = nombre;
  dom.avisoParcial.textContent = aviso;
  dom.avisoParcial.hidden = aviso === "";
  dom.descargar.focus();
  control = null;
}

// Carga el motor empaquetado, compila la plantilla con los datos en memoria y
// devuelve el PDF (RF-16, RF-20). Nada se descarga de la red: los bytes del
// compilador y las fuentes viajan en la extensión.
async function compilar(resultado, datos) {
  const recursos = await cargarRecursosMotor();
  const motor = await crearMotor(recursos);
  const plantilla = await leerPlantilla();
  const { datos: documento, imagenes } = SenecaDatosPlantilla.datosParaPlantilla(
    { etiqueta: datos.etiqueta },
    resultado.alumnos,
    { fecha: new Date() }
  );
  dom.progreso.textContent = TEXTO_PDF;
  return motor.compilarPdf({ plantilla, datos: documento, imagenes });
}

async function leerPlantilla() {
  const respuesta = await fetch(chrome.runtime.getURL(RUTA_PLANTILLA));
  if (!respuesta.ok) throw new Error(MENSAJE_PLANTILLA);
  return respuesta.text();
}

// --- Descarga (RF-20, RF-21): Blob y <a download>, sin permisos nuevos ---

function descargarPdf() {
  if (!descarga.pdf || !descarga.nombre) return;
  if (descarga.url !== "") URL.revokeObjectURL(descarga.url);
  descarga.url = URL.createObjectURL(new Blob([descarga.pdf], { type: "application/pdf" }));
  const enlace = document.createElement("a");
  enlace.href = descarga.url;
  enlace.download = descarga.nombre;
  enlace.rel = "noopener";
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
}

function descargarDeNuevo() {
  descargarPdf();
}

function liberarDescarga() {
  if (descarga.url !== "") URL.revokeObjectURL(descarga.url);
  descarga.url = "";
  descarga.pdf = null;
}

// --- Cancelar y cerrar ---

function cancelar() {
  dom.cancelar.disabled = true;
  dom.progreso.textContent = TEXTO_CANCELANDO;
  if (control) control.abort();
}

function cerrar() {
  liberarDescarga();
  try {
    chrome.tabs.getCurrent((pestana) => {
      if (pestana && pestana.id !== undefined) chrome.tabs.remove(pestana.id);
      else window.close();
    });
  } catch (e) {
    window.close();
  }
}

main();
