'use strict';
/* Arcadia Wilds: water transport. Part of TransportManager.
   Docks and terminals, a marina with boat house, a coast harbour with lighthouse, drivable boats, NPC boats and a ferry. */
(function () {
  const DECK = 0.6, LAKE = [-900, -1300], RES = [1100, -1100];
  let T, S, IN, cam, btn, clock = 0, built = false, helm = null, aboard = false, lamp;
  const boats = [], docks = [], wakes = [], waiting = [];
  let ferry;

  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75 }, o || {}));
  function box(w, h, d, m, x, y, z, ry, parent) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry || 0; (parent || S).add(o); return o; }
  const depth = (x, z) => -G.naturalH(x, z);          // metres of water (the river bed, not the bridge deck)
  const afloat = (x, z) => depth(x, z) > 0.8;
  function solid(x, z, w, d, top) { G.city.boxes.push({ x, z, w, d, top }); }
  function sign(text, x, y, z, ry) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#0d4a63'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 490);
    const m = new T.Mesh(new T.PlaneGeometry(7, 1.3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; S.add(m);
  }
  /* a jetty from the shore out to deep water: march from (cx, cz) in the open water toward `to` until land */
  function dock(name, cx, cz, tx, tz) {
    const L = Math.hypot(tx - cx, tz - cz), ux = (tx - cx) / L, uz = (tz - cz) / L; let r = 0;
    while (r < 900 && depth(cx + ux * r, cz + uz * r) > 0) r += 1;
    if (r <= 0 || r >= 900) return null;
    const shore = [cx + ux * r, cz + uz * r]; let out = 6; while (out < 60 && depth(shore[0] - ux * out, shore[1] - uz * out) < 1.4) out += 2;
    const end = [shore[0] - ux * out, shore[1] - uz * out], back = [shore[0] + ux * 6, shore[1] + uz * 6];
    const mx = (end[0] + back[0]) / 2, mz = (end[1] + back[1]) / 2, len = out + 6, a = Math.atan2(ux, uz);
    const wood = mat(0x8a6a48), post = mat(0x4a3a2c);
    box(4, 0.3, len, wood, mx, DECK - 0.15, mz, a);
    for (let k = 2; k < len; k += 5) for (const s of [-1.7, 1.7]) box(0.3, 3, 0.3, post, end[0] + ux * k + uz * s, -0.9, end[1] + uz * k - ux * s);
    G.pave([end, back], 6);
    const d = { name, ux, uz, a, end, back, mx, mz, len, berth: [end[0] - ux * 7, end[1] - uz * 7] };
    sign(name, back[0] + uz * 3.6, 3, back[1] - ux * 3.6, a); box(0.2, 2.6, 0.2, post, back[0] + uz * 3.6, G.terrainH(back[0], back[1]) + 1.3, back[1] - ux * 3.6);
    docks.push(d); return d;
  }
  const onDock = (x, z) => docks.some(d => { const dx = x - d.mx, dz = z - d.mz, along = dx * d.ux + dz * d.uz, side = dx * d.uz - dz * d.ux; return Math.abs(along) <= d.len / 2 + 0.6 && Math.abs(side) < 2; });

  function hull(color, L, W, cabin) {
    const g = new T.Group(), body = mat(color, { roughness: 0.4 }), white = mat(0xeef2f5), glass = mat(0x14202e, { metalness: 0.4, roughness: 0.3 });
    box(W, 0.9, L * 0.72, body, 0, 0.35, -L * 0.14, 0, g);
    const bow = new T.Mesh(new T.CylinderGeometry(0.02, W / 2, L * 0.28, 4, 1), body); bow.rotation.set(Math.PI / 2, 0, 0); bow.scale.set(1.41, 1, 0.64); bow.position.set(0, 0.35, L * 0.36); g.add(bow);
    for (const s of [-1, 1]) box(0.12, 0.35, L * 0.72, white, s * (W / 2 - 0.06), 0.97, -L * 0.14, 0, g);
    if (cabin) { box(W * 0.7, 1.9, L * 0.36, white, 0, 1.75, -L * 0.2, 0, g); box(W * 0.72, 0.6, L * 0.3, glass, 0, 2.1, -L * 0.2, 0, g); } else box(W * 0.8, 0.5, 0.15, glass, 0, 1.05, L * 0.05, 0, g);
    return g;
  }
  function boat(kind, x, z, face, color) {
    const L = kind === 'ferry' ? 14 : 5.6, W = kind === 'ferry' ? 5 : 2.2, g = hull(color, L, W, kind === 'ferry'); S.add(g);
    const b = { kind, g, x, z, face, v: 0, L, W, route: null, i: 0, dead: false }; boats.push(b); g.position.set(x, 0, z); g.rotation.y = face; return b;
  }
  /* move a boat; land stops it (with a small bounce), other boats push apart */
  function sail(b, dt) {
    const fx = Math.sin(b.face), fz = Math.cos(b.face), nx = b.x + fx * b.v * dt, nz = b.z + fz * b.v * dt, reach = (b.v >= 0 ? 1 : -1) * b.L / 2;
    let hit = 0;
    if (afloat(nx + fx * reach, nz + fz * reach) && !onDock(nx + fx * reach, nz + fz * reach)) { b.x = nx; b.z = nz; } else { hit = Math.abs(b.v); b.v *= -0.25; }
    for (const o of boats) {
      if (o === b) continue; const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz), min = (b.W + o.W) / 2 + 1;
      if (d < min && d > 0.01) { const px = b.x + dx / d * (min - d), pz = b.z + dz / d * (min - d); if (afloat(px, pz)) { b.x = px; b.z = pz; } hit = Math.max(hit, Math.abs(b.v - o.v)); b.v *= 0.6; }
    }
    b.g.position.set(b.x, Math.sin(clock * 1.7 + b.x) * 0.07, b.z); b.g.rotation.set(-Math.min(0.08, Math.abs(b.v) * 0.004), b.face, Math.sin(clock * 1.3 + b.z) * 0.025, 'YXZ');
    if (Math.abs(b.v) > 3) { b.wk = (b.wk || 0) + dt; if (b.wk > 0.18) { b.wk = 0; const w = wakes.find(q => q.t <= 0); if (w) { w.t = 1.6; w.m.position.set(b.x - fx * b.L / 2, 0.06, b.z - fz * b.L / 2); w.m.visible = true; } } }
    return hit;
  }
  const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  function cruise(b, dt) {
    const [tx, tz] = b.route[b.i], d = Math.hypot(tx - b.x, tz - b.z); if (d < 10) b.i = (b.i + 1) % b.route.length;
    const fx = Math.sin(b.face), fz = Math.cos(b.face), near = boats.find(o => { if (o === b) return false; const dx = o.x - b.x, dz = o.z - b.z, f = dx * fx + dz * fz; return f > 0 && f < 22 && Math.abs(dx * fz - dz * fx) < 6; });
    const want = Math.atan2(tx - b.x, tz - b.z) + (near ? 0.9 : 0);   // give way by steering right
    b.face += Math.max(-0.8 * dt, Math.min(0.8 * dt, turn(b.face, want)));
    b.v += ((near ? 2 : 6) - b.v) * Math.min(1, dt); sail(b, dt);
  }
  function runFerry(dt) {
    const f = ferry, to = docks[f.to].berth;
    if (f.state === 'dock') { f.wait -= dt; f.v = 0; f.g.position.y = Math.sin(clock * 1.7) * 0.05; if (f.wait <= 0) { f.to = 1 - f.to; f.state = 'sail'; } return; }
    const d = Math.hypot(to[0] - f.x, to[1] - f.z);
    if (d < 1) { f.state = 'dock'; f.wait = 15; f.v = 0; if (aboard) say('Arrived: ' + docks[f.to].name); return; }
    f.face += Math.max(-0.7 * dt, Math.min(0.7 * dt, turn(f.face, Math.atan2(to[0] - f.x, to[1] - f.z))));
    const off = Math.abs(turn(f.face, Math.atan2(to[0] - f.x, to[1] - f.z)));
    f.v = off > 0.6 ? 1.5 : Math.min(8, f.v + dt * 1.5, Math.sqrt(2 * 1.2 * d) + 0.5);
    const step = Math.min(d, f.v * dt); f.x += Math.sin(f.face) * step; f.z += Math.cos(f.face) * step;
    f.g.position.set(f.x, Math.sin(clock * 1.5) * 0.05, f.z); f.g.rotation.set(0, f.face, 0);
    f.wk = (f.wk || 0) + dt; if (f.wk > 0.18) { f.wk = 0; const w = wakes.find(q => q.t <= 0); if (w) { w.t = 1.6; w.m.position.set(f.x - Math.sin(f.face) * 7, 0.06, f.z - Math.cos(f.face) * 7); w.m.visible = true; } }
  }
  function ferryQueue(dt) {
    for (const q of waiting) {
      const here = ferry.state === 'dock' && ferry.to === q.dock, d = docks[q.dock], goal = here && !q.gone ? d.end : q.home, g = q.R.g;
      if (q.gone) { q.gone += dt; if (q.gone > 25 && here) { q.gone = 0; g.visible = true; g.position.set(d.end[0], DECK, d.end[1]); } continue; }
      const dx = goal[0] - g.position.x, dz = goal[1] - g.position.z, r = Math.hypot(dx, dz), sp = r > 0.3 ? 1.6 : 0;
      if (sp) { g.position.x += dx / r * sp * dt; g.position.z += dz / r * sp * dt; g.position.y = Math.max(DECK, G.terrainH(g.position.x, g.position.z)); g.rotation.y = Math.atan2(dx, dz); }
      if (q.R.locomote) q.R.locomote(sp, {});
      if (here && r <= 0.3) { q.gone = 0.01; g.visible = false; }
    }
  }
  function say(t) { if (G.say) G.say(t, 3); }

  /* what the button and T key would do right now: [label, action] or null */
  function offer() {
    const P = G.player; if (P.dead) return null;
    if (aboard) return ferry.state === 'dock' ? ['Leave ferry', () => { const d = docks[ferry.to]; aboard = false; P.pos.set(d.end[0], DECK, d.end[1]); P.vy = 0; G.city.seat(false); }] : null;
    if (helm) return ['Leave boat', () => {
      const b = helm; helm = null; b.v = 0; G.city.seat(false);
      const d = docks.find(q => Math.hypot(q.end[0] - b.x, q.end[1] - b.z) < 12);
      if (d) P.pos.set(d.end[0], DECK, d.end[1]); else P.pos.set(b.x + Math.cos(b.face) * 2.4, -0.7, b.z - Math.sin(b.face) * 2.4);
      P.vy = 0;
    }];
    if (G.city.ride() || (G.rail && G.rail.getState().riding)) return null;
    if (ferry.state === 'dock') { const d = docks[ferry.to]; if (Math.hypot(P.pos.x - d.end[0], P.pos.z - d.end[1]) < 7) return ['Board ferry', () => { aboard = true; G.city.seat(true); say('Aboard the ferry.'); }]; }
    const b = boats.find(q => q.kind === 'boat' && !q.route && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 7);
    return b ? ['Drive boat', () => { helm = b; b.v = 0; G.city.seat(true); cam.yaw = b.face + Math.PI; say('Stick: throttle and steering'); }] : null;
  }
  function toggle() { const o = offer(); if (o) o[1](); }

  function harbourAndMarina() {
    const west = dock('LAKESIDE MARINA', LAKE[0], LAKE[1], -710, -1100), north = dock('NORTH SHORE TERMINAL', LAKE[0], LAKE[1], -1080, -1480);
    dock('RESERVOIR JETTY', RES[0], RES[1], 800, -1000);
    /* coast harbour: the first sea shore south-west of the farm */
    let cx = -1600, cz = 300, r = 0; const ux = -0.6, uz = 0.8;
    while (r < 2600 && depth(cx + ux * r, cz + uz * r) < 2) r += 4;
    const coast = r < 2600 ? dock('WEST COAST HARBOUR', cx + ux * (r + 30), cz + uz * (r + 30), cx, cz) : null;
    for (const [d, c] of [[west, 0x2f6db5], [docks[2], 0xc0392b], [coast, 0xe0a030]]) if (d) for (const s of [-5, 5]) {
      const x = d.end[0] + d.uz * s - d.ux * 1, z = d.end[1] - d.ux * s - d.uz * 1; if (afloat(x, z)) boat('boat', x, z, d.a + Math.PI, c);
    }
    if (west) {   // boat house beside the marina
      const x = west.back[0] - west.uz * 10 + west.ux * 5, z = west.back[1] + west.ux * 10 + west.uz * 5, y = G.terrainH(x, z);
      box(9, 4, 7, mat(0x9a5a48), x, y + 2, z); box(10, 0.5, 8, mat(0x4a4f58), x, y + 4.2, z); box(3, 2.8, 0.2, mat(0x33261c), x, y + 1.4, z - 3.6); G.pave([[x - 6, z], [x + 6, z]], 14); sign('BOAT HOUSE', x, y + 3.4, z - 3.62, Math.PI); solid(x, z, 4.5, 3.5, y + 4.4);
    }
    if (coast) {   // lighthouse on the shore
      const x = coast.back[0] + coast.uz * 12 + coast.ux * 6, z = coast.back[1] - coast.ux * 12 + coast.uz * 6, y = G.terrainH(x, z);
      for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.CylinderGeometry(2.4 - i * 0.25, 2.65 - i * 0.25, 4, 16), mat(i % 2 ? 0xc81e1e : 0xeeeeee)); m.position.set(x, y + 2 + i * 4, z); S.add(m); }
      lamp = new T.Group(); lamp.position.set(x, y + 21, z); S.add(lamp); box(1.6, 1.4, 1.6, new T.MeshBasicMaterial({ color: 0xffe9a0 }), 0, 0, 0, 0, lamp);
      const beam = new T.Mesh(new T.ConeGeometry(3, 40, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 20), new T.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.14, depthWrite: false, side: T.DoubleSide })); lamp.add(beam);
      G.pave([[x - 3, z], [x + 3, z]], 10); solid(x, z, 2.2, 2.2, y + 22);
    }
    if (west && north) {
      ferry = boat('ferry', west.berth[0], west.berth[1], west.a + Math.PI, 0x1f7a5a); ferry.state = 'dock'; ferry.wait = 15; ferry.to = 0;
      for (const k of [0, 1]) for (let i = 0; i < 3; i++) {
        const R = G.rig && G.rig.make('ped', { swing: true, anim: true }); if (!R) continue;
        const d = docks[k], home = [d.back[0] + d.uz * (i - 1) * 1.4, d.back[1] - d.ux * (i - 1) * 1.4]; R.g.position.set(home[0], Math.max(DECK, G.terrainH(home[0], home[1])), home[1]); S.add(R.g); waiting.push({ R, dock: k, home, gone: 0 });
      }
    }
    for (const [cx0, cz0, rad] of [[LAKE[0], LAKE[1], 90], [RES[0], RES[1], 120]]) for (const k of [0, Math.PI]) {
      const route = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; route.push([cx0 + Math.cos(a) * rad, cz0 + Math.sin(a) * rad]); }
      const at = k ? 4 : 0, [x, z] = route[at]; if (!afloat(x, z)) continue;
      const b = boat('boat', x, z, 0, 0xd9d5cc); b.route = route; b.i = (at + 1) % 8; b.face = Math.atan2(route[b.i][0] - x, route[b.i][1] - z);
    }
  }

  G.marine = {
    build(scene) {
      T = THREE; S = scene; IN = G.padIO.IN; cam = G.padIO.cam;
      harbourAndMarina();
      const ring = new T.RingGeometry(0.8, 1.2, 14).rotateX(-Math.PI / 2);
      for (let i = 0; i < 40; i++) { const m = new T.Mesh(ring, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.visible = false; S.add(m); wakes.push({ m, t: 0 }); }
      const base = G.groundAt;
      G.groundAt = (x, z, y) => { const h = base(x, z, y); return y > -0.9 && onDock(x, z) ? Math.max(h, DECK) : h; };
      btn = document.createElement('button'); btn.id = 'boatbtn'; btn.style.cssText = 'position:absolute;left:50%;bottom:calc(138px + env(safe-area-inset-bottom));transform:translateX(-50%);display:none;z-index:3;padding:12px 22px;border-radius:999px;border:2px solid #fffa;background:#0a0e16cc;color:#fff;font:800 14px system-ui';
      btn.onclick = toggle; document.body.appendChild(btn);
      addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat) toggle(); });
      G.manager.streaming.dispose();   // replant the chunks now that docks and buildings are reserved
      built = true; return true;
    },
    update(dt, camera) {
      if (!built || !dt) return; clock += dt;
      for (const b of boats) { if (b.route) cruise(b, dt); else if (b.kind === 'boat' && b !== helm) { b.v *= Math.exp(-dt); sail(b, dt); } }
      if (ferry) { runFerry(dt); ferryQueue(dt); }
      for (const w of wakes) if (w.t > 0) { w.t -= dt; w.m.scale.setScalar(1 + (1.6 - w.t) * 2.2); w.m.material.opacity = Math.max(0, w.t / 1.6) * 0.5; w.m.visible = w.t > 0; }
      if (lamp) lamp.rotation.y += dt * 0.9;
      for (const b of boats) b.g.visible = Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < 600;
      const o = offer(); if (o && btn.textContent !== o[0]) btn.textContent = o[0]; btn.style.display = o ? 'block' : 'none';
    },
    /* called by the game loop before on-foot movement: true while the player is on a boat */
    ride(dt) {
      if (!helm && !aboard) return false; const P = G.player, b = helm || ferry;
      if (P.dead) { helm = null; aboard = false; G.city.seat(false); return false; }
      if (helm) {
        const gas = Math.max(-1, Math.min(1, IN.my)), steer = Math.max(-1, Math.min(1, IN.mx));
        b.v += (gas > 0 ? 8 * gas * (1 - b.v / 20) : gas < 0 ? 5 * gas * (b.v > -4 ? 1 : 0) : 0) * dt; b.v *= Math.exp(-0.35 * dt);
        b.face -= steer * dt * 1.4 * Math.min(1, Math.abs(b.v) / 5) * (b.v < 0 ? -1 : 1);
        const hit = sail(b, dt); if (hit > 9) { P.hp = Math.max(1, P.hp - (hit - 9) * 2); say('Crash!'); }
        cam.yaw += turn(cam.yaw, b.face + Math.PI) * Math.min(1, dt * 2);
        IN.jump = IN.dodge = IN.atk = false;
      }
      P.pos.set(b.x, helm ? 0.9 : 2.2, b.z); P.face = b.face; P.vx = P.vy = P.vz = 0; P.swim = false; return true;
    },
    toggle,
    getState: () => ({ built, ferryAboard: waiting.filter(q => q.gone > 0).length, ferryWaiting: waiting.length, docks: docks.map(d => ({ name: d.name, end: d.end.map(Math.round), depth: +depth(d.end[0], d.end[1]).toFixed(1) })), boats: boats.map(b => ({ kind: b.kind, npc: !!b.route, x: Math.round(b.x), z: Math.round(b.z), v: +b.v.toFixed(1), depth: +depth(b.x, b.z).toFixed(1) })), ferry: ferry && { state: ferry.state, to: ferry.to }, helm: !!helm, aboard }),
  };
})();
