// plantilla informe-inicial v7
//
// v7: «Nacionalidad» en Datos personales, el texto elegido en la ficha (L56).
// v6: los colores son los de Séneca (L52, L54): banda y rótulos en el primario
// oscuro #2e556d, filetes y bordes en el primario #4881a6, la caja del último
// curso en el fondo suave #f5f9fd y la fila «No titula» en la selección
// #e8f0fe; fuera el rojo corporativo anterior.
// v5: la tabla del expediente lleva el año académico de finalización de cada
// enseñanza (el de la última entrada de su detalle; «En curso» la actual, L48).
// v4: cada apartado se distingue de una etiqueta de campo con un rótulo mayor,
// en negrita y con banda de color (L47).
// v3: la estructura de L40: datos personales, datos médicos siempre y
// académicos con el último curso y las no tituladas resaltados.
// v2: fuera la fecha de nacimiento. S3 pide la edad y lo que el informe no
// necesita no se imprime (RP-05, minimización de datos).
// «Informe inicial» de todo el alumnado de un grupo (S3, L13 y L31 de
// odd/tasks/informe-inicial.md; RF-16 y RF-17 de REQUISITOS.md).
//
// Una portada con el grupo y después una página por alumno. Solo se imprime lo
// que han extraído los adaptadores: lo que falta se muestra «—» y nunca se
// estima (RF-17).
//
// La plantilla es un recurso aparte del código (RF-16): se puede cambiar el
// diseño sin tocar la extracción. Cada versión deja aquí su número.
//
// Datos: llegan como JSON en `sys.inputs.datos`, con esta forma:
//
//   {
//     "grupo": "1ESOA - MATE1",         // grupo y materia, tal cual se elige
//     "fecha": "27/11/2026",            // fecha de generación, dd/mm/aaaa
//     "total": 3,                       // número de alumnos del informe
//     "alumnos": [
//       {
//         "id": "alumno-1",           // identificador opaco (ruta de la foto)
//         "nombreCompleto": "Ana Inventada",
//         "edad": "14",
//         "localidad": "Écija",
//         "municipio": "Écija",
//         "nacionalidad": "España", // el texto elegido en la ficha (L56)
//         "emancipado": "No",        // «Sí», «No» o «—» si no consta
//         "medicos": [                // solo si hay algo que contar (S3)
//           { "etiqueta": "Padece alguna enfermedad", "texto": "Asma" }
//         ],
//         "expediente": [             // Centro | Estudios | Especialidad |
//                                     // Estado | Finalización
//           { "centro": "IES …", "estudios": "ESO", "especialidad": "—",
//             "estado": "Titula", "finalizacion": "2022/2023",
//             "noTitula": false } // «no titula» se resalta
//         ],                          // especialidad: la etiqueta «Curso» (L42)
//                                     // finalización: la última entrada del
//                                     // detalle, o «En curso» (L48)
//         "ultimoCurso": { "curso": "1.º GM - Informática", "anno": "2024/2025",
//           "centro": "IES …" },     // se resalta; lo que falta es «—» (L40)
//         "notaMedia": "7,45",        // dos decimales con coma, o «—»
//         "notaMediaOrigen": "Séneca",// «calculada», «Séneca» o ""
//         "repetidor": false,         // true si repite el mismo nivel
//         "foto": "/fotos/alumno-1.png" // sombra con la foto, o "" si no hay
//       }
//     ]
//   }
//
// Nada de esta plantilla lee ficheros ni pide nada: los datos y las fotos ya
// están en memoria cuando se compila (S6, RT-08).

#set document(title: "Informe inicial")
#set page(paper: "a4", margin: (x: 2cm, y: 2cm))
#set text(font: "Libertinus Serif", size: 10.5pt, lang: "es", hyphenate: false)
#set par(justify: false)

// Lo que no se ha extraído se señala; nunca se rellena (RF-17).
#let hueco = "—"

#let datos = json(bytes(sys.inputs.datos))

#let mostrar(valor) = {
  let texto = if valor == none { "" } else { str(valor).trim() }
  if texto == "" or texto == "none" { hueco } else { texto }
}

// --- Cómo se distinguen los apartados de los campos (L47) ---
//
// Tres tamaños y una banda de color: el nombre del alumno manda, cada apartado
// lleva un rótulo mayor y en negrita sobre su banda, y las etiquetas de campo
// van menores, en el azul oscuro de Séneca, con el valor en negrita. Así
// «Datos personales» y «Edad» no se leen igual. Libertinus solo tiene redonda y
// negrita: ni cursivas ni otros pesos (L39).
//
// Los colores son los de la paleta de Séneca (L54) y ningún texto baja de
// 4,5:1 sobre su fondo: #2e556d da 7,97:1 sobre blanco y 7,53:1 sobre #f5f9fd;
// #4881a6 (4,23:1) solo dibuja filetes y bordes, nunca texto pequeño.
#let tamano = (alumno: 16pt, apartado: 14pt, campo: 10pt)
#let colorBanda = rgb("#2e556d")
#let colorBorde = rgb("#4881a6")
#let colorFondoSuave = rgb("#f5f9fd")
#let colorSeleccion = rgb("#e8f0fe")

// El rótulo de un apartado: más alto que cualquier campo, en negrita y con su
// banda de color debajo, separado del apartado anterior.
#let apartado(titulo) = {
  v(14pt)
  block(
    width: 100%,
    below: 8pt,
    stroke: (bottom: 1.4pt + colorBanda),
    inset: (bottom: 2pt),
    text(size: tamano.apartado, weight: "bold", fill: colorBanda)[#titulo],
  )
}

// Una línea «Etiqueta: valor»: la etiqueta pequeña y en el azul oscuro de
// Séneca, el valor en negrita (que es lo que se busca al leer el informe).
#let dato(etiqueta, valor) = [
  #text(size: tamano.campo, fill: colorBanda)[#etiqueta:]
  #text(size: tamano.campo, weight: "bold")[#mostrar(valor)]
]

#let alumnosTexto(total) = {
  let plural = if total == 1 { "alumno" } else { "alumnos" }
  str(total) + " " + plural
}

// El expediente: solo las no tituladas se resaltan, con relleno y negrita (L40).
#let celda(texto, resaltada) = if resaltada { table.cell(fill: colorSeleccion)[#strong[#texto]] } else { table.cell(texto) }

// Una página por alumno.
#let paginaDeAlumno(alumno) = [
  #heading(level: 2, outlined: false)[
    #text(size: tamano.alumno, weight: "bold")[#mostrar(alumno.nombreCompleto)]
  ]
  #apartado[Datos personales]
  #grid(
    columns: (1fr, 4.2cm),
    gutter: 8mm,
    [
      #dato("Edad", alumno.edad) \
      #dato("Localidad", alumno.localidad) \
      #dato("Municipio", alumno.municipio) \
      #dato("Nacionalidad", alumno.at("nacionalidad", default: "")) \
      #dato("Emancipado", alumno.emancipado)
    ],
    [
      #align(right)[
        #if alumno.at("foto", default: "") != "" {
          image(alumno.foto, width: 4.2cm)
        } else {
          box(
            width: 4.2cm,
            height: 5cm,
            radius: 2pt,
            stroke: 0.5pt + colorBorde,
            align(center + horizon)[#hueco],
          )
        }
      ]
    ],
  )

  // Datos médicos: siempre aparece; si no consta nada se dice (L40).
  #apartado[Datos médicos]
  #if alumno.at("medicos", default: ()).len() > 0 [
    #for medico in alumno.medicos [
      #strong[#mostrar(medico.etiqueta):] #mostrar(medico.texto) \
    ]
  ] else [
    No consta información médica en Séneca.
  ]

  #v(4pt)
  #apartado[Datos académicos]
  // El último curso realizado, resaltado; su «Curso» lleva la especialidad (L40, L42).
  #let ultimo = alumno.at("ultimoCurso", default: (:))
  #box(radius: 2pt, inset: (x: 8pt, y: 5pt), stroke: 0.75pt + colorBorde, fill: colorFondoSuave, width: 100%)[
    #strong[Último curso realizado] \
    #dato("Curso", ultimo.at("curso", default: "")) \
    #dato("Año académico", ultimo.at("anno", default: "")) \
    #dato("Centro", ultimo.at("centro", default: "")) \
    #dato("Nota media", if alumno.notaMediaOrigen != "" { alumno.notaMedia + " (" + alumno.notaMediaOrigen + ")" } else { alumno.notaMedia }) \
    #if alumno.repetidor [
      #box(radius: 2pt, inset: (x: 6pt, y: 2pt), stroke: 0.75pt + colorBorde)[#strong[Repetidor]]
    ]
  ]

  #v(6pt)
  #table(
    columns: (1.05fr, 0.8fr, 1.3fr, 0.95fr, 0.9fr),
    inset: 4pt,
    stroke: 0.5pt + colorBorde,
    table.header(
      table.cell(fill: colorFondoSuave)[*Centro*],
      table.cell(fill: colorFondoSuave)[*Estudios*],
      table.cell(fill: colorFondoSuave)[*Especialidad*],
      table.cell(fill: colorFondoSuave)[*Estado*],
      table.cell(fill: colorFondoSuave)[*Finalización*],
    ),
    ..alumno.expediente.map(fila => {
      let resaltada = fila.at("noTitula", default: false)
      (
        celda([#mostrar(fila.centro)], resaltada),
        celda([#mostrar(fila.estudios)], resaltada),
        celda([#mostrar(fila.especialidad)], resaltada),
        celda([#mostrar(fila.estado) #if resaltada [· No tituló]], resaltada),
        celda([#mostrar(fila.at("finalizacion", default: ""))], resaltada),
      )
    }).flatten(),
  )
]

// --- Portada ---

#align(center)[
  #v(4cm)
  #text(size: 26pt, weight: "bold")[Informe inicial]
  #v(1cm)
  #text(size: 15pt)[#mostrar(datos.grupo)]
]

#v(1.6cm)

#align(center)[
  #dato("Fecha de generación", datos.fecha) \
  #dato("Alumnos", alumnosTexto(datos.total))
]

// --- Una página por alumno ---

#for alumno in datos.alumnos {
  pagebreak(weak: false)
  paginaDeAlumno(alumno)
}
