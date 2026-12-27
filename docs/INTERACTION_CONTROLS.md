# Guided tour and inspection

All three stories share the tour state in `src/ui/tour/useTour.ts`. The graphics card and resin printer also share the page, `src/ui/tour/TourShell.tsx`. The aluminum story has its own page, `src/stories/aluminum/display/CellStory.tsx`, because its controls sit beside the model in every view.

## Views and actions

A view has a heading, a short explanation, an "on the model" note, field notes with sources, and one next action. Selecting the action plays one camera move or demonstration on the model, then stops. Nothing advances on its own. The back arrow returns to the preceding view. The numbered menu in the footer opens any view directly.

Each view has its own URL fragment. Browser back/forward, reload and shared links restore that view. Nearby moves animate. A distant jump starts one view early and animates only the final step. The aluminum story has 32 views, the graphics card 9 and the resin printer 6.

In the graphics card and resin printer, the replay button plays the current view's arrival again. Under reduced motion, either the system setting or the Options control, every move cuts directly and replay is hidden.

## Inspection: graphics card and resin printer

**Inspect the model** opens a panel of optional controls: turn, zoom and, where relevant, part separation. **Restore guided view** and Escape close the panel, return to the exact guided state and move focus back to the Inspect button. Changing views always closes the panel.

## Aluminum controls

- **Turn and zoom:** drag, or focus the model and use the arrow keys and +/−. **Reset the view** returns to the guided camera.
- **Parts:** select a part on the model or in the list. Its card gives the material, count and size. **Show alone** isolates it. Escape closes the card, shows the other parts again and returns focus to the list.
- **Slider:** some views have one, for example to raise the anodes. It starts at the guided position.
- **Blueprint:** draws the same parts as a line drawing.
- **Free view** (`#free-view`): the whole cell full screen. Explode it, raise the anodes, cut it along three axes, search, hide or isolate parts, and choose a direction and background. **Back to the story** returns to the view the visitor left.

## Determinism

An aluminum view settles on the same picture whether the reader arrives forward, backward or by direct link. `data-transition="settled"` on the canvas holder means that the picture for the current choices has been drawn. `src/stories/aluminum/cell/cell.test.ts` and `display/display.test.ts` check the view descriptions. `tests/aluminum.spec.ts` compares rendered pictures after stepping, jumping, isolating and undoing.

## Fallbacks

The reading view (Options) lists every view with its notes, sources and story-specific tables, and releases WebGL. A browser that draws in software shows the aluminum model as stills. A failed model, renderer import or missing WebGL keeps the narrative and a matching image or diagram, with a retry.

The former scroll controller (ScrollTrigger, Page Up/Down chapter travel and the pause control) was removed with this change. The milestone reports describe it as it was.
