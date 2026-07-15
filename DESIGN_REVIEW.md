# Extruded box design notes

## Default configuration

The default enclosure is 300 mm wide × 400 mm deep. Four 500 mm-long 3030 posts and four 500 mm-high panels sit above 10 mm feet, with a 6 mm aluminum top plate above them. The computed total height is 516 mm.

The left and right panels fit between the front and rear panels, so their default width is `400 − 2 × 3 = 394 mm`. The front and rear panels are 300 mm wide.

## Connections

Each corner post exposes two outward slots for the adjacent panels. By default, four M5 × 10 low-profile button head hex socket screws per vertical panel edge pass through non-countersunk 3 mm ACM/Dibond and enter M5 roll-in T-nuts. The UI can change this integer bolt count; the 3D hardware, BOM, and panel export hole patterns update together.

The post-end interfaces are:

- Top: one M8 × 20 countersunk screw passes through a Ø9 mm clearance hole in the 6 mm plate and has 14 mm nominal engagement in an M8 × 24 mm upper-post tap.
- Bottom: one M8 rubber-foot stud threads into the M8 × 24 mm lower-post tap.

The top plate bears directly on four square-cut post ends. A specified 24 mm tap depth is not a guarantee of 24 mm of fully usable thread, so test one actual post and screw before ordering the full set. The M8 × 20 top screw leaves nominal depth margin while retaining 14 mm of engagement. Verify that the foot studs also seat without bottoming.

## Hole schedule

At the default four bolts per vertical panel edge, rows are approximately 48, 183.3, 318.7, and 454 mm from the panel bottom. Each panel drawing therefore contains eight Ø5.5 mm M5 clearance holes.

Post and top-hole centers are inset by `panel thickness + profile size / 2`. At the defaults this is 18 mm from each adjacent exterior edge. Top exports show the four Ø9 mm through holes; countersink diameter, included angle, tolerances, and finish remain fabrication callouts.

## Packed arrangements

The default flat plate/panel stack is 18 mm thick: one 6 mm top plus four 3 mm panels. Four square 3030 posts do not nest.

1. Arrangement A places the profiles on the panel stack for a 394 × 500 × 48 mm envelope.
2. Arrangement B places the profiles beside the panel stack. The exact live envelope changes with the configured dimensions.

Feet are not shown as individual packed objects. They are included with T-nuts, screws, and small service tools in the 100 × 80 × 18 mm extra-parts box. Protective material and a travel case are excluded.

## Before fabrication

1. Confirm the exact extrusion part number, profile dimensions, linear mass, and M8 × 24 mm tap option at both ends.
2. Measure usable tap depth and test M8 top-screw and foot-stud seating on one post.
3. Specify top countersink diameter, included angle, tolerance, and finish separately from the exported Ø9 mm through holes.
4. Build and proof-test one complete corner for panel bearing and T-nut slip.
5. Square the shell and confirm the four upper post ends are coplanar before tightening the top.
6. Validate top-plate deflection, overall racking, joint fatigue, and fastener retention for the intended static and dynamic loads.
7. Verify every exported DXF or EPS dimension and unit in the fabrication application.

This remains a configurable design visualization, not certified structural analysis.
