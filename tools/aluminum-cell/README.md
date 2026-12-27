# Aluminum cell pipeline

Turns `assets/aluminum/cell.blend` into the files in `public/assets/cell-v2/`.

```sh
node tools/aluminum-cell/build.mjs all             # writes to artifacts/aluminum-cell/
node tools/aluminum-cell/build.mjs all --install   # also copies to public/assets/cell-v2/
```

Single steps, in order: `parts`, `bake`, `textures`, `geometry`, `images`, `hall`. Baking is the slow one.

Needs Blender 5.2, Python with numpy, Pillow and scipy, and an NVIDIA OptiX card. Set `BLENDER` and `PYTHON` if they are not found.

`pictures.mjs views` retakes the reading-view pictures and `pictures.mjs sequence` the landing frames. Both need the development server (`SITE`, default port 5199).

## Known limits

- `floor.jpg` has no script; it came from an earlier test.
- `cell.blend` shares three worn anode shapes. Running `shape.py` and `surface.py` again from the CAD parts gives 36 different ones.
- `assets/aluminum/cell-cad.blend` holds the dimensioned parts `cell.blend` was modelled from. The CAD files behind it are not in this repository.
