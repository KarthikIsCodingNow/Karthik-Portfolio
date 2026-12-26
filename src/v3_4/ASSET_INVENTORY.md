# Portfolio V3.4 — Six Islands: 3D Asset Inventory & Selection

Inspected directly from `/Users/karthikeyaganugula/Downloads/Projects/Portfolio/Portfolio-V3/gameassets/3dasset/` while keeping every original file untouched.

---

## 1. Inspected Source Asset Packs

| Pack / File | Category | Formats | Rigged / Animated | Textures | License | Decision & Intended Use in V3.4 Six Islands |
|---|---|---|---|---|---|---|
| `RascalVillage3D_Free_v1.1` (`JustaDev101`) | Buildings, villagers, animals, village props | `.glb`, `.fbx`, `.obj` | Yes (`villager_walk_animated.glb`, `lamp_animated.glb`, `chicken_animated.glb`, `windmill_animated.glb` with `"Loop"` clip) | Embedded 512×512 color atlas (`atlas_default.png`) | Free & commercial use inside compiled game (`LICENSE.txt`) | **SELECTED (Core Architectural & Prop Family)** — Cozy buildings (`cottage_thatched_1`, `house_timber_red`, `chapel`, `well_roofed`), villagers (`villager_walk_animated`, `villager_merchant`, `villager_farmer`), bridge/stairs props (`bridge`, `bench`, `barrel`, `crate`, `signpost`, `lamp_animated`), animals (`goose`, `dog`). |
| `RascalWoods3D_Free_v1.1` (`JustaDev101`) | Trees, flowers, rocks, water props, woodland critters | `.glb`, `.fbx`, `.obj` | Yes (`tree_oak_animated.glb`, `rabbit_hop_animated.glb`, `campfire_animated.glb` with `"Loop"` clip) | Shared embedded 512×512 color atlas | Free & commercial use inside compiled game (`README.txt`) | **SELECTED (Core Nature Family)** — Trees (`tree_oak_animated`, `tree_apple`, `tree_pine_medium_1`, `tree_willow_1`), flowers (`flowers_yellow`, `flowers_red`), flora (`mushrooms_cluster`, `lily_pads`), rocks (`rock_mossy_1`), critters (`bird_blue`, `rabbit_hop_animated`, `frog`). |
| `LowPolyFarmAnimals_FreeSample` (`EH98`) | Animated farm wildlife | `.glb`, `.fbx`, `.blend` | Yes (`chicken.glb`: 13 bones; `Idle`, `Walk`, `Run`, `Eat`, `Lie`, `Death`, `Flap`) | Flat-shaded vertex/material colors (no external textures) | Royalty-free commercial (`README.txt`) | **SELECTED (Courtyard Wildlife)** — Animated chicken patrolling Island edge (`farm_chicken.glb`). |
| `kenney_platformer-kit` (`Kenney`, v3.0) | Modular blocks, steps, signs, switches | `.glb`, `.fbx`, `.obj` | Static | Embedded palette texture | CC0 1.0 Public Domain (`License.txt`) | **SELECTIVELY ADAPTED / EXCLUDED** — Excluded generic toy blocks in favor of custom beveled wooden bridges, stone stepping paths, and sculptural Blender islands matching the hand-drawn reference style. |
| `Ultimate Platformer Pack - Dec 2021` | Sci-fi/cartoon character & chunky platformer nature | `.fbx`, `.gltf` | Yes (`Character.fbx`) | Embedded vertex/standard materials | Included pack | **EXCLUDED** — Stylized toy bunny/cartoon proportions conflict with Rascal low-poly cozy aesthetic and our custom character reference drawing. |
| `low_poly_village.glb` | Single merged terrain/village scene (14.6 MB) | `.glb` | Static | Embedded | Reference asset | **EXCLUDED** — Monolithic 14.6 MB single-scene blob unsuitable for modular compact six-island layout. |

---

## 2. Custom Blender 5.3.1 Authored Assets (V3.4 — Six Islands)

| Output File | Blender Source | Rigged / Animated | Purpose in V3.4 Six Islands |
|---|---|---|---|
| `/models/v3_4/characters/six_islands_player.glb` | `gameassets/v3_4/blender_sources/v34_six_islands_player.blend` | Yes (`PlayerArmature`, 14 bones; `Idle`, `Walk`, `Run`, `Jump`, `Land`, `Turn`, `StandPlate`, `Interact`) | **Custom Player Character matching Reference Drawing 1** — Curly dark hair, glasses, recognisable face, blue suit jacket, white shirt, coral-red tie, blue trousers, dark shoes, grey draped shoulder scarf accessory, golden-yellow hip pouch/lantern-charm accessory. |
| `/models/v3_4/six_islands_world.glb` | `gameassets/v3_4/blender_sources/v34_six_islands_world.blend` | Yes (6 separate `PlatePad_*` depressible meshes + indicator trim) | **Custom Six-Island Zigzag Diorama matching Reference Drawings 2 & 3** — 6 distinct floating grass-topped tapered earthen/rocky islands (`Island_1`..`Island_6`) rising from foreground-right to upper-right summit, oak bridges + stone stepping paths + short stairways connecting `1 -> 2 -> 3 -> 4 -> 5 -> 6`, and 6 blue rectangular raised pressure plates (`Plate_profile`, `Plate_projects`, `Plate_certifications`, `Plate_education`, `Plate_skills`, `Plate_resume`). |
