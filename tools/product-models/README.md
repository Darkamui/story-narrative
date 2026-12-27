# Pipeline of the graphics card, resin printer and mechanical watch

Turns the finished Blender models into the files the three stories load.

| Story | Blender model | Settings | Delivered files |
| --- | --- | --- | --- |
| Graphics card | `assets/graphics-card/rtx-5090/rtx-5090.blend` | `graphics-card.json` | `public/assets/graphics-card/rtx-5090/` (`rtx-5090.glb`) |
| Resin printer | `assets/resin-printer/v2/printer.blend` | `resin-printer.json` | `public/assets/resin-printer/v2/` (`printer.glb`) |
| Mechanical watch | `assets/watch/watch.blend`, prepared by `tools/watch/story.py` | `watch.json` | `public/assets/mechanical-watch/` (`watch.glb`) |

Run from the repository root. This is the graphics card; the printer uses its own row of the table and the sheets `i` and `x`. The watch uses the sheets `m` and `c`, and needs the steps in [Mechanical watch](../../docs/MECHANICAL_WATCH.md) first.

```sh
W=artifacts/product-models/card
blender -b assets/graphics-card/rtx-5090/rtx-5090.blend -P tools/product-models/web.py -- tools/product-models/graphics-card.json $W
blender -b $W/web.blend -P tools/product-models/bake.py -- tools/product-models/graphics-card.json $W 4096
blender -b $W/web.blend -P tools/product-models/export.py -- $W
python tools/product-models/textures.py $W e
python tools/product-models/textures.py $W s
node tools/product-models/pack.mjs $W public/assets/graphics-card/rtx-5090 rtx-5090
```

1. `web.py` makes one mesh per different part and lays the detailed faces out on texture sheets. Small pieces keep their colour at the corners instead. `crease` in a config names parts with small raised details, such as the strap's stitches, and the angle in degrees above which an edge stays sharp, so that the details do not bend the shading round them.
2. `bake.py` bakes each part alone, so a neighbour leaves no shadow on it when the model comes apart. This is the slow step.
3. `export.py` writes the part shapes, `textures.py` the three pictures of a sheet, and `pack.mjs` the compressed GLB, `layout.json` and WebP textures in three sizes.

Needs Blender 5.2, Python with numpy, Pillow and scipy, and a graphics card Blender can render on.

## Pictures

With the development server running (set `SITE` to its address, for example `http://127.0.0.1:5186`):

```sh
node tools/product-models/pictures.mjs                        # everything
node tools/product-models/pictures.mjs resin-printer views    # reading-view pictures of one story
node tools/product-models/pictures.mjs graphics-card sequence # landing frames of one story
```

Retake them when a view or a model changes noticeably. The landing labels in `src/app/sequence/parts.ts` point at places on the frames, so check them afterwards.
