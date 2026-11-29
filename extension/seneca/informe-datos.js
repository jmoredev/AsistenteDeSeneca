"use strict";

// Adaptadores del «Informe inicial» (T4, S3 y S6 de
// odd/tasks/informe-inicial.md; RF-17 y RP-04 de REQUISITOS.md): de una
// pantalla de Séneca a los datos que va a imprimir la plantilla.
//
// Funciones puras y sin DOM: reciben el HTML ya descargado y devuelven los
// datos EN MEMORIA a quien las llama. No guardan nada, no registran valores y
// no piden ninguna pantalla (T6 es quien orquesta las peticiones). Los datos
// del alumnado —y en especial los de salud y la foto (RP-04)— solo viven en la
// memoria de la tarea.
//
// Lo que una pantalla no trae se devuelve vacío (RF-17: la plantilla pondrá
// «—»), nunca estimado ni inventado. Los ayudantes de marcado, el emparejado
// de filas del expediente con `OpEmergenteN` y el texto visible de una celda
// se reutilizan de seneca/ruta-alumno.js y diagnostico-analisis.js.
//
// Estructuras (solo lo que documenta la funcionalidad):
//   L16, L21  ficha (`DatPersAlum`): campos, pestaña médica e `img#B_FOTO`.
//   L23, L34  expediente (`RegExpEleTipExp`): una fila por enseñanza, con su
//             `OpEmergenteN` FUERA de la tabla y sus columnas (Centro,
//             Estudios, Estado) leídas por el TEXTO de la cabecera, que lleva
//             delante la casilla de selección (L47).
//   L30       detalle (`RegDetExpEle`): cols. 0-4 agrupadas con `rowspan`,
//             cols. 5-9 una fila por materia y, en la col. 3, el «Estado de
//             matrícula» de cada año (L49). Las columnas se leen por el TEXTO
//             de su cabecera, igual que las del expediente (L47).
//   L26, L37  «Notas medias» (`RegNotaMediaExpAlu`): una fila por media.
//   L56       nacionalidad: el texto de la opción elegida en el desplegable
//             `PAIS_ALUM`; `PAIS_ALUM_NAC` (país de nacimiento) no se lee.
//   L49, L50  último curso realizado y media: curso superado («Promociona» u
//             «Obtiene Título»), media del año en ESO/Bachillerato/Primaria y
//             de todos los años del curso en FP (L50).
//   L51       enseñanza actual y anterior: la fila en curso es la del año
//             académico elegido en la lista del grupo —no la última—, el
//             régimen especial se aparta y la anterior es la terminada más
//             reciente que tampoco lo es.

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const analisis = enNode ? require("../diagnostico-analisis.js") : raiz.DiagnosticoAnalisis;
  const ruta = enNode ? require("./ruta-alumno.js") : raiz.SenecaRutaAlumno;
  const { textoVisible } = analisis;
  const { atributo, opEmergentes, cAnnoDeValor, tablasDeDatos } = ruta;

  // RF-17: lo que falta se señala; no se rellena.
  const SIN_DATO = "—";

  // Las cuatro preguntas médicas de S3, en su orden. Es el respaldo cuando la
  // página no trae el texto de la pregunta junto a sus radios (L16 no fija el
  // número de cada pregunta).
  const ETIQUETAS_MEDICAS = [
    "Padece alguna enfermedad",
    "Sigue algún tratamiento periódico",
    "Presenta alergia a medicamentos",
    "Presenta intolerancias alimenticias",
  ];

  // Columnas del detalle del expediente (L30), por el TEXTO de su cabecera y
  // con la posición de la tabla como respaldo si la cabecera no aparece. La
  // tabla real lleva las diez; el adaptador necesita estas.
  const COLUMNAS_DETALLE = [
    ["tipo", "tipo de expediente", 0],
    ["curso", "curso", 1],
    ["anno", "ano academico", 2],
    ["estadoMatricula", "estado de matricula", 3],
    ["centro", "centro", 4],
    ["grupo", "grupo de materias", 5],
    ["materia", "materias", 6],
    ["convocatoria", "convocatoria", 7],
    ["acs", "acs", 8],
    ["calificacion", "calificaciones", 9],
  ];

  // --- Ayudantes de marcado ---

  const ATRIBUTOS = "(?:[^>\"']|\"[^\"]*\"|'[^']*')*";
  const RE_ENTRADA = new RegExp("<input\\b(" + ATRIBUTOS + ")>", "gi");
  const RE_SELECT = new RegExp("<select\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/select>", "gi");
  const RE_OPTION = new RegExp("<option\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/option>", "gi");
  const RE_IMAGEN = new RegExp("<img\\b(" + ATRIBUTOS + ")>", "gi");
  const RE_TEXTAREA = new RegExp("<textarea\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/textarea>", "gi");
  const RE_FILA = new RegExp("<tr\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/tr>", "gi");
  const RE_CELDA = new RegExp("<t[dh]\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/t[dh]>", "gi");
  const RE_CABECERA = new RegExp("<th\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/th>", "gi");
  const RE_TABLA = new RegExp("<table\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/table>", "gi");
  // Una celda con controles dentro no es la pregunta: es la respuesta.
  const RE_CONTROL = /<(?:input|textarea|select|button)\b/i;
  const RE_NUMERO = /^[+-]?\d+(?:[.,]\d+)?$/;

  // Texto de una celda o un atributo, con los espacios colapsados.
  function limpiar(texto) {
    return String(texto === undefined || texto === null ? "" : texto)
      .replace(/\s+/g, " ")
      .trim();
  }

  // Texto sin tildes y en minúsculas: «Religión» y «religion» son lo mismo.
  function normalizar(texto) {
    return limpiar(texto)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function tieneClase(clases, buscada) {
    return String(clases).split(/\s+/).includes(buscada);
  }

  // Todas las entradas (<input>) de la pantalla, con su estado de marcado.
  function entradasDe(html) {
    return Array.from(String(html).matchAll(RE_ENTRADA), (m) => ({
      nombre: atributo(m[1], "name"),
      valor: atributo(m[1], "value"),
      tipo: atributo(m[1], "type").toLowerCase(),
      comprobado: /(?:^|\s)checked(?=[\s=>/]|$)/i.test(m[1]),
    }));
  }

  function tieneCampo(html, nombre) {
    const patron = "\\b(?:name|id)\\s*=\\s*(?:\"" + nombre + "\"|'" + nombre + "'|" + nombre + "(?=[\\s>/]))";
    return new RegExp(patron, "i").test(html);
  }

  // Texto de la opción marcada de un desplegable. Si no hay ninguna marcada se
  // devuelve el de la primera, que es lo que muestra el navegador.
  function opcionSeleccionada(html, nombre) {
    for (const select of String(html).matchAll(RE_SELECT)) {
      if (atributo(select[1], "name") !== nombre && atributo(select[1], "id") !== nombre) continue;
      let primera = null;
      for (const opcion of select[2].matchAll(RE_OPTION)) {
        const texto = limpiar(textoVisible(opcion[2]));
        if (/(?:^|\s)selected(?=[\s=>/]|$)/i.test(opcion[1])) return texto;
        if (primera === null) primera = texto;
      }
      return primera === null ? "" : primera;
    }
    return "";
  }

  // Texto de la opción MARCADA de un desplegable de una sola respuesta (L56).
  // A diferencia de `opcionSeleccionada`, no se supone la primera: si ninguna
  // lleva `selected` no hay dato y un hueco (`value` vacío, como «Selecciona un
  // país») tampoco lo es. Se lee el TEXTO de la opción y no su `value`, que es
  // un código de Séneca.
  function opcionElegida(html, nombre) {
    for (const select of String(html).matchAll(RE_SELECT)) {
      if (atributo(select[1], "name") !== nombre && atributo(select[1], "id") !== nombre) continue;
      for (const opcion of select[2].matchAll(RE_OPTION)) {
        if (!/(?:^|\s)selected(?=[\s=>/]|$)/i.test(opcion[1])) continue;
        if (/(?:^|\s)value\s*=\s*(?:""|'')/i.test(opcion[1])) return "";
        return limpiar(textoVisible(opcion[2]));
      }
      return "";
    }
    return "";
  }

  // --- Ficha (`DatPersAlum`, L16, L21) ---

  // «Sí» en cualquiera de las formas en que puede venir un radio.
  function esSi(valor) {
    const limpio = normalizar(valor);
    return ["s", "si", "1", "on", "true", "yes"].includes(limpio);
  }

  function esSiONo(texto) {
    return ["si", "no", "s", "n"].includes(normalizar(texto));
  }

  // La pregunta de una respuesta médica: primero su `<label for="L_RESPUESTA_n">`
  // y, si no, la celda de la misma fila que no lleva los controles. Cuando la
  // página no la trae se usa el orden de S3 (ver ETIQUETAS_MEDICAS).
  const RE_LABEL = new RegExp("<label\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/label>", "gi");

  function etiquetaDeLabel(html, nombre) {
    for (const etiqueta of String(html).matchAll(RE_LABEL)) {
      if (atributo(etiqueta[1], "for") !== nombre) continue;
      const texto = limpiar(textoVisible(etiqueta[2]));
      if (texto !== "") return texto;
    }
    return "";
  }

  function etiquetaDeFila(html, nombre) {
    for (const fila of String(html).matchAll(RE_FILA)) {
      if (!tieneCampo(fila[2], nombre)) continue;
      for (const celda of fila[2].matchAll(RE_CELDA)) {
        if (RE_CONTROL.test(celda[2])) continue;
        const texto = limpiar(textoVisible(celda[2]));
        if (texto === "" || esSiONo(texto)) continue;
        return texto;
      }
      return "";
    }
    return "";
  }

  function etiquetaMedica(html, numero) {
    const nombre = "L_RESPUESTA_" + numero;
    const deLabel = etiquetaDeLabel(html, nombre);
    if (deLabel !== "") return deLabel;
    const deFila = etiquetaDeFila(html, nombre);
    if (deFila !== "") return deFila;
    return ETIQUETAS_MEDICAS[numero - 1] || "";
  }

  // El texto libre de una respuesta (T_RESPUESTA_n): un <textarea> o un campo.
  function textoDeRespuesta(html, campos, numero) {
    const nombre = "T_RESPUESTA_" + numero;
    for (const area of String(html).matchAll(RE_TEXTAREA)) {
      if (atributo(area[1], "name") !== nombre && atributo(area[1], "id") !== nombre) continue;
      return limpiar(textoVisible(area[2]));
    }
    const campo = campos.find((candidato) => candidato.nombre === nombre);
    return campo ? limpiar(campo.valor) : "";
  }

  // Solo las preguntas contestadas con «Sí» (S3): el resto no va al informe.
  function respuestasMedicas(html, campos) {
    const numeros = [];
    for (const campo of campos) {
      const encontrado = /^L_RESPUESTA_(\d+)$/.exec(campo.nombre);
      if (!encontrado) continue;
      const numero = Number(encontrado[1]);
      if (!numeros.includes(numero)) numeros.push(numero);
    }
    numeros.sort((a, b) => a - b);
    const medicos = [];
    for (const numero of numeros) {
      const nombre = "L_RESPUESTA_" + numero;
      const afirmativa = campos.some((campo) => campo.nombre === nombre && campo.comprobado && esSi(campo.valor));
      if (!afirmativa) continue;
      medicos.push({ etiqueta: etiquetaMedica(html, numero), texto: textoDeRespuesta(html, campos, numero) });
    }
    return medicos;
  }

  function emancipadoDe(campos) {
    // La casilla (`L_EMANCIPADO`, L16) se lee por su atributo `checked`: el
    // `value` de un checkbox no dice si está marcado.
    const casilla = campos.find((campo) => campo.nombre === "L_EMANCIPADO");
    return casilla ? casilla.comprobado : false;
  }

  // La foto la escribe el servidor en `img#B_FOTO` (L21): su `src` se entrega
  // tal cual (sin enmascarar) porque T6 lo necesita para descargarla; nunca se
  // registra ni se guarda.
  function fotoDeLaFicha(html, campos) {
    const hay = campos.some((campo) => campo.nombre === "HAY_FOTO" && limpiar(campo.valor).toUpperCase() === "S");
    for (const imagen of String(html).matchAll(RE_IMAGEN)) {
      if (atributo(imagen[1], "id") !== "B_FOTO") continue;
      return { hay, src: atributo(imagen[1], "src") };
    }
    return { hay, src: "" };
  }

  function datosDeFicha(html) {
    const texto = String(html === undefined || html === null ? "" : html);
    const campos = entradasDe(texto);
    const valorDe = (nombre) => {
      const campo = campos.find((candidato) => candidato.nombre === nombre);
      return campo ? limpiar(campo.valor) : "";
    };

    const nombre = valorDe("NOMBRE_ALUM");
    const apellido1 = valorDe("APELLIDO1_ALUM");
    const apellido2 = valorDe("APELLIDO2_ALUM");

    return {
      nombre,
      apellido1,
      apellido2,
      nombreCompleto: [nombre, apellido1, apellido2].filter((parte) => parte !== "").join(" "),
      fechaNacimiento: valorDe("FECHA_NACIMIENTO"),
      edad: valorDe("EDAD"),
      emancipado: emancipadoDe(campos),
      municipio: opcionSeleccionada(texto, "MUNICIPIO_ALUM"),
      localidad: opcionSeleccionada(texto, "LOCALIDAD_ALUM"),
      // L56: la nacionalidad es el texto elegido en `PAIS_ALUM`; el país de
      // nacimiento (`PAIS_ALUM_NAC`) es otro dato y no se toca.
      nacionalidad: opcionElegida(texto, "PAIS_ALUM"),
      medicos: respuestasMedicas(texto, campos),
      foto: fotoDeLaFicha(texto, campos),
    };
  }

  // --- Expediente (`RegExpEleTipExp`, L23, L34) ---

  // Cabeceras de las tres columnas del expediente que van al informe, tal y
  // como las pinta Séneca (L47): la tabla real lleva delante la columna de la
  // casilla («Seleccionar»), que no es un dato y se ignora. Se busca por el
  // TEXTO de la cabecera (sin tildes, mayúsculas ni espacios de más) porque
  // leer por posición desplazaba todo una columna.
  const COLUMNAS_EXPEDIENTE = [
    ["centro", "centro"],
    ["estudios", "estudios"],
    ["estado", "estado"],
  ];

  // Índice de cada columna en la cabecera de la tabla; -1 si no está.
  function columnasDeExpediente(cabeceras) {
    const indices = {};
    for (const [campo, esperada] of COLUMNAS_EXPEDIENTE) {
      indices[campo] = (cabeceras || []).findIndex((cabecera) => normalizar(cabecera) === esperada);
    }
    return indices;
  }

  // El texto de una celda; si su cabecera no está en la tabla, el hueco se
  // señala (RF-17) en vez de tomar la columna de al lado.
  function celdaDeExpediente(celdas, columna) {
    if (columna < 0) return SIN_DATO;
    return limpiar(celdas[columna]);
  }

  // Una fila por enseñanza: las tres columnas de la tabla (Centro, Estudios y
  // Estado) y el `OpEmergenteN` que está fuera de ella, emparejado por el
  // número de fila como ya hace ruta-alumno.js. La última fila es la enseñanza
  // que se cursa; la anterior, la última terminada.
  function filasDeExpedienteInforme(html) {
    const emergentes = opEmergentes(html);
    const tabla = tablasDeDatos(html).find((candidata) => candidata.filas.length > 0);
    if (!tabla) return [];
    const columnas = columnasDeExpediente(tabla.cabeceras);

    const filas = [];
    tabla.filas.forEach((celdas, indice) => {
      const posicion = indice + 1;
      const emergente = emergentes.find((candidato) => candidato.nombre === "OpEmergente" + posicion);
      if (!emergente) return;
      const cAnno = cAnnoDeValor(emergente.valor);
      if (cAnno === "") return;
      filas.push({
        centro: celdaDeExpediente(celdas, columnas.centro),
        estudios: celdaDeExpediente(celdas, columnas.estudios),
        estado: celdaDeExpediente(celdas, columnas.estado),
        cAnno,
        emergente,
      });
    });
    return filas;
  }

  // --- Detalle del expediente (`RegDetExpEle`, L30) ---

  function numeroDeAtributo(atributos, nombre) {
    const numero = parseInt(atributo(atributos, nombre), 10);
    return Number.isFinite(numero) && numero > 0 ? numero : 1;
  }

  // Filas de la tabla con los `rowspan` y `colspan` ya expandidos: cada
  // posición del resultado es una columna de la cabecera. La fila de cabecera
  // (solo `<th>`) no entra.
  function expandirFilas(contenido) {
    const filas = [];
    const pendientes = new Map();
    for (const trozo of String(contenido).matchAll(RE_FILA)) {
      const celdas = Array.from(trozo[2].matchAll(RE_CELDA), (m) => ({
        texto: limpiar(textoVisible(m[2])),
        colspan: numeroDeAtributo(m[1], "colspan"),
        rowspan: numeroDeAtributo(m[1], "rowspan"),
      }));
      if (celdas.length === 0) continue;
      if (!/<td\b/i.test(trozo[2])) continue;

      const fila = [];
      let siguiente = 0;
      let columna = 0;
      while (siguiente < celdas.length || pendientes.size > 0) {
        const arrastrada = pendientes.get(columna);
        if (arrastrada) {
          fila[columna] = arrastrada.texto;
          if (arrastrada.quedan > 1) pendientes.set(columna, { texto: arrastrada.texto, quedan: arrastrada.quedan - 1 });
          else pendientes.delete(columna);
          columna += 1;
          continue;
        }
        if (siguiente >= celdas.length) {
          // No quedan celdas propias: se salta a la siguiente columna que
          // arrastre una celda combinada; si no hay, la fila termina.
          const siguientes = Array.from(pendientes.keys()).filter((cada) => cada > columna);
          if (siguientes.length === 0) break;
          columna = Math.min.apply(null, siguientes);
          continue;
        }
        const celda = celdas[siguiente];
        siguiente += 1;
        for (let k = 0; k < celda.colspan; k += 1) {
          fila[columna] = celda.texto;
          if (celda.rowspan > 1) pendientes.set(columna, { texto: celda.texto, quedan: celda.rowspan - 1 });
          columna += 1;
        }
      }
      filas.push(fila);
    }
    return filas;
  }

  function rejillaDelDetalle(html) {
    for (const tabla of String(html).matchAll(RE_TABLA)) {
      if (!tieneClase(atributo(tabla[1], "class"), "TableData")) continue;
      const filas = expandirFilas(tabla[2]);
      if (filas.length === 0) continue;
      const cabeceras = Array.from(tabla[2].matchAll(RE_CABECERA), (m) => limpiar(textoVisible(m[2])));
      return { cabeceras, filas };
    }
    return { cabeceras: [], filas: [] };
  }

  // Índice de cada columna del detalle: por el texto de su cabecera y, si no
  // está, por la posición documentada en L30 (nunca por la de al lado).
  function columnasDelDetalle(cabeceras) {
    const indices = {};
    for (const [campo, esperada, porDefecto] of COLUMNAS_DETALLE) {
      const encontrada = (cabeceras || []).findIndex((cabecera) => normalizar(cabecera) === esperada);
      indices[campo] = encontrada === -1 ? porDefecto : encontrada;
    }
    return indices;
  }

  function celda(fila, columna) {
    return fila[columna] === undefined ? "" : limpiar(fila[columna]);
  }

  // Un curso por curso+año (L30: una misma enseñanza puede traer dos
  // matrículas del mismo año, una de ellas sin notas), con su «Estado de
  // matrícula» (L49) y sus materias en el orden de la tabla, y los cursos en
  // orden ascendente de año. Del estado de una matrícula repetida en el mismo
  // año manda el primero que no esté vacío.
  function cursosDelDetalle(html) {
    const tabla = rejillaDelDetalle(html);
    const columnas = columnasDelDetalle(tabla.cabeceras);
    const cursos = [];
    const porClave = new Map();
    for (const fila of tabla.filas) {
      const curso = celda(fila, columnas.curso);
      const anno = celda(fila, columnas.anno);
      const materia = celda(fila, columnas.materia);
      const convocatoria = celda(fila, columnas.convocatoria);
      const calificacion = celda(fila, columnas.calificacion);
      const estado = celda(fila, columnas.estadoMatricula);
      const tipo = celda(fila, columnas.tipo);
      if (curso === "" && anno === "" && materia === "") continue;

      const clave = curso + "\u0000" + anno;
      let entrada = porClave.get(clave);
      if (!entrada) {
        entrada = { tipo, curso, anno, estado, materias: [] };
        porClave.set(clave, entrada);
        cursos.push(entrada);
      } else if (entrada.estado === "" && estado !== "") {
        entrada.estado = estado;
      }
      if (materia !== "" || convocatoria !== "" || calificacion !== "") {
        entrada.materias.push({ materia, convocatoria, calificacion });
      }
    }

    return cursos
      .map((curso, orden) => ({ curso, orden }))
      .sort((a, b) => annoDe(a.curso) - annoDe(b.curso) || a.orden - b.orden)
      .map((cada) => cada.curso);
  }

  // El año académico se lee del texto que da Séneca (A4): el primer grupo de
  // cuatro cifras, así que «2023» es 2023, «2022/2023» es 2022 y «2022-23»
  // también 2022. Sin cuatro cifras no hay año: 0, nunca adivinado (RF-17).
  function primerAnno(valor) {
    const encontrado = /(\d{4})/.exec(String(valor === undefined || valor === null ? "" : valor));
    return encontrado ? Number(encontrado[1]) : 0;
  }

  function annoDe(curso) {
    return primerAnno(curso && curso.anno);
  }

  // Los mismos cursos, con el centro donde se cursaron (col. 4 del detalle):
  // el informe lo imprime en el «último curso realizado» (L40). Se mantiene
  // aparte para no cambiar la forma de `cursosDelDetalle`, que ya se publicó.
  function cursosConCentro(html) {
    const cursos = cursosDelDetalle(html);
    const tabla = rejillaDelDetalle(html);
    const columnas = columnasDelDetalle(tabla.cabeceras);
    const centros = new Map();
    for (const fila of tabla.filas) {
      const clave = celda(fila, columnas.curso) + "\u0000" + celda(fila, columnas.anno);
      const centro = celda(fila, columnas.centro);
      if (centro === "") continue;
      if (!centros.has(clave)) centros.set(clave, centro);
    }
    return cursos.map((curso) => ({
      ...curso,
      centro: centros.get(curso.curso + "\u0000" + curso.anno) || "",
    }));
  }

  // Solo se busca la especialidad (la etiqueta «Curso» del detalle, L42) en
  // las enseñanzas que la tienen: ciclos y bachillerato. «Bachillerato» y
  // «Ciclo Formativo de Grado Medio/Superior» son las palabras de Séneca.
  function esCicloOBachillerato(estudios) {
    const texto = normalizar(estudios);
    return texto.includes("ciclo") || texto.includes("bachillerato");
  }

  // --- Estado de matrícula, último curso realizado y media (L49, L50) ---

  // El «Estado de matrícula» de cada año, sin mayúsculas ni tildes: «Repite»
  // no supera el curso, «Promociona» sí y «Obtiene Título» cierra la
  // enseñanza (L49). Cualquier otra cosa —«Matriculado», vacío— no dice nada.
  function clasificarEstado(texto) {
    const estado = normalizar(texto);
    if (estado === "") return "";
    if (estado.includes("repite")) return "repite";
    if (estado.includes("promociona")) return "promociona";
    if (estado.includes("titulo")) return "titulo";
    return "otro";
  }

  function esCursoSuperado(curso) {
    const estado = clasificarEstado(curso && curso.estado);
    return estado === "promociona" || estado === "titulo";
  }

  // El curso superado MÁS RECIENTE del detalle (L49). Los cursos llegan en
  // orden ascendente de año, así que se busca desde el final.
  function cursoSuperadoDe(cursos) {
    const lista = Array.isArray(cursos) ? cursos : [];
    for (let indice = lista.length - 1; indice >= 0; indice -= 1) {
      if (esCursoSuperado(lista[indice])) return lista[indice];
    }
    return null;
  }

  // Repetidor: el curso que se está cursando ya aparece en un año anterior con
  // «Repite» (L49). El curso actual es la última entrada del detalle.
  function esRepetidor(cursos) {
    const lista = Array.isArray(cursos) ? cursos : [];
    const actual = lista[lista.length - 1];
    if (!actual || actual.curso === "") return false;
    const annoActual = annoDe(actual);
    return lista.some(
      (cada) =>
        cada !== actual &&
        cada.curso === actual.curso &&
        annoDe(cada) < annoActual &&
        clasificarEstado(cada.estado) === "repite"
    );
  }

  // Marcas de la formación profesional en los textos de la enseñanza (L49):
  // el «Tipo de expediente», el «Curso» y los «Estudios» del expediente. Se
  // reconocen sin mayúsculas ni tildes. «GM» y «GS» a secas no valen: son
  // siglas que también aparecen en otros nombres, así que la FP se reconoce
  // por las palabras de S3 y por «técnico», que es como empiezan los títulos.
  const MARCAS_FP = ["ciclo", "formacion profesional", "grado medio", "grado superior"];
  const RE_FP_ABREVIADA = /(?:^|[^a-z])(?:c\.?\s*f\.?|f\.?\s*p\.?)(?:[^a-z]|$)/;
  const RE_FP_TECNICO = /(?:^|[^a-z])tecnico(?:[^a-z]|$)/;

  function esFormacionProfesional(textos) {
    const lista = Array.isArray(textos) ? textos : [textos];
    for (const texto of lista) {
      const limpio = normalizar(texto);
      if (limpio === "") continue;
      if (MARCAS_FP.some((marca) => limpio.includes(marca))) return true;
      if (RE_FP_ABREVIADA.test(limpio)) return true;
      if (RE_FP_TECNICO.test(limpio)) return true;
    }
    return false;
  }

  // Los textos de una enseñanza con los que se decide si es FP: sus estudios,
  // el nombre de cada curso (lleva la especialidad, L42) y el tipo de
  // expediente de cada matrícula (L30).
  function textosDeEnsenanza(cursos, estudios) {
    const textos = [estudios];
    for (const curso of Array.isArray(cursos) ? cursos : []) {
      textos.push(curso.curso, curso.tipo);
    }
    return textos;
  }

  // La media del curso superado (L49): en ESO, Bachillerato y Primaria, solo
  // el año que promociona; en FP, todos los años de ese curso hasta el que
  // promociona, con la nota numérica más reciente de cada materia.
  function mediaDeCursoSuperado(datos) {
    const opciones = datos || {};
    const cursos = Array.isArray(opciones.cursos) ? opciones.cursos : [];
    const superado = cursoSuperadoDe(cursos);
    if (!superado) return null;
    if (!esFormacionProfesional(textosDeEnsenanza(cursos, opciones.estudios))) return mediaDeCurso(superado);

    // Los años del mismo curso hasta el superado, en orden ascendente: al
    // recorrerlos así, la última nota numérica de cada materia es la más
    // reciente (L50: el año «Promociona» solo repite las reevaluadas).
    const hasta = annoDe(superado);
    const delMismoCurso = cursos
      .map((curso, orden) => ({ curso, orden }))
      .filter((cada) => cada.curso.curso === superado.curso && annoDe(cada.curso) <= hasta)
      .sort((a, b) => annoDe(a.curso) - annoDe(b.curso) || a.orden - b.orden)
      .map((cada) => cada.curso);

    const materias = [];
    for (const curso of delMismoCurso) {
      for (const materia of curso.materias || []) materias.push(materia);
    }
    return mediaDeMaterias(materias);
  }

  // --- Enseñanza actual y anterior (L51) ---

  // Marcas de los estudios de régimen especial, sin mayúsculas ni tildes (L51).
  // La E.O.I. y los idiomas se reconocen por sus propias palabras, y las
  // enseñanzas artísticas y deportivas por las suyas.
  const MARCAS_REGIMEN_ESPECIAL = [
    "e.o.i",
    "eoi",
    "escuela oficial de idiomas",
    "idiomas",
    "musica",
    "danza",
    "artes plasticas",
    "diseno",
    "deportiv",
  ];

  function esRegimenEspecial(textos) {
    const lista = Array.isArray(textos) ? textos : [textos];
    for (const texto of lista) {
      const limpio = normalizar(texto);
      if (limpio === "") continue;
      if (MARCAS_REGIMEN_ESPECIAL.some((marca) => limpio.includes(marca))) return true;
    }
    return false;
  }

  // Los textos con los que se decide si una fila es de régimen especial (L51):
  // sus «Estudios» (lo que imprime el informe) y el «Tipo de expediente» de
  // cada matrícula de su detalle (L30).
  function textosDeRegimen(cursos, estudios) {
    const textos = [estudios];
    for (const curso of Array.isArray(cursos) ? cursos : []) textos.push(curso.tipo);
    return textos;
  }

  function esFilaDeRegimenEspecial(fila, cursos) {
    return esRegimenEspecial(textosDeRegimen(cursos, fila && fila.estudios));
  }

  // El año académico de una fila: el de su `OpEmergente` y el de la última
  // entrada de su detalle (L48), que la orquestación deja en `annoDetalle`.
  function annoDeFila(fila) {
    const deLaFila = primerAnno(fila && fila.cAnno);
    return deLaFila > 0 ? deLaFila : primerAnno(fila && fila.annoDetalle);
  }

  // L51: una fila se está cursando cuando su año académico —el de su fila y/o
  // el de la última entrada de su detalle— es el curso elegido en la lista del
  // grupo. La posición en la tabla no dice nada.
  function esFilaEnCurso(fila, annoActual) {
    const actual = Number(annoActual);
    if (!Number.isFinite(actual) || actual <= 0) return false;
    if (primerAnno(fila && fila.cAnno) === actual) return true;
    return primerAnno(fila && fila.annoDetalle) === actual;
  }

  // La última fila por año académico y, con empate, la última por posición.
  function masRecientePorAnno(filas) {
    let elegida = null;
    for (const fila of Array.isArray(filas) ? filas : []) {
      if (!elegida || annoDeFila(fila) >= annoDeFila(elegida)) elegida = fila;
    }
    return elegida;
  }

  // La enseñanza actual y la anterior (L51). «En curso» son las filas del año
  // académico actual, estén donde estén en la tabla. Entre ellas manda la
  // última que no sea de régimen especial y, si todas lo son, la última. La
  // anterior es la terminada más reciente que no es de régimen especial (no
  // «la fila de antes de la última»); sin ninguna fila «en curso» no hay
  // enseñanza actual.
  function elegirEnsenanzas(filas, opciones) {
    const ajustes = opciones || {};
    const lista = Array.isArray(filas) ? filas : [];
    const cursosDe = typeof ajustes.cursosDe === "function" ? ajustes.cursosDe : () => [];

    const enCurso = lista.filter((fila) => esFilaEnCurso(fila, ajustes.annoActual));
    const noEspeciales = enCurso.filter((fila) => !esFilaDeRegimenEspecial(fila, cursosDe(fila)));
    let actual = null;
    if (noEspeciales.length > 0) actual = noEspeciales[noEspeciales.length - 1];
    else if (enCurso.length > 0) actual = enCurso[enCurso.length - 1];

    const terminadas = lista.filter(
      (fila) => fila !== actual && !enCurso.includes(fila) && !esFilaDeRegimenEspecial(fila, cursosDe(fila))
    );

    return { enCurso, actual, previa: masRecientePorAnno(terminadas) };
  }

  // Sin ninguna enseñanza «en curso» (L51): el curso superado más reciente de
  // todos los detalles, con la fila a la que pertenece.
  function ensenanzaSuperadaMasReciente(filas, cursosDe) {
    const leer = typeof cursosDe === "function" ? cursosDe : () => [];
    let elegida = null;
    for (const fila of Array.isArray(filas) ? filas : []) {
      const cursos = leer(fila) || [];
      const superado = cursoSuperadoDe(cursos);
      if (!superado) continue;
      const anno = annoDe(superado);
      // Con empate manda la última por posición, como en el resto del expediente.
      if (!elegida || anno >= elegida.anno) elegida = { fila, cursos, superado, anno };
    }
    return elegida;
  }

  // --- Media de un curso (L20, L30, L49) ---

  // Una calificación numérica; null para todo lo demás (Exento, Convalidada,
  // No presentado, vacía…), que no cuenta en la media.
  function notaNumerica(valor) {
    const texto = limpiar(valor);
    if (texto === "" || !RE_NUMERO.test(texto)) return null;
    return Number(texto.replace(",", "."));
  }

  // Por materia cuenta la calificación de su última convocatoria (en el orden
  // de la tabla) que sea numérica; la media es la de las materias.
  function mediaDeMaterias(materias) {
    const porMateria = new Map();
    for (const fila of Array.isArray(materias) ? materias : []) {
      const nota = notaNumerica(fila && fila.calificacion);
      if (nota === null) continue;
      porMateria.set(limpiar(fila.materia), nota);
    }
    if (porMateria.size === 0) return null;
    let suma = 0;
    for (const nota of porMateria.values()) suma += nota;
    return suma / porMateria.size;
  }

  function mediaDeCurso(curso) {
    const materias = curso && Array.isArray(curso.materias) ? curso.materias : [];
    return mediaDeMaterias(materias);
  }

  // --- Formato de la nota (L20, L31) ---

  // Dos decimales con coma y redondeo hacia arriba en el medio (2,675 -> 2,68),
  // sin los errores del punto flotante.
  function formatearNota(numero) {
    if (typeof numero !== "number" || !Number.isFinite(numero)) return "";
    const desplazado = Number(String(numero) + "e2");
    if (!Number.isFinite(desplazado)) return "";
    const redondeado = Number(String(Math.round(desplazado)) + "e-2");
    return redondeado.toFixed(2).replace(".", ",");
  }

  // El valor de Séneca (7.45) con el formato del informe (7,45).
  function normalizarNotaSeneca(valor) {
    const texto = limpiar(valor);
    const numero = notaNumerica(texto);
    return numero === null ? texto : formatearNota(numero);
  }

  // --- «Notas medias» (`RegNotaMediaExpAlu`, L26, L27, L37) ---

  function tablaDeNotas(html) {
    for (const tabla of tablasDeDatos(html)) {
      const calculado = tabla.cabeceras.findIndex((cabecera) => normalizar(cabecera).startsWith("valor calculado"));
      const final = tabla.cabeceras.findIndex((cabecera) => normalizar(cabecera).startsWith("valor final"));
      if (calculado === -1 || final === -1) continue;
      const etiqueta = tabla.cabeceras.findIndex((cabecera) => normalizar(cabecera).startsWith("nota media"));
      return { filas: tabla.filas, etiqueta: etiqueta === -1 ? 0 : etiqueta, calculado, final };
    }
    return null;
  }

  function esSinReligion(etiqueta) {
    const texto = normalizar(etiqueta);
    return texto.includes("sin") && texto.includes("religion");
  }

  // La fila «sin religión» si está (L37); si solo hay una, esa. El valor final
  // del docente manda sobre el calculado por el Sistema (L27).
  function notaMediaDeSeneca(html) {
    const tabla = tablaDeNotas(html);
    if (!tabla || tabla.filas.length === 0) return null;

    const filas = tabla.filas.map((celdas) => ({
      etiqueta: limpiar(celdas[tabla.etiqueta]),
      calculado: limpiar(celdas[tabla.calculado]),
      final: limpiar(celdas[tabla.final]),
    }));
    const elegida = filas.find((fila) => esSinReligion(fila.etiqueta)) || (filas.length === 1 ? filas[0] : null);
    if (!elegida) return null;

    const valor = elegida.final !== "" ? elegida.final : elegida.calculado;
    return valor === "" ? null : valor;
  }

  // --- Nota media del informe (S3, L25, L37, L49) ---

  // Acepta la pantalla de «Notas medias» o el valor suelto que da Séneca.
  function valorDeNotasMedias(anterior) {
    if (anterior === undefined || anterior === null) return null;
    const texto = String(anterior);
    const valor = texto.includes("<") ? notaMediaDeSeneca(texto) : limpiar(texto);
    return valor === null || valor === "" ? null : valor;
  }

  function sinNota(repetidor) {
    return { valor: SIN_DATO, origen: "ninguna", repetidor: repetidor === true };
  }

  // Curso actual = la última entrada del detalle. Con un curso superado se
  // calcula su media con las reglas de L49 (ESO/Bachillerato/Primaria: solo el
  // año que promociona; FP: todos los años de ese curso); si no hay ninguno
  // —está en el primer curso de la enseñanza—, se usa la nota media de Séneca
  // de la enseñanza anterior (L25, L29, L37). Sin datos, «—» (RF-17).
  function resolverNotaMedia(datos) {
    const opciones = datos || {};
    const cursos = cursosDelDetalle(opciones.detalleActual === undefined ? "" : opciones.detalleActual);
    if (cursos.length === 0) return sinNota(false);

    const repetidor = esRepetidor(cursos);
    if (cursoSuperadoDe(cursos)) {
      const media = mediaDeCursoSuperado({ cursos, estudios: opciones.estudios });
      if (media === null) return sinNota(repetidor);
      return { valor: formatearNota(media), origen: "calculada", repetidor };
    }

    const deSeneca = valorDeNotasMedias(opciones.notasMediasAnterior);
    if (deSeneca === null) return sinNota(repetidor);
    return { valor: normalizarNotaSeneca(deSeneca), origen: "seneca", repetidor };
  }

  // La nota media de Séneca cuando no hay ninguna enseñanza actual de la que
  // calcularla (L51): la de la última enseñanza terminada (L25, L27, L37).
  function notaDeSeneca(anterior) {
    const deSeneca = valorDeNotasMedias(anterior);
    if (deSeneca === null) return sinNota(false);
    return { valor: normalizarNotaSeneca(deSeneca), origen: "seneca", repetidor: false };
  }

  const api = {
    ETIQUETAS_MEDICAS,
    SIN_DATO,
    datosDeFicha,
    filasDeExpedienteInforme,
    esRegimenEspecial,
    esFilaEnCurso,
    elegirEnsenanzas,
    ensenanzaSuperadaMasReciente,
    notaDeSeneca,
    cursosDelDetalle,
    cursosConCentro,
    clasificarEstado,
    esCursoSuperado,
    cursoSuperadoDe,
    esRepetidor,
    esFormacionProfesional,
    mediaDeCursoSuperado,
    esCicloOBachillerato,
    mediaDeCurso,
    notaMediaDeSeneca,
    resolverNotaMedia,
    formatearNota,
    normalizarNotaSeneca,
    notaNumerica,
    esSinReligion,
    primerAnno,
    annoDe,
  };
  if (enNode) module.exports = api;
  else raiz.SenecaInformeDatos = api;
})(globalThis);
