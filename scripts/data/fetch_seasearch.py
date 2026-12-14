"""Localidades más registradas de Seasearch (CC BY 4.0) mediante la API de GBIF."""
import json, time, urllib.parse, urllib.request, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
SETS = ["52422715-c1db-40a0-ba16-b84a295d248a", "82d23348-0fee-4e2d-9152-48136ef54b2d",
        "990e845f-836b-4467-bc5f-46c8495259ec", "928304f1-d313-47cd-b17b-0232bc27b727",
        "a899709f-9a73-4cac-84d8-a7dcc7b70280", "c45c8530-fd7d-4f30-a9e4-c6d243a4b404"]
MIN_RECORDS = 60
API = "https://api.gbif.org/v1/occurrence/search?"

def get(params):
    for t in range(5):
        try:
            return json.load(urllib.request.urlopen(API + urllib.parse.urlencode(params), timeout=60))
        except Exception as e:
            print("retry", e); time.sleep(4 * (t + 1))
    return None

out = []
for key in SETS:
    d = get({"datasetKey": key, "limit": 0, "facet": "locality", "facetLimit": 1000})
    locs = [c for c in d["facets"][0]["counts"] if c["count"] >= MIN_RECORDS]
    print(key, len(locs), flush=True)
    for c in locs:
        r = get({"datasetKey": key, "locality": c["name"], "limit": 20, "hasCoordinate": "true"})
        time.sleep(0.25)
        if not r or not r["results"]: continue
        pts = sorted((x["decimalLatitude"], x["decimalLongitude"]) for x in r["results"])
        lat, lon = pts[len(pts) // 2]
        unc = r["results"][0].get("coordinateUncertaintyInMeters")
        out.append({"name": c["name"], "lat": lat, "lon": lon, "records": c["count"], "unc": unc, "set": key})
(ROOT / "data/raw/seasearch-sites.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf8")
print("total", len(out))
