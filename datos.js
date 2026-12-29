'use strict';
// Proyectos guardados en este dispositivo (IndexedDB). Cada uno conserva el plano original y el actual.
const Datos = (() => {
  let abierta;
  const base = () => abierta ??= new Promise((ok, mal) => {
    const r = indexedDB.open('editor-planos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('proyectos', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  async function pedir(modo, f) {
    const b = await base();
    return new Promise((ok, mal) => { const t = b.transaction('proyectos', modo), r = f(t.objectStore('proyectos')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => mal(t.error); });
  }
  return {
    lista: async () => (await pedir('readonly', s => s.getAll())).sort((a, b) => b.fecha - a.fecha),
    leer: id => pedir('readonly', s => s.get(id)),
    guardar: p => pedir('readwrite', s => s.put(p)),
    borrar: id => pedir('readwrite', s => s.delete(id)),
  };
})();
