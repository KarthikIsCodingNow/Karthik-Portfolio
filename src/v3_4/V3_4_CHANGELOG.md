# Portfolio V3.4 — Master Polish, UI Replication, Living Ecosystem & Physics Changelog

## Version Preservation
- **V3.3** (`src/v3_3/`), **V3.2**, **V3.1**, **Portfolio-V1**, and **Portfolio-V2** remain completely untouched and independently routable (`/?preview=v3.3`, `/?preview=v3.2`, `/?preview=v3.1`).
- Default root URL `/` and `/?preview=v3.4` launch V3.4 Six Islands.

## Major Systems Delivered in This Update

### 1. Portfolio-V2 Slide UI Replication & Full Preloading Architecture
- Created `Portfolio-V3/src/v3_4/components/PocketV2Banner.tsx` and `.v2s-*` styles in `Portfolio-V3/src/v3_4/styles/v2Popups.css` replicating V2's top banner header (`PORTFOLIO V2.0` eyebrow, section title), 6 numbered navigation pills (`1. Profile` .. `6. Resume`), `Prev` / `Next` controls, `3D Dial` toggle, Close (`x`) button, custom Velvet Maroon / Parchment Cream styling, and scrollable section bodies.
- Preserved complete live backend content across all 6 slides:
  1. **Profile**: Biography, status metadata, and highlights.
  2. **Projects**: Category filter chips (`ALL` + dynamic categories), responsive 2-column specimen grid, and optional interactive 3D Rotary Dial toggle + 16:9 detail modal.
  3. **Certifications**: Filterable credential index with click-to-inspect inline document / image lightbox (`inspectCert` with PDF `<iframe>` + image fallback).
  4. **Education & Experience**: 3-column academic & timeline cards plus chronological CGPA table.
  5. **Skills & Achievements**: Core pillars grid, technical proficiency bars, and milestones.
  6. **Resume & Contact**: Interactive contact channels (`mailto:`, GitHub, LinkedIn) plus inline `/resume` viewer and download link.
- Implemented synchronous preloading in `Portfolio-V3/src/v3_4/world/pocketAssetLoader.ts` + `V3_4App.tsx` waiting for Rapier WASM, all 27 GLB models (`POCKET_ASSET_URLS`), all 4 Pixabay ambient audio buffers (`POCKET_AUDIO_URLS`), and live portfolio project/certificate thumbnails before fading out the loading overlay at 100%.
- Added asset & audio attributions for Flojuhu, Soltorch Games Inc., and Pixabay field recordists inside `Portfolio-V3/src/v3_4/components/PocketModals.tsx` under Credits / Attributions.

### 2. Blender Normalization & Custom Exports from Supplied `musicandmodels`
- Adapted supplied assets into clean Blender `.blend` sources (`Portfolio-V3/gameassets/v3_4/blender_sources/`) and runtime GLBs via `blender_assets/build_v34_musicandmodels_wildlife.py`:
  - `bird_robin.glb` (1.2 MB): Preserved 53-joint armature and 23 real NLA flight/perch/hop/peck/call clips from `American_Robin_Mesh.blend`.
  - `chick_animated.glb` (47 KB): Normalized `q-animals-Chick.glb` (removed giant `scale=131.8` transform offset) onto a clean 5-bone `Chick_Skeleton` centered at `(0,0,0)` with height `0.25m`, exporting 6 clips (`Chick_Idle`, `Chick_Walk`, `Chick_Peck`, `Chick_Sleep`, `Chick_Hatch`, `Chick_Celebrate`).
  - `duck_female_animated.glb` (410 KB) & `goose_white_animated.glb` (270 KB): Rigged with 17 joints and 5 action clips (`*_Swim`, `*_Walk`, `*_Dip`, `*_Preen`, `*_Alert`).
  - `rotisserie_bird.glb` (1.0 MB): Normalized supplied `low-poly-roast-chicken.glb` to `0.46m` with `Rotisserie_GripPoint` socket (no primitive sphere substitutes).
  - `island3_pond_habitat.glb` (71 KB) & `nest_egg_animated.glb` (128 KB): Recessed pond basin surrounded by reeds/lilypads/rocks from `LowPolyNaturePack.glb` plus hatchable animated egg (`Egg_Idle`, `Egg_Wobble`, `Egg_CrackOpen`).

### 3. Three Island Living Ecosystems (Max 5 per Species)
- Implemented `Portfolio-V3/src/v3_4/wildlife/wildlifeEcosystem.ts`:
  - **Island 1 (`RobinHabitatController`)**: Robins hop, peck, preen, fly between sky waypoints, scatter radially when approached, and respawn from the sky when roasted (hard cap `<= 5`). Obstacle/island collision helpers (`enforceBirdWorldCollision`, `resolveObstacleSafeLocalXZ`) keep birds outside island rock undersides, pressure plates, and props.
  - **Island 2 (`ChickenHabitatController`)**: Adult hens (`farm_chicken.glb`) tend a nest with `nest_egg_animated.glb`; hatching spawns chicks (`chick_animated.glb`) that grow (`hatchling -> small_chick -> juvenile -> adult`) within the `max = 5` island cap.
  - **Island 3 (`WaterfowlHabitatController`)**: Relocated pond habitat onto Island 3 (`-1.42, 0.01, 1.25`), populated with White Goose, Female Duck, nest egg hatch cycle, and swimming/wandering ducklings with water ripple callbacks (`max = 5`).
  - Jetpack nozzle heat below player triggers startled puff -> supplied `rotisserie_bird.glb` spin/drop -> Kraken thank-you underwater pickup.

### 4. Kraken Underwater Emergence & Cozy Spatial Audio
- Updated `Portfolio-V3/src/v3_4/world/krakenRescueController.ts` so the Kraken emerges from deep beneath the sea (`OCEAN_Y - 8.6m`), retracts cleanly below (`OCEAN_Y - 9.2m`), stays outside island footprints via `findOpenOceanAnchor()`, and emits continuous water bubble wakes (`onWaterBubble`).
- Added `Portfolio-V3/src/v3_4/audio/cozyAudioEngine.ts` to decode and spatially crossfade the 4 preloaded Pixabay nature MP3s by island proximity, plus warm bubbly chimes replacing harsh Kraken emergence sounds and synthesized waterfowl/chick/wing ambience.

### 5. Articulated Multi-Body Character Ragdoll
- Implemented `Portfolio-V3/src/v3_4/world/characterRagdoll.ts` (`ArticulatedCharacterRagdoll`) simulating 13 anatomical bones (`Hips`, `Spine`, `Chest`, `Head`, `ScarfTip`, `UpperArm_L/R`, `Forearm_L/R`, `Thigh_L/R`, `Shin_L/R`) with mass-distributed collision impulse propagation, per-axis cone limits, spring-damper recovery, and clean pre/post-AnimationMixer delta restoration.
