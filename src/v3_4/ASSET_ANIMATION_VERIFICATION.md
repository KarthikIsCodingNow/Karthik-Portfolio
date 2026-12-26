# Portfolio V3.4 — Dual-Stage Blender & Runtime Asset Animation Verification

Every dynamic character, animal, tentacle, and mechanical nozzle in **Portfolio V3.4** is verified at **both**:
- **Check A — Blender Source Verification**: Authoring `.blend` + `.py` generator, arming vertex weights, verifying bone pivots and local axes, playing poses, and rendering EEVEE diagnostic stills.
- **Check B — Exported Game Asset Runtime Verification**: Inspecting the exported `.glb` binary JSON header (`skins`, `joints`, `nodes`, `animations`), loading via `createPocketAnimatedInstance` / `AnimationMixer`, running live update loops in `V3_4App`, and confirming zero missing tracks, broken skinning, or orientation offsets.

---

## 1. Kraken Tentacle (`kraken_tentacle.glb`)
- **Blender Generator Script**: `Portfolio-V3/blender_assets/build_v34_kraken_tentacle.py`
- **Blender `.blend` Source**: `Portfolio-V3/gameassets/v3_4/blender_sources/v34_kraken_tentacle.blend`
- **GLB Export Path**: `Portfolio-V3/public/models/v3_4/animals/kraken_tentacle.glb`
- **Armature**: `KrakenTentacle_Skeleton` (`1` skin, `10` skinned joints)
- **Bones & Sockets**: `Tentacle_0`, `Tentacle_1`, `Tentacle_2`, `Tentacle_3`, `Tentacle_4`, `Tentacle_5`, `Tentacle_6`, `Tentacle_7`, `Tentacle_8`, `Tentacle_9`, plus bone-parented `Grip_Anchor` inside `Tentacle_7`.
- **Blender NLA Animation Actions (`9` clips, 30ch each)**:
  - `Tentacle_Idle`
  - `Tentacle_Emerge`
  - `Tentacle_Approach`
  - `Tentacle_Grab` (wide coil wrap around player torso)
  - `Tentacle_Lift`
  - `Tentacle_Transport`
  - `Tentacle_Release`
  - `Tentacle_Retract`
  - `Tentacle_ChickenGrab` (tight smaller precision tip pinch for roasted bird pickup)
- **Runtime Clip Pipeline**: `KrakenRescueController` in `Portfolio-V3/src/v3_4/world/krakenRescueController.ts` spawns open-water tentacle via `createPocketAnimatedInstance`, switches clips with `setPocketMixerClip`, steps `AnimationMixer.update(dt)`, anchors base outside all island footprints via `findOpenOceanAnchor`, and synchronizes carried object (`RESCUE_PLAYER` vs `RETRIEVE_CHICKEN`).
- **Verification Status**: **VERIFIED** (EEVEE coil & tip-hook renders + glTF JSON `10 joints / 9 clips` check + unit state-machine test).
- **Known Scope / Constraints**: Hero tentacle arches from nearest open-water perimeter rather than beneath dry island cores so it never spears vertically through Island 3.

---

## 2. Player Character (`six_islands_player.glb`)
- **Blender Generator Script**: `Portfolio-V3/blender_assets/build_v34_six_islands_player.py`
- **Blender `.blend` Source**: `Portfolio-V3/gameassets/v3_4/blender_sources/v34_six_islands_player.blend`
- **GLB Export Path**: `Portfolio-V3/public/models/v3_4/characters/six_islands_player.glb`
- **Armature**: Stylized hero rig (`Hips`, `Spine`, `Chest`, `Head`, `ScarfTip`, `UpperArm_L/R`, `Forearm_L/R`, `Thigh_L/R`, `Shin_L/R`)
- **Bone-Parented Nozzle Sockets**: `Jetpack_Left_Exhaust`, `Jetpack_Right_Exhaust` (direct children of `Chest` bone behind back)
- **Runtime Clip Names (`17` clips)**: `Idle`, `Walk`, `Run`, `Takeoff`, `Fly`, `Hover`, `FlyFwd`, `SteerL`, `SteerR`, `Descend`, `Land`, `Turn`, `StandPlate`, `Interact`, `WobbleBalance`, `Sit`, `RescueCarried`
- **Verification Status**: **VERIFIED** (GLTF hierarchy & clip assertions + `selectPlayerAnimationClip` state tests + `PlayerFluidSpringRig` post-mixer secondary motion).

---

## 3. Articulated Bluebird (`bird_animated.glb`) & Rotisserie Bird (`rotisserie_bird.glb`)
- **Original Base Mesh**: `Portfolio-V3/gameassets/3dasset/RascalWoods3D_Free_v1.1/Models/GLB/bird_blue.glb` (preserved untouched)
- **Blender Generator Script**: `Portfolio-V3/blender_assets/build_v34_animated_animals.py`
- **Blender `.blend` Sources**:
  - `Portfolio-V3/gameassets/v3_4/blender_sources/v34_bird_animated.blend`
  - `Portfolio-V3/gameassets/v3_4/blender_sources/v34_rotisserie_bird.blend`
- **GLB Export Paths**:
  - `Portfolio-V3/public/models/v3_4/animals/bird_animated.glb`
  - `Portfolio-V3/public/models/v3_4/animals/rotisserie_bird.glb`
- **Armature**: `Bird_Skeleton` (`Bird_Root`, `Bird_Body`, `Bird_Head`, `Bird_Left_Wing`, `Bird_Right_Wing`)
- **Runtime Clip Names (`5` clips)**: `Perched`, `Takeoff`, `Fly`, `Glide`, `Land`
- **Rotisserie Socket**: `Rotisserie_GripPoint` + `BirdFlightController` heat-exposure cone (`heatExposure: 0 -> 1` active only while `jetpackThrottle > 0.15`), warning puff, cartoon smoke/steam, and coordinated Kraken retrieval.
- **Verification Status**: **VERIFIED** (EEVEE fly/perched & rotisserie close-up renders + glTF bone/clip checks + live nozzle-heat unit test).

---

## 4. Floating Islands & Thruster Nozzles (`six_islands_world.glb`)
- **Blender Generator Script**: `Portfolio-V3/blender_assets/build_v34_six_islands_world.py`
- **Blender `.blend` Source**: `Portfolio-V3/gameassets/v3_4/blender_sources/v34_six_islands_world.blend`
- **GLB Export Path**: `Portfolio-V3/public/models/v3_4/six_islands_world.glb`
- **Thruster Components (`24` nozzles across `Island_1`..`Island_6`)**:
  - `Island_X_ThrusterPod_0..3`
  - `Island_X_ThrusterCore_0..3` (recessed glowing stator baffle inside bell throat)
  - `Island_X_Thruster_Exhaust_Origin_0..3` (recessed bottom aperture origin inside lip ring)
  - `Island_X_ThrusterExhaust_0..3`
- **Runtime Plume & Force Coupling**: `pocketWorldBuilder.ts` reads world positions of `Thruster_Exhaust_Origin_*`, emits soft contoured bell-drop plumes (`LatheGeometry`) + smoothed downward (`-Y`) exhaust particles driven by filtered Rapier PID thruster outputs `thrusterNormalized[0..3]`.
- **Verification Status**: **VERIFIED** (EEVEE thruster pod close-up + 24x node assertions + Rapier edge-landing differential thruster recovery test).

---

## 5. Articulated Duck (`duck_animated.glb`) & Presentation Banner (`presentation_banner.glb`)
- **Original Duck Mesh**: `RascalVillage3D_Free_v1.1/Models/GLB/goose.glb` (preserved untouched)
- **Duck Armature & Clips**: `Duck_Skeleton` (`Duck_Root`, `Duck_Body`, `Duck_Neck`, `Duck_Head`) — `SwimIdle`, `DipPeck`, `WingStretch` (`v34_duck_animated.blend` → `duck_animated.glb`).
- **Presentation Banner Sockets**: `Banner_ScreenSocket`, `Banner_StatusBeacon`, `Banner_ThrusterExhaust_L`, `Banner_ThrusterExhaust_R` (`v34_presentation_banner.blend` → `presentation_banner.glb`), paired with tone-mapped `MeshBasicMaterial` eliminating HDR bloom glare.
- **Verification Status**: **VERIFIED**.
