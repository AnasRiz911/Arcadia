/* Imported, skinned characters (player, pedestrians, police, soldiers).
   Most of the supplied rigs ship without animation clips, so they are posed from code on top of their own skeleton:
   the game keeps writing hip/arm rotations to small invisible joint objects (the same interface G.human had) and
   this module turns them into bone rotations every frame. If anything fails to load, G.human is used instead. */
(function () {
  const T = THREE, V = T.Vector3, Q = T.Quaternion;
  const AX = new V(1, 0, 0), live = [], tpls = { ped: [], cop: [], thug: [] };
  const wp = b => b.getWorldPosition(new V());
  const nm = b => b.name;
  const buf64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const parse = b => new Promise((res, rej) => new T.GLTFLoader().parse(b, '', res, rej));

  /* ---------- skeleton discovery: works for Mixamo, Character Creator, Biped and the custom player rig ---------- */
  const isShin = n => /(calf|knee|leg)\d*$/i.test(n) && !/up|thigh|twist|share|toe|foot/i.test(n);
  const isFore = n => /(forearm|fore_arm|elbow)\d*$/i.test(n) && !/twist|share|ctrl/i.test(n);
  function discover(root) {
    const bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
    const kids = b => b.children.filter(c => c.isBone);
    const out = { legs: [], arms: [] };
    for (const b of bones) {
      if (isShin(nm(b)) && b.parent && b.parent.isBone) { const foot = kids(b).find(c => /foot|ankle/i.test(nm(c))) || kids(b)[0]; if (foot) out.legs.push({ up: b.parent, mid: b, end: foot }); }
      else if (isFore(nm(b)) && b.parent && b.parent.isBone) { const hand = kids(b).find(c => /hand|wrist/i.test(nm(c))) || kids(b)[0]; if (hand) out.arms.push({ up: b.parent, mid: b, end: hand }); }
    }
    return out;
  }

  /* ---------- rest pose: straighten T-poses and gesture poses into a relaxed standing pose ---------- */
  function planRig(holder) {
    holder.updateMatrixWorld(true);
    const d = discover(holder);
    if (d.legs.length < 2 || d.arms.length < 2) return null;
    const cx = d.legs.reduce((a, l) => a + wp(l.up).x, 0) / d.legs.length, plan = [], I = new Q();
    /* every controlled bone ends up with  local = head * dynamic * tail,  where head/tail fold in the rest pose */
    const add = (kind, side, b, Rp, Rc) => {
      const P = b.parent.getWorldQuaternion(new Q()), Pinv = P.clone().invert(), q0 = b.quaternion.clone();
      plan.push({ kind, side, name: nm(b), head: Pinv.clone().multiply(Rp.clone().invert()), tail: Rp.clone().multiply(Rc).multiply(P).multiply(q0) });
    };
    const chain = (c, kind, side, t1, t2) => {
      const pa = wp(c.up), pb = wp(c.mid), pe = wp(c.end), d1 = pb.clone().sub(pa).normalize(), d2 = pe.sub(pb).normalize();
      const R1 = new Q().setFromUnitVectors(d1, t1.clone().normalize());
      const Rc = new Q().setFromUnitVectors(d2, t2.clone().normalize().applyQuaternion(R1.clone().invert()));
      add(kind + 'Up', side, c.up, I, R1);          // upper bone: rotate so it hangs along t1
      add(kind + 'Mid', side, c.mid, R1, Rc);       // lower bone: flex about the model X axis after the upper bone, rest so it hangs along t2
    };
    for (const l of d.legs) { const s = Math.sign(wp(l.up).x - cx) || 1; chain(l, 'leg', s, new V(s * 0.05, -1, 0), new V(s * 0.03, -1, 0.02)); }
    plan.hands = {};
    for (const a of d.arms) { const s0 = Math.sign(wp(a.up).x - cx) || 1; plan.hands[s0] = nm(a.end); }
    for (const a of d.arms) { const s = Math.sign(wp(a.up).x - cx) || 1; chain(a, 'arm', s, new V(s * 0.17, -1, 0.02), new V(s * 0.10, -1, 0.16)); }
    return plan;
  }

  /* ---------- template preparation ---------- */
  function box(o) { return new T.Box3().setFromObject(o, true); }
  function prepare(scene, height, scale) {
    const holder = new T.Group(); holder.add(scene); holder.updateMatrixWorld(true);
    { /* some figures are authored turned away from +Z: face them forward using the direction their feet point */
      const d = discover(holder), f = new V();
      for (const l of d.legs) { const toe = l.end.children.find(c => c.isBone); if (toe) f.add(wp(toe).sub(wp(l.end))); }
      f.y = 0; if (f.lengthSq() > 1e-8) { scene.rotation.y -= Math.atan2(f.x, f.z); holder.updateMatrixWorld(true); }
    }
    let b = box(holder); const s = scale || height / (b.max.y - b.min.y);
    scene.scale.multiplyScalar(s); holder.updateMatrixWorld(true); b = box(holder);
    scene.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); holder.updateMatrixWorld(true);
    scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return { holder, plan: planRig(holder), h: box(holder).max.y - box(holder).min.y };
  }


  /* ---------- clips: the supplied rigs ship with none, so they are generated from the same joint plan and played through AnimationMixer ---------- */
  const LOOP = { idle: 1, walk: 1, run: 1, sprint: 1, fall: 1, swim: 1, aim: 1 };
  function makeClips(tpl) {
    if (tpl.clips) return tpl.clips;
    const plan = tpl.plan, clips = {}, N = 24, qd = new Q(), eu = new T.Euler(), tmp = new Q();
    const legLen = Math.max(0.6, (tpl.h || 1.75) * 0.5);
    /* pose(t01) -> { l: [leftLegAngle, rightLegAngle], a: [[x,y,z] left arm, [x,y,z] right arm] } */
    const cyc = (amp, armK) => t => { const s = Math.sin(t * 6.2832) * amp; return { l: [s, -s], a: [[-s * armK, 0, 0], [s * armK, 0, 0]] }; };
    const ss = x => x * x * (3 - 2 * x), cl = x => Math.min(1, Math.max(0, x));
    const defs = {
      idle:   { d: 2.6, f: t => { const s = Math.sin(t * 6.2832) * 0.035; return { l: [0, 0], a: [[s, 0, 0.02], [-s, 0, -0.02]] }; } },
      walk:   { d: 1.05, f: cyc(0.5, 0.9), v: 1 },
      run:    { d: 0.72, f: cyc(0.95, 1.0), v: 1 },
      sprint: { d: 0.56, f: cyc(1.2, 1.05), v: 1 },
      jump:   { d: 0.55, f: t => { const s = ss(cl(t * 2.2)); return { l: [0.9 * s, -0.25 * s], a: [[-0.9 * s, 0, 0.5 * s], [-0.9 * s, 0, -0.5 * s]] }; } },
      fall:   { d: 0.6, f: t => { const s = Math.sin(t * 6.2832) * 0.08; return { l: [0.5 + s, -0.3 - s], a: [[-0.35, 0, 1.0], [-0.35, 0, -1.0]] }; } },
      swim:   { d: 1.2, f: t => { const s = Math.sin(t * 6.2832); return { l: [0.35 * Math.sin(t * 18.85), -0.35 * Math.sin(t * 18.85)], a: [[-1.4 + s * 1.1, 0, 0.3], [-1.4 - s * 1.1, 0, -0.3]] }; } },
      attack: { d: 0.42, f: t => { const k = ss(cl(t)); return { l: [0.35 * (1 - k), -0.35 * (1 - k)], a: [[-0.5 + k * 0.6, 0, 0.1], [-2.4 + k * 3.6, 0, 0.1]] }; } },
      aim:    { d: 1.0, f: t => { const s = Math.sin(t * 6.2832) * 0.012; return { l: [0.1, -0.1], a: [[-1.25 + s, 0.35, 0], [-1.5 + s, 0, 0]] }; } },
      hit:    { d: 0.38, f: t => { const e = Math.sin(cl(t) * 3.1416); return { l: [0.35 * e, -0.2 * e], a: [[-0.7 * e, 0, 0.5 * e], [-0.7 * e, 0, -0.5 * e]] }; } },
      getup:  { d: 1.1, f: t => { const k = 1 - ss(cl(t)); return { l: [1.35 * k, 1.1 * k], a: [[-0.9 * k, 0, 0.3 * k], [-0.9 * k, 0, -0.3 * k]] }; } },
    };
    for (const name in defs) {
      const D = defs[name], times = [], vals = {}; for (const c of plan) vals[c.name] = [];
      const loop = !!LOOP[name], frames = loop ? N : N;
      const prev = {};
      for (let k = 0; k <= frames; k++) {
        const t = k / frames, p = D.f(loop && k === frames ? 0 : t); times.push(t * D.d);
        for (const c of plan) {
          const i = c.side < 0 ? 0 : 1, a = p.l[i], ar = p.a[i];
          if (c.kind === 'legUp') qd.setFromAxisAngle(AX, a);
          else if (c.kind === 'legMid') qd.setFromAxisAngle(AX, Math.max(0, a) * 1.25 + Math.abs(a) * 0.2);
          else if (c.kind === 'armUp') qd.setFromEuler(eu.set(ar[0], ar[1], ar[2], 'XYZ'));
          else qd.setFromAxisAngle(AX, -0.18 - Math.abs(ar[0]) * 0.9);
          tmp.copy(c.head).multiply(qd).multiply(c.tail);
          const pv = prev[c.name]; if (pv && pv.dot(tmp) < 0) { tmp.x = -tmp.x; tmp.y = -tmp.y; tmp.z = -tmp.z; tmp.w = -tmp.w; }
          prev[c.name] = (prev[c.name] || new Q()).copy(tmp); vals[c.name].push(tmp.x, tmp.y, tmp.z, tmp.w);
        }
      }
      const tr = plan.map(c => new T.QuaternionKeyframeTrack(c.name + '.quaternion', times, vals[c.name]));
      const clip = new T.AnimationClip(name, D.d, tr);
      if (D.v) { const amp = { walk: 0.5, run: 0.95, sprint: 1.2 }[name]; clip.userData = { v: 4 * legLen * Math.sin(amp) / D.d }; }
      clips[name] = clip;
    }
    return tpl.clips = clips;
  }
  function attachAnim(r, tpl, body, bones) {
    let clips; try { clips = makeClips(tpl); } catch (e) { console.warn('clips failed', e); return; }
    const mixer = new T.AnimationMixer(body), acts = {};
    for (const n in clips) { const a = mixer.clipAction(clips[n]); if (LOOP[n]) a.setLoop(T.LoopRepeat); else { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } acts[n] = a; }
    let cur = null, once = 0; r.mixer = mixer; r.anim = true; r.state = '';
    const to = (n, ts, fade) => {
      const a = acts[n]; if (!a) return; a.timeScale = ts;
      if (cur === a) return;
      a.reset().setEffectiveWeight(1).play(); if (cur) cur.crossFadeTo(a, fade === undefined ? 0.18 : fade, false); cur = a; r.state = n;
    };
    /* locomotion: pick the clip by ground speed and scale playback so the feet match the ground */
    r.locomote = (speed, o) => {
      o = o || {}; if (once > 0) return;
      if (o.swim) return to('swim', 0.6 + speed * 0.3);
      if (o.air) return to(o.vy > 1 ? 'jump' : 'fall', 1);
      if (o.aim && speed < 3.2) return to('aim', 1);
      if (speed < 0.25) return to('idle', 1);
      const n = speed < 3.4 ? 'walk' : speed < 8.2 ? 'run' : 'sprint', v = clips[n].userData.v || 3;
      to(n, Math.min(2.4, Math.max(0.5, speed / v)));
    };
    /* one-shots (attack, hit, getup) play over the top for their duration */
    r.once = (n, dur) => { const a = acts[n]; if (!a) return; a.timeScale = dur ? clips[n].duration / dur : 1; once = (dur || clips[n].duration) + 0.02; cur = null; for (const k in acts) if (acts[k] !== a) acts[k].fadeOut(0.08); a.reset().setEffectiveWeight(1).fadeIn(0.06).play(); r.state = n; cur = a; };
    r.tick = dt => { if (once > 0) { once -= dt; if (once <= 0) { cur = null; r.state = ''; } } mixer.update(dt); };
    to('idle', 1, 0);
    r.setWeapon = n => { if (r.weapon && r.weapon.parent) r.weapon.parent.remove(r.weapon); r.weapon = r.weaponMesh = null; if (n) holdWeapon(r, body, bones, tpl, n); };
    r.muzzle = () => { if (!r.weaponMesh) return null; r.weaponMesh.updateWorldMatrix(true, false); return r.muzzleLocal.clone().applyMatrix4(r.weaponMesh.matrixWorld); };
  }

  /* ---------- an instance ---------- */
  function instance(tpl, o) {
    const body = T.SkeletonUtils.clone(tpl.holder), g = new T.Group();
    g.add(body); const bones = {}; body.traverse(x => { if (x.isBone) bones[x.name] = x; });
    const legs = [new T.Object3D(), new T.Object3D()], arms = [new T.Object3D(), new T.Object3D()];
    const chains = tpl.plan.map(c => ({ c, bone: bones[c.name] })).filter(c => c.bone);
    const qd = new Q(), qt = new Q(), eu = new T.Euler(); let ph = Math.random() * 6.28;
    const r = { g, body, legs, arms, swing: !!(o && o.swing), pose() {
      for (const { c, bone } of chains) {
        const i = c.side < 0 ? 0 : 1, a = legs[i].rotation.x;
        if (c.kind === 'legUp') qd.setFromAxisAngle(AX, a);
        else if (c.kind === 'legMid') qd.setFromAxisAngle(AX, Math.max(0, a) * 1.25 + Math.abs(a) * 0.2);
        else if (c.kind === 'armUp') { if (r.swing) arms[i].rotation.x = -a * 0.8; qd.setFromEuler(eu.set(arms[i].rotation.x, arms[i].rotation.y, arms[i].rotation.z, 'XYZ')); }
        else qd.setFromAxisAngle(AX, -0.18 - Math.abs(arms[i].rotation.x) * 0.9);
        qt.copy(c.head).multiply(qd).multiply(c.tail); bone.quaternion.copy(qt);
      }
    } };
    r.pose(); live.push(r); if (o && o.anim) attachAnim(r, tpl, body, bones);
    if (o && o.weapon) holdWeapon(r, body, bones, tpl, o.weapon);
    return r;
  }

  /* ---------- weapons: parented to the right hand and calibrated against the rest pose ---------- */
  function holdWeapon(r, body, bones, tpl, name) {
    const P = G.propPack && G.propPack.props && G.propPack.props['w_' + name], hb = tpl.plan.hands && bones[tpl.plan.hands[-1]];
    if (!P || !hb || !G.baked) return;
    r.g.updateMatrixWorld(true);
    const hq = hb.getWorldQuaternion(new Q()), hs = hb.getWorldScale(new V()).x || 1, want = new Q().setFromAxisAngle(AX, 0.3);   // barrel forward, tipped slightly down
    const holder = new T.Object3D(); holder.quaternion.copy(hq).invert().multiply(want);
    const off = new V(0, -0.07, 0.04).applyQuaternion(hq.clone().invert()).multiplyScalar(1 / hs); holder.position.copy(off);
    holder.scale.setScalar(1.15 / hs);
    const gp = (G.SCALE.grips || {})[name] || {}; if (gp.pos) holder.position.add(new V(gp.pos[0], gp.pos[1], gp.pos[2])); if (gp.s) holder.scale.multiplyScalar(gp.s); if (gp.rot) holder.quaternion.multiply(new Q().setFromAxisAngle(AX, gp.rot));
    const m = G.baked.mesh('prop:w_' + name, P.parts, null, G.propPack.textures); m.castShadow = false; m.position.set(0, -0.025, P.size[2] * 0.28); holder.add(m);
    hb.add(holder); r.weapon = holder; r.weaponMesh = m; r.muzzleLocal = new V(0, 0.02, (gp.muzzle !== undefined ? gp.muzzle : P.size[2] * 0.5));
  }

  /* ---------- loading ---------- */
  const single = {};
  G.rig = {
    ready: false,
    load() {
      if (this.promise) return this.promise;
      const need = new Promise(res => { if (G.glbB64) return res(); const s = document.createElement('script'); s.src = 'openworld/chars.js'; s.onload = s.onerror = () => res(); document.head.appendChild(s); });
      this.promise = need.then(() => { const D = G.glbB64 || {}; return Promise.all(Object.keys(D).map(n => parse(buf64(D[n])).then(gl => ({ n, gl })))); }).then(list => {
        for (const { n, gl } of list) {
          try {
            if (n === 'peds') splitPack(gl.scene);
            else { const S = G.SCALE, h = { player: S.player, cop: S.cop, soldier: S.soldier, civ3: S.civ }[n] || S.civ; const t = prepare(gl.scene, h); if (t.plan) { single[n] = t; if (n === 'cop') tpls.cop.push(t); if (n === 'civ3') { tpls.ped.push(t); tpls.thug.push(t); } } }
          } catch (e) { console.error('character', n, e); }
        }
        this.ready = !!single.player; return this.ready;
      }).catch(e => { console.error('characters failed to load', e); return false; });
      return this.promise;
    },
    /* a drop-in for G.human: returns { g, legs, arms } or null when the imported models are not available */
    make(kind, o) {
      if (!this.ready) return null;
      let t = null;
      if (kind === 'player') t = single.player;
      else if (kind === 'soldier') t = single.soldier;
      else if (kind === 'cop') { const l = tpls.cop; t = l[(Math.random() * l.length) | 0]; }
      else { const l = tpls[kind === 'thug' ? 'thug' : 'ped']; t = l.length ? l[(Math.random() * l.length) | 0] : null; }
      return t ? instance(t, o) : null;
    },
    update(cam, dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const r = live[i]; if (!r.g.parent && !r.keep) { live.splice(i, 1); continue; }
        let shown = true; for (let o = r.g; o; o = o.parent) if (!o.visible) { shown = false; break; }
        if (!shown) continue;
        if (cam) { const e = r.g.matrixWorld.elements, dx = e[12] - cam.position.x, dz = e[14] - cam.position.z; if (dx * dx + dz * dz > 25600) continue; }
        if (r.anim) r.tick(dt || 0.016); else r.pose();
      }
    },
    count: () => live.length,
    info: () => ({ ready: G.rig.ready, ped: tpls.ped.length, thug: tpls.thug.length, cop: tpls.cop.length, single: Object.keys(single), live: live.length }),
    templates: () => ({ single, tpls }),
    instance,
  };

  /* the pedestrian pack holds every character in one file: give each its own template (adults only) */
  function splitPack(scene) {
    scene.updateMatrixWorld(true);
    const groups = new Map();
    scene.traverse(m => { if (m.isSkinnedMesh) { let b = m.skeleton.bones[0]; while (b.parent && b.parent.isBone) b = b.parent; if (!groups.has(b.name)) groups.set(b.name, { root: b.name, meshes: [] }); groups.get(b.name).meshes.push(m.name); } });
    const REF = G.SCALE.adult.max / 1.83;   // the pack's tallest figure is 1.83 units: scale everyone alike so heights stay varied (tallest = max adult height)
    for (const grp of groups.values()) {
      const body = grp.meshes.find(n => /^(casual|doctor|elder|little|police)/i.test(n)) || grp.meshes[0];
      if (/little|boy|kid|child/i.test(body)) continue;
      const c = T.SkeletonUtils.clone(scene), drop = [];
      c.traverse(o => { if (o.isSkinnedMesh) { if (!grp.meshes.includes(o.name)) drop.push(o); } else if (o.isMesh) drop.push(o); else if (o.isBone && o.name !== grp.root && !(o.parent && o.parent.isBone)) drop.push(o); });
      drop.forEach(o => o.parent && o.parent.remove(o));
      const t = prepare(c, 0, REF); if (!t.plan) continue;
      if (/^police/i.test(body)) tpls.cop.push(t); else { tpls.ped.push(t); if (/Male/.test(body) && !/Female/.test(body)) tpls.thug.push(t); }
    }
  }
})();
