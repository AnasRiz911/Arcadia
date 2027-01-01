'use strict';
/* Arcadia Wilds: shared maths, noise and the terrain function. Plain script, no modules (the app loads games from file://). */
const G = window.G = { VERSION: '1.0', time: 8.5, ents: [], loot: [], fx: {}, ui: {}, world: null, player: null };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }

/* ---- 2D simplex noise ---- */
const SEED = 20261219;
const perm = new Uint8Array(512);
(function () { const p = new Uint8Array(256), r = mulberry32(SEED); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; })();
const GX = [1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0], GY = [1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1];
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
function noise2(xin, yin) {
  const s = (xin + yin) * F2, i = Math.floor(xin + s), j = Math.floor(yin + s), t = (i + j) * G2;
  const x0 = xin - (i - t), y0 = yin - (j - t), i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2, ii = i & 255, jj = j & 255;
  let n = 0, a = 0.5 - x0 * x0 - y0 * y0;
  if (a > 0) { const g = perm[ii + perm[jj]] % 12; a *= a; n += a * a * (GX[g] * x0 + GY[g] * y0); }
  a = 0.5 - x1 * x1 - y1 * y1;
  if (a > 0) { const g = perm[ii + i1 + perm[jj + j1]] % 12; a *= a; n += a * a * (GX[g] * x1 + GY[g] * y1); }
  a = 0.5 - x2 * x2 - y2 * y2;
  if (a > 0) { const g = perm[ii + 1 + perm[jj + 1]] % 12; a *= a; n += a * a * (GX[g] * x2 + GY[g] * y2); }
  return 70 * n;
}
function fbm(x, y, oct) { let sum = 0, amp = 1, f = 1, tot = 0; for (let i = 0; i < oct; i++) { sum += noise2(x * f, y * f) * amp; tot += amp; amp *= 0.5; f *= 2.03; } return sum / tot; }

/* ---- the world: one island in the sea (sea level is y = 0) ---- */
const WORLD_R = 3000;   // island radius in metres
/* flat ground for the city, airport (with its rail line), military base and old quarter: [x, z, halfWidth, halfDepth].
   The ring highway (radius 480 around 0,150) and its spurs must stay outside every zone: the audit in managers.js checks it. */
const VILLAGES = [[-1600, 300], [1700, 900], [-700, -1000]];   // farm, desert and lakeside villages
const ZONES = [[560, 450, 60, 38], [0, 260, 170, 170], [360, 80, 65, 190], [-335, 120, 90, 100], [-610, 225, 74, 52], ...VILLAGES.map(([x, z]) => [x, z, 55, 35])];
G.VILLAGES = VILLAGES; G.inZone = (x, z, m) => ZONES.some(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw + (m || 0) && Math.abs(z - cz) < hd + (m || 0));
/* road network: terrain is graded flat under every road, so none climbs a mountain */
const RING = { x: 0, z: 150, r: 480 }, HW = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; HW.push([RING.x + Math.cos(a) * RING.r, RING.z + Math.sin(a) * RING.r]); }
G.RING = RING;   // the ring road and its traffic both read this
const ROADS = [
  [[0, 8], [0, 100]], [[160, 180], [260, 120], [330, 80]], [[-160, 180], [-250, 150], [-320, 120]],
  [[0, 420], [40, 490], [130, 540], [180, 620], [120, 690]], [[330, 80], [240, -90], [60, -120], [0, 8], [-150, -40], [-320, 120]],
  [[745, 642], [777, 691], [1093, 842], [1150, 836]],   // desert service road: leaves and rejoins the highway
];
const HIGHWAYS = [HW, [[0, 420], [0, 630]], [[240, -90], [300, -142], [380.8, -142.2]], [[-150, -40], [-300, -36], [-443.5, -33.7]], [[60, -120], [0, -330]],
  // village highways: ring to farm (north of the old quarter), desert and lakeside
  [[-480, 150], [-560, 110], [-720, 110], [-1100, 220], [-1400, 300], [-1548, 300]],
  [[380.8, 442.2], [700, 620], [1200, 860], [1648, 900]],
  [[-240, -265.7], [-380, -520], [-520, -840], [-580, -1000], [-648, -1000]],
  [[0, -330], [100, -650], [200, -950], [200, -1620]],
  [[-580, -1000], [-710, -1100]],                                                // west lake shore
  [[100, -650], [500, -850], [800, -1000]],                                      // reservoir shore
  [[800, -1000], [1100, -750], [1470, -860], [1470, -1030]],
  [[1470, -860], [2000, -1050], [2000, -1200]], [[2000, -1365], [2000, -1480]]];  // both approaches to the river bridge                    // south end of the dam   // north road; the last leg ramps up the plateau
/* flyover interchange south of the dam: leave the north-south highway, climb over it and rejoin it. The deck runs east-west. */
const FLYOVER = { x0: 1380, x1: 1560, z: -945, y: 14, base: 7.5, ramp: 65, half: 5, links: [[[1470, -880], [1430, -885], [1380, -945]], [[1560, -945], [1530, -1005], [1470, -1015]]] };
ROADS.push(...FLYOVER.links, [[540, 531], [560, 488]]);   // the last one serves the industrial estate
/* main railway: farm village, the city's south side, desert village. rail.js draws and runs it. */
const RAILWAY = { path: [[-1580, 370], [-1420, 370], [-800, 430], [-450, 560], [450, 560], [800, 760], [1150, 960], [1440, 970], [1640, 970]],
  stations: [['FARM VILLAGE HALT', -1500, 370], ['CITY SOUTH', -120, 560], ['DESERT VILLAGE HALT', 1540, 970]] };
G.RAILWAY = RAILWAY;
const STREETS = [...[-20, 30, 80].map(z => [[-105, z], [105, z]]), ...[-58, 58].map(x => [[x, -45], [x, 105]])];
const SEGS = []; for (const [list, hw] of [[ROADS, 5], [HIGHWAYS, 10], [STREETS, 4.5]]) for (const r of list) for (let i = 1; i < r.length; i++) SEGS.push([...r[i - 1], ...r[i], hw]);
const RB = [[0, 630], [380.8, -142.2], [-443.5, -33.7], [0, -330], [-58, 30], [58, 30]]; G.RB = RB;
SEGS.push([FLYOVER.x0, FLYOVER.z, FLYOVER.x1, FLYOVER.z, FLYOVER.half + 1]);   // level ground and no plants under the deck
for (let i = 1; i < RAILWAY.path.length; i++) SEGS.push([...RAILWAY.path[i - 1], ...RAILWAY.path[i], 3.5]);   // graded flat, no plants or buildings
for (const [x, z] of RB) SEGS.push([x - 0.1, z, x + 0.1, z, Math.abs(x) === 58 ? 14 : 26]);
/* distance from the nearest road edge */
function roadD(x, z) { let m = 1e9; for (const [ax, az, bx, bz, w] of SEGS) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - w; if (d < m) m = d; } return m; }
Object.assign(G, { ROADS, HIGHWAYS, roadD });
/* every paved strip (streets, runways, lots) registers here, so plants and rocks can stay off all of them */
G.pavedSegs = [];
G.pave = (pts, width) => { for (let i = 0; i < pts.length - 1; i++) G.pavedSegs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width / 2]); };
G.paved = (x, z, margin) => {
  if (roadD(x, z) < margin) return true;
  for (const [ax, az, bx, bz, w] of G.pavedSegs) {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < w + margin) return true;
  }
  return false;
};
const TC = G.terrainCalls = { raw: 0, cached: 0 };
/* outer regions: all beyond about 900 m, so the city and its roads keep their old ground */
const LAKES = [[-900, -1300, 230], [1100, -1100, 260]];
const RIVER = [[1100, -1100], [1750, -1270], [2350, -1300], [3100, -1550]];
const DAM = [1420, -1184, 1.0, -0.26];   // centre x,z and the river's direction there
const blob = (x, z, cx, cz, r) => smooth(r, r * 0.65, Math.hypot(x - cx, z - cz) + noise2(x * 0.008, z * 0.008) * r * 0.18);
const dryAt = (x, z) => blob(x, z, 1700, 900, 750);
const farmAt = (x, z) => blob(x, z, -1600, 300, 600);
function shapeRegions(x, z, h) {
  const dry = dryAt(x, z); if (dry) h = lerp(h, 8 + Math.abs(noise2(x * 0.018, z * 0.009)) * 7, dry);
  const farm = farmAt(x, z); if (farm) h = lerp(h, 6.5, farm);
  const pl = blob(x, z, 200, -1750, 480); if (pl) h = lerp(h, 42, smooth(0.35, 0.65, pl));   // steep sides
  for (const [cx, cz, r] of LAKES) { const k = blob(x, z, cx, cz, r); if (k) h = lerp(h, -5, k); }
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, az] = RIVER[i], dx = RIVER[i + 1][0] - ax, dz = RIVER[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < 60) h = lerp(h, Math.min(h, -3.5), smooth(60, 24, d));
  }
  const along = (x - DAM[0]) * DAM[2] + (z - DAM[1]) * DAM[3], across = (z - DAM[1]) * DAM[2] - (x - DAM[0]) * DAM[3];
  if (Math.abs(along) < 30 && Math.abs(across) < 110) h = lerp(h, 16, smooth(16, 7, Math.abs(along / 1.033)) * smooth(110, 80, Math.abs(across)));
  return h;
}
function terrainRaw(x, z) {
  TC.raw++;
  const wx = x + noise2(x * 0.0021 + 5.3, z * 0.0021 - 2.1) * 140, wz = z + noise2(x * 0.0021 - 7.7, z * 0.0021 + 9.4) * 140;
  const d = Math.hypot(wx, wz) / WORLD_R, base = fbm(wx * 0.0024, wz * 0.0024, 5);
  const mask = smooth(1.02, 0.5, d + base * 0.22);
  let h = -14 + mask * (20 + base * 14);
  const rid = 1 - Math.abs(fbm(wx * 0.0034 + 40, wz * 0.0034 - 11, 5));
  const mt = smooth(0.52, 0.76, fbm(wx * 0.0017 - 30, wz * 0.0017 + 44, 3) * 0.5 + 0.5) * smooth(0.3, 0.7, mask);
  h += mt * Math.pow(rid, 2.5) * 118;
  h += fbm(x * 0.03, z * 0.03, 3) * 0.6 * mask + fbm(x * 0.012, z * 0.012, 3) * 4 * mask;
  h = shapeRegions(x, z, h);
  const sp = smooth(140, 30, Math.hypot(x, z));              // a gentle meadow around the start
  h = lerp(h, 7 + fbm(x * 0.01, z * 0.01, 2) * 1.2, sp);
  for (const [cx, cz, hw, hd] of ZONES) { const d = Math.hypot(Math.max(Math.abs(x - cx) - hw, 0), Math.max(Math.abs(z - cz) - hd, 0)); if (d < 70) h = lerp(h, 7.5, smooth(70, 0, d)); }
  const rd = roadD(x, z), reach = 14 + Math.abs(h - 7.5) * 1.5;
  if (z < -950 && z > -1720 && Math.abs(x - 200) < 90) {   // plateau ramp (about 6%): replaces the flat road grading here
    const ry = lerp(7.5, 42, clamp((-950 - z) / 600, 0, 1)), d = Math.abs(x - 200);
    h = lerp(h, ry, smooth(40 + Math.abs(h - ry) * 1.2, 16, d) * smooth(-1720, -1650, z));
  } else if (rd < reach) h = lerp(h, 7.5, smooth(reach, 5, rd));
  return h;
}
/* Cached height field: 2 m lattice (the same one the terrain mesh uses), 16x16-cell tiles built on demand, bilinear lookups.
   terrainRaw stays exact for building the mesh; everything that runs per frame uses terrainH. */
const TILE = 16, CELL = 2, tiles = new Map();
function tileOf(ix, iz) {
  const key = ix * 100003 + iz; let t = tiles.get(key);
  if (!t) { t = new Float32Array((TILE + 1) * (TILE + 1)); for (let j = 0; j <= TILE; j++) for (let i = 0; i <= TILE; i++) t[j * (TILE + 1) + i] = terrainRaw((ix * TILE + i) * CELL, (iz * TILE + j) * CELL); if (tiles.size > 2400) tiles.delete(tiles.keys().next().value); tiles.set(key, t); }
  if (tiles.size > 12000) tiles.delete(tiles.keys().next().value);   // oldest first, keeps memory flat on long drives
  return t;
}
/* river bridge: terrainH (what feet and wheels stand on) is the deck; naturalH (what the ground mesh shows) stays the river bed */
const BRIDGE = { x: 2000, z0: -1365, z1: -1200, y: 7.5, half: 10 };
function terrainH(x, z) { return Math.abs(x - BRIDGE.x) < BRIDGE.half && z > BRIDGE.z0 && z < BRIDGE.z1 ? BRIDGE.y : naturalH(x, z); }
/* height-aware ground: anyone well below the deck stands or swims on the river bed, not the bridge */
const deckY = x => lerp(FLYOVER.base, FLYOVER.y, clamp(Math.min(x - FLYOVER.x0, FLYOVER.x1 - x) / FLYOVER.ramp, 0, 1));
G.FLYOVER = FLYOVER; G.deckY = deckY;
G.groundAt = (x, z, y) => {
  if (x >= FLYOVER.x0 && x <= FLYOVER.x1 && Math.abs(z - FLYOVER.z) <= FLYOVER.half) { const d = deckY(x); if (y >= d - 1.5) return Math.max(d, terrainH(x, z)); }
  return y < BRIDGE.y - 1.5 ? naturalH(x, z) : terrainH(x, z);
};
function naturalH(x, z) {
  TC.cached++;
  const gx = x / CELL, gz = z / CELL, fx = Math.floor(gx), fz = Math.floor(gz), u = gx - fx, v = gz - fz;
  const ix = Math.floor(fx / TILE), iz = Math.floor(fz / TILE), t = tileOf(ix, iz), W = TILE + 1;
  const i = fx - ix * TILE, j = fz - iz * TILE;
  let a, b, c, d;
  if (i < TILE && j < TILE) { const k = j * W + i; a = t[k]; b = t[k + 1]; c = t[k + W]; d = t[k + W + 1]; }
  else { a = tileH(fx, fz); b = tileH(fx + 1, fz); c = tileH(fx, fz + 1); d = tileH(fx + 1, fz + 1); }
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
function tileH(fx, fz) { const ix = Math.floor(fx / TILE), iz = Math.floor(fz / TILE); return tileOf(ix, iz)[(fz - iz * TILE) * (TILE + 1) + (fx - ix * TILE)]; }
function slopeAt(x, z) { const e = 1.5; const dx = terrainH(x + e, z) - terrainH(x - e, z), dz = terrainH(x, z + e) - terrainH(x, z - e); return Math.hypot(dx, dz) / (2 * e); }
const moistAt = (x, z) => fbm(x * 0.004 + 100, z * 0.004 - 50, 3) * 0.5 + 0.5;
const forestAt = (x, z) => smooth(0.38, 0.62, fbm(x * 0.006 - 70, z * 0.006 + 20, 3) * 0.5 + 0.5) * (1 - dryAt(x, z)) * (1 - farmAt(x, z));
/* make sure every height tile covering a rectangle exists; stops when the time budget is spent and returns false */
function prefetchTiles(x0, z0, x1, z1, deadline) {
  const T2 = TILE * CELL;
  for (let iz = Math.floor(z0 / T2); iz <= Math.floor(z1 / T2); iz++) for (let ix = Math.floor(x0 / T2); ix <= Math.floor(x1 / T2); ix++) {
    if (tiles.has(ix * 100003 + iz)) continue; if (performance.now() > deadline) return false; tileOf(ix, iz);
  }
  return true;
}
G.prefetchTiles = prefetchTiles;
G.dryAt = dryAt; G.farmAt = farmAt; G.BRIDGE = BRIDGE; G.naturalH = naturalH; G.terrainH = terrainH; G.terrainRaw = terrainRaw; G.slopeAt = slopeAt;
if (typeof module !== 'undefined') module.exports = { terrainH, slopeAt, WORLD_R, fbm, noise2, forestAt, moistAt };
