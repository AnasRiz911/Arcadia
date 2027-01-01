# HANDOFF — live resume pointer
- Phases 0, 1, 2: DONE (v0.42.0).
- CLAIMED (acct-0101-0951-t6n1, takeover of acct-0101-1450-m4b8): Phase 3, task 3 (airport fence, gates, aircraft AI). Task 2 is done in marine.js. Task 1 railways is done in rail.js (railway line not yet drawn on the map).
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
