// Motor de PDF del «Informe inicial»: Typst compilado a WebAssembly, dentro de
// la extensión (T5 de odd/tasks/informe-inicial.md; RF-16, RT-08, RP-06 y S6 de
// REQUISITOS.md).
//
// Qué hace: recibe los bytes del compilador empaquetado y los de las fuentes
// (nada se descarga), y compila la plantilla con los datos del grupo. Devuelve
// los bytes del PDF.
//
// Qué NO hace, por diseño (RP-06, S6): no hay red, no se construye ninguna
// función a partir de una cadena, no se toca el almacenamiento de la extensión
// y este módulo no registra nada en la consola (el WASM empaquetado sí puede
// avisar de una ruta interna de su sistema de ficheros cuando una compilación
// falla; esas rutas son opacas, ver VENDOR.md). Los datos del alumnado solo
// viven en la memoria de esta llamada: entre compilación y compilación no se
// conserva nada (ni las entradas ni las fotos).
//
// Sobre la CSP (RT-08, RD-02): la extensión solo pide `script-src 'self'
// 'wasm-unsafe-eval'`, así que el navegador prohíbe construir funciones desde
// cadenas. El glue empaquetado de wasm-bindgen sí lo hace al crear el
// compilador y al marcar el modelo de acceso «dummy», siempre con textos
// CONSTANTES del propio WASM (nunca con datos), y sin esos textos el motor no
// arranca. Como el glue no se puede tocar (viaja byte a byte: VENDOR.md), aquí
// se pone delante, mientras dura cada llamada al compilador, un sustituto de
// `globalThis.Function` que devuelve una función escrita a mano para cada texto
// de la lista blanca y falla cerrado (EvalError) con cualquier otro. La lista
// blanca y su justificación están en `extension/vendor/typst/VENDOR.md`.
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
const ERROR_CODIGO_NO_PERMITIDO = "código no permitido por la política de seguridad";

// Lista blanca (RP-06). Cada entrada es la lista EXACTA de argumentos con la que
// el WASM pide una función, y su equivalente escrito a mano: las mismas
// constantes, la misma aridad y el mismo error. Se midió con una sonda sobre el
// glue empaquetado y solo se llama así al crear el compilador y al marcar el
// modelo de acceso «dummy». Para que la comparación sea exacta, cada lista se
// escribe tal y como la serializa `JSON.stringify`; el test estático comprueba
// que están todas y `tests/informe/motor-csp.test.mjs` que no sobra ninguna.
export const CODIGOS_PERMITIDOS = [
  {
    argumentos: ["return 0"],
    equivalente: () =>
      function constanteCero() {
        return 0;
      },
  },
  {
    argumentos: ["return true"],
    equivalente: () =>
      function constanteCierto() {
        return true;
      },
  },
  {
    argumentos: ["path","return path"],
    equivalente: () =>
      function identidadDeRuta(path) {
        return path;
      },
  },
  {
    argumentos: ["throw new Error('Dummy AccessModel, please initialize compiler with withAccessModel()')"],
    equivalente: () =>
      function modeloDeAccesoDummy() {
        throw new Error("Dummy AccessModel, please initialize compiler with withAccessModel()");
      },
  },
  {
    argumentos: ["throw new Error('Dummy Registry, please initialize compiler with withPackageRegistry()')"],
    equivalente: () =>
      function registroDummy() {
        throw new Error("Dummy Registry, please initialize compiler with withPackageRegistry()");
      },
  },
];

const SUSTITUTOS = new Map(
  CODIGOS_PERMITIDOS.map(({ argumentos, equivalente }) => [JSON.stringify(argumentos), equivalente])
);

// Ninguna cadena se compila nunca: o es una de las listas conocidas (y entonces
// se devuelve su equivalente ya escrito) o es un error. Falla cerrado.
function equivalenteDe(argumentos) {
  const lista = Array.prototype.map.call(argumentos, (valor) => String(valor));
  const equivalente = SUSTITUTOS.get(JSON.stringify(lista));
  if (equivalente === undefined) throw new EvalError(ERROR_CODIGO_NO_PERMITIDO);
  return equivalente();
}

// Un sustituto del constructor de funciones de la página: conserva lo que no
// es construir (la propiedad `prototype`, `instanceof`, `length`…) porque su
// destino es el constructor real, pero no deja construir ni llamar con cadenas.
function crearSustituto(real) {
  return new Proxy(real, {
    construct(destino, argumentos) {
      return equivalenteDe(argumentos);
    },
    apply(destino, esto, argumentos) {
      return equivalenteDe(argumentos);
    },
  });
}

// `conCodigoPermitido(tarea)` ejecuta `tarea` con el sustituto puesto y devuelve
// el constructor real de la página en `finally`: también cuando la tarea es
// asíncrona (se espera dentro del `try`) y también cuando falla.
// Reentrante: con tareas anidadas o solapadas, el sustituto se pone con la
// primera y el constructor real se devuelve solo al acabar la última.
let tareasConSustituto = 0;
let functionReal = null;

export async function conCodigoPermitido(tarea) {
  if (tareasConSustituto === 0) {
    functionReal = globalThis.Function;
    globalThis.Function = crearSustituto(functionReal);
  }
  tareasConSustituto += 1;
  try {
    return await tarea();
  } finally {
    tareasConSustituto -= 1;
    if (tareasConSustituto === 0) {
      globalThis.Function = functionReal;
      functionReal = null;
    }
  }
}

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
  await conCodigoPermitido(() => init({ module_or_path: wasm }));

  // Cada llamada al compilador va dentro del sustituto: es donde el glue pide
  // sus funciones constantes (VENDOR.md).
  const constructor = await conCodigoPermitido(() => new TypstCompilerBuilder());
  // Sin modelo de acceso al sistema de ficheros: lo único que el documento
  // puede leer es lo que se le añade aquí.
  await conCodigoPermitido(() => constructor.set_dummy_access_model());
  for (const fuente of fuentesValidas(fuentes)) {
    await conCodigoPermitido(() => constructor.add_raw_font(fuente));
  }
  const compilador = await conCodigoPermitido(() => constructor.build());

  // `compilarPdf({ plantilla, datos, imagenes })`:
  //   plantilla  texto de la plantilla Typst
  //   datos      objeto que la plantilla lee de `sys.inputs.datos`
  //   imagenes   { "/fotos/alumno-<n>.<ext>": Uint8Array } con las fotos
  // Devuelve el PDF como `Uint8Array`.
  // Una compilación cada vez: el compilador es único y se limpia entre una y
  // otra, así que las peticiones solapadas esperan su turno.
  let cola = Promise.resolve();
  function compilarPdf(peticion) {
    const turno = cola.then(() => compilarUnaVez(peticion));
    cola = turno.catch(() => {});
    return turno;
  }

  async function compilarUnaVez({ plantilla, datos, imagenes } = {}) {
    if (typeof plantilla !== "string" || plantilla === "") throw new Error(ERROR_SIN_PLANTILLA);

    const documento = JSON.stringify(datos === undefined || datos === null ? {} : datos);
    const sombras = imagenes && typeof imagenes === "object" ? Object.entries(imagenes) : [];

    try {
      // Nada de la compilación anterior puede seguir dentro (S6).
      await conCodigoPermitido(() => compilador.reset_shadow());
      const anadida = await conCodigoPermitido(() => compilador.add_source(RUTA_PRINCIPAL, plantilla));
      if (anadida === false) throw new Error(ERROR_DE_PLANTILLA);
      await conCodigoPermitido(() => compilador.set_inputs([[CLAVE_DATOS, documento]]));
      for (const [ruta, bytes] of sombras) {
        if (!(bytes instanceof Uint8Array)) continue;
        await conCodigoPermitido(() => compilador.map_shadow(ruta, bytes));
      }

      // Las entradas van en `set_inputs`; `compile` recibe `null` para no
      // pisarlas con una lista vacía.
      let pdf;
      try {
        pdf = await conCodigoPermitido(() =>
          compilador.compile(RUTA_PRINCIPAL, null, FORMATO_PDF, SIN_DIAGNOSTICO)
        );
      } catch (error) {
        // Los diagnósticos de Typst pueden citar el contenido del documento
        // (que son datos del alumnado): se descartan y se deja un mensaje para
        // el docente. El error original no se conserva (ni como `cause`).
        throw new Error(ERROR_DE_COMPILACION);
      }
      if (!(pdf instanceof Uint8Array) || pdf.length === 0) throw new Error(ERROR_SIN_PDF);
      return pdf;
    } finally {
      // Ni textos, ni entradas, ni fotos entre compilaciones (S6).
      await conCodigoPermitido(() => compilador.reset_shadow());
      await conCodigoPermitido(() => compilador.set_inputs([]));
    }
  }

  return { compilarPdf };
}
