# Phase 16 bedroom installation and engineering review

The walkthrough installs the five bedroom assemblies on load. Each bed resolves a real FU-010 GUID on its own storey and samples the source slab. The original five beds and replaced cabinet meshes are hidden. The earlier Stage 5 bedroom accessories are skipped; its reading-room furniture still runs. Source IFC files are unmodified.

| Room | Bed width × length | Headboard and access |
|---|---|---|
| Master, 35 m² | 1.70 × 2.02 m | South solid section beyond the fixed glass. West hall entrance, 14 m² fitted closet and client-confirmed 11 m² bathroom. |
| Ground, 20 m² | 1.50 × 1.98 m | Opposite solid wall, using the existing recess. The wardrobe occupies the clear wall segment west of the bed. Private WC approach stays open. |
| First floor, 17 m² | 1.50 × 1.96 m | East headboard and south wardrobe return. The active opening in the drawn cabinetry area remains available. |
| First floor, 13 m² | 1.22 × 1.82 m | The north headboard sits between openings, with the bedside unit clear of the WC sweep. Storage follows the east wall. |
| Maid, 11 m² | 1.04 × 1.90 m | East headboard, south wardrobe and exterior landing access to the WC/shower. The previously sealed internal opening stays sealed. |

## Finishes, furniture and lighting

Pages 22–24 informed the split upholstered headboards, reeded oak, semicircular limestone reliefs, fabric-draped mattresses, brown throws, suspended or pleated bedside lamps, and floating drawers. The master also has a bolster-ended bench, sculpted upholstered chaise, low pedestal table and framed round mirror. Ash wood-look floor finishes, textured taupe walls and flat ceilings follow the supporting palettes and sampled source surfaces. Cabinet runs use the available ceiling height. The two parallel master runs have a short fitted return, display shelves, rails, shoes, drawers, closed bulk storage and a suspended ring light.

A shared 64-pixel fabric texture supplies repeating weave and bump. The high- and low-detail meshes share silhouettes. Each room has an ambient dimmer and each of the seven installed bedside lights has its own switch. Three local lights serve the nearest occupied bedroom. The room groups participate independently in the existing spatial batching and residency system.

## Engineering checks

The local production build loaded 76 architectural layers. Each of the 26 functional doors passed front and back crossings when open and blocked both directions when closed. The five earlier continuous circulation tests passed. All fifteen new bedroom entrance, wardrobe and bathroom routes passed against the real floor sampler and walking collision code. Master bathroom access uses two legs with an identical standing point in the vestibule. Close the first leaf before opening the second. All five bedroom navigation buttons entered walk mode.

Reproduce from the repository root with the production Vite flags and the Chrome and KTX executables used by the repository build. Run the asset validation with `node tests/verify-phase16-assets.mjs`. Run the production browser suite once normally and once with `QA_ALL_DOORS=1`. Run `CHROME_BIN=/path/to/chrome python tests/review-phase16.py` for the dedicated Chromium review. The Python script requires Playwright and a built `dist` directory. It writes the JPEG frames, access paths, source-installation evidence and frame statistics under `analysis/phase16`. The master has twelve review views and each other bedroom ten.

## Scope of approval

The confirmed room use and two solid-wall placements are client decisions. Furniture dimensions are scaled interpretations of the photographs. The drawings do not specify product models or fabrication dimensions. Bathroom coordination preserves the architecture and limits porcelain and fitting treatments to supported source faces and proxy locations. The IFC does not identify sanitary terminals or certified room boundaries. Fixture set-out, shower partitions, waterproofing, drain falls and concealed services still require architect or site verification. Production release and final visual acceptance require separate authorisation.
