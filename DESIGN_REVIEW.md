# Pedestal design review

## Summary

Revision 1.5 retains the bracket-free connection: the 6 mm top plate bears directly on four square-cut 3030 post ends, and one M8 × 20 countersunk screw per corner engages 14 mm in a 24 mm-deep upper center tap. Each M8 foot stud threads directly into the M8 × 24 mm lower center tap. The non-countersunk ACM panels use M5 × 10 low-profile button head hex socket screws with roll-in T-nuts. Fabrication geometry is exportable as synchronized DXF and EPS files.

All four ACM panels and all four posts are exactly 500 mm tall. With 10 mm feet and the 6 mm top plate, the assembled exterior is 420 × 360 × 516 mm. The CNC is represented only by a blue 420 × 360 × 180 mm bounding box.

## Dimensional and bearing stack

- Rubber feet: Y = 0–10 mm.
- Full-height panels and 3030 posts: Y = 10–510 mm, 500 mm cut length.
- Load-bearing top plate: Y = 510–516 mm.

The height equation is `10 foot + 500 panels/posts + 6 top = 516 mm`. There is no bracket thickness in the vertical stack.

## Direct threaded-post connection

Each post presents two outward slots for the adjacent ACM panels. Four M5 × 10 low-profile button head hex socket screws per panel edge pass through non-countersunk Dibond holes and enter roll-in T-nuts. The post-end interfaces are:

- Top: one M8 × 20 countersunk screw passes through the Ø9 mm plate hole and engages 14 mm of the M8 × 24 mm upper-post tap.
- Bottom: one M8 rubber-foot stud threads directly into the M8 × 24 mm lower-post tap; verify its stud length cannot bottom before the foot seats.

The proposed load path is:

**CNC → top plate → four square-cut 3030 post ends → four threaded feet → floor**

This removes eight custom brackets, 16 bracket screws, and 16 bracket T-nuts. It also removes bracket slip as a load-path concern. Confirm that the ordered MISUMI extrusion includes the specified M8 × 24 mm upper tap; “3030” alone does not guarantee bore diameter, wall section, alloy, or thread capacity.

## Detected and potential interferences

The four post centers are 18 mm from the adjacent exterior plate edges. The four top holes align directly with those centers. The blue spline in the supplied v2 "modified-again" top-plate DXF defines a 40 × 150 mm R20 opening centered at X = +42 mm and Z = 0 mm relative to the plate center; it clears all four post holes.

No panel fastener enters the center bore. Remaining concerns are:

- Confirm the upper end treatment is M8 × 24 mm and that the modeled Ø6.8 mm tap-drill bore matches the selected profile.
- Verify that the M8 × 20 top screw clamps without bottoming; its nominal insertion is 14 mm, leaving 10 mm against the specified tap depth.
- Verify that each M8 foot stud seats the rubber foot without bottoming in the 24 mm lower tap.
- Deburr and square all four post ends so the top plate bears evenly and does not rock.
- Use thread-locking or another retention strategy appropriate for repeatedly removable feet.
- Check local plate bearing and overall plate deflection under the actual CNC contact points and moving load.
- Moving or enlarging the editable top opening can cross a plate edge or M8 attachment hole; the app flags this live.
- The 420 × 360 mm CNC envelope matches the plate footprint, but the actual machine feet and enclosure clearances still need confirmation.

## Panel fastener schedule

Four M5 × 10 low-profile button head hex socket fasteners per vertical panel edge give rows at approximately 48, 183.3, 318.7, and 454 mm from the panel bottom, or about 135.3 mm spacing. The button heads bear on the flat Dibond surface; the panel holes are not countersunk. This is a reasonable visualization proposal but remains preliminary until ACM bearing and assembled-shell racking are proof-tested.

## DXF and EPS drawings

The app exports AutoCAD R12 ASCII DXFs and EPSF 3.0 files for the top, one short side, and one long side. Both formats are rendered from the same live fabrication-geometry list. Each panel drawing has eight non-countersunk Ø5.5 mm holes: four along each vertical edge. The top has four Ø9 mm M8 clearance holes that receive top-face countersinks during fabrication.

DXF preserves named operation layers. EPS preserves physical size using PostScript-point bounding boxes and exact millimetre scaling; paths are color-coded black for the outer cut, red for the slot, green for M8 clearance, and blue for M5 clearance. EPS does not preserve the DXF layer table.

The default top opening is transcribed from the blue spline in `box/v2/dxf/blind-self-portrait_top-plate-modified-again.dxf`. Normalized from the plate lower-left corner, its bounds are X = 232–272 mm and Y = 105–255 mm. The app emits the same 40 × 150 mm envelope as exact lines and R20 arcs.

The drawings do not include the top-hole countersink geometry, tap callouts, kerf compensation, tolerances, or CAM lead-ins. Before release, confirm:

1. M8 and M5 clearance diameters.
2. M8 top countersink diameter and included angle.
3. M8 × 24 mm center-bore tap specification at both ends on the extrusion purchase order.
4. M8 foot-stud length and available lower-tap engagement.
5. Whether duplicate panels should be nested into one production drawing.

## Realistic packed dimensions

The flat top/panel stack is 18 mm: 6 mm top plus four 3 mm ACM panels. The four square 3030 posts do not nest.

1. **Arrangement A — posts on the panel stack:** the profiles add one 30 mm layer, producing **420 × 500 × 48 mm**. The 100 × 80 × 18 mm hardware pouch and feet fit beside the profiles within that thickness.
2. **Arrangement B — posts beside the stack:** keeping footprint growth to one profile width requires the four profiles to stack vertically, producing **450 × 500 × 120 mm**.

Neither arrangement meets the 25 mm thickness aspiration. Arrangement A meets the 430 × 500 mm face target exactly. Protective material and a travel case are excluded.

## Assembly sequence

1. Verify that all four 500 mm posts have M8 × 24 mm end taps at both ends.
2. Load the 32 panel roll-in T-nuts into the outward-facing slots.
3. Attach two posts to the front panel, add both short panels, and then add the rear panel.
4. Square the shell and tighten the 32 M5 × 10 low-profile button head panel screws progressively.
5. Thread the M8 feet directly into the lower post taps and level the shell.
6. Check that all four upper post ends share a common Y = 510 mm bearing plane.
7. Lower the top plate directly onto the posts and install the four M8 × 20 countersunk screws.
8. Install the CNC only after confirming its contact locations, slot position, and top-plate deflection.

## Recommendations before fabrication

1. Confirm the exact 3030 part number and its M8 × 24 mm tap option at both ends.
2. Test one post first, measuring usable thread depth and confirming that an M8 × 20 screw clamps without bottoming.
3. Build one complete corner coupon with both ACM panels, one tapped post, a top screw, and a foot.
4. Perform vertical-load and racking proof tests with a suitable safety factor and representative CNC motion.
5. Verify every exported DXF dimension before fabrication and include tap/countersink notes separately.

This remains a design visualization, not certified structural analysis.
