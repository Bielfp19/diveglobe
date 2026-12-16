"""Une los censos de Reef Life Survey (data/cache/rls-fauna.json, de fetch_rls.py) con los puntos de la base.
Cada censo va al punto de Reef Life Survey con su nombre (a menos de 3 km) y a los puntos de buceo con el mismo nombre
o a menos de 300 m. Salida: data/cache/census-sites.json {id del punto: {"d": días de censo, "n": censos, "c": celda, "s": [[binomio, censos en que salió], …], "dep": [mín, máx], "vis": [p25, p75]}}.
Lee también extra.json. build_fauna.py lo mete en el archivo de fauna de la celda de cada punto."""
import collections, json, math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_sites import GENERIC, km, words
ROOT = pathlib.Path(__file__).resolve().parents[2]
TOP = 80

def core(n): return " ".join(w for w in words(n) if w not in GENERIC) or " ".join(words(n))

def main():
    sites = []
    for f in ("sites", "extra"):
        d = json.loads((ROOT / f"public/data/{f}.json").read_text(encoding="utf8"))
        sites += [{"id": r[0], "name": r[1], "lat": r[2], "lon": r[3], "tier": d["tiers"][r[4]], "src": d["sources"][r[9]]} for r in d["sites"]]
    grid = collections.defaultdict(list)
    for s in sites: grid[(math.floor(s["lat"] * 20), math.floor(s["lon"] * 20))].append(s)
    near = lambda lat, lon: [s for a in (-1, 0, 1) for b in (-1, 0, 1) for s in grid.get((math.floor(lat * 20) + a, math.floor(lon * 20) + b), [])]
    out, hits = {}, collections.Counter(); cell = {s["id"]: f'{math.floor(s["lat"] * 10)}_{math.floor(s["lon"] * 10)}' for s in sites}
    for c in json.loads((ROOT / "data/cache/rls-fauna.json").read_text(encoding="utf8")):
        sp = sorted(c["sp"].items(), key=lambda x: -x[1])[:TOP]
        if len(sp) < 5: continue
        here = {"lat": c["lat"], "lon": c["lon"]}; n = core(c["name"]); got = []
        for s in near(c["lat"], c["lon"]):
            if s["tier"] == "feature": continue
            k = km(here, s)
            if (s["src"] == "reef-life-survey" and core(s["name"]) == n and k < 3) or (k < 1.5 and core(s["name"]) == n) or (s["tier"] == "dive" and k < .5): got.append(s["id"])
        for i in got:
            o = out.setdefault(i, {"d": 0, "n": 0, "s": {}, "c": cell[i], "dep": [], "vis": []}); o["d"] += c["days"]; o["n"] += c["n"]; o["dep"] += c.get("dep", []); o["vis"] += c.get("vis", [])
            for x, m in sp: o["s"][x] = o["s"].get(x, 0) + m
        hits["con punto" if got else "sin punto"] += 1
    q = lambda l, f: sorted(l)[min(len(l) - 1, int(len(l) * f))]
    for o in out.values():
        o["s"] = sorted(o["s"].items(), key=lambda x: -x[1])[:TOP]
        # profundidad de los censos (de la menor a la mayor) y visibilidad típica (la mitad central de los censos), en metros enteros
        dep, vis = o.pop("dep"), o.pop("vis")
        if dep: o["dep"] = [round(min(dep)), round(max(dep))]
        if len(vis) >= 3: o["vis"] = [round(q(vis, .25)), round(q(vis, .75))]
    (ROOT / "data/cache/census-sites.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(dict(hits), "puntos con censo", len(out), "de buceo", sum(1 for s in sites if s["id"] in out and s["tier"] == "dive"))

if __name__ == "__main__": main()
