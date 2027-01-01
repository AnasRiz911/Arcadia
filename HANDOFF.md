# HANDOFF — live resume pointer
- Phase 0: DONE, v0.40.0. Phase 1: DONE, v0.41.0.
- Phase 2: HANDOFF (from acct-0101-0542-v2k9), last code commit 142d6a7.
- Done: task 3 exclusion (G.manager.building.auditRoads() == []); task 1 size (WORLD_R 3000, terrain cache capped, map resized).
- DONE: desert, farmland, plateau, lakes, river, dam (core.js shapeRegions).
- DONE: villages (G.VILLAGES in core.js, houses in city.js; they reuse urban shopfronts).
- NEXT: task 2: roads from the highway ring to the three villages (G.VILLAGES), plateau ramp, lake and dam, with bridges over the river.
- Open: measure perf.js frame/memory on a real phone; document streaming radius (25 chunks of 96 m on Low) in ARCADIA_PROGRESS.md.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true).
- Note: ring traffic in city.js drives an analytic circle of radius a.r around (0,150); keep the ring highway circular until traffic reads the polyline. hud.js forces #mini to 132x96 (Phase 10).
