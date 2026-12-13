/**
 * Datos de ejemplo (mocks) usados ÚNICAMENTE en modo desarrollo local (`vite dev`)
 * cuando no están corriendo las funciones serverless `/api`.
 * En producción (Vercel) la tienda siempre consulta `/api/pdfs` (Neon Postgres).
 */

export const MOCK_BANNERS = {
  cinta_superior: {
    ubicacion: 'cinta_superior',
    badge: 'DESCARGA INMEDIATA',
    titulo: 'Pagás con Mercado Pago y descargás el PDF al instante',
    subtitulo: '',
    cta_texto: '',
    cta_url: '',
    imagen_url: null,
    activo: true,
  },
  hero: {
    ubicacion: 'hero',
    badge: 'GUÍAS PRÁCTICAS · EDICIÓN 2026',
    titulo: 'Manuales accionables para ordenar y escalar tu negocio sin vueltas',
    subtitulo:
      'Lo que aplicamos todos los días en empresas reales, bajado a guías en PDF listas para implementar hoy mismo.',
    cta_texto: 'Ver guía destacada',
    cta_url: '#destacado',
    imagen_url: null,
    activo: true,
  },
};

export const MOCK_PRODUCTOS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    titulo: 'Sistema Operativo para PyMEs en 30 Días',
    slug: 'sistema-operativo-pymes-30-dias',
    descripcion_corta:
      'El paso a paso para dejar atrás las planillas rotas y ordenar ventas, stock, cobros y administración.',
    descripcion:
      'Guía práctica de 68 páginas con el método exacto que usamos para ordenar negocios reales sin sumar estructura.\n\nQué vas a encontrar adentro:\n- Diagnóstico de cuellos de botella en ventas, stock y caja\n- Mapa de procesos mínimos para que el negocio no dependa de tu cabeza\n- Checklists de implementación semanal listos para bajar a tu equipo\n- Cómo detectar tareas repetitivas listas para automatizar',
    precio_ars: 19900,
    portada_url: null,
    archivo_nombre: 'sistema-operativo-pymes-30-dias.pdf',
    archivo_tamano_bytes: 2450000,
    orden: 1,
    destacado: true,
    activo: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    titulo: 'Manual de Automatización con Agentes de IA',
    slug: 'manual-automatizacion-agentes-ia',
    descripcion_corta:
      '5 flujos reales para delegar atención al cliente, reportes diarios y seguimiento comercial con IA.',
    descripcion:
      'Playbook sin humo pensado para dueños y equipos chicos que quieren resultados concretos esta semana.\n\nIncluye:\n- 5 arquitecturas reales probadas en negocios argentinos\n- Prompts estructurados listos para copiar y adaptar\n- Qué conviene automatizar primero y dónde no perder plata',
    precio_ars: 14900,
    portada_url: null,
    archivo_nombre: 'manual-automatizacion-agentes-ia.pdf',
    archivo_tamano_bytes: 1820000,
    orden: 2,
    destacado: false,
    activo: true,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    titulo: 'Tablero de Control Financiero para Dueños',
    slug: 'tablero-control-financiero-duenos',
    descripcion_corta:
      'Los 7 indicadores diarios que te muestran si tu negocio realmente está ganando plata.',
    descripcion:
      'Dejá de mirar el saldo del banco para adivinar cómo te fue el mes.\n\nIncluye:\n- Estructura de caja, margen real y punto de equilibrio\n- Rutina de revisión de 15 minutos cada lunes\n- Errores de costos ocultos en comercio y servicios',
    precio_ars: 12500,
    portada_url: null,
    archivo_nombre: 'tablero-control-financiero-duenos.pdf',
    archivo_tamano_bytes: 1410000,
    orden: 3,
    destacado: false,
    activo: true,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    titulo: 'Guía de WhatsApp y Seguimiento Comercial',
    slug: 'guia-whatsapp-seguimiento-comercial',
    descripcion_corta:
      'Cómo responder más rápido, ordenar presupuestos y recuperar ventas que hoy se enfrían.',
    descripcion:
      'El 70% de las ventas perdidas no se caen por precio: se caen por falta de seguimiento.\n\nIncluye:\n- Guiones claros de respuesta inicial y seguimiento sin ser pesado\n- Etiquetas y embudo mínimo para equipos de 1 a 5 personas\n- Métricas simples de tasa de cierre',
    precio_ars: 9900,
    portada_url: null,
    archivo_nombre: 'guia-whatsapp-seguimiento-comercial.pdf',
    archivo_tamano_bytes: 1180000,
    orden: 4,
    destacado: false,
    activo: true,
  },
];
