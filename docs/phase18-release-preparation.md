# Phase 18.18 — Production preparation and handover

**Release decision: HOLD / DO NOT MERGE OR PUBLISH.** Prepared 2026-12-15. No authorization to deploy. Draft review only.

## Verified development evidence

- Baseline and current production branch at review start: `f344142bbf20b0280728958e481552c409c7a447`. Live site: https://mdanson27.github.io/architectualdesign/actual-house.html.
- Development branch: `feature/phase18-ultra-lightweight-rendering`. Last tested functional revision: `2a3043203a361ee9215e1d72a214700807252879`.
- Latest local full build exit 0; 97/97 combined Phase 18 and updated Stage 9 automated tests passed. 47 legacy verification scripts passed across the original candidate run (46/47) and targeted corrected Stage 9 retest; unchanged baseline passed 47/47. No full legacy-suite rerun on the most recent functional revision until release validation is rerun.
- All 76 original and built GLB hashes matched the baseline; 47,040,700 original bytes; 2,575 indexed source elements, 2,441 exported source nodes, three pre-existing IFC conversion exclusions. Original 11 architecture specification files matched; the new release gate JSON is administrative, not a model change.
- Local KTX2 tooling unavailable. Build used canvas fallback. Existing Pages CI retains pinned KTX2 requirement; new validation workflow is nondeploying and does not certify KTX2.
- Experimental QA paths: `?qa&graphics&recovery&diagnostics&startup`, optionally `&visibility&collision`; standalone `phase18-streaming-qa.html?qa`. These are local-only and not yet an integrated low-memory production pipeline. Main source model retained.

## Outstanding release gates

| Gate | Evidence / condition to close |
|---|---|
| Complete model readiness | Actual Windows 7.79 GiB usable RAM, 1.34 GiB free at start; last progress preparing rendering batches at 18.329s, heap 153,483,617 bytes; 7 CDP timeouts through 127.155s. Zero completed endurance cycles. Investigate synchronous batch creation vs initial rendering/shader work with explicit timing marks, cooperative or deferred batches, memory budgets; compare exact architecture and same-camera visuals. |
| True Ultra-Lite pipeline | Replace full upfront IFC load with verified spatial streaming and independently safe collision/navigation data; geometry simplification must preserve architecture. Avoid duplicate visual assets and unbounded memory. |
| Real 360 Lite | Zero of 264 planned directional images; capture actual integrated model, verify positions, day/night coverage and gallery; continuous spherical projection still pending. Never fake fallback. |
| Visual and navigation acceptance | Full readiness, all 25 active doors, all five routes, three balconies, master closet open, stairs/guards, interior/exterior details, day/night, all graphics modes, mobile input, sidebar/immersive and cinematic. Preserve original test assertions; human visual review required. |
| Physical device endurance | Android, iOS/iPadOS, Windows, macOS, Safari, Edge, Firefox, representative RAM/graphics classes; record unsupported and unavailable hardware honestly. Real device runs distinct from emulation. |
| Cleanup and recovery | Browser CPU/GPU memory under repeated navigation and context loss, interrupted network, safe fallback; Node lifecycle tests alone insufficient. Bounded offline cache remains pending. |
| Client and architect acceptance | Record evidence, reviewer, approval date and explicit deployment authorization. No construction certification implied. |

### Proposed Ultra-Lite budgets (not achieved or certified)

| Metric | Target | Current evidence |
|---|---:|---|
| Initial essential transfer | <3 MB | Not measured in actual working browser; full-source preferred compressed set 12,027,944 bytes, not initial transfer |
| Initial room transfer | <5 MB | Not measured; source QA package dependency closure ~44 MB raw, not transfer |
| Active app asset memory | <60 MB | Not measured on integrated production path |
| Estimated GPU resources | <48 MB | Not verified |
| Visible triangles | <75,000 | Not verified; source total 2,525,817, not active visible count |
| Typical draw calls | <100 | Not verified |
| Sustained frame rate | 30 FPS | Scheduler target, not observed browser FPS |
| Warm memory growth | <5% | Prior Node heap +3.4% but RSS +43.84%; not browser endurance |
| Browser crashes | 0 on supported acceptance devices | Not verified; startup timeout unresolved |

## Release validation and authorization procedure

1. Review draft PR and outstanding requirements. Do not merge while any gate is not passed.
2. Finish blockers above. On exact clean candidate, run npm ci, npm run build, all tests/verify-*.mjs using Node test runner with SPATIAL_DIST=dist and serial concurrency; run audit-phase18-architecture.mjs with isolated baseline (the original audit reports any file additions and the deliberate Stage 9 integration assertion change; interpret separately from architecture mutations). Run existing full browser QA and QA_ALL_DOORS=1 only after visual artifacts exist, plus Phase 18 visual matrix and device endurance. Retain evidence for exact release candidate. Run production KTX2 build under pinned CI.
3. Record independently reviewed evidence in release gate; change each required gate to passed only when actual evidence supports it. Obtain explicit owner authorization with reviewer, date, evidence, and verify current main/Pages state. Do not treat a passing build as authorization. Draft PR must remain draft until authorized for review.
4. Verify GitHub Actions, branch protection and Pages environment approval rules in repository settings; no changes to those settings made here. Non-deploying validation workflow has contents read only. The existing Pages workflow on the candidate requires approved gate on main before artifact upload. This is a repository-level procedural/CI safeguard, not protection against administrator bypass.
5. Only after explicit approval: review final diff, verify exact head SHA, mark PR ready, obtain review, merge by approved method. Main push triggers existing Pages workflow. Verify actual deployment commit, browser smoke, architectural checks and public URL. Do not publish preview QA/private files or any unverified capture catalog. Review public build output scope before release.

## Rollback plan (not executed)

- Preserve previous production commit, successful Pages workflow run and artifact if retained; verify actual last successful deployment SHA before release (main SHA alone does not establish live deployment SHA).
- If health, source geometry, interaction or performance regress after approved deployment, stop further changes and notify owner.
- With explicit authorization, restore known-good release by reverting the release merge/commits via a new reviewed PR, preserving repository history; do not force push or reset main. A revert to the baseline removes the Phase 18 gate/workflow additions. If an approved prior Pages artifact is available, use repository-supported recovery after checking permissions and provenance. Do not deploy arbitrary local artifacts.
- Verify GitHub Pages run, URL, actual deployed SHA, browser smoke and architecture after rollback. Record incident, reason, reviewer, and results. No rollback command has been executed.

## Final client review record

Pending: reviewer, date, tested device/browser and release SHA; exterior/room/floor/day-night review; doors/stairs/balconies/closet/routes; sidebar/immersive/mobile controls; mode/fallback behavior; performance and endurance evidence; known limitations; approve/reject decision; explicit production authorization. Review must not equate design preview with architect-certified construction documentation.

See [progress tracker](phase18-progress.md) and [release gate](../architecture/phase18-release-gate.json).
