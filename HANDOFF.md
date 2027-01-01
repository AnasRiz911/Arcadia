# HANDOFF — live resume pointer
- Phases 0, 1, 2: DONE (v0.42.0).
- CLAIMED (acct-0101-1010-46a2, takeover from acct-0101-1009-80fd which only pushed its claim): Phase 3 task 4 military base (military.js). Tasks 1-3 done (rail.js, marine.js, airport.js). Then gate tests + ARCADIA_PROGRESS Phase 3 table + version 0.43.0.
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
