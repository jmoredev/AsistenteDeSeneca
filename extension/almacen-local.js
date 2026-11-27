"use strict";

// Almacenamiento local de la propia extensión (RP-04): las claves que la
// extensión puede tener guardadas, en un solo sitio, para que «Olvidar todo»
// (RP-08) no se deje ninguna. Hoy son dos: la carga inicial de datos de
// trabajo y el ajuste de tamaño de texto (RU-06). Ninguna lleva datos
// personales del alumnado y ninguna se sincroniza ni se envía.
//
// Código puro: el almacén se inyecta (aquí, `chrome.storage.local`).

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const cargaInicial = enNode ? require("./carga-inicial.js") : raiz.CargaInicial;
  const preferenciaTexto = enNode ? require("./preferencia-texto.js") : raiz.PreferenciaTexto;

  // Todas las claves que la extensión escribe en chrome.storage.local. Añadir
  // una preferencia nueva es añadirla aquí, o «Olvidar todo» la dejaría atrás.
  function claves() {
    return [cargaInicial.CLAVE, preferenciaTexto.CLAVE];
  }

  async function borrarTodo(almacen) {
    await almacen.remove(claves());
  }

  // Un valor nulo o una cadena vacía no son un dato guardado.
  function tieneValor(valor) {
    return valor !== undefined && valor !== null && valor !== "";
  }

  // ¿Hay algo guardado en las claves de la extensión? «Olvidar todo» (RP-08)
  // se ofrece siempre que sí, sea lo que sea: una carga incompleta, una carga
  // de otra versión o solo el tamaño de texto (R3-002). La lectura se inyecta
  // (`{ leer }`, que recibe las claves) y, si falla, se responde que sí: no
  // saber qué hay no puede dejar datos sin forma de borrarlos.
  async function hayAlgoGuardado(opciones) {
    try {
      const guardado = (await opciones.leer(claves())) || {};
      return claves().some((clave) => tieneValor(guardado[clave]));
    } catch (e) {
      return true;
    }
  }

  const api = { claves, borrarTodo, hayAlgoGuardado };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.AlmacenLocal = api;
})(globalThis);
