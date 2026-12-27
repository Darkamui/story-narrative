# Homepage

The homepage is one long scroll. A human brain opens first; then each published story has a chapter in which scrolling takes its model apart. The page is dark, and the mouse carries a lamp that lights the model from where it points. On a touch screen the lamp crosses the model as the page scrolls. The brain has no story behind it, and the page says so.

## Files

- `src/app/Home.tsx` puts the page together: hero, one chapter for each entry of `src/app/stories.ts`, the closing text and the credit.
- `src/app/home/Hero.tsx` and `Chapter.tsx` are the two kinds of scene. `scene.ts` reports scrolling and pointing to them and decides whether models can be drawn. `models.ts` loads a story's own engine and shows the view that takes its model apart.
- `src/app/brain/` is the brain's engine, surface and part names. It is separate from the stories' engines.
- `src/app/sequence/` holds the picture sequences and, in `parts.ts`, the six named parts of each chapter. `kind` is the part's name in the live model; `x` and `y` place its number on the last picture.
- `src/ui/model/lamp.ts` is the lamp. Story engines carry it only when created with `lamp: true`; stories do not.
- `src/app/siteCopy.ts` holds the text in English and French, `src/styles/home.css` the styles. `site.css` styles the header, footer and route messages of the whole site.

A new story needs its catalog entry, a picture sequence, six parts, and a branch in `models.ts`.

## What loads, and when

The page opens with text and pictures. The brain's engine and model (1.8 MB) are requested after the page has loaded. A story's engine and model are requested when its chapter comes within about half a window of the screen, and released when it moves away again.

| Situation | What the visitor sees |
| --- | --- |
| WebGL 2 on a graphics processor | Live models |
| No WebGL 2, software drawing, or the browser's data saver | Pictures: the brain fades from closed to open, the chapters play their sequence. Scrolling still names the parts |
| A model fails to load | The same pictures, for that scene only |
| Reduced motion | Still pictures without scroll effects: the brain closed, each story's model taken apart with its names |

`tests/library.spec.ts` covers these cases except a failed model.

## The brain

The shapes come from an anatomical dataset, not from the reference picture used for the look. Colours, wetness and lighting are artistic. The parts are moved apart for display; the gaps are not anatomical.

- **Source:** BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International. The credit in the page footer is a condition of that licence; keep it.
- **Copy used:** the version 3.0 surfaces from the GitHub mirror `Kevin-Mattheus-Moerman/BodyParts3D`. The mirror still states the older licence, CC BY-SA 2.1 Japan. The page follows the current licence given by the database itself.
- **Changes made:** surfaces smoothed, reduced and given stored shading.

`assets/brain/brain.blend` is the editable model. The source surfaces are not in Git; `tools/brain/build.py` lists their identifiers. To rebuild from a folder of STL surfaces, using absolute paths for Blender:

```sh
blender -b -P tools/brain/build.py -- <stl folder> <output.blend> <output.glb>
node tools/brain/pack.mjs <output.glb> public/assets/brain/brain.glb
```

Retake the four still pictures from a running development server whenever the brain or its lighting changes:

```sh
node tools/brain/pictures.mjs public/images/brain 5173
```
