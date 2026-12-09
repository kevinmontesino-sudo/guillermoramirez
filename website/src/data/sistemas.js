// Textos de /sistemas (Sistematizá). Se editan acá, sin tocar los componentes.

// Número con código de país y sin signos (ej: '5493815551234').
// Vacío: los botones llevan al formulario.
export const WHATSAPP = '';

export const PASOS = [
  {
    nombre: 'Diagnosticar',
    texto: 'Relevamos quién hace qué y dónde se frena la operación.',
  },
  {
    nombre: 'Ordenar',
    texto: 'Definimos responsabilidades y procesos antes de tocar un programa.',
  },
  {
    nombre: 'Conectar',
    texto: 'Ventas, stock, WhatsApp y finanzas comparten la misma información.',
  },
  {
    nombre: 'Automatizar',
    texto: 'Las tareas repetitivas se resuelven solas. El equipo se concentra en vender.',
  },
];

export const SITUACIONES = [
  'La misma información se carga en tres lugares.',
  'El stock registrado no coincide con el real.',
  'Las consultas se pierden por falta de respuesta.',
  'La operación depende de que una persona esté.',
];

// unaVez: el video se reproduce una vez y queda en el último cuadro
export const FRENTES = [
  {
    video: 'local',
    unaVez: true,
    velocidad: 1.35,
    alt: 'Una impresora imprime una etiqueta junto a un lector de códigos y prendas dobladas',
    titulo: 'Venta en el local',
    texto:
      'Stock, caja y ventas en un solo sistema. Cada venta descuenta stock, emite su ticket y queda en el cierre del día.',
    etiquetas: ['Stock', 'Caja', 'Promociones', 'Etiquetas'],
  },
  {
    video: 'online',
    velocidad: 1.35,
    alt: 'Cajas de envío giran alrededor de un teléfono con una prenda en pantalla',
    titulo: 'Venta online',
    texto:
      'Tienda propia integrada con Tiendanube y con el stock real, para vender a toda hora sin ofrecer lo que no hay.',
    etiquetas: ['E-commerce', 'Tiendanube', 'Stock real'],
  },
  {
    video: 'telefono',
    velocidad: 1.2,
    alt: 'Muchos mensajes llegan y giran alrededor de un teléfono',
    titulo: 'Venta por teléfono',
    texto:
      'La inteligencia artificial responde las consultas y las deriva a un vendedor cuando hay que cerrar.',
    etiquetas: ['WhatsApp', 'Inteligencia artificial', 'Vendedores'],
  },
];

// Bloque de administración: la IA trabajando, vista desde la compu y el teléfono
export const ADMINISTRACION = {
  etiqueta: 'Administración y equipo',
  titulo: 'La IA trabaja. Vos hacés crecer la empresa.',
  texto:
    'Es como sumar cinco empleados en una sola inteligencia artificial, con informes en tiempo real. Te despeja la cabeza para que te dediques a lo que más rentabilidad le da a tu empresa.',
};

export const EQUIPO = { titulo: 'Cinco puestos, una sola IA' };

// Todo lo que sigue son datos de ejemplo para la pantalla ilustrativa
// Datos de ejemplo para el tablero (la pantalla aclara que son ilustrativos)
export const CAJA = { nombre: 'Caja del día', valor: '$\u00a01.284.500', delta: '+12,4 %' };

export const INDICADORES = [
  { codigo: 'GAS', nombre: 'Gastos del día', valor: '$\u00a0312.000', delta: '\u22123,1 %' },
  { codigo: 'EQP', nombre: 'Equipo en turno', valor: '9 de 10', delta: '+1' },
  { codigo: 'HRS', nombre: 'Horas de la semana', valor: '312 h', delta: '+1,8 %' },
];

export const PUESTOS = [
  { codigo: 'CAJ', nombre: 'Caja', tarea: 'Controló el cierre del día' },
  { codigo: 'STK', nombre: 'Stock', tarea: 'Avisó qué hay que reponer' },
  { codigo: 'ATN', nombre: 'Atención', tarea: 'Respondió las consultas' },
  { codigo: 'ADM', nombre: 'Administración', tarea: 'Calculó sueldos con las fichas' },
  { codigo: 'INF', nombre: 'Informes', tarea: 'Envió el resumen a tu teléfono' },
];

export const AVISOS = [
  { de: 'Vos', texto: '¿Cómo cerró el día?', propio: true },
  { de: 'Claude', texto: 'Caja cerrada sin diferencias: $\u00a01.284.500.' },
  { de: 'Stock', texto: 'Tres productos para reponer mañana.' },
  { de: 'Equipo', texto: '9 personas ficharon hoy. 1 con franco.' },
];

export const RECURSOS = [
  { nombre: 'Ingresos', texto: 'Ventas por local y por canal.' },
  { nombre: 'Costos', texto: 'Gastos y sueldos con cálculos automáticos.' },
  { nombre: 'Productividad', texto: 'Asistencia, horas y rendimiento del equipo.' },
  { nombre: 'Procesos', texto: 'Una misma forma de trabajar en cada sucursal.' },
];

export const COMIENZO = [
  {
    nombre: 'Primera reunión',
    texto: 'Con Guillermo Ramírez. Cómo funciona tu empresa y qué querés lograr.',
  },
  {
    nombre: 'Diagnóstico y mentoría',
    texto: 'Ordenamos responsabilidades, procesos y números, para invertir con criterio.',
  },
  {
    nombre: 'Tu sistema',
    texto: 'Recién entonces construimos y conectamos lo que tu operación necesita.',
  },
];

export const PREGUNTAS = [
  {
    p: '¿Tengo que cambiar la forma de trabajar de mi empresa?',
    r: 'Solo lo que convenga ordenar. El sistema se construye sobre cómo funciona tu operación.',
  },
  {
    p: '¿Se integra con las herramientas que ya uso?',
    r: 'En el diagnóstico revisamos tus planillas, tu tienda y tus sistemas actuales, y te indicamos qué se puede integrar.',
  },
  {
    p: '¿Cuál es la inversión?',
    r: 'Depende del alcance. La primera charla no tiene costo y de ahí surge qué conviene hacer.',
  },
  {
    p: '¿Sirve para una empresa chica?',
    r: 'Sí, cuando hay tareas que se repiten todos los días. Si no conviene, te lo vamos a decir.',
  },
];
