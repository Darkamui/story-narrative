# Story Narrative

This app is a library of independent interactive stories. The site shell and catalog live in `src/app`; aluminum is one feature under `src/stories/aluminum`.

- Keep story renderers, large content catalogs, and assets out of the landing page's initial bundle.
- Register published stories in `src/app/stories.ts`; keep each story's implementation inside its feature folder.
- Keep shared code small and promote components only when there is a concrete shared use.
- Preserve deterministic forward/reverse story state, reading fallbacks, reduced motion, source references, and both languages.
- Use normal document links between stories and the library. Chapter navigation remains owned by each story.
- Run lint, typecheck, unit tests, production build, and relevant browser tests after substantive changes.
- When the user asks for a push, push straight to `main`: no feature branch or pull request is needed here. A push to `main` deploys the site.
- Inspect major visual changes at desktop and mobile sizes.
- Keep the Blender sources of the current models and the font licenses. Earlier versions belong in Git history only; do not keep them beside the current ones.
- Every story is a `StoryConfig` shown by the shared page in `src/ui/model`. Add what one story needs through its config, not by copying the page.
- Never invent technical claims, values or sources. Keep them in the story's data with their references, outside rendering code, and label estimates.
- Every model needs a useful fallback: no indefinite loading, and the story stays readable without WebGL.
- Keep the look photographic and editorial. Avoid neon, HUD and dashboard styling.
