'use strict';
/* Arcadia Wilds: city, roads, vehicles, guns, police, military, air raids and hospital. */
(function () {
  const V3 = THREE.Vector3, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
  const CITY = { x: 0, z: 260 }, HOSP = { x: -60, z: 200 };
  const units = [], cars = [], boxes = [], shots = [], jets = [];
  let A, S, weapon = 0, cd = 0, veh = null, wanted = 0, heat = 0, raidT = 90, copT = 0, gunship = null, winMat, lampMat, prompt, wbtn;
  const GUNS = [{ n: '⚔️ Sword' }, { n: '🔫 Pistol', dmg: 28, rate: 0.32, rng: 70 }, { n: '💥 Rifle', dmg: 17, rate: 0.1, rng: 90 }, { n: '🚀 Rocket', dmg: 160, rate: 1.1 }];

  const geo = new THREE.BoxGeometry(1, 1, 1), mats = {};
  const M = (c, o) => mats[c] || (mats[c] = new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: true, roughness: 0.7 }, o)));
  function B(parent, w, h, d, c, x, y, z) { const m = new THREE.Mesh(geo, typeof c === 'number' ? M(c) : c); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }
  const ground = (x, z) => Math.max(terrainH(x, z), 0);
  const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;

  /* ---------- static world ---------- */
  const ROADS = [
    [[0, 8], [0, 100]], [[160, 180], [260, 120], [330, 80]], [[-160, 180], [-250, 150], [-320, 120]],
    [[0, 420], [40, 490], [130, 540], [180, 620], [120, 690]], [[330, 80], [240, -90], [60, -120], [0, 8], [-150, -40], [-320, 120]],
  ];
  function ribbon(pts, width, color, lift) {
    const pos = [], idx = []; let rows = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4), px = -(bz - az) / L, pz = (bx - ax) / L;
      for (let i = 0; i <= n; i++, rows++) {
        for (let k = 0; k < 5; k++) { const o = (k / 4 - 0.5) * width, x = ax + (bx - ax) * i / n + px * o, z = az + (bz - az) * i / n + pz * o; pos.push(x, ground(x, z) + lift, z); }
        if (i) for (let k = 0; k < 4; k++) { const a = (rows - 1) * 5 + k, b = rows * 5 + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, M(color, { side: THREE.DoubleSide, roughness: 0.95 })); m.receiveShadow = true; S.add(m);
  }
  function windowTex(lit) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, 64, 64);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = lit ? (hash2(i, j, 3) > 0.45 ? '#ffd27a' : '#000') : '#35506b'; x.fillRect(i * 16 + 4, j * 16 + 3, 8, 10); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function building(x, z, w, h, d, color) {
    const y = ground(x, z), day = windowTex(false), lit = windowTex(true);
    day.wrapS = day.wrapT = lit.wrapS = lit.wrapT = THREE.RepeatWrapping;
    const rep = Math.max(1, Math.round(h / 12)); day.repeat.set(1, rep); lit.repeat.set(1, rep);
    const m = new THREE.MeshStandardMaterial({ color, map: day, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0, roughness: 0.6 });
    winMat.push(m); B(S, w, h, d, m, x, y + h / 2, z); B(S, w * 0.5, 1.2, d * 0.5, 0x50555e, x, y + h + 0.6, z);
    boxes.push({ x, z, w: w / 2, d: d / 2, top: y + h });
  }
  function cross(x, y, z) { B(S, 5, 1.6, 0.4, 0xe03030, x, y, z); B(S, 1.6, 5, 0.4, 0xe03030, x, y, z); }
  function buildCity() {
    const r = mulberry32(99), y = ground(CITY.x, CITY.z), cols = [0xd8c3a5, 0x9fb4c7, 0xc97b63, 0xb8b8c4, 0x7f9c8a, 0xe0d9cc];
    for (let v = -160; v <= 160; v += 40) { ribbon([[CITY.x + v, CITY.z - 160], [CITY.x + v, CITY.z + 160]], 9, 0x33363b, 0.14); ribbon([[CITY.x - 160, CITY.z + v], [CITY.x + 160, CITY.z + v]], 9, 0x33363b, 0.16); }
    for (const road of ROADS) { ribbon(road, 10, 0x2e3136, 0.2); ribbon(road, 0.35, 0xf2c94c, 0.27); }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = CITY.x - 140 + i * 40, z = CITY.z - 140 + j * 40;
      B(S, 30, 0.3, 30, 0x9a9ca0, x, y + 0.05, z).castShadow = false;
      for (const s of [-1, 1]) { B(S, 0.2, 5, 0.2, 0x333333, x + 14 * s, y + 2.5, z + 14 * s); B(S, 0.9, 0.3, 0.9, lampMat, x + 14 * s, y + 5.1, z + 14 * s); }
      if ((i === 3 || i === 4) && (j === 3 || j === 4)) { // park
        B(S, 29, 0.2, 29, 0x55a63a, x, y + 0.25, z).castShadow = false;
        for (let t = 0; t < 7; t++) { const tx = x + (r() - 0.5) * 24, tz = z + (r() - 0.5) * 24; B(S, 0.5, 3, 0.5, 0x6a4a2e, tx, y + 1.5, tz); B(S, 2.8, 2.6, 2.8, 0x3f8f2f, tx, y + 4, tz); }
        if (i === 3 && j === 3) { B(S, 8, 0.8, 8, 0xcfd6de, x, y + 0.6, z); B(S, 6, 0.3, 6, 0x3bb6e8, x, y + 1.1, z); }
      } else if (x === HOSP.x && z === HOSP.z + 0) { building(x, z - 6, 24, 16, 14, 0xffffff); cross(x, y + 11, z + 1.4); }
      else if (i === 5 && j === 2) { building(x, z, 22, 10, 18, 0x4a6fb5); B(S, 8, 1, 1, 0x2255ff, x, y + 11, z + 9.2); }
      else {
        const n = r() < 0.5 ? 1 : 2, tall = 1 - Math.hypot(i - 3.5, j - 3.5) / 5;
        for (let k = 0; k < n; k++) building(x + (n > 1 ? (k ? 6.5 : -6.5) : 0), z, n > 1 ? 11 : 22, 8 + r() * 14 + tall * tall * 46, 14 + r() * 8, cols[(r() * cols.length) | 0]);
      }
    }
    // airport
    ribbon([[330, -100], [330, 260]], 24, 0x3b3f45, 0.22); ribbon([[330, -90], [330, 250]], 0.8, 0xffffff, 0.3);
    building(372, 110, 24, 9, 40, 0xcdd6df); building(372, 40, 8, 24, 8, 0xb0bac4);
    // military base
    for (const [x, z, w, d] of [[-320, 30, 180, 1], [-320, 210, 180, 1], [-410, 120, 1, 180]]) { B(S, w, 2.4, d, 0x6b6f55, x, ground(x, z) + 1.2, z); boxes.push({ x, z, w: w / 2, d: d / 2, top: ground(x, z) + 2.4 }); }
    for (const z of [60, 100, 140]) building(-385, z, 22, 7, 26, 0x7a8256);
    B(S, 16, 0.2, 16, 0x222428, -300, ground(-300, 170) + 0.25, 170); B(S, 9, 0.22, 1.5, 0xffffff, -300, ground(-300, 170) + 0.28, 170);
  }

  /* ---------- people ---------- */
  const SHIRTS = [0xe85d75, 0x3fa7d6, 0xf2b134, 0x7bc950, 0x9b5de5, 0xf0f0f0];
  function person(kind, x, z) {
    const g = new THREE.Group(), c = kind === 'cop' ? 0x1d3f8f : kind === 'soldier' ? 0x55662f : SHIRTS[(Math.random() * SHIRTS.length) | 0], legs = [];
    B(g, 0.7, 0.8, 0.4, c, 0, 1.15, 0); B(g, 0.4, 0.4, 0.4, 0xe3b48c, 0, 1.76, 0); B(g, 0.46, 0.15, 0.46, kind === 'ped' ? 0x4a2f1b : c, 0, 2.0, 0);
    for (const s of [-0.18, 0.18]) { const p = new THREE.Group(); p.position.set(s, 0.8, 0); B(p, 0.26, 0.8, 0.28, 0x2c2c34, 0, -0.4, 0); g.add(p); legs.push(p); }
    if (kind !== 'ped') B(g, 0.14, 0.14, 0.9, 0x15151a, 0.44, 1.25, 0.4);
    const u = { kind, g, legs, pos: new V3(x, ground(x, z), z), hp: kind === 'soldier' ? 90 : kind === 'cop' ? 60 : 30, face: 0, cd: rand(0.5, 2), flee: 0, dead: 0, ph: rand(0, 9), t: rand(0, 4) };
    g.position.copy(u.pos); S.add(g); units.push(u); return u;
  }
  function loopPoint(t, cx, cz, hw, hd) { // clockwise rectangle, t in [0,4)
    const k = t | 0, f = t - k;
    return k === 0 ? [cx - hw + 2 * hw * f, cz - hd, Math.PI / 2] : k === 1 ? [cx + hw, cz - hd + 2 * hd * f, 0] : k === 2 ? [cx + hw - 2 * hw * f, cz + hd, -Math.PI / 2] : [cx - hw, cz + hd - 2 * hd * f, Math.PI];
  }
  function ped() { const bx = CITY.x - 140 + ((Math.random() * 8) | 0) * 40, bz = CITY.z - 140 + ((Math.random() * 8) | 0) * 40, u = person('ped', bx, bz); u.block = [bx, bz]; }
  function updUnit(u, dt) {
    const P = A.P;
    if (u.dead) { u.dead -= dt; u.g.rotation.x = Math.max(-1.55, u.g.rotation.x - dt * 6); if (u.dead <= 0) { S.remove(u.g); units.splice(units.indexOf(u), 1); if (u.kind === 'ped') ped(); } return; }
    const dx = P.pos.x - u.pos.x, dz = P.pos.z - u.pos.z, d = Math.hypot(dx, dz) || 1; let sp = 0;
    u.g.visible = d < 170; if (d > 170 && u.kind === 'ped') return;
    if (u.kind === 'ped') {
      if (u.flee > 0) { u.flee -= dt; sp = 6; u.face = Math.atan2(-dx, -dz); u.pos.x += Math.sin(u.face) * sp * dt; u.pos.z += Math.cos(u.face) * sp * dt; }
      else { u.t = (u.t + dt * 0.05) % 4; const [x, z, f] = loopPoint(u.t, u.block[0], u.block[1], 13, 13), k = Math.min(1, dt * 2); u.pos.x += (x - u.pos.x) * k; u.pos.z += (z - u.pos.z) * k; u.face = f; sp = 1.5; }
    } else {
      if (!wanted && !u.post) { u.dead = 0.4; return; }
      if (wanted && d < 90) {
        u.face = Math.atan2(dx, dz); if (d > 16) { sp = 4.6; u.pos.x += dx / d * sp * dt; u.pos.z += dz / d * sp * dt; }
        u.cd -= dt; if (u.cd <= 0 && d < 34 && !P.dead) { u.cd = u.kind === 'soldier' ? 0.8 : 1.5; tracer(u.pos.clone().setY(u.pos.y + 1.4), P.pos.clone().setY(P.pos.y + 1.2), 0xffaa55); if (Math.random() < 0.55) damage(u.kind === 'soldier' ? 7 : 5); }
      }
    }
    G.world.collide(u.pos, 0.4); u.pos.y = ground(u.pos.x, u.pos.z) + 0.2;
    u.ph += dt * sp * 2.2; u.legs[0].rotation.x = Math.sin(u.ph) * (sp ? 0.8 : 0); u.legs[1].rotation.x = -u.legs[0].rotation.x;
    u.g.position.copy(u.pos); u.g.rotation.y = u.face;
  }
  function crime(n) { const w = Math.min(5, Math.max(wanted, Math.ceil(n))); if (w > wanted) A.msg('Wanted ' + '★'.repeat(w), 2); wanted = w; heat = 22; }
  function hurtUnit(u, dmg) {
    if (u.dead) return; u.hp -= dmg; A.burst(u.pos.clone().setY(u.pos.y + 1.2), 8, 1, 0.3, 0.2, 4);
    for (const o of units) if (o.kind === 'ped' && near(o.pos, u.pos, 30)) o.flee = 6;
    crime(u.kind === 'soldier' ? 4 : u.kind === 'cop' ? Math.max(2, wanted + (u.hp <= 0 ? 1 : 0)) : 1);
    if (u.hp <= 0) { u.dead = 3; if (u.kind !== 'ped') A.P.gold += 15; }
  }

  /* ---------- vehicles ---------- */
  function vehicle(type, x, z, color, face) {
    const g = new THREE.Group(), v = { type, g, pos: new V3(x, ground(x, z), z), face: face || 0, sp: 0, hp: type === 'tank' ? 600 : 220, spin: [], ai: null, lights: [] };
    if (type === 'heli') {
      B(g, 2.2, 1.8, 3.6, color, 0, 1.5, 0); B(g, 1.9, 1, 1, 0x8fd3ff, 0, 1.8, 1.9); B(g, 0.5, 0.5, 4.5, color, 0, 1.9, -3.8); B(g, 0.2, 1.6, 0.8, color, 0, 2.5, -5.8);
      for (const s of [-0.9, 0.9]) B(g, 0.2, 0.2, 3.6, 0x22252a, s, 0.25, 0);
      const rot = new THREE.Group(); rot.position.y = 2.75; B(rot, 9, 0.08, 0.4, 0x22252a, 0, 0, 0); B(rot, 0.4, 0.08, 9, 0x22252a, 0, 0, 0); g.add(rot); v.spin.push(rot);
    } else if (type === 'plane') {
      B(g, 1.6, 1.6, 9, color, 0, 1.8, 0); B(g, 12, 0.25, 2, color, 0, 1.8, 0.4); B(g, 4.5, 0.2, 1.1, color, 0, 2, -4); B(g, 0.2, 2, 1.2, 0xd23b3b, 0, 3, -4); B(g, 1.3, 0.6, 1.6, 0x8fd3ff, 0, 2.7, 2);
      for (const [a, c] of [[-1, 1], [1, 1], [0, 3.6]]) B(g, 0.35, 0.9, 0.35, 0x22252a, a, 0.5, c);
    } else {
      const tank = type === 'tank';
      B(g, 2.2, 0.8, 4.2, color, 0, 0.9, 0); B(g, 1.9, 0.75, 2.1, color, 0, 1.65, -0.3); if (!tank) B(g, 1.95, 0.5, 1.9, 0x8fd3ff, 0, 1.7, -0.3); else B(g, 0.35, 0.35, 3.4, color, 0, 1.75, 2.2);
      for (const a of [-1.15, 1.15]) for (const c of [-1.35, 1.35]) B(g, 0.35, 0.8, 0.8, 0x18181c, a, 0.45, c);
      for (const a of [-0.7, 0.7]) B(g, 0.4, 0.2, 0.1, lampMat, a, 1, 2.12);
      if (type === 'police') { v.lights = [B(g, 0.6, 0.25, 0.4, M(0xff2222, { emissive: 0xff0000 }), -0.35, 2.15, -0.3), B(g, 0.6, 0.25, 0.4, M(0x2244ff, { emissive: 0x0022ff }), 0.35, 2.15, -0.3)]; }
      if (type === 'ambulance') { B(g, 1.96, 0.8, 2.2, 0xffffff, 0, 1.8, -0.9); B(g, 2, 0.2, 0.8, 0xe03030, 0, 1.9, -0.9); }
    }
    g.position.copy(v.pos); g.rotation.y = v.face; S.add(g); cars.push(v); return v;
  }
  function fleet() {
    const C = [0xd9352c, 0xf2b134, 0x2d7dd2, 0x1f2430, 0x2fae66, 0xeeeeee];
    vehicle('car', 7, 12, 0xd9352c); vehicle('heli', -16, 16, 0xe8742c); vehicle('plane', 330, -60, 0xf2f2f2); vehicle('plane', 318, 200, 0x3f78c4, Math.PI);
    vehicle('heli', -300, 170, 0x55662f); vehicle('tank', -340, 80, 0x66703c, 1.57); vehicle('tank', -340, 130, 0x66703c, 1.57); vehicle('ambulance', HOSP.x + 8, HOSP.z + 12, 0xffffff);
    vehicle('police', 62, 196, 0xf4f4f4);
    for (let i = 0; i < (G.qname === 'low' ? 8 : 18); i++) {
      const v = vehicle(i % 7 === 0 ? 'police' : 'car', 0, 0, i % 7 === 0 ? 0xf4f4f4 : C[i % C.length]);
      const x0 = -160 + 40 * ((Math.random() * 6) | 0), z0 = -160 + 40 * ((Math.random() * 6) | 0), w = 80, d = 80;
      v.ai = { cx: CITY.x + x0 + w / 2, cz: CITY.z + z0 + d / 2, hw: w / 2 - 2, hd: d / 2 - 2, t: rand(0, 4), sp: rand(9, 14) };
    }
  }
  function explode(p, r, dmg, mine) {
    A.burst(p, 45, 1, 0.55, 0.1, 16); A.burst(p, 20, 0.6, 0.6, 0.6, 7); A.beep(70, 0.4); A.buzz(50); A.shake(0.5);
    if (mine) {
      for (const u of [...units]) if (near(u.pos, p, r) && Math.abs(u.pos.y - p.y) < r) hurtUnit(u, dmg);
      for (const e of [...A.ents]) if (near(e.pos, p, r)) A.hurtEnemy(e, dmg, 0, 0);
      for (const v of [...cars]) if (v !== veh && v.pos.distanceTo(p) < r + 2) wreck(v, dmg);
      for (const j of jets) if (j.g.position.distanceTo(p) < r + 5) j.hp -= dmg;
      if (gunship && gunship.g.position.distanceTo(p) < r + 4) gunship.hp -= dmg;
    } else if (A.P.pos.distanceTo(p) < r) damage(dmg);
  }
  function wreck(v, dmg) { v.hp -= dmg; if (v.hp > 0) return; S.remove(v.g); cars.splice(cars.indexOf(v), 1); crime(2); explode(v.pos.clone().setY(v.pos.y + 1), 6, 60, true); }
  function damage(d) {
    if (A.P.dead) return;
    if (!veh) return A.hurtPlayer(d, 0, 0);
    veh.hp -= veh.type === 'tank' ? d * 0.3 : d;
    if (veh.hp <= 0) { const v = veh; leave(true); S.remove(v.g); cars.splice(cars.indexOf(v), 1); explode(v.pos.clone(), 7, 70, true); A.hurtPlayer(40, 0, 0); }
  }
  function leave(force) {
    if (!veh) return; const air = veh.pos.y - ground(veh.pos.x, veh.pos.z);
    if (!force && air > 4) return A.msg('Land first', 1.2);
    const P = A.P; P.pos.set(veh.pos.x + Math.cos(veh.face) * 3, 0, veh.pos.z - Math.sin(veh.face) * 3); G.world.collide(P.pos, 0.6); P.pos.y = ground(P.pos.x, P.pos.z); P.vx = P.vz = P.vy = 0;
    veh.sp = 0; veh.pos.y = ground(veh.pos.x, veh.pos.z); veh.g.position.copy(veh.pos); veh.g.rotation.set(0, veh.face, 0); veh = null; A.hero().visible = true;
  }
  function nearVehicle() { return cars.find(v => near(v.pos, A.P.pos, 5.5) && Math.abs(v.pos.y - A.P.pos.y) < 4); }
  function use() {
    if (!A || A.P.dead) return; if (veh) return leave();
    const v = nearVehicle(); if (!v) return;
    if (v.ai) { crime(v.type === 'police' ? 2 : 1); v.ai = null; } else if (v.type === 'tank') crime(3);
    veh = v; A.hero().visible = false; A.cam.yaw = v.face + Math.PI;
    A.msg(v.type === 'heli' ? 'Space up · Shift down' : v.type === 'plane' ? 'Hold W to take off, Space climbs' : 'W/S drive · A/D steer · E exit', 3);
  }
  function drive(dt) {
    if (!veh) return false;
    const v = veh, IN = A.IN, P = A.P, up = A.key('Space') || IN.up, down = A.key('ShiftLeft') || IN.down, fwd = IN.my, turn = IN.mx, t = v.type;
    IN.jump = IN.dodge = false; const max = t === 'plane' ? 70 : t === 'heli' ? 32 : t === 'tank' ? 14 : 34;
    v.sp = damp(v.sp, t === 'plane' ? (fwd > 0 ? max : fwd < 0 ? 0 : v.sp * 0.97) : fwd * max, t === 'plane' ? 0.6 : 1.4, dt);
    v.face -= turn * dt * (t === 'heli' ? 1.8 : t === 'plane' ? 1.1 : 2 * clamp(v.sp / 10, -1, 1));
    v.pos.x += Math.sin(v.face) * v.sp * dt; v.pos.z += Math.cos(v.face) * v.sp * dt;
    const gy = ground(v.pos.x, v.pos.z);
    if (t === 'heli') v.pos.y = clamp(v.pos.y + ((up ? 14 : 0) - (down ? 14 : 0)) * dt, gy, 160);
    else if (t === 'plane') { const lift = v.sp > 30 ? (up ? 16 : 0) - (down ? 20 : 0) : -18; v.pos.y = clamp(v.pos.y + lift * dt, gy, 190); }
    else v.pos.y = gy;
    const before = v.pos.clone(); G.world.collide(v.pos, t === 'plane' ? 2 : 1.6);
    if (near(before, v.pos, 0.05) === false) { if (Math.abs(v.sp) > 24) damage((Math.abs(v.sp) - 20)); v.sp *= 0.4; }
    const R = Math.hypot(v.pos.x, v.pos.z); if (R > WORLD_R * 0.97) { v.pos.x *= WORLD_R * 0.97 / R; v.pos.z *= WORLD_R * 0.97 / R; }
    if (Math.abs(v.sp) > 8 && v.pos.y - gy < 2) for (const u of units) if (!u.dead && near(u.pos, v.pos, 2.2)) hurtUnit(u, 100);
    if (Math.abs(v.sp) > 8 && v.pos.y - gy < 2) for (const e of [...A.ents]) if (near(e.pos, v.pos, 2.4)) A.hurtEnemy(e, 90, 0, 0);
    v.g.position.copy(v.pos); v.g.rotation.set(t === 'heli' ? v.sp * 0.006 : t === 'plane' && v.sp > 30 ? (up ? -0.25 : down ? 0.3 : 0) : 0, v.face, t === 'heli' || t === 'plane' ? turn * 0.3 : 0, 'YXZ');
    P.pos.copy(v.pos); P.face = v.face; P.vx = P.vz = P.vy = 0; P.swim = false;
    A.cam.yaw += angDiff(A.cam.yaw, v.face + Math.PI) * Math.min(1, dt * 2);
    if (IN.atk) { IN.atk = false; shoot(); }
    return true;
  }

  /* ---------- guns ---------- */
  function tracer(a, b, color) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color })); S.add(l); shots.push({ m: l, t: 0.06 });
  }
  function targets() {
    const list = units.filter(u => !u.dead).map(u => ({ p: u.pos, h: 1.2, hit: d => hurtUnit(u, d), pri: u.kind === 'ped' ? 1.8 : 0.8 }));
    for (const e of A.ents) if (!e.dying) list.push({ p: e.pos, h: 1.2, hit: d => A.hurtEnemy(e, d, 0, 0), pri: 0.8 });
    for (const v of cars) if (v !== veh) list.push({ p: v.pos, h: 1, hit: d => wreck(v, d), pri: 1.5 });
    for (const j of jets) list.push({ p: j.g.position, h: 0, hit: d => j.hp -= d, pri: 0.5 });
    if (gunship) list.push({ p: gunship.g.position, h: 1, hit: d => gunship && (gunship.hp -= d), pri: 0.5 });
    return list;
  }
  function aim(range) {
    const fx = -Math.sin(A.cam.yaw), fz = -Math.cos(A.cam.yaw), o = A.P.pos; let best = null, bs = 1e9;
    for (const t of targets()) { const dx = t.p.x - o.x, dz = t.p.z - o.z, d = Math.hypot(dx, dz); if (d > range || d < 0.5) continue; const c = (dx * fx + dz * fz) / d; if (c < 0.94) continue; const s = (d + (1 - c) * 600) * t.pri; if (s < bs) { bs = s; best = t; } }
    return { best, fx, fz };
  }
  function shoot() {
    if (cd > 0 || A.P.dead) return;
    const heavy = veh && veh.type !== 'car' && veh.type !== 'police' && veh.type !== 'ambulance';
    const i = heavy ? (veh.type === 'tank' ? 3 : 2) : weapon || 1, W = GUNS[i]; cd = W.rate;
    const { best, fx, fz } = aim(i === 3 ? 140 : W.rng * (heavy ? 1.8 : 1)), from = A.P.pos.clone(); from.y += veh ? 1.8 : 1.4;
    const to = best ? best.p.clone().setY(best.p.y + best.h) : new V3(from.x + fx * 60, from.y - (heavy ? 12 : 0), from.z + fz * 60);
    if (!veh) A.P.face = Math.atan2(fx, fz);
    for (const u of units) if (u.kind === 'ped' && near(u.pos, A.P.pos, 25)) u.flee = 5;
    if (i === 3) { const m = new THREE.Mesh(geo, M(0xff8822, { emissive: 0xff5500 })); m.scale.set(0.35, 0.35, 0.9); m.position.copy(from); S.add(m); m.lookAt(to); shots.push({ m, t: 3, v: to.sub(from).normalize().multiplyScalar(85) }); A.beep(100, 0.25); return; }
    tracer(from, to, 0xfff2a0); A.burst(from, 2, 1, 0.8, 0.3, 2); A.beep(i === 1 ? 160 : 210, 0.04); if (best) best.hit(W.dmg);
  }
  function cycle() { weapon = (weapon + 1) % GUNS.length; if (wbtn) wbtn.textContent = GUNS[weapon].n; A.msg(GUNS[weapon].n, 1); }

  /* ---------- threats ---------- */
  function raid() {
    A.msg('🚨 AIR RAID! Enemy jets incoming', 3.5); A.beep(440, 0.8);
    const P = A.P.pos, a = rand(0, TAU);
    for (let k = -1; k <= 1; k++) {
      const v = vehicle('plane', 0, 0, 0x2b2b33); cars.pop();
      v.g.position.set(P.x - Math.sin(a) * 320 + Math.cos(a) * k * 25, P.y + 55, P.z - Math.cos(a) * 320 - Math.sin(a) * k * 25); v.g.rotation.y = a;
      jets.push({ g: v.g, a, hp: 120, t: 7.5, bomb: rand(0, 0.5) });
    }
  }
  function threats(dt) {
    raidT -= dt; if (raidT <= 0) { raidT = rand(150, 260); raid(); }
    for (let i = jets.length - 1; i >= 0; i--) {
      const j = jets[i], p = j.g.position; j.t -= dt; p.x += Math.sin(j.a) * 70 * dt; p.z += Math.cos(j.a) * 70 * dt; j.bomb -= dt;
      if (j.bomb <= 0 && near(p, A.P.pos, 110)) { j.bomb = 0.7; const m = new THREE.Mesh(geo, M(0x111111)); m.scale.set(0.6, 0.6, 1.3); m.position.copy(p); S.add(m); shots.push({ m, t: 6, v: new V3(Math.sin(j.a) * 18, -8, Math.cos(j.a) * 18), bomb: true }); }
      if (j.hp <= 0) { explode(p.clone(), 10, 40, false); A.P.gold += 100; A.msg('Jet shot down! +100', 2); }
      if (j.hp <= 0 || j.t <= -2) { S.remove(j.g); jets.splice(i, 1); }
    }
    const P = A.P.pos;
    if (wanted >= 4 && !gunship) { const v = vehicle('heli', P.x + 90, P.z, 0x39451f); cars.pop(); v.g.position.y = P.y + 30; gunship = { g: v.g, spin: v.spin[0], hp: 250, cd: 2 }; }
    if (gunship) {
      const p = gunship.g.position, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1; gunship.spin.rotation.y += dt * 25;
      if (d > 30) { p.x += dx / d * 22 * dt; p.z += dz / d * 22 * dt; } p.y = damp(p.y, P.y + 22, 1, dt); gunship.g.rotation.y = Math.atan2(dx, dz);
      gunship.cd -= dt; if (gunship.cd <= 0 && d < 60 && wanted) { gunship.cd = 0.5; tracer(p.clone(), P.clone().setY(P.y + 1), 0xff5533); if (Math.random() < 0.45) damage(6); }
      if (gunship.hp <= 0 || wanted < 4) { if (gunship.hp <= 0) explode(p.clone(), 8, 30, false); S.remove(gunship.g); gunship = null; }
    }
    copT -= dt;
    if (wanted && copT <= 0) {
      copT = 2.5; const n = units.filter(u => u.kind !== 'ped' && !u.dead && !u.post).length;
      if (n < wanted * 2) { const a = rand(0, TAU), x = P.x + Math.cos(a) * 45, z = P.z + Math.sin(a) * 45; if (terrainH(x, z) > 0.5) person(wanted >= 4 ? 'soldier' : 'cop', x, z); }
    }
    if (near(P, { x: -340, z: 120 }, 75) && wanted < 3) { A.msg('Restricted military area!', 2); crime(3); }
    if (wanted) { if (units.some(u => u.kind !== 'ped' && !u.dead && near(u.pos, P, 55))) heat = Math.max(heat, 12); heat -= dt; if (heat <= 0) { wanted--; heat = 10; if (!wanted) A.msg('You lost them', 2); } }
  }

  /* ---------- frame ---------- */
  function update(dt) {
    cd -= dt; const night = G.night || 0;
    for (const m of winMat) m.emissiveIntensity = night * 1.1;
    lampMat.emissiveIntensity = 0.2 + night * 2.5;
    for (const u of [...units]) updUnit(u, dt);
    for (const v of cars) {
      if (v.ai) {
        const a = v.ai, blocked = near(v.pos, A.P.pos, 5);
        if (!blocked) a.t = (a.t + a.sp * dt / (2 * a.hw)) % 4;
        const [x, z, f] = loopPoint(a.t, a.cx, a.cz, a.hw, a.hd); v.pos.set(x, ground(x, z) + 0.15, z); v.face += angDiff(v.face, f) * Math.min(1, dt * 8); v.g.position.copy(v.pos); v.g.rotation.y = v.face;
      }
      v.g.visible = near(v.pos, A.P.pos, v.type === 'car' ? 180 : 320);
      for (const s of v.spin) s.rotation.y += dt * (v === veh ? 28 : 2);
      if (v.lights.length) { const on = Math.sin(G.uTime.value * 12) > 0 || !wanted; v.lights[0].visible = on; v.lights[1].visible = !on || !wanted; }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], p = s.m.position; s.t -= dt; let boom = false;
      if (s.v) {
        if (s.bomb) s.v.y -= 16 * dt; p.addScaledVector(s.v, dt);
        boom = p.y <= ground(p.x, p.z) || boxes.some(b => p.y < b.top && Math.abs(p.x - b.x) < b.w && Math.abs(p.z - b.z) < b.d) || (!s.bomb && targets().some(t => p.distanceTo(t.p) < 3.5));
        if (!s.bomb) A.burst(p, 1, 1, 0.5, 0.2, 1);
      }
      if (boom) explode(p.clone(), s.bomb ? 9 : 8, s.bomb ? 28 : GUNS[3].dmg, !s.bomb);
      if (boom || s.t <= 0) { S.remove(s.m); if (s.m.isLine) { s.m.geometry.dispose(); s.m.material.dispose(); } shots.splice(i, 1); }
    }
    threats(dt);
    if (near(A.P.pos, { x: HOSP.x, z: HOSP.z + 8 }, 14) && !A.P.dead) A.P.hp = Math.min(A.P.maxHp, A.P.hp + 25 * dt);
    const v = !veh && nearVehicle(), text = (wanted ? '★'.repeat(wanted) + ' ' : '') + (veh ? 'E: exit · ' + Math.round(Math.abs(veh.sp) * 3.6) + ' km/h · armour ' + Math.ceil(veh.hp) : v ? 'E: take the ' + v.type : GUNS[weapon].n);
    if (prompt.textContent !== text) prompt.textContent = text;
  }

  /* ---------- setup ---------- */
  function ui() {
    const el = (tag, css, text, fn) => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; if (fn) { e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); fn(); }); } document.body.appendChild(e); return e; };
    prompt = el('div', 'position:absolute;left:50%;top:52px;transform:translateX(-50%);color:#fff;font-weight:800;text-shadow:0 1px 4px #000;pointer-events:none;white-space:nowrap', '');
    const css = 'position:absolute;right:16px;border:2px solid #fff7;border-radius:999px;background:#0008;color:#fff;font-weight:800;padding:9px 14px;touch-action:none;';
    wbtn = el('button', css + 'bottom:250px', GUNS[0].n, cycle); el('button', css + 'bottom:202px', '🚗 Enter / exit', use);
    addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyE') use(); if (e.code === 'KeyG' || e.code === 'KeyR') cycle(); });
    for (const [id, k] of [['bJump', 'up'], ['bRoll', 'down']]) { const b = document.getElementById(id); b.addEventListener('touchstart', () => A.IN[k] = true); for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, () => A.IN[k] = false); }
  }
  G.city = {
    boxes, units, cars,
    init(api) {
      A = api; S = G.scene; winMat = []; lampMat = M(0xfff1c0, { emissive: 0xffcc66 });
      const base = G.world.collide;
      G.world.collide = (p, r) => {
        base(p, r);
        for (const b of boxes) { if (p.y > b.top) continue; const dx = p.x - b.x, dz = p.z - b.z, ox = b.w + r - Math.abs(dx), oz = b.d + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += dx < 0 ? -ox : ox; else p.z += dz < 0 ? -oz : oz; } }
      };
      buildCity(); fleet(); ui();
      for (let i = 0; i < (G.qname === 'low' ? 18 : 40); i++) ped();
      for (const [x, z] of [[-325, 70], [-325, 165], [-365, 120], [-280, 120]]) person('soldier', x, z).post = true;
    },
    update, drive, use, cycle,
    fire() { if (!weapon) return false; shoot(); return true; },
    held() { if ((veh || weapon === 2) && A.IN.hold) shoot(); },
    camDist() { return !veh ? 0 : veh.type === 'plane' ? 22 : veh.type === 'heli' ? 17 : 11; },
    blocked(p) { return boxes.some(b => p.y < b.top && Math.abs(p.x - b.x) < b.w + 0.4 && Math.abs(p.z - b.z) < b.d + 0.4); },
    reset() { wanted = 0; leave(true); },
    respawn() { A.P.pos.set(HOSP.x, ground(HOSP.x, HOSP.z + 10), HOSP.z + 10); A.msg('Patched up at City Hospital', 2.4); },
    mini(ctx, s, W) {
      const at = p => [W / 2 + (p.x - A.P.pos.x) * s, W / 2 + (p.z - A.P.pos.z) * s];
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
      for (const r of ROADS) { ctx.beginPath(); r.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](...at({ x, z }))); ctx.stroke(); }
      for (const u of units) if (u.kind !== 'ped' && !u.dead) { ctx.fillStyle = '#48f'; ctx.fillRect(...at(u.pos), 5, 5); }
      ctx.font = '18px sans-serif';
      for (const [t, x, z] of [['🏥', HOSP.x, HOSP.z], ['✈️', 330, 80], ['🪖', -340, 120], ['🏙️', CITY.x, CITY.z]]) ctx.fillText(t, ...at({ x, z }));
    },
  };
})();
