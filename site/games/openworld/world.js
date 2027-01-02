'use strict';
/* Arcadia Wilds: terrain chunks and the plants that grow on them. Streams chunks around the player. */
(function () {
  const C = THREE.Color, V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
  const tmpM = new M4(), tmpP = new V3(), tmpQ = new Q4(), tmpS = new V3(), up = new V3(0, 1, 0), col = new C();

  /* ---- terrain colours ---- */
  const cSand = new C(0xdac68c), cWet = new C(0xb39d68), cGrassA = new C(0x5da331), cGrassB = new C(0x93b043), cForest = new C(0x3a7829),
    cRock = new C(0x7b746c), cRock2 = new C(0x9c9084), cSnow = new C(0xf4f8fc), cDeep = new C(0x113c58), cShallow = new C(0x2b7f93), cFoam = new C(0xe9f5f5);
  function terrainColor(x, z, h, sl, o) {
    const n = noise2(x * 0.08, z * 0.08) * 0.5 + 0.5;
    if (h < 0) {
      o.copy(cSand).lerp(cShallow, smooth(0.0, -2.2, h)).lerp(cDeep, smooth(-2.0, -13, h));
      o.lerp(cFoam, smooth(-0.55, -0.05, h) * 0.6 * (0.4 + n)); return;
    }
    const m = moistAt(x, z), f = forestAt(x, z);
    o.copy(cGrassB).lerp(cGrassA, m).lerp(cForest, f * 0.7).multiplyScalar(0.86 + n * 0.28);
    o.lerp(cSand, G.dryAt(x, z) * 0.9);
    const farm = G.farmAt(x, z); if (farm) o.lerp((Math.floor(x / 60) + Math.floor(z / 45)) & 1 ? cSand : cForest, farm * (Math.sin(z * 0.9) > 0 ? 0.55 : 0.3));
    o.lerp(cSand, 1 - smooth(1.4, 3.4, h + (n - 0.5) * 1.6));
    o.lerp(cWet, smooth(0.45, 0.75, noise2(x * 0.025 + 31, z * 0.025) * 0.5 + 0.5) * 0.55);
    o.lerp(cWet, smooth(0.9, -0.1, h) * 0.8);
    o.lerp(cFoam, smooth(0.45, 0.0, h) * 0.55 * (0.3 + n));
    o.lerp(n > 0.5 ? cRock : cRock2, smooth(0.5, 0.95, sl));
    o.lerp(cRock2, smooth(38, 56, h + (n - 0.5) * 8) * 0.9);
    o.lerp(cSnow, smooth(64, 78, h + (n - 0.5) * 10) * (1 - smooth(0.8, 1.3, sl)));
  }

  /* ---- plant geometry (all vertex-coloured, merged: one draw call per kind per chunk) ---- */
  function paint(geo, hex, jitter, seed) {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    const n = g.attributes.position.count, c = new Float32Array(n * 3), base = new C(hex), r = mulberry32(seed || 7);
    for (let i = 0; i < n; i += 3) { const j = 1 + (r() - 0.5) * jitter; for (let k = 0; k < 3; k++) { c[(i + k) * 3] = base.r * j; c[(i + k) * 3 + 1] = base.g * j; c[(i + k) * 3 + 2] = base.b * j; } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
  const merge = (list) => THREE.mergeGeometries(list, false);
  function pineGeo() {
    const l = [paint(new THREE.CylinderGeometry(0.16, 0.3, 3.2, 6).translate(0, 1.6, 0), 0x5b3d26, 0.25, 1)];
    for (let i = 0; i < 8; i++) { const g = new THREE.ConeGeometry(2.2 - i * 0.22, 2.1, 11), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const j = 0.7 + hash2(Math.round(p.getX(k) * 50), Math.round(p.getZ(k) * 50), i) * 0.55; p.setXYZ(k, p.getX(k) * j, p.getY(k) - (j - 0.9), p.getZ(k) * j); }
      l.push(paint(g.rotateY(i * 0.7).translate(0, 2.6 + i * 0.8, 0), [0x25602f, 0x2e7036, 0x38813d][i % 3], 0.25, 10 + i)); }
    return merge(l);
  }
  function oakGeo() {
    const l = [paint(new THREE.CylinderGeometry(0.2, 0.36, 2.8, 6).translate(0, 1.4, 0), 0x6a4a2e, 0.25, 2)];
    [[0, 3.9, 0, 1.55, 0x4e9a2c], [1.3, 3.5, 0.5, 1.05, 0x5aa532], [-1.3, 3.6, -0.5, 1.1, 0x47912a], [0.2, 5.2, 0.2, 1.1, 0x63ae38], [-0.4, 3.3, 1.3, 0.95, 0x55a02f], [0.5, 3.4, -1.3, 1, 0x438a28], [1.0, 4.7, -0.6, 0.9, 0x6cb63e], [-1.0, 4.7, 0.6, 0.95, 0x5da834], [1.7, 4.2, -0.2, 0.7, 0x74bd45], [-1.8, 4.1, 0.4, 0.7, 0x4f9c2e]].forEach((c, i) => {
      const g = new THREE.IcosahedronGeometry(c[3], 1); const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const s = 1 + (hash2(Math.round(p.getX(k) * 50), Math.round(p.getZ(k) * 50), i) - 0.5) * 0.28; p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.85, p.getZ(k) * s); }
      l.push(paint(g.translate(c[0], c[1], c[2]), c[4], 0.3, 20 + i));
    });
    return merge(l);
  }
  function palmGeo() {
    const l = []; let y = 0, ang = 0;
    for (let i = 0; i < 5; i++) { const seg = new THREE.CylinderGeometry(0.13 - i * 0.01, 0.17 - i * 0.012, 1.1, 5); seg.translate(0, 0.55, 0); seg.rotateZ(-ang); seg.translate(Math.sin(ang) * 0 + i * 0.12, y, 0); l.push(paint(seg, 0x9b7b52, 0.2, 30 + i)); y += 1.05 * Math.cos(ang); ang += 0.06; }
    for (let i = 0; i < 8; i++) { const f = new THREE.ConeGeometry(0.42, 3.0, 3).translate(0, 1.5, 0).rotateZ(-1.15).rotateY(i / 8 * Math.PI * 2); l.push(paint(f.translate(0.5, y, 0), i % 2 ? 0x4aa23a : 0x3a8f33, 0.25, 40 + i)); }
    return merge(l);
  }
  function rockGeo() {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = 0.75 + hash2(Math.round(p.getX(k) * 40), Math.round(p.getY(k) * 40) + Math.round(p.getZ(k) * 40) * 13, 5) * 0.5; p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.72, p.getZ(k) * s); }
    return paint(g.translate(0, 0.35, 0), 0x8a8279, 0.35, 50);
  }
  function bushGeo() { const g = new THREE.IcosahedronGeometry(0.8, 1); return paint(g.scale(1, 0.75, 1).translate(0, 0.5, 0), 0x468f2c, 0.3, 60); }
  function flowerGeo() { return merge([paint(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 3).translate(0, 0.15, 0), 0xffffff, 0, 1), paint(new THREE.IcosahedronGeometry(0.1, 0).translate(0, 0.32, 0), 0xffffff, 0, 2)]); }
  function grassGeo() {
    const pos = [], colr = [], idx = []; let v = 0;
    for (let b = 0; b < 3; b++) {
      const a = b * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), w = 0.11, h = 0.95;
      [[-w, 0, 0.55], [w, 0, 0.55], [w * 0.25, h, 1.0], [-w * 0.25, h, 1.0]].forEach(q => { pos.push(q[0] * c, q[1], q[0] * s); colr.push(q[2], q[2], q[2]); });
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function sway(mat, strength, id) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = G.uTime; sh.uniforms.uWind = G.windU || (G.windU = { value: 1 });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;').replace('#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sw = max(position.y, 0.0) * ${strength.toFixed(3)};
        transformed.x += sin(uTime * 1.7 + ip.x * 0.31 + ip.z * 0.23 + position.y * 0.5) * sw * uWind;
        transformed.z += cos(uTime * 1.3 + ip.z * 0.29 + ip.x * 0.19 + position.y * 0.5) * sw * 0.7;`);
    };
    mat.customProgramCacheKey = () => 'sway' + id;
    return mat;
  }


  /* vertex-clustering decimation: a cheap low-poly copy for far trees (keeps material groups, colours and UVs) */
  function lodGeo(g, div) {
    g.computeBoundingBox(); const bb = g.boundingBox, sz = bb.getSize(new THREE.Vector3()), cell = Math.max(sz.x, sz.y, sz.z) / div;
    const P = g.attributes.position, N = g.attributes.normal, Cc = g.attributes.color, U = g.attributes.uv, ix = g.index ? g.index.array : null, cnt = ix ? ix.length : P.count;
    const groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: cnt, materialIndex: 0 }];
    const map = new Map(), pos = [], nor = [], col = [], uv = [], acc = [], outIdx = [], outGroups = [];
    for (const gr of groups) {
      const start = outIdx.length;
      for (let t = gr.start; t < gr.start + gr.count; t += 3) {
        const tri = [];
        for (let k = 0; k < 3; k++) {
          const v = ix ? ix[t + k] : t + k, x = P.getX(v), y = P.getY(v), z = P.getZ(v);
          const key = gr.materialIndex + '|' + Math.floor((x - bb.min.x) / cell) + '|' + Math.floor((y - bb.min.y) / cell) + '|' + Math.floor((z - bb.min.z) / cell);
          let id = map.get(key);
          if (id === undefined) { id = acc.length; map.set(key, id); acc.push(0); pos.push(0, 0, 0); nor.push(0, 0, 0); if (Cc) col.push(0, 0, 0); if (U) uv.push(0, 0); }
          acc[id]++; pos[id * 3] += x; pos[id * 3 + 1] += y; pos[id * 3 + 2] += z;
          if (N) { nor[id * 3] += N.getX(v); nor[id * 3 + 1] += N.getY(v); nor[id * 3 + 2] += N.getZ(v); }
          if (Cc) { col[id * 3] += Cc.getX(v); col[id * 3 + 1] += Cc.getY(v); col[id * 3 + 2] += Cc.getZ(v); }
          if (U) { uv[id * 2] += U.getX(v); uv[id * 2 + 1] += U.getY(v); }
          tri.push(id);
        }
        if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) outIdx.push(tri[0], tri[1], tri[2]);
      }
      outGroups.push({ start, count: outIdx.length - start, materialIndex: gr.materialIndex });
    }
    const n = acc.length; for (let i = 0; i < n; i++) { const a = acc[i]; pos[i * 3] /= a; pos[i * 3 + 1] /= a; pos[i * 3 + 2] /= a; if (Cc) { col[i * 3] /= a; col[i * 3 + 1] /= a; col[i * 3 + 2] /= a; } if (U) { uv[i * 2] /= a; uv[i * 2 + 1] /= a; }
      const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; nor[i * 3] /= l; nor[i * 3 + 1] /= l; nor[i * 3 + 2] /= l; }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (Cc) o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (U) o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    o.setIndex(outIdx); if (g.groups && g.groups.length) outGroups.forEach(x => o.addGroup(x.start, x.count, x.materialIndex));
    return outIdx.length < (ix ? ix.length : cnt) * 0.7 && outIdx.length > (ix ? ix.length : cnt) * 0.12 ? o : null;
  }
  G.lodGeo = lodGeo;
  /* static instanced props (city trees, palms, cacti) split into 100 m cells so culling and distance LOD work per cell */
  const batches = [];
  G.cellBatch = function (geo, mats) {
    const items = [];
    return {
      setMatrixAt(i, m) { items[i] = m.clone(); },
      flush(parent, cast) {
        const cells = new Map(), lo = (() => { try { return lodGeo(geo, 9); } catch (e) { return null; } })();
        items.forEach(m => { const k = Math.floor(m.elements[12] / 100) + ',' + Math.floor(m.elements[14] / 100); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(m); });
        for (const list of cells.values()) {
          const mesh = new THREE.InstancedMesh(geo, mats, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere();
          mesh.userData.hi = geo; mesh.userData.lo = lo; mesh.userData.cast = !!cast; mesh.castShadow = !!cast; parent.add(mesh); batches.push(mesh);
        }
      },
    };
  };
  G.batchLod = function (px, pz) {
    for (const m of batches) {
      const c = m.boundingSphere.center, d = Math.hypot(c.x - px, c.z - pz), r = m.boundingSphere.radius, u = m.userData;
      m.visible = d - r < 420; const far = d - r > 110; const g = far && u.lo ? u.lo : u.hi; if (m.geometry !== g) m.geometry = g; m.castShadow = u.cast && d - r < 100;
    }
  };
  let geos = null, mats = null, lods = {}, lodTick = 0;
  function ensureAssets() {
    if (geos) return;
    geos = { pine: pineGeo(), oak: oakGeo(), palm: palmGeo(), rock: rockGeo(), bush: bushGeo(), flower: flowerGeo(), grass: grassGeo() };
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 }, o));
    mats = {
      terrain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }),
      pine: sway(std(), 0.012, 'pine'), oak: sway(std(), 0.014, 'oak'), palm: sway(std(), 0.03, 'palm'), bush: sway(std(), 0.03, 'bush'),
      rock: std(), flower: sway(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.35, 'flower'),
      grass: sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.55, 'grass'),
    };
    for (const [key, name, h] of [['oak', 'tree1', 7], ['palm', 'palm', 7.5], ['rock', G.assetData.nat_rock1 ? 'nat_rock1' : 'rock', G.assetData.nat_rock1 ? 1.2 : 1.6]]) { const a = G.asset(name, h); geos[key] = a.geo; mats[key] = a.mats; }
    if (G.assetData.nat_shrub1) { const b = G.asset('nat_shrub1', 1.2); geos.bush = b.geo; mats.bush = b.mats; }
    mats.terrain.map = G.groundTex(); const tr = G.trees(); for (const k in tr) { geos[k] = tr[k].geo; mats[k] = tr[k].mats; }
    if (G.assetData.nat_oak1) for (const [key, name, h] of [['oak2', 'nat_oak2', 8.5], ['oak3', 'nat_oak3', 8.5], ['pine2', 'forest_tree', 10], ['pine3', 'nat_spruce3', 10]]) { const a = G.asset(name, h); geos[key] = a.geo; mats[key] = a.mats; }
    G.treeVariants = { pine: ['pine', 'pine2', 'pine3'].filter(k => geos[k]), oak: ['oak', 'oak2', 'oak3'].filter(k => geos[k]) };
    lods = {}; for (const k of ['pine', 'pine2', 'pine3', 'oak', 'oak2', 'oak3', 'palm', 'rock', 'bush']) if (geos[k]) { try { const l = lodGeo(geos[k], 9); if (l) lods[k] = l; } catch (e) { } }
    G.mats = mats; G.geos = geos; G.lods = lods;
  }

  /* ---- chunks ---- */
  const chunks = new Map(); let queue = [];
  const key = (cx, cz) => cx + ',' + cz;
  const flowerCols = [0xff6b8a, 0xffd23f, 0xffffff, 0xb28dff, 0xff9a3c, 0x6fd3ff].map(h => new C(h));

  function buildTerrain(cx, cz) {
    const S = G.CHUNK, seg = G.Q.seg, step = S / seg, ox = cx * S, oz = cz * S, W = seg + 3, hs = new Float32Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) hs[j * W + i] = G.naturalH(ox + (i - 1) * step, oz + (j - 1) * step);
    const vN = (seg + 1) * (seg + 1), pos = new Float32Array(vN * 3), nor = new Float32Array(vN * 3), cl = new Float32Array(vN * 3), o = new C();
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const k = j * (seg + 1) + i, h = hs[(j + 1) * W + i + 1];
      const nx = (hs[(j + 1) * W + i] - hs[(j + 1) * W + i + 2]) / (2 * step), nz = (hs[j * W + i + 1] - hs[(j + 2) * W + i + 1]) / (2 * step), nn = Math.hypot(nx, 1, nz);
      pos[k * 3] = i * step; pos[k * 3 + 1] = h; pos[k * 3 + 2] = j * step; nor[k * 3] = nx / nn; nor[k * 3 + 1] = 1 / nn; nor[k * 3 + 2] = nz / nn;
      terrainColor(ox + i * step, oz + j * step, h, Math.hypot(nx, nz), o); cl[k * 3] = o.r; cl[k * 3 + 1] = o.g; cl[k * 3 + 2] = o.b;
    }
    const uv = new Float32Array(vN * 2); for (let k = 0; k < vN; k++) { uv[k * 2] = (ox + pos[k * 3]) / 6; uv[k * 2 + 1] = (oz + pos[k * 3 + 2]) / 6; }
    const idx = new Uint16Array(seg * seg * 6); let q = 0;
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mats.terrain); m.position.set(ox, 0, oz); m.receiveShadow = true; return m;
  }

  function addInst(ch, name, list, castShadow, colors) {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geos[name], mats[name], list.length);
    for (let i = 0; i < list.length; i++) { mesh.setMatrixAt(i, list[i]); if (colors) mesh.setColorAt(i, colors[i]); }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere(); mesh.userData.cast = castShadow; mesh.userData.name = name; mesh.receiveShadow = name !== 'grass' && name !== 'flower'; mesh.castShadow = false; ch.group.add(mesh); ch.insts.push(mesh);
  }

  function scatter(ch) {
    const S = G.CHUNK, cells = G.Q.cells, cs = S / cells, ox = ch.cx * S, oz = ch.cz * S, rnd = mulberry32((ch.cx * 73856093 ^ ch.cz * 19349663 ^ SEED) >>> 0);
    const L = { pine: [], pine2: [], pine3: [], oak: [], oak2: [], oak3: [], palm: [], rock: [], bush: [], flower: [], grass: [] }, fc = [], gc = [], cols = [];
    const put = (arr, x, y, z, sc, rot, sy) => { tmpP.set(x, y, z); tmpQ.setFromAxisAngle(up, rot); tmpS.set(sc, sy || sc, sc); arr.push(new M4().compose(tmpP, tmpQ, tmpS)); };
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const x = ox + (i + rnd()) * cs, z = oz + (j + rnd()) * cs, h = terrainH(x, z), r = rnd(), r2 = rnd();
      if (G.paved(x, z, 7) || h < 0.8 || h > 64 || G.inZone(x, z, 8) || (Math.abs(x) < 9 && z > 0 && z < 100)) continue;
      if (G.poiNear && G.poiNear(x, z, 13)) continue;
      const sl = slopeAt(x, z); if (sl > 0.8) continue;
      const f = forestAt(x, z), m = moistAt(x, z);
      if ((G.dryAt(x, z) > 0.5 || G.farmAt(x, z) > 0.5) && r2 > 0.08) continue;   // open country
      if (h < 3.4) { if (h > 1.0 && r < 0.2) { put(L.palm, x, h - 0.1, z, 0.9 + r2 * 0.5, rnd() * 6.28); cols.push(x, z, 0.5); } continue; }
      if (h > 46) { if (r < 0.28) { const s = 0.8 + r2 * 2.4; put(L.rock, x, h - 0.2, z, s, rnd() * 6.28, s * (0.7 + rnd() * 0.5)); cols.push(x, z, s * 0.95); } continue; }
      if (Math.abs(x) < 112 && z > -52 && z < 112) continue;
      const dens = (0.1 + f * 0.82) * 0.3;
      if (r < dens) {
        const pine = h > 24 || m < 0.38 || r2 < 0.35, s = pine ? 0.85 + r2 * 0.75 : 0.85 + r2 * 0.6;
        { const vl = G.treeVariants[pine ? 'pine' : 'oak']; put(L[vl[Math.floor(rnd() * vl.length)]], x, h - 0.15, z, s, rnd() * 6.28); } cols.push(x, z, 0.55 * s);
      } else if (r < dens + (forestAt(x, z) > 0.5 ? 0.025 : 0.09)) { const s = 0.7 + r2 * 1.8; put(L.rock, x, h - 0.25, z, s, rnd() * 6.28, s * (0.7 + rnd() * 0.5)); cols.push(x, z, s * 0.95); }
      else if (r < dens + 0.18) put(L.bush, x, h - 0.1, z, 0.7 + r2 * 0.8, rnd() * 6.28);
    }
    // flowers in meadows
    for (let k = 0; k < (G.Q.grass ? 60 : 24); k++) { const x = ox + rnd() * S, z = oz + rnd() * S, h = terrainH(x, z); if (G.dryAt(x, z) > 0.5 || G.paved(x, z, 3) || h < 3.6 || h > 40 || G.inZone(x, z) || forestAt(x, z) > 0.55 || slopeAt(x, z) > 0.5) continue; put(L.flower, x, h - 0.02, z, 0.8 + rnd() * 0.7, rnd() * 6.28); fc.push(flowerCols[(rnd() * flowerCols.length) | 0]); }
    // grass tufts
    const gN = G.Q.grass; let made = 0;
    for (let k = 0; k < gN * 2 && made < gN; k++) {
      const x = ox + rnd() * S, z = oz + rnd() * S, h = terrainH(x, z); if (G.dryAt(x, z) > 0.5 || G.paved(x, z, 3) || h < 2.8 || h > 44 || G.inZone(x, z)) continue;
      if (rnd() < forestAt(x, z) * 0.55) continue; if (slopeAt(x, z) > 0.65) continue; if (G.poiNear && G.poiNear(x, z, 5)) continue;
      const m = moistAt(x, z); const s = 0.55 + rnd() * 0.6; put(L.grass, x, h - 0.05, z, s * 0.7, rnd() * 6.28, s * (0.9 + rnd() * 0.6));   /* finer blades */
      gc.push(new C().setRGB(0.55 + (1 - m) * 0.3 + rnd() * 0.12, 0.82 + rnd() * 0.15, 0.3 + rnd() * 0.12)); made++;
    }
    for (const n of ['pine', 'pine2', 'pine3', 'oak', 'oak2', 'oak3', 'palm', 'rock', 'bush']) if (geos[n]) addInst(ch, n, L[n], n.startsWith('pine') || n.startsWith('oak') || n === 'rock' || n === 'palm');
    addInst(ch, 'flower', L.flower, false, fc); addInst(ch, 'grass', L.grass, false, gc);
    ch.cols = new Float32Array(cols);
  }

  function buildChunk(cx, cz) {
    ensureAssets();
    const ch = { cx, cz, group: new THREE.Group(), insts: [], cols: new Float32Array(0), t: null };
    ch.t = buildTerrain(cx, cz); ch.group.add(ch.t); scatter(ch); ch.group.userData.ch = ch;
    G.scene.add(ch.group); chunks.set(key(cx, cz), ch); return ch;
  }
  function disposeChunk(ch) {
    G.scene.remove(ch.group); ch.t.geometry.dispose(); ch.insts.forEach(m => m.dispose()); chunks.delete(key(ch.cx, ch.cz));
  }

  G.world = {
    chunks, ready: false,
    reset() { for (const ch of [...chunks.values()]) disposeChunk(ch); queue = []; geos = null; },
    /* keep the chunks around (px, pz) loaded; budgetMs bounds the work done in this call */
    update(px, pz, budgetMs) {
      if ((lodTick++ & 15) === 0 && G.batchLod) G.batchLod(px, pz);
      const S = G.CHUNK, R = G.Q.R, ccx = Math.floor(px / S), ccz = Math.floor(pz / S);
      for (const ch of [...chunks.values()]) if (Math.max(Math.abs(ch.cx - ccx), Math.abs(ch.cz - ccz)) > R + 1) disposeChunk(ch);
      queue = [];
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const cx = ccx + dx, cz = ccz + dz; if (!chunks.has(key(cx, cz))) queue.push([cx, cz, dx * dx + dz * dz]); }
      queue.sort((a, b) => a[2] - b[2]);
      const t0 = performance.now(); let n = 0;
      while (queue.length && (n === 0 || performance.now() - t0 < budgetMs)) {
        const [cx, cz] = queue[0], bx = cx * S, bz = cz * S;
        if (!G.prefetchTiles(bx - 6, bz - 6, bx + S + 6, bz + S + 6, budgetMs > 1000 ? 1e12 : t0 + Math.max(2, budgetMs * 0.5))) break;   // heights are computed a few tiles per frame, never a whole chunk at once
        queue.shift(); const _t = performance.now(); buildChunk(cx, cz); n++; if (G.prof.on) G.prof.acc.chunk = (G.prof.acc.chunk || 0) + performance.now() - _t;
      }
      // shadows only from nearby plants, plants and grass only drawn nearby
      for (const ch of chunks.values()) {
        const d = Math.hypot((ch.cx + 0.5) * S - px, (ch.cz + 0.5) * S - pz), near = d < S * 0.95;
        const far = d > S * 1.25; for (const m of ch.insts) { m.castShadow = G.Q.shadow > 0 && near && m.userData.cast; const nm = m.userData.name; if (lods[nm]) { const want = far ? lods[nm] : geos[nm]; if (m.geometry !== want) m.geometry = want; } if (m.geometry === geos.grass || m.geometry === geos.flower) m.visible = d < S * (G.Q.R + 0.1); }
      }
      return queue.length;
    },
    /* trunks and boulders in the chunks around (x, z), for the physics colliders */
    eachCol(x, z, fn) {
      const S = G.CHUNK, cx = Math.floor(x / S), cz = Math.floor(z / S);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const ch = chunks.get(key(cx + dx, cz + dz)); if (ch) for (let i = 0; i < ch.cols.length; i += 3) fn(ch.cols[i], ch.cols[i + 1], ch.cols[i + 2]); }
    },
    /* push a circle (pos.x, pos.z, r) out of trunks and boulders nearby */
    collide(pos, r) {
      const S = G.CHUNK, ccx = Math.floor(pos.x / S), ccz = Math.floor(pos.z / S);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const ch = chunks.get(key(ccx + dx, ccz + dz)); if (!ch) continue; const c = ch.cols;
        for (let i = 0; i < c.length; i += 3) { const ddx = pos.x - c[i], ddz = pos.z - c[i + 1], rr = c[i + 2] + r, d2 = ddx * ddx + ddz * ddz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; pos.x += ddx * k; pos.z += ddz * k; } }
      }
    },
  };
})();
