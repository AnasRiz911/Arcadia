/* Airport, old quarter and shuttle train built from the supplied packs (G.propPack, see props.js). */
(function () {
  const T = THREE, GY = 7.5;
  const list = [], dyn = {};
  let S, boxes, lastCull = 0;
  const flat = (x, z) => G.terrainH(x, z);
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9, metalness: 0.02 }, o || {}));
  const slab = (w, d, h, x, y, z, color, o) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color, o)); m.position.set(x, y + h / 2, z); m.receiveShadow = true; S.add(m); return m; };
  function place(name, x, z, rot, opt) {
    const P = G.propPack.props[name]; if (!P) return null; opt = opt || {};
    const m = G.baked.mesh('prop:' + name, P.parts, null, G.propPack.textures); m.castShadow = !!opt.shadow; m.receiveShadow = true;
    const y = opt.y !== undefined ? opt.y : flat(x, z); m.position.set(x, y, z); m.rotation.y = (rot || 0) * Math.PI / 2; S.add(m);
    const odd = (rot || 0) % 2 !== 0, hw = (odd ? P.size[2] : P.size[0]) / 2, hd = (odd ? P.size[0] : P.size[2]) / 2;
    if (opt.solid !== false) boxes.push({ x, z, w: hw, d: hd, top: y + P.size[1] });
    list.push({ m, x, z, r: opt.cull || 420 }); return m;
  }
  /* ---------- airport ---------- */
  function airport() {
    const y = GY;
    slab(30, 336, 0.14, 384, y, 80, 0x2b2d31);                                   // runway
    slab(46, 150, 0.12, 354, y, 80, 0x7d8085);                                    // apron
    slab(44, 12, 0.13, 362, y, 80, 0x2b2d31);                                     // taxiway to the runway
    const white = mat(0xe8e8e8, { roughness: 0.7 }), dash = new T.BoxGeometry(0.8, 0.04, 11);
    const dm = new T.InstancedMesh(dash, white, 16), o = new T.Object3D();
    for (let i = 0; i < 16; i++) { o.position.set(384, y + 0.15, -70 + i * 21); o.updateMatrix(); dm.setMatrixAt(i, o.matrix); } dm.receiveShadow = true; S.add(dm);
    for (const s of [-14.2, 14.2]) { const l = new T.Mesh(new T.BoxGeometry(0.5, 0.04, 330), white); l.position.set(384 + s, y + 0.15, 80); S.add(l); }
    const bars = new T.InstancedMesh(new T.BoxGeometry(1.2, 0.04, 9), white, 16);
    for (let i = 0; i < 8; i++) for (const [k, zz] of [[0, -78], [8, 238]]) { o.position.set(384 - 11 + i * 3.1, y + 0.15, zz); o.updateMatrix(); bars.setMatrixAt(i + k, o.matrix); } S.add(bars);
    place('ap_terminal1', 352, 50, 0); place('ap_terminal2', 352, 108, 0); place('ap_tower', 338, 12, 0, { shadow: true, cull: 700 });
    place('ap_hangar', 352, 182, 0, { shadow: true }); place('ap_cafe', 336, 34, 0);
    for (let i = 0; i < 5; i++) place('ap_container', 346, -12 - i * 9.2, 1, { cull: 260 });
    place('ap_bus', 369, 58, 0, { solid: false, cull: 260 }); place('ap_bus', 369, 104, 0, { solid: false, cull: 260 });
    place('ap_firetruck', 369, 10, 0, { cull: 260 }); place('ap_baggage', 368, 128, 0, { cull: 260 }); place('ap_baggage', 368, 142, 0, { cull: 260 });
    place('ap_stairs', 337, -52, 1, { cull: 260 });
  }
  /* ---------- old quarter ---------- */
  function quarter() {
    const cx = -610, cz = 225, y = GY;
    slab(148, 104, 0.1, cx, y, cz, 0x3b3e44);
    const colX = [-54, -18, 18, 54], rowZ = [-25, 25];
    const lots = [['hk:Cube.001'], ['hk:Cube.012'], ['hk:Cube.005'], ['hk:Cube.008'], ['town:_gltfNode_102', 'town:_gltfNode_105'], ['hk:Cube.003'], ['town:_gltfNode_103', 'town:_gltfNode_0'], ['hk:Cube.013']];
    lots.forEach((names, i) => {
      const lx = cx + colX[i % 4], lz = cz + rowZ[(i / 4) | 0];
      slab(32, 42, 0.2, lx, y, lz, 0x8c8e92);
      names.forEach((n, k) => { const off = names.length === 1 ? [0, 0] : [0, k === 0 ? -10 : 11], rot = (i * 7 + k * 3) % 4; place(n, lx + off[0], lz + off[1], names.length === 1 ? (i % 2 ? 2 : 0) : rot % 2 ? 2 : 0, { y: y + 0.2, shadow: names.length === 1, cull: 520 }); });
    });
  }

  /* ---------- road signs (textured from the supplied sign atlases, instanced) ---------- */
  const SIGNS = {
    stop: ['signs1', [5, 86, 79, 164], 0.95, 0.95], give: ['signs1', [70, 84, 142, 166], 0.95, 0.95], noentry: ['signs1', [294, 88, 368, 162], 0.95, 0.95], ped: ['signs1', [208, 84, 292, 166], 0.9, 0.9],
    s30: ['signs1', [125, 2, 187, 78], 0.8, 0.8], s50: ['signs1', [250, 2, 312, 78], 0.8, 0.8], s80: ['signs1', [437, 2, 500, 78], 0.8, 0.8],
    oneL: ['signs2', [566, 96, 704, 140], 1.1, 0.36], oneR: ['signs2', [566, 142, 704, 186], 1.1, 0.36], rr: ['signs2', [328, 430, 410, 512], 0.95, 0.95], round: ['signs2', [494, 616, 574, 696], 0.95, 0.95],
    guide: ['signs2', [2, 704, 452, 1022], 4.2, 3.0],
  };
  function signs() {
    const tex = {}, load = k => tex[k] || (tex[k] = (() => { const t = new T.TextureLoader().load(G.propPack.textures[k]); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })());
    const spots = {}, add = (k, x, z, ry, big) => { (spots[k] || (spots[k] = [])).push([x, z, ry, big]); };
    // city: a stop sign for each approach, speed limits and crossings along the blocks
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const x = i * 40, z = 260 + j * 40;
      add('stop', x + 4.8, z - 9.6, Math.PI); add('stop', x - 4.8, z + 9.6, 0); add('stop', x - 9.6, z - 4.8, -Math.PI / 2); add('stop', x + 9.6, z + 4.8, Math.PI / 2);
      if ((i + j) % 2 === 0 && j < 3) { add('s30', x + 4.8, z + 24, 0); add('s30', x - 4.8, z + 16, Math.PI); }
      if ((i * 3 + j) % 4 === 0) add('ped', x + 5.6, z + 12, Math.PI);
    }
    for (const [rx, rz] of (G.RB || [])) { add('round', rx + 17, rz, Math.PI / 2); add('round', rx - 17, rz, -Math.PI / 2); }
    // rail crossings at both ends of the airport line, speed limits at the airport and quarter
    for (const z of [-96, 254]) { add('rr', 405.5, z, 0); add('rr', 414.5, z, Math.PI); add('stop', 405.5, z + 3, 0); }
    add('guide', 322, 62, Math.PI / 2, true); add('s50', 326, 96, Math.PI / 2); add('s80', 300, 120, Math.PI / 2);
    for (const [x, z] of [[-665, 175], [-555, 275], [-665, 275], [-555, 175]]) { add('oneL', x, z, 0); add('noentry', x + 3, z, Math.PI); }
    const pole = new T.CylinderGeometry(0.05, 0.05, 1, 6), poles = [];
    for (const [k, list] of Object.entries(spots)) {
      const [atlas, c, w, h] = SIGNS[k], g = new T.PlaneGeometry(w, h), uv = g.attributes.uv, u0 = c[0] / 1024, u1 = c[2] / 1024, v0 = 1 - c[3] / 1024, v1 = 1 - c[1] / 1024;
      for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) ? u1 : u0, uv.getY(n) ? v1 : v0);
      const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ map: load(atlas), side: T.DoubleSide, roughness: 0.5 }), list.length), o = new T.Object3D();
      list.forEach(([x, z, ry, big], n) => { const y = flat(x, z), ph = big ? 3.6 : 2.5; o.position.set(x + Math.sin(ry) * 0.06, y + ph - h / 2 - 0.05, z + Math.cos(ry) * 0.06); o.rotation.set(0, ry, 0); o.scale.set(1, 1, 1); o.updateMatrix(); m.setMatrixAt(n, o.matrix); poles.push([x, y, z, ph]); });
      m.frustumCulled = false; m.castShadow = false; S.add(m);
    }
    const pm = new T.InstancedMesh(pole, mat(0x8a8d92, { metalness: 0.6, roughness: 0.4 }), poles.length), o2 = new T.Object3D();
    poles.forEach(([x, y, z, ph], n) => { o2.position.set(x, y + ph / 2, z); o2.scale.set(1, ph, 1); o2.updateMatrix(); pm.setMatrixAt(n, o2.matrix); }); pm.frustumCulled = false; S.add(pm);
  }
  /* ---------- shuttle train ---------- */
  const train = { g: null, box: null, t: 0, z0: -62, z1: 215, x: 410 };
  function rails() {
    const x = train.x, z0 = -100, z1 = 258, len = z1 - z0, cz = (z0 + z1) / 2, y = GY;
    G.pave([[x, z0], [x, z1]], 7);   // keeps plants, rocks and buildings off the track bed
    slab(4.4, len, 0.2, x, y, cz, 0x6e6a64);
    for (const s of [-0.72, 0.72]) { const r = new T.Mesh(new T.BoxGeometry(0.14, 0.22, len), mat(0x8e9096, { metalness: 0.7, roughness: 0.35 })); r.position.set(x + s, y + 0.3, cz); S.add(r); }
    const n = Math.floor(len / 1.4), sl = new T.InstancedMesh(new T.BoxGeometry(2.6, 0.14, 0.4), mat(0x4a3a2c), n), o = new T.Object3D();
    for (let i = 0; i < n; i++) { o.position.set(x, y + 0.27, z0 + i * 1.4); o.updateMatrix(); sl.setMatrixAt(i, o.matrix); } sl.receiveShadow = true; S.add(sl);
  }
  function makeTrain() {
    const g = new T.Group(), P = G.propPack.props, order = ['tr_loco', 'tr_w2', 'tr_w1', 'tr_w3', 'tr_w4', 'tr_w5']; let z = 0, total = 0;
    for (const n of order) total += P[n].size[2] + 0.9;
    z = -total / 2;
    for (const n of order.slice().reverse()) { const L = P[n].size[2], m = G.baked.mesh('prop:' + n, P[n].parts, null, G.propPack.textures); m.castShadow = true; m.position.set(0, 0.5, z + L / 2); g.add(m); z += L + 0.9; }
    g.position.set(train.x, GY, train.z0); S.add(g); train.g = g; train.len = total;
    train.box = { x: train.x, z: train.z0, w: 1.4, d: total / 2, top: GY + 4 }; boxes.push(train.box);
  }
  function animateTrain(dt) {
    if (!train.g) return; train.t += dt; const run = 20, stop = 6, cyc = 2 * (run + stop), t = train.t % cyc;
    let f; if (t < run) f = t / run; else if (t < run + stop) f = 1; else if (t < 2 * run + stop) f = 1 - (t - run - stop) / run; else f = 0;
    const e = 0.5 - 0.5 * Math.cos(Math.PI * f), z = train.z0 + (train.z1 - train.z0) * e;
    train.g.position.z = z; train.box.z = z;
  }
  G.districts = {
    build(scene, boxList) {
      S = scene; boxes = boxList; if (!G.propPack || !G.propPack.props) return false;
      try { airport(); quarter(); rails(); makeTrain(); signs(); } catch (e) { console.error('districts failed', e); return false; }
      this.built = true; return true;
    },
    update(dt, cam) {
      if (!this.built) return; animateTrain(dt);
      lastCull += dt; if (lastCull < 0.5) return; lastCull = 0;
      for (const o of list) { const dx = o.x - cam.position.x, dz = o.z - cam.position.z; o.m.visible = dx * dx + dz * dz < o.r * o.r; }
    },
  };
})();
