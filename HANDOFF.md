# HANDOFF — live resume pointer
- Phase 0: DONE, v0.40.0. Phase 1: DONE, v0.41.0.
- Phase 2 CLAIMED (acct-0101-0527-p4x1): task 3 exclusion done for buildings, plants and rails (audit: G.manager.building.auditRoads() == []). NEXT: task 1 world expansion (WORLD_R 950 -> about 3000 in core.js/game.js/city.js, biomes in terrainRaw, minimap/map scale via G.WR), then task 2 roads (towns, interchanges, bridges, tunnels).
- Headless test: serve site/ with python http.server, playwright chromium-headless-shell with swiftshader flags, load games/openworld.html, G.rig.load()+G.packs.load() then G.start('low',true).
- Note: ring traffic in city.js (~line 654) drives an analytic circle of radius a.r around (0,150); the ring highway polyline must stay a circle until traffic reads the polyline. hud.js forces #mini to 132x96 (Phase 10).
