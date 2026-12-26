# Portfolio V3.4 — Asset, Adaptation & License Audit

All newly integrated assets originate from `Portfolio-V3/gameassets/references/musicandmodels/` and existing Blender assets in `Portfolio-V3/gameassets/v3_4/blender_sources/`.

## 1. Adapted 3D Models (`blender_assets/build_v34_musicandmodels_wildlife.py`)

| Source File (`musicandmodels/`) | Adaptation & Blender Cleanup | Blender Source (`.blend`) | Exported Runtime GLB (`public/models/v3_4/`) | Size |
|---|---|---|---|---|
| `low-poly-roast-chicken.glb` | Normalized upright alignment & scale (`0.46m`), matte finish (`roughness >= 0.80`), added `Rotisserie_GripPoint` Kraken grab socket | `v34_rotisserie_chicken.blend` | `animals/rotisserie_bird.glb` | 1.0 MB |
| `LookToTheBirds_FreeSample_AmericanRobin_v1.0/Models/American_Robin_Mesh.blend` | Verified 53-joint bird armature, preserved & exported all 23 real NLA clips (`A_Idle_01`, `A_Hop_01`, `A_PeckGround_01`, `A_Preen_01`, `A_Call_01`, `A_Fly_01`, `A_TakeOff_01`, etc.) | `v34_bird_robin.blend` | `animals/bird_robin.glb` | 1.2 MB |
| `q-animals-Chick.glb` | Stripped distorted `scale=131.8` transform offset (`X:-4.83, Z:1.19` drift); baked vertex coordinates to clean `(0,0,0)` unit `Chick_Skeleton` (`0.25m` tall, 5 bones, 598 verts), authored 6 clips (`Chick_Idle`, `Chick_Walk`, `Chick_Peck`, `Chick_Sleep`, `Chick_Hatch`, `Chick_Celebrate`) | `v34_chick_animated.blend` | `animals/chick_animated.glb` | 47 KB |
| `Bird_Duck_Female_01.glb` | Normalized scale/orientation, rigged 17-joint armature, baked 5 clips (`Duck_Swim`, `Duck_Walk`, `Duck_Dip`, `Duck_Preen`, `Duck_Alert`) | `v34_duck_female_animated.blend` | `animals/duck_female_animated.glb` | 410 KB |
| `Bird_Goose_White_01.glb` | Normalized scale/orientation, rigged 17-joint armature, baked 5 clips (`Goose_Swim`, `Goose_Walk`, `Goose_Dip`, `Goose_Preen`, `Goose_Alert`) | `v34_goose_white_animated.blend` | `animals/goose_white_animated.glb` | 270 KB |
| `LowPolyNaturePack/LowPolyNaturePack.glb` | Extracted stylized cattails/reeds, lilypads, shoreline boulders & mossy rim; combined with recessed pond water disc & earthen shoreline | `v34_island3_pond.blend` | `props/island3_pond_habitat.glb` | 71 KB |
| `LowPolyNaturePack` + custom nest/egg geometry | Built woven twig nest + split egg halves rigged with 3 animation clips (`Egg_Idle`, `Egg_Wobble`, `Egg_CrackOpen`) | `v34_nest_egg.blend` | `props/nest_egg_animated.glb` | 128 KB |

## 2. Preloaded Field Recording Audio (`public/audio/v3_4/`)

| Source MP3 (`musicandmodels/`) | Runtime Destination | Size | Spatial Zone Usage |
|---|---|---|---|
| `alex_jauk-garden-outdoor-ambience-201129.mp3` | `/audio/v3_4/garden_ambience.mp3` | 944 KB | Base island outdoor garden ambience |
| `farshad_hamzavi-ambience-birds-wind-422207.mp3` | `/audio/v3_4/birds_wind.mp3` | 3.4 MB | Island 1 Robin habitat & high-altitude flight wind |
| `baranova_n-ducks-wind-birds-332819.mp3` | `/audio/v3_4/ducks_pond.mp3` | 685 KB | Island 3 recessed pond waterfowl habitat |
| `loswin23-stream-water-with-birds-459511.mp3` | `/audio/v3_4/stream_water_birds.mp3` | 1.5 MB | Shorelines, wet splashing, and flowing water proximity |

## 3. Licensing & Attributions (Surfaced in In-Game Credits Modal)
- **American Robin (Free Sample v1.0)**: **Soltorch Games Inc.** (`LookToTheBirds_FreeSample_AmericanRobin_v1.0/LICENSE.txt`).
- **Low Poly Nature Pack**: **Flojuhu** (`LowPolyNaturePack/LICENSE.txt`).
- **Nature & Waterfowl Field Recordings**: `alex_jauk` (`garden-outdoor-ambience-201129`), `baranova_n` (`ducks-wind-birds-332819`), `farshad_hamzavi` (`ambience-birds-wind-422207`), `loswin23` (`stream-water-with-birds-459511`) under the **Pixabay Content License**.
- Attributed in-app inside `Portfolio-V3/src/v3_4/components/PocketModals.tsx` (`Settings & Credits` dialog).
