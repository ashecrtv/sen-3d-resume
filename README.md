# Asher Greene: 3D hero

A scroll-driven 3D hero for [ashergreenephoto.com](https://ashergreenephoto.com). As you scroll, the camera visits five career stickers on a cartoon of Asher (each with its résumé entry), pulls back wide, and turns. Then the page carries on scrolling normally.

Built on [sen-3d-resume](https://github.com/dayinji/sen-3d-resume) by [Sen Zheng](https://about.senbuzy.com) (MIT, see `LICENSE` and `NOTICE`). React Three Fiber + TypeScript + Vite; the app lives in `web/`.

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + bundle to web/dist (site + dist/embed/asher-hero.js)
```

## Guide page

`web/guide.html` (live at https://ashecrtv.github.io/sen-3d-resume/guide.html, not indexed by search engines) shows the model with the whole camera path in 3D, diagrams of the scroll timeline, the files and the publish pipeline, and step-by-step instructions.

## How it's put together

- `web/src/Hero3D.tsx`: the hero. A tall section (`HERO_SCROLL_VH`) with a sticky full-screen canvas; scroll progress 0 → 1 plays the model's `CameraAction` clip from the first to the last frame, resting on each sticker. At 1 it holds the last frame and the page scrolls on. Hero text and labels are constants at the top of the file.
- `web/src/data/heroStops.ts`: the résumé text for each sticker stop (word for word from the résumé).
- `web/src/scene/Scene.tsx`: model, camera, depth of field, bloom.
- `web/src/brand.ts`: colours (two options, switch `ACTIVE`). Fonts are in `web/index.html`; hero styles in `web/src/hero.css`, page styles in `web/src/page.css`.
- `web/src/App.tsx`: the hero followed by placeholder About / Work / Contact sections.
- `prefers-reduced-motion`: the hero shows the last frame as a still, with no pinning, and the résumé entries appear as a list underneath.

## Change how far the hero scrolls

`HERO_SCROLL_VH` (total scroll for the 3D part, default 600 = 6 screens) and `PAUSE` (how long the camera rests on each sticker, 0–0.45) are read from `web/src/heroConfig.json`. Edit that file, or use the sticker editor below.

## Move stickers in 3D (sticker editor)

With the dev server running (`cd web && npm run dev`), open **http://localhost:5173/sticker-editor.html**. It loads the built `me.glb` and shows each sticker wrapped on the face:

- **Move sticker** mode: drag a sticker across the face (click one on the face or in the list to select it).
- **Turn view** mode, or right-drag in either mode: spin the head. Scroll to zoom; Shift + scroll resizes the selected sticker.
- Sliders: size and rotation of the selected sticker, hero scroll length and the pause at each sticker. Tick boxes put stickers on or take them off (stops follow list order: the first five are the career stops).

Every change saves to `web/editor-assets/layout-3d.json` (that folder holds the sticker images and is gitignored). Then rebuild:

```bash
python3 tools/apply_layout3d.py      # sticker files in order + scroll settings
/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/build_glb.py -- \
  --face ~/Desktop/tripo-model/tripo-400k-welded.glb --stickers ~/Desktop/sticker-build \
  --out web/public/models/me.glb --entries 5 --camera sen \
  --camera-copy ~/Desktop/hunyuan-model/sen-original-me.glb --copy-scale 2.0 --copy-hero 0.95 --hold-end --arc-between \
  --layout3d web/editor-assets/layout-3d.json --face-v 0.35 --draco
python3 tools/check_glb.py web/public/models/me.glb 5
```

(`tools/` is NextWork's 3d-portfolio-tools plus these helpers; it's gitignored. "Reset to the current build" in the editor reloads the stickers from `me.glb`.)

## Swap the model: what `web/public/models/me.glb` needs

- A camera with an animation clip named **`CameraAction`** at 24 fps: opening → sticker stops at frames 50, 100, 150… → pull back wide → turn. The frame count is read at runtime.
- An empty named **`focus-0`** (focus at the start) and **`focus-1` … `focus-N`** (one per sticker stop, in order).
- Optional: an empty **`focus-end`** (focus at the end; otherwise focus stays on the model's centre).
- Optional: meshes with **`eye`** in their name turn toward the cursor (the current model has none, on purpose).

In dev mode the browser console lists anything that's missing (`[Hero3D] me.glb is missing: …`).

## Put the hero on the main site (Format)

Every push to `main` deploys to GitHub Pages, including a self-contained embed script. On a Format **Custom Page**: Add section → Media → **HTML**, and paste:

```html
<div id="asher-hero"></div>
<script type="module" src="https://ashecrtv.github.io/sen-3d-resume/embed/asher-hero.js"></script>
```

The hero runs in a shadow root (Format's CSS can't restyle it), stretches to the full window width even inside a narrow column, and scrolls with the Format page. If Format shows HTML blocks inside an iframe instead, use the whole page:

```html
<iframe src="https://ashecrtv.github.io/sen-3d-resume/" style="width:100%;height:100vh;border:0" title="Asher Greene 3D hero"></iframe>
```

(In an iframe the hero scrolls inside the frame rather than with the page.)
