# Informe inicial de un grupo y navegación por pantallas

Segunda gran funcionalidad de «Ayudante de Séneca»: el panel pasa a navegar
por pantallas con «Volver» y, desde un grupo cargado, genera el «Informe
inicial» en PDF (Typst) de todo su alumnado. Especificación que leen los
trabajadores; leer hasta `## Log`. Marco obligatorio: `REQUISITOS.md`.

## Specs

- **S1** (verbatim del propietario, L1): «Dado que la extensión va a tener
  varias acciones de elegir, una opción dentro de otra, quizás habria que
  rediseñar el estilo de desplegble hacaia abajo y sustituirlo por entrar a
  las opciones de dentro de la opción seleciconada con un botón de volver para
  volver a la pantalla anterior. Como si fueran distintas pantallas»
- **S2** (verbatim del propietario, L1): «Una vez que tenemos los grupos
  cargados podemos hacer clic sobre uno y elegir varios opciones de informe,
  por ahora vamos con "Informe inicial".»
- **S3** (verbatim del propietario, L2): «Un informe inicial va a generar un
  informe pdf de todo el alumnado de un grupo conteniendo lo siguiente: nombre
  completo, edad, localidad y municipio de residencia, si está o no
  emancipado, datos médicos (padece alguna enfermedad, sigue algun tratamiento
  periodico, presenta alergia a medicamentos, presenta intolerancias
  alimenticias) (este ultimo campo solo en caso de presentar algo, sino no
  aparecería en el informe), el expediente electronico del alumno que muestra
  centro, estudios y si ha titulado o no. Además de la ultima enseñanza
  cursada que no sea la actual obtener su nota media para presentarla en el
  informe. Por ahora creo que es todo. Toda esta información se pueda extraer
  de Séneca en distintos menus»
- **S4** Decisión del propietario (L2): maquetas visuales de la navegación por
  pantallas antes de implementarla; el propietario elige una.
- **S5** Decisión del propietario (L2): PDF con Typst desde ya, compilado
  dentro de la extensión (RF-16), con una plantilla empaquetada y versionada;
  solo datos extraídos, lo ausente se muestra «—» (RF-17).
- **S6** Privacidad (RP-04, RP-05, S6 y L23 de la funcionalidad anterior):
  los datos del alumnado, y en especial los de salud (categoría especial,
  RGPD art. 9), viven solo en memoria durante la tarea, nunca se guardan en
  el almacenamiento de la extensión, nunca se registran ni se envían a ningún
  sitio; solo salen en el PDF cuando el docente lo descarga. El repositorio
  publicado no contiene datos reales: fixtures sintéticos. Protocolo de
  capturas (L3): el propietario anonimiza el HTML antes de entregarlo; el
  orquestador no lee capturas sin anonimizar.
- **S7** Peticiones por alumno a varias pantallas: en segundo plano, solo GET
  a Séneca (RF-15, RP-07), a ritmo moderado y con reintentos acotados
  (RF-19), con progreso y opción de cancelar, y parada clara si caduca la
  sesión (RF-18).

## Tasks

| ID | Spec | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1, S4 | maquetas de la navegación por pantallas (gentle-design); elección del propietario | pendiente |
| T2 | S1, S2 | implementar la navegación por pantallas (inicio → grupos → grupo → informe) | pendiente |
| T3 | S3 | propietario: mapa de menús de Séneca de cada dato y capturas en `fixtures-entrada/` | pendiente |
| T4 | S3, S6 | adaptadores por pantalla con fixtures sintéticos y tests | pendiente |
| T5 | S5 | Typst en la extensión (investigación, CSP/WASM, justificación RP-06) y plantilla inicial | pendiente |
| T6 | S2, S3, S6, S7 | orquestación por alumno, progreso/cancelar, PDF y descarga (RF-20, RF-21) | pendiente |
| T7 | — | prueba en vivo del propietario | pendiente |

## Log

- **L1** (verbatim): «Ahora vamos con la siguiente gran funcionalidad. Una vez
  que tenemos los grupos cargados podemos hacer clic sobre uno y elegir varios
  opciones de informe, por ahora vamos con "Informe inicial". Dado que la
  extensión va a tener varias acciones de elegir, una opción dentro de otra,
  quizás habria que rediseñar el estilo de desplegble hacaia abajo y
  sustituirlo por entrar a las opciones de dentro de la opción seleciconada
  con un botón de volver para volver a la pantalla anterior. Como si fueran
  distintas pantallas»
- **L2** Respuestas del propietario: contenido del informe (S3, verbatim);
  «Sí, maquetas primero (recomendado)»; «PDF con Typst desde ya (RF-16)».
- **L3** (verbatim): «Todo solo en memoria, nada va a viajar a Internet, cuando
  me solicites HTML de paginas me encargaré de anonimizarlos»
