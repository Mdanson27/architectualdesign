# Phase 18 — Ultra-lightweight rendering progress

Baseline: [f344142bbf20b0280728958e481552c409c7a447](https://github.com/Mdanson27/architectualdesign/commit/f344142bbf20b0280728958e481552c409c7a447) (main verified unchanged at comparison). Development only; no production authorization or deployment.

| Stage | Description | Status |
|---|---|---|
| 18.19 | Sidebar and immersive viewing (priority 1) | Testing — implemented; focused tests pass |
| 18.1 | Complete performance baseline | Testing — static build measured; browser timeout |
| 18.2 | Diagnostics | Testing — implemented; 6 focused tests and 3 browser smoke cases passed |
| 18.3 | Device detection | Testing — implemented; focused tests, build, startup smoke pass |
| 18.4 | Asset partitioning | Testing — offline package generation and full asset integrity tests passed |
| 18.5 | Geometry LOD | Testing — four furniture LODs generated and verified; IFC simplification/runtime switching pending |
| 18.6 | Texture and material optimization | Testing — adaptive studio resolutions and shared texture catalog verified; compressed encoding/atlases/material pooling pending |
| 18.7 | Offline lighting and furniture | Not started |
| 18.8 | Spatial streaming | Not started |
| 18.9 | CPU/GPU resource lifecycle | Not started |
| 18.10 | Visibility and occlusion | Not started |
| 18.11 | Collision/navigation | Not started |
| 18.12 | Frame scheduling | Not started |
| 18.13 | Graphics profiles | Not started |
| 18.14 | 360-degree/static fallback | Not started |
| 18.15 | Recovery/network | Not started |
| 18.16 | Architectural regression | Not started |
| 18.17 | Real-device endurance | Not started |
| 18.18 | Deployment preparation | Not started |

## 18.19 implementation evidence

- Added `src/phase2/phase18-immersive-sidebar.js`: hide/restore, local preference, mobile controls, focus and accessibility state, CSS immersive fallback and native fullscreen recovery.
- Modified `src/phase2/actual-house.js`: initialize controller, M menu toggle, Shift+M floor map (previous M shortcut), Escape exits immersive. No renderer, camera, architectural asset, or navigation logic changes.
- Added `tests/verify-phase18-sidebar.mjs`.
- Implementation commits: `0a85e1f10d5834c676863361adc00fb2b529bb45`, `5d13ba97f42e5084a156901fb634d70ac1d0f627`, `202504410d1715933b43455820fae5af86ce61ed`. Test commit: `b1f004b335498fa305e8fd71f342002b33680b98`.
- 2026-12-15: exact committed controller and test retrieved from branch and executed in a temporary isolated directory on Windows, Node v24.20.0. Syntax check and `node --test tests/verify-phase18-sidebar.mjs` passed, 7/7. Temporary files removed. These are mocked-DOM controller tests, not visual browser or real-device rendering tests.
- GitHub comparison before this tracker: four commits ahead, zero behind main; only the three listed files changed.
- Renderer resolution policy still uses full viewport size and adaptive DPR; no resizing was added by the menu controller. Actual frame time and memory impact not measured.
- Immersive intentionally retains restore and essential touch/door controls; existing canvas capture remains separate. UI-free screen recording acceptance is pending.

### Outstanding 18.19 acceptance

- Full Vite build and browser tests; real desktop and touch interaction; focus, pointer lock, fullscreen and Escape behavior; mobile floor/menu reachability; camera/floor/light state before/after toggles; canvas dimensions and DPR before/after; capture overlays; architectural regression.
- Do not mark stage verified until these gates pass.
- Existing architectural baseline counts are handover values, not remeasured here.

## 18.1 baseline evidence

See [2026-12-15 baseline report](phase18-baseline-20261215.md). Exact detached baseline build exited 0, manifest reports 76 layers and 2,575 indexed products; preferred compressed size 12,027,944 bytes. Local browser measurement ended after 98.577 seconds with a DevTools evaluation timeout before readiness. No scenario samples. Local KTX2 output absent. Benchmark harness committed; browser retry, room-level and memory measurements pending.

## 18.1 baseline plan

Benchmark the unoptimized main commit and separately the 18.19 UI branch after browser acceptance. Use reproducible camera positions, room routes, lighting and floor changes, fixed viewport and network profiles; separate cold-cache and warm-cache runs. Record initial transfer, first usable interaction, per-asset transfer, frame intervals (median/p95/p99), renderer draw calls/triangles, JS heap where supported, estimated decoded geometry/texture/GPU resources, navigation/collision work, shader stalls and context losses. Repeat room/floor loops and record peak and post-warmup growth. Use null/unavailable for unsupported instrumentation; distinguish software GPU/emulation from actual devices. No performance claim until measurements are obtained.

Implementation progress: 4/19 stages implemented, 18.5 and 18.6 partially implemented, 18.1 partially measured; 0/19 fully verified. No measured performance improvement claimed. No merge or publication.

## 18.2 diagnostics evidence — 2026-12-15

- Implementation commits: `20bb8ef1e0033a55893aba0727ccc609909af4c9`, `e6ae3c84c9844e1833c1a77f3f4b3141c6b0ae46`. Test commit: `5abe72780fb353bb324a4ae457f22086ad4e0b41`.
- Files: `src/phase2/phase18-diagnostics.js`, `src/phase2/actual-house.js`, `tests/verify-phase18-diagnostics.mjs`.
- Activate only on localhost/127.0.0.1 using `actual-house.html?preview&qa&diagnostics`; use `window.__AutoMindsDiagnostics.snapshot()` for JSON and `refreshResources()` for an explicit resource scan. Close button releases observers, UI and timer. No diagnostics observer, panel or timer is created without opt-in. No remote telemetry.
- Tracks renderer creation, metadata, textures, individual layer load/attachment, enhancements, batching, ready and first rendered frame; bounded frame intervals and CPU render/collision samples; long-frame observer when supported; pending layer operations; graphics mode, source layer IDs, provisional room lookup, residency, renderer counts, device indicators, context events, warnings and optional JS heap. Resource scan deduplicates CPU backing buffers and estimates RGBA8-equivalent mipmapped textures and compressed payload sizes; actual GPU allocations, shader compilation, decoded temporary data and browser cache bytes are not measurable here. Room package tracking awaits 18.4/18.8. No performance improvement claimed.
- Exact branch head checked out in isolated D:\\AutoMinds-Spaces-Phase18-Diagnostics; syntax check for actual-house.js passed. Focused Node tests passed 6/6, combined with sidebar tests 13/13. Vite transformed 87 modules and built in 8.97 s. Output contains the compressed manifest and 147 GLBs; zero KTX2 files. Final postprocessing exit code was not captured, so only Vite and observed assets are confirmed. Bundle warning for chunks >500 kB remains; actualHouse gzip increased from 209.50 kB baseline to 214.28 kB with both 18.19 and 18.2.
- Actual Chrome browser smoke test, headless SwiftShader on Windows, deliberate HTTP 404 for IFC assets: 3/3 passed (normal preview no panel/API; diagnostics parameter without QA no panel/API; local QA+diagnostics shows panel/API and records renderer-created, manifest-fetch-start, initialization-failed). Raw local report: D:\\AutoMinds-Spaces-Phase18-Diagnostics\\phase18-diagnostics-smoke.json. This is a startup/error-path smoke test, not proof of full architectural scene rendering or performance.
- Outstanding: complete full-scene browser run, validate actual frame/room/memory samples and observer overhead, revisit 18.1 readiness timeout, and execute architectural regression and 18.19 full visual acceptance. Production unchanged.

## 18.3 device detection — 2026-12-15

- Implementation commits: `48118fa66d9a7ab9f17bc05f1e3a336359ab91a1`, `b2ac9fd55b236a56efc142d037366aa6a717a603`, `0a72c55238b27869667184a193b3db8e97303db4`; test commit `b1e343cbd8652e8881222a782d481c5398d62a66`.
- Files: `src/phase2/phase18-device-capabilities.js`, `src/phase2/phase12-adaptive-graphics.js`, `src/phase2/actual-house.js`, `tests/verify-phase18-device-capabilities.mjs`.
- Coarse advisory device hints plus actual existing WebGL context limits; no second context, debug renderer fingerprint, or startup stress test. Constrained/unknown devices start lightweight with one concurrent layer load, standard devices balanced with two; sustained frame-time evidence governs subsequent resolution changes. Normal renderer starts without antialiasing and with default power preference; legacy localhost QA retains antialiasing and high-performance preference for reference captures. Hardware dimensions constrain DPR. Data-saving/network deterioration resets to conservative quality; context loss pauses rendering and restoration resets adaptation. Unsupported initialization displays an explicit error; static/360 fallback and manual profile UI are not yet implemented. Room assets still load in full; no RAM or FPS improvement established.
- Exact detached checkout b1e343c in isolated D:\\AutoMinds-Spaces-Phase18-Diagnostics. Syntax check passed. Node combined tests: 23/23 (9 new, 13 earlier, 1 legacy phase12 suite), exit 0. Full npm build exit 0, Vite 12.66s, 76 compressed layers (67 meshopt), 35 furniture assets/70 variants. KTX2 tools unavailable locally; canvas fallback enabled. Build log `phase18-device-build-verified.log`, exit record `phase18-device-build-exit.txt`.
- Re-ran existing Chrome SwiftShader startup/error-path smoke: 3/3 passed, deliberate manifest 404; confirms renderer initialization and diagnostics gating on the new build, not full-scene rendering or actual device adaptation. Device tests use simulated hints and synthetic frame intervals. Full-scene browser acceptance, real hardware/device tests, architectural regression, and 18.1 benchmark remain pending. No deployment or merge.

## 18.4 spatial partitioning — 2026-12-15

- Implementation commits: `e6d8c696563601ad8ca7de5b39faa43f65ba9a11`, `f4ae864f0e194fce213d5b69abebb10bdc556aae`, `845125b80a18d543849afa7439e758dc62e4eb5b`, `3d23818c73acc337069a718c47e292e5356230b4`. Test commit: `243dc8cc5618b2844caf821529e10ea17cc6a5ca`.
- `scripts/phase18-spatial-packages.mjs` generates lossless GLB subsets after existing compression/furniture steps; reuses untouched source GLBs and their verified existing compressed alternatives where possible. Each asset stores original layer metadata, source node index, IFC GUID, SHA-256, encoded/decoded size, bounds, package ownership and dependencies. Flat source-node transforms, primitive data, accessors, material data and binary buffer-view bytes are verified against originals. Unsupported formats fail closed. No source geometry or current browser loader was modified.
- Actual output: 76 original layers, 2,441 exported GLB nodes (all indexed; original element index remains 2,575), 112 assets, 19 logical packages (14 nonempty), 46 intact original asset references, 66 split fragments. Raw asset total 47,034,548 bytes, gzip 17,587,772 bytes, preferred representation 14,432,222 bytes; added fragment GLBs and gzip sidecars total 28,023,098 bytes. Original full-house preferred compressed baseline is 12,027,944 bytes; splitting increases full-set preferred download size because split fragments have gzip, not regenerated meshopt. No improvement in actual traffic or RAM has been established.
- Shared global/ground/first/roof/exterior structure remains protected; fully disjoint exterior objects receive an exterior package. Only furniture fully enclosed by a single provisional room sketch receives exclusive room ownership. Six room furniture packages have assets and four are empty; unresolved/overlapping furniture remains floor-shared. All structural packages are dependencies of room packages in this conservative first version, so a room request alone is not yet a low-memory load path. No certified architectural room boundaries or new IFC ownership claims. Existing procedural furniture catalog: 35 asset definitions, 70 verified variants, no room placement partition yet.
- Full branch build exit 0 on isolated D:\\AutoMinds-Spaces-Phase18-Diagnostics checkout, Vite 10.14s. KTX2 tooling remains unavailable and canvas fallback enabled. Combined Node tests: 29/29, 0 skipped, including 6 new tests and actual full-build manifest/asset verification (2.827s). Hash-verified generated manifest `/ifc/house/phase18-spatial/manifest.461bb63ff3af6660.json`, SHA-256 `461bb63ff3af6660197bad87aebead8ed7909fa3bfb3d4c0a1f8e58e890acd2d`, 468,821 bytes. Generated files are build outputs, not committed binary artifacts. Local logs `phase18-spatial-full-build.log` and `phase18-spatial-full-tests.log`, both exit files 0.
- Pending full browser loading/visual acceptance of partitioned GLBs, independent structural/portal dependency refinement, actual room-local procedural furnishing placement and LOD variants, runtime streaming and lifecycle. Current renderer continues original full-house loading, deliberately untouched until later stages. No production deployment or merge.

## 18.5 geometry LOD — 2026-12-15

- Implementation commits: `7330826ee7d9634a41aa7866ce0042619eca0e95`, `1f8aada4b908ec15b6c4f9c35bc6386f23d6bf32`, `066dfa86823fd7cfdfae662405ef7d279de9ece6`, `2957393bce0b2692ede6702b282fd7166a7756ec`. Tests: `c72873b4f7e3c36a504e6eff7c1ae6540aead8a4`.
- Added medium and ultra procedural tessellation alongside legacy high and low in `src/phase2/phase14-furniture-library.js`; four-level catalog generated by `scripts/phase18-geometry-lod.mjs`; existing high/low file references reused, new medium/ultra variants hashed. New pure projected-size LOD selection policy, hysteresis and missing-variant fallback in `src/phase2/phase18-geometry-lod-policy.js`. No runtime LOD switching yet. All 112 IFC spatial assets explicitly retain source LOD0 for every tier, not misleadingly labeled as decimated. Collision geometry and IFC source remain unchanged; furniture envelopes verified within 0.0001 m.
- Build results for 35 catalog assets / 140 variants (70 newly generated): LOD0 165,319 triangles / 11,049,344 bytes; LOD1 75,927 / 5,679,896 (54.07% triangles saved); LOD2 25,479 / 2,252,392 (84.59%); LOD3 5,983 / 689,984 (96.38%). These are aggregate uninstanced furniture catalog totals, not full scene, browser memory or actual rendered triangles. Source GLB count: 2,525,817 triangles over exported node instances, of which proxies 2,136,373, furniture 191,232, railings 165,012, columns 7,644, doors 9,816, slabs 9,136, walls 6,092, windows 512. Heaviest proxy names include FU - 005, FU - 020, FU - 011; metadata labels alone do not certify safe simplification. Source proxy/furniture/structural LOD and visual equivalence need further work.
- Exact branch checkout `c72873b4f7e3c36a504e6eff7c1ae6540aead8a4` on isolated Windows worktree. Full build exit 0; Vite 10.27s. Combined tests 34/34, zero failures/skips (5 new tests). Manifest `/furniture/phase18-lod/manifest.8fac9c7fc6a75e7c.json` SHA-256 `8fac9c7fc6a75e7c34bb57e2d9063b240d3f8e41b7385b18fdb9dd41f401ac2e`, 159,752 bytes. Logs: `phase18-lod-build.log`, `phase18-lod-tests.log`, exit records both zero. KTX2 tooling still unavailable locally.
- Pending: visually validate all four furniture levels, identify safe imported proxy/mesh simplification and generate actual lower IFC variants where justified, preserve openings and collision logic, integrate streamed selection and eviction, measure actual RAM/FPS and full-scene visual acceptance. Do not call Phase 18.5 fully implemented or claim entire-house reduction. No merge, source IFC changes or deployment.

## 18.6 texture and material optimization — 2026-12-15

- Implementation commits: `303850d8f853e75e5e494b0f61d44cec4fb5437e`, `3904469a5dcb788ce1af4eb86eda774435571720`, `3ac26ba252f6f3dbcb5796494d41557889139f8f`, `7456336a465e2d71d8b8f2525c1f3cfd9dbf536c`, `431b5353cb224c9ad76f8486ed149449f56a724c`, `195d86fc89dfbcec596d33b6bae3e904b68ac335`, `7b7c559a012ef16e0571c148509203cb3feddff1`, `a24040357f1a4079298388ab703a8dc3804494d2`; tests `a14834bf7cf420c5654d595afa2f2a20e1bb5c24`; optional KTX bake temporary filename fix `1d7b9e8a2c88ec4c32cc5f4b39a13f60912107ec` after tested build.
- Six existing shared studio canvas textures are generated directly at 256px for conservative/data-saving devices, 512px for standard and reference QA, 128px for tighter reported hardware limit. Pattern drawing coordinates, UVs, wrap and material assignments retained; reduced resolution changes fine texture appearance and requires visual acceptance. Fixed session resolution avoids churn. Anisotropic filtering bounded by device capabilities. RGBA8 mip-equivalent estimates for six maps: 8,388,600 / 2,097,144 / 524,280 bytes respectively (approximately 75% or 93.75% reduction). Actual GPU allocated bytes not measured. Roof texture unaffected.
- Optional Phase 13 KTX2 bake now requests 512/256/128 mip chains and runtime selects exact-resolution variants only. No higher-res download when the variant is missing; canvas fallback retained. KTX tooling unavailable in local build, so actual KTX2 output, transcoding, color/orientation comparison and GPU compression savings are NOT verified. Latest filename-only KTX fix not included in the verified build; no executed encoder path.
- Shared catalog: nine hashed PNGs (wood, stone, cloth at 128/64/32). All 160 embedded image references across 140 furniture GLBs matched exactly three original 128px image hashes. 427,508 embedded bytes versus 10,227 unique bytes, 417,281 potentially redundant bytes across the catalog. Current GLBs retain embedded images; no runtime deduplication or realized transfer/VRAM savings claimed. Atlas construction and material pooling deferred until visual and shared-resource semantics are established; repeat textures must not be naively atlased.
- Exact isolated Windows build `a14834bf7cf420c5654d595afa2f2a20e1bb5c24`: npm build exit 0 (Vite 12.04s); all 40 combined tests passed, none skipped, 6 new tests. Shared catalog `/phase18-textures/manifest.f5a3ee3ce7c231f1.json`, SHA-256 `f5a3ee3ce7c231f1f81d7882d25ed23ceb59237652335988d88245ad74053af1`, 66,184 bytes. Logs `phase18-texture-build.log`, `phase18-texture-tests.log`, exit records both 0.
- Chrome SwiftShader startup/error-path smoke, simulated navigator memory/CPU indicators 2 GiB/2 logical CPUs, manifest deliberately blocked: 3/3 passed. Normal preview created six 256x256 studio canvases plus roof 256; diagnostics parameter alone same; local QA created six 512x512 studio canvases plus 256 roof, diagnostics reported expected memory estimate. Local report `phase18-texture-smoke.json`. Not a full-house visual or real-device memory benchmark.
- Pending actual compressed texture build/verification, full-scene visual testing, true atlas/material reuse and furniture shared-texture integration. No merge or production deployment.
