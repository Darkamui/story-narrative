# Homepage

## Work in progress

Asked for on 27 December 2026: rework the homepage completely as a scroll experience that uses light, the cursor and the 3D models; a new human brain model for the hero (no story behind it); and, in stories, a left-to-right sweep between the normal picture and the blueprint whenever the view changes.

- [x] 1. Reference image from Higgsfield (`artifacts/brain/ref`, not in Git)
- [x] 2. Brain parts from openly licensed anatomical data, then finished in Blender (`assets/brain/brain.blend`, scripts in `tools/brain/`)
- [x] 3. Bake and pack to `public/assets/brain/`
- [ ] 4. Homepage: hero, lighting, cursor, scroll chapters with the three story models, French, fallback without WebGL, reduced motion, phone
- [ ] 5. Blueprint sweep on view change, in both engines (`src/ui/model`, `src/stories/aluminum/cell`)
- [ ] 6. Tests, docs, checks at desktop and phone sizes; commit locally, do not push
