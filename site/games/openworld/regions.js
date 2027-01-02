'use strict';
/* Arcadia Wilds: regional weather. Each region has its own showers, haze, wind, and wet/mud memory; boundaries blend. */
(function () {
  // period (s) and dryness of the shower cycle (higher = rarer rain), fog distance factor, wind, falling particle
  const KINDS = {
    mountain: { period: 240, dry: 0.15, fog: 0.5, wind: 1.6, fall: 'snow' }, coast: { period: 200, dry: 0.1, fog: 0.85, wind: 2.2 },
    desert: { period: 900, dry: 0.98, fog: 0.75, wind: 1.4, fall: 'dust' }, forest: { period: 280, dry: 0.05, fog: 0.6, wind: 0.8 },
    city: { period: 170, dry: 0.45, fog: 0.95, wind: 1 }, plain: { period: 420, dry: 0.55, fog: 1, wind: 1 },
  };
  const NAMES = Object.keys(KINDS), mem = {};
  NAMES.forEach((n, i) => { mem[n] = { wet: 0, mud: 0, rain: 0, phase: i * 1.7 + 0.4 }; });
  let clock = 60, flakes, fallKind = '';
  const R = G.regions = { mem, now: { rain: 0, wet: 0, fog: 1, wind: 1, name: 'plain' } };
  R.weights = function (x, z) {
    const h = terrainRaw(x, z), mountain = smooth(18, 32, h), city = (1 - smooth(190, 260, Math.abs(x))) * (1 - smooth(180, 250, Math.abs(z - 260)));
    const desert = dryAt(x, z) * (1 - mountain), forest = forestAt(x, z) * (1 - mountain) * (1 - city);
    const coast = (1 - smooth(2.5, 6, h)) * (1 - city) * (1 - desert);
    const w = { mountain, city, desert, forest, coast, plain: 0 }, sum = mountain + city + desert + forest + coast;
    if (sum < 1) w.plain = 1 - sum; else for (const n in w) w[n] /= sum;
    return w;
  };
  /* rain, wet, mud, fog, wind and grip at a point */
  R.at = function (x, z) {
    const w = R.weights(x, z), out = { rain: 0, wet: 0, mud: 0, fog: 0, wind: 0, name: 'plain' };
    for (const n of NAMES) {
      const k = w[n]; if (!k) continue;
      out.rain += k * mem[n].rain; out.wet += k * mem[n].wet; out.mud += k * mem[n].mud; out.fog += k * (KINDS[n].fog * (1 - 0.35 * mem[n].rain)); out.wind += k * KINDS[n].wind;
      if (k > w[out.name] || !w[out.name]) out.name = n;
    }
    const paved = G.paved ? G.paved(x, z, 0) : true;
    out.soil = out.mud; if (paved) out.mud = 0;   // soil: how muddy the open ground nearby is
    out.puddle = out.wet > 0.6 && terrainH(x, z) < 6 ? (out.wet - 0.6) / 0.4 : 0;
    out.grip = 1 - 0.3 * out.wet - 0.3 * out.mud - 0.08 * out.puddle;
    return out;
  };
  R.step = function (dt, forced) {
    clock += dt;
    for (const n of NAMES) {
      const k = KINDS[n], m = mem[n], wave = Math.sin(clock / k.period * 6.283 + m.phase) * 0.5 + 0.5;
      const target = forced !== undefined ? forced : wave > k.dry ? (wave - k.dry) / (1 - k.dry) : 0;
      m.rain += (target - m.rain) * Math.min(1, dt * 0.2);
      m.wet = clamp(m.wet + (m.rain > 0.05 ? m.rain * dt / 35 : -dt / 120), 0, 1);     // wets in about half a minute, dries in two
      m.mud = clamp(m.mud + (m.wet > 0.7 ? dt / 90 : m.wet < 0.2 ? -dt / 180 : 0), 0, 1);
    }
  };
  function particles(kind, amount, P, dt) {
    if (!flakes) {
      const a = new Float32Array(600 * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 40 - 20;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      flakes = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.12, transparent: true, depthWrite: false })); flakes.frustumCulled = false; G.scene.add(flakes);
    }
    flakes.visible = amount > 0.05; if (!flakes.visible) return;
    if (kind !== fallKind) { fallKind = kind; flakes.material.color.set(kind === 'snow' ? 0xffffff : kind === 'rain' ? 0x9fc0e0 : 0xc9a46a); flakes.material.size = kind === 'snow' ? 0.16 : 0.1; }
    flakes.material.opacity = Math.min(0.9, amount); flakes.position.set(P.x, P.y + 4, P.z);
    const a = flakes.geometry.attributes.position, v = a.array, vx = kind === 'dust' ? 9 : 0.8, vy = kind === 'snow' ? -2.2 : kind === 'rain' ? -17 : -0.2;
    for (let i = 0; i < v.length; i += 3) { v[i] += vx * dt; v[i + 1] += vy * dt; if (v[i] > 20) v[i] -= 40; if (v[i + 1] < -6) v[i + 1] += 16 + Math.random() * 2; }
    a.needsUpdate = true;
  }
  /* puddles on roads and in hollows, mud patches on open ground: two instanced sets that follow the player */
  let pools, lastKey = '';
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  function ground(P, now) {
    if (!pools) {
      const geo = new THREE.CircleGeometry(1, 14); geo.rotateX(-Math.PI / 2);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 8, 32, 32, 32);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, '#bbb'); gr.addColorStop(1, '#000'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
      const soft = new THREE.CanvasTexture(cv);   // feathered edges, so patches blend into the ground
      const make = o => { o.alphaMap = soft; const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }, o)), 120); m.frustumCulled = false; m.count = 0; G.scene.add(m); return m; };
      pools = { water: make({ color: 0x7d93a8, emissive: 0x1b2633, roughness: 0.08, metalness: 0.25, opacity: 0.5 }), mud: make({ color: 0x8a6a42, roughness: 0.6, opacity: 0.75 }) };
    }
    const ci = Math.round(P.x / 6), cj = Math.round(P.z / 6), key = ci + ',' + cj + ',' + Math.round(now.wet * 8) + ',' + Math.round(now.soil * 8);
    if (key === lastKey) return; lastKey = key;
    const o = new THREE.Object3D(); let nw = 0, nm = 0;
    for (let i = ci - 8; i <= ci + 8; i++) for (let j = cj - 8; j <= cj + 8; j++) {
      const r = hash(i, j), x = i * 6 + hash(j, i) * 4 - 2, z = j * 6 + hash(i + 9, j) * 4 - 2, h = terrainH(x, z); if (h < 0.4) continue;
      const paved = G.paved(x, z, -1), hollow = h < (terrainH(x + 5, z) + terrainH(x - 5, z) + terrainH(x, z + 5) + terrainH(x, z - 5)) / 4 - 0.05;
      const water = now.wet > 0.6 && r < (paved || hollow ? 0.3 : 0.03), mud = !water && !paved && !(Math.abs(x) < 200 && Math.abs(z - 260) < 190) && now.soil > 0.25 && r > 0.75;
      if (!(water ? nw < 120 : mud && nm < 120)) continue;
      const s = (0.6 + r * 1.2) * (water ? (now.wet - 0.6) / 0.4 : now.soil);
      o.position.set(x, h + (paved ? 0.24 : 0.07), z); o.scale.set(s * 1.3, 1, s); o.rotation.y = r * 6.3; o.updateMatrix();
      if (water) pools.water.setMatrixAt(nw++, o.matrix); else pools.mud.setMatrixAt(nm++, o.matrix);
    }
    pools.water.count = nw; pools.mud.count = nm; pools.water.instanceMatrix.needsUpdate = pools.mud.instanceMatrix.needsUpdate = true;
    R.patches = { water: nw, mud: nm };
  }
  R.update = function (dt) {
    R.step(dt, G.forceRain);
    const P = G.player && G.player.pos; if (!P || !G.scene) return;
    const now = R.now = R.at(P.x, P.z), w = R.weights(P.x, P.z);
    if (G.scene.fog) { const far = (G.Q.R + 0.35) * G.CHUNK * now.fog; G.scene.fog.far = far; G.scene.fog.near = far * 0.28; }
    ground(P, now);
    if (G.windU) G.windU.value = now.wind * (1 + now.rain);
    if (G.cinema) { G.cinema.rain = now.rain; G.cinema.wet = now.wet; }   // rain sound works at every graphics level
    const snow = w.mountain, dust = w.desert * 0.8, drops = G.cinema && G.cinema.on ? 0 : now.rain;   // low graphics has no shader rain
    if (drops > 0.05 && drops > dust && snow < 0.5) particles('rain', drops, P, dt);
    else particles(snow > dust ? 'snow' : 'dust', Math.max(snow, dust), P, dt);
  };
})();
