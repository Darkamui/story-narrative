# One Frame

Route: `/stories/graphics-card`. Catalog entry: `src/app/stories.ts`. The story lives in `src/stories/graphics-card`; its page and renderer are the shared kit in `src/ui/model`.

## Narrative and interaction

The story opens a GeForce RTX 5090 Founders Edition to explain what its parts do. Nine guided views connect the complete assembly, layers, processor, memory, power circuits, thermal contact, heatpipes, fans and display outputs.

Controls are the same as in the other stories: see [interaction controls](INTERACTION_CONTROLS.md). Selecting a view updates the URL fragment, text, visible parts, dots and camera. The former `#deadline` and `#cooling` links still work.

English and French use the site's persisted preference. Reduced motion, from the system or the Options menu, cuts directly to each view.

## Files

- `model.ts`: the kinds of parts, with the names, materials and descriptions on their cards.
- `views.ts`: what each of the nine views shows, and the free view's presets, cuts and sides. Change a view here.
- `content.ts`: the narrative and its sources, in both languages. `french.ts`: French names and descriptions of parts.
- `GraphicsCardStory.tsx`: hands these to the shared page.

## Model and assets

`assets/graphics-card/rtx-5090/rtx-5090.blend` is the editable model. The [pipeline notes](../tools/product-models/README.md) describe how it becomes `public/assets/graphics-card/rtx-5090/`: a 4.3 MB GLB, the part positions and WebP textures in three sizes. Small textures come first and make the model usable; larger ones follow.

`public/images/graphics-card/views/` holds a picture of every view for the reading view and the fallback. `public/images/sequences/graphics-card/` holds the landing frames.

## What is known and what is estimated

This is an unofficial illustration, not an NVIDIA model. The overall size, memory, processor and sockets follow published figures. These are estimates:

- the fan blade shape and the outlines of the boards and shroud;
- the position of many small parts on the boards;
- the route of the heatpipes and the spacing of the fins.

Moving arrows and glows explain a relationship. They do not simulate wiring, airflow or temperature. Cooling runs continuously; it is not a step after each frame.

## Content references

- [NVIDIA, GeForce RTX 5090](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/): specifications.
- [NVIDIA, RTX Blackwell GPU architecture](https://images.nvidia.com/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf): processor and memory.
- [NVIDIA, Graphics Pipeline Performance](https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-28-graphics-pipeline-performance): rendering stages, and computing versus memory bottlenecks. A historical conceptual reference.
- [Intel, XeSS 2 Whitepaper](https://www.intel.com/content/www/us/en/developer/articles/technical/xess2-whitepaper.html): fixed refresh intervals and frame pacing.
- [Texas Instruments, Multiphase processor power](https://www.ti.com/product-category/power-management/multiphase.html): voltage regulation and shared load.
- [Noctua, Thermal contact and paste](https://www.noctua.at/en/expertise/tech/performance-comparison-nt-h1-vs-nt-h2): contact resistance and paste.
- [Boyd, Heat pipe technology](https://info.boydcorp.com/hubfs/Thermal/Two-Phase-Cooling/Boyd-Heat-Pipes-Brochure.pdf): evaporation, condensation and capillary return.

## Verification

`src/stories/model-stories.test.ts` checks the views, parts, translations and pictures of this story and the resin printer. `tests/graphics-card.spec.ts` exercises the live model in a browser: navigation and history, parts, the free view, reading view, French, narrow layouts, reduced motion, accessibility, and model and WebGL failures. `tests/library.spec.ts` asserts that no story code or model loads on the landing page.

## The earlier AXIOM 320

Until December 2026 the story showed a fictional card, the AXIOM 320, from `C:/Local/2026/3d-graphics-card`. `assets/graphics-card/delivered` preserves its original GLBs and Blender file, with the manifest, README and reports beside them. Its web model and pictures were removed from the site; `tools/build-graphics-card.mjs` can rebuild the model from the delivery. The [UX review](GRAPHICS_CARD_UX_REVIEW.md) of September 2026 describes that version.
