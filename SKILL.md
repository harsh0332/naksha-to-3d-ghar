---
name: naksha-to-3d-ghar
description: Turn a house floor plan (naksha) into a 3D house in one HTML file - a photo of a hand-drawn sketch, a builder's brochure plan, a PDF page or just a description like "30 x 40 plot, 2BHK". The house opens in any browser on a phone or computer with a 2D plan view with room sizes, a 3D dollhouse view, a walk mode, an automatic tour, a build animation and furniture you can drag. Use when someone shares a naksha, floor plan, house plan or plot size and wants to see the home in 3D, walk through it, or get room pictures for interior design.
---

# Naksha to 3D ghar

One input (a plan photo or a description) → one `plan.json` in feet → one `ghar.html`. No installs: the viewer is already bundled in `template/ghar.html`; `scripts/make.py` only checks the plan and writes it into the file.

```
python3 scripts/make.py plan.json ghar.html
```

## How to work

1. **Numbers first.** Read the plan into numbers before writing anything:
   - The plot size (width x depth). If the plan has dimension labels, they beat the pixels. If it has no dimensions, ask for the plot size or one known wall; if the person cannot say, assume a common size and say so.
   - Put the origin at the **back-left** corner. `x` runs to the right, `y` runs to the **front** (the road / main door side). So the main door is usually on the largest `y`.
   - Every room is a rectangle `{x, y, w, d}`. An L-shaped room becomes two rectangles joined by a wide `opening`. Rooms must touch edge to edge and must not overlap. Round to 0.5 ft.
2. **Openings.** Every door, open passage, window and bathroom vent sits on a wall line: `axis: "y"` means a wall at a fixed `y` (it runs left to right), `axis: "x"` a wall at a fixed `x`. `from` and `to` are along the wall. Every room needs at least one door or opening.
3. **Furniture.** Place what the plan shows. If it shows none, furnish each room sensibly for its name and keep 2.5 ft clear in front of every door. `rot` is in degrees: `0` faces the front (`+y`), `90` faces right (`+x`), `180` faces the back, `-90` faces left. Sofas, beds, TV units, wardrobes and counters go with their backs to a wall.
4. **Tour and stills.** `tour` is a list of `[x, y]` points from outside the main door through the doors of the main rooms. `stills` are named camera positions inside rooms (`p` = where the camera stands, `l` = what it looks at).
5. **Run `make.py`.** Fix every ERROR it prints (overlaps, a door that is not on a wall, a room with no door) and read the WARN lines. Then open the HTML, look at the 2D plan view next to the input, and fix what differs.
6. **Tell the person plainly:** this is a model for seeing and planning the home. It is not a construction drawing; structure, approvals and exact sizes still need an architect or engineer.

## plan.json

```json
{
  "name": "2BHK · 30 x 40 ft",
  "units": "ft",
  "plot": {"w": 30, "d": 40},
  "wallHeight": 10,
  "rooms": [{"id": "hall", "name": "Hall", "x": 0, "y": 20, "w": 16, "d": 16, "floor": "marble"}],
  "openings": [{"type": "door", "main": true, "axis": "y", "at": 36, "from": 2.5, "to": 6, "swing": -1}],
  "railings": [{"axis": "y", "at": 39.7, "from": 7.5, "to": 16}],
  "columns": [[0.5, 39.5]],
  "furniture": [{"type": "sofa", "x": 1.9, "y": 28.6, "rot": 90, "w": 7}],
  "tour": [[4.2, 47], [4.3, 35.5], [8.5, 26.5]],
  "stills": [{"name": "hall", "p": [14.2, 21.6], "l": [4.5, 33], "h": 5.2, "fov": 82}]
}
```

- `units`: `"ft"` (default) or `"m"`.
- Room `floor`: `marble`, `tile`, `wood`, `kitchen`, `bath`, `stone`, `pooja`. `"open": true` makes a room with no walls of its own (verandah, balcony, sit-out); give it `railings`.
- Opening `type`: `door` (hinged at the `from` end; `swing: 1` opens towards the larger coordinate, i.e. towards `+y` on an `axis: "y"` wall, but towards `-x` on an `axis: "x"` wall; `-1` the other way; `main: true` for the main door), `opening` (no shutter; `head` sets its height, default 7), `window` (`sill` default 3), `vent` (high bathroom window).
- `railings`: low 3 ft walls along the open edges of a verandah or balcony, written like openings (`axis`, `at`, `from`, `to`). `columns`: `[x, y]` centres of 0.9 ft square full-height pillars.
- Furniture `x`, `y` is the **centre** of the piece. Footprints in feet (width x depth at `rot: 0`): sofa `w` x 3, armchair 2.6 x 2.6, centerTable 3.6 x 2, tvUnit `w` x 1.4, diningTable 6 x 3.3 plus chairs on all sides (about 9 x 6), bed `w` x 6.8, sideTable 1.6 x 1.5, wardrobe `w` x 2, pantry `w` x 1.8, dresser 3.4 x 1.5, study 4.6 x 2.1 plus a chair, counter `w` x 2, fridge 2.5 x 2.4, washer 2 x 2, shelf 3 x 1, mandir 2.8 x 2, wc 1.6 x 2.5, basin 2 x 1.4, shower 2.8 x 2.6, jhoola 5 x 1.7. `make.py` does not check furniture against walls or doors, so look at the 2D plan view.
- Furniture `type`: `sofa` (`w`), `armchair`, `centerTable`, `rug` (`w`, `d`), `tvUnit` (`w`), `console`, `diningTable`, `bed` (`w`; `kids: true` for a blue single or queen), `sideTable`, `wardrobe` (`w`), `pantry` (`w`), `dresser`, `study`, `counter` (`w`; `hob: true` or `sink: true`), `fridge`, `washer`, `shelf`, `mandir`, `wc`, `basin`, `shower`, `plant`, `jhoola`.
- A full example: `examples/2bhk-30x40.json` (optional: the method above is enough without it).

## What the HTML does

Buttons: **2D plan** (top view with room names and sizes; drag furniture to move it), **3D** (dollhouse; drag to rotate), **Walk** (drag to look, W A S D or the arrow button to walk; walls stop you), **Tour** (the camera follows `tour`), **Build** (the house rises from the plan).

Links for pictures and video frames (add after `ghar.html`):
`?view=top&ui=0` · `?view=doll&ui=0` · `?still=hall&ui=0` · `?view=tour&t=0.4&ui=0` (t from 0 to 1) · `?view=reveal&c=0.5&b=0.6&ui=0` (c = camera from plan to 3D, b = build from 0 to 1) · `&clay=1` for an all-white model · `&labels=0` to hide room names.

To save one as a picture with Google Chrome installed: `sh scripts/shot.sh ghar.html "view=doll&ui=0" out.png 1080 1920` (the last two numbers are width and height). At a tall 9:16 size the dollhouse can be cut at the sides; use a square or 3:4 size for it.

## After the 3D house (optional)

A room still (`?still=<name>&ui=0`, saved as a picture) can be given to an image model with a line like: "Turn this 3D room into a photoreal interior. Keep every wall, door, window and piece of furniture exactly where it is." The stills, in tour order, can then be joined by a video model into a walkthrough. Those steps use other tools and are not part of this skill.
