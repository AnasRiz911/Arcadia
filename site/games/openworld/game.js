'use strict';
/* Arcadia Wilds: player, combat, enemies, crystal shards, particles, HUD, input and the main loop. */
(function () {
  const V3 = THREE.Vector3, $ = id => document.getElementById(id);
  const WR = typeof WORLD_R !== 'undefined' ? WORLD_R : 950;
  const P = G.player = { pos: new V3(0, 7, 0), vy: 0, vx: 0, vz: 0, face: 0, hp: 100, maxHp: 100, st: 100, maxSt: 100, lvl: 1, xp: 0, gold: 0, kills: 0,
    grounded: true, swim: false, atkT: 0, atkHit: false, combo: 0, comboT: 0, roll: 0, rollDir: new V3(), inv: 0, dead: false, deadT: 0, regenT: 0, stT: 0, shards: 0 };
  const cam = { yaw: 0.4, pitch: 0.46, dist: 7.5, pos: new V3() };
  const IN = { mx: 0, my: 0, sprint: false, atk: false, dodge: false, jump: false, lx: 0, ly: 0 };
  const ents = G.ents = [], orbs = [], shards = [];
  let running = false, paused = true, last = 0, spawnT = 0, saveT = 0, msgT = 0, hurtT = 0, shake = 0, scale = 1, hero, slash, parts, pLife = [], pVel = [], pCursor = 0, mini, miniCtx, miniBase;

  /* ---------- helpers ---------- */
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: true, roughness: 0.85 }, o || {}));
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x || 0, y || 0, z || 0); b.castShadow = true; return b; };
  const msg = (t, ms) => { const e = $('msg'); e.textContent = t; e.classList.add('on'); msgT = ms || 2.6; };
  G.say = msg;
  const xpNeed = l => Math.round(60 * Math.pow(l, 1.35));
  const dmgMul = () => 1 + 0.14 * (P.lvl - 1);

  /* ---------- particles ---------- */
  function initParts() {
    const N = 160, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(-9999), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    parts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.32, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    parts.frustumCulled = false; G.scene.add(parts); for (let i = 0; i < N; i++) { pLife.push(0); pVel.push(new V3()); }
  }
  function burst(p, n, r, g, b, spd) {
    const pos = parts.geometry.attributes.position, col = parts.geometry.attributes.color;
    for (let i = 0; i < n; i++) { const k = pCursor++ % pLife.length; pLife[k] = 0.5 + Math.random() * 0.5; pos.setXYZ(k, p.x, p.y, p.z); col.setXYZ(k, r, g, b);
      pVel[k].set((Math.random() - 0.5) * spd, Math.random() * spd * 0.9, (Math.random() - 0.5) * spd); }
  }
  function updParts(dt) {
    const pos = parts.geometry.attributes.position; let any = false;
    for (let k = 0; k < pLife.length; k++) { if (pLife[k] <= 0) continue; pLife[k] -= dt; any = true; if (pLife[k] <= 0) { pos.setXYZ(k, 0, -9999, 0); continue; }
      pVel[k].y -= 9 * dt; pos.setXYZ(k, pos.getX(k) + pVel[k].x * dt, pos.getY(k) + pVel[k].y * dt, pos.getZ(k) + pVel[k].z * dt); }
    if (any) pos.needsUpdate = true;
  }

  /* ---------- hero ---------- */
  function buildHero() {
    const g = new THREE.Group(), skin = mat(0xf0c8a0), tun = mat(0x2f7fd0), dark = mat(0x3a2d26), steel = mat(0xdfe6ee, { metalness: 0.6, roughness: 0.35 });
    g.add(box(0.7, 0.8, 0.4, tun, 0, 1.15, 0)); const head = box(0.42, 0.42, 0.42, skin, 0, 1.78, 0); g.add(head); g.add(box(0.46, 0.18, 0.46, mat(0x6b3b1e), 0, 1.98, -0.02));
    g.add(box(0.5, 0.7, 0.07, mat(0xc0392b), 0, 1.1, -0.26));            // cape
    const mkLeg = x => { const p = new THREE.Group(); p.position.set(x, 0.8, 0); p.add(box(0.26, 0.8, 0.28, dark, 0, -0.4, 0)); g.add(p); return p; };
    hero = { g, legL: mkLeg(-0.18), legR: mkLeg(0.18), armL: new THREE.Group(), armR: new THREE.Group() };
    hero.armL.position.set(-0.47, 1.5, 0); hero.armL.add(box(0.2, 0.7, 0.22, tun, 0, -0.32, 0)); g.add(hero.armL);
    hero.armR.position.set(0.47, 1.5, 0); hero.armR.add(box(0.2, 0.7, 0.22, tun, 0, -0.32, 0));
    const sw = new THREE.Group(); sw.position.set(0, -0.62, 0.1); sw.rotation.x = Math.PI / 2; sw.add(box(0.1, 0.1, 0.34, dark, 0, 0, 0)); sw.add(box(0.34, 0.07, 0.07, dark, 0, 0, 0.17)); sw.add(box(0.07, 0.04, 1.15, steel, 0, 0, 0.8));
    hero.armR.add(sw); g.add(hero.armR); { const R = G.rig && G.rig.make('player', { anim: true }), m = R || G.human({ top: 0x2f4156, pants: 0x3b3f4a, skin: 0xb9825c, hair: 0x1c130d, shoe: 0xe8e8e8 }); g.clear(); if (R) { R.keep = true; hero.rig = G.heroRig = R; } else m.g.scale.setScalar(1.18); g.add(m.g); [hero.legL, hero.legR] = m.legs; [hero.armL, hero.armR] = m.arms; } G.scene.add(g);
    slash = new THREE.Mesh(new THREE.RingGeometry(1.2, 3.3, 24, 1, -0.9, 1.8), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    slash.rotation.x = -Math.PI / 2; G.scene.add(slash);
  }

  /* ---------- enemies ---------- */
  const TYPES = {
    wolf:   { hp: 30, spd: 8.6, dmg: 9, rng: 1.7, cd: 1.0, xp: 12, detect: 34, scale: 1, col: 0x7d7f86 },
    bandit: { hp: 62, spd: 5.0, dmg: 15, rng: 2.3, cd: 1.5, xp: 26, detect: 28, scale: 1, col: 0x8f3b2b },
    brute:  { hp: 170, spd: 3.9, dmg: 30, rng: 3.0, cd: 2.1, xp: 80, detect: 30, scale: 1.65, col: 0x5a3a6b },
  };
  function buildEnemy(type) {
    const T = TYPES[type], g = new THREE.Group(), m = mat(T.col), d = mat(0x2a2a2e), skin = mat(0xc9a07c), eye = new THREE.MeshBasicMaterial({ color: type === 'brute' ? 0xff4d4d : 0xffd24d });
    const legs = []; queueMicrotask(() => G.smooth(g));
    if (type === 'wolf') {
      g.add(box(0.7, 0.62, 1.4, m, 0, 0.85, 0)); g.add(box(0.5, 0.5, 0.55, m, 0, 1.05, 0.95)); g.add(box(0.26, 0.2, 0.34, d, 0, 0.96, 1.3)); g.add(box(0.14, 0.3, 0.14, m, -0.15, 1.4, 0.88)); g.add(box(0.14, 0.3, 0.14, m, 0.15, 1.4, 0.88));
      g.add(box(0.16, 0.16, 0.7, m, 0, 1.0, -0.95).rotateX(0.5)); g.add(box(0.07, 0.07, 0.04, eye, -0.14, 1.13, 1.25)); g.add(box(0.07, 0.07, 0.04, eye, 0.14, 1.13, 1.25));
      for (const [x, z] of [[-0.25, 0.5], [0.25, 0.5], [-0.25, -0.5], [0.25, -0.5]]) { const l = new THREE.Group(); l.position.set(x, 0.6, z); l.add(box(0.16, 0.6, 0.16, d, 0, -0.3, 0)); g.add(l); legs.push(l); }
    } else {
      g.add(box(0.78, 0.9, 0.46, m, 0, 1.2, 0)); g.add(box(0.44, 0.44, 0.44, skin, 0, 1.88, 0)); g.add(box(0.5, 0.22, 0.5, d, 0, 2.1, 0));
      g.add(box(0.07, 0.07, 0.04, eye, -0.1, 1.92, 0.23)); g.add(box(0.07, 0.07, 0.04, eye, 0.1, 1.92, 0.23));
      for (const x of [-0.2, 0.2]) { const l = new THREE.Group(); l.position.set(x, 0.8, 0); l.add(box(0.28, 0.8, 0.3, d, 0, -0.4, 0)); g.add(l); legs.push(l); }
      const arm = new THREE.Group(); arm.position.set(0.52, 1.55, 0); arm.add(box(0.22, 0.75, 0.24, m, 0, -0.34, 0));
      const club = type === 'brute' ? box(0.34, 1.5, 0.34, mat(0x4a3526), 0, -1.0, 0.25) : box(0.12, 1.0, 0.12, mat(0x6b4a2e), 0, -0.9, 0.25); arm.add(club); arm.rotation.x = -0.3; g.add(arm); g.userData.arm = arm;
      g.add(box(0.2, 0.7, 0.24, m, -0.52, 1.2, 0));
    }
    g.scale.setScalar(T.scale); g.userData.legs = legs;
    const bar = new THREE.Group(), bg = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthTest: false, fog: false })),
      fg = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.09), new THREE.MeshBasicMaterial({ color: 0xff5a4d, depthTest: false, fog: false }));
    fg.position.z = 0.01; bg.renderOrder = 20; fg.renderOrder = 21; bar.add(bg, fg); bar.position.y = (type === 'wolf' ? 1.9 : 2.7) * T.scale; bar.visible = false; g.add(bar); g.userData.bar = bar; g.userData.fg = fg;
    return g;
  }
  function spawnEnemy(type, x, z, guard) {
    const T = TYPES[type], g = buildEnemy(type), lv = 1 + Math.floor(Math.hypot(x, z) / 260), e = { type, T, g, hp: T.hp * (1 + 0.18 * (lv - 1)) * (1 + 0.25 * ((G.level || 1) - 1)), max: T.hp * (1 + 0.18 * (lv - 1)) * (1 + 0.25 * ((G.level || 1) - 1)), lv,
      pos: new V3(x, terrainH(x, z), z), vx: 0, vz: 0, face: Math.random() * 6.28, atkT: 0, wind: 0, hurt: 0, dying: 0, wander: Math.random() * 6, wdir: Math.random() * 6.28, guard: guard === undefined ? -1 : guard, phase: Math.random() * 6 };
    g.position.copy(e.pos); G.scene.add(g); ents.push(e); return e;
  }
  function killEnemy(e) {
    e.dying = 0.6; P.kills++; P.xp += e.T.xp * (1 + 0.1 * (e.lv - 1)); const o = e.pos.clone(); o.y += 1;
    burst(o, 26, 1, 0.55, 0.2, 7); beep(180, 0.12);
    const n = e.type === 'brute' ? 6 : e.type === 'bandit' ? 3 : 2; for (let i = 0; i < n; i++) dropOrb(e.pos.x + (Math.random() - 0.5) * 2, e.pos.z + (Math.random() - 0.5) * 2, Math.random() < 0.28 ? 'heal' : 'gold');
    while (P.xp >= xpNeed(P.lvl)) { P.xp -= xpNeed(P.lvl); P.lvl++; P.maxHp += 15; P.maxSt += 6; P.hp = P.maxHp; msg('LEVEL ' + P.lvl + '!  Stronger and healthier', 3); burst(P.pos.clone().setY(P.pos.y + 1), 50, 1, 0.9, 0.3, 9); beep(660, 0.2); }
    save();
  }
  function hurtEnemy(e, dmg, kx, kz) {
    if (e.dying) return; e.hp -= dmg; e.hurt = 0.18; e.vx += kx; e.vz += kz; e.g.userData.bar.visible = true;
    const p = e.pos.clone(); p.y += 1.2; burst(p, 10, 1, 0.9, 0.7, 6); beep(300 + Math.random() * 120, 0.05); buzz(12); shake = Math.max(shake, 0.12);
    if (e.hp <= 0) killEnemy(e);
  }
  function removeEnemy(e) { G.scene.remove(e.g); e.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1); }

  function updEnemy(e, dt) {
    const g = e.g, T = e.T;
    if (e.dying) { e.dying -= dt; g.rotation.z = Math.min(1.5, g.rotation.z + dt * 4); g.position.y = e.pos.y - (0.6 - e.dying) * 0.5; if (e.dying <= 0) removeEnemy(e); return; }
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz), det = T.detect * (1 + 0.4 * G.night) * (P.swim ? 0.5 : 1);
    let mx = 0, mz = 0, sp = 0;
    if (!P.dead && d < det) {
      const ang = Math.atan2(dx, dz); e.face += angDiff(e.face, ang) * Math.min(1, dt * 9);
      if (d > T.rng * 0.85) { mx = dx / d; mz = dz / d; sp = T.spd; if (e.type === 'wolf' && d < 9) sp *= 1.15; } 
      if (e.wind > 0) { e.wind -= dt; sp = 0; if (g.userData.arm) g.userData.arm.rotation.x = -2.2 + (0.35 - e.wind) * 7; 
        if (e.wind <= 0) { e.atkT = T.cd; if (d < T.rng * 1.35 && P.inv <= 0) hurtPlayer(T.dmg * (1 + 0.15 * (e.lv - 1)) * (1 + 0.12 * ((G.level || 1) - 1)), dx / d, dz / d); } }
      else if (d <= T.rng && e.atkT <= 0) { e.wind = e.type === 'brute' ? 0.55 : 0.35; }
      e.atkT -= dt;
    } else { e.wander -= dt; if (e.wander < 0) { e.wander = 2 + Math.random() * 4; e.wdir = Math.random() * 6.28; e.idle = Math.random() < 0.4; }
      if (!e.idle) { mx = Math.sin(e.wdir); mz = Math.cos(e.wdir); sp = T.spd * 0.28; e.face += angDiff(e.face, e.wdir) * Math.min(1, dt * 4); } }
    e.vx = damp(e.vx, mx * sp, 10, dt); e.vz = damp(e.vz, mz * sp, 10, dt);
    const nx = e.pos.x + e.vx * dt, nz = e.pos.z + e.vz * dt, nh = terrainH(nx, nz);
    if (nh > 0.4 && slopeAt(nx, nz) < 1.3) { e.pos.x = nx; e.pos.z = nz; } else { e.vx *= 0.5; e.vz *= 0.5; e.wander = 0; }
    for (const o of ents) if (o !== e && !o.dying) { const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz); if (od < 1.3 && od > 0.01) { e.pos.x += ox / od * (1.3 - od) * 0.5; e.pos.z += oz / od * (1.3 - od) * 0.5; } }
    G.world.collide(e.pos, 0.6); e.pos.y = damp(e.pos.y, terrainH(e.pos.x, e.pos.z), 14, dt);
    g.position.copy(e.pos); g.rotation.y = e.face; e.phase += dt * Math.hypot(e.vx, e.vz) * 1.6;
    const lg = g.userData.legs; for (let i = 0; i < lg.length; i++) lg[i].rotation.x = Math.sin(e.phase + (i % 2 ? Math.PI : 0)) * 0.7;
    if (g.userData.arm && e.wind <= 0) g.userData.arm.rotation.x = -0.3 + Math.sin(e.phase) * 0.15;
    e.hurt -= dt; g.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setRGB(e.hurt > 0 ? 0.6 : 0, e.hurt > 0 ? 0.15 : 0, 0); });
    const bar = g.userData.bar; if (bar.visible) { bar.quaternion.copy(G.camera.quaternion); g.userData.fg.scale.x = Math.max(0.001, e.hp / e.max); g.userData.fg.position.x = -0.62 * (1 - e.hp / e.max); if (d > 40) bar.visible = false; }
  }

  /* ---------- loot ---------- */
  const orbGeo = new THREE.IcosahedronGeometry(0.28, 0), orbMats = { gold: new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false }), heal: new THREE.MeshBasicMaterial({ color: 0x59f08a, fog: false }) };
  function dropOrb(x, z, type) { if (orbs.length > 70) { const o = orbs.shift(); G.scene.remove(o.m); } const m = new THREE.Mesh(orbGeo, orbMats[type]); m.position.set(x, terrainH(x, z) + 0.8, z); G.scene.add(m);
    orbs.push({ m, type, t: 60, vy: 4 + Math.random() * 2, y: m.position.y, ph: Math.random() * 6 }); }
  function updOrbs(dt) {
    for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.t -= dt; o.ph += dt * 4; const gy = terrainH(o.m.position.x, o.m.position.z) + 0.8;
      o.vy -= G.GRAVITY * dt; o.y += o.vy * dt; if (o.y < gy) { o.y = gy; o.vy = 0; } o.m.position.y = o.y + Math.sin(o.ph) * 0.1; o.m.rotation.y += dt * 3;
      const dx = P.pos.x - o.m.position.x, dz = P.pos.z - o.m.position.z, dy = P.pos.y + 1 - o.m.position.y, d = Math.hypot(dx, dy, dz);
      if (d < 6 && !P.dead) { const k = (7 + (6 - d) * 3) * dt / Math.max(d, 0.1); o.m.position.x += dx * k; o.m.position.z += dz * k; o.y += dy * k; }
      if (d < 1.2 && !P.dead) { if (o.type === 'gold') { P.gold += 5 + Math.floor(Math.random() * 6); beep(880, 0.05); } else { P.hp = Math.min(P.maxHp, P.hp + 22); beep(520, 0.08); buzz(8); } burst(o.m.position, 6, o.type === 'gold' ? 1 : 0.3, o.type === 'gold' ? 0.85 : 1, 0.3, 3); G.scene.remove(o.m); orbs.splice(i, 1); }
      else if (o.t <= 0) { G.scene.remove(o.m); orbs.splice(i, 1); } }
  }

  /* ---------- crystal shards ---------- */
  function placeShards() {
    const r = mulberry32(777); const out = [];
    for (let tries = 0; tries < 4000 && out.length < 7; tries++) { const a = r() * 6.283, d = 160 + r() * 524   /* shards stay near the city */, x = Math.cos(a) * d, z = Math.sin(a) * d, h = terrainH(x, z);
      if (G.inZone(x, z, 30) || h < 4 || h > 75 || slopeAt(x, z) > 0.5) continue; if (out.some(s => Math.hypot(s.x - x, s.z - z) < 230)) continue; out.push({ x, z, h }); }
    out.forEach((s, i) => { const got = (G.save.shards || [])[i]; const g = new THREE.Group(), core = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: 0x66f0ff, emissive: 0x22c8ff, emissiveIntensity: 2.2, flatShading: true }));
      core.scale.y = 1.7; core.position.y = 3; g.add(core);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.6, 150, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x66f0ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); beam.position.y = 75; g.add(beam);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 6, 24), new THREE.MeshBasicMaterial({ color: 0x99f6ff, fog: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
      g.position.set(s.x, s.h, s.z); g.visible = !got; G.scene.add(g); shards.push({ x: s.x, z: s.z, h: s.h, g, core, got: !!got, summoned: false, i }); });
    G.poiNear = (x, z, m) => shards.some(s => Math.hypot(s.x - x, s.z - z) < 7 + m);
    P.shards = shards.filter(s => s.got).length;
  }
  function updShards(dt) {
    let near = null, nd = 1e9;
    for (const s of shards) { if (s.got) continue; s.core.rotation.y += dt * 1.4; s.core.position.y = 3 + Math.sin(G.uTime.value * 2 + s.i) * 0.3;
      const d = Math.hypot(P.pos.x - s.x, P.pos.z - s.z); if (d < nd) { nd = d; near = s; }
      if (d < 55 && !s.summoned) { s.summoned = true; const n = 3 + Math.floor(s.i / 2) + Math.floor(((G.level || 1) - 1) / 3); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + Math.random(), r = 12 + Math.random() * 6; spawnEnemy(k === 0 && s.i >= 2 ? 'brute' : (k % 3 === 2 ? 'wolf' : 'bandit'), s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, s.i); } msg('Guardians surround the crystal!', 3); beep(120, 0.3); }
      if (d < 3.2 && !P.dead) { if (ents.some(e => e.guard === s.i && !e.dying)) { if (msgT <= 0) msg('Defeat the guardians first', 1.6); } else { s.got = true; s.g.visible = false; P.shards++; burst(new V3(s.x, s.h + 3, s.z), 80, 0.4, 0.95, 1, 12); beep(988, 0.4); buzz(60); P.hp = P.maxHp; P.st = P.maxSt;
        if (P.shards >= 7 && !G.won) { G.won = 1; setTimeout(() => LV.pass('All 7 shards restored'), 2800); } msg(P.shards >= 7 ? 'ALL SHARDS RESTORED. The Wilds are saved!' : 'Shard restored  ' + P.shards + ' / 7', 4); save(); } } }
    G.nearShard = near; G.nearShardD = nd;
  }

  /* ---------- player ---------- */
  function hurtPlayer(d, nx, nz) {
    if (G.god || P.dead || P.inv > 0) return; P.hp -= d; P.inv = 0.45; P.regenT = 6; hurtT = 0.35; if (hero && hero.rig && hero.rig.anim) hero.rig.once('hit', 0.38); shake = 0.3; P.vx += nx * 7; P.vz += nz * 7; burst(P.pos.clone().setY(P.pos.y + 1.2), 12, 1, 0.2, 0.2, 6); beep(110, 0.12); buzz(40);
    if (P.hp <= 0) { P.hp = 0; P.dead = true; P.deadT = 3.2; P.gold = Math.floor(P.gold * 0.75); $('dead').classList.add('on'); }
  }
  function respawn() { P.dead = false; P.hp = P.maxHp; P.st = P.maxSt; P.pos.set(0, terrainH(0, 0), 0); P.vx = P.vz = P.vy = 0; for (const e of [...ents]) if (e.guard < 0) removeEnemy(e); $('dead').classList.remove('on'); G.city.respawn(); }
  function nearestEnemy(range) { let b = null, bd = range; for (const e of ents) { if (e.dying) continue; const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (d < bd) { bd = d; b = e; } } return b; }
  function startAttack() {
    if (P.atkT > 0.12 || P.roll > 0 || P.dead || P.st < 7) return; P.combo = P.comboT > 0 ? P.combo % 3 + 1 : 1; P.comboT = 0.9; P.atkT = P.combo === 3 ? 0.55 : 0.4; P.atkHit = false; P.st -= 7; P.stT = 0.7; if (hero && hero.rig && hero.rig.anim) hero.rig.once('attack', P.atkT);
    const t = nearestEnemy(7); if (t) { P.face = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z); } P.vx += Math.sin(P.face) * 4.5; P.vz += Math.cos(P.face) * 4.5; beep(P.combo === 3 ? 240 : 360, 0.06);
  }
  function doHit() {
    P.atkHit = true; const dmg = (P.combo === 3 ? 34 : 19) * dmgMul(), fx = Math.sin(P.face), fz = Math.cos(P.face); let hit = 0;
    for (const e of ents) { if (e.dying) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 3.7 + (e.T.scale - 1) * 0.8) continue; if (d > 0.9 && (dx * fx + dz * fz) / d < 0.3) continue; hurtEnemy(e, dmg * (0.9 + Math.random() * 0.2), dx / d * (P.combo === 3 ? 12 : 6), dz / d * (P.combo === 3 ? 12 : 6)); hit++; }
    slash.position.set(P.pos.x, P.pos.y + 1.1, P.pos.z); slash.rotation.z = -P.face + Math.PI / 2; slash.material.opacity = 0.85; slash.userData.t = 0.22; if (hit) { P.stT = 0.4; P.st = Math.min(P.maxSt, P.st + 4); }
  }
  function startRoll() {
    if (P.roll > 0 || P.dead || P.st < 20) return; P.st -= 20; P.stT = 0.9; P.roll = 0.42; P.inv = 0.42; let dx = IN.dx, dz = IN.dz; if (!dx && !dz) { dx = Math.sin(P.face); dz = Math.cos(P.face); } const l = Math.hypot(dx, dz); P.rollDir.set(dx / l, 0, dz / l); P.face = Math.atan2(dx, dz); beep(200, 0.08);
  }
  function updPlayer(dt) {
    if (P.dead) { G.city.reset(); hero.g.visible = true; P.deadT -= dt; hero.g.rotation.z = Math.min(1.5, hero.g.rotation.z + dt * 3); if (P.deadT <= 0) { hero.g.rotation.z = 0; respawn(); } return; }
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw); let ix = IN.mx, iy = IN.my; const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    IN.dx = -sy * iy + cy * ix; IN.dz = -cy * iy - sy * ix; const mag = Math.min(1, il);
    if (IN.atk) { IN.atk = false; if (!G.city.fire()) startAttack(); } if (IN.dodge) { IN.dodge = false; startRoll(); }
    const h = G.groundAt(P.pos.x, P.pos.z, P.pos.y); P.swim = h < -0.45; let spd = P.swim ? 3.6 : 6.4; const wantSprint = IN.sprint && mag > 0.1 && !P.swim && P.st > 1 && P.atkT <= 0;
    if (wantSprint) { spd = 10.4; P.st -= 15 * dt; P.stT = 0.6; } if (P.atkT > 0) spd *= 0.35;
    let tx = IN.dx * spd * mag, tz = IN.dz * spd * mag;
    if (P.roll > 0) { P.roll -= dt; tx = P.rollDir.x * 15; tz = P.rollDir.z * 15; P.vx = tx; P.vz = tz; }
    else { P.vx = damp(P.vx, tx, P.grounded || P.swim ? 12 : 3, dt); P.vz = damp(P.vz, tz, P.grounded || P.swim ? 12 : 3, dt); if (mag > 0.1 && P.atkT <= 0) P.face += angDiff(P.face, Math.atan2(IN.dx, IN.dz)) * Math.min(1, dt * 14); }
    if (IN.jump) { IN.jump = false; if (P.grounded && !P.swim && P.roll <= 0 && P.st >= 8) { P.vy = 8.4; P.grounded = false; P.st -= 8; P.stT = 0.6; beep(520, 0.05); } }
    const limit = p => { G.world.collide(p, 0.5); const rr = Math.hypot(p.x, p.z); if (rr > WR * 0.97) { p.x *= WR * 0.97 / rr; p.z *= WR * 0.97 / rr; } };
    if (G.phys && G.phys.loaded) G.phys.move(P, dt, limit, v => { P.hp -= Math.min(30, (v - 14) * 3); if (P.hp <= 0) hurtPlayer(1, 0, 0); });
    else {
    const ox = P.pos.x, oz = P.pos.z; P.pos.x += P.vx * dt; P.pos.z += P.vz * dt;
    const nh = G.groundAt(P.pos.x, P.pos.z, P.pos.y); if (P.grounded && nh - h > 0.55 * Math.max(0.016, dt) * 60 && slopeAt(P.pos.x, P.pos.z) > 1.15) { P.pos.x = ox; P.pos.z = oz; P.vx = P.vz = 0; }
    limit(P.pos);
    const gy = Math.max(G.groundAt(P.pos.x, P.pos.z, P.pos.y), P.swim ? -0.7 + Math.sin(G.uTime.value * 2) * 0.08 : -99);
    P.vy -= 24 * dt; P.pos.y += P.vy * dt; if (P.pos.y <= gy) { P.pos.y = gy; if (P.vy < -14) { P.hp -= Math.min(30, (-P.vy - 14) * 3); if (P.hp <= 0) hurtPlayer(1, 0, 0); } P.vy = 0; P.grounded = true; } else if (P.pos.y > gy + 0.15) P.grounded = false;
    }
    if (P.atkT > 0) { P.atkT -= dt; const dur = P.combo === 3 ? 0.55 : 0.4; if (!P.atkHit && P.atkT < dur * 0.62) doHit(); } else P.comboT -= dt;
    P.inv -= dt; P.stT -= dt; P.regenT -= dt;
    if (P.stT <= 0) P.st = Math.min(P.maxSt, P.st + 26 * dt); if (P.regenT <= 0 && P.hp < P.maxHp) P.hp = Math.min(P.maxHp, P.hp + 2.2 * dt);
    // animation
    const sp = Math.hypot(P.vx, P.vz), ph = G.uTime.value * (6 + sp * 0.7), sw = Math.min(1, sp / 6);
    hero.g.position.copy(P.pos); hero.g.rotation.y = P.face; hero.g.rotation.x = P.roll > 0 ? (0.42 - P.roll) / 0.42 * Math.PI * 2 : 0; hero.g.position.y += P.roll > 0 ? 0.6 : 0;
    hero.legL.rotation.x = Math.sin(ph) * 0.8 * sw; hero.legR.rotation.x = -Math.sin(ph) * 0.8 * sw; hero.armL.rotation.x = -Math.sin(ph) * 0.6 * sw;
    if (P.atkT > 0) { const dur = P.combo === 3 ? 0.55 : 0.4, k = 1 - P.atkT / dur; hero.armR.rotation.x = -2.4 + k * 3.6; hero.armR.rotation.z = P.combo === 2 ? -0.5 : 0.1; } else { hero.armR.rotation.x = Math.sin(ph) * 0.6 * sw; hero.armR.rotation.z = 0; }
    if (P.grounded && !P.swim && P.roll <= 0 && !P.dead) { const run = clamp((Math.hypot(P.vx, P.vz) - 2) / 7, 0, 1); hero.g.rotation.order = 'YXZ'; hero.g.rotation.x = run * 0.24; hero.g.rotation.z = Math.sin(ph) * 0.05 * sw; hero.g.position.y += Math.abs(Math.cos(ph)) * 0.14 * run; hero.legL.rotation.x *= 1 + run * 0.5; hero.legR.rotation.x *= 1 + run * 0.5; }
    if (P.swim) hero.g.position.y -= 0.5;
    if (hero.rig && hero.rig.anim) hero.rig.locomote(sp, { swim: P.swim, air: !P.grounded && !P.swim && P.roll <= 0, vy: P.vy, aim: G.city.aiming && G.city.aiming() });
  }
  function updCamera(dt) {
    const tgt = new V3(P.pos.x, P.pos.y + 1.7, P.pos.z), cp = Math.cos(cam.pitch); if (!G.city.camDist()) { tgt.x += Math.cos(cam.yaw) * 0.75; tgt.z -= Math.sin(cam.yaw) * 0.75; } const d = (G.city.camDist() || cam.dist * 0.72) * (P.swim ? 1.15 : 1);
    const want = new V3(tgt.x + Math.sin(cam.yaw) * cp * d, tgt.y + Math.sin(cam.pitch) * d, tgt.z + Math.cos(cam.yaw) * cp * d);
    want.y = Math.max(want.y, terrainH(want.x, want.z) + 1.0, 0.8); const rd = G.city.ride(), lag = rd && rd.type !== 'heli' && rd.type !== 'plane' ? 10 : 18; cam.pos.x = damp(cam.pos.x, want.x, lag, dt); cam.pos.y = damp(cam.pos.y, want.y, lag, dt); cam.pos.z = damp(cam.pos.z, want.z, lag, dt);   // gentle chase lag on the road
    { const c0 = G.camera; G.baseFov = G.baseFov || c0.fov; const fast = rd ? Math.min(1, Math.abs(rd.sp) / (rd.type === 'plane' ? 60 : 45)) : 0, fov = damp(c0.fov, G.baseFov + fast * 14, 3, dt); if (Math.abs(fov - c0.fov) > 0.02) { c0.fov = fov; c0.updateProjectionMatrix(); } }   // wider view at speed
    const c = G.camera; c.position.copy(cam.pos); for (let k = 0; k < 12 && G.city.blocked(c.position); k++) c.position.lerp(tgt, 0.2); if (shake > 0) { shake -= dt; c.position.x += (Math.random() - 0.5) * shake; c.position.y += (Math.random() - 0.5) * shake; } c.lookAt(tgt); G.focus = P.pos; const L = G.plights[0]; L.position.set(P.pos.x, P.pos.y + 2.4, P.pos.z); L.intensity = 70 * G.night;
  }

  /* ---------- spawning ---------- */
  function cull() { for (const e of [...ents]) if (e.guard < 0 && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) > 190) removeEnemy(e); }

  /* ---------- HUD ---------- */
  const MAP_N = 440;
  function buildMini() {
    miniBase = document.createElement('canvas'); miniBase.width = miniBase.height = MAP_N; const c = miniBase.getContext('2d'), im = c.createImageData(MAP_N, MAP_N);
    for (let j = 0; j < MAP_N; j++) for (let i = 0; i < MAP_N; i++) { const x = (i / MAP_N - 0.5) * WR * 2.2, z = (j / MAP_N - 0.5) * WR * 2.2, h = G.terrainRaw(x, z); let r, g, b;
      if (h < -3) { r = 20; g = 62; b = 96; } else if (h < 0) { r = 52; g = 130; b = 150; } else if (h < 3) { r = 214; g = 198; b = 140; } else if (G.dryAt(x, z) > 0.5) { r = 206; g = 170; b = 110; } else if (G.farmAt(x, z) > 0.5) { r = 176; g = 168; b = 72; } else if (h < 34) { const f = forestAt(x, z); r = 90 - f * 40; g = 160 - f * 50; b = 60 - f * 20; } else if (h < 70) { r = 128; g = 120; b = 110; } else { r = 240; g = 244; b = 248; }
      const k = (j * MAP_N + i) * 4; im.data[k] = r; im.data[k + 1] = g; im.data[k + 2] = b; im.data[k + 3] = 255; }
    c.putImageData(im, 0, 0); mini = $('mini'); miniCtx = mini.getContext('2d');
  }
  function drawMini() {
    const W = mini.width, R = 330, s = W / (R * 2), ctx = miniCtx; ctx.clearRect(0, 0, W, W); ctx.save(); ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2, 0, 6.283); ctx.clip();
    const px = (P.pos.x / (WR * 2.2) + 0.5) * MAP_N, pz = (P.pos.z / (WR * 2.2) + 0.5) * MAP_N, sw = R / (WR * 2.2) * MAP_N; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(miniBase, px - sw, pz - sw, sw * 2, sw * 2, 0, 0, W, W); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, 0, W, W);
    for (const e of ents) { if (e.dying) continue; const x = W / 2 + (e.pos.x - P.pos.x) * s, y = W / 2 + (e.pos.z - P.pos.z) * s; if (Math.hypot(x - W / 2, y - W / 2) < W / 2 - 3) { ctx.fillStyle = '#ff5a4d'; ctx.fillRect(x - 2, y - 2, 4, 4); } }
    for (const sh of shards) { if (sh.got) continue; let x = (sh.x - P.pos.x) * s, y = (sh.z - P.pos.z) * s; const l = Math.hypot(x, y), m = W / 2 - 9; if (l > m) { x *= m / l; y *= m / l; } ctx.fillStyle = '#66f0ff'; ctx.beginPath(); ctx.moveTo(W / 2 + x, W / 2 + y - 6); ctx.lineTo(W / 2 + x + 5, W / 2 + y); ctx.lineTo(W / 2 + x, W / 2 + y + 6); ctx.lineTo(W / 2 + x - 5, W / 2 + y); ctx.fill(); }
    G.city.mini(ctx, s, W); G.nav && G.nav.mini(ctx, s, W); ctx.restore(); ctx.save(); ctx.translate(W / 2, W / 2); ctx.rotate(-P.face + Math.PI); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  let hudT = 0;
  function updHud(dt) {
    hudT -= dt; if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').classList.remove('on'); } $('vig').style.opacity = Math.max(0, hurtT) * 1.6 + (P.hp / P.maxHp < 0.3 ? 0.25 : 0); hurtT -= dt;
    if (hudT > 0) return; hudT = 0.06;
    $('hp').style.width = P.hp / P.maxHp * 100 + '%'; $('st').style.width = P.st / P.maxSt * 100 + '%'; $('xp').style.width = P.xp / xpNeed(P.lvl) * 100 + '%'; $('hpt').textContent = Math.ceil(P.hp) + ' / ' + P.maxHp;
    $('lvl').textContent = 'Lv ' + P.lvl; $('gold').textContent = '🪙 ' + P.gold; $('clock').textContent = (G.night > 0.5 ? '🌙 ' : '☀️ ') + G.hourText() + ' · World ' + (G.level || 1);
    const s = G.nearShard; $('obj').textContent = P.shards >= 7 ? 'The Wilds are restored. Roam freely.' : s ? 'Nearest shard: ' + Math.round(G.nearShardD) + ' m' : ''; drawMini();
  }

  /* ---------- save ---------- */
  G.save = store.get('wilds', {});
  G.saveNow = () => save();
  function save() { store.set('wilds', { lvl: P.lvl, xp: P.xp, hp: P.maxHp, st: P.maxSt, gold: P.gold, kills: P.kills, shards: shards.map(s => s.got), time: G.time, x: P.pos.x, z: P.pos.z }); }

  /* ---------- input ---------- */
  const keys = {};
  function bindInput() {
    const cv = $('c'), touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; document.body.classList.toggle('touch', touch);
    G.cam = cam; G.WR = WR; G.miniBase = () => miniBase; G.steer = v => { IN.lx = v; upd(); }; G.padIO = { IN, cam };
    const upd = () => { IN.mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + IN.lx; IN.my = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + IN.ly; IN.sprint = !!(keys.ShiftLeft || keys.ShiftRight) || IN.tsprint; };
    addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space') { IN.jump = true; e.preventDefault(); } if (e.code === 'KeyQ') IN.dodge = true; if (e.code === 'KeyJ' || e.code === 'KeyF') IN.atk = true; if (e.code === 'Escape' || e.code === 'KeyP') setPaused(!paused); upd(); });
    addEventListener('keyup', e => { keys[e.code] = false; upd(); });
    cv.addEventListener('mousedown', e => { if (paused) return; if (document.pointerLockElement !== cv) { cv.requestPointerLock && cv.requestPointerLock(); } if (e.button === 0) { IN.atk = IN.hold = true; } if (e.button === 2) IN.dodge = true; });
    addEventListener('mouseup', () => IN.hold = false);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (document.pointerLockElement === cv || (e.buttons & 1 && !touch)) { cam.yaw -= e.movementX * 0.0034; cam.pitch = clamp(cam.pitch + e.movementY * 0.0030, -0.15, 1.15); } });
    addEventListener('wheel', e => { cam.dist = clamp(cam.dist + e.deltaY * 0.005, 4, 13); }, { passive: true });
    // touch: left joystick, right-side look, buttons
    const stick = $('stick'), knob = $('knob'); let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;
    stick.addEventListener('touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
    const mv = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { let dx = (t.clientX - sx) / 48, dy = (t.clientY - sy) / 48; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } IN.lx = dx; IN.ly = -dy; knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; const run = l >= 0.85; if (run && !IN.tsprint && G.controls && G.controls.touch.haptics && navigator.vibrate) navigator.vibrate(8); IN.tsprint = run; stick.classList.toggle('sprint', run); stick.classList.add('held'); stick.style.setProperty('--a', Math.atan2(dx, -dy) + 'rad'); upd(); }
      if (t.identifier === lid) { cam.yaw -= (t.clientX - lx) * 0.0058; cam.pitch = clamp(cam.pitch + (t.clientY - ly) * 0.0045, -0.15, 1.15); lx = t.clientX; ly = t.clientY; } } };
    // floating origin: a thumb landing on the lower part of the joystick's side moves the joystick there
    addEventListener('touchstart', e => {
      const t = e.changedTouches[0], home = stick.getBoundingClientRect();
      if (sid !== null || paused || !home.width || (e.target !== cv && e.target !== $('look'))) return;
      const leftSide = home.left + home.width / 2 < innerWidth / 2;
      if (t.clientY < innerHeight * 0.4 || (leftSide ? t.clientX > innerWidth * 0.42 : t.clientX < innerWidth * 0.58)) return;
      sid = t.identifier; sx = t.clientX; sy = t.clientY;
      Object.assign(stick.style, { left: sx - home.width / 2 + 'px', top: sy - home.height / 2 + 'px', right: 'auto', bottom: 'auto' });
      stick.classList.add('held'); e.preventDefault(); e.stopPropagation();
    }, { capture: true, passive: false });
    const en = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; IN.lx = IN.ly = 0; IN.tsprint = false; knob.style.transform = ''; stick.classList.remove('held', 'sprint'); stick.style.left = stick.style.top = stick.style.right = stick.style.bottom = ''; upd(); } if (t.identifier === lid) lid = null; } };
    addEventListener('touchmove', mv, { passive: true }); addEventListener('touchend', en); addEventListener('touchcancel', en);
    $('look').addEventListener('touchstart', e => { const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; e.preventDefault(); }, { passive: false });
    const btn = (id, f) => $(id).addEventListener('touchstart', e => { e.preventDefault(); f(); }, { passive: false });
    btn('bAtk', () => IN.atk = IN.hold = true); for (const ev of ['touchend', 'touchcancel']) $('bAtk').addEventListener(ev, () => IN.hold = false); btn('bRoll', () => IN.dodge = true); btn('bJump', () => IN.jump = true);
  }

  /* ---------- frame pacing ----------
     Find the display's refresh rate, then keep the whole frame inside one refresh period. When the device cannot keep up it sheds
     work in the least visible order (shadow redraw rate, then resolution, then an even half/third rate) and gives it back when there is headroom. */
  G.hz = 60;
  (function probe() {
    const d = []; let prev = 0;
    const f = t => { if (prev) d.push(t - prev); prev = t; if (d.length < 45) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const hz = 1000 / (d[Math.floor(d.length * 0.2)] || 16.7); let best = 60; for (const o of [30, 48, 60, 72, 90, 100, 120, 144, 165, 240]) if (Math.abs(o - hz) < Math.abs(best - hz)) best = o; G.hz = best; } };
    requestAnimationFrame(f);
  })();
  const gov = G.pace = { t: 0, n: 0, sum: 0, cpu: 0, good: 0, cool: 0, div: 1, shadowSkip: 1, shadowTick: 0, tick: 0, lock: 0 };
  function govern(ft, cpu) {
    gov.t += ft; gov.n++; gov.sum += ft; gov.cpu += cpu;
    if (gov.t < 700) return;
    const avg = gov.sum / gov.n, c = gov.cpu / gov.n, budget = 1000 * gov.div / G.hz;
    gov.t = gov.n = gov.sum = gov.cpu = 0; if (gov.cool > 0) gov.cool--; if (gov.lock > 0) gov.lock--;
    if (avg > budget * 1.2) {                                   // missing the refresh: shed work
      gov.good = 0; const steps = avg > budget * 1.6 ? 2 : 1;
      for (let i = 0; i < steps; i++) {
        if (G.renderer.shadowMap.enabled && gov.shadowSkip < 3) gov.shadowSkip++;
        else if (scale > 0.55) { scale = Math.max(0.55, scale - 0.08); resize(); }
        else if (gov.div < 3 && G.hz / (gov.div + 1) >= 30) { gov.div++; gov.lock = 40; }
      }
      gov.cool = 2;
    } else if (avg < budget * 1.08 && c < budget * 0.7 && gov.cool === 0) {   // headroom: give detail back
      if (++gov.good >= 3) {
        gov.good = 0;
        if (scale < 1) { scale = Math.min(1, scale + 0.05); resize(); }
        else if (gov.shadowSkip > 1) gov.shadowSkip--;
        else if (gov.div > 1 && gov.lock === 0 && c < 1000 * (gov.div - 1) / G.hz * 0.55) gov.div--;
      }
    } else gov.good = 0;
  }
  G.govern = govern;

  /* ---------- lifecycle ---------- */
  function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, G.Q.pr) * scale; G.renderer.setPixelRatio(pr); G.renderer.setSize(w, h, false); if (G.composer) G.composer.setSize(w, h); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }
  function setPaused(p) { paused = p; $('menu').classList.toggle('on', p); if (p && document.pointerLockElement) document.exitPointerLock(); if (!p) { last = performance.now(); $('play').textContent = 'Resume'; } else save(); }
  window.arcadiaBack = () => {   // one layer at a time: Controls panel, map, pause menu, then pause
    if (G.controls && G.controls.back()) return true;
    if (G.mapOpen) { G.nav.show(false); return true; }
    if (!running) return false; setPaused(!paused); return true;
  };
  function frame(now) {
    requestAnimationFrame(frame); if (!running) return;
    gov.tick++; if (gov.div > 1 && gov.tick % gov.div) return;          // even pacing at a fraction of the refresh rate
    const t0 = performance.now(), raw = now - last || 16.7, dt = Math.max(0, Math.min(0.05, raw / 1000)) * (G.wheelOpen ? 0.25 : 1); last = now; if (paused || G.mapOpen) return;
    G.shadowStep = gov.shadowTick++ % gov.shadowSkip === 0;
    const PR = G.prof; let _t = PR.s();
    if (!(G.rail && G.rail.ride()) && !(G.marine && G.marine.ride(dt)) && !G.city.drive(dt)) updPlayer(dt); G.city.held(); PR.e('player', _t); _t = PR.s();
    G.manager.update(dt, { P, cam: G.camera, between: d => { for (const e of [...ents]) updEnemy(e, d); updOrbs(d); updShards(d); updParts(d); }, beforeStreaming: () => { spawnT -= dt; if (spawnT <= 0) { spawnT = 1.6 - 0.5 * G.night; cull(); } } });
    _t = PR.s();
    if (slash.userData.t > 0) { slash.userData.t -= dt; slash.material.opacity = Math.max(0, slash.userData.t / 0.22) * 0.8; slash.position.set(P.pos.x, P.pos.y + 1.1, P.pos.z); }
    updCamera(dt); updHud(dt); saveT -= dt; if (saveT <= 0) { saveT = 15; save(); }
    _t = PR.s(); G.manager.updateTransport(dt, G.camera);
    G.rig.update(G.camera, dt); PR.e('rig+dist', _t);
    if (G.shadowStep && G.renderer.shadowMap.enabled) G.renderer.shadowMap.needsUpdate = true;
    G.shakeAmt = shake;
    _t = PR.s(); if (G.composer) G.composer.render(); else G.renderer.render(G.scene, G.camera); PR.e('render(cpu)', _t); PR.frame(now);
    govern(raw, performance.now() - t0);
  }
  G.start = function (q, fresh) {
    if (!running) {
      const s = G.save; if (fresh) { G.save = {}; store.set('wilds', {}); try { localStorage.removeItem('wildsGarage'); } catch (e) {} }
      G.initGfx($('c'), q); initParts(); buildHero(); buildMini(); bindInput();
      const s2 = G.save; if (s2.lvl) { P.lvl = s2.lvl; P.xp = s2.xp || 0; P.maxHp = 100 + 15 * (P.lvl - 1); P.maxSt = 100 + 6 * (P.lvl - 1); P.gold = s2.gold || 0; P.kills = s2.kills || 0; G.time = s2.time || 8.5; }
      P.hp = P.maxHp; P.st = P.maxSt; P.pos.set(0, terrainH(0, 0), 0); if (s2.x !== undefined) P.pos.set(s2.x, terrainH(s2.x, s2.z), s2.z); cam.pos.set(P.pos.x, P.pos.y + 12, P.pos.z + 8); addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); }); addEventListener('resize', resize); resize();
      G.manager.init(); G.city.init({ P, IN, cam, ents, msg, burst, beep, buzz, hurtPlayer, hurtEnemy, hero: () => hero.g, key: k => keys[k], shake: n => shake = Math.max(shake, n) }); G.world.update(P.pos.x, P.pos.z, 1e6); running = true; requestAnimationFrame(frame);
    }
    setPaused(false); msg('Welcome to Arcadia', 2.5);
  };
  G.test = { P, IN, ents, shards, cam, spawnEnemy, startAttack, startRoll, hurtPlayer, killEnemy, setPaused, updPlayer, frame: (dt) => { /* manual step for tests */ } };
})();
