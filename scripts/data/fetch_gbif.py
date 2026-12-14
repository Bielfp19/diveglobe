"""Diveboard (CC BY-NC 4.0) y Seasearch (CC BY 4.0) mediante la API de GBIF. En serie, reanudable y respetando Retry-After."""
import hashlib, json, pathlib, re, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; CACHE = ROOT / "data/cache/gbif"; CACHE.mkdir(parents=True, exist_ok=True)
DIVEBOARD = "66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2"
SEASEARCH = ["52422715-c1db-40a0-ba16-b84a295d248a", "82d23348-0fee-4e2d-9152-48136ef54b2d", "990e845f-836b-4467-bc5f-46c8495259ec",
             "928304f1-d313-47cd-b17b-0232bc27b727", "a899709f-9a73-4cac-84d8-a7dcc7b70280", "c45c8530-fd7d-4f30-a9e4-c6d243a4b404"]
MIN_RECORDS, TOP = 60, 300
KEEP = ("locality", "decimalLatitude", "decimalLongitude", "coordinateUncertaintyInMeters", "eventDate", "countryCode", "species")

def get(**p):
    q = urllib.parse.urlencode(p, doseq=True); f = CACHE / (hashlib.sha1(q.encode()).hexdigest() + ".json")
    if f.exists(): return json.loads(f.read_text(encoding="utf8"))
    for t in range(12):
        time.sleep(.8)
        try: d = json.load(urllib.request.urlopen("https://api.gbif.org/v1/occurrence/search?" + q, timeout=90)); break
        except urllib.error.HTTPError as e: wait = int(e.headers.get("Retry-After") or 10) + 2 * t
        except Exception as e: print("reintento", e, flush=True); wait = 10 * (t + 1)
        time.sleep(wait)
    else: raise SystemExit("GBIF no responde; volver a lanzar más tarde, continúa donde estaba")
    d["results"] = [{k: r.get(k) for k in KEEP} for r in d["results"]]
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf8"); return d

def facets(**p):
    d = get(limit=0, **p); return {re.sub("_", "", f["field"]).lower(): [(c["name"], c["count"]) for c in f["counts"]] for f in d["facets"]}

def diveboard():
    """Una consulta de recuentos por latitud: pesa medio KB en vez de descargar 39.000 registros enteros."""
    lats, out = [], []
    while True:  # la API da como mucho 1.000 valores por página
        page = facets(datasetKey=DIVEBOARD, facet="decimalLatitude", facetLimit=1000, facetOffset=len(lats))["decimallatitude"]; lats += page
        if len(page) < 1000: break
    print("latitudes", len(lats), flush=True)
    want = ["decimalLongitude", "locality", "scientificName", "eventDate", "countryCode"]
    for i, (lat, _) in enumerate(lats):
        f = facets(datasetKey=DIVEBOARD, facet=want, facetLimit=60, decimalLatitude=lat)
        for lon, n in f.get("decimallongitude", []):
            g = f if len(f["decimallongitude"]) == 1 else facets(datasetKey=DIVEBOARD, facet=want[1:], facetLimit=60, decimalLatitude=lat, decimalLongitude=lon)
            names = g.get("locality", []); sp = {}
            for x, c in g.get("scientificname", []):
                w = x.split()
                if len(w) > 1 and w[1].isalpha() and w[1].islower(): sp[f"{w[0]} {w[1]}"] = sp.get(f"{w[0]} {w[1]}", 0) + c
            days = sorted({x[:10] for x, _ in g.get("eventdateinterval", g.get("eventdate", []))}); cc = (g.get("countrycode") or [(None, 0)])[0][0]
            for k, (name, c) in enumerate(names):
                if k == 0 or c >= names[0][1] * .25: out.append({"name": name, "lat": float(lat), "lon": float(lon), "cc": cc, "n": c, "days": days if k == 0 else days[:1], "sp": sp if k == 0 else {}})
        if i % 200 == 0: print("diveboard", i, len(lats), len(out), flush=True)
    (ROOT / "data/cache/diveboard-sites.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf8"); print("diveboard hecho", len(out), flush=True)

def seasearch():
    out = []
    for key in SEASEARCH:
        d = get(datasetKey=key, limit=0, facet="locality", facetLimit=TOP)
        locs = [c for c in d["facets"][0]["counts"] if c["count"] >= MIN_RECORDS]; print(key, len(locs), flush=True)
        for c in locs:
            r = get(datasetKey=key, locality=c["name"], limit=20, hasCoordinate="true")["results"]
            if not r: continue
            pts = sorted((x["decimalLatitude"], x["decimalLongitude"]) for x in r); lat, lon = pts[len(pts) // 2]
            out.append({"name": c["name"], "lat": lat, "lon": lon, "records": c["count"], "unc": r[0]["coordinateUncertaintyInMeters"], "set": key})
    (ROOT / "data/raw/seasearch-sites.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf8"); print("seasearch hecho", len(out))

if __name__ == "__main__": diveboard(); seasearch()
