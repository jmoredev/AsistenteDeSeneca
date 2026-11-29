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
