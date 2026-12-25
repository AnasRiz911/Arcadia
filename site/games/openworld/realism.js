'use strict';
/* Procedural textures, leafy trees and detailed cars (doors, lights, crash damage). */
(function () {
  const T = THREE, V3 = T.Vector3, rnd = mulberry32(41);
  function tex(size, draw, repeat) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  const speckle = (base, range, n, len) => (x, s) => { x.fillStyle = `rgb(${base},${base},${base})`; x.fillRect(0, 0, s, s); for (let i = 0; i < n; i++) { const v = base - range + rnd() * range * 2 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * s, rnd() * s, 1.5, 1 + rnd() * len); } };

  G.groundTex = () => tex(256, speckle(222, 33, 9000, 5), true);

  G.trees = function () {
    const bark = new T.MeshStandardMaterial({ color: 0x6b5138, roughness: 1, map: tex(128, speckle(190, 65, 1500, 22), true) });
    const leafTex = tex(256, (x, s) => { for (let i = 0; i < 170; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * s * 0.44; x.save(); x.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); x.rotate(rnd() * 6.28); x.fillStyle = `hsl(${82 + rnd() * 38},${45 + rnd() * 20}%,${22 + rnd() * 24}%)`; x.beginPath(); x.ellipse(0, 0, 13, 6, 0, 0, 7); x.fill(); x.restore(); } });
    const leaf = new T.MeshLambertMaterial({ map: leafTex, alphaTest: 0.45, side: T.DoubleSide, emissive: 0x16240c });
    const tree = (pine) => {
      const wood = [new T.CylinderGeometry(0.14, 0.36, pine ? 7 : 3.6, 9).translate(0, pine ? 3.5 : 1.8, 0)], cards = [];
      if (!pine) for (let i = 0; i < 5; i++) wood.push(new T.CylinderGeometry(0.05, 0.13, 2.2, 6).translate(0, 1.1, 0).rotateZ(0.7).rotateY(i * 1.26).translate(0, 2.7, 0));
      for (let i = 0; i < 90; i++) {
        const a = rnd() * 6.28, u = rnd(); let p, s;
        if (pine) { const y = 1.8 + u * 6.2, r = (1 - u) * 2.1 * (0.5 + rnd() * 0.5); p = [Math.cos(a) * r, y, Math.sin(a) * r]; s = 1.9 - u * 1.1; }
        else { const v = rnd() * 2 - 1, r = Math.sqrt(1 - v * v) * (0.55 + 0.45 * Math.sqrt(rnd())); p = [Math.cos(a) * r * 2.5, 4.6 + v * 1.8, Math.sin(a) * r * 2.5]; s = 1.5; }
        const g = new T.PlaneGeometry(s, s).rotateX(pine ? -1.1 : rnd() * 3 - 1.5).rotateY(pine ? 1.57 - a : rnd() * 6.28).translate(...p), n = g.attributes.normal, out = new V3(p[0], p[1] - (pine ? p[1] - 1 : 4), p[2]).normalize();
        for (let k = 0; k < 4; k++) n.setXYZ(k, out.x, out.y, out.z);
        cards.push(g);
      }
      return { geo: T.mergeGeometries([T.mergeGeometries(wood), T.mergeGeometries(cards)], true), mats: [bark, leaf] };
    };
    return { oak: tree(false), pine: tree(true) };
  };
  /* the supplied tree models replace the procedural ones when they are loaded; the procedural trees stay as a fallback */
  const procTrees = G.trees;
  G.trees = function () {
    const A = G.assetData;
    if (A && A.nat_oak1 && A.nat_spruce1) return G.trees._n || (G.trees._n = { oak: G.asset('nat_oak1', 8.5), pine: G.asset('nat_spruce1', 10) });
    return procTrees();
  };

  /* ---- cars ---- */
  let K, env;
  const std = (color, metalness, roughness, o) => new T.MeshStandardMaterial(Object.assign({ color, metalness, roughness, envMap: env }, o));
  const bx = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  function extrude(pts, width, bevel) {
    const s = new T.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p);
    return new T.ExtrudeGeometry(s, { depth: width, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 12 }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2);
  }
  function kit() {
    const body = extrude([[-2.2, 0.5], [-1.95, 0.45], [-1.45, 1.05, -0.9, 0.45], [0.9, 0.45], [1.45, 1.05, 1.95, 0.45], [2.25, 0.55], [2.38, 0.75, 2.22, 0.98], [1.7, 1.18, 0.85, 1.24], [-1.5, 1.3], [-2.2, 1.28, -2.28, 0.95]], 1.78, 0.13);
    const tyre = new T.TorusGeometry(0.32, 0.14, 12, 28).rotateY(Math.PI / 2), rim = [new T.CylinderGeometry(0.22, 0.22, 0.18, 20).rotateZ(Math.PI / 2)];
    for (let i = 0; i < 5; i++) rim.push(bx(0.26, 0.07, 0.4, 0, 0, 0).rotateX(i * 0.628));
    return {
      body, tyre, rim: T.mergeGeometries(rim.map(g => g.index ? g.toNonIndexed() : g)),
      glass: extrude([[-1.6, 1.32], [0.95, 1.3], [0.3, 1.9], [-0.15, 2.0, -0.95, 1.92]], 1.56, 0.07),
      roof: extrude([[-1.05, 1.92], [0.2, 1.89], [-0.2, 2.06, -1.05, 1.99]], 1.6, 0.05),
      trim: T.mergeGeometries([bx(1.9, 0.22, 0.2, 0, 0.55, 2.3), bx(1.9, 0.22, 0.2, 0, 0.55, -2.24), bx(1.0, 0.24, 0.08, 0, 0.82, 2.4), bx(2.06, 0.1, 1.75, 0, 0.45, 0), bx(0.28, 0.14, 0.18, -1.08, 1.42, 0.75), bx(0.28, 0.14, 0.18, 1.08, 1.42, 0.75), bx(1.62, 0.62, 0.08, 0, 1.62, -0.35)]),
      chrome: T.mergeGeometries([bx(1.02, 0.04, 0.06, 0, 0.88, 2.44), bx(1.02, 0.04, 0.06, 0, 0.76, 2.44), bx(0.5, 0.14, 0.03, 0, 0.8, -2.36), ...[-0.6, 0.6].map(x => new T.CylinderGeometry(0.08, 0.08, 0.2, 12).rotateX(Math.PI / 2).translate(x, 0.45, -2.3))]),
      head: T.mergeGeometries([-0.66, 0.66].map(x => bx(0.42, 0.14, 0.1, x, 0.93, 2.36))),
      tail: T.mergeGeometries([-0.66, 0.66].map(x => bx(0.46, 0.14, 0.08, x, 1.06, -2.35))),
      door: bx(0.07, 0.68, 1.25, 0, 0, -0.62), seam: bx(0.02, 0.74, 1.32, 0, 0, 0), handle: bx(0.05, 0.05, 0.22, 0, 0.18, -1.0),
      glassM: std(0x0d1822, 1, 0.04), black: std(0x0b0c0e, 0.3, 0.55), rubber: std(0x111113, 0, 0.92), alloy: std(0xd5d9de, 1, 0.2), paints: {},
    };
  }
  function shape(k) {
    for (const n of ['body', 'glass', 'roof', 'trim', 'chrome', 'head', 'tail']) {
      const p = k[n].attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), e = Math.max(0, Math.abs(p.getZ(i)) - 1.3); p.setX(i, p.getX(i) * (1 - 0.17 * e * e) * (1 - Math.max(0, y - 1.22) * 0.27)); }
      k[n].computeVertexNormals();
    }
    return k;
  }
  G.makeCar = function (color, envMap) {
    env = envMap; K = K || shape(kit());
    const paint = K.paints[color] || (K.paints[color] = new T.MeshPhysicalMaterial({ color, metalness: 0.65, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env }));
    const g = new T.Group(), add = (geo, m, p) => { const o = new T.Mesh(geo, m); o.castShadow = true; (p || g).add(o); return o; };
    const head = std(0xdfe8f0, 0.4, 0.1, { emissive: 0xfff2cc, emissiveIntensity: 0 }), tail = std(0x8a0808, 0.3, 0.2, { emissive: 0xff1010, emissiveIntensity: 0.15 });
    const body = add(K.body, paint); add(K.glass, K.glassM); add(K.roof, paint); add(K.trim, K.black); add(K.chrome, K.alloy); add(K.head, head); add(K.tail, tail);
    const doors = [-1, 1].map(s => {
      add(K.seam, K.black).position.set(s * 1.025, 0.9, 0.05);
      const h = new T.Group(); h.position.set(s * 1.07, 0.9, 0.68); g.add(h); add(K.door, paint, h); add(K.handle, K.alloy, h).position.x = s * 0.04; return { h, s };
    });
    const wheels = [];
    for (const a of [-0.98, 0.98]) for (const c of [-1.45, 1.45]) {
      const w = new T.Group(), roll = new T.Group(); w.position.set(a, 0.46, c); add(K.tyre, K.rubber, roll); add(K.rim, K.alloy, roll); w.add(roll); g.add(w); wheels.push({ w, roll, front: c > 0 });
    }
    for (const z of [2.43, -2.39]) add(bx(0.5, 0.13, 0.02, 0, 0.66, z), K.alloy);
    const car = new T.Group(); car.add(...g.children); car.scale.set(0.93, 0.9, 0.93); g.add(car);
    return { g, wheels, doors, head, tail, body };
  };
  /* crash damage: push in the panel that was hit (geometry is copied on the first dent) */
  G.dent = function (car, dir) {
    if (!car) return; if (!car.own) { car.body.geometry = car.body.geometry.clone(); car.own = 1; }
    const p = car.body.geometry.attributes.position, z = dir * (car.halfLen || 2.3), rad = car.dentR || 1.1;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = 1 - Math.abs(p.getZ(i) - z) / rad; if (k > 0) { const n = Math.sin(x * 9.1 + y * 13.7); p.setZ(i, p.getZ(i) - dir * k * (0.2 + 0.08 * n)); p.setY(i, y + k * 0.05 * n); } }
    p.needsUpdate = true; car.body.geometry.computeVertexNormals();
  };
})();

/* aircraft and tank */
G.makeCraft = function (type, color, envMap) {
  const T = THREE, g = new T.Group(), spin = [];
  const m = (c, metal, rough) => new T.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, envMap });
  const body = m(color, 0.5, 0.35), dark = m(0x15171a, 0.4, 0.6), glass = m(0x10263a, 1, 0.05), steel = m(0xc3c8cf, 1, 0.25);
  const add = (geo, mat, x, y, z, p) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; (p || g).add(o); return o; };
  const oval = (a, b, c, mat, x, y, z) => add(new T.SphereGeometry(1, 28, 18), mat, x, y, z).scale.set(a, b, c);
  const cyl = (r1, r2, len, mat, x, y, z, p) => add(new T.CylinderGeometry(r1, r2, len, 20).rotateX(Math.PI / 2), mat, x, y, z, p);
  const slab = (pts, t, mat, y, p) => { const s = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, z))); return add(new T.ExtrudeGeometry(s, { depth: t, bevelSize: 0.06, bevelThickness: 0.05 }).rotateX(Math.PI / 2), mat, 0, y, 0, p); };
  let turret;
  if (type === 'tank') {
    slab([[-1.4, -2.6], [1.4, -2.6], [1.5, 1.8], [0.9, 2.8], [-0.9, 2.8], [-1.5, 1.8]], 0.65, body, 1.45);
    for (const s of [-1.55, 1.55]) { add(new T.BoxGeometry(0.6, 0.18, 5.2), dark, s, 1.05, 0); add(new T.BoxGeometry(0.6, 0.14, 4.8), dark, s, 0.08, 0); for (let i = -3; i <= 3; i++) add(new T.CylinderGeometry(0.47, 0.47, 0.55, 18).rotateZ(Math.PI / 2), i % 2 ? dark : body, s, 0.55, i * 0.78); }
    turret = new T.Group(); turret.position.y = 1.75; g.add(turret);
    add(new T.CylinderGeometry(0.95, 1.3, 0.65, 8), body, 0, 0, -0.3, turret); cyl(0.13, 0.17, 3.8, body, 0, 0.02, 2.4, turret); cyl(0.22, 0.22, 0.45, dark, 0, 0.02, 4.3, turret); add(new T.CylinderGeometry(0.32, 0.36, 0.25, 14), dark, -0.3, 0.45, -0.5, turret);
  } else if (type === 'heli') {
    oval(1.15, 1.1, 2.1, body, 0, 1.6, 0); oval(0.98, 0.85, 1.2, glass, 0, 1.72, 1.15); cyl(0.42, 0.14, 4.6, body, 0, 1.9, -3.7);
    slab([[-0.06, -5.4], [0.06, -5.4], [0.06, -6.2], [-0.06, -6.2]], 1.6, body, 3); slab([[-1.3, -4.9], [1.3, -4.9], [1.1, -5.5], [-1.1, -5.5]], 0.07, body, 1.95);
    for (const s of [-1, 1]) { cyl(0.09, 0.09, 3.8, dark, s, 0.2, 0.2); for (const z of [-0.7, 0.9]) add(new T.CylinderGeometry(0.06, 0.06, 1, 8), dark, s * 0.85, 0.65, z).rotation.z = s * 0.35; }
    add(new T.CylinderGeometry(0.14, 0.2, 0.5, 12), dark, 0, 2.75, 0); const r = new T.Group(); r.position.y = 3; g.add(r); spin.push(r);
    for (let i = 0; i < 4; i++) add(new T.BoxGeometry(4.8, 0.04, 0.3).translate(2.4, 0, 0), dark, 0, 0, 0, r).rotation.y = i * Math.PI / 2;
  } else {
    cyl(0.85, 0.35, 8.6, body, 0, 1.8, -0.5); oval(0.85, 0.85, 1.3, body, 0, 1.8, 3.8); oval(0.55, 0.5, 1.3, glass, 0, 2.45, 2);
    for (const s of [-1, 1]) { slab([[0, 1.5], [s * 6.5, 0], [s * 6.5, -0.9], [0, -0.8]], 0.14, body, 1.7); slab([[0, -3.3], [s * 2.6, -4.3], [s * 2.6, -4.8], [0, -4.5]], 0.1, body, 2); cyl(0.36, 0.28, 1.6, steel, s * 2.6, 1.3, 0.5); cyl(0.14, 0.14, 0.9, dark, s * 1.1, 0.5, 1); }
    add(new T.ExtrudeGeometry(new T.Shape([[-4.7, 0], [-3.1, 0], [-4.3, 2], [-4.9, 2]].map(p => new T.Vector2(...p))), { depth: 0.12, bevelEnabled: false }).rotateY(-Math.PI / 2), m(0xc62f28, 0.5, 0.35), 0.06, 2.3, 0);
    cyl(0.14, 0.14, 0.9, dark, 0, 0.5, 3.4);
  }
  return { g, spin, turret };
};

/* slim street palm: ringed trunk and drooping fronds */
G.palm = function () {
  const T = THREE, trunk = [], leaves = [];
  for (let i = 0; i < 12; i++) trunk.push(new T.CylinderGeometry(0.15, 0.19 - i * 0.003, 0.72, 10).translate(Math.pow(i / 11, 2) * 0.5, 0.36 + i * 0.7, 0));
  for (let f = 0; f < 11; f++) {
    const g = new T.PlaneGeometry(3.6, 0.9, 10, 2).translate(1.8, 0, 0).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 3.6, side = Math.abs(p.getZ(k)); p.setZ(k, p.getZ(k) * (1 - u * 0.85) * (k % 2 ? 1 : 0.6)); p.setY(k, u * 1.6 - u * u * (2.6 + f % 3 * 0.4) - side * 0.5); }
    g.computeVertexNormals(); leaves.push(g.rotateY(f * 0.571).translate(0.5, 8.3, 0));
  }
  return { geo: T.mergeGeometries([T.mergeGeometries(trunk), T.mergeGeometries(leaves)], true), mats: [new T.MeshStandardMaterial({ color: 0x8a7258, roughness: 1 }), new T.MeshLambertMaterial({ color: 0x4f8a32, side: T.DoubleSide, emissive: 0x14220a })] };
};

/* jointed people: hips, knees, shoulders and elbows */
(function () {
  const T = THREE, geos = {}, mats = {};
  const mat = c => mats[c] || (mats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.82 }));
  const cap = (r, len) => geos[r + '_' + len] || (geos[r + '_' + len] = new T.CapsuleGeometry(r, len, 5, 12).translate(0, -len / 2, 0));
  G.human = function (o) {
    const g = new T.Group();
    const add = (p, geo, c, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); m.castShadow = true; p.add(m); return m; };
    const joint = (p, x, y, z) => { const j = new T.Group(); j.position.set(x, y, z); p.add(j); return j; };
    const ball = geos.ball || (geos.ball = new T.SphereGeometry(1, 20, 14));
    add(g, cap(0.2, 0.36), o.top, 0, 1.52, 0, 1.18, 1, 0.72); add(g, ball, o.pants, 0, 0.99, 0, 0.21, 0.13, 0.15);
    add(g, cap(0.065, 0.06), o.skin, 0, 1.7, 0); add(g, ball, o.skin, 0, 1.82, 0, 0.125, 0.15, 0.135); add(g, ball, o.hair, 0, 1.875, -0.02, 0.137, 0.115, 0.148);
    const legs = [], arms = [];
    for (const s of [-1, 1]) {
      const hip = joint(g, s * 0.11, 0.98, 0); add(hip, cap(0.095, 0.36), o.pants, 0, -0.03, 0);
      const knee = joint(hip, 0, -0.47, 0), shin = add(knee, cap(0.075, 0.36), o.pants, 0, 0, 0); add(knee, ball, o.shoe, 0, -0.45, 0.06, 0.085, 0.065, 0.16);
      const arm = joint(g, s * 0.3, 1.52, 0); add(arm, cap(0.07, 0.24), o.top, 0, 0, 0);
      const elbow = joint(arm, 0, -0.31, 0); add(elbow, cap(0.055, 0.24), o.skin, 0, 0, 0); add(elbow, ball, o.skin, 0, -0.33, 0, 0.055, 0.075, 0.055);
      shin.onBeforeRender = () => { const a = hip.rotation.x; knee.rotation.x = Math.max(0, a) * 1.25 + Math.abs(a) * 0.2; if (o.swing) arm.rotation.x = -a * 0.8; elbow.rotation.x = -0.18 - Math.abs(arm.rotation.x) * 0.9; };
      legs.push(hip); arms.push(arm);
    }
    return { g, legs, arms };
  };
})();
