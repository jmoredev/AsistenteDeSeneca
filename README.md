# Ayudante de Séneca

> [!WARNING]
> **Proyecto en desarrollo temprano.** La extensión todavía no está lista
> para el uso diario: la mayor parte de lo que describen este documento y
> [`REQUISITOS.md`](REQUISITOS.md) aún no existe, puede cambiar sin aviso y no
> hay ninguna versión publicada en las tiendas de extensiones. Úsala solo
> para probar.

Extensión de navegador (Chrome, Edge, Brave y Firefox) que ayuda al
profesorado de Andalucía con las tareas repetitivas de la plataforma
[Séneca](https://seneca.juntadeandalucia.es/seneca/jsp/portal/): descargar
datos del alumnado, generar informes de evaluación y exportar faltas y
convivencia, todo en uno o dos clics.

**Privacidad primero**: toda la información es sensible (datos de menores).
La extensión funciona 100 % en local, dentro del navegador: sin servidores,
sin telemetría, sin credenciales. Nada sale del ordenador del docente.
Solo lectura: nunca modifica datos en Séneca.

Los requisitos completos están en [`REQUISITOS.md`](REQUISITOS.md).

## Organización del repositorio

- `main` contiene **solo la versión estable verificada**.
- Cada funcionalidad nueva se desarrolla en su propia rama:
  `feat/<nombre>` (funcionalidad) o `fix/<nombre>` (corrección).
- Una funcionalidad se integra en `main` únicamente cuando está terminada y
  comprobada (tests con pantallas sintéticas en verde).
- Commits con formato [Conventional Commits]
  (https://www.conventionalcommits.org/es/): p. ej.
  `feat: exportar lista de clase a PDF`, `fix: detectar sesión caducada`.

## Licencia

Copyright (C) 2025  Ayudante de Séneca.
Este programa es software libre: puedes redistribuirlo y/o modificarlo bajo
los términos de la [Licencia Pública General de GNU](LICENSE) tal como la
publica la Free Software Foundation, versión 3.

Herramienta independiente creada por docentes, sin relación oficial con la
Consejería de Educación de la Junta de Andalucía.

## Cómo empezar (desarrollo)

### Probar la extensión en tu navegador

1. Abre la página de extensiones: `brave://extensions` en Brave,
   `chrome://extensions` en Chrome o `edge://extensions` en Edge. Activa
   **Modo de desarrollador** (interruptor arriba a la derecha). No hace falta
   empaquetar nada: se carga la carpeta tal cual.
2. Pulsa **Cargar descomprimida** y selecciona la carpeta
   `E:\Dev\AsistenteDeSeneca\extension`.
3. Fija el icono: pulsa el icono de la pieza de puzle de la barra y la
   chincheta junto a «Ayudante de Séneca».
4. Abre Séneca con tu sesión iniciada y pulsa el icono de la extensión.
5. Tras cada cambio del código, pulsa el botón de recargar (↻) que aparece
   en la tarjeta de la extensión y vuelve a abrir el panel.

### Probar la extensión en Firefox

Firefox necesita que el manifiesto lleve un identificador
(`browser_specific_settings.gecko.id`): esta extensión usa
`ayudante-seneca@asistentedeseneca.local`, que no es un buzón real y se
mantiene igual en cada versión (AMO lo exige). La versión mínima es Firefox
115 (ESR), que soporta Manifest V3 con `chrome.scripting` y `storage`. No hay
script en segundo plano.

1. Abre `about:debugging#/runtime/this-firefox` y pulsa **Cargar complemento
temporal…**.
2. Selecciona `E:\Dev\AsistenteDeSeneca\extension\manifest.json`.
3. Abre Séneca con tu sesión iniciada y pulsa el icono de la extensión.

### Permisos que pide

- Acceso **solo** a `https://seneca.juntadeandalucia.es/*`: ningún otro host,
  tampoco el resto de `juntadeandalucia.es`.
- `activeTab` y `scripting`: leer en segundo plano la pantalla de Séneca que ya
  tienes abierta, desde su propio marco, sin moverte de ella.
- `storage`: guardar en este navegador solo la carga inicial y el tamaño de
texto elegido (ver más abajo).
- Una **política de seguridad (CSP)** con `'wasm-unsafe-eval'` como único
  permiso adicional: es lo que necesita el compilador de Typst empaquetado para
  generar el PDF dentro del navegador. No se pide `'unsafe-eval'`, ni código
  remoto, ni scripts de terceros que no viajen en la extensión. El compilador
  intenta construir dos funciones desde textos constantes suyos al arrancar; la
  extensión los sustituye por funciones equivalentes de una lista blanca
  cerrada (nunca compila una cadena), así que la política no se relaja (ver
  `extension/vendor/typst/VENDOR.md`).

No pide `tabs`, ni historial, ni acceso a «todos los sitios web», ni permiso de
descargas (todavía no hay descargas).

### Preparar la extensión la primera vez

La primera vez que abras el panel con Séneca, la extensión mostrará
**Preparar la extensión** con el botón **Cargar datos**: hace una carga
inicial leyendo algunos datos de tu cuenta (hoy, tus «Grupos de alumnos/as»)
para no tener que pedirlos a Séneca cada vez. Esos datos se guardan **solo en
este navegador** (`chrome.storage.local`), nunca se sincronizan ni se envían a
ningún sitio, y no incluyen datos personales del alumnado: solo grupo, materia
y número de alumnos. Al terminar, **Inicio** muestra la fecha de la carga y la
lista de tus grupos como «Grupo - Materia» con su número de alumnos;
**Actualizar datos** vuelve a leerlos cuando quieras.

Si desinstalas la extensión, esos datos se borran con ella. También puedes
borrarlos en cualquier momento con **Olvidar todo**, que primero pide
confirmación (**Sí, borrar todo** o **Cancelar**) y, al confirmarla, los
elimina del navegador —también el tamaño de texto elegido— y deja el panel
como el primer día; ese botón aparece tanto en **Inicio** como en **Preparar
la extensión** en cuanto hay algo guardado (aunque la carga anterior esté
incompleta, sea de otra versión o solo hayas cambiado el tamaño de texto).

Si una carga nueva falla (por ejemplo, al pulsar **Actualizar datos**), los
datos buenos de la carga anterior **no se pierden**: se siguen usando en
Inicio, y el panel dice qué elemento falló y de cuándo son los datos que se
mantienen; para volver a intentarlo, pulsa **Actualizar datos**.
Lo mismo pasa si el navegador no deja guardar la carga nueva (por ejemplo, sin
espacio): se mantienen los datos anteriores, con su fecha, y el panel lo dice.

Si lo que falla es la **lectura** de lo guardado, el panel lo explica («No se
han podido leer los datos guardados. Cierra y vuelve a abrir el panel.») y
desactiva **Cargar datos** y **Actualizar datos** para no sobrescribir sin
saber qué hay guardado; **Olvidar todo** sigue disponible por si quieres
empezar de cero.

La lista de datos de la carga inicial está preparada para crecer: hoy solo
tiene «Grupos de alumnos/as» y añadir otro elemento es una entrada más en
`extension/carga-inicial.js`, declarando qué campos de cada fila se pueden
guardar (sin esa lista no se guarda ninguna fila).

### Las pantallas del panel

El panel funciona como una sucesión de pantallas (nada de desplegables):

1. **Inicio** (la raíz): si aún no has cargado datos, **Preparar la
extensión** con **Cargar datos**; si ya están cargados, la fecha de la carga
y tus grupos como «Grupo - Materia» con su número de alumnos, leídos de lo
guardado (así no se pide nada a Séneca cada vez). Aquí están también
**Actualizar datos**, **Olvidar todo**, el **tamaño del texto** y el
diagnóstico. Si los grupos no se cargaron, el panel lo explica y te remite a
**Actualizar datos**.
2. **Grupo**: elige un grupo y entras en su pantalla. La cabecera dice en qué
grupo estás y **← Volver** te devuelve justo a donde estabas. Dentro,
**Informe inicial** abre la pantalla del informe; las demás opciones
(**Boletín de notas**, **Listado de faltas**) se ven deshabilitadas con la
nota «Próximamente»: todavía no existen.
3. **Informe inicial**: explica en una frase qué incluirá el informe, recuerda
que esos datos —también los de salud— solo están en memoria y ofrece
**Generar PDF**, que abre el informe en su propia pestaña (ver más abajo).

El flujo está pensado para **tres clics** desde que abres el panel hasta la
descarga de un informe: grupo → **Informe inicial** → el PDF, que se descarga
solo al terminar (RU-02). **← Volver** es
siempre el primer control del tabulador, mide 44 px de alto y está en el
mismo sitio de todas las pantallas; también puedes volver con la tecla
**Esc**. Al cambiar de pantalla, el foco se coloca en el título para que el
lector de pantalla anuncie dónde estás. Si la confirmación de **Olvidar
todo** está a la vista, **Esc** la cancela; y cambiar de pantalla también la
cierra, para que no se quede abierta detrás.

Al final de **Inicio** tienes **Tamaño del texto** (**Normal**, **Grande**,
**Muy grande**): cambia el tamaño de todo el panel sin tocar el ancho. Es una
preferencia de uso sin datos del alumnado, se guarda solo en este navegador y
**Olvidar todo** la borra como todo lo demás.

### Generar el «Informe inicial» de un grupo

En la pantalla del grupo, **Informe inicial** → **Generar PDF** abre una
**pestaña nueva de la extensión** con el informe del grupo. El panel se cierra
mientras tanto (es lo normal: pierde el foco), así que el trabajo continúa en
esa pestaña: verás «Generando el informe», la línea **«Alumno 7 de 26…»**, una
barra de avance y **Cancelar**, que detiene la lectura en cuanto termina la
petición que esté en curso.

Al terminar, el PDF se descarga solo con un nombre como
`Informe inicial - 1ESOA - MATE1 - 2026-11-27.pdf` y la pestaña queda con
**Descargar de nuevo** y **Cerrar**. Lo que pide, por cada alumno y siempre
con **GET** a Séneca en segundo plano (tu vista de Séneca no cambia):

1. Su **ficha**: nombre completo, edad, localidad y municipio, nacionalidad,
   emancipación y datos médicos, y la **foto** (solo si la hay, solo desde
   Séneca y solo si la respuesta es una imagen: vale que Séneca diga `image/*`
   o que los bytes sean un JPEG, PNG, GIF o WebP, que es lo que de verdad
   manda; el tope son 5 MB). La nacionalidad es el texto de la opción elegida
   en el desplegable **Nacionalidad** de la ficha; el país de nacimiento que
   trae la misma ficha es otro dato y no se lee.
2. Su **expediente electrónico**: centro, estudios, si ha titulado y el año
   académico de **finalización** de cada enseñanza (el de la última entrada de
   su detalle; la que está cursando, «En curso», y sin la marca «No tituló»
   aunque Séneca la dé por no titulada, porque todavía no ha terminado), con la
   especialidad de los ciclos y bachilleratos. La que cursa es la del **año
   académico elegido en la lista del grupo**, no la última fila del expediente:
   una enseñanza terminada que aparezca al final —por ejemplo un estudio de la
   Escuela Oficial de Idiomas acabado en 2024— sale con su año de finalización.
   Las columnas se leen por el **texto de su cabecera** (Centro, Estudios,
   Estado), no por su posición: la tabla lleva delante la casilla de selección
   de la fila.
3. El **detalle del expediente de cada una de sus enseñanzas** (no solo el del
   curso actual) y, solo si la enseñanza actual no tiene ningún curso
   superado, la pantalla de **notas medias** de Séneca de la enseñanza anterior
   (se usa la fila «sin religión»).

**Cómo se eligen la nota media y el último curso.** Manda el «Estado de
matrícula» de cada año del detalle: un curso se da por superado cuando ese año
dice «Promociona» u «Obtiene Título» («Repite» no lo supera), y el **último
curso realizado** es el superado más reciente, con su centro. En ESO,
Bachillerato y Primaria la media es solo la de ese año; en FP (ciclos) el año
«Promociona» trae únicamente las materias reevaluadas, así que la media junta
todos los años de ese curso y, por materia, cuenta la nota más reciente. Por
materia vale la última convocatoria, las notas no numéricas no cuentan y la
media se escribe con dos decimales y coma. Si la enseñanza actual todavía no
tiene ningún curso superado, la media es la de Séneca de la enseñanza anterior
y el último curso realizado, el último superado de esa enseñanza; esa
enseñanza anterior es la última terminada que no es de régimen especial, no
«la fila de antes de la última». Si el alumnado cursa a la vez una enseñanza de
**régimen especial** (Escuela Oficial de Idiomas o idiomas, Música, Danza,
Artes Plásticas, Diseño o enseñanzas deportivas) y otra que no lo es, la media
y el último curso son los de la que no lo es; si no hay ninguna del año
académico actual, son los del curso superado más reciente de todo el
expediente y, si no hay ninguno, la media es la de Séneca de la última
enseñanza terminada que no es de régimen especial. Se marca
como **repetidor** a quien cursa un nivel que ya aparece en un año anterior
con «Repite», y lo que no consta se imprime «—».

Las peticiones van una detrás de otra, con una pausa breve entre ellas y como
mucho dos reintentos por petición. Si tu **sesión ha caducado**, el informe se
detiene y te lo dice; si un alumno no se puede leer tras los reintentos, se
avisa con su **posición** (nunca con su nombre) y en el informe aparece con
«—», sin inventar nada. Los datos del alumnado —y las fotos— solo están en
memoria mientras dura la tarea: no se guardan en el navegador, no se registran
y no se envían a ningún sitio; solo salen en el PDF cuando lo descargas, y al
cerrar la pestaña se libera todo.

### El motor de PDF (Typst) que viaja en la extensión

Los informes se maquetan con [Typst](https://typst.app), pero **nadie tiene
que instalar Typst**: el compilador va dentro de la extensión. Qué se empaqueta
y por qué:

- **El compilador**, `@myriaddreamin/typst-ts-web-compiler` 0.7.0 (Typst
  0.14.2 compilado a WebAssembly). Se instancia desde los bytes empaquetados,
  dentro de una página de la extensión: no se descarga nada al generar el PDF
  ni durante el uso normal. Ocupa unos **28 MB** (la extensión viaja y se
  instala comprimida, así que en disco son bastantes menos).
- **La tipografía**, Libertinus Serif en redonda y negrita (unos 630 KB),
  también empaquetada: un equipo sin esa fuente instalada genera exactamente el
  mismo PDF.
- **La plantilla**, `extension/informe/plantillas/informe-inicial.typ`, es un
  fichero aparte del código y lleva su número de versión: se puede cambiar el
  diseño (márgenes, apartados con su banda de color, tabla del expediente,
  marca de repetidor) sin tocar la extracción de datos. Solo imprime lo que se
  ha extraído; lo que falta se ve «—», nunca se estima.

**Privacidad y seguridad.** El motor no tiene red, no construye funciones desde
cadenas (al compilador empaquetado se le ponen delante cinco textos constantes
suyos, cada uno con su función equivalente escrita a mano; cualquier otro texto
falla cerrado, y la política de seguridad sigue sin `'unsafe-eval'`, ver
`VENDOR.md`), no toca el almacenamiento de la extensión y nunca registra datos
del alumnado. Lo único que puede aparecer en la consola del navegador es un
aviso del propio compilador cuando una compilación falla, con la ruta interna
del fichero que no ha encontrado (por ejemplo
`tinymist-vfs::ProxyAccessModel::read_all failure /fotos/alumno-1.png`): esas
rutas son opacas —el número de orden del alumno en el informe, nunca su nombre
ni su identificador de Séneca—, así que el aviso no lleva datos personales. Los
datos del alumnado —y la foto, que es un dato de categoría especial— solo están
en memoria mientras se genera el informe: el PDF se queda en tu ordenador y
solo sale de él si tú lo descargas. Entre una compilación y otra no se conserva
nada. Del alumnado se imprime lo que pide el informe (nombre, edad, localidad,
municipio, nacionalidad, emancipación, datos médicos, expediente y nota media);
la fecha de nacimiento no se imprime porque no hace falta. Licencias: el
compilador es **Apache-2.0** y la tipografía **OFL 1.1**; los textos están en
`extension/vendor/typst/` (`LICENSE` y `OFL.txt`), y el expediente técnico
—versiones, origen, tamaños, SHA-256 de cada fichero y la justificación para la
tienda— en `extension/vendor/typst/VENDOR.md`. Los tests
comprueban que esos hashes coinciden con los ficheros empaquetados y que el
motor compila de verdad la plantilla con datos inventados.

Para actualizar el compilador o la tipografía, sigue el apartado «How to
update» de `VENDOR.md`: los tests fallan hasta que los hashes del expediente
cuadren con los ficheros nuevos.

El motor ya está empaquetado y probado, y lo usa la pestaña del **Informe
inicial** (ver más arriba): al terminar de leer el grupo, compila la plantilla
con los datos que ya están en memoria y descarga el PDF.

### Diagnóstico de conexión (prueba en vivo)

El panel incluye **Probar conexión con «Grupos de alumnos/as»**. Busca ese
enlace del menú por su texto **solo dentro de la propia página de Séneca**
(nunca en otras webs incrustadas en la pestaña), pide la pantalla en segundo
plano desde la propia página de Séneca (mismo origen, con tu sesión) y muestra
en el panel los pasos, los errores, los grupos y materias extraídos y si tu
pantalla cambió. El informe solo se ve en tu navegador: no se envía a ningún
sitio y las direcciones aparecen con los tokens tapados (`nav/<token>`). Si
quieres compartir el resultado, revísalo antes y copia solo lo necesario.

La lectura de cada pantalla vive en `extension/seneca/` (adaptadores como
`grupos-alumnos.js`), código puro que se prueba en Node con pantallas
sintéticas: las construye `tests/sintetico/pantallas-seneca.js` con datos
inventados (`grupoDeAlumnos()` y, cuando importan los bytes de Windows-1252,
`grupoDeAlumnosBytes()`). En el repositorio no hay ninguna captura de Séneca,
ni siquiera anonimizada.

El panel incluye también **Probar ficha y expediente (solo lectura)**, el
segundo diagnóstico: coge el primer alumno de tu primer grupo guardado y pide
en segundo plano su lista, su ficha, su expediente y sus notas medias, un GET
detrás de otro y sin mover tu pantalla. Solo dice si Séneca contesta por GET
con la pantalla esperada: el estado de cada petición, las direcciones con los
tokens tapados, qué campos y tablas aparecen y cuántos, y si tu pantalla ha
cambiado. En el paso de la ficha pide la foto **una sola vez** (con GET, como
el informe) y añade una línea con su estado HTTP, su tipo, su tamaño y el
formato que se reconoce en sus bytes (`JPEG`, `PNG`, `GIF`, `WebP` o «no es
imagen»); si no se puede, dice el motivo. No muestra ningún dato del alumnado
(ni nombres, ni fechas, ni localidades, ni texto médico, ni notas): de la foto
solo la forma de su dirección y esos cuatro números, nunca la imagen ni la
dirección. Como el otro, solo se ve en tu navegador.

### Pasar una pantalla de Séneca al proyecto (sin exponer datos)

El HTML de las pantallas de Séneca **no entra en el repositorio**, ni siquiera
anonimizado: si alguna vez se colara una captura con datos de menores, se
quedaría en el historial de git para siempre. `tests/fixtures/` está ignorada
por git y las capturas se quedan en el ordenador del docente.

1. Guarda la página de Séneca con **Ctrl+S → «Solo HTML»** dentro de
   `fixtures-entrada/` (carpeta ignorada por git: no se sube nunca).
2. Si necesitas compartir esa pantalla, **anonimízala tú mismo** antes de
   entregarla; nadie del proyecto lee capturas sin anonimizar. La herramienta
   queda para uso local:
   `node tools/anonymize.js fixtures-entrada/mi-captura.html tests/fixtures/mi-pantalla.html`
   Conserva **solo las tablas de datos** (descarta cabecera con tu nombre y
   centro, menús, scripts y tokens), respeta los acentos (Windows-1252) y
   sustituye DNIs, NIE, teléfonos, correos y fotos. Si detecta algo dudoso, no
   escribe nada y lo explica. Su ayuda y su salida avisan de que el resultado
   es solo para uso local.
3. Revisa visualmente el resultado por si quedara algún nombre de persona: los
   nombres no se pueden detectar de forma fiable.
4. Usa esa captura **solo en local** (leerla, compararla, abrirla en el
   navegador). No la añadas a git: `tests/fixtures/` está ignorada a propósito.
5. Lo que necesite un test se escribe en código con datos inventados en
   `tests/sintetico/pantallas-seneca.js`, nunca copiando marcado de la captura.
6. Ejecuta `npm test`: `tests/repositorio-sin-capturas.test.js` falla si algún
   test vuelve a leer una captura de `tests/fixtures/`.

Pendiente de la Fase 0 del documento de requisitos: validación con docentes
reales de las pantallas exactas de Séneca por perfil.
