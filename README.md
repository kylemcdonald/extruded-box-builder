# Extruded Box Builder

A browser-based builder for configurable sheet-panel boxes supported by four vertical 3030 aluminum extrusions. It provides assembled, exploded, and packed views; a live bill of materials; basic engineering checks; and JSON, DXF, and EPS exports.

[Open the live builder](https://kylemcdonald.github.io/extruded-box-builder/)

The default box is 300 mm wide × 400 mm deep with 500 mm extrusions. Its computed total height is 516 mm:

```text
10 mm feet + 500 mm extrusions + 6 mm top plate = 516 mm
```

## Run locally

No install or build step is required. Start any static HTTP server from the repository root:

```bash
python3 -m http.server 4173
```

Then open [http://localhost:4173](http://localhost:4173). `npx serve .` works as well. The app loads Three.js 0.165.0 from jsDelivr, so the browser needs a network connection. A `file://` URL is not supported because the app uses JavaScript modules and loads the extrusion profile as a separate SVG asset.

## What is modeled

- A configurable 6061 aluminum top plate with four Ø9 mm M8 clearance holes. The top face is specified for countersinks and uses four M8 × 20 countersunk screws.
- Four ACM/Dibond side panels. Front and rear panels use the overall width; left and right panels fit between them and are calculated as `depth − 2 × panel thickness`.
- Four vertical 3030 posts with the same length as the side panels. The visualization extrudes the filled path in [`data/3030.svg`](data/3030.svg); its separate circle elements are intentionally ignored.
- Configurable integer side-bolt count per vertical panel edge, defaulting to four. The non-countersunk panels use M5 × 10 low-profile button head hex socket screws and roll-in T-nuts.
- Four M8 threaded feet. In the packed view they are treated as contents of the extra-parts box instead of separate packed objects.
- A computed total height equal to `foot height + extrusion length + top thickness`.

The default top screws have 14 mm nominal thread engagement: a 20 mm countersunk screw through a 6 mm plate into a post specified with a 24 mm-deep M8 tap. Confirm usable thread depth and clamping on the actual parts before ordering all hardware.

## Controls and views

Drag to orbit, scroll to zoom, and right-drag to pan. The top toolbar switches among isometric, front, side, and top cameras and perspective or orthographic projection. The lower-left controls select assembled, exploded, and packed views.

The design panel controls overall width and depth, extrusion length, top and panel thickness, extrusion size and linear mass, foot height, and the number of side bolts per panel edge. Dimensions, wireframe geometry, engineering annotations, and raw-material styling can be toggled independently.

At the defaults, packed arrangement A is 394 × 500 × 48 mm. This includes the 100 × 80 × 18 mm extra-parts box containing the feet and removable hardware, but excludes protective packaging and a travel case.

## DXF and EPS export

Open **Live bill of materials** and use either fabrication export button. Each produces three live drawings:

- `extruded-box-top-plate.{dxf,eps}` — outside contour and four Ø9 mm M8 clearance-hole locations. Add the required top-face countersink diameter and angle to the fabrication drawing or CAM operation.
- `extruded-box-left-right-panel.{dxf,eps}` — one left/right panel with two columns of configurable M5 hole rows.
- `extruded-box-front-rear-panel.{dxf,eps}` — one front/rear panel with two columns of configurable M5 hole rows.

The DXF files use AutoCAD R12 ASCII entities and metric metadata. Their layers are `CUT_OUTER`, `DRILL_M8_CLEARANCE`, and `DRILL_M5_CLEARANCE`.

The EPS files use direct PostScript point coordinates rather than a rounded global millimetre scale. This preserves nominal spacing when imported into applications that quantize PostScript transforms. Paths are color-coded black for the outer cut, green for M8 clearance, and blue for M5 clearance. EPS does not preserve DXF layer tables.

Both formats come from the same live geometry. They contain nominal outlines and hole centers, not toolpaths, kerf compensation, tolerances, countersink geometry, or CAM lead-ins. Verify units and all critical dimensions in the target fabrication application.

## Files

- `index.html` — application shell and controls
- `styles.css` — responsive interface styling
- `src/app.js` — Three.js model, calculations, interactions, and exporters
- `data/3030.svg` — filled extrusion cross-section used by the 3D model
- `data/box-defaults.json` — default configuration and derived reference values
- `DESIGN_REVIEW.md` — fabrication-focused design notes
- `.github/workflows/pages.yml` — static GitHub Pages deployment

## Scope

This is a design-visualization tool, not certified structural analysis. Confirm extrusion bore/tap compatibility, usable thread engagement, T-nut capacity, panel bearing, shell racking, top-plate deflection, joint fatigue, and intended loads before fabrication.
