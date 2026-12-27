# Homepage

The homepage is one long scroll. The movement of an automatic watch comes apart first; then each published story has a chapter. A chapter opens on a close view of the model with the story's title. Scrolling draws the camera back while the layers leave one after the other, and ends with six named parts and something still at work: current in the cell, a picture forming on the graphics chip, light under the resin. The page is dark, and the mouse carries a lamp that lights the model from where it points. On a touch screen the lamp crosses the model as the page scrolls. A sideways sweep of the mouse sets the watch's rotor swinging. The watch's own story is the last chapter, which shows the complete watch from the story's model.

## Files

- `src/app/Home.tsx` puts the page together: hero, one chapter for each entry of `src/app/stories.ts`, and the closing text.
- `src/app/home/Hero.tsx` and `Chapter.tsx` are the two kinds of scene. `scene.ts` reports scrolling and pointing to them and decides whether models can be drawn. `models.ts` loads a story's own engine and shows the scene the story has for the homepage. `names.ts` places the part names: in two columns beside the model, or in a row above and a row below it in a narrow window.
- `src/stories/<story>/home.ts` is that scene: where the parts go and in which order, the camera's first and last position for wide and tall windows, and the point of the model each name belongs to. The spacing is chosen for the picture and differs from the story's own exploded view. `src/ui/model/opening.ts` holds the camera move and the timing they share.
- `src/app/watch/` is the watch's engine, its metal shader, and its finishes, layers and part names. It is separate from the stories' engines.
- `src/app/sequence/` holds the picture sequences and, in `parts.ts`, the six named parts of each chapter. `kind` is the part's name in the live model and `side` the side its name stands on there; `x` and `y` place it on the last picture. The first three stand above the model in a narrow window.
- `src/ui/model/lamp.ts` is the lamp. Story engines carry it only when created with `lamp: true`; stories do not.
- `src/app/siteCopy.ts` holds the text in English and French, `src/styles/home.css` the styles. `site.css` styles the header, footer and route messages of the whole site.

A new story needs its catalog entry, a picture sequence, six parts, a `home.ts` scene, and an entry in `models.ts`.

## What loads, and when

The page opens with text and pictures. The watch's engine and model (3.2 MB with its shading) are requested after the page has loaded. A story's engine and model are requested when its chapter comes within about half a window of the screen, and released when it moves away again.

| Situation | What the visitor sees |
| --- | --- |
| WebGL 2 on a graphics processor | Live models |
| No WebGL 2, software drawing, or the browser's data saver | Pictures: the watch fades from assembled to apart, the chapters play their sequence. Scrolling still names the parts |
| A model fails to load | The same pictures, for that scene only |
| Reduced motion | Still pictures without scroll effects: the watch assembled, each story's model taken apart with its names |

`tests/library.spec.ts` covers these cases except a failed model.

## The watch

The model copies the look of a photographed automatic movement, without its maker's names. The outside follows the photograph. The hidden gear layout and the 26 mm diameter are estimates, and nothing was checked for manufacture. The gaps between the layers are for display.

The balance is slowed to three tenths of its real speed, 21,600 beats an hour, so that the eye can follow it. The gears turn at the ratios of their teeth.

**Sources**

- The shapes were designed in 3D Builds, in the private design "Automatic watch". Its export gives `watch.step` and `watch.glb`. These are not in Git.
- `assets/watch/watch.blend` is the finished Blender model, with bevelled edges, brushing, engraving and studio lights. The scene `Movement` holds what this page shows. The scene `Watch` holds the complete skeleton watch with its case, dial ring, hands and strap, which the [story](MECHANICAL_WATCH.md) shows.
- `assets/watch/motion.json` holds the joints, the gear ratios and one swing of the escapement.

**Rebuilding**

`mesh.py` needs Python with `cadquery-ocp` and `numpy`. Use absolute paths for Blender. The first pair of commands rebuilds the full model, the second a lighter one for the page:

```sh
python tools/watch/mesh.py <watch.step> <watch.glb> mesh.npz
blender -b --factory-startup -P tools/watch/build.py -- <mesh.npz> <assets/watch/watch.blend>

python tools/watch/mesh.py <watch.step> <watch.glb> light.npz .008 .3
blender -b --factory-startup -P tools/watch/build.py -- <light.npz> <light.blend> web
```

Then store the shading of the light model, assembled and apart, and pack it for the page:

```sh
blender -b <light.blend> -P tools/watch/bake.py -- <work folder>
node tools/watch/pack.mjs <work folder> assets/watch/motion.json public/assets/watch
```

Retake the four still pictures from a running development server whenever the watch or its lighting changes:

```sh
node tools/watch/pictures.mjs public/images/watch 5173
```
