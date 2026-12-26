# Portfolio V3.4 — Physics, Kraken & Ragdoll Test Report

Verified by direct execution after all code and asset edits on `Portfolio-V3`.

## 1. Automated Physics Verification (`src/v3_4/__tests__/runRapierPhysicsTests.ts`)
Command:
```bash
node --experimental-strip-types src/v3_4/__tests__/runRapierPhysicsTests.ts
```
Observed Output (4/4 Passed):
- `PASS Phase 2: Unoccupied all-6 floating islands stay stably airborne under 4-thruster PD lift`
- `PASS Phase 3 & 5: Continuous Space jetpack produces real upward thrust, release descends smoothly, WASD steers with momentum`
  - Observed Telemetry: `Island mass=43.2kg, Player mass=7.0kg, Peak center dip=0.275m`
  - Observed Telemetry: `Edge peak tilt=10.64 deg, Thruster diff max=2.59 vs min=0.22`
- `PASS Phase 4: Real landing transfers momentum -> center dip & off-center angular wobble + differential thruster compensation + damped recovery`
- `PASS Phase 6-9: Disconnected islands have clear air gaps and player rigid body recovers cleanly from void fall`

## 2. World, Kraken, Ragdoll & Wildlife Regression Suite (`src/v3_4/__tests__/runPocketWorldTests.ts`)
Command:
```bash
node --experimental-strip-types src/v3_4/__tests__/runPocketWorldTests.ts
```
Observed Output (8/8 Passed):
- Pressure plates follow dynamic tilted islands, activate solely when grounded on pad, and depress/reset cleanly.
- Player animation state selector aligns across `Idle`, `Sit`, `Walk`, `Run`, `WobbleBalance`, `StandPlate`, `Takeoff`, `SteerL`, `Fly`, `Descend`, and `RescueCarried`.
- Fixed overview camera frames all 6 islands (top foliage through underside thrusters) within `abs(ndc) <= 0.92` across `1280x720`, `1440x900`, and `390x844`.
- All 27 GLBs (`POCKET_ASSET_URLS`) and all 4 MP3s (`POCKET_AUDIO_URLS`) exist on disk, pass header/size validation, and include verified armatures/clips (`bird_robin.glb`, `chick_animated.glb`, `duck_female_animated.glb`, `goose_white_animated.glb`, `nest_egg_animated.glb`, `rotisserie_bird.glb`, `kraken_tentacle.glb`, `six_islands_player.glb`).
- `KrakenRescueController` transitions through all 8 states (`EMERGE`, `APPROACH`, `GRAB`, `LIFT`, `TRANSPORT`, `RELEASE`, `RETREAT`, `IDLE`), chooses ocean-only anchors clear of all islands (`findOpenOceanAnchor`), emits underwater wake bubbles during submerged ascent, blocks concurrent overlap with rotisserie pickup, and executes `Tentacle_ChickenGrab` -> `Tentacle_Retract`.
- `WildlifePopulationManager` enforces `ISLAND_MAX_POPULATION === 5` per habitat, `enforceBirdWorldCollision` deflects birds outside solid island rock volumes, and `resolveObstacleSafeLocalXZ` keeps ground wildlife clear of pressure plates and props.
- `ArticulatedCharacterRagdoll` distributes impact impulses across all 13 joints (`Hips`, `Spine`, `Chest`, `Head`, `ScarfTip`, `UpperArm_L/R`, `Forearm_L/R`, `Thigh_L/R`, `Shin_L/R`) and keeps Euler offsets bounded within anatomical cone limits across high-G acceleration and landing impulses.
