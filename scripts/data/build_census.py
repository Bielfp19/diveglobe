"""Une los censos con los puntos de la base: Reef Life Survey (data/cache/rls-fauna.json, de fetch_rls_aodn.py) y las inmersiones
de Seasearch (data/cache/seasearch-fauna.json, de fetch_seasearch_fauna.py), los dos CC BY 4.0.
Cada censo va al punto de su fuente con su nombre (a menos de 3 km; también si se fusionó con otro y su nombre quedó de alternativo),
a cualquier punto con el mismo nombre a menos de 1,5 km y a los puntos de buceo a menos de 500 m. Si así no encuentra ninguno, al punto
de su fuente más cercano a menos de 300 m. Lee sites.json y extra.json.
Salida: data/cache/census-sites.json {id del punto: {"d": días, "n": censos, "c": celda, "s": [[binomio, censos en que salió], …],
"dep": [mín, máx], "vis": [p25, p75], "src": 1 Reef Life Survey | 2 Seasearch | 3 los dos, + 4 si es de un punto vecino}}. build_fauna.py lo mete en la celda del punto."""
import collections, json, math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_sites import GENERIC, km, words
ROOT = pathlib.Path(__file__).resolve().parents[2]
TOP = 80
INPUTS = [(1, "reef-life-survey", "data/cache/rls-fauna.json"), (2, "seasearch", "data/cache/seasearch-fauna.json")]

def core(n): return " ".join(w for w in words(n) if w not in GENERIC) or " ".join(words(n))

def main():
    sites = []
    for f in ("sites", "extra"):
        d = json.loads((ROOT / f"public/data/{f}.json").read_text(encoding="utf8"))
        for r in d["sites"]:
            x = r[10] if len(r) > 10 else {}
            sites.append({"id": r[0], "name": r[1], "lat": r[2], "lon": r[3], "tier": d["tiers"][r[4]], "srcs": {d["sources"][r[9]], *(d["sources"][i] for i in x.get("o", []))}, "names": {core(n) for n in [r[1], *x.get("a", [])]}})
    grid = collections.defaultdict(list)
    for s in sites: grid[(math.floor(s["lat"] * 20), math.floor(s["lon"] * 20))].append(s)
    near = lambda lat, lon: [s for a in (-1, 0, 1) for b in (-1, 0, 1) for s in grid.get((math.floor(lat * 20) + a, math.floor(lon * 20) + b), [])]
    out, hits = {}, collections.Counter(); cell = {s["id"]: f'{math.floor(s["lat"] * 10)}_{math.floor(s["lon"] * 10)}' for s in sites}
    for bit, src, path in INPUTS:
        if not (ROOT / path).exists(): continue
        for c in json.loads((ROOT / path).read_text(encoding="utf8")):
            sp = sorted(c["sp"].items(), key=lambda x: -x[1])[:TOP]
            if len(sp) < 5: continue
            here = {"lat": c["lat"], "lon": c["lon"]}; n = core(c["name"]); got = []
            for s in near(c["lat"], c["lon"]):
                if s["tier"] == "feature": continue
                k = km(here, s)
                named = (src in s["srcs"] and n in s["names"] and k < 3) or (k < 1.5 and n in s["names"])
                if named or (s["tier"] == "dive" and k < .5): got.append((s["id"], named))
            if not got:  # el punto se fusionó con otros y sites.json solo guarda 4 nombres alternativos: el de su fuente a menos de 300 m
                k, s = min(((km(here, s), s) for s in near(c["lat"], c["lon"]) if src in s["srcs"] and s["tier"] != "feature"), default=(9, None), key=lambda x: x[0])
                if k < .3: got.append((s["id"], True))
            for i, named in got:
                o = out.setdefault(i, {"d": 0, "n": 0, "s": {}, "c": cell[i], "dep": [], "vis": [], "src": 0, "named": False}); o["d"] += c["days"]; o["n"] += c["n"]; o["dep"] += c.get("dep", []); o["vis"] += c.get("vis", []); o["src"] |= bit; o["named"] |= named
                for x, m in sp: o["s"][x] = o["s"].get(x, 0) + m
            hits[f"{src} con punto" if got else f"{src} sin punto"] += 1
    q = lambda l, f: sorted(l)[min(len(l) - 1, int(len(l) * f))]
    for o in out.values():
        o["s"] = sorted(o["s"].items(), key=lambda x: -x[1])[:TOP]
        if not o.pop("named"): o["src"] |= 4  # solo por cercanía: los censos son de un punto a menos de 500 m, no de este mismo
        # profundidad de los censos (de la menor a la mayor) y visibilidad típica (la mitad central de los censos), en metros enteros
        dep, vis = o.pop("dep"), o.pop("vis")
        if dep: o["dep"] = [round(min(dep)), round(max(dep))]
        if len(vis) >= 3: o["vis"] = [round(q(vis, .25)), round(q(vis, .75))]
    (ROOT / "data/cache/census-sites.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(dict(hits), "puntos con censo", len(out), "de buceo", sum(1 for s in sites if s["id"] in out and s["tier"] == "dive"), collections.Counter(o["src"] for o in out.values()))

if __name__ == "__main__": main()
