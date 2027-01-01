'use strict';
/* Arcadia Wilds: controls. One list of actions, each with a default key and pad button.
   - Keyboard rebinding works at the event level: a capture listener turns the key the player chose into the
     default key the game code already listens for, and swallows the default key once it has been moved.
   - Pad buttons call G.controls.emit(action, down), which sends the same canonical key events.
   - Touch layout, steering style, button scale, opacity and haptics live here and are applied as CSS variables and body classes.
   - The Controls panel (menu -> Controls) edits all of it; everything is saved with store. */
(function () {
  /* id, label, default key, default pad button (null = fixed or none), glyph, rebindable on pad */
  const ACTIONS = [
    ['fwd', 'Move forward / Accelerate', 'KeyW', null, 'move'], ['back', 'Move back / Brake', 'KeyS', null, 'brake'],
    ['left', 'Move left / Steer left', 'KeyA', null, 'left'], ['right', 'Move right / Steer right', 'KeyD', null, 'right'],
    ['sprint', 'Sprint / Descend', 'ShiftLeft', 4, 'sprint'], ['jump', 'Jump / Handbrake / Ascend', 'Space', 0, 'jump'],
    ['roll', 'Roll', 'KeyQ', 1, 'roll'], ['attack', 'Attack / Fire', 'KeyF', 2, 'attack'],
    ['aim', 'Aim (hold)', 'KeyZ', null, 'aim'], ['interact', 'Enter / Exit / Interact', 'KeyE', 3, 'interact'],
    ['weapon', 'Switch weapon', 'KeyG', 12, 'weapon'], ['reload', 'Reload', 'KeyR', 5, 'reload'],
    ['horn', 'Horn', 'KeyH', 10, 'horn'], ['lights', 'Headlights', 'KeyL', 13, 'lights'],
    ['camera', 'Camera', 'KeyV', 11, 'camera'], ['map', 'Map', 'KeyM', 8, 'map'], ['pause', 'Pause / Back', 'Escape', 9, 'pause'],
  ].map(([id, label, def, pad, glyph]) => ({ id, label, def, pad, glyph }));
  const BY = Object.fromEntries(ACTIONS.map(a => [a.id, a]));
  const DEFAULT_TOUCH = { layout: 'standard', steer: 'arrows', scale: 100, opacity: 80, haptics: true };

  const C = G.controls = { actions: ACTIONS, listening: null };
  let keys = Object.assign({}, store.get('binds', {})), pads = Object.assign({}, store.get('padBinds', {}));
  C.touch = Object.assign({}, DEFAULT_TOUCH, store.get('touchCfg', {}));
  const save = () => { store.set('binds', keys); store.set('padBinds', pads); store.set('touchCfg', C.touch); };

  C.binding = id => keys[id] || BY[id].def;
  C.padBinding = id => id in pads ? pads[id] : BY[id].pad == null ? -1 : BY[id].pad;
  C.glyph = id => BY[id] ? BY[id].glyph : id;
  /* actions that share a key / pad button with another action */
  C.conflicts = (kind) => {
    const seen = {}, bad = new Set();
    for (const a of ACTIONS) { const v = kind === 'pad' ? C.padBinding(a.id) : C.binding(a.id); if (v === -1 || v == null) continue; (seen[v] = seen[v] || []).push(a.id); }
    for (const v in seen) if (seen[v].length > 1) for (const id of seen[v]) bad.add(id);
    return bad;
  };

  /* ---- keyboard remap ---- */
  let byCode = {};   // chosen code -> [actions]
  const rebuild = () => { byCode = {}; for (const a of ACTIONS) (byCode[C.binding(a.id)] = byCode[C.binding(a.id)] || []).push(a.id); };
  const fire = (type, code, repeat) => { const ev = new KeyboardEvent(type, { code, key: code, repeat: !!repeat, bubbles: true, cancelable: true }); ev.__arc = 1; dispatchEvent(ev); };
  const remap = e => {
    if (e.__arc) return;
    const c = e.code;
    if (C.listening) { if (e.type === 'keydown') capture(e); return; }
    if (c === 'Escape') return;                                      // Esc always steps back
    const hit = byCode[c];
    if (hit && !(hit.length === 1 && BY[hit[0]].def === c)) {        // bound to something, and not its own default
      e.stopImmediatePropagation(); e.preventDefault();
      for (const d of new Set(hit.map(id => BY[id].def))) fire(e.type, d, e.repeat);
    } else if (!hit && ACTIONS.some(a => a.def === c)) {             // an old default that was moved away
      e.stopImmediatePropagation(); e.preventDefault();
    }
  };
  addEventListener('keydown', remap, true); addEventListener('keyup', remap, true);

  /* gamepad (and anything else) drives the game with the canonical key of an action */
  C.emit = (id, down) => fire(down ? 'keydown' : 'keyup', BY[id].def);
  /* pad buttons -> actions, for gamepad.js */
  C.padActions = () => ACTIONS.filter(a => C.padBinding(a.id) >= 0);

  /* ---- actions that only exist here ---- */
  const zooms = [1, 1.5, 0.75]; let zi = 0, aimOld = null;
  C.cycleCam = () => { G.zoom = zooms[++zi % 3]; };
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === BY.horn.def && window.beep) beep(300, 0.4);
    if (e.code === BY.camera.def) C.cycleCam();
    if (e.code === BY.aim.def && G.cam && aimOld === null) { aimOld = G.cam.dist; G.cam.dist = Math.min(G.cam.dist, 3); }
  });
  addEventListener('keyup', e => { if (e.code === BY.aim.def && aimOld !== null && G.cam) { G.cam.dist = aimOld; aimOld = null; } });

  /* ---- touch ---- */
  C.buzz = (ms = 8) => { if (C.touch.haptics && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };
  C.applyTouch = () => {
    const t = C.touch, b = document.body, r = document.documentElement.style;
    for (const c of [...b.classList]) if (/^(lay|steer)-/.test(c)) b.classList.remove(c);
    b.classList.add('lay-' + t.layout, 'steer-' + t.steer);
    r.setProperty('--ts', (t.scale / 100).toFixed(2)); r.setProperty('--to', (t.opacity / 100).toFixed(2));
    save();
  };

  /* ---- panel ---- */
  const css = document.createElement('style'); css.textContent = `
  #ctl{position:absolute;inset:0;z-index:8;display:none;align-items:center;justify-content:center;background:#060a12e6;font-family:system-ui,sans-serif;color:#f4f6fa;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
  #ctl.on{display:flex}
  #ctl .pn{background:#0b0f18f0;border:1px solid #ffffff24;border-radius:20px;width:min(100%,560px);max-height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 40px #000a}
  #ctl header{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #ffffff1a}
  #ctl header h2{margin:0;font-size:17px;flex:1}
  #ctl button{font:700 13px system-ui;color:#f4f6fa;background:#1b2333;border:1px solid #ffffff26;border-radius:10px;padding:7px 12px;min-height:36px;touch-action:manipulation}
  #ctl button.on{background:#36E2C5;color:#0b0f18;border-color:#36E2C5}
  #ctl .tabs{display:flex;gap:6px;padding:8px 12px}#ctl .tabs button{flex:1}
  #ctl .body{overflow:auto;padding:4px 12px 12px;flex:1}
  #ctl .r{display:flex;align-items:center;gap:10px;padding:5px 0;border-bottom:1px solid #ffffff12;font-size:13px}
  #ctl .r>span:first-child{flex:1;min-width:0}#ctl .r button{min-width:86px}
  #ctl .r.bad button{border-color:#FF4D57;box-shadow:0 0 0 1px #FF4D57}
  #ctl .r.lis button{background:#F5C451;color:#0b0f18;border-color:#F5C451}
  #ctl .warn{color:#FF4D57;font-size:12px;min-height:16px;padding:4px 0}
  #ctl .sec{margin:8px 0 4px;color:#9AA6B8;font-size:11px;letter-spacing:.08em;text-transform:uppercase}
  #ctl .chips{display:flex;gap:6px;flex-wrap:wrap}
  #ctl input[type=range]{flex:1;min-width:120px;accent-color:#36E2C5}#ctl .val{width:42px;text-align:right;font-variant-numeric:tabular-nums;color:#9AA6B8}
  #ctl footer{display:flex;gap:8px;padding:8px 12px;border-top:1px solid #ffffff1a;justify-content:space-between;align-items:center;font-size:12px;color:#9AA6B8}
  @media (max-height:460px){#ctl .pn{border-radius:14px}#ctl header{padding:6px 10px}#ctl .tabs{padding:4px 10px}#ctl .r{padding:3px 0}#ctl button{min-height:32px;padding:5px 10px}}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'ctl'; document.body.appendChild(root);
  let tab = 'touch';
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const chips = (name, opts, cur) => `<div class="chips">${opts.map(([v, l]) => `<button data-set="${name}" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const slider = (name, label, min, max, v) => `<div class="r"><span>${label}</span><input type="range" data-slide="${name}" min="${min}" max="${max}" value="${v}"><span class="val">${v}%</span></div>`;

  function render() {
    const t = C.touch, kb = tab === 'keys', pd = tab === 'pad';
    let body = '';
    if (tab === 'touch') {
      body = `<div class="sec">Layout</div>${chips('layout', [['standard', 'Standard'], ['left', 'Left-handed'], ['compact', 'Compact / One-hand']], t.layout)}
      <div class="sec">Driving steering</div>${chips('steer', [['stick', 'Joystick'], ['arrows', 'Arrows'], ['wheel', 'Steering wheel']], t.steer)}
      <div class="sec">Buttons</div>${slider('scale', 'Button size', 75, 130, t.scale)}${slider('opacity', 'Opacity', 35, 100, t.opacity)}
      <div class="r"><span>Haptic buzz on press</span><button data-set="haptics" data-v="${!t.haptics}" class="${t.haptics ? 'on' : ''}">${t.haptics ? 'On' : 'Off'}</button></div>
      <div class="sec">Touch legend</div><div style="font-size:12px;line-height:2;color:#9AA6B8">${ACTIONS.filter(a => !['fwd', 'back', 'left', 'right', 'aim', 'pause'].includes(a.id)).map(a => `${I.badge(a.id, 'touch')} ${esc(a.label)}`).join('<br>')}</div>`;
    } else {
      const bad = C.conflicts(kb ? 'key' : 'pad'), list = kb ? ACTIONS : ACTIONS.filter(a => a.pad != null);
      body = list.map(a => {
        const lis = C.listening === a.id;
        return `<div class="r${bad.has(a.id) ? ' bad' : ''}${lis ? ' lis' : ''}"><span>${esc(a.label)}</span><button data-bind="${a.id}">${lis ? 'Press…' : kb ? I.key(C.binding(a.id)) : I.pad(C.padBinding(a.id), I.family === 'ps' ? 'ps' : I.family === 'xbox' ? 'xbox' : 'pad')}</button></div>`;
      }).join('') + `<div class="warn">${bad.size ? 'Highlighted actions share a ' + (kb ? 'key' : 'button') + ': both will trigger.' : ''}</div>` +
        (pd ? '<div style="font-size:12px;color:#9AA6B8">Sticks, triggers (throttle, brake, aim) and D-pad movement are fixed.</div>' : '<div style="font-size:12px;color:#9AA6B8">Click an action, then press the new key. Esc cancels. Esc always pauses or goes back.</div>');
    }
    root.innerHTML = `<div class="pn" role="dialog" aria-label="Controls"><header><h2>Controls</h2><button data-act="close">Close</button></header>
      <div class="tabs">${[['touch', 'Touch'], ['keys', 'Keyboard'], ['pad', 'Gamepad']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="body">${body}</div><footer><span>Saved automatically</span><button data-act="reset">Reset ${tab === 'touch' ? 'touch' : tab === 'keys' ? 'keyboard' : 'gamepad'} to defaults</button></footer></div>`;
  }
  const I = G.icons;
  function capture(e) {
    e.preventDefault(); e.stopImmediatePropagation();
    const id = C.listening; C.listening = null;
    if (e.code !== 'Escape') { keys[id] = e.code; rebuild(); save(); }
    render();
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; C.listening = null; return render(); }
    if (b.dataset.act === 'close') return C.close();
    if (b.dataset.act === 'reset') { if (tab === 'touch') { C.touch = Object.assign({}, DEFAULT_TOUCH); C.applyTouch(); } else if (tab === 'keys') { keys = {}; rebuild(); save(); } else { pads = {}; save(); } C.listening = null; return render(); }
    if (b.dataset.set) { const v = b.dataset.v; C.touch[b.dataset.set] = v === 'true' ? true : v === 'false' ? false : v; C.applyTouch(); return render(); }
    if (b.dataset.bind) { C.listening = tab === 'pad' ? 'pad:' + b.dataset.bind : b.dataset.bind; render(); }
  });
  root.addEventListener('input', e => { const n = e.target.dataset.slide; if (!n) return; C.touch[n] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value + '%'; C.applyTouch(); });

  /* a pad button pressed while listening (called by gamepad.js); returns true when it was used */
  C.padListen = i => {
    if (!C.listening || !String(C.listening).startsWith('pad:')) return false;
    if (i < 0 || i > 15) return true;
    pads[C.listening.slice(4)] = i; C.listening = null; save(); render(); return true;
  };
  C.open = () => { C.listening = null; render(); root.classList.add('on'); };
  C.close = () => { C.listening = null; root.classList.remove('on'); };
  C.isOpen = () => root.classList.contains('on');
  /* Android Back / Esc: step out of one layer. Returns true when it used the press. */
  C.back = () => { if (C.listening) { C.listening = null; render(); return true; } if (C.isOpen()) { C.close(); return true; } return false; };
  I.onChange(() => { if (C.isOpen()) render(); });

  rebuild(); C.applyTouch();
  /* key presses while a pad listen is active: Esc cancels */
  addEventListener('keydown', e => { if (C.listening && String(C.listening).startsWith('pad:') && e.code === 'Escape') { e.stopImmediatePropagation(); C.listening = null; render(); } }, true);
})();
