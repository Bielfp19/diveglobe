"""Censos de Reef Life Survey de todo el mundo (IMOS National Reef Monitoring Network, AODN; CC BY 4.0): peces, peces crípticos
e invertebrados que buceadores formados contaron en cada punto. GBIF solo tiene la parte australiana; esto lo sustituye.
Tres capas del GeoServer del AODN: lista de censos, lista de especies y especie × censo. Reanudable (caché por página).
Salida: data/cache/rls-fauna.json [{name, lat, lon, cc, n: censos, days: días de censo, sp: {binomio: censos en que salió}}]"""
import collections, csv, io, json, pathlib, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; CACHE = ROOT / "data/cache/aodn"; CACHE.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (compatible; DiveGlobe)"}; PAGE = 200000

def layer(name, props, start=0, sort=None):
    f = CACHE / f"{name}-{start}.csv"
    if f.exists(): return f.read_text(encoding="utf8")
    q = {"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeNames": "imos:" + name, "outputFormat": "csv", "propertyName": ",".join(props), "count": PAGE, "startIndex": start}
    if sort: q["sortBy"] = sort
    for t in range(8):
        try: s = urllib.request.urlopen(urllib.request.Request("https://geoserver-portal.aodn.org.au/geoserver/ows?" + urllib.parse.urlencode(q), headers=UA), timeout=600).read().decode("utf8"); break
        except Exception as e: print("reintento", name, start, e, flush=True); time.sleep(30 * (t + 1))
    else: raise SystemExit("AODN no responde; volver a lanzar, sigue donde estaba")
    if not s.startswith("FID"): raise SystemExit("respuesta rara: " + s[:200])
    f.write_text(s, encoding="utf8"); time.sleep(2); return s

def rows(name, props, sort):
    start = 0
    while True:
        page = list(csv.DictReader(io.StringIO(layer(name, props, start, sort))))
        yield from page; print(name, start + len(page), flush=True)
        if len(page) < PAGE: break
        start += PAGE

def main():
    surveys = {r["survey_id"]: r for r in rows("ep_survey_list_public_data", ["survey_id", "site_code", "site_name", "country", "latitude", "longitude", "survey_date", "depth", "visibility"], "survey_id")}
    names = {r["species_id"]: r["species_name"] for r in rows("ep_species_list_data", ["species_id", "species_name"], "species_id")}
    site = collections.defaultdict(lambda: {"sp": collections.defaultdict(set), "surveys": set(), "days": set()})  # una especie sale varias veces por censo (métodos, tramos): se cuentan censos distintos
    for r in rows("ep_species_survey_data", ["species_id", "survey_id"], "survey_id,species_id"):
        s = surveys.get(r["survey_id"]); n = names.get(r["species_id"], "").split()
        if not s or len(n) < 2 or not n[1].isalpha() or not n[1].islower(): continue  # solo especies con binomio (fuera «Pomacentrus sp.», grupos…)
        o = site[s["site_code"]]; o["sp"][f"{n[0]} {n[1]}"].add(r["survey_id"]); o["surveys"].add(r["survey_id"]); o["days"].add(s["survey_date"][:10]); o["s"] = s
    cc = json.loads((ROOT / "data/raw/country-codes.json").read_text(encoding="utf8")) if (ROOT / "data/raw/country-codes.json").exists() else {}
    num = lambda v: float(v) if v not in (None, "") else None
    dep, vis = collections.defaultdict(list), collections.defaultdict(list)  # profundidad y visibilidad de cada censo, por punto
    for x in surveys.values():
        if (d := num(x.get("depth"))) and 0 < d < 60: dep[x["site_code"]].append(d)
        if (v := num(x.get("visibility"))) and 0 < v < 60: vis[x["site_code"]].append(v)
    out = [{"dep": dep[k], "vis": vis[k], "name": o["s"]["site_name"], "lat": float(o["s"]["latitude"]), "lon": float(o["s"]["longitude"]), "cc": cc.get(o["s"]["country"]), "code": k, "n": len(o["surveys"]), "days": len(o["days"]), "sp": {x: len(v) for x, v in o["sp"].items()}} for k, o in site.items()]
    # la lista de puntos para build_sites.py (antes salía de la copia de GBIF, solo australiana)
    per = collections.defaultdict(set); [per[x["site_code"]].add(x["survey_date"][:10]) for x in surveys.values()]
    first = {}; [first.setdefault(x["site_code"], x) for x in surveys.values()]
    pts = [{"name": x["site_name"], "country": x["country"], "lat": float(x["latitude"]), "lon": float(x["longitude"]), "surveys": len(per[k]), "species": len(site[k]["sp"]) if k in site else 0} for k, x in first.items() if x["site_name"] and x["latitude"]]
    (ROOT / "data/raw/rls-sites.json").write_text(json.dumps(sorted(pts, key=lambda x: (x["country"], x["name"])), ensure_ascii=False, indent=0), encoding="utf8")
    (ROOT / "data/cache/rls-fauna.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf8")
    print("rls hecho", len(out), "puntos;", sum(x["n"] for x in out), "censos;", collections.Counter(o["s"]["country"] for o in site.values()).most_common(12), flush=True)

if __name__ == "__main__": main()
