"""Contesta las peticiones de punto (una vez al día, en GitHub Actions). Para cada una:
  1. ¿Ya lo teníamos? Un punto nuestro cerca con ese nombre, otro parecido o escrito de otra manera -> known.
  2. ¿Está en una fuente abierta? Wikidata (CC0) u OpenStreetMap por Nominatim (ODbL), cerca de la zona supuesta -> found.
  3. ¿Lo ha pedido más gente en el mismo sitio? Dos personas o más, a menos de 20 km -> public, en la posición media.
  4. Si no, de momento es solo de quien lo pidió -> alone (se vuelve a mirar al día siguiente).
Lo único que sale hacia Wikidata y Nominatim es el nombre del punto y la zona; de quién es la petición no lo sabe ni este script.
Variables: SUPABASE_URL, SUPABASE_KEY (la pública) y JOB_KEY (secreto de GitHub). Con --dry no escribe nada."""
import collections, hashlib, json, math, os, pathlib, re, sys, time, urllib.parse, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_sites import GENERIC, alike, km, own_list, words
ROOT = pathlib.Path(__file__).resolve().parents[2]
UA = {"User-Agent": "Mozilla/5.0 (compatible; DiveGlobe)"}
# cuánto puede alejarse el punto bueno de la posición supuesta, según de dónde salió
REACH = {"pin": 5, "trip": 40, "town": 25, "country": 400}

def named(a, b):
    """¿Es el mismo nombre? Igual, uno dentro del otro sin contar lo genérico, o escrito de otra manera."""
    wa, wb = set(words(a)), set(words(b))
    if not wa or not wb: return False
    if wa == wb: return True
    ca, cb = wa - GENERIC, wb - GENERIC
    if ca and cb and (ca <= cb or cb <= ca) and max(len(w) for w in ca | cb) >= 4: return True
    return alike({"name": a, "lat": 0, "lon": 0}, {"name": b, "lat": 0, "lon": 0})

def ours():
    """Nuestros puntos: id, nombres, posición y país."""
    out = []
    for f in ("sites.json", "extra.json"):
        p = ROOT / "public/data" / f
        if not p.exists(): continue
        d = json.loads(p.read_text(encoding="utf8"))
        for r in d["sites"]: out.append({"id": r[0], "names": [r[1], *(r[10].get("a", []) if len(r) > 10 else [])], "lat": r[2], "lon": r[3], "cc": r[6]})
    p = ROOT / "public/data/diveboard.json"
    if p.exists():
        for r in json.loads(p.read_text(encoding="utf8"))["sites"]:
            out.append({"id": r[7] if len(r) > 7 else r[0], "names": [r[1]], "lat": r[2], "lon": r[3], "cc": r[4]})
    return out

def known(q, sites):
    reach = REACH[q["how"]]; best = None
    for s in sites:
        if abs(s["lat"] - q["lat"]) > reach / 100 + .5: continue
        d = km(s, q)
        if d <= reach and any(named(q["name"], n) for n in s["names"]) and (best is None or d < best[0]): best = (d, s)
    return best[1] if best else None

def get(url, **q):
    with urllib.request.urlopen(urllib.request.Request(url + "?" + urllib.parse.urlencode(q), headers=UA), timeout=40) as r: return json.load(r)

def wikidata(q):
    """Un elemento de Wikidata con ese nombre (en cualquier idioma) y coordenadas dentro del alcance."""
    reach = max(REACH[q["how"]], 30); ids = []
    for lang in ("en", "es"):
        for x in get("https://www.wikidata.org/w/api.php", action="wbsearchentities", search=q["name"], language=lang, type="item", limit=10, format="json").get("search", []):
            if x["id"] not in ids: ids.append(x["id"])
        time.sleep(.5)
    if not ids: return None
    ents = get("https://www.wikidata.org/w/api.php", action="wbgetentities", ids="|".join(ids[:20]), props="claims|labels", format="json")["entities"]
    best = None
    for qid, e in ents.items():
        c = [x["mainsnak"].get("datavalue", {}).get("value") for x in e.get("claims", {}).get("P625", [])]
        c = [v for v in c if v and v.get("globe", "").endswith("Q2")]
        labels = [l["value"] for l in e.get("labels", {}).values()]
        if not c or not any(named(q["name"], l) for l in labels): continue
        p = {"lat": c[0]["latitude"], "lon": c[0]["longitude"]}; d = km(p, q)
        if d <= reach and (best is None or d < best[0]): best = (d, {"id": "w" + qid, "name": next((l for l in labels if named(q["name"], l)), q["name"]), **p, "src": "wikidata", "ref": qid})
    return best[1] if best else None

def nominatim(q):
    """Un lugar de OpenStreetMap con ese nombre dentro de la zona. Nominatim pide una consulta por segundo como mucho."""
    r = REACH[q["how"]] if q["how"] != "country" else 400; dl = r / 111; dn = r / (111 * max(.2, math.cos(math.radians(q["lat"]))))
    args = {"q": q["name"], "format": "jsonv2", "limit": 5, "namedetails": 1, "accept-language": "en", "viewbox": f"{q['lon'] - dn},{q['lat'] + dl},{q['lon'] + dn},{q['lat'] - dl}", "bounded": 1}
    if q.get("cc"): args["countrycodes"] = q["cc"].lower()
    time.sleep(1.1); best = None
    for x in get("https://nominatim.openstreetmap.org/search", **args):
        n = x.get("name") or x.get("display_name", "").split(",")[0]; all_ = [n, *(x.get("namedetails") or {}).values()]
        p = {"lat": float(x["lat"]), "lon": float(x["lon"])}; d = km(p, q)
        if any(named(q["name"], v) for v in all_ if v) and d <= r and (best is None or d < best[0]):
            # un pueblo o un barrio con ese nombre no es el punto, pero dice dónde está: afina la zona y nada más
            place = x.get("category") in ("place", "boundary", "highway", "building", "amenity", "shop", "landuse")
            best = (d, {"id": "o" + x["osm_type"][:1] + str(x["osm_id"]), "name": n, **p, "src": "openstreetmap", "ref": f"{x['osm_type']}/{x['osm_id']}", **({"near": True} if place else {})})
    return best[1] if best else None

def people(reqs):
    """Peticiones del mismo sitio por dos personas o más: el mismo nombre (o escrito de otra manera) a menos de 20 km."""
    groups = []
    for q in reqs:
        g = next((g for g in groups if any(km(q, o) <= 20 and named(q["name"], o["name"]) for o in g)), None)
        (g.append(q) if g else groups.append([q]))
    out = {}
    for g in groups:
        if len({q["who"] for q in g}) < 2: continue
        lat = sum(q["lat"] for q in g) / len(g); lon = sum(q["lon"] for q in g) / len(g)
        name = collections.Counter(q["name"] for q in g).most_common(1)[0][0]
        site = {"id": "p" + hashlib.sha1(f"{' '.join(own_list(name))}|{lat:.2f}|{lon:.2f}".encode()).hexdigest()[:9], "name": name, "lat": round(lat, 5), "lon": round(lon, 5), "src": "people", "ref": None}
        for q in g: out[(q["who"], q["siteId"])] = site
    return out

def decide(reqs, sites, look_wiki=wikidata, look_osm=nominatim):
    """La respuesta a cada petición y los puntos nuevos que salen."""
    ids = {s["id"] for s in sites}; list_, found = [], {}; crowd = people(reqs)
    for q in reqs:
        s = known(q, sites)
        if s: list_.append({"who": q["who"], "siteId": q["siteId"], "status": "known", "result": {"id": s["id"], "name": s["names"][0], "lat": s["lat"], "lon": s["lon"]}}); continue
        hit = near = None
        for look in (look_wiki, look_osm):
            try: hit = look(q)
            except Exception as e: print("fuente sin respuesta:", look.__name__, str(e)[:120])
            if hit and hit.get("near"): near, hit = near or hit, None
            if hit: break
        if hit and hit["id"] in ids: list_.append({"who": q["who"], "siteId": q["siteId"], "status": "known", "result": {k: hit[k] for k in ("id", "name", "lat", "lon")}}); continue
        if hit: found[hit["id"]] = {**hit, "cc": q.get("cc", "")}; list_.append({"who": q["who"], "siteId": q["siteId"], "status": "found", "result": hit}); continue
        p = crowd.get((q["who"], q["siteId"]))
        if p: found[p["id"]] = {**p, "cc": q.get("cc", "")}; list_.append({"who": q["who"], "siteId": q["siteId"], "status": "public", "result": p}); continue
        # solo suyo; si se sabe el lugar que da nombre al punto, la zona se afina hasta allí
        list_.append({"who": q["who"], "siteId": q["siteId"], "status": "alone", "result": {"near": near["name"], "lat": near["lat"], "lon": near["lon"]} if near and q["how"] != "pin" else None})
    return list_, list(found.values())

def rpc(fn, **args):
    url, key = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_KEY"]
    req = urllib.request.Request(f"{url}/rest/v1/rpc/{fn}", data=json.dumps(args).encode(), method="POST", headers={**UA, "apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)

def main():
    key = os.environ["JOB_KEY"]; reqs = rpc("site_requests_open", key=key)
    print(len(reqs), "peticiones abiertas")
    if not reqs: return
    list_, found = decide(reqs, ours())
    print(collections.Counter(x["status"] for x in list_), len(found), "puntos nuevos")
    if "--dry" in sys.argv: print(json.dumps(list_, ensure_ascii=False)[:2000]); return
    print(rpc("site_requests_settle", key=key, answers=list_, fresh=found), "contestadas")
if __name__ == "__main__": main()
