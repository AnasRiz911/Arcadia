# HANDOFF — live resume pointer
- Phases 0, 1, 2: DONE (v0.42.0).
- Phase 3 HANDOFF (acct-0101-1015-m7b1): task 4 military.js done (fence, 2 clearance gates, towers, barracks, patrol trucks; headless: fence blocks, gate shut at lvl1, opens at lvl5). Next: Phase 3 gate tests (crossing block, boat buoyancy, aircraft loop), progress table, v0.43.0
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
