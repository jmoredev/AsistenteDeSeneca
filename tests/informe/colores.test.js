"use strict";

// Regla: los colores del panel, de la pestaña del informe y del PDF son los
// tokens de design/system.md, con la paleta corporativa de Séneca —tonos de
// azul— (L52 y L54 de odd/tasks/informe-inicial.md), y el contraste que el
// sistema declara es el medido con la fórmula WCAG 2.1, no el supuesto
// (design/system.md §2). Comprobación estática: aquí no se abre ningún
// navegador.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const RAIZ = path.join(__dirname, "..", "..");
const leer = (...partes) => fs.readFileSync(path.join(RAIZ, ...partes), "utf8");

const SISTEMA = leer("design", "system.md");
const SISTEMA_HTML = leer("design", "system.html");
const POPUP = leer("extension", "popup.css");
const INFORME = leer("extension", "informe.css");
const PLANTILLA = leer("extension", "informe", "plantillas", "informe-inicial.typ");

const BLANCO = "#ffffff";

// La paleta de Séneca (L54, código público sin datos). Azules corporativos y,
// aparte, el error de Séneca y los grises de texto que el sistema ya tenía.
const PALETA = new Map([
  ["primario", "#4881a6"],
  ["primario oscuro", "#2e556d"],
  ["primario claro", "#5b9bd5"],
  ["selección", "#e8f0fe"],
  ["fondo suave", "#f5f9fd"],
  ["borde suave", "#c5d2dc"],
  ["enlace", "#1b7da2"],
  ["gris azulado", "#58778a"],
  ["error de Séneca", "#d63845"],
]);

const PALETA_VALORES = new Set(PALETA.values());

// --- Contraste WCAG 2.1 ---

function canal(valor) {
  const proporcion = valor / 255;
  return proporcion <= 0.03928 ? proporcion / 12.92 : ((proporcion + 0.055) / 1.055) ** 2.4;
}

function luminancia(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}

function contraste(a, b) {
  const uno = luminancia(a);
  const otro = luminancia(b);
  const [alto, bajo] = uno > otro ? [uno, otro] : [otro, uno];
  return (alto + 0.05) / (bajo + 0.05);
}

// --- La tabla de color de design/system.md, fila a fila ---

function tablaDeColor() {
  const desde = SISTEMA.indexOf("## 2. ");
  const hasta = SISTEMA.indexOf("## 3. ");
  assert.ok(desde !== -1 && hasta > desde, "design/system.md conserva su sección 2 de color");

  const filas = new Map();
  for (const linea of SISTEMA.slice(desde, hasta).split("\n")) {
    const fila = /^\|\s*`(--[a-z-]+)`\s*\|\s*`(#[0-9a-f]{6})`\s*\|\s*([^|]*)\|/.exec(linea);
    if (fila) filas.set(fila[1], { valor: fila[2], contraste: fila[3], linea });
  }
  return filas;
}

// Lo que el sistema promete con cada token: con qué color se mide y el mínimo
// que no se puede bajar (7 texto AAA, 4,5 texto de estado, 3 borde de control
// o anillo de foco, 1 filete decorativo).
const CONTRATO = [
  { token: "--texto", valor: "#1a1a1a", contra: BLANCO, minimo: 7 },
  { token: "--texto-suave", valor: "#444444", contra: BLANCO, minimo: 7 },
  { token: "--acento", valor: "#2e556d", contra: BLANCO, minimo: 7 }, // texto y relleno
  { token: "--acento-hover", valor: "#244457", contra: BLANCO, minimo: 7 },
  { token: "--acento-banda", valor: "#4881a6", contra: BLANCO, minimo: 3 },
  { token: "--superficie", valor: "#e8f0fe", contra: "#1a1a1a", minimo: 7 },
  { token: "--tenue", valor: "#f5f9fd", contra: "#2e556d", minimo: 7 },
  { token: "--linea", valor: "#c5d2dc", contra: BLANCO, minimo: 1 },
  { token: "--borde-control", valor: "#58778a", contra: BLANCO, minimo: 3 },
  { token: "--foco", valor: "#1b7da2", contra: BLANCO, minimo: 3 },
  { token: "--error", valor: "#8a1c1c", contra: "#fdecec", minimo: 4.5 },
  { token: "--exito", valor: "#14563a", contra: "#e6f2ea", minimo: 4.5 },
  { token: "--aviso-borde", valor: "#8a6d00", contra: "#fff3cd", minimo: 3 },
  { token: "--deshabilitado-texto", valor: "#4a4a4a", contra: "#ececec", minimo: 4.5 },
  { token: "--deshabilitado-borde", valor: "#7a7a7a", contra: BLANCO, minimo: 3 },
];

const numeros = (texto) => Array.from(texto.matchAll(/(\d+,\d{2}):1/g), (m) => Number(m[1].replace(",", ".")));

test("los tokens de color del sistema son los de Séneca y su contraste declarado es el medido (L52, L54)", () => {
  const filas = tablaDeColor();

  for (const { token, valor, contra, minimo } of CONTRATO) {
    const fila = filas.get(token);
    assert.ok(fila, `design/system.md tiene que declarar «${token}» en su tabla de color`);
    assert.equal(fila.valor, valor, `«${token}» tiene que valer ${valor} (paleta de Séneca, L54)`);

    // El mínimo que el sistema promete no se negocia: se comprueba aquí.
    const medido = contraste(valor, contra);
    assert.ok(
      medido >= minimo,
      `«${token}» (${valor}) da ${medido.toFixed(2)}:1 sobre ${contra} y el mínimo es ${minimo}:1`
    );

    // Y la tabla escribe esa cifra, no una inventada.
    const declarados = numeros(fila.contraste);
    assert.ok(declarados.length > 0, `«${token}» declara su contraste en la tabla`);
    assert.ok(
      declarados.some((declarado) => Math.abs(declarado - medido) < 0.01),
      `«${token}» declara ${declarados.join(" / ")}:1 y mide ${medido.toFixed(2)}:1`
    );
  }
});

test("las filas que cambian por la paleta de Séneca se marcan «Cambiado (L54)» (L52, L54)", () => {
  const filas = tablaDeColor();

  for (const token of ["--acento", "--acento-hover", "--superficie", "--tenue", "--linea", "--borde-control", "--foco"]) {
    assert.match(filas.get(token).linea, /Cambiado \(L54: colores de Séneca\)/, `«${token}» dice por qué cambia`);
  }
  assert.match(filas.get("--acento-banda").linea, /Nuevo \(L54: colores de Séneca\)/);
  // `#4881a6` no llega a 4,5:1: la tabla lo dice y le prohíbe el texto pequeño.
  assert.match(filas.get("--acento-banda").linea, /Nunca texto/);
  // Y el filete decorativo sigue dicho: nunca el borde de un control.
  assert.match(filas.get("--linea").linea, /Solo filetes decorativos/);
});

test("el anillo de foco y los bordes de control llegan a 3:1 sobre todos los fondos donde se dibujan (L54)", () => {
  const fondos = ["#ffffff", "#f5f9fd", "#e8f0fe", "#fdecec", "#e6f2ea", "#fff3cd"];
  for (const fondo of fondos) {
    const foco = contraste("#1b7da2", fondo);
    assert.ok(foco >= 3, `el anillo de foco da ${foco.toFixed(2)}:1 sobre ${fondo}`);
  }
  for (const fondo of ["#ffffff", "#f5f9fd", "#e8f0fe", "#ececec"]) {
    const borde = contraste("#58778a", fondo);
    assert.ok(borde >= 3, `el borde de control da ${borde.toFixed(2)}:1 sobre ${fondo}`);
  }
  // La franja/barra de avance no es texto: le basta 3:1 sobre su fondo.
  assert.ok(contraste("#4881a6", "#ffffff") >= 3);
  assert.ok(contraste("#4881a6", "#f5f9fd") >= 3);
});

// --- Las hojas: solo tokens, los mismos valores que el sistema ---

const RAICES = new Map([
  ["popup.css", POPUP],
  ["informe.css", INFORME],
]);

const declaradosEn = (css) => {
  const raiz = /:root\s*\{([\s\S]*?)\}/.exec(css);
  assert.ok(raiz, "la hoja declara sus tokens en :root");
  return new Map(Array.from(raiz[1].matchAll(/(--[a-z-]+):\s*(#[0-9a-f]{6});/g), (m) => [m[1], m[2]]));
};

test("cada token de popup.css y de informe.css vale lo que dice design/system.md (L54)", () => {
  const filas = tablaDeColor();

  for (const [nombre, css] of RAICES) {
    const tokens = declaradosEn(css);
    assert.ok(tokens.size >= 15, `${nombre} declara los tokens de color del sistema`);
    for (const [token, valor] of tokens) {
      const fila = filas.get(token);
      assert.ok(fila, `design/system.md tiene que declarar «${token}», que usa ${nombre}`);
      assert.equal(valor, fila.valor, `«${token}» de ${nombre} vale ${valor} y el sistema dice ${fila.valor}`);
    }
  }

  // Los tokens compartidos por las dos hojas valen lo mismo en las dos.
  const popup = declaradosEn(POPUP);
  const informe = declaradosEn(INFORME);
  assert.equal(popup.get("--fondo"), informe.get("--fondo"), "las dos hojas comparten los tokens de color");
  for (const [token, valor] of popup) {
    if (informe.has(token)) assert.equal(informe.get(token), valor, `«${token}» no puede diferir entre las dos hojas`);
  }
});

test("ninguna hoja escribe un color suelto fuera de sus tokens (design/system.md §2)", () => {
  for (const [nombre, css] of RAICES) {
    const sinTokens = css.replace(/:root\s*\{[\s\S]*?\}/, "");
    const sueltos = Array.from(sinTokens.matchAll(/#[0-9a-f]{3,8}\b/gi), (m) => m[0]);
    assert.deepEqual(sueltos, [], `${nombre} usa un color fuera de :root: ${sueltos.join(", ")}`);
  }
});

test("el filete decorativo --linea no dibuja ningún control pulsable (design/system.md §2)", () => {
  for (const [nombre, css] of RAICES) {
    for (const [, selector, cuerpo] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!cuerpo.includes("var(--linea)")) continue;
      assert.equal(
        /cursor\s*:\s*pointer/.test(cuerpo),
        false,
        `${nombre}: «${selector.trim()}» pinta con --linea algo que se pulsa`
      );
    }
  }
});

test("la barra de avance de la pestaña del informe usa la franja de Séneca (L54)", () => {
  assert.match(INFORME, /accent-color:\s*var\(--acento-banda\)/);
});

// --- El dibujo del sistema: las muestras pintadas son las mismas ---

test("design/system.html pinta una muestra de cada token con el valor del sistema (L54)", () => {
  const filas = tablaDeColor();
  const muestras = new Map(
    Array.from(SISTEMA_HTML.matchAll(/class="chip" style="background:(#[0-9a-f]{6})"/g), (m) => [m[1], true])
  );

  for (const [token, fila] of filas) {
    assert.ok(muestras.has(fila.valor), `design/system.html pinta la muestra de «${token}» (${fila.valor})`);
  }

  const permitidos = new Set(Array.from(filas.values(), (fila) => fila.valor));
  for (const [hex] of SISTEMA_HTML.matchAll(/#[0-9a-f]{6}\b/gi)) {
    const valor = hex.toLowerCase();
    // El identificador de los grupos sintéticos (`1ESOA - MATE1`) no es un color.
    if (!/^#[0-9a-f]{6}$/.test(valor)) continue;
    assert.ok(permitidos.has(valor), `design/system.html usa ${valor}, que no es un token del sistema`);
  }
});

test("un color nuevo solo puede venir de la paleta de Séneca (L54)", () => {
  const filas = tablaDeColor();
  const conocidos = new Set([...Array.from(filas.values(), (fila) => fila.valor), ...PALETA.values()]);
  for (const [token, fila] of filas) {
    assert.ok(conocidos.has(fila.valor), `«${token}» vale ${fila.valor}, fuera de la tabla y de la paleta`);
  }
  // Los tokens que no son azul corporativo son los de siempre: texto, estados.
  for (const token of ["--texto", "--texto-suave", "--error", "--exito", "--aviso-fondo", "--deshabilitado-texto"]) {
    assert.ok(filas.has(token), `el sistema conserva «${token}»`);
  }
});

// --- La plantilla del PDF (v7): solo colores de la paleta ---

test("la plantilla del informe solo usa colores de la paleta de Séneca (L52, L54)", () => {
  assert.match(PLANTILLA, /^\/\/ plantilla informe-inicial v7$/m, "la plantilla sube de versión con el color");
  assert.match(PLANTILLA, /^\/\/ v7: .*[Nn]acionalidad.*$/m, "la versión dice por qué cambia (RF-16)");
  assert.match(PLANTILLA, /^\/\/ v6: .*Séneca.*$/m, "la versión del color conserva su motivo");

  const hexes = Array.from(PLANTILLA.matchAll(/#[0-9a-f]{6}\b/gi), (m) => m[0].toLowerCase());
  assert.ok(hexes.length >= 4, "la plantilla declara sus colores");
  for (const hex of hexes) {
    assert.ok(PALETA_VALORES.has(hex) || hex === BLANCO, `la plantilla usa ${hex}, que no es de la paleta de Séneca`);
  }

  // Nada de grises literales: el gris de antes (`luma`) no es un color de Séneca.
  assert.equal(/luma\(\s*\d/.test(PLANTILLA), false, "la plantilla no usa grises fuera de la paleta");
  // El rojo corporativo anterior no sobrevive (L52 pidió azules de Séneca).
  assert.equal(PLANTILLA.includes("#7a1f2b"), false);

  // Banda y rótulos de apartado en el primario oscuro; la caja del último
  // curso y la fila «No titula», en los fondos de Séneca.
  assert.match(PLANTILLA, /colorBanda = rgb\("#2e556d"\)/);
  assert.match(PLANTILLA, /colorBorde = rgb\("#[0-9a-f]{6}"\)/);
  assert.match(PLANTILLA, /colorFondoSuave = rgb\("#f5f9fd"\)/);
  assert.match(PLANTILLA, /colorSeleccion = rgb\("#e8f0fe"\)/);
});
