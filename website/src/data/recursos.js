/* ============================================================
   RECURSOS / PROMPTS
   ============================================================

   Para agregar un recurso nuevo (cada vez que subas un reel):
   copiá un bloque entero de los de abajo, pegalo arriba de todo
   de la lista y cambiale los datos. Listo, aparece solo en la web.

   Campos:
   - id         : texto corto y único, sin espacios (se usa en la URL)
   - titulo     : nombre del recurso, corto y claro
   - problema   : qué le resuelve a la persona (1 o 2 líneas)
   - categoria  : agrupa los recursos en los filtros de arriba
   - tiempo     : cuánto tarda en aplicarlo (ej: "5 min")
   - herramienta: dónde se usa el prompt (ej: "ChatGPT", "Claude")
   - reel       : link del reel de Instagram (o null si todavía no hay)
   - prompt     : el prompt completo, entre backticks
   - comoUsarlo : lista de pasos cortos (opcional, puede ir vacía [])

   Las categorías se generan solas a partir de lo que escribas acá.
   ============================================================ */

const recursos = [
  {
    id: 'respuestas-whatsapp',
    titulo: 'Respuestas de WhatsApp que no espantan al cliente',
    problema:
      'Contestás siempre lo mismo y a las corridas. Este prompt te arma respuestas listas para las 10 preguntas que más te hacen, con tu tono.',
    categoria: 'Ventas',
    tiempo: '10 min',
    herramienta: 'ChatGPT o Claude',
    reel: null,
    prompt: `Actuá como responsable de atención al cliente de mi negocio.

MI NEGOCIO: [describí en 2 líneas qué vendés y a quién]
MI TONO: [ej: cercano, tuteo, argentino, sin formalismos]

Necesito que armes respuestas listas para copiar y pegar para las 10 consultas que más recibo por WhatsApp. Las consultas son:
1. [consulta 1]
2. [consulta 2]
3. [seguí hasta 10]

Para cada una devolveme:
- La respuesta lista para enviar (máximo 4 líneas, que se lea bien en el celular)
- Una variante más corta para cuando estoy apurado
- Si corresponde, una pregunta al final que haga avanzar la venta

No uses lenguaje corporativo ni frases hechas. Escribí como le hablaría un dueño a un cliente que le importa.`,
    comoUsarlo: [
      'Completá los corchetes con los datos de tu negocio.',
      'Pegá tus 10 consultas más frecuentes (miralas en tu WhatsApp real).',
      'Guardá las respuestas como respuestas rápidas en WhatsApp Business.',
    ],
  },
  {
    id: 'analisis-numeros-mes',
    titulo: 'Entender tus números del mes sin ser contador',
    problema:
      'Tenés los datos pero no sabés qué te están diciendo. Este prompt traduce tus números en decisiones concretas para el mes que viene.',
    categoria: 'Gestión',
    tiempo: '15 min',
    herramienta: 'ChatGPT o Claude',
    reel: null,
    prompt: `Sos un analista que ayuda a dueños de PyMEs a leer sus propios números.

DATOS DEL MES:
- Facturación: [monto]
- Costo de la mercadería vendida: [monto]
- Gastos fijos: [monto]
- Gastos variables: [monto]
- Cantidad de ventas: [número]
- Mes anterior facturó: [monto]

Analizá esto y devolveme:
1. Los 3 números que más me tienen que preocupar, explicados en criollo (sin jerga contable)
2. Qué está pasando con mi margen y si mejoró o empeoró contra el mes anterior
3. Las 3 acciones concretas que tomaría yo en tu lugar este mes, ordenadas por impacto
4. Una alerta si ves algo que puede romperse en los próximos 90 días

Sé directo. Si algo está mal, decímelo sin vueltas.`,
    comoUsarlo: [
      'Juntá los números del mes cerrado (no estimes, usá datos reales).',
      'Pegá el prompt con tus montos.',
      'Repetilo todos los meses y compará las alertas: ahí está el patrón.',
    ],
  },
  {
    id: 'descripciones-producto',
    titulo: 'Descripciones de producto que se entienden',
    problema:
      'Subís productos sin descripción o con una línea suelta. Este prompt te arma fichas completas listas para publicar.',
    categoria: 'Ventas',
    tiempo: '5 min',
    herramienta: 'ChatGPT o Claude',
    reel: null,
    prompt: `Escribí la descripción de este producto para mi tienda online.

PRODUCTO: [nombre]
CARACTERÍSTICAS: [material, talles, colores, medidas, lo que tengas]
A QUIÉN LE SIRVE: [tipo de cliente]
PRECIO: [monto]

Devolveme:
- Un título de hasta 60 caracteres que incluya lo que la gente busca
- Una descripción de 3 párrafos cortos: qué es, para qué le sirve, y qué incluye
- 5 bullets con las características técnicas
- 3 preguntas frecuentes con su respuesta

Escribí en español rioplatense, sin exagerar ni prometer de más. Si un dato no te lo di, no lo inventes: marcalo como [COMPLETAR].`,
    comoUsarlo: [
      'Cargá los datos reales del producto, aunque estén incompletos.',
      'Revisá todo lo que quede marcado como COMPLETAR antes de publicar.',
      'Reutilizá el mismo prompt para toda una categoría de productos.',
    ],
  },
];

export default recursos;
