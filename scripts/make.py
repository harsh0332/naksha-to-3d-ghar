#!/usr/bin/env python3
"""Check a plan JSON and write the 3D house as one HTML file.

    python3 scripts/make.py plan.json ghar.html

No installs needed. Open ghar.html in any browser (phone or computer).
"""
import json, sys, os

def check(p):
    errs, warns = [], []
    W, D = p["plot"]["w"], p["plot"]["d"]
    rooms = p.get("rooms", [])
    if not rooms: errs.append("no rooms")
    for r in rooms:
        for k in ("id", "name", "x", "y", "w", "d"):
            if k not in r: errs.append(f"room {r.get('id','?')}: missing '{k}'")
        if errs: continue
        if r["x"] < 0 or r["y"] < 0 or r["x"] + r["w"] > W + 1e-6 or r["y"] + r["d"] > D + 1e-6:
            errs.append(f"room {r['id']} goes outside the plot")
    for i, a in enumerate(rooms):
        for b in rooms[i + 1:]:
            ox = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"])
            oy = min(a["y"] + a["d"], b["y"] + b["d"]) - max(a["y"], b["y"])
            if ox > 1e-6 and oy > 1e-6: errs.append(f"rooms {a['id']} and {b['id']} overlap")
    area = sum(r["w"] * r["d"] for r in rooms)
    if area < W * D * 0.85: warns.append(f"rooms cover {area:.0f} of {W*D:.0f} sq units: is a room missing?")
    edges = set()
    for r in rooms:
        if r.get("open"): continue
        edges |= {("y", r["y"], r["x"], r["x"] + r["w"]), ("y", r["y"] + r["d"], r["x"], r["x"] + r["w"]),
                  ("x", r["x"], r["y"], r["y"] + r["d"]), ("x", r["x"] + r["w"], r["y"], r["y"] + r["d"])}
    for o in p.get("openings", []):
        on = [e for e in edges if e[0] == o["axis"] and abs(e[1] - o["at"]) < 1e-6 and e[2] - 1e-6 <= o["from"] and o["to"] <= e[3] + 1e-6]
        if not on: errs.append(f"{o['type']} at {o['axis']}={o['at']} ({o['from']}-{o['to']}) is not on any wall")
        if o["to"] - o["from"] < 1.5: warns.append(f"{o['type']} at {o['axis']}={o['at']} is under 1.5 wide")
    ids = {r["id"] for r in rooms}
    def reach(r):  # rooms that have at least one door/opening on their edges
        for o in p.get("openings", []):
            if o["type"] in ("door", "opening"):
                if o["axis"] == "y" and o["at"] in (r["y"], r["y"] + r["d"]) and r["x"] - 1e-6 <= o["from"] and o["to"] <= r["x"] + r["w"] + 1e-6: return True
                if o["axis"] == "x" and o["at"] in (r["x"], r["x"] + r["w"]) and r["y"] - 1e-6 <= o["from"] and o["to"] <= r["y"] + r["d"] + 1e-6: return True
        return False
    for r in rooms:
        if not r.get("open") and not reach(r): errs.append(f"room {r['id']} has no door or opening")
    for f in p.get("furniture", []):
        if not (0 <= f["x"] <= W and 0 <= f["y"] <= D): warns.append(f"furniture {f['type']} is outside the plot")
    return errs, warns

def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(1)
    plan = json.load(open(sys.argv[1]))
    errs, warns = check(plan)
    for w in warns: print("WARN ", w)
    for e in errs: print("ERROR", e)
    if errs: sys.exit(2)
    here = os.path.dirname(os.path.abspath(__file__))
    html = open(os.path.join(here, "..", "template", "ghar.html")).read()
    a, b = html.index("/*PLAN*/"), html.index("/*END*/")
    html = html[:a] + "/*PLAN*/" + json.dumps(plan, ensure_ascii=False).replace("</", "<\\/") + html[b:]
    open(sys.argv[2], "w").write(html)
    print("OK   ", sys.argv[2], f"({len(plan['rooms'])} rooms, {len(plan.get('openings', []))} openings, {len(plan.get('furniture', []))} furniture)")

if __name__ == "__main__":
    main()
