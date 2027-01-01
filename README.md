# Editor de planos

Aplicación web estática para ver y editar planos de vivienda con medidas. Fase 3, en curso: vista en 3D con cálculo de luz en el propio dispositivo.
Funciona sin servidor y sin conexión. Los proyectos se guardan en el dispositivo y se pueden exportar e importar.

La función estructural de los muros debe confirmarla un arquitecto antes de cualquier obra.

Pruebas: `node --test pruebas/*.test.js`

## Archivos de terceros

- `lib/tres.js`: [three.js](https://threejs.org) 0.170.0 y [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.7.8, licencia MIT, empaquetados y minimizados.
- `lib/vistas/`: panorámicas de [Poly Haven](https://polyhaven.com), dominio público (CC0). Autores en `vistas.js`.
- `lib/materiales/`: fotografías de suelos y paredes de [Poly Haven](https://polyhaven.com), dominio público (CC0), con los brillos suavizados. Los azulejos, el gres y el mármol blanco están generados para este editor. Lista en `materiales.js`.
- `lib/madera.webp`: textura «Laminate Floor 02» de [Poly Haven](https://polyhaven.com), dominio público (CC0).
