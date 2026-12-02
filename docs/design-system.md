---
name: "Sudoku Estudio"
description: "Sistema de diseño editorial y táctil en modo claro para jugar Sudoku con guardado automático de avances en Básico, Intermedio y Pro."
---

## Overview

Sudoku Estudio adopta una estética editorial serena sobre papel cálido, inspirada en los cuadernos de pasatiempos impresos de alta calidad y las herramientas de enfoque modernas. Está pensado para jugadores hispanohablantes que buscan concentración sin distracciones visuales, con acceso inmediato al tablero y visibilidad clara de su progreso acumulado en los niveles Básico, Intermedio y Pro.

El sistema combina superficies tonales suaves en tonos marfil y papel cálido con un verde bosque profundo para las acciones principales y un acento terracota para los indicadores de progreso, rachas y estados de atención.

## Colors

La paleta parte de un fondo de papel cálido (`#FCF9F4`) con capas tonales escalonadas para separar el tablero de las tarjetas de nivel y los controles sin recurrir a sombras pesadas.

- **Primary (`#004534` / `#1B5E4A`):** Verde bosque profundo que transmite calma y precisión. Se usa en el nivel activo, botones principales, celdas seleccionadas y cifras ingresadas por el jugador.
- **Secondary / Accent (`#A23E18` / `#C85A32`):** Terracota cálido reservado para acentos de progreso, medallas de victoria y alertas sutiles.
- **Surface tiers:** Escala de papel cálido (`surface` → `surface-container-low` → `surface-container` → `surface-container-high`) para jerarquizar el tablero, las tarjetas laterales y el teclado numérico.
- **Semantic states:** Rojo carmesí (`error` / `error-container`) exclusivo para conflictos o errores en el tablero, y verde suave (`primary-tint`) para resaltar filas, columnas y bloques relacionados.

```yaml
colors:
  accent: "#C85A32"
  success: "#1B5E4A"
  on-success: "#FFFFFF"
  success-container: "#E3F2EC"
  on-success-container: "#003829"
  peer-highlight: "#EBF2EE"
  same-digit: "#D4E8DF"
  light:
    primary: "#004534"
    on-primary: "#FFFFFF"
    primary-container: "#1B5E4A"
    on-primary-container: "#FFFFFF"
    secondary: "#A23E18"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDBCF"
    on-secondary-container: "#6F2000"
    tertiary: "#622D26"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDAD5"
    on-tertiary-container: "#53211B"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FCF9F4"
    on-background: "#1C1C19"
    surface: "#FCF9F4"
    surface-dim: "#DCDAD5"
    surface-bright: "#FCF9F4"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F3EE"
    surface-container: "#F0EDE9"
    surface-container-high: "#EBE8E3"
    surface-container-highest: "#E5E2DD"
    on-surface: "#1C1C19"
    surface-variant: "#DBE5DE"
    on-surface-variant: "#404944"
    outline: "#707974"
    outline-variant: "#BFC9C3"
    inverse-surface: "#31302D"
    inverse-on-surface: "#F3F0EB"
    inverse-primary: "#93D4BA"
  dark:
    primary: "#93D4BA"
    on-primary: "#003829"
    primary-container: "#1B5E4A"
    on-primary-container: "#94D5BC"
    secondary: "#FFB59C"
    on-secondary: "#5C1900"
    secondary-container: "#852A03"
    on-secondary-container: "#FFA080"
    tertiary: "#FFB4A9"
    on-tertiary: "#53211B"
    tertiary-container: "#7E433B"
    on-tertiary-container: "#FFB6AC"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#131411"
    on-background: "#E5E2DD"
    surface: "#131411"
    surface-dim: "#131411"
    surface-bright: "#3A3936"
    surface-container-lowest: "#0E0E0C"
    surface-container-low: "#1C1C19"
    surface-container: "#20201D"
    surface-container-high: "#2A2A27"
    surface-container-highest: "#353532"
    on-surface: "#E5E2DD"
    surface-variant: "#404944"
    on-surface-variant: "#BFC9C3"
    outline: "#89938D"
    outline-variant: "#404944"
    inverse-surface: "#E5E2DD"
    inverse-on-surface: "#31302D"
    inverse-primary: "#286955"
```

## Typography

Combinamos **Newsreader** para títulos editoriales con carácter literario, **Work Sans** para controles, etiquetas e interfaz general por su excelente legibilidad en español, y **Fira Code** para el cronómetro, los contadores de progreso y los números de las celdas cuando se requiere alineación tabular precisa.

```yaml
typography:
  display-lg:
    fontFamily: "Newsreader"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Newsreader"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Newsreader"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Newsreader"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Work Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Work Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Work Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Work Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Work Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-lg:
    fontFamily: "Fira Code"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Fira Code"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Fira Code"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

En escritorio (`>= 1024px`) la aplicación se organiza en una composición centrada de tres zonas sobre una cuadrícula de ancho máximo `1200px`: riel izquierdo compacto con los avances guardados de **Básico**, **Intermedio** y **Pro**; zona central protagonista para el tablero 9x9; y columna derecha compacta con herramientas de juego y teclado numérico 1–9. En móvil y tableta (`< 1024px`) se apila en una sola columna manteniendo el selector de niveles arriba, el tablero al centro y el teclado debajo.

La escala de espaciado sigue un paso base de `4px` y `8px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

La jerarquía visual se construye mediante **capas tonales** (`surface` → `surface-container-low` → `surface-container-lowest`) y **bordes finos de bajo contraste** (`outline-variant` de `1px`), evitando sombras difusas pesadas o efectos de vidrio esmerilado (`backdrop-blur`). El tablero 9x9 se asienta sobre `surface-container-lowest` (`#FFFFFF`) con bordes exteriores firmes de `2px` en `on-surface` y divisores de subcuadrícula 3x3 de `2px` para garantizar lectura instantánea.

## Shapes

El lenguaje de formas combina controles tipo píldora (`full`) en las pestañas de nivel y etiquetas de estado con un marco de tablero de `12px` (`md`) y teclas numéricas de `8px` (`DEFAULT`), logrando un equilibrio entre suavidad táctil y precisión geométrica.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Las transiciones son rápidas y precisas, pensadas para acompañar la escritura de números y la activación de notas sin distraer. Se anima únicamente `transform`, `opacity` y color; se respeta `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tono de voz:** Claro, sereno y alentador, en español neutro. Sin tecnicismos innecesarios ni frases promocionales vacías.
- **Capitalización:** Tipo oración en etiquetas y mensajes ("Partida guardada", "Nueva partida"); título corto en niveles ("Básico", "Intermedio", "Pro").
- **Terminología:** Usar siempre *Básico*, *Intermedio* y *Pro* para los niveles; *Notas* para marcas de lápiz; *Pista* para ayuda; *Errores* para fallos.
- **Etiquetas de acción:** Verbos directos y breves (*Deshacer*, *Borrar*, *Notas*, *Pista*, *Reiniciar*, *Nueva partida*).
- **Números y tiempos:** Cronómetro y mejores tiempos en formato `MM:SS` con dígitos tabulares (`tabular-nums`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
