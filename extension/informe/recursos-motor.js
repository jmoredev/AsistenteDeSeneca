// Carga los ficheros empaquetados que necesita el motor de PDF (T5 de
// odd/tasks/informe-inicial.md; RT-08, RP-06 de REQUISITOS.md).
//
// Vive aparte de motor-typst.js a propósito: este es el único punto que habla
// con `chrome` y con `fetch`, y así el motor se puede cargar desde Node (donde
// no hay `chrome`) para los tests. Lo que se pide son rutas del propio paquete
// de la extensión, no una URL de red: nada sale del equipo.

const COMPILADOR = "vendor/typst/typst_ts_web_compiler_bg.wasm";
const FUENTES = [
  "vendor/typst/fonts/LibertinusSerif-Regular.otf",
  "vendor/typst/fonts/LibertinusSerif-Bold.otf",
];

const ERROR_DE_CARGA = "No se han podido cargar los ficheros del generador de PDF. Reinstala la extensión.";

// `{ wasm, fuentes }` listo para `crearMotor` de motor-typst.js.
export async function cargarRecursosMotor(api = globalThis.chrome) {
  const urlDe = (fichero) => api.runtime.getURL(fichero);

  async function leer(fichero) {
    const respuesta = await fetch(urlDe(fichero));
    if (!respuesta.ok) throw new Error(ERROR_DE_CARGA);
    return new Uint8Array(await respuesta.arrayBuffer());
  }

  const wasm = await leer(COMPILADOR);
  const fuentes = [];
  for (const fichero of FUENTES) fuentes.push(await leer(fichero));
  return { wasm, fuentes };
}
