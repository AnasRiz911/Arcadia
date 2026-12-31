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
    return { holder, plan: planRig(holder) };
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
    r.pose(); live.push(r);
    const hb = tpl.plan.hands && bones[tpl.plan.hands[-1]];
    if (hb) { g.updateMatrixWorld(true); r.hand = { bone: hb, q: hb.getWorldQuaternion(new Q()), s: hb.getWorldScale(new V()).x || 1 }; }   // rest-pose calibration
    if (o && o.weapon) equip(r, o.weapon);
    return r;
  }

  /* ---------- weapons: parented to the right hand and calibrated against the rest pose ---------- */
  /* put a weapon model in the right hand, or clear it with name = '' */
  function equip(r, name) {
    if (!r || !r.hand || (r.held || '') === name) return;
    if (r.weapon) { r.weapon.parent.remove(r.weapon); r.weapon = null; r.held = ''; }
    const P = name && G.propPack && G.propPack.props && G.propPack.props['w_' + name];
    if (!P || !G.baked) return;   // not loaded yet: try again next frame
    r.held = name;
    const hb = r.hand.bone, hq = r.hand.q, hs = r.hand.s, want = new Q().setFromAxisAngle(AX, 0.3);   // barrel forward, tipped slightly down
    const holder = new T.Object3D(); holder.quaternion.copy(hq).invert().multiply(want);
    const off = new V(0, -0.07, 0.04).applyQuaternion(hq.clone().invert()).multiplyScalar(1 / hs); holder.position.copy(off);
    holder.scale.setScalar(1.15 / hs);
    const m = G.baked.mesh('prop:w_' + name, P.parts, null, G.propPack.textures); m.castShadow = false; m.position.set(0, -0.025, P.size[2] * 0.28); holder.add(m);
    hb.add(holder); r.weapon = holder;
  }

  /* ---------- loading ---------- */
  const single = {};
  G.rig = {
    equip,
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
    update(cam) {
      for (let i = live.length - 1; i >= 0; i--) {
        const r = live[i]; if (!r.g.parent && !r.keep) { live.splice(i, 1); continue; }
        let shown = true; for (let o = r.g; o; o = o.parent) if (!o.visible) { shown = false; break; }
        if (!shown) continue;
        if (cam) { const e = r.g.matrixWorld.elements, dx = e[12] - cam.position.x, dz = e[14] - cam.position.z; if (dx * dx + dz * dz > 25600) continue; }
        r.pose();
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
