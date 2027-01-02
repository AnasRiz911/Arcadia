'use strict';
/* Arcadia Wilds: radial quick wheel. Hold the weapon button (touch), Tab or R (keyboard) G, or the pad's weapon / RB buttons.
   Wedges: the weapons with their ammo, then whatever transport is really available nearby. Time slows while open. */
(function () {
  const css = document.createElement('style');
  css.textContent = `#wheel{position:fixed;inset:0;z-index:40;display:none;background:#05080f66;backdrop-filter:blur(5px);touch-action:none}
  #wheel .disc{position:absolute;left:50%;top:50%;width:min(76vh,340px);height:min(76vh,340px);transform:translate(-50%,-50%);border-radius:50%;background:#0a0e16cc;border:2px solid #ffffff40}
  #wheel .w{position:absolute;width:76px;height:76px;margin:-38px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font:700 11px system-ui;text-align:center;background:conic-gradient(#36e2c5 calc(var(--r,0)*1turn),#ffffff1f 0)}
  #wheel .w i{position:absolute;inset:4px;border-radius:50%;background:#111827}#wheel .w span{position:relative;line-height:1.25;font-style:normal}#wheel .w svg{width:20px;height:20px}#wheel .w.on{scale:1.16}#wheel .w.on i{background:#1f6f63}
  #wheel .mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:38%;color:#fff;font:800 15px system-ui;text-align:center}`;
  document.head.appendChild(css);
  let root, items = [], sel = -1, open = false;
  function build() {
    const weapons = G.city.guns().map((g, i) => ({ icon: G.icons.svg[i ? 'weapon' : 'attack'], label: g.name.replace(/^[^A-Za-z]+/, ''), sub: i ? g.mag + '/' + g.reserve : '', ring: i ? g.mag / g.size : 1, on: g.equipped, run: () => G.city.select(i) }));
    const transport = G.prompts.list().filter(o => o.transport).slice(0, 3).map(o => ({ icon: G.icons.svg.interact, label: o.verb, sub: '', ring: 1, run: o.run }));
    return (G.city.ride() ? [] : weapons).concat(transport);
  }
  function highlight(i) {
    if (i === sel) return; sel = i;
    [...root.querySelectorAll('.w')].forEach((e, k) => e.classList.toggle('on', k === i));
    root.querySelector('.mid').textContent = items[i] ? items[i].label : 'Choose';
    if (i >= 0 && navigator.vibrate) navigator.vibrate(6);
  }
  function aim(dx, dy) { if (Math.hypot(dx, dy) < 30) return; const n = items.length, a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2); highlight(Math.round(a / (Math.PI * 2) * n) % n); }
  const point = e => { const r = root.querySelector('.disc').getBoundingClientRect(); aim(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); };
  function show() {
    if (open || !G.city || (G.player && G.player.dead)) return;
    items = build(); if (!items.length) return;
    if (!root) {
      root = document.createElement('div'); root.id = 'wheel'; document.body.appendChild(root);
      addEventListener('pointermove', e => open && point(e)); addEventListener('pointerup', e => { if (open) { point(e); close(); } });
    }
    root.innerHTML = '<div class="disc">' + items.map((it, i) => { const a = i / items.length * Math.PI * 2; return `<div class="w" style="left:${50 + Math.sin(a) * 37}%;top:${50 - Math.cos(a) * 37}%;--r:${it.ring}"><i></i><span>${it.icon}<br>${it.label}<br>${it.sub}</span></div>`; }).join('') + '<div class="mid">Choose</div></div>';
    sel = -1; open = true; G.wheelOpen = true; root.style.display = 'block';
  }
  function close() { if (!open) return; open = false; G.wheelOpen = false; root.style.display = 'none'; const it = items[sel]; if (it) it.run(); }
  /* hold timers: a tap keeps its usual meaning, a hold opens the wheel */
  const timers = {};
  const hold = (key, tap) => ({ down() { if (!timers[key]) timers[key] = setTimeout(() => { timers[key] = 'open'; show(); }, 260); }, up() { const t = timers[key]; timers[key] = 0; if (t === 'open') close(); else if (t) { clearTimeout(t); if (tap) tap(); } } });
  const touch = hold('touch', () => G.city.cycle());
  /* keys arrive already remapped, and the pad sends the same ones: Tab holds, G tap switches, R tap reloads */
  const byKey = { Tab: hold('tab'), KeyG: hold('g', () => G.city.cycle()), KeyR: hold('r', () => G.city.reload()) };
  addEventListener('keydown', e => { const k = byKey[e.code]; if (!k) return; if (e.code === 'Tab') e.preventDefault(); if (!e.repeat) k.down(); });
  addEventListener('keyup', e => { const k = byKey[e.code]; if (k) k.up(); });
  function poll() {   // right stick picks a wedge while the wheel is open
    const p = open && navigator.getGamepads && [...navigator.getGamepads()].find(Boolean);
    if (p) aim((p.axes[2] || 0) * 100, (p.axes[3] || 0) * 100);
    requestAnimationFrame(poll);
  }
  requestAnimationFrame(poll);
  G.wheel = { touch, show, close, highlight: i => highlight(i), getState: () => ({ open, sel, items: items.map(i => i.label + (i.sub ? ' ' + i.sub : '')) }) };
})();
