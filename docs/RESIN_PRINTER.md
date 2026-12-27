# Exposure

Route: `/stories/resin-printer`. Six guided views explain how an MSLA printer turns layer images into a physical object. The story lives in `src/stories/resin-printer`; its page and renderer are the shared kit in `src/ui/model`.

## Experience

Controls are the same as in the other stories: see [interaction controls](INTERACTION_CONTROLS.md). Each view has one next action, such as "Open the machine", "Find the light" or "Watch one layer".

- The layer view shows exposure, lift and return. Platform travel and timing are exaggerated. It does not simulate resin flow, adhesion, light intensity or chemistry.
- Reduced motion cuts directly to each view.
- Every view has its own URL fragment for direct links, refresh and browser history.
- The reading view and the fallback use a picture of every view, in `public/images/resin-printer/views/`.

## Files

- `model.ts`: the kinds of parts, with the names, materials and descriptions on their cards.
- `views.ts`: what each of the six views shows, and the free view's presets, cuts and sides. Change a view here.
- `content.ts`: the narrative and its sources, in both languages. `french.ts`: French names and descriptions of parts.
- `ResinPrinterStory.tsx`: hands these to the shared page.

## Model and assets

`assets/resin-printer/v2/printer.blend` is the editable model. The [pipeline notes](../tools/product-models/README.md) describe how it becomes `public/assets/resin-printer/v2/`: a 4.4 MB GLB, the part positions and WebP textures in three sizes.

MSLA / 10 is an original machine drawn for this story. Its proportions follow common desktop resin printers. The circuit board layouts and cable routes are estimated, and the inside of the power supply is not drawn. It is a visualization, not operating instructions, and nobody qualified has checked it as a design to build.

The model shows a separate earth lead and screw for each panel and the deck, a cover over the mains terminals, a drip tray and raised deck edges, a cover switch and a heat cutout. These are intended to reduce hazards of the first version. They are drawn, not tested, and leave known gaps:

- The cover switch turns off the light only. The platform can still move and pinch fingers, and the single switch could stick closed.
- The drip tray holds about 0.2 litres, less than a full vat.
- The exhaust fan has no filter, so it does not remove resin fumes.
- The heat sink is earthed only through its bolts.
- The 80 °C cutout and the limit of 1 % light through the cover at 405 nm are requirements to confirm by measurement.
- Mains work needs a qualified electrician.

## Content references

- [Prusa Research: printer technologies and MSLA](https://help.prusa3d.com/article/types-of-printers-and-their-differences_112464)
- [Prusa Research: photosensitive resins](https://help.prusa3d.com/article/resins_1977)
- [Formlabs: washing and post-curing](https://formlabs.com/global/post-processing/wash-cure/)

## Verification

`src/stories/model-stories.test.ts` checks the views, parts, translations and pictures of this story and the graphics card. `tests/resin-printer.spec.ts` exercises the live model in a browser, including the free view, French, reduced motion, accessibility and asset failure. Physical mobile performance remains a separate device check.

## The earlier model

The first version of the story came from `C:/Local/2026/3d-resin-printer`. `assets/resin-printer/resin_printer_master.blend`, `delivered/resin_printer_explodable.glb` and `DELIVERY.md` preserve it. Its web model and pictures were removed from the site; `tools/build-resin-printer.mjs` can rebuild the model from the delivery.
