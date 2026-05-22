# Análisis completo — Milkinside /about
> Fecha: 23 Feb 2026  
> URL: https://www.milkinside.com/about  
> Propósito: Referencia de diseño para replicar patrones en la página de Guillermo

---

## 1. Stack Técnico

| Tecnología | Detalle |
|------------|---------|
| **Framework** | Next.js (React) |
| **CSS** | CSS-in-JS (clases ofuscadas/generadas) — probablemente Styled Components o CSS Modules |
| **3D / WebGL** | Three.js o similar (globo terráqueo, logo "M" holográfico) |
| **Scroll** | Smooth scroll customizado (tipo Lenis/Locomotive Scroll) |
| **Animaciones** | Scroll-triggered (posiblemente GSAP + ScrollTrigger o Framer Motion) |

---

## 2. Estructura HTML — Secciones

### 2.1 Navegación (Nav fijo)
- **Posición:** Fixed top, full width
- **Layout:** 3 columnas — Logo (izq) | "ABOUT" con dot indicator (centro) | "LET'S TALK" (derecha)
- **Tipografía del logo:** Bold, tracking amplio, tipo stencil/block → "MILKINSIDE"
- **Interacción:** Los links tienen hover sutil (dot que se desplaza, micro-shift del texto)
- **Fondo:** Transparente sobre el hero, se integra con el contenido

### 2.2 Hero Section (100vh)
- **Fondo:** Video o imagen con efecto de **blur gaussiano dinámico** + overlay oscuro semi-transparente
- **El fondo cambia al scrollear** — se revelan escenas 3D/CGI diferentes (edificio modernista, paisaje surreal con altavoces)
- **Título H1:** `"We're Milkinside"` — sans-serif extra-light, ~80-100px, color blanco
- **Subtexto H3:** Descripción de la agencia en gris claro (#999 aprox), max-width ~600px, line-height generoso (~1.6)
- **Footer del hero:** `"Milkinside"` (izq) + `"Since 2011"` (centro) en texto pequeño blanco/gris
- **Espacio negativo:** Enorme — el texto ocupa menos del 40% del viewport

### 2.3 "What we do" — Panel de Servicios (fondo claro)
- **Transición:** Del hero oscuro al fondo gris claro/lavanda (#f0f0f5 aprox)
- **Header:** `"What we do"` (H2 grande) | `"Milkinside"` (label derecha) | Flecha ↗ (icono)
- **Layout:** 2 columnas
  - **Izquierda:** Texto descriptivo + lista de servicios
    - "Since 2011, we've been creating digital products..."
    - Branding and visual identity
    - Animations and unique graphics
    - Digital product design
    - Comprehensive solutions
  - **Derecha:** Render 3D de la "M" en estilo glassmorphism/holográfico iridiscente (violeta/azul/rosa)
- **Comportamiento:** Panel tipo acordeón expandible con la flecha ↗

### 2.4 "Digital Product Strategy" — Grid de Servicios
- **Header:** `"Digital product strategy"` | `"Services"` | Flecha ↗
- **Grid:** 4 columnas × 3 filas, separados por líneas finas (#ddd)
- **Contenido del grid:**

| Fila | Col 1 | Col 2 | Col 3 | Col 4 |
|------|-------|-------|-------|-------|
| 1 | Digital Product Design | Visual Design | User Experience Design (UX) | Information Architecture |
| 2 | Design-to-Development | UX + Heuristic Audits | User Interface Design (UI) | Design Systems |
| 3 | Accessibility Audits | CGI Production | Microinteraction Animation | User Flows |

- **Tipografía:** Regular weight, ~16-18px, gris oscuro
- **Espaciado:** Padding generoso dentro de cada celda (~40px vertical)

### 2.5 "Our Heart" — Clientes (Trusted By)
- **Header:** `"Our heart"` | `"Trusted by"` | Flecha ↗
- **Grid:** 4 columnas × 4 filas, mismo estilo visual que servicios
- **Clientes:**

| Fila | Col 1 | Col 2 | Col 3 | Col 4 |
|------|-------|-------|-------|-------|
| 1 | Vast Data | OPPO | Spotify | Viture |
| 2 | Vital Card | Mercedes Benz | Cirus Foundation | Spinn |
| 3 | SAS | Google | Bryzos | GAC |
| 4 | Natural AI | Honda | Ripple | Huawei Technologies |

### 2.6 Footer / CTA Final
- **Título grande:** `"We design digital products and services used by billions globally"`
- **Subtexto:** `"We've been waiting for you."` + descripción
- **CTA:** `"Let's talk about your next project"` + email `hello@milkinside.com`
- **Elemento visual:** Globo terráqueo 3D animado (WebGL/Three.js) renderizado en tiempo real

---

## 3. Paleta de Colores

| Zona | Color | Uso |
|------|-------|-----|
| Hero fondo | `#1a1a2e` → gradiente oscuro azulado | Fondo del hero con overlay |
| Hero texto H1 | `#ffffff` | Título principal |
| Hero subtexto | `#999999` / `rgba(255,255,255,0.6)` | Descripción |
| Body secciones | `#f0f0f5` / lavanda muy claro | Fondo del cuerpo principal |
| Bordes grid | `#dddddd` / `rgba(0,0,0,0.1)` | Separadores entre items |
| Texto principal | `#1a1a1a` / casi negro | Títulos en secciones claras |
| Texto secundario | `#666666` | Labels como "Services", "Trusted by" |
| Acento holográfico | Violeta/azul/rosa iridiscente | Render 3D de la "M" |
| Borde página | Gradiente azul sutil en los bordes laterales | Marco decorativo |

---

## 4. Tipografía

| Elemento | Peso | Tamaño aprox | Estilo |
|----------|------|--------------|--------|
| Logo "MILKINSIDE" | Extra-Bold | 16-18px | Uppercase, letter-spacing amplio, tipo stencil |
| H1 Hero | Extra-Light (100-200) | 80-100px | Normal case, sans-serif geométrica |
| H3 Hero subtexto | Light (300) | 20-22px | Normal case, line-height ~1.6 |
| H2 Secciones ("What we do") | Light (200-300) | 50-60px | Normal case |
| Labels ("Services") | Regular (400) | 16-18px | Normal case, color gris |
| Grid items | Regular (400) | 16-18px | Normal case |
| Nav items | Medium (500) | 14px | Uppercase, letter-spacing |
| Fuente probable | Inter, Helvetica Neue, o similar sans-serif geométrica | — | — |

---

## 5. Animaciones & Interacciones

### 5.1 Scroll Suavizado (Smooth Scroll)
- El scroll nativo del browser está reemplazado por un sistema suavizado
- Probablemente usa **Lenis** o **Locomotive Scroll**
- Crea una sensación de "deslizamiento" fluido entre secciones

### 5.2 Scroll-Triggered Animations
- Los textos aparecen con **fade-in + translate-Y** (de abajo hacia arriba) al entrar en viewport
- Opacidad: 0 → 1, transform: translateY(30px) → translateY(0)
- Duración: ~600-800ms, easing: ease-out
- Probablemente **GSAP ScrollTrigger** o **Framer Motion**

### 5.3 Parallax Multi-capa
- El fondo del hero se mueve más lento que el contenido frontal
- Las imágenes del hero (escenas CGI) tienen diferentes velocidades de parallax
- Crea sensación de profundidad

### 5.4 Transición Hero → Body
- Al scrollear más allá del hero, el fondo cambia gradualmente de oscuro a claro
- Es una transición suave, no un corte abrupto
- Se logra con un div de transición con gradiente o cambio de opacidad

### 5.5 Acordeones Expandibles
- Las secciones ("What we do", "Digital product strategy", "Our heart") actúan como acordeones
- Cada una tiene una flecha ↗ que indica expandibilidad
- Al hacer click, el contenido del panel se revela con animación de height + opacity

### 5.6 Hover Effects
- **Nav links:** Dot indicator que se mueve, micro-desplazamiento del texto
- **Grid items (clientes/servicios):** Cambio sutil de color o subrayado al hover
- **CTA buttons:** Transición de color/escala suave

### 5.7 Elementos 3D (WebGL)
- Logo "M" holográfico: Render 3D con material iridiscente (PBR), rota sutilmente
- Globo terráqueo: Esfera 3D con textura de mapa, rotación continua lenta
- Escenas del hero: Renders CGI pre-generados o video loop

---

## 6. Layout & CSS Patterns

### Estructura general
```
┌─────────────────────────────────────────────────┐
│  NAV FIJO (position: fixed; z-index: 100)       │
│  ├── Logo (left)                                │
│  ├── Page indicator (center)                    │
│  └── CTA (right)                                │
├─────────────────────────────────────────────────┤
│                                                 │
│  HERO (height: 100vh; position: relative)       │
│  ├── BG Layer (video/img + blur + overlay)      │
│  ├── Content (position: absolute; bottom/left)  │
│  └── Footer bar (position: absolute; bottom)    │
│                                                 │
├─────────────────────────────────────────────────┤
│  BODY SECTIONS (background: #f0f0f5)            │
│  ├── Section header (display: flex; justify:    │
│  │   space-between; border-bottom: 1px solid)   │
│  ├── Content area (grid o flex según sección)   │
│  └── Separador (border-bottom: 1px solid)       │
│                                                 │
│  GRID PATTERN (repeated):                       │
│  display: grid;                                 │
│  grid-template-columns: repeat(4, 1fr);         │
│  gap: 0;                                        │
│  border-bottom: 1px solid rgba(0,0,0,0.1);      │
│                                                 │
├─────────────────────────────────────────────────┤
│  FOOTER CTA (dark background again)             │
│  ├── Big title                                  │
│  ├── 3D Globe (canvas WebGL)                    │
│  └── Contact links                              │
└─────────────────────────────────────────────────┘
```

### CSS clave
```css
/* Whitespace extremo */
section { padding: 80px 40px; }

/* Grid de servicios/clientes */
.grid { 
  display: grid; 
  grid-template-columns: repeat(4, 1fr); 
}
.grid-item { 
  padding: 30px 20px; 
  border-bottom: 1px solid rgba(0,0,0,0.1); 
  border-right: 1px solid rgba(0,0,0,0.1); 
}

/* Tipografía hero */
h1 { 
  font-weight: 100; 
  font-size: clamp(3rem, 6vw, 6rem); 
  letter-spacing: -0.02em; 
}

/* Smooth scroll container */
html { scroll-behavior: smooth; }
/* O mejor: usar librería como Lenis */
```

---

## 7. Patrones Replicables para tu página

1. **Hero cinematográfico** con video/imagen blur + texto grande extra-light
2. **Nav minimalista** con 3 elementos (logo | page | CTA)
3. **Transición oscuro → claro** entre hero y contenido
4. **Grid 4 columnas** para listar servicios/clientes con líneas finas
5. **Acordeones** con headers tipo "Título | Label | Flecha ↗"
6. **Scroll suavizado** con Lenis o similar
7. **Fade-in on scroll** para revelar contenido progresivamente
8. **Espacio negativo extremo** — mucho padding, poco contenido por viewport
9. **Contraste tipográfico** — títulos ultra-light vs. body regular weight

---

## 8. Screenshots de referencia

Las capturas de pantalla están guardadas en:
- Hero inicial: `initial_load_*.png`
- Scroll servicios: `scroll_1_*.png`, `scroll_2_*.png`
- Grid servicios: `scroll_3_*.png`
- Clientes: `scroll_4_*.png`
- Vista general: `scroll_middle_*.png`
- Hover nav: `hover_about_*.png`, `hover_lets_talk_*.png`

Ubicación: directorio de artifacts del proyecto.

---

> **Nota:** Este documento sirve como referencia completa para replicar los patrones de diseño de Milkinside en la página de Guillermo. Se puede adaptar la estructura, paleta y animaciones según las necesidades del proyecto.
