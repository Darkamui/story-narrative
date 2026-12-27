# Guided tour and inspection

All four stories use the same page, `src/ui/model/ModelStory.tsx`; each supplies its parts, views and text as a `StoryConfig`. The tour state is in `src/ui/tour/useTour.ts`. The graphics card, resin printer and mechanical watch also share a renderer, `src/ui/model/engine.ts`. The aluminum story has its own, `src/stories/aluminum/cell/engine.ts`, because of its hall, streams and process equipment.

## Views and actions

A view has a heading, a short explanation, an "on the model" note, field notes with sources, and one next action. Selecting the action plays one camera move or demonstration on the model, then stops. Nothing advances on its own. The back arrow returns to the preceding view. The numbered menu in the footer opens any view directly.

Each view has its own URL fragment. Browser back/forward, reload and shared links restore that view. Nearby moves animate. A distant jump starts one view early and animates only the final step. The aluminum story has 32 views, the graphics card 9, the resin printer 6 and the mechanical watch 8. The mechanical watch also runs by itself in the views that set `runs`; with reduced motion it stands still.

When the view changes, a blueprint band passes over the model from left to right during the move. If the blueprint is on, the band shows the real surfaces instead.

Under reduced motion, either the system setting or the Options control, every move cuts directly.

## Controls beside the model

- **Turn and zoom:** drag, or focus the model and use the arrow keys and +/−. **Reset the view** returns to the guided camera.
- **Parts:** select a part on the model or in the list. Its card describes it. **Show alone** isolates it. Escape closes the card, shows the other parts again and returns focus to the list.
- **Slider:** some views have one, for example to raise the anodes or separate the card's layers. It starts at the guided position.
- **Blueprint:** draws the same parts as a line drawing.
- **Free view** (`#free-view`): the whole model full screen. Explode it, cut it, search, hide or isolate parts, and choose a direction and background. **Back to the story** returns to the view the visitor left.

## Try it

**Try it** (`#try-it`) puts the visitor in charge of the machine: run the card and take its fans off, finish a print and lift the platform out, open the pot, switch on the current and feed it, or wind the watch and set its hands. Each story describes its actions in a `try.ts`; `src/ui/model/try.ts` holds the state and `TryView.tsx` the page.

- A **toggle** stays on until it is undone. A **once** action plays through and ends; pressing it again, or doing something else, stops it. Selecting the part on the model does the same as its button.
- An action that needs another one turns it on, or the page says what has to come first.
- **Sliders** change calculated values. They are estimates, and the note under them says how they were made.
- **Start over** puts everything back. Leaving for the story and coming back keeps the state until the page is closed.
- Under reduced motion an action goes straight to its result. Without WebGL the texts and values still work beside a picture of the view.

## Determinism

A view settles on the same picture whether the reader arrives forward, backward or by direct link. `data-transition="settled"` on the canvas holder means that the picture for the current choices has been drawn. `src/stories/aluminum/cell/cell.test.ts`, `display/display.test.ts` and `src/stories/model-stories.test.ts` check the view descriptions. Browser tests compare rendered pictures after navigating and undoing.

## Fallbacks

The reading view (Options) lists every view with its picture, notes and sources, and releases WebGL. A browser that draws in software shows the aluminum model as stills. A failed model, renderer import or missing WebGL keeps the narrative and a matching image, with a retry.
