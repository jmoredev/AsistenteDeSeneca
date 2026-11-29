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

## Tasks

| ID | Spec | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S4 | maquetas en `design/textos-compactos/` (gentle-design); elección del propietario | maquetas listas (L3) · falta la elección |
| T2 | S2-S4 | implementar la dirección elegida: textos, orden, pantalla «¿Qué incluye?», tests y `design/system.md` §4 | pendiente |
| T3 | S1 | prueba en vivo del propietario | pendiente |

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
