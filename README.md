# Blind Self Portrait — flat-pack pedestal study

An interactive Three.js engineering visualization for evaluating the proposed 420 × 360 × 516 mm pedestal before parts are ordered. The model uses millimetres throughout and includes assembled, exploded, honestly bounded packed-flat views, and live DXF fabrication exports.

## Run locally

No install or build step is required. From this directory, start a static HTTP server:

```bash
python3 -m http.server 4173
```

Then open [http://localhost:4173](http://localhost:4173) in a current desktop browser. Stop the server with `Ctrl+C`.

The app loads Three.js 0.165.0 from jsDelivr, so the browser needs an internet connection on first load. Opening `index.html` directly with a `file://` URL is not supported because the app uses JavaScript modules.

Another simple static server works too:

```bash
npx serve .
```

## What is modeled

- One 420 × 360 × 6 mm 6061 aluminum top plate with a true rounded slot and four countersunk Ø9 mm M8 clearance holes, one over each 3030 post.
- Four full-height 3 mm ACM panels: front/rear are 420 × 500 mm; left/right are calculated as `360 − 2 × 3 = 354 mm` wide and are also 500 mm tall.
- A 10 mm foot height, 500 mm panel/post body, and 6 mm top, totaling exactly 516 mm.
- Four internal 30 × 30 mm T-slot posts with an exact default cut length of 500 mm and M8 × 24 mm center-bore taps at both ends.
- Thirty-two M5 × 10 low-profile button head hex socket panel screws—four per vertical panel edge—passing through non-countersunk Dibond holes into roll-in T-nuts in the post slots; there are no end brackets or side-drilled extrusion holes.
- Four M8 × 20 countersunk top screws with 14 mm nominal engagement in the upper post bores.
- Four M8 threaded rubber feet screwed directly into the lower post taps.
- An editable blue CNC bounding box, defaulting to 420 × 360 × 180 mm and aligned with the top-plate footprint. No decorative rails, carriage, or hand-platform geometry is shown.
- Continuous 10 mm cable clearance below the cabinet; the side panels have no notch or raised lower edge.
- Live dimensions, slot edge distances, engineering checks, BOM estimates, downloadable JSON, and DXF/EPS fabrication exports.
- Two honest 3030 packing studies. Square T-slot profiles do not nest.

The modeled vertical load path is **CNC → top plate → square-cut 3030 post ends → M8 feet → floor**. The ACM shell and its roll-in-T-nut fasteners provide the racking enclosure. Confirm the M8 × 24 mm tap at both ends and verify that neither the top screws nor foot studs can bottom before clamping or seating.

## DXF and EPS export

Open **Live bill of materials** and click either **Export 3 DXF fabrication files** or **Export 3 EPS fabrication files**. Each button downloads the same three live drawings in the selected format:

- `blind-self-portrait_top-plate.{dxf,eps}` — outside contour, reference-positioned 40 × 150 mm R20 mechanism opening, and four Ø9 mm M8 clearance-hole locations; the top-face countersinks remain a fabrication callout.
- `blind-self-portrait_short-side.{dxf,eps}` — one rectangular 354 × 500 mm left/right panel with eight M5 clearance holes.
- `blind-self-portrait_long-side.{dxf,eps}` — one front/rear panel with eight M5 clearance holes.

The DXFs use the conservative AutoCAD R12 ASCII format for compatibility with Illustrator, Autodesk, and common CAM software. Geometry is encoded only as `LINE`, `ARC`, and `CIRCLE` entities with CRLF records, explicit metric drawing metadata, extents, and layer tables. Layers are named `CUT_OUTER`, `CUT_SLOT`, `DRILL_M8_CLEARANCE`, and `DRILL_M5_CLEARANCE`.

The EPS files use EPSF 3.0 with physical PostScript-point bounding boxes and an exact millimetre scale. Their stroked vector paths are color-coded by operation: black outer cut, red slot, green M8 clearance, and blue M5 clearance. EPS does not preserve the named DXF layer table, so use the colors and embedded comments when separating operations.

Both formats are generated from one shared geometry list and update from the live dimensions at export time. Some browsers ask once for permission to allow multiple downloads from localhost. Before fabrication, open each file in the intended application and verify units, overall size, kerf/tool compensation, countersinks, and the selected extrusion vendor's slot-center geometry. These files contain nominal cut and clearance geometry, not toolpaths.

The default top opening is transcribed from the blue spline in `box/v2/dxf/blind-self-portrait_top-plate-modified-again.dxf`. Its long axis runs along pedestal depth. Relative to the centered plate coordinate system, its center is X = +42 mm and Z = 0 mm; its envelope is exactly 40 × 150 mm with 20 mm end radii.

## Controls

Drag to orbit, scroll to zoom, and right-drag to pan. The top toolbar switches camera presets and perspective/orthographic projection. The lower-left buttons select assembled, exploded, and packed views. The design panel edits dimensions and presentation settings.

Default packed studies:

| Study | Bounding envelope (W × H × thickness) | Result |
| --- | ---: | --- |
| A — four 3030 posts on the panel stack | 420 × 500 × 48 mm | Footprint passes exactly; the 30 mm profiles still fail the 25 mm thickness aspiration |
| B — four 3030 posts beside the panel stack | 450 × 500 × 120 mm | Footprint and thickness both fail |

These envelopes include an 18 mm hardware pouch for T-nuts and screws but exclude protective wrapping and a travel case.

## Files

- `index.html` — application shell and control panel
- `styles.css` — responsive interface styling
- `src/app.js` — Three.js geometry, interactions, calculations, JSON, and DXF generation
- `data/pedestal-defaults.json` — default dimensions, derived values, BOM, and packing comparisons
- `DESIGN_REVIEW.md` — fabrication-focused review and recommendations
- `screenshots/` — reference renders

## Reference renders

### Assembled isometric

![Assembled pedestal](screenshots/assembled-isometric.png)

### Exploded

![Exploded pedestal](screenshots/exploded-view.png)

### Packed arrangement A

![Packed pedestal](screenshots/packed-view.png)

## Scope

This is a design-visualization model, not certified structural analysis. Center-bore tap compatibility, thread engagement, roll-in-T-nut slip, plate deflection, ACM bearing strength, joint fatigue, and the CNC's moving load require validation before fabrication.
