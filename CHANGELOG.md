# Changelog

## 0.48.0
- New road vehicles: buses, trucks, motorcycles and bicycles, in traffic and parked around the start. Motorcycles and bicycles lean into turns and throw the rider in a hard crash.
- The camera widens its view at speed and trails a little behind on the road; engine sound differs by vehicle.
- Prompts name the vehicle ("Ride motorcycle", "Drive bus"). "Call taxi" brings a cab for 25 coins.
- Removed the always-on enter/exit vehicle button; buttons now show only what can be used.

## 0.47.0
- New buildings: farmhouse and barn, country house, mansion, hotel, restaurant, shopping centre, apartments, garage, multi-storey car park and lake cafe, with windows that light up at night.
- Safe houses, repair bays, a service station, food shops and car dealerships with a car on display.
- Gates and checkpoints no longer block parts of the road they should not.

## 0.46.0
- Pedestrians in the three villages and on two lake shores, and walkers in the downtown parks.
- Downtown walkers cross at zebras when traffic has red, and stop at shopfronts.
- Gunfire makes some people duck and others run; nearby police action draws onlookers; hard crashes scatter people.
- Fewer people out at night; distant pedestrians update less often.

## 0.45.0
- Weather differs by region and blends: showers, haze, wind, mountain snow, desert dust, overcast skies.
- Roads stay wet, ground turns muddy, puddles form, grip drops, traffic slows. Finer grass, fewer forest rocks.

## 0.44.0
- Walls stop cars instead of spinning them; handling by vehicle size, grip-limited climbing, rollovers.
- Traffic handles roadworks, crashes, pedestrians and roundabouts; police search, chase and can order you to stop.
- Glossy paint, matte tyres, engine smoke.

## 0.43.0
- Railway with stations and level crossings, harbour and boats, a working airport, and a barricaded military base with clearance gates.

## 0.42.0
- A much larger world: desert, farmland, plateau, lakes, river, dam and three villages, linked by highways with a bridge, a tunnel, a toll plaza and cycle lanes.
- Flyover interchange south of the dam that you can drive over and under.
- Industrial estate off the desert highway.
- The map route now follows roads across the whole world, not only downtown.

## 0.41.0
- New touch buttons with cooldown, reload and stamina rings; floating joystick with sprint; working steering-wheel option.
- Controller and key rebinding, pressure-sensitive triggers, controller notices.
- Back closes panels one at a time; portrait driving layout no longer overlaps.

## 0.40.0
- Internal: the world now runs through one coordinator with eight managers (streaming, terrain, traffic, NPCs, weather, transport, buildings, navigation). No gameplay change.

## 0.39.0
- Engine, rotor, police siren and rain sounds.
- Wet roads reduce tyre grip while it rains.

## 0.38.0
- Delivery and taxi jobs with time limits and coin pay, started from the map, plus a paid heal.

## 0.37.0
- GPS: in the city the route follows the streets on both maps, with left and right turn prompts, and updates when you leave it.

## 0.36.0
- City traffic drives a lane graph: cars choose their way at each junction instead of circling fixed blocks.

## 0.35.0
- Helicopters now move by tilting: they pitch into acceleration and bank into turns.
- Ditched cars and aircraft float and bob for about three seconds before sinking.

## 0.34.0
- Police cars now chase you, close in from different sides, ram your vehicle and search where you were last seen.

## 0.33.0
- Wanted levels 1-5 differ in officer numbers, arrival speed, weapons and gunship fire rate.
- Helicopter rotors need about three seconds to spin up before lifting off.
- Planes have thrust, drag, speed-dependent lift and a stall that drops the nose.

## 0.32.0
- Gamepad support for Arcadia Wilds.

## 0.31.0
- Android: Back now opens and closes the Wilds pause menu instead of quitting; exit with "Exit to games" in that menu. The button over the HUD is gone.

## 0.30.0
- Planes and helicopters take damage on hard landings, and sink if they come down in deep water.

## 0.29.0
- Cars no longer drive on the sea: in deep water they splash, lose power and sink, and you bail out and swim.

## 0.28.0
- City traffic brakes before junctions and steers through turns on a curve.

## 0.27.0
- Police: a crime counts only if someone sees it, officers need line of sight to shoot and search where you were last seen, and breaking sight lets you escape.

## 0.26.0
- Animation: the supplied characters contain no animation clips, so idle, walk, run, sprint, jump, fall, swim, attack, aim, hit and get-up clips are now generated from each rig's joints and played through AnimationMixer with blending; walk/run/sprint playback speed follows ground speed so feet match the ground. Used by the player, pedestrians, police and soldiers.
- The player now holds a supplied weapon model in the hand (katana, M9 pistol, M4A1 rifle, M82B for the rocket slot) with per-weapon grip offsets in `scale.js`; bullets start at the barrel tip.
- Guns: ammo, magazines, reload (R key or automatic), walls and the ground stop bullets, recoil kick.

## 0.25.0
- Physics, part 5: bins, barrels, benches, plants and signs are knocked over by vehicles and fall under the shared gravity (24 m/s2, now one setting in `scale.js` used by the player, vehicles, ragdolls, pickups and props).

## 0.24.0
- Physics, first part: Rapier 0.14.0 with a fixed 60 Hz step and interpolation; the player is a capsule that collides with buildings, climbs small steps, can stand on roofs, and falls back to the old movement if Rapier fails to load.
- Driven vehicles now fall under the same gravity: they leave crests, drop off ledges and take damage on hard landings.
- Trees, boulders and street posts near the player now have physics colliders.
- Cars sit on the ground under all four wheels (pitch and roll follow the road) and cannot steer, brake or accelerate while airborne.

## 0.23.0 (2026-12-31)
- Real-world scale in one config (`openworld/scale.js`, 1 unit = 1 metre): adults are now 1.65-1.85 m instead of about 2.1 m; aircraft are scaled to believable lengths (airliner 17 m to 35 m, helicopter 8.5 m to 11 m, Apache and Mirage 12.5 m to 15 m).
- Spawn rules: pedestrians appear on their sidewalk loop, never inside a building, on another person or car, or in front of the camera; police spawn off camera on clear ground; traffic starts spaced apart. In a test run 0 of 74 people were inside buildings (it was 10 of 74).
- Removed the unused enemy spawner.

## 0.22.0 (2026-12-31)
- Performance pass. New debug overlay (F3, `?debug`, or "Stats" in the menu): FPS, worst frame, CPU per system, draw calls, triangles, terrain lookups.
- Far trees, palms, rocks and cacti switch to low-poly copies; city trees, palms and cacti are split into 100 m cells so they are culled and hidden by distance. Low quality went from about 940k to about 470k triangles per frame.
- Terrain heights are cached on the same 2 m grid as the terrain mesh and computed a few tiles per frame, so walking no longer builds a whole chunk's heights in one frame.
- High uses a cheap edge-smoothing pass instead of 4x MSAA; Ultra keeps MSAA.
- Fixed the camera starting at an absurd height for a few seconds (negative frame time on resume).

## 0.21.1 (2026-12-31)
- Motion blur fixed: the character or vehicle you follow stays sharp, handheld sway no longer adds blur, strength no longer depends on frame rate, camera cuts skip the blur, and there is a Motion blur On/Off button in the start menu.
- Procedural bump is finer and weaker so roads and grass look less grainy.
- Shader health check now repeats during play and falls back to the plain renderer if anything fails to compile.

## 0.21.0 (2026-12-31)
- **Arcadia Wilds looks far more realistic** (Medium quality and above; Low is unchanged). New HDR rendering pipeline with automatic fallback to the old renderer if a device can't run it:
  - procedural PBR surfaces: roughness variation, bump mapping and cavity occlusion on every material, no image files needed
  - HDR bloom on emissive lights, volumetric haze, sun shafts
  - screen-space reflections on glossy surfaces and planar reflections on water, puddles and wet roads when it rains
  - filmic tone mapping, high-contrast grading and vignette
  - drifting dust, rain showers that wet the world, handheld camera sway and subtle motion blur

## 0.20.0 (2026-12-25)
- New update screen: release notes, download size, and a wavy download bar with live percent, amount, speed, time left and time elapsed. Install and Retry buttons.

## 0.19.0
- **Most of the supplied model packs are now in the game** (see `CREDITS.md` for what is used and what is not): 21 cars with spinning, steering wheels and per-car lights; a police car; a Helicopter, Apache, Mirage jet and Trident airliner with spinning rotors; an airport with a runway, terminals, control tower, hangar, cafe, containers and vehicles; a shuttle train on a rail line with sleepers; an old-quarter district from the HK and town building packs; textured road signs (stop, speed limit, pedestrian, roundabout, rail crossing, one way, highway guide); more than 35 weapons held by police, soldiers and thugs; and more tree variety.
- The larger model packs load in the background while the menu is showing.
- Terrain gained two new flat zones (the old quarter and a wider airport).

## 0.18.1
- **New trees, rocks and shrubs** from the supplied nature library replace the procedural ones, and the asset loader now supports per-vertex colours.

## 0.18.0
- **Arcadia Wilds physics:** cars lean, squat and dive with weight transfer, tyres lose grip when you slide (handbrake drifts), crashes exchange momentum so heavy vehicles shove light ones, and you scrape along walls instead of stopping dead.
- People hit by vehicles are thrown and tumble.
- **New characters:** the player, pedestrians, police and soldiers now use the supplied skinned models (about 235 MB of source models shrunk to 7.6 MB). Models without animation clips are posed from code on their own skeleton. The old procedural people remain as a fallback.
- **Smoother frame rate:** the game finds the display's refresh rate and keeps each frame inside it, shedding shadow updates, then resolution, then pacing evenly at half rate when the device cannot keep up, and restoring detail when it can. The Android app now asks for the display's fastest mode (90/120/144 Hz). Lighter default pixel ratios, and no MSAA on very dense screens.
- Removed the unused, broken-textured raw NPC models.

## 0.17.0
- **Arcadia Wilds:** traffic stops at stop signs, goes round roundabouts and overtakes obstacles. Road rage, carjacking and police who chase you on foot.
- Rounder cars and bigger characters.

## 0.16.0
- Fixed invisible Play and Resume buttons in the Android app.
- **Arcadia Wilds:** opens full screen in landscape. New jointed player and people with a proper running motion.

## 0.15.0
- **Arcadia Wilds:** removed wolves, bandits, brutes, crystal shards, light beams and air raids.

## 0.14.0
- **Arcadia Wilds:** people can no longer walk through vehicles, and street objects are solid.
- Palm-lined streets, shop signs, power lines, cacti, bigger crowds, warmer light and an over-the-shoulder camera.

## 0.13.0
- **Arcadia Wilds:** Resume button at the top of the menu that keeps your position, and an invincible mode.
- Redesigned tank, helicopter and plane, more car shapes, roundabouts, kerbs and stop lines.
- Rolling terrain with dirt patches, street fights and muggings. Removed the bloom glow.

## 0.12.0
- **Arcadia Wilds visuals:** leafy trees, street and highway trees, textured ground, detailed buildings and rounder aircraft.
- New cars with glossy paint, opening doors, headlights, brake lights, crash dents and engine smoke.

## 0.11.0
- **Arcadia Wilds terrain and roads:** ground is graded flat under every road, plants no longer grow on them, and a four-lane ring highway with traffic was added.
- Taller high-rises. Aircraft are no longer blocked by trees and can land on rooftops.
- Smoother car steering and more grip. New touch layout with pedals and round action buttons.
- Fireballs, muzzle flashes, blood, a running animation, detailed police and soldier models and sharper rendering.

## 0.10.0
- **Arcadia Wilds:** a new town district with streets and buildings, and much less forest.
- New textured player and pedestrian models. More traffic, and drivers get out when you take their car.

## 0.9.0
- **Arcadia Wilds:** textured 3D models for broadleaf trees, palms and rocks, and new street items: benches, bins, street lights, barrels, signposts and plants.
- Models are CC0, from the Open Source 3D Assets registry.

## 0.8.0
- **Arcadia Wilds map:** tap the minimap to open it, hold to set a destination, and follow the arrow, distance and beacon.
- Arrow steering for cars and tanks (switch to joystick from the map), a clearer health bar, rounder characters and fuller trees.

## 0.7.0
- **Arcadia Wilds:** each vehicle has its own controls, physics and dashboard. Cars have gears, brakes and drifting, tanks pivot and aim the turret, helicopters tilt, and planes keep their throttle and can stall.
- New shaders for buildings and roads, more detailed vehicles and streets, smarter traffic and a redesigned HUD.

## 0.6.0
- **Automatic level up:** in every game, clearing a level now starts the next one after a short countdown. You can still replay or pick any level.
- **Tic Tac Toe grows:** the board gets bigger every 3 levels (3×3, 4×4, 5×5, up to 10×10). Or tap a grid size to jump to it. Get 3 in a row on 3×3, 4 on 4×4 to 6×6, and 5 from 7×7.

## 0.5.0
- **Arcadia Wilds city update:** a city with traffic, pedestrians, a park, hospital and police station, highways and a mountain road, an airport and a military base.
- Drive cars and tanks, fly helicopters and planes, and use a pistol, rifle or rocket launcher.
- Five-star wanted level with police, soldiers and an attack helicopter, plus enemy air raids.

## 0.4.0
- **Levels in every game.** Pick any level on a level screen (tap the LEVEL pill to change it), and clear a level to unlock a harder, more advanced one. Cleared levels are saved.
- 2048: the target tile climbs from 64 to 4096 and 4s spawn more often. Snake: more food to eat, faster, with walls. Memory Match: up to 36 cards with a move limit. Tic Tac Toe: the AI blunders less and less, then plays perfectly and moves first. Whack-a-Mole: faster moles, bombs and several moles at once. Flap: narrower gaps, faster, moving pipes. Minesweeper: bigger boards with more mines. Connect Four: a smarter AI each level. Breakout: more and tougher bricks, faster ball, smaller paddle. Simon: longer goal, longer start and faster playback. Blocks: faster falling, junk rows and a line goal.
- Arcadia Wilds: choose a world level. Enemies get tougher and more numerous, and restoring all 7 shards unlocks the next level.

## 0.3.0
- New game: **Arcadia Wilds**, a 3D open-world adventure. A large island with day and night, forests, mountains and coast. Fight wolves, bandits and brutes with a 3-hit sword combo and a roll, level up, and restore 7 crystal shards guarded by enemies. Keyboard and mouse or touch controls, graphics quality setting, automatic resolution scaling, saved progress (12 games in total).

## 0.2.1
- New logo and app icon: a pixel invader. Includes a themed (monochrome) icon for Android 13+, and a favicon and logo on the website.

## 0.2.0
- Fixed games showing as a thin strip: each game now opens full screen in its own screen.
- In-app downloader: check for updates, download the APK with a progress bar and install it without leaving the app.
- Six new games: Flap, Minesweeper, Connect Four, Breakout, Simon and Blocks (11 in total).

## 0.1.1
- Signed with the project's own release key.

## 0.1.0
- First version: five games (2048, Snake, Memory Match, Tic Tac Toe, Whack-a-Mole) on the web and in the Android app.
- Android app: Material 3 Expressive with spring animations, floating pill dock, favourites, settings (accent colour, sound, vibration), update check and bug report.
