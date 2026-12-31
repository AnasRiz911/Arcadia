'use strict';
/* Arcadia Wilds: light street furniture (bins, barrels, benches, plants) is knocked over by vehicles, thrown by explosions and
   falls under the shared gravity. Props live in instanced meshes; a prop only gets its own physics while it is moving. */
(function () {
  const T = THREE, LIGHT = { bin: 0.9, barrel: 1.0, bench: 1.4, plant: 0.7, sign: 1.2 }, CELL = 8, grid = new Map(), active = [];
  const tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpE = new T.Euler(0, 0, 0, 'YXZ'), one = new T.Vector3(1, 1, 1), tmpP = new T.Vector3();
  const key = (x, z) => Math.floor(x / CELL) * 4099 + Math.floor(z / CELL);
  G.knock = {
    count: 0,
    register(name, h, mesh, list, ground) {
      if (!LIGHT[name]) return;
      list.forEach(([x, z, r], i) => { const it = { mesh, i, x, z, y: ground(x, z), rot: r || 0, r: LIGHT[name], h, ground, moving: false, down: false }; const k = key(x, z); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(it); G.knock.count++; });
    },
    /* something solid of the given speed passes (x, z): knock over props in reach */
    hit(x, z, vx, vz, reach) {
      const sp = Math.hypot(vx, vz); if (sp < 3.5) return;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const c = grid.get(key(x + i * CELL, z + j * CELL)); if (!c) continue;
        for (const it of c) {
          if (it.down) continue; const dx = it.x - x, dz = it.z - z; if (dx * dx + dz * dz > (reach + it.r) * (reach + it.r)) continue;
          if (active.length >= 48) return;
          it.down = it.moving = true; it.px = it.x; it.py = it.y; it.pz = it.z;
          const k = Math.min(1.1, sp / 12), d = Math.hypot(dx, dz) || 1;
          it.vx = vx * 0.55 * k + dx / d * 2; it.vz = vz * 0.55 * k + dz / d * 2; it.vy = 3 + sp * 0.25;
          it.ax = (Math.random() - 0.5) * 8; it.az = (Math.random() - 0.5) * 8; it.tx = 0; it.tz = 0; it.t = 0;
          active.push(it); if (G.beep) G.beep(140, 0.08);
        }
      }
    },
    update(dt) {
      for (let n = active.length - 1; n >= 0; n--) {
        const it = active[n]; it.t += dt;
        it.vy -= (G.GRAVITY || 24) * dt; it.px += it.vx * dt; it.py += it.vy * dt; it.pz += it.vz * dt; it.tx += it.ax * dt; it.tz += it.az * dt;
        const gy = it.ground(it.px, it.pz) + it.r * 0.35;
        if (it.py <= gy) { it.py = gy; if (it.vy < -2) it.vy *= -0.3; else it.vy = 0; const f = Math.exp(-4 * dt); it.vx *= f; it.vz *= f; it.ax *= f; it.az *= f; }
        tmpE.set(0, it.rot, 0); tmpQ.setFromEuler(tmpE); tmpE.set(it.tx, 0, it.tz, 'XYZ'); const q2 = new T.Quaternion().setFromEuler(tmpE); tmpQ.premultiply(q2);
        tmpP.set(it.px, it.py - it.r * 0.35, it.pz); tmpM.compose(tmpP, tmpQ, one); it.mesh.setMatrixAt(it.i, tmpM); it.mesh.instanceMatrix.needsUpdate = true;
        if (it.t > 1 && it.vy === 0 && Math.hypot(it.vx, it.vz) < 0.15) { it.moving = false; active.splice(n, 1); }
      }
    },
  };
})();
