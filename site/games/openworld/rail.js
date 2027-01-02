'use strict';
/* Arcadia Wilds: the main line (G.RAILWAY in core.js). Part of TransportManager.
   Stations, a signalled stopping train with doors, level crossings, and boarding for the player and pedestrians. */
(function () {
  const Y = 7.5, VMAX = 18, ACC = 1.6, DWELL = 14, CARS = ['tr_loco', 'tr_w2', 'tr_w1', 'tr_w3', 'tr_w4'];
  let S, T, path, total, len, stations, crossings = [], cars = [], people = [], btn, riding = false, built = false, clock = 0;
  const train = { s: 0, v: 0, dir: 1, next: 1, state: 'dwell', wait: DWELL, door: 0 };

  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}));
  function box(w, h, d, m, x, y, z, ry, parent) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry || 0; (parent || S).add(o); return o; }
  /* point and heading at distance s along the line */
  function at(s) {
    s = Math.max(0, Math.min(total, s)); let i = 1; while (i < path.length - 1 && len[i] < s) i++;
    const [ax, az] = path[i - 1], [bx, bz] = path[i], L = len[i] - len[i - 1], t = (s - len[i - 1]) / L;
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, a: Math.atan2(bx - ax, bz - az) };
  }
  function cross(a, b, c, d) {
    const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!den) return null;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }

  function track() {
    const bed = mat(0x6e6a64), rail = mat(0x8e9096, { metalness: 0.7, roughness: 0.35 }), ties = [];
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], L = len[i] - len[i - 1], a = Math.atan2(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2;
      box(4.4, 0.2, L, bed, x, Y + 0.1, z, a);
      for (const o of [-0.72, 0.72]) box(0.14, 0.22, L, rail, x + Math.cos(a) * o, Y + 0.3, z - Math.sin(a) * o, a);
      G.pave([path[i - 1], path[i]], 7);
    }
    for (let s = 0; s < total; s += 1.6) ties.push(at(s));
    const m = new T.InstancedMesh(new T.BoxGeometry(2.6, 0.12, 0.4), mat(0x4a3a2c), ties.length), o = new T.Object3D();
    ties.forEach((p, i) => { o.position.set(p.x, Y + 0.26, p.z); o.rotation.y = p.a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; S.add(m);
  }
  function sign(text, x, y, z, ry) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#14304f'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 490);
    const m = new T.Mesh(new T.PlaneGeometry(8, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; S.add(m);
  }
  function buildStations() {
    const deck = mat(0x9a9ca0), roof = mat(0x2f6db5), post = mat(0x333a42);
    for (const st of stations) {
      const p = at(st.s), nx = Math.cos(p.a), nz = -Math.sin(p.a), ux = Math.sin(p.a), uz = Math.cos(p.a), put = (along, off) => [p.x + ux * along + nx * off, p.z + uz * along + nz * off];
      const [px, pz] = put(0, 4.6);
      box(4.6, 0.3, 64, deck, px, Y + 0.15, pz, p.a);
      for (const k of [-14, 0, 14]) { const [x, z] = put(k, 6); box(0.2, 3, 0.2, post, x, Y + 1.8, z); }
      const [rx, rz] = put(0, 5.4); box(3.4, 0.18, 32, roof, rx, Y + 3.35, rz, p.a);
      const [sx, sz] = put(0, 6.9); sign(st.name, sx, Y + 2.5, sz, p.a + Math.PI / 2);
      st.lamps = [-36, 36].map(k => { const [x, z] = put(k, -3); box(0.16, 3.2, 0.16, post, x, Y + 1.6, z); return box(0.45, 0.45, 0.45, new T.MeshBasicMaterial({ color: 0xff2222 }), x, Y + 3.3, z); });
      st.door = put(0, 3.4);
      for (let i = 0; i < 3; i++) {
        const R = G.rig && G.rig.make('ped', { swing: true, anim: true }); if (!R) continue;
        const home = put(-12 + i * 11, 5.4); R.g.position.set(home[0], Y + 0.3, home[1]); S.add(R.g); people.push({ st, R, home, gone: 0 });
      }
    }
  }
  function buildCrossings() {
    const roads = [...G.ROADS.map(r => [r, 5]), ...G.HIGHWAYS.map(r => [r, 10])], pole = mat(0x555b66), white = mat(0xe8e8e8), red = mat(0xc81e1e);
    for (const [road, hw] of roads) for (let i = 1; i < road.length; i++) for (let k = 1; k < path.length; k++) {
      const t = cross(path[k - 1], path[k], road[i - 1], road[i]); if (t === null) continue;
      const x = path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t, z = path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t;
      if (crossings.some(c => Math.hypot(c.x - x, c.z - z) < 12)) continue;
      const [ax, az] = road[i - 1], [bx, bz] = road[i], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const c = { x, z, hw, s: len[k - 1] + (len[k] - len[k - 1]) * t, closed: false, k: 0, arms: [], lamps: [] };
      for (const side of [-1, 1]) {
        const px = x + ux * side * 7 - uz * side * (hw + 0.8), pz = z + uz * side * 7 + ux * side * (hw + 0.8);
        box(0.3, 2.4, 0.3, pole, px, Y + 1.2, pz);
        const pivot = new T.Group(); pivot.position.set(px, Y + 1.1, pz); pivot.rotation.y = Math.atan2(-(ux * side), -(uz * side)) + Math.PI; S.add(pivot);
        const arm = new T.Group(); pivot.add(arm); const L2 = hw + 0.6;
        for (let n = 0; n < 6; n++) box(L2 / 6, 0.16, 0.16, n % 2 ? white : red, (n + 0.5) * L2 / 6, 0, 0, 0, arm);
        c.arms.push({ arm, pivot, px, pz, x, z });
        c.lamps.push(box(0.4, 0.4, 0.4, new T.MeshBasicMaterial({ color: 0x331111 }), px, Y + 2.6, pz));
      }
      /* point each arm from its post across the carriageway */
      for (const a of c.arms) { const dx = (a.px - x) * -uz + (a.pz - z) * ux, s = Math.sign(dx) || 1, vx = uz * s, vz = -ux * s; a.pivot.rotation.y = Math.atan2(-vz, vx); }
      crossings.push(c);
    }
  }
  function makeTrain() {
    const P = G.propPack.props, glass = mat(0x14202e, { metalness: 0.4, roughness: 0.3 }), doorM = mat(0xd9dde2);
    let off = 0;
    for (const n of CARS) {
      const size = P[n].size, g = new T.Group(), m = G.baked.mesh('prop:' + n, P[n].parts, null, G.propPack.textures); m.position.y = 0.5; g.add(m);
      const doors = n === 'tr_loco' ? [] : [-1, 1].map(half => { const w = size[0] / 2 + 0.06; box(0.06, 2.1, 1.5, glass, w, 1.9, half * 0.38, 0, g); return { half, o: box(0.08, 2.1, 0.75, doorM, w + 0.04, 1.9, half * 0.38, 0, g) }; });
      S.add(g); cars.push({ g, doors, off: off + size[2] / 2, L: size[2], w: size[0] / 2, x: 0, z: 0, a: 0 }); off += size[2] + 0.9;
    }
    train.len = off - 0.9;
  }
  /* head position that centres the train on a station */
  const stopAt = st => st.s + train.dir * train.len / 2;
  function place() {
    for (const c of cars) {
      const p = at(train.s - train.dir * c.off); c.x = p.x; c.z = p.z; c.a = p.a;
      c.g.position.set(p.x, Y, p.z); c.g.rotation.y = p.a + (train.dir > 0 ? 0 : Math.PI);
    }
  }
  function drive(dt) {
    const st = stations[train.next];
    if (train.state === 'run') {
      const left = (stopAt(st) - train.s) * train.dir;
      train.v = Math.min(VMAX, train.v + ACC * dt, Math.sqrt(2 * ACC * Math.max(0, left)) + 0.4);
      train.s += train.dir * Math.min(left, train.v * dt);
      if (left <= 0.05) { train.v = 0; train.state = 'dwell'; train.wait = DWELL; if (riding) say('Arrived: ' + st.name); }
    } else {
      train.wait -= dt;
      train.door = Math.max(0, Math.min(1, train.door + (train.wait > 2.5 ? dt : -dt) * 1.2));   // open, then closed before the signal clears
      if (train.wait <= 0 && train.door === 0) {
        if (train.next === stations.length - 1 && train.dir > 0) flip(); else if (train.next === 0 && train.dir < 0) flip();
        train.next += train.dir; train.state = 'run';
      }
    }
    for (const c of cars) for (const d of c.doors) d.o.position.z = d.half * (0.38 + train.door * 0.7);
  }
  /* push-pull: at a terminus the other end becomes the head */
  function flip() { train.dir = -train.dir; train.s += train.dir * train.len; }
  function signals() {
    const here = train.state === 'run' ? train.next - train.dir : train.next;
    stations.forEach((s, i) => { const go = train.state === 'dwell' && i === here && train.wait < 2 && train.door === 0 || train.state === 'run' && i === here; for (const l of s.lamps) l.material.color.setHex(go ? 0x22ff44 : 0xff2222); });
  }
  function gates(dt) {
    const tail = train.s - train.dir * train.len, lo = Math.min(train.s, tail), hi = Math.max(train.s, tail), blink = Math.sin(clock * 8) > 0;
    for (const c of crossings) {
      const ahead = (c.s - train.s) * train.dir, leaving = train.state === 'dwell' && train.wait < 6 ? train.dir * (c.s - train.s) : ahead;
      c.closed = (c.s > lo - 12 && c.s < hi + 12) || (train.state === 'run' && ahead > 0 && ahead < 130) || (train.state === 'dwell' && leaving > 0 && leaving < 60);
      c.k = Math.max(0, Math.min(1, c.k + (c.closed ? dt : -dt) * 0.8));
      for (const a of c.arms) a.arm.rotation.z = (1 - c.k) * 1.45;
      c.lamps.forEach((l, i) => l.material.color.setHex(c.closed && blink === !i ? 0xff2222 : 0x331111));
    }
  }
  /* solid train: push anything at ground level out sideways, and hurt it if the train is moving */
  function strike(dt) {
    const P = G.player; if (riding || P.dead || P.pos.y > Y + 5) return;
    for (const c of cars) {
      const dx = P.pos.x - c.x, dz = P.pos.z - c.z, along = dx * Math.sin(c.a) + dz * Math.cos(c.a), side = dx * Math.cos(c.a) - dz * Math.sin(c.a), half = c.w + (G.city.ride() ? 1.2 : 0.4);
      if (Math.abs(along) > c.L / 2 + 0.8 || Math.abs(side) >= half) continue;
      const out = (half - Math.abs(side) + 0.05) * (Math.sign(side) || 1);
      G.city.shove(Math.cos(c.a) * out, -Math.sin(c.a) * out, train.v > 3 ? train.v * 3 : 0); return;
    }
  }
  function pedestrians(dt) {
    const open = train.state === 'dwell' && train.door > 0.9;
    for (const q of people) {
      const here = stations[train.next] === q.st && open, goal = here && !q.gone ? q.st.door : q.home, g = q.R.g;
      if (q.gone) { q.gone += dt; if (here && q.gone > 5 || train.state === 'run' && stations[train.next] !== q.st && q.gone > 30) { q.gone = 0; g.visible = true; g.position.set(q.st.door[0], Y + 0.3, q.st.door[1]); } continue; }
      const dx = goal[0] - g.position.x, dz = goal[1] - g.position.z, d = Math.hypot(dx, dz), sp = d > 0.3 ? 1.6 : 0;
      if (sp) { g.position.x += dx / d * sp * dt; g.position.z += dz / d * sp * dt; g.rotation.y = Math.atan2(dx, dz); }
      if (q.R.locomote) q.R.locomote(sp, {});
      if (here && d <= 0.3) { q.gone = 0.01; g.visible = false; }   // stepped aboard
    }
  }
  function say(t) { if (G.say) G.say(t, 3); }
  const nearDoor = () => { const P = G.player; return cars.find(c => c.doors.length && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 7.5); };
  function toggle() {
    const open = train.state === 'dwell' && train.door > 0.5; if (!open) return;
    if (riding) { riding = false; const st = stations[train.next]; G.player.pos.set(st.door[0], Y + 0.4, st.door[1]); G.player.vy = 0; G.city.seat(false); }
    else if (!G.city.ride() && !G.player.dead && nearDoor()) { riding = true; G.city.seat(true); say('Aboard. Leave at any station.'); }
  }
  function button() {
    const open = train.state === 'dwell' && train.door > 0.5, show = open && (riding || (!G.city.ride() && !G.player.dead && !!nearDoor()));
    const text = riding ? 'Leave train' : 'Board train';
    if (btn.textContent !== text) btn.textContent = text;
    btn.style.display = show ? 'block' : 'none';
  }

  G.rail = {
    build(scene) {
      if (!G.propPack || !G.propPack.props) return false;
      T = THREE; S = scene; path = G.RAILWAY.path; len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); total = len[len.length - 1];
      stations = G.RAILWAY.stations.map(([name, x, z]) => {
        let best = null; for (let s = 0; s <= total; s += 2) { const p = at(s), d = Math.hypot(p.x - x, p.z - z); if (!best || d < best.d) best = { s, d }; } return { name, s: best.s };
      });
      track(); buildStations(); buildCrossings(); makeTrain();
      // the platforms are solid underfoot (on foot and vehicles read G.groundAt)
      const pads = stations.map(st => at(st.s)), base = G.groundAt;
      G.groundAt = (x, z, y) => {
        const h = base(x, z, y);
        return pads.some(p => { const dx = x - p.x, dz = z - p.z, along = dx * Math.sin(p.a) + dz * Math.cos(p.a), off = dx * Math.cos(p.a) - dz * Math.sin(p.a); return Math.abs(along) < 32 && off > 2.3 && off < 6.9; }) ? Math.max(h, Y + 0.3) : h;
      };
      train.s = stopAt(stations[0]); train.next = 0; place();
      btn = document.createElement('button'); btn.id = 'railbtn'; btn.style.cssText = 'position:absolute;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;z-index:3;padding:12px 22px;border-radius:999px;border:2px solid #fffa;background:#0a0e16cc;color:#fff;font:800 14px system-ui';
      btn.onclick = toggle; document.body.appendChild(btn);
      addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat) toggle(); });
      built = true; return true;
    },
    update(dt, cam) {
      if (!built || !dt) return; clock += dt;
      drive(dt); place(); signals(); gates(dt); strike(dt); pedestrians(dt); button();
      for (const c of cars) c.g.visible = Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < 500;
    },
    /* called by the game loop before on-foot movement: true while the player is a passenger */
    ride() {
      if (!riding) return false; const c = cars[2], P = G.player;
      if (P.dead) { riding = false; G.city.seat(false); return false; }
      P.pos.set(c.x, Y + 1.2, c.z); P.vx = P.vy = P.vz = 0; P.swim = false; return true;
    },
    /* true if a road vehicle at pos, heading `face`, has a closed crossing just ahead */
    blocks(pos, face) {
      return crossings.some(c => { if (!c.closed) return false; const dx = c.x - pos.x, dz = c.z - pos.z, f = dx * Math.sin(face) + dz * Math.cos(face); return f > 6 && f < 15 && Math.abs(dx * Math.cos(face) - dz * Math.sin(face)) < c.hw + 3; });
    },
    getState: () => ({ built, aboard: people.filter(q => q.gone > 0).length, waiting: people.length, train: { state: train.state, s: Math.round(train.s), v: +train.v.toFixed(1), next: stations && stations[train.next].name, door: +train.door.toFixed(2), dir: train.dir }, riding, crossings: crossings.map(c => ({ x: Math.round(c.x), z: Math.round(c.z), closed: c.closed })) }),
    toggle,
  };
})();
