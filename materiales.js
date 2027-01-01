'use strict';
/* Materiales de suelos y paredes. para: s suelo, p pared, t techo. mide: metros que ocupa la imagen. medio: su color medio (lineal), para la luz.
   tinte: se puede teñir de cualquier color. Fotografías de Poly Haven (CC0); azulejos, gres y mármol blanco, generados para este editor. */
const MATERIALES = [
  {"id": "pintura", "nombre": "Pintura lisa", "grupo": "pintura", "para": "pt", "mide": 2, "tinte": 1},
  {"id": "laminate_floor_02", "nombre": "Roble claro", "grupo": "madera", "para": "sp", "mide": 1.7, "medio": [0.331, 0.219, 0.127]},
  {"id": "laminate_floor_03", "nombre": "Roble miel", "grupo": "madera", "para": "sp", "mide": 2.08, "medio": [0.327, 0.169, 0.065]},
  {"id": "wood_floor", "nombre": "Roble tostado", "grupo": "madera", "para": "sp", "mide": 1.7, "medio": [0.218, 0.117, 0.055]},
  {"id": "dark_wooden_planks", "nombre": "Madera oscura", "grupo": "madera", "para": "sp", "mide": 2.0, "medio": [0.088, 0.069, 0.05]},
  {"id": "herringbone_parquet", "nombre": "Espiga", "grupo": "madera", "para": "sp", "mide": 3.4, "medio": [0.295, 0.164, 0.075]},
  {"id": "laminate_floor", "nombre": "Parquet de tablilla", "grupo": "madera", "para": "s", "mide": 2.0, "medio": [0.301, 0.172, 0.06]},
  {"id": "synthetic_wood", "nombre": "Listones de madera", "grupo": "madera", "para": "p", "mide": 2.0, "medio": [0.182, 0.082, 0.042]},
  {"id": "white_planks_clean", "nombre": "Friso", "grupo": "madera", "para": "pt", "mide": 1.8, "medio": [0.775, 0.775, 0.775], "tinte": 1},
  {"id": "terracotta_floor_tiles", "nombre": "Barro cocido", "grupo": "baldosa", "para": "s", "mide": 2.08, "medio": [0.076, 0.02, 0.01]},
  {"id": "azulejo_metro", "nombre": "Azulejo metro", "grupo": "baldosa", "para": "p", "mide": 0.8, "medio": [0.771, 0.771, 0.771], "tinte": 1},
  {"id": "azulejo_cuadrado", "nombre": "Azulejo 15 × 15", "grupo": "baldosa", "para": "p", "mide": 0.9, "medio": [0.778, 0.778, 0.778], "tinte": 1},
  {"id": "zellige", "nombre": "Azulejo artesano", "grupo": "baldosa", "para": "p", "mide": 0.8, "medio": [0.754, 0.754, 0.754], "tinte": 1},
  {"id": "hexagonal", "nombre": "Hexagonal", "grupo": "baldosa", "para": "sp", "mide": 1.04, "medio": [0.773, 0.773, 0.773], "tinte": 1},
  {"id": "gres_60", "nombre": "Gres 60 × 60", "grupo": "baldosa", "para": "sp", "mide": 2.4, "medio": [0.673, 0.673, 0.673], "tinte": 1},
  {"id": "marble_01", "nombre": "Piedra crema", "grupo": "piedra", "para": "sp", "mide": 1.5, "medio": [0.443, 0.338, 0.194]},
  {"id": "floor_tiles_06", "nombre": "Damero de mármol", "grupo": "piedra", "para": "s", "mide": 3.0, "medio": [0.204, 0.169, 0.155]},
  {"id": "large_floor_tiles_02", "nombre": "Piedra gris", "grupo": "piedra", "para": "sp", "mide": 3.0, "medio": [0.184, 0.187, 0.175]},
  {"id": "stone_tile_wall", "nombre": "Piedra clara", "grupo": "piedra", "para": "sp", "mide": 2.0, "medio": [0.406, 0.381, 0.357]},
  {"id": "terrazzo_tiles", "nombre": "Terrazo", "grupo": "piedra", "para": "s", "mide": 2.0, "medio": [0.256, 0.159, 0.101]},
  {"id": "marmol_blanco", "nombre": "Mármol blanco", "grupo": "piedra", "para": "sp", "mide": 2.4, "medio": [0.773, 0.782, 0.789]},
  {"id": "plastered_wall_04", "nombre": "Microcemento", "grupo": "cemento", "para": "sp", "mide": 3.2, "medio": [0.773, 0.773, 0.773], "tinte": 1},
  {"id": "whitewashed_brick", "nombre": "Ladrillo blanco", "grupo": "ladrillo", "para": "p", "mide": 2.0, "medio": [0.385, 0.326, 0.269]},
  {"id": "red_brick", "nombre": "Ladrillo visto", "grupo": "ladrillo", "para": "p", "mide": 1.4, "medio": [0.277, 0.138, 0.086]},
  {"id": "terry_cloth", "nombre": "Moqueta", "grupo": "textil", "para": "s", "mide": 0.37, "medio": [0.613, 0.613, 0.613], "tinte": 1}
];
