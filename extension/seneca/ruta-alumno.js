"use strict";

// Ruta por alumno del diagnóstico en vivo (T10 y L28 de
// odd/tasks/informe-inicial.md; S6, S7 y, de REQUISITOS.md, RF-15, RF-18,
// RF-19 y RP-07).
//
// Recorre para el PRIMER alumno del PRIMER grupo guardado los cuatro pasos de
// L23 —lista (`RegMisAlu`), ficha (`DatPersAlum`), expediente
// (`RegExpEleTipExp`) y notas medias (`RegNotaMediaExpAlu`)— con un GET por
// paso, en serie y con una pausa breve entre ellos, y solo dice si Séneca
// contesta por GET con la pantalla esperada. Al leer la ficha prueba además la
// foto UNA vez por el mismo camino de bytes que usa el informe y añade una
// sola línea con su estado HTTP, su tipo, su tamaño y el formato detectado
// (L47). El `src` de la foto es relativo al documento del marco de Séneca
// (`/seneca/jsp/…`), no a la dirección de la ficha (L52): por eso el paso que
// construye las direcciones devuelve también el documento del marco.
//
// Cómo se construyen las direcciones (L22, código de Séneca): la función
// `top.inferior.menu.llamada(nombre, parametros, false)` devuelve
// `../acciones/<codPaginas[nombre]>?<parametros>&rndval=<n>` y NO pide nada.
// Se inyecta una función autosuficiente en el mundo MAIN de cada marco, que
// solo llama a `llamada` dentro de try/catch y devuelve las cadenas: nunca
// llama a `cargarPagina` (que navega con POST), ni a `llamadaDesdeMenu`, ni
// envía un formulario. `world: "MAIN"` no pide permisos nuevos: basta
// `scripting` con el host de Séneca que ya declara el manifiesto.
//
// Privacidad (S6): el informe solo lleva estructura —estado HTTP, dirección
// final con los tokens tapados, qué campos y tablas aparecen y cuántos— y
// jamás un valor del alumnado: ni nombres, ni fechas, ni localidades, ni texto
// médico, ni notas, ni la foto (de ella, solo la forma de su `src`, con los
// dígitos y los tokens tapados, y —al pedirla— el estado, el tipo, el tamaño y
// el formato: nunca la imagen ni la dirección). Nada sale del navegador.
//
// Las salvaguardas de la petición son las de siempre (seneca/peticion.js): un
// único GET desde el marco de Séneca, origen comprobado antes de pedir y sobre
// la respuesta final, 20 s de espera, Windows-1252 y ningún método que no sea
// GET. La lista blanca son los cuatro nombres de pantalla de L23: cualquier
// dirección que no sea de Séneca se rechaza sin pedirla.
//
// Código puro salvo `ejecutarDiagnostico`, que usa `chrome.scripting` como
// `peticion.obtenerPantalla`: los tests lo ejecutan con chrome simulado.

(function (raiz) {
  const enNode = typeof module === "object" && module.exports && typeof require === "function";
  const analisis = enNode ? require("../diagnostico-analisis.js") : raiz.DiagnosticoAnalisis;
  const gruposAlumnos = enNode ? require("./grupos-alumnos.js") : raiz.SenecaGruposAlumnos;
  const peticion = enNode ? require("./peticion.js") : raiz.SenecaPeticion;
  const { textoVisible, partirAlumnadoDe, urlPermitida, enmascarar } = analisis;
  const { esPantallaDeAcceso } = gruposAlumnos;

  // Las cuatro pantallas de la ruta por alumno (L18, L23): la lista blanca.
  const PAGINAS = {
    lista: "RegMisAlu",
    ficha: "DatPersAlum",
    expediente: "RegExpEleTipExp",
    notas: "RegNotaMediaExpAlu",
  };
  const NOMBRES = [PAGINAS.lista, PAGINAS.ficha, PAGINAS.expediente, PAGINAS.notas];

  // El detalle del expediente (L23, L30): `RegDetExpEle` o, para un expediente
  // de pruebas de acceso, `RegDetExpElePruAcc` (cuando la fila trae
  // `PRUACC=1`). Lo usa el informe (T6) con la misma construcción de Séneca.
  const PAGINAS_DETALLE = { detalle: "RegDetExpEle", detallePruAcc: "RegDetExpElePruAcc" };

  // RF-19: en serie y con una pausa breve entre peticiones.
  const ESPERA_ENTRE_PASOS_MS = 400;

  // Campos de la ficha y la pestaña médica que se comprueban (L16, L21). La
  // foto va aparte porque de ella solo se mira la forma de su `src`.
  const CAMPOS_FICHA = [
    "NOMBRE_ALUM",
    "APELLIDO1_ALUM",
    "FECHA_NACIMIENTO",
    "EDAD",
    "L_EMANCIPADO",
    "MUNICIPIO_ALUM",
    "LOCALIDAD_ALUM",
    "L_RESPUESTA_1",
    "L_RESPUESTA_2",
    "L_RESPUESTA_3",
    "L_RESPUESTA_4",
    "T_RESPUESTA_1",
    "T_RESPUESTA_2",
    "T_RESPUESTA_3",
    "T_RESPUESTA_4",
    "HAY_FOTO",
  ];

  // Cabeceras de la tabla de «Notas medias» (L26), tal y como se muestran.
  const CABECERAS_NOTAS = ["Nota media", "Valor calculado (por el Sistema)", "Valor final (indicado por el usuario)"];
  // Con lo que empieza cada una, por si Séneca añade matices al final.
  const CLAVES_NOTAS = ["Nota media", "Valor calculado", "Valor final"];

  const SIN_GRUPOS = "No hay ningún grupo guardado. Pulsa «Cargar datos» y vuelve a intentarlo.";
  const SIN_GRUPO = "No encuentro el grupo guardado entre las ofertas de «X_OFERTAMATRIG».";
  const SIN_ENSENANZA_ANTERIOR = "El expediente no trae ningún curso anterior al actual.";
  const SIN_SESION =
    "La respuesta es la pantalla de acceso: tu sesión ha caducado. Vuelve a entrar en Séneca y repite la prueba.";
  const SIN_MENU =
    "No encuentro la función de Séneca que construye las direcciones (top.inferior.menu.llamada) en ningún marco " +
    "de la pestaña. Abre una pantalla de Séneca y repite la prueba.";
  const MARCO_AJENO =
    "Solo encuentro la función de Séneca en marcos que no son de Séneca; no se ha pedido nada.";
  const AVISO_BLOQUEO = "La dirección de este paso no es de Séneca; no se ha pedido nada.";
  const SIN_LEER = "No se han podido leer los datos guardados. Cierra y vuelve a abrir el panel.";
  const SIN_FOTO = "sin foto en la ficha.";
  const FOTO_AJENA = "la dirección de la foto no es de Séneca; no se ha pedido nada.";
  const FOTO_NO_IMAGEN = "no es imagen";

  // Nombre de cada paso en las líneas de error («✖ Paso 5 (RegExpEleTipExp): …»).
  const ETIQUETAS = {
    1: "direcciones",
    2: "RegMisAlu",
    3: "RegMisAlu del grupo",
    4: "DatPersAlum",
    5: "RegExpEleTipExp",
    6: "RegNotaMediaExpAlu",
  };

  // --- Ayudantes de marcado ---

  const ATRIBUTOS = "(?:[^>\"']|\"[^\"]*\"|'[^']*')*";
  const RE_INPUT = new RegExp("<input\\b(" + ATRIBUTOS + ")>", "gi");
  const RE_SELECT = new RegExp("<select\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/select>", "gi");
  const RE_OPTION = new RegExp("<option\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/option>", "gi");
  const RE_IMG = new RegExp("<img\\b(" + ATRIBUTOS + ")>", "gi");
  const RE_TABLA = new RegExp("<table\\b(" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/table>", "gi");
  const RE_TH = new RegExp("<th\\b(?:" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/th>", "gi");
  const RE_TD = new RegExp("<td\\b(?:" + ATRIBUTOS + ")>([\\s\\S]*?)<\\/td>", "gi");

  // Valor de un atributo dentro del marcado de una etiqueta, sin entidades.
  function atributo(atributos, nombre) {
    const encontrado = new RegExp("(?:^|\\s)" + nombre + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))", "i").exec(
      atributos
    );
    if (!encontrado) return "";
    const valor = encontrado[1] !== undefined ? encontrado[1] : encontrado[2] !== undefined ? encontrado[2] : encontrado[3];
    return valor === undefined ? "" : desescapar(valor);
  }

  // Las entidades del HTML: un `value` con «&amp;» es el «&» de una consulta y
  // un `src` con «&#38;» es ese mismo «&» (L47), no un texto que haya que
  // enviar tal cual. Se descodifica en UNA pasada, para no comerse dos veces
  // un «&amp;amp;».
  const ENTIDADES = { lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", amp: "&" };
  const RE_ENTIDAD = /&(lt|gt|quot|apos|nbsp|amp|#\d{1,7}|#x[0-9a-f]{1,6});/gi;

  function desescapar(texto) {
    return String(texto).replace(RE_ENTIDAD, (entidad, nombre) => {
      const clave = String(nombre).toLowerCase();
      if (!clave.startsWith("#")) return ENTIDADES[clave];
      const codigo = clave.startsWith("#x") ? parseInt(clave.slice(2), 16) : parseInt(clave.slice(1), 10);
      if (!Number.isFinite(codigo) || codigo < 0 || codigo > 0x10ffff) return entidad;
      return String.fromCodePoint(codigo);
    });
  }

  function tieneClase(clases, buscada) {
    return String(clases)
      .split(/\s+/)
      .includes(buscada);
  }

  // Todas las entradas (<input>) de la pantalla, con su nombre y su valor.
  function entradas(html) {
    return Array.from(String(html).matchAll(RE_INPUT), (m) => ({
      nombre: atributo(m[1], "name"),
      valor: atributo(m[1], "value"),
      tipo: atributo(m[1], "type"),
    }));
  }

  // Parámetros de navegación de las filas: `OpEmergente1`, `OpEmergente2`…
  // Se entregan en el orden del documento (el primero es la primera fila).
  function opEmergentes(html) {
    return entradas(html)
      .filter((entrada) => /^OpEmergente\d+$/.test(entrada.nombre))
      .map((entrada) => ({ nombre: entrada.nombre, valor: entrada.valor }));
  }

  function valorOculto(html, nombre) {
    const entrada = entradas(html).find((candidata) => candidata.nombre === nombre && candidata.valor !== "");
    return entrada ? entrada.valor : "";
  }

  function opcionesDeSelect(html, nombre) {
    for (const select of String(html).matchAll(RE_SELECT)) {
      if (atributo(select[1], "name") !== nombre) continue;
      const opciones = Array.from(select[2].matchAll(RE_OPTION), (m) => ({
        valor: atributo(m[1], "value"),
        texto: textoVisible(m[2]),
        seleccionada: /(?:^|\s)selected(?:[\s=>/]|$)/i.test(m[1]),
      }));
      return { opciones };
    }
    return { opciones: [], error: `No encuentro el desplegable «${nombre}».` };
  }

  // Cabeceras y filas de cada tabla de datos (`class="… TableData …"`).
  function tablasDeDatos(html) {
    const tablas = [];
    for (const tabla of String(html).matchAll(RE_TABLA)) {
      if (!tieneClase(atributo(tabla[1], "class"), "TableData")) continue;
      const cabeceras = Array.from(tabla[2].matchAll(RE_TH), (m) => textoVisible(m[1]));
      const filas = [];
      for (const trozo of tabla[2].split(/<tr\b/i)) {
        const celdas = Array.from(trozo.matchAll(RE_TD), (m) => textoVisible(m[1]));
        if (celdas.length > 0) filas.push(celdas);
      }
      tablas.push({ cabeceras, filas });
    }
    return tablas;
  }

  // Renglones de datos de la primera tabla de datos (`class="… TableData …"`)
  // que tenga alguno: cada `<tr>` con celdas `<td>`. La fila de cabecera de
  // Séneca es un `<tr>` más (también con `class="menuContextual"`) pero solo
  // trae `<th>`, así que no cuenta (L33, L34).
  function renglonesDeDatos(html) {
    for (const tabla of String(html).matchAll(RE_TABLA)) {
      if (!tieneClase(atributo(tabla[1], "class"), "TableData")) continue;
      const renglones = tabla[2]
        .split(/<tr\b/i)
        .slice(1)
        .map((trozo) => trozo.split(/<\/tr>/i)[0])
        .filter((trozo) => /<td\b/i.test(trozo)).length;
      if (renglones > 0) return renglones;
    }
    return 0;
  }

  // --- Paso 0: el grupo guardado del que se parte ---

  function primerGrupo(carga) {
    const guardado = carga && carga.elementos ? carga.elementos.grupos : null;
    const datos = guardado && guardado.datos ? guardado.datos : {};
    const grupos = Array.isArray(datos.grupos) ? datos.grupos : [];
    const primero = grupos[0];
    if (!primero || !primero.grupo || !primero.materia) return { error: SIN_GRUPOS };
    return {
      grupo: String(primero.grupo),
      materia: String(primero.materia),
      etiqueta: `${primero.grupo} - ${primero.materia}`,
    };
  }

  // --- Paso 1: direcciones que construye Séneca, sin pedir nada (L22) ---

  // Se inyecta en todos los marcos en el mundo MAIN. Séneca deja el menú en
  // `top.inferior.menu`; desde el marco que lo alcanza, `llamada` solo compone
  // la cadena de la dirección. Nada de `cargarPagina` (que navega con POST),
  // nada de `llamadaDesdeMenu`, nada de enviar formularios. Devuelve también
  // `href`: la dirección del documento del marco, que es la base con la que el
  // navegador resuelve los `src` relativos de la ficha como el de la foto
  // (L52), no la de la ficha (`/seneca/acciones/<token>`). Como toda función
  // inyectada, viaja sola: solo usa globales del navegador (L52).
  function construirConMenu(nombres) {
    const salida = {
      base: document.baseURI,
      href: location.href,
      origen: location.origin,
      menu: false,
      urls: {},
      error: "",
    };
    let menu = null;
    try {
      menu = top.inferior && top.inferior.menu ? top.inferior.menu : null;
    } catch (e) {
      // Marco de otro origen: no se puede mirar el marco superior.
      salida.error = "sin acceso al marco superior";
      return salida;
    }
    if (!menu || typeof menu.llamada !== "function") {
      salida.error = "sin menu.llamada";
      return salida;
    }
    salida.menu = true;
    const fallos = [];
    for (const nombre of nombres) {
      try {
        const direccion = menu.llamada(nombre, "", false);
        if (typeof direccion === "string" && direccion !== "") salida.urls[nombre] = direccion;
        else fallos.push(nombre);
      } catch (e) {
        fallos.push(nombre);
      }
    }
    if (fallos.length > 0) salida.error = `sin dirección para ${fallos.join(", ")}`;
    return salida;
  }

  // De los marcos inyectados, el que puede construir las direcciones: de
  // Séneca (S8.1) y con las pedidas; si ninguno las trae todas, el que tenga
  // las obligatorias —las del detalle pueden faltar (A3)— y, si tampoco, el
  // primero.
  function elegirMarcoDeMenu(resultados, nombres, obligatorias) {
    const pedidas = nombres || NOMBRES;
    const necesarias = obligatorias || pedidas;
    const conMenu = (resultados || []).filter((marco) => marco && marco.result && marco.result.menu);
    const propios = conMenu.filter((marco) => urlPermitida(marco.result.origen));
    const ajenos = conMenu.filter((marco) => !urlPermitida(marco.result.origen));
    const tiene = (marco) => (nombre) =>
      typeof marco.result.urls[nombre] === "string" && marco.result.urls[nombre] !== "";
    const completo =
      propios.find((marco) => pedidas.every(tiene(marco))) ||
      propios.find((marco) => necesarias.every(tiene(marco)));
    return { propios, ajenos, utilizable: completo || propios[0] || null };
  }

  // Una dirección de Séneca: relativa a la base del marco que la construyó y
  // solo si su origen es el de Séneca (RP-07).
  function urlDe(direccion, base) {
    if (!direccion) return { ok: false, motivo: "sin-direccion" };
    let url;
    try {
      url = new URL(direccion, base);
    } catch (e) {
      return { ok: false, motivo: "no-es-url" };
    }
    if (!urlPermitida(url.href)) return { ok: false, motivo: "fuera-de-seneca", url: url.href };
    return { ok: true, url: url.href };
  }

  // Las direcciones resueltas, por nombre de pantalla. `obligatorias` dice
  // cuáles tienen que estar para que la ruta valga (A3): las cuatro de siempre
  // sí; si falta una del detalle del expediente, la ruta sigue siendo válida y
  // el informe se queda solo sin lo que dependía de ella (RF-17). `base` es la
  // dirección del documento del marco: con ella se resuelven las direcciones
  // relativas de sus páginas, como el `src` de la foto (L52).
  function urlsResueltas(marco, nombres, obligatorias) {
    const pedidas = nombres || NOMBRES;
    const necesarias = obligatorias || pedidas;
    const base = marco.result.base;
    const urls = {};
    const bloqueadas = [];
    const faltan = [];
    for (const nombre of pedidas) {
      const resuelta = urlDe(marco.result.urls[nombre], base);
      if (resuelta.ok) urls[nombre] = resuelta.url;
      else if (resuelta.motivo === "fuera-de-seneca") bloqueadas.push({ nombre, url: resuelta.url || "" });
      else faltan.push(nombre);
    }
    const resuelta = (nombre) => typeof urls[nombre] === "string" && urls[nombre] !== "";
    return {
      frameId: marco.frameId,
      base: typeof marco.result.href === "string" ? marco.result.href : "",
      urls,
      bloqueadas,
      faltan,
      ok: necesarias.every(resuelta),
    };
  }

  // --- Pasos 2 y 3: la lista de alumnado (`RegMisAlu`) ---

  // La oferta del grupo guardado, casada por el TEXTO de la opción con el
  // mismo formato que «Alumnado de» (L17): «… / materia / grupo / N alumnos\as».
  function opcionDeGrupo(html, grupo) {
    const { opciones, error } = opcionesDeSelect(html, "X_OFERTAMATRIG");
    if (error) return { cuantas: 0, error };
    const indice = opciones.findIndex((opcion) => coincideGrupo(opcion.texto, grupo));
    if (indice === -1) return { cuantas: opciones.length, error: SIN_GRUPO };
    if (opciones[indice].valor === "") return { cuantas: opciones.length, error: SIN_GRUPO };
    return { cuantas: opciones.length, indice: indice + 1, valor: opciones[indice].valor };
  }

  function coincideGrupo(texto, grupo) {
    const partes = partirAlumnadoDe(texto);
    if (partes.error) return false;
    return partes.grupo === grupo.grupo && partes.materia === grupo.materia;
  }

  // El curso que la pantalla ya trae marcado (el «C_ANNO» de los parámetros).
  function cAnnoSeleccionado(html) {
    const { opciones, error } = opcionesDeSelect(html, "C_ANNO");
    if (error) return { error };
    const elegida = opciones.find((opcion) => opcion.seleccionada) || opciones[0];
    if (!elegida || elegida.valor === "") return { error: "El desplegable «C_ANNO» no trae ningún curso con valor." };
    return { valor: elegida.valor };
  }

  function parametrosDeLista(datos) {
    return `X_OFERTAMATRIG=${datos.valor}&C_ANNO=${datos.cAnno}`;
  }

  // Cuántas filas de alumnado (de datos) y cuántos parámetros de fila trae la
  // pantalla. La fila de cabecera de Séneca también lleva
  // `class="menuContextual"`, pero solo trae `<th>`: no es una fila de datos
  // (L33, L34).
  function filasDeLista(html) {
    return { filas: renglonesDeDatos(html), emergentes: opEmergentes(html) };
  }

  // --- Paso 4: la ficha (`DatPersAlum`) ---

  function parametrosDeFicha(datos) {
    // Como hace Séneca (L23): el VALOR de `OpEmergenteN` ya es una lista de
    // parámetros y se añade tal cual, sin el nombre del campo delante.
    const emergente = datos.emergente ? `&${datos.emergente.valor}` : "";
    return (
      `ALU_UNI=${datos.aluUni}` +
      `&NOMBRE_PARAMS_ADICIONALES_=ALU_UNI` +
      `&C_ANNO=${datos.cAnno}` +
      `&NOMBRE_PARAMS_ADICIONALES_=C_ANNO` +
      emergente
    );
  }

  // L18: la ficha se pide con ALU_UNI=S si el valor de la oferta lleva «-».
  function aluUniDe(valor) {
    return String(valor || "").includes("-") ? "S" : "N";
  }

  function tieneCampo(html, nombre) {
    const patron = `\\b(?:name|id)\\s*=\\s*(?:"${nombre}"|'${nombre}'|${nombre}(?=[\\s>/]))`;
    return new RegExp(patron, "i").test(html);
  }

  // Solo booleanos: qué campos aparecen, nunca su valor.
  function presenciaFicha(html) {
    const texto = String(html);
    const campos = CAMPOS_FICHA.map((nombre) => ({ nombre, presente: tieneCampo(texto, nombre) }));
    return {
      login: esPantallaDeAcceso(texto),
      campos,
      presentes: campos.filter((campo) => campo.presente).length,
      foto: fotoDeFicha(texto),
    };
  }

  // La foto la escribe el servidor en `img#B_FOTO` (L21); no se pide nunca.
  function fotoDeFicha(html) {
    for (const imagen of String(html).matchAll(RE_IMG)) {
      if (atributo(imagen[1], "id") !== "B_FOTO") continue;
      return { presente: true, forma: formaDeSrc(atributo(imagen[1], "src")) };
    }
    return { presente: false, forma: "" };
  }

  // La dirección de la foto, ya sin entidades HTML y utilizable tal cual (L47):
  // solo se usa para pedirla; nunca se muestra ni se registra (S6).
  function srcDeFoto(html) {
    for (const imagen of String(html).matchAll(RE_IMG)) {
      if (atributo(imagen[1], "id") !== "B_FOTO") continue;
      return desescapar(atributo(imagen[1], "src")).trim();
    }
    return "";
  }

  // Forma de una dirección de imagen: esquema y ruta, con los tokens y los
  // números tapados. Nunca la dirección completa (podría identificar al
  // alumnado) y nunca se descarga.
  const PALABRAS_DE_RUTA = new Set([
    "seneca", "jsp", "nav", "acciones", "imagenes", "img", "fotos", "foto",
    "jpg", "jpeg", "png", "gif", "webp",
  ]);

  function formaDeSrc(src) {
    const crudo = String(src || "").trim();
    if (crudo === "") return "sin dirección";
    const absoluta = /^[a-z][a-z0-9+.-]*:/i.test(crudo);
    let ruta = crudo.split(/[?#]/)[0];
    try {
      ruta = new URL(crudo, "https://seneca.juntadeandalucia.es/").pathname;
    } catch (e) {
      // Se queda la parte de antes de «?» y «#».
    }
    // Lista blanca: solo sobreviven palabras de estructura; cualquier otro
    // trozo (un nombre, un identificador) se tapa sea cual sea su longitud.
    const forma = ruta.replace(/[A-Za-z0-9_~-]+/g, (trozo) =>
      PALABRAS_DE_RUTA.has(trozo.toLowerCase()) ? trozo : /^\d+$/.test(trozo) ? "<n>" : "<texto>"
    );
    return `${absoluta ? "absoluta" : "relativa"} ${forma}`;
  }

  // --- Paso 5: el expediente (`RegExpEleTipExp`) ---

  // Una fila de datos por enseñanza. Como explica L34, los `OpEmergenteN`
  // están FUERA de la tabla y van numerados por orden de fila: la fila k se
  // empareja con `OpEmergente{k}` y su `C_ANNO` se lee del valor de ese campo,
  // que es la lista de parámetros de la fila.
  function filasDeExpediente(html) {
    const emergentes = opEmergentes(html);
    const renglones = renglonesDeDatos(html);
    const filas = [];
    for (let indice = 0; indice < renglones; indice += 1) {
      const posicion = indice + 1;
      const emergente = emergentes.find((candidata) => candidata.nombre === `OpEmergente${posicion}`);
      if (!emergente) continue;
      const cAnno = cAnnoDeValor(emergente.valor);
      if (cAnno === "") continue;
      filas.push({ cAnno, emergente, posicion });
    }
    return { filas, renglones, emergentes: emergentes.length };
  }

  function cAnnoDeValor(valor) {
    const crudo = String(valor || "");
    let texto = crudo;
    try {
      texto = decodeURIComponent(crudo);
    } catch (e) {
      texto = crudo;
    }
    const encontrado = /(?:^|[&;?])C_ANNO=(\d{4})/.exec(texto);
    return encontrado ? encontrado[1] : "";
  }

  // La enseñanza anterior que interesa es la más reciente por debajo del curso
  // actual (ni la actual ni las más antiguas). Con empate —dos matrículas del
  // mismo año, L30— cuenta la última, y sin ninguna fila anterior se informa en
  // vez de caer a la primera.
  function elegirEnsenanzaAnterior(filas, cAnno) {
    const actual = Number(cAnno);
    const anteriores = (filas || []).filter((fila) => Number(fila.cAnno) < actual);
    if (anteriores.length === 0) return { error: SIN_ENSENANZA_ANTERIOR };
    let elegida = anteriores[0];
    for (const fila of anteriores) {
      if (Number(fila.cAnno) >= Number(elegida.cAnno)) elegida = fila;
    }
    const indice = (filas || []).indexOf(elegida);
    const posicion = typeof elegida.posicion === "number" ? elegida.posicion : indice + 1;
    return { fila: elegida, posicion };
  }

  function parametrosDeNotas(datos) {
    return `X_ALUMNO=${datos.alumno}&${datos.emergente.valor}`;
  }

  // --- Paso 6: las notas medias (`RegNotaMediaExpAlu`) ---

  // La tabla de L26: «Nota media» | «Valor calculado (por el Sistema)» |
  // «Valor final (indicado por el usuario)».
  function notasMedias(html) {
    let primero = null;
    for (const tabla of tablasDeDatos(html)) {
      const faltan = CLAVES_NOTAS.filter(
        (clave) => !tabla.cabeceras.some((cabecera) => cabecera.toLowerCase().startsWith(clave.toLowerCase()))
      );
      const resultado = { encontrada: faltan.length === 0, cabeceras: tabla.cabeceras.length, filas: tabla.filas.length, faltan };
      if (resultado.encontrada) return resultado;
      if (!primero) primero = resultado;
    }
    if (primero) return primero;
    return { encontrada: false, cabeceras: 0, filas: 0, faltan: CLAVES_NOTAS.slice() };
  }

  // --- Direcciones de cada petición ---

  function conParametros(url, parametros) {
    if (!parametros) return url;
    return url + (url.includes("?") ? "&" : "?") + parametros;
  }

  // --- Líneas del informe (solo estructura) ---

  function lineasDeDirecciones(resuelto) {
    const lineas = [`1. Direcciones de Séneca resueltas (marco ${resuelto.frameId}):`];
    for (const nombre of NOMBRES) {
      const bloqueada = resuelto.bloqueadas.some((candidata) => candidata.nombre === nombre);
      const url = resuelto.urls[nombre];
      const detalle = bloqueada ? "✖ no es de Séneca" : url ? enmascarar(url) : "sin dirección";
      lineas.push(`   ${nombre} → ${detalle}`);
    }
    return lineas;
  }

  function lineaDeFicha(resultado, presencia) {
    const foto = presencia.foto.presente ? `foto ${presencia.foto.forma}` : "foto ✖";
    return (
      `4. DatPersAlum (ficha): HTTP ${resultado.estado} · ${presencia.presentes} de ${CAMPOS_FICHA.length} campos` +
      ` · ${foto}`
    );
  }

  function lineaDeCampos(presencia) {
    return `   ${presencia.campos.map((campo) => `${campo.nombre} ${campo.presente ? "✔" : "✖"}`).join(" · ")}`;
  }

  function lineasDeNotasMedias(resultado, tabla, elegida, cursos) {
    const lineas = [
      `6. RegNotaMediaExpAlu (notas medias): HTTP ${resultado.estado}` +
        ` · ${tabla.encontrada ? "tabla encontrada" : "tabla ✖"}` +
        ` · ${tabla.filas} ${tabla.filas === 1 ? "fila" : "filas"}`,
      `   Expediente: ${cursos} ${cursos === 1 ? "curso" : "cursos"}; uso la fila ${elegida.posicion},` +
        " la más reciente anterior al curso actual.",
    ];
    if (!tabla.encontrada) {
      lineas.push(`   ⚠ La tabla no trae: ${tabla.faltan.join(", ")}.`);
    }
    return lineas;
  }

  function textoDeFallo(numero, motivo) {
    return `✖ Paso ${numero} (${ETIQUETAS[numero]}): ${motivo}`;
  }

  // La línea de la foto (L47): estado, tipo, tamaño y formato detectado, o el
  // motivo por el que no se ha podido leer. Nunca la imagen ni su dirección
  // (S6): no hay ningún dato del alumnado en esta línea.
  function lineaDeLaFoto(respuesta) {
    if (!respuesta || !respuesta.ok) {
      const motivo = respuesta && respuesta.error ? respuesta.error : peticion.ERROR_INESPERADO;
      return `   foto: ✖ ${enmascarar(motivo)}`;
    }
    const bytes = respuesta.bytes instanceof Uint8Array ? respuesta.bytes : new Uint8Array(0);
    const tipo = String(respuesta.tipo || "").trim() || "sin tipo";
    const formato = peticion.tipoDeImagen(bytes) || FOTO_NO_IMAGEN;
    return `   foto: HTTP ${respuesta.estado} · ${tipo} · ${bytes.length} bytes · ${formato}`;
  }

  // Las direcciones de las páginas de Séneca cuelgan de `/seneca/jsp/`: es lo
  // que el navegador toma como base para un `src` relativo cuando no se sabe
  // en qué documento se estaba mostrando la ficha (L52).
  const BASE_PAGINAS = "https://seneca.juntadeandalucia.es/seneca/jsp/";

  // Base contra la que se resuelve el `src` relativo de la foto (L52): el
  // documento del marco de Séneca; sin él, las páginas de Séneca.
  function baseDeFoto(base) {
    const texto = String(base === undefined || base === null ? "" : base).trim();
    return texto === "" ? BASE_PAGINAS : texto;
  }

  // La dirección de la foto, resuelta como la resolvería el navegador: el `src`
  // de la ficha es relativo al documento donde se muestra la página, no a la
  // dirección con la que se pide la ficha (L52). Sus entidades HTML se
  // descodifican antes (L47) y solo vale si es de Séneca (RP-07).
  function urlDeFoto(src, base) {
    const crudo = desescapar(String(src === undefined || src === null ? "" : src)).trim();
    if (crudo === "") return { ok: false, motivo: "sin-foto" };
    return urlDe(crudo, baseDeFoto(base));
  }

  // Un único GET a la foto de la ficha, por el mismo camino de bytes que usa el
  // informe (L47): la dirección se resuelve contra el documento del marco
  // (L52), tiene que ser de Séneca y no se sigue ningún salto a ciegas (RP-07,
  // R3-003).
  async function probarFoto(tabId, frameId, base, html) {
    const src = srcDeFoto(html);
    if (src === "") return `   foto: ${SIN_FOTO}`;
    const resuelta = urlDe(src, baseDeFoto(base));
    if (!resuelta.ok) return `   foto: ✖ ${FOTO_AJENA}`;
    let respuesta = null;
    try {
      respuesta = await peticion.pedirBytes(tabId, frameId, resuelta.url);
    } catch (e) {
      return `   foto: ✖ ${peticion.ERROR_INESPERADO}`;
    }
    return lineaDeLaFoto(respuesta);
  }

  // --- Orquestación (necesita chrome.scripting) ---

  // Devuelve { ok, lineas, error }. `alPaso(linea)` recibe cada línea según se
  // produce, para que el panel la vaya pintando.
  async function ejecutarDiagnostico(opciones) {
    const tabId = opciones.tabId;
    const leerCarga = opciones.leerCarga;
    const esperar = opciones.esperar || ((ms) => new Promise((listo) => setTimeout(listo, ms)));
    const alPaso = opciones.alPaso || function () {};
    const lineas = [];
    const decir = (linea) => {
      lineas.push(linea);
      alPaso(linea);
    };
    const parar = (motivo) => ({ ok: false, lineas, error: motivo });

    // Un fallo de un paso concreto: se anota en una línea ✖ y se termina.
    const fallo = (numero, motivo) => {
      const linea = textoDeFallo(numero, motivo);
      decir(linea);
      return { linea };
    };
    const abortar = (numero, motivo) => {
      fallo(numero, motivo);
      throw { diagnostico: true, resultado: { ok: false, lineas, error: motivo } };
    };

    let grupo = null;
    try {
      grupo = primerGrupo(await leerCarga());
    } catch (e) {
      decir(`✖ ${SIN_LEER}`);
      return parar(SIN_LEER);
    }
    if (grupo.error) {
      decir(`✖ ${grupo.error}`);
      return parar(grupo.error);
    }
    decir(`Grupo de prueba: ${grupo.etiqueta} (el primero de tus grupos guardados).`);

    // Paso 1: las cuatro direcciones, construidas por Séneca sin pedir nada.
    const marcos = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      world: "MAIN",
      func: construirConMenu,
      args: [NOMBRES],
    });
    const eleccion = elegirMarcoDeMenu(marcos);
    if (!eleccion.utilizable) {
      const motivo = eleccion.propios.length === 0 && eleccion.ajenos.length > 0 ? MARCO_AJENO : SIN_MENU;
      decir(textoDeFallo(1, motivo));
      return parar(motivo);
    }
    const resuelto = urlsResueltas(eleccion.utilizable);
    for (const linea of lineasDeDirecciones(resuelto)) decir(linea);
    if (!resuelto.ok) {
      const motivo =
        resuelto.bloqueadas.length > 0
          ? "alguna de las direcciones que da Séneca no es de Séneca; no se ha pedido nada."
          : `Séneca no supo construir estas direcciones: ${resuelto.faltan.join(", ")}.`;
      fallo(1, motivo);
      return { ok: false, lineas, error: motivo };
    }

    // Un GET por paso, en serie y con una pausa breve entre peticiones
    // (RF-19). Todo pasa por el mismo camino de petición (seneca/peticion.js).
    let vistas = null;
    const pedir = async (numero, url) => {
      if (vistas !== null) await esperar(ESPERA_ENTRE_PASOS_MS);
      let respuesta = null;
      try {
        respuesta = await peticion.pedirDireccion(tabId, resuelto.frameId, url);
      } catch (e) {
        abortar(numero, peticion.ERROR_INESPERADO);
      }
      if (!respuesta) abortar(numero, peticion.ERROR_INESPERADO);
      if (respuesta.vista && vistas === null) vistas = { antes: respuesta.vista.antes, despues: respuesta.vista.despues };
      else if (respuesta.vista && vistas) vistas.despues = respuesta.vista.despues;
      if (!respuesta.ok) abortar(numero, enmascarar(respuesta.error));
      if (esPantallaDeAcceso(respuesta.html)) abortar(numero, SIN_SESION);
      return respuesta;
    };

    try {
      // Paso 2: la lista, sin parámetros, para leer el desplegable del grupo.
      const lista = await pedir(2, resuelto.urls[PAGINAS.lista]);
      const opcion = opcionDeGrupo(lista.html, grupo);
      if (opcion.error) abortar(2, opcion.error);
      decir(`2. RegMisAlu (lista): HTTP ${lista.estado} · ${opcion.cuantas} ofertas · grupo encontrado en la opción ${opcion.indice}`);

      const curso = cAnnoSeleccionado(lista.html);
      if (curso.error) abortar(2, curso.error);

      // Paso 3: la lista del grupo, que trae los parámetros de cada alumno.
      const urlGrupo = conParametros(
        resuelto.urls[PAGINAS.lista],
        parametrosDeLista({ valor: opcion.valor, cAnno: curso.valor })
      );
      const delGrupo = await pedir(3, urlGrupo);
      const filas = filasDeLista(delGrupo.html);
      if (filas.filas === 0) abortar(3, "no aparece ninguna fila de alumnado en la respuesta.");
      if (filas.emergentes.length === 0) abortar(3, "la primera fila no trae parámetros OpEmergente.");
      decir(
        `3. RegMisAlu (grupo): HTTP ${delGrupo.estado} · ${filas.filas} filas` +
          ` · ${filas.emergentes.length} parámetros OpEmergente`
      );
      const primero = filas.emergentes[0];

      // Paso 4: la ficha del primer alumno.
      const urlFicha = conParametros(
        resuelto.urls[PAGINAS.ficha],
        parametrosDeFicha({ aluUni: aluUniDe(opcion.valor), cAnno: curso.valor, emergente: primero })
      );
      const ficha = await pedir(4, urlFicha);
      const presencia = presenciaFicha(ficha.html);
      decir(lineaDeFicha(ficha, presencia));
      decir(lineaDeCampos(presencia));

      // Paso 4b: la foto, una vez y por el mismo camino de bytes que el informe
      // (L47). Solo se informa de su estado, tipo, tamaño y formato.
      await esperar(ESPERA_ENTRE_PASOS_MS);
      decir(await probarFoto(tabId, resuelto.frameId, resuelto.base, ficha.html));

      // Paso 5: el expediente, con el mismo OpEmergente del alumno.
      const urlExpediente = conParametros(
        resuelto.urls[PAGINAS.expediente],
        primero.valor
      );
      const expediente = await pedir(5, urlExpediente);
      const cursos = filasDeExpediente(expediente.html);
      if (cursos.filas.length === 0) {
        abortar(5, "no aparece ninguna fila de expediente con su OpEmergente y su C_ANNO.");
      }
      decir(
        `5. RegExpEleTipExp (expediente): HTTP ${expediente.estado} · ${cursos.renglones} filas` +
          ` · ${cursos.filas.length} cursos en C_ANNO`
      );

      // Paso 6: las notas medias de la enseñanza anterior más reciente.
      const elegida = elegirEnsenanzaAnterior(cursos.filas, curso.valor);
      if (elegida.error) abortar(6, elegida.error);
      const alumno = valorOculto(expediente.html, "X_ALUMNO");
      if (alumno === "") abortar(6, "el expediente no trae el alumno oculto («X_ALUMNO»).");
      const urlNotas = conParametros(
        resuelto.urls[PAGINAS.notas],
        parametrosDeNotas({ alumno, emergente: elegida.fila.emergente })
      );
      const notas = await pedir(6, urlNotas);
      const tabla = notasMedias(notas.html);
      for (const linea of lineasDeNotasMedias(notas, tabla, elegida, cursos.filas.length)) decir(linea);
    } catch (e) {
      if (e && e.diagnostico) return e.resultado;
      decir(`✖ Error del diagnóstico: ${enmascarar((e && e.message) || e)}`);
      return parar((e && e.message) || String(e));
    }

    // Paso 7: la petición no puede mover la pantalla del docente (RF-15) y se
    // recuerda la comprobación manual.
    const intacta = vistas ? peticion.vistaIntacta(vistas) : null;
    decir(
      intacta === false
        ? "7. ✖ Tu pantalla ha cambiado durante la prueba."
        : "7. ✔ Tu pantalla no ha cambiado durante la prueba."
    );
    decir(
      "   Comprobación manual: en Séneca pulsa «Volver» o abre otra opción del menú " +
        "y confirma que todo sigue como esperabas."
    );

    return { ok: true, lineas, error: null };
  }

  const api = {
    PAGINAS,
    PAGINAS_DETALLE,
    NOMBRES,
    CAMPOS_FICHA,
    CABECERAS_NOTAS,
    ESPERA_ENTRE_PASOS_MS,
    SIN_GRUPOS,
    SIN_GRUPO,
    SIN_ENSENANZA_ANTERIOR,
    SIN_SESION,
    SIN_MENU,
    MARCO_AJENO,
    construirConMenu,
    atributo,
    desescapar,
    opEmergentes,
    tablasDeDatos,
    cAnnoDeValor,
    elegirMarcoDeMenu,
    urlDe,
    urlDeFoto,
    baseDeFoto,
    BASE_PAGINAS,
    urlsResueltas,
    primerGrupo,
    opcionDeGrupo,
    cAnnoSeleccionado,
    parametrosDeLista,
    filasDeLista,
    parametrosDeFicha,
    aluUniDe,
    presenciaFicha,
    formaDeSrc,
    srcDeFoto,
    lineaDeLaFoto,
    probarFoto,
    filasDeExpediente,
    elegirEnsenanzaAnterior,
    valorOculto,
    parametrosDeNotas,
    notasMedias,
    conParametros,
    lineaDeFicha,
    lineaDeCampos,
    lineasDeDirecciones,
    lineasDeNotasMedias,
    textoDeFallo,
    ejecutarDiagnostico,
  };
  if (enNode) module.exports = api;
  else raiz.SenecaRutaAlumno = api;
})(globalThis);
