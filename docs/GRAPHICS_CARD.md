# One Frame

Route: `/stories/graphics-card`. Catalog entry: `src/app/stories.ts`. The story lives in `src/stories/graphics-card`; its page and renderer are the shared kit in `src/ui/model`.

## Narrative and interaction

The story opens a GeForce RTX 5090 Founders Edition to explain what its parts do. Nine guided views connect the complete assembly, layers, processor, memory, power circuits, thermal contact, heatpipes, fans and display outputs.

Controls are the same as in the other stories: see [interaction controls](INTERACTION_CONTROLS.md). Selecting a view updates the URL fragment, text, visible parts, dots and camera. The former `#deadline` and `#cooling` links still work.

English and French use the site's persisted preference. Reduced motion, from the system or the Options menu, cuts directly to each view.

## Files

- `model.ts`: the kinds of parts, with the names, materials and descriptions on their cards.
- `views.ts`: what each of the nine views shows, and the free view's presets, cuts and sides. Change a view here.
- `try.ts`: the actions, sliders and temperature estimate of the Try it page.
- `content.ts`: the narrative and its sources, in both languages. `french.ts`: French names and descriptions of parts.
- `GraphicsCardStory.tsx`: hands these to the shared page.

## Model and assets

`assets/graphics-card/rtx-5090/rtx-5090.blend` is the editable model. The [pipeline notes](../tools/product-models/README.md) describe how it becomes `public/assets/graphics-card/rtx-5090/`: a 4.3 MB GLB, the part positions and WebP textures in three sizes. Small textures come first and make the model usable; larger ones follow.

`public/images/graphics-card/views/` holds a picture of every view for the reading view and the fallback. `public/images/sequences/graphics-card/` holds the landing frames.

## What is known and what is estimated

This is an unofficial illustration, not an NVIDIA model. The overall size, memory, processor and sockets follow published figures. These are estimates:

- the fan blade shape and the outlines of the boards and shroud;
- the position of many small parts on the boards;
- the route of the heatpipes, and the number and spacing of the fins;
- the number of power stages: the model has 34, while published counts range from 27 to 34.

Moving arrows and glows explain a relationship. They do not simulate wiring, airflow or temperature. Cooling runs continuously; it is not a step after each frame.

## Content references

- [NVIDIA, GeForce RTX 5090](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/): specifications.
- [NVIDIA, RTX Blackwell GPU architecture](https://images.nvidia.com/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf): processor and memory.
- [NVIDIA, Graphics Pipeline Performance](https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-28-graphics-pipeline-performance): rendering stages, and computing versus memory bottlenecks. A historical conceptual reference.
- [Intel, XeSS 2 Whitepaper](https://www.intel.com/content/www/us/en/developer/articles/technical/xess2-whitepaper.html): fixed refresh intervals and frame pacing.
- [Texas Instruments, Multiphase processor power](https://www.ti.com/product-category/power-management/multiphase.html): voltage regulation and shared load.
- [TechPowerUp, circuit board](https://www.techpowerup.com/review/nvidia-geforce-rtx-5090-founders-edition/6.html) and [Tom's Hardware, back of the board](https://www.yahoo.com/tech/more-geforce-rtx-5090-founders-154755385.html): power stage counts (29 and 34).
- [Intel, power supply design guide](https://cdrdv2-public.intel.com/336521/336521_Rev2p1a.pdf): the small contacts of the 12V-2x6 socket and the 75 W of the slot.
- [Gamers Nexus, Founders Edition review](https://gamersnexus.net/gpus/nvidia-geforce-rtx-5090-founders-edition-review-benchmarks-gaming-thermals-power): liquid metal and its seal.
- [Thermal Grizzly, Conductonaut Extreme](https://www.thermal-grizzly.com/media/64/9e/cc/1708697406/TG_Datasheet_Conductonaut_Extreme_EN_TGU20231106.pdf): properties of liquid metal.
- [TechPowerUp, cooler](https://www.techpowerup.com/review/nvidia-geforce-rtx-5090-founders-edition-unboxing/3.html): vapor chamber contacts and five 8 mm heatpipes.
- [Boyd, Heat pipe technology](https://info.boydcorp.com/hubfs/Thermal/Two-Phase-Cooling/Boyd-Heat-Pipes-Brochure.pdf): evaporation, condensation and capillary return.

## Verification

`src/stories/model-stories.test.ts` checks the views, parts, translations and pictures of this story and the resin printer. `tests/graphics-card.spec.ts` exercises the live model in a browser: navigation and history, parts, the free view, reading view, French, narrow layouts, reduced motion, accessibility, and model and WebGL failures. `tests/library.spec.ts` asserts that no story code or model loads on the landing page.
