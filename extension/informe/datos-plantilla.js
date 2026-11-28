"use strict";

// Datos del «Informe inicial» tal y como los lee la plantilla Typst (T5 de
// odd/tasks/informe-inicial.md; RF-16, RF-17, RT-08 y S6 de REQUISITOS.md).
//
// Recibe lo que devuelven los adaptadores de la ficha y del expediente (T4,
// extension/seneca/informe-datos.js) y devuelve:
//
//   datos     el JSON que la plantilla lee de `sys.inputs.datos`
//   imagenes  las fotos del alumnado como sombras del motor, ya con la ruta que
//             usa el documento («/fotos/alumno-<n>.<ext>» -> bytes)
//
// Las fotos van aparte a propósito (S6, L13): son datos personales de menores y
// el documento que se convierte a JSON no las lleva dentro. Su ruta es opaca
// (el número de orden, nunca el nombre ni el identificador de Séneca) porque el
// sistema de ficheros de Typst escribe en la consola las rutas que no encuentra
// al compilar (VENDOR.md): así un fallo no deja ningún dato personal en ella.
//
// Lo que no se ha extraído se escribe «—» (RF-17): nunca se estima ni se
// rellena. Los datos personales solo pasan por memoria: aquí no se guarda nada,
// no se registra nada y no se pide nada. Tampoco viaja lo que el informe no
// necesita: S3 pide la **edad**, así que la fecha de nacimiento —que el
// adaptador de la ficha sí extrae— no entra en el documento (RP-05).
//
// Forma del documento (la misma que documenta la cabecera de la plantilla):
//
//   { grupo: string, fecha: "dd/mm/aaaa", total: number,
//     alumnos: [{ id: "alumno-<n>", nombreCompleto, edad, localidad,
//                 municipio, nacionalidad, emancipado: "Sí"|"No"|"—",
//                 medicos: [{ etiqueta, texto }],
//                 expediente: [{ centro, estudios, especialidad,
//                                estado, finalizacion, noTitula }],
//                                // noTitula solo en las terminadas: la que se
//                                // está cursando («En curso») nunca (L51)
//                 ultimoCurso: { curso, anno, centro },
//                 notaMedia, notaMediaOrigen: "calculada"|"Séneca"|"",
//                 repetidor: boolean, foto: "ruta de sombra"|"" }] }
//
// Se carga como script clásico en la página del informe (deja
// `globalThis.SenecaDatosPlantilla`) y con `require` en los tests. Reutiliza el
// formato de la nota media del adaptador de T4 en lugar de repetirlo.

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const informe = enNode ? require("../seneca/informe-datos.js") : raiz.SenecaInformeDatos;
  const peticion = enNode ? require("../seneca/peticion.js") : raiz.SenecaPeticion;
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

  // El identificador del alumno en el documento es el número de orden: no se
  // usa el nombre ni el identificador de Séneca para nada que se pueda leer en
  // un mensaje o en una ruta (S6).
  function identificadorOpaco(posicion) {
    return "alumno-" + String(posicion + 1);
  }

  // «Emancipado» se imprime en las palabras de S3; si el adaptador no ha
  // podido decirlo (no hay casilla), se señala el hueco (RF-17).
  function emancipadoEnPalabras(valor) {
    if (valor === true) return "Sí";
    if (valor === false) return "No";
    return SIN_DATO;
  }

  // El formato se decide por los bytes, no por lo que diga la ficha: Typst solo
  // entiende lo que realmente es. Se reconocen los mismos formatos que acepta
  // el informe (L47) con el detector de la petición, que es el único sitio
  // donde se miran las firmas.
  const EXTENSIONES = { PNG: "png", JPEG: "jpg", GIF: "gif", WebP: "webp" };

  function extensionDeImagen(bytes) {
    if (!(bytes instanceof Uint8Array)) return "";
    return EXTENSIONES[peticion.tipoDeImagen(bytes)] || "";
  }

  function medicosDe(ficha) {
    const medicos = ficha && Array.isArray(ficha.medicos) ? ficha.medicos : [];
    return medicos.map((medico) => ({
      etiqueta: conHueco(medico && medico.etiqueta),
      texto: conHueco(medico && medico.texto),
    }));
  }

  // Solo las no tituladas se resaltan (L40): sin espacios, mayúsculas ni tildes.
  function esNoTitula(estado) {
    const limpio = textoDe(estado).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return limpio === "no titula";
  }

  // Una fila que se está cursando nunca se resalta como no titulada (L51): su
  // finalización es «En curso» (L48) y el estado de Séneca puede decir «No
  // titula» aunque todavía no haya terminado.
  function esEnCurso(fila) {
    return textoDe(fila && fila.finalizacion).toLowerCase() === "en curso";
  }

  // Sin expediente no se inventa una fila: se imprime una fila de «—» para que
  // la tabla se entienda. Solo las enseñanzas terminadas pueden llevar la marca
  // «No tituló»: la que se cursa todavía no ha terminado (L51).
  function expedienteDe(expediente) {
    const filas = Array.isArray(expediente) ? expediente : [];
    if (filas.length === 0) {
      return [
        {
          centro: SIN_DATO,
          estudios: SIN_DATO,
          especialidad: SIN_DATO,
          estado: SIN_DATO,
          finalizacion: SIN_DATO,
          noTitula: false,
        },
      ];
    }
    return filas.map((fila) => ({
      centro: conHueco(fila && fila.centro),
      estudios: conHueco(fila && fila.estudios),
      // La especialidad es la etiqueta «Curso» del detalle (L42).
      especialidad: conHueco(fila && fila.especialidad),
      estado: conHueco(fila && fila.estado),
      // El año académico de finalización: el de la última entrada de su detalle
      // o «En curso» en la enseñanza que cursa (L48).
      finalizacion: conHueco(fila && fila.finalizacion),
      // L51: la que se cursa todavía no ha terminado, así que su «No titula» no
      // es una enseñanza no titulada y no se resalta.
      noTitula: esNoTitula(fila && fila.estado) && !esEnCurso(fila),
    }));
  }

  // El último curso realizado: curso (con la especialidad), año y centro (L40).
  function ultimoCursoDe(ultimoCurso) {
    const curso = ultimoCurso || {};
    return {
      curso: conHueco(curso.curso),
      anno: conHueco(curso.anno),
      centro: conHueco(curso.centro),
    };
  }

  function alumnoParaPlantilla(alumno, posicion, imagenes) {
    const ficha = (alumno && alumno.ficha) || {};
    const nota = (alumno && alumno.nota) || {};
    const id = identificadorOpaco(posicion);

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
      // S3 pide la edad; la fecha de nacimiento no viaja al informe (RP-05).
      edad: conHueco(ficha.edad),
      localidad: conHueco(ficha.localidad),
      municipio: conHueco(ficha.municipio),
      // La nacionalidad es el texto elegido en la ficha (L56).
      nacionalidad: conHueco(ficha.nacionalidad),
      emancipado: emancipadoEnPalabras(ficha.emancipado),
      medicos: medicosDe(ficha),
      expediente: expedienteDe(alumno && alumno.expediente),
      ultimoCurso: ultimoCursoDe(alumno && alumno.ultimoCurso),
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
