# Six Beats a Second

Route: `/stories/mechanical-watch`. Eight guided views take an automatic watch apart and follow its energy from the wrist to the hands. The story lives in `src/stories/mechanical-watch`; its page and renderer are the shared kit in `src/ui/model`.

## Experience

Controls are the same as in the other stories: see [interaction controls](INTERACTION_CONTROLS.md).

- The watch runs by itself in the opening view, the balance view and most of the Try it page. In the other views the slider or the play button alone decides where every part stands.
- With reduced motion the running watch stands still, and the camera cuts directly to each view.
- The escapement view slows time most where the parts touch. The gear train view plays twenty seconds four times faster than they are. The balance view starts at a tenth of the real speed. The text of each view says so.
- The reading view and the fallback use a picture of every view, in `public/images/mechanical-watch/views/`.

## Files

- `model.ts`: the kinds of parts with the text on their cards, the motion of every part (`moving`) and the watch taken apart (`exploded`).
- `views.ts`: what each of the eight views shows, and the free view's presets, cuts and sides. Change a view here.
- `try.ts`: the actions, sliders and rate calculation of the Try it page.
- `home.ts`: the scene on the homepage.
- `content.ts`: the narrative and its sources, in both languages. `french.ts`: French names and descriptions of parts.
- `MechanicalWatchStory.tsx`: hands these to the shared page.

The watch added three things to the shared kit: a part can turn (`Pose.turn`), a coil can wind and unwind (`Pose.wind`, `Product.coils`), and a view can go on with time (`View.runs`).

## Motion

Everything follows from a few leading motions: the swings of the balance, the rotor, the crown and the winding. The other parts follow by the numbers of their teeth, so wheels that mesh always agree. The escapement follows a table of positions taken from the motion study in `assets/watch/motion.json`.

- 21,600 beats an hour, with an escape wheel of 15 teeth.
- One turn of the barrel takes seven hours.
- The rotor winds in one direction. The crown winds clockwise, seen from outside.
- The crown does not stop the seconds hand.

`src/stories/model-stories.test.ts` checks these speeds and directions.

## Model and assets

This is an original skeleton watch, not a copy of one on the market. The main plate is cut away to thin arms with bright bevels, and the dial is a flat ring, so the spring, the wheels and the balance show from the front. The movement's outside follows a photographed movement, without its maker's names. The numbers of teeth and the speeds are consistent with each other. Sizes, materials, the hidden layout and the shapes of the case, dial ring, hands and strap are estimates. It is a visualization: nobody qualified has checked it as a design to build, and no water resistance is claimed.

The shapes were designed in 3D Builds, in the private design "Automatic watch", and finished in Blender: see the sources in [Homepage](HOMEPAGE.md#the-watch). The scene `Watch` of `assets/watch/watch.blend` is the editable model.

To rebuild the files of the story, make the lighter model with `mesh.py` and `build.py … web` as described there. Then, with absolute paths for Blender:

```sh
W=artifacts/product-models/watch
blender -b <light.blend> -P tools/watch/story.py -- <watch.json> <motion.json> $W/story.blend
blender -b $W/story.blend -P tools/product-models/web.py -- tools/product-models/watch.json $W
blender -b $W/web.blend -P tools/product-models/bake.py -- tools/product-models/watch.json $W 4096
blender -b $W/web.blend -P tools/product-models/export.py -- $W
python tools/product-models/textures.py $W m
python tools/product-models/textures.py $W c
node tools/product-models/pack.mjs $W public/assets/mechanical-watch watch
```

The first `<watch.json>` is the part list exported from 3D Builds with `watch.step`; it is not in Git. The second is the pipeline's settings. Baking takes about 15 minutes. Afterwards retake the pictures as described in the [pipeline notes](../tools/product-models/README.md).

## Content references

The sources of each view are listed in `content.ts` and linked from the story's field notes. The text was checked against them in December 2026, not by an expert. Several are encyclopedia articles, so an expert review would be worthwhile.

## Verification

`tests/mechanical-watch.spec.ts` exercises the live model in a browser, including the running watch, the free view, the Try it page, French, reduced motion, accessibility and asset failure. Physical mobile performance remains a separate device check.
