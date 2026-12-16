# Phase 18.25 — Final release review (16 December 2026)

**Decision: HOLD. Do not merge PR #41 or publish the Phase 18 candidate.** All 25 scheduled stages have been addressed; the project has not achieved production acceptance. This review does not authorize deployment.

## Exact evidence

- Reviewed functional/development revision: `03d2a2a93f59a6353df398ac4a863d8f4a29112e`.
- Current main at review: `f344142bbf20b0280728958e481552c409c7a447`. Successful baseline Pages deployment workflow [47317156619](https://github.com/Mdanson27/architectualdesign/actions/runs/47317156619), build and deploy jobs succeeded. This verifies historical workflow success, not live URL health at review.
- Exact candidate [development push CI 49785941142](https://github.com/Mdanson27/architectualdesign/actions/runs/49785941142) and PR CI 49785952275 passed. Job 153380886524 logs: source diff, clean dependency installation, development asset build and 154 tests (153 passed, 0 failed, 1 skipped: optional generated inspection subset test; that test passed locally in 18.21). Canvas texture fallback, no production-required KTX2 tool in development CI. Other PR checks were still in progress at review. No submitted PR reviews returned. Documentation/gate updates following this review need their own CI.
- 76/76 original source and generated GLBs preserved in prior exact hash audit; latest CI confirms original source and architecture paths unchanged except administrative gate JSON. 2,575 indexed elements, 2,441 exported source nodes, three pre-existing exclusions.
- Integrated local CPU-side architecture gate (18.23): readiness 11.882s without continuous rendering, 25 active doors, 3 balconies, 21 window assemblies, 5 bedrooms; 5/5 source-backed routes and master closet bidirectional crossing passed, maid exterior-only access and collision passed. Does not certify every door traversal or visual acceptance.
- Mobile Chrome touch emulation 320x568 and 390x844: control, sidebar restoration, fullscreen fallback, no page overflow, graphics selection passed, with IFC intentionally blocked. Not physical mobile/full walkthrough.
- 18.24 exact model, 320x240 diagnostic rendering: 76 layers CPU-ready in 11.734s; simplified materials completed 3 fenced frames (2794.9, 116.9, 115.6ms), original materials with four local lights and live reflection disabled completed 3 (37781.9, 302.9, 254.6ms). Full local lights with reflection disabled timed out at 45s. 2,471 calls and 1,433,497 triangles with original materials/limited lighting. These are observed end-to-end completion times, not continuous FPS or GPU-only timings. No full fidelity screenshot, actual GPU memory or sustained navigation acceptance.
- 18.21 source-only room inspector: 8/10 provisional room packages under 8MiB raw; kitchen/dining blocked. Two actual Chrome room inspections passed, but no integrated production finishes/lighting/collision. 593 disposal callbacks without errors and zero tracked resources after cleanup, not process/GPU memory proof.
- 18.22 CPU panorama projection engine built; zero genuine captures out of 264 planned. 360 Lite disabled. Do not publish review-only captures or substitute generated imagery.

## Gate disposition

The machine-readable gate remains false for production authorization. Source integrity and legacy regression have evidence to pass at the reviewed revision. Development CI is not the pinned production KTX2 build. CPU readiness, partial architectural browser checks and mobile emulation do not meet full acceptance. Remaining gates stay non-passed. Existing main-only Pages deploy job and candidate gate before Pages artifact upload remain in place; repository protection/environment approval settings have not been verified. No merge, deployment or rollback performed.

## Required engineering remediation before any release

1. **Rendering first:** instrument shader variants, material compilation, texture upload and first frame separately; test independent cold sessions with stable lighting/shader profiles. Avoid creating hundreds of material shader permutations. Bound shader warm-up and upload work; verify original material appearance at matched cameras, with no silent permanent downgrade. Current 279ms warm-frame completion at 320x240 restricted lighting is far above 33.3ms.
2. **Real low-memory integrated viewing:** port verified source subsets and lifecycle management to the full walkthrough only with independent source-backed collision/navigation, exact enhancement ownership, complete room coverage, appropriate visibility and retained structural dependencies. Optimize kitchen/dining dominant source proxies with verified semantic identity and visual parity. Reduce 2,471 draw calls and 1.43M rendered triangles toward <100 and <75k; do not confuse raw package bytes with RAM.
3. **Genuine 360 and static fallback:** use stable integrated model capture environment, verified camera anchors, day/night imagery, real image decode/visual review; no generated substitutes or release catalog until approved.
4. **Acceptance:** rerun full visual matrix, all active door crossings, routes, stair/balcony/closet and mobile controls, native fullscreen, lighting and material fidelity, memory/long-duration navigation on physical supported devices. Measure initial transfer, active assets, GPU estimate, FPS and memory growth against original targets. Pin tested SHA and retain evidence.
5. **Release:** complete production KTX2 build and CI, verify branch/environment safeguards and rollback candidate, obtain explicit owner/client/architect approval as applicable, record gate evidence. Only then mark draft ready, merge and deploy with separate authorization and verify deployed SHA/health. See [rollback plan](phase18-release-preparation.md).

Stop adding nominal phases as a substitute for closing these blockers. Keep corrective work in draft PR #41 or a separately reviewed branch. Current production is preserved.

## Final engineering pass — 16 December 2026

The post-review material approximation and exact-equivalent material batching are retained as opt-in local diagnostics only. They are not enabled by default. The original architecture, source data, production quality and collision model remain unchanged by these experiments.

| Measurement (320x240, four local lights, live reflection disabled) | Original materials | Lambert diagnostic | Lambert + equivalent-material batches |
|---|---:|---:|---:|
| First completed frame | 37,781.9ms | 19,359.5ms | 24,195.6ms |
| Mean of two subsequent completed frames | 278.75ms | 241.3ms | 254.85ms |
| Draw calls | 2,471 | 2,471 | 2,394 |
| Triangles | 1,433,497 | 1,433,497 | 1,433,497 |

The final equivalent-material test on actual Windows Chrome completed all three fenced frames; 55 equivalent-material batches, 522 total batches, 16,220,716 extra batch bytes vs prior 15,532,672. 77 fewer draw submissions (3.12%), 354 cached Lambert material variants vs 423, but no warm-frame improvement over the preceding Lambert session. Free host RAM differed between sessions (1,115,729,920 vs 1,697,275,904 bytes), and these are not controlled speedup claims. GPU memory not directly measured. No visual parity or sustained FPS claim. New tests verify exact conservative equality, divergence fallback, and restoration; original geometry remains authoritative. Initial test exposed missing Euler representation; fixed before three-test rerun passed. An initial Vite-only combined run was invalid for generated asset tests because it overwrote the compressed manifest and optional inspection catalog. Clean complete build + optional regeneration and combined rerun are the required verification, not weakening those tests. Report: phase18-remediation-lambert-limited-lights-equivalent.json. Tested code revision `ed0b56460b8560e9ea365f738c47d09855a7bd89`.

**Final decision remains HOLD.** Do not call this production-complete or deploy the candidate. Stop further nominal phase extensions. Future development must solve the large full-house geometry workload and fidelity-preserving streaming, not just reduce shader arithmetic. No merge/deployment authorized. See the release gate and progress tracker for evidence.

### Final clean verification

Exact code revision `ed0b56460b8560e9ea365f738c47d09855a7bd89`: complete local npm asset build exit 0, optional room inspection generation exit 0, full serial verification with SPATIAL_DIST=dist and INSPECTION_DIST=dist: **158/158 passed**, zero failures/skips (52.683s). Release gate --require-approved exit 1 as required. Logs phase18-final-clean-build.log, phase18-final-inspection-build.log, phase18-final-clean-tests.log and corresponding exit files. Production-required KTX2 tooling unavailable locally; canvas fallback remains. No full visual, endurance or physical-device acceptance. Clean rerun supersedes the earlier stale-build failure. No further publication action.

## Explicit deployment request — 16 December 2026

The user instructed deployment after the final handover disclosed incomplete Ultra-Lite performance, panorama and physical-device acceptance. This supersedes the earlier no-deployment instruction for this reviewed candidate only. Full Phase 18 acceptance remains unpassed. Exact source revision `4bd3fa4342b0d403341b9d7f02ecf38e8128f44c`: all five retrieved PR/push workflow runs passed; pre-merge production validation 49816834571 includes mandatory KTX2 build, full existing browser QA, all 25 active door crossings and five routes; kitchen CI 49816835144 passed including mandatory compressed textures and browser regression. The limited-release authorization does not establish architect or client sign-off, physical-device acceptance, genuine panoramic coverage or low-resource performance. The production workflow retains its build and architectural/browser validations. A separate limited gate verifies explicit authorization, acknowledged unresolved gates and unchanged tested source tree, excluding only the five release-control and documentation files changed in this authorization commit. Future runtime changes require new authorization or full acceptance. Rollback: revert authorized release to previous successful main `f344142bbf20b0280728958e481552c409c7a447` via reviewed PR if needed; no force push. Production deployment must be verified separately.
