# Bathroom and family lounge release handoff

Working branch `interiors/bathrooms-family-lounge`. Continue from its latest GitHub commit. The validated first interior review was merged in PR #35 at `19fe816`. The client authorized release to GitHub Pages.

## 1. Drawing and room audit

The six toilet symbols on sheet S1 of Home(4).pdf were registered against the inside faces used by the viewer. Coordinates below are proposed bowl centres in IFC metres. A positive Z facing direction points from the cistern toward the bowl.

| Room | Storey | X | Z | Faces |
| --- | --- | ---: | ---: | --- |
| Powder WC | Ground | 107.72 | -9.68 | +Z |
| Maid WC/shower | Ground | 108.94 | -11.32 | +Z |
| Guest bedroom ensuite | Ground | 112.76 | -12.50 | +X |
| 13 m² bedroom WC | Upper | 107.32 | -1.56 | -X |
| 17 m² bedroom WC | Upper | 107.72 | -9.68 | +Z |
| Master bathroom | Upper | 112.76 | -11.46 | +X |

The IFC accessories at these locations are thin wall fittings. The plan supplies the WC positions. Keep the powder rooms as drawn and retain the maid’s solid shower separator. The master bedroom has a round reflector and a second polished display face at the same mount. The ensuite has two separate vanity mirrors. Keep a single updated mirror in each of these two distinct rooms.

The upper family lounge occupies X 112.40–116.92 and Z -4.31–-0.15. Its existing sofa and coffee table already have verified floor positions and colliders. Preserve its balcony approach.

## Remaining at this checkpoint

Install the six toilets and coordinated fittings, unify the master mirrors, fit upper seating and both lounge ceilings, run the geometry and browser tests, inspect each room, merge the checked branch and verify the conventional Pages address. Each implementation commit updates this file.

## 2. Bathroom fixtures and mirrors

Installed one skirted white ceramic WC with a cistern, closed soft-edged seat and flush button in each of the six S1 positions. The bowl and cistern share one collision envelope. Added towel rails, towels and mats to the five secondary vanities, and brass shower hardware to the maid’s existing shower bay. Combined the two master vanity mirrors above the two basins and removed the overlapping polished display face from the master bedroom reflector.

The production build and the wet-area and bedroom unit tests passed. The browser scene reported exactly one toilet and one vanity mirror in every bathroom. Full route tests and visual inspection follow in the release checkpoint.

## 3. Family lounge and ceiling artwork

Installed the curved ivory sofa at the existing first-floor sofa position. The original collision mesh remains active. Two ribbed olive armchairs face the coffee table from opposite sides. Their measured footprints clear the existing sofa, table, source walls, openings and balcony entrance.

A three-tier opal-disc chandelier now uses the upper family room lighting circuit. The downstairs living room retains its opal chandelier. Added a repeatable engraved floral finish to the supported ceiling panels in both rooms. The render assets include one 512 px floral texture. Existing room light switches and section controls apply.

The full scene reported two upper armchairs, one upper chandelier, a replaced upper sofa and twelve supported upper ceiling panels. The ground ceiling was fitted to its confirmed slab region. The browser regression now requires the installed upper furniture and chandelier as well as six individual toilet and mirror counts.
