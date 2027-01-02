# HANDOFF — live resume pointer
- Phase 6 CLAIMED (acct-0102-0715-c8m4): starting task 1
- Phase 4 DONE: Phase 4 gate passed headless, v0.44.0. BLOCKED: real phone; bike/truck/bus/pickup classes and lower-detail meshes (not in supplied models). Next OPEN: Phase 5
- Phase 5 DONE: Phase 5 gate passed headless, v0.45.0. BLOCKED: real phone (frame rate). Next OPEN: Phase 6
- Phases 0, 1, 2: DONE (v0.42.0).
- Phase 4 HANDOFF (acct-0102-0421-r5c3): DONE+tested: classes from model size, traction-limited climbing (dry 178 m vs wet mud 48 m), airborne spin + landing damage + rollover (cliff test), traffic sleep >260 m, roundabout heading (slip 0.9->0.22 rad), grid cars stop at red, engine smoke. NEXT: Phase 4 remaining: roadworks/barrier + accident reactions for traffic (none exist yet, need props + obstacle handling), vehicle LOD/glass/lights/tyre/paint visuals (dents+engine smoke exist), bike/truck/bus/pickup classes BLOCKED (no models in supplied packs; compact/sedan/SUV/sports/large derived from car models), wet/mud slope needs Phase 5 weather (test used an override), pedestrian-yield + police sight-break re-run as gate, then ARCADIA_PROGRESS table, v0.44.0
- Phase 3 DONE: Phase 3 gate passed headless, v0.43.0. BLOCKED: real phone. Next OPEN: Phase 4
- Phase 3 notes: NPCs still use terrainH under the bridge; handle with boats. Ring traffic reads G.RING.
- Open: measure frame rate and memory on a real phone.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true). G.player and G.padIO give test access.
