# Arcadia Wilds — Progress Audit

Audited at v0.39.0 by session acct-0101-0432-k7q2 (Phase 0) from the real files in `site/games/openworld/`. Status: **Done / Partial / Missing / Broken**. Headless checks ran in Chrome with software GL, so they prove logic and wiring, not phone speed.

## Phase 0 task table

| Task | Status | Evidence |
| :--- | :--- | :--- |
| 1. Inspect html, all openworld JS, Kotlin app, version, changelog | Done | Read load order (`openworld.html`), public APIs of core/world/city/districts/lanes/nav/missions/env/game/audio/hud |
| 2. This file, mapping Phases 5–8 and 8–20 | Done | Tables below |
| 3. `managers.js` with `ArcadiaWorldManager` + 8 adapters | Done | `site/games/openworld/managers.js`, loaded right after `core.js` |
| 4. Route update and key queries through the manager | Done | `game.js` frame → `G.manager.update/updateTransport`; `G.manager.init()` in `G.start`; `city.js` tyre grip → `weather.grip`; `audio.js` → `traffic.ride/chased`; `missions.js` → `navigation.setTarget/showMap` |
| 5. Interface contracts documented | Done | Section "Manager contracts" |
| Syntax check (`node --check` on every non-bundle JS) | Done | all pass |
| Runtime check (headless Chrome, Low) | Done | `G.manager.getState()`: ready, `missing: []`, 25 chunks, 35 cars, 24 peds, 144 boxes; no page errors; `npc.audit()` → 0 units inside buildings, 0 overlapping cars |
| Android APK build | BLOCKED (local) | No Android SDK in this sandbox; built by GitHub Actions on push (result recorded in SESSION_HISTORY.md) |
| Real phone test | BLOCKED (no device) | |

## Feature audit (Phases 5–8 of the last plan)

| Item | Status | Where / note |
| :--- | :--- | :--- |
| Lane graph | Partial | `lanes.js`, 9×9 downtown grid only; no highways/roundabouts in the graph |
| Police chase | Partial | sight-based officers, patrol cars chase; no arrest/comply flow, no ramming/flanking |
| Wanted 1–5 | Done | `city.js` `crime()/wanted`, heat decay |
| Buoyancy | Done | ditched vehicles float ~3 s then sink (`physics.js`) |
| Flight physics | Partial | heli tilt flight done; plane thrust/lift/stall basic |
| Missions (delivery/taxi) + paid heal | Done | `missions.js`, city streets only |
| Economy | Partial | coins from jobs; no shops/repair/property spend |
| Audio | Done | `audio.js` engine, rotor, siren, rain |
| Weather | Partial | global rain + wetness (`cinema.js`), wet grip; not regional, no mud/puddle physics |
| GPS | Partial | `nav.js` + `lanes.js` route in the city only, turn prompts |
| Gamepad | Partial | `gamepad.js` fixed mapping, no rebinding, no analog triggers |
| Touch control layouts | Missing | one fixed layout |
| Key/gamepad rebinding | Missing | |
| Small-screen fit | Partial | not verified on 360×640 / 640×360 |
| Android Back/Exit | Partial | `arcadiaBack` toggles pause only; no layered back; real-device test BLOCKED |

## Master-plan Phases 8–20 (repo prompt-pack numbering)

| Phase | Status |
| :--- | :--- |
| 0 Architecture | Done (this phase) |
| 1 Controls/icons/rebinding/fit/back | Missing (see above) |
| 2 World expansion, biomes, highways | Partial — 950 m radius world, chunk streaming, one city, highways as polylines; no 10× expansion |
| 3 Railways, marine, airport, military | Partial — train on loop track, airport and military quarter props; no crossings/boats/ferries/airport AI |
| 4 Handling/traffic/police | Partial (see above) |
| 5 Regional weather | Partial |
| 6 Pedestrians | Partial — spawn audit clean, no schedules/crossings/panic |
| 7 Buildings/businesses/safe houses | Missing interactions (solid boxes only) |
| 8 Transport variety/radial wheel/prompts | Partial — cars, heli, plane, bikes; no wheel, single contextual prompt |
| 9 Cheat menu | Partial — `G.god` toggle only |
| 10 UI/menu/radar/loading | Broken — `hud.js` forces `#mini` to a 132×96 rectangle; competing style blocks; plain loading text |
| 11 World map & GPS | Partial |
| 12 FPS/Android optimisation | Partial — LOD, batching, tile cache done; no DRS, no lazy loading of ~24 MB bundles, 1% low not tracked |
| 13 QA | Missing |
| 14 Docs/release | Missing |

## Manager contracts

Every manager: `init(api) → bool`, `update(dt, ctx)`, `dispose() → bool`, `getState()`. `ctx = { P, px, pz, cam, budgetMs }`. Access: `G.manager.<name>`. `G.manager.update(dt, {P, cam, between, beforeStreaming})` runs traffic → npc → weather → `between` → `beforeStreaming` → streaming; `G.manager.updateTransport(dt, cam)` runs after the camera moves.

| Manager (`G.manager.`) | Wraps | Queries |
| :--- | :--- | :--- |
| `streaming` | `world.js` | `eachCollider(x,z,fn)`, `collide(pos,r)`; `dispose()` resets chunks |
| `terrain` | `core.js` | `heightAt`, `exactHeightAt`, `slopeAt`, `distanceToRoad`, `isWater`, `surfaceAt` → water/road/sand/rock/forest/grass, `moistureAt`, `forestAt` |
| `traffic` | `city.js`, `lanes.js` | `chased`, `wanted`, `ride`, `route`, `nextTurn`, `joinLane`, `stepLane`, `cars` |
| `npc` | `city.js` units | `units`, `near(x,z,r,kind)`, `audit` (update is a no-op: units step inside the traffic loop) |
| `weather` | `env.js`, `cinema.js` | `state`, `getSurfaceCondition(x,z)` → `{wet,mud,puddle,grip,rain}`, `grip`, `setRain` (global until Phase 5) |
| `transport` | `districts.js` | `ready` |
| `building` | `city.js` boxes, `knock.js` | `boxes`, `posts`, `blocked(p)`, `near`, `isFree` |
| `navigation` | `nav.js`, `lanes.js` | `setTarget`, `showMap`, `routeTo`, `nextTurn`, `drawMini` |

Known limits of this phase: `npc` and `traffic` still share one loop in `city.js`; `weather` is global; `mud`/`puddle` are 0 until Phase 5.

## Phase 1, task 6: Android Back/Exit (BLOCKED: needs a real phone)
Headless check passed: Controls panel -> map -> open pause menu -> resume, one step per Back.
Device steps: 1) Title screen, Back: leaves to the games list. 2) In game, Back: pause menu; Back again: resume.
3) Open the map, Back: map closes only. 4) Open Controls, Back: panel closes only. 5) Pause menu, "Exit to games": returns to the list.

## Phase 1 gate (acct-0101-0456-w9d4)
| Task | Status | Evidence |
| :--- | :--- | :--- |
| 1 Touch buttons, joystick, vehicle controls, layouts | Done | touchbtn.js, game.js, hud.js, nav.js wheel; headless touch tests |
| 2 Glyph library | Done (earlier session) | icons.js; PlayStation/Xbox live switching BLOCKED (needs real controllers) |
| 3 Rebinding | Done | controls.js; pad capture tested with mock pad |
| 4 Gamepad polish | Done in code | mock pad; real rumble BLOCKED (needs controller) |
| 5 Small screens | Done | HUD overlap and menu clipping checks at 360x640, 640x360, 915x412, 1024x768 |
| 6 Back/Exit | BLOCKED (needs real phone) | layered Back checked headless; steps above |

## Phase 2 world size (in progress)
Island radius 3000 m (was 950, about 10x area). Terrain streams in 96 m chunks; Low graphics uses streaming radius 2 (25 chunks). Height cache capped at 12000 tiles. Phone FPS and memory: not measured.

## Phase 2 gate (acct-0101-1430-h5k2); supersedes "Phase 2 world size (in progress)" and the Phase 2 row above
| Brief item | Status | Evidence / limit |
| :--- | :--- | :--- |
| 1 Streamed expansion | Done | Radius 3000 m (about 10x area), 96 m chunks, streaming radius 2 on Low (25 chunks) |
| 1 Biomes and districts | Done | core.js shapeRegions, G.VILLAGES, industrial estate in city.js |
| 1 Smooth elevation | Done | All 23 road polylines sampled every 2 m: no step over 0.35 m, none under 1 m height |
| 2 Highways, interchange, flyover, ramps, tunnel, bridge, toll, service road, roundabouts | Done | Flyover driven over and under headlessly; toll charge tested earlier |
| 2 Street furniture, markings, parking, crossings, signals | Done with limits | Signals and sidewalks are downtown only; parking is surface lots, no multi-storey |
| 3 Single source of truth | Done with limits | Map route graph and ring traffic read the road data; no AI traffic or lane direction on outer highways (Phase 4); downtown lane grid keeps its own constants |
| 3 Exclusion zones | Done | auditRoads() returns [] (flyover rails and piers marked as structure) |
| perf frame/memory | BLOCKED (needs real phone) | Headless Low, software GL, at start: 372 draw calls, 541k triangles, 111 MB JS heap. Not frame-rate evidence |
| Android APK | Built by the Release workflow on push | Result in SESSION_HISTORY.md |

## Phase 3
| Task | Status | Evidence / limit |
| :--- | :--- | :--- |
| 1 Railways | Done in headless tests | rail.js. Barriers tested through G.rail.blocks, not by watching a car stop. Line not drawn on the map. Phone not tested |
| 2 Water and marine | Done in headless tests | marine.js. Boats stay afloat; player boat stops at an obstacle (shore not isolated from docks) |
| 3 Airport | Done in headless tests | airport.js. Accelerated run: taxi in, park, taxi out |
| 4 Military base | Done in headless tests | military.js. Fence blocks on foot; gates shut at level 1, open at level 5. Vehicle impact untested |
| Gate | Passed headless | Crossings report blocking (a stopping car was not watched). Real phone: BLOCKED, no device |

## Phase 4 gate (acct-0102-0438-n6e2)
| Test | Result (headless only) |
| :--- | :--- |
| High-speed solid collision | Car stops head-on, no rotation |
| Cliff flip | Passed (acct-0102-0421-r5c3) |
| Roundabout turn | Passed (acct-0102-0421-r5c3) |
| Pedestrian yield | Traffic stops about 12 m short |
| Police sight-break escape | Level 1 cleared about 40 s after leaving the area (distance, not a wall) |
BLOCKED: real-phone check (no device); bike, truck, bus, pickup classes and lower-detail meshes (models not supplied). Arrest flow exists, not exercised in this session.

## Phase 5 gate (acct-0102-0451-v2h8)
| Task | Status (headless only) |
| :--- | :--- |
| Regional weather and blending | Done: regions.js; regions measured with different rain at the same time |
| Wet, puddles, mud, recovery, getSurfaceCondition | Done: grip 1.0 dry, 0.7 wet road, 0.4 mud; puddles on roads are faint |
| Wind, clouds, fog, light, vegetation | Done: uWind sway, overcast sky, finer grass, fewer forest rocks; path margins from Phase 2 |
| Real phone frame rate | BLOCKED: no device |

## Phase 6 — Pedestrians & Living-World AI (v0.46.0)
| Item | Status | Evidence |
|---|---|---|
| Spawn on pavements, parks, beaches; none in buildings or military area | Done | audit insideBuildings 0, military 0 |
| Zebra waiting and crossing | Done | 6 of 6 crossed, 0 off the zebra |
| Station and ferry waiting and boarding | Done | 1 passenger boarded train, 3 boarded ferry |
| Business visits, appearance variety, speed-matched walk, day/night | Done (visits are a pause facing the building) | night 8 of 18 nearby shown, day 18 of 18; visits not observed |
| Reactions: flee, duck, look, disperse | Done | gunfire via G.city.panic(): 2 duck, 2 flee; crash and police reactions not exercised |
| Pedestrians on road make traffic brake | Done (existing) | read in code, not tested |
| Population caps and LOD | Done | 24 low / 70 high downtown cap plus fixed groups (about 58 on Low); every 4th frame beyond 45 m |
| Real phone frame rate | BLOCKED | no device |

Open defect outside Phase 6: auditRoads() lists 9 colliders near the military base (x about -240) and airport (x 295); same result on b40a4b6.

## Phase 7 gate (acct-0102-0538-b3k9)
| Task | Status | Evidence / limit |
| :--- | :--- | :--- |
| 1 Variety | Done | estates.js (10 plots) plus existing towers, village homes, warehouses, boat house. No enterable interiors |
| 1 Grounding, signs, windows, night light | Done | Each new plot is checked for level, dry ground. Night glow not viewed on screen |
| 1 Nothing on road, rail, water, bridge | Done | auditRoads() []; rail 0; the only boxes over water are the bridge's own rails and piers |
| 2 Businesses | Done | Headless: food, repair bay, service station, dealer with display car |
| 3 Safe houses | Done | Headless: rest 8 h, heal, save, store a car, reload, take it out |
| Real phone | BLOCKED (no device) | Frame rate, touch and buttons untested |

## Phase 8 gate (acct-0102-1925-q4m7; tasks 2 and 3 built by acct-0102-1124-p8d2, checked again here)
| Task | Status | Evidence / files |
| :--- | :--- | :--- |
| 1a Car, SUV, police, emergency, military (tank, helicopter, jet), train, boat, ferry, aircraft | Done (earlier phases) | car classes from model size, `rail.js`, `marine.js`, `airport.js`, `military.js` |
| 1b Bus, truck, motorcycle, bicycle | Done | `transport.js` (no such models in the supplied packs, so built from primitives in the `G.makeCar` shape); drive test on open ground: top speed bus 23, truck 27, motorcycle 49, bicycle 8.6 m/s |
| 1c Controls and physics per class | Done | `city.js` HANDLING and MASS from `G.roadVeh`; two-wheelers bank into turns (lean capped 0.7 rad); contact radius follows vehicle size; wheel contact sized per vehicle in `physics.js` |
| 1d Collision | Done | motorcycle into a building at 25 m/s threw the rider and cost 28 hp; car-to-car contact radius from vehicle size |
| 1e Audio per class | Done | `audio.js`: motorcycle high pitch, bus and truck low rumble, bicycle silent |
| 1f Camera | Done | `game.js`: FOV widens up to +14 degrees with speed, chase lag on the road; `camDist` per class |
| 1g NPC use and spawns | Done | `variety()` in `city.js`: AI bus, truck, motorcycles and a cyclist on the block loops; parked motorcycles, bicycles, truck and bus near the start, placed clear of buildings |
| 2 Contextual pills | Done | `prompts.js`; verbs per class ("Ride motorcycle", "Drive bus"); pinned "Enter or exit vehicle" button removed (now only "Exit vehicle" while driving); Doors button hidden for vehicles without doors. On foot only Camera and Switch weapon remain |
| 3 Radial quick-wheel and transport card | Done | `wheel.js`; transport wedges come from the prompt list. New "Call taxi: 25 coins" entry spawns a cab close by |
| Real phone frame rate, touch feel, controller | BLOCKED | needs a physical phone and pad |
| Android build | Pending CI on push | see the release run for this commit |

