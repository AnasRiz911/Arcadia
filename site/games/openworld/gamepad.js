'use strict';
/* Arcadia Wilds: gamepad support (standard mapping). Buttons follow the saved bindings in controls.js,
   sticks use a radial dead zone with a gentle curve, and triggers are analogue. */
(function () {
  const trig = {};
  let was = [], moving = false, last = performance.now(), hp = null;
  const held = {};   // action id -> pad button that started it, so rebinding never leaves a key stuck
  function stick(x, y) {
    const m = Math.hypot(x, y), dz = 0.15;
    if (m < dz) return [0, 0];
    const k = Math.pow(Math.min(1, (m - dz) / (1 - dz)), 1.4) / m;
    return [x * k, y * k];
  }
  const toast = document.createElement('div');
  toast.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 56px);transform:translate(-50%,-12px);opacity:0;transition:.2s;background:#0b0f18e0;color:#f4f6fa;border:1px solid #ffffff24;border-radius:12px;padding:8px 14px;font:700 13px system-ui;pointer-events:none;z-index:50';
  document.body.appendChild(toast);
  const say = text => { toast.textContent = text; toast.style.opacity = 1; toast.style.transform = 'translate(-50%,0)'; clearTimeout(say.t); say.t = setTimeout(() => { toast.style.opacity = 0; toast.style.transform = 'translate(-50%,-12px)'; }, 2500); };
  addEventListener('gamepadconnected', () => say('Controller connected'));
  addEventListener('gamepaddisconnected', () => say('Controller disconnected'));

  function release(id) {
    const io = G.padIO; delete held[id];
    if (id !== 'pause') G.controls.emit(id, false);
    if (id === 'attack') io.IN.hold = false;
  }
  function poll(now) {
    requestAnimationFrame(poll);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const pad = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.mapping === 'standard'), io = G.padIO, C = G.controls;
    if (!pad) { for (const id in held) release(id); if (moving) { moving = false; io.IN.ly = 0; G.steer(0); } was = []; return; }
    if (!io || !C) return;
    const down = pad.buttons.map(b => b.pressed);
    let captured = false;
    down.forEach((d, i) => { if (d && !was[i] && C.padListen(i)) captured = true; });   // the rebinding panel is waiting for a button
    if (!captured && !C.listening) for (const a of C.padActions()) {
      const i = C.padBinding(a.id);
      if (down[i] && !was[i]) {
        held[a.id] = i;
        if (a.id === 'pause') { if (window.arcadiaBack) arcadiaBack(); }
        else C.emit(a.id, true);
        if (a.id === 'attack') io.IN.hold = true;
      }
    }
    for (const id in held) { const b = pad.buttons[held[id]]; if (!b || !b.pressed) release(id); }
    const used = C.padActions().map(x => C.padBinding(x.id));
    for (const [i, name] of [[7, 'a'], [6, 'b']]) {   // RT accelerate, LT brake, unless bound to something else
      const v = used.includes(i) || C.listening || !pad.buttons[i] ? 0 : pad.buttons[i].value;
      if (v > 0.05) { io.IN[name] = v; trig[name] = true; } else if (trig[name]) { io.IN[name] = false; trig[name] = false; }
    }
    was = down;
    const [x, y] = stick(pad.axes[0], pad.axes[1]);
    if (x || y || moving) { moving = !!(x || y); io.IN.ly = -y; G.steer(x); }
    const [cx, cy] = stick(pad.axes[2], pad.axes[3]), slow = held.aim === undefined ? 1 : 0.45;   // finer aim while aiming
    if (!G.wheelOpen) io.cam.yaw -= cx * 2.8 * slow * dt;
    if (!G.wheelOpen) io.cam.pitch = Math.max(-0.15, Math.min(1.15, io.cam.pitch + cy * 1.9 * slow * dt));
    const P = G.player;
    if (P) {   // rumble when hurt
      if (hp !== null && P.hp < hp && pad.vibrationActuator) pad.vibrationActuator.playEffect('dual-rumble', { duration: 180, strongMagnitude: 0.8, weakMagnitude: 0.4 }).catch(() => { });
      hp = P.hp;
    }
  }
  requestAnimationFrame(poll);
})();
