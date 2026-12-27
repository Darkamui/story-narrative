# Story Narrative

A collection of interactive stories about how things work. The landing page introduces the collection as a scroll through live 3D models, opening with an automatic watch movement; each story has its own route, content, and visual experience.

The first story, **Inside the Cell**, follows alumina through an aluminum electrolysis cell to cast metal. Thirty-two guided views cover exploded anatomy, the electrical circuit, six process mechanisms, the anode-effect comparison, tapping and casting, each showing the parts it is about. A full-screen free view lets visitors explode, cut and inspect the whole cell. It includes a complete reading view and English/French translations.

**One Frame**, the second story, opens a GeForce RTX 5090 Founders Edition graphics card. Nine guided views reveal its layers, processor, memory, power circuits, thermal contact, heatpipes, fans and display sockets. The model is an unofficial illustration; see [Graphics card](docs/GRAPHICS_CARD.md) for what is estimated.

**Exposure**, the third story, follows light through an original MSLA resin printer. Six guided views open the machine, follow the UV light through the mask and demonstrate a layer cycle. See [Resin printer](docs/RESIN_PRINTER.md).

**Six Beats a Second**, the fourth story, takes an original automatic watch apart. Eight guided views follow the energy from the wrist to the mainspring, through the gear train and the escapement to the hands, and close the case again. See [Mechanical watch](docs/MECHANICAL_WATCH.md).

All four stories work the same way. Each view has a heading, a short explanation, an "on the model" note and one next action. A camera move or demonstration plays on the 3D model, then stops. Visitors can select parts, draw the model as a blueprint, and explode or cut it in a full-screen free view. On the **Try it** page they operate it themselves. Field notes with sources, English/French, reduced motion and an illustrated reading view are in every story. See [interaction controls](docs/INTERACTION_CONTROLS.md).

## Run

Requires Node 22.12 or newer.

```sh
npm ci
npm run dev -- --port 5186
```

- Library: http://127.0.0.1:5186/
- Aluminum story: http://127.0.0.1:5186/stories/aluminum
- Graphics card story: http://127.0.0.1:5186/stories/graphics-card
- Resin printer story: http://127.0.0.1:5186/stories/resin-printer
- Mechanical watch story: http://127.0.0.1:5186/stories/mechanical-watch
- Graphics card close-up: http://127.0.0.1:5186/stories/graphics-card#compute
- View link: http://127.0.0.1:5186/stories/aluminum#anatomy-3
- Free view of the cell: http://127.0.0.1:5186/stories/aluminum#free-view

Existing root chapter links such as `/#anatomy` redirect to the aluminum route. Each former chapter fragment opens that chapter's first view. The header's **All stories** link returns to the library. Language preferences carry across both pages.

## Structure

```text
src/
  app/                     Routes, catalog, site copy
    home/                  Landing page scenes: hero and story chapters
    watch/                 The landing page's watch movement
    sequence/              Picture sequences and named parts of the chapters
  i18n/                    Shared language preference
  ui/                      Shared language control, story header, tour state (tour/),
                           model page and renderer (model/)
  hooks/                   Shared browser hooks and page metadata
  styles/                  Shared baseline and landing page styles
  stories/
    aluminum/
      content.ts           The story as the shared page reads it
      cell/                The cell model: views, engine, materials
      data/                Narrative, views' copy, source references
      display/             Free view, moving streams, anode-effect notes
      i18n/                Aluminum translations
    graphics-card/         Parts, views and narrative
    resin-printer/         Parts, views and narrative
    mechanical-watch/      Parts, motion, views and narrative
public/
  assets/                  Models and textures the stories load
  images/                  Landing frames and reading-view pictures
  fonts/                   Local fonts and licenses
assets/                    Editable Blender source
tests/                     Browser regression tests
tools/                     Asset builders, picture and release checks
docs/                      Architecture, assets and limits of each story
```

`src/app/stories.ts` is the catalog: localized summaries, URLs, and lazy entry points. Adding a story means adding its feature folder and a catalog entry. The library renders all catalog entries. It imports a story's renderer and model only when the visitor scrolls near its chapter, and never its narrative or translation catalog. The aluminum, graphics card, resin printer and mechanical watch stories are published.

Navigation between stories and the library uses normal document links. This preserves native browser history and releases each page's renderer, listeners, and module state. Each story's tour owns navigation between its own views through URL fragments.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:browser -- --project=chromium
```

`npm run test:browser` also runs Edge, Firefox, and WebKit. Edge must be installed on the machine. Set `PLAYWRIGHT_PORT` to use another development port (PowerShell: `$env:PLAYWRIGHT_PORT='5190'`). Tests run against a local development server; CI starts a fresh server. Screenshots and traces go to ignored `test-results/`.

```sh
npm run preview -- --port 4186
node tools/production-smoke.mjs
```

Browser emulation does not replace physical device, expert content, or real-reader acceptance testing.

## Deployment

Publish `dist/` after `npm run build`. Configure the host to serve `index.html` for application paths, including `/stories/aluminum`, `/stories/graphics-card`, `/stories/resin-printer` and `/stories/mechanical-watch`, while serving static assets normally. Files under `/assets/` keep their names between builds, except the hashed scripts and styles, so they must be revalidated. `nginx.conf` does both for the Docker image. A push to `main` runs lint, typecheck, unit tests, the build and the Chromium browser tests, then publishes the image. A new file in `tests/` must be added to the `browser` job in `.github/workflows/deploy.yml`. Vite dev and preview already provide this fallback. Unknown application paths show a page with a link to the library; an HTTP 404 status requires host-side routing.

The site uses client rendering. JavaScript is required for both the interactive and reading views. Page titles and descriptions update per route and language.

## Assets and maintenance

- `node tools/aluminum-cell/build.mjs`: rebuild the aluminum cell from `assets/aluminum/cell.blend`. See the [pipeline notes](tools/aluminum-cell/README.md).
- `tools/product-models/`: rebuild the graphics card, resin printer and mechanical watch from their Blender models, and retake their pictures. See the [pipeline notes](tools/product-models/README.md).
- `tools/watch/`: rebuild the Blender watch and the landing page's movement, and retake its pictures. See [Homepage](docs/HOMEPAGE.md).
- `tools/lighthouse-release.mjs`: review the production aluminum route using Playwright's Chromium, or `CHROME_PATH` when provided.
- `artifacts/`, `dist/`, `test-results/`, and `node_modules/` are generated output and excluded from source checks/version control. `assets/` holds only the Blender sources of the current models; earlier versions are in Git history.

## Further reading

- [Homepage, its fallbacks and the watch model](docs/HOMEPAGE.md)
- [Aluminum architecture and limitations](docs/ALUMINUM.md)
- [Interaction controls](docs/INTERACTION_CONTROLS.md)
- [Aluminum localization](docs/LOCALIZATION.md)
- [Graphics card architecture and assets](docs/GRAPHICS_CARD.md)
- [Resin printer architecture and assets](docs/RESIN_PRINTER.md)
- [Mechanical watch architecture and assets](docs/MECHANICAL_WATCH.md)
