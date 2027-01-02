# Editor de planos

Aplicación web estática para ver y editar planos de vivienda con medidas. Fase 3, en curso: vista en 3D con cálculo de luz en el propio dispositivo.
Funciona sin servidor y sin conexión. Los proyectos se guardan en el dispositivo y se pueden exportar e importar.

La función estructural de los muros debe confirmarla un arquitecto antes de cualquier obra.

Pruebas: `node --test pruebas/*.test.js`

## Archivos de terceros

- `lib/tres.js`: [three.js](https://threejs.org) 0.170.0 y [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.7.8, licencia MIT, empaquetados y minimizados.
- `lib/vistas/`: panorámicas de [Poly Haven](https://polyhaven.com), dominio público (CC0). Autores en `vistas.js`.
- `lib/materiales/`: fotografías de suelos y paredes de [Poly Haven](https://polyhaven.com), dominio público (CC0), con los brillos suavizados. Lista en `materiales.js`.
  - `ac_…`: [ambientCG](https://ambientcg.com), dominio público (CC0).
  - `met_…`: papeles y telas históricos del [Museo Metropolitano de Nueva York](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), Open Access, dominio público (CC0). El número es el de la obra. Están recortados para que se repitan, aclarados y, algunos, con el tono cambiado. El museo no patrocina ni avala este editor.
  - `pp_…`, `hi_…`, los azulejos, el gres y el mármol blanco: generados para este editor.
- Carta de colores: calculada por el editor. No contiene referencias de Pantone, RAL ni de ningún fabricante.
- `lib/madera.webp`: textura «Laminate Floor 02» de [Poly Haven](https://polyhaven.com), dominio público (CC0).

- `tiradores.js`: tiradores de puertas y armarios, modelados para este proyecto. `cristales.js`: tipos de cristal y sus tramas, generadas por código.
- `interiores.js`: interior de los armarios (módulos, baldas, cajones, barras y avisos).
- `cocina.js`: muebles y electrodomésticos de cocina (medidas, despiece en 3D y avisos).
- `objetos.js`, `objetos3d.js`, `objetos-ui.js`: objetos sueltos (catálogo y posición, dibujo en 3D y panel). Los modelos están en `lib/objetos/`.
  - Muebles de la biblioteca: [Amazon Berkeley Objects](https://amazon-berkeley-objects.s3.amazonaws.com/index.html), de Amazon.com y UC Berkeley, licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplificados. Autores, cambios y modelo de cada uno en `lib/LICENCIAS.txt`.
- `medida.js`: muebles que se construyen en cualquier medida (sofá, cama, mesas, estantería, cajonera, cortina…).
- `cocina-ui.js`: menú, dibujo en planta, editor de frente y partes que se pintan de la cocina.
