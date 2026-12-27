# Inside the Cell

This is the aluminum feature in Story Narrative. Its implementation lives in `src/stories/aluminum/`, and its public route is `/stories/aluminum`. The site shell, landing page, and shared language preference are documented in the [root README](../README.md).

The story is a guided tour of 32 views built around a photo-realistic model of the cell in separate parts. Each view shows the parts it is about. A full-screen **free view** opens the same model for exploration. The 10–15 minute pacing target still requires real-reader testing. The [milestone reports](MILESTONE_8.md) describe the earlier display.

## Run

Requires Node 22.12+ (verified with Node 24.18).

```powershell
cd path/to/story-narrative
npm ci
npm run dev -- --port 5186
```

Open http://127.0.0.1:5186/stories/aluminum. Each view shows a heading, a short explanation, an “on the model” note and one next action such as “Lift the hood”, “Switch on the current” or “Restore normal operation”. The action moves the cell to the next view and stops. The back arrow, the numbered view menu, browser history and URL fragments (`#anatomy-3`, `#electrolysis-3`) reach any view directly. “Read the whole story” in Options provides a linear text version. Field notes hold the expanded explanation and source links. See [interaction controls](INTERACTION_CONTROLS.md).

Every view lists its parts beside the model. Select one there, or on the model, to read what it is, what it is made of, how many there are and how large it is; **Show alone** isolates it. The model can be turned and zoomed, drawn as a blueprint and, where a view has one, moved with its slider. **Free view** opens the whole cell full screen, with explode, raised anodes, cuts along three axes, a searchable part list, hiding and isolating, set directions, backgrounds and blueprint.

Use **EN / FR** in the header to switch the entire experience between English and French. The choice is remembered on this browser; switching preserves the current scene, selected part and preferences. Chapters, diagrams, equipment keys, individual parts, field notes, reading mode and accessibility text are translated. See [localization](LOCALIZATION.md) for catalog maintenance and checks.

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:browser
```

Browser tests use Chromium, installed Microsoft Edge, Firefox and Playwright WebKit. Install bundled engines with `npx playwright install chromium firefox webkit`. Run only Chromium with `npm run test:browser -- --project=chromium`. WebKit on Windows is not a physical Safari/iOS test. Screenshots and traces are written to ignored `test-results/`. The production output is `dist/`; `npm run preview -- --port 4186` serves it locally.

## Implemented

- Twelve chapters, opening grain through casting, presented as 32 guided views, plus the free view.
- One engine draws both. A view describes which parts are present, where they are placed, the cuts, the camera, the light and the numbered parts; the engine moves from any state to that description.
- The settled picture depends only on the view and its slider, not on the route taken to it. This includes the ripples on the bath, which return to the same state in still views.
- Cuts through solid parts are closed with matching faces, so a sectioned block looks solid.
- Schematic streams for feeding, dissolving, ions, electrons, gas and heat. A close-up of one anode shows gas bubbles and the gas film of the anode effect.
- Tapping and casting equipment, and the opening grain, are modelled in code.
- Mobile composition, reduced motion that cuts directly to each view, keyboard operation, a reading view with a picture of every view, and a picture with retry when the model cannot be shown.

## Architecture

`data/content.ts`, `data/tour.ts` and `data/journey.ts` hold the narrative, the views' copy and the action labels; `sources.ts` and `claims.ts` hold references and claim status; `process.ts` owns the editable 400 kA design value; `assemblies.ts` holds the assembly names.

`src/stories/aluminum/cell/` is the model and its renderer. It uses three.js directly and knows nothing about React:

- `kinds.ts` names the component types and `equipment.ts` the tapping and casting pieces. Both supply the part cards.
- `views.ts` describes the 32 views. Change what a view shows here.
- `engine.ts` loads the assets, moves between views, frames the visible parts in the free area of the page, picks parts and draws.
- `layout.ts` reads the part positions; `material.ts` the surfaces, cuts and glow; `shapes.ts` and `extras.ts` the equipment, grain and gas film.
- `src/ui/model/`, shared with the other stories, holds `post.ts` (ambient occlusion, bloom, outlines and blueprint), `particles.ts` (the streams) and the view controls.

`src/stories/aluminum/display/` is the page. `CellStory.tsx` owns the tour, `FreeView.tsx` the free view (its state is in `free.ts`), `CellStage.tsx` connects React to the engine, `PartCard.tsx` shows part details and `Reading.tsx` the text version. The story is loaded on its own route and is not in the landing bundle.

`__CELL_STORY__` exposes `seek(index)` and the engine during development; production does not define it.

## Assets

`public/assets/cell-v2/` is about 18 MB, but a visitor does not wait for all of it. The geometry (`cell.glb`, `layout.json`, `stones.bin`), the stored light visibility (`vis.bin`) and small textures come first and make the model usable; larger textures and the hall follow. Mobile, reduced motion and the Low setting stop at smaller textures.

Files are named `<sheet>_<map>_<size>.webp`: `col` is colour, `nrm` the surface normal and `orm` occlusion, roughness and metalness. The pictures in `public/images/aluminum/views/` serve the reading view and the fallback. Retake them with `node tools/aluminum-cell/pictures.mjs views` when a view changes noticeably.

The editable model is `assets/aluminum/cell.blend`; `cell-cad.blend` holds the dimensioned parts it came from. See the [pipeline notes](../tools/aluminum-cell/README.md).

## Speed

Nothing is drawn while a still view is at rest. After loading, the engine lowers its resolution when frames stay slow. When the browser draws in software, or frames are extremely slow, it switches to stills: half resolution, no multisampling and no animation. Leaving the page releases the graphics memory explicitly, because WebKit otherwise keeps it.

## Representation and validation limits

The grain, streams, tapping and casting equipment and gas film are illustrative. The cell keeps the layout of the original model; its surfaces, wear and crust are an artistic reconstruction. There is no fluid simulation, molecular-speciation model, audio, measured gas density, temperature map or operating procedure. The isolated model does not establish verified incoming/outgoing potline busbar connections, so an explicit circuit diagram replaces the provisional physical route. Above-rim geometry remains assumed. The ending depicts a sourced vacuum-tapping mechanism and one air-cooled open-mould ingot route; the final ingot lift is an editorial isolation, not a demoulding mechanism.

Real-reader comprehension/pacing, independent technical-expert review, and physical Safari/iOS/Android/trackpad validation remain external acceptance checks. Automated browsers and emulation do not establish those outcomes. No exact plant replica or universal operating settings are claimed.

The original model and display are only in Git history. See [the asset audit](ASSET_AUDIT.md) for its measured GLB inventory and the Milestone 2 contract, and [the checkpoint](MILESTONE_1.md) for verification and remaining limits.

The owner's review adds persistent component identification, varied scene composition, distinct process mechanisms and stricter factual verification. These are recorded as requirements in [the revised Milestones 2–8](NEXT_MILESTONES.md); labels and choreography begin in M2 rather than waiting for final polish.
