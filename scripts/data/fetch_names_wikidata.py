"""Nombres comunes en catalán, castellano e inglés de Wikidata (CC0), por el número de iNaturalist (P3151) de cada especie.
Usa el nombre común (P1843) y, en catalán y castellano, la etiqueta si no es el nombre científico.
Guarda data/cache/wd-names.json y rellena los huecos de public/data/species.json (lo que ya hay no cambia).
build_fauna.py también lo usa, por detrás de los nombres de iNaturalist y de los revisados a mano. Solo biblioteca estándar."""
import json, pathlib, re, time, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / "public/data/species.json"; CACHE = ROOT / "data/cache/wd-names.json"
UA = "Mozilla/5.0 (compatible; DiveGlobe)"; LANGS = ("ca", "es", "en"); BATCH = 250
Q = """SELECT ?id ?k ?name WHERE { VALUES ?id { %s } ?item wdt:P3151 ?id .
  { ?item wdt:P1843 ?name . BIND("c" AS ?k) FILTER(LANG(?name) IN ("ca","es","en")) }
  UNION { ?item rdfs:label ?name . BIND("l" AS ?k) FILTER(LANG(?name) IN ("ca","es")) } }"""

def ask(ids):
    body = urllib.parse.urlencode({"query": Q % " ".join(f'"{i}"' for i in ids), "format": "json"}).encode()
    for n in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request("https://query.wikidata.org/sparql", body, {"user-agent": UA, "accept": "application/sparql-results+json"}), timeout=90)
            return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("reintento", n, e, flush=True); time.sleep(10 * (n + 1))
    return []

flat = lambda s: re.sub(r"[^a-z]", "", s.lower())
def latin(name, sci):
    """¿Es otro nombre científico (un sinónimo, «Holothuria (Selenkothuria) theeli») y no un nombre común?"""
    if "(" in name: return True
    m = re.fullmatch(r"([A-Z][a-z]+) ([a-z]+)(?: ([a-z]+))?", name)
    return bool(m) and (m[1] == sci.split()[0] or bool(re.search(r"(us|um|is|ae|ii|i|ensis|oides|atus|atum|ata)$", m[2])))
cap = lambda s: s[:1].upper() + s[1:]

def main():
    sp = json.loads(OUT.read_text(encoding="utf8")); have = json.loads(CACHE.read_text(encoding="utf8")) if CACHE.exists() else {}
    todo = [i for i in sp if i not in have]
    for k in range(0, len(todo), BATCH):
        part = todo[k:k + BATCH]; got = {i: {} for i in part}
        for b in ask(part):
            i, kind, v = b["id"]["value"], b["k"]["value"], b["name"]; l = v.get("xml:lang"); name = v["value"].strip()
            if l not in LANGS or not name or flat(name) == flat(sp[i][0]) or len(name) > 60 or latin(name, sp[i][0]): continue
            o = got[i].setdefault(l, {}); o.setdefault(kind, []).append(name)
        for i, o in got.items():
            # el nombre común manda; si hay varios, el que coincide con la etiqueta o el más corto
            have[i] = {l: (sorted(x.get("c", []), key=lambda n: (n.lower() not in [y.lower() for y in x.get("l", [])], len(n))) or x.get("l"))[0] for l, x in o.items() if x.get("c") or x.get("l")}
        CACHE.write_text(json.dumps(have, ensure_ascii=False), encoding="utf8"); print(k + len(part), "/", len(todo), flush=True); time.sleep(1)
    n = {l: 0 for l in LANGS}
    for i, s in sp.items():
        for j, l in enumerate(LANGS, 2):
            x = have.get(i, {}).get(l)
            if not s[j] and x and not latin(x, s[0]): s[j] = cap(x); n[l] += 1
    OUT.write_text(json.dumps(sp, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print("añadidos", n, "ahora", {l: sum(bool(s[j]) for s in sp.values()) for j, l in enumerate(LANGS, 2)})

# Segunda pasada: los que siguen sin nombre en catalán o castellano, por su nombre científico (P225). Muchas fichas de
# Wikidata no llevan el número de iNaturalist pero sí el nombre del taxón. Caché aparte: data/cache/wd-names-sci.json
QS = """SELECT ?sci ?k ?name WHERE { VALUES ?sci { %s } ?item wdt:P225 ?sci .
  { ?item wdt:P1843 ?name . BIND("c" AS ?k) FILTER(LANG(?name) IN ("ca","es","en")) }
  UNION { ?item rdfs:label ?name . BIND("l" AS ?k) FILTER(LANG(?name) IN ("ca","es")) } }"""
SCI = ROOT / "data/cache/wd-names-sci.json"

def by_sci():
    global Q
    sp = json.loads(OUT.read_text(encoding="utf8")); have = json.loads(SCI.read_text(encoding="utf8")) if SCI.exists() else {}
    want = {s[0]: i for i, s in sp.items() if (not s[2] or not s[3]) and re.fullmatch(r"[A-Z][a-z]+ [a-z-]+", s[0])}
    todo = [n for n in want if n not in have]; print("por nombre científico:", len(todo), flush=True)
    for k in range(0, len(todo), 150):
        part = todo[k:k + 150]; got = {n: {} for n in part}
        body = urllib.parse.urlencode({"query": QS % " ".join(json.dumps(n) for n in part), "format": "json"}).encode()
        rows = []
        for t in range(4):
            try: rows = json.load(urllib.request.urlopen(urllib.request.Request("https://query.wikidata.org/sparql", body, {"user-agent": UA, "accept": "application/sparql-results+json"}), timeout=90))["results"]["bindings"]; break
            except Exception as e: print("reintento", t, e, flush=True); time.sleep(10 * (t + 1))
        for b in rows:
            n, kind, v = b["sci"]["value"], b["k"]["value"], b["name"]; l = v.get("xml:lang"); name = v["value"].strip()
            if n not in got or l not in LANGS or not name or flat(name) == flat(n) or len(name) > 60 or latin(name, n): continue
            got[n].setdefault(l, {}).setdefault(kind, []).append(name)
        for n, o in got.items():
            have[n] = {l: (sorted(x.get("c", []), key=lambda m: (m.lower() not in [y.lower() for y in x.get("l", [])], len(m))) or x.get("l"))[0] for l, x in o.items() if x.get("c") or x.get("l")}
        SCI.write_text(json.dumps(have, ensure_ascii=False), encoding="utf8"); print(k + len(part), "/", len(todo), flush=True); time.sleep(1)
    n = {l: 0 for l in LANGS}
    for name, i in want.items():
        s = sp[i]
        for j, l in enumerate(LANGS, 2):
            x = have.get(name, {}).get(l)
            if not s[j] and x and not latin(x, s[0]): s[j] = cap(x); n[l] += 1
    OUT.write_text(json.dumps(sp, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print("añadidos por nombre científico", n, "ahora", {l: sum(bool(s[j]) for s in sp.values()) for j, l in enumerate(LANGS, 2)})

if __name__ == "__main__":
    import sys
    by_sci() if "--sci" in sys.argv else main()
