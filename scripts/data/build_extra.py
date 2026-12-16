"""Puntos con licencia propia, en archivo aparte de la base ODbL: Wikivoyage (CC BY-SA) y datos oficiales. -> public/data/extra.json"""
import collections, hashlib, json, math, re
from build_sites import OUT, RAW, ROOT, TYPES, Countries, clean_name, is_business, parse_depth, same_site
SRC = ["wikivoyage", "bermuda", "isla-coco", "bc", "boe"]
GENERIC_NAME = re.compile(r"^(dive ?sites?|the (reef|wall|wreck)|north|south|east|west|site \d+|beach|jetty|slipway)$", re.I)
def rows():
    p = RAW / "wikivoyage-sites.json"
    for r in json.load(open(p, encoding="utf8")) if p.exists() else []: yield dict(name=r["name"], lat=r["lat"], lon=r["lon"], src=0, web="https://{}.wikivoyage.org/wiki/{}".format(*r["page"].replace(" ", "_").split(":", 1)), type="wreck" if re.search(r"^(SS|MV|MFV|SAS|HMS|HMAS|RMS)\b|wreck|wrack", r["name"], re.I) else None)
    read = lambda f: json.load(open(RAW / "official" / f, encoding="utf8"))["features"]
    for f in read("bermuda.geojson"): q = f["properties"]; yield dict(name=q["NAME"], lat=f["geometry"]["coordinates"][1], lon=f["geometry"]["coordinates"][0], src=1, type="wreck", depth=parse_depth(q["DEPTH"]))
    for f in read("isla-del-coco.geojson"): yield dict(name=f["properties"]["Nombre"], lat=f["geometry"]["coordinates"][1], lon=f["geometry"]["coordinates"][0], src=2, cc="CR")
    count = collections.Counter(f["properties"]["LOCATION"] for f in read("british-columbia.geojson"))
    for f in read("british-columbia.geojson"):
        n = f["properties"]["LOCATION"].strip()
        if len(n) > 3 and count[f["properties"]["LOCATION"]] == 1 and not re.search(r" - |\(IR\)|/", n): yield dict(name=n, lat=f["geometry"]["coordinates"][1], lon=f["geometry"]["coordinates"][0], src=3, cc="CA")
    # puntos de buceo fijados en las órdenes de las reservas marinas: texto legal, sin derechos (art. 13 de la Ley de Propiedad Intelectual)
    for f in read("boe-reservas.geojson"): yield dict(name=f["properties"]["name"], lat=f["geometry"]["coordinates"][1], lon=f["geometry"]["coordinates"][0], src=4, cc="ES", web="https://www.boe.es/buscar/act.php?id=BOE-A-2005-1498")
def main():
    C, grid, out = Countries(), collections.defaultdict(list), []; cell = lambda s: (math.floor(s["lat"] * 20), math.floor(s["lon"] * 20))
    base = json.load(open(OUT / "sites.json", encoding="utf8"))
    for r in base["sites"]:  # un punto de censo no tapa un punto de buceo oficial: son capas distintas
        if base["tiers"][r[4]] != "survey": s = {"name": r[1], "lat": r[2], "lon": r[3], "alt": (r[10].get("a", []) if len(r) > 10 else [])}; grid[cell(s)].append(s)
    dup = 0
    for s in rows():
        s["name"] = clean_name(s["name"]); s["alt"] = []
        if not s["name"] or GENERIC_NAME.match(s["name"]) or is_business({"name": s["name"]}): continue
        g = cell(s)
        if any(same_site({**o, "name": n}, s, 1.5) for a in (-1, 0, 1) for b in (-1, 0, 1) for o in grid[(g[0] + a, g[1] + b)] for n in [o["name"], *o["alt"]]): dup += 1; continue
        grid[g].append(s); out.append(s)
    res = []
    for s in out:
        x = {"w": s["web"]} if s.get("web") else None
        res.append(["x" + hashlib.sha1(f"{s['name']}|{s['lat']:.4f}|{s['lon']:.4f}".encode()).hexdigest()[:9], s["name"], round(s["lat"], 5), round(s["lon"], 5), 0, TYPES.index(s["type"]) if s.get("type") else -1, s.get("cc") or C.at(s["lat"], s["lon"]), s.get("depth") or 0, 0, s["src"]] + ([x] if x else []))
    (OUT / "extra.json").write_text(json.dumps({"licence": "wikivoyage: CC BY-SA 4.0 · bermuda: Government of Bermuda · isla-coco: ACMC, uso no comercial · bc: Open Government Licence – British Columbia · boe: órdenes ministeriales, sin derechos de autor", "sources": SRC, "tiers": ["dive"], "types": TYPES, "sites": res}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(len(res), "nuevos;", dup, "ya estaban;", collections.Counter(SRC[r[9]] for r in res), collections.Counter(r[6] for r in res).most_common(15))
if __name__ == "__main__": main()
