# Portfolio V3.4 — Visual, Animation & Technical Polish Audit

Comprehensive diagnostic audit performed prior to the V3.4 polish pass. Every item reflects directly inspected GLB node hierarchies, Blender geometry scripts, shader/lighting parameters, and runtime TypeScript modules.

---

## 1. Critical Bug: Jetpack Fire Emerging from Legs / Feet
- **Inspected Cause:** In `six_islands_player.glb`, `JetCore_L` (`node[52]`) and `JetCore_R` (`node[53]`) are `SkinnedMesh` nodes (`skin = 0`, `translation = None`). Their local Three.js object origin sits at `(0, 0, 0)` (at floor/shoe level), while vertex deformation to the back happens on the GPU via the `Chest` bone's skinning matrix.
- **Runtime Effect:** Calling `coreObj.getWorldPosition(_tmpPos)` in `pocketWorldBuilder.ts` resolved the un-skinned mesh node origin at the player's legs/feet (`y ≈ footY`), spawning flame particles out of the legs.
- **Fix Plan:** Author explicit bone-parented attachment sockets (`Jetpack_Left_Nozzle`, `Jetpack_Right_Nozzle`, `Jetpack_Left_Exhaust`, `Jetpack_Right_Exhaust`) parented to the `Chest` bone inside Blender so glTF exports them cleanly inside the bone joint hierarchy. Read their true world-space position and `-Y` downward exhaust direction **after** `AnimationMixer.update(dt)` and `updateMatrixWorld(true)`.

---

## 2. Player Character Model & Expressiveness
- **Identified Gaps:**
  - Open suit jacket panels & trousers had blocky boxy waist corners and simple block shoes.
  - Eyes were static spheres with no blink animation or expressive reaction to island wobbles.
  - Jetpack silhouette was a flat beveled rectangular block without manifold brackets, tapered intakes, or snug curvature against the shoulders/scarf.
  - Animation clip set (`8` clips) lacked dedicated `Takeoff`, `Hover`, directional air `SteerL` / `SteerR`, `Descend`, `WobbleBalance`, and blinking facial tracks.
- **Fix Plan:** Rebuild/refine `v34_six_islands_player.blend` → `six_islands_player.glb` with tapered shoulders, sculpted coat hem & tie knot, contoured trousers & curved oxford shoes, integrated contoured jetpack with turbine intakes + dual nozzle bells, eyelid blink mesh tracks (`Blink` on head), flowing scarf end bone, and smooth locomotion/flight blend tree.

---

## 3. Bird, Duck, Chicken & Environmental Animation Gaps
- **Inspected Cause:**
  - `bird_blue.glb` contains `0` skins/joints and `0` animations (`allnode[0] bird_blue`). Runtime code merely orbited the rigid statue.
  - `goose.glb` and `frog.glb` contain `0` animations (`anims: []`), leaving water wildlife frozen.
  - Trees (`tree_pine_medium_1.glb`, `tree_apple.glb`, `tree_willow_1.glb`), flowers, and pond water on Island 4 were completely static.
- **Fix Plan:**
  - Rig `bird_blue` inside Blender (`v34_bird_animated.blend` → `bird_animated.glb`) with independent articulated `Bird_Left_Wing`, `Bird_Right_Wing`, and `Bird_Head` bones and 5 distinct clips (`Perched`, `Takeoff`, `Fly`, `Glide`, `Land`) controlled by a flight state machine.
  - Rig `goose` inside Blender (`v34_duck_animated.blend` → `duck_animated.glb`) with `SwimIdle`, `DipPeck`, `WingStretch`, and `Walk` clips.
  - Add vertex-anchored foliage breeze shader/procedural sway (leaving trunks grounded on island surfaces), animated pond ripple rings, drifting sun-mote dust particles, swaying signpost, and gentle pressure-plate beacon pulses inside a centralized `src/v3_4/animation/worldAnimator.ts`.

---

## 4. Island Geometry & Mechanical Thruster Quality
- **Identified Gaps:**
  - Underside `ThrusterPod_0..3` consisted of 3 stacked plain cylinders/cones without structural brackets or recessed exhaust diffuser geometry, and `pocketWorldBuilder` emitted uniform sphere puffs.
- **Fix Plan:** Rebuild `ThrusterPod` inside `build_v34_six_islands_world.py` (`Island_01_Thruster_0..3`) with structural mounting ribs hugging the brown island slope, armored cowling fins, recessed inner glowing stator cone, and dedicated `ThrusterExhaust_0..3` socket nodes. Pair with refined directional plasma-vapor exhaust cones + soft trailing mist particles driven per-nozzle by live Rapier PID thrust telemetry (`thrusterNormalized[0..3]`).

---

## 5. Lighting, Contact Shadows, Bloom & Tone Mapping
- **Identified Gaps:**
  - Shadow map frustum `[-18..+18]` spread across all islands left small character/animal feet contact shadows slightly faint; bloom threshold `0.92` occasionally haloed white paper/flower surfaces.
  - Lack of soft grounded contact-shadow grounding under player, critters, and plates.
- **Fix Plan:** Tune directional sunlight + hemisphere warm bounce, add crisp radial soft contact shadow projection discs directly beneath the player (scaling dynamically with altitude above island!) and animals, add subtle SSAO/contact darkening under plates and trunks, raise bloom threshold cleanly (`0.96`, strength `0.18`) so ONLY emissive nozzles/cores/plate LEDs softly glow while turf grass & terracotta rock retain matte low-poly richness.

---

## 6. UI Refinement & Consistency
- **Identified Gaps:**
  - Top HUD box wraps too verbosely; pressure-plate popups jump open abruptly without subtle transition; control hint wording can be crisper.
- **Fix Plan:** Tighten minimal frosted-cream HUD pills (`Portfolio V3.4 • Explored`, `Resume PDF`, `Sound`, `Settings`), sleek animated Jetpack thrust meter (`IDLE` / `THRUSTING`), tactile plate prompt, smooth entrance transitions (`rpgModalPop`) in `rpg.css` / scoped modal styles, and keep mobile **Hold Fly** touch ergonomics super responsive.


---

## 7. Final Corrective Pass (Runtime Polish & Verification)
- **Kraken Tentacle Rig**: Rebuilt `build_v34_kraken_tentacle.py` with a smooth curved 10-bone (`Tentacle_0`..`Tentacle_9`) armature, bulbous organic tip, suction-cup detail, `Grip_Anchor`, and 9 NLA clips (`Tentacle_Idle`, `Tentacle_Emerge`, `Tentacle_Approach`, `Tentacle_Grab`, `Tentacle_Lift`, `Tentacle_Transport`, `Tentacle_Release`, `Tentacle_Retract`, `Tentacle_ChickenGrab`). `KrakenRescueController` now uses `AnimationMixer` and open-water anchoring (`findOpenOceanAnchor`) so tentacles never stab through central islands.
- **Rotisserie Thank-You Retrieval**: Added coordinated Kraken retrieval for toasted birds with small-grip `Tentacle_ChickenGrab`, carrying underwater into waves, duplicate/live-bird safeguards, and clean fresh-bird repopulation.
- **Island Thruster Exhausts**: Added `Thruster_Exhaust_Origin_*` recessed nozzle aperture sockets in Blender and replaced sharp `ConeGeometry` spikes in `pocketWorldBuilder.ts` with contoured glowing throats, parabolic bell veils (`LatheGeometry`), downward (`-Y`) particle streams, and smooth exponential output filtering.
- **Full-World Camera Bounds**: Solved exact overview camera distance across all 6 islands' rock undersides, thrusters, and upper canopies in `pocketCamera.ts` so the bottommost Island 1 and uppermost Island 6 fit cleanly without viewport cropping.
- **Central Speech Bubbles Removed**: Removed central `rpg-caption-bar` toast and rescue text captions (`"Placed safely back on grass — dripping wet!"`) so rescue and wetness are communicated visually via tentacle animation, darkened low-roughness cloth sheen, and gravity water droplets.
