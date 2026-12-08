# naksha-to-3d-ghar

A Claude skill. Give Claude a photo of a house floor plan (a naksha) and get back a 3D house in one HTML file. Open the file in a browser: see the 2D plan with room sizes, look at the house from above, walk through it, play a tour, watch it build itself and drag the furniture around.

![A printed floor plan, the 2D view Claude made from it, and the 3D house](docs/naksha-to-3d.jpg)

No Blender and nothing to install. The 3D viewer is already inside `template/ghar.html`; Claude only writes your plan into it.

![Five rooms of the example house, as the viewer draws them](docs/rooms.jpg)

## Use it

**Claude Code:** copy this folder to `~/.claude/skills/naksha-to-3d-ghar`, share your plan and type:

```
/naksha-to-3d-ghar  Make a 3D house from this naksha. The plot is 30 x 40 ft.
```

**Claude app (claude.ai or desktop):** zip this folder, upload it under Settings → Capabilities → Skills, then share the plan in a chat with the same line. (We have not tested this route yet; see below.)

Claude reads the plan into numbers (`plan.json`), runs `python3 scripts/make.py plan.json ghar.html` and gives you `ghar.html`.

To try the viewer before installing anything, download [`examples/2bhk-30x40.html`](examples/2bhk-30x40.html) and open it in a browser.

## Getting a good result

- Photograph the plan flat, in good light, with every dimension readable. Sizes written on the plan beat anything measured from the picture.
- If the plan shows no sizes, tell Claude the plot size or the length of one wall.
- Open the 2D plan view next to your naksha and tell Claude what differs: "the kitchen door is on the other wall".
- Ask for changes in plain words: "make bedroom 2 a study", "move the sofa to the window wall", "add a 6 ft wardrobe".

## What it is for

Seeing and planning a home before it is built or furnished. It is not a construction drawing: structure, approvals and exact sizes still need an architect or an engineer.

## What has been tested

- **The example plan** (`examples/2bhk-30x40.json`, a 30 x 40 ft 2BHK): builds with no errors; every view works in Chrome on a Mac.
- **Reading a plan picture (8 Dec 2026):** the picture is an AI-made photo of the printed, dimensioned plan of that house (a phone photo of real paper has not been tested yet). Run 1, in our own project: all 12 rooms at the right place and size; of the 23 doors, windows and openings, 22 matched exactly and one was off by 0.1 ft. Only the walls, openings, columns and railings were read from the picture; the furniture, tour and camera spots came from the example plan. The first picture above is that run.
- **A fresh test:** a new Claude with only this repository cloned from GitHub (`examples/` and `docs/` deleted), the same picture and one line. 12 of 12 rooms right, 22 of 23 openings exact, one 0.1 ft off, one bathroom vent called a window. It chose all 32 pieces of furniture itself, `make.py` passed the first time, about five minutes in all.
- **Not tested yet:** a phone photo of real paper, hand-drawn sketches, plans with no sizes written on them, builder brochure pages, plans in metres, phones and tablets, and the Claude app upload route (the skill was run in Claude Code). The viewer draws one floor.

## Files

- `SKILL.md`: the method and the plan format Claude follows
- `template/ghar.html`: the viewer (three.js bundled inside)
- `scripts/make.py`: checks a plan and writes the HTML
- `examples/2bhk-30x40.json`, `examples/2bhk-30x40.html`: a full 2BHK plan and the house made from it
- `src/viewer.js`, `scripts/bundle.sh`, `scripts/shot.sh`: the viewer's source, its build step and a screenshot helper (only for people changing the viewer)

## Licence

MIT, © 2026 Harsh Chouksey. The viewer bundles three.js (MIT, © three.js authors); see `THIRD_PARTY.md`.
