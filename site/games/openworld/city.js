'use strict';
/* Arcadia Wilds: city, roads, vehicles, guns, police, military, air raids and hospital. */
(function () {
  const V3 = THREE.Vector3, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
  const CITY = { x: 0, z: 260 }, HOSP = { x: -60, z: 200 };
  const WEAPONS = { cop: ['m9', 'g18', 'm9', 'mini004'], soldier: ['m4a1', 'scarl', 'ak47', 'g36', 'mini002', 'mini005'], thug: ['miniuzi', 'm1917', 'deserteagle', 'm1014', 'mini001', 'mini003', 'mini006'] };
  const units = [], cars = [], boxes = [], shots = [], jets = [];
  /* wanted level 1-5: officers on scene, seconds between arrivals. 1-2 batons on foot, 3+ guns, 4+ soldiers and a gunship, 5 fires faster. */
  const LEVEL = [null, [2, 4], [4, 3], [6, 2.5], [8, 2], [10, 1.5]];
  let A, S, weapon = 0, cd = 0, veh = null, wanted = 0, heat = 0, raidT = 90, copT = 0, gunship = null, lampMat, prompt, wbtn;
  const GUNS = [{ n: '⚔️ Sword', model: 'katana_01' }, { n: '🔫 Pistol', dmg: 28, rate: 0.32, rng: 70, mag: 12, rl: 1.2, model: 'm9', kick: 0.012 }, { n: '💥 Rifle', dmg: 17, rate: 0.1, rng: 90, mag: 30, rl: 1.8, model: 'm4a1', kick: 0.006 }, { n: '🚀 Rocket', dmg: 160, rate: 1.1, mag: 1, rl: 2.2, model: 'm82b', kick: 0.03 }];
  const ammo = [0, 12, 30, 1], reserve = [0, 96, 240, 6]; let reloadT = 0, reloading = 0, equipped = null;
  const gunLabel = () => { const g = GUNS[weapon]; return weapon ? g.n + (reloadT > 0 ? ' · reloading' : ' ' + ammo[weapon] + '/' + reserve[weapon]) : g.n; };
  function reload() { const i = weapon; if (!i || reloadT > 0 || veh || ammo[i] >= GUNS[i].mag || reserve[i] <= 0) return; reloadT = GUNS[i].rl; reloading = i; A.beep(300, 0.05); if (wbtn) wbtn.textContent = gunLabel(); }
  /* first thing a bullet hits between two points: building boxes and the ground. Returns the fraction 0..1 along the way. */
  function rayWorld(a, b) {
    let best = 1; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (const bx of boxes) {
      if (Math.abs(bx.x - a.x) > 200 + bx.w || Math.abs(bx.z - a.z) > 200 + bx.d) continue;
      let t0 = 0, t1 = best; const slab = (o, d, lo, hi) => { if (Math.abs(d) < 1e-9) return o >= lo && o <= hi; let n = (lo - o) / d, f = (hi - o) / d; if (n > f) [n, f] = [f, n]; t0 = Math.max(t0, n); t1 = Math.min(t1, f); return t0 <= t1; };
      if (slab(a.x, dx, bx.x - bx.w, bx.x + bx.w) && slab(a.z, dz, bx.z - bx.d, bx.z + bx.d) && slab(a.y, dy, ground(bx.x, bx.z) - 2, bx.top) && t0 < best) best = t0;
    }
    const n = Math.min(40, Math.ceil(Math.hypot(dx, dz) / 3));
    for (let k = 1; k <= n; k++) { const t = k / n; if (t >= best) break; if (a.y + dy * t < ground(a.x + dx * t, a.z + dz * t)) { best = t; break; } }
    return best;
  }

  const geo = new THREE.BoxGeometry(1, 1, 1), mats = {};
  const M = (c, o) => mats[c] || (mats[c] = new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: false, roughness: 0.6 }, o)));
  function B(parent, w, h, d, c, x, y, z) { const m = new THREE.Mesh(geo, typeof c === 'number' ? M(c) : c); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }
  const ground = (x, z) => Math.max(terrainH(x, z), 0);
  const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;

  /* ---------- static world ---------- */
  const ROADS = G.ROADS;
  function ribbon(pts, width, color, lift) {
    if (width > 3) G.pave(pts, width);
    const pos = [], idx = []; let rows = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4), px = -(bz - az) / L, pz = (bx - ax) / L;
      for (let i = 0; i <= n; i++, rows++) {
        for (let k = 0; k < 5; k++) { const o = (k / 4 - 0.5) * width, x = ax + (bx - ax) * i / n + px * o, z = az + (bz - az) * i / n + pz * o; pos.push(x, ground(x, z) + lift, z); }
        if (i) for (let k = 0; k < 4; k++) { const a = (rows - 1) * 5 + k, b = rows * 5 + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, color === 0xf2c94c || color === 0xffffff ? M(color, { side: THREE.DoubleSide }) : asphalt(color)); m.receiveShadow = true; S.add(m);
  }
  const uNight = { value: 0 };
  const NOISE = 'varying vec3 vW; varying vec3 vN; uniform float uNight; float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5); }';
  function shade(m, key, body, glow) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uNight = uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz; vN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n' + body).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (glow || ''));
    };
    m.customProgramCacheKey = () => key; return m;
  }
  const facades = {};
  const facade = c => facades[c] || (facades[c] = shade(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), 'facade', `
    vec2 fp = vec2(abs(vN.x) > 0.5 ? vW.z : vW.x, vW.y - 7.5); vec2 cell = floor(fp / vec2(3.0, 3.4)); vec2 u = fract(fp / vec2(3.0, 3.4));
    float wall = 1.0 - step(0.5, abs(vN.y));
    float win = wall * step(0.16, u.x) * step(u.x, 0.84) * step(0.24, u.y) * step(u.y, 0.82);
    float frame = wall * step(u.y, 0.07);
    diffuseColor.rgb *= 0.9 + 0.1 * h21(floor(fp * 4.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.6, frame);
    vec3 glass = mix(vec3(0.05,0.09,0.15), vec3(0.28,0.42,0.58), u.y * 0.8 + 0.2 * h21(cell));
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
    float lit = win * step(0.55, h21(cell + 7.0));`, 'totalEmissiveRadiance += vec3(1.0,0.78,0.42) * lit * uNight;'));
  const asphalt = c => mats['a' + c] || (mats['a' + c] = shade(new THREE.MeshStandardMaterial({ color: c, roughness: 0.93, side: THREE.DoubleSide }), 'asphalt', `
    diffuseColor.rgb *= 0.82 + 0.3 * h21(floor(vW.xz * 7.0)) + 0.14 * h21(floor(vW.xz * 0.6));`));
  let envMap;
  function reflections() {
    const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(G.renderer);
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 d; void main(){ vec3 c = d.y > 0.0 ? mix(vec3(0.9,0.93,1.0), vec3(0.2,0.42,0.85), d.y) : vec3(0.12,0.11,0.1); c += vec3(3.0) * pow(max(dot(d, normalize(vec3(0.5,0.7,0.3))),0.0), 60.0); gl_FragColor = vec4(c,1.0); }' })));
    envMap = pm.fromScene(sc).texture; pm.dispose();
  }
  const paintMats = {};
  const paint = (c, metal, rough) => paintMats[c] || (paintMats[c] = new THREE.MeshStandardMaterial({ color: c, metalness: metal === undefined ? 0.55 : metal, roughness: rough || 0.28, envMap }));
  const trimL = [], roofL = [], doorL = [], awn = [[], [], []];
  function building(x, z, w, h, d, color) {
    const y = ground(x, z), m = facade(color);
    B(S, w, h, d, m, x, y + h / 2, z); B(S, w + 0.6, 0.6, d + 0.6, 0x6d727a, x, y + h + 0.3, z); B(S, w + 0.3, 3.4, d + 0.3, 0x3b424c, x, y + 1.7, z); B(S, w * 0.4, 1.6, d * 0.35, 0x50555e, x - w * 0.15, y + h + 1.4, z);
    if (h > 40) B(S, 0.25, 9, 0.25, 0x888c93, x + w * 0.25, y + h + 5, z);
    boxes.push({ x, z, w: w / 2, d: d / 2, top: y + h });
    const k = (Math.abs(x * 7 + z * 3) | 0) % 3;
    for (let f = 4.1; f < h - 1; f += k ? 6.8 : 3.4) trimL.push([x, z, w + (k === 2 ? 1.1 : 0.35), 0.16, d + (k === 2 ? 1.1 : 0.35), f]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) trimL.push([x + a * w / 2, z + b * d / 2, 0.5, h, 0.5, h / 2]);
    for (let i = 0; i < 4; i++) roofL.push([x + rand(-0.35, 0.35) * w, z + rand(-0.35, 0.35) * d, 1.6, 1, 1.2, h + 1.1]);
    for (const s of [-1, 1]) { doorL.push([x, z + s * (d / 2 + 0.2), 2.4, 3, 0.15, 1.5]); awn[(k + s + 3) % 3].push([x, z + s * (d / 2 + 0.8), w * 0.8, 0.18, 1.5, 3.3]); }
  }
  function instances(list, color) {
    const mesh = new THREE.InstancedMesh(geo, M(color), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(([x, z, w, h, d, lift], i) => mesh.setMatrixAt(i, m.compose(new V3(x, ground(x, z) + lift, z), q, new V3(w, h, d))));
    mesh.frustumCulled = false; mesh.receiveShadow = true; S.add(mesh);
  }
  const lamps = [];
  function details() {
    const white = [], wood = [], red = [], pole = [], props = {}, put = (n, ...p) => (props[n] = props[n] || []).push(...p);
    for (let v = -160; v <= 160; v += 40) for (let o = -150; o <= 150; o += 8) { if (Math.abs(((o % 40) + 40) % 40 - 20) > 13) continue; white.push([CITY.x + v, CITY.z + o, 0.18, 0.04, 3, 0.19], [CITY.x + o, CITY.z + v, 3, 0.04, 0.18, 0.21]); }
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const x = CITY.x + i * 40, z = CITY.z + j * 40;
      for (let k = -3; k <= 3; k += 1.5) white.push([x + k, z + 6.5, 0.7, 0.04, 2.4, 0.22], [x + 6.5, z + k, 2.4, 0.04, 0.7, 0.22]);
      pole.push([x + 5.2, z + 5.2, 0.2, 5, 0.2, 2.5]);
      for (const [ox, oz, axis] of [[5.2, 4.9, 0], [4.9, 5.2, 1]]) { const l = B(S, 0.4, 0.4, 0.4, M(axis ? 0x22ff44 : 0xff2222, { emissive: axis ? 0x00ff22 : 0xff0000 }), x + ox, ground(x, z) + 5.1, z + oz); lamps.push({ l, axis }); }
      const odd = (i + j) & 1, H = Math.PI / 2;
      put('lamp', [x + 7, z + 20, -H], [x + 20, z - 7, 0]); put(odd ? 'palm' : 'tree1', [x - 8.5, z + 24], [x + 24, z + 8.5]); put('plant', [x - 8, z + 15]);
      if (odd) put('barrel', [x + 9, z - 9]), put('sign', [x - 7, z - 11, H]); else put('bench', [x + 8, z + 12, -H]), put('bin', [x - 7, z + 7]);
    }
    for (const z of [-20, 30, 80]) ribbon([[-105, z], [105, z]], 9, 0x33363b, 0.16);
    for (const x of [-58, 58]) ribbon([[x, -45], [x, 105]], 9, 0x33363b, 0.17);
    const tint = [0xc9b8a6, 0xa8553f, 0x8c9bab, 0xd8d2c4, 0x6f7f68];
    for (let x = -92, k = 0; x <= 92; x += 23) for (const z of [-40, 5, 55, 100]) { if (Math.abs(x) < 16 || Math.abs(Math.abs(x) - 58) < 14 || Math.hypot(x, z) < 34 || G.roadD(x, z) < 12) continue; building(x, z, 15, 7 + (k * 7) % 17, 15, tint[k++ % 5]); }
    instances(white, 0xd9dde2); instances(wood, 0x8a5a33); instances(red, 0xc62f28); instances(pole, 0x2b2e33); instances(trimL, 0xc9c4ba); instances(roofL, 0x9aa1a8); instances(doorL, 0x1a232e); [0xa83232, 0x1f6f5c, 0x27496d].forEach((c, i) => instances(awn[i], c));
    const tr = G.trees().oak, spots = [];
    for (let i = -3; i <= 4; i++) for (let v = -130; v <= 130; v += 20) spots.push([CITY.x + i * 40 - 33, CITY.z + v + 7]);
    for (let a = 0; a < 6.28; a += 0.045) for (const r of [462, 499]) { const x = Math.cos(a) * r, z = 150 + Math.sin(a) * r; if (G.roadD(x, z) > 4 && terrainH(x, z) > 2 && !G.inZone(x, z, 8)) spots.push([x, z]); }
    const tm = G.cellBatch(tr.geo, tr.mats), mx = new THREE.Matrix4();
    spots.forEach(([x, z], i) => { posts.push([x, z, 0.4]); const s = 0.75 + (i * 37 % 10) / 25; tm.setMatrixAt(i, mx.makeRotationY(i * 2.4).scale(new V3(s, s, s)).setPosition(x, ground(x, z), z)); }); tm.flush(S);
    const tall = { lamp: 5, palm: 7, tree1: 5.5, plant: 1.3, barrel: 1.1, sign: 2.6, bench: 1, bin: 1.1 }; for (const n in props) G.scatter(S, n, tall[n], props[n], ground);
  }
  function dressing() {
    const palms = [];
    for (let v = -160; v <= 160; v += 40) for (let o = -144; o <= 144; o += 16) palms.push([CITY.x + v + 5.6, CITY.z + o, o]);
    for (let z = 14; z < 100; z += 11) for (const x of [-7, 7]) palms.push([x, z, z + x]);
    const clear = palms.filter(([x, z]) => G.roadD(x, z) > 0.4); const pm = G.palm(), pi = G.cellBatch(pm.geo, pm.mats), at4 = new THREE.Matrix4(); clear.forEach(([x, z], i) => { const k = 0.85 + (i % 5) * 0.08; pi.setMatrixAt(i, at4.makeRotationY(i * 1.7).scale(new V3(k, k, k)).setPosition(x, ground(x, z), z)); posts.push([x, z, 0.3]); }); pi.flush(S, true);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) posts.push([CITY.x + i * 40 + 5.2, CITY.z + j * 40 + 5.2, 0.25], [CITY.x + i * 40 + 7, CITY.z + j * 40 + 20, 0.25]);
    const names = [['LUNA DINER', '#ff4f8b'], ['PALMWAY MOTORS', '#38d6ff'], ['NOVA CINEMA', '#ffc93c'], ['SUNSET GRILL', '#ff7a3c'], ['BLUE TIDE HOTEL', '#7ea8ff'], ['ARCADIA BANK', '#6fe39a']];
    const q = new THREE.Quaternion(), up = new V3(0, 1, 0), one = new V3(1, 1, 1), mx = new THREE.Matrix4();
    names.forEach(([t, col], n) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#14161c'; x.fillRect(0, 0, 512, 96); x.fillStyle = col; x.font = '900 50px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, 50, 480);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      const list = boxes.filter((b, i) => i % 6 === n && b.d > 3 && b.w > 3), m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.55 }), list.length * 2);
      list.forEach((b, i) => [1, -1].forEach((s, k) => { const z = b.z + s * (b.d + 0.35), w = Math.min(10, b.w * 1.6); m.setMatrixAt(i * 2 + k, mx.compose(new V3(b.x, ground(b.x, b.z) + 4.6, z), q.setFromAxisAngle(up, s > 0 ? 0 : Math.PI), one.clone().set(w, w * 0.19, 1))); })); m.frustumCulled = false; S.add(m);
    });
    const parts = []; for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(new THREE.CylinderGeometry(0.12, 0.12, 30, 5).translate(0, 15, 0).applyMatrix4(mx.makeShear(0, 0, -a * 0.07, -b * 0.07, 0, 0)).translate(a * 2.4, 0, b * 2.4));
    for (const h of [7, 14, 21]) parts.push(new THREE.BoxGeometry(5 - h * 0.14, 0.15, 5 - h * 0.14).translate(0, h, 0)); parts.push(new THREE.BoxGeometry(10, 0.3, 0.3).translate(0, 29, 0));
    const at = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; at.push(new V3(Math.cos(a) * 545, 0, 150 + Math.sin(a) * 545)); at[i].y = ground(at[i].x, at[i].z); }
    const py = new THREE.InstancedMesh(THREE.mergeGeometries(parts), M(0x767d86, { metalness: 0.7 }), 24), wire = [];
    at.forEach((p, i) => { const a = i / 24 * TAU; py.setMatrixAt(i, mx.makeRotationY(-a).setPosition(p)); posts.push([p.x, p.z, 2.6]); const b = (i + 1) % 24 / 24 * TAU; for (const o of [-4.5, 4.5]) wire.push(p.clone().add(new V3(Math.cos(a) * o, 29, Math.sin(a) * o)), at[(i + 1) % 24].clone().add(new V3(Math.cos(b) * o, 29, Math.sin(b) * o))); });
    py.frustumCulled = false; S.add(py, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x222428 })));
    const arm = s => [new THREE.CapsuleGeometry(0.22, 1, 4, 8).rotateZ(Math.PI / 2).translate(s * 0.6, 2 + s * 0.4, 0), new THREE.CapsuleGeometry(0.22, 1.4, 4, 8).translate(s * 1.1, 2.9 + s * 0.4, 0)];
    const cg = THREE.mergeGeometries([new THREE.CapsuleGeometry(0.35, 4, 4, 10).translate(0, 2.2, 0), ...arm(1), ...arm(-1)]), r = mulberry32(5), cm = G.cellBatch(cg, M(0x55783c));
    for (let i = 0; i < 90; i++) { const x = -620 + r() * 120, z = -40 + r() * 260, s = 0.6 + r() * 0.8, ok = terrainH(x, z) > 2 && G.roadD(x, z) > 3; cm.setMatrixAt(i, mx.makeRotationY(r() * 6).scale(one.clone().setScalar(ok ? s : 0)).setPosition(x, ground(x, z), z)); if (ok) posts.push([x, z, 0.5 * s]); }
    cm.flush(S, true);
  }
  function cross(x, y, z) { B(S, 5, 1.6, 0.4, 0xe03030, x, y, z); B(S, 1.6, 5, 0.4, 0xe03030, x, y, z); }
  function buildCity() {
    const r = mulberry32(99), y = ground(CITY.x, CITY.z), cols = [0xd8c3a5, 0x9fb4c7, 0xc97b63, 0xb8b8c4, 0x7f9c8a, 0xe0d9cc];
    for (let v = -160; v <= 160; v += 40) { ribbon([[CITY.x + v, CITY.z - 160], [CITY.x + v, CITY.z + 160]], 9, 0x33363b, 0.14); ribbon([[CITY.x - 160, CITY.z + v], [CITY.x + 160, CITY.z + v]], 9, 0x33363b, 0.16); }
    for (const road of ROADS) {
      ribbon(road, 10, 0x2e3136, 0.2);
      // a minor road's centre line stops where a highway carriageway begins
      const onHighway = (x, z) => G.HIGHWAYS.some(r => r.some(([cx, cz], i) => { if (!i) return false; const [px, pz] = r[i - 1], dx = cx - px, dz = cz - pz, t = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - px - dx * t, z - pz - dz * t) < 10.2; }));
      for (let s = 1; s < road.length; s++) {
        const [ax, az] = road[s - 1], [bx, bz] = road[s], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2)); let from = null, last = null;
        for (let i = 0; i <= n; i++) {
          const p = [ax + (bx - ax) * i / n, az + (bz - az) * i / n], hidden = onHighway(p[0], p[1]);
          if (!hidden) { from = from || p; last = p; }
          if ((hidden || i === n) && from) { if (from !== last) ribbon([from, last], 0.35, 0xf2c94c, 0.27); from = null; }
        }
      }
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = CITY.x - 140 + i * 40, z = CITY.z - 140 + j * 40;
      B(S, 30, 0.3, 30, asphalt(0x9a9ca0), x, y + 0.05, z).castShadow = false;
      for (const s of [-1, 1]) { B(S, 0.2, 5, 0.2, 0x333333, x + 14 * s, y + 2.5, z + 14 * s); B(S, 0.9, 0.3, 0.9, lampMat, x + 14 * s, y + 5.1, z + 14 * s); }
      if ((i === 3 || i === 4) && (j === 3 || j === 4)) { // park
        B(S, 29, 0.2, 29, 0x55a63a, x, y + 0.25, z).castShadow = false;
        for (let t = 0; t < 7; t++) { const tx = x + (r() - 0.5) * 24, tz = z + (r() - 0.5) * 24; B(S, 0.5, 3, 0.5, 0x6a4a2e, tx, y + 1.5, tz); B(S, 2.8, 2.6, 2.8, 0x3f8f2f, tx, y + 4, tz); }
        if (i === 3 && j === 3) { B(S, 8, 0.8, 8, 0xcfd6de, x, y + 0.6, z); B(S, 6, 0.3, 6, 0x3bb6e8, x, y + 1.1, z); }
      } else if (x === HOSP.x && z === HOSP.z + 0) { building(x, z - 6, 24, 16, 14, 0xffffff); cross(x, y + 11, z + 1.4); }
      else if (i === 5 && j === 2) { building(x, z, 22, 10, 18, 0x4a6fb5); B(S, 8, 1, 1, 0x2255ff, x, y + 11, z + 9.2); }
      else {
        const n = r() < 0.5 ? 1 : 2, tall = 1 - Math.hypot(i - 3.5, j - 3.5) / 5;
        for (let k = 0; k < n; k++) building(x + (n > 1 ? (k ? 6.5 : -6.5) : 0), z, n > 1 ? 11 : 22, 18 + r() * 28 + tall * tall * 110, 14 + r() * 8, cols[(r() * cols.length) | 0]);
      }
    }
    // highways: four lanes, edge lines, median and guard rails
    const rail = [];
    for (const road of G.HIGHWAYS) {
      ribbon(road, 20, 0x282b30, 0.24);
      // paint stops where another highway's carriageway begins, so lines never cross at junctions
      const inOther = (x, z) => G.HIGHWAYS.some(r => r !== road && r.some(([cx, cz], i) => { if (!i) return false; const [px, pz] = r[i - 1], dx = cx - px, dz = cz - pz, t = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - px - dx * t, z - pz - dz * t) < 10.2; }));
      const paintLine = (a, b, w, color) => {
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); let from = null, last = null;
        for (let i = 0; i <= n; i++) {
          const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], hidden = inOther(p[0], p[1]);
          if (!hidden) { from = from || p; last = p; }
          if ((hidden || i === n) && from) { if (from !== last) ribbon([from, last], w, color, 0.33); from = null; }
        }
      };
      for (let s = 1; s < road.length; s++) paintLine(road[s - 1], road[s], 0.5, 0xf2c94c);
      if (G.HIGHWAYS.indexOf(road) >= 5) for (let s = 1; s < road.length; s++) {   // green cycle lanes on the outer highways
        const [ax, az] = road[s - 1], [bx, bz] = road[s], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L * 9.9, nz = (bx - ax) / L * 9.9;
        for (const o of [-1, 1]) paintLine([ax + nx * o, az + nz * o], [bx + nx * o, bz + nz * o], 1.1, 0x2f8f5b);
      }
      for (let s = 1; s < road.length; s++) {
        const [ax, az] = road[s - 1], [bx, bz] = road[s], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (const o of [-9.2, -4.8, 4.8, 9.2]) { paintLine([ax + nx * o, az + nz * o], [bx + nx * o, bz + nz * o], 0.25, 0xffffff); }
        for (let t = 6; t < L; t += 6) for (const o of [-10.8, 10.8]) { const x = ax + (bx - ax) * t / L + nx * o, z = az + (bz - az) * t / L + nz * o; if (G.roadD(x, z) > 0.3) rail.push([x, z, 0.3, 0.9, 0.3, 0.6]); }
      }
    }
    instances(rail, 0xb8bec6);
    const flat = (geom, m, x, y, z) => { const o = new THREE.Mesh(geom.rotateX(-Math.PI / 2), m); o.position.set(x, y, z); o.receiveShadow = true; S.add(o); return o; };
    const oak = G.trees().oak;
    for (const [x, z] of G.RB) {
      const k = Math.abs(x) === 58 ? 0.5 : 1, y = ground(x, z) + 0.36;
      flat(new THREE.RingGeometry(9 * k, 24 * k, 64), asphalt(0x2b2e33), x, y, z); flat(new THREE.RingGeometry(16.3 * k, 16.7 * k, 64), M(0xffffff), x, y + 0.03, z); flat(new THREE.CircleGeometry(9 * k, 48), M(0x4f8f36), x, y + 0.1, z);
      flat(new THREE.TorusGeometry(9 * k, 0.35, 8, 64), M(0xd9d5cc), x, y + 0.15, z);
      const t = new THREE.Mesh(oak.geo, oak.mats); t.position.set(x, y, z); t.scale.setScalar(k + 0.3); t.castShadow = true; S.add(t);
      boxes.push({ x, z, w: 6 * k, d: 6 * k, top: y + 6 });
    }
    const kerb = [], stop = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = CITY.x - 140 + i * 40, z = CITY.z - 140 + j * 40; for (const s of [-15.2, 15.2]) kerb.push([x + s, z, 0.4, 0.35, 30.8, 0.2], [x, z + s, 30.8, 0.35, 0.4, 0.2]); }
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = CITY.x + i * 40, z = CITY.z + j * 40; stop.push([x - 2.2, z - 8.4, 4, 0.04, 0.5, 0.23], [x + 2.2, z + 8.4, 4, 0.04, 0.5, 0.23], [x - 8.4, z + 2.2, 0.5, 0.04, 4, 0.23], [x + 8.4, z - 2.2, 0.5, 0.04, 4, 0.23]); }
    instances(kerb, 0xc4c0b8); instances(stop, 0xffffff);
    for (const x of [-64, 64]) for (const z of [-26, 86]) { const y = ground(x, z); B(S, 0.14, 2.6, 0.14, 0x8a9098, x, y + 1.3, z); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 8).rotateX(Math.PI / 2), M(0xc81e1e)); o.position.set(x, y + 2.9, z); S.add(o); B(S, 0.8, 0.18, 0.1, 0xffffff, x, y + 2.9, z); }
    // airport
    ribbon([[330, -100], [330, 260]], 24, 0x3b3f45, 0.22); ribbon([[330, -90], [330, 250]], 0.8, 0xffffff, 0.3);
    // military base
    for (const [x, z, w, d] of [[-324, 30, 172, 1], [-320, 210, 180, 1], [-410, 120, 1, 180]]) { B(S, w, 2.4, d, 0x6b6f55, x, ground(x, z) + 1.2, z); boxes.push({ x, z, w: w / 2, d: d / 2, top: ground(x, z) + 2.4 }); }
    for (const z of [60, 100, 140]) building(-385, z, 22, 7, 26, 0x7a8256);
    {   // river bridge deck, guard rails and piers
      const b = G.BRIDGE, L = b.z1 - b.z0, z = (b.z0 + b.z1) / 2;
      B(S, b.half * 2, 0.8, L, 0x282b30, b.x, b.y - 0.15, z); B(S, 0.5, 0.05, L, 0xf2c94c, b.x, b.y + 0.28, z);
      for (const s of [-1, 1]) { const x = b.x + s * (b.half - 0.25); B(S, 0.5, 1.1, L, 0xb0bac4, x, b.y + 0.8, z); boxes.push({ x, z, w: 0.25, d: L / 2, top: b.y + 1.35, base: b.y - 0.6 }); }
      for (const o of [-45, 0, 45]) { B(S, 3, 13, 4, 0x8a8f96, b.x, b.y - 7, z + o); boxes.push({ x: b.x, z: z + o, w: 1.5, d: 2, top: b.y - 0.6 }); }
      G.pave([[b.x, b.z0], [b.x, b.z1]], b.half * 2);
    }
    {   // flyover: deck slabs, guard rails (solid only at deck height) and piers clear of the highway below
      const F = G.FLYOVER, step = 5;
      for (let x = F.x0; x < F.x1; x += step) {
        const a = G.deckY(x), b = G.deckY(x + step), m = (a + b) / 2, tilt = Math.atan2(b - a, step), len = Math.hypot(step, b - a) + 0.05;
        B(S, len, 0.6, F.half * 2, 0x282b30, x + step / 2, m - 0.18, F.z).rotation.z = tilt;
        B(S, len, 0.04, 0.3, 0xf2c94c, x + step / 2, m + 0.14, F.z).rotation.z = tilt;
        for (const s of [-1, 1]) {
          const z = F.z + s * (F.half + 0.25);
          B(S, len, 0.9, 0.4, 0xb0bac4, x + step / 2, m + 0.45, z).rotation.z = tilt;
          if (Math.max(a, b) > F.base + 0.5) boxes.push({ x: x + step / 2, z, w: step / 2, d: 0.2, top: Math.max(a, b) + 0.9, base: Math.min(a, b) - 0.5, deck: true });
        }
      }
      for (const x of [F.x0 + 45, F.x0 + 65, F.x1 - 65, F.x1 - 45]) { const y = ground(x, F.z), h = G.deckY(x) - 0.48 - y; B(S, 1.6, h, 3, 0x8a8f96, x, y + h / 2, F.z); boxes.push({ x, z: F.z, w: 0.8, d: 1.5, top: y + h, deck: true }); }
      G.pave([[F.x0, F.z], [F.x1, F.z]], F.half * 2);
    }
    {   // industrial estate off the desert highway: warehouses, chimneys, storage tanks and stacked containers
      const y = ground(560, 450);
      B(S, 112, 0.08, 68, 0x4a4c50, 560, y + 0.05, 450).castShadow = false; G.pave([[504, 450], [616, 450]], 68);
      for (const [x, z, w, h] of [[525, 432, 28, 9], [565, 432, 28, 11], [525, 468, 26, 8]]) { B(S, w, h, 18, 0x8c9299, x, y + h / 2, z); B(S, w + 1, 0.6, 19, 0x5a6068, x, y + h + 0.3, z); B(S, 6, 5, 0.2, 0x3a3f47, x, y + 2.5, z + (z < 450 ? 9.1 : -9.1)); boxes.push({ x, z, w: w / 2, d: 9, top: y + h }); }
      for (const x of [595, 606]) { B(S, 3, 22, 3, 0x9a5a48, x, y + 11, 428); B(S, 3.4, 1.2, 3.4, 0x333333, x, y + 22, 428); boxes.push({ x, z: 428, w: 1.5, d: 1.5, top: y + 22 }); }
      for (const x of [590, 604]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 7, 20), M(0xc8ccd2)); t.position.set(x, y + 3.5, 470); t.castShadow = true; S.add(t); boxes.push({ x, z: 470, w: 4.2, d: 4.2, top: y + 7 }); }
      [[552, 462, 0xb5523c], [552, 466, 0x2f6db5], [552, 470, 0x3f8f5b], [566, 466, 0xe0a030]].forEach(([x, z, c]) => { B(S, 9, 2.6, 3, c, x, y + 1.3, z); boxes.push({ x, z, w: 4.5, d: 1.5, top: y + 2.6 }); });
    }
    {   // outer highways (index 5 on): streetlights every 55 m and a direction sign where each route starts
      const spots = [];
      for (const road of G.HIGHWAYS.slice(5)) for (let s = 1; s < road.length; s++) {
        const [ax, az] = road[s - 1], [bx, bz] = road[s], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let t = 25; t < L; t += 55) { const x = ax + (bx - ax) * t / L + nx * 11.8, z = az + (bz - az) * t / L + nz * 11.8; if (G.roadD(x, z) > 0.5 && terrainH(x, z) > 1) spots.push([x, z]); }
      }
      const pole = new THREE.InstancedMesh(geo, M(0x4a4f58), spots.length), head = new THREE.InstancedMesh(geo, lampMat, spots.length), m4 = new THREE.Matrix4();
      spots.forEach(([x, z], i) => { const y = ground(x, z); pole.setMatrixAt(i, m4.makeScale(0.22, 6, 0.22).setPosition(x, y + 3, z)); head.setMatrixAt(i, m4.makeScale(0.8, 0.3, 0.8).setPosition(x, y + 6.1, z)); posts.push([x, z, 0.25]); });
      pole.frustumCulled = head.frustumCulled = false; S.add(pole, head);
      const names = ['FARM VILLAGE', 'DESERT VILLAGE', 'LAKESIDE', 'PLATEAU', 'WEST LAKE', 'RESERVOIR', 'DAM', 'RIVER BRIDGE'];
      G.HIGHWAYS.slice(5, 5 + names.length).forEach(([p, q], i) => {
        const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), x = p[0] + dx / L * 30 - dz / L * 14, z = p[1] + dz / L * 30 + dx / L * 14, y = ground(x, z);
        const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
        g.fillStyle = '#14603a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
        g.fillStyle = '#fff'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(names[i], 256, 66, 470);
        const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }));
        board.position.set(x, y + 4, z); board.rotation.y = Math.atan2(-dx, -dz); S.add(board);
        B(S, 0.25, 3.2, 0.25, 0x888c93, x, y + 1.6, z); posts.push([x, z, 0.3]);
      });
    }
    {   // toll plaza on the farm highway: two lanes, booths at the verges and median
      const { x, z, ux, uz } = TOLL, y = ground(x, z), yaw = Math.atan2(ux, uz);
      for (const o of [-11.8, 0, 11.8]) { const bx = x - uz * o, bz = z + ux * o; B(S, 1.2, 2.8, 1.2, 0xe8b931, bx, y + 1.4, bz); B(S, 0.35, 3.4, 0.35, 0x555b66, bx, y + 4.4, bz); posts.push([bx, bz, 0.8]); }
      B(S, 27, 0.5, 6, 0x2f6db5, x, y + 6.3, z).rotation.y = yaw;
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
      g.fillStyle = '#14304f'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TOLL · ' + TOLL.fee + ' COINS', 256, 50);
      const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
      for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.5), m); b.position.set(x + ux * s * 3.1, y + 7.3, z + uz * s * 3.1); b.rotation.y = s > 0 ? yaw : yaw + Math.PI; S.add(b); }
    }
    {   // cut-and-cover tunnel over the 60 m outer-highway stretch with the highest ground on both sides
      let best = null;
      for (const road of G.HIGHWAYS.slice(5)) for (let s = 1; s < road.length; s++) {
        const [ax, az] = road[s - 1], [bx, bz] = road[s], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let t = 50; t < L - 50; t += 20) {
          const x = ax + ux * t, z = az + uz * t; let low = 1e9;
          for (const d of [-25, 0, 25]) for (const o of [-40, 40]) low = Math.min(low, terrainH(x + ux * d - uz * o, z + uz * d + ux * o) - terrainH(x, z));
          if (!best || low > best.low) best = { x, z, ux, uz, low };
        }
      }
      const { x, z, ux, uz } = best, y = ground(x, z), yaw = Math.atan2(ux, uz);
      const part = (w, h, d, c, o, up) => { B(S, w, h, d, c, x - uz * o, y + up, z + ux * o).rotation.y = yaw; };
      for (const o of [-12, 12]) { part(1.4, 7, 60, 0x8d9096, o, 3.5); for (let t = -30; t <= 30; t += 1.5) posts.push([x - uz * o + ux * t, z + ux * o + uz * t, 0.75]); }
      part(25.4, 1, 60, 0x8d9096, 0, 7.5); part(27, 2.5, 58, 0x4f7a3a, 0, 9.2);
      G.TUNNEL = { x, z, ux, uz, rise: best.low };
    }
    for (const [vx, vz] of G.VILLAGES) {   // zebra crossing, bus stop and parking bays
      const y = ground(vx, vz);
      for (let o = -2.8; o <= 2.8; o += 1.1) B(S, 4, 0.03, 0.55, 0xffffff, vx - 12, y + 0.13, vz + o);
      const sx = vx + 12, sz = vz + 5.6;
      B(S, 5, 0.15, 2, 0x2f6db5, sx, y + 2.6, sz); B(S, 5, 2.2, 0.1, 0x9fc4d8, sx, y + 1.25, sz + 0.9); B(S, 4, 0.12, 0.5, 0x8a6a48, sx, y + 0.55, sz + 0.4);
      for (const o of [-2.35, 2.35]) { B(S, 0.15, 2.6, 0.15, 0x333a42, sx + o, y + 1.3, sz - 0.8); posts.push([sx + o, sz - 0.8, 0.15]); }
      boxes.push({ x: sx, z: sz + 0.9, w: 2.5, d: 0.1, top: y + 2.4 });
      B(S, 40, 0.08, 10, 0x3a3d42, vx, y + 0.05, vz + 27); G.pave([[vx - 20, vz + 27], [vx + 20, vz + 27]], 10);
      for (let x = -20; x <= 20; x += 4) B(S, 0.15, 0.03, 5, 0xffffff, vx + x, y + 0.11, vz + 29);
    }
    for (const [vx, vz] of G.VILLAGES) {   // one street with four houses on each side
      B(S, 104, 0.1, 7, 0x3a3d42, vx, ground(vx, vz) + 0.06, vz); G.pave([[vx - 52, vz], [vx + 52, vz]], 7);
      for (let i = 0; i < 4; i++) for (const side of [-1, 1]) building(vx - 36 + i * 24, vz + side * 15, 10 + (i & 1) * 2, 5 + ((i + side + 1) % 3), 9, [0xe8d8b8, 0xc9785a, 0xd9e0e4, 0xb7a27a][(i + (side > 0 ? 2 : 0)) % 4]);
    }
    B(S, 16, 0.2, 16, 0x222428, -300, ground(-300, 170) + 0.25, 170); B(S, 9, 0.22, 1.5, 0xffffff, -300, ground(-300, 170) + 0.28, 170);
  }

  /* ---------- people ---------- */
  const SHIRTS = [0xe85d75, 0x3fa7d6, 0xf2b134, 0x7bc950, 0x9b5de5, 0xf0f0f0];
  function person(kind, x, z) {
    const g = new THREE.Group(), c = kind === 'cop' ? 0x1d3f8f : kind === 'soldier' ? 0x55662f : SHIRTS[(Math.random() * SHIRTS.length) | 0], legs = [];
    const R = G.rig && G.rig.make(kind, { swing: true, anim: true, weapon: (WEAPONS[kind] || [null])[Math.random() * (WEAPONS[kind] ? WEAPONS[kind].length : 1) | 0] });
    if (R) { g.add(R.g); legs.push(...R.legs); } else {
    B(g, 0.7, 0.8, 0.4, c, 0, 1.15, 0); B(g, 0.4, 0.4, 0.4, 0xe3b48c, 0, 1.76, 0); B(g, 0.46, 0.15, 0.46, kind === 'ped' ? 0x4a2f1b : c, 0, 2.0, 0);
    for (const s of [-0.18, 0.18]) { const p = new THREE.Group(); p.position.set(s, 0.8, 0); B(p, 0.26, 0.8, 0.28, 0x2c2c34, 0, -0.4, 0); g.add(p); legs.push(p); }
    if (kind !== 'ped') B(g, 0.14, 0.14, 0.9, 0x15151a, 0.44, 1.25, 0.4);
    { const pick = a => a[(Math.random() * a.length) | 0], skin = pick([0xe3b48c, 0xc68e66, 0x8d5a3b, 0xf0c8a4]);
      const m = G.human({ top: kind === 'ped' || kind === 'thug' ? pick(SHIRTS) : c, pants: kind === 'soldier' ? 0x434d27 : pick([0x2c2c34, 0x34496b, 0x5a5148]), skin, hair: kind === 'soldier' ? 0x465226 : kind === 'cop' ? 0x14265c : pick([0x1c130d, 0x4a2f1b, 0xb58a4a, 0x55555a]), shoe: 0x17171a, swing: true });
      g.clear(); m.g.scale.setScalar(1.12); g.add(m.g); legs.length = 0; legs.push(...m.legs); if (kind === 'cop' || kind === 'soldier') B(m.arms[1], 0.07, 0.34, 0.11, 0x101014, 0, -0.68, 0.05); }
    }
    const u = { kind, g, legs, pos: new V3(x, ground(x, z), z), hp: kind === 'soldier' ? 90 : kind === 'cop' ? 60 : 30, face: 0, cd: rand(0.5, 2), flee: 0, dead: 0, ph: rand(0, 9), t: rand(0, 4) };
    u.rig = R; if (!R) G.smooth(g); g.position.copy(u.pos); S.add(g); units.push(u); return u;
  }
  function loopPoint(t, cx, cz, hw, hd) { // clockwise rectangle, t in [0,4)
    const k = t | 0, f = t - k;
    return k === 0 ? [cx - hw + 2 * hw * f, cz - hd, Math.PI / 2] : k === 1 ? [cx + hw, cz - hd + 2 * hd * f, 0] : k === 2 ? [cx + hw - 2 * hw * f, cz + hd, -Math.PI / 2] : [cx - hw, cz + hd - 2 * hd * f, Math.PI];
  }
  /* spawn rules: never inside a building, never on top of another person or car, never right in front of the camera */
  function clearSpot(x, z, r, camMin) {
    for (const b of boxes) if (Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r) return false;
    for (const u of units) if (Math.abs(u.pos.x - x) < 1.2 && Math.abs(u.pos.z - z) < 1.2) return false;
    for (const v of cars) if (Math.abs(v.pos.x - x) < 3.5 && Math.abs(v.pos.z - z) < 3.5) return false;
    if (camMin && G.camera && A && A.P) { const p = A.P.pos, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < camMin) return false; const f = G.camera.getWorldDirection(new V3()); if (d < 80 && (dx * f.x + dz * f.z) / (d || 1) > 0.55) return false; }
    return true;
  }
  function ped() {
    for (let k = 0; k < 14; k++) {
      const bx = CITY.x - 140 + ((Math.random() * 8) | 0) * 40, bz = CITY.z - 140 + ((Math.random() * 8) | 0) * 40, t = rand(0, 4), [x, z] = loopPoint(t, bx, bz, 13, 13);
      if (!clearSpot(x, z, 0.9, units.length > 30 ? 28 : 0)) continue;
      const u = person('ped', x, z); u.block = [bx, bz]; u.t = t; return u;
    }
  }
  /* village walkers pace a U-shaped route: one pavement, over the zebra at x-12, the other pavement, and back */
  const VPATH = [[34, 8.5], [-12, 8.5], [-12, -8.5], [34, -8.5]], VLEN = [46, 17, 46], VSUM = 109;
  function villagePoint(s, vx, vz) {
    let d = s % (VSUM * 2); const back = d > VSUM; if (back) d = VSUM * 2 - d;
    let i = 0; while (i < 2 && d > VLEN[i]) d -= VLEN[i++];
    const [ax, az] = VPATH[i], [bx, bz] = VPATH[i + 1], k = d / VLEN[i];
    return [vx + ax + (bx - ax) * k, vz + az + (bz - az) * k, Math.atan2(bx - ax, bz - az) + (back ? Math.PI : 0)];
  }
  function villagers() {
    for (const [vx, vz] of G.VILLAGES) for (let n = 0; n < 4; n++) {
      const s0 = n * 52 + rand(0, 20), [x, z] = villagePoint(s0, vx, vz), u = person('ped', x, z);
      u.village = [vx, vz]; u.s = s0; u.late = n === 0;   // one in four stays out at night
    }
  }
  /* beach walkers: find the shoreline between a lake road end and the water, then pace along it */
  function beachgoers() {
    for (const [sx, sz, lx, lz] of [[-710, -1100, -900, -1300], [800, -1000, 1100, -1100]]) {
      const L = Math.hypot(lx - sx, lz - sz), ux = (lx - sx) / L, uz = (lz - sz) / L;
      let t = 0; while (t < L && terrainH(sx + ux * t, sz + uz * t) > 2.2) t += 2;
      const x = sx + ux * (t - 3), z = sz + uz * (t - 3);
      for (let n = 0; n < 4; n++) {
        const o = -18 + n * 12, u = person('ped', x - uz * o, z + ux * o);
        u.beach = [x - uz * 20, z + ux * 20, x + uz * 20, z - ux * 20, -ux, -uz]; u.s = 20 - o; u.late = false;
      }
    }
  }
  /* downtown crossers use painted zebras across north-south streets; park walkers stay on the lawns */
  function crossers() {
    for (const [i, j] of [[1, 3], [2, 4], [5, 3], [1, 5], [2, 1], [5, 5]]) {
      const bx = CITY.x - 140 + i * 40, z = CITY.z - 140 + j * 40;
      for (let o = 16; o <= 24; o += 1.4) B(S, 0.6, 0.03, 4, 0xffffff, bx + o, ground(bx + o, z) + 0.31, z);
      const u = person('ped', bx + 13, z); u.cross = [bx + 13, bx + 27, z]; u.to = 1;
    }
  }
  function parkers() {
    for (const i of [3, 4]) for (const j of [3, 4]) for (let n = 0; n < 2; n++) {
      const cx = CITY.x - 140 + i * 40, cz = CITY.z - 140 + j * 40, t = rand(0, 4), [x, z] = loopPoint(t, cx, cz, 9, 9), u = person('ped', x, z); u.park = [cx, cz]; u.t = t;
    }
  }
  /* gunfire: about a third drop and stay put, the rest run */
  function panic(p) { let n = 0; for (const u of units) if (u.kind === 'ped' && near(u.pos, p, 25)) { if (n++ % 3 === 0) { u.duck = 4; u.flee = 0; } else u.flee = 5; } }
  const peds = () => units.filter(u => u.kind === 'ped' && !u.dead).map(u => ({ x: u.pos.x, z: u.pos.z, flee: u.flee > 0, duck: u.duck > 0, pause: u.pause > 0, cross: u.cross, park: !!u.park, shown: u.g.visible }));
  /* village safe houses (rest, heal, save) and repair bays (20 coins). One button, shown only where it works */
  const FEE = 20, PRICE = 200, SLOTS = 4, SNACK = 10, PUMPS = { x: 961, z: 723 };   // station: 20 m off the desert highway
  /* owned cars: stored as paint colours, kept apart from the main save */
  const garage = () => { try { return JSON.parse(localStorage.getItem('wildsGarage')) || []; } catch (e) { return []; } };
  const keep = list => { try { localStorage.setItem('wildsGarage', JSON.stringify(list)); return true; } catch (e) { return false; } };
  const siteAt = () => {
    if (!A || A.P.dead) return null;
    if (veh && veh.type !== 'heli' && veh.type !== 'plane' && Math.hypot(veh.pos.x - PUMPS.x, veh.pos.z - PUMPS.z) < 8) return 'repair';
    for (const [vx, vz] of G.VILLAGES) {
      if (!veh && Math.hypot(A.P.pos.x - (vx + 36), A.P.pos.z - (vz - 9)) < 4) return 'shop';
      if (!veh && Math.hypot(A.P.pos.x - (vx - 36), A.P.pos.z - (vz - 9)) < 4) return 'house';
      if (!veh && Math.hypot(A.P.pos.x - (vx - 14), A.P.pos.z - (vz + 27)) < 4) return 'dealer';
      if (veh && veh.type === 'car' && Math.abs(veh.pos.x - (vx - 36)) < 7 && Math.abs(veh.pos.z - vz) < 6) return 'store';
      if (veh && veh.type !== 'heli' && veh.type !== 'plane' && Math.hypot(veh.pos.x - (vx + 14), veh.pos.z - (vz + 27)) < 7) return 'repair';
    }
    return null;
  };
  /* showroom: the car on the plinth is the one you get; the next colour goes up after a sale */
  const PAINTS = [0xd9352c, 0x2d7dd2, 0x2fae66], show = new Map();
  function preview(vx, vz) {
    const old = show.get(vx), n = old ? old.n + 1 : 0, color = PAINTS[n % PAINTS.length]; if (old) S.remove(old.g);
    const v = vehicle('car', vx - 19, vz + 27, color, 0); cars.splice(cars.indexOf(v), 1); v.g.position.y += 0.25;   // on display, not drivable
    show.set(vx, { g: v.g, color, n });
  }
  function useSite() {
    const at = siteAt(); if (!at) return;
    if (at === 'store') {
      const list = garage(), v = veh; if (list.length >= SLOTS) return A.msg('Garage full', 2);
      if (!keep([...list, v.color])) return A.msg('Could not save the car', 2);
      leave(true); S.remove(v.g); cars.splice(cars.indexOf(v), 1); A.msg('Car stored (' + (list.length + 1) + '/' + SLOTS + ')', 2);
    } else if (at === 'dealer') {
      if (A.P.gold < PRICE) return A.msg('Not enough coins', 2);
      const [vx, vz] = G.VILLAGES.find(([x]) => Math.abs(A.P.pos.x - x) < 60);
      A.P.gold -= PRICE; vehicle('car', vx - 8, vz + 27, show.get(vx).color, 0); preview(vx, vz); G.saveNow(); A.msg('Car bought. Store it at the safe house to keep it.', 3);
    } else if (at === 'shop') {
      if (A.P.hp >= A.P.maxHp) return A.msg('You are already at full health', 2);
      if (A.P.gold < SNACK) return A.msg('Not enough coins', 2);
      A.P.gold -= SNACK; A.P.hp = Math.min(A.P.maxHp, A.P.hp + 40); G.saveNow(); A.msg('Bought food: +40 health', 2);
    } else if (at === 'house') {
      if (wanted) return A.msg('Not while the police are after you', 2);
      G.time = ((G.time || 0) + 8) % 24; A.P.hp = A.P.maxHp; G.saveNow(); A.msg('Rested 8 hours. Health restored, progress saved.', 3);
    } else {
      if (veh.hp >= veh.hp0) return A.msg('No damage to repair', 2);
      if (A.P.gold < FEE) return A.msg('Not enough coins', 2);
      A.P.gold -= FEE; veh.hp = veh.hp0; G.saveNow(); A.msg('Vehicle repaired: ' + FEE + ' coins', 2);
    }
  }
  function takeCar() {
    if (siteAt() !== 'house') return;
    const list = garage(); if (!list.length) return;
    const [vx, vz] = G.VILLAGES.find(([x]) => Math.abs(A.P.pos.x - (x - 36)) < 6), color = list.pop();
    if (!keep(list)) return; vehicle('car', vx - 36, vz, color, Math.PI / 2); A.msg('Your car is on the street', 2);
  }
  function sites() {
    const board = (text, color, x, z) => {
      const c = document.createElement('canvas'); c.width = 384; c.height = 96; const g = c.getContext('2d');
      g.fillStyle = color; g.fillRect(0, 0, 384, 96); g.fillStyle = '#fff'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 50, 360);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide })); m.position.set(x, ground(x, z) + 3.4, z); S.add(m);
    };
    {   // service station: canopy, two pumps and a price sign
      const { x, z } = PUMPS, y = ground(x, z);
      B(S, 11, 0.4, 7, 0xd9452c, x, y + 4.6, z);
      for (const o of [-5, 5]) { B(S, 0.3, 4.6, 0.3, 0xd0d4da, x + o, y + 2.3, z - 3); posts.push([x + o, z - 3, 0.3]); }
      for (const o of [-2.5, 2.5]) { B(S, 0.8, 1.5, 0.5, 0xeef0f2, x + o, y + 0.75, z - 3); posts.push([x + o, z - 3, 0.5]); }
      board('SERVICE ' + FEE, '#8a4b12', x, z - 3.4);
    }
    for (const [vx, vz] of G.VILLAGES) {
      preview(vx, vz); B(S, 3.2, 0.25, 5.4, 0xd8dde3, vx - 19, ground(vx - 19, vz + 27) + 0.12, vz + 27);
      board('SHOP', '#6b2d7a', vx + 36, vz - 10.2);
      board('SAFE HOUSE', '#14603a', vx - 36, vz - 10.2); board('REPAIRS ' + FEE, '#8a4b12', vx + 14, vz + 32);
      board('CARS ' + PRICE, '#1d4f8a', vx - 14, vz + 32);
      for (const o of [-2.2, 2.2]) B(S, 0.2, 3, 0.2, 0x555b66, vx + 14 + o, ground(vx, vz) + 1.5, vz + 32);
    }
    G.prompts.add(() => {
      const out = [], at = siteAt(), p = veh ? veh.pos : A.P.pos;
      const verb = { house: 'Enter Safe House: rest and save', repair: 'Repair: ' + FEE + ' coins', store: 'Store car', shop: 'Buy food: ' + SNACK + ' coins', dealer: 'Buy car: ' + PRICE + ' coins' }[at];
      const can = at === 'repair' ? veh && veh.hp < veh.hp0 && A.P.gold >= FEE : at === 'dealer' ? A.P.gold >= PRICE : at === 'shop' ? A.P.hp < A.P.maxHp && A.P.gold >= SNACK : at === 'store' ? garage().length < SLOTS : !wanted;
      if (verb && can) out.push({ id: 'site', verb, run: useSite, x: p.x, y: p.y, z: p.z });
      const n = at === 'house' ? garage().length : 0; if (n) out.push({ id: 'take', verb: 'Take out car (' + n + ')', run: takeCar, x: p.x + 0.1, y: p.y, z: p.z });
      const v = !veh && !A.P.dead && A.hero().visible && nearVehicle(); if (v) out.push({ id: 'car', verb: ({ moto: 'Ride motorcycle', bike: 'Ride bicycle', bus: 'Drive bus', truck: 'Drive truck', heli: 'Fly helicopter', plane: 'Fly plane', police: 'Drive police car', ambulance: 'Drive ambulance', tank: 'Drive tank' })[v.cls || v.type] || 'Drive ' + (v.cls || v.type), run: use, transport: true, x: v.pos.x, y: v.pos.y, z: v.pos.z });
      if (!veh && !v && !A.P.dead && !wanted && A.hero().visible && taxiCool <= 0 && A.P.gold >= TAXI && !A.P.swim && terrainH(A.P.pos.x, A.P.pos.z) > 1.5) out.push({ id: 'taxi', verb: 'Call taxi: ' + TAXI + ' coins', run: callTaxi, transport: true, x: A.P.pos.x, y: A.P.pos.y, z: A.P.pos.z });
      return out;
    });
    addEventListener('keydown', e => { if (e.code === 'KeyY' && !e.repeat) useSite(); });
  }
  let eventT = 12;
  function streetEvent() {
    if (units.filter(u => u.fight && !u.dead).length > 3) return;
    const P = A.P.pos, a = rand(0, TAU), x = P.x + Math.sin(a) * 24, z = P.z + Math.cos(a) * 24; if (terrainH(x, z) < 1) return;
    const one = person('thug', x, z), mug = Math.random() < 0.5, two = person(mug ? 'ped' : 'thug', x + 1.6, z); one.post = two.post = true; one.fight = two; two.fight = one; two.victim = mug; one.life = two.life = 25;
    A.msg(mug ? 'Mugging nearby. Stop the attacker' : 'Street fight nearby', 2.5);
  }
  function brawl(u, dt) {
    const o = u.fight; u.life -= dt; if (u.life <= 0) { S.remove(u.g); units.splice(units.indexOf(u), 1); return; }
    if (!o.dead && units.includes(o)) { u.face = Math.atan2(o.pos.x - u.pos.x, o.pos.z - u.pos.z); u.cd -= dt; if (u.cd <= 0 && !u.victim) { u.cd = rand(0.7, 1.4); u.lunge = 0.25; o.hp -= 4; A.burst(o.pos.clone().setY(o.pos.y + 1.4), 6, 0.6, 0, 0, 3); if (o.hp <= 0) o.dead = 3; } }
    u.lunge = Math.max(0, (u.lunge || 0) - dt); const k = Math.sin(u.lunge * 12.5) * 0.5; u.g.position.set(u.pos.x + Math.sin(u.face) * k, u.pos.y, u.pos.z + Math.cos(u.face) * k); u.g.rotation.set(u.victim ? -0.15 : k * 0.4, u.face, 0, 'YXZ');
  }
  const posts = [];
  const SIZE = { tank: [1.9, 3], plane: [1, 4.8], heli: [1.3, 2.4] };
  const tank0 = v => v.type === 'tank' || v.type === 'heli' || v.type === 'plane';
  /* road handling per class: top m/s, acc and brake m/s2, grip = how fast sideways slip dies, cap = cornering limit, lock = steering angle */
  const HANDLING = {
    car: { top: 38, acc: 17, brake: 34, grip: 12, cap: 30, lock: 0.52 },
    police: { top: 44, acc: 20, brake: 38, grip: 13.5, cap: 33, lock: 0.54 },
    ambulance: { top: 31, acc: 11, brake: 26, grip: 9, cap: 23, lock: 0.46 },
    tank: { top: 13, acc: 8, brake: 34 },
    /* civilian classes, worked out from the size of the supplied model (no bus, truck or motorbike model exists in the packs) */
    compact: { top: 35, acc: 15, brake: 32, grip: 13.5, cap: 28, lock: 0.56 },
    sedan: { top: 38, acc: 17, brake: 34, grip: 12, cap: 30, lock: 0.52 },
    suv: { top: 36, acc: 15.5, brake: 31, grip: 10.5, cap: 25, lock: 0.5 },
    sports: { top: 52, acc: 24, brake: 40, grip: 15, cap: 36, lock: 0.5 },
    large: { top: 36, acc: 13, brake: 28, grip: 10, cap: 24, lock: 0.48 },
  };
  Object.assign(HANDLING, G.roadVeh.handling);
  const MASS = { car: 1, police: 1.15, ambulance: 1.8, tank: 6, heli: 1.5, plane: 1.5, compact: 0.85, sedan: 1, suv: 1.3, sports: 0.95, large: 1.5, ...G.roadVeh.mass };
  const carClass = s => !s ? null : s[1] < 1.4 ? 'sports' : s[1] > 1.85 ? 'suv' : s[2] > 5.3 ? 'large' : s[2] < 4 ? 'compact' : 'sedan';
  /* tyre friction by surface: the weather manager adds rain and mud on top */
  const MU = { road: 1, sand: 0.55, grass: 0.72, forest: 0.7, rock: 0.85, water: 0.3 };
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  /* body suspension: a spring and damper for pitch and roll, driven by acceleration (weight transfer) */
  function suspend(v, aL, aY, dt) {
    dt = Math.min(dt, 0.04); const tp = clamp(-aL * 0.0032, -0.06, 0.06), tr = clamp(aY * 0.0036, -0.1, 0.1);
    v.pv = (v.pv || 0) + (70 * (tp - (v.dp || 0)) - 9 * (v.pv || 0)) * dt; v.dp = (v.dp || 0) + v.pv * dt;
    v.rv = (v.rv || 0) + (70 * (tr - (v.dr || 0)) - 9 * (v.rv || 0)) * dt; v.dr = (v.dr || 0) + v.rv * dt;
  }
  /* people hit hard are thrown, tumble, bounce and slide to a stop */
  function launch(u, vx, vz, power) {
    if (u.rag || power < 5) return;
    u.rag = { vx: vx * 0.8 + (Math.random() - 0.5) * 2, vz: vz * 0.8 + (Math.random() - 0.5) * 2, vy: 2.5 + Math.min(power, 30) * 0.14, rx: (Math.random() - 0.3) * 8, rz: (Math.random() - 0.5) * 8, ax: 0, az: 0, t: 0 };
  }
  function ragdoll(u, dt) {
    const r = u.rag; r.t += dt; r.vy -= 24 * dt; u.pos.x += r.vx * dt; u.pos.z += r.vz * dt; u.pos.y += r.vy * dt;
    const gy = ground(u.pos.x, u.pos.z) + 0.2; G.world.collide(u.pos, 0.4);
    if (u.pos.y <= gy) { u.pos.y = gy; if (r.vy < -3) { r.vy *= -0.3; r.vx *= 0.6; r.vz *= 0.6; } else { r.vy = 0; const f = Math.exp(-5 * dt); r.vx *= f; r.vz *= f; r.rx *= f; r.rz *= f; } }
    r.ax += r.rx * dt; r.az += r.rz * dt; u.g.position.copy(u.pos); u.g.rotation.set(r.ax, u.face, r.az, 'YXZ');
    if (r.t > 0.6 && r.vy === 0 && Math.hypot(r.vx, r.vz) < 0.6) { u.rag = null; u.g.rotation.set(-1.45, u.face, 0, 'YXZ'); if (!u.dead) u.down = 1.6; }
  }
  function inCar(v, p, r) { const [w, l] = SIZE[v.type] || [1.2, 2.5], dx = p.x - v.pos.x, dz = p.z - v.pos.z, c = Math.cos(v.face), s = Math.sin(v.face), x = dx * c - dz * s, z = dx * s + dz * c, ox = w + r - Math.abs(x), oz = l + r - Math.abs(z); return ox > 0 && oz > 0 ? { x, z, ox, oz, c, s } : null; }
  function solid(p, r) {
    if (r < 1) for (const v of cars) { if (Math.abs(p.y - v.pos.y) > 1.9) continue; const h = inCar(v, p, r); if (!h) continue; const lx = h.ox < h.oz ? (h.x < 0 ? -h.ox : h.ox) : 0, lz = lx ? 0 : (h.z < 0 ? -h.oz : h.oz); p.x += lx * h.c + lz * h.s; p.z += lz * h.c - lx * h.s; }
    if (p.y - ground(p.x, p.z) < 6) for (const [x, z, pr] of posts) { const dx = p.x - x, dz = p.z - z, m = pr + r; if (Math.abs(dx) < m && Math.abs(dz) < m) { const q = Math.hypot(dx, dz); if (q < m && q > 0.001) { p.x = x + dx / q * m; p.z = z + dz / q * m; } } }
  }
  function updUnit(u, dt) {
    const P = A.P;
    if (u.rag) return ragdoll(u, dt);
    if (u.fight && !u.dead) return brawl(u, dt);
    if (u.angry !== undefined && !u.dead) return angry(u, dt);
    if (u.down > 0 && !u.dead) { u.down -= dt; if (u.down < 0.9 && !u._g && u.rig && u.rig.anim) { u._g = true; u.rig.once('getup', u.down + 0.1); } if (u.down <= 0) u._g = false; u.g.position.copy(u.pos); u.g.rotation.set(-Math.min(1.45, u.down * 2), u.face, 0, 'YXZ'); return; }
    if (u.dead) { u.dead -= dt; u.g.rotation.x = Math.max(-1.55, u.g.rotation.x - dt * 6); if (u.dead <= 0) { S.remove(u.g); units.splice(units.indexOf(u), 1); if (u.kind === 'ped') ped(); } return; }
    const dx = P.pos.x - u.pos.x, dz = P.pos.z - u.pos.z, d = Math.hypot(dx, dz) || 1; let sp = 0;
    // level of detail: pedestrians beyond 45 m update every 4th frame with the time saved up
    if (u.kind === 'ped' && d > 45 && !u.fight) { u.acc = (u.acc || 0) + dt; u.n = (u.n || 0) + 1; if (u.n % 4) return; dt = u.acc; u.acc = 0; }
    const seen = u.kind !== 'ped' && wanted > 0 && spots(u.pos, 70); if (seen) lastSeen.copy(P.pos);
    u.g.visible = d < 100; if (d > 170 && u.kind === 'ped') return;
    if (u.kind === 'ped') {
      if (u.flee > 0) { u.flee -= dt; sp = 6; u.face = Math.atan2(-dx, -dz); u.pos.x += Math.sin(u.face) * sp * dt; u.pos.z += Math.cos(u.face) * sp * dt; }
      else if (u.duck > 0) u.duck -= dt;
      else if (wanted > 0 && d < 18) u.face = Math.atan2(dx, dz);   // stop and watch police action
      else if (u.pause > 0) u.pause -= dt;
      else if (u.cross) {   // wait at the kerb until north-south traffic has just turned red
        const [x0, x1, z] = u.cross, goal = u.to ? x1 : x0, t = G.uTime.value % 16;
        if (!u.going && t >= 8 && t < 9.5) u.going = true;
        if (u.going) { sp = 2.2; const step = goal - u.pos.x, m = Math.min(Math.abs(step), sp * dt); u.pos.x += Math.sign(step) * m; u.face = Math.sign(step) * Math.PI / 2; if (Math.abs(goal - u.pos.x) < 0.2) { u.going = false; u.to = u.to ? 0 : 1; u.pause = rand(3, 8); } }
        else u.face = goal > u.pos.x ? Math.PI / 2 : -Math.PI / 2;
        u.pos.z += (z - u.pos.z) * Math.min(1, dt);
      }
      else if ((u.next = (u.next === undefined ? rand(10, 40) : u.next) - dt) < 0) {   // stop at a shopfront or spot
        u.next = rand(20, 45); u.pause = rand(2, 5);
        if (u.block) u.face = Math.atan2(u.block[0] - u.pos.x, u.block[1] - u.pos.z); else if (u.village) u.face = u.pos.z > u.village[1] ? 0 : Math.PI;
      }
      else if (u.park) { u.t = (u.t + dt * 0.03) % 4; const [x, z, f] = loopPoint(u.t, u.park[0], u.park[1], 9, 9), k = Math.min(1, dt * 2); u.pos.x += (x - u.pos.x) * k; u.pos.z += (z - u.pos.z) * k; u.face = f; sp = 1.1; }
      else if (u.village) { u.s += dt * 1.4; const [x, z, f] = villagePoint(u.s, u.village[0], u.village[1]), k = Math.min(1, dt * 2); u.pos.x += (x - u.pos.x) * k; u.pos.z += (z - u.pos.z) * k; u.face = f; sp = 1.4;
        const h = G.time === undefined ? 12 : G.time; if (!u.late && (h > 21 || h < 6)) u.g.visible = false; }
      else if (u.beach) { u.s += dt * 0.9; const [ax, az, bx, bz, ix, iz] = u.beach, m = (u.s / 40) % 2, f = m > 1 ? 2 - m : m; let x = ax + (bx - ax) * f, z = az + (bz - az) * f; for (let n = 0; n < 20 && terrainH(x, z) < 1.2; n++) { x += ix * 2; z += iz * 2; }   // keep to dry sand
        const k = Math.min(1, dt * 2);
        u.pos.x += (x - u.pos.x) * k; u.pos.z += (z - u.pos.z) * k; u.face = Math.atan2(bx - ax, bz - az) + (m > 1 ? Math.PI : 0); sp = 0.9;
        const h = G.time === undefined ? 12 : G.time; if (h > 19 || h < 7) u.g.visible = false; }
      else { u.t = (u.t + dt * 0.05) % 4; const [x, z, f] = loopPoint(u.t, u.block[0], u.block[1], 13, 13), k = Math.min(1, dt * 2); u.pos.x += (x - u.pos.x) * k; u.pos.z += (z - u.pos.z) * k; u.face = f; sp = 1.5; }
    } else {
      if (!wanted && !u.post) { u.dead = 0.4; return; }
      if (wanted && d < 90 && !seen) {   // search where the player was last seen
        const sx = lastSeen.x - u.pos.x, sz = lastSeen.z - u.pos.z, q = Math.hypot(sx, sz);
        if (q > 3) { sp = 4; u.face = Math.atan2(sx, sz); u.pos.x += sx / q * sp * dt; u.pos.z += sz / q * sp * dt; }
      } else if (arrest && u.kind === 'cop' && d < 10) { u.face = Math.atan2(dx, dz);
      } else if (wanted && d < 90 && u.kind === 'cop' && !veh && wanted < 3) {
        u.face = Math.atan2(dx, dz); if (d > 1.7) { sp = 6.6; u.pos.x += dx / d * sp * dt; u.pos.z += dz / d * sp * dt; }
        u.cd -= dt; if (d <= 1.9 && u.cd <= 0 && !P.dead) { u.cd = 1.1; damage(7); A.beep(130, 0.08); }
      } else if (wanted && d < 90) {
        u.face = Math.atan2(dx, dz); if (d > 16) { sp = 4.6; u.pos.x += dx / d * sp * dt; u.pos.z += dz / d * sp * dt; }
        u.cd -= dt; if (u.cd <= 0 && d < 34 && !P.dead) { u.cd = u.kind === 'soldier' ? 0.8 : 1.5; tracer(u.pos.clone().setY(u.pos.y + 1.4), P.pos.clone().setY(P.pos.y + 1.2), 0xffaa55); if (Math.random() < 0.55) damage(u.kind === 'soldier' ? 7 : 5); }
      }
    }
    if (u.kind === 'ped') { u.g.scale.y = u.duck > 0 ? 0.65 : 1; const h = G.time === undefined ? 12 : G.time; if ((h > 22 || h < 6) && (u.block || u.park || u.cross)) { if (u.night === undefined) u.night = Math.random() < 0.5; if (u.night) u.g.visible = false; } }
    G.world.collide(u.pos, 0.4); u.pos.y = ground(u.pos.x, u.pos.z) + 0.2;
    u.ph += dt * sp * 2.2; u.legs[0].rotation.x = Math.sin(u.ph) * (sp ? 0.8 : 0); u.legs[1].rotation.x = -u.legs[0].rotation.x;
    u.g.position.copy(u.pos); u.g.rotation.y = u.face;
  }
  const lastSeen = new V3();
  const spots = (p, range) => near(p, A.P.pos, range) && G.phys.sees(p, A.P.pos, boxes);
  function crime(n) {
    if (!wanted && !units.some(u => !u.dead && !u.down && spots(u.pos, 60)) && !cars.some(v => v.type === 'police' && spots(v.pos, 80))) return;   // nobody saw it
    lastSeen.copy(A.P.pos); const w = Math.min(5, Math.max(wanted, Math.ceil(n))); if (w > wanted) A.msg('Wanted ' + '★'.repeat(w), 2); wanted = w; heat = 22; }
  /* police response: reckless driving must be seen; at 1-2 stars a nearby officer orders you to stop. Stay put to comply, move away to resist. */
  let arrest = null, defiant = 0, speedT = 0;
  const STATION = { x: 62, z: 190 };
  function enforce(dt) {
    const P = A.P.pos, sp = veh ? Math.abs(veh.sp || 0) : 0;
    defiant = Math.max(0, defiant - dt); speedT = Math.max(0, speedT - dt);
    if (veh && veh.type !== 'police' && veh.type !== 'plane' && veh.type !== 'heli' && sp > 28 && !wanted && !speedT && near(P, { x: CITY.x, z: CITY.z }, 190)) { speedT = 8; crime(1); }
    if (!wanted) for (const v of cars) v.dropped = false;
    if (!wanted || wanted > 2 || A.P.dead) { arrest = null; return; }
    const officer = units.some(u => u.kind === 'cop' && !u.dead && !u.down && Math.hypot(u.pos.x - P.x, u.pos.z - P.z) < (veh ? 7 : arrest ? 8 : 4.5));
    if (!arrest) {
      if (officer && sp < 1 && !defiant) { arrest = { t: 3.5, x: P.x, z: P.z }; A.msg('Police: Stop! Stay where you are', 3); }
    } else if (Math.hypot(P.x - arrest.x, P.z - arrest.z) > 2.5) {
      arrest = null; defiant = 8; wanted = Math.min(5, wanted + 1); heat = 22; A.msg('Resisting arrest! ' + '★'.repeat(wanted), 2.5);
    } else if (!officer) arrest = null;
    else if ((arrest.t -= dt) <= 0) {
      const fine = Math.min(A.P.gold, 15 * wanted); A.P.gold -= fine; arrest = null; wanted = 0; heat = 0;
      for (const u of [...units]) if (u.kind === 'cop' && !u.post) { S.remove(u.g); units.splice(units.indexOf(u), 1); }
      for (const v of cars) v.chasing = v.dropped = false;
      leave(true); A.P.pos.set(STATION.x, ground(STATION.x, STATION.z), STATION.z);
      A.msg('Released at the police station. Fine: ' + fine + ' coins', 4);
    }
  }
  const fx3 = []; let beam;
  const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), ball = new THREE.SphereGeometry(1, 16, 12);
  function glow(geom, color, p, size, life, grow, add) {
    const m = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.position.copy(p); m.scale.setScalar(size); S.add(m); fx3.push({ m, t: life, life, size, grow });
    if (fx3.length > 60) { const o = fx3.shift(); S.remove(o.m); o.m.material.dispose(); }
  }
  const splat = p => glow(disc, 0x6e0000, new V3(p.x + rand(-0.4, 0.4), ground(p.x, p.z) + 0.34, p.z + rand(-0.4, 0.4)), rand(0.5, 0.9), 12, 0.4);
  function effects(dt) {
    for (let i = fx3.length - 1; i >= 0; i--) { const e = fx3[i]; e.t -= dt; const k = 1 - e.t / e.life; e.m.scale.setScalar(e.size * (1 + e.grow * Math.sqrt(k))); e.m.material.opacity = Math.min(1, (e.t / e.life) * 1.6); if (e.t <= 0) { S.remove(e.m); e.m.material.dispose(); fx3.splice(i, 1); } }
  }
  function hurtUnit(u, dmg) {
    if (u.dead) return; if (u.rig && u.rig.anim) u.rig.once('hit', 0.38); u.hp -= dmg; A.burst(u.pos.clone().setY(u.pos.y + 1.2), 22, 0.6, 0, 0, 5); splat(u.pos);
    for (const o of units) if (o.kind === 'ped' && near(o.pos, u.pos, 30)) o.flee = 6;
    if (u.angry !== undefined) { if (u.hp <= 0) { u.dead = 3; if (u.car.rage) u.car.rage = null; } return; }
    if (u.fight) { if (u.hp <= 0) { u.dead = 3; if (!u.victim) { A.P.gold += 50; A.msg('Attacker down. +50', 1.5); } } return; }
    crime(u.kind === 'soldier' ? 4 : u.kind === 'cop' ? Math.max(2, wanted + (u.hp <= 0 ? 1 : 0)) : 1);
    if (u.hp <= 0) { u.dead = 3; if (u.kind !== 'ped') A.P.gold += 15; }
  }

  /* ---------- vehicles ---------- */
  const sphere = new THREE.SphereGeometry(1, 28, 18);
  function oval(g, a, b, c, m, x, y, z) { const o = new THREE.Mesh(sphere, m); o.scale.set(a, b, c); o.position.set(x, y, z); o.castShadow = true; g.add(o); }
  function vehicle(type, x, z, color, face, kind) {
    const g = new THREE.Group(), v = { type, color, g, pos: new V3(x, ground(x, z), z), face: face || 0, sp: 0, hp: type === 'tank' ? 600 : kind ? G.roadVeh.hp[kind] : 220, spin: [], wheels: [], vx: 0, vz: 0, thr: 0, pitch: 0, steer: 0, ai: null, lights: [] };
    if (type === 'heli') {
      oval(g, 1.2, 1.05, 2.2, paint(color), 0, 1.6, 0); oval(g, 0.95, 0.8, 1.1, paint(0x1b3348, 1, 0.05), 0, 1.75, 1.35); B(g, 0.5, 0.5, 4.5, color, 0, 1.9, -3.8); B(g, 0.2, 1.6, 0.8, color, 0, 2.5, -5.8);
      for (const s of [-0.9, 0.9]) B(g, 0.2, 0.2, 3.6, 0x22252a, s, 0.25, 0);
      const rot = new THREE.Group(); rot.position.y = 2.75; B(rot, 9, 0.08, 0.4, 0x22252a, 0, 0, 0); B(rot, 0.4, 0.08, 9, 0x22252a, 0, 0, 0); g.add(rot); v.spin.push(rot);
    } else if (type === 'plane') {
      oval(g, 0.85, 0.85, 4.9, paint(color), 0, 1.8, 0); oval(g, 0.55, 0.5, 1.2, paint(0x1b3348, 1, 0.05), 0, 2.45, 2); B(g, 12, 0.25, 2, color, 0, 1.8, 0.4); B(g, 4.5, 0.2, 1.1, color, 0, 2, -4); B(g, 0.2, 2, 1.2, 0xd23b3b, 0, 3, -4); 
      for (const [a, c] of [[-1, 1], [1, 1], [0, 3.6]]) B(g, 0.35, 0.9, 0.35, 0x22252a, a, 0.5, c);
    } else if (type === 'tank') {
      B(g, 2.6, 0.8, 4.6, paint(color, 0.3, 0.6), 0, 1, 0); for (const a of [-1.4, 1.4]) { B(g, 0.6, 0.9, 5, 0x1c1d1f, a, 0.55, 0); for (let c = -2; c <= 2; c++) B(g, 0.65, 0.55, 0.55, 0x3a3c40, a, 0.5, c); }
      const tur = new THREE.Group(); tur.position.y = 1.75; B(tur, 1.9, 0.7, 2.1, paint(color, 0.3, 0.6), 0, 0, -0.2); B(tur, 0.28, 0.28, 3.6, paint(color, 0.3, 0.6), 0, 0.05, 2.4); B(tur, 0.7, 0.2, 0.7, 0x2c2e22, 0, 0.45, -0.5); g.add(tur); v.turret = tur;
    } else {
      const side = pts => { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => sh[i ? 'lineTo' : 'moveTo'](z, y)); return sh; };
      const solid = (pts, width, m) => { const e = new THREE.ExtrudeGeometry(side(pts), { depth: width, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 3 }); e.translate(0, 0, -width / 2); e.rotateY(-Math.PI / 2); const o = new THREE.Mesh(e, m); o.castShadow = true; g.add(o); return o; };
      const body = paint(color);
      solid([[-2.1, 0.55], [2.1, 0.55], [2.2, 0.95], [1.9, 1.15], [0.8, 1.3], [-1.6, 1.3], [-2.15, 1.15]], 1.9, body);
      solid([[-1.45, 1.35], [0.75, 1.35], [0.15, 1.95], [-1.0, 1.98]], 1.68, paint(0x1b2a3a, 0.9, 0.08));
      B(g, 1.75, 0.08, 1.15, body, 0, 2.08, -0.45);
      for (const a of [-1.02, 1.02]) for (const c of [-1.4, 1.4]) {
        const w = new THREE.Group(); w.position.set(a, 0.46, c);
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 18).rotateZ(Math.PI / 2), M(0x141416, { flatShading: false, roughness: 0.9 })), rim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 8).rotateZ(Math.PI / 2), paint(0xc8ccd2, 1, 0.25));
        const roll = new THREE.Group(); roll.add(tyre, rim); w.add(roll); g.add(w); v.wheels.push({ w, roll, front: c > 0 });
      }
      for (const a of [-0.65, 0.65]) { B(g, 0.45, 0.2, 0.1, lampMat, a, 1, 2.3); B(g, 0.45, 0.18, 0.1, M(0x991111, { emissive: 0x660000 }), a, 1, -2.3); }
      if (type === 'police') { v.lights = [B(g, 0.6, 0.25, 0.4, M(0xff2222, { emissive: 0xff0000 }), -0.35, 2.15, -0.3), B(g, 0.6, 0.25, 0.4, M(0x2244ff, { emissive: 0x0022ff }), 0.35, 2.15, -0.3)]; }
      if (type === 'ambulance') { B(g, 1.96, 0.8, 2.2, 0xffffff, 0, 1.8, -0.9); B(g, 2, 0.2, 0.8, 0xe03030, 0, 1.9, -0.9); }
    }
    if (type === 'car' || type === 'police' || type === 'ambulance') { const c = kind ? G.roadVeh.make(kind, color) : G.makeCar(color, envMap, type === 'ambulance', type); g.clear(); g.add(c.g); v.wheels = c.wheels; v.car = c;
      if (kind) { v.cls = kind; v.rad = G.roadVeh.radius[kind]; v.wdim = [Math.max(0.6, c.size[2] * 0.3), c.size[0] * 0.38]; if (c.rider) c.rider.visible = false; }
      if (type === 'police') { const ry = c.imported ? c.roofY + 0.06 : 2.18, rz = c.imported ? c.roofZ : -0.4; v.lights = [B(g, 0.5, 0.14, 0.3, M(0xff2222, { emissive: 0xff0000 }), -0.3, ry, rz), B(g, 0.5, 0.14, 0.3, M(0x2244ff, { emissive: 0x0022ff }), 0.3, ry, rz)]; }
      if (type === 'ambulance') B(g, 1.5, 0.45, 1, 0xffffff, 0, 2.3, -0.6); }
    if (type === 'tank' || type === 'heli' || type === 'plane') { const c = G.makeCraft(type, color, envMap); g.clear(); g.add(c.g); v.spin = c.spin; v.turret = c.turret; v.k = c.k || 1; }
    if (type === 'car' && !v.car.imported) { const n = vehicle.n = (vehicle.n || 0) + 1, [sx, sy, sz] = [[1, 1, 1], [1.04, 0.84, 1.02], [1.06, 1.24, 0.96], [1.08, 1.45, 1.1]][n === 1 ? 1 : n % 4]; v.car.g.scale.set(sx, sy, sz); }
    g.position.copy(v.pos); g.rotation.y = v.face; S.add(g); cars.push(v); return v;
  }
  function fleet() {
    const C = [0xd9352c, 0xf2b134, 0x2d7dd2, 0x1f2430, 0x2fae66, 0xeeeeee];
    vehicle('car', 7, 12, 0xd9352c); vehicle('heli', -16, 16, 0xe8742c); vehicle('plane', 330, -60, 0xf2f2f2); vehicle('plane', 318, 200, 0x3f78c4, Math.PI);
    vehicle('heli', -300, 170, 0x55662f); vehicle('tank', -340, 80, 0x66703c, 1.57); vehicle('tank', -340, 130, 0x66703c, 1.57); vehicle('ambulance', HOSP.x + 8, HOSP.z + 12, 0xffffff);
    vehicle('police', 62, 196, 0xf4f4f4);
    const slots = [];
    for (let i = 0; i < (G.qname === 'low' ? 18 : 34); i++) {
      const v = vehicle(i % 7 === 0 ? 'police' : 'car', 0, 0, i % 7 === 0 ? 0xf4f4f4 : C[i % C.length]);
      const x0 = -160 + 40 * ((Math.random() * 6) | 0), z0 = -160 + 40 * ((Math.random() * 6) | 0), w = 80, d = 80;
      v.ai = i % 3 === 1 ? { cx: 0, cz: 30, hw: 58, hd: 48, t: rand(0, 4), sp: rand(8, 12) } : { cx: CITY.x + x0 + w / 2, cz: CITY.z + z0 + d / 2, hw: w / 2 - 2, hd: d / 2 - 2, t: rand(0, 4), sp: rand(9, 14) };
      for (let k = 0; k < 20; k++) { const [px, pz] = loopPoint(v.ai.t, v.ai.cx, v.ai.cz, v.ai.hw, v.ai.hd); if (!slots.some(s => Math.hypot(s[0] - px, s[1] - pz) < 14)) { slots.push([px, pz]); break; } v.ai.t = rand(0, 4); }
    }
  }
  /* call a taxi: pay the fare and a yellow cab pulls up close by, ready to drive */
  const TAXI = 25; let taxiCool = 0;
  function callTaxi() {
    const P = A.P.pos; let x, z, found = false;
    for (let k = 0; k < 24 && !found; k++) { const a = A.P.face + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.4, r = 9 + (k % 3) * 2; x = P.x + Math.sin(a) * r; z = P.z + Math.cos(a) * r; found = terrainH(x, z) > 1.5 && !boxes.some(b => Math.abs(x - b.x) < b.w + 3 && Math.abs(z - b.z) < b.d + 3) && !cars.some(c => near(c.pos, { x, z }, 5)); }
    if (!found) { A.msg('No room for a taxi here', 1.8); return; }
    A.P.gold -= TAXI; taxiCool = 45; const v = vehicle('car', x, z, 0xf2c230, Math.atan2(P.x - x, P.z - z)); v.taxi = true; A.msg('Your taxi has arrived (-' + TAXI + ')', 2.2);
  }
  /* transport variety: a bus route, a delivery truck and motorcycles in traffic, plus parked bikes and bicycles near the start */
  function variety() {
    const lo = G.qname === 'low', clear = (x, z, r) => !boxes.some(b => Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r) && terrainH(x, z) > 1;
    const loops = [{ cx: 0, cz: 30, hw: 58, hd: 48 }, ...[[-80, -80], [0, -40], [40, 40], [-40, 80]].map(([x0, z0]) => ({ cx: CITY.x + x0 + 40, cz: CITY.z + z0 + 40, hw: 38, hd: 38 }))];
    const traffic = [['bus', 0x2d7dd2, 8], ['truck', 0xf2b134, 9], ['moto', 0x1f2430, 14], ['bike', 0x2fae66, 4], ['bus', 0xd9352c, 8], ['moto', 0xd9352c, 13]].slice(0, lo ? 4 : 6);
    traffic.forEach(([kind, col, sp], i) => { const v = vehicle('car', 0, 0, col, 0, kind), l = loops[i % loops.length]; v.ai = { cx: l.cx, cz: l.cz, hw: l.hw, hd: l.hd, t: rand(0, 4), sp: sp + rand(-1, 1) }; });
    const parked = [['moto', 0x1f2430, 12, 17], ['moto', 0xd9352c, -9, 21], ['bike', 0x2fae66, 17, 25], ['bike', 0xf2b134, -13, 27], ['truck', 0xe9eaee, 42, 14], ['bus', 0x2d7dd2, 40, 34]];
    for (const [kind, col, px, pz] of parked) {
      let x = px, z = pz; for (let k = 0; k < 40 && !clear(x, z, G.roadVeh.radius[kind]); k++) { const a = k * 2.4, r = 3 + k * 1.5; x = px + Math.cos(a) * r; z = pz + Math.sin(a) * r; }
      vehicle('car', x, z, col, rand(0, TAU), kind);
    }
  }
  function highwayTraffic() { for (let i = 0; i < (G.qname === 'low' ? 8 : 18); i++) { const dir = i % 2 ? 1 : -1, v = vehicle('car', 0, 0, 0xeeeeee); v.ai = { ring: true, dir, r: G.RING.r - dir * (i % 4 < 2 ? 2.6 : 7), t: rand(0, TAU), sp: rand(20, 28) }; } }
  function explode(p, r, dmg, mine) {
    glow(ball, 0xffe08a, p, r * 0.25, 0.35, 2.5, true); glow(ball, 0xff5a10, p, r * 0.35, 0.6, 2.2, true); glow(ball, 0x222222, p.clone().setY(p.y + 2), r * 0.3, 1.8, 2); A.burst(p, 70, 1, 0.55, 0.1, 18); A.burst(p, 20, 0.6, 0.6, 0.6, 7); A.beep(70, 0.4); A.buzz(50); A.shake(0.5);
    if (mine) {
      for (const u of [...units]) if (near(u.pos, p, r) && Math.abs(u.pos.y - p.y) < r) hurtUnit(u, dmg);
      for (const e of [...A.ents]) if (near(e.pos, p, r)) A.hurtEnemy(e, dmg, 0, 0);
      for (const v of [...cars]) if (v !== veh && v.pos.distanceTo(p) < r + 2) wreck(v, dmg);
      for (const j of jets) if (j.g.position.distanceTo(p) < r + 5) j.hp -= dmg;
      if (gunship && gunship.g.position.distanceTo(p) < r + 4) gunship.hp -= dmg;
    } else if (A.P.pos.distanceTo(p) < r) damage(dmg);
  }
  function wreck(v, dmg) { v.hp -= dmg; if (v.ai && dmg > 10) v.ai.crash = 8;   /* the driver pulls up after a hard hit */ if (v.hp > 0) return; S.remove(v.g); cars.splice(cars.indexOf(v), 1); crime(2); explode(v.pos.clone().setY(v.pos.y + 1), 6, 60, true); }
  function damage(d) {
    if (A.P.dead || G.god) return;
    if (!veh) return A.hurtPlayer(d, 0, 0);
    veh.hp -= veh.type === 'tank' ? d * 0.3 : d;
    if (veh.hp <= 0) { const v = veh; leave(true); S.remove(v.g); cars.splice(cars.indexOf(v), 1); explode(v.pos.clone(), 7, 70, true); A.hurtPlayer(40, 0, 0); }
  }
  function leave(force) {
    if (!veh) return; const air = veh.pos.y - ground(veh.pos.x, veh.pos.z);
    if (!force && air > 4) return A.msg('Land first', 1.2);
    const P = A.P; P.pos.set(veh.pos.x + Math.cos(veh.face) * 3, 0, veh.pos.z - Math.sin(veh.face) * 3); G.world.collide(P.pos, 0.6); P.pos.y = Math.max(G.groundAt(P.pos.x, P.pos.z, veh.pos.y), 0); P.vx = P.vz = P.vy = 0;
    veh.sp = veh.vx = veh.vz = veh.thr = 0; veh.pos.y = Math.max(G.groundAt(veh.pos.x, veh.pos.z, veh.pos.y), 0); veh.g.position.copy(veh.pos); veh.g.rotation.set(0, veh.face, 0); veh = null; controls(null); A.IN.a = A.IN.b = A.IN.c = false; A.hero().visible = true;
  }
  function nearVehicle() { let best = null, bd = 1e9; for (const v of cars) { const reach = 5.5 + (v.car && v.car.halfLen > 3 ? v.car.halfLen - 2.3 : 0), d = Math.hypot(v.pos.x - A.P.pos.x, v.pos.z - A.P.pos.z); if (d < reach && d < bd && Math.abs(v.pos.y - A.P.pos.y) < 4) { best = v; bd = d; } } return best; }   // the closest one, longer vehicles reach further
  let boarding = false;
  function use() {
    if (!A || A.P.dead) return; if (veh) return leave();
    const v = nearVehicle(); if (!v) return;
    if (boarding) return; boarding = true; v.doorsOpen = true;
    if (v.ai) {
      crime(v.type === 'police' ? 2 : 1); v.ai = null; v.rage = null;
      const u = person('ped', v.pos.x + Math.cos(v.face) * 2.8, v.pos.z - Math.sin(v.face) * 2.8); u.down = 1.6; u.flee = 8; u.block = [v.pos.x, v.pos.z]; A.msg('Get out of the car!', 1.2);
    } else if (v.type === 'tank') crime(3);
    setTimeout(() => { boarding = false; v.doorsOpen = false; if (A.P.dead || !cars.includes(v) || !near(v.pos, A.P.pos, 7 + (v.car && v.car.halfLen > 3 ? v.car.halfLen - 2.3 : 0))) return; veh = v; A.hero().visible = false; A.cam.yaw = v.face + Math.PI; controls(v.type); }, v.car ? 650 : 0);
  }
  function drive(dt) {
    if (!veh) return false;
    const v = veh, IN = A.IN, P = A.P, K = A.key, t = v.type, air = t === 'heli' || t === 'plane';
    if (v.eject) { const k = v.eject, fx0 = Math.sin(v.face), fz0 = Math.cos(v.face); v.eject = 0; leave(true); P.vx = fx0 * k * 0.5; P.vz = fz0 * k * 0.5; P.vy = 4; A.hurtPlayer(Math.round(k * 1.1), 0, 0); A.msg('Thrown from the ' + (v.cls === 'bike' ? 'bicycle' : 'motorcycle') + '!', 2); return true; }   // riders have no cage
    const gas = v.flipT > 0 ? 0 : clamp(IN.my + Number(IN.a || 0) - (air ? 0 : Number(IN.b || 0)), -1, 1), turn = clamp(IN.mx, -1, 1);
    const up = K('Space') || IN.a, down = K('ShiftLeft') || IN.b;
    IN.jump = IN.dodge = false;
    v.steer = damp(v.steer, turn, turn ? 4.5 : 10, dt);
    const deck = (x, z) => Math.max(G.groundAt(x, z, v.pos.y), 0);   // flyover and bridge decks, by height
    let gy = deck(v.pos.x, v.pos.z) + 0.2, fx = Math.sin(v.face), fz = Math.cos(v.face);
    let fwd = v.vx * fx + v.vz * fz, lat = v.vx * fz - v.vz * fx, roll = 0, yaw = 0, f0 = fwd;
    if (air) for (const b of boxes) if (v.pos.y >= b.top - 1 && Math.abs(v.pos.x - b.x) < b.w + 2 && Math.abs(v.pos.z - b.z) < b.d + 2) gy = Math.max(gy, b.top + 0.2);
    const high = v.pos.y - gy, y0 = v.pos.y;
    if (t === 'heli') {
      // thrust follows the nose, momentum carries on
      fwd = G.phys.tilt(v, fwd, IN.my, v.steer, high, dt); lat = damp(lat, 0, 1.2, dt); v.face -= v.steer * 1.7 * dt;
      v.rotor = high > 1 ? 1 : Math.min(1, (v.rotor || 0) + dt / 3);   // no lift until the blades are up to speed
      v.thr = damp(v.thr, ((K('Space') || IN.a) && v.rotor >= 1 ? 14 : 0) - (K('ShiftLeft') || IN.b ? 12 : 0), 3, dt); v.pos.y = clamp(v.pos.y + v.thr * dt, gy, 340);
      if (high < 0.5 && v.thr <= 0) { fwd *= 0.9; lat *= 0.9; }
      roll = v.bank;
    } else if (t === 'plane') {
      // throttle stays where you leave it; below stall speed the plane sinks
      v.thr = clamp(v.thr + (((K('KeyW') || IN.a) ? 1 : 0) - ((K('KeyS') || IN.b) ? 1 : 0)) * dt * 0.6, 0, 1);
      const stick = document.body.classList.contains('touch') ? -IN.ly : (K('Space') ? 1 : 0) - (K('ShiftLeft') ? 1 : 0);
      const [speed, climb, stall] = G.phys.fly(v, fwd, stick, high, dt); fwd = speed; lat = 0;
      if (stall && !v.stalled) A.msg('Stall! Add throttle', 1.5); v.stalled = stall;
      v.face -= v.steer * dt * (high > 1 ? 1 : clamp(fwd / 20, 0, 0.6));
      v.pos.y = clamp(v.pos.y + climb * dt, gy, 360);
      roll = high > 1 ? v.steer * 0.7 : 0;
    } else {
      const fwd0 = fwd, lat0 = lat, tank = t === 'tank', hand = !tank && (K('Space') || IN.c), slope = (deck(v.pos.x + fx * 2, v.pos.z + fz * 2) - deck(v.pos.x - fx * 2, v.pos.z - fz * 2)) / 4;
      if (v.cls === undefined) v.cls = t === 'car' && v.car ? carClass(v.car.size) : null;
      const H = HANDLING[v.cls || t] || HANDLING.car, top = H.top;
      /* traction: the tyres cannot push harder than friction allows, so a steep or slippery climb stalls and rolls back */
      const sc = G.manager.weather.getSurfaceCondition(v.pos.x, v.pos.z), mu = (MU[G.manager.terrain.surfaceAt(v.pos.x, v.pos.z)] || 0.7) * sc.grip * (1 - 0.35 * (sc.mud || 0)), cosT = 1 / Math.sqrt(1 + slope * slope), sinT = slope * cosT;
      if (gas > 0) fwd += (fwd < 0 ? 30 : Math.min(H.acc * (1 - fwd / top), mu * 9.81 * cosT)) * gas * dt;
      else if (gas < 0) fwd += (fwd > 0 ? H.brake : fwd > -10 ? 9 : 0) * gas * dt;
      else fwd = damp(fwd, 0, 0.5, dt);
      fwd -= sinT * 9.81 * dt;
      if (hand) fwd = damp(fwd, 0, 0.7, dt);
      if (tank) { lat = damp(lat, 0, 20, dt); yaw = v.steer * 1.1; }
      else {
        /* tyres: steering lock shrinks with speed, cornering is limited by grip, and grip fades once the car slides */
        const wet = G.manager.weather.grip(v.pos.x, v.pos.z), sp = Math.abs(fwd), slip = Math.abs(lat), sat = clamp((slip - 4) / 9, 0, 1);
        lat = damp(lat, 0, (hand ? 1.8 : H.grip) * (1 - 0.65 * sat) * wet, dt);
        const want = fwd * Math.tan(v.steer * H.lock / (1 + sp * sp / 500)) / 2.8 * (hand ? 1.5 : 1);
        const cap = H.cap * wet * (1 - 0.35 * sat) * (hand ? 1.8 : 1) / Math.max(sp, 5);
        yaw = clamp(want, -cap, cap);
        fwd -= Math.sign(fwd) * Math.min(slip, 12) * 0.25 * dt;
        if (sat > 0.25 && sp > 8 && !hand) A.burst(new V3(v.pos.x - fx * 2, gy + 0.2, v.pos.z - fz * 2), 2, 0.6, 0.6, 0.6, 2.5);
      }
      const w = G.phys.wheels(v, deck), off = v.pos.y > w.y + 0.35;
      if (off) { fwd = fwd0; lat = lat0; yaw = 0; }   // wheels off the ground: no throttle, braking or steering
      const bed = terrainH(v.pos.x, v.pos.z), wet = bed < -1.2 && v.pos.y < 0.7;   // deep water under the car
      if (wet) {
        if (!v.sunk) { A.msg('Sinking! Get out!', 2.5); A.burst(new V3(v.pos.x, 0.3, v.pos.z), 24, 0.6, 0.75, 0.9, 5); v.sunk = 0; }
        v.sunk += dt; const drag = Math.exp(-2.5 * dt); fwd = fwd0 * drag; lat = lat0 * drag; yaw = 0;   // the engine is dead
      } else v.sunk = 0;
      v.face -= yaw * dt;
      if (hand && Math.abs(fwd) > 10) A.burst(new V3(v.pos.x - fx * 2, gy + 0.2, v.pos.z - fz * 2), 2, 0.5, 0.5, 0.5, 2);
      if (wet) { v.pos.y = G.phys.float(v.sunk, bed); v.vy = 0; } else G.phys.settle(v, w.y, dt, damage);
      /* in the air the body keeps the spin it had at take-off; on landing a bad angle hurts, and a very bad one rolls the car onto its roof */
      const prevOff = v.off; v.off = off;
      if (off) {
        v.vyAir = v.vy; v.airT = (v.airT || 0) + dt; v.ap = v.ap || 0; v.ar = v.ar || 0;
        v.pitch += v.ap * dt; v.roadRoll = (v.roadRoll || 0) + v.ar * dt; const dr = Math.exp(-0.3 * dt); v.ap *= dr; v.ar *= dr; roll = v.roadRoll;
      } else {
        if (prevOff && v.airT > 0.25) {
          const ep = wrapA(v.pitch - w.pitch), er = wrapA((v.roadRoll || 0) - w.roll), hitV = -(v.vyAir || 0), tilt = Math.max(Math.abs(ep) / 1.1, Math.abs(er) / 0.95);
          v.pitch = wrapA(v.pitch); v.roadRoll = wrapA(v.roadRoll || 0);
          if (tilt > 1 && hitV > 3) { v.flipT = 4; v.roadRoll = Math.PI; damage(25 + hitV * 3); fwd *= 0.4; lat *= 0.4; A.msg('Rolled over!', 2); }
          else if (tilt > 0.4 && hitV > 3) { damage(hitV * tilt * 3); A.shake && A.shake(0.3); }
        }
        v.airT = 0;
        const p0 = v.pitch, r0 = v.roadRoll || 0, k = Math.min(1, dt * 12);
        if (v.flipT > 0) {
          v.flipT -= dt; v.roadRoll = roll = Math.PI; fwd = damp(fwd, 0, 1.2, dt); lat = damp(lat, 0, 1.2, dt); yaw = 0; v.pitch += (w.pitch - v.pitch) * k;
          if (v.flipT <= 0) { A.msg('Car back on its wheels', 1.5); }
        } else { v.pitch += (w.pitch - v.pitch) * k; roll = v.roadRoll = wrapA(r0) + (w.roll - wrapA(r0)) * k; }
        v.ap = Math.max(-0.7, Math.min(0.7, (v.ap || 0) + ((v.pitch - p0) / Math.max(dt, 0.001) - (v.ap || 0)) * Math.min(1, dt * 8)));
        v.ar = Math.max(-0.9, Math.min(0.9, (v.ar || 0) + ((roll - r0) / Math.max(dt, 0.001) - (v.ar || 0)) * Math.min(1, dt * 8) + (v.flipT > 0 ? 0 : clamp(lat, -12, 12) * 0.004)));
      }
    }
    // keep momentum in world space (the old heading), so a turning car can slide
    if (air) {
      const bed = terrainH(v.pos.x, v.pos.z), down = (y0 - v.pos.y) / Math.max(dt, 0.001), landed = y0 > gy + 0.02 && v.pos.y <= gy + 0.001;
      if (v.sunk || (bed < -1.2 && v.pos.y < 0.7)) {   // ditched: the aircraft is lost and sinks
        if (!v.sunk) { A.msg('Ditched! Get out!', 2.5); A.burst(new V3(v.pos.x, 0.3, v.pos.z), 30, 0.6, 0.75, 0.9, 7); v.sunk = 0; }
        v.sunk += dt; const drag = Math.exp(-2 * dt); fwd *= drag; lat *= drag; v.thr = 0; v.pos.y = G.phys.float(v.sunk, bed);
      }
      const speed = Math.max(down, v.down || 0); v.down = landed ? 0 : down;   // the last frame is cut short by the ground
      if (landed && speed > 7) { damage((speed - 7) * 12); A.shake(0.4); A.beep(90, 0.15); if (veh !== v) return true; }
    }
    v.vx = fx * fwd + fz * lat; v.vz = fz * fwd - fx * lat; v.sp = fwd;
    v.pos.x += v.vx * dt; v.pos.z += v.vz * dt;
    const before = v.pos.clone(); G.world.collide(v.pos, t === 'plane' ? 2 : 1.6);
    const hit = (o, r) => { const dx = v.pos.x - o.x, dz = v.pos.z - o.z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { v.pos.x += dx / d * (r - d); v.pos.z += dz / d * (r - d); return true; } return false; };
    let other = null; for (const o of cars) if (o !== v && Math.abs(o.pos.y - v.pos.y) < 2.5 && hit(o.pos, (v.rad || 1.6) + (o.rad || 1.6))) other = o;
    const impact = Math.hypot(v.vx, v.vz);
    if (veh === v && G.roadVeh.twoWheel(v.cls) && (other || !near(before, v.pos, 0.05)) && impact > 9) v.eject = impact;
    if (other && impact > 8) for (const u of units) if (u.kind === 'ped' && !u.dead && near(u.pos, v.pos, 25)) u.flee = 3;   // bystanders run from a hard crash
    if (other || !near(before, v.pos, 0.05)) {
      const px = v.pos.x - before.x, pz = v.pos.z - before.z, pl = Math.hypot(px, pz) || 1, nx = px / pl, nz = pz / pl;
      const oa = other && other.ai && !other.rage ? other.ai.v || 0 : 0, ovx = other ? Math.sin(other.face) * oa + (other.kx || 0) : 0, ovz = other ? Math.cos(other.face) * oa + (other.kz || 0) : 0;
      const vn = (v.vx - ovx) * nx + (v.vz - ovz) * nz, closing = Math.max(0, -vn);
      const square = Math.abs(fx * nx + fz * nz) > 0.6;   // nose or tail first, as opposed to a glancing scrape
      if (closing > 11) { damage((closing - 11) * 1.5); A.shake(Math.min(0.6, 0.1 + closing * 0.012)); A.burst(v.pos.clone().setY(v.pos.y + 1), 14, 1, 0.8, 0.4, 7); A.beep(90, 0.15); if (other) wreck(other, closing * 3); }
      if (veh !== v) return true;
      if (other && closing > 4) roadRage(other, closing);
      if (other && closing > 12) crime(1);
      if (closing > 8) { const dir = fwd >= 0 ? 1 : -1; G.dent(v.car, dir); if (other) G.dent(other.car, -dir); }
      if (vn < 0) {
        /* momentum exchange: heavier vehicles shove lighter ones; walls only bounce a little and let you scrape along */
        const mv = MASS[v.cls || v.type] || 1, mo = other ? MASS[other.cls || other.type] || 1 : 0, j = -(1 + 0.05) * vn / (1 / mv + (other ? 1 / mo : 0));
        v.vx += j / mv * nx; v.vz += j / mv * nz;
        if (other) { other.kx = (other.kx || 0) - j / mo * nx; other.kz = (other.kz || 0) - j / mo * nz; }
        const tx = -nz, tz = nx, vt = v.vx * tx + v.vz * tz; v.vx -= vt * 0.05 * tx; v.vz -= vt * 0.05 * tz;
        /* contact torque: the car swings round to run parallel to what it hit instead of crabbing sideways */
        if (!other && square) v.vx = v.vz = 0;   // a wall stops the car dead; it is not turned aside
        else if (!other && !tank0(v) && Math.hypot(v.vx, v.vz) > 3) { const dir = fwd >= 0 ? 1 : -1; v.face += angDiff(v.face, Math.atan2(dir * v.vx, dir * v.vz)) * Math.min(1, dt * 7); }
        v.pv = (v.pv || 0) + clamp(-(nx * fx + nz * fz) * closing * 0.03, -0.5, 0.5); v.rv = (v.rv || 0) + clamp((nx * fz - nz * fx) * closing * 0.03, -0.5, 0.5);
      }
    }
    if (!air && G.knock) G.knock.hit(v.pos.x, v.pos.z, v.vx, v.vz, 1.7);
    const nowY = air ? gy : deck(v.pos.x, v.pos.z) + 0.2;
    if (t === 'plane' && high > 3 && v.pos.y <= nowY && v.pitch > 0.25) { damage(999); return true; }
    const R = Math.hypot(v.pos.x, v.pos.z); if (R > WORLD_R * 0.97) { v.pos.x *= WORLD_R * 0.97 / R; v.pos.z *= WORLD_R * 0.97 / R; }
    if (impact > 6 && v.pos.y - nowY < 2) { for (const u of units) if (!u.dead && inCar(v, u.pos, 0.9)) { hurtUnit(u, impact * 6); launch(u, v.vx, v.vz, impact); if (!u.rag) { u.pos.x += v.vx * 0.12; u.pos.z += v.vz * 0.12; } } for (const e of [...A.ents]) if (near(e.pos, v.pos, 2.4)) A.hurtEnemy(e, impact * 5, 0, 0); }
    for (const w of v.wheels) { w.roll.rotation.x += fwd / (w.r || 0.46) * dt; if (w.front) w.w.rotation.y = -v.steer * 0.5; }
    if (v.turret) v.turret.rotation.y = angDiff(v.face, A.cam.yaw + Math.PI);
    v.g.position.copy(v.pos); if (v.car) suspend(v, (fwd - f0) / Math.max(dt, 0.001), yaw * fwd, dt);
    if (G.roadVeh.twoWheel(v.cls)) v.lean = damp(v.lean || 0, v.flipT > 0 ? 0 : clamp(-Math.atan(fwd * yaw / 9.81) * 0.9, -0.7, 0.7), 7, dt);   // two-wheelers bank into the turn
    v.g.rotation.set(v.pitch + (v.dp || 0), v.face, roll + (v.dr || 0) + (v.lean || 0), 'YXZ');
    P.pos.copy(v.pos); P.face = v.face; P.vx = P.vz = P.vy = 0; P.swim = false;
    if (t !== 'tank') A.cam.yaw += angDiff(A.cam.yaw, v.face + Math.PI + (fwd < -3 && !air ? Math.PI : 0)) * Math.min(1, dt * 2.5);
    gauges(v, Math.abs(fwd), v.pos.y - nowY);
    if (v.car) v.car.tail.emissiveIntensity = (gas < 0 || IN.c) ? 3 : v.lightsOn ? 0.8 : 0.15;
    if (v.hp < 100 && Math.random() < 0.3) A.burst(new V3(v.pos.x + fx * 1.8, v.pos.y + 1.4, v.pos.z + fz * 1.8), 2, 0.25, 0.25, 0.25, 2);
    if (IN.atk) { IN.atk = false; shoot(); }
    return true;
  }

  /* ---------- guns ---------- */
  function tracer(a, b, color) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color })); S.add(l); shots.push({ m: l, t: 0.06 });
  }
  function targets() {
    const list = units.filter(u => !u.dead).map(u => ({ p: u.pos, h: 1.2, hit: d => hurtUnit(u, d), pri: u.kind === 'ped' ? 1.8 : 0.8 }));
    for (const e of A.ents) if (!e.dying) list.push({ p: e.pos, h: 1.2, hit: d => A.hurtEnemy(e, d, 0, 0), pri: 0.8 });
    for (const v of cars) if (v !== veh) list.push({ p: v.pos, h: 1, hit: d => wreck(v, d), pri: 1.5 });
    for (const j of jets) list.push({ p: j.g.position, h: 0, hit: d => j.hp -= d, pri: 0.5 });
    if (gunship) list.push({ p: gunship.g.position, h: 1, hit: d => gunship && (gunship.hp -= d), pri: 0.5 });
    return list;
  }
  function aim(range) {
    const fx = -Math.sin(A.cam.yaw), fz = -Math.cos(A.cam.yaw), o = A.P.pos; let best = null, bs = 1e9;
    for (const t of targets()) { const dx = t.p.x - o.x, dz = t.p.z - o.z, d = Math.hypot(dx, dz); if (d > range || d < 0.5) continue; const c = (dx * fx + dz * fz) / d; if (c < 0.94) continue; const s = (d + (1 - c) * 600) * t.pri; if (s < bs) { bs = s; best = t; } }
    return { best, fx, fz };
  }
  function shoot() {
    if (cd > 0 || A.P.dead || reloadT > 0) return;
    const heavy = veh && veh.type !== 'car' && veh.type !== 'police' && veh.type !== 'ambulance';
    const i = heavy ? (veh.type === 'tank' ? 3 : 2) : weapon || 1, W = GUNS[i];
    if (!heavy) { if (ammo[i] <= 0) { if (reserve[i] > 0) reload(); else { A.msg('Out of ammo', 1); cd = 0.4; } return; } ammo[i]--; if (wbtn) wbtn.textContent = gunLabel(); if (ammo[i] <= 0) setTimeout(reload, 150); }
    cd = W.rate;
    let { best, fx, fz } = aim(i === 3 ? 140 : W.rng * (heavy ? 1.8 : 1)); const from = A.P.pos.clone(); from.y += veh ? 1.8 : 1.4;
    { const mz = !veh && G.heroRig && G.heroRig.muzzle && G.heroRig.muzzle(); if (mz) from.copy(mz); }
    let to = best ? best.p.clone().setY(best.p.y + best.h) : new V3(from.x + fx * 60, from.y - (heavy ? 12 : 0), from.z + fz * 60);
    if (!veh) A.P.face = Math.atan2(fx, fz);
    if (i !== 3) { const t = rayWorld(from, to); if (t < 0.999) { const hit = from.clone().lerp(to, Math.max(0, t - 0.01)); if (best && Math.hypot(best.p.x - from.x, best.p.z - from.z) > Math.hypot(hit.x - from.x, hit.z - from.z) + 0.3) best = null; to = hit; } }
    if (W.kick && !veh) { A.shake(0.04 + W.kick * 3); if (A.cam && A.cam.pitch !== undefined) A.cam.pitch = Math.min(1.2, A.cam.pitch + W.kick); }
    panic(A.P.pos);
    if (i === 3) { const m = new THREE.Mesh(geo, M(0xff8822, { emissive: 0xff5500 })); m.scale.set(0.35, 0.35, 0.9); m.position.copy(from); S.add(m); m.lookAt(to); shots.push({ m, t: 3, v: to.sub(from).normalize().multiplyScalar(85) }); A.beep(100, 0.25); return; }
    tracer(from, to, 0xfff2a0); glow(ball, 0xffc040, from.clone().addScaledVector(to.clone().sub(from).normalize(), 0.8), 0.22, 0.07, 1, true); A.burst(from, 2, 1, 0.8, 0.3, 2); A.beep(i === 1 ? 160 : 210, 0.04); if (best) best.hit(W.dmg);
  }
  function cycle() { weapon = (weapon + 1) % GUNS.length; reloadT = 0; if (wbtn) wbtn.textContent = gunLabel(); A.msg(GUNS[weapon].n, 1); }

  /* ---------- threats ---------- */
  function raid() {
    A.msg('🚨 AIR RAID! Enemy jets incoming', 3.5); A.beep(440, 0.8);
    const P = A.P.pos, a = rand(0, TAU);
    for (let k = -1; k <= 1; k++) {
      const v = vehicle('plane', 0, 0, 0x2b2b33); cars.pop();
      v.g.position.set(P.x - Math.sin(a) * 320 + Math.cos(a) * k * 25, P.y + 55, P.z - Math.cos(a) * 320 - Math.sin(a) * k * 25); v.g.rotation.y = a;
      jets.push({ g: v.g, a, hp: 120, t: 7.5, bomb: rand(0, 0.5) });
    }
  }
  function threats(dt) {
    raidT -= dt; if (false) { raidT = rand(150, 260); raid(); }
    for (let i = jets.length - 1; i >= 0; i--) {
      const j = jets[i], p = j.g.position; j.t -= dt; p.x += Math.sin(j.a) * 70 * dt; p.z += Math.cos(j.a) * 70 * dt; j.bomb -= dt;
      if (j.bomb <= 0 && near(p, A.P.pos, 110)) { j.bomb = 0.7; const m = new THREE.Mesh(geo, M(0x111111)); m.scale.set(0.6, 0.6, 1.3); m.position.copy(p); S.add(m); shots.push({ m, t: 6, v: new V3(Math.sin(j.a) * 18, -8, Math.cos(j.a) * 18), bomb: true }); }
      if (j.hp <= 0) { explode(p.clone(), 10, 40, false); A.P.gold += 100; A.msg('Jet shot down! +100', 2); }
      if (j.hp <= 0 || j.t <= -2) { S.remove(j.g); jets.splice(i, 1); }
    }
    const P = A.P.pos;
    if (wanted >= 4 && !gunship) { const v = vehicle('heli', P.x + 90, P.z, 0x39451f); cars.pop(); v.g.position.y = P.y + 30; gunship = { g: v.g, spin: v.spin[0], hp: 250, cd: 2 }; }
    if (gunship) {
      const p = gunship.g.position, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1; gunship.spin.rotation.y += dt * 25;
      if (d > 30) { p.x += dx / d * 22 * dt; p.z += dz / d * 22 * dt; } p.y = damp(p.y, P.y + 22, 1, dt); gunship.g.rotation.y = Math.atan2(dx, dz);
      gunship.cd -= dt; if (gunship.cd <= 0 && d < 60 && wanted) { gunship.cd = wanted >= 5 ? 0.3 : 0.5; tracer(p.clone(), P.clone().setY(P.y + 1), 0xff5533); if (Math.random() < 0.45) damage(6); }
      if (gunship.hp <= 0 || wanted < 4) { if (gunship.hp <= 0) explode(p.clone(), 8, 30, false); S.remove(gunship.g); gunship = null; }
    }
    copT -= dt;
    if (wanted && copT <= 0) {
      copT = LEVEL[wanted][1]; const n = units.filter(u => u.kind !== 'ped' && !u.dead && !u.post).length;
      if (n < LEVEL[wanted][0]) for (let k = 0; k < 8; k++) { const a = rand(0, TAU), x = P.x + Math.cos(a) * 45, z = P.z + Math.sin(a) * 45; if (terrainH(x, z) > 0.5 && clearSpot(x, z, 1, 30)) { person(wanted >= 4 ? 'soldier' : 'cop', x, z); break; } }
    }
    if (near(P, { x: -340, z: 120 }, 75) && wanted < 3 && !(G.military && G.military.cleared())) { A.msg('Restricted military area!', 2); crime(3); }
    if (wanted) { if (units.some(u => u.kind !== 'ped' && !u.dead && spots(u.pos, 55))) heat = Math.max(heat, 12); heat -= dt; if (heat <= 0) { wanted--; heat = 10; if (!wanted) A.msg('You lost them', 2); } }
  }

  /* ---------- frame ---------- */
  /* drive round a roundabout island instead of through it */
  function around(x, z) { for (const [rx, rz] of G.RB) { const R = Math.abs(rx) === 58 ? 8 : 14, dx = x - rx, dz = z - rz, q = Math.hypot(dx, dz); if (q < R) { const ux = q > 0.1 ? dx / q : 1, uz = q > 0.1 ? dz / q : 0; return [rx + ux * R, rz + uz * R]; } } return [x, z]; }
  /* is point p in the lane just ahead of car v */
  function inPath(v, p, reach) { const hx = Math.sin(v.face), hz = Math.cos(v.face), dx = p.x - v.pos.x, dz = p.z - v.pos.z, f = dx * hx + dz * hz; return f > 0 && f < reach && Math.abs(dx * hz - dz * hx) < 2.2; }
  /* chase what is seen, otherwise search the last known spot; several cars close in from different sides */
  function policeChase(v, dt) {
    v.ai = null; v.chasing = true;
    const P = A.P.pos, seen = spots(v.pos, 80); if (seen) lastSeen.copy(P);
    if (seen && !veh && wanted < 3 && near(P, v.pos, 13)) {
      if (!v.dropped) { v.dropped = true; person('cop', v.pos.x + Math.cos(v.face) * 2.4, v.pos.z - Math.sin(v.face) * 2.4); v.doorsOpen = true; setTimeout(() => v.doorsOpen = false, 1500); }
      v.cs = 0; v.g.position.copy(v.pos); return;
    }
    const T = seen ? P : lastSeen, side = cars.indexOf(v) * 2.4, far = Math.hypot(T.x - v.pos.x, T.z - v.pos.z) > 16, r = veh && far ? 9 : 0;
    G.phys.chase(v, T.x + Math.sin(side) * r, T.z + Math.cos(side) * r, seen ? 24 : 12, veh ? 2.5 : 7, dt);
    G.world.collide(v.pos, v.rad || 1.6); v.pos.y = ground(v.pos.x, v.pos.z) + 0.2; v.g.position.copy(v.pos); v.g.rotation.set(0, v.face, 0);
    for (const w of v.wheels) w.roll.rotation.x += v.cs * dt / (w.r || 0.46);
    v.ramT = Math.max(0, (v.ramT || 0) - dt);
    if (veh && v !== veh && !v.ramT && Math.abs(v.cs) > 6 && near(P, v.pos, 3.6)) { v.ramT = 1.5; damage(10); A.shake(0.3); A.beep(90, 0.15); }
  }
  /* road rage: ram the player, then drive off */
  function rageDrive(v, dt) {
    const r = v.rage; if (r.mode === 'wait') return; r.t -= dt;
    const P = A.P.pos, want = Math.atan2(P.x - v.pos.x, P.z - v.pos.z) + (r.mode === 'flee' ? Math.PI : 0), sp = r.mode === 'ram' ? 15 : 24;
    v.face += clamp(angDiff(v.face, want), -2 * dt, 2 * dt); v.pos.x += Math.sin(v.face) * sp * dt; v.pos.z += Math.cos(v.face) * sp * dt; G.world.collide(v.pos, 1.6); v.pos.y = ground(v.pos.x, v.pos.z) + 0.2; v.g.position.copy(v.pos); v.g.rotation.y = v.face; for (const w of v.wheels) w.roll.rotation.x += sp / 0.46 * dt;
    if (r.mode === 'ram' && near(P, v.pos, 3.4)) { damage(18); A.shake(0.4); G.dent(v.car, 1); A.beep(90, 0.2); r.t = 0; }
    if (r.t <= 0) { if (r.mode === 'ram') { r.mode = 'flee'; r.t = 9; } else v.rage = null; }
  }
  function roadRage(v, impact) {
    if (!v.ai || (v.rage && v.rage.mode !== 'wait')) return;
    const r = v.rage || (v.rage = { mode: 'wait', hits: 0 }); r.hits++;
    if (r.hits > 1 || impact > 14) { if (r.driver) { S.remove(r.driver.g); units.splice(units.indexOf(r.driver), 1); r.driver = null; } r.mode = 'ram'; r.t = 6; A.msg('Road rage!', 1.5); return; }
    const u = r.driver = person('thug', v.pos.x + Math.cos(v.face) * 2.6, v.pos.z - Math.sin(v.face) * 2.6); u.post = true; u.angry = 9; u.car = v; v.doorsOpen = true; setTimeout(() => v.doorsOpen = false, 1200); A.msg('The driver wants a fight', 2);
  }
  function angry(u, dt) {
    const P = A.P, dx = P.pos.x - u.pos.x, dz = P.pos.z - u.pos.z, d = Math.hypot(dx, dz) || 1, reach = veh ? 3.6 : 1.7;
    u.angry -= dt; u.cd -= dt; u.face = Math.atan2(dx, dz); const sp = d > reach ? 5.5 : 0; u.pos.x += dx / d * sp * dt; u.pos.z += dz / d * sp * dt;
    if (!sp && u.cd <= 0) { u.cd = 1; u.punch = 0.3; damage(4); }
    G.world.collide(u.pos, 0.4); u.pos.y = ground(u.pos.x, u.pos.z) + 0.2; step(u, dt, sp);
    if (u.angry <= 0 || d > 45) { const v = u.car; S.remove(u.g); units.splice(units.indexOf(u), 1); if (v.rage) { v.rage.driver = null; v.rage.mode = 'flee'; v.rage.t = 9; } }
  }
  function step(u, dt, sp) {
    if (u.rig && u.rig.anim) {
      if (u.punch > 0 && !u._p) { u._p = true; u.rig.once('attack', 0.35); } else if (!u.punch) u._p = false;
      u.rig.locomote(sp, { aim: (u.kind === 'cop' || u.kind === 'soldier') && wanted > 0 && near(u.pos, A.P.pos, 40) });
    }
    u.ph += dt * sp * 2.2; u.legs[0].rotation.x = Math.sin(u.ph) * (sp ? 0.8 : 0); u.legs[1].rotation.x = -u.legs[0].rotation.x; u.punch = Math.max(0, (u.punch || 0) - dt); u.g.position.copy(u.pos); u.g.rotation.set(u.punch ? 0.25 : 0, u.face, 0, 'YXZ'); }
  /* toll: charged each time a road vehicle driven by the player crosses the booth line */
  const TOLL = { x: -910, z: 165, ux: -0.96, uz: 0.278, fee: 5 };
  let tollSide = 0;
  function toll(v) {
    if (!v || v.type === 'heli' || v.type === 'plane') { tollSide = 0; return; }
    const dx = v.pos.x - TOLL.x, dz = v.pos.z - TOLL.z;
    if (Math.abs(dx) > 30 || Math.abs(dz) > 30 || Math.abs(dz * TOLL.ux - dx * TOLL.uz) > 12) { tollSide = 0; return; }
    const side = Math.sign(dx * TOLL.ux + dz * TOLL.uz);
    if (tollSide && side && side !== tollSide) {
      if (A.P.gold >= TOLL.fee) { A.P.gold -= TOLL.fee; A.msg('Toll paid: ' + TOLL.fee + ' coins', 2); } else A.msg('Not enough coins: waved through the toll', 2);
    }
    if (side) tollSide = side;
  }
  function update(dt) {
    for (const v of cars) if (v.hp0 === undefined) v.hp0 = v.hp;
    toll(veh);
    if (G.military) G.military.update(dt, S);
    if (G.works) G.works.update(S);
    if (G.knock) G.knock.update(dt);
    if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { const i = reloading, take = Math.min(GUNS[i].mag - ammo[i], reserve[i]); ammo[i] += take; reserve[i] -= take; if (wbtn) wbtn.textContent = gunLabel(); } }
    { const want = veh ? null : GUNS[weapon].model; if (G.heroRig && G.heroRig.setWeapon && equipped !== want) { equipped = want; G.heroRig.setWeapon(want); } }
    cd -= dt; const night = G.night || 0;
    uNight.value = night; for (const k in paintMats) paintMats[k].envMapIntensity = 1 - night * 0.8;
    lampMat.emissiveIntensity = 0.2 + night * 2.5;
    taxiCool = Math.max(0, taxiCool - dt);
    for (const v of cars) if (v.car && v.car.rider) v.car.rider.visible = v === veh || (!!v.ai && !v.rage);
    for (const v of cars) if (v.hp < 90 && v.type === 'car' && v.g.visible && near(v.pos, A.P.pos, 60) && Math.random() < dt * (v.hp < 40 ? 16 : 7)) A.burst(v.pos.clone().setY(v.pos.y + 1.1), 2, 0.3, 0.3, 0.3, 1.6);   // damaged engines smoke
    for (const u of [...units]) updUnit(u, dt);
    for (const v of cars) {
      /* distance-based density: ordinary traffic far from the player sleeps (no AI cost, hidden) and resumes where it stopped */
      if (v !== veh && v.type === 'car' && v.ai && !v.rage && !v.kx && !v.kz && !near(v.pos, A.P.pos, 260) && !(veh && near(v.pos, veh.pos, 260))) { v.g.visible = false; v.asleep = true; continue; }
      v.asleep = false;
      if (v === veh) v.kx = v.kz = 0;
      else if (v.kx || v.kz) {
        const k = Math.exp(-2.2 * dt);
        if (v.ai) { v.ai.sx = (v.ai.sx || 0) + v.kx * dt; v.ai.sz = (v.ai.sz || 0) + v.kz * dt; } else { v.pos.x += v.kx * dt; v.pos.z += v.kz * dt; G.world.collide(v.pos, 1.6); v.g.position.copy(v.pos); }
        v.kx *= k; v.kz *= k; if (Math.hypot(v.kx, v.kz) < 0.05) v.kx = v.kz = 0;
      }
      if (v.ai && v.ai.ring && !(G.rail && G.rail.blocks(v.pos, v.face))) {
        const a = v.ai, hold = (a.crash = Math.max(0, (a.crash || 0) - dt)) > 0 || (!veh && inPath(v, A.P.pos, 16)) || units.some(u => !u.dead && inPath(v, u.pos, 16)) || cars.some(o => o !== v && inPath(v, o.pos, 12));
        a.v = damp(a.v === undefined ? a.sp : a.v, hold ? 0 : a.sp, hold ? 6 : 1.2, dt); a.t += a.dir * a.v * dt / a.r; const x = G.RING.x + Math.cos(a.t) * a.r, z = G.RING.z + Math.sin(a.t) * a.r; let px = x, pz = z; for (const [rx, rz] of G.RB) { const q = Math.hypot(x - rx, z - rz); if (q < 14) { const ux = x - rx, uz = z - rz, o = (ux * Math.cos(a.t) + uz * Math.sin(a.t)) || 1, s = Math.sign(o) * a.dir * a.dir, side = Math.sqrt(Math.max(0, 196 - q * q)) * (s || 1); px += Math.cos(a.t) * side; pz += Math.sin(a.t) * side; } } const dk = Math.exp(-0.7 * dt); a.sx = Math.max(-10, Math.min(10, a.sx || 0)) * dk; a.sz = Math.max(-10, Math.min(10, a.sz || 0)) * dk; px += a.sx; pz += a.sz; { const mx = px - v.pos.x, mz = pz - v.pos.z, tan = Math.atan2(-Math.sin(a.t) * a.dir, Math.cos(a.t) * a.dir), mh = Math.hypot(mx, mz) > 0.02 && Math.hypot(mx, mz) < 4 ? Math.atan2(mx, mz) : tan; v.pos.set(px, ground(px, pz) + 0.4, pz); v.face = a.fs === undefined ? tan : v.face + angDiff(v.face, mh) * Math.min(1, dt * 10); a.fs = 1; } v.g.position.copy(v.pos); v.g.rotation.y = v.face; for (const w of v.wheels) w.roll.rotation.x += a.v / 0.46 * dt;
      } else if (v.ai && v.ai.ring) { v.g.position.copy(v.pos);   // waiting at a level crossing
      } else if (v.rage) rageDrive(v, dt);
      else if (v.type === 'police' && wanted && (v.ai || v.chasing) && near(v.pos, A.P.pos, 150)) policeChase(v, dt);
      else if (v.ai) {
        const a = v.ai, hx = Math.sin(v.face), hz = Math.cos(v.face), town = a.cx === 0, alongZ = Math.abs(hz) > 0.7, green = (G.uTime.value % 16 < 8) === alongZ;
        const along = alongZ ? (v.pos.z - CITY.z) * Math.sign(hz) : (v.pos.x - CITY.x) * Math.sign(hx), gap = ((-along % 40) + 40) % 40;
        const ahead = p => { const dx = p.x - v.pos.x, dz = p.z - v.pos.z, f = dx * hx + dz * hz; return f > 0 && f < 9 && Math.abs(dx * hz - dz * hx) < 2.2; };
        const walker = [A.P.pos, ...units.filter(u => !u.dead).map(u => u.pos)].some(p => (veh ? p !== A.P.pos : true) && inPath(v, p, 14));
        const obstacle = walker || cars.some(o => o !== v && (!o.ai || o.rage || o.ai.crash > 0) && ahead(o.pos)) || (G.works && G.works.pts.some(ahead));
        const queue = cars.some(o => o !== v && o.ai && !o.rage && !(o.ai.crash > 0) && ahead(o.pos));
        a.crash = Math.max(0, (a.crash || 0) - dt);
        if (town) { const k = Math.floor(a.t), f = a.t - k; if (f > 0.86 && a.stop !== k) { a.stop = k; a.wait = 1.6; } }
        a.wait = Math.max(0, (a.wait || 0) - dt);
        a.stuck = obstacle && !walker ? (a.stuck || 0) + dt : 0; if (walker) a.pass = 0; if (a.stuck > 1.2) a.pass = 3.5; a.pass = Math.max(0, (a.pass || 0) - dt);
        a.off = damp(a.off || 0, a.pass ? 3.8 : 0, 2.5, dt);
        const blocked = (!town && !green && gap > 6 && gap < 10) || a.wait > 0 || a.crash > 0 || queue || (obstacle && !a.pass);
        const loop = n => loopPoint(n, a.cx, a.cz, a.hw, a.hd), graph = !town && (a.lane || (a.lane = G.lanes.join(CITY.x, CITY.z, ...G.phys.turn(a.t, loop, 7).slice(0, 3)))), slow = graph ? G.lanes.step(graph, 0)[3] : G.phys.turn(a.t, loop, 7)[3];
        a.v = damp(a.v || 0, blocked ? 0 : (a.pass ? 5 : slow ? Math.min(a.sp, 5) : a.sp) * G.manager.weather.grip(v.pos.x, v.pos.z), blocked ? 9 : slow ? 3 : 1.5, dt); if (!graph) a.t = (a.t + a.v * dt / (2 * a.hw)) % 4; for (const w of v.wheels) w.roll.rotation.x += a.v / (w.r || 0.46) * dt;
        let [x, z, f] = graph ? G.lanes.step(graph, a.v * dt) : G.phys.turn(a.t, loop, 7); x += Math.cos(f) * a.off; z -= Math.sin(f) * a.off; [x, z] = around(x, z);
        const sm = Math.hypot(a.sx || 0, a.sz || 0); if (sm > 10) { a.sx *= 10 / sm; a.sz *= 10 / sm; } x += a.sx || 0; z += a.sz || 0; const dk = Math.exp(-0.7 * dt); a.sx = (a.sx || 0) * dk; a.sz = (a.sz || 0) * dk;
        const mx = x - v.pos.x, mz = z - v.pos.z, head = Math.hypot(mx, mz) > 0.03 && Math.hypot(mx, mz) < 4 ? Math.atan2(mx, mz) : f;
        v.pos.set(x, ground(x, z) + 0.15, z); if (sm > 0.3) G.world.collide(v.pos, v.rad || 1.6); const f0 = v.face; v.face += angDiff(v.face, head) * Math.min(1, dt * 8); v.g.position.copy(v.pos);
        if (v.car) { suspend(v, (a.v - (a.lv === undefined ? a.v : a.lv)) / Math.max(dt, 0.001), -angDiff(f0, v.face) / Math.max(dt, 0.001) * a.v, dt); a.lv = a.v; v.g.rotation.set(v.dp || 0, v.face, v.dr || 0, 'YXZ'); } else v.g.rotation.y = v.face;
      }
      v.g.visible = near(v.pos, A.P.pos, v.type === 'car' ? 180 : 320);
      for (const s of v.spin) s.rotation.y += dt * (v !== veh ? 2 : v.type === 'heli' ? 2 + 26 * (v.rotor || 0) : 28);
      if (v.lights.length) { const on = Math.sin(G.uTime.value * 12) > 0 || !wanted; v.lights[0].visible = on; v.lights[1].visible = !on || !wanted; }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], p = s.m.position; s.t -= dt; let boom = false;
      if (s.v) {
        if (s.bomb) s.v.y -= 16 * dt; p.addScaledVector(s.v, dt);
        boom = p.y <= ground(p.x, p.z) || boxes.some(b => p.y < b.top && Math.abs(p.x - b.x) < b.w && Math.abs(p.z - b.z) < b.d) || (!s.bomb && targets().some(t => p.distanceTo(t.p) < 3.5));
        if (!s.bomb) A.burst(p, 1, 1, 0.5, 0.2, 1);
      }
      if (boom) explode(p.clone(), s.bomb ? 9 : 8, s.bomb ? 28 : GUNS[3].dmg, !s.bomb);
      if (boom || s.t <= 0) { S.remove(s.m); if (s.m.isLine) { s.m.geometry.dispose(); s.m.material.dispose(); } shots.splice(i, 1); }
    }
    for (const { l, axis } of lamps) { const go = (G.uTime.value % 16 < 8) === !axis, c = go ? 0x22ff44 : 0xff2222; if (l.userData.c !== c) { l.userData.c = c; l.material = M(c, { emissive: c }); } }
    if (veh && Math.abs(veh.sp) > 6) for (const u of units) if (u.kind === 'ped' && near(u.pos, veh.pos, 12)) u.flee = 2;
    threats(dt); enforce(dt); effects(dt); eventT -= dt; if (eventT <= 0) { eventT = rand(25, 45); streetEvent(); }
    const on = veh && veh.lightsOn; beam.intensity = on ? 260 : 0;
    if (on) { const x = Math.sin(veh.face), z = Math.cos(veh.face); beam.position.set(veh.pos.x + x * 2.4, veh.pos.y + 1.1, veh.pos.z + z * 2.4); beam.target.position.set(veh.pos.x + x * 18, veh.pos.y, veh.pos.z + z * 18); }
    for (const v of cars) if (v.car) { v.car.head.emissiveIntensity = v.lightsOn || (v.ai && night > 0.4) ? 3 : 0; const open = v.doorsOpen && Math.abs(v.sp) < 4; for (const o of v.car.doors) o.h.rotation.y = damp(o.h.rotation.y, open ? -o.s * 1.15 : 0, 7, dt); }
    if (near(A.P.pos, { x: HOSP.x, z: HOSP.z + 8 }, 14) && !A.P.dead) A.P.hp = Math.min(A.P.maxHp, A.P.hp + 25 * dt);
    const text = wanted ? '★'.repeat(wanted) : '';
    { const b = document.querySelector('#side [data-k="use"]'); if (b) b.style.visibility = veh || nearVehicle() ? '' : 'hidden'; }   // no dead buttons
    if (prompt.textContent !== text) prompt.textContent = text;
  }

  /* ---------- setup ---------- */
  const $ = id => document.getElementById(id);
  const PAD = {
    car: [['a', 'GAS'], ['b', 'BRAKE'], ['c', 'DRIFT'], 'W gas · S brake/reverse · A D steer · Space drift'],
    tank: [['a', 'FWD'], ['b', 'REV'], ['f', 'FIRE'], 'W S tracks · A D pivot · mouse aims turret · click fires'],
    heli: [['a', 'UP'], ['b', 'DOWN'], ['f', 'FIRE'], 'Space up · Shift down · W S tilt · A D turn'],
    plane: [['a', 'THR +'], ['b', 'THR −'], ['f', 'FIRE'], 'W S throttle · Space climb · Shift dive · A D bank'],
  };
  function controls(type) {
    document.body.classList.toggle('drive', !!type); if (!type) return;
    const p = PAD[type] || PAD.car; ['va', 'vb', 'vc'].forEach((id, i) => { $(id).textContent = p[i][1]; $(id).dataset.k = p[i][0]; });
    $('vhelp').textContent = p[3]; $('vhelp').style.opacity = 1; clearTimeout(controls.t); controls.t = setTimeout(() => $('vhelp').style.opacity = 0, 5000);
  }
  function gauges(v, sp, alt) {
    $('spd').textContent = Math.round(sp * 3.6); $('vname').textContent = v.type.toUpperCase();
    $('vextra').textContent = v.type === 'heli' ? 'ALT ' + Math.round(alt) + ' m' : v.type === 'plane' ? 'ALT ' + Math.round(alt) + ' m · THR ' + Math.round(v.thr * 100) + '%' + (alt > 2 && sp < 34 ? ' · STALL' : '') : sp < 0.5 ? 'N' : v.sp < 0 ? 'R' : 'GEAR ' + Math.min(5, 1 + (sp / 8 | 0));
    $('arm').style.width = clamp(v.hp / (v.type === 'tank' ? 600 : 220), 0, 1) * 100 + '%';
  }
  function ui() {
    prompt = $('prompt'); wbtn = $('bGun');
    const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
    tap('bGun', cycle); tap('bUse', use);
    addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyE' && !G.prompts.act()) use(); if (e.code === 'KeyL') G.city.toggle('lightsOn'); if (e.code === 'KeyO') G.city.toggle('doorsOpen'); });
    for (const id of ['va', 'vb', 'vc']) { const b = $(id), set = on => e => { e.preventDefault(); const k = b.dataset.k; if (k === 'f') A.IN.atk = A.IN.hold = on; else A.IN[k] = on; }; b.addEventListener('pointerdown', set(true)); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false)); }
  }
  G.city = {
    guns: () => GUNS.map((g, i) => ({ name: g.n, mag: ammo[i], reserve: reserve[i], size: g.mag || 1, equipped: i === weapon })),
    select(i) { if (i === weapon || !GUNS[i]) return; weapon = i; reloadT = 0; if (wbtn) wbtn.textContent = gunLabel(); A.msg(GUNS[i].n, 1); },
    boxes, posts, units, cars,
    audit() { let inside = 0, tot = 0, asleep = 0; for (const c of cars) if (c.asleep) asleep++; for (const u of units) { if (u.dead) continue; tot++; if (boxes.some(b => u.pos.y < b.top && Math.abs(u.pos.x - b.x) < b.w && Math.abs(u.pos.z - b.z) < b.d)) inside++; } let overlap = 0; for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) if (cars[i].ai && cars[j].ai && Math.hypot(cars[i].pos.x - cars[j].pos.x, cars[i].pos.z - cars[j].pos.z) < 2.5) overlap++; return { units: tot, insideBuildings: inside, overlappingCars: overlap, asleepCars: asleep, awakeAiCars: cars.filter(c => c.ai && !c.asleep).length }; },
    init(api) {
      A = api; S = G.scene; reflections(); lampMat = M(0xfff1c0, { emissive: 0xffcc66 });
      const base = G.world.collide;
      G.world.collide = (p, r) => {
        if (p.y - ground(p.x, p.z) < 12) base(p, r);
        for (const b of boxes) { if (p.y > b.top || p.y + 1.7 < b.base) continue; const dx = p.x - b.x, dz = p.z - b.z, ox = b.w + r - Math.abs(dx), oz = b.d + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += dx < 0 ? -ox : ox; else p.z += dz < 0 ? -oz : oz; } }
        solid(p, r);
      };
      G.IN = A.IN; beam = new THREE.SpotLight(0xfff1d0, 0, 70, 0.55, 0.5, 1.3); S.add(beam, beam.target); buildCity(); details(); dressing(); fleet(); variety(); highwayTraffic(); ui(); if (G.districts) G.districts.build(S, boxes);
      for (let i = 0; i < (G.qname === 'low' ? 24 : 70); i++) ped();
      villagers();
      beachgoers();
      crossers(); parkers(); sites();
      for (const [x, z] of [[-325, 70], [-325, 165], [-365, 120], [-280, 120]]) person('soldier', x, z).post = true;
    },
    update, drive, use, cycle, toll, panic, peds,
    toggle(k) { const v = veh || nearVehicle(); if (!v || !v.car) return; v[k] = !v[k]; if (k === 'doorsOpen' && Math.abs(v.sp) >= 4) A.msg('Stop to open the doors', 1.5); beep(k === 'lightsOn' ? 700 : 240, 0.08); },
    ride: () => veh && { type: veh.type, sp: veh.sp || 0, cls: veh.cls || null },
    /* used by rail.js: move the player (or their vehicle) out of the train's way, and seat them aboard */
    shove(dx, dz, dmg) { const p = veh ? veh.pos : A.P.pos; p.x += dx; p.z += dz; if (veh) { veh.vx *= 0.5; veh.vz *= 0.5; } if (dmg) damage(dmg); },
    seat(on) { A.hero().visible = !on; },
    chased: () => wanted > 0 && cars.some(v => v.chasing && near(v.pos, A.P.pos, 90)),
    fire() { if (!weapon) return false; shoot(); return true; },
    aiming: () => weapon > 0 && !veh,
    reload,
    wanted: () => wanted, crime,
    police: () => ({ wanted, arrest: arrest && +arrest.t.toFixed(1), officers: units.filter(u => u.kind !== 'ped' && !u.post && !u.dead).length }),
    person, crime, msg: (t, sec) => A.msg(t, sec), env: () => envMap, cars, units, boxes,
    ammo: () => ({ gun: GUNS[weapon].n, mag: ammo[weapon], reserve: reserve[weapon], reloading: reloadT > 0, left: Math.max(0, reloadT) }),
    held() { if ((veh || weapon === 2) && A.IN.hold) shoot(); },
    camDist() { return !veh ? 0 : (veh.type === 'plane' ? 22 : veh.type === 'heli' ? 17 : veh.cls === 'bus' || veh.cls === 'truck' ? 15 : veh.cls === 'moto' ? 8 : veh.cls === 'bike' ? 7 : 11) * Math.sqrt(veh.k || 1) * (G.zoom || 1); },
    blocked(p) { return boxes.some(b => p.y < b.top && Math.abs(p.x - b.x) < b.w + 0.4 && Math.abs(p.z - b.z) < b.d + 0.4); },
    reset() { wanted = 0; leave(true); },
    respawn() { A.P.pos.set(HOSP.x, ground(HOSP.x, HOSP.z + 10), HOSP.z + 10); A.msg('Patched up at City Hospital', 2.4); },
    mini(ctx, s, W) {
      const at = p => [W / 2 + (p.x - A.P.pos.x) * s, W / 2 + (p.z - A.P.pos.z) * s];
      ctx.strokeStyle = '#e8b931'; ctx.lineWidth = 6; for (const r of [...G.HIGHWAYS, [[G.BRIDGE.x, G.BRIDGE.z0], [G.BRIDGE.x, G.BRIDGE.z1]], [[G.FLYOVER.x0, G.FLYOVER.z], [G.FLYOVER.x1, G.FLYOVER.z]]]) { ctx.beginPath(); r.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](...at({ x, z }))); ctx.stroke(); }
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
      for (const r of ROADS) { ctx.beginPath(); r.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](...at({ x, z }))); ctx.stroke(); }
      for (const u of units) if (u.kind !== 'ped' && !u.dead) { ctx.fillStyle = '#48f'; ctx.fillRect(...at(u.pos), 5, 5); }
      ctx.font = '18px sans-serif';
      for (const [t, x, z] of [['🏥', HOSP.x, HOSP.z], ['✈️', 330, 80], ['🪖', -340, 120], ['🏙️', CITY.x, CITY.z]]) ctx.fillText(t, ...at({ x, z }));
    },
  };
})();
