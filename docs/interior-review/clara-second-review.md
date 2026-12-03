# Clara’s second interior and landscape review

[Existing public walkthrough](https://mdanson27.github.io/architectualdesign/actual-house.html) · [Room and compound renders](clara-second-review.jpg) · [Master suite renders](clara-master-suite.jpg)

## Source and decisions

The baseline is PR #36 at `ccb6b6a`. Sheet S1 identifies the ground-floor powder WC and the 4 m² store beside the kitchen and stairs. The store is 1.32 m wide. The client's two newer family-room images show different sofa colours. This revision uses the later burgundy sofa, two ivory armchairs, wine cushions and two-tier ring light upstairs. The last photo is the separate downstairs sitting room.

## Model changes

| Space | Modelled changes |
| --- | --- |
| Family room | The master-side internal display openings are closed with an opaque partition along SW-023. A fluted greige TV wall, floating cabinet and small lit shelves face the burgundy sofa and two ivory chairs. The table has a rectangular dark marble top. The balcony glazing and sliding doors remain operational. |
| Main sitting room | Three curved ivory upholstered pieces and two olive armchairs. Cushions use olive, cream and taupe. The seated view faces the existing TV wall. The chandelier mixes overlapping ivory and honey-coloured opal discs. |
| Master ensuite | The rectangular FU-014 mirror and FU-013 double basin in the L-shaped return were still on display in the preceding release. Both are suppressed at their IFC identifiers. The updated arched mirror and double vanity remain. |
| Powder WC | Claret wall tiles and an ivory fan border follow ray-tested wall faces. An olive vanity, arched mirror and brass hardware coordinate with the existing toilet. |
| Pantry/laundry | Two compact front-loaders, a pale worktop, overhead cabinets, open shelves, baskets and jars occupy the existing store. The appliances share the long west wall to preserve the doorway and aisle. Water and power services are design proposals. |
| Master bedroom and dressing room | Overlapping cocoa and ivory headboard, taupe tree mural, houndstooth and burgundy textiles, and a petal pendant. Three glass-fronted cabinet runs surround a compact walnut jewellery island under two drum pendants. |
| Office | The ivory bookcase, walnut writing desk, ivory swivel chair and brass dome lamp are retained. The shelf display gains a printer, globe and cabinet detail. |
| Compound | A low flat-roof carport with four charcoal posts and a timber soffit replaces the bowed canopy at the opposite end of the three marked bays. A white SUV and a charcoal SUV occupy two bays. The third stays available. Planted borders and pale stepping stones extend around the house. |

The private client images and architectural sheets are excluded from the public repository. Furniture, surface textures and cars are original model approximations. The architectural partition change is the client-requested visual revision. Final construction and services remain subject to the architect’s review.

## Browser views

![Twelve walkthrough views covering the family room, sitting room, master suite, service rooms, office and compound](clara-second-review.jpg)

![Twelve master suite views including daytime, night, overhead, fittings and walk-in closet](clara-master-suite.jpg)

## Engineering checks

| Check | Result |
| --- | --- |
| Production build and repository verification scripts | Build succeeded. All 47 scripts passed. |
| Architectural model | The browser loaded all 76 layers and registered 26 active doors. |
| Walkthrough circulation | All five principal routes passed. All five bedrooms passed the entrance, wardrobe and bathroom access checks, giving 15 of 15. |
| Bathroom fixtures | Six wet rooms have six plan-located toilets. Both superseded master-ensuite objects were hidden in the rendered scene. |
| Family room and laundry | The runtime found the solid partition, TV, two armchairs, chandelier and both front-loaders. |
| Compound | Three marked parking bays, two display SUVs, 19 shrubs and five bollards. The route from the sliding gate passed the circulation check. |

The browser images show the default furnishings in the built walkthrough. The two client photographs for the upstairs sofa differ. The selected burgundy upholstery is visible in the reverse view. The building’s daytime and nighttime lighting changes how the reference colours read on screen.

## Release checkpoint

Implementation commit [ec7fe3f](https://github.com/Mdanson27/architectualdesign/commit/ec7fe3fb78fca4324d40f34657d1683acea6bedb) contains the model, material and regression changes. The following review commit brings the tree mural forward of the existing bedroom lining, refines the woven check scale and adds the walkthrough evidence. For the source-object checks, see `claraRevision()` in the viewer QA interface and `tests/qa-production-browser.mjs`.

Hold on the branch `interiors/clara-second-review` with an open pull request. Danson requested a stop before merging or publishing to GitHub Pages.
