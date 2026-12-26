# Portfolio V3.4 — Preloading & Performance Architecture Report

## 1. Preloading & Runtime Readiness
- **Synchronous Game Gate (`V3_4App.tsx` + `pocketAssetLoader.ts`)**:
  - `preloadAllPocketAssets()` pre-fetches Rapier WASM (`init()`), all 27 GLBs in `POCKET_ASSET_URLS`, all 4 Pixabay nature audio files in `POCKET_AUDIO_URLS` (`preloadAudioAsset`), and pre-warms project cover images + certificate logos (`warmPortfolioImages`) before allowing the loading screen to reach 100%.
  - Eliminates mid-flight geometry pop-in, uncached Kraken tentacle stutters, and missing V2 slide thumbnails on pressure plate activation.

## 2. Wildlife & Audio Memory Budget
- **Rigid Species Population Ceiling**: `ISLAND_MAX_POPULATION = 5` caps total live skinned meshes per inhabited island (max 4–5 Robins on Island 1, max 5 Chickens/Chicks on Island 2, max 5 Waterfowl on Island 3).
- **Single AnimationMixer Per Creature**: Each spawned bird/chicken/chick/duck/goose owns a single `THREE.AnimationMixer` cloned cleanly via `SkeletonUtils.clone` inside `createPocketAnimatedInstance`, using smooth `crossFadeTo` instead of per-frame geometry rebuilding.
- **Pooled World VFX**: Ocean ripples, bubble wakes, thruster exhaust plumes, and flame particles reuse fixed object pools (`pocketWorldBuilder.ts`) to prevent GC frame hitches.
- **Zero-Restart Spatial Audio**: `CozyAudioEngine` decodes each cached MP3 `ArrayBuffer` (`raw.slice(0)`) once after user gesture and continuously modulates Web Audio `GainNode` levels smoothly using exponential decay curves based on distance from Island 1 and Island 3.

## 3. Verified Production Build & TypeScript Check
Executed inside `Portfolio-V3/`:
- `npx tsc --noEmit`: passed with exit code `0`.
- `npm run build`: succeeded in `547ms`.
  - `dist/assets/index-6wTDW8FJ.css`: `95.13 kB` (`32.74 kB` gzip)
  - `dist/assets/index-D_zSZbEk.js`: `5,724.63 kB` (`2,057.93 kB` gzip)

*(Note: Bundle size reflects bundled Three.js + Rapier WASM + local font/UI assets as built cleanly by Vite without code-splitting regressions.)*
