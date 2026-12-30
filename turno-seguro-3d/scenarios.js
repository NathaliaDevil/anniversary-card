/*
  CONTENIDO DEL JUEGO. Edita aquí textos, daños y puntos sin tocar app.js.

  Cada peligro es un monstruo con tres acciones posibles. La acción segura lleva
  correcta: true. "pasos" son los pasos del procedimiento: cada paso es un botón
  del combo (los botones se sortean solos), así que 3 pasos = combo de 3 botones.
  Usa entre 3 y 4 pasos y textos cortos, para que quepan en un celular.

    monstruo   Dibujo en sprites.js.
    x, y       Dónde aparece en el MAPA (columna y fila; .5 es el centro de la casilla).
*/
const CONFIG = {
  danio: 30,          // seguridad que se pierde al fallar
  danioConEPP: 10,    // lo mismo, si encontró el EPP de esa estación
  botiquin: 25,       // seguridad que devuelve un botiquín
  puntosPrimera: 20,  // puntos al acertar en el primer intento
  puntosDespues: 10,  // puntos al acertar después
  segundosPorBoton: 3 // tiempo máximo entre botones de un combo (leer no tiene límite)
};

const ESTACIONES = [
  {
    nombre: "Freidora y pasillo", peligro: "Caídas",
    epp: { nombre: "Botas antideslizantes", dibujo: "botas", x: 3.1, y: 2.4 },
    peligros: [
      {
        id: "charco", monstruo: "charco", nombre: "El Resbalón", x: 5.2, y: 3.5,
        situacion: "Hora pico. Hay aceite en el piso, al lado de la freidora.",
        acciones: [
          { texto: "Avisar, señalizar y limpiar ya", correcta: true, pasos: ["¡Aviso!", "Señal", "Limpio", "Seco"] },
          { texto: "Seguir con cuidado y limpiar luego", pasos: ["Esquivo", "Despacho", "Sigo"] },
          { texto: "Taparlo con un cartón", pasos: ["Cartón", "Lo tapo", "Sigo"] }
        ],
        acierto: "Evitaste una caída junto al aceite caliente.",
        riesgo: "Resbalar junto a la freidora puede terminar en golpe y quemadura. El cartón también resbala y esconde el peligro.",
        regla: "Derrame visto, derrame atendido: avisa, señaliza, limpia con desengrasante y seca."
      },
      {
        id: "caja", monstruo: "caja", nombre: "El Tropezón", x: 5.4, y: 5.6,
        situacion: "Una caja bloquea el pasillo y tienes las manos ocupadas.",
        acciones: [
          { texto: "Pasar por encima de la caja", pasos: ["Alzo el pie", "Salto", "Sigo"] },
          { texto: "Dejar la carga y guardar la caja", correcta: true, pasos: ["Paro", "Despejo", "Guardo"] },
          { texto: "Empujarla con el pie a un lado", pasos: ["Pateo", "Empujo", "Sigo"] }
        ],
        acierto: "Pasillo libre: nadie tropieza y la salida queda despejada.",
        riesgo: "Con las manos ocupadas no ves el piso. Una caja en el paso causa tropiezos y bloquea la salida en una emergencia.",
        regla: "Pasillos y salidas siempre libres. Lo que llega se guarda en su estante."
      }
    ]
  },
  {
    nombre: "Picado y lavaplatos", peligro: "Cortes",
    epp: { nombre: "Guante anticorte", dibujo: "anticorte", x: 9.6, y: 1.7 },
    peligros: [
      {
        id: "mellado", monstruo: "mellado", nombre: "Sin Filo", x: 12.5, y: 2.3,
        situacion: "Picas tomate, el cuchillo resbala y tienes que apretar.",
        acciones: [
          { texto: "Apretar más, con los dedos estirados", pasos: ["Dedos", "Aprieto", "Corto"] },
          { texto: "Cambiarlo por uno afilado y usar garra", correcta: true, pasos: ["Paro", "Afilado", "Garra", "Corto"] },
          { texto: "Seguir: sin filo no corta la piel", pasos: ["Sigo", "Sigo", "Sigo"] }
        ],
        acierto: "Con buen filo y dedos recogidos, el cuchillo va donde quieres.",
        riesgo: "Un cuchillo sin filo exige más fuerza y se desvía hacia los dedos estirados.",
        regla: "Cuchillo afilado y mano en garra: puntas de los dedos adentro y nudillos guiando la hoja."
      },
      {
        id: "espuma", monstruo: "espuma", nombre: "Filo Oculto", x: 13, y: 5.4,
        situacion: "Terminaste de usar el cuchillo y el lavaplatos está lleno de espuma.",
        acciones: [
          { texto: "Dejarlo en la espuma para remojar", pasos: ["Suelto", "Espuma", "Me voy"] },
          { texto: "Dejarlo al borde del lavaplatos", pasos: ["Lo dejo", "Borde", "Me voy"] },
          { texto: "Lavarlo aparte, secarlo y guardarlo", correcta: true, pasos: ["Lavo", "Seco", "Guardo"] }
        ],
        acierto: "Nadie se cortará metiendo la mano en el agua.",
        riesgo: "Bajo la espuma el cuchillo no se ve, y en el borde se cae. El siguiente que llegue se corta.",
        regla: "Un cuchillo nunca se deja en el lavaplatos: se lava aparte, se seca y se guarda."
      }
    ]
  },
  {
    nombre: "Horno y estufa", peligro: "Quemaduras",
    epp: { nombre: "Guantes térmicos", dibujo: "termicos", x: 17.2, y: 2.2 },
    peligros: [
      {
        id: "trapo", monstruo: "trapo", nombre: "Trapo Mojado", x: 20.4, y: 2.4,
        situacion: "Hay que sacar la bandeja del horno y solo ves un trapo húmedo.",
        acciones: [
          { texto: "Doblar el trapo húmedo y sacarla rápido", pasos: ["Doblo", "Agarro", "Corro"] },
          { texto: "Buscar guantes secos y avisar", correcta: true, pasos: ["Guantes", "¡Caliente!", "Saco"] },
          { texto: "Usar el delantal, que es grueso", pasos: ["Delantal", "Agarro", "Saco"] }
        ],
        acierto: "Los guantes secos aíslan y tu aviso protege a los demás.",
        riesgo: "El agua del trapo conduce el calor y se vuelve vapor: te quema en segundos y sueltas la bandeja.",
        regla: "Para lo caliente, guantes térmicos o paños gruesos y siempre secos. Avisa antes de moverte."
      },
      {
        id: "sarten", monstruo: "sarten", nombre: "Mango Loco", x: 20.4, y: 5.3,
        situacion: "Una sartén hirviendo tiene el mango hacia el pasillo.",
        acciones: [
          { texto: "Girar el mango hacia adentro", correcta: true, pasos: ["Guante", "Giro", "Reviso"] },
          { texto: "Dejarlo así para agarrarla rápido", pasos: ["Miro", "Lo dejo", "Sigo"] },
          { texto: "Girarlo sobre la otra hornilla prendida", pasos: ["Giro", "Fuego", "Sigo"] }
        ],
        acierto: "Nadie va a enganchar ese mango al pasar.",
        riesgo: "Un roce al pasar voltea la sartén. Sobre otra hornilla, el mango se calienta y quema la mano.",
        regla: "Los mangos van hacia adentro, sin sobresalir y lejos de otras hornillas encendidas."
      }
    ]
  },
  {
    nombre: "Alimentos y BPM", peligro: "Contaminación cruzada",
    epp: { nombre: "Gorro y delantal limpios", dibujo: "gorro", x: 20.4, y: 11.6 },
    peligros: [
      {
        id: "pollo", monstruo: "pollo", nombre: "Pollo Crudo", x: 17.8, y: 12.2,
        situacion: "Cortaste pollo crudo y el chef te pide picar lechuga ya mismo.",
        acciones: [
          { texto: "Limpiar la tabla con un paño y seguir", pasos: ["Paño", "Limpio", "Pico"] },
          { texto: "Voltear la tabla por el lado limpio", pasos: ["Volteo", "Lechuga", "Pico"] },
          { texto: "Lavar manos, tabla verde, cuchillo limpio", correcta: true, pasos: ["Manos", "Tabla verde", "Cuchillo", "Pico"] }
        ],
        acierto: "Evitaste la contaminación cruzada.",
        riesgo: "Las bacterias del pollo pasan a la lechuga, que se come sin cocinar. El paño solo las reparte.",
        regla: "Cada alimento con su tabla: amarilla para pollo crudo, roja para carne cruda, verde para vegetales."
      },
      {
        id: "bolsa", monstruo: "bolsa", nombre: "Manos Sucias", x: 13.6, y: 9.6,
        situacion: "Sacaste la basura y te piden emplatar un pedido urgente.",
        acciones: [
          { texto: "Lavar las manos 20 segundos", correcta: true, pasos: ["Agua", "Jabón", "20 seg", "Seco"] },
          { texto: "Ponerte guantes limpios encima", pasos: ["Guantes", "Emplato", "Sale"] },
          { texto: "Usar solo gel antibacterial", pasos: ["Gel", "Froto", "Emplato"] }
        ],
        acierto: "Veinte segundos de lavado protegen a quien va a comer.",
        riesgo: "Las manos sucias contaminan los guantes al ponértelos, y el gel no quita la mugre ni la grasa.",
        regla: "Lávate las manos después de tocar basura, dinero, celular, cara o alimentos crudos."
      }
    ]
  },
  {
    nombre: "Bodega y aseo", peligro: "Cargas y químicos",
    epp: { nombre: "Gafas y guantes de aseo", dibujo: "gafas", x: 8.6, y: 8.7 },
    peligros: [
      {
        id: "bulto", monstruo: "bulto", nombre: "Bulto Pesado", x: 7, y: 12.2,
        situacion: "Llegó un bulto de harina y hay que llevarlo a la bodega.",
        acciones: [
          { texto: "Doblar la espalda y alzarlo de un tirón", pasos: ["Me agacho", "Tirón", "Alzo"] },
          { texto: "Pedir ayuda o carro y doblar las rodillas", correcta: true, pasos: ["Ayuda", "Rodillas", "Pegado", "Alzo"] },
          { texto: "Echarlo al hombro en un solo viaje", pasos: ["Alzo", "Hombro", "Corro"] }
        ],
        acierto: "Las piernas hacen la fuerza y tu espalda queda protegida.",
        riesgo: "Doblar la espalda con peso, o cargarlo de un solo lado, puede lesionarte la columna por años.",
        regla: "Primero el carro o un compañero. Si levantas: rodillas dobladas, espalda recta y carga pegada al cuerpo."
      },
      {
        id: "mezcla", monstruo: "mezcla", nombre: "Mezcla Tóxica", x: 3.2, y: 9.7,
        situacion: "Para una mancha difícil te proponen mezclar cloro con vinagre.",
        acciones: [
          { texto: "Mezclar, pero con la puerta abierta", pasos: ["Abro", "Mezclo", "Trapeo"] },
          { texto: "Mezclar solo un poquito", pasos: ["Poquito", "Mezclo", "Froto"] },
          { texto: "Un solo producto, según la etiqueta", correcta: true, pasos: ["Etiqueta", "Guantes", "Uno solo"] }
        ],
        acierto: "Acabas de evitar un gas tóxico en la cocina.",
        riesgo: "El cloro con vinagre u otros ácidos suelta un gas tóxico que irrita ojos y pulmones, incluso en poca cantidad.",
        regla: "Los químicos no se mezclan. Uno a la vez, según la etiqueta y con guantes y gafas."
      }
    ]
  }
];

const BOTIQUINES = [{ x: 17.3, y: 5.5 }, { x: 9.4, y: 12.5 }];

/*
  MAPA. # pared   . piso   1 a 5 puerta que se abre al limpiar esa estación (5 = salida)
  Muebles: F freidora  S estante  L lavaplatos  M mesón  H horno  E estufa  N nevera  Q químicos
*/
const MAPA = [
  "#######################",
  "#F....S#L.....S#H....H#",
  "#......#.......#......#",
  "#......1.......#......#",
  "#..S...#..M....2..E...#",
  "#......#.......#......#",
  "#S.....#S.....L#H.....#",
  "###################3###",
  "#Q..S.....S#N.......LN#",
  "#..........#..........#",
  "#....S.....4....M.....#",
  "5..........#....M.....#",
  "#..........#..........#",
  "#S...Q....S#N........N#",
  "#######################"
];
const INICIO = { x: 1.6, y: 3.5, a: 0 };
// A qué estación pertenece cada casilla
const zonaDe = (x, y) => y < 7 ? (x < 7 ? 0 : x < 15 ? 1 : 2) : y < 8 ? 2 : x > 11 ? 3 : 4;
// Dónde reaparece el jugador en cada estación
const ENTRADAS = [INICIO, { x: 8.4, y: 3.5, a: 0 }, { x: 16.4, y: 4.5, a: -.7 }, { x: 19.5, y: 8.5, a: 2 }, { x: 10.4, y: 10.5, a: 3.14 }];
