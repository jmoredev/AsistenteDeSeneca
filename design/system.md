# Sistema de diseño propuesto — Ayudante de Séneca

> **Propuesta pendiente de aprobación del propietario.** No es todavía el
> sistema del proyecto: es lo que las maquetas de
> `design/navegacion-pantallas/` usan y lo que la implementación (T2) debería
> seguir si el propietario lo aprueba. Lo anterior solo describía
> `extension/popup.css`, que nunca se diseñó como sistema (L5).

## 0. Para quién y qué problema resuelve

Docentes **adultos, de todas las edades**, **trabajando y con prisa** (L5):
gente que no va a aprenderse la herramienta y que la usa entre clase y clase,
a veces con mala vista o con el portátil del aula. De ahí seis decisiones, y
todas las demás salen de ellas:

1. **Texto grande por defecto**, nunca por debajo de 14 px, cuerpo a 18 px.
2. **Contraste triple A** en todo el texto que se lee, no solo AA.
3. **Objetivos grandes** (≥ 44 px, 56 px la acción principal) con separación.
4. **Una acción principal por pantalla**; el resto, visible pero más discreto.
5. **Palabras claras**: verbos, sin jerga, errores que dicen qué hacer.
6. **Estados siempre nombrados**: en curso, resultado y error se ven; nunca
   una pantalla en blanco sin explicación.

No hay acordeones ni desplegables hacia abajo: cada opción lleva a su pantalla
con «Volver» (S1).

Cada valor lleva su origen: **mantenido** (ya está en `extension/popup.css`),
**cambiado** (estaba, pero ahora es un color de Séneca: L52 y L54) o **nuevo**
(con el motivo). Ningún valor nuevo está aquí por gusto.

## 1. Escala tipográfica

Familia única: `system-ui, "Segoe UI", Arial, sans-serif` (mantenido). Todos
los tamaños en `rem` sobre una raíz de 16 px, para que el ajuste de tamaño
(RU-06) escale todo a la vez.

| Token | Valor | Interlineado | Dónde se usa | Origen |
| --- | --- | --- | --- | --- |
| `--fuente-xs` | `0.875rem` (14 px) | 1.5 | Pie legal, fecha de carga, contador de progreso. **Mínimo absoluto: nada por debajo.** | Nuevo: el 0.8rem (13,4 px) de `popup.css` es pequeño para el público de L5 |
| `--fuente-sm` | `1rem` (16 px) | 1.5 | Notas dentro de botones, etiqueta «Próximamente», «Desde dónde» | Mantenido (era `h3`/`.secundario`) |
| `--fuente-md` | `1.125rem` (18 px) | 1.55 | **Cuerpo del panel**, etiqueta de botón, etiqueta de grupo | Nuevo: base 16,8 px de `popup.css`; 18 px redondos y un 7 % más grandes para vista cansada |
| `--fuente-lg` | `1.375rem` (22 px) | 1.3 | Título de pantalla (ubicación actual) | Nuevo: 19,3 px se confundía con el cuerpo al lado de botones de 18 px |
| `--fuente-xl` | `1.625rem` (26 px) | 1.25 | Nombre de la herramienta, solo en Inicio | Nuevo: separa «dónde estoy» de «qué es esto» sin competir con el título de pantalla |
| pesos | 400 cuerpo · 600 etiquetas de botón/grupo y encabezados · 700 títulos | — | — | Nuevo (600 en `.grupo-etiqueta` mantenido): el peso por defecto del navegador no distingue etiqueta de nota |

Reglas: nada por debajo de `--fuente-xs`; nunca texto en mayúsculas mantenidas
ni todo en negrita; ninguna etiqueta de control por debajo de `--fuente-md`
(los botones se leen a 18 px).

## 2. Color y contraste medido

Medido con la fórmula WCAG 2.1 sobre los valores reales del sistema. Objetivo:
**7:1 (AAA) para todo el texto**; 4,5:1 mínimo aceptable solo en estados ya
señalizados por texto; **3:1 para bordes que identifican un control**.

| Token | Valor | Contraste medido | Uso | Origen |
| --- | --- | --- | --- | --- |
| `--fondo` | `#ffffff` | — | Fondo del panel y de controles secundarios | Mantenido |
| `--texto` | `#1a1a1a` | 17,40:1 sobre `--fondo` | Texto normal, etiquetas | Mantenido |
| `--texto-suave` | `#444444` | 9,74:1 sobre `--fondo` | Notas, fecha de carga, pie legal | Mantenido |
| `--acento` | `#2e556d` | 7,97:1 con blanco (texto y relleno) | Títulos de sección, borde y texto de secundarios, relleno de la acción principal | Cambiado (L54: colores de Séneca) — primario oscuro de Séneca; antes `#1d4e89` |
| `--acento-hover` | `#244457` | 10,30:1 con blanco | Relleno de la acción principal al pasar el ratón o pulsarla | Cambiado (L54: colores de Séneca) — un paso más oscuro que `--acento`, calculado para no bajar de 7:1; antes `#173f6f` |
| `--acento-banda` | `#4881a6` | 4,23:1 sobre `--fondo` · 4,00:1 sobre `--tenue` | Franjas de los apartados del PDF, barra de avance y bordes que identifican algo. **Nunca texto pequeño** (4,23:1 no llega a 4,5) | Nuevo (L54: colores de Séneca) — primario de Séneca |
| `--superficie` | `#e8f0fe` | 15,19:1 con `--texto` | Bloques de estado, vista previa, fondo del lienzo de las maquetas | Cambiado (L54: colores de Séneca) — selección de Séneca; antes `#f4f6f9` |
| `--tenue` | `#f5f9fd` | 7,53:1 con `--acento` | Relleno de secundarios y filas al pasar el ratón | Cambiado (L54: colores de Séneca) — fondo suave de Séneca; antes `#eef2f8` |
| `--linea` | `#c5d2dc` | 1,54:1 sobre `--fondo` | **Solo filetes decorativos** (separar pie, dividir bloques). Nunca el borde de un control | Cambiado (L54: colores de Séneca) — borde suave de Séneca, con la restricción nueva; antes `#c8d0dc` |
| `--borde-control` | `#58778a` | 4,75:1 sobre `--fondo` · 4,49:1 sobre `--tenue` | Borde de controles neutros (casillas, selector de tamaño) | Cambiado (L54: colores de Séneca) — gris azulado de Séneca, que sí pasa de 3:1; antes `#6b7a8d` |
| `--error` | `#8a1c1c` | 9,28:1 sobre blanco · 8,12:1 sobre `--error-fondo` | Texto y borde de error | Mantenido |
| `--error-fondo` | `#fdecec` | — | Fondo del bloque de error | Mantenido |
| `--exito` | `#14563a` | 8,67:1 sobre blanco · 7,54:1 sobre `--exito-fondo` | «Informe listo» (resultado) | Nuevo: RU-04 pide distinguir «resultado» y el proyecto no tenía color de éxito |
| `--exito-fondo` | `#e6f2ea` | — | Fondo del bloque de resultado | Nuevo, por lo mismo |
| `--aviso-fondo` | `#fff3cd` | 15,71:1 con `--texto` | Avisos de datos sin actualizar | Mantenido |
| `--aviso-borde` | `#8a6d00` | 4,44:1 sobre `--aviso-fondo` | Borde del aviso | Nuevo: el `#b08d00` anterior daba 2,85:1 y no llegaba al 3:1 de un borde significativo |
| `--deshabilitado-texto` | `#4a4a4a` | 7,50:1 sobre `--deshabilitado-fondo` | «Próximamente», controles no disponibles | Nuevo: el `#555555` anterior daba 6,14:1; una etiqueta deshabilitada también se lee |
| `--deshabilitado-fondo` | `#ececec` | — | Fondo de acción no disponible | Nuevo: `#e9e9e9` era un gris casi idéntico; se sube para que el texto llegue a AAA |
| `--deshabilitado-borde` | `#7a7a7a` | 4,29:1 sobre `--fondo` | Borde de acción no disponible | Nuevo: el `#999999` anterior daba 2,85:1 |
| `--foco` | `#1b7da2` | 4,66:1 sobre `--fondo` · 4,05:1 lo mínimo sobre los fondos de estado | Anillo de foco | Cambiado (L54: colores de Séneca) — enlace de Séneca; antes `#0b3d6b`, que no era de la paleta |

Reglas: ningún color fuera de esta tabla; el estado nunca se comunica solo con
color (siempre hay texto: «Próximamente», «Error», «Informe listo»); `--linea`
nunca dibuja el contorno de algo que se pueda pulsar.

**La paleta de Séneca (L52, L54).** Los azules son los de Séneca: primario
`#4881a6`, primario oscuro `#2e556d`, primario claro `#5b9bd5`, selección
`#e8f0fe`, fondo suave `#f5f9fd`, borde suave `#c5d2dc`, enlace `#1b7da2` y gris
azulado `#58778a`. Qué se ha hecho con cada uno y por qué:

- `#2e556d` es **`--acento`**: es el único de los tres primarios que llega a
  7:1 con blanco (7,97:1), así que lleva el texto, el borde de los secundarios,
  el relleno de la acción principal y la banda del PDF. `--acento-hover`
  (`#244457`) es un paso calculado más oscuro (10,30:1) para el ratón y el
  pulsado.
- `#4881a6` se queda para lo que **no es texto**: franjas de los apartados del
  PDF, barra de avance y bordes; su 4,23:1 basta para 3:1 de un borde y
  prohíbe el texto pequeño.
- `#5b9bd5` (primario claro) no llega a 3:1 sobre blanco (2,96:1): **no se usa**,
  ni siquiera como borde.
- `#1b7da2` (enlace) es el **anillo de foco**: 4,66:1 sobre blanco y nunca por
  debajo de 4,05:1 sobre los fondos de estado, siempre por encima del 3:1 que
  pide un anillo.
- `#d63845` (error de Séneca) da 4,66:1 sobre blanco: vale para un icono o un
  borde, **no para texto de error**, así que se conserva `--error` (`#8a1c1c`,
  9,28:1). Los tokens de error, éxito, aviso y deshabilitado no cambian: no
  chocan con la paleta y su contraste está medido.

## 3. Espacio, forma y objetivos

Escala de 4 px; no hay otros valores.

| Token | Valor | Uso | Origen |
| --- | --- | --- | --- |
| `--esp-4` | `4px` | Etiqueta y su nota; filo y texto | Mantenido |
| `--esp-8` | `8px` | **Separación mínima entre dos objetivos**; filas de una lista; bloques cortos | Mantenido |
| `--esp-12` | `12px` | Margen interior del panel; relleno horizontal de controles | Mantenido |
| `--esp-16` | `16px` | Entre grupos lógicos; relleno de bloques de estado | Nuevo (antes 8–10 px): agrupa mejor a simple vista |
| `--esp-24` | `24px` | Entre secciones de una pantalla | Nuevo: `popup.css` usaba 12 px y todo quedaba a la misma distancia |
| `--esp-32` | `32px` | Antes del pie legal y después del último control | Nuevo: respiro para que el pie no se pulse por error |
| `--esp-48` | `48px` | Alto de la zona de título | Nuevo |
| `--radio-control` | `8px` | Botones y filas | Mantenido |
| `--radio-bloque` | `6px` | Bloques de estado, avisos, vista previa | Mantenido |
| `--grosor-control` | `2px` | Borde de todo control pulsable | Mantenido |
| `--objetivo-min` | `44px` | Mínimo de **cualquier** control | Nuevo como regla (RU-03): `popup.css` solo lo cumplía en `.secundario` y `.grupo` |
| `--objetivo-secundario` | `48px` | Secundarios y terciarios | Nuevo |
| `--objetivo-primario` | `56px` | Acción principal | Nuevo: la acción más usada es la que más se pulsa |
| `--objetivo-fila` | `68px` | Fila «Grupo - Materia» (etiqueta 18 px + nº de alumnos 16 px) | Nuevo: 44 px no caben dos líneas de texto sin apretarlas |
| `--separacion-objetivos` | `8px` | Nunca dos objetivos pegados | Nuevo |

Sin sombras: la jerarquía se construye con borde, color y espacio (mantenido).

## 4. Jerarquía de acciones

| Nivel | Aspecto | Cuándo | Regla |
| --- | --- | --- | --- |
| **Principal** | Relleno `--acento`, texto blanco 600, alto 56 px, ancho completo | El siguiente paso del flujo | **Una sola por pantalla** y **siempre la primera acción**, antes de la explicación (S2) |
| **Secundaria** | Fondo blanco, borde 2 px `--acento`, texto `--acento`, alto 48 px | Alternativas y salidas («Volver», «Cancelar», «Reintentar» cuando no es el siguiente paso) | Nunca dos secundarias que hagan lo mismo |
| **Terciaria** | Texto subrayado `--texto-suave` 16 px, alto 44 px | Utilidades poco frecuentes («Diagnóstico»), enlace a «Desde dónde», enlace al detalle de una utilidad | No se usa para la tarea principal |
| **Deshabilitada** | `--deshabilitado-fondo`, texto `--deshabilitado-texto`, borde `--deshabilitado-borde` | Utilidad aún no disponible | Siempre con el motivo en texto: «Próximamente: aún no está disponible»; en la nota de un botón de 320 px se abrevia «Próximamente.» |
| **Destructiva** | Fondo blanco, borde 2 px y texto `--error` | «Olvidar todo» | **Ver pregunta al propietario**: se propone confirmación en la propia pantalla («Sí, borrar todo» / «Cancelar») porque RP-08 pide borrado instantáneo y hay que decidir cuál manda |

Ninguna acción se ofrece sin texto: los iconos son opcionales y siempre
acompañados de su etiqueta (RU-03). No hay controles solo-icono.

**La acción va primero.** El botón principal abre la pantalla por debajo de la
cabecera y la explicación queda debajo de él, nunca encima: el docente llega
al botón que quiere sin desplazarse, y quien necesite el texto lo tiene al
lado (S2). «Generar PDF» lleva su nota en el propio botón —qué pasará, «Se
genera en una pestaña nueva.», o por qué no se ofrece—; después va una sola
frase de lo que hace la utilidad; después, si hace falta más, el enlace al
detalle; y al final la privacidad, separada por un filete de `--linea`, que es
decorativo y no delimita ningún control (§2).

**El detalle largo vive en su propia pantalla.** Lo que no cabe en una frase
—qué incluye el informe, qué datos toca, «Desde dónde»— no se queda en la
pantalla de la acción ni se esconde en un desplegable: va en una pantalla
«¿Qué incluye…?» que se abre con un enlace terciario y se cierra con
«← Volver», que devuelve el foco al enlace que la abrió (§9). Esa pantalla no
tiene acción principal: solo se lee. Ejemplo implementado: «Informe inicial» →
«¿Qué incluye el informe?» (S3, S5).

## 5. Navegación: «Volver» y ubicación

Lo que el sistema **fija** (igual en las tres direcciones):

- El rótulo es siempre **«← Volver»**, nunca «Atrás», nunca una flecha sola.
- Alto mínimo 44 px (propuesta: 48 px), ancho mínimo 44 px, separado 8 px del
  resto.
- Es **el primer control del orden de tabulación** de la pantalla, salvo en la
  dirección 3, donde la barra va después del contenido (y por eso es la peor de
  las tres para quien navega con teclado).
- Vuelve **un solo paso**, conserva la lista desplazada donde estaba y
  devuelve el foco al elemento que abrió la pantalla.
- No existe en Inicio (es la raíz). En cualquier otro sitio, nunca se oculta,
  nunca se deshabilita: con la tarea en curso sigue disponible y equivale a
  «Cancelar» tras confirmar el texto «se detendrá la lectura».
- La **ubicación actual** es el título de la pantalla (`--fuente-lg`, 700) y
  usa **las mismas palabras** que la opción pulsada («Alumnado», «1BACA -
  TECN1»). Debajo, una línea de `--fuente-sm` con el dato que haga falta
  («26 alumnos»).

Lo que el sistema **deja a la decisión del propietario** (es lo único que
diferencia las tres direcciones): **el sitio** donde vive «← Volver».

| Dirección | Sitio | Clics | ¿«Volver» primero en el tabulador? | Compromiso |
| --- | --- | --- | --- | --- |
| 01 | Fila de cabecera, arriba a la izquierda | 3 | Sí | Lo más simple y lo más barato en alto; hay que fijarla para que no se vaya al desplazar |
| 02 | Miga de la ruta «Inicio › 1BACA - TECN1» | 3 | Sí | Permite volver a cualquier nivel; con un solo nivel gasta una fila en repetir el título |
| 03 | Barra inferior fija con «Volver» e «Inicio» | 3 | No: la barra va tras el contenido | Siempre a la vista y al alcance del pulgar; quita 61 px al contenido, duplica la salida y llega al final del recorrido de teclado |

## 6. RU-02: cómo se cumple «tres clics máximo»

**Problema.** El flujo de cuatro pantallas (Inicio → Alumnado → Grupo →
Informe inicial) gasta 4 clics: elegir «Alumnado», elegir grupo, entrar en
«Informe inicial» y generar/descargar. Incumple RU-02 y RF-04.

**Propuesta (adoptada en las tres direcciones): quitar la pantalla
«Alumnado».**

- **Inicio** lista directamente los **grupos** del docente (es el objeto de
  todas las utilidades de la v1) y deja «Actualizar datos», «Olvidar todo»,
  «Diagnóstico» y el tamaño de texto al final de la propia pantalla.
- **Grupo** reúne la explicación (S3), la privacidad (S6) y las opciones de
  informe; «Informe inicial» **arranca la tarea en esa misma pantalla**, que
  pasa por sus estados: listo → trabajando → resultado, sin cambiar de
  pantalla ni de título.
- Las utilidades que no sean por grupo (si llegan) se añaden como sección al
  final de Inicio, sin crear un nivel nuevo.

Recuento con la propuesta:

| Acción | Clic |
| --- | --- |
| Abrir el panel | 0 |
| Elegir «1BACA - TECN1» en Inicio | 1 |
| Pulsar «Informe inicial» (arranca la lectura) | 2 |
| Pulsar «Descargar PDF» en el estado resultado | 3 |

| Flujo | Clics hasta descargar | ¿Cumple RU-02? |
| --- | --- | --- |
| Dirección 01 (cabecera con «Volver») | **3** | Sí |
| Dirección 02 (migas) | **3** | Sí |
| Dirección 03 (barra inferior) | **3** | Sí |
| Flujo de 4 pantallas con «Alumnado» propio | 4 | No: se descarta |
| Con «Recientes» (RF-06, [C]): «Repetir informe inicial de 1BACA - TECN1» en Inicio | 2 | Sí, con margen |

Volver desde la pantalla del grupo a Inicio cuesta **1 clic en las tres**
direcciones (01 botón, 02 miga «Inicio», 03 botón «Inicio»).

## 7. Los cuatro estados (RU-04)

Cada utilidad nombra siempre en qué estado está, con su rótulo visible:

| Estado | Rótulo visible | Qué muestra | Componente |
| --- | --- | --- | --- |
| 1. Lista para usar | (sin rótulo: se ve el botón principal) | La acción principal primero; debajo, qué hace (una frase), «Desde dónde: menús de Séneca», las opciones y el enlace «¿Qué incluye…?» al detalle | Texto + lista de opciones |
| 2. Trabajando | «Generando el informe» + «Leyendo 7 de 26 alumnos…» | Contador y barra de avance, «Puedes cancelar cuando quieras», «Cancelar» | Bloque `.estado-trabajando` (`aria-live="polite"`) |
| 3. Resultado | «Informe listo» en `--exito` | Vista previa, nombre del archivo, «Descargar PDF» (principal) y «Cancelar» (secundaria) | Bloque `.estado-resultado` sobre `--exito-fondo` |
| 4. Error | «No se pudo generar el informe» en `--error` | Qué pasó, qué hacer y qué no se ha perdido; «Reintentar» y «Volver» | Bloque `.estado-error` (`role="alert"`) |

Dos estados más que RU-04 no nombra pero el docente se encuentra:

- **Vacío** (Inicio sin grupos, o grupo sin alumnado): «Todavía no hay grupos
  cargados. Pulsa «Actualizar datos» para leerlos de Séneca.» Con la acción que
  lo resuelve, nunca un panel en blanco.
- **Sesión caducada** (RF-02, RF-18): «Tu sesión de Séneca ha caducado. Vuelve
  a entrar en Séneca y pulsa «Informe inicial» otra vez.» Si ya había datos,
  se ofrece «Descargar lo obtenido (resultado parcial)» marcado como parcial.

## 8. Palabras (RU-01, RF-05, RF-24)

- Español de España, frases cortas, **verbo primero**: «Generar informe»,
  «Descargar PDF», «Actualizar datos».
- Nada de jerga informática: ni «token», ni «adaptador», ni «DOM», ni
  «payload». Los nombres de Séneca se citan tal cual («Grupos de alumnos/as»).
- Todo enlace a una acción dice qué pasará: nunca «Aceptar» ni «Continuar».
- Todo error dice **qué pasó + qué hacer + qué no se ha perdido**.
- Nada de mensajes en inglés ni trazas técnicas (RF-24).
- Cifras concretas antes que adjetivos: «26 alumnos», no «varios alumnos».

| En vez de | Escribir |
| --- | --- |
| Aceptar | Descargar PDF |
| Continuar | Ver los grupos |
| Error inesperado | Séneca no responde. No se ha generado nada. Comprueba tu conexión y pulsa «Reintentar». |
| Sesión expirada | Tu sesión de Séneca ha caducado. Vuelve a entrar y repite la tarea. |
| Sin datos | Todavía no hay grupos cargados. Pulsa «Actualizar datos» para leerlos de Séneca. |
| Próximamente | Próximamente: aún no está disponible. En la nota de un botón, «Próximamente.» |

RF-05: cada utilidad lleva una frase de «Qué hace» y una línea «Desde dónde:
Menús → Grupos de alumnos/as», en `--fuente-sm`.

## 9. Foco y teclado (RU-03)

- `:focus-visible { outline: 3px solid var(--foco); outline-offset: 2px; box-shadow: 0 0 0 2px var(--fondo); }`
  El hueco de 2 px se rellena de blanco para que el anillo nunca toque un
  relleno azul (ahí solo daría 1,71:1).
- Nunca `outline: none`. El anillo es distinto del estado «seleccionado».
- Orden de tabulación = orden de lectura. El primer tabulador entra en
  «← Volver» (o en la primera fila, en Inicio).
- Al cambiar de pantalla, el foco va al título (con `tabindex="-1"`), así el
  lector de pantalla anuncia dónde está; al volver, el foco regresa al
  elemento que abrió la pantalla.
- Todo se hace con teclado: no hay acciones reveladas solo al pasar el ratón.

## 10. Movimiento

Solo cambios de color, opacidad y ancho de la barra de avance, con
`--movimiento: 120ms`. Nada se mueve, nada rebota, nada se anima al entrar en
una pantalla. Con `prefers-reduced-motion: reduce` se quita toda transición; la
información no depende nunca del movimiento.

## 11. Tamaño de texto ajustable (RU-06)

Selector en Inicio, al final, con el rótulo «Tamaño del texto» y tres
opciones: **Normal**, **Grande**, **Muy grande**.

| Opción | Raíz | Cuerpo | Título | Pie legal |
| --- | --- | --- | --- | --- |
| Normal | `16px` | 18 px | 22 px | 14 px |
| Grande | `20px` (125 %) | 22,5 px | 27,5 px | 17,5 px |
| Muy grande | `24px` (150 %) | 27 px | 33 px | 21 px |

- Todo el sistema está en `rem`, así que basta cambiar el tamaño de la raíz.
- El ancho del panel **no cambia**: al crecer, el contenido se desplaza en
  vertical y las etiquetas envuelven; nunca se recorta texto ni aparece scroll
  horizontal.
- El ajuste es una preferencia sin datos del alumnado (RP-04 lo permite) y se
  guarda solo en el almacenamiento local de la extensión.
- El control es un grupo de botones de 44 px como mínimo, con el elegido
  marcado por borde, texto 600 y `aria-pressed="true"` (no solo por color).

## 12. Límites del panel

- **Ancho fijo 320 px** (`--ancho-panel`), mantenido: es el ancho cómodo de un
  popup de navegador y evita reflujos.
- **Alto**: el contenido manda hasta `--alto-panel-max: 580px`. Por encima, se
  desplaza **solo el cuerpo**; la cabecera («Volver» + título) y el pie legal
  quedan fijos. Nunca dos zonas con scroll en la misma pantalla.
- Nunca scroll horizontal. Ningún control con ancho fijo que no quepa.
- Con «Muy grande» el alto crece y se desplaza más; la estructura no cambia.
- La vista previa del PDF se reduce al ancho del panel (miniatura), nunca se
  abre en horizontal.

## 13. Primer uso (RU-05)

Tres frases, una sola vez, en Inicio: qué hace, que nada sale del ordenador y
cómo pedir ayuda. Sin tour, sin ventanas encima del contenido, sin botones de
«siguiente». Se descarta en cuanto el docente carga datos.

## 14. Autocomprobación

`design/system.html` usa solo: `#ffffff`, `#e8f0fe`, `#f5f9fd`, `#1a1a1a`,
`#444444`, `#2e556d`, `#244457`, `#4881a6`, `#c5d2dc`, `#58778a`, `#1b7da2`,
`#8a1c1c`, `#fdecec`, `#14563a`, `#e6f2ea`, `#fff3cd`, `#8a6d00`, `#4a4a4a`,
`#ececec`, `#7a7a7a`; tamaños
`0.875/1/1.125/1.375/1.625rem`; espaciado 4/8/12/16/24/32/48; objetivos
44/48/56/68; radios 8 y 6; sin sombras; familia `system-ui, "Segoe UI",
Arial, sans-serif` (la monoespaciada del navegador solo en `.diagnostico`, que
es un `pre`, y en los nombres de token de `design/system.html`).

Las tres maquetas de `design/navegacion-pantallas/` siguen pintadas con los
valores anteriores a L54 (`#1d4e89`, `#173f6f`, `#f4f6f9`, `#eef2f8`,
`#c8d0dc`, `#6b7a8d`, `#0b3d6b`): son dibujos estáticos y no se repintan en el
cambio de color de L52. Se ponen al día cuando se toquen esos ficheros.
