# Portfolio V3.4 — Environmental Art Direction Audit & Asset Integration

## 1. Integrated Reference Environment Assets
All requested assets from `gameassets/references/environmentmodels/` were inspected inside Blender (`build_v34_env_upgrade.py`) and integrated cleanly:
- **Tevy Hanging Vine Curtain & Short Hanging Vine** (`vine_curtain.glb`, `vine_short.glb`): Preserved original `EXT_meshopt_compression` & `KHR_texture_basisu` (BasisU KTX2 leaf cutout textures) by adding native `KTX2Loader` (`/basis/`) + `MeshoptDecoder` support inside `pocketAssetLoader.ts`, skipping billboard shadow casting on `alphaTest` cards to avoid rectangular ground shadows.
- **Poly Molly Garden Rose Arch** (`garden_rose_arch.glb`): Normalized bottom-centered (`1.55m x 0.72m x 2.42m`), matte-tuned (`roughness: 0.84`), scaled to `1.14x` (`~1.77m wide x 2.76m tall`), and mounted cleanly over `bench_i6` (`(1.95, 0.0, -1.55)`, `rotY = -0.70`) on Island 6 with subtle blossom/leaf wind sway.
- **MistyStormRain Low-Poly Plant Sampler** (`plant_grass_tuft.glb`, `plant_fern.glb`, `plant_daisy.glb`, `plant_shrub_low.glb`, `plant_bush_round.glb`): Stripped collider helper proxies (`-convcolonly`), normalized roots & roughness (`0.82–0.88`), and converted grass/daisies into pooled `InstancedMesh` draws.
- **Polyfork Rock Cascade Waterfall** (`rock_cascade_outlet.glb`): Stripped loose plank piece, anchored at Island 5's open-sea edge (`WATERFALL_ISLAND5_LOCAL`), feeding directly into the volumetric water chute.

## 2. Waterfall Rebuild — One Coherent Volumetric Primary Stream (Island 5 -> Sea)
- Removed all inter-island ribbons (`5 -> 3 -> 2`) so there is **one primary waterfall** pouring off Island 5's rocky outlet lip smoothly into `OCEAN_Y = -3.65`.
- Built a custom 3-lobe rounded volumetric chute (`wfCoreGeo` + `wfOuterGeo`) with non-uniform width taper, smooth front/side volume thickness, downward scrolling animated UV streaks, translucent cerulean contrast (`#1e92c4` over `#0f72a3` core), gravity-following plume beads (`wfBeadInst`), and sea-impact splash collar, foam churn puffs, mist, and expanding concentric ocean ripples.

## 3. Vine Length, Leaf Clusters & Secondary Motion
- Asymmetric placement of long vine curtains (`scale 0.52..0.62`, up to `2.65m` cascade) and shorter strands (`scale 0.38..0.48`) along selected cliff faces of Islands 6, 5, 4, 3, and 1, strictly maintaining `>= 0.98m` clearance around every thruster module and waterfall outlet.
- Attached to each island's dynamic Rapier `THREE.Group` with depth-squared delayed wind motion (`attachHangingVineWind`) keeping upper roots anchored to grass rims.

## 4. Restrained Grass, Flora & Negative Space
- Lowered grass density cleanly from `380` spiky procedural clusters to **`128` curated instanced `plant_grass_tuft` clusters** strictly on Islands 1, 3, and 6 (zero grass tufts on Islands 2, 4, and 5), clumped organically near rims, trees, and rocks while preserving wide clear walkways around all 6 pressure plates, signs, benches, spawn point, pond, and waterfall outlet.
- Instanced `plant_daisy` blossoms (`10` max on grass islands, `5` max on others) plus handcrafted shrubs, round bushes, and ferns accent natural corners cleanly.

## 5. Verification & Manual Visual Checks Needed
- Please verify live at `http://localhost:5173/` inside the browser WebGL context:
  1. **Tevy Vine Leaf Cutouts:** Confirm KTX2 leaf cutout textures render crisp serrated green foliage blades (never plain white boxes) beneath Islands 6, 5, and 4 rims cleanly clear of thrusters.
  2. **Island 5 Waterfall:** Trace `rock_cascade_outlet.glb` -> curved volumetric 3-lobe blue chute -> ocean splash collar, foam puffs, droplets & ripples (confirm zero flat strips or multi-island drops).
  3. **Island 6 Landmark:** Confirm Poly Molly's rose-covered arch stands prominently behind/over `bench_i6` without obscuring `6. Resume`.
  4. **Island 1–6 Grass & Negative Space:** Confirm shorter natural `plant_grass_tuft` clusters frame edges cleanly on Islands 1, 3, and 6 while keeping plates clear and Islands 2, 4, 5 tuft-free.
