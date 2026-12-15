# Phase 18.1 — baseline evidence, 2026-12-15

**Status: Testing / partial; browser benchmark failed to establish readiness.** Do not treat as a performance pass.

## Reproducibility

- Exact detached source: f344142bbf20b0280728958e481552c409c7a447.
- Isolated Windows worktree: D:\AutoMinds-Spaces-Phase18-Baseline-f344142. Existing cinematic checkout had local edits and was not changed.
- Build: GITHUB_PAGES=true npm run build, reused existing node_modules via junction to avoid duplicate downloads. Vite 7.3.8; Node 24.20.0. Build process exited 0; local output has zero KTX2 files and no phase13Textures manifest entry, so production texture parity is unverified.
- Benchmark harness: tests/benchmark-phase18-baseline.mjs, commit 13e25435da1c6e8d8e6c49c69c36db9637aebf9d. Run with BASELINE_DIST, BASELINE_COMMIT, CHROME_BIN if nondefault, BASELINE_OUT. Node 22+.
- Chrome headless default GPU selection, fresh profile, localhost production build with ?preview&qa, viewport 1280x800. Windows Intel Core i5-8265U, 8 logical CPUs, OS RAM 8368566272 bytes. Actual WebGL renderer not captured.
- Attempt started 2026-12-15T08:18:45.011Z; ended 08:20:23.588Z (98.577 s). Error: CDP timeout Runtime.evaluate. Readiness not established; zero scenario samples. This is not a measured user-facing loading time. Chrome test-profile processes were stopped after the run, without closing ordinary browser sessions.
- Raw local JSON: D:\AutoMinds-Spaces-Phase18-Baseline-f344142\phase18-baseline.json.

## Static build inventory (decimal bytes)

| Metric | Bytes/count |
|---|---:|
| IFC indexed products | 2575 |
| Converted layers | 76 |
| Excluded source elements | 3 |
| Original IFC GLB bytes (manifest) | 47040700 |
| Lossless gzip variant bytes (manifest) | 17497187 |
| Preferred compressed variant bytes (manifest) | 12027944 |
| Meshopt layers | 67 |
| Preferred savings | 74.43077165093206% |
| Largest individual original GLB | 6818924 |
| All GLB files (147) | 60478012 |
| All gzip files (143) | 29493196 |
| JS files (3) | 1211682 |
| JSON files (4) | 410258 |
| JPG files (8) | 194093 |
| HTML files (3) | 27573 |
| CSS files (1) | 23175 |
| SVG files (1) | 314 |
| Total generated build bytes | 91838303 |

The original, gzip and preferred variants are alternatives; do not sum them to infer network transfer or active memory. The source manifest confirms the three exclusions ground-proxies-r290, ground-proxies-r076, ground-proxies-r294. Door, balcony and circulation counts were not runtime reverified.

## Browser measurement gaps

Initial interaction timing, actual network transfer, FPS, frame-time quantiles, draw calls, triangles, heap, actual GPU renderer, context loss count, collision time, shader timing, CPU geometry memory and decoded/GPU texture memory: **unavailable**. No completed room, lighting, floor or endurance scenario. The harness has an exterior/ground/first day/night sequence and bounded frame sampling, but room interior and warm-cache cases must be extended and run.

## Required follow-up

1. Investigate timeout with lightweight early logging and GPU/browser configuration, including headed hardware-accelerated run; compare a verified GitHub Pages deployment and exact build. Confirm KTX2 build tooling and texture parity.
2. Run full baseline across all room interior positions, exterior, both lighting states, repeat navigation, cold/warm cache and network profiles. Record available measurements without fabricating unavailable data.
3. Implement opt-in instrumentation for resource bytes, collision and shader timing in 18.2; do not alter baseline source retrospectively.
4. Complete 18.19 browser acceptance separately.

No production changes, no performance improvement claimed.
