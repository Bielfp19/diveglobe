"""Nombres en catalán y castellano de las regiones de public/data/towns.json, para buscar «Canarias» o «Catalunya» en el diario.
Las regiones son las de GeoNames (admin1CodesASCII, en inglés); su número de GeoNames (P1566) lleva a Wikidata (CC0), de donde salen las etiquetas.
Guarda data/cache/wd-regions.json ({nombre: [ca, es]}) y añade a towns.json "l": [[ca, es] o 0, …], en el orden de "r".
build_towns.py lo vuelve a poner con `attach` cuando rehace el archivo. Solo biblioteca estándar."""
import json, pathlib, time, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; TOWNS = ROOT / "public/data/towns.json"; CACHE = ROOT / "data/cache/wd-regions.json"
ADM = ROOT / "data/cache/geonames/admin1CodesASCII.txt"
UA = "Mozilla/5.0 (compatible; DiveGlobe)"; BATCH = 200
Q = """SELECT ?id ?name WHERE { VALUES ?id { %s } ?item wdt:P1566 ?id . ?item rdfs:label ?name . FILTER(LANG(?name) IN ("ca","es")) }"""

def ask(ids):
    body = urllib.parse.urlencode({"query": Q % " ".join(f'"{i}"' for i in ids), "format": "json"}).encode()
    for n in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request("https://query.wikidata.org/sparql", body, {"user-agent": UA, "accept": "application/sparql-results+json"}), timeout=90)
            return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("reintento", n, e, flush=True); time.sleep(10 * (n + 1))
    return []

def attach(out, cache=None):
    """Pone "l" en el dict de towns.json con lo que haya en la caché; 0 donde no hay nada distinto del nombre en inglés."""
    c = cache if cache is not None else json.loads(CACHE.read_text(encoding="utf8")) if CACHE.exists() else {}
    cap = lambda x: x[:1].upper() + x[1:]  # «illes Canàries» → «Illes Canàries»
    l = [[cap(a) if a != r else "", cap(b) if b != r else ""] for r in out["r"] for a, b in [c.get(r, ["", ""])]]
    out["l"] = [x if any(x) else 0 for x in l]
    return out

def main():
    towns = json.loads(TOWNS.read_text(encoding="utf8")); want = set(towns["r"]) - {""}
    ids = {}  # número de GeoNames → nombre (un mismo nombre puede ser de varios países: vale el primero que tenga etiquetas)
    for line in open(ADM, encoding="utf8"):
        _, name, _, gid = line.rstrip("\n").split("\t")
        if name in want and gid: ids[gid] = name
    got = {}
    keys = list(ids)
    for i in range(0, len(keys), BATCH):
        for b in ask(keys[i:i + BATCH]):
            got.setdefault(b["id"]["value"], {})[b["name"]["xml:lang"]] = b["name"]["value"]
        print(min(i + BATCH, len(keys)), "/", len(keys), flush=True); time.sleep(1)
    cache = {}
    for gid, l in got.items():
        name = ids[gid]
        if name not in cache and (l.get("ca") or l.get("es")): cache[name] = [l.get("ca", ""), l.get("es", "")]
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf8")
    TOWNS.write_text(json.dumps(attach(towns, cache), ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print("regiones", len(want), "con nombre traducido", len(cache))

if __name__ == "__main__": main()
