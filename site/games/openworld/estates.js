'use strict';
/* Arcadia Wilds: architectural variety. Part of BuildingManager.
   Each building is placed only on a validated plot: dry, level, clear of roads, railway and other buildings. */
(function () {
  let T, S, glass, built = false;
  const placed = [], mats = {};
  const mat = c => mats[c] || (mats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const box = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), typeof m === 'number' ? mat(m) : m); o.position.set(x, y, z); o.receiveShadow = true; S.add(o); return o; };
  const solid = (x, z, w, d, top) => G.city.boxes.push({ x, z, w: w / 2, d: d / 2, top });

  function railD(x, z) {
    const p = G.RAILWAY.path; let best = 1e9;
    for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
    return best;
  }
  /* is a w x d footprint centred on (x, z) a valid plot? */
  function valid(x, z, w, d) {
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const px = x + (i / 4 - 0.5) * (w + 4), pz = z + (j / 4 - 0.5) * (d + 4), h = G.naturalH(px, pz);
      if (h < 1 || G.roadD(px, pz) < 2 || railD(px, pz) < 6) return false;
      const t = G.terrainH(px, pz); lo = Math.min(lo, t); hi = Math.max(hi, t);
    }
    return hi - lo < 0.8 && !G.city.boxes.some(b => Math.abs(x - b.x) < b.w + w / 2 + 3 && Math.abs(z - b.z) < b.d + d / 2 + 3);
  }
  function plot(px, pz, w, d) {
    for (let r = 0; r <= 160; r += 6) for (let i = 0, n = Math.max(1, Math.round(r)); i < n; i += 3) {
      const a = i / n * Math.PI * 2, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (valid(x, z, w, d)) return [x, z];
    }
    return null;
  }
  function sign(text, x, y, z, w) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#1b2433'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#ffe9a0'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 490);
    const m = new T.Mesh(new T.PlaneGeometry(w, w * 0.19), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); m.position.set(x, y, z); S.add(m);
  }
  /* walls, roof, door on the +z face, lit windows and a name board */
  function house(x, y, z, o) {
    const { w, h, d } = o;
    box(w, h + 1, d, o.wall, x, y + h / 2 - 0.5, z); solid(x, z, w, d, y + h);   // 1 m footing hides any slope
    if (o.pitched) { const r = new T.Mesh(new T.CylinderGeometry(0, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), mat(o.roof)); r.scale.set(w + 1, o.pitched, d + 1); r.position.set(x, y + h + o.pitched / 2, z); S.add(r); }
    else box(w + 0.5, 0.5, d + 0.5, o.roof, x, y + h + 0.25, z);
    box(2, 2.8, 0.15, 0x3a2a1e, x, y + 1.4, z + d / 2 + 0.08);
    const cols = Math.max(2, Math.floor(w / 4)), floors = Math.max(1, Math.floor(h / 3.4));
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const wx = x - w / 2 + (c + 0.5) * w / cols; if (!f && Math.abs(wx - x) < 2.2) continue;
      box(1.5, 1.4, 0.1, glass, wx, y + 1.9 + f * 3.4, z + d / 2 + 0.07); box(1.5, 1.4, 0.1, glass, wx, y + 1.9 + f * 3.4, z - d / 2 - 0.07);
    }
    box(0.3, 0.3, 0.3, glass, x + 1.4, y + 3, z + d / 2 + 0.3);   // porch light
  }
  function parking(x, y, z, o) {   // open multi-storey: columns are solid, the ground floor can be driven into
    const { w, d } = o;
    for (const ox of [-w / 2, 0, w / 2]) for (const oz of [-d / 2, d / 2]) { box(0.6, 10, 0.6, 0x9a9ea4, x + ox, y + 5, z + oz); solid(x + ox, z + oz, 0.6, 0.6, y + 10); }
    for (let f = 1; f <= 3; f++) { box(w + 1, 0.35, d + 1, 0x7d8188, x, y + f * 3.3, z); box(w + 1, 0.8, 0.2, 0xd8d8d2, x, y + f * 3.3 + 0.5, z + d / 2 + 0.5); box(w + 1, 0.8, 0.2, 0xd8d8d2, x, y + f * 3.3 + 0.5, z - d / 2 - 0.5); }
    for (let i = -w / 2 + 3; i < w / 2; i += 3) box(0.12, 0.03, 5, 0xffffff, x + i, y + 0.08, z);
    box(0.4, 0.4, 0.4, glass, x, y + 3, z);
  }

  function list() {
    const [farm, desert] = G.VILLAGES;
    return [
      { name: 'FARMHOUSE', at: [farm[0] + 30, farm[1] - 70], w: 14, h: 5, d: 10, wall: 0xd8c7a3, roof: 0x8a3b2a, pitched: 3.5, barn: true },
      { name: 'COUNTRY HOUSE', at: [farm[0] + 150, farm[1] - 90], w: 16, h: 7, d: 11, wall: 0xc9a889, roof: 0x4a4f58, pitched: 3 },
      { name: 'HILLTOP MANSION', at: [-330, 420], w: 28, h: 10, d: 16, wall: 0xf1ece0, roof: 0x2f3b4a, pitched: 4, wings: true },
      { name: 'GRAND HOTEL', at: [230, 300], w: 26, h: 24, d: 16, wall: 0xe4d2b0, roof: 0x6b3d2e },
      { name: 'RESTAURANT', at: [-230, 300], w: 16, h: 4.5, d: 12, wall: 0xb5523c, roof: 0x33261c, terrace: true },
      { name: 'SHOPPING CENTRE', at: [260, 420], w: 46, h: 9, d: 24, wall: 0xcfd6de, roof: 0x3b424c },
      { name: 'APARTMENTS', at: [-260, 200], w: 24, h: 11, d: 12, wall: 0xc9785a, roof: 0x4a3a32 },
      { name: 'AUTO GARAGE', at: [desert[0] - 90, desert[1] + 40], w: 14, h: 5, d: 10, wall: 0x8c9299, roof: 0x3a3f47, shutter: true },
      { name: 'CAR PARK', at: [250, 200], w: 24, h: 10, d: 16, park: true },
      { name: 'LAKE VIEW CAFE', at: [-700, -1060], w: 14, h: 4.5, d: 10, wall: 0xe8f0f2, roof: 0x2f6db5, terrace: true },
    ];
  }
  G.estates = {
    build(scene) {
      T = THREE; S = scene; glass = new T.MeshStandardMaterial({ color: 0x35465c, roughness: 0.25, metalness: 0.3, emissive: 0xffd27a, emissiveIntensity: 0 });
      for (const o of list()) {
        const pw = o.w + (o.barn ? 14 : o.wings ? 14 : 0), pd = o.d + (o.terrace ? 8 : 2), p = plot(o.at[0], o.at[1], pw, pd);
        if (!p) { console.warn('no valid plot for ' + o.name); continue; }
        const [x, z] = p, y = G.terrainH(x, z), hx = o.barn ? x - 7 : x;
        if (o.park) parking(x, y, z, o); else house(hx, y, z, o);
        if (o.barn) { box(10, 6, 9, 0x9a3b2e, x + 8, y + 3, z); box(10.6, 0.5, 9.6, 0x4a4f58, x + 8, y + 6.2, z); box(4, 4, 0.15, 0xe8e0d0, x + 8, y + 2, z + 4.6); solid(x + 8, z, 10, 9, y + 6); }
        if (o.wings) for (const s of [-1, 1]) { house(x + s * (o.w / 2 + 3.5), y, z - 2, { w: 7, h: 6.8, d: 12, wall: o.wall, roof: o.roof }); box(0.7, 6, 0.7, 0xffffff, x + s * 2.2, y + 3, z + o.d / 2 + 1); }
        if (o.terrace) for (const s of [-5, 0, 5]) { box(1.4, 0.1, 1.4, 0xf4f4f4, x + s, y + 0.8, z + o.d / 2 + 3); box(0.15, 2.4, 0.15, 0x777777, x + s, y + 1.2, z + o.d / 2 + 3); box(2.6, 0.2, 2.6, 0xd9452c, x + s, y + 2.5, z + o.d / 2 + 3); }
        if (o.shutter) { box(6, 3.6, 0.2, 0x4d535c, x - 3.5, y + 1.8, z + o.d / 2 + 0.2); for (let i = 1; i < 7; i++) box(6, 0.08, 0.05, 0x2d3138, x - 3.5, y + i * 0.5, z + o.d / 2 + 0.33); }
        sign(o.name, hx, y + (o.park ? 4.2 : Math.min(o.h - 0.8, 3.9)), z + o.d / 2 + 0.7, Math.min(10, o.w * 0.7));
        G.pave([[x - pw / 2, z], [x + pw / 2, z]], pd + 2);
        placed.push({ name: o.name, x: Math.round(x), z: Math.round(z) });
      }
      G.manager.streaming.dispose();   // replant around the new plots
      built = true; return true;
    },
    update() { if (built) glass.emissiveIntensity = (G.night || 0) * 1.4; },
    getState: () => ({ built, placed, glow: glass ? +glass.emissiveIntensity.toFixed(2) : 0 }),
  };
})();
