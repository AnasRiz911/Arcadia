/* Arcadia Wilds: road transport variety. The supplied car packs hold no bus, truck, motorcycle or bicycle, so these
   are built here from primitives in the same shape G.makeCar returns (wheels, head/tail lamps, body for dents, size),
   which lets city.js drive, crash, dent, light and audibly rev them like any other road vehicle. */
(function () {
  const T = THREE, mats = {};
  const mat = (c, o) => { const k = c + JSON.stringify(o || {}); return mats[k] || (mats[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0.1 }, o))); };
  const RT = G.roadVeh = { kinds: ['bus', 'truck', 'moto', 'bike'] };
  /* class numbers used by city.js: top m/s, acceleration, braking, grip, cornering cap, steering lock; mass is relative to a car */
  RT.handling = {
    bus: { top: 25, acc: 6.5, brake: 20, grip: 8.5, cap: 14, lock: 0.4 },
    truck: { top: 29, acc: 8, brake: 22, grip: 8.5, cap: 16, lock: 0.42 },
    moto: { top: 50, acc: 27, brake: 32, grip: 9, cap: 24, lock: 0.62 },
    bike: { top: 9, acc: 3.2, brake: 9, grip: 7, cap: 7, lock: 0.8 },
  };
  RT.mass = { bus: 4, truck: 3.2, moto: 0.35, bike: 0.12 };
  RT.hp = { bus: 420, truck: 360, moto: 110, bike: 60 };
  RT.radius = { bus: 3.2, truck: 2.8, moto: 0.9, bike: 0.8 };
  RT.twoWheel = k => k === 'moto' || k === 'bike';
  RT.make = function (kind, color) {
    const g = new T.Group(), wheels = [], head = mat(0xfff0c8, { emissive: 0xfff0c0, emissiveIntensity: 0, roughness: 0.3 }), tail = mat(0x8a1111, { emissive: 0xff1a1a, emissiveIntensity: 0.15, roughness: 0.4 });
    const paint = mat(color, { metalness: 0.5, roughness: 0.35 }), glass = mat(0x1b2a3a, { metalness: 0.8, roughness: 0.1 }), dark = mat(0x1a1b1e, { roughness: 0.8 }), steel = mat(0x8b9097, { metalness: 0.8, roughness: 0.3 });
    const box = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; (p || g).add(o); return o; };
    const wheel = (x, z, r, wd, front) => { const w = new T.Group(); w.position.set(x, r, z); const roll = new T.Group(); roll.add(new T.Mesh(new T.CylinderGeometry(r, r, wd, 18).rotateZ(Math.PI / 2), dark), new T.Mesh(new T.CylinderGeometry(r * 0.55, r * 0.55, wd + 0.02, 10).rotateZ(Math.PI / 2), steel)); w.add(roll); g.add(w); wheels.push({ w, roll, front, r }); };
    const lamps = (wd, hy, zf, zr, s) => { for (const a of [-1, 1]) { box(s, s * 0.6, 0.1, head, a * wd, hy, zf); box(s, s * 0.5, 0.1, tail, a * wd, hy, zr); } };
    let body, size, rider = null, halfLen, roofY;
    if (kind === 'bus') {
      body = new T.Mesh(new T.BoxGeometry(2.5, 2.5, 10.6, 2, 2, 10), paint); body.position.y = 2.05; body.castShadow = true; g.add(body);
      box(2.54, 0.9, 10.2, glass, 0, 2.55, 0); box(2.3, 0.25, 10, mat(0xe8e8ea), 0, 3.42, 0); box(2.52, 0.22, 10.6, mat(0xf0c030), 0, 1.3, 0);
      box(2.2, 1.3, 0.08, glass, 0, 2.4, 5.33); box(2.2, 0.4, 0.08, mat(0xffe08a, { emissive: 0xffb020, emissiveIntensity: 0.4 }), 0, 3.1, 5.34);
      for (const [x, z] of [[-1.1, 3.6], [1.1, 3.6], [-1.1, -3.3], [1.1, -3.3]]) wheel(x, z, 0.52, 0.36, z > 0);
      lamps(0.85, 1.2, 5.32, -5.32, 0.4); size = [2.5, 3.5, 10.6]; halfLen = 5; roofY = 3.5;
    } else if (kind === 'truck') {
      box(2.4, 1.0, 9.2, dark, 0, 0.95, -0.4);
      body = new T.Mesh(new T.BoxGeometry(2.5, 2.9, 5.8, 2, 2, 6), mat(0xe9eaee, { roughness: 0.7 })); body.position.set(0, 2.55, -2.0); body.castShadow = true; g.add(body);
      box(2.4, 2.3, 2.3, paint, 0, 2.05, 3.35); box(2.2, 0.95, 0.08, glass, 0, 2.6, 4.52); box(2.42, 0.2, 0.3, steel, 0, 1.15, 4.55);
      for (const [x, z, f] of [[-1.05, 3.4, true], [1.05, 3.4, true], [-1.05, -2.2, false], [1.05, -2.2, false], [-1.05, -3.5, false], [1.05, -3.5, false]]) wheel(x, z, 0.52, 0.4, f);
      lamps(0.85, 1.05, 4.56, -4.98, 0.35); size = [2.5, 4.0, 9.2]; halfLen = 4.4; roofY = 4;
    } else if (kind === 'moto') {
      body = new T.Mesh(new T.BoxGeometry(0.36, 0.42, 1.0, 1, 1, 3), paint); body.position.set(0, 0.85, 0.15); body.castShadow = true; g.add(body);
      box(0.3, 0.14, 0.7, dark, 0, 0.7, -0.5); box(0.5, 0.05, 0.05, steel, 0, 1.22, 0.62); box(0.07, 0.6, 0.07, steel, 0, 0.95, 0.66); box(0.22, 0.3, 0.3, dark, 0, 0.4, 0.05);
      wheel(0, 0.72, 0.33, 0.14, true); wheel(0, -0.78, 0.33, 0.18, false);
      box(0.2, 0.14, 0.08, head, 0, 1.08, 0.82); box(0.2, 0.08, 0.06, tail, 0, 0.82, -0.95); size = [0.8, 1.5, 2.1]; halfLen = 1; roofY = 1.5;
    } else {
      body = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 1.0, 1, 1, 3), mat(color, { metalness: 0.4 })); body.position.set(0, 0.66, 0); body.castShadow = true; g.add(body);
      box(0.05, 0.5, 0.05, steel, 0, 0.62, 0.42); box(0.05, 0.45, 0.05, steel, 0, 0.6, -0.3); box(0.5, 0.04, 0.04, steel, 0, 1.05, 0.5); box(0.12, 0.05, 0.3, dark, 0, 0.98, -0.34);
      wheel(0, 0.6, 0.34, 0.04, true); wheel(0, -0.6, 0.34, 0.04, false); box(0.08, 0.06, 0.05, head, 0, 0.95, 0.66); box(0.08, 0.05, 0.05, tail, 0, 0.7, -0.64);
      size = [0.6, 1.2, 1.7]; halfLen = 0.8; roofY = 1.2;
    }
    if (RT.twoWheel(kind)) {   // the rider is part of the model and only shows while the bike is occupied or driven by the city
      rider = new T.Group(); const sk = mat(0xd9a679), jk = mat(kind === 'moto' ? 0x1f2430 : 0x2d7dd2);
      box(0.4, 0.6, 0.22, jk, 0, kind === 'moto' ? 1.3 : 1.35, -0.18, rider).rotation.x = 0.35;
      const hd = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), kind === 'moto' ? mat(0x111114) : sk); hd.position.set(0, kind === 'moto' ? 1.72 : 1.78, -0.02); rider.add(hd);
      for (const a of [-0.17, 0.17]) { box(0.1, 0.1, 0.55, jk, a, kind === 'moto' ? 1.3 : 1.3, 0.32, rider).rotation.x = 0.3; box(0.13, 0.55, 0.14, mat(0x22252d), a, 0.82, -0.05, rider).rotation.x = -0.25; }
      g.add(rider);
    }
    return { g, wheels, doors: [], head, tail, body, imported: true, name: kind, size, roofY, roofZ: 0, halfLen, dentR: 0.9 * size[2] / 4.6, rider };
  };
})();
