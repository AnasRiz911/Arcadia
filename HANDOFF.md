# HANDOFF — live resume pointer
- Phase 0: DONE, v0.40.0. Phase 1: DONE, v0.41.0.
- Phase 2: HANDOFF (from acct-0101-0542-b7n2), last code commit b4aa9b1.
- Done: task 3 exclusion (G.manager.building.auditRoads() == []); task 1 size (WORLD_R 3000, terrain cache capped, map resized).
- DONE: desert, farmland, plateau, lakes, river, dam (core.js shapeRegions).
- NEXT: villages (flat pads + houses in city.js, outside road exclusion), then task 2 roads and bridges to desert, farms, plateau (needs a ramp), lakes and dam.
- Open: measure perf.js frame/memory on a real phone; document streaming radius (25 chunks of 96 m on Low) in ARCADIA_PROGRESS.md.
- Headless test: serve site/ with python http.server, playwright chromium with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true).
- Note: ring traffic in city.js drives an analytic circle of radius a.r around (0,150); keep the ring highway circular until traffic reads the polyline. hud.js forces #mini to 132x96 (Phase 10).
