"use strict";

// The popup hides elements with the `hidden` attribute. Any class rule that
// sets `display` would override the browser's default `[hidden]` style and
// keep them visible (owner report: «Reintentar» and «Olvidar todo» still
// shown), so popup.css must force `[hidden]` to stay hidden.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const css = fs.readFileSync(path.join(__dirname, "popup.css"), "utf8");

test("popup.css mantiene ocultos los elementos con el atributo hidden", () => {
  assert.match(css, /(^|[\s,}])\[hidden\]\s*\{[^}]*display\s*:\s*none\s*!important/);
});

// RU-06: el ajuste de tamaño de texto cambia solo el tamaño de la raíz, así
// que todo el panel tiene que estar en rem y nada por debajo de 0.875rem
// (14 px, design/system.md §1).

test("los tamaños de letra de popup.css están en rem y ninguno baja de 0.875rem (RU-06)", () => {
  const tamanos = Array.from(css.matchAll(/font-size\s*:\s*([^;}]+)/g), (m) => m[1].trim());
  assert.ok(tamanos.length >= 8, "popup.css declara los tamaños de letra del sistema");
  for (const tamano of tamanos) {
    // O un token del sistema o un valor en rem: nunca px, % ni em, que no
    // escalarían con la raíz.
    if (/^var\(--fuente-(xs|sm|md|lg|xl)\)$/.test(tamano)) continue;
    const rem = /^(\d+(?:\.\d+)?)rem$/.exec(tamano);
    assert.ok(rem, `el tamaño «${tamano}» no está en rem`);
    assert.ok(Number(rem[1]) >= 0.875, `el tamaño «${tamano}» queda por debajo del mínimo`);
  }
});

// Los objetivos de design/system.md §3 en rem (44/48/56/68 px con raíz de
// 16 px): ningún control por debajo del mínimo y la acción principal la más
// alta.

test("los objetivos mínimo y de la acción principal son 44 y 56 px (design/system.md §3)", () => {
  assert.match(css, /--objetivo-min:\s*2\.75rem/);
  assert.match(css, /--objetivo-secundario:\s*3rem/);
  assert.match(css, /--objetivo-primario:\s*3\.5rem/);
  assert.match(css, /--objetivo-fila:\s*4\.25rem/);
  // «Volver» y la fila de grupo usan esos tokens, no valores sueltos.
  assert.match(css, /\.volver\s*\{[^}]*min-height:\s*var\(--objetivo-min\)/);
  assert.match(css, /\.fila-grupo\s*\{[^}]*min-height:\s*var\(--objetivo-fila\)/);
  assert.match(css, /\.primario\s*\{[^}]*min-height:\s*var\(--objetivo-primario\)/);
});

test("el foco se ve siempre y las pantallas no llevan sombras (RU-03, design/system.md §9)", () => {
  assert.match(css, /:focus-visible\s*\{[^}]*outline\s*:\s*3px\s+solid\s+var\(--foco\)/);
  assert.match(css, /:focus-visible\s*\{[^}]*outline-offset\s*:\s*2px/);
  assert.equal(/outline\s*:\s*none/.test(css), false);
  // La única sombra permitida es el hueco blanco del anillo de foco.
  const sombras = Array.from(css.matchAll(/box-shadow\s*:\s*([^;}]+)/g), (m) => m[1].trim());
  assert.deepEqual(sombras, ["0 0 0 2px var(--fondo)"]);
});

// S5: la privacidad va separada del resto por un filete, que es decorativo y
// por eso usa --linea y nunca el borde de un control (design/system.md §2).

test("la privacidad se separa con un filete de --linea (S5, design/system.md §2)", () => {
  assert.match(css, /\.privacidad\s*\{[^}]*border-top:\s*1px\s+solid\s+var\(--linea\)/);
  assert.match(css, /\.privacidad\s*\{[^}]*padding-top:\s*var\(--esp-8\)/);
});

// S5: los apartados de «Qué incluye el informe» son listas de verdad, con su
// sangría, y el enlace que abre la pantalla es terciario (§4).

test("«Qué incluye el informe» usa listas con sangría y un enlace terciario (S5)", () => {
  assert.match(css, /\.lista\s*\{[^}]*padding-left:\s*1\.2em/);
  assert.match(css, /\.lista li\s*\{[^}]*margin:\s*0 0 var\(--esp-4\)/);
  assert.match(css, /\.terciario\s*\{[^}]*min-height:\s*var\(--objetivo-min\)/);
});

// S2, S3 y S5: el sistema de diseño dice lo mismo que el panel.

const sistema = fs.readFileSync(path.join(__dirname, "..", "design", "system.md"), "utf8");

function seccionSistema(numero) {
  const desde = sistema.indexOf(`## ${numero}.`);
  assert.ok(desde >= 0, `falta la sección ${numero} de design/system.md`);
  const hasta = sistema.indexOf("\n## ", desde + 1);
  return sistema.slice(desde, hasta === -1 ? sistema.length : hasta);
}

test("§4 pone la acción principal antes de la explicación y el detalle en «¿Qué incluye…?» (S2, S3, S5)", () => {
  const jerarquia = seccionSistema(4);
  // La acción principal es la primera, antes de la explicación (S2).
  assert.match(jerarquia, /siempre la primera acción\*\*, antes de la explicación/);
  // El detalle largo, en su pantalla con «Volver», nunca en un desplegable (S5).
  assert.match(jerarquia, /«¿Qué incluye…\?»/);
  assert.match(jerarquia, /«← Volver»/);
  assert.match(jerarquia, /ni se esconde en un desplegable/);
  // La maqueta de la privacidad sigue siendo un filete decorativo (S5).
  assert.match(jerarquia, /filete de `--linea`/);
  // §0 mantiene la regla de «no acordeones».
  assert.match(seccionSistema(0), /No hay acordeones ni desplegables/);
});

test("§7, estado 1, también nombra la acción primero y el enlace al detalle (S2, S5)", () => {
  const estados = seccionSistema(7);
  assert.match(estados, /La acción principal primero/);
  assert.match(estados, /«¿Qué incluye…\?»/);
});
