# Portfolio V3.4 — Living Island Wildlife Ecosystem

Implemented in `Portfolio-V3/src/v3_4/wildlife/wildlifeEcosystem.ts` and mounted on dynamic Rapier island nodes inside `Portfolio-V3/src/v3_4/world/pocketWorldBuilder.ts`.

## Global Population & Collision Rules
- **Hard Species Cap (`ISLAND_MAX_POPULATION = 5`)**: Every habitat (`RobinHabitatController`, `ChickenHabitatController`, `WaterfowlHabitatController`) strictly limits active spawned units on its island to `<= 5`.
- **Obstacle & Island Boundary Avoidance**:
  - `resolveObstacleSafeLocalXZ()` clamps ground creatures inside each island's grassy ellipse and steers clear of pressure plates and props listed in `POCKET_PROP_COLLIDERS`.
  - `enforceBirdWorldCollision()` prevents flying Robins from entering island underside rock cones, grass slabs, or dropping below `OCEAN_Y + 0.25`.

## Island 1 — Small Songbirds (`RobinHabitatController`)
- **Asset**: `bird_robin.glb` (53-joint rig, 23 animation clips).
- **Population**: Spawns 4 Robins initially (never exceeding 5); if one is roasted and retrieved by the Kraken, a delayed sky fly-in replacement spawns if `count < 5`.
- **Behavior State Machine**: Cycles between `perch` (`A_Idle_01`), `hop` (`A_Hop_01`), `peck` (`A_PeckGround_01`), `preen` (`A_Preen_01`), `fly` (`A_Fly_01`), and `scared` scatter away from close player approach with wing flap cues.

## Island 2 — Hens, Nest & Growing Chicks (`ChickenHabitatController`)
- **Assets**: `farm_chicken.glb`, `chick_animated.glb`, `nest_egg_animated.glb`.
- **Initial Colony**: 2 adult hens + 1 small chick beside the nest (`Egg_Idle`), leaving slots open under the `max = 5` ceiling.
- **Egg Hatching & Growth Progression**:
  1. `Egg_Idle` -> `Egg_Wobble` -> `Egg_CrackOpen` triggers spawn of a new `hatchling` chick with `Chick_Hatch`.
  2. Chicks follow adult hens cleanly around props/plates and progress visually through `hatchling` (0.85x) -> `small_chick` (1.0x) -> `juvenile` (1.22x) -> `adult` stage swap (`farm_chicken.glb`).
  3. Nest hatching automatically pauses at cooldown if total chickens/chicks reaches 5.

## Island 3 — Recessed Deep Pond, Goose, Duck & Ducklings (`WaterfowlHabitatController`)
- **Assets**: `island3_pond_habitat.glb`, `goose_white_animated.glb`, `duck_female_animated.glb`, `nest_egg_animated.glb`.
- **Habitat Layout**: Pond relocated off older islands onto Island 3 (`local: -1.42, 0.01, 1.25`), parenting directly to the dynamic Island 3 Rapier group so water and reeds move coherently with island heave and pitch/roll wobble.
- **Waterfowl Ecology**:
  - 1 White Goose + 1 Female Duck + 1 Duckling beside a woven nest (`max = 5`).
  - Individual autonomous routines cycle through pond swimming (`*_Swim`), water dipping (`*_Dip`), preening (`*_Preen`), shoreline walking (`*_Walk`), egg hatching (`Egg_Wobble` -> `Egg_CrackOpen`), surface ripple emissions (`onOceanSplash`), and proximity spatial audio (`ducks_pond.mp3`, `stream_water_birds.mp3`).

## Shared Jetpack Heat -> Rotisserie -> Kraken Loop
- Only when active jetpack thrust (`jetpackThrottle > 0.08`) is aimed down over a bird/chicken/duck does thermal exposure build (`stepHeatField`):
  1. Warning puff at `heatExposure > 0.28`.
  2. At `1.0`, swaps to the normalized supplied `rotisserie_bird.glb` tumbling onto grass or ocean ripples.
  3. Emits `RotisserieReadyEvent`, allowing `KrakenRescueController.beginChickenRetrieval()` to retrieve it with `Tentacle_ChickenGrab` -> `Tentacle_Retract` without overlapping player rescues.
