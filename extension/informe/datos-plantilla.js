"use strict";

// Datos del «Informe inicial» tal y como los lee la plantilla Typst (T5 de
// odd/tasks/informe-inicial.md; RF-16, RF-17, RT-08 y S6 de REQUISITOS.md).
//
// Recibe lo que devuelven los adaptadores de la ficha y del expediente (T4,
// extension/seneca/informe-datos.js) y devuelve:
//
//   datos     el JSON que la plantilla lee de `sys.inputs.datos`
//   imagenes  las fotos del alumnado como sombras del motor, ya con la ruta que
//             usa el documento («/fotos/<id>.<ext>» -> bytes)
//
// Las fotos van aparte a propósito (S6, L13): son datos personales de menores y
// el documento que se convierte a JSON no las lleva dentro.
//
// Lo que no se ha extraído se escribe «—» (RF-17): nunca se estima ni se
// rellena. Los datos personales solo pasan por memoria: aquí no se guarda nada,
// no se registra nada y no se pide nada.
//
// Forma del documento (la misma que documenta la cabecera de la plantilla):
//
//   { grupo: string, fecha: "dd/mm/aaaa", total: number,
//     alumnos: [{ id, nombreCompleto, edad, fechaNacimiento, localidad,
//                 municipio, emancipado: "Sí"|"No",
//                 medicos: [{ etiqueta, texto }],
//                 expediente: [{ centro, estudios, estado }],
//                 notaMedia, notaMediaOrigen: "calculada"|"Séneca"|"",
//                 repetidor: boolean, foto: "ruta de sombra"|"" }] }
//
// Se carga como script clásico en la página del informe (deja
// `globalThis.SenecaDatosPlantilla`) y con `require` en los tests. Reutiliza el
// formato de la nota media del adaptador de T4 en lugar de repetirlo.

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const informe = enNode ? require("../seneca/informe-datos.js") : raiz.SenecaInformeDatos;
  const { SIN_DATO, formatearNota, normalizarNotaSeneca } = informe;

  // El origen de la nota media, en las palabras que pide S3 (L25, L29, L31).
  const ORIGENES = { calculada: "calculada", seneca: "Séneca", ninguna: "" };

  const CARPETA_FOTOS = "/fotos/";

  function textoDe(valor) {
    return String(valor === undefined || valor === null ? "" : valor)
      .replace(/\s+/g, " ")
      .trim();
  }

  // RF-17: vacío (o ya señalado) es «—».
  function conHueco(valor) {
    const limpio = textoDe(valor);
    return limpio === "" ? SIN_DATO : limpio;
  }

  // Un número con dos decimales y coma; un texto que no es una nota se deja
  // como está (el adaptador ya decide qué cuenta y qué no).
  function notaConComa(valor) {
    if (typeof valor === "number") return formatearNota(valor);
    const limpio = textoDe(valor);
    if (limpio === "" || limpio === SIN_DATO) return SIN_DATO;
    return normalizarNotaSeneca(limpio);
  }

  function fechaEnFormatoDeEspana(fecha) {
    const dia = String(fecha.getDate()).padStart(2, "0");
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    return `${dia}/${mes}/${fecha.getFullYear()}`;
  }

  // La fecha del informe: el día de hoy salvo que se diga otra (los tests
  // pasan una fecha fija para que el resultado sea el mismo siempre).
  function fechaDeReferencia(valor) {
    if (valor instanceof Date && !Number.isNaN(valor.getTime())) return fechaEnFormatoDeEspana(valor);
    const limpio = textoDe(valor);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpio);
    if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(limpio)) return limpio;
    return fechaEnFormatoDeEspana(new Date());
  }

  function etiquetaDelGrupo(grupo) {
    if (grupo === undefined || grupo === null) return SIN_DATO;
    if (typeof grupo === "string") return conHueco(grupo);
    return conHueco(grupo.etiqueta);
  }

  // Un nombre de fichero seguro para la ruta de la sombra.
  function nombreDeFichero(id, posicion) {
    const base = textoDe(id === undefined || id === null || id === "" ? String(posicion + 1) : id);
    return base.replace(/[^\w.-]/g, "_") || String(posicion + 1);
  }

  // El formato se decide por los bytes, no por lo que diga la ficha: Typst solo
  // entiende lo que realmente es.
  function extensionDeImagen(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 4) return "";
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
    return "";
  }

  function medicosDe(ficha) {
    const medicos = ficha && Array.isArray(ficha.medicos) ? ficha.medicos : [];
    return medicos.map((medico) => ({
      etiqueta: conHueco(medico && medico.etiqueta),
      texto: conHueco(medico && medico.texto),
    }));
  }

  // Sin expediente no se inventa una fila: se imprime una fila de «—» para que
  // la tabla se entienda.
  function expedienteDe(expediente) {
    const filas = Array.isArray(expediente) ? expediente : [];
    if (filas.length === 0) return [{ centro: SIN_DATO, estudios: SIN_DATO, estado: SIN_DATO }];
    return filas.map((fila) => ({
      centro: conHueco(fila && fila.centro),
      estudios: conHueco(fila && fila.estudios),
      estado: conHueco(fila && fila.estado),
    }));
  }

  function alumnoParaPlantilla(alumno, posicion, imagenes) {
    const ficha = (alumno && alumno.ficha) || {};
    const nota = (alumno && alumno.nota) || {};
    const id = nombreDeFichero(alumno && alumno.id, posicion);

    let foto = "";
    const bytes = alumno && alumno.foto instanceof Uint8Array ? alumno.foto : null;
    const extension = bytes ? extensionDeImagen(bytes) : "";
    if (extension !== "") {
      foto = CARPETA_FOTOS + id + "." + extension;
      imagenes[foto] = bytes;
    }

    return {
      id,
      nombreCompleto: conHueco(ficha.nombreCompleto),
      edad: conHueco(ficha.edad),
      fechaNacimiento: conHueco(ficha.fechaNacimiento),
      localidad: conHueco(ficha.localidad),
      municipio: conHueco(ficha.municipio),
      emancipado: ficha.emancipado === true ? "Sí" : "No",
      medicos: medicosDe(ficha),
      expediente: expedienteDe(alumno && alumno.expediente),
      notaMedia: notaConComa(nota.valor),
      notaMediaOrigen: Object.prototype.hasOwnProperty.call(ORIGENES, nota.origen) ? ORIGENES[nota.origen] : "",
      repetidor: nota.repetidor === true,
      foto,
    };
  }

  // `grupo` puede ser la etiqueta del grupo («1ESOA - MATE1») o el objeto que
  // devuelve el adaptador. `opciones.fecha` fija la fecha de generación.
  function datosParaPlantilla(grupo, alumnos, opciones) {
    const lista = Array.isArray(alumnos) ? alumnos : [];
    const imagenes = {};
    const documento = {
      grupo: etiquetaDelGrupo(grupo),
      fecha: fechaDeReferencia(opciones && opciones.fecha),
      total: lista.length,
      alumnos: lista.map((alumno, posicion) => alumnoParaPlantilla(alumno, posicion, imagenes)),
    };
    return { datos: documento, imagenes };
  }

  const api = { datosParaPlantilla, SIN_DATO, CARPETA_FOTOS };
  if (enNode) module.exports = api;
  else raiz.SenecaDatosPlantilla = api;
})(globalThis);
