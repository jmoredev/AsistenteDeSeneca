// Motor de PDF del «Informe inicial»: Typst compilado a WebAssembly, dentro de
// la extensión (T5 de odd/tasks/informe-inicial.md; RF-16, RT-08, RP-06 y S6 de
// REQUISITOS.md).
//
// Qué hace: recibe los bytes del compilador empaquetado y los de las fuentes
// (nada se descarga), y compila la plantilla con los datos del grupo. Devuelve
// los bytes del PDF.
//
// Qué NO hace, por diseño (RP-06, S6): no hay red, no se evalúa código en
// tiempo de ejecución, no se toca el almacenamiento de la extensión y no se
// registra nada en la consola. Los datos del alumnado solo viven en la memoria
// de esta llamada: entre compilación y compilación no se conserva nada (ni las
// entradas ni las fotos).
//
// Es un módulo ESM: se carga desde una página de la extensión con
// `<script type="module">` y se importa tal cual desde los tests de Node (que
// leen el WASM y las fuentes del disco). Los ficheros empaquetados los carga
// recursos-motor.js, para que este módulo no dependa de la API de la
// extensión.

import init, { TypstCompilerBuilder } from "../vendor/typst/typst_ts_web_compiler.mjs";

// Ruta del documento dentro del sistema de ficheros en memoria de Typst.
const RUTA_PRINCIPAL = "/main.typ";

// Los datos viajan como JSON en `sys.inputs.datos` (Typst recibe pares
// clave/valor de texto).
const CLAVE_DATOS = "datos";

// Formato de salida y diagnóstico: PDF sin diagnóstico impreso en el documento.
const FORMATO_PDF = "pdf";
const SIN_DIAGNOSTICO = 0;

const ERROR_SIN_WASM = "No se ha podido preparar el motor de PDF: faltan los bytes del compilador.";
const ERROR_SIN_PLANTILLA = "No se ha podido generar el PDF: falta la plantilla del informe.";
const ERROR_DE_PLANTILLA = "No se ha podido generar el PDF: la plantilla del informe no se ha podido leer.";
const ERROR_DE_COMPILACION = "No se ha podido generar el PDF del informe. Vuelve a intentarlo desde la pantalla del grupo.";
const ERROR_SIN_PDF = "No se ha podido generar el PDF del informe: el motor no ha devuelto ningún documento.";

function fuentesValidas(fuentes) {
  if (!Array.isArray(fuentes)) return [];
  return fuentes.filter((fuente) => fuente instanceof Uint8Array && fuente.length > 0);
}

// `crearMotor({ wasm, fuentes })`:
//   wasm     bytes del compilador (typst_ts_web_compiler_bg.wasm)
//   fuentes  bytes de cada tipografía (.otf)
// Devuelve el motor con `compilarPdf`.
export async function crearMotor({ wasm, fuentes } = {}) {
  if (!(wasm instanceof Uint8Array) || wasm.length === 0) throw new Error(ERROR_SIN_WASM);

  // Se instancia desde BYTES empaquetados, nunca desde una URL: así no hay
  // ninguna petición de red al arrancar (RT-08, RP-06).
  await init({ module_or_path: wasm });

  const constructor = new TypstCompilerBuilder();
  // Sin modelo de acceso al sistema de ficheros: lo único que el documento
  // puede leer es lo que se le añade aquí.
  constructor.set_dummy_access_model();
  for (const fuente of fuentesValidas(fuentes)) {
    await constructor.add_raw_font(fuente);
  }
  const compilador = await constructor.build();

  // `compilarPdf({ plantilla, datos, imagenes })`:
  //   plantilla  texto de la plantilla Typst
  //   datos      objeto que la plantilla lee de `sys.inputs.datos`
  //   imagenes   { "/fotos/<id>.<ext>": Uint8Array } con las fotos
  // Devuelve el PDF como `Uint8Array`.
  async function compilarPdf({ plantilla, datos, imagenes } = {}) {
    if (typeof plantilla !== "string" || plantilla === "") throw new Error(ERROR_SIN_PLANTILLA);

    const documento = JSON.stringify(datos === undefined || datos === null ? {} : datos);
    const sombras = imagenes && typeof imagenes === "object" ? Object.entries(imagenes) : [];

    try {
      // Nada de la compilación anterior puede seguir dentro (S6).
      compilador.reset_shadow();
      if (compilador.add_source(RUTA_PRINCIPAL, plantilla) === false) throw new Error(ERROR_DE_PLANTILLA);
      compilador.set_inputs([[CLAVE_DATOS, documento]]);
      for (const [ruta, bytes] of sombras) {
        if (!(bytes instanceof Uint8Array)) continue;
        compilador.map_shadow(ruta, bytes);
      }

      // Las entradas van en `set_inputs`; `compile` recibe `null` para no
      // pisarlas con una lista vacía.
      let pdf;
      try {
        pdf = compilador.compile(RUTA_PRINCIPAL, null, FORMATO_PDF, SIN_DIAGNOSTICO);
      } catch (error) {
        // Los diagnósticos de Typst pueden citar el contenido del documento
        // (que son datos del alumnado): se descartan y se deja un mensaje para
        // el docente. El error original queda como `cause`, solo para depurar
        // en local.
        throw new Error(ERROR_DE_COMPILACION, { cause: error });
      }
      if (!(pdf instanceof Uint8Array) || pdf.length === 0) throw new Error(ERROR_SIN_PDF);
      return pdf;
    } finally {
      // Ni textos, ni entradas, ni fotos entre compilaciones (S6).
      compilador.reset_shadow();
      compilador.set_inputs([]);
    }
  }

  return { compilarPdf };
}
