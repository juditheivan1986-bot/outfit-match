/* Almacenamiento. Dos motores con la misma interfaz:
   - nube: base de datos privada de cada usuaria + fotos como archivos (dentro de Claude)
   - local: IndexedDB del navegador (si la app se abre en cualquier otro sitio)
   Interfaz: start(onDocs), put(doc), del(id), savePhoto(blob) -> ref, photoUrl(ref), delPhoto(ref) */
const Store = {
  mode: 'cargando', ai: null, engine: null,

  async open(onDocs, onSlow) {
    if (window.claude?.use) {
      const slow = setTimeout(onSlow, 12000);
      try {
        const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map(n => claude.use(n)));
        const uid = db && user ? await user.id() : null;
        if (db && uid && assets) {
          if (this.engine) return;
          this.engine = cloudEngine(db.collection('data/users/' + uid), assets);
          this.mode = 'nube';
          await this.engine.start(onDocs);
          clearTimeout(slow);
          this.findAI();
          return;
        }
      } catch (e) { console.warn('Nube no disponible', e); this.engine = null; }
      clearTimeout(slow);
    }
    await this.openLocal(onDocs);
  },

  async openLocal(onDocs) {
    if (this.engine) return;
    try {
      this.engine = await idbEngine();
      this.mode = 'dispositivo';
    } catch (e) {
      console.warn('IndexedDB no disponible', e);
      this.engine = memoryEngine();
      this.mode = 'memoria';
    }
    await this.engine.start(onDocs);
  },

  async findAI() {
    try {
      const s = await claude.use('sample');
      if (s && (await s.limits()).images) this.ai = s;
    } catch { /* sin reconocimiento automático */ }
  },

  // Una sola escritura a la vez por documento
  _q: {},
  _run(id, fn) {
    const p = (this._q[id] || Promise.resolve()).catch(() => {}).then(fn);
    this._q[id] = p;
    return p;
  },
  put(doc) { return this._run(doc.id, () => this.engine.put(doc)); },
  del(id) { return this._run(id, () => this.engine.del(id)); }
};

function cloudEngine(col, assets) {
  const urls = {};
  return {
    start: onDocs => new Promise((ok, fail) => {
      let first = true;
      col.onSnapshot(s => {
        if (first && s.metadata.fromCache && s.empty) return;
        const docs = {};
        s.docs.forEach(d => { docs[d.id] = { ...d.data(), id: d.id }; });
        onDocs(docs);
        if (first) { first = false; ok(); }
      }, e => { if (first) fail(e); else onDocs(null, e); });
    }),
    put: doc => col.doc(doc.id).set(JSON.parse(JSON.stringify(doc))),
    del: id => col.doc(id).delete(),
    async savePhoto(blob) { const a = await assets.upload(blob); urls[a.id] = a.url; return a.id; },
    photoUrl: ref => urls[ref] || '/_blob/' + ref,
    delPhoto: ref => assets.delete(ref)
  };
}

async function idbEngine() {
  const db = await new Promise((ok, no) => {
    const r = indexedDB.open('outfit-match', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'id' }); r.result.createObjectStore('photos'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  const tx = (store, mode, fn) => new Promise((ok, no) => {
    const t = db.transaction(store, mode), r = fn(t.objectStore(store));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
  const urls = {};
  // Las fotos se guardan como bytes: es lo más fiable en Safari
  const load = async ref => { const p = await tx('photos', 'readonly', s => s.get(ref)); if (p) urls[ref] = URL.createObjectURL(new Blob([p.bytes], { type: p.type })); };
  return {
    async start(onDocs) {
      navigator.storage?.persist?.().catch(() => {});
      const list = await tx('docs', 'readonly', s => s.getAll());
      await Promise.all(list.filter(d => d.photo).map(d => load(d.photo)));
      onDocs(Object.fromEntries(list.map(d => [d.id, d])));
    },
    put: doc => tx('docs', 'readwrite', s => s.put(doc)),
    del: id => tx('docs', 'readwrite', s => s.delete(id)),
    async savePhoto(blob) {
      const ref = 'f-' + crypto.getRandomValues(new Uint32Array(3)).join('');
      const bytes = await new Response(blob).arrayBuffer();
      await tx('photos', 'readwrite', s => s.put({ bytes, type: blob.type }, ref));
      urls[ref] = URL.createObjectURL(blob);
      return ref;
    },
    photoUrl: ref => urls[ref] || '',
    delPhoto: ref => tx('photos', 'readwrite', s => s.delete(ref))
  };
}

function memoryEngine() {
  const urls = {};
  let n = 0;
  return {
    async start(onDocs) { onDocs({}); }, async put() {}, async del() {}, async delPhoto() {},
    async savePhoto(b) { const r = 'm' + n++; urls[r] = URL.createObjectURL(b); return r; },
    photoUrl: r => urls[r] || ''
  };
}
