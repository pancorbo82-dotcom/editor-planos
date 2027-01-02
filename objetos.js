'use strict';
/* Objetos sueltos: electrodomésticos pequeños, menaje, comida y orden.
   Cada objeto es un fichero lib/objetos/ID.bin (malla, sombra propia y sombra sobre el apoyo) con sus imágenes ID-0.webp (color) e ID-0r.webp (rugosidad y metal).
   En el plano: objetos: [{ id, m, x, y, z, giro, c?, en?, tapa? }]. x e y son el centro; z, la altura del apoyo. Con «en» la posición es relativa al centro de ese mueble y se mueve con él; con «tapa» la altura sigue a la encimera. */
const Objetos = (() => {
  const GRUPOS = { aparatos: 'Electrodomésticos', cocinar: 'Para cocinar', vajilla: 'Vajilla', comida: 'Comida', orden: 'Limpieza y adorno' };
  const MUEBLES = { medida: 'A tu medida', sofas: 'Sofás', butacas: 'Butacas y pufs', mesas: 'Mesas', sillas: 'Sillas y taburetes', guarda: 'Para guardar', camas: 'Camas', trabajo: 'Despacho', luces: 'Lámparas', alfombras: 'Alfombras', pared: 'Cuadros y relojes', adorno: 'Plantas y adorno' };
  const LISTA = [ // id, nombre, grupo, ancho, alto, fondo, color de serie si se puede cambiar
    /* lista */
    ['espresso', 'Cafetera exprés', 'aparatos', 0.28, 0.334, 0.38, '#c9ccce'],
    ['cafetera', 'Cafetera de goteo', 'aparatos', 0.227, 0.337, 0.323],
    ['hervidor', 'Hervidor', 'aparatos', 0.26, 0.228, 0.176, '#d6d2c8'],
    ['hervidor_antiguo', 'Hervidor antiguo', 'aparatos', 0.321, 0.304, 0.249],
    ['tostadora2', 'Tostadora de dos', 'aparatos', 0.168, 0.189, 0.294],
    ['tostadora4', 'Tostadora de cuatro', 'aparatos', 0.286, 0.186, 0.317],
    ['microondas', 'Microondas', 'aparatos', 0.48, 0.285, 0.397, '#d9dbdc'],
    ['microondas_antiguo', 'Microondas antiguo', 'aparatos', 0.537, 0.263, 0.373],
    ['batidora', 'Batidora de vaso', 'aparatos', 0.223, 0.417, 0.185, '#b3473c'],
    ['amasadora', 'Amasadora', 'aparatos', 0.23, 0.363, 0.352, '#8fb0a8'],
    ['freidora', 'Freidora de aire', 'aparatos', 0.274, 0.325, 0.363, '#1f2124'],
    ['olla_programable', 'Olla programable', 'aparatos', 0.311, 0.33, 0.292],
    ['espumador', 'Espumador de leche', 'aparatos', 0.141, 0.148, 0.158],
    ['exprimidor', 'Exprimidor', 'aparatos', 0.179, 0.218, 0.201, '#e9e6dd'],
    ['bascula', 'Báscula', 'aparatos', 0.17, 0.021, 0.22, '#eceae4'],
    ['cuchillos', 'Taco de cuchillos', 'cocinar', 0.112, 0.309, 0.352],
    ['bote_utensilios', 'Bote con utensilios', 'cocinar', 0.179, 0.373, 0.152, '#3b4a52'],
    ['bote_blanco', 'Bote de porcelana', 'cocinar', 0.147, 0.175, 0.148],
    ['tabla', 'Tabla de cortar', 'cocinar', 0.45, 0.041, 0.247],
    ['cuchara', 'Cuchara de madera', 'cocinar', 0.086, 0.025, 0.278],
    ['sarten', 'Sartén', 'cocinar', 0.356, 0.055, 0.204],
    ['sarten_laton', 'Sartén de latón', 'cocinar', 0.191, 0.052, 0.45],
    ['olla_laton', 'Olla de latón', 'cocinar', 0.302, 0.291, 0.302],
    ['cazuela_laton', 'Cazuela de latón', 'cocinar', 0.367, 0.108, 0.302],
    ['olla_esmaltada', 'Olla esmaltada', 'cocinar', 0.263, 0.178, 0.18],
    ['fuente_horno', 'Fuente de horno', 'cocinar', 0.368, 0.071, 0.223],
    ['molde', 'Molde de bizcocho', 'cocinar', 0.264, 0.099, 0.263],
    ['tarros', 'Tarros con tapa', 'cocinar', 0.318, 0.214, 0.098],
    ['taza', 'Taza', 'vajilla', 0.13, 0.115, 0.096],
    ['taza_verde', 'Taza verde', 'vajilla', 0.165, 0.095, 0.125],
    ['tetera', 'Tetera', 'vajilla', 0.187, 0.136, 0.184],
    ['tetera_flores', 'Tetera antigua', 'vajilla', 0.165, 0.164, 0.268],
    ['jarra', 'Jarra de porcelana', 'vajilla', 0.238, 0.278, 0.169],
    ['jarra_flores', 'Jarra con flores', 'vajilla', 0.275, 0.211, 0.168],
    ['lechera', 'Lechera de metal', 'vajilla', 0.196, 0.287, 0.195],
    ['plato', 'Plato con borde rojo', 'vajilla', 0.274, 0.033, 0.274],
    ['plato_cuadrado', 'Plato cuadrado', 'vajilla', 0.271, 0.039, 0.273],
    ['bandeja', 'Bandeja blanca', 'vajilla', 0.169, 0.035, 0.315],
    ['tazon', 'Tazón blanco', 'vajilla', 0.17, 0.071, 0.166],
    ['tazon_dibujo', 'Tazón con dibujo', 'vajilla', 0.16, 0.075, 0.159],
    ['tazon_amarillo', 'Tazón amarillo', 'vajilla', 0.114, 0.062, 0.115],
    ['cuenco_pie', 'Cuenco grande con pie', 'vajilla', 0.322, 0.146, 0.324],
    ['ensaladera', 'Ensaladera', 'vajilla', 0.208, 0.069, 0.209],
    ['cuenco_madera', 'Cuenco de madera', 'vajilla', 0.313, 0.093, 0.309],
    ['cuencos', 'Cuencos apilados', 'vajilla', 0.259, 0.118, 0.259],
    ['copas', 'Copas de vino', 'vajilla', 0.168, 0.21, 0.098],
    ['vasos', 'Vasos', 'vajilla', 0.166, 0.11, 0.146],
    ['mantequillera', 'Mantequillera', 'vajilla', 0.115, 0.085, 0.115],
    ['platanos', 'Plátanos', 'comida', 0.133, 0.179, 0.222],
    ['manzana', 'Manzana', 'comida', 0.097, 0.085, 0.096],
    ['peras', 'Peras', 'comida', 0.126, 0.071, 0.167],
    ['limon', 'Limón', 'comida', 0.069, 0.068, 0.095],
    ['lima', 'Lima', 'comida', 0.06, 0.061, 0.075],
    ['aguacate', 'Aguacate', 'comida', 0.095, 0.094, 0.143],
    ['granada', 'Granada', 'comida', 0.114, 0.115, 0.115],
    ['cebolla', 'Cebolla', 'comida', 0.072, 0.086, 0.069],
    ['cruasan', 'Cruasán', 'comida', 0.199, 0.062, 0.075],
    ['panecillos', 'Panecillos', 'comida', 0.397, 0.063, 0.114],
    ['tarta_zanahoria', 'Tarta de zanahoria', 'comida', 0.225, 0.098, 0.225],
    ['tarta_chocolate', 'Tarta de chocolate y fresas', 'comida', 0.244, 0.078, 0.24],
    ['vino', 'Botella de vino', 'comida', 0.076, 0.298, 0.076],
    ['escurreplatos', 'Escurreplatos', 'orden', 0.315, 0.08, 0.367],
    ['papel', 'Papel de cocina', 'orden', 0.15, 0.337, 0.15, '#b98a58'],
    ['jabon', 'Dispensador de jabón', 'orden', 0.068, 0.202, 0.089, '#8a5a2b'],
    ['limpiador', 'Limpiador', 'orden', 0.157, 0.32, 0.117],
    ['limpiador_botella', 'Botella de limpiador', 'orden', 0.088, 0.229, 0.09],
    ['pano_rayas', 'Paño de rayas', 'orden', 0.169, 0.026, 0.234],
    ['pano_gris', 'Paño de cuadros grises', 'orden', 0.185, 0.032, 0.178],
    ['pano_azul', 'Paño azul', 'orden', 0.172, 0.025, 0.234],
    ['cesta', 'Cesta con forro', 'orden', 0.238, 0.147, 0.16],
    ['cesta_mimbre', 'Cesta de mimbre', 'orden', 0.383, 0.117, 0.294],
    ['cubo', 'Cubo de basura', 'orden', 0.298, 0.654, 0.334, '#c6c9cb'],
    ['planta', 'Planta en maceta', 'orden', 0.168, 0.268, 0.184],
    ['florero', 'Florero', 'orden', 0.203, 0.4, 0.202],
    ['florero_alto', 'Florero alto', 'orden', 0.112, 0.414, 0.112],
    ['sofa_verde', 'Sofá verde oscuro', 'sofas', 2.057, 0.837, 0.849],
    ['sofa_gris_nordico', 'Sofá nórdico gris', 'sofas', 2.267, 0.78, 0.955],
    ['sofa_cuero_bajo', 'Sofá bajo de cuero marrón', 'sofas', 2.579, 0.701, 1.101],
    ['sofa_cuero_camel', 'Sofá de cuero camel', 'sofas', 2.028, 0.862, 0.747],
    ['sofa_esquina', 'Sofá de esquina beige', 'sofas', 2.444, 0.867, 2.428],
    ['sofa_u_azul', 'Sofá en U azul', 'sofas', 2.736, 0.756, 1.877],
    ['sofa_cuero_chaise', 'Sofá de cuero negro con chaise longue', 'sofas', 2.98, 0.877, 1.933],
    ['sofa_chaise_gris', 'Sofá gris con chaise longue', 'sofas', 2.054, 0.955, 1.667],
    ['sofa_terciopelo', 'Sofá de terciopelo teja', 'sofas', 1.84, 0.836, 0.819],
    ['sofa_ligero', 'Sofá ligero gris claro', 'sofas', 2, 0.829, 0.849],
    ['sofa_antracita', 'Sofá recto antracita', 'sofas', 2.257, 0.838, 1.092],
    ['sofa_chester', 'Sofá Chester', 'sofas', 2.047, 0.78, 0.941],
    ['sofa_chaise_marino', 'Sofá marino con chaise longue', 'sofas', 2.231, 0.955, 1.504],
    ['sofa_beige', 'Sofá de tres plazas beige', 'sofas', 2.088, 0.862, 0.935],
    ['sofa_cojines', 'Sofá claro con cojines', 'sofas', 1.929, 0.896, 0.975],
    ['sofa_dos_azul', 'Sofá de dos plazas azul', 'sofas', 1.699, 0.85, 0.92],
    ['sofa_chaise_verde', 'Sofá verde con chaise longue', 'sofas', 2.178, 0.876, 1.503],
    ['butaca_cuero_metal', 'Butaca de cuero y metal', 'butacas', 0.651, 0.777, 0.8],
    ['butaca_rejilla', 'Butaca de madera y rejilla', 'butacas', 0.797, 0.972, 1.002],
    ['butaca_orejera', 'Butaca orejera verde', 'butacas', 0.711, 0.952, 0.773],
    ['butaca_nordica', 'Butaca nórdica de madera', 'butacas', 0.741, 0.832, 0.798],
    ['butaca_camel', 'Butaca de cuero camel', 'butacas', 0.829, 0.895, 0.867],
    ['butaca_gris_patas', 'Butaca alta gris', 'butacas', 0.978, 1.049, 0.9],
    ['butaca_beige', 'Butaca orejera beige', 'butacas', 0.861, 1.064, 0.984],
    ['butaca_redonda', 'Butaca redonda gris', 'butacas', 0.689, 0.719, 0.66],
    ['butaca_giratoria', 'Butaca giratoria clara', 'butacas', 0.76, 0.81, 0.73],
    ['butaca_rosa', 'Butaca rosa y latón', 'butacas', 0.702, 0.823, 0.848],
    ['butaca_verde', 'Butaca verde', 'butacas', 0.839, 0.803, 0.818],
    ['butaca_contrachapado', 'Butaca de contrachapado', 'butacas', 0.59, 0.799, 0.71],
    ['chaise_gris', 'Diván gris', 'butacas', 0.894, 0.859, 1.779],
    ['puf_redondo', 'Puf redondo capitoné', 'butacas', 0.998, 0.397, 0.998],
    ['puf_marino', 'Puf marino', 'butacas', 0.5, 0.419, 0.5],
    ['puf_mostaza', 'Puf mostaza', 'butacas', 0.443, 0.502, 0.494],
    ['puf_gris', 'Puf cuadrado gris', 'butacas', 0.655, 0.399, 0.648],
    ['puf_verde', 'Puf de bolas verde', 'butacas', 1.07, 0.99, 1.07],
    ['banco_tapizado', 'Banco tapizado', 'butacas', 1.219, 0.457, 0.41],
    ['centro_redonda', 'Mesa de centro redonda', 'mesas', 1.264, 0.516, 1.264],
    ['centro_hexagono', 'Mesa de centro hexagonal', 'mesas', 1, 0.456, 1.154],
    ['centro_marmol', 'Mesa de centro de mármol', 'mesas', 0.8, 0.45, 0.8],
    ['centro_cajon', 'Mesa de centro con cajón', 'mesas', 1.553, 0.55, 0.789],
    ['centro_industrial', 'Mesa de centro industrial', 'mesas', 1.062, 0.393, 0.574],
    ['centro_roble', 'Mesa de centro baja de roble', 'mesas', 1.111, 0.352, 0.678],
    ['centro_haya', 'Mesa de centro de haya', 'mesas', 1.246, 0.44, 0.845],
    ['nido_marmol', 'Mesas nido de mármol', 'mesas', 0.45, 0.5, 0.45],
    ['nido_madera', 'Mesas nido de madera', 'mesas', 0.532, 0.555, 0.751],
    ['auxiliar_negra', 'Mesa auxiliar negra', 'mesas', 0.5, 0.531, 0.5],
    ['auxiliar_cesta', 'Mesa auxiliar con cesta', 'mesas', 0.399, 0.623, 0.399],
    ['auxiliar_revistero', 'Mesa auxiliar con revistero', 'mesas', 0.432, 0.534, 0.469],
    ['comedor_redonda', 'Mesa de comedor redonda', 'mesas', 1.213, 0.764, 1.213],
    ['comedor_cruzada', 'Mesa de comedor de patas cruzadas', 'mesas', 1.797, 0.75, 0.901],
    ['comedor_metal', 'Mesa de comedor con patas de metal', 'mesas', 2, 0.77, 1],
    ['comedor_nogal', 'Mesa de comedor de nogal', 'mesas', 1.609, 0.755, 0.811],
    ['comedor_blanca', 'Mesa de comedor blanca y madera', 'mesas', 1.1, 0.734, 0.7],
    ['comedor_rustica', 'Mesa de comedor rústica', 'mesas', 2.003, 0.76, 0.952],
    ['comedor_fina', 'Mesa de comedor de patas finas', 'mesas', 1.643, 0.765, 0.949],
    ['consola_horquilla', 'Consola de patas de horquilla', 'mesas', 1.57, 0.834, 0.425],
    ['consola_clasica', 'Consola clásica gris', 'mesas', 1.197, 0.808, 0.384],
    ['camarera', 'Camarera con ruedas', 'mesas', 0.806, 0.761, 0.405],
    ['silla_topo', 'Silla calada topo', 'sillas', 0.469, 0.795, 0.556],
    ['silla_marino', 'Silla marino y latón', 'sillas', 0.506, 0.862, 0.522],
    ['silla_verde', 'Silla tapizada verde', 'sillas', 0.529, 0.861, 0.543],
    ['silla_pala', 'Silla de pala negra', 'sillas', 0.469, 0.825, 0.533],
    ['silla_blanca', 'Silla blanca acolchada', 'sillas', 0.485, 0.848, 0.55],
    ['silla_volada', 'Silla volada de metal', 'sillas', 0.466, 0.844, 0.585],
    ['silla_roble', 'Silla de roble', 'sillas', 0.42, 0.94, 0.545],
    ['silla_mostaza', 'Silla mostaza', 'sillas', 0.52, 0.929, 0.633],
    ['silla_redonda', 'Silla de respaldo redondo', 'sillas', 0.642, 0.869, 0.587],
    ['silla_amarilla', 'Silla con brazos amarilla', 'sillas', 0.57, 0.78, 0.57],
    ['silla_barrotes', 'Silla de barrotes blanca', 'sillas', 0.482, 0.787, 0.5],
    ['silla_curvada', 'Silla de madera curvada', 'sillas', 0.499, 0.805, 0.5],
    ['silla_rosa', 'Silla tapizada rosa', 'sillas', 0.535, 0.918, 0.707],
    ['silla_lino', 'Silla calada de lino', 'sillas', 0.547, 0.849, 0.605],
    ['silla_terciopelo', 'Silla de terciopelo topo', 'sillas', 0.643, 0.889, 0.575],
    ['taburete_mostaza', 'Taburete alto mostaza', 'sillas', 0.536, 0.939, 0.521],
    ['taburete_cromo', 'Taburete regulable blanco', 'sillas', 0.429, 1.115, 0.503],
    ['taburete_madera', 'Taburete alto de madera', 'sillas', 0.406, 0.742, 0.322],
    ['taburete_blanco', 'Taburete alto blanco', 'sillas', 0.458, 0.737, 0.476],
    ['taburete_aspa', 'Taburete alto negro con respaldo', 'sillas', 0.456, 1.168, 0.583],
    ['taburete_azul', 'Taburete alto azul', 'sillas', 0.46, 0.94, 0.56],
    ['taburete_metal', 'Taburete de metal gris', 'sillas', 0.406, 0.61, 0.406],
    ['taburete_bajo', 'Taburete bajo tapizado', 'sillas', 0.35, 0.386, 0.35],
    ['aparador_blanco', 'Aparador blanco y madera', 'guarda', 1.649, 0.78, 0.5],
    ['aparador_tallado', 'Aparador tallado', 'guarda', 1.399, 0.8, 0.47],
    ['aparador_negro', 'Aparador de relieve negro', 'guarda', 0.967, 0.847, 0.446],
    ['aparador_espiga', 'Aparador en espiga', 'guarda', 0.95, 0.86, 0.451],
    ['aparador_corredera', 'Aparador de puertas correderas', 'guarda', 1.22, 0.698, 0.307],
    ['aparador_fino', 'Aparador claro y latón', 'guarda', 1.5, 0.769, 0.508],
    ['tv_nogal', 'Mueble de televisión de nogal', 'guarda', 1.796, 0.415, 0.467],
    ['tv_blanco', 'Mueble de televisión blanco', 'guarda', 1.76, 0.58, 0.4],
    ['tv_horquilla', 'Mueble de televisión con cajones', 'guarda', 1.372, 0.61, 0.48],
    ['tv_industrial', 'Mueble de televisión industrial', 'guarda', 1.48, 0.506, 0.454],
    ['tv_negro', 'Mueble de televisión negro', 'guarda', 1.3, 0.495, 0.4],
    ['estanteria_abierta', 'Estantería abierta ancha', 'guarda', 1.371, 1.826, 0.38],
    ['estanteria_baja', 'Estantería baja de metal', 'guarda', 1.201, 0.765, 0.361],
    ['estanteria_blanca', 'Estantería en zigzag blanca', 'guarda', 0.89, 1.65, 0.25],
    ['estanteria_escalera', 'Estantería escalera', 'guarda', 0.652, 2.005, 0.454],
    ['estanteria_columna', 'Estantería estrecha con cajones', 'guarda', 0.5, 1.9, 0.428],
    ['estanteria_libros', 'Estantería de libros con cajones', 'guarda', 0.669, 1.545, 0.323],
    ['comoda_roble', 'Cómoda de seis cajones', 'guarda', 1.646, 1.061, 0.623],
    ['comoda_bicolor', 'Cómoda negra y nogal', 'guarda', 1.558, 0.872, 0.463],
    ['comoda_alta', 'Cómoda alta', 'guarda', 1.016, 1.219, 0.457],
    ['comoda_acacia', 'Cómoda de cinco cajones', 'guarda', 0.998, 1.029, 0.455],
    ['comoda_blanca', 'Cómoda blanca', 'guarda', 1.022, 0.891, 0.46],
    ['mesilla_abierta', 'Mesilla abierta oscura', 'guarda', 0.45, 0.47, 0.37],
    ['mesilla_bicolor', 'Mesilla gris y madera', 'guarda', 0.37, 0.508, 0.288],
    ['mesilla_nogal', 'Mesilla de nogal', 'guarda', 0.454, 0.58, 0.307],
    ['mesilla_negra', 'Mesilla negra y nogal', 'guarda', 0.564, 0.584, 0.442],
    ['mesilla_azul', 'Mesilla clásica azul', 'guarda', 0.66, 0.66, 0.411],
    ['mesilla_acacia', 'Mesilla de dos cajones', 'guarda', 0.552, 0.589, 0.396],
    ['mesilla_blanca', 'Mesilla blanca y roble', 'guarda', 0.42, 0.46, 0.38],
    ['zapatero', 'Zapatero alto', 'guarda', 0.52, 1.63, 0.25],
    ['cama_baja_gris', 'Cama baja gris', 'camas', 1.98, 1.126, 2.498],
    ['cama_espiga', 'Cama de madera en espiga', 'camas', 1.624, 1.537, 2.235],
    ['cama_forja', 'Cama de forja negra', 'camas', 1.709, 1.424, 2.177],
    ['cama_rustica', 'Cama rústica', 'camas', 2.032, 1.626, 2.062],
    ['cama_ondas', 'Cama de terciopelo gris', 'camas', 1.676, 1.244, 2.34],
    ['cama_marino', 'Cama tapizada marino', 'camas', 1.723, 1.23, 2.172],
    ['cama_haya', 'Cama de haya', 'camas', 1.472, 0.94, 1.992],
    ['cama_nogal', 'Cama de nogal y lino', 'camas', 1.502, 1.135, 2.108],
    ['cama_capitone', 'Cama capitoné marino', 'camas', 1.704, 1.426, 2.386],
    ['cama_laton', 'Cama de latón', 'camas', 1.612, 1.174, 2.152],
    ['cama_roble', 'Cama grande de roble', 'camas', 1.936, 1.686, 2.201],
    ['cama_beige', 'Cama tapizada beige', 'camas', 1.778, 1.471, 2.293],
    ['mesa_trabajo_nogal', 'Escritorio de nogal', 'trabajo', 0.949, 0.758, 0.588],
    ['mesa_trabajo_metal', 'Escritorio de madera y metal', 'trabajo', 1.016, 0.762, 0.47],
    ['mesa_trabajo_blanca', 'Escritorio blanco', 'trabajo', 1.313, 0.762, 0.589],
    ['mesa_trabajo_esquina', 'Escritorio de esquina', 'trabajo', 1.4, 0.77, 1.175],
    ['mesa_trabajo_rustica', 'Escritorio con cajones', 'trabajo', 1.524, 0.76, 0.6],
    ['mesa_trabajo_negra', 'Escritorio negro', 'trabajo', 1.212, 0.865, 0.685],
    ['mesa_trabajo_mueble', 'Escritorio con mueble blanco', 'trabajo', 1.404, 0.755, 1.098],
    ['silla_trabajo_cuero', 'Silla de trabajo de cuero', 'trabajo', 0.727, 0.922, 0.753],
    ['silla_trabajo_pala', 'Silla de trabajo camel', 'trabajo', 0.651, 0.92, 0.66],
    ['silla_trabajo_negra', 'Silla de trabajo negra', 'trabajo', 0.764, 1.149, 0.734],
    ['silla_trabajo_gris', 'Silla de trabajo gris', 'trabajo', 0.639, 1.028, 0.74],
    ['silla_trabajo_verde', 'Silla de trabajo verde', 'trabajo', 0.533, 0.811, 0.483],
    ['silla_jugar', 'Silla para jugar', 'trabajo', 0.673, 1.183, 0.714],
    ['pie_cupula', 'Lámpara de pie de cúpula', 'luces', 0.328, 1.48, 0.328, 0, { luz: [1.3, 0.8] }],
    ['pie_bola', 'Lámpara de pie de bola', 'luces', 0.228, 1.748, 0.228, 0, { luz: [1.64, 0.8] }],
    ['pie_bombillas', 'Lámpara de pie con bombillas', 'luces', 0.598, 1.72, 0.571, 0, { luz: [1.6, 0.9] }],
    ['pie_brazo', 'Lámpara de pie de brazo', 'luces', 0.372, 1.635, 0.809, 0, { luz: [1.45, 0.8] }],
    ['pie_lectura', 'Lámpara de lectura', 'luces', 0.235, 1.628, 0.618, 0, { luz: [1.5, 0.6] }],
    ['pie_baldas', 'Lámpara de pie con baldas', 'luces', 0.31, 1.569, 0.308, 0, { luz: [1.35, 0.7] }],
    ['pie_pantalla', 'Lámpara de pie de pantalla', 'luces', 0.404, 1.517, 0.404, 0, { luz: [1.35, 0.8] }],
    ['mesa_hormigon', 'Lámpara de hormigón', 'luces', 0.269, 0.409, 0.269, 0, { luz: [0.3, 0.35] }],
    ['mesa_marmol', 'Lámpara de mármol y latón', 'luces', 0.229, 0.417, 0.229, 0, { luz: [0.32, 0.35] }],
    ['mesa_cono', 'Lámpara de cono negro', 'luces', 0.308, 0.58, 0.308, 0, { luz: [0.44, 0.4] }],
    ['mesa_bola', 'Lámpara de mesa de bola', 'luces', 0.197, 0.559, 0.316, 0, { luz: [0.42, 0.35] }],
    ['mesa_seta', 'Lámpara seta blanca', 'luces', 0.171, 0.331, 0.171, 0, { luz: [0.24, 0.3] }],
    ['mesa_flexo', 'Flexo', 'luces', 0.211, 0.469, 0.334, 0, { luz: [0.4, 0.35] }],
    ['mesa_tripode', 'Lámpara de trípode', 'luces', 0.353, 0.674, 0.422, 0, { luz: [0.5, 0.4] }],
    ['mesa_porcelana', 'Lámpara de porcelana', 'luces', 0.285, 0.483, 0.285, 0, { luz: [0.36, 0.35] }],
    ['techo_cobre', 'Colgante de cobre', 'luces', 0.301, 0.754, 0.301, 0, { pone: 'techo', luz: [0.02, 1.1] }],
    ['techo_cupula', 'Colgante de media esfera', 'luces', 0.492, 0.87, 0.492, 0, { pone: 'techo', luz: [0.05, 1.2] }],
    ['techo_bolas', 'Lámpara de bolas y latón', 'luces', 0.814, 1.331, 0.783, 0, { pone: 'techo', luz: [0.35, 1.4] }],
    ['techo_taller', 'Colgante negro de taller', 'luces', 0.569, 1.446, 0.569, 0, { pone: 'techo', luz: [0.03, 1.2] }],
    ['techo_racimo', 'Racimo de bolas', 'luces', 0.487, 1.266, 0.481, 0, { pone: 'techo', luz: [0.3, 1.3] }],
    ['techo_tambor', 'Lámpara de tambor', 'luces', 0.508, 1.066, 0.508, 0, { pone: 'techo', luz: [0.02, 1.3] }],
    ['techo_lineal', 'Lámpara lineal de bombillas', 'luces', 0.859, 1.22, 0.312, 0, { pone: 'techo', luz: [0.12, 1.3] }],
    ['techo_hormigon', 'Colgante de hormigón', 'luces', 0.17, 0.759, 0.17, 0, { pone: 'techo', luz: [0.02, 0.9] }],
    ['techo_esfera', 'Esfera de aros', 'luces', 0.502, 1.82, 0.502, 0, { pone: 'techo', luz: [0.25, 1.2] }],
    ['plafon', 'Plafón', 'luces', 0.354, 0.102, 0.356, 0, { pone: 'techo', luz: [-0.04, 1.3] }],
    ['plafon_negro', 'Plafón de media esfera', 'luces', 0.355, 0.177, 0.355, 0, { pone: 'techo', luz: [0.02, 1.1] }],
    ['aplique_lectura', 'Aplique de lectura', 'luces', 0.131, 0.343, 0.47, 0, { pone: 'pared', luz: [0.02, 0.3] }],
    ['aplique_pantalla', 'Aplique de pantalla', 'luces', 0.184, 0.311, 0.272, 0, { pone: 'pared', luz: [0.2, 0.35] }],
    ['aplique_doble', 'Aplique doble negro', 'luces', 0.189, 0.665, 0.422, 0, { pone: 'pared', luz: [0.2, 0.4] }],
    ['alfombra_lineas', 'Alfombra negra de líneas', 'alfombras', 2.448, 0.017, 1.529, 0, { estira: 1 }],
    ['alfombra_rombos_azul', 'Alfombra de rombos azules', 'alfombras', 2.895, 0.018, 2.288, 0, { estira: 1 }],
    ['alfombra_medallon', 'Alfombra de medallón', 'alfombras', 1.813, 0.008, 1.223, 0, { estira: 1 }],
    ['alfombra_rombos', 'Alfombra beige de rombos', 'alfombras', 2.438, 0.015, 1.524, 0, { estira: 1 }],
    ['alfombra_diagonal', 'Alfombra de rayas en diagonal', 'alfombras', 1.841, 0.019, 1.237, 0, { estira: 1 }],
    ['alfombra_berber', 'Alfombra bereber', 'alfombras', 3.026, 0.028, 2.125, 0, { estira: 1 }],
    ['alfombra_kilim', 'Kilim de rayas', 'alfombras', 2.455, 0.016, 0.695, 0, { estira: 1 }],
    ['alfombra_geometrica', 'Alfombra geométrica azul', 'alfombras', 2.421, 0.005, 1.528, 0, { estira: 1 }],
    ['alfombra_franjas', 'Alfombra de franjas', 'alfombras', 2.453, 0.004, 1.519, 0, { estira: 1 }],
    ['alfombra_trazos', 'Alfombra clara de trazos', 'alfombras', 2.437, 0.015, 1.527, 0, { estira: 1 }],
    ['alfombra_persa', 'Alfombra persa', 'alfombras', 3.422, 0.013, 2.14, 0, { estira: 1 }],
    ['alfombra_azul', 'Alfombra azul', 'alfombras', 2.449, 0.015, 1.53, 0, { estira: 1 }],
    ['alfombra_yute', 'Alfombra redonda de yute', 'alfombras', 2.443, 0.015, 2.444, 0, { estira: 1 }],
    ['alfombra_cruces', 'Alfombra clara de líneas', 'alfombras', 3.381, 0.026, 2.436, 0, { estira: 1 }],
    ['alfombra_oriental', 'Alfombra oriental roja', 'alfombras', 1.802, 0.013, 1.194, 0, { estira: 1 }],
    ['alfombra_picos', 'Alfombra de picos', 'alfombras', 2.021, 0.027, 1.222, 0, { estira: 1 }],
    ['alfombra_lisa', 'Alfombra lisa crema', 'alfombras', 1.839, 0.009, 1.236, 0, { estira: 1 }],
    ['alfombra_gris', 'Alfombra gris', 'alfombras', 3.307, 0.013, 2.393, 0, { estira: 1 }],
    ['cuadro_trazo', 'Cuadro de trazos negros', 'pared', 0.765, 0.765, 0.046, 0, { pone: 'pared' }],
    ['cuadro_hojas', 'Cuadro de hojas', 'pared', 0.305, 0.305, 0.038, 0, { pone: 'pared' }],
    ['cuadro_triangulo', 'Cuadro de triángulo', 'pared', 0.769, 0.766, 0.042, 0, { pone: 'pared' }],
    ['cuadro_olas', 'Cuadro de olas', 'pared', 1.219, 0.915, 0.039, 0, { pone: 'pared' }],
    ['cuadro_circulo', 'Cuadro de círculos azules', 'pared', 0.349, 0.348, 0.028, 0, { pone: 'pared' }],
    ['cuadro_horizonte', 'Cuadro de horizonte', 'pared', 0.435, 0.511, 0.036, 0, { pone: 'pared' }],
    ['cuadro_mapa', 'Mapamundi', 'pared', 1.012, 0.774, 0.019, 0, { pone: 'pared' }],
    ['cuadro_picos', 'Cuadro de picos', 'pared', 0.823, 0.823, 0.013, 0, { pone: 'pared' }],
    ['cuadro_dorado', 'Cuadro dorado', 'pared', 0.61, 0.61, 0.038, 0, { pone: 'pared' }],
    ['cuadro_azul', 'Cuadro abstracto azul', 'pared', 0.66, 0.66, 0.015, 0, { pone: 'pared' }],
    ['cuadro_acuarela', 'Cuadro de acuarela', 'pared', 0.537, 0.642, 0.048, 0, { pone: 'pared' }],
    ['cuadro_muelle', 'Fotografía de un muelle', 'pared', 0.916, 0.609, 0.037, 0, { pone: 'pared' }],
    ['reloj_negro', 'Reloj negro', 'pared', 0.454, 0.453, 0.038, 0, { pone: 'pared' }],
    ['reloj_azul', 'Reloj azul', 'pared', 0.314, 0.314, 0.04, 0, { pone: 'pared' }],
    ['balda_marco', 'Balda con marco de metal', 'pared', 0.645, 0.229, 0.15, 0, { pone: 'pared' }],
    ['baldas_madera', 'Tres baldas de madera', 'pared', 0.61, 0.293, 0.14, 0, { pone: 'pared' }],
    ['macetero_blanco', 'Macetero blanco con patas', 'adorno', 0.417, 0.67, 0.417],
    ['macetero_bicolor', 'Macetero bicolor', 'adorno', 0.36, 0.48, 0.348],
    ['jarron_facetas', 'Jarrón blanco facetado', 'adorno', 0.162, 0.185, 0.163],
    ['jarron_pliegues', 'Jarrón de pliegues', 'adorno', 0.133, 0.263, 0.133],
    ['jarron_azul', 'Jarrón azul', 'adorno', 0.121, 0.282, 0.121],
    ['jarron_negro', 'Jarrón negro', 'adorno', 0.159, 0.295, 0.159],
    ['cojin_verde', 'Cojín de terciopelo verde', 'adorno', 0.438, 0.422, 0.202],
    ['cojin_marino', 'Cojín marino', 'adorno', 0.504, 0.473, 0.23],
    ['cojin_cuadros', 'Cojín beige de cuadros', 'adorno', 0.436, 0.415, 0.182],
    ['cojin_rayas', 'Cojín de rayas verdes', 'adorno', 0.617, 0.283, 0.159],
    ['cojin_negro', 'Cojín negro alargado', 'adorno', 0.667, 0.309, 0.153],
    ['cojin_teja', 'Cojín teja', 'adorno', 0.511, 0.482, 0.223],
    ['escalera_blanca', 'Escalera decorativa', 'adorno', 0.452, 1.797, 0.051]
    /* fin */
  ].map(([id, nombre, grupo, a, h, f, c, x]) => ({ id, nombre, grupo, t: [a, h, f], c: c || undefined, mueble: grupo in MUEBLES, ...x })), PROPIOS = (typeof Medida !== 'undefined' ? Medida : require('./medida.js')).LISTA, POR = new Map([...LISTA, ...PROPIOS].map(q => [q.id, q])), de = id => POR.get(id), G = () => typeof Geo !== 'undefined' ? Geo : require('./geometria.js'), mm = v => Math.round(v * 1000) / 1000, MAX = 300;
  const SUELO = ['sofas', 'butacas', 'mesas', 'sillas', 'guarda', 'camas', 'trabajo', 'alfombras', 'medida'];
  const talla = o => typeof o === 'string' ? de(o).t : o.t || de(o.m).t, clase = m => { const q = de(m); return q.pone || (SUELO.includes(q.grupo) || /^pie_/.test(m) ? 'suelo' : 'libre'); }; // techo, pared, suelo o libre (donde se apoye)
  const limites = q => q.lim || (q.estira ? [[.4, 6], [q.t[1], q.t[1]], [.4, 6]] : null), ajusta = (m, t) => { const q = de(m), l = limites(q); return l && Array.isArray(t) && t.length === 3 && t.every(num) ? t.map((v, e) => mm(Math.max(l[e][0], Math.min(l[e][1], v)))) : null; };
  function propios(o, r) { // medidas, acabados y variantes elegidas
    const q = de(o.m), t = ajusta(o.m, o.t); if (t && t.some((v, e) => Math.abs(v - q.t[e]) > .0005)) r.t = t; if (!q.propio) return;
    const p = {}; for (const k in q.partes) { const f = o.p?.[k]; if (f && typeof f.m === 'string' && /^[\w-]{1,60}$/.test(f.m)) p[k] = { m: f.m, ...(/^#[0-9a-f]{6}$/i.test(f.c) ? { c: f.c } : {}) }; } if (Object.keys(p).length) r.p = p;
    const v = {}; for (const [k, [, l]] of Object.entries(q.ops || {})) if (o.v?.[k] && l.some(x => x[0] === o.v[k])) v[k] = o.v[k]; if (Object.keys(v).length) r.v = v;
  }
  const num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1000;
  function limpiar(l, muebles) { // muebles: identificadores de los bloques que existen
    const ids = new Set(); return (Array.isArray(l) ? l : []).filter(o => o && typeof o === 'object' && typeof o.id === 'string' && /^O\d{1,6}$/.test(o.id) && !ids.has(o.id) && POR.has(o.m) && [o.x, o.y, o.z].every(num) && (o.en === undefined || muebles.has(o.en)) && ids.add(o.id)).slice(0, MAX).map(o => { const r = { id: o.id, m: o.m, x: mm(o.x), y: mm(o.y), z: mm(Math.max(0, Math.min(10, o.z))), giro: num(o.giro) ? Math.round(((o.giro % 360) + 360) % 360) : 0 }; if (/^#[0-9a-f]{6}$/i.test(o.c) && de(o.m).c) r.c = o.c; propios(o, r); if (o.en) { r.en = o.en; if (o.tapa) { r.tapa = 1; r.z = 0; } } return r; });
  }
  const ejes = b => { const g = (b.giro || 0) * Math.PI / 180; return { c: [b.x + b.ancho / 2, b.y + b.fondo / 2], u: [Math.cos(g), Math.sin(g)], v: [-Math.sin(g), Math.cos(g)] }; }, techo = b => b.cocina.z + b.cocina.alto + b.cocina.canto;
  function sitio(o, p) { // dónde está de verdad: { x, y, z, giro }
    const b = o.en && p.bloques.find(q => q.id === o.en); if (!b) return { x: o.x, y: o.y, z: de(o.m).pone === 'techo' ? mm(Math.max(0, p.alturaTecho - talla(o)[1])) : o.z, giro: o.giro }; const { c, u, v } = ejes(b); return { x: c[0] + u[0] * o.x + v[0] * o.y, y: c[1] + u[1] * o.x + v[1] * o.y, z: o.tapa && b.cocina ? techo(b) : o.z, giro: (o.giro + (b.giro || 0)) % 360 };
  }
  const medio = (m, giro) => { const [a, , f] = talla(m), r = giro * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return [(a * c + f * s) / 2, (a * s + f * c) / 2]; }; // media huella, ya girado
  function poner(o, p, s) { // s: { x, y, z, giro, en } en el plano; devuelve el objeto con su posición guardada, sin que se salga del mueble
    const { en, tapa, ...r } = o, b = s.en && p.bloques.find(q => q.id === s.en); r.giro = Math.round(((s.giro % 360) + 360) % 360); if (!b) return { ...r, x: mm(s.x), y: mm(s.y), z: mm(s.z) };
    const { c, u, v } = ejes(b), d = [s.x - c[0], s.y - c[1]], g = ((s.giro - (b.giro || 0)) % 360 + 360) % 360, h = medio(o, g), cabe = (x, L, m) => m * 2 >= L ? 0 : Math.max(m - L / 2, Math.min(L / 2 - m, x)); r.giro = Math.round(g); r.x = mm(cabe(d[0] * u[0] + d[1] * u[1], b.ancho, h[0])); r.y = mm(cabe(d[0] * v[0] + d[1] * v[1], b.fondo, h[1])); r.en = b.id; const arriba = b.cocina && Math.abs(s.z - techo(b)) < .004; r.z = arriba ? 0 : mm(s.z); if (arriba) r.tapa = 1; return r;
  }
  const huella = (o, s, m = 0) => { const [a, , f] = talla(o), r = s.giro * Math.PI / 180, u = [Math.cos(r), Math.sin(r)], v = [-u[1], u[0]]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1].map(e => [s.x, s.y][e] + u[e] * i * (a / 2 + m) + v[e] * j * (f / 2 + m))); };
  const pisan = (A, B, holgura = .004) => { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n) || 1, x = Q => Q.map(q => (q[0] * n[0] + q[1] * n[1]) / l), p = x(A), q = x(B); if (Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) < holgura) return false; } return true; }; // dos huellas convexas que se montan
  const choca = (a, b) => a.z < b.z + talla(b)[1] - .004 && b.z < a.z + talla(a)[1] - .004 && pisan(huella(a, a), huella(b, b)); // a y b: objeto con su sitio ya calculado
  const puesto = (o, p) => ({ ...o, ...sitio(o, p) });
  function aPared(o, s, p, max = .9) { // de espaldas al muro más cercano, o null si no hay ninguno cerca
    const { eje, mas, punto } = G(), t = talla(o); let m = null; for (const w of p.muros) { if (w.alto && w.alto < .5) continue; const e = eje(w), k = [s.x - w.a[0], s.y - w.a[1]], l = punto(k, e.d), h = punto(k, e.n); if (l < 0 || l > e.L) continue; const d = h > (e.lo + e.hi) / 2 ? h - e.hi : e.lo - h; if (d < (m?.d ?? max)) m = { d, n: e.n.map(x => h > (e.lo + e.hi) / 2 ? x : -x), o: mas(w.a, e.n, h > (e.lo + e.hi) / 2 ? e.hi : e.lo) }; }
    if (!m) return null; const falta = t[2] / 2 + .002 - punto([s.x - m.o[0], s.y - m.o[1]], m.n), c = mas([s.x, s.y], m.n, falta); return { ...s, x: c[0], y: c[1], giro: Math.round((Math.atan2(-m.n[0], m.n[1]) * 180 / Math.PI + 360) % 360) };
  }
  function arrimar(o, s, p, tol) { // imán: junta los lados a las caras de los muros
    const t = talla(o), r = G().pegar({ id: o.id, tipo: 'objeto', x: s.x - t[0] / 2, y: s.y - t[2] / 2, ancho: t[0], fondo: t[2], giro: s.giro }, p.muros, tol); return { ...s, x: r.b.x + t[0] / 2, y: r.b.y + t[2] / 2, giro: Math.round(r.b.giro || 0) % 360, pegado: r.pegado };
  }
  const ESPALDA = ['sofas', 'guarda', 'camas', 'pared'], conEspalda = m => ESPALDA.includes(de(m).grupo) || /^(m_(sofa|cama|estanteria|tv|comoda|tele|balda|cortina)|consola_|mesa_trabajo_|escalera_)/.test(m);
  function posar(o, p, x, y) { // dónde queda en el plano algo soltado en ese punto: encima de lo que haya debajo
    const c = clase(o.m), s = { x, y, z: o.z || 0, giro: o.giro || 0 }; if (c === 'techo' || c === 'pared') return s; s.z = 0; if (c === 'suelo') return s; const d = [[x, y]], dentro = P => G().distPol(d[0], P) < 1e-6;
    const b = p.bloques.filter(b => b.cocina && b.cocina.z < .5 && techo(b) < 1.3 && dentro(G().rectBloque(b))).sort((a, b) => techo(b) - techo(a))[0]; if (b) return { ...s, z: techo(b), en: b.id };
    for (const q of p.objetos || []) { if (q.id === o.id || q.en) continue; const g = de(q.m).grupo; if (/^cojin_/.test(o.m) && (['sofas', 'butacas', 'camas'].includes(g) || /^m_(sofa|cama|banco)/.test(q.m)) && dentro(huella(q, puesto(q, p)))) { s.z = g === 'camas' ? .5 : q.m === 'm_cama' ? .58 : q.m === 'm_banco' ? talla(q)[1] : Math.min(.45, talla(q)[1] * .54); continue; } if (!['mesas', 'guarda', 'trabajo', 'medida'].includes(g) || clase(q.m) !== 'suelo' || /^(silla_|m_(sofa|cama|alfombra|banco|tele))/.test(q.m)) continue; const k = puesto(q, p), h = k.z + talla(q)[1]; if (h < 1.3 && h > s.z && dentro(huella(q, k))) s.z = h; } return s;
  }
  const encima = (p, id) => { const o = p.objetos.find(q => q.id === id), s = sitio(o, p), P = huella(o, s), t = talla(o)[1]; return clase(o.m) !== 'suelo' || de(o.m).grupo === 'alfombras' ? [] : p.objetos.filter(q => { if (q.id === id || q.en || clase(q.m) !== 'libre') return false; const k = sitio(q, p); return k.z > s.z + .05 && k.z < s.z + t + .03 && G().distPol([k.x, k.y], P) < 1e-6; }); };
  function mudar(p, id, s) { // lleva un objeto a otro sitio, con lo que tenga encima
    const i = p.objetos.findIndex(o => o.id === id), a = sitio(p.objetos[i], p), l = encima(p, id).map(q => [q, sitio(q, p)]); p.objetos[i] = poner(p.objetos[i], p, s); const b = sitio(p.objetos[i], p), g = b.giro - a.giro, r = g * Math.PI / 180, c = Math.cos(r), n = Math.sin(r);
    for (const [q, k] of l) { const dx = k.x - a.x, dy = k.y - a.y; q.x = mm(b.x + dx * c - dy * n); q.y = mm(b.y + dx * n + dy * c); q.z = mm(k.z + b.z - a.z); q.giro = Math.round(((k.giro + g) % 360 + 360) % 360); } return p.objetos[i];
  }
  const estorba = o => clase(o.m) === 'suelo' && talla(o)[1] > .3 && !['sillas', 'butacas', 'luces', 'alfombras'].includes(de(o.m).grupo) && !/^(silla_|mesilla_|auxiliar_|nido_)/.test(o.m);
  function paso(o, p, menos = .6) { // el hueco más estrecho que queda a los lados para pasar: { d, con }, o null si se pasa bien
    if (!estorba(o)) return null; const { rectBloque, cuerpo } = G(), s = sitio(o, p), t = talla(o), r = s.giro * Math.PI / 180, u = [Math.cos(r), Math.sin(r)], v = [-u[1], u[0]], baja = t[1] < .56 && de(o.m).grupo === 'mesas', yo = huella(o, s); let peor = null;
    const l = [...p.muros.filter(w => !(w.alto && w.alto < .3)).map(w => ({ P: cuerpo(w, p.muros), con: 'la pared' })), ...p.bloques.filter(b => !b.cocina || b.cocina.z < .5).map(b => ({ P: rectBloque(b), con: b.tipo === 'armario' ? 'el armario' : b.tipo === 'cocina' ? 'el mueble de cocina' : 'el resalte' })), ...(p.objetos || []).filter(q => q.id !== o.id && estorba(q) && !(baja || talla(q)[1] < .56 && de(q.m).grupo === 'mesas')).map(q => ({ P: huella(q, sitio(q, p)), con: 'otro mueble' }))];
    for (const [d, n, a, f] of [[u, v, t[0], t[2]], [[-u[0], -u[1]], v, t[0], t[2]], [v, u, t[2], t[0]], [[-v[0], -v[1]], u, t[2], t[0]]]) { const q = (e, w) => [0, 1].map(i => [s.x, s.y][i] + d[i] * (a / 2 + e) + n[i] * w), h = Math.max(.02, f / 2 - .08), franja = [q(.002, -h), q(menos, -h), q(menos, h), q(.002, h)]; let x = null;
      for (const k of l) { if (!pisan(franja, k.P, .01)) continue; let m = menos; for (let i = -6; i <= 6; i++) for (let j = 0; j < k.P.length; j++) m = Math.min(m, corte(q(0, h * i / 6), d, k.P[j], k.P[(j + 1) % k.P.length]) ?? menos); if (!x || m < x.d) x = { d: m, con: k.con }; } if (x && x.d >= .12 && x.d < menos - .005 && (!peor || x.d < peor.d)) peor = x; }
    return peor;
  }
  const corte = (o, d, a, b) => { const e = [b[0] - a[0], b[1] - a[1]], k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-9) return null; const w = [a[0] - o[0], a[1] - o[1]], t = (w[0] * e[1] - w[1] * e[0]) / k, s = (w[0] * d[1] - w[1] * d[0]) / k; return t >= 0 && s >= 0 && s <= 1 ? t : null; };
  const nuevoId = p => { let n = 1; const ids = new Set((p.objetos || []).map(o => o.id)); while (ids.has('O' + n)) n++; return 'O' + n; };
  function leer(b) { // abre un fichero .bin
    const v = new DataView(b), l = v.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), par = n => Math.ceil(n / 4) * 4; let p = 4 + l; const g = H.g.map(q => {
      const P = new Float32Array(q.n * 3), N = new Float32Array(q.n * 3), U = new Float32Array(q.n * 2), A = new Float32Array(q.n), a = new Uint16Array(b, p, q.n * 3); p += par(q.n * 6); const u = new Uint16Array(b, p, q.n * 2); p += par(q.n * 4); const n = new Int8Array(b, p, q.n * 4); p += q.n * 4; const s = new Uint8Array(b, p, q.n); p += par(q.n); const I = new Uint16Array(b, p, q.i); p += par(q.i * 2);
      for (let i = 0; i < q.n; i++) { for (let e = 0; e < 3; e++) { P[i * 3 + e] = a[i * 3 + e] / 65535 * H.t[e] - (e === 1 ? 0 : H.t[e] / 2); N[i * 3 + e] = n[i * 4 + e] / 127; } for (let e = 0; e < 2; e++) U[i * 2 + e] = q.u[e] + u[i * 2 + e] / 65535 * (q.u[e + 2] - q.u[e]); A[i] = s[i] / 255; } return { ...q, P, N, U, A, I };
    }); return { t: H.t, s: H.s, M: H.M, som: new Uint8Array(b, p, H.M * H.M), g };
  }
  const guardados = new Map(), ruta = (n, ext) => (Objetos.fuente || 'lib/objetos/') + n + ext;
  function pedir(id) { if (!guardados.has(id)) { const p = fetch(ruta(id, '.bin')).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(leer); guardados.set(id, p); p.catch(() => guardados.delete(id)); } return guardados.get(id); }
  return { GRUPOS, MUEBLES, LISTA, PROPIOS, MAX, de, talla, clase, limites, ajusta, huella, pisan, puesto, aPared, arrimar, conEspalda, posar, encima, mudar, paso, limpiar, sitio, poner, medio, choca, nuevoId, leer, pedir, ruta, mini: id => Objetos.minis?.[id] || 'lib/objetos/' + id + '-mini.webp' };
})();
if (typeof module !== 'undefined') module.exports = Objetos;
