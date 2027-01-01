# Arcadia Wilds — Shared Rules (read first)

```text
CRITICAL ARCHITECTURE — ARCADIA WORLD MANAGER
Separate Arcadia Wilds into independent, modular systems coordinated by a single
`ArcadiaWorldManager` with defined, documented interfaces (no ad-hoc cross-module
mutations on global `G` for new/refactored code):

  ARCADIA WORLD MANAGER (coordinates the complete world)
    ├── WorldStreamingManager  — chunk loading, unloading, async asset streaming
    ├── TerrainManager         — biomes, elevation, height queries, slope, surface type
    ├── TrafficManager         — cars, lane graph, roundabouts, road AI, police pursuits
    ├── NPCManager             — pedestrians, schedules, sidewalks, danger reactions
    ├── WeatherManager         — regional weather, rain/wetness/mud, wind, visibility
    ├── TransportManager       — trains, railways, boats, ferries, airport, aircraft
    ├── BuildingManager        — cities, villages, businesses, properties, safe houses
    └── NavigationManager      — real world map data, GPS route graph, minimap & turns

Each manager must:
1. Expose a clean interface (init, update(dt, context), dispose, getState/queries).
2. Communicate with other managers through ArcadiaWorldManager or defined interfaces.
3. Keep existing working gameplay intact during incremental refactors.

NON-NEGOTIABLE EXECUTION RULES
1. Inspect the real repository files before editing. Do not assume features are missing or done without reading the code.
2. Preserve working v0.39.0 systems. Do not create duplicate systems, fake buttons, mock interactions, or decorative-only UI.
3. Android-first: `site/` powers both GitHub Pages and the Android WebView APK. Always keep touch UX, safe areas, and mobile performance primary.
4. Maintain `ACCOUNTS_CLAIMS.md` (self-assignment claim-lock queue), `SESSION_HISTORY.md` (append-only GitHub history of every start/checkpoint/handoff/gate pass), `ARCADIA_PROGRESS.md` (master checklist), and `HANDOFF.md` (live exact-resume pointer) at the repo root with completed work, pending work, changed files, test/build results, blockers, and exact next task.
5. Bump `version.properties` and add a `CHANGELOG.md` entry at the end of each phase that ships playable changes.
6. Run available checks/builds before finishing. Fix regressions before committing.
7. Commit cleanly to the current branch (no force-push). Never claim a build, device test, or git push succeeded unless confirmed by tool output.

MANDATORY FORCE-COMPLETION GATE (ZERO SKIPPING — PUBLISH ONLY AFTER PASS)
You are NOT allowed to finish a phase, skip any task, leave TODOs/stubs/placeholders,
or advance to the next phase until EVERY condition below is satisfied:
1. 100% Task Coverage: Every numbered task and sub-bullet in this phase is genuinely
   implemented, wired to real gameplay/UI, and mapped to exact files/functions.
   Nothing deferred as "later" or "out of scope" without a verified technical blocker.
2. Real Checks & Testing: Run syntax checks, runtime/headless verification, and the
   Android build (when tooling is present). Test actual behaviour, not just whether
   files compile. Fix EVERY error, crash, visual overlap, or regression before proceeding.
3. Regression Check: Confirm no previously completed phase broke.
4. Honest Blocker Rule: If a check literally requires unavailable hardware/credentials
   (e.g., physical phone Back button or missing signing key), mark it explicitly as
   `BLOCKED (exact reason)` in `ARCADIA_PROGRESS.md` — NEVER silently skip it or mark it Done.
5. Publish Only After Green: ONLY when Gates 1–4 are satisfied may you bump
   `version.properties`, update `CHANGELOG.md` + `ARCADIA_PROGRESS.md`, commit cleanly,
   and push to the configured remote (report exact commit ID and push confirmation).
6. Stop & Finish Rule: If ANY item fails or remains undone, stay in the current phase,
   fix it, re-run the checks, and re-verify before signing off.
```

Control files at repo root: ACCOUNTS_CLAIMS.md, SESSION_HISTORY.md, ARCADIA_PROGRESS.md, HANDOFF.md.
Commit trailers: Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
