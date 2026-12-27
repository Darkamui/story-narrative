# Exposure

Route: `/stories/resin-printer`. Six guided views explain how an MSLA printer turns layer images into a physical object. English and French use the shared language preference.

## Experience

The story uses the shared guided tour (see [interaction controls](INTERACTION_CONTROLS.md)). Each of the six views has a heading, a short explanation, an "on the model" note, labelled pins on the model and one next action, such as "Open the machine", "Find the light" or "Watch one layer". The action plays the move on the model and stops.

- The delivered `Resin_Printer_Studio` animation supplies the exploded assembly reveal. Its 29 tracks are evaluated at absolute times; the source animation is a separation study, not a printing simulation.
- The layer-cycle view demonstrates exposure, lift and return once on arrival. The replay button plays it again; it always settles on the same frame.
- The cycle uses an authored full print sample, aligned at the vat film at exposure. Platform travel and timing are exaggerated. It does not simulate resin flow, adhesion, optical irradiance or material chemistry; the violet exposure patch is illustrative.
- Inspection offers turn, zoom and, where relevant, part separation. Restore returns to the guided view.
- Reduced motion cuts between views and skips demonstrations.
- Hashes support direct links, refresh and browser history. Library links are normal document links.
- An illustrated reading view releases WebGL. Loading and failure states use the original source renders. Model failures support retry; failed lazy imports use reload.

## Source and asset preservation

Imported from `C:/Local/2026/3d-resin-printer` without modifying that project:

- `assets/resin-printer/resin_printer_master.blend`: preserved editable master.
- `assets/resin-printer/delivered/resin_printer_explodable.glb`: original delivery.
- `assets/resin-printer/DELIVERY.md`: source notes and limitations.
- `public/images/resin-printer/`: WebP conversions of six original Cycles renders.
- `public/assets/resin-printer/printer.glb`: optimized browser delivery.

`node tools/build-resin-printer.mjs` batches static sibling meshes, welds vertices, deduplicates data, compresses normals and applies Meshopt encoding. All 29 animation tracks and transmission materials remain. The model changes from 1,615 meshes / 40,485,840 bytes to 143 meshes / 15,711,112 bytes. Positions remain floats: quantized position decoding can conflict with the source's animated fan scales. An asset regression compares complete bounds at multiple animation times, including reverse playback.

The runtime renders on changes and resizes, rather than running an idle animation loop. The story entry, renderer, localized narrative and model stay outside the library's initial bundle.

## Content references

- [Prusa Research: printer technologies and MSLA](https://help.prusa3d.com/article/types-of-printers-and-their-differences_112464)
- [Prusa Research: photosensitive resins](https://help.prusa3d.com/article/resins_1977)
- [Formlabs: washing and post-curing](https://formlabs.com/global/post-processing/wash-cure/)

References appear beside the relevant chapters and in the reading view. The fictional MSLA / 10 is visualization geometry; dimensions and exposure timing are not product specifications or operating instructions.

## Verification

Run the standard lint, typecheck, unit and build commands, then:

```sh
npm run test:browser -- --project=chromium tests/resin-printer.spec.ts tests/library.spec.ts tests/graphics-card.spec.ts
node tools/review-resin-printer.mjs
```

The review script captures all six views at 1440 × 1000 and 390 × 844 into ignored `artifacts/resin-printer/`. Browser coverage includes guided actions, refresh and history, replay, keyboard inspection and restore, French, reduced motion, accessibility and asset failure. Physical mobile performance remains a separate device check.
