---
description: Replicar carrusel existente con el formato oscuro y logo de Guillermo Ramirez
---
# Flujo para Generar y Automatizar Carruseles de Guillermo

Este workflow automatiza la creación de los carruseles de Instagram garantizando que todas las piezas visuales respeten de manera idéntica el estilo de "Guillermo" (fondo oscuro tipografía Inter, tamaños y marca de agua).

## Pasos de Ejecución

### 1. Inyectar el contenido en el HTML Base
Al recibir los textos o el carrusel de referencia provisto por el usuario, modifica el documento base:
Archivo: `/Users/usuario/Documents/pagina guillermo/website/instagram_posts.html`

- **Reglas del Template HTML:**
  - Mantén el contenedor original `<div class="post" id="preview-X">`.
  - Asegúrate de no quitar los elementos gráficos de fondo (`<div class="bg-gradient"></div>` y `<div class="bg-image"></div>`).
  - Adapta el texto dentro del apartado `<div class="content">`. Usa las etiquetas `<h1>`, `<h2>` y las clases preexistentes (`.list-text`, `.highlight-bold`, `.highlight-italic-bold`, `.spacing-large`) para darle jerarquía a los textos idéntica al diseño anterior.
  - **La marca de agua en todos los posts DEBE SER ESTA (No modificar):**
```html
<div class="watermark">
    <img src="/Users/usuario/.gemini/antigravity/brain/cb8c2350-45e6-4e8b-ba14-fab6f3046330/gr_balanced_refined_weight_1773094268682.png" alt="GR Logo">
    <span>GR GUILLERMO RAMIREZ</span>
</div>
```

### 2. Actualizar el código de extracción en Puppeteer (opcional)
Si el nuevo carrusel tiene más de 7 slides, recuerda entrar a `/Users/usuario/Documents/pagina guillermo/website/render_ig/render.js` y cambiar el loop `for (let i = 1; i <= X; i++)` acorde a la nueva cantidad.

### 3. Renderizar las imágenes finales
Utilizaremos Puppeteer para rasterizar cada Post de manera individual e independiente a tamaño real (1080x1080) evitando errores gráficos.

// turbo
```bash
cd "/Users/usuario/Documents/pagina guillermo/website/render_ig" && node render.js
```

### 4. Notificar
Informa al usuario que sus posts ya se han renderizado en alta calidad (como `Post_1_Cuadrado.png`, `Post_2_Cuadrado.png`, etc.) y han sido guardados en el directorio raíz de la carpeta `website`.
