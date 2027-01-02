'use strict';
/* Arcadia Wilds: one contextual prompt. Systems register a provider that returns what can be done right now:
   { id, verb, run, x, y, z } or a list of them. Only the best target (distance and look angle) is shown. */
(function () {
  const providers = [], $ = id => document.getElementById(id);
  let list = [], pick = 0, chosen = null, pill, more, ring, t = 0;
  const css = document.createElement('style');
  css.textContent = `#ctx{position:absolute;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:4;display:none;gap:8px;align-items:center}
  #ctx button{display:flex;align-items:center;gap:8px;padding:11px 20px;border-radius:999px;border:1.5px solid #ffffff73;background:#0a0e16b8;backdrop-filter:blur(8px);color:#fff;font:800 14px system-ui;touch-action:manipulation}
  #ctx svg{width:18px;height:18px}#ctx .more{padding:11px 14px}`;
  document.head.appendChild(css);
  const here = () => { const v = G.player; return v.pos; };
  function gather() {
    const out = [], P = here(), yaw = G.padIO.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (const p of providers) { const r = p(); if (!r) continue; for (const o of [].concat(r)) {
      const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz), facing = d > 0.5 ? (dx * fx + dz * fz) / d : 1;
      o.score = d + (1 - facing) * 4; out.push(o);
    } }
    return out.sort((a, b) => a.score - b.score);
  }
  function ui() {
    if (pill) return;
    const box = document.createElement('div'); box.id = 'ctx';
    box.innerHTML = '<button class="go" type="button"></button><button class="more" type="button" aria-label="Next option"></button>'; document.body.appendChild(box);
    pill = box.firstChild; more = box.lastChild;
    pill.onclick = () => G.prompts.act(); more.onclick = () => { pick++; t = 0; };
  }
  G.prompts = {
    add(fn) { providers.push(fn); },
    list: () => gather(),
    current: () => chosen && chosen.verb,
    act() { const o = gather()[chosen ? Math.max(0, gather().findIndex(q => q.id === chosen.id)) : 0]; if (o) { o.run(); t = 0; return true; } return false; },
    update(dt) {
      ui(); if (G.scene && !ring) { ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 9; G.scene.add(ring); }
      t -= dt;
      if (t <= 0) {
        t = 0.15; list = gather(); if (pick >= list.length) pick = 0; chosen = list[pick] || null;
        const box = pill.parentNode; box.style.display = chosen ? 'flex' : 'none';
        if (chosen) {
          const key = (G.icons && G.icons.badge ? G.icons.badge('interact') : ''), html = key + '<span>' + chosen.verb + '</span>';
          if (pill.dataset.v !== html) { pill.dataset.v = html; pill.innerHTML = html; }
          more.style.display = list.length > 1 ? 'flex' : 'none'; more.textContent = (pick + 1) + '/' + list.length + ' ›';
        }
      }
      if (ring) { ring.visible = !!chosen; if (chosen) { ring.position.set(chosen.x, chosen.y + 0.15, chosen.z); ring.scale.setScalar(1 + Math.sin(performance.now() / 220) * 0.12); } }
    },
  };
  addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat) G.prompts.act(); });
})();
