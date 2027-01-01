'use strict';
/* Arcadia Wilds: touch button look and feel: vector glyphs, press scale, haptics, cooldown and stamina rings. */
(function () {
  const $ = id => document.getElementById(id), css = document.createElement('style');
  css.textContent = `.tb b,#vpad button{background:rgba(10,14,22,.52)!important;border:1.5px solid #ffffff59!important;box-shadow:inset 0 1px 0 #ffffff26,0 3px 10px #0006;color:#f4f6fa;transition:scale .08s}
.tb b.down,#vpad button.down{scale:.93}
.tb b svg{width:46%;height:46%;pointer-events:none}.tb #bAtk{border-color:#ff4d57b0!important}
.tb b::after{content:"";position:absolute;inset:-5px;border-radius:50%;background:conic-gradient(#36e2c5 calc(var(--r,0)*1turn),transparent 0);-webkit-mask:radial-gradient(closest-side,transparent 91%,#000 92%);mask:radial-gradient(closest-side,transparent 91%,#000 92%);pointer-events:none}
#vpad #va,#vpad #vb{border-radius:18px;height:104px;background:linear-gradient(#ffffff2e,#0a0e16b0 45%,#0a0e16d0)!important}
#vpad #va{width:74px;border-bottom:5px solid #36e2c5!important}#vpad #vb{width:64px;height:86px;border-bottom:5px solid #ff4d57!important}
@media (max-height:420px){#bJump{right:96px!important;bottom:82px!important}}
@media (max-width:480px){#arrows{left:8px!important;gap:6px!important}#arrows button{width:58px!important;height:58px!important}#pedals{right:8px!important;gap:6px!important}#pedals button{width:60px!important;height:70px!important}body #dash{bottom:auto!important;top:140px!important;left:8px!important;right:auto!important;transform:scale(.8)!important;transform-origin:left top}}`;
  document.head.appendChild(css);
  for (const [id, glyph] of [['bAtk', 'attack'], ['bJump', 'jump'], ['bRoll', 'roll']]) if ($(id) && G.icons.svg[glyph]) $(id).innerHTML = G.icons.svg[glyph];
  addEventListener('touchstart', e => {
    const el = e.target.closest && e.target.closest('.tb b,#vpad button,#arrows button'); if (!el) return;
    el.classList.add('down'); if (G.controls && G.controls.touch.haptics && navigator.vibrate) navigator.vibrate(8);
    const up = () => { el.classList.remove('down'); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', up); };
    el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
  }, { capture: true, passive: true });
  const full = {}, ring = (id, v) => $(id) && $(id).style.setProperty('--r', v.toFixed(2));
  const cooling = (id, left) => { full[id] = left > 0 ? Math.max(full[id] || 0, left) : 0; ring(id, full[id] ? left / full[id] : 0); };
  setInterval(() => {
    const P = G.player; if (!P) return;
    const a = G.city && G.city.ammo(); cooling('bAtk', a && a.reloading ? a.left : P.atkT || 0); cooling('bRoll', P.roll || 0);
    ring('bJump', P.maxSt && P.st < P.maxSt - 1 ? Math.max(0, P.st / P.maxSt) : 0);   // stamina
  }, 80);
})();
