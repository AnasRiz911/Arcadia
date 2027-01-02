'use strict';
/* Arcadia Wilds: roadworks. Each site closes one city lane with a barrier and cones; traffic steers round it. */
(function () {
  // [x, z, runs along z]: the lane centre 2 m from the street's middle, clear of junctions
  const SITES = [[38, 282, true], [-78, 222, true], [18, 338, false]];
  let built = false;
  G.works = {
    pts: SITES.map(([x, z]) => ({ x, z })),
    update(S) {
      if (built || !G.city.boxes) return; built = true;
      const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); S.add(m); };
      for (const [x, z, alongZ] of SITES) {
        const y = G.terrainH(x, z), w = alongZ ? 2.4 : 0.35, d = alongZ ? 0.35 : 2.4;
        for (const [h, c] of [[0.35, 0xff7a1a], [0.7, 0xf2f2f2], [1.05, 0xff7a1a]]) box(w, 0.25, d, c, x, y + h, z);
        for (const k of [-3, -1.6, 1.6, 3]) { const cx = x + (alongZ ? 0 : k), cz = z + (alongZ ? k : 0); box(0.35, 0.1, 0.35, 0x222222, cx, y + 0.08, cz); box(0.2, 0.6, 0.2, 0xff7a1a, cx, y + 0.4, cz); }
        G.city.boxes.push({ x, z, w: w / 2, d: d / 2, top: y + 1.2, base: y - 2 });
      }
    },
  };
})();
