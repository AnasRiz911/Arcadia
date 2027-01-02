'use strict';
/* Arcadia Wilds: renderer, lights, sky (sun, moon, stars, clouds), water and the day/night cycle. */
const QUALITY = {
  low:   { R: 2, seg: 24, shadow: 0,    pr: 1.0,  grass: 0,   cells: 9,  bloom: false, aa: false, fx: 0, enemies: 12 },
  med:   { R: 2, seg: 32, shadow: 1024, pr: 1.5,  grass: 220, cells: 11, bloom: false, aa: true, fx: 1, enemies: 18 },
  high:  { R: 3, seg: 48, shadow: 2048, pr: 1.75,grass: 340, cells: 12, bloom: false,  aa: true, fx: 2,  enemies: 24 },
  ultra: { R: 3, seg: 48, shadow: 2048, pr: 2.0,  grass: 440, cells: 14, bloom: false,  aa: true, fx: 3,  enemies: 30 },
};
G.QUALITY = QUALITY; G.CHUNK = 96; G.DAY_SECONDS = 420;
G.uTime = { value: 0 };

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FS = `
uniform vec3 uSunDir, uZenith, uHorizon, uSunColor, uCloudColor; uniform float uNight, uTime, uCloud;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=vnoise(p)*a; p*=2.03; a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.5));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 48.0) * 0.8 + pow(sd, 5.0) * 0.22);
  col += uSunColor * smoothstep(0.9992, 0.9996, sd) * 4.0;
  float md = max(dot(d, -uSunDir), 0.0);
  col += vec3(0.9,0.93,1.0) * smoothstep(0.9988, 0.9993, md) * uNight * 2.0 + vec3(0.25,0.3,0.5) * pow(md, 30.0) * uNight * 0.5;
  vec3 sp = floor(d * 170.0); float st = hash(sp.xy + sp.z * 7.0);
  col += vec3(1.0) * step(0.9968, st) * uNight * smoothstep(0.04, 0.4, h) * (0.55 + 0.45 * sin(uTime * 2.0 + st * 60.0));
  vec2 cp = d.xz / (d.y + 0.18) * 0.8 + vec2(uTime * 0.012, uTime * 0.006);
  float c = smoothstep(uCloud, uCloud + 0.32, fbm(cp * 1.3)) * smoothstep(0.0, 0.22, d.y);
  float lit = 0.55 + 0.45 * smoothstep(-0.2, 0.6, dot(normalize(vec3(d.x, 0.35, d.z)), uSunDir));
  col = mix(col, uCloudColor * lit, c * 0.88);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const WAT_VS = `uniform float uTime; varying vec3 vWorld;
float wave(vec2 p){ return sin(p.x*0.35+uTime*1.1)*0.18 + sin(p.y*0.27-uTime*0.9+p.x*0.1)*0.14 + sin((p.x+p.y)*0.8+uTime*1.7)*0.05; }
void main(){ vec4 wp = modelMatrix * vec4(position,1.0); wp.y += wave(wp.xz); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const WAT_FS = `uniform vec3 uCam, uSunDir, uSunColor, uHorizon, uDeep, uShallow, uFogColor; uniform float uFogNear, uFogFar, uTime, uNight; varying vec3 vWorld;
float wave(vec2 p){ return sin(p.x*0.35+uTime*1.1)*0.18 + sin(p.y*0.27-uTime*0.9+p.x*0.1)*0.14 + sin((p.x+p.y)*0.8+uTime*1.7)*0.05; }
void main(){
  vec2 p = vWorld.xz; float e = 0.45;
  float hx = wave(p+vec2(e,0.0)) - wave(p-vec2(e,0.0)), hz = wave(p+vec2(0.0,e)) - wave(p-vec2(0.0,e));
  float rip = sin(p.x*2.1+uTime*2.4)*sin(p.y*1.9-uTime*2.0)*0.05;
  vec3 n = normalize(vec3(-hx*1.3 - rip, 2.0*e, -hz*1.3 + rip));
  vec3 v = normalize(uCam - vWorld); float ndv = max(dot(n, v), 0.0); float fres = pow(1.0 - ndv, 3.0);
  vec3 col = mix(uDeep, uShallow, 0.25 + 0.4 * ndv); col = mix(col, uHorizon, fres * 0.85);
  vec3 r = reflect(-uSunDir, n); col += uSunColor * pow(max(dot(r, v), 0.0), 140.0) * (1.0 - uNight) * 2.2;
  float dist = length(vWorld - uCam); float f = smoothstep(uFogNear, uFogFar, dist);
  col = mix(col, uFogColor, f);
  float a = clamp(mix(0.6, 0.95, fres) + smoothstep(30.0, 180.0, dist) * 0.3, 0.0, 1.0);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

G.initGfx = function (canvas, qname) {
  const Q = G.Q = QUALITY[qname] || QUALITY.med; G.qname = qname;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa && (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = Q.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x9ed0f5, 60, 260);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.2, 1800);
  const hemi = new THREE.HemisphereLight(0xaad0ff, 0x3a3f2a, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 3.0); sun.castShadow = Q.shadow > 0;
  if (Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); const c = sun.shadow.camera; c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 1; c.far = 330; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.6; }
  scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x8fa8ff, 0.0); scene.add(moon, moon.target);
  G.plights = [0, 1].map(() => { const l = new THREE.PointLight(0xff9a40, 0, 26, 1.6); scene.add(l); return l; });

  const skyU = { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color() }, uCloudColor: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: G.uTime, uCloud: { value: 0.5 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  const watU = { uCam: { value: new THREE.Vector3() }, uSunDir: skyU.uSunDir, uSunColor: skyU.uSunColor, uHorizon: skyU.uHorizon, uDeep: { value: new THREE.Color(0x0b3a5c) }, uShallow: { value: new THREE.Color(0x2c9aa8) }, uFogColor: { value: new THREE.Color() }, uFogNear: { value: 60 }, uFogFar: { value: 260 }, uTime: G.uTime, uNight: skyU.uNight };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200, 230, 230).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: watU, vertexShader: WAT_VS, fragmentShader: WAT_FS, transparent: true, depthWrite: false, fog: false }));
  water.frustumCulled = false; water.renderOrder = 5; scene.add(water);

  Object.assign(G, { renderer, scene, camera, hemi, sun, moon, sky, skyU, water, watU });
  G.setFog();
  G.composer = null;
  if (G.cinema) {
    try {
      const c = G.cinema.init(renderer, scene, camera, Q);
      if (c && G.cinema.preflight(renderer, scene, camera)) G.composer = c; else if (c) { console.warn('[cinema] disabled:', G.cinema.fail); G.cinema.disable(); }
    } catch (err) { console.warn('[cinema] disabled:', err); G.cinema.fail = String(err); G.cinema.disable(); }
  }
  if (!G.composer && Q.bloom && THREE.EffectComposer) {
    const comp = new THREE.EffectComposer(renderer); comp.addPass(new THREE.RenderPass(scene, camera));
    const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(512, 512), 0.35, 0.6, 0.9); comp.addPass(bloom); comp.addPass(new THREE.OutputPass());
    G.composer = comp; G.bloom = bloom;
  }
  return renderer;
};
G.setFog = function () { const far = (G.Q.R + 0.35) * G.CHUNK, near = far * 0.28; G.scene.fog.near = near; G.scene.fog.far = far; G.watU.uFogNear.value = near; G.watU.uFogFar.value = far; };

const C = THREE.Color, cDayH = new C(0xc9d6da), cDayZ = new C(0x2f6fd6), cNightH = new C(0x0b1433), cNightZ = new C(0x02040d), cDuskH = new C(0xff8f55), cDuskZ = new C(0x4b3f8c);
const cSunDay = new C(0xffdcab), cSunLow = new C(0xff8a4a), tmp = new C(), tmp2 = new C();
G.sunDir = new THREE.Vector3(0, 1, 0); G.night = 0; G.dayF = 1;

G.env = {
  /* advance the clock and apply the colours */
  update(dt) {
    G.time = (G.time + dt * 24 / G.DAY_SECONDS) % 24; G.uTime.value += dt;
    const a = (G.time - 6) / 12 * Math.PI, el = Math.sin(a), az = Math.cos(a);
    G.sunDir.set(az * 0.85, el, 0.5 + az * 0.1).normalize();
    const e = G.sunDir.y, day = smooth(-0.1, 0.28, e), g = Math.exp(-Math.pow((e - 0.04) / 0.2, 2));
    G.dayF = day; G.night = 1 - smooth(-0.12, 0.16, e);
    const u = G.skyU;
    u.uHorizon.value.copy(cNightH).lerp(cDayH, day).lerp(cDuskH, g * 0.75);
    u.uZenith.value.copy(cNightZ).lerp(cDayZ, day).lerp(cDuskZ, g * 0.5);
    u.uSunColor.value.copy(cSunLow).lerp(cSunDay, smooth(0.05, 0.5, e));
    u.uSunDir.value.copy(G.sunDir); u.uNight.value = G.night; const wx = (G.regions && G.regions.now.rain) || 0;   // showers here: heavier cloud, dimmer sun, greyer haze
    u.uCloud.value = 0.5 - 0.1 * Math.sin(G.uTime.value * 0.01) - 0.38 * wx;
    u.uCloudColor.value.set(0xffffff).lerp(tmp2.set(0x1b2238), G.night).lerp(tmp.set(0xffb48a), g * 0.5);
    u.uCloudColor.value.multiplyScalar(1 - 0.4 * wx); u.uZenith.value.lerp(tmp.set(0x5d6672), 0.7 * wx * day);
    G.scene.fog.color.copy(u.uHorizon.value).multiplyScalar(0.96 - 0.22 * wx); G.watU.uFogColor.value.copy(G.scene.fog.color);
    const sunI = 3.4 * smooth(-0.04, 0.3, e);
    G.sun.color.copy(u.uSunColor.value); G.sun.intensity = sunI * (1 - 0.65 * wx); G.renderer.toneMappingExposure = 0.92 + 0.1 * G.night;
    G.moon.intensity = 1.5 * G.night;
    G.hemi.color.copy(u.uZenith.value).lerp(u.uHorizon.value, 0.45); G.hemi.groundColor.set(0x3a4128).multiplyScalar(0.4 + 0.6 * day);
    G.hemi.intensity = 1.1 + 0.9 * day;
    const f = G.focus || G.camera.position;
    const sx = Math.round(f.x / 3) * 3, sz = Math.round(f.z / 3) * 3, sy = Math.round((f.y || 0) / 3) * 3;
    if (G.shadowStep !== false) { // the lights only move on frames where the shadow map is redrawn, so shadows never swim
      G.sun.target.position.set(sx, sy, sz); G.sun.position.set(sx + G.sunDir.x * 140, sy + G.sunDir.y * 140, sz + G.sunDir.z * 140);
      G.moon.target.position.set(sx, sy, sz); G.moon.position.set(sx - G.sunDir.x * 100, sy - G.sunDir.y * 100 + 40, sz - G.sunDir.z * 100);
    }
    G.sky.position.copy(G.camera.position);
    G.water.position.set(Math.round(G.camera.position.x / 20) * 20, 0, Math.round(G.camera.position.z / 20) * 20);
    G.watU.uCam.value.copy(G.camera.position);
    G.watU.uShallow.value.set(0x2c9aa8).lerp(tmp.set(0x0c2b3d), G.night * 0.7);
    G.watU.uDeep.value.set(0x0b3a5c).lerp(tmp.set(0x03101c), G.night * 0.8);
  },
};
if (typeof THREE !== 'undefined') G.hourText = () => { const h = Math.floor(G.time), m = Math.floor((G.time - h) * 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };
