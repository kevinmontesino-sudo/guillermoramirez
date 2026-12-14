export default function AyudaTienda() {
  return (
    <div className="admin-box admin-box--wide">
      <h2>Cómo cargar un PDF en 4 pasos</h2>
      <p className="admin-sub">
        Guía rápida para publicar una nueva guía en <code>/pdfs</code> y dejarla lista para vender
        con Mercado Pago.
      </p>

      <ol className="tienda-ayuda-pasos">
        <li className="tienda-ayuda-paso">
          <span className="tienda-ayuda-num">1</span>
          <div>
            <h3>Prepará el PDF y la portada</h3>
            <p>
              Exportá el manual en formato <strong>PDF</strong> (máximo 50 MB). Si tenés una tapa
              diseñada, guardala en <strong>PNG, JPG o WebP</strong> (máximo 5 MB, ideal en formato
              vertical 3:4). Si no subís portada, la tienda genera una tapa tipográfica automática.
            </p>
          </div>
        </li>

        <li className="tienda-ayuda-paso">
          <span className="tienda-ayuda-num">2</span>
          <div>
            <h3>Completá los datos en la pestaña Productos</h3>
            <p>
              Cargá el <strong>título</strong> (el <strong>slug</strong> se arma solo para la URL{' '}
              <code>/pdfs/tu-slug</code>, pero podés editarlo antes de publicar), la{' '}
              <strong>descripción corta</strong>, el detalle de qué incluye (podés usar líneas que
              arranquen con <code>- </code> para viñetas) y el <strong>precio en ARS</strong>.
            </p>
          </div>
        </li>

        <li className="tienda-ayuda-paso">
          <span className="tienda-ayuda-num">3</span>
          <div>
            <h3>Subí el archivo, guardá y probá la descarga</h3>
            <p>
              Seleccioná el PDF y la portada, tocá <strong>Crear producto</strong> y esperá a que la
              barra llegue al 100%. Después tocá <strong>Probar descarga</strong> en la tabla para
              verificar que el archivo privado abra bien (el link temporal dura 60 segundos y solo lo
              puede generar el equipo).
            </p>
          </div>
        </li>

        <li className="tienda-ayuda-paso">
          <span className="tienda-ayuda-num">4</span>
          <div>
            <h3>Copiá el link con UTM para tus anuncios</h3>
            <p>
              En la fila del producto tocá <strong>Link / UTM</strong>, completá los parámetros de
              campaña que uses en Meta Ads o Instagram y copiá la URL lista. Cada venta que entre
              por ese enlace va a aparecer etiquetada automáticamente en la pestaña{' '}
              <strong>Ventas</strong>.
            </p>
          </div>
        </li>
      </ol>

      <div className="tienda-ayuda-tip">
        <strong>Dato útil:</strong> si un producto ya tuvo ventas, no se puede borrar para cuidar
        el historial contable. En ese caso usá el botón <strong>Desactivar</strong>: deja de
        mostrarse en la tienda pero todas las órdenes viejas quedan intactas.
      </div>
    </div>
  );
}
