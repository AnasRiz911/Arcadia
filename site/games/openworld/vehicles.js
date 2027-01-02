/* Imported cars. Builds the same object G.makeCar returns (g, wheels, doors, head, tail, body), so the rest of the game needs no changes.
   Police cars and ambulances keep the procedural body because they need fixed liveries and light bars. */
(function () {
  const T = THREE, shared = {}, geoCache = new Map(), bin = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  let bag = []; const POLICE = 'low4';
  function shareMat(key, env) {
    if (shared[key]) return shared[key]; let m;
    if (key.startsWith('tex:')) { const t = new T.TextureLoader().load(G.carPackData.textures[key.slice(4)]); t.colorSpace = T.SRGBColorSpace; t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; m = new T.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.35 }); }
    else if (key === 'glass') m = new T.MeshStandardMaterial({ color: 0x14202c, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.78 });
    else { const c = key.slice(6).split(',').map(Number); const dark = c[0] + c[1] + c[2] < 0.12;   /* near-black parts are rubber: matte; everything else is glossy paint */ m = new T.MeshStandardMaterial({ roughness: dark ? 0.95 : 0.36, metalness: dark ? 0 : 0.38 }); m.color.setRGB(c[0], c[1], c[2]); }
    if (env) { m.envMap = env; m.envMapIntensity = 0.7; } return shared[key] = m;
  }
  function geometry(id, parts) {
    if (geoCache.has(id)) return geoCache.get(id);
    const P = [], U = [], I = [], keys = [], geo = new T.BufferGeometry(); let base = 0;
    parts.forEach((d, k) => { const p = new Float32Array(bin(d.p)), i = new Uint16Array(bin(d.i)), n = p.length / 3; geo.addGroup(I.length, i.length, k); for (const x of p) P.push(x); if (d.u) for (const x of new Float32Array(bin(d.u))) U.push(x); else for (let q = 0; q < n; q++) U.push(0, 0); for (const x of i) I.push(x + base); base += n; keys.push(d.m); });
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
    const r = { geo, keys }; geoCache.set(id, r); return r;
  }
  G.carPack = {
    ready: false,
    init() { this.ready = !!(G.carPackData && G.carPackData.cars && G.carPackData.cars.length); return this.ready; },
    count: () => (G.carPackData ? G.carPackData.cars.length : 0),
    make(env, forced) {
      const list = G.carPackData.cars; if (forced === undefined) { if (!bag.length) { bag = list.map((_, i) => i).filter(i => list[i].name !== POLICE); for (let i = bag.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } } forced = bag.pop(); }
      const d = list[forced], g = new T.Group();
      const head = new T.MeshStandardMaterial({ color: 0xe8eefc, emissive: 0xfff0c0, emissiveIntensity: 0, roughness: 0.3 }), tail = new T.MeshStandardMaterial({ color: 0x8a1111, emissive: 0xff1a1a, emissiveIntensity: 0.15, roughness: 0.4 });
      const pick = k => k === 'head' ? head : k === 'tail' ? tail : shareMat(k, env);
      const bg = geometry(d.name + ':b', d.parts), body = new T.Mesh(bg.geo, bg.keys.map(pick)); body.castShadow = true; g.add(body);
      const wheels = [];
      d.wheels.forEach((w, wi) => { const wg = geometry(d.name + ':w' + wi, w.parts), grp = new T.Group(), roll = new T.Group(), m = new T.Mesh(wg.geo, wg.keys.map(pick)); m.castShadow = true; grp.position.set(w.c[0], w.c[1], w.c[2]); roll.add(m); grp.add(roll); g.add(grp); wheels.push({ w: grp, roll, front: w.c[2] > 0, r: w.r || 0.35 }); });
      return { g, wheels, doors: [], head, tail, body, imported: true, name: d.name, size: d.size, roofY: d.size[1] + d.mn[1], roofZ: -0.1, halfLen: d.size[2] / 2 - 0.15, dentR: 1.1 * d.size[2] / 4.6 };
    },
  };
  const proc = G.makeCar;
  G.makeCar = function (color, env, procedural, role) {
    if (!G.carPack.ready || procedural === true) return proc(color, env);
    if (role === 'police') { const i = G.carPackData.cars.findIndex(c => c.name === POLICE); if (i >= 0) return G.carPack.make(env, i); }
    return G.carPack.make(env);
  };
  G.carPack.init();
})();

/* ---- imported aircraft: same return shape as G.makeCraft ({ g, spin, turret }) ---- */
(function () {
  const T = THREE, mats = {}, geos = new Map(), D = () => G.craftPackData, bin = (s, C) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); };
  function material(key, env, dict) {
    if (mats[key]) return mats[key]; let m;
    if (key === 'vc') m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35, side: T.DoubleSide });
    else if (key === 'glass') m = new T.MeshStandardMaterial({ color: 0x1d2c3a, roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.7 });
    else { const h = key.slice(4), t = new T.TextureLoader().load((dict || D().textures)[h]); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (G.propPack && G.propPack.nearest.includes(h)) { t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; } m = new T.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.25 }); }
    if (env) { m.envMap = env; m.envMapIntensity = 0.6; } return mats[key] = m;
  }
  function mesh(id, parts, env, dict) {
    let c = geos.get(id); if (!c) { const geo = new T.BufferGeometry(), P = [], N = [], C = [], U = [], I = [], keys = []; let base = 0, hasC = false, hasU = false;
      parts.forEach((d, k) => { const p = bin(d.p, Float32Array), n = p.length / 3, i = bin(d.i, Uint16Array); geo.addGroup(I.length, i.length, k); P.push(...p); if (d.n) { const q = bin(d.n, Int8Array); for (const x of q) N.push(x / 127); } else for (let j = 0; j < n; j++) N.push(0, 1, 0); if (d.c) { hasC = true; for (const x of bin(d.c, Uint8Array)) C.push(x / 255); } else for (let j = 0; j < n; j++) C.push(1, 1, 1); if (d.u) { hasU = true; for (const x of bin(d.u, Float32Array)) U.push(x); } else for (let j = 0; j < n; j++) U.push(0, 0); for (const x of i) I.push(x + base); base += n; keys.push(d.m); });
      geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setIndex(I); c = { geo, keys }; geos.set(id, c); }
    const m = new T.Mesh(c.geo, c.keys.map(k => material(k, env, dict))); m.castShadow = true; return m;
  }
  G.baked = { mesh: (id, parts, env, dict) => mesh(id, parts, env, dict) };
  const picks = { heli: [], plane: [] };
  G.craftPack = {
    ready: false, init() { return this.ready = !!(D() && D().craft && D().craft.length); },
    make(type, color, env) {
      const list = D().craft.filter(c => c.kind === type); if (!list.length) return null;
      // military green paint and the grey/blue plane get the military models, everything else the civil ones
      const military = type === 'heli' ? color === 0x55662f || color === 0x39451f : color !== 0xf2f2f2;
      const d = list.find(c => c.name === (type === 'heli' ? (military ? 'apache' : 'chopper') : (military ? 'mirage' : 'trident'))) || list[0];
      const g = new T.Group(); g.add(mesh(d.name, d.parts, env)); const spin = [], want = G.SCALE.craftLen[d.name];
      d.rotors.forEach((r, ri) => {
        const outer = new T.Group(), sp = new T.Group(), m = mesh(d.name + ':r' + ri, r.parts, env); outer.position.set(r.pivot[0], r.pivot[1], r.pivot[2]);
        if (r.axis === 'x') { outer.rotation.z = -Math.PI / 2; m.rotation.z = Math.PI / 2; }   // spin about the model's X axis (tail rotor)
        sp.add(m); outer.add(sp); g.add(outer); spin.push(sp);
      });
      const k = want ? want / d.size[2] : 1; if (k !== 1) g.scale.setScalar(k);
      return { g, spin, turret: undefined, imported: true, name: d.name, size: d.size.map(x => x * k), k };
    },
  };
  const procCraft = G.makeCraft;
  G.makeCraft = function (type, color, env) { if (G.craftPack.ready && (type === 'heli' || type === 'plane')) { const c = G.craftPack.make(type, color, env); if (c) return c; } return procCraft(type, color, env); };
  G.craftPack.init();
})();

/* ---- background loading of the larger model packs ---- */
G.packs = {
  promise: null,
  load() {
    if (this.promise) return this.promise;
    const add = src => new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = () => res(); document.head.appendChild(s); });
    this.promise = Promise.all(['openworld/cars.js', 'openworld/aircraft.js', 'openworld/props.js'].map(add)).then(() => { G.carPack.init(); G.craftPack.init(); return true; });
    return this.promise;
  },
};
