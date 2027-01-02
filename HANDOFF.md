# HANDOFF — live resume pointer
- Phase 7 DONE (v0.47.0, headless). NEXT OPEN: Phase 8 (transport variety, radial quick selector, contextual prompts). BLOCKED: real phone.
- Phase 6 DONE (v0.46.0).
- Phase 4 DONE: Phase 4 gate passed headless, v0.44.0. BLOCKED: real phone; bike/truck/bus/pickup classes and lower-detail meshes (not in supplied models). Next OPEN: Phase 5
- Phase 5 DONE: Phase 5 gate passed headless, v0.45.0. BLOCKED: real phone (frame rate). Next OPEN: Phase 6
- Phases 0, 1, 2: DONE (v0.42.0).
- Phase 3 DONE: Phase 3 gate passed headless, v0.43.0. BLOCKED: real phone. Next OPEN: Phase 4
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
