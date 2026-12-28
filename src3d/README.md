# Golfista 3D de Green79

- `make_golfer.py` genera `dist/assets/golfer.bin` a partir de la malla base, los objetivos de forma, el esqueleto `game_engine` y los pesos de piel de MakeHuman/MPFB2 (https://github.com/makehumancommunity/mpfb2, carpeta `src/mpfb/data`). Esos recursos están bajo CC0 1.0 (`LICENSE.ASSETS.md` del repositorio de MPFB2). Uso: `python3 src3d/make_golfer.py <mpfb2>/src/mpfb/data dist/assets/golfer.bin`.
- `golfer3d.js` (visor) se empaqueta con three.js r171 (licencia MIT, © 2010-2024 three.js authors):
  `npm i three@0.171.0 esbuild@0.24.0` y luego
  `npx esbuild src3d/golfer3d.js --bundle --minify --format=iife --legal-comments=none --target=es2019 --banner:js="/*! three.js r171 | MIT License | (c) 2010-2024 three.js authors | https://github.com/mrdoob/three.js/blob/dev/LICENSE */" --outfile=dist/golfer3d.js`.
- La pose sale de `dist/swing-anim.js` (`rigPayload`): cada hueso se orienta hacia las articulaciones del modelo biomecánico y la cámara coincide con la de la lámina SVG.
