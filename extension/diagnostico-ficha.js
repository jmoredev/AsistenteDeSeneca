"use strict";

// Segundo diagnóstico del panel (T10 y L28 de odd/tasks/informe-inicial.md).
// Recorre para el primer alumno del primer grupo guardado la ruta de L23
// —lista, ficha, expediente y notas medias— con GET en segundo plano y va
// pintando cada línea: solo estructura (estado HTTP, direcciones con los
// tokens tapados, campos y tablas encontrados y recuentos), nunca un valor del
// alumnado. Al llegar a la ficha pide la foto una vez y añade una línea con su
// estado, su tipo, su tamaño y su formato (L47). El recorrido y su lectura
// viven en seneca/ruta-alumno.js, que es puro y se prueba en Node; aquí solo se
// conecta con el panel (S6).

(function (raiz) {
  async function ejecutar(tabId, salida, opciones) {
    const lineas = [];
    const decir = (linea) => {
      lineas.push(linea);
      salida.textContent = lineas.join("\n");
    };

    try {
      return await raiz.SenecaRutaAlumno.ejecutarDiagnostico({
        tabId,
        leerCarga: opciones.leerCarga,
        alPaso: decir,
      });
    } catch (e) {
      decir(`✖ Error del diagnóstico: ${raiz.DiagnosticoAnalisis.enmascarar((e && e.message) || e)}`);
      return { ok: false, lineas, error: String((e && e.message) || e) };
    }
  }

  raiz.DiagnosticoFicha = { ejecutar };
})(globalThis);
