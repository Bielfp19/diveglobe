"""Silueta de tierra para el globo lejano, desde Natural Earth (dominio público)."""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]; out = []
def area(r): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:]))) / 2
for f in json.load(open(ROOT / "data/raw/ne_50m_countries.geojson", encoding="utf8"))["features"]:
    g = f["geometry"]
    for poly in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
        rings = []
        for i, r in enumerate(poly):
            q = []
            for x, y in r:
                p = [round(x, 2), round(y, 2)]
                if not q or abs(p[0] - q[-1][0]) + abs(p[1] - q[-1][1]) > .06: q.append(p)
            if len(q) > 3 and area(q) > .003:
                if q[0] != q[-1]: q.append(q[0])
                rings.append(q)
            elif i == 0: break
        if rings: out.append(rings)
s = json.dumps({"type": "Feature", "properties": {}, "geometry": {"type": "MultiPolygon", "coordinates": out}}, separators=(",", ":"))
(ROOT / "public/data/land.json").write_text(s); print(len(out), len(s) // 1024, "KB")
