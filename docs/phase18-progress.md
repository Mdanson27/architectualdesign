# Phase 18 — Ultra-lightweight rendering progress

Baseline: [f344142bbf20b0280728958e481552c409c7a447](https://github.com/Mdanson27/architectualdesign/commit/f344142bbf20b0280728958e481552c409c7a447) (main verified unchanged at comparison). Development only; no production authorization or deployment.

| Stage | Description | Status |
|---|---|---|
| 18.19 | Sidebar and immersive viewing (priority 1) | Testing — implemented; focused tests pass |
| 18.1 | Complete performance baseline | Testing — static build measured; browser timeout |
| 18.2 | Diagnostics | Testing — implemented; 6 focused tests and 3 browser smoke cases passed |
| 18.3 | Device detection | Not started |
| 18.4 | Asset partitioning | Not started |
| 18.5 | Geometry LOD | Not started |
| 18.6 | Texture and material optimization | Not started |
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

Implementation progress: 2/19 stages implemented, 1 additional stage partially measured; 0/19 fully verified. No measured performance improvement claimed. No merge or publication.

## 18.2 diagnostics evidence — 2026-12-15

- Implementation commits: `20bb8ef1e0033a55893aba0727ccc609909af4c9`, `e6ae3c84c9844e1833c1a77f3f4b3141c6b0ae46`. Test commit: `5abe72780fb353bb324a4ae457f22086ad4e0b41`.
- Files: `src/phase2/phase18-diagnostics.js`, `src/phase2/actual-house.js`, `tests/verify-phase18-diagnostics.mjs`.
- Activate only on localhost/127.0.0.1 using `actual-house.html?preview&qa&diagnostics`; use `window.__AutoMindsDiagnostics.snapshot()` for JSON and `refreshResources()` for an explicit resource scan. Close button releases observers, UI and timer. No diagnostics observer, panel or timer is created without opt-in. No remote telemetry.
- Tracks renderer creation, metadata, textures, individual layer load/attachment, enhancements, batching, ready and first rendered frame; bounded frame intervals and CPU render/collision samples; long-frame observer when supported; pending layer operations; graphics mode, source layer IDs, provisional room lookup, residency, renderer counts, device indicators, context events, warnings and optional JS heap. Resource scan deduplicates CPU backing buffers and estimates RGBA8-equivalent mipmapped textures and compressed payload sizes; actual GPU allocations, shader compilation, decoded temporary data and browser cache bytes are not measurable here. Room package tracking awaits 18.4/18.8. No performance improvement claimed.
- Exact branch head checked out in isolated D:\\AutoMinds-Spaces-Phase18-Diagnostics; syntax check for actual-house.js passed. Focused Node tests passed 6/6, combined with sidebar tests 13/13. Vite transformed 87 modules and built in 8.97 s. Output contains the compressed manifest and 147 GLBs; zero KTX2 files. Final postprocessing exit code was not captured, so only Vite and observed assets are confirmed. Bundle warning for chunks >500 kB remains; actualHouse gzip increased from 209.50 kB baseline to 214.28 kB with both 18.19 and 18.2.
- Actual Chrome browser smoke test, headless SwiftShader on Windows, deliberate HTTP 404 for IFC assets: 3/3 passed (normal preview no panel/API; diagnostics parameter without QA no panel/API; local QA+diagnostics shows panel/API and records renderer-created, manifest-fetch-start, initialization-failed). Raw local report: D:\\AutoMinds-Spaces-Phase18-Diagnostics\\phase18-diagnostics-smoke.json. This is a startup/error-path smoke test, not proof of full architectural scene rendering or performance.
- Outstanding: complete full-scene browser run, validate actual frame/room/memory samples and observer overhead, revisit 18.1 readiness timeout, and execute architectural regression and 18.19 full visual acceptance. Production unchanged.
