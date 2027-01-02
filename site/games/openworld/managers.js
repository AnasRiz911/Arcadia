'use strict';
/* Arcadia Wilds: ArcadiaWorldManager.
   One coordinator owns eight thin managers. Each manager wraps the module that already does the work
   (world.js, core.js, city.js + lanes.js, env.js + cinema.js, districts.js, nav.js ...) behind one
   documented contract, so later phases can replace a module without touching its callers:

     init(api)           called once from G.start, after the game objects exist
     update(dt, ctx)     advance this system; ctx = { P, px, pz, cam, budgetMs }
     dispose()           release what the manager itself owns (returns true when it did something)
     getState()          small plain object for the debug overlay, save code and tests
     ...queries          see each manager below

   The adapters look the wrapped module up when they are called, never when this file loads, so the
   script can sit right after core.js. Contracts are also written out in ARCADIA_PROGRESS.md. */
(function () {
  const M = G.manager = {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const prof = name => { const P = G.prof; if (!P || !P.on) return null; const t = P.s(); return () => P.e(name, t); };
  const timed = (name, fn) => { const done = prof(name); const r = fn(); if (done) done(); return r; };

  /* ---------- 1. world streaming: chunk loading and unloading around the player ---------- */
  M.streaming = {
    module: 'world.js',
    init() { return !!G.world; },
    update(dt, c) { return G.world ? timed('world', () => G.world.update(c.px, c.pz, c.budgetMs == null ? 4 : c.budgetMs)) : 0; },   // chunks still queued
    dispose() { if (!G.world) return false; G.world.reset(); return true; },
    /* colliders (trunks, boulders) near a point, and a push-out for a circle against them */
    eachCollider: (x, z, fn) => G.world && G.world.eachCol(x, z, fn),
    collide: (pos, r) => G.world && G.world.collide(pos, r),
    getState() { const w = G.world; return { chunks: w ? w.chunks.size : 0, radius: G.Q ? G.Q.R : 0, chunkSize: G.CHUNK }; },
  };

  /* ---------- 2. terrain: heights, slope, surface type ---------- */
  M.terrain = {
    module: 'core.js',
    init() { return typeof G.terrainH === 'function'; },
    update() { },                                           // terrain is a pure function of (x, z); nothing to advance
    dispose() { return false; },
    heightAt: (x, z) => G.terrainH(x, z),                   // cached 2 m lattice
    exactHeightAt: (x, z) => G.terrainRaw(x, z),
    slopeAt: (x, z) => G.slopeAt(x, z),
    distanceToRoad: (x, z) => G.roadD(x, z),
    isWater: (x, z) => G.terrainH(x, z) < 0,
    /* 'water' | 'road' | 'sand' | 'forest' | 'grass' | 'rock' */
    surfaceAt(x, z) {
      const h = G.terrainH(x, z);
      if (h < -0.2) return 'water';
      if (G.roadD(x, z) < 4) return 'road';
      if (h < 1.6) return 'sand';
      if (G.slopeAt(x, z) > 0.75) return 'rock';
      return typeof forestAt === 'function' && forestAt(x, z) > 0.55 ? 'forest' : 'grass';
    },
    moistureAt: (x, z) => typeof moistAt === 'function' ? moistAt(x, z) : 0.5,
    forestAt: (x, z) => typeof forestAt === 'function' ? forestAt(x, z) : 0,
    getState: () => ({ terrainCalls: G.terrainCalls || 0, worldRadius: WORLD_R }),
  };

  /* ---------- 3. traffic: cars, lane graph, police ---------- */
  M.traffic = {
    module: 'city.js + lanes.js',
    init() { return !!G.lanes; },
    /* city.js runs cars, police and pedestrians in one loop; it is stepped here so the order is owned by the coordinator */
    update(dt) { if (G.city) timed('city', () => G.city.update(dt)); },
    dispose() { return false; },
    chased: () => !!(G.city && G.city.chased()),
    wanted: () => G.city && G.city.wanted ? G.city.wanted() : 0,
    ride: () => G.city && G.city.ride(),
    /* lane graph: a road route between two points, and the next bend on it */
    route: (cx, cz, a, b) => G.lanes.route(cx, cz, a, b),
    nextTurn: pts => G.lanes.next(pts),
    joinLane: (...a) => G.lanes.join(...a),
    stepLane: (n, d, rnd) => G.lanes.step(n, d, rnd),
    cars: () => (G.city && G.city.cars) || [],
    getState() { const c = this.cars(); return { cars: c.length, police: c.filter(v => v.type === 'police').length, wanted: this.wanted(), chased: this.chased() }; },
  };

  /* ---------- 4. NPCs: pedestrians, officers, soldiers ---------- */
  M.npc = {
    module: 'city.js (units)',
    init() { return !!G.city && !!G.city.units; },
    update() { },                                           // units are stepped inside the traffic loop (same function); see ARCADIA_PROGRESS.md, Phase 6
    dispose() { return false; },
    units: () => (G.city && G.city.units) || [],
    near(x, z, r, kind) { const r2 = r * r; return this.units().filter(u => !u.dead && (!kind || u.kind === kind) && (u.pos.x - x) ** 2 + (u.pos.z - z) ** 2 < r2); },
    audit: () => G.city && G.city.audit && G.city.audit(),   // { units inside solid boxes, overlapping pairs }
    getState() { const u = this.units(); return { alive: u.filter(x => !x.dead).length, peds: u.filter(x => x.kind === 'ped' && !x.dead).length }; },
  };

  /* ---------- 5. weather: rain, wetness, wind, visibility ---------- */
  M.weather = {
    module: 'env.js + cinema.js',
    init() { return !!G.env; },
    update(dt) { if (G.env) G.env.update(dt); if (G.regions) G.regions.update(dt); },   // clock, sky, then regional weather over it
    dispose() { return false; },
    /* { wet 0..1, rain 0..1, night 0..1, day 0..1, hour 0..24 } */
    state() { const c = G.cinema || {}; return { wet: c.wet || 0, rain: c.rain || 0, night: G.night || 0, day: G.dayF || 0, hour: G.time || 0 }; },
    /* what the ground is like at (x, z): one answer for handling, audio and shading. Global today, regional in Phase 5. */
    getSurfaceCondition(x, z) { if (G.regions) return G.regions.at(x, z); const s = this.state(); return { wet: s.wet, mud: 0, puddle: 0, grip: 1 - 0.3 * s.wet, rain: s.rain }; },
    grip(x, z) { return this.getSurfaceCondition(x, z).grip; },
    setRain(on) { G.forceRain = on === null || on === undefined ? undefined : on ? 1 : 0; },
    getState() { return this.state(); },
  };

  /* ---------- 6. transport: trains, airport, boats, aircraft hooks ---------- */
  M.transport = {
    module: 'districts.js',
    init() { return !!G.districts && !!G.rail && !!G.marine && !!G.airport; },
    update(dt, c) {
      if (!G.districts) return;
      if (!this.railBuilt && G.districts.built) this.railBuilt = G.rail.build(G.scene);
      if (!this.marineBuilt && G.districts.built) this.marineBuilt = G.marine.build(G.scene);
      if (!this.estatesBuilt && this.marineBuilt) this.estatesBuilt = G.estates.build(G.scene);
      if (this.estatesBuilt) G.estates.update();
      G.prompts.update(dt);
      if (!this.airportBuilt && G.districts.built) this.airportBuilt = G.airport.build(G.scene);
      timed('rig+dist', () => { G.districts.update(dt, c.cam); G.rail.update(dt, c.cam); G.marine.update(dt, c.cam); G.airport.update(dt, c.cam); });
    },
    dispose() { return false; },
    ready: () => !!(G.districts && G.districts.built),
    getState() { return { districtsBuilt: this.ready(), rail: G.rail ? G.rail.getState() : null, marine: G.marine ? G.marine.getState() : null, airport: G.airport ? G.airport.getState() : null }; },
  };

  /* ---------- 7. buildings: solid boxes, posts, placement checks ---------- */
  M.building = {
    module: 'city.js (boxes) + knock.js',
    init() { return !!G.city && !!G.city.boxes; },
    update() { },                                           // static; knockable props are stepped by city.js through G.knock
    dispose() { return false; },
    boxes: () => (G.city && G.city.boxes) || [],
    posts: () => (G.city && G.city.posts) || [],
    /* true when a point (with y) is inside a building volume */
    blocked: p => !!(G.city && G.city.blocked(p)),
    /* buildings whose footprint is within r of (x, z) */
    near(x, z, r) { return this.boxes().filter(b => Math.abs(b.x - x) < b.w + r && Math.abs(b.z - z) < b.d + r); },
    /* a spot is free when it is not inside a box and not on water */
    isFree(x, z, r = 1) { return !this.near(x, z, r).length && !M.terrain.isWater(x, z); },
    /* Phase 2 exclusion audit: solid volumes whose footprint (centre and four corners) sits on a drivable road surface.
       Roundabout centre islands and the moving train are intended and skipped. */
    auditRoads() {
      const isle = b => (G.RB || []).some(([x, z]) => Math.abs(b.x - x) < 1 && Math.abs(b.z - z) < 1), bad = [];
      for (const b of this.boxes()) {
        if (b.deck || b.barrier || b.top < 3 || isle(b) || (b.w === 1.4 && b.d > 8)) continue;   // deck: flyover rails and piers are part of the structure
        let inside = 0; for (const [a, c] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (G.roadD(b.x + a * b.w, b.z + c * b.d) < -0.5) inside++;
        if (inside) bad.push({ x: Math.round(b.x), z: Math.round(b.z), w: b.w, d: b.d, inside });
      }
      return bad;
    },
    getState() { return { boxes: this.boxes().length, posts: this.posts().length }; },
  };

  /* ---------- 8. navigation: waypoint, road route, turn prompts, maps ---------- */
  M.navigation = {
    module: 'nav.js + lanes.js',
    init() { return !!G.nav; },
    update() { },                                           // nav.js redraws on its own timer while the map is open
    dispose() { return false; },
    setTarget(p) { G.nav.set(p); },                          // null clears
    showMap(on) { G.nav.show(on); },
    routeTo(from, to, cx = 0, cz = 260) { return G.lanes.route(cx, cz, from, to); },
    nextTurn: pts => G.lanes.next(pts),
    drawMini(ctx, s, W) { G.city.mini(ctx, s, W); if (G.nav) G.nav.mini(ctx, s, W); },
    getState() { return { hasTarget: !!(G.nav && G.nav.target && G.nav.target()) }; },
  };

  const ORDER = ['terrain', 'building', 'weather', 'npc', 'traffic', 'transport', 'navigation', 'streaming'];
  M.names = ORDER;
  M.ready = false;

  /* one-time setup from G.start: returns the names of modules that are missing */
  M.init = function (api) {
    const missing = ORDER.filter(n => { try { return !M[n].init(api); } catch (e) { console.error('manager init', n, e); return true; } });
    M.ready = true; M.missing = missing; return missing;
  };

  /* One simulation step in the order the game always used:
       traffic/npc (city.js) -> weather (env.js) -> ctx.between() (enemies, orbs, particles) -> streaming (world.js) -> transport.
     ctx = { P, cam, between, beforeStreaming } */
  M.update = function (dt, ctx) {
    const P = ctx.P, c = { P, px: P.pos.x, pz: P.pos.z, cam: ctx.cam, budgetMs: 4 };
    M.traffic.update(dt, c); M.npc.update(dt, c);
    const done = prof('env+misc'); M.weather.update(dt, c); if (ctx.between) ctx.between(dt); if (done) done();
    if (ctx.beforeStreaming) ctx.beforeStreaming(dt);
    M.streaming.update(dt, c);
    return c;
  };
  /* transport runs after the camera moved (it culls by camera position) */
  M.updateTransport = (dt, cam) => M.transport.update(dt, { cam });

  M.dispose = () => ORDER.map(n => M[n].dispose()).some(Boolean);
  M.getState = () => { const s = { ready: M.ready, missing: M.missing || [] }; for (const n of ORDER) { try { s[n] = M[n].getState(); } catch (e) { s[n] = { error: String(e) }; } } return s; };
})();
