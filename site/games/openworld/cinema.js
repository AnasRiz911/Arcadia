'use strict';
/* Arcadia Wilds: cinematic rendering.
   - procedural PBR detail for every standard material (roughness variation, bump, cavity occlusion, wet surfaces), no image files
   - HDR pipeline: half-float scene target, bloom, volumetric haze + sun shafts, screen-space / planar reflections,
     filmic tone mapping with colour grading, subtle motion blur, handheld camera
   - rain and dust particles drawn on the GPU
   Everything is optional: if anything fails to compile the game silently falls back to the plain renderer. */
(function () {
  const T = THREE;
  const cine = G.cinema = { on: false, pbr: true, wet: 0, rain: 0, fail: '' };

  /* ---------- procedural PBR (patches every MeshStandardMaterial, nothing to author) ---------- */
  const PBR_FN = `
varying vec3 vPbrW; varying vec3 vPbrN; uniform float uPbrWet; uniform float uPbrNight;
float pbrH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float pbrN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(pbrH(i), pbrH(i + vec3(1,0,0)), f.x), mix(pbrH(i + vec3(0,1,0)), pbrH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(pbrH(i + vec3(0,0,1)), pbrH(i + vec3(1,0,1)), f.x), mix(pbrH(i + vec3(0,1,1)), pbrH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float pbrBump(vec3 p, float d){ float h = pbrN(p * 2.3) * 0.62 + pbrN(p * 7.1) * 0.28 * (1.0 - smoothstep(10.0, 30.0, d)) + pbrN(p * 21.0) * 0.06 * (1.0 - smoothstep(2.0, 7.0, d)); return h; }
`;
  const wrapObc = (mat, user) => function (sh, r) {
    if (cine.pbr && G.Q && G.Q.fx > 0 && mat.isMeshStandardMaterial && !mat.userData.noPBR) {
      const hi = G.Q.fx >= 2, glossOut = !mat.transparent && !mat.alphaTest && cine.on;
      sh.uniforms.uPbrWet = cine.uWet; sh.uniforms.uPbrNight = cine.uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbrW; varying vec3 vPbrN;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 pw_ = vec4(transformed, 1.0); vec3 pn_ = objectNormal;
            #ifdef USE_INSTANCING
              pw_ = instanceMatrix * pw_; pn_ = mat3(instanceMatrix) * pn_;
            #endif
            vPbrW = (modelMatrix * pw_).xyz; vPbrN = normalize(mat3(modelMatrix) * pn_); }`);
      let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PBR_FN)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float pbrUp = smoothstep(0.55, 0.95, normalize(vPbrN).y);
          float pbrLo = pbrN(vPbrW * 0.35), pbrD = length(vViewPosition);
          diffuseColor.rgb *= mix(0.93, 1.07, pbrN(vPbrW * 4.0)) * mix(1.0, 0.74, uPbrWet * (0.4 + 0.6 * pbrUp));`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor * mix(0.8, 1.2, pbrN(vPbrW * 1.7 + 3.0)), 0.04, 1.0);
          float pbrPud = uPbrWet * pbrUp * smoothstep(0.38, 0.62, pbrLo);
          roughnessFactor = mix(roughnessFactor, 0.06, pbrPud) * mix(1.0, 0.62, uPbrWet * 0.7);`);
      if (hi) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float hh = pbrBump(vPbrW, pbrD); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
            float dhx = dFdx(hh), dhy = dFdy(hh); vec3 r1 = cross(q1, normal), r2 = cross(normal, q0); float det = dot(q0, r1);
            vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
            float amt = 0.24 * (1.0 - pbrPud) * (1.0 - smoothstep(25.0, 70.0, pbrD));
            normal = normalize(abs(det) * normal - amt * grad); }`);
      f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
          { float cav = mix(0.62, 1.0, smoothstep(0.1, 0.8, pbrBump(vPbrW, 99.0) * 0.9 + 0.12));
            float ao_ = mix(1.0, cav, 0.9);
            reflectedLight.indirectDiffuse *= ao_; reflectedLight.indirectSpecular *= ao_; reflectedLight.directDiffuse *= mix(1.0, ao_, 0.35); }`);
      if (glossOut) f = f.replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.a = clamp(pow(1.0 - roughnessFactor, 1.5) * (0.35 + 0.65 * max(metalnessFactor, 0.4)), 0.0, 1.0);`);
      sh.vertexShader = sh.vertexShader; sh.fragmentShader = f;
    }
    if (user) user.call(mat, sh, r);
  };
  /* every material gets the patch without touching the places that create them */
  (function patch() {
    const P = T.Material.prototype;
    Object.defineProperty(P, 'onBeforeCompile', {
      configurable: true,
      get() { if (!this._wrapObc) this._wrapObc = wrapObc(this, this._userObc); return this._wrapObc; },
      set(fn) { this._userObc = fn; this._wrapObc = wrapObc(this, fn); },
    });
    Object.defineProperty(P, 'customProgramCacheKey', {
      configurable: true,
      get() { return () => 'cin' + (cine.pbr && G.Q ? G.Q.fx : 0) + (cine.on ? 'o' : 'x') + '|' + (this._userKey ? this._userKey() : (this._userObc ? this._userObc.toString().length + ':' + this._userObc.toString().slice(0, 80) : '')); },
      set(fn) { this._userKey = fn; },
    });
  })();

  /* ---------- post-process pipeline ---------- */
  const FS_QUAD = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const BRIGHT = `precision highp float; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; uniform float uKnee; varying vec2 vUv;
    vec3 pre(vec3 c){ float l = max(c.r, max(c.g, c.b)); float s = clamp(l - uThr + uKnee, 0.0, 2.0 * uKnee); s = s * s / (4.0 * uKnee + 1e-4); float k = max(s, l - uThr) / max(l, 1e-4); return c * k; }
    void main(){ vec3 a = vec3(0.0); vec2 o = uTexel;
      a += pre(texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb); a += pre(texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb);
      a += pre(texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb); a += pre(texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb);
      gl_FragColor = vec4(min(a * 0.25, vec3(40.0)), 1.0); }`;
  const DOWN = `precision highp float; uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    void main(){ vec2 o = uTexel; vec3 a = texture2D(tSrc, vUv).rgb * 0.25;
      a += texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb * 0.125; a += texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb * 0.125;
      a += texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb * 0.125; a += texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb * 0.125;
      a += texture2D(tSrc, vUv + vec2(-2.0 * o.x, 0.0)).rgb * 0.0625; a += texture2D(tSrc, vUv + vec2(2.0 * o.x, 0.0)).rgb * 0.0625;
      a += texture2D(tSrc, vUv + vec2(0.0, -2.0 * o.y)).rgb * 0.0625; a += texture2D(tSrc, vUv + vec2(0.0, 2.0 * o.y)).rgb * 0.0625;
      gl_FragColor = vec4(a, 1.0); }`;
  const UP = `precision highp float; uniform sampler2D tSrc; uniform sampler2D tPrev; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
    void main(){ vec2 o = uTexel; vec3 a = texture2D(tSrc, vUv).rgb * 4.0;
      a += texture2D(tSrc, vUv + vec2(-o.x, 0.0)).rgb * 2.0; a += texture2D(tSrc, vUv + vec2(o.x, 0.0)).rgb * 2.0;
      a += texture2D(tSrc, vUv + vec2(0.0, -o.y)).rgb * 2.0; a += texture2D(tSrc, vUv + vec2(0.0, o.y)).rgb * 2.0;
      a += texture2D(tSrc, vUv + o).rgb + texture2D(tSrc, vUv - o).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb;
      gl_FragColor = vec4(a / 16.0 + texture2D(tPrev, vUv).rgb * uMix, 1.0); }`;
  const COMP = `precision highp float;
    uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tBloom; uniform vec2 uRes;
    uniform mat4 uInvVP; uniform mat4 uVP; uniform mat4 uPrevVP; uniform mat4 uBaseVP; uniform vec4 uFocus; uniform vec3 uCam; uniform vec2 uNF;
    uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec2 uSunUv; uniform float uSunVis;
    uniform vec3 uHor; uniform vec3 uZen; uniform vec3 uFog; uniform float uFogN; uniform float uFogF;
    uniform float uExp; uniform float uNight; uniform float uWet; uniform float uBloomK; uniform float uMB; uniform float uTime; uniform float uDayF;
    varying vec2 vUv;
    float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
    vec3 wpos(vec2 uv, float d){ vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
    #ifdef SSR
    vec3 reflectCol(vec3 P, vec3 R, float gl){
      vec3 sky = mix(uHor, uZen, clamp(R.y * 1.4, 0.0, 1.0)) ;
      float sd = max(dot(R, uSunDir), 0.0); sky += uSunCol * pow(sd, 400.0) * 4.0 * uDayF + uSunCol * pow(sd, 12.0) * 0.12;
      float st = 0.6, hit = 0.0; vec3 col = sky; vec3 p = P;
      float j = hash(gl_FragCoord.xy + uTime) * 0.6;
      for (int i = 0; i < SSR; i++) {
        p += R * (st * (0.7 + j)); st *= 1.28;
        vec4 c = uVP * vec4(p, 1.0); if (c.w <= 0.0) break; vec3 n = c.xyz / c.w; vec2 uv = n.xy * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float sd2 = texture2D(tDepth, uv).r; float sz = lin(sd2), rz = c.w;
        if (rz > sz + 0.05 && rz < sz + 0.7 + st * 0.5 && sd2 < 0.99999) {
          float edge = smoothstep(0.0, 0.12, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
          col = mix(sky, texture2D(tScene, uv).rgb, edge); hit = 1.0; break; }
      }
      return col;
    }
    #endif
    void main(){
      vec2 uv = vUv; float d0 = texture2D(tDepth, uv).r; bool isSky = d0 >= 0.99999;
      vec3 P = wpos(uv, d0); vec3 rd = normalize(P - uCam); float dist = length(P - uCam);
      #ifdef MB
      if (uMB > 0.0) {
        vec4 pc = uPrevVP * vec4(P, 1.0), cc = uBaseVP * vec4(P, 1.0);
        vec2 v = (cc.xy / cc.w - pc.xy / pc.w) * 0.5 * uMB;
        float keep = smoothstep(uFocus.w, uFocus.w + 2.0, length(P - uFocus.xyz));   /* the followed player / vehicle stays sharp */
        v *= keep; float vl = length(v); if (vl > 0.018) v *= 0.018 / vl;
        vec3 acc = vec3(0.0); float jit = hash(gl_FragCoord.xy) - 0.5;
        for (int i = 0; i < MB; i++) { float t = (float(i) + jit) / float(MB - 1) - 0.5; acc += texture2D(tScene, clamp(uv + v * t, 0.001, 0.999)).rgb; }
        gl_FragColor.rgb = acc / float(MB);
      } else gl_FragColor.rgb = texture2D(tScene, uv).rgb;
      #else
      gl_FragColor.rgb = texture2D(tScene, uv).rgb;
      #endif
      vec4 sc = texture2D(tScene, uv); vec3 col = gl_FragColor.rgb;
      #ifdef FXAA
      { vec2 o = 1.0 / uRes; vec3 n1 = texture2D(tScene, uv + vec2(-o.x, -o.y)).rgb, n2 = texture2D(tScene, uv + vec2(o.x, -o.y)).rgb, n3 = texture2D(tScene, uv + vec2(-o.x, o.y)).rgb, n4 = texture2D(tScene, uv + vec2(o.x, o.y)).rgb;
        vec3 w = vec3(0.299, 0.587, 0.114); float l0 = dot(min(col, vec3(4.0)), w), a1 = dot(min(n1, vec3(4.0)), w), a2 = dot(min(n2, vec3(4.0)), w), a3 = dot(min(n3, vec3(4.0)), w), a4 = dot(min(n4, vec3(4.0)), w);
        float mx = max(max(a1, a2), max(max(a3, a4), l0)), mn = min(min(a1, a2), min(min(a3, a4), l0)); float e = smoothstep(0.08, 0.4, (mx - mn) / (mx + 0.1));
        col = mix(col, (col * 2.0 + n1 + n2 + n3 + n4) / 6.0, e * 0.85); }
      #endif
      #ifdef SSR
      if (!isSky && uCam.y > 0.2) {
        vec3 dx = dFdx(P), dy = dFdy(P); vec3 N = normalize(cross(dx, dy)); if (dot(N, rd) > 0.0) N = -N;
        float gl = clamp(sc.a, 0.0, 1.0);
        float up = smoothstep(0.55, 0.95, N.y);
        bool water = P.y < -0.04 && rd.y < -0.01;
        float k = 0.0; vec3 O = P, Nn = N;
        if (water) {
          float t = (0.0 - uCam.y) / rd.y; O = uCam + rd * t; Nn = vec3(0.0, 1.0, 0.0);
          float far = clamp(t / 400.0, 0.0, 1.0); k = 0.9 * (1.0 - far * 0.5);
          Nn = normalize(Nn + vec3(sin(O.x * 0.9 + uTime * 1.3), 0.0, cos(O.z * 0.8 + uTime * 1.1)) * 0.025);
        } else {
          k = gl * gl * (0.25 + 0.75 * max(up, uWet * 0.9)) * (0.25 + 0.75 * uWet) * step(0.02, gl);
          k *= smoothstep(220.0, 40.0, dist);
        }
        if (k > 0.01) {
          vec3 R = reflect(rd, Nn); if (R.y < -0.02 && water) R.y = -R.y;
          float fr = 0.04 + 0.96 * pow(1.0 - clamp(dot(-rd, Nn), 0.0, 1.0), 5.0); if (water) fr = max(fr, 0.1);
          vec3 rc = reflectCol(O + Nn * 0.05, R, gl);
          float amt = clamp(k * (water ? (0.45 + fr) : (0.1 + fr * 1.6)), 0.0, 0.85);
          col = mix(col, rc, amt * (water ? 0.6 : 1.0));
        }
      }
      #endif
      /* volumetric haze: thicker low and near the horizon, lit by the sun when you look into it */
      float dd = isSky ? 1500.0 : dist;
      float hf = (1.0 - exp(-dd * (0.0016 + 0.0016 * uWet))) * (isSky ? 0.0 : 1.0);
      float low = exp(-max(P.y, 0.0) * 0.035);
      float sunLobe = pow(max(dot(rd, uSunDir), 0.0), 6.0);
      vec3 hazeC = mix(uFog, uSunCol * 0.9, sunLobe * 0.55 * uDayF) * (0.7 + 0.3 * uDayF + 0.0);
      col = mix(col, hazeC, clamp(hf * low * (0.65 + 0.6 * sunLobe), 0.0, 0.6));
      #ifdef RAYS
      if (uSunVis > 0.0) {
        vec2 dl = (uSunUv - uv) / float(RAYS) * 0.9; vec2 s = uv; float ill = 1.0, acc = 0.0; float j2 = hash(gl_FragCoord.xy + 7.0);
        s += dl * j2;
        for (int i = 0; i < RAYS; i++) { s += dl; float dep = texture2D(tDepth, clamp(s, 0.0, 1.0)).r; acc += (dep >= 0.99999 ? 1.0 : 0.0) * ill; ill *= 0.955; }
        float fade = uSunVis * smoothstep(1.2, 0.0, length(uSunUv - uv));
        col += uSunCol * (acc / float(RAYS)) * fade * 0.22 * uDayF * (1.0 + uWet * -0.8);
      }
      #endif
      /* bloom */
      col += texture2D(tBloom, uv).rgb * uBloomK;
      /* filmic tone map + grade */
      col *= uExp * 1.1;
      vec3 mapped = aces(col * 0.94);
      float lum = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
      mapped = mix(vec3(lum), mapped, 1.14 - 0.25 * uWet);                  // saturation
      mapped = mix(mapped, mapped * mapped * (3.0 - 2.0 * mapped), 0.27);   // contrast S-curve
      vec3 shadowTint = mix(vec3(0.93, 1.0, 1.06), vec3(0.9, 0.97, 1.12), uNight), highTint = mix(vec3(1.06, 1.02, 0.94), vec3(1.0, 1.0, 1.04), uNight);
      mapped *= mix(shadowTint, highTint, smoothstep(0.1, 0.75, lum));
      vec2 q = uv - 0.5; float vig = 1.0 - dot(q, q) * 0.85; mapped *= clamp(vig, 0.0, 1.0);
      mapped += (hash(gl_FragCoord.xy + uTime) - 0.5) * (1.0 / 255.0);
      gl_FragColor = vec4(enc(clamp(mapped, 0.0, 1.0)), 1.0);
    }`;

  /* ---------- particles: dust motes and rain, simulated entirely in the vertex shader ---------- */
  const DUST_VS = `uniform vec3 uCam; uniform float uTime; uniform float uSize; attribute vec3 aSeed; varying float vA; varying float vG;
    void main(){ vec3 box = vec3(36.0, 18.0, 36.0);
      vec3 p = aSeed * box; p += vec3(sin(uTime * 0.21 + aSeed.y * 40.0), sin(uTime * 0.17 + aSeed.x * 30.0) * 0.6 + uTime * 0.05, cos(uTime * 0.19 + aSeed.z * 50.0)) * 1.6;
      p = mod(p - uCam + box * 0.5, box) - box * 0.5; vec3 w = uCam + p; w.y = max(w.y, 0.2 + aSeed.y * 3.0);
      vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z;
      gl_PointSize = clamp(uSize * 300.0 * (0.5 + aSeed.x) / max(d, 0.5), 1.0, 8.0);
      vA = (1.0 - smoothstep(10.0, 18.0, length(p))) * smoothstep(0.6, 2.0, d); vG = 0.5 + aSeed.z; }`;
  const DUST_FS = `precision highp float; uniform vec3 uCol; uniform float uAmt; uniform vec3 uSun; varying float vA; varying float vG;
    void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0; float a = (1.0 - r); if (a <= 0.0) discard;
      float tw = 0.65 + 0.35 * sin(vG * 40.0 + uSun.x); gl_FragColor = vec4(uCol * (1.0 + vG * 1.2) * tw, a * a * vA * uAmt); }`;
  const RAIN_VS = `uniform vec3 uCam; uniform float uTime; uniform float uAmt; attribute vec3 aSeed; attribute float aEnd; varying float vA;
    void main(){ vec3 box = vec3(44.0, 26.0, 44.0); float sp = 24.0 + aSeed.x * 8.0;
      vec3 p = vec3(aSeed.x * 7.0, aSeed.y, aSeed.z * 5.0) * box; p.y -= uTime * sp; p.x += uTime * 3.0;
      p = mod(p - uCam + box * 0.5, box) - box * 0.5; vec3 w = uCam + p;
      vec3 dir = normalize(vec3(3.0, -sp, 0.0)); w -= dir * aEnd * 0.9;
      vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv;
      vA = (1.0 - aEnd * 0.9) * (1.0 - smoothstep(14.0, 22.0, length(p))) * step(aSeed.z * 0.0 + fract(aSeed.x * 91.7), uAmt); }`;
  const RAIN_FS = `precision highp float; uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA * 0.5); }`;

  /* ---------- tiny helpers ---------- */
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const qScene = new T.Scene(), qCam = new T.Camera(), qMesh = new T.Mesh(tri, null); qMesh.frustumCulled = false; qScene.add(qMesh);
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const vn = (t) => { const i = Math.floor(t), f = t - i, h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; const u = f * f * (3 - 2 * f); return (h(i) * (1 - u) + h(i + 1) * u) * 2 - 1; };
  const sm = (fs, vs, uniforms, defines) => new T.ShaderMaterial({ vertexShader: vs || FS_QUAD, fragmentShader: fs, uniforms, defines: defines || {}, depthTest: false, depthWrite: false });

  cine.disable = () => { cine.on = false; cine.pbr = false; };
  cine.mb = (function () { try { return localStorage.getItem('arcadia.mb') !== '0'; } catch (e) { return true; } })();
  cine.setMB = function (v) { cine.mb = !!v; try { localStorage.setItem('arcadia.mb', v ? '1' : '0'); } catch (e) { } const b = document.getElementById('mbBtn'); if (b) b.textContent = 'Motion blur: ' + (cine.mb ? 'On' : 'Off'); };
  cine.uWet = { value: 0 }; cine.uNight = { value: 0 };

  /* called once by initGfx after the renderer exists */
  cine.init = function (renderer, scene, camera, Q) {
    cine.on = false; cine.fail = '';
    if (!Q.fx || !renderer.capabilities.isWebGL2) { cine.pbr = !!Q.fx; return null; }
    const gl = renderer.getContext();
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { cine.fail = 'no float targets'; return null; }
    const fx = Q.fx, hiq = fx >= 2;
    const mkRT = (w, h, depth, samples) => {
      const rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true, samples: samples || 0, generateMipmaps: false });
      rt.texture.colorSpace = T.LinearSRGBColorSpace;
      if (depth) { rt.depthTexture = new T.DepthTexture(w, h); rt.depthTexture.type = T.UnsignedIntType; rt.depthTexture.format = T.DepthFormat; rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.NearestFilter; }
      return rt;
    };
    const LV = fx >= 2 ? 5 : 4;
    const st = { w: 0, h: 0, scene: null, down: [], up: [] };
    const U = {
      bright: { tSrc: { value: null }, uTexel: { value: new T.Vector2() }, uThr: { value: 1.1 }, uKnee: { value: 0.5 } },
      down: { tSrc: { value: null }, uTexel: { value: new T.Vector2() } },
      up: { tSrc: { value: null }, tPrev: { value: null }, uTexel: { value: new T.Vector2() }, uMix: { value: 1 } },
      comp: {
        tScene: { value: null }, tDepth: { value: null }, tBloom: { value: null }, uRes: { value: new T.Vector2() }, uInvVP: { value: new T.Matrix4() }, uVP: { value: new T.Matrix4() }, uPrevVP: { value: new T.Matrix4() },
        uCam: { value: new T.Vector3() }, uNF: { value: new T.Vector2(0.2, 1800) }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color() }, uSunUv: { value: new T.Vector2(0.5, 0.5) }, uSunVis: { value: 0 },
        uHor: { value: new T.Color() }, uZen: { value: new T.Color() }, uFog: { value: new T.Color() }, uFogN: { value: 60 }, uFogF: { value: 260 },
        uExp: { value: 1 }, uNight: cine.uNight, uWet: cine.uWet, uBloomK: { value: 0.45 }, uMB: { value: 0 }, uBaseVP: { value: new T.Matrix4() }, uFocus: { value: new T.Vector4(0, 0, 0, 4) }, uTime: { value: 0 }, uDayF: { value: 1 },
      },
    };
    const mBright = sm(BRIGHT, null, U.bright), mDown = sm(DOWN, null, U.down), mUp = sm(UP, null, U.up);
    const off = G.cinemaOff || '', cdef = {}; if (fx === 2) cdef.FXAA = 1; if (fx >= 2 && !/ssr/.test(off)) cdef.SSR = fx >= 3 ? 22 : 14; if (fx >= 2 && !/rays/.test(off)) cdef.RAYS = fx >= 3 ? 20 : 12; if (fx >= 2 && !/mb/.test(off)) cdef.MB = fx >= 3 ? 8 : 5;
    const mComp = sm(COMP, null, U.comp, cdef);
    const pass = (mat, target) => { qMesh.material = mat; renderer.setRenderTarget(target); renderer.render(qScene, qCam); };

    /* particles */
    const mkSeed = (n, two) => { const a = new Float32Array(n * (two ? 6 : 3)); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < (two ? 2 : 1); k++) { a.set([x, y, z], (i * (two ? 2 : 1) + k) * 3); } } return a; };
    const nd = fx >= 2 ? 420 : 220, nr = fx >= 2 ? 1800 : 900;
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(nd * 3), 3)); dg.setAttribute('aSeed', new T.Float32BufferAttribute(mkSeed(nd), 3));
    const dU = { uCam: { value: camera.position }, uTime: { value: 0 }, uSize: { value: 0.05 }, uCol: { value: new T.Color(1, 0.95, 0.8) }, uAmt: { value: 0.6 }, uSun: { value: new T.Vector3() } };
    const dust = new T.Points(dg, new T.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: dU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    dust.frustumCulled = false; dust.renderOrder = 20; dust.userData.noPBR = true;
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(nr * 2 * 3), 3)); rg.setAttribute('aSeed', new T.Float32BufferAttribute(mkSeed(nr, true), 3));
    const ends = new Float32Array(nr * 2); for (let i = 0; i < nr; i++) ends[i * 2 + 1] = 1; rg.setAttribute('aEnd', new T.Float32BufferAttribute(ends, 1));
    const rU = { uCam: { value: camera.position }, uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new T.Color(0.55, 0.62, 0.72) } };
    const rain = new T.LineSegments(rg, new T.ShaderMaterial({ vertexShader: RAIN_VS, fragmentShader: RAIN_FS, uniforms: rU, transparent: true, depthWrite: false, fog: false }));
    rain.frustumCulled = false; rain.renderOrder = 21; rain.visible = false; scene.add(dust, rain);

    const size = () => {
      const v = renderer.getDrawingBufferSize(new T.Vector2()), w = Math.max(2, v.x | 0), h = Math.max(2, v.y | 0);
      if (st.w === w && st.h === h) return;
      st.w = w; st.h = h;
      [st.scene, ...st.down, ...st.up].forEach(r => r && r.dispose());
      st.scene = mkRT(w, h, true, fx >= 3 && Q.aa ? 4 : 0); st.down = []; st.up = [];
      let cw = w, ch = h;
      for (let i = 0; i < LV; i++) { cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1); st.down.push(mkRT(cw, ch, false)); st.up.push(mkRT(cw, ch, false)); }
      U.comp.uRes.value.set(w, h);
    };

    const tmpV = new T.Vector3(), vp = new T.Matrix4(), prevVP = new T.Matrix4(), baseVP = new T.Matrix4(), prevQ = new T.Quaternion(), lastPos = new T.Vector3(), basePos = new T.Vector3(), baseQ = new T.Quaternion(), qz = new T.Quaternion(), ez = new T.Vector3(0, 0, 1);
    let first = true, lastT = performance.now(), clock = 0, frames = 0, spd = 0, checked = false, weatherT = 40 + Math.random() * 60, rainTarget = 0;

    const comp = {
      setSize() { },
      render() {
        const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now; clock += dt;
        size();
        /* weather: occasional rain showers, purely visual */
        weatherT -= dt; if (weatherT <= 0) { rainTarget = rainTarget > 0 ? 0 : (Math.random() < 0.55 ? 0.4 + Math.random() * 0.6 : 0); weatherT = rainTarget > 0 ? 60 + Math.random() * 70 : 80 + Math.random() * 140; }
        if (G.forceRain !== undefined) rainTarget = G.forceRain;
        cine.rain += (rainTarget - cine.rain) * Math.min(1, dt * 0.25);
        cine.wet += ((rainTarget > 0 ? 1 : 0) * Math.min(1, cine.rain * 2.2) - cine.wet) * Math.min(1, dt * (rainTarget > 0 ? 0.5 : 0.04));
        if (G.regions) { cine.rain = G.regions.now.rain; cine.wet = G.regions.now.wet; }   // the weather where the player is
        cine.uWet.value = cine.wet; cine.uNight.value = G.night || 0;
        rain.visible = cine.rain > 0.03; rU.uAmt.value = Math.min(1, cine.rain); rU.uTime.value = clock;
        dU.uTime.value = clock; const dayF = G.dayF === undefined ? 1 : G.dayF;
        dU.uCol.value.copy(G.skyU.uSunColor.value).multiplyScalar(0.45 * dayF + 0.12); dU.uAmt.value = (0.25 + 0.5 * dayF) * (1 - cine.wet * 0.8); dU.uSun.value.set(clock, 0, 0);
        rU.uCol.value.copy(G.skyU.uHorizon.value).multiplyScalar(1.4).lerp(tmpC.set(0.3, 0.35, 0.42), 0.35);

        /* handheld camera: smooth noise sway that grows with speed, plus the game's own hit shake */
        basePos.copy(camera.position); baseQ.copy(camera.quaternion);
        const moved2 = basePos.distanceToSquared(lastPos), mv = Math.sqrt(moved2) / Math.max(dt, 1e-3); lastPos.copy(basePos); spd += (Math.min(mv, 60) - spd) * Math.min(1, dt * 3);
        const amp = 0.0016 + Math.min(spd, 40) * 0.00006 + Math.min(G.shakeAmt || 0, 0.6) * 0.02;
        camera.updateMatrixWorld(true); baseVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        const dq = Math.abs(baseQ.dot(prevQ));
        camera.position.x += vn(clock * 1.7) * amp * 6; camera.position.y += vn(clock * 2.1 + 9) * amp * 5;
        qz.setFromAxisAngle(ez, vn(clock * 1.3 + 3) * amp * 1.6); camera.quaternion.multiply(qz);
        camera.updateMatrixWorld(true);
        const cut = moved2 > 100 || dq < 0.985 || dt > 0.09 || first;

        const pr = camera.projectionMatrix; vp.multiplyMatrices(pr, camera.matrixWorldInverse);
        const c = U.comp; c.uVP.value.copy(vp); c.uInvVP.value.copy(vp).invert();
        c.uPrevVP.value.copy(first ? baseVP : prevVP); prevVP.copy(baseVP); prevQ.copy(baseQ);
        c.uCam.value.copy(camera.position); c.uNF.value.set(camera.near, camera.far); c.uTime.value = clock % 1000;
        const sd = G.sunDir || tmpV.set(0, 1, 0); c.uSunDir.value.copy(sd);
        c.uSunCol.value.copy(G.skyU.uSunColor.value).multiplyScalar(1.2);
        tmpV.copy(camera.position).addScaledVector(sd, 1000).applyMatrix4(vp);
        const fwd = camera.getWorldDirection(tmpD).dot(sd);
        c.uSunUv.value.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5);
        c.uSunVis.value = smooth(0.0, 0.35, fwd) * smooth(-0.05, 0.12, sd.y) * (1 - cine.wet * 0.7);
        c.uHor.value.copy(G.skyU.uHorizon.value); c.uZen.value.copy(G.skyU.uZenith.value); c.uFog.value.copy(scene.fog.color);
        c.uExp.value = renderer.toneMappingExposure * (1.0 + 0.1 * (G.night || 0)); c.uDayF.value = dayF;
        c.uBloomK.value = 0.42 + 0.25 * (G.night || 0);
        c.uMB.value = (hiq && cine.mb && !cut) ? Math.min(1, Math.max(0.1, 0.0083 / Math.max(dt, 1e-3))) * 0.9 : 0;
        c.uBaseVP.value.copy(baseVP); const fp = G.focus || camera.position; c.uFocus.value.set(fp.x, fp.y + 1, fp.z, G.focusR || 4);
        U.bright.uThr.value = 1.05 - 0.3 * (G.night || 0);

        /* 1. scene into the HDR target */
        renderer.setRenderTarget(st.scene); renderer.clear(); renderer.render(scene, camera);
        camera.position.copy(basePos); camera.quaternion.copy(baseQ); camera.updateMatrixWorld(true);
        /* 2. bloom chain */
        U.bright.tSrc.value = st.scene.texture; U.bright.uTexel.value.set(1 / st.w, 1 / st.h); pass(mBright, st.down[0]);
        for (let i = 1; i < LV; i++) { U.down.tSrc.value = st.down[i - 1].texture; U.down.uTexel.value.set(1 / st.down[i - 1].width, 1 / st.down[i - 1].height); pass(mDown, st.down[i]); }
        for (let i = LV - 1; i >= 0; i--) {
          U.up.tSrc.value = st.down[i].texture; U.up.tPrev.value = i === LV - 1 ? st.down[i].texture : st.up[i + 1].texture;
          U.up.uMix.value = i === LV - 1 ? 0 : 0.9; U.up.uTexel.value.set(1 / st.down[i].width, 1 / st.down[i].height);
          if (i === LV - 1) { U.up.tPrev.value = st.down[i].texture; U.up.uMix.value = 0; }
          pass(mUp, st.up[i]);
        }
        /* 3. composite to the screen */
        c.tScene.value = st.scene.texture; c.tDepth.value = st.scene.depthTexture; c.tBloom.value = st.up[0].texture;
        pass(mComp, null);
        first = false; frames++;
        if (cine.on && (frames === 3 || frames % 240 === 0)) verify();
      },
    };
    const tmpC = new T.Color(), tmpD = new T.Vector3();

    /* make sure every shader really compiled; if not, hand control back to the plain renderer */
    function verify() {
      let bad = '';
      for (const p of renderer.info.programs || []) { const dg = p.diagnostics; if (dg && dg.runnable === false) { bad = (dg.fragmentShader && dg.fragmentShader.log || dg.vertexShader && dg.vertexShader.log || dg.programLog || 'link error').slice(0, 300); if (/cin\d/.test(p.cacheKey || '') || true) break; } }
      if (!bad) return;
      cine.fail = bad; console.warn('[cinema] shader problem, falling back:', bad);
      cine.disable();
    }
    cine.disable = function () {
      cine.on = false; cine.pbr = false; G.composer = null; scene.remove(dust, rain);
      renderer.setRenderTarget(null);
      scene.traverse(o => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { x.needsUpdate = true; }); });
    };
    cine.on = true;
    return comp;
  };

  /* quick self test used once at start: compile a standard material with the patch so a typo can't blank the game */
  cine.preflight = function (renderer, scene, camera) {
    try {
      const s = new T.Scene(), g = new T.BoxGeometry(1, 1, 1);
      const flat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }), plain = new T.MeshStandardMaterial({ color: 0x888888 });
      const inst = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.5 }), 2);
      g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(24 * 3).fill(1), 3));
      s.add(new T.Mesh(g, flat), new T.Mesh(g, plain), inst, new T.HemisphereLight(), new T.DirectionalLight());
      renderer.compile(s, camera);
      for (const p of renderer.info.programs || []) { const dg = p.diagnostics; if (dg && dg.runnable === false) { cine.fail = (dg.fragmentShader && dg.fragmentShader.log || dg.programLog || 'compile').slice(0, 300); return false; } }
      [flat, plain, inst.material, g].forEach(x => x.dispose());
      return true;
    } catch (e) { cine.fail = String(e); return false; }
  };
})();
