'use strict';
/* Arcadia Wilds: gamepad support (standard mapping). Buttons reuse the keyboard controls. */
(function () {
  const KEYS = { 0: 'Space', 1: 'KeyQ', 2: 'KeyF', 3: 'KeyE', 4: 'ShiftLeft', 5: 'KeyR' };   // A, B, X, Y, LB, RB
  let was = [], moving = false, last = performance.now();
  const dead = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
  const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }));
  function poll(now) {
    requestAnimationFrame(poll);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(p => p && p.mapping === 'standard'), io = G.padIO;
    if (!pad || !io) return;
    const down = pad.buttons.map(b => b.pressed), edge = i => down[i] !== !!was[i];
    if (down[9] && edge(9) && window.arcadiaBack) arcadiaBack();   // Start: pause or resume
    for (const i in KEYS) if (edge(+i)) key(down[i] ? 'keydown' : 'keyup', KEYS[i]);
    if (edge(2)) io.IN.hold = !!down[2];       // hold X for automatic fire
    if (edge(7)) io.IN.a = !!down[7];          // RT: accelerate / climb
    if (edge(6)) io.IN.b = !!down[6];          // LT: brake / descend
    const x = dead(pad.axes[0]), y = dead(pad.axes[1]);
    if (x || y || moving) { moving = !!(x || y); io.IN.ly = -y; G.steer(x); }
    io.cam.yaw -= dead(pad.axes[2]) * 2.6 * dt;
    io.cam.pitch = Math.max(-0.15, Math.min(1.15, io.cam.pitch + dead(pad.axes[3]) * 1.8 * dt));
    was = down;
  }
  requestAnimationFrame(poll);
})();
