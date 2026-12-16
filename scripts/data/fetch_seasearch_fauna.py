"""Lo que anotaron los buceadores voluntarios de Seasearch (Reino Unido, Irlanda, Canal de la Mancha, Isla de Man; CC BY 4.0, vía GBIF)
en cada uno de sus puntos de data/raw/seasearch-sites.json: especies, en cuántas inmersiones (formularios) salió cada una y qué días.
Una consulta de recuentos por punto; reanudable. --part 1/3: otro proceso que solo llena la caché.
Salida: data/cache/seasearch-fauna.json [{name, lat, lon, n: inmersiones, days, sp: {binomio: inmersiones en que salió}}]"""
import hashlib, json, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; CACHE = ROOT / "data/cache/gbif-ss"; CACHE.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (compatible; DiveGlobe)"}

def get(**p):
    q = urllib.parse.urlencode(p, doseq=True); f = CACHE / (hashlib.sha1(q.encode()).hexdigest() + ".json")
    if f.exists(): return json.loads(f.read_text(encoding="utf8"))
    for t in range(10):
        time.sleep(.6)
        try: d = json.load(urllib.request.urlopen(urllib.request.Request("https://api.gbif.org/v1/occurrence/search?" + q, headers=UA), timeout=90)); break
        except urllib.error.HTTPError as e: wait = int(e.headers.get("Retry-After") or 10) + 5 * t
        except Exception as e: print("reintento", e, flush=True); wait = 10 * (t + 1)
        time.sleep(wait)
    else: raise SystemExit("GBIF no responde; volver a lanzar, sigue donde estaba")
    d.pop("results", None); f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf8"); return d

def main():
    part = [int(x) for x in sys.argv[sys.argv.index("--part") + 1].split("/")] if "--part" in sys.argv else None
    sites, out = json.loads((ROOT / "data/raw/seasearch-sites.json").read_text(encoding="utf8")), []
    for i, s in enumerate(sites):
        if part and i % part[1] != part[0]: continue
        d = get(datasetKey=s["set"], locality=s["name"], limit=0, facet=["scientificName", "eventId", "eventDate"], facetLimit=2000)
        f = {re.sub("_", "", x["field"]).lower(): [(c["name"], c["count"]) for c in x["counts"]] for x in d.get("facets", [])}
        sp = {}
        for x, c in f.get("scientificname", []):
            w = x.split()
            if len(w) > 1 and w[1].isalpha() and w[1].islower(): sp[f"{w[0]} {w[1]}"] = sp.get(f"{w[0]} {w[1]}", 0) + c
        n = len(f.get("eventid", [])); days = {x[:10] for x, _ in f.get("eventdate", []) + f.get("eventdateinterval", [])}
        if n: sp = {k: min(v, n) for k, v in sp.items()}  # un registro por especie e inmersión; por si acaso, nunca más que inmersiones
        out.append({"name": s["name"], "lat": s["lat"], "lon": s["lon"], "n": n or len(days), "days": len(days), "sp": sp})
        if i % 100 == 0: print("seasearch", i, len(sites), flush=True)
    if part: return print("parte hecha", part, flush=True)
    (ROOT / "data/cache/seasearch-fauna.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf8"); print("seasearch hecho", len(out), flush=True)

if __name__ == "__main__": main()
