"use strict";

// Ajuste de tamaño de texto (RU-06, decidido por el propietario en L7):
// Normal, Grande y Muy grande. Solo cambia la raíz del panel, porque todo el
// sistema está en rem (design/system.md §1, §11).
//
// Es una preferencia de uso sin datos del alumnado (RP-04, primera excepción)
// y vive en su propia clave de `chrome.storage.local`: no se sincroniza, no se
// envía a ningún sitio y «Olvidar todo» la borra como cualquier otro dato
// (RP-08, «cualquier dato»). Código puro: el almacén se inyecta.

(function (raiz) {
  // Clave propia en chrome.storage.local, separada de la carga inicial.
  const CLAVE = "preferenciaTexto";

  const OPCIONES = [
    { id: "normal", etiqueta: "Normal", raiz: "16px" },
    { id: "grande", etiqueta: "Grande", raiz: "20px" },
    { id: "muy-grande", etiqueta: "Muy grande", raiz: "24px" },
  ];

  const POR_DEFECTO = "normal";

  const MENSAJE_SIN_GUARDAR =
    "No se ha podido guardar el tamaño del texto en este navegador; se aplica hasta que cierres el panel.";

  function opcionDe(id) {
    return OPCIONES.find((opcion) => opcion.id === id) || null;
  }

  // Un valor no válido (de otra versión, manipulado o vacío) se ignora y se
  // usa Normal: el panel nunca se queda sin raíz.
  function normalizar(valor) {
    return opcionDe(valor) ? valor : POR_DEFECTO;
  }

  function raizDe(id) {
    return opcionDe(normalizar(id)).raiz;
  }

  function etiquetaDe(id) {
    return opcionDe(normalizar(id)).etiqueta;
  }

  // Lee la preferencia guardada con el almacén inyectado. Si no hay nada, es
  // un valor no válido o la lectura falla, se usa Normal.
  async function leer(opciones) {
    try {
      return normalizar(await opciones.leer());
    } catch (e) {
      return POR_DEFECTO;
    }
  }

  // Guarda la preferencia con el almacén inyectado. Devuelve { valor, guardado }:
  // `valor` es la raíz que hay que aplicar y `guardado` dice si quedó guardada.
  // Un valor no válido no se escribe (se ignora) y no cambia nada.
  async function guardar(id, opciones) {
    if (!opcionDe(id)) return { valor: POR_DEFECTO, guardado: false };
    try {
      await opciones.guardar(id);
      return { valor: id, guardado: true };
    } catch (e) {
      return { valor: id, guardado: false };
    }
  }

  const api = {
    CLAVE,
    OPCIONES,
    POR_DEFECTO,
    MENSAJE_SIN_GUARDAR,
    normalizar,
    raizDe,
    etiquetaDe,
    leer,
    guardar,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.PreferenciaTexto = api;
})(globalThis);
