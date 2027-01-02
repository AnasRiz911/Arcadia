'use strict';
/* Arcadia Wilds: Rapier physics. Fixed 60 Hz step with interpolation; capsule controller for the player
   against building boxes and a terrain patch. If Rapier fails to load, game.js keeps its old movement. */
(function () {
  const STEP = 1 / 60, GRAV = G.GRAVITY || 24, R = 0.35, HALF = 0.55, MID = R + HALF, N = 24, CELL = 2;
  const F = G.phys = { ready: false };
  let world, body, col, kcc, terrain, train, trainCol, tx = 1e9, tz = 1e9, acc = 0, boxes, props = [];
  const sim = { x: 0, y: 0, z: 0 }, prev = { x: 0, y: 0, z: 0 }, shown = { x: NaN, y: 0, z: 0 };
  const copy = (a, b) => { a.x = b.x; a.y = b.y; a.z = b.z; };

  F.load = () => window.RAPIER ? RAPIER.init().then(() => { F.loaded = true; }).catch(e => console.warn('physics off', e)) : Promise.resolve();

  function init() {
    world = new RAPIER.World({ x: 0, y: -GRAV, z: 0 });
    boxes = G.city.boxes;
    for (const b of boxes) {
      const hy = (b.top - (b.base === undefined ? -20 : b.base)) / 2;
      const c = world.createCollider(RAPIER.ColliderDesc.cuboid(b.w, hy, b.d).setTranslation(b.x, b.top - hy, b.z));
      if (b.w === 1.4 && b.d > 8) { train = b; trainCol = c; }   // the shuttle train moves
    }
    body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    col = world.createCollider(RAPIER.ColliderDesc.capsule(HALF, R), body);
    kcc = world.createCharacterController(0.02);
    kcc.enableAutostep(0.4, 0.2, false);
    kcc.setMaxSlopeClimbAngle(50 * Math.PI / 180);
    kcc.setMinSlopeSlideAngle(55 * Math.PI / 180);
    F.ready = true;
  }

  function patch(x, z) {
    const cx = Math.round(x / 12) * 12, cz = Math.round(z / 12) * 12;
    if (cx === tx && cz === tz) return;
    tx = cx; tz = cz;
    const v = new Float32Array((N + 1) * (N + 1) * 3), ix = new Uint32Array(N * N * 6);
    for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const px = cx + (i - N / 2) * CELL, pz = cz + (j - N / 2) * CELL;
      v[k++] = px; v[k++] = terrainH(px, pz); v[k++] = pz;
    }
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      ix.set([a, c, b, b, c, d], k); k += 6;
    }
    if (terrain) world.removeCollider(terrain, false);
    terrain = world.createCollider(RAPIER.ColliderDesc.trimesh(v, ix));
    for (const c of props) world.removeCollider(c, false);
    props = [];
    const post = (px, pz, r) => {   // trunks, boulders and street posts close to the player
      if (Math.abs(px - cx) < 24 && Math.abs(pz - cz) < 24) props.push(world.createCollider(RAPIER.ColliderDesc.cylinder(2, r).setTranslation(px, terrainH(px, pz) + 2, pz)));
    };
    if (G.world && G.world.eachCol) G.world.eachCol(cx, cz, post);
    for (const [px, pz, r] of G.city.posts || []) post(px, pz, r);
  }

  /* Ground vehicles: same gravity as the player, so they leave crests and drop off ledges. */
  F.settle = function (v, gy, dt, hurt) {
    const vy = (v.vy || 0) - GRAV * dt, y = v.pos.y + vy * dt;
    if (y > gy + 0.03) { v.pos.y = y; v.vy = vy; return; }
    const hit = -(v.vy || 0), rise = gy - v.pos.y;
    v.vy = rise > 0 && rise < 1 ? Math.min(10, rise / Math.max(dt, 0.008)) : 0;
    v.pos.y = gy; if (hit > 12) hurt((hit - 12) * 3);
  };

  /* Height, pitch and roll of a car from the ground under its four wheels. */
  F.wheels = function (v, ground) {
    const s = Math.sin(v.face), c = Math.cos(v.face), L = v.wdim ? v.wdim[0] : 1.5, W = v.wdim ? v.wdim[1] : 0.85, p = v.pos;
    const h = (side, fwd) => ground(p.x + c * side + s * fwd, p.z - s * side + c * fwd);
    const a = h(W, L), b = h(-W, L), d = h(W, -L), e = h(-W, -L);
    return { y: (a + b + d + e) / 4 + 0.2, pitch: -Math.atan((a + b - d - e) / (4 * L)), roll: Math.atan((a + d - b - e) / (4 * W)) };
  };

  /* Line of sight: false if a building taller than eye height crosses the line from a to b. */
  F.sees = function (a, b, list) {
    const eye = Math.min(a.y, b.y) + 1.5, dx = b.x - a.x, dz = b.z - a.z;
    for (const q of list) {
      if (q.top < eye) continue;
      let lo = 0, hi = 1;
      for (const [o, v, c, h] of [[a.x, dx, q.x, q.w], [a.z, dz, q.z, q.d]]) {
        if (Math.abs(v) < 1e-9) { if (Math.abs(o - c) > h) hi = -1; continue; }
        const t1 = (c - h - o) / v, t2 = (c + h - o) / v; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
      }
      if (lo <= hi) return false;
    }
    return true;
  };

  /* A rectangular traffic loop with rounded corners. Returns [x, z, heading, turning soon]. */
  F.turn = function (t, loop, R) {
    const k = Math.floor(t) % 4, f = t - Math.floor(t), a = loop(k), b = loop((k + 1) % 4);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), done = f * L, left = L - done, slow = left < 14 || done < R;
    if (done >= R && left >= R) { const q = loop(t); return [q[0], q[1], q[2], slow]; }
    const end = left < R, i = end ? (k + 1) % 4 : k, C = loop(i), p = loop((i + 3) % 4), n = loop((i + 1) % 4);
    const li = Math.hypot(C[0] - p[0], C[1] - p[1]), lo = Math.hypot(n[0] - C[0], n[1] - C[1]);
    const ix = (C[0] - p[0]) / li, iz = (C[1] - p[1]) / li, ox = (n[0] - C[0]) / lo, oz = (n[1] - C[1]) / lo;
    const u = end ? (R - left) / (2 * R) : 0.5 + done / (2 * R), v = 1 - u;
    return [C[0] - ix * R * v * v + ox * R * u * u, C[1] - iz * R * v * v + oz * R * u * u, Math.atan2(ix * v + ox * u, iz * v + oz * u), slow];
  };

  /* Plane: thrust against drag, lift that grows with speed, and a stall. Positive pitch is nose down.
     Updates v.pitch and returns [airspeed, vertical speed]. */
  F.fly = function (v, fwd, stick, high, dt) {
    const air = high > 1, ground = air ? 0 : v.thr === 0 ? 7 : 1;   // rolling friction, brakes when idle
    fwd = Math.max(0, fwd + (v.thr * 12 - 0.0019 * fwd * fwd - ground + (air ? Math.sin(v.pitch) * 12 : 0)) * dt);
    const lift = Math.min(1, (fwd / 32) ** 2), stall = air && fwd < 28;
    const want = stall ? 0.35 : fwd > 32 ? -stick * 0.45 : 0;
    v.pitch += (want - v.pitch) * (1 - Math.exp(-2 * dt));
    return [fwd, -Math.sin(v.pitch) * fwd * lift - (1 - lift) * 28, stall];
  };

  /* Police car steering toward (tx, tz); stops at `keep` metres and backs out when wedged. */
  F.chase = function (v, tx, tz, speed, keep, dt) {
    const dx = tx - v.pos.x, dz = tz - v.pos.z, d = Math.hypot(dx, dz);
    const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - v.face), Math.cos(Math.atan2(dx, dz) - v.face));
    if (v.last && !(v.back > 0)) {   // barely moved although driving: something is in the way
      v.wedged = Math.hypot(v.pos.x - v.last[0], v.pos.z - v.last[1]) < v.last[2] * 0.3 ? (v.wedged || 0) + dt : 0;
      if (v.wedged > 0.8) { v.back = 1; v.wedged = 0; }
    }
    const want = v.back > 0 ? -7 : d <= keep ? 0 : Math.min(speed, (d - keep) * 1.4 + 1) * (Math.abs(turn) > 1.2 ? 0.45 : 1);
    v.back = Math.max(0, (v.back || 0) - dt);
    v.cs = (v.cs || 0) + (want - (v.cs || 0)) * (1 - Math.exp(-(d <= keep + 2 ? 7 : 2.5) * dt));
    v.face += Math.max(-2 * dt, Math.min(2 * dt, turn)) * Math.min(1, Math.abs(v.cs) / 4) * (v.cs < 0 ? -1 : 1);
    v.last = [v.pos.x, v.pos.z, Math.abs(v.cs) * dt];
    v.pos.x += Math.sin(v.face) * v.cs * dt; v.pos.z += Math.cos(v.face) * v.cs * dt;
  };

  /* Height of a ditched vehicle t seconds after hitting water: floats and bobs for 3 s, then floods and sinks. */
  F.float = (t, bed) => Math.max(bed + 0.2, t < 3 ? 0.05 - t * 0.12 + Math.sin(t * 4) * 0.12 * (1 - t / 3) : -0.31 - (t - 3) * 0.45);

  /* Helicopter: tilting the rotor disc is what moves it. Positive pitch is nose down. */
  F.tilt = function (v, fwd, stick, turn, high, dt) {
    const k = 1 - Math.exp(-3 * dt), air = high > 0.5;
    v.pitch += ((air ? stick * 0.35 : 0) - v.pitch) * k;
    v.bank = (v.bank || 0) + ((air ? turn * (0.15 + Math.min(1, Math.abs(fwd) / 25) * 0.3) : 0) - (v.bank || 0)) * k;
    return fwd + (Math.sin(v.pitch) * 40 - fwd * 0.4) * dt;
  };

  /* Advances the player; P.pos is left at the interpolated position for drawing. */
  F.move = function (P, dt, limit, onLand) {
    if (!world) init();
    const p = P.pos;
    if (p.x !== shown.x || p.y !== shown.y || p.z !== shown.z) { copy(sim, p); copy(prev, p); acc = 0; }  // teleported
    acc = Math.min(acc + dt, 0.1);
    while (acc >= STEP - 1e-9) {
      acc -= STEP; copy(prev, sim);
      patch(sim.x, sim.z);
      if (train) trainCol.setTranslation({ x: train.x, y: (train.top - 20) / 2, z: train.z });
      body.setTranslation({ x: sim.x, y: sim.y + MID, z: sim.z }, true);
      world.step();
      P.vy -= GRAV * STEP;
      if (P.vy > 0) kcc.disableSnapToGround(); else kcc.enableSnapToGround(0.3);
      kcc.computeColliderMovement(col, { x: P.vx * STEP, y: P.vy * STEP, z: P.vz * STEP });
      const m = kcc.computedMovement(), was = P.vy;
      sim.x += m.x; sim.y += m.y; sim.z += m.z;
      let on = kcc.computedGrounded() && P.vy <= 0;
      const floor = Math.max(G.groundAt(sim.x, sim.z, sim.y), P.swim ? -0.7 : -99);   // water surface, and never under the ground
      if (sim.y <= floor) { sim.y = floor; on = true; }
      if (on) { P.vy = 0; if (was < -14) onLand(-was); } else if (was > 0 && m.y < was * STEP * 0.5) P.vy = 0;  // head bump
      P.grounded = on;
      limit(sim);
    }
    const a = acc / STEP;
    p.x = prev.x + (sim.x - prev.x) * a; p.y = prev.y + (sim.y - prev.y) * a; p.z = prev.z + (sim.z - prev.z) * a;
    copy(shown, p);
  };
})();
