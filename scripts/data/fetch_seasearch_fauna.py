"""Lo que anotaron los buceadores voluntarios de Seasearch (Reino Unido, Irlanda, Canal de la Mancha, Isla de Man; CC BY 4.0, vía GBIF)
en cada uno de sus puntos de data/raw/seasearch-sites.json: especies, en cuántas inmersiones (formularios) salió cada una y qué días.
Una consulta de recuentos por punto; reanudable. --part 1/3: otro proceso que solo llena la caché.
Salida: data/cache/seasearch-fauna.json [{name, lat, lon, n: inmersiones, days, sp: {binomio: inmersiones en que salió}}]"""
import hashlib, json, math, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; CACHE = ROOT / "data/cache/gbif-ss"; CACHE.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (compatible; DiveGlobe)"}

def get(keep=False, **p):
    q = urllib.parse.urlencode(p, doseq=True); f = CACHE / (hashlib.sha1(q.encode()).hexdigest() + ".json")
    if f.exists(): return json.loads(f.read_text(encoding="utf8"))
    for t in range(10):
        time.sleep(.6)
        try: d = json.load(urllib.request.urlopen(urllib.request.Request("https://api.gbif.org/v1/occurrence/search?" + q, headers=UA), timeout=90)); break
        except urllib.error.HTTPError as e: wait = int(e.headers.get("Retry-After") or 10) + 5 * t
        except Exception as e: print("reintento", e, flush=True); wait = 10 * (t + 1)
        time.sleep(wait)
    else: raise SystemExit("GBIF no responde; volver a lanzar, sigue donde estaba")
    pts = [[r.get("decimalLatitude"), r.get("decimalLongitude")] for r in d.pop("results", [])]
    if keep: d["pts"] = [x for x in pts if None not in x]
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf8"); return d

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

SETS = ["52422715-c1db-40a0-ba16-b84a295d248a", "82d23348-0fee-4e2d-9152-48136ef54b2d", "990e845f-836b-4467-bc5f-46c8495259ec",
        "928304f1-d313-47cd-b17b-0232bc27b727", "a899709f-9a73-4cac-84d8-a7dcc7b70280", "c45c8530-fd7d-4f30-a9e4-c6d243a4b404"]
def more(least=60):
    """Los puntos de Seasearch con al menos `least` registros que aún no están en data/raw/seasearch-sites.json: posición (la mediana
    de 20 registros) y fauna en una sola consulta. Salida aparte, data/cache/seasearch-more.json, para unirla después a seasearch-sites.json."""
    part = [int(x) for x in sys.argv[sys.argv.index("--part") + 1].split("/")] if "--part" in sys.argv else None
    have = {(s["set"], s["name"]) for s in json.loads((ROOT / "data/raw/seasearch-sites.json").read_text(encoding="utf8"))}; todo = []
    for k in SETS:
        off = 0
        while True:
            f = (get(datasetKey=k, limit=0, facet="locality", facetLimit=1000, facetOffset=off).get("facets") or [{"counts": []}])[0]["counts"]
            todo += [(k, x["name"], x["count"]) for x in f if x["count"] >= least and (k, x["name"]) not in have]
            if len(f) < 1000 or f[-1]["count"] < least: break
            off += 1000
    print("por bajar", len(todo), flush=True); out = []
    for i, (k, name, recs) in enumerate(todo):
        if part and i % part[1] != part[0]: continue
        d = get(keep=True, datasetKey=k, locality=name, limit=20, hasCoordinate="true", facet=["scientificName", "eventId", "eventDate"], facetLimit=2000)
        if not d.get("pts"): continue
        f = {re.sub("_", "", x["field"]).lower(): [(c["name"], c["count"]) for c in x["counts"]] for x in d.get("facets", [])}
        pts = sorted(d["pts"]); lat, lon = pts[len(pts) // 2]; sp = {}
        for x, c in f.get("scientificname", []):
            w = x.split()
            if len(w) > 1 and w[1].isalpha() and w[1].islower(): sp[f"{w[0]} {w[1]}"] = sp.get(f"{w[0]} {w[1]}", 0) + c
        n = len(f.get("eventid", [])); days = {x[:10] for x, _ in f.get("eventdate", []) + f.get("eventdateinterval", [])}
        out.append({"name": name, "lat": lat, "lon": lon, "records": recs, "set": k, "n": n or len(days), "days": len(days), "sp": {a: min(b, n) if n else b for a, b in sp.items()}})
        if i % 100 == 0: print("más", i, len(todo), flush=True)
    if part: return print("parte hecha", part, flush=True)
    (ROOT / "data/cache/seasearch-more.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf8"); print("más hecho", len(out), flush=True)

def km(a, b):
    return math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * math.cos(math.radians(a[0])))

def join():
    """Une data/cache/seasearch-more.json a seasearch-sites.json y seasearch-fauna.json. Se queda solo con los puntos de verdad: al menos
    la mitad de sus registros a menos de 1,5 km de la posición elegida. Si están dispersos, la «localidad» es una zona (un loch, una bahía)."""
    more_, sites, fauna = (json.loads((ROOT / p).read_text(encoding="utf8")) for p in
                           ("data/cache/seasearch-more.json", "data/raw/seasearch-sites.json", "data/cache/seasearch-fauna.json"))
    have = {(s["set"], s["name"]) for s in sites}; kept = wide = 0
    for m in more_:
        if (m["set"], m["name"]) in have: continue
        d = get(keep=True, datasetKey=m["set"], locality=m["name"], limit=20, hasCoordinate="true", facet=["scientificName", "eventId", "eventDate"], facetLimit=2000)
        near = sum(km(p, (m["lat"], m["lon"])) < 1.5 for p in d.get("pts", []))
        if near * 2 < len(d.get("pts", [])) or len(m["sp"]) < 5: wide += 1; continue
        sites.append({"name": m["name"], "lat": m["lat"], "lon": m["lon"], "records": m["records"], "unc": None, "set": m["set"]})
        fauna.append({k: m[k] for k in ("name", "lat", "lon", "n", "days", "sp")}); have.add((m["set"], m["name"])); kept += 1
    (ROOT / "data/raw/seasearch-sites.json").write_text(json.dumps(sites, ensure_ascii=False, indent=0), encoding="utf8")
    (ROOT / "data/cache/seasearch-fauna.json").write_text(json.dumps(fauna, ensure_ascii=False), encoding="utf8")
    print("unidos", kept, "descartados (zona o pocas especies)", wide, "total", len(sites), flush=True)

if __name__ == "__main__": join() if "--join" in sys.argv else more() if "--more" in sys.argv else main()
