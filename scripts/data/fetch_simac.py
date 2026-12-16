"""Estaciones del Sistema de Monitoreo de Arrecifes Coralinos de Colombia (SIMAC, INVEMAR; CC BY 4.0), a través de GBIF.
Cada estación es un arrecife donde se bucea para contar: entra como censo, igual que Reef Life Survey. -> data/raw/simac-sites.json"""
import collections, json, pathlib, statistics, time, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
UA = {"User-Agent": "Mozilla/5.0 (compatible; DiveGlobe)"}
# SIMAC (estructura, salud, peces, invertebrados, gorgonáceos) e ICTac (arrecifes y peces): todos con licencia CC BY 4.0
DATASETS = ["84ed08a5-7d5b-4c0c-9de6-5185dd318e1f", "1280c87e-dad9-4dcf-82da-9823a3f5b679", "a6bc8ba7-1489-4724-8e72-fd5d0325a9c4", "f13e2caf-5093-4f9a-9de6-e38775b5a737",
            "390c485e-5e4a-4e9e-aae9-ae50a5a98b5f", "cd32991b-546d-4be5-81b4-e2702c22625a", "c3a5002d-06bf-47dc-8477-b75d5a848026"]
def get(path, **q):
    url = "https://api.gbif.org/v1/" + path + ("?" + urllib.parse.urlencode(q) if q else "")
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return json.load(r)
        except Exception:
            if n == 3: raise
            time.sleep(2 + 3 * n)
def main():
    places = collections.defaultdict(lambda: {"lat": [], "lon": [], "days": set()})
    for k in DATASETS:
        lic = get(f"dataset/{k}")["license"]
        assert "by/4.0" in lic or "zero/1.0" in lic, (k, lic)
        for c in get("occurrence/search", datasetKey=k, limit=0, facet="locality", facetLimit=500)["facets"][0]["counts"]:
            r = get("occurrence/search", datasetKey=k, locality=c["name"], hasCoordinate="true", limit=100)["results"]
            p = places[c["name"]]
            for o in r:
                p["lat"].append(o["decimalLatitude"]); p["lon"].append(o["decimalLongitude"])
                if o.get("eventDate"): p["days"].add(o["eventDate"][:10])
        print(k[:8], len(places))
    out = [{"name": n, "lat": round(statistics.median(p["lat"]), 5), "lon": round(statistics.median(p["lon"]), 5), "days": len(p["days"])} for n, p in sorted(places.items()) if p["lat"]]
    (ROOT / "data/raw/simac-sites.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf8")
    print(len(out), "estaciones")
if __name__ == "__main__": main()
