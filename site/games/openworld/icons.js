'use strict';
/* Arcadia Wilds: input glyph library. Zero-dependency inline SVG for five prompt families
   (touch, keyboard and mouse, Xbox, PlayStation, generic pad). The family follows whatever the player used last.
   G.icons.badge(action) returns HTML for the current family; any element with data-glyph="action" is kept up to date. */
(function () {
  const st = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  /* action glyphs (touch buttons and legends) */
  const SVG = {
    move: st('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'),
    jump: st('<path d="M12 19V6M6 11l6-6 6 6"/>'),
    roll: st('<path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"/>'),
    attack: st('<path d="M5 19l11-11M14 5h5v5M7 17l-2 2M9 15l-3-1"/>'),
    interact: st('<path d="M4 21V11l7-8h8v18zM7 12h9M14 16h3"/>'),
    sprint: st('<path d="M4 17l4-4M2 13l4-4M8 19l6-6 4 1 3-5M14 5a1.6 1.6 0 1 0 0 .01"/>'),
    weapon: st('<path d="M3 8h13l2 2h3v3h-8l-1 5H8l1-5H3z"/>'),
    reload: st('<path d="M5 12a7 7 0 0 1 12-5l2-2v6h-6l2-2a5 5 0 1 0 1 5"/>'),
    horn: st('<path d="M3 10v4h4l10 5V5L7 10zM20 9v6"/>'),
    lights: st('<path d="M13 6a6 6 0 0 1 0 12zM3 7h6M3 12h6M3 17h6"/>'),
    camera: st('<path d="M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.5 3.5 0 1 0 0-.01"/>'),
    handbrake: st('<circle cx="12" cy="12" r="7"/><path d="M12 8v5M12 16v.5M3 5a12 12 0 0 0 0 14M21 5a12 12 0 0 1 0 14"/>'),
    accel: st('<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>'),
    brake: st('<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h10M7 14h10"/>'),
    pause: st('<path d="M8 5v14M16 5v14"/>'),
    map: st('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'),
    aim: st('<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'),
    left: st('<path d="M14 5l-7 7 7 7"/>'),
    right: st('<path d="M10 5l7 7-7 7"/>'),
    wheel: st('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3 12h6.5M14.5 12H21M12 14.5V21"/>'),
  };

  /* ---- keyboard ---- */
  const KEY = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', Backspace: 'Bksp', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Quote: "'", Backslash: '\\' };
  const keyName = c => !c ? '–' : KEY[c] || c.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
  const key = c => { const n = keyName(c); return `<span class="gk${n.length > 2 ? ' w' : ''}">${n}</span>`; };

  /* ---- gamepads: standard-mapping buttons 0..15 ---- */
  const COL = { xbox: ['#3fae49', '#e0403a', '#2d7fe0', '#f2c230'], pad: ['#8a94a3', '#8a94a3', '#8a94a3', '#8a94a3'] };
  const PSC = ['#6aa9ff', '#ff6b7a', '#e58bd0', '#5fd38d'];
  const LET = ['A', 'B', 'X', 'Y'];
  const SH = { xbox: ['LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'], ps: ['L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'], pad: ['L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3'] };
  const psShape = i => ['<path d="M7 7l10 10M17 7L7 17"/>', '<circle cx="12" cy="12" r="5.2"/>', '<rect x="7" y="7" width="10" height="10" rx="1"/>', '<path d="M12 6.5l5.6 9.7H6.4z"/>'][i];
  const DPAD = ['up', 'down', 'left', 'right'];
  function pad(i, fam) {
    fam = fam === 'ps' || fam === 'xbox' ? fam : 'pad';
    if (i == null || i < 0) return '<span class="gk">–</span>';
    if (i < 4) {
      if (fam === 'ps') return `<span class="gp" style="color:${PSC[i]}">${st(psShape(i))}</span>`;
      return `<span class="gp" style="background:${COL[fam][i]};color:${fam === 'xbox' ? '#fff' : '#0b0f18'}">${LET[i]}</span>`;
    }
    if (i < 12) return `<span class="gk w">${SH[fam][i - 4]}</span>`;
    const d = DPAD[i - 12];
    return `<span class="gp dp">${st({ up: '<path d="M9 4h6v6l-3 3-3-3zM4 9v6h6M20 9v6h-6" opacity=".35"/><path d="M9 4h6v6l-3 3-3-3z"/>', down: '<path d="M9 20h6v-6l-3-3-3 3z"/>', left: '<path d="M4 9v6h6l3-3-3-3z"/>', right: '<path d="M20 9v6h-6l-3-3 3-3z"/>' }[d])}</span>`;
  }

  const css = document.createElement('style'); css.textContent = `
  .gk{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:6px;background:#f4f6fa;color:#0b0f18;font:800 11px/1 system-ui;box-shadow:0 2px 0 #9aa6b8;vertical-align:middle}
  .gk.w{padding:0 8px}
  .gp{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#0b0f18;border:1.5px solid #ffffff55;box-sizing:border-box;font:800 11px/1 system-ui;vertical-align:middle}
  .gp svg{width:15px;height:15px;stroke-width:2.2}.gp.dp{background:#1b2333}
  .gt{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#0b0f18b0;border:1.5px solid #ffffff66;box-sizing:border-box;color:#fff;vertical-align:middle}.gt svg{width:14px;height:14px}
  .gm{display:inline-flex;align-items:center;gap:4px;vertical-align:middle}`;
  document.head.appendChild(css);

  const I = G.icons = { family: 'touch', svg: SVG, keyName, key, pad, listeners: [] };
  const coarse = matchMedia('(pointer:coarse)').matches;
  I.family = coarse ? 'touch' : 'kbm';

  /* HTML for an action's prompt in the current (or given) family */
  I.badge = (action, fam) => {
    fam = fam || I.family; const C = G.controls;
    if (fam === 'touch') return `<span class="gt">${SVG[(C && C.glyph(action)) || action] || SVG.interact}</span>`;
    if (fam === 'kbm') return key(C ? C.binding(action) : '');
    return pad(C ? C.padBinding(action) : -1, fam);
  };
  I.refresh = root => { for (const el of (root || document).querySelectorAll('[data-glyph]')) el.innerHTML = I.badge(el.dataset.glyph); };
  const set = f => { if (f === I.family) return; I.family = f; I.refresh(); for (const fn of I.listeners) fn(f); };
  I.set = set; I.onChange = fn => I.listeners.push(fn);

  addEventListener('touchstart', () => set('touch'), { passive: true, capture: true });
  addEventListener('keydown', e => { if (!e.__arc) set('kbm'); }, true);
  addEventListener('mousedown', e => { if (e.pointerType !== 'touch' && !('ontouchstart' in window && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) set('kbm'); }, true);
  /* gamepad families are announced by gamepad.js (it knows which pad is in use) */
  I.padUsed = p => set(/054c|playstation|dualshock|dualsense|ps4|ps5/i.test(p.id) ? 'ps' : /xbox|xinput|045e|microsoft/i.test(p.id) ? 'xbox' : 'pad');
  document.addEventListener('DOMContentLoaded', () => I.refresh());
})();
