# Phase 18 — Ultra-lightweight rendering progress

Baseline: [f344142bbf20b0280728958e481552c409c7a447](https://github.com/Mdanson27/architectualdesign/commit/f344142bbf20b0280728958e481552c409c7a447) (main verified unchanged at comparison). Development only; no production authorization or deployment.

| Stage | Description | Status |
|---|---|---|
| 18.19 | Sidebar and immersive viewing (priority 1) | Testing — implemented; focused tests pass |
| 18.1 | Complete performance baseline | Testing — static build measured; browser timeout |
| 18.2 | Diagnostics | Not started |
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

Implementation progress: 1/19 stages implemented, 1 additional stage partially measured; 0/19 fully verified. No measured performance improvement claimed. No merge or publication.
