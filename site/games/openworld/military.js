'use strict';
/* Arcadia Wilds: the barricaded military base west of the city. Perimeter, one controlled gate, checkpoint barriers,
   guard towers, barracks, command building, warehouses and trucks patrolling inside the fence. */
(function () {
  const R = { x0: -423, x1: -247, z0: 24, z1: 216 }, ZG = [51, 151], CLEAR = 5, OLIVE = 0x4d5a3a, CONCRETE = 0x9a9a92;
  let gates = [], built = false, told = 0;
  const trucks = [];
  const cleared = () => !!G.player && G.player.lvl >= CLEAR;
  function build(S) {
    const H = G.hub, gy = (x, z) => G.terrainH(x, z); H.use(S);
    const free = (x, z, w, d) => !G.city.boxes.some(b => Math.abs(x - b.x) < b.w + w / 2 + 1 && Math.abs(z - b.z) < b.d + d / 2 + 1);
    const put = (x, z, w, h, d, c) => {   // a solid block, skipped if something already stands there
      if (!free(x, z, w, d)) return false;
      const y = gy(x, z); S.add(H.box(null, w, h, d, c, x, y + h / 2, z)); H.solid(x, z, w / 2, d / 2, y + h); return true;
    };
    H.fence(R, ZG.map(z => [R.x1, z, 8]), { h: 3.4, color: 0x5d6650 });
    for (const z of ZG) {
      gates.push(H.gate({ x: R.x1, z, axis: 'z', half: 8, label: 'MILITARY\nRESTRICTED', bg: '#5a1a12', side: 0, rule: c => c.d < 17 && c.wanted === 0 && cleared() }));
      for (const [dx, dz] of [[8, -6], [14, 6]]) if (put(R.x1 + dx, z + dz, 1.2, 1.1, 5, CONCRETE)) G.city.boxes[G.city.boxes.length - 1].barrier = true;   // chicane in front of each gate
    }
    for (const x of [R.x0 + 4, R.x1 - 4]) for (const z of [R.z0 + 4, R.z1 - 4]) {                   // guard towers
      if (put(x, z, 2, 8, 2, 0x6b6f66)) { const y = gy(x, z); S.add(H.box(null, 4.2, 2, 4.2, OLIVE, x, y + 9, z)); S.add(H.box(null, 5, 0.3, 5, 0x2f3626, x, y + 10.2, z)); }
    }
    for (const x of [-405, -385, -365]) put(x, 45, 12, 4, 22, OLIVE);                               // barracks
    put(-285, 45, 24, 7, 16, CONCRETE);                                                             // command
    for (const x of [-400, -370]) put(x, 194, 22, 6, 18, 0x66705a);                                 // warehouses
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(); g.add(H.box(null, 2.4, 1.4, 5.4, OLIVE, 0, 1.4, -0.4), H.box(null, 2.4, 2, 1.8, OLIVE, 0, 1.7, 3));
      for (const [x, z] of [[-1.2, 2.8], [1.2, 2.8], [-1.2, -2.4], [1.2, -2.4]]) g.add(H.box(null, 0.5, 1, 1, 0x151515, x, 0.5, z));
      S.add(g); trucks.push({ g, t: i * 2 });
    }
  }
  function patrol(dt) {   // round an inner loop, 9 m inside the fence
    const pts = [[R.x0 + 12, R.z0 + 45], [R.x1 - 12, R.z0 + 45], [R.x1 - 12, R.z1 - 40], [R.x0 + 12, R.z1 - 40]];
    for (const t of trucks) {
      const i = Math.floor(t.t) % 4, a = pts[i], b = pts[(i + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      t.t = (t.t + 5 * dt / len) % 4;
      const f = t.t % 1, j = Math.floor(t.t), p = pts[j], q = pts[(j + 1) % 4], x = p[0] + (q[0] - p[0]) * f, z = p[1] + (q[1] - p[1]) * f;
      t.g.position.set(x, G.terrainH(x, z), z); t.g.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]);
    }
  }
  G.military = {
    R, cleared, gates, trucks,
    update(dt, S) {
      if (!built) { built = true; try { build(S); } catch (e) { console.error('military base failed', e); } }
      const P = G.player && G.player.pos; if (!P || !gates.length) return;
      const wanted = G.city.wanted(); told -= dt;
      let near = 999;
      for (const g of gates) { const d = Math.hypot(P.x - g.x, P.z - g.z); near = Math.min(near, d); g.update(dt, { d, wanted }); }
      if (near < 20 && told <= 0 && !cleared()) { told = 12; G.city.msg('Military base: level ' + CLEAR + ' clearance required', 2.5); }
      patrol(dt);
    },
  };
})();
