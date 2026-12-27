# Guided tour and inspection

All three stories have the same page and controls. The tour state is in `src/ui/tour/useTour.ts`. The graphics card and resin printer share a page and renderer, `src/ui/model/ModelStory.tsx` and `engine.ts`; each story supplies its parts, views and text. The aluminum story has its own page, `src/stories/aluminum/display/CellStory.tsx`, and engine, because of its hall, streams and process equipment. It uses the kit's icons, view control, post-processing and styles.

## Views and actions

A view has a heading, a short explanation, an "on the model" note, field notes with sources, and one next action. Selecting the action plays one camera move or demonstration on the model, then stops. Nothing advances on its own. The back arrow returns to the preceding view. The numbered menu in the footer opens any view directly.

Each view has its own URL fragment. Browser back/forward, reload and shared links restore that view. Nearby moves animate. A distant jump starts one view early and animates only the final step. The aluminum story has 32 views, the graphics card 9 and the resin printer 6.

Under reduced motion, either the system setting or the Options control, every move cuts directly.

## Controls beside the model

- **Turn and zoom:** drag, or focus the model and use the arrow keys and +/−. **Reset the view** returns to the guided camera.
- **Parts:** select a part on the model or in the list. Its card describes it. **Show alone** isolates it. Escape closes the card, shows the other parts again and returns focus to the list.
- **Slider:** some views have one, for example to raise the anodes or separate the card's layers. It starts at the guided position.
- **Blueprint:** draws the same parts as a line drawing.
- **Free view** (`#free-view`): the whole model full screen. Explode it, cut it, search, hide or isolate parts, and choose a direction and background. **Back to the story** returns to the view the visitor left.

## Determinism

A view settles on the same picture whether the reader arrives forward, backward or by direct link. `data-transition="settled"` on the canvas holder means that the picture for the current choices has been drawn. `src/stories/aluminum/cell/cell.test.ts`, `display/display.test.ts` and `src/stories/model-stories.test.ts` check the view descriptions. Browser tests compare rendered pictures after navigating and undoing.

## Fallbacks

The reading view (Options) lists every view with its picture, notes and sources, and releases WebGL. A browser that draws in software shows the aluminum model as stills. A failed model, renderer import or missing WebGL keeps the narrative and a matching image, with a retry.

The former scroll controller (ScrollTrigger, Page Up/Down chapter travel and the pause control) was removed in 2026, and the "Inspect the model" panel and replay button of the graphics card and resin printer after it. The milestone reports describe them as they were.
