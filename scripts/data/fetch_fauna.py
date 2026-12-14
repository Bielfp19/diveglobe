"""Fauna observada cerca de cada punto (iNaturalist, grado investigación). Reanudable; 1 petición/s como pide iNaturalist.
Agrupa los puntos en celdas de 0,1° y consulta 8 km alrededor del centro de los puntos de la celda."""
import collections, json, math, pathlib, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; CACHE = ROOT / "data/cache/fauna"; CACHE.mkdir(parents=True, exist_ok=True)
TAXA = [47178, 47273, 60450, 152871, 46306, 372234, 492346, 47115, 47534, 47549, 48824, 130868, 47186, 49796, 47490, 51508, 52318, 41860, 3806]
MAMMALS = ["Phocidae", "Otariidae", "Odobenidae"]
WITHOUT = [47485]  # caracoles terrestres
UA = {"User-Agent": "dive-map-data-builder/1.0"}

def get(path, **q):
    u = "https://api.inaturalist.org/v1/" + path + "?" + urllib.parse.urlencode(q)
    for t in range(6):
        time.sleep(1.05)
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))
        except urllib.error.HTTPError as e:
            print("HTTP", e.code, flush=True)
            if e.code in (401, 403): raise SystemExit("iNaturalist rechaza las peticiones: se detiene")
            time.sleep(60 if e.code == 429 else 10 * (t + 1))
        except Exception as e: print("retry", e, flush=True); time.sleep(10 * (t + 1))
    return None

def cells():
    C = collections.defaultdict(list)
    for f in ("sites", "extra", "diveboard"):
        p = ROOT / f"public/data/{f}.json"
        for s in json.load(open(p, encoding="utf8"))["sites"] if p.exists() else []:
            tier = 1 if f == "diveboard" else s[4]
            if tier < 2: C[(math.floor(s[2] * 10), math.floor(s[3] * 10))].append((tier, s[2], s[3]))
    # primero donde hay más puntos confirmados
    return sorted(C.items(), key=lambda kv: -sum(1 if p[0] == 0 else .2 for p in kv[1]))

if __name__ == "__main__":
    extra = []
    for m in MAMMALS:
        r = [x for x in get("taxa", q=m, per_page=5)["results"] if x["name"] == m]; extra += [r[0]["id"]] if r else []
    todo = [(k, v) for k, v in cells() if not (CACHE / f"{k[0]}_{k[1]}.json").exists()]
    print("celdas pendientes", len(todo), flush=True)
    for i, (k, pts) in enumerate(todo):
        lat = sum(p[1] for p in pts) / len(pts); lon = sum(p[2] for p in pts) / len(pts)
        d = get("observations/species_counts", lat=round(lat, 4), lng=round(lon, 4), radius=8, taxon_id=",".join(map(str, TAXA + extra)), without_taxon_id=",".join(map(str, WITHOUT)), quality_grade="research", captive="false", hrank="species", per_page=500, locale="ca")
        if d is None: continue
        res = []
        for r in d["results"]:
            t = r["taxon"]; p = t.get("default_photo") or {}
            res.append([t["id"], r["count"], t["name"], t.get("ancestor_ids", []), t.get("preferred_common_name"), p.get("square_url"), p.get("license_code"), p.get("attribution")])
        (CACHE / f"{k[0]}_{k[1]}.json").write_text(json.dumps({"total": d["total_results"], "sp": res}, ensure_ascii=False), encoding="utf8")
        if i % 50 == 0: print(i, k, d["total_results"], flush=True)
    print("hecho")
