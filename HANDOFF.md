# HANDOFF — live resume pointer
- Phases 0, 1, 2: DONE (v0.42.0).
- Phase 4 HANDOFF (acct-0101-1925-t6n1): arrest flow, crime detection, yielding, head-on/side-on tests done. NEXT: Phase 4 remaining: vehicle classes (bike/truck/bus and the rest), cliff flip test, slope/grip (wetness waits on Phase 5), damage/LOD visuals, distance-based traffic density, roundabout slip test, roadworks/accident/congestion reactions, grid-car signal test; then the gate and v0.44.0
- Phase 3 DONE: Phase 3 gate passed headless, v0.43.0. BLOCKED: real phone. Next OPEN: Phase 4
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
