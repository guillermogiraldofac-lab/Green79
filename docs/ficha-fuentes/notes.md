# Notas de investigación: datos de golf (verificación del 2026-12-20)

## Datos verificados en el documento original
- **TrackMan 2023, PGA Tour y LPGA Tour:** tablas completas por palo con las 9 métricas en yardas y metros (año impreso: 2023). Las publicó el Trackman Editorial Team el 2 de mayo de 2024 en https://www.trackman.com/blog/introducing-updated-tour-averages.
  - Las tablas son imágenes alojadas en a.storyblok.com, un host bloqueado. Las descargué a través del proxy de imágenes de trackman.com (`/_next/image?url=…`) y las leí visualmente.
  - Cobertura PGA: driver, maderas 3 y 5, híbrido, hierros 3 a 9 y PW.
  - Cobertura LPGA: driver, maderas 3 y 5, híbrido, hierros 4 a 9 y PW. No incluye hierro 3.
- **TrackMan, versión anterior (sin año impreso):** es la imagen que el artículo de 2023 enlaza para comparar. Coincide con los valores de driver que GOLF.com publicó el 23 de abril de 2019. También está completa por palo. La de la LPGA incluye madera 7 y no tiene híbrido ni hierro 3.
- **TrackMan Combine, aficionados con driver por hándicap:** cubre hombres (scratch, 5, 10, 14.5 y bogey) y mujeres (scratch, 5, 10 y 15). Incluye velocidad de palo, velocidad de bola, smash, ángulo de salida, spin y ángulo de ataque. Fuente: las páginas de parámetros del blog de TrackMan, publicadas el 23 de septiembre de 2024. También guardé las "standard assumptions" del Trackman Optimizer para driver, hierro 6 y PW.
- **GOLF.com (2021), con datos TrackMan:** velocidad media del aficionado masculino de 93.4 mph.
- **Myers et al. (2008), Tabla II:** rotación del torso, de la pelvis y separación entre ambos en el tope del swing y en el impacto, para tres grupos según la velocidad de bola.
- **Grober y Cholewicki (preprint de arXiv de 2006):** datos de tempo y descripción de Tour Tempo.
- **Convenciones de setup:** salen de GOLF.com (Weir, Stenzel, Sieckmann, Campbell, DeChambeau, Guzzi y Sweeney) y de Golf Monthly (Dawkins, Baker y Emerson).

## Discrepancias
1. **Tabla 2023 frente a la anterior (driver PGA):**
   - 2023: 115 mph, ángulo de ataque −0.9°, 171 mph de bola, salida 10.4°, 2545 rpm, carry 282 yd.
   - Anterior: 113 mph, −1.3°, 167 mph, 10.9°, 2686 rpm, carry 275 yd.
   - El propio TrackMan lo explica: ahora se pega más lejos, con más velocidad de bola y menos spin. No hay que mezclar las dos tablas.
2. **ProYardages "2024"** (hierro 7 PGA, carry 172 yd) repite la tabla anterior, no la de 2023 (176 yd). La etiqueta de año de esa fuente es errónea. La descarté.
3. **Smash impreso frente a velocidad de bola ÷ velocidad de palo:** difiere hasta ~0.05 en hierros cortos y PW de la LPGA, tanto en la tabla 2023 como en la anterior. Lo más probable es que se deba a promedios de cocientes frente a cocientes de promedios. Guardé los valores tal como están impresos.
4. **Spin de la madera 3 LPGA 2023 (2595 rpm):** está impreso así, aunque es inferior al de la versión anterior (2704 rpm). El del hierro 3 PGA 2023 (4404 rpm) también es menor que el del híbrido (4587 rpm). Ambos coinciden con la imagen.
5. **Aficionado scratch:** el TrackMan Combine da 110 mph, mientras que el gráfico TrackMan de GOLF.com da ≈106 mph (golfista medio: 94 frente a 93.4 mph). Son conjuntos de datos distintos.
6. **Entrada en la arena en el bunker de green:** unas 2 pulgadas según Campbell y 3–4 según DeChambeau.
7. **Bunker de calle:** Stenzel (GOLF.com, 2026) pone la bola en el centro o un poco atrás. Dawkins (Golf Monthly, 2022) la pone adelantada, dentro del talón izquierdo.
8. **Chip:** Sieckmann recomienda 6–8° de inclinación del eje y ~60% del peso adelante. Stenzel recomienda solo una ligera inclinación y desaconseja empujar el mango.
9. **Punch bajo los árboles:** Guzzi pone la bola en el centro. La versión "bola atrás" de Golf Digest no pude verificarla.
10. **Abrir la cara en el bunker:** Campbell dice que sí. Stenzel dice que es opcional según la velocidad de swing del jugador, pero que nunca hay que cerrarla.
11. **Myers (2008):** el signo negativo de las rotaciones es la convención del original (dirección del backswing). La rotación del torso y de la pelvis en el tope no varió entre grupos; lo que distingue al grupo de mayor velocidad es la separación entre ambos (59° frente a 44°).

## Lo que sigue sin verificar o falta
- **USGA R22-01:** usga.org respondió con "Access Denied" (bloqueo del propio sitio). Me queda una alternativa sin probar: buscar en randa.org la misma serie de informes.
- **Golf Digest y pga.com:** Golf Digest bloquea el acceso (Akamai) y pga.com bloquea por ubicación. No hay datos de esas fuentes.
- **MyGolfSpy** (tempo 3.7–3.9:1 y porcentajes de peso): bloqueado por Cloudflare. Está marcado `verified:false`.
- **Ball y Best (2007/2011), estilos de centro de presión:** no abrí los artículos. Está marcado `verified:false` y no hay porcentajes por fase.
- **Valores eliminados por no verificables:** X-factor de 53.4 ± 10.0° (ISBS) y pelvis 50° frente a 65° (McTeigue). En su lugar están los datos de Myers 2008.
- **Porcentaje de peso con driver en el address:** ninguna fuente abierta da una cifra; Golf Monthly dice "bastante uniforme".
- **Inclinación de la columna en grados:** sin fuente; solo la descripción cualitativa.
- **Aficionados por palo** (hierros y wedges por hándicap): solo hay datos de driver.
- **Grober y Cholewicki:** es un preprint y no confirmé que se publicara en una revista con revisión por pares.
