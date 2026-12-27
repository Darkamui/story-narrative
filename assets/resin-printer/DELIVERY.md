# MSLA / 10 — Resin printer asset package

An original, brand-neutral desktop MSLA printer built from the supplied handoff and mechanical references. This is visualization geometry, not factory CAD or a Saturn replica.

## Open the asset

- **[Blender master](resin_printer_master.blend)** — editable parts, materials, assembly hierarchy, studio cameras, optional resin, three print states and cutaway.
- **[Complete GLB](exports/resin_printer_complete.glb)** — assembled product with static hierarchy.
- **[Explodable GLB](exports/resin_printer_explodable.glb)** — independent parts, assembly metadata and a validation explosion animation.
- **[Hero render](renders/01_complete_hero.png)** and **[exploded render](renders/05_exploded_full.png)**.

The Blender timeline is a separation test: **frame 1 is assembled; frame 100 is exploded**. It is not a finished narrative animation. The master opens at frame 1.

## Organization and coordinates

- Meters, unit scale 1. Front −Y, right +X, up +Z in Blender. GLB uses the standard glTF Y-up conversion.
- Approximately 360 × 350 × 683 mm including the top handle. Shell roof is 665 mm; tower top is 535 mm. Dimensions of this fictional design are estimates.
- `Resin_Printer` contains the handoff's numbered assembly collections. `ASM_` empties carry functional pivots; `CTRL_Printer` is the top-level transform.
- `EXPORT` links production objects only and is hidden in the studio to avoid overriding collection visibility. It is not a second physical model.
- `17_CUTAWAY` is an independent mesh variant. Hide the normal production collections before enabling it.
- `16_PRINT_SAMPLE` has `Print_10Percent`, `Print_50Percent` and `Print_Complete`. Enable one state at a time. Only the complete sample is in the main GLBs.
- `PRT_Optional_Resin` is hidden by default and excluded from GLB exports. Its surface is below the vat rim and above the film.

## Review images

All final images are 2000 × 2000 pixels, rendered in Cycles.

| Image | View |
|---|---|
| [01](renders/01_complete_hero.png) | Complete hero |
| [02](renders/02_front.png) | Front |
| [03](renders/03_back.png) | Rear |
| [04](renders/04_internal_no_panels.png) | Housing removed |
| [05](renders/05_exploded_full.png) | Exploded validation |
| [06](renders/06_build_plate_closeup.png) | Build platform |
| [07](renders/07_vat_closeup.png) | Resin vat |
| [08](renders/08_lcd_stack_exploded.png) | Exploded LCD layers |
| [09](renders/09_light_engine_exploded.png) | Exploded UV engine |
| [10](renders/10_z_axis_closeup.png) | Z mechanism |
| [11](renders/11_electronics_closeup.png) | Electronics and PSU |
| [12](renders/12_cutaway.png) | Independent cutaway |
| [13](renders/13_side.png) | Side |
| [14](renders/14_top.png) | Top |

Subsystem GLBs are in `exports/`: build plate, vat, LCD stack, Z axis, light engine and electronics. They retain the complete machine's coordinate system and relevant parent nodes.

## Validation and limitations

See [geometry audit](reports/geometry_audit.json), [GLB round-trip validation](reports/roundtrip_validation.json), [assembly manifest](reports/assembly_manifest.json), and [production log](docs/PRODUCTION_LOG.md).

The master has approximately 940k evaluated triangles. GLB export evaluates modifiers and converts curves/text to meshes; the Blender source remains editable. Coincident curve and text cap vertices are welded during export, and tiny triangulation slivers are removed. Material transmission requires glTF transmission support in the consuming renderer. The model has been reviewed visually and checked for geometry and export consistency, but is not a manufactured, electrically certified or mechanically simulated design. Fastener contacts, press fits and bonded layers intentionally touch or overlap.

## Reproduce

Built with Blender 5.2.1 LTS. Run the following in PowerShell from this directory:

```powershell
$blenderExe = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
1..7 | ForEach-Object { & $blenderExe --background --factory-startup --python scripts/build.py -- $_ }
& $blenderExe --background --factory-startup --python scripts/finalize.py
& $blenderExe --background --factory-startup --python scripts/export_assets.py
& $blenderExe --background --factory-startup --python scripts/roundtrip.py
& $blenderExe --background --factory-startup --python scripts/render_reviews.py
```

`render_reviews.py` preserves existing final PNGs. To rerender a changed view, remove that specific output first. `checkpoints/` and `renders/milestones/` preserve the staged work and review evidence. Rebuilding overwrites generated outputs; it does not modify the supplied references.
