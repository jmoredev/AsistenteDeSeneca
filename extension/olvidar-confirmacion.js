"use strict";

// Confirmación de «Olvidar todo» (RP-08, precisado por el propietario en L7):
// el botón no borra al primer clic; pide confirmación con un texto claro, un
// botón destructivo («Sí, borrar todo») y «Cancelar». Solo al confirmar se
// borra, y se borra todo: la carga inicial y el ajuste de tamaño de texto
// (almacen-local.js), más lo que el panel tenga en memoria.
//
// Código puro: el borrado se inyecta (lo que permite probar que «Cancelar» no
// toca nada) y el mensaje final es el de siempre (CargaInicial).

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const cargaInicial = enNode ? require("./carga-inicial.js") : raiz.CargaInicial;

  const TEXTOS = {
    pregunta:
      "¿Seguro que quieres olvidar todo? Se borrarán los datos guardados en este navegador. No se puede deshacer.",
    confirmar: "Sí, borrar todo",
    cancelar: "Cancelar",
  };

  // Paso de confirmación en pantalla (true) mientras no se decida.
  function pedir() {
    return { confirmando: true, ...TEXTOS };
  }

  function estadoInicial() {
    return { confirmando: false, ...TEXTOS };
  }

  // Aplica la decisión del docente. `accion` es "pedir", "cancelar" o
  // "confirmar"; `borrar` es la función que vacía el almacenamiento local.
  // Devuelve { borrado, carga, mensaje, confirmando }: solo "confirmar" borra,
  // y si el navegador no deja borrar se dice sin dar nada por perdido.
  async function resolver(opciones) {
    const accion = opciones && opciones.accion;
    const carga = (opciones && opciones.carga) || null;
    if (accion === "pedir") return { borrado: false, carga, mensaje: "", confirmando: true };
    if (accion !== "confirmar") return { borrado: false, carga, mensaje: "", confirmando: false };
    try {
      const resultado = await cargaInicial.olvidar({ borrar: opciones.borrar });
      return { borrado: true, carga: resultado.carga, mensaje: resultado.mensaje, confirmando: false };
    } catch (e) {
      return { borrado: false, carga, mensaje: cargaInicial.MENSAJE_SIN_BORRAR, confirmando: false };
    }
  }

  const api = { TEXTOS, pedir, estadoInicial, resolver };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.OlvidarConfirmacion = api;
})(globalThis);
