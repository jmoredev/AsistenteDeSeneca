"use strict";

// Navegación por pantallas (S1 de odd/tasks/informe-inicial.md, dirección 01
// elegida en L8: cabecera fija con «← Volver» y el título como ubicación).
//
// Es una pila de pantallas: la raíz es Inicio y desde ella se entra en el
// grupo y en «Informe inicial». Volver sube un solo paso. Código puro: sin
// DOM, sin `chrome.*` y sin red; el panel lo usa para saber qué pantalla
// enseñar y a qué elemento devolver el foco (design/system.md §9).
//
// Cada entrada guarda `origen`, el id del elemento que abrió la pantalla, para
// que «Volver» devuelva el foco donde estaba al entrar.

(function (raiz) {
  const TITULO_INICIO = "Inicio";
  const TITULO_INFORME = "Informe inicial";

  // Pantallas del flujo. Inicio no se apila: es la raíz y no tiene «Volver».
  const PANTALLAS = ["grupo", "informe-inicial"];

  function entradaInicio() {
    return { pantalla: "inicio", grupo: "", origen: "" };
  }

  function crear() {
    return { pila: [entradaInicio()] };
  }

  function actual(estado) {
    return estado.pila[estado.pila.length - 1];
  }

  function esRaiz(estado) {
    return estado.pila.length <= 1;
  }

  function profundidad(estado) {
    return estado.pila.length;
  }

  // La ubicación actual, con las mismas palabras que la opción pulsada
  // (design/system.md §5). En Inicio el panel no dibuja cabecera.
  function titulo(estado) {
    const pantalla = actual(estado);
    if (pantalla.pantalla === "grupo") return pantalla.grupo;
    if (pantalla.pantalla === "informe-inicial") return TITULO_INFORME;
    return TITULO_INICIO;
  }

  // Apila una pantalla. Una pantalla desconocida, un grupo sin nombre o la
  // propia raíz no cambian nada: se devuelve el mismo estado.
  function ir(estado, entrada) {
    const pedida = entrada && entrada.pantalla;
    if (!PANTALLAS.includes(pedida)) return estado;
    if (pedida === "grupo" && !String((entrada && entrada.grupo) || "").trim()) return estado;
    return {
      pila: estado.pila.concat({
        pantalla: pedida,
        grupo: pedida === "grupo" ? String(entrada.grupo) : "",
        origen: String((entrada && entrada.origen) || ""),
      }),
    };
  }

  // «Volver»: en la raíz no hace nada ({ desde: null } y el mismo estado).
  // Si no, sube un paso y devuelve `desde`, la pantalla que se deja: su
  // `origen` es el elemento que hay que enfocar al llegar.
  function volver(estado) {
    if (esRaiz(estado)) return { estado, desde: null };
    return {
      estado: { pila: estado.pila.slice(0, -1) },
      desde: actual(estado),
    };
  }

  const api = {
    TITULO_INICIO,
    TITULO_INFORME,
    PANTALLAS,
    crear,
    actual,
    esRaiz,
    profundidad,
    titulo,
    ir,
    volver,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.Navegacion = api;
})(globalThis);
