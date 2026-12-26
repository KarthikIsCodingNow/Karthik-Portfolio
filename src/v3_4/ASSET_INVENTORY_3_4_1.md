# Portfolio V3.4.1 — Master Asset Manifest & License Ledger

Recursive inventory of `Portfolio-V3/gameassets/3.4.1-references/` + existing V3.4 models.

## 1. Player Character & Animation Library
| Asset | Source | Format & Stats | Use in V3.4.1 | Action / Licence |
|---|---|---|---|---|
| Wasteland Trader Humanoid Base | `3.4.1-references/wasteland-trader_euslw7.glb` | GLB, 4,344 tris, 25 Mixamo bones (`mixamorig:*`), 38 clips (`idle`, `walk`, `run`, `sit`, `interact`, `wave`, `tread_water`, etc.) | Base humanoid rig & limb meshes (`head`, `upperChest`, `hips`, arms, bending knees, ankles, shoes) | Recolor & outfit in Blender (curly hair, glasses, blue blazer, white shirt, coral tie, blue trousers, yellow shoulder satchel, integrated backpack jetpack w/ `Jetpack_Left/Right_Exhaust` sockets) -> `six_islands_player.glb` |
| Universal Animation Library | `3.4.1-references/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb` | GLB, 65 bones, 43 CC0 clips (`Jump_Start`, `Jump_Loop`, `Jump_Land`, `Swim_Idle_Loop`, `Swim_Fwd_Loop`, etc.) | Reference/retargeting curves for flight takeoff, landing knee compression & tread-water swimming | Quaternius CC0 1.0 |

## 2. Wildlife & Rotisserie
| Asset | Source | Format & Stats | Use in V3.4.1 | Licence |
|---|---|---|---|---|
| American Robin | `LookToTheBirds_FreeSample_AmericanRobin_v1.0/GLB/American_Robin_Mesh.glb` | GLB, 1,424 tris, 53 bones, 22 clips (`A_Idle_01`, `A_Hop_*`, `A_Fly_01`, `A_PeckGround_*`, `A_Call_*`) | Island 1 starting adult bird (1 at spawn, max 5) | Soltorch Commercial/Personal Sample License |
| Chicken (Rigged) | `LowPolyFarmAnimals_FreeSample/glb/chicken.glb` | GLB, 1,070 tris, 13 bones, 7 clips (`Idle`, `Walk`, `Run`, `Eat`, `Flap`, `Death`, `Lie`) | Island 2 starting adult chicken (1 adult + 1 unhatched egg) | EH98 Commercial-Free Sample |
| Chick (Animated) | `3.4.1-references/q-animals-Chick.glb` + existing `chick_animated.glb` | GLB, 330 tris, 10 bones + custom `Chick_Hatch/Idle/Peck/Walk` | Island 2 egg hatchling growing into adult chicken | Retain existing rigged multi-clip GLB |
| Male Duck & Grey Goose | `Bird_Duck_Male_01.glb`, `Bird_Goose_Grey_01.glb`, plus rigged `duck_female_animated.glb`, `goose_white_animated.glb` | 17 bones, textured + animated (`Swim`, `Walk`, `Idle`, `Dip`, `Preen`) | Island 4 Pond adult waterfowl (1 at startup) + hatched ducklings (max 5) | Copy textures/variants safely |
| Rotisserie Bird | `musicandmodels/low-poly-roast-chicken.glb` -> `rotisserie_bird.glb` | GLB, golden-brown cooked chicken | Spawned cleanly when active directional jetpack thrust roasts a bird/chicken/duck | Already integrated; ensure non-mirrored upright pivot |

## 3. Kraken Tentacle
| Asset | Source | Format & Stats | Use in V3.4.1 | Action |
|---|---|---|---|---|
| Kraken Tentacle Blend & GLB | `Tentacle.blend` (28 bones, 63k tris), `kraken-tentacle.glb` (3,874 tris), existing `kraken_tentacle.glb` (10 bones, 9 clips) | Multi-segment organic mesh + suckers | Player ocean rescue wrap/lift/place + cooked animal pickup + rare ambient fish catch | Refine organic sculpt + 10-bone chain in Blender & add `Tentacle_AmbientFishCatch` clip |

## 4. Ocean, Boats, Surfers & Underwater Sea Life
| Asset | Source | Format & Stats | Use in V3.4.1 | Licence |
|---|---|---|---|---|
| Boats & Harbor Props | `SaltwindHarbor_GLB/models/SW_Boat_Sailboat.glb`, `SW_Boat_Fishing.glb`, `SW_Boat_Rowboat.glb`, `SW_Prop_Buoy_Marker.glb`, `SW_Nat_Reeds.glb`, `SW_Prop_Seagull_Flying.glb` | GLB + 512x512 palette | Spline-sailing ocean vessels, buoys, flying sea gulls, recessed Island 4 pond reeds | CC0 1.0 |
| Surfboards & Swimmers | `low_poly_surfboards.glb` + stylized character/swimmer rig | GLB (6 surfboard variants, 2,016 tris) | Ambient surfers gliding sea splines & swimmers performing ocean swim strokes | Retain CC0/attribution |
| Underwater Pack | `LowPolyUnderwaterPack_v1.0/GLB/*.glb` (`shark`, `sea_turtle`, `fish_clown`, `fish_small`, `jellyfish`, `coral_branch`, `coral_brain`, `coral_fan`, `kelp`, `sea_rock_big`, `sea_rock_small`, `shipwreck_hull`, `treasure_chest`, `starfish`, `crab`) | Static low-poly GLBs | Deep ocean reef floor, kelp sway, schooling fish, swimming turtles & patrolling sharks + subtle bubbles | Copyright reodesuxz (credit preserved in `LICENSES.txt`) |

## 5. Water VFX Spritesheets (8x8 = 64 frames, 30fps, RGBA)
All 12 sheets verified `2048x2048` 4-channel RGBA (`ch=4`, transparent alpha background, top-left row-major `8x8` frames). Downscaled to `1024x1024` inside `public/textures/v3_4/vfx/` for fast browser loading:
- `water_splash_sheet.png` — ocean plunger & Kraken emerge bursts
- `water_ripple_loop_sheet.png` — expanding ocean & Island 4 pond ripples
- `boat_wake_loop_sheet.png` — trailing sailboat/fishing/rowboat & surfer wakes
- `waterfall_loop_sheet.png` & `water_stream_loop_sheet.png` & `wave_crash_sheet.png` — Island 5 waterfall mist, stream overlay & sea crash
- `underwater_bubbles_loop_sheet.png` — player underwater sink & Kraken underwater swim bubbles
- `droplet_splash_small_sheet.png` & `dripping_loop_sheet.png` — jetpack downwash droplets & wet player dripping
- `puddle_step_splash_sheet.png` — drying puddle step splashes

## 6. Foliage, Vines, Sky HDRI & Audio
- `Plant_Sampler/glTF/` + `Animated/glTF/`: grasses (`Plant_Grass_Tuft_M_01_Animated.glb`), daisies, ferns, low shrubs, round bushes (CC0 1.0)
- `hanging-vine-curtain-v1-lod0.glb`, `short-hanging-vine-v1-lod0.glb`, `rock-cascade-waterfall-ce12ca.glb`
- `DaySkyHDRI001B_4K/DaySkyHDRI001B_4K_TONEMAPPED.jpg` -> `public/textures/v3_4/day_sky_hdri.jpg` (`2048x1024` subtle sky panorama + IBL env map)
- Audio (`3.4.1-references/`): `gentle_waves_stereo.wav` (CC0 67.7s loop), `alex_jauk-gentle-water-flowing-and-splashing-191140.mp3` (6.67s waterfall), `dragon-studio-underwater-sounds-376891.mp3` (22.07s underwater), `dragon-studio-water-splash-effect-443133.mp3` (2.04s splash), `shut_up_ghost-bubbling-water-sound-effect-136528.mp3` (bubbles), `soundsforyou-forest-ambience-with-cuckoo-birds-chirping-123046.mp3` (144.8s island breeze/bird ambience)
