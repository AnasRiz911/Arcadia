# HANDOFF — live resume pointer
- Phases 0, 1, 2: DONE (v0.42.0).
- Phase 4 HANDOFF (from acct-0101-1351-h2y6): walls stop cars; rear-end impact tested; per-class handling added (acceleration measured only). NEXT: lane traffic rules, police 1-5, head-on and side-on impact tests, then the Phase 4 gate and v0.44.0
- Phase 3 DONE: Phase 3 gate passed headless, v0.43.0. BLOCKED: real phone. Next OPEN: Phase 4
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
