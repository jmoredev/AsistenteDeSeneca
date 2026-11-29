# Panel compacto: menos texto antes de la acción

Rama `panel-compacto` (desde `informe-inicial`, e01be04). Objetivo: que el
docente llegue al botón que quiere sin desplazarse, sin perder la ayuda que
piden los requisitos. Maquetas primero; código solo con la dirección elegida.

## Specs

- **S1** (verbatim del propietario, L1): «Otra cosa que me parece es que la
  extensión  tiene mucho texto explicativo que hace que tengas que hacer
  continuamente scroll para llegar a los botones que quieres,  ¿no hay otra
  mejor manera de resolverlo? Entiendo que se explica que hace cada opción
  pero ocupa demasiado en la extensión»
- **S2** «Botón principal arriba» (elección del propietario, L2): «La acción va
  primero y la explicación debajo. Cambia la regla §4 del sistema de diseño.»
- **S3** «Textos compactos + pantalla «¿Qué incluye?»» (elección del
  propietario, L2): «Una línea corta por opción y el detalle completo en una
  pantalla aparte.»
- **S4** Lo que no se pierde: RF-05 (qué hace en una frase y «Desde dónde»),
  S6 de `odd/tasks/informe-inicial.md` (aviso de privacidad en Grupo e
  Informe), RU-05 (primer uso en tres frases), RP-09 (pie «Nada sale de tu
  navegador») y los datos de S3 del informe, que siguen nombrados en
  «¿Qué incluye?». Fuera de alcance (no elegidas en L2): privacidad unificada
  en una pantalla, pantalla «Ajustes» y pie de una línea.
- **S5** Dirección elegida (L4): `design/textos-compactos/01-enlace-bajo-boton.html`.
  Textos exactos:
  - **Informe inicial**, en este orden: botón «Generar PDF» con la nota
    «Se genera en una pestaña nueva.» cuando está disponible (si no, la
    nota es el motivo de hoy: «Elige un grupo en Inicio para generar su
    informe.» o «Abre Séneca en una pestaña y vuelve a intentarlo.»); la
    frase «Ficha, datos médicos y expediente de cada alumno, con su nota
    media.»; el enlace terciario «¿Qué incluye el informe?», que abre la
    pantalla nueva; y la privacidad «Los datos, también los de salud, solo
    están en memoria: no se guardan ni se envían. Solo salen en el PDF que
    descargas.», separada por un filete.
  - **Pantalla nueva «Qué incluye el informe»** (título de cabecera; se
    vuelve con «← Volver» y el foco regresa al enlace): «Para cada alumno del
    grupo, tres apartados:»; «Datos personales»: Foto · Nombre completo y
    edad · Nacionalidad · Localidad y municipio de residencia · Si está
    emancipado; «Datos médicos»: Enfermedades y tratamiento periódico ·
    Alergias a medicamentos · Intolerancias alimenticias · Si no hay nada, lo
    dice; «Datos académicos»: Expediente electrónico: centro, estudios y si ha
    titulado · Último curso realizado, con su centro y nota media ·
    Especialidad, si es ciclo o bachillerato · Si es repetidor; y al final
    «Desde dónde: Grupos de alumnos/as.». Sin acción principal.
  - **Grupo**: igual que hoy, pero sin el párrafo «Las opciones marcadas
    «Próximamente» aquí no están disponibles…» (cada botón ya dice
    «Próximamente.») y con la privacidad «Los datos del alumnado solo están
    en memoria mientras dura la tarea: no se guardan ni se envían a ningún
    sitio.», separada por un filete.
  - **Inicio, primer uso**: «Cargar datos» va antes de la explicación, que no
    cambia.
  - `design/system.md` §4 (y §7, estado 1): la acción principal va **antes**
    de la explicación; el detalle largo de una utilidad va en una pantalla
    «¿Qué incluye…?» con «Volver», nunca en un desplegable.

## Tasks

| ID | Spec | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S4 | maquetas en `design/textos-compactos/` (gentle-design); elección del propietario | 36deffe · elegida la 01 (L4) |
| T2 | S2-S5 | implementar la dirección elegida: textos, orden, pantalla «¿Qué incluye?», tests y `design/system.md` §4 | a5bcb27 (L5) |
| T3 | S1 | prueba en vivo del propietario | superada (L6) |

## Log

- **L1** (verbatim): «Otra cosa que me parece es que la extensión  tiene mucho
  texto explicativo que hace que tengas que hacer continuamente scroll para
  llegar a los botones que quieres,  ¿no hay otra mejor manera de resolverlo?
  Entiendo que se explica que hace cada opción pero ocupa demasiado en la
  extensión»
- **L2** Inventario (explorador, solo lectura): la peor pantalla es «Informe
  inicial»: de ~350 px visibles del cuerpo (panel de 580 px menos cabecera y
  pie), ~520 px son texto (explicación de 52 palabras y privacidad de 40)
  antes de «Generar PDF», que queda ~170 px por debajo del borde. La
  privacidad se repite en cinco sitios; Inicio mezcla los grupos con
  utilidades de uso raro. Propuestas: 1 botón arriba, 2 textos compactos con
  «¿Qué incluye?», 3 privacidad unificada, 4 «Ajustes» y pie de una línea.
  Elección del propietario: **1 y 2**, y «Maquetas primero (recomendado)».
- **L3** Maquetas en `design/textos-compactos/`. Cada una muestra seis paneles
  de 320 × 580 px: «Antes» (Informe inicial de hoy), Inicio en el primer uso,
  Grupo, «Después» de Informe inicial, la pantalla «¿Qué incluye el informe?»
  y el mismo Informe con texto «Muy grande». Direcciones:
  `01-enlace-bajo-boton.html` (botón, una frase de qué hace, enlace al
  detalle y privacidad corta: lo más corto que cumple RF-05);
  `02-resumen-por-apartados.html` (botón y los tres apartados del PDF en una
  línea cada uno, más el enlace: se ve qué trae sin otra pantalla, pero ocupa
  más alto); `03-ayuda-en-cabecera.html` (botón «ⓘ Qué incluye» en la cabecera
  y en el cuerpo solo la acción y la privacidad: choca con RF-05 y con texto
  grande la cabecera crece). Comunes a las tres: «Generar PDF» lleva la nota
  «Se genera en una pestaña nueva.»; en Grupo se quita la nota de
  «Próximamente», porque cada botón ya lo dice; la privacidad baja de 32/40 a
  20/22 palabras, sin perder «memoria», «no se guardan» y «no se envían».
  Pendiente: elección del propietario.
- **L4** Elección del propietario: «01 · Enlace bajo el botón (recomendada)».
  Elegida `01-enlace-bajo-boton.html`; `02-resumen-por-apartados.html` y
  `03-ayuda-en-cabecera.html` quedan como alternativas. Traspaso a T2 (S5).
- **L5** T2 en `a5bcb27` (worker, test primero: 13 tests en rojo antes de
  implementar; 282/282 al final, comprobado también por el orquestador). Textos de
  S5 byte-exactos; pantalla nueva `que-incluye` en `navegacion.js`; `.privacidad`
  (filete `--linea`) y `.lista` en `popup.css`; §4 y §7 de `design/system.md`
  con la acción primero. La aserción de privacidad pasa de `/no se envían/` a
  `/se envían/` porque S5 dice «ni se envían». Evaluación: riesgo medio,
  revisión nativa no debida. Falta la prueba en vivo (T3); el retorno del foco
  al enlace no se prueba en un navegador real.
- **L6** Prueba en vivo del propietario (verbatim): «Está todo perfecto». T3
  superada; feature cerrada a falta de PR (stacked sobre `informe-inicial`).
