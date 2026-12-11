# Green79

**Golf · control de juego.** Este manual de marca rige la identidad visual de Green79, aplicación personal de registro, análisis y mejora del juego de golf. La aplicación se distribuye a jugadores invitados y cada uno la conecta a su propia cuenta de Google Drive.

Estado: **propuesta pendiente de aprobación.** Se presentan tres alternativas de símbolo (A, B y C). Se recomienda la A. Una vez aprobada una alternativa, se retiran las otras dos y el manual queda como referencia definitiva para la aplicación Android, iPhone y web.

## 1. Concepto y personalidad

El nombre une el *green*, la zona donde se define cada hoyo, con el 79, una meta de ronda que exige un juego por debajo de un dígito de hándicap en la mayoría de campos. [Inferencia: la cifra funciona como meta aspiracional, no como dato técnico del campo.] La identidad debe transmitir tres atributos:

- **Precisión.** Datos claros, cifras grandes y legibles bajo el sol del campo.
- **Disciplina deportiva.** Estética de marcador y de equipo técnico, sin adornos gratuitos.
- **Elegancia sobria.** Verde profundo de *fairway* con un único acento lima de energía.

## 2. Logotipo

El logotipo se compone del **símbolo** y del **logotipo tipográfico** GREEN79. En este último, el 79 va en color de marca. El descriptor «GOLF · CONTROL DE JUEGO» es opcional y se usa solo a 160 px de ancho o más.

### Propuesta A (recomendada): «G con bandera»

![Logotipo A sobre fondo claro](logotipo/green79-logotipo-A-claro.svg)

![Logotipo A sobre fondo oscuro](logotipo/green79-logotipo-A-oscuro.svg)

La G se traza con un solo arco continuo. La barra interior de la letra se convierte en el asta de la bandera, y la bandera lima ocupa la abertura de la G. Cada elemento se reconoce como letra y como objetivo del juego a la vez. Es la opción más sólida a 24 px, el tamaño de un icono en la pantalla del teléfono. Además, la G identifica la marca sin depender del número.

### Propuesta B: «79 de marcador»

![Logotipo B sobre fondo claro](logotipo/green79-logotipo-B-claro.svg)

Las cifras siguen el estilo de un tablero de resultados. El ojo del 9 es una bola lima en el borde del hoyo y la curva inferior evoca el green. Es la opción más deportiva y comunica la meta de forma directa. A tamaños pequeños el 79 se lee bien, pero la bola pierde detalle.

### Propuesta C: «Escudo de club»

![Logotipo C sobre fondo oscuro](logotipo/green79-logotipo-C-oscuro.svg)

Un escudo de club enmarca la bandera, el green y la trayectoria de la bola. Transmite tradición e institucionalidad. Es la propuesta menos legible por debajo de 32 px y la que más se aleja del lenguaje de aplicación móvil.

### Reglas de uso del símbolo

- **Área de protección:** alrededor del símbolo se deja un margen libre igual a la altura de la bandera (1/6 del lado del contenedor).
- **Tamaño mínimo:** 24 px para el símbolo y 120 px de ancho para el logotipo completo sin descriptor.
- **Ícono de aplicación:** el contenedor cuadrado de esquinas redondeadas usa `radius-icon` (23 % del lado). En Android, el símbolo debe caber dentro de la zona segura del ícono adaptativo, que mide 66 dp de los 108 dp totales (Android Developers, s. f.). En iPhone el ícono se entrega cuadrado, a 1024 × 1024 px, y el sistema aplica la máscara de esquinas redondeadas; por eso el archivo para iOS no lleva esquinas propias (Apple, s. f.).
- **Versiones:** color sobre fondo claro, color sobre fondo oscuro (el 79 pasa de `emerald` a `lime`) y monocromo, para sellos o impresiones a una tinta.
- **Usos no permitidos:** deformar las proporciones, rotar el símbolo, cambiar el lima por otro color, aplicar sombras o degradados, o colocar el logotipo sobre fotografías sin una placa `fairway-deep` detrás.

## 3. Color

La paleta parte del verde profundo de *fairway* (`fairway-deep`) y de un único acento lima (`lime`). Los colores funcionales representan el campo: `sand` (búnker), `water` (agua) y `clay` (sobre par y penalidades).

| Token | Claro | Oscuro | Uso principal |
| --- | --- | --- | --- |
| `fairway-deep` | #0E2A20 | #0E2A20 | Insignia, navegación, símbolo |
| `fairway-band` · `on-deep` | #0E2A20 · #F4F6EF | #1F6B4A · #F4F6EF | Bandas de marca y el texto o trazo sobre ellas |
| `emerald` | #1F6B4A | #57C08C | Botones primarios, cifras bajo par |
| `lime` | #C6F25E | #C6F25E | Acento, estado activo, bandera |
| `surface` | #F4F6EF | #0B1F18 | Fondo general |
| `ink` | #0E2A20 | #F1F4EC | Texto principal |
| `sand` · `water` · `clay` | #7A6A44 · #2B6592 · #A8452A | #D8C79C · #7DB4E0 · #F08A66 | Arena, agua, sobre par |

Todos los pares texto-fondo superan la relación de contraste 4.5:1 que exige el criterio de éxito 1.4.3, *Contraste (mínimo)*, de las WCAG (W3C, s. f.), en ambos temas. El `lime` nunca se usa como texto sobre blanco (2.5:1); siempre va como fondo con texto `fairway-deep` (11.9:1) o como relleno gráfico. Los resultados bajo par y sobre par no se distinguen solo por tono: también llevan signo (−1, +2) y difieren en luminosidad.

## 4. Tipografía

- **Barlow Semi Condensed** (600 y 700): marcador, títulos y cifras. Sus proporciones condensadas permiten cifras grandes en pantallas estrechas y evocan la señalética deportiva.
- **Inter** (variable): texto de interfaz, formularios y lectura. Fue diseñada para pantalla y conserva su legibilidad en tamaños pequeños.

Ambas familias tienen licencia SIL Open Font License y se incluyen dentro de la aplicación. Así funcionan sin conexión en el campo y no dependen de servidores externos.

Escala: `score-xl` 64/60 · `display` 40/42 · `title` 26/30 · `subtitle` 17/24 · `body` 16/24 · `small` 14/20 · `label` 12/16 en mayúsculas con espaciado de 0.12 em.

## 5. Iconografía

Los iconos usan trazo lineal de 1.75 px sobre una retícula de 24 px, con terminaciones y uniones redondeadas, en el mismo lenguaje del arco de la G. El relleno se reserva para el estado activo, con fondo `lime` y trazo `fairway-deep`. Los iconos de golf (bandera, palo, bola, tee, búnker, agua) se dibujan con la misma retícula, para que convivan con los iconos de interfaz.

## 6. Ilustración técnica y animación del swing

Las ilustraciones técnicas son la columna pedagógica de la aplicación y siguen estas reglas:

- **Figura esquemática** del jugador en vista frontal (*face-on*) y vista desde la línea de juego (*down-the-line*). Las articulaciones se marcan en `ink` y los segmentos de referencia en `emerald`.
- **Cinco fases** por palo (preparación, subida, parte alta, impacto y terminación), con transición animada entre ellas y control para avanzar fase por fase.
- **Codificación cromática fija:** `lime` para la cabeza del palo y su trayectoria, `water` para las líneas de referencia (objetivo, plano y columna), `clay` para el error típico que se debe evitar y `sand` para el terreno.
- **Escenarios de juego:** lie en subida, en bajada, bola por encima o por debajo de los pies, búnker, rough y putt. Cada escenario muestra la inclinación del terreno y el ajuste de postura y de posición de bola.
- **Un mensaje por fase:** cada lámina comunica una sola idea clave en una frase y una única medida de control (por ejemplo: «bola a un ancho de bola del talón adelantado»).

## 7. Video de terceros

Los videos públicos de instructores se enlazan con el **reproductor oficial de YouTube**, nunca se descargan ni se copian. Cada recorte se define con un punto de inicio y uno de fin (por ejemplo, «swing con hierro 6, 1:12 a 1:38»). Junto al recorte se muestran el nombre del canal y del instructor. La aplicación indica qué observar en el recorte mediante la misma lámina técnica de la fase correspondiente.

## 8. Voz y tono

La aplicación habla en segunda persona, con frases cortas e instrucciones accionables («Coloca la bola…», «Registra tus putts…»). Se evitan la jerga innecesaria, los superlativos y los signos de exclamación. Las cifras usan coma decimal y la unidad se escribe completa la primera vez («metros», luego «m»).

## 9. Aplicación en la interfaz

- El encabezado de pantalla usa `display` en `ink` sobre `surface` y no lleva fotografías de fondo. Las fotografías se reservan para la portada de la ronda, siempre con una placa `fairway-deep` al 70 % detrás del texto.
- La barra de navegación inferior usa fondo `fairway-deep` y marca el elemento activo con una píldora `lime`.
- Las tarjetas usan `surface-card`, `radius-lg` y `shadow-card` en tema claro, y borde `line` en tema oscuro.
- Las cifras del marcador siempre van en Barlow Semi Condensed con números tabulares.
- El tema oscuro se activa según la preferencia del sistema operativo y se puede forzar desde Ajustes.

## Referencias

Android Developers. (s. f.). *Adaptive icons*. https://developer.android.com/develop/ui/views/launch/icon_design_adaptive

Apple. (s. f.). *App icons*. Human Interface Guidelines. https://developer.apple.com/design/human-interface-guidelines/app-icons

World Wide Web Consortium. (s. f.). *Success Criterion 1.4.3 Contrast (Minimum)* [texto normativo, repositorio oficial de WCAG]. GitHub. https://github.com/w3c/wcag/blob/main/guidelines/sc/20/contrast-minimum.html
