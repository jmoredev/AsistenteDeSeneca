// Utilidad de test: saca el TEXTO de un PDF generado por Typst.
//
// Por qué existe: el PDF es lo que recibe el docente, así que comprobar su
// texto es la prueba de que la plantilla imprime los datos (nessuna captura de
// pantalla ni estructura intermedia). Typst escribe el texto en flujos
// comprimidos (FlateDecode) y como identificadores de glifo (fuentes
// `Identity-H` de 2 bytes), de modo que un `grep` sobre los bytes no sirve. Lo
// que hace esta utilidad es lo mínimo para leerlo de verdad:
//
//   1. parte el PDF en objetos (`N 0 obj … endobj`) respetando `/Length`;
//   2. descomprime los flujos (`zlib.inflateSync`);
//   3. de cada página toma su `/Resources /Font` y el `/ToUnicode` de cada
//      fuente (`beginbfchar`/`beginbfrange`), que es la tabla glifo → carácter
//      que el propio Typst escribe para que el PDF se pueda copiar y buscar;
//   4. recorre los bloques `BT … ET` del contenido siguiendo `/fN … Tf` y
//      convierte cada cadena de `Tj`/`TJ` a caracteres.
//
// No es un lector de PDF completo: solo entiende lo que genera Typst (que es
// justo lo que hay que comprobar). Cualquier cosa que no entienda se descarta
// sin romper el test.

import zlib from "node:zlib";

const FIN_OBJETO = /(^|[\r\n\s])(\d+)\s+0\s+obj\b/g;

// Objetos del PDF: número -> { dict, datos } (datos = flujo ya descomprimido).
function objetosDelPdf(pdf) {
  const crudo = Buffer.from(pdf).toString("latin1");
  const posiciones = [];
  let encontrado;
  FIN_OBJETO.lastIndex = 0;
  while ((encontrado = FIN_OBJETO.exec(crudo)) !== null) {
    posiciones.push({ numero: Number(encontrado[2]), inicio: FIN_OBJETO.lastIndex });
  }

  const objetos = new Map();
  posiciones.forEach((posicion, indice) => {
    const fin = indice + 1 < posiciones.length ? posiciones[indice + 1].inicio : crudo.length;
    const cuerpo = crudo.slice(posicion.inicio, fin);
    const enStream = cuerpo.indexOf("stream");
    const dict = enStream === -1 ? cuerpo : cuerpo.slice(0, enStream);
    let datos = null;
    if (enStream !== -1) {
      let desde = posicion.inicio + enStream + "stream".length;
      if (crudo[desde] === "\r") desde += 1;
      if (crudo[desde] === "\n") desde += 1;
      const largo = /\/Length\s+(\d+)/.exec(dict);
      const bytes = Buffer.from(pdf).subarray(desde, desde + Number(largo ? largo[1] : 0));
      datos = /\/FlateDecode/.test(dict) ? zlib.inflateSync(bytes) : bytes;
    }
    objetos.set(posicion.numero, { numero: posicion.numero, dict, datos });
  });
  return objetos;
}

// Tabla glifo -> carácter del `/ToUnicode` de una fuente.
function mapaToUnicode(texto) {
  const mapa = new Map();
  for (const bloque of texto.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const par of bloque[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const destino = (par[2].match(/.{4}/g) || []).map((hex) => parseInt(hex, 16));
      mapa.set(parseInt(par[1], 16), String.fromCharCode.apply(null, destino));
    }
  }
  for (const bloque of texto.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const rango of bloque[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const desde = parseInt(rango[1], 16);
      const hasta = parseInt(rango[2], 16);
      const base = parseInt(rango[3], 16);
      for (let glifo = desde; glifo <= hasta; glifo += 1) {
        mapa.set(glifo, String.fromCharCode(base + (glifo - desde)));
      }
    }
  }
  return mapa;
}

// Fuentes de una página: nombre usado en el contenido (`/f0`) -> tabla de mapa.
function fuentesDePagina(dictPagina, objetos) {
  const fuentes = new Map();
  const bloque = /\/Font\s*<<([\s\S]*?)>>/.exec(dictPagina);
  if (!bloque) return fuentes;
  for (const referencia of bloque[1].matchAll(/\/([^\s/<>]+)\s+(\d+)\s+0\s+R/g)) {
    const fuente = objetos.get(Number(referencia[2]));
    if (!fuente) continue;
    const toUnicode = /\/ToUnicode\s+(\d+)\s+0\s+R/.exec(fuente.dict);
    if (!toUnicode) continue;
    const tabla = objetos.get(Number(toUnicode[1]));
    if (!tabla || !tabla.datos) continue;
    fuentes.set(referencia[1], mapaToUnicode(tabla.datos.toString("latin1")));
  }
  return fuentes;
}

// Bytes de una cadena literal del PDF (`(… )`), con sus escapes.
function bytesDeCadena(texto) {
  const bytes = [];
  const simples = { n: 10, r: 13, t: 9, b: 8, f: 12, "(": 40, ")": 41, "\\": 92 };
  for (let i = 0; i < texto.length; i += 1) {
    const caracter = texto[i];
    if (caracter !== "\\") {
      bytes.push(texto.charCodeAt(i) & 0xff);
      continue;
    }
    const siguiente = texto[i + 1];
    if (siguiente === undefined) break;
    if (Object.prototype.hasOwnProperty.call(simples, siguiente)) {
      bytes.push(simples[siguiente]);
      i += 1;
      continue;
    }
    if (/[0-7]/.test(siguiente)) {
      let octal = "";
      let k = i + 1;
      while (k < texto.length && octal.length < 3 && /[0-7]/.test(texto[k])) {
        octal += texto[k];
        k += 1;
      }
      bytes.push(parseInt(octal, 8));
      i = k - 1;
      continue;
    }
    if (siguiente === "\r" || siguiente === "\n") {
      i += siguiente === "\r" && texto[i + 2] === "\n" ? 2 : 1;
      continue;
    }
    bytes.push(texto.charCodeAt(i + 1) & 0xff);
    i += 1;
  }
  return bytes;
}

// Un flujo de contenido -> texto. Cada bloque `BT … ET` es una línea.
function textoDelContenido(contenido, fuentes) {
  let texto = "";
  const operadores = /\/([^\s/<>]+)\s+[\d.]+\s+Tf|\[((?:[^[\]\\]|\\.)*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*Tj/g;
  for (const bloque of contenido.matchAll(/BT([\s\S]*?)ET/g)) {
    let mapa = null;
    for (const token of bloque[1].matchAll(operadores)) {
      if (token[1] !== undefined) {
        mapa = fuentes.get(token[1]) || null;
        continue;
      }
      const cadenas =
        token[2] !== undefined
          ? Array.from(token[2].matchAll(/\(((?:[^()\\]|\\.)*)\)/g), (cada) => cada[1])
          : [token[3]];
      for (const cadena of cadenas) {
        const bytes = bytesDeCadena(cadena);
        for (let i = 0; i + 1 < bytes.length; i += 2) {
          const glifo = (bytes[i] << 8) | bytes[i + 1];
          texto += mapa && mapa.has(glifo) ? mapa.get(glifo) : "";
        }
      }
    }
    texto += "\n";
  }
  return texto;
}

// Texto de cada página del PDF, en el orden en que aparecen los objetos.
export function textoDelPdf(pdf) {
  const objetos = objetosDelPdf(pdf);
  const paginas = [];
  for (const objeto of objetos.values()) {
    if (!/\/Type\s*\/Page\b/.test(objeto.dict)) continue;
    const fuentes = fuentesDePagina(objeto.dict, objetos);
    const referencias = /\/Contents\s+(\d+)\s+0\s+R|\/Contents\s*\[([\s\S]*?)\]/.exec(objeto.dict);
    if (!referencias) continue;
    const numeros = referencias[1]
      ? [Number(referencias[1])]
      : Array.from(referencias[2].matchAll(/(\d+)\s+0\s+R/g), (cada) => Number(cada[1]));
    let contenido = "";
    for (const numero of numeros) {
      const flujo = objetos.get(numero);
      if (flujo && flujo.datos) contenido += flujo.datos.toString("latin1");
    }
    paginas.push(textoDelContenido(contenido, fuentes));
  }
  return paginas;
}

// Todo el texto del PDF con los espacios normalizados: sirve para buscar
// frases que el maquetado haya podido partir en varias líneas.
export function textoPlanoDelPdf(pdf) {
  return textoDelPdf(pdf)
    .join("\n")
    .replace(/\s+/g, " ")
    .trim();
}
