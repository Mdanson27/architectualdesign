# Phase 19 — StudioAnne client revisions (17 December 2026)

Baseline: production limited Phase 18 release a848734eca8d0d4199312cc2661797e4c1b67874.
Source: five client WhatsApp screenshots supplied by Danson, labelled with the room
names and green fixture/path markings. The private screenshots are not copied
into the public repository.

## Scope and current state

| Phase | Revision | Source-based check |
|---|---|---|
| 19.1 | Master double vanity, mirror, pendant and basin fittings in the entrance return; WC in former vanity-side corner. Preserve tub and existing shower. | Original west wall and fixture envelopes |
| 19.2 | 13 m² upstairs bedroom next to office: vanity near entry; shower in old vanity bay, glass separator. | Source wall, doorway and room footprint |
| 19.3 | 17 m² upstairs bedroom next to master: vanity opposite entry; shower at the far end with glass separator. | Source wall, doorway and room footprint |
| 19.4 | Powder WC in far corner; olive vanity and mirror near the entrance on opposing wall. Retain claret tiles. | Original walls and doorway |
| 19.5 | Maid vanity near entry, WC in marked wall/central position, shower in former vanity bay; retain solid separator. | Original walls and doorway |
| 19.6 | Two 1.14 m limestone paths: existing steppers to the driveway; opposite lawn edge to the parking court. Reserve plants clear of these routes. | Plot, path endpoints and original paving bounds |

All layouts are modelled visual interpretations, not construction/plumbing approval.
The final outdoor message was clipped after “Extend the path to ease”; the two
green highlighted runs guided the route selection. Exact fixture positions and
path connection require visual confirmation with the client. Architectural
source GLBs, existing wall/door geometry and the Phase 18 performance mechanisms
are retained. No new texture or GLB asset is introduced; path tiles use two
instanced meshes, existing limestone material, and no additional blockers.

## Phase 19.7 — before deployment

- Development build and all regression scripts, including phase19 source checks.
- Real browser inspection of the five changed bathrooms and both exterior paths.
  Confirm one WC and mirror per existing wet room; five shower partitions total.
- Check doorway swing, bedroom/bathroom access, walking clearances and paths.
- Original 76-layer integrity, 25 active doors, five circulation routes, KTX2 build,
  and graphics/mobile regression remain required.
- Check baseline vs revised resource counts and mobile/desktop runtime.
- Obtain release authorization for the new tested tree; Phase 18's limited-release
  exception does not cover these runtime changes. Keep the live Phase 18 release
  unchanged until then.

Local verification only: syntax checks and the three source-position scripts
passed using repository GLB wall/door bounds. The local environment could not
install Three.js, so full integration and browser acceptance are pending.
