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
  Precisión (verbatim del propietario, L19): «Nota media hay que calcularla con la informacion que extraigamos del expediente, no te la da calculada».
  Nota media y último curso (L31, L37, L49, interpretación de L49):
  - En el detalle del expediente (`RegDetExpEle`), cada curso y año académico
    trae «Estado de matrícula»: «Repite», «Promociona» u «Obtiene Título»
    (fin de 4ESO / 2.º Bach.; 6.º de Primaria termina en «Promociona»).
  - Curso superado = curso cuyo año tiene «Promociona» u «Obtiene Título».
    «Último curso realizado» = el curso superado más reciente.
  - ESO, Bachillerato y Primaria: la media es la de las materias del año con
    «Promociona»/«Obtiene Título»; los años «Repite» de ese curso no cuentan.
  - FP (ciclos): un año «Repite» guarda las aprobadas y las suspensas se
    cursan el año siguiente; el curso se supera al llegar «Promociona», año en
    que solo salen las materias reevaluadas. La media del curso junta todos
    los años de ese curso hasta el de «Promociona»: por materia, la nota más
    reciente (última convocatoria del último año en que aparece).
  - Por materia cuenta la última convocatoria; las no numéricas no cuentan;
    dos decimales con coma.
  - Si la enseñanza actual no tiene ningún curso superado (está en su primer
    curso, aunque lo repita), se usa la nota media de Séneca de la enseñanza
    anterior («Notas medias», fila «sin religión», valor final o, si está
    vacío, el calculado; L27/L37), y «Último curso realizado» es el último
    curso superado de esa enseñanza anterior.
  - Repetidor: el curso actual ya aparece en un año anterior con «Repite».
  - Sin dato: «—» (RF-17).
  Expediente (L48): cada fila de estudios muestra el año académico de
  finalización = el de la última entrada de su detalle; la enseñanza actual,
  «En curso».
  Historial: L20 (media de toda la enseñanza anterior) quedó sustituida por L25
  y L29.
  Ampliación (verbatim del propietario, L13): «En el informe inicial hay que sacar también la foto de cada alumno que se puede conseguir desde su ficha».
  Estructura por alumno (L40, verbatim del propietario): «En el informe que se
  genere se debe de incluir por cada alumno:
  _ Una parte de datos personales con su foto, nombre completo, edad,
  localidad, municipio y si está emancipado o no
  - Una parte de datos médicos con la información que proceda, si no tiene
  datos médicos en Séneca se indica que no hay información
  - Una parte de datos académicos donde se indique su expediente académico
  resaltando el último curso que realizó con el centro donde lo cursó y su
  nota media. Si hizo un ciclo formativo o un bachillerato que se indique la
  especialidad donde lo hizo. Si hizo algún ciclo, bachillerato, universidad y
  no tituló que se indique y se resalte también». Sustituye a «datos médicos
  solo si presenta algo»: la parte médica siempre aparece.
- **S4** Decisión del propietario (L2): maquetas visuales de la navegación por
  pantallas antes de implementarla; el propietario elige una.
- **S5** Decisión del propietario (L2): PDF con Typst desde ya, compilado
  dentro de la extensión (RF-16), con una plantilla empaquetada y versionada;
  solo datos extraídos, lo ausente se muestra «—» (RF-17).
- **S6** Privacidad (RP-04, RP-05, S6 y L23 de la funcionalidad anterior):
  los datos del alumnado, y en especial los de salud y la foto (categoría especial,
  RGPD art. 9), viven solo en memoria durante la tarea, nunca se guardan en
  el almacenamiento de la extensión, nunca se registran ni se envían a ningún
  sitio; solo salen en el PDF cuando el docente lo descarga. El repositorio
  publicado no contiene datos reales: fixtures sintéticos. Protocolo de
  capturas (L3): el propietario anonimiza el HTML antes de entregarlo; el
  orquestador no lee capturas sin anonimizar.
- **S7** Peticiones por alumno a varias pantallas: en segundo plano, solo GET
  a Séneca (RF-15, RP-07), a ritmo moderado y con reintentos acotados
  (RF-19), con progreso y opción de cancelar, y parada clara si caduca la
  sesión (RF-18). Mientras se genera, la pestaña del informe muestra un aviso
  fijo (L58): «No cierres la pestaña de Séneca ni navegues por ella hasta que
  termine: el informe lee los datos a través de ella. Puedes seguir usando
  otras pestañas.»

- **S8** (verbatim del propietario, L10): «Importante: La carpeta de tests con las fixtures en html yo no la subiría por si en algún momento se escapa ahí información confidencial». Ningún HTML de
  pantallas de Séneca (ni anonimizado) se sube al repositorio: `tests/fixtures/`
  queda ignorada y fuera del índice; los tests construyen sus tablas con un
  generador en código y datos inventados; las capturas anonimizadas se usan
  solo en local.

## Tasks

| ID | Spec | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1, S4 | maquetas de la navegación por pantallas (gentle-design); elección del propietario | 7728916 · elegida la 01 (L8) |
| T2 | S1, S2 | implementar la navegación por pantallas (inicio → grupos → grupo → informe) | 660c6ce · falta prueba en vivo |
| T3 | S3 | propietario: mapa de menús de Séneca de cada dato y capturas en `fixtures-entrada/` | cerrada (L27) |
| T4 | S3, S6 | adaptadores por pantalla con fixtures sintéticos y tests | hecha (L38) |
| T5 | S5 | Typst en la extensión (investigación, CSP/WASM, justificación RP-06) y plantilla inicial | hecha (L43) |
| T6 | S2, S3, S6, S7 | orquestación por alumno, progreso/cancelar, PDF y descarga (RF-20, RF-21) | pendiente |
| T8 | S8 | generador sintético para los tests, `tests/fixtures/` ignorada y fuera del índice | 900af89 |
| T9 | S6, S8 | sugerencias de la revisión (L11): R3-002, R3-003, R2-001 y la guarda S8 también para .html | 7efad14 |
| T10 | S6, S7 | diagnóstico en vivo, solo GET y solo local: ¿responde Séneca a lista, ficha, expediente y notas medias por GET? (L28) | cerrada (L36) |
| T7 | — | prueba en vivo del propietario | superada (L57) |
| T11 | S7 | aviso fijo en la pestaña del informe: no navegar ni cerrar Séneca mientras se genera (L58) | ver L58 |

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
- **L4** Maquetas de la navegación por pantallas (T1, S1, S4) en
  `design/navegacion-pantallas/`. Las tres muestran el mismo flujo de 4
  pantallas —Inicio, Alumnado, Grupo e «Informe inicial»— a tamaño real
  (320 × 560 cada una) y con 8 grupos sintéticos (S6: `1ESOA - MATE1` …
  `4ESOY - MUSI1`). Direcciones y compromiso de cada una:
  `01-cabecera-volver.html`, cabecera con «← Volver» y título (lo más simple y
  lo que menos alto gasta; a cambio la profundidad no se ve hasta recorrerla y
  subir dos niveles pide dos pulsaciones); `02-ruta-de-migas.html`, ruta
  completa donde cada miga vuelve a su nivel (salta dos niveles de una vez; a
  cambio come alto y un nombre de grupo largo la envuelve a dos líneas);
  `03-barra-inferior.html`, barra fija con «← Volver» e «Inicio»
  (volver siempre en el mismo sitio; a cambio quita 61 px al contenido).
  Incluye, dentro de la pantalla de «Informe inicial», su estado en curso
  («Generando el PDF · Alumno 7 de 26…» y «Cancelar», S7), una explicación de
  una frase de lo que incluye el informe (S3) y la nota de privacidad (S6).
  Sistema de diseño sincronizado de `extension/popup.css`, en solo lectura, en
  `design/system.md` y `design/system.html`. Queda pendiente la elección del
  propietario (S4); hasta entonces ninguna de las tres es la definitiva.
- **L5** (verbatim): «Es cierto que todavía no hay un diseño especificado, deberíamos
  de definirlo siguendo las directrices que di al inicio de que sea fácil de
  utilizar e intuitivo para todas las edades (menores no, hay que tener en
  cuenta que son docentes, que están trabajando)»
- **L6** Sistema de diseño **propuesto** (pendiente de aprobación) para
  docentes adultos, trabajando y con prisa, en `design/system.md` (y dibujado
  en `design/system.html`), y maquetas de `design/navegacion-pantallas/`
  rehechas con él. Lo que fija la propuesta: cuerpo a 18 px y **nada por debajo
  de 14 px** (escala 14/16/18/22/26, interlineado 1,55 en el cuerpo); contraste
  **medido** (todos los textos a AAA 7:1 o más; `--linea` solo decorativo;
  bordes de control ≥3:1); escala de espacio 4/8/12/16/24/32/48 con **8 px
  mínimo entre objetivos**; objetivos 44 px mínimo, 48 secundarios, 56 la
  acción principal, 68 la fila de grupo; **una acción principal por pantalla**
  y cinco formas de control (principal, secundaria, terciaria, deshabilitada
  con motivo en texto, destructiva con confirmación propuesta); «← Volver»
  siempre con ese rótulo, ≥44 px, primero en el tabulador, ausente solo en
  Inicio, y el título de la pantalla como ubicación; reglas de español llano y
  errores que dicen qué pasó, qué hacer y qué no se ha perdido; los cuatro
  estados de RU-04 (listo, trabajando con progreso y cancelar, resultado con
  vista previa y descarga, error con reintento) más vacío y sesión caducada,
  dibujados en `design/system.html`; foco de 3 px con hueco blanco de 2 px;
  movimiento reducido a color y 120 ms; tamaño de texto Normal/Grande/Muy
  grande por raíz (16/20/24 px) y panel de 320 px de ancho con alto natural
  hasta 580 px.

  **Decisión de RU-02 propuesta:** quitar la pantalla «Alumnado» y listar los
  grupos en Inicio; la pantalla del grupo reúne la explicación (S3), la
  privacidad (S6) y sus estados, así que «Informe inicial» se descarga en
  **3 clics**: grupo (1) → «Informe inicial» (2) → «Descargar PDF» (3). Las tres
  direcciones cumplen (3 clics cada una) y el flujo anterior de 4 pantallas
  quedaba en 4: por eso se descarta. Con «Recientes» (RF-06) bajaría a 2.

  Maquetas actualizadas: cada una muestra 1 pantalla y 3 estados (Inicio con
  los 8 grupos sintéticos; Grupo listo, trabajando y resultado), con el mismo
  contenido y solo distinto sitio de «Volver»: `01-cabecera-volver.html`,
  `02-ruta-de-migas.html` y `03-barra-inferior.html`. Pendiente de decisión del
  propietario: aprobar el sistema, elegir dirección, confirmar si «Olvidar
  todo» lleva confirmación (RP-08 pide borrado instantáneo) y confirmar que los
  grupos se listan en Inicio en lugar de en una pantalla «Alumnado».
- **L7** Decisiones del propietario sobre la propuesta de diseño: grupos en Inicio
  (verbatim: «Ahora mismo podemos mantener grupos pero hay que tener en cuenta
  que si más adelante implementamos una funcionalidad que no depende de los
  grupos de tu alumnado entonces habría que incuir una pantalla antes»);
  «Olvidar todo» con confirmación (RP-08 se precisa en REQUISITOS); ajuste de
  letra Normal / Grande / Muy grande (RU-06) como preferencia local. Dirección
  de navegación: pide opinión justificada antes de elegir.
- **L8** Elección del propietario tras la opinión justificada del orquestador:
  `design/navegacion-pantallas/01-cabecera-volver.html` («Cabecera con
  «Volver»») es la elegida; `02-ruta-de-migas.html` y `03-barra-inferior.html`
  quedan como alternativas. Reglas añadidas: cabecera fija al desplazar y
  enlace «Inicio» solo si algún día hay más de dos niveles. Traspaso a T2.
- **L9** T2 en 660c6ce (109/109). «Olvidar todo» borra también la preferencia de tamaño
  de texto, porque RP-08 dice «cualquier dato»; si el propietario prefiere
  conservarla, hay que cambiar RP-04/RP-08 y el test.
- **L10** (verbatim): «Importante: La carpeta de tests con las fixtures en html yo no la subiría por si en algún momento se escapa ahí información confidencial»
- **L11** Revisión `review-4250118de14a7e28` (T2+T8, desde a613706): pidió corregir
  R3-001 («la pantalla del grupo muestra 0 alumnos», hallazgo inferido). No se
  reproduce: las filas de Inicio vienen de `vistaDesdeCarga` e incluyen
  `alumnos`; se fijó con un test (363b5d1). El validador rechazó la corrección
  → estado `escalated`, parada terminal. Comprobación pendiente en vivo (T7).
  Sugerencias no bloqueantes reales: R3-002 («Olvidar todo» oculto si solo hay
  tamaño de texto guardado), R3-003 (confirmación colgada al abrir un grupo
  con ella abierta), R2-001 (clave `inicioTitulo` duplicada), R1-guard-solo-js
  (la guarda S8 no detecta un .html suelto), R1-fixture-historial (fixture
  sintético en el historial público).
- **L12** (verbatim) «Si, arregla las sugerencias que comentas» → T9. Las capturas
  `mis-alumnos-y-alumnas-1..5` aún tienen restos (usuario, tokens, posible DNI,
  correo, teléfonos, campos con valor, imágenes): se pide al propietario que
  los revise antes de leerlas (T3 sigue bloqueada).
- **L13** (verbatim): «En el informe inicial hay que sacar también la foto de cada alumno que se puede conseguir desde su ficha». La foto es dato personal de un menor:
  mismas reglas que los datos de salud (S6). T9 cerrada en 7efad14 (127/127).
- **L14** Capturas corregidas por el propietario (verbatim): «Ya he arreglado los
  problemas, algunos eran falsos positivos porque eran ids internos y no dni,
  telefonos o emails. En cuanto a las fotos las he sacado de las capturas 2, 3
  y 4. La 5 no es la ficha, es el expediente, las fichas son la 3 y la 4 y la
  foto sale en las clase class=" foto-ficha"».
- **L15** (verbatim): «Ten en cuenta que puede no ser necesario navegar por las
  5 pantallas para llegar a la información, al final lo importante es llegar a
  la ficha del alumno y al expediente académico para conseguir lo que nos
  interesa»
- **L16** Mapa estructural (copias tapadas en temporal, ya borradas). Incidente:
  la copia tapada aún contenía nombre del docente, centro, fecha de nacimiento,
  nombre de pila, texto médico libre, residencia y centros del expediente; el
  explorador los vio sin reproducirlos. Lección: antes de analizar, tapar
  también `value`/`title`/texto de campos y celdas, no solo identificadores.
  Hallazgos: la ficha (3/4) trae en un solo documento todos los campos y la
  pestaña médica (`NOMBRE_ALUM`, `APELLIDO1/2_ALUM`, `FECHA_NACIMIENTO`, `EDAD`,
  `L_EMANCIPADO` checkbox, `MUNICIPIO_ALUM`/`LOCALIDAD_ALUM` select, radios
  `L_RESPUESTA_1..4` + `T_RESPUESTA_1..5`, foto `img#B_FOTO.foto-ficha`,
  `HAY_FOTO`); el expediente (5) da Centro/Estudios/Estado (Titula/No titula/*)
  por fila con `C_ANNO`; la nota media está en otra pantalla (`notamedia()`)
  no capturada. Se llega por `showOpciones(n)` → `detalle()`/`expediente()` con
  parámetros `X_MATRICULA`, `X_ALUMNO`, `X_GRUALUPROMAT` (`OpEmergenteN`), y la
  lista del grupo sale del select `X_OFERTAMATRIG` (texto con el formato de
  nuestras etiquetas). Esas funciones están en módulos JS externos y los
  formularios son `method="POST"`: posible conflicto con RP-07 (solo GET).
- **L17** (verbatim): «Los grupos se seleccionan de la captura 1 en un desplegable
  y al seleccionarlos pasa directamente a la captura 2. El formato que tiene un
  grupo es el mismo que en el menu de "Grupos de alumnos/as" "Alumnado de"».
  Consecuencia: el grupo guardado se casa con la opción de `X_OFERTAMATRIG`
  por su texto (misma forma que «Alumnado de», `partirAlumnadoDe` reutilizable).
- **L18** `RegMisAlu.js` (código de Séneca, sin datos personales, 6767 bytes) entregado por
  el propietario en `fixtures-entrada/js/`. Navegación por código de pantalla:
  `salto = top.inferior.menu.llamada(CODIGO, parametros, false)` y
  `top.Navegacion.cargarPagina(salto)`. Códigos: lista `RegMisAlu`
  (`X_OFERTAMATRIG`, `C_ANNO`); ficha `DatPersAlum` (`ALU_UNI`, `C_ANNO`,
  `NOMBRE_PARAMS_ADICIONALES_` + `OpEmergenteN`: `X_MATRICULA`, `X_ALUMNO`,
  `PROFESOR_TUTOR`, `X_GRUALUPROMAT`, `HEREDAR_ACC`, `NUM_FILA`); expediente
  `RegExpEleTipExp` (`OpEmergenteN`). `ALU_UNI=S` si el valor de
  `X_OFERTAMATRIG` contiene «-». Falta: cómo `llamada` convierte el código en
  URL y si `cargarPagina` usa GET (librerías comunes de Séneca), y el módulo
  del expediente con `notamedia()`.
- **L19** (verbatim): «Nota media hay que calcularla con la informacion que extraigamos del expediente, no te la da calculada». La nota media la calcula la extensión con
  las notas del expediente; criterios de cálculo pendientes del propietario.
- **L20** Respuestas del propietario: «Media completa de la última enseñanza
  (primeria, eso, bachillerato, gm, gs...)»; «No cuentan en la media»; «Dos
  decimales (7,45)». Falta la captura de la pantalla con las notas por materia
  y curso de esa enseñanza (detalle del expediente).
- **L21** `DatPersAlum.js` (código de la ficha, sin datos personales; 3 cifras
  largas = códigos de tipo de custodia). Foto: la escribe el servidor en
  `img#B_FOTO` (src) con `HAY_FOTO` S/N; `subirFoto()`/`DetFotAlu` es para
  CAMBIARLA (prohibido). Los campos de la ficha y la pestaña médica vienen en el
  HTML de `DatPersAlum`; `NvDatPersAlum.jsp` y `LPaisProMunLoc.jsp` son
  validaciones/modificación (prohibidos, RP-07). `imprimir()` → `NVDetInfFicAlu`
  (versión imprimible, no necesaria). Ruta del src de la foto: a ver en vivo.
- **L22** `menuEmergente.js`, `menuV2.js`, `navegacion2.js` (código común de Séneca; el
  único correo es el autor de una librería y la cifra larga un aleatorio).
  `llamada(pagina, params, false)` solo construye la URL:
  `../acciones/<codPaginas[pagina]>?<params>&rndval=<aleatorio>` (no pide nada;
  `codPaginas` viene de la página, `ID_COD_PAGINAS`). `cargarPagina` →
  `_d_cargarPagina`: pasa los parámetros a `FormData`, añade
  `TIPO_RECARGA_PAGINA_=P` y `CARGA_AJAX_=S` y hace **`$.ajax POST`** a la ruta
  compuesta por `componerURLContexto`. Es decir, Séneca navega incluso para
  leer con POST: conflicto con RP-07 (solo GET). Plan: probar en vivo si
  `acciones/<código>` responde igual por GET (como ya hizo `menus/<token>` con
  los grupos) antes de plantear cambiar RP-07.
- **L23** `RegExpEleTipExp.js` (sin datos personales). Recorrido completo por
  alumno, cada paso = `acciones/<codPaginas[NOMBRE]>?parámetros` (Séneca usa POST,
  L22): (1) `RegMisAlu` con `X_OFERTAMATRIG`=<valor de la opción del grupo> y
  `C_ANNO` → lista con `OpEmergenteN` por alumno; (2) `DatPersAlum` con
  `ALU_UNI`, `C_ANNO`, `NOMBRE_PARAMS_ADICIONALES_` + `OpEmergenteN` → ficha
  (campos, pestaña médica, `img#B_FOTO`); (3) `RegExpEleTipExp` con
  `OpEmergenteN` → filas Centro/Estudios/Estado con su `OpEmergente`
  (`X_TIPOEXP`, `PRUACC`, `C_ANNO`…); (4) `RegDetExpEle` (o
  `RegDetExpElePruAcc` si `PRUACC=1`) con `X_ALUMNO` + `OpEmergente` de la
  fila de la última enseñanza anterior a la actual → notas para la media.
  `notamedia()` → `RegNotaMediaExpAlu` (no da la media calculada, L19).
  Falta: captura anonimizada de `RegDetExpEle` y diagnóstico GET en vivo.
- **L24** (verbatim): «Y por cierto si hay un menu donde se puede ver la nota
  media, no me había percatado, te paso el html y el js». Corrige L19: la
  pantalla `RegNotaMediaExpAlu` (`notamedia()`) muestra la nota media; pendiente
  de ver su HTML/JS y de que el propietario decida si se lee de ahí o se calcula.
- **L25** Decisión del propietario: «La de Séneca (recomendado)»: la nota media se
  lee de `RegNotaMediaExpAlu`; no se calcula. Ya no hace falta la captura de
  `RegDetExpEle`; sí el HTML anonimizado y el JS de «Notas medias».
- **L26** Captura 6 («Notas medias», `RegNotaMediaExpAlu`), analizada sobre copia
  tapada estricta (valores, títulos y celdas tapados; ya borrada): cabecera
  `T_ALUMNO` y `D_TIPOEXP` (enseñanza), y una `table.TableData` con columnas
  «Nota media» | «Valor calculado (por el Sistema)» | «Valor final (indicado
  por el usuario)», una fila por media. No hace falta su JS. Pendiente:
  qué valor usar.
- **L27** Decisión del propietario: «El final; si está vacío, el calculado
  (recomendado)». T3 cerrada: mapa completo (L18, L21-L23, L26).
- **L28** Siguiente paso técnico: diagnóstico en vivo (T10) del recorrido de L23
  por GET para un alumno de un grupo cargado. Informa solo de estructura
  (estado HTTP, campos y tablas encontrados, recuentos), nunca de valores, y
  solo en el panel (S6). Si algún paso no responde por GET, se plantea al
  propietario ampliar RP-07 a POST de solo lectura.
- **L29** (verbatim): «Una cosa ques e me ha olvidado comentar en el expediente es que
  en el nivel en el que se encuetra el alumno, si no ha terminado, no da el
  cálculo de nota media. Por ejemplo el alumnado de 4ESO no tiene nota media de
  toda la ESO porque para ello debe de haber terminado y titulado. En ese caso sí
  hay que entrar dentro del expediente y coger el curso anterior cursado (en
  este ejemplo sería 3ESO) y calcular su media». Reabre el cálculo (L20) y la
  captura de `RegDetExpEle`.
- **L30** Captura 7 (`RegDetExpEle`, «Detalle del expediente electrónico»), solo
  recuentos y cabeceras: `T_ALUMNO`, selects «Estado materias»/«Mostrar», una
  `table.TableData` con columnas Tipo de expediente | Curso | Año académico |
  Estado de matrícula | Centro | Grupo de materias | Materias | Convocatoria |
  ACS | Calificaciones. Agrupación por `rowspan` (cols 0-4); una fila por
  materia (cols 5-9). Cursos en orden ascendente de año; calificaciones
  enteras; el curso actual sale sin calificar; un curso puede tener dos
  matrículas en el mismo año (una sin notas) y varias convocatorias.
- **L31** Decisiones del propietario: «Mixta (recomendado)» (1.º de enseñanza →
  nota media de Séneca; resto → media calculada del curso anterior cursado);
  repetidores (verbatim): «El año anterior y en el informe habrá que resaltar
  que es repetidor»; convocatorias: «La última convocatoria (recomendado)».
- **L32** T10: verificador independiente (149/149, un bloqueo: la forma del src de
  la foto dejaba ver nombres cortos; corregido con lista blanca en `adc571a`).
  Revisión nativa `review-782c76fc83eec753` sobre `0dd69e2..b3c8b56`: una
  corrección R3-001 (el valor de `OpEmergenteN` se añade tal cual, como Séneca,
  sin `OpEmergenteN=` delante; `b3c8b56`), luego aprobada y cerrada.
  Pendientes posteriores (no bloquean): R1 (`result.error` sin tapar en el
  objeto devuelto, hoy no se muestra), R3-002 (caracteres no ASCII sueltos en
  la forma del src), R3-003 (`fetch` sigue redirecciones: valorar
  `redirect: "manual"` en `sondear`). Falta la prueba en vivo del propietario.
- **L33** Prueba en vivo de T10 (propietario, sin datos del alumnado): Séneca
  responde por GET a lista, ficha, expediente y notas medias (HTTP 200); la
  vista del profesor no cambia. Las direcciones de `llamada` llevan además
  `N_V_`, `COD_PAGINA_ANTERIOR`, `TIEMPO_PAGINA_ANTERIOR(_CON_BOTONERA)`. Lista:
  29 filas `menuContextual` / 28 `OpEmergente` (una fila es cabecera). Ficha:
  16/16 campos; la foto la sirve un `.jsp` (src relativo con consulta). RP-07 se
  mantiene: no hace falta POST. Abierto: el expediente del primer alumno (1SMR)
  trae 1 fila y «Notas medias» no muestra tabla para ella; falta saber si esa
  fila es la enseñanza actual (sin media) o si faltan parámetros.
- **L34** (verbatim): «El primer alumno de SMR al cargar el expediente tiene 5
  filas de datos, en la ultima fila se enuentra lo que está cursando ahora y,
  por lo tanto, no tiene nota media (es el grado medio que está cursando) en la
  fila superior se encuentra la ESO que sale como "Titula" por lo que sí se
  podría acceder a su nota media». Causa (recuento sobre la captura 5, sin
  valores): la `table.TableData` tiene cabecera + 5 filas `tr.menuContextual`
  y los `OpEmergente1..5` están FUERA de la tabla, numerados por orden de fila
  (como `OpEmergente" + registro` en `RegExpEleTipExp.js`), con `X_TIPOEXP`,
  `PRUACC`, `C_ANNO`, `HEREDAR_ACC`, `NUM_FILA`. El diagnóstico los buscaba
  dentro de cada `<tr>` y vio 1 fila. Se corrige emparejando fila N con
  `OpEmergenteN` y excluyendo la cabecera en los recuentos.
- **L35** Corrección L34 en `8d5a8a5` (filas de datos = `tr` con `<td>`; fila k ↔
  `OpEmergentek`; si ninguna fila es anterior al curso actual, se dice y no se
  pide «Notas medias»). 153/153. Evaluación: riesgo medio, revisión nativa no
  debida. Falta repetir la prueba en vivo.
- **L36** Segunda prueba en vivo de T10 (propietario): recorrido completo
  validado por GET. Lista 28/28, ficha 16/16, expediente 5 filas con 5 C_ANNO,
  se elige la fila 4 (la anterior a la actual) y «Notas medias» trae la tabla
  con 2 filas; la vista del profesor no cambia. T10 cerrada. Abierto: cuál de
  las 2 filas de «Notas medias» va al informe.
- **L37** (verbatim): «Viene una fila con religion y otra sin religion, en la ESO
  la media se da de las dos formas aunque se suele considerar la de "sin
  religion", te pongo el html para que veas como es. Es la captura 8».
  Captura 8 (`mis-alumnos-y-alumnas-8-religion.html`, solo formas): 1 tabla,
  fila 1 con religión y fila 2 sin religión; «Valor calculado» con punto y dos
  decimales; «Valor final» vacío. Regla: fila cuya etiqueta contiene «sin» y
  «religión»; si no hay, la única fila; con coma en el informe.
- **L38** T4 (adaptadores puros, `extension/seneca/informe-datos.js`, 164/164).
  Mapa médico comprobado en la captura 4 (solo etiquetas de pregunta):
  `L_RESPUESTA_1` ¿Padece alguna enfermedad?, `_2` ¿Sigue algún tratamiento
  periódico?, `_3` ¿Presenta alergia a medicamentos?, `_4` ¿Presenta
  intolerancias alimenticias?; `T_RESPUESTA_n` = «Especificar en caso
  afirmativo». Cada pregunta tiene dos `label for` (pregunta y «Sí»): vale la
  primera. `T_RESPUESTA_5` «Observaciones médicas» no se pidió en S3 y no se
  usa (minimización).
- **L39** Investigación T5 y decisiones del propietario. `@myriaddreamin/typst.ts`
  0.7.0 no vale con CSP estricta (`new Function` en `loadFonts`, y fuentes por
  CDN); se usa el compilador wasm-bindgen directo
  `@myriaddreamin/typst-ts-web-compiler` 0.7.0 (Apache-2.0, Typst 0.14.2):
  `.mjs` ~60 KB + `.wasm` ~28 MB, fuentes añadidas con `add_raw_font`, datos con
  `set_inputs`, fotos con `map_shadow`. CSP: `script-src 'self'
  'wasm-unsafe-eval'` (Firefox ≥102, Chrome ≥97). Decisiones: «Sí, incluir
  Typst (recomendado)»; «En una pestaña propia (recomendado)» (el informe se
  genera en una pestaña de la extensión con progreso y Cancelar, porque el
  panel se cierra al perder el foco); «Libertinus Serif (recomendado)» (OFL,
  normal y negrita).
- **L40** Nueva estructura del informe por alumno (verbatim en S3): datos
  personales, datos médicos (siempre, con «no hay información» si no hay) y
  datos académicos (expediente; resaltar el último curso realizado con su
  centro y nota media; especialidad de ciclo/bachillerato; resaltar las
  enseñanzas no tituladas). T5 (plantilla) y T4 (adaptadores) se reabren
  para esto.
- **L41** Propietario: la columna «Estudios» del expediente solo dice
  «Bachillerato» o «Ciclo»; la especialidad está en otro sitio (pendiente de
  captura). La revisión nativa `review-e1cd458a4b37f4cf` (rango
  `edfc18c..dbd2f16`, código de T5 sin el motor de terceros, que no cabía)
  pide R3-001: aplicar L40 en la plantilla. Se aplica con el campo
  `especialidad` en datos y plantilla («—» hasta localizar su origen).
- **L42** (verbatim): «Viene dentro del detalle del expediente en un campo que
  pone Curso». La especialidad es la etiqueta «Curso» de `RegDetExpEle` (L30).
- **L43** T5 cerrada. Verificador independiente (bloqueo `new Function` bajo CSP,
  corregido en `58333f5` con sustituto de lista blanca). Revisiones nativas:
  `review-e1cd458a4b37f4cf` (código propio, corrección R3-001 = estructura L40
  en `92a9d2e`, aprobada) y `review-1a2f4d78a83b5ea7` (commit del motor de
  terceros `edfc18c`, en worktree aparte, aprobada). Avisos resueltos en
  `42691f4`: compilaciones en cola, sustituto reentrante y sin `cause` en los
  errores. Avisos informativos restantes: la CSP wasm vale para todas las
  páginas de la extensión; confianza en el binario = hashes fijados.
- **L44** T6 implementada (`41f0e1b` bytes GET, `d827890` pestaña y orquestación,
  `74a512f` avisos). Verificador independiente: sin bloqueos; avisos A3 (solo 4
  pantallas obligatorias, el detalle degrada a «—»), A4 (año = primer grupo
  de 4 cifras), A5 (mensaje fijo si falla la compilación) resueltos; al
  hacerlo apareció un fallo real (la página guardaba las direcciones por
  nombre de pantalla y la orquestación las leía por clave). Abiertos para la
  prueba en vivo: A1 (PDF parcial si caduca la sesión, RF-18), A2 (descarga
  automática al terminar), direcciones de `RegDetExpEle(PruAcc)` en vivo.
  224/224.
- **L45** (verbatim): «Si la sesión de Séneca caduca en mitad no se descarga el
  pdf parcial, se avisa al usuario que no se ha podido generar el pdf porque
  la sesión a caducado y que vuelva a intentarlo. El pdf debe de descargarse
  solo al terminar». Cierra A1 (sin PDF parcial; aviso reformulado) y A2
  (descarga automática al terminar, ya era así).
- **L46** Revisión nativa de T6 `review-ded989ccbdd70411` (rango `41f0e1b..2b8ee6e`)
  aprobada; avisos pendientes: R3-001 (fallo de red en la lista rechaza en vez
  de devolver error estructurado), R3-002 (fallo de un detalle opcional vacía
  todo el alumno en vez de degradar), R3-003 (Cancelar no corta la
  compilación), R3-004 (sin test del mapeo de direcciones de la página).
  Prueba en vivo del propietario: «Generar PDF» salía siempre desactivado
  porque la fila de Inicio (`alumnado-vista.js`) no llevaba `grupo`/`materia`;
  corregido con test del camino completo.
- **L47** (verbatim, prueba en vivo): «La foto no sale en el documento / Por otro
  lado cada sección debe de diferenciarse mejor, se usa el mismo tipo de texto
  para Datos personales que para el campo Edad / En los datos académicos en el
  apartado de Centro sale vacío, en Estudios sale el centro, Especialidad sale
  vacía y en Estado salen los Estudios». Causa del desplazamiento (cabeceras de
  la captura 5): la tabla es Seleccionar (checkbox) | Centro | Estudios |
  Estado; el adaptador leía por posición 0/1/2. La especialidad dependía de
  reconocer ciclo/bachillerato en Estudios. Foto: src real anonimizado en las
  capturas; HAY_FOTO=S.
- **L48** (verbatim): «por otro lado en los estudios debe de aparecer el año
  academico de finalización (que aparece en la última entrada del detalle del
  expediente)».
- **L49** (verbatim): «Por otro lado para calcular las media o el ultimo año
  cursado, hay que ver un expediente si para el año academico el campo "Estado
  Mat" es "Repite" o "Promociona". Si aparece repite en el caso de FP se
  guardan solo las notas aprobadas y las notas suspensan deben de cursarse en
  el siguiente año académico, y hasta que no aparece como "Promociona" no se da
  ese curso por superado y se puede calcular la media de las notas. Pero en lla
  parte de Promociona pueden solo aparece revaluadas las "Materia" que se
  suspendieron, el resto mantienen la nota anterior. En el caso de ESO y
  Bachillerato se repite con todo por lo que solo el año academico del curso
  escolar que tenga el "Estado Mat" en Promociona es el válido. Para los
  últimos cursos de la enseñanza (4ESO, 2 bach) cuando termina en el campo
  Estado Mat aparece Obtiene Titulo. En 6 primaria aparece Promociona».
  Sustituye la regla «curso del año académico anterior» de L31; S3 reescrita.
- **L50** Captura 9 (`mis-alumnos-y-alumnas-9-repite.html`, FP con «Repite»; solo
  recuentos; la cifra tipo teléfono del control es parte de un UUID interno):
  curso C1 año 1 «Repite» con 8 materias todas con nota numérica; C1 año 2
  «Promociona» con 9 materias (8 repetidas + 1), 2 numéricas, 6 vacías
  (conservan la nota anterior) y 1 no numérica, 2 convocatorias; curso actual
  C2 con estado vacío y sin notas. Confirma la regla de FP de S3: por
  materia, la nota numérica más reciente de los años del curso.
- **L51** (verbatim, prueba en vivo): «Sigue sin salir la foto, no sé por qué. Hay
  casos que pone "No titula, no tituló" y el año académico es este año, eso es
  porque lo está cursando. No siempre la última fila es la que está cursando.
  Hay algunos que en la última fila le salen estudios de E.O.I que realizaron
  en 2024 y les sale en curso simplemente porque es la úlltima fila». Regla:
  fila en curso = la de año académico actual (el C_ANNO de la lista del grupo),
  sin marca «No titula»; si hay varias, la enseñanza principal es la que no es
  de régimen especial (E.O.I./Idiomas, Música, Danza, Artes, Deportivas). Foto:
  pendiente de la línea «foto:» del diagnóstico.
- **L52** (verbatim): «En la ficha del alumno la foto tiene la etiqueta img con el id
  "B_FOTO" / El src de la foto parece una ruta relativa, puede ser eso? es:
  "src="alumnos/VerFotAlu.jsp?FOTO=..."» + diagnóstico: «foto: ✖ No se pudo pedir la
  pantalla de Séneca (aBase64 is not defined)» + «los colores del informe, al
  iguakl que los de la extensión, que sean los colores corporativos de Séneca
  (tonos de azul)». Causas: (1) la función inyectada `leerBytes` usa un
  ayudante de fuera de su cuerpo (las funciones inyectadas viajan solas);
  (2) el src relativo se resolvía contra la URL de la ficha
  (`/seneca/acciones/…`) y no contra el documento del marco de Séneca
  (`/seneca/jsp/…`). Colores: falta la hoja de estilos de Séneca.
- **L53** Propietario: «Ya se ve la foto» (L52 confirmado en vivo) y aporta hojas
  de estilos de Séneca en `fixtures-entrada/css/` para los colores.
- **L54** Paleta de Séneca (`fixtures-entrada/css/colores.css`, variables `--tema-*`,
  código público sin datos): primario `#4881a6`, primario oscuro `#2e556d`,
  primario claro `#5b9bd5`, selección `#e8f0fe`, fondo suave `#f5f9fd`, borde
  suave `#c5d2dc`; enlace `#1b7da2`, gris azulado `#58778a`, error `#d63845`.
  Contraste sobre blanco: `#2e556d` 7,96:1 (texto y botones), `#4881a6` 4,2:1
  (solo bordes, franjas y texto grande). Se aplica a extensión, pestaña del
  informe, plantilla y `design/system.md` (L52).
- **L55** (verbatim): «En Séneca se pueden configurar varios temas que hacen que
  cambie la paleta de colores utilizada. Yo tengo el predeterminado que se
  llama "Azul contraste"». La paleta de L54 sale de ese tema (`colores.css`
  empieza por «TEMA AZUL CONTRASTE»). Se fija esa paleta; seguir el tema que
  tenga elegido cada docente queda como posible mejora futura.
- **L56** (verbatim): «En los datos personales de los alumnos que salga también la
  nacionalidad o nacionalidades que tienen». Ficha (captura 3, solo
  estructura): un único desplegable `PAIS_ALUM` con etiqueta «Nacionalidad:»
  (sin `multiple`); `PAIS_ALUM_NAC` («País:») es el país de nacimiento y no se
  usa. Se añade «Nacionalidad» a Datos personales con el texto de la opción
  elegida de `PAIS_ALUM`; una segunda nacionalidad, pendiente de saber dónde
  la muestra Séneca.
- **L57** Prueba en vivo del propietario: «Funciona perfectamente» (T7 superada:
  colores, filas en curso/EOI, media, nacionalidad). Pregunta: por qué la
  pestaña nueva y si puede usar Séneca mientras se genera. Respuesta: L39 (el
  panel se cierra al perder el foco) y RF-15 (peticiones en segundo plano sin
  tocar la vista); usar Séneca a la vez no está probado en vivo.
- **L58** Explicación al propietario: las peticiones salen del marco de la
  pestaña de Séneca con su sesión; cerrarla para todo con aviso (con test);
  navegar por ella a mitad no está probado (el `frameId` puede sobrevivir y
  apuntar a otro documento); la compilación solo congela la pestaña del
  informe. Decisión del propietario: «Avisar y no tocar nada más» → T11,
  aviso fijo en el estado «trabajando» (S7). Blindar el código contra la
  navegación queda como posible mejora.
