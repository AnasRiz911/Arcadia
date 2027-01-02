'use strict';
/* Arcadia Wilds: airport operations. Part of TransportManager.
   Shared site helpers (G.hub: fences, controlled gates), then the airport:
   a fenced perimeter with two controlled gates and security posts, four aircraft stands, moving service vehicles,
   and state-based aircraft AI: stand -> taxi -> line up -> take off -> circuit -> final -> land -> taxi -> stand.
   Only one aircraft uses the runway and taxiways at a time; the others wait on their stand or hold in the circuit. */
(function () {
  const T = THREE, TAU = Math.PI * 2;
  let S, built = false, clock = 0;
  const m0 = {}, mat = (c, o) => { const k = c + JSON.stringify(o || ''); return m0[k] || (m0[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0.05 }, o || {}))); };
  const gy = (x, z) => G.terrainH(x, z);
  const say = (t, s) => G.city && G.city.msg && G.city.msg(t, s || 2.2);
  const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  /* ------------------------------------------------------------------ shared site helpers */
  const hub = G.hub = {
    mat,
    use(scene) { S = scene; },
    box(parent, w, h, d, c, x, y, z, ry) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); o.position.set(x, y, z); o.rotation.y = ry || 0; o.castShadow = h > 3; o.receiveShadow = true; (parent || S).add(o); return o; },
    solid(x, z, w, d, top, base) { const b = { x, z, w, d, top, base: base === undefined ? top - 40 : base }; G.city.boxes.push(b); return b; },
    /* rectangle fence with solid colliders. gaps: [[x, z, half]] openings on a side */
    fence(R, gaps, o) {
      o = o || {}; const h = o.h || 2.6, panel = mat(o.color || 0x8f98a3, { transparent: true, opacity: 0.5, roughness: 0.6, metalness: 0.4 }), post = mat(0x50555c), posts = [];
      const side = (ax, fixed, a0, a1) => {                      // ax 'x': runs along x at z = fixed
        const holes = gaps.filter(g => ax === 'x' ? Math.abs(g[1] - fixed) < 3 && g[0] > a0 && g[0] < a1 : Math.abs(g[0] - fixed) < 3 && g[1] > a0 && g[1] < a1).map(g => ax === 'x' ? [g[0] - g[2], g[0] + g[2]] : [g[1] - g[2], g[1] + g[2]]).sort((a, b) => a[0] - b[0]);
        const segs = []; let c = a0; for (const [h0, h1] of holes) { if (h0 > c) segs.push([c, h0]); c = h1; } if (c < a1) segs.push([c, a1]);
        for (const [s0, s1] of segs) {
          const len = s1 - s0, mid = (s0 + s1) / 2, x = ax === 'x' ? mid : fixed, z = ax === 'x' ? fixed : mid, y = gy(x, z);
          const p = hub.box(null, ax === 'x' ? len : 0.06, h, ax === 'x' ? 0.06 : len, panel, x, y + h / 2, z); p.castShadow = false;
          hub.box(null, ax === 'x' ? len : 0.12, 0.1, ax === 'x' ? 0.12 : len, post, x, y + h, z);
          hub.solid(x, z, ax === 'x' ? len / 2 : 0.15, ax === 'x' ? 0.15 : len / 2, y + h);
          for (let t = s0; t <= s1 + 0.01; t += 5) posts.push(ax === 'x' ? [t, y, fixed] : [fixed, y, t]);
        }
      };
      side('x', R.z0, R.x0, R.x1); side('x', R.z1, R.x0, R.x1); side('z', R.x0, R.z0, R.z1); side('z', R.x1, R.z0, R.z1);
      const im = new T.InstancedMesh(new T.BoxGeometry(0.2, h + 0.3, 0.2), post, posts.length), d = new T.Object3D();
      posts.forEach(([x, y, z], i) => { d.position.set(x, y + h / 2, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); S.add(im);
    },
    sign(text, x, y, z, ry, w, bg) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = bg || '#0d4a63'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116); g.fillStyle = '#fff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lines = String(text).split('\n'); lines.forEach((l, i) => g.fillText(l, 256, 64 + (i - (lines.length - 1) / 2) * 52, 480));
      const m = new T.Mesh(new T.PlaneGeometry(w || 5, (w || 5) / 4), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry || 0; S.add(m); return m;
    },
    /* Controlled gate. axis 'z': the arm spans z at fixed x and traffic crosses along x; 'x' is the other way round.
       rule(ctx) -> true to open; ctx = { d: distance of the player to the gate, wanted }. */
    gate(o) {
      const ax = o.axis, h = o.half, y = gy(o.x, o.z), up = { x: 0, z: 0 };
      const g = new T.Group(); g.position.set(o.x, y, o.z); S.add(g);
      const along = (u, v) => ax === 'z' ? [v, u] : [u, v];                   // (across, lateral) -> local x, z
      const P = (lat, ac) => { const [px, pz] = ax === 'z' ? [ac, lat] : [lat, ac]; return [px, pz]; };
      for (const s of [-1, 1]) { const [px, pz] = P(s * (h + 0.6), 0); hub.box(g, 0.5, 1.6, 0.5, 0x4a4f57, px, 0.8, pz); }
      const pivot = new T.Group(); const [qx, qz] = P(-h, 0); pivot.position.set(qx, 1.3, qz); g.add(pivot);
      const arm = hub.box(pivot, ax === 'z' ? 0.16 : 2 * h, 0.16, ax === 'z' ? 2 * h : 0.16, 0xd8dde3, ax === 'z' ? 0 : h, 0, ax === 'z' ? h : 0);
      for (let i = 0; i < 6; i++) { const f = (i + 0.5) / 6 * 2 * h; hub.box(pivot, ax === 'z' ? 0.18 : 0.9, 0.18, ax === 'z' ? 0.9 : 0.18, i % 2 ? 0xd8dde3 : 0xd23b3b, ax === 'z' ? 0 : f, 0, ax === 'z' ? f : 0); }
      const lamp = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: 0xff2222 })), [lx, lz] = P(h + 0.6, 0); lamp.position.set(lx, 1.85, lz); g.add(lamp);
      // guard booth beside the road, with a window
      const [bx, bz] = P(-(h + (o.booth || 3.4)), o.side || 0); hub.box(g, 3, 2.6, 3, 0xcdd3da, bx, 1.3, bz); hub.box(g, 3.3, 0.2, 3.3, 0x39424d, bx, 2.7, bz);
      const win = hub.box(g, ax === 'z' ? 0.05 : 1.8, 0.9, ax === 'z' ? 1.8 : 0.05, 0x9fd4ff, bx + (ax === 'z' ? 1.52 : 0), 1.7, bz + (ax === 'z' ? 0 : 1.52)); win.material = new T.MeshBasicMaterial({ color: 0xa8d8ff });
      hub.solid(o.x + bx, o.z + bz, 1.5, 1.5, y + 2.8);
      hub.sign(o.label, o.x + P(0, 0)[0], y + 4.3, o.z + P(0, 0)[1], ax === 'z' ? Math.PI / 2 : 0, 6.5, o.bg);
      const stop = hub.solid(o.x, o.z, ax === 'z' ? 0.25 : h, ax === 'z' ? h : 0.25, y + 1.5, y); stop.barrier = true;   // a gate arm spans its road on purpose
      const gt = { x: o.x, z: o.z, open: 0, want: 0, rule: o.rule, name: o.label, stop, top: y + 1.5, warned: 0,
        update(dt, ctx) {
          const w = gt.rule(ctx) ? 1 : 0; gt.want = w;
          gt.open += Math.sign(w - gt.open) * Math.min(Math.abs(w - gt.open), dt * 0.8);
          pivot.rotation[ax === 'z' ? 'x' : 'z'] = (ax === 'z' ? -1 : 1) * gt.open * 1.45;
          stop.top = gt.open > 0.45 ? -999 : gt.top; lamp.material.color.setHex(gt.open > 0.45 ? 0x22ff55 : w ? 0xffaa22 : 0xff2222);
        } };
      return gt;
    },
  };

  /* ------------------------------------------------------------------ airport layout */
  const R = { x0: 295, x1: 425, z0: -110, z1: 270 };
  const RWY = { x: 384, z0: -82, z1: 246 }, LANE = 376, HOLD = 80, GROUND = 7.5;
  const STANDS = [[365, 22], [365, 140], [365, 160]].map(([x, z]) => ({ x, z, ac: null }));
  const gates = [], aircraft = [], movers = [];
  let rwy = null, lights, sock;

  function runwayLights() {
    const n = Math.floor((RWY.z1 - RWY.z0) / 24) + 1, im = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.25, 0.5), new T.MeshBasicMaterial({ color: 0xfff2b0 }), n * 2), d = new T.Object3D();
    for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { d.position.set(RWY.x + (s ? 15.6 : -15.6), GROUND + 0.2, RWY.z0 + i * 24); d.updateMatrix(); im.setMatrixAt(i * 2 + s, d.matrix); }
    S.add(im); lights = im;
    // windsock on a pole at the tower end
    const p = hub.box(null, 0.2, 9, 0.2, 0xdddddd, 400, GROUND + 4.5, 30); sock = new T.Mesh(new T.ConeGeometry(0.7, 3.5, 10, 1, true).rotateZ(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff7a1a, side: T.DoubleSide })); sock.position.set(401.8, GROUND + 8.6, 30); S.add(sock);
  }

  function perimeter() {
    // openings sit on the two public roads: main gate on the city road, service gate on the road that runs to the ring highway
    const ROADS = [[[160, 180], [260, 120], [330, 80]], [[330, 80], [240, -90], [60, -120]]];
    const crossZ = r => { for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]]; if ((a[0] - R.x0) * (b[0] - R.x0) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (R.x0 - a[0]) / (b[0] - a[0]); } return null; };
    const zMain = crossZ(ROADS[0]), zServ = crossZ(ROADS[1]);
    hub.fence(R, [[R.x0, zMain, 7], [R.x0, zServ, 11]], { color: 0x9aa3ad });
    const open = ctx => ctx.wanted === 0 || ctx.d > 30;          // locked while the player is wanted
    gates.push(hub.gate({ x: R.x0, z: zMain, axis: 'z', half: 6, label: 'AIRPORT\nMAIN GATE', rule: c => c.d < 17 && c.wanted === 0, side: 0 }));
    gates.push(hub.gate({ x: R.x0, z: zServ, axis: 'z', half: 10.5, booth: 5.4, label: 'AIRPORT\nSERVICE GATE', rule: c => c.d < 17 && c.wanted === 0, side: 0, bg: '#5a3a0d' }));
    // security posts: a watch hut at each gate with an officer, and two more on the airside fence
    for (const gt of gates) { const o = G.city.person('cop', gt.x + 2.5, gt.stop.d + gt.z + 1.5); if (o) { o.post = true; gt.guard = o; } }
    for (const [x, z] of [[R.x1 - 3, R.z0 + 3], [R.x1 - 3, R.z1 - 3]]) { const y = gy(x, z); hub.box(null, 3, 2.4, 3, 0xcdd3da, x, y + 1.2, z); hub.box(null, 3.4, 0.2, 3.4, 0x39424d, x, y + 2.5, z); hub.solid(x, z, 1.5, 1.5, y + 2.6); const w = hub.box(null, 2, 0.8, 0.05, 0xa8d8ff, x - 1.52, y + 1.6, z); w.material = new T.MeshBasicMaterial({ color: 0xa8d8ff }); w.rotation.y = Math.PI / 2; }
    // airside: the fence is the edge of the public area
    hub.sign('AIRSIDE\nAUTHORISED ONLY', R.x0 - 1.2, gy(R.x0, 40) + 3.2, 40, Math.PI / 2, 5, '#7a1212');
  }

  /* ------------------------------------------------------------------ aircraft */
  const COLORS = [0xf2f2f2, 0x3f78c4, 0xd9352c, 0xf2b134];
  function makeAircraft(i, st) {
    const c = G.makeCraft('plane', COLORS[i % COLORS.length], G.city.env()), g = c.g;
    const ac = { i, g, c, stand: st, state: 'park', t: 6 + i * 11, x: st.x, z: st.z, y: gy(st.x, st.z), yaw: 0, v: 0, vy: 0, pitch: 0, bank: 0, path: null, pi: 0, wp: null, laps: 0, r: 9, alt: 0 };
    st.ac = ac; g.position.set(ac.x, ac.y, ac.z); S.add(g); aircraft.push(ac); return ac;
  }
  /* something in the way on the ground: the player, a vehicle, a person, or another aircraft */
  function blockedAhead(ac, dist) {
    const fx = Math.sin(ac.yaw), fz = Math.cos(ac.yaw), hit = (x, z, r) => { const dx = x - ac.x, dz = z - ac.z, a = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); return a > 0 && a < dist + r && s < ac.r + r - 2; };
    const P = G.player; if (P && hit(P.pos.x, P.pos.z, 2.5)) return true;
    for (const v of G.city.cars) if (v.g.visible !== false && Math.hypot(v.pos.x - ac.x, v.pos.z - ac.z) < dist + 16 && hit(v.pos.x, v.pos.z, 3)) return true;
    for (const o of aircraft) if (o !== ac && hit(o.x, o.z, o.r)) return true;
    return false;
  }
  function pathTo(ac, pts, vmax, end) {    // follow a polyline on the ground; returns true at the end
    let tgt = pts[ac.pi]; if (!tgt) return true;
    let d = Math.hypot(tgt[0] - ac.x, tgt[1] - ac.z);
    while (d < (ac.pi === pts.length - 1 ? 3.5 : 8) && ac.pi < pts.length - 1) { ac.pi++; tgt = pts[ac.pi]; d = Math.hypot(tgt[0] - ac.x, tgt[1] - ac.z); }
    if (ac.pi === pts.length - 1 && d < 3.5) return true;
    const want = Math.atan2(tgt[0] - ac.x, tgt[1] - ac.z), dyaw = turn(ac.yaw, want);
    const last = ac.pi === pts.length - 1, slow = last ? Math.min(vmax, 1 + d * 0.45) : Math.abs(dyaw) > 0.6 ? 2.5 : vmax;
    return { want, dyaw, slow };
  }
  function drive(ac, dt, pts, vmax) {
    const r = pathTo(ac, pts, vmax); if (r === true) { ac.v = 0; return true; }
    const hold = ac.v > 0.1 && blockedAhead(ac, 6 + ac.v * 1.5);
    ac.v += Math.sign((hold ? 0 : r.slow) - ac.v) * Math.min(Math.abs((hold ? 0 : r.slow) - ac.v), (hold ? 6 : 2.2) * dt);
    if (hold && ac.v < 0.05) ac.v = 0; if (!hold && ac.v === 0 && blockedAhead(ac, 6)) return false;
    ac.yaw += Math.max(-1, Math.min(1, r.dyaw * 2)) * Math.min(1.2, 0.3 + ac.v * 0.3) * dt * (ac.v > 0.2 ? 1 : 0);
    ac.x += Math.sin(ac.yaw) * ac.v * dt; ac.z += Math.cos(ac.yaw) * ac.v * dt; ac.y = gy(ac.x, ac.z); ac.pitch = 0; ac.bank = 0; return false;
  }
  const toStandPath = ac => { const s = ac.stand, z0 = ac.z; return [[LANE, HOLD], [LANE, s.z], [s.x + 4, s.z], [s.x, s.z]]; };
  const takeoffPath = ac => [[LANE, ac.z], [LANE, HOLD], [380, HOLD], [RWY.x, HOLD + 12]];
  /* circuit: east of the runway, clockwise; each aircraft flies at its own height so paths never share a level */
  const CIRC = (() => {
    const pts = [[384, 330], [470, 420], [560, 330], [600, 100], [590, -200], [540, -430], [470, -540], [384, -520]];
    const ring = (x, z) => { let m = G.terrainH(x, z); for (let a = 0; a < 8; a++) m = Math.max(m, G.terrainH(x + Math.cos(a * 0.785) * 120, z + Math.sin(a * 0.785) * 120)); return m; };
    const hs = pts.map(([x, z], k) => { const [px, pz] = pts[(k + pts.length - 1) % pts.length], [nx, nz] = pts[(k + 1) % pts.length]; return Math.max(ring(x, z), ring((x + px) / 2, (z + pz) / 2), ring((x + nx) / 2, (z + nz) / 2)) + 50; });
    for (let pass = 0; pass < 3; pass++) for (let k = 0; k < hs.length; k++) hs[k] = Math.max(hs[k], hs[(k + 1) % hs.length] - 40, hs[(k + hs.length - 1) % hs.length] - 40, 70);
    return pts.map(([x, z], k) => [x, z, hs[k]]);
  })();
  const circuit = i => CIRC.map(([x, z, y]) => [x, z, y + i * 22]);
  /* final approach: a 5 degree glide to the numbers, lifted wherever the hills under it would come too close, and never climbing */
  const FINAL = []; (() => {
    let prev = 1e9; for (let z = -470; z <= -62; z += 34) { const hill = Math.max(...[-30, 0, 30].map(dx => G.terrainH(384 + dx, z))); let y = Math.max(GROUND + 1.6 + (-62 - z) * 0.085, hill + 16); if (z > -120) y = GROUND + 1.6 + (-62 - z) * 0.085; y = Math.min(y, prev); prev = y; FINAL.push([384, z, y]); }
    FINAL.push([384, -62, GROUND + 1.4]);
  })();

  function flyTo(ac, dt, pts, spd) {    // returns true when the last point is reached
    const t = pts[ac.pi]; let dx = t[0] - ac.x, dz = t[1] - ac.z, d = Math.hypot(dx, dz);
    if (d < (ac.pi === pts.length - 1 ? 25 : 90)) { if (ac.pi === pts.length - 1) return true; ac.pi++; }
    const want = Math.atan2(dx, dz), dy = turn(ac.yaw, want), rate = Math.max(-0.8, Math.min(0.8, dy * 1.6));
    ac.v += Math.sign(spd - ac.v) * Math.min(Math.abs(spd - ac.v), 4 * dt); ac.yaw += rate * dt; ac.bank += (-rate * 1.6 - ac.bank) * Math.min(1, dt * 2);
    const ty = t[2] + (ac.alt || 0), vy = Math.max(-7, Math.min(12, (ty - ac.y) * 0.5)); ac.vy += (vy - ac.vy) * Math.min(1, dt * 1.5);
    ac.x += Math.sin(ac.yaw) * ac.v * dt; ac.z += Math.cos(ac.yaw) * ac.v * dt; ac.y += ac.vy * dt; ac.pitch += (Math.atan2(ac.vy, ac.v) - ac.pitch) * Math.min(1, dt * 2);
    const gnd = gy(ac.x, ac.z); if (ac.y < gnd + 4 && ac.state !== 'final') ac.y = gnd + 4;
    return false;
  }
  const go = (ac, s, t) => { ac.state = s; ac.pi = 0; if (t !== undefined) ac.t = t; };

  function think(ac, dt) {
    switch (ac.state) {
      case 'park': ac.v = 0; ac.t -= dt; ac.y = gy(ac.x, ac.z); if (ac.t <= 0 && !rwy) { rwy = ac; go(ac, 'taxiOut'); ac.path = takeoffPath(ac); } break;
      case 'taxiOut': if (drive(ac, dt, ac.path, 8)) { go(ac, 'roll'); ac.yaw = 0; ac.v = 0; } break;
      case 'roll': {                                                        // full power down the runway from the hold point
        ac.v += 7.5 * dt; ac.yaw += turn(ac.yaw, 0) * Math.min(1, dt * 1.5); ac.z += Math.cos(ac.yaw) * ac.v * dt; ac.x += Math.sin(ac.yaw) * ac.v * dt; ac.x += (RWY.x - ac.x) * Math.min(1, dt * 0.6); ac.y = gy(ac.x, ac.z);
        if (ac.v > 36) ac.pitch += (0.2 - ac.pitch) * Math.min(1, dt * 1.5);
        if (ac.v > 42) { go(ac, 'climb'); ac.vy = 2; ac.wp = circuit(ac.i); }
        break; }
      case 'climb': { ac.y += ac.vy * dt; ac.vy = Math.min(9, ac.vy + dt * 2); ac.v += (52 - ac.v) * Math.min(1, dt * 0.4); ac.z += Math.cos(ac.yaw) * ac.v * dt; ac.pitch += (0.2 - ac.pitch) * Math.min(1, dt); ac.bank *= 0.95;
        if (ac.y > gy(ac.x, ac.z) + 6) { if (rwy === ac) rwy = null; } if (ac.y > 40) go(ac, 'circuit'); break; }
      case 'circuit': if (flyTo(ac, dt, ac.wp, 52)) { ac.laps++; if (ac.laps >= 1 + (ac.i % 2)) { go(ac, 'final'); } else go(ac, 'circuit'); } break;
      case 'final': {
        if (ac.pi === 0 && rwy && rwy !== ac) { ac.laps = 0; go(ac, 'circuit'); ac.wp = circuit(ac.i); break; }   // runway busy: go around
        if (ac.pi === 0 && !rwy) rwy = ac;
        if (flyTo(ac, dt, FINAL, 42 - ac.pi * 1.2)) go(ac, 'rollout');
        break; }
      case 'rollout': {
        ac.y = Math.max(gy(ac.x, ac.z), ac.y + (gy(ac.x, ac.z) - ac.y) * Math.min(1, dt * 3)); ac.vy = 0; ac.pitch *= 0.95; ac.bank *= 0.9; ac.yaw += turn(ac.yaw, 0) * Math.min(1, dt * 2); ac.x += (RWY.x - ac.x) * Math.min(1, dt);
        ac.v = Math.max(8, ac.v - 6.5 * dt); ac.z += ac.v * dt; if (ac.z > HOLD - 6) { go(ac, 'taxiIn'); ac.v = Math.min(ac.v, 8); ac.path = [[RWY.x - 12, HOLD + 1], [LANE, HOLD]].concat(toStandPath(ac).slice(1)); } break; }
      case 'taxiIn': if (rwy === ac && ac.x < RWY.x - 18) rwy = null; if (drive(ac, dt, ac.path, 8)) { go(ac, 'park', 35 + ac.i * 9); ac.yaw = 0; if (rwy === ac) rwy = null; } break;
    }
  }

  /* ------------------------------------------------------------------ service vehicles on the airport roads */
  function movers_() {
    const P = G.propPack && G.propPack.props; if (!P) return;
    const mk = (name, lane, z0, z1, speed) => {
      const pr = P[name]; if (!pr) return; const m = G.baked.mesh('prop:' + name, pr.parts, null, G.propPack.textures); m.castShadow = false; S.add(m);
      const mv = { m, x: lane, z: z0, z0, z1, dir: z1 > z0 ? 1 : -1, v: 0, speed, wait: 2, r: 3.5, stops: name === 'ap_bus' ? [50, 108] : [] }; movers.push(mv); return mv;
    };
    mk('ap_bus', 336, 16, 150, 5.5); mk('ap_bus', 340, 150, 16, 5); mk('ap_baggage', 333, 140, 10, 4); mk('ap_firetruck', 326, -70, 230, 7);
  }
  function moveServices(dt) {
    const P = G.player && G.player.pos;
    for (const v of movers) {
      v.wait -= dt;
      const ahead = (ox, oz) => { const dz = (oz - v.z) * v.dir, dx = Math.abs(ox - v.x); return dz > 0 && dz < 9 && dx < 4.5; };
      let hold = v.wait > 0 || (P && ahead(P.x, P.z)); for (const c of G.city.cars) if (c.g.visible !== false && ahead(c.pos.x, c.pos.z)) hold = true;
      for (const a of aircraft) if (ahead(a.x, a.z)) hold = true;
      v.v += ((hold ? 0 : v.speed) - v.v) * Math.min(1, dt * 1.6); v.z += v.dir * v.v * dt;
      for (const s of v.stops) if (Math.abs(v.z - s) < 0.4 && v.v > 1.5 && !v.at) { v.at = s; v.wait = 4; } else if (Math.abs(v.z - s) > 3 && v.at === s) v.at = 0;
      if ((v.z - v.z1) * v.dir > 0) { v.dir *= -1; [v.z0, v.z1] = [v.z1, v.z0]; v.wait = 3; }
      v.m.position.set(v.x, gy(v.x, v.z), v.z); v.m.rotation.y = v.dir > 0 ? 0 : Math.PI;
    }
  }

  G.airport = {
    R, stands: STANDS, gates, aircraft, RWY,
    build(scene) {
      if (built) return true; S = scene;
      try {
        perimeter(); runwayLights();
        STANDS.forEach((st, i) => makeAircraft(i, st)); movers_();
      } catch (e) { console.error('airport failed', e); return false; }
      built = true; return true;
    },
    update(dt, cam) {
      if (!built || !dt) return; dt = Math.min(dt, 0.05); clock += dt;
      const P = G.player && G.player.pos, wanted = G.city.wanted();
      for (const gt of gates) { const d = P ? Math.hypot(P.x - gt.x, P.z - gt.z) : 999; gt.update(dt, { d, wanted }); if (d < 16 && wanted > 0 && clock - gt.warned > 12) { gt.warned = clock; say(gt.name.replace('\n', ' ') + ': locked, security alert'); } }
      for (const ac of aircraft) {
        think(ac, dt); ac.g.position.set(ac.x, ac.y, ac.z); ac.g.rotation.set(ac.pitch, ac.yaw, ac.bank, 'YXZ');
        ac.g.visible = !cam || Math.hypot(ac.x - cam.position.x, ac.z - cam.position.z) < 1400;
      }
      moveServices(dt); if (sock) sock.rotation.y = Math.sin(clock * 0.2) * 0.6;
    },
    inside: (x, z) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1,
    /* aircraft footprints overlapping a building, terrain or each other (must be empty) */
    audit() {
      const bad = [];
      for (const a of aircraft) {
        for (const b of G.city.boxes) if (b.top > a.y + 1 && b.top > -900 && Math.abs(a.x - b.x) < b.w + 4.5 && Math.abs(a.z - b.z) < b.d + 7.5 && a.state === 'park') bad.push(['box', a.i, Math.round(b.x), Math.round(b.z)]);
        for (const o of aircraft) if (o.i < a.i && Math.hypot(o.x - a.x, o.z - a.z) < 14 && o.y < 20 && a.y < 20) bad.push(['aircraft', o.i, a.i]);
        if (a.y < gy(a.x, a.z) - 0.2) bad.push(['terrain', a.i]);
      }
      return bad;
    },
    getState: () => ({ built, rwy: rwy ? rwy.i : null, gates: gates.map(g => ({ name: g.name.replace('\n', ' '), open: +g.open.toFixed(2) })), aircraft: aircraft.map(a => ({ i: a.i, state: a.state, x: Math.round(a.x), z: Math.round(a.z), y: Math.round(a.y), v: Math.round(a.v) })), services: movers.length }),
  };
})();
