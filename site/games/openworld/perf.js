'use strict';
/* Arcadia Wilds: debug overlay. Toggle with F3 or the "Stats" button in the pause menu, or open the page with ?debug.
   Shows FPS, worst frame, CPU ms per system, draw calls, triangles and terrain-height lookups per frame. */
(function () {
  const P = G.prof = { on: false, t: {}, acc: {}, frames: 0, worst: 0, last: 0, calls: 0, tris: 0, terrain: 0, terrainRaw: 0, fps: 0, log: [] };
  let t0 = 0;
  P.begin = function (k) { if (P.on) t0 = performance.now(), P.k = k; };
  P.end = function (k) { if (P.on) P.acc[k] = (P.acc[k] || 0) + performance.now() - t0; };
  /* time a block: const t = G.prof.s(); ...; G.prof.e('name', t) */
  P.s = () => P.on ? performance.now() : 0;
  P.e = (k, t) => { if (P.on) P.acc[k] = (P.acc[k] || 0) + performance.now() - t; };
  let el = null, acc = 0, n = 0, wait = 0;
  function mk() {
    el = document.createElement('pre');
    el.style.cssText = 'position:fixed;left:6px;bottom:6px;margin:0;padding:6px 8px;background:#000a;color:#9f9;font:11px/1.25 monospace;z-index:99;pointer-events:none;border-radius:6px;max-width:60vw;white-space:pre';
    document.body.appendChild(el);
  }
  P.toggle = function (v) {
    P.on = v === undefined ? !P.on : v; if (P.on && !el) mk(); if (el) el.style.display = P.on ? '' : 'none';
    if (G.renderer) G.renderer.info.autoReset = !P.on;
  };
  /* called once per displayed frame, after rendering */
  P.frame = function (now) {
    if (!P.on) return; if (G.renderer.info.autoReset) G.renderer.info.autoReset = false; const dt = P.last ? now - P.last : 0; P.last = now;
    P.frames++; acc += dt; n++; if (dt > P.worst) P.worst = dt;
    const I = G.renderer.info; P.calls = Math.max(P.calls, I.render.calls); P.tris = Math.max(P.tris, I.render.triangles); I.reset();
    P.terrain += G.terrainCalls.cached; P.terrainRaw += G.terrainCalls.raw; G.terrainCalls.cached = G.terrainCalls.raw = 0;
    if (acc >= 1000) {
      const L = ['FPS ' + (n * 1000 / acc).toFixed(1) + '  worst ' + P.worst.toFixed(0) + ' ms  q=' + G.qname + (G.composer ? ' fx' : '')];
      L.push('draw ' + P.calls + '  tris ' + (P.tris / 1000).toFixed(0) + 'k  geo ' + G.renderer.info.memory.geometries);
      L.push('terrainH/frame ' + (P.terrainRaw / n).toFixed(0) + ' raw, ' + (P.terrain / n).toFixed(0) + ' cached');
      for (const k of Object.keys(P.acc).sort()) L.push(k.padEnd(10) + (P.acc[k] / n).toFixed(2) + ' ms');
      const s = L.join('\n'); el.textContent = s; P.snapshot = { fps: n * 1000 / acc, worst: P.worst, calls: P.calls, tris: P.tris, terrainRaw: P.terrainRaw / n, terrainCached: P.terrain / n, ms: Object.fromEntries(Object.keys(P.acc).map(k => [k, P.acc[k] / n])) };
      acc = n = 0; P.worst = 0; P.calls = P.tris = P.terrain = P.terrainRaw = 0; P.acc = {};
    }
  };
  addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); P.toggle(); } });
  if (/[?&]debug/.test(location.search)) addEventListener('DOMContentLoaded', () => P.toggle(true));
})();
