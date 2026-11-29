// Imagen sintética para los tests: un PNG de 1 × 1 píxel generado aquí (no es
// ninguna foto: son 67 bytes construidos con su CRC correcto). Typst comprueba
// el CRC al leer un PNG, así que no vale un base64 inventado.

import zlib from "node:zlib";

const TABLA = (() => {
  const tabla = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c;
  }
  return tabla;
})();

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) crc = TABLA[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

function trozo(tipo, datos) {
  const longitud = Buffer.alloc(4);
  longitud.writeUInt32BE(datos.length, 0);
  const cuerpo = Buffer.concat([Buffer.from(tipo, "latin1"), Buffer.from(datos)]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo), 0);
  return Buffer.concat([longitud, cuerpo, crc]);
}

// PNG RGB de 1 × 1 píxel, color sólido (200, 30, 30).
export function pngDeUnPixel() {
  const firma = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const cabecera = trozo("IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  const pixeles = trozo("IDAT", zlib.deflateSync(Buffer.from([0, 200, 30, 30])));
  const fin = trozo("IEND", []);
  return new Uint8Array(Buffer.concat([firma, cabecera, pixeles, fin]));
}
