/*
  CONTENIDO DEL JUEGO. Edita este archivo para cambiar textos o agregar peligros;
  no hace falta tocar app.js.

  Hay dos tipos de situación:

  tipo: "decision"  El jugador elige una de las opciones. Marca la segura con correcta: true.
                    Las opciones se mezclan solas en cada partida.
  tipo: "detectar"  El jugador señala el objeto peligroso. Márcalo con peligro: true.

  Campos comunes:
    situacion   Lo que está pasando.
    acierto     Mensaje cuando responde bien.
    riesgo      Qué podía pasar (se muestra al fallar).
    regla       La Regla de Oro (se muestra siempre).
    escena      Opcional. Nombre del dibujo en scenes.js. Sin escena, "detectar"
                muestra los objetos como una lista de botones.
*/

const CONFIG = {
  vidas: 3,
  puntosPorAcierto: 20
};

const ESTACIONES = [
  {
    nombre: "Pisos y pasillos",
    peligro: "Caídas",
    situaciones: [
      {
        tipo: "decision",
        escena: "aceite",
        situacion: "Hora pico. Hay aceite y agua en el piso, justo al lado de la freidora, y los pedidos siguen saliendo.",
        opciones: [
          { texto: "Avisar, poner la señal y limpiar ya con desengrasante", correcta: true },
          { texto: "Seguir despachando con cuidado y limpiar cuando baje el servicio" },
          { texto: "Poner un cartón encima para que nadie pise el aceite" }
        ],
        acierto: "Evitaste una caída junto al aceite caliente.",
        riesgo: "Un resbalón al lado de la freidora puede terminar en golpe y en quemadura grave. El cartón también resbala y esconde el peligro.",
        regla: "Derrame visto, derrame atendido: avisa, señaliza, limpia con desengrasante y seca antes de liberar el paso."
      },
      {
        tipo: "detectar",
        escena: "pasillo",
        situacion: "Vas por el pasillo hacia el cuarto frío con las manos ocupadas.",
        objetos: [
          { id: "caja", nombre: "Caja en el piso", peligro: true },
          { id: "estante", nombre: "Estante de secos" },
          { id: "senal", nombre: "Señal de salida" },
          { id: "extintor", nombre: "Extintor en la pared" }
        ],
        acierto: "Esa caja en medio del paso es un tropiezo seguro.",
        riesgo: "Con las manos ocupadas no ves lo que hay abajo. Una caja en el paso causa tropiezos y bloquea la salida en una emergencia.",
        regla: "Los pasillos y las salidas van siempre libres. Lo que llega se guarda en su estante, nunca en el paso."
      }
    ]
  },
  {
    nombre: "Picado y cuchillos",
    peligro: "Cortes",
    situaciones: [
      {
        tipo: "decision",
        escena: "tomate",
        situacion: "Estás picando tomate y el cuchillo no corta: resbala sobre la piel y tienes que apretar.",
        opciones: [
          { texto: "Hacer más fuerza y sostener el tomate con los dedos estirados" },
          { texto: "Parar, cambiarlo por uno afilado y sujetar con agarre de garra", correcta: true },
          { texto: "Seguir igual, porque un cuchillo sin filo no alcanza a cortarte" }
        ],
        acierto: "Con buen filo y dedos recogidos, el cuchillo va donde tú quieres.",
        riesgo: "Un cuchillo sin filo exige más fuerza y se desvía. Si los dedos están estirados, quedan en el camino de la hoja.",
        regla: "Cuchillo afilado y mano en garra: puntas de los dedos hacia adentro y nudillos guiando la hoja."
      },
      {
        tipo: "detectar",
        escena: "lavaplatos",
        situacion: "Te toca lavar la loza. Mira bien antes de meter las manos.",
        objetos: [
          { id: "cuchillo", nombre: "Cuchillo entre la espuma", peligro: true },
          { id: "iman", nombre: "Cuchillos en la barra imantada" },
          { id: "platos", nombre: "Platos en el escurridor" },
          { id: "jabon", nombre: "Jabón de loza" }
        ],
        acierto: "Quien metiera la mano en esa espuma no lo habría visto.",
        riesgo: "Bajo la espuma el cuchillo no se ve. La siguiente persona que meta la mano se corta.",
        regla: "Un cuchillo nunca se deja en el lavaplatos. Se lava aparte, apenas se usa, se seca y se guarda en su lugar."
      }
    ]
  },
  {
    nombre: "Horno y estufa",
    peligro: "Quemaduras",
    situaciones: [
      {
        tipo: "decision",
        escena: "horno",
        situacion: "Suena el horno y hay que sacar la bandeja. Lo único que tienes a la mano es un trapo húmedo.",
        opciones: [
          { texto: "Doblar el trapo húmedo en varias capas y sacarla rápido" },
          { texto: "Sacarla con el delantal, que es de tela gruesa" },
          { texto: "Buscar guantes térmicos secos y avisar «¡caliente!»", correcta: true }
        ],
        acierto: "Los guantes secos aíslan, y tu aviso protege a los demás.",
        riesgo: "El agua del trapo conduce el calor y se vuelve vapor: te quema en segundos y puedes soltar la bandeja.",
        regla: "Para lo caliente, guantes térmicos o paños gruesos y siempre secos. Avisa en voz alta antes de moverte."
      },
      {
        tipo: "detectar",
        escena: "estufa",
        situacion: "La estufa está encendida y el equipo pasa por el frente todo el tiempo.",
        objetos: [
          { id: "sarten", nombre: "Sartén con el mango hacia afuera", peligro: true },
          { id: "olla", nombre: "Olla tapada al fondo" },
          { id: "guantes", nombre: "Guantes térmicos colgados" },
          { id: "campana", nombre: "Campana extractora" }
        ],
        acierto: "Un roce con ese mango y la sartén caliente se voltea.",
        riesgo: "Alguien engancha el mango al pasar y el contenido hirviendo le cae encima.",
        regla: "Los mangos van hacia adentro, sin sobresalir de la estufa y lejos de otras hornillas encendidas."
      }
    ]
  },
  {
    nombre: "Higiene y BPM",
    peligro: "Contaminación cruzada",
    situaciones: [
      {
        tipo: "decision",
        escena: "pollo",
        situacion: "Acabas de cortar pechuga de pollo cruda y el chef te pide picar lechuga para una ensalada ya mismo.",
        opciones: [
          { texto: "Limpiar la tabla y el cuchillo con un paño y seguir" },
          { texto: "Voltear la tabla y usar el lado que está limpio" },
          { texto: "Lavarte las manos y usar tabla verde y cuchillo limpio", correcta: true }
        ],
        acierto: "Evitaste la contaminación cruzada.",
        riesgo: "Las bacterias del pollo crudo pasan a la lechuga, que se come sin cocinar. El paño solo las reparte.",
        regla: "Cada alimento con su tabla: amarilla para pollo crudo, roja para carne cruda, verde para vegetales. Manos y cuchillo limpios en cada cambio."
      },
      {
        tipo: "decision",
        escena: "basura",
        situacion: "Sacaste la basura y al volver te piden terminar de emplatar un pedido que ya va a salir.",
        opciones: [
          { texto: "Ponerte guantes limpios encima y emplatar" },
          { texto: "Lavarte las manos con agua y jabón por 20 segundos", correcta: true },
          { texto: "Usar gel antibacterial, que es más rápido" }
        ],
        acierto: "Veinte segundos de lavado protegen a quien va a comer.",
        riesgo: "Las manos sucias contaminan los guantes al ponértelos, y el gel no quita la mugre ni la grasa.",
        regla: "Lávate las manos después de tocar basura, dinero, celular, cara o alimentos crudos. Ni los guantes ni el gel reemplazan el lavado."
      },
      {
        tipo: "detectar",
        escena: "nevera",
        situacion: "Abres la nevera para guardar un pedido y revisas cómo está organizada.",
        objetos: [
          { id: "pollo", nombre: "Pollo crudo arriba, sin tapa", peligro: true },
          { id: "ensalada", nombre: "Recipiente de ensalada" },
          { id: "salsas", nombre: "Salsas tapadas y rotuladas" },
          { id: "leche", nombre: "Leche cerrada" }
        ],
        acierto: "Ese pollo gotea sobre lo que está listo para comer.",
        riesgo: "Los jugos del pollo caen sobre la ensalada y llevan bacterias a un alimento que no se va a cocinar.",
        regla: "Lo crudo va abajo, tapado y rotulado. Lo listo para comer va siempre arriba."
      }
    ]
  },
  {
    nombre: "Bodega y aseo",
    peligro: "Cargas y químicos",
    situaciones: [
      {
        tipo: "decision",
        escena: "bulto",
        situacion: "Llegó un bulto de harina pesado y hay que llevarlo del piso a la bodega.",
        opciones: [
          { texto: "Usar el carro o pedir ayuda, y levantar doblando las rodillas", correcta: true },
          { texto: "Doblar la espalda y levantarlo de un solo tirón" },
          { texto: "Cargarlo al hombro para terminar en un solo viaje" }
        ],
        acierto: "Las piernas hacen la fuerza y tu espalda queda protegida.",
        riesgo: "Doblar la espalda con peso, o cargarlo de un lado, puede causar lesiones de columna que duran años.",
        regla: "Primero el carro o un compañero. Si levantas: rodillas dobladas, espalda recta, carga pegada al cuerpo y sin girar el tronco."
      },
      {
        tipo: "decision",
        escena: "mezcla",
        situacion: "Hay una mancha difícil en el piso. Un compañero propone mezclar cloro con vinagre para que limpie más.",
        opciones: [
          { texto: "Mezclarlos en el balde, pero con la puerta abierta" },
          { texto: "Usar un solo producto, según su etiqueta y con guantes", correcta: true },
          { texto: "Mezclar poquito, solo para esa mancha" }
        ],
        acierto: "Acabas de evitar un gas tóxico en la cocina.",
        riesgo: "El cloro con vinagre u otros ácidos suelta gas tóxico, y con amoníaco también. Irrita ojos y pulmones incluso en poca cantidad.",
        regla: "Los químicos no se mezclan: ni con vinagre, ni con detergentes, ni con desengrasantes. Uno a la vez, según la etiqueta y con guantes y gafas."
      },
      {
        tipo: "detectar",
        escena: "aseo",
        situacion: "Entras al cuarto de aseo por los productos para el cierre.",
        objetos: [
          { id: "gaseosa", nombre: "Botella de gaseosa con líquido azul", peligro: true },
          { id: "cloro", nombre: "Cloro en su envase original" },
          { id: "guantes", nombre: "Guantes de caucho" },
          { id: "trapero", nombre: "Trapero colgado" }
        ],
        acierto: "Sin etiqueta, cualquiera podría beberse ese químico.",
        riesgo: "Un químico en una botella de bebida se confunde con una bebida: puede causar una intoxicación grave.",
        regla: "Todo químico va en su envase original o en uno rotulado, y lejos de los alimentos. Nunca en botellas de bebida."
      }
    ]
  }
];
