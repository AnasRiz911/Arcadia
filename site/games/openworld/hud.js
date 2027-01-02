'use strict';
/* HUD and touch controls: map top-left, money and health top-right, round buttons on the right, pedals bottom-right. */
(function () {
  const ic = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
  const I = {
    cam: ic('<path d="M3 7h12v10H3zM15 11l6-3v8l-6-3"/>'), horn: ic('<path d="M3 10v4h4l10 5V5L7 10zM20 9v6"/>'),
    car: ic('<path d="M3 16v-4l2-5h14l2 5v4H3zM3 12h18M6 16v2M18 16v2"/>'), hand: ic('<circle cx="12" cy="12" r="7"/><path d="M12 8v5M12 16v.5M3 5a12 12 0 0 0 0 14M21 5a12 12 0 0 1 0 14"/>'),
    light: ic('<path d="M13 6a6 6 0 0 1 0 12zM3 7h6M3 12h6M3 17h6"/>'), door: ic('<path d="M4 21V11l7-8h8v18zM7 12h9M14 16h3"/>'),
    gun: ic('<path d="M3 7h18v5h-8l-2 7H6l2-7H3z"/>'), gas: ic('<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>'),
    brake: ic('<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h10M7 14h10"/>'),
  };
  const css = document.createElement('style'); css.textContent = `
  #vpad,.touch.drive #vpad,#acts,#vhelp{display:none!important}
  #tr{left:max(12px,env(safe-area-inset-left));right:auto;text-align:left}#mini{width:132px;height:96px;object-fit:cover;border-radius:8px;border:3px solid #000c;margin:0}
  #tr .info{background:none;border:0;padding:4px 0;backdrop-filter:none}
  #tl{left:auto;right:max(14px,env(safe-area-inset-right));text-align:right;background:none;border:0;backdrop-filter:none;padding:0;width:min(30vw,200px)}
  #tl>div:first-child{justify-content:flex-end;font:900 18px system-ui;-webkit-text-stroke:3px #000;paint-order:stroke fill}
  #gold{color:#8fe08a;order:-1}
  #side{position:absolute;right:max(14px,env(safe-area-inset-right));top:96px;display:flex;flex-direction:column;gap:8px}
  #side button,#pedals button{border-radius:50%;background:#0007;border:3px solid #000b;box-shadow:inset 0 0 0 2px #fffd;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;color:#fff;padding:0}
  #side button{width:50px;height:50px}#pedals button{width:78px;height:78px}
  #side svg,#pedals svg{width:56%;height:56%;fill:none;stroke:#fff;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
  #side button:active,#pedals button:active{background:#fff5;transform:scale(.93)}
  #pedals{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));display:none;gap:14px}
  .drive #pedals{display:flex}.drive #side{display:grid;grid-template-columns:auto auto}.drive .dv{display:flex}.dv{display:none!important}.drive .dv{display:flex!important}.drive .ft{display:none!important}
  #pedals .fire{display:none}.drive.armed #pedals .fire{display:flex}
  .nodoors [data-k=doorsOpen]{display:none!important}.drive #dash{bottom:6px}@media (max-height:460px){#side{top:74px;gap:5px}#side button{width:42px;height:42px}}`;
  document.head.appendChild(css);
  const box = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
  const btn = (k, icon, cls, label) => `<button data-k="${k}" class="${cls || ''}" aria-label="${label}">${I[icon]}</button>`;
  const side = box('side', btn('cam', 'cam', '', 'Camera') + btn('horn', 'horn', 'dv', 'Horn') + btn('use', 'car', 'dv', 'Exit vehicle') + btn('gun', 'gun', 'ft', 'Switch weapon') + btn('c', 'hand', 'dv', 'Handbrake') + btn('lightsOn', 'light', 'dv', 'Headlights') + btn('doorsOpen', 'door', 'dv', 'Doors'));
  const pedals = box('pedals', btn('atk', 'gun', 'fire', 'Fire') + btn('b', 'brake', '', 'Brake or down') + btn('a', 'gas', '', 'Accelerate or up'));
  const zooms = [1, 1.5, 0.75]; let z = 0;
  for (const b of [...side.children, ...pedals.children]) {
    const k = b.dataset.k;
    const set = on => e => {
      e.preventDefault(); const IN = G.IN; if (!IN) return;
      if (k === 'a' || k === 'b' || k === 'c') IN[k] = on;
      else if (k === 'atk') IN.atk = IN.hold = on;
      else if (on) { if (k === 'lightsOn' || k === 'doorsOpen') G.city.toggle(k); else if (k === 'cam') G.zoom = zooms[++z % 3]; else if (k === 'horn') beep(300, 0.4); else if (k === 'use') G.city.use(); else G.city.cycle(); }
    };
    if (k === 'gun') { b.addEventListener('pointerdown', e => { e.preventDefault(); G.wheel.touch.down(); }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => G.wheel.touch.up()); continue; }
    b.addEventListener('pointerdown', set(true)); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
  }
  setInterval(() => { const r = G.city && G.city.ride(); document.body.classList.toggle('nodoors', !!r && !!r.cls && /bike|moto|bus|truck/.test(r.cls) || !!r && /tank|heli|plane/.test(r.type)); }, 300);
  setInterval(() => document.body.classList.toggle('armed', /tank|heli|plane/i.test(document.getElementById('vname').textContent)), 150);
})();
