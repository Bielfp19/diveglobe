"""Convierte la caché de iNaturalist en species.json, fauna/<celda>.json y species-cells.json."""
import collections, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fetch_fauna import CACHE, ROOT, get
from rarity import tiers
OUT = ROOT / "public/data"; NAMES = ROOT / "data/cache/names.json"
# orden = prioridad: el primer antepasado que coincide decide el grupo
GROUPS = [("shark", 551307), ("ray", 448201), ("shark", 47273), ("shark", 60450), ("turtle", 372234), ("mammal", 40151), ("bird", 3), ("snake", 492346), ("seahorse", 49106), ("octopus", 47459), ("slug", 47113), ("mollusc", 47115), ("jelly", 48332), ("jelly", 68095), ("jelly", 51508), ("coral", 47533), ("jelly", 47534), ("crab", 47187), ("star", 47549), ("sponge", 48824), ("tunicate", 130868), ("worm", 47490), ("worm", 52318), ("fish", 47178)]
STAR = {"shark", "ray", "turtle", "mammal", "seahorse", "octopus"}
def group(anc):
    s = set(anc)
    return next((g for g, i in GROUPS if i in s), "other")
# fijos al fondo: no salen en las misiones, que son para buscar animales que se mueven. Bivalvos, gusanos de tubo (Sabellida y
# Terebellida), hidrozoos (casi siempre hidroides) y grupos enteros: corales y anémonas, esponjas, ascidias y lo demás (percebes,
# briozoos, algas). La misma regla está en src/lib/data.ts para la fauna que se pide en vivo.
FIXED, STILL = {47584, 152937, 152939, 48921}, {"coral", "sponge", "tunicate", "other"}
fix = set()
def place(id, anc):
    g = group(anc)
    if g in STILL or FIXED & set(anc): fix.add(id)
    return g

cells = {f.stem: json.loads(f.read_text(encoding="utf8")) for f in CACHE.glob("*.json")}
sp, where = {}, collections.defaultdict(list)
for c, d in cells.items():
    for id, n, sci, anc, ca, photo, lic, by in d["sp"]: sp[id] = (sci, place(id, anc + [id]), photo, lic, by); where[id].append(c)
print("celdas", len(cells), "especies", len(sp), flush=True)
# censos de Reef Life Survey (CC BY 4.0), por punto: build_census.py; las especies que iNaturalist no tenía en caché, resolve_census.py
CS, CT = ROOT / "data/cache/census-sites.json", ROOT / "data/cache/census-taxa.json"
census = json.loads(CS.read_text(encoding="utf8")) if CS.exists() else {}; ctaxa = json.loads(CT.read_text(encoding="utf8")) if CT.exists() else {}
inat = set(where); by_sci = {v[0]: i for i, v in sp.items()}
for b, t in ctaxa.items():
    if not t: continue
    if t[1] not in by_sci: sp[t[0]] = (t[1], place(t[0], t[2] + [t[0]]), t[3], t[4], t[5]); by_sci[t[1]] = t[0]
    by_sci[b] = by_sci[t[1]]
cen = collections.defaultdict(dict)
for sid, o in census.items():
    l, got = [], set()
    for x, m in o["s"]:
        i = by_sci.get(x)
        if i and i not in got: got.add(i); l.append([i, m])
    if len(l) >= 5:
        extra = [o.get("dep") or 0, o.get("vis") or 0] + ([o["src"]] if o.get("src", 1) != 1 else [])  # fuente: 1 Reef Life Survey (por omisión), 2 Seasearch, 3 las dos; +4 de un punto vecino
        while extra and not extra[-1]: extra.pop()
        cen[o["c"]][sid] = [o["d"], o["n"], l] + extra
        for i, _ in l: where[i].append(o["c"])
print("puntos con censo", sum(len(v) for v in cen.values()), "especies solo de censo", len(set(sp) - inat), flush=True)
free = ROOT / "data/raw/photos.json"
for i, (u, lic, by) in (json.loads(free.read_text(encoding="utf8")) if free.exists() else {}).items():
    if int(i) in sp and not (sp[int(i)][2] and sp[int(i)][3]): sp[int(i)] = sp[int(i)][:2] + (u, lic, by)
names = json.loads(NAMES.read_text(encoding="utf8")) if NAMES.exists() else {}
todo = [i for i in sp if str(i) not in names]
for k in range(0, len(todo), 30):
    d = get("taxa/" + ",".join(map(str, todo[k:k + 30])), all_names="true", per_page=30)
    if not d: continue
    for t in d["results"]:
        o = {}
        for n in t.get("names", []):
            l = n.get("locale")
            if l in ("ca", "es", "en") and l not in o and n.get("is_valid", True): o[l] = n["name"]
        names[str(t["id"])] = o
    if k % 600 == 0: NAMES.write_text(json.dumps(names, ensure_ascii=False), encoding="utf8"); print(k, len(todo), flush=True)
NAMES.write_text(json.dumps(names, ensure_ascii=False), encoding="utf8")
# nombres revisados a mano para los cromos que más se miran: iNaturalist no siempre los tiene en catalán o están mal
own = json.loads((ROOT / "data/raw/card-names.json").read_text(encoding="utf8"))
# de Wikidata (CC0), para lo que iNaturalist no tiene: fetch_names_wikidata.py
from fetch_names_wikidata import latin
WD = ROOT / "data/cache/wd-names.json"; wd = json.loads(WD.read_text(encoding="utf8")) if WD.exists() else {}
wd = {i: {l: x for l, x in o.items() if not latin(x, sp[int(i)][0] if int(i) in sp else "")} for i, o in wd.items()}
WS = ROOT / "data/cache/wd-names-sci.json"; ws = json.loads(WS.read_text(encoding="utf8")) if WS.exists() else {}  # fetch_names_wikidata.py --sci
# de FishBase y SeaLifeBase (CC BY-NC): nombres que faltan y los datos del dorso del cromo. fishbase.py
FB = ROOT / "data/cache/fishbase.json"; fb = json.loads(FB.read_text(encoding="utf8")) if FB.exists() else {}
cap = lambda s: re.sub(r"(\w)- ?(del?|d') ?", r"\1 \2 ", (s[:1].upper() + s[1:]).replace("\xad", "")).replace("d' ", "d'") if s else 0
species = {}
rare = tiers({c: [(x[0], x[1]) for x in d["sp"]] for c, d in cells.items()}, {i: (v[0], v[1]) for i, v in sp.items()})
for i in set(sp) - inat: rare[i] = rare[i] if rare[i] >= 3 else 1  # solo en censos: sin observaciones para medirlo, raro
for i, (sci, g, photo, lic, by) in sp.items():
    f = {l: x for l, x in fb.get(sci, {}).items() if l in ("ca", "es", "en") and not latin(x, sci)}
    n = {l: x for l, x in ws.get(sci, {}).items() if not latin(x, sci)} | wd.get(str(i), {}) | f | names.get(str(i), {}) | dict(zip(("ca", "es"), own.get(sci, []))); ok = photo and lic
    water = (fb.get(sci) or {}).get("water") or ""; w = 2 if water == "f" else 1 if "f" in water else 3 if water else 0  # agua dulce: 1 también, 2 solo; 3 nunca
    species[i] = [sci, g, cap(n.get("ca")), cap(n.get("es")), cap(n.get("en"))] + ([photo.replace("https://inaturalist-open-data.s3.amazonaws.com/photos/", "~"), by] if ok else [0, 0]) + [rare[i]] + ([w, 1] if i in fix else [w] if w else [])  # 1: fijo al fondo
# el dorso del cromo: datos básicos de cada especie, en 64 trozos que se piden al girarlo
FACTS = ("len", "lt", "kg", "depth", "age", "water", "zone", "risk", "iucn", "db", "id")
shards = collections.defaultdict(dict)
for i, (sci, *_rest) in sp.items():
    if (o := fb.get(sci)): shards[i % 64][i] = {k: o[k] for k in FACTS if o.get(k) not in (None, "", [])}
(OUT / "facts").mkdir(exist_ok=True)
for f in (OUT / "facts").glob("*.json"): f.unlink()
for k, d in shards.items(): (OUT / "facts" / f"{k}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
print("con datos de FishBase", sum(len(d) for d in shards.values()))
(OUT / "species.json").write_text(json.dumps(species, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
(OUT / "fauna").mkdir(exist_ok=True)
for f in (OUT / "fauna").glob("*.json"): f.unlink()
for c in set(cells) | set(cen):
    o = {}
    if (d := cells.get(c)):
        keep, per = [], collections.Counter()
        for id, n, *_ in d["sp"]:
            g = sp[id][1]; per[g] += 1
            if per[g] <= (40 if g in STAR else 18): keep.append([id, n])
        o = {"t": d["total"], "s": keep}
    if c in cen: o["c"] = cen[c]  # {punto: [días de censo, censos, [[especie, censos en que salió], …], [prof. mín., máx.] | 0, [visibilidad típica] | 0, fuente]}
    (OUT / "fauna" / f"{c}.json").write_text(json.dumps(o, separators=(",", ":")), encoding="utf8")
keys = sorted(set(cells) | set(cen)); ix = {c: i for i, c in enumerate(keys)}
idx = {}
for id, cs in where.items():
    v = sorted({ix[c] for c in cs}); idx[id] = [v[0]] + [b - a for a, b in zip(v, v[1:])]
(OUT / "species-cells.json").write_text(json.dumps({"cells": keys, "sp": idx}, separators=(",", ":")), encoding="utf8")
print("con foto", sum(bool(s[5]) for s in species.values()), "ca", sum(bool(s[2]) for s in species.values()), "es", sum(bool(s[3]) for s in species.values()), {f: (OUT / f).stat().st_size // 1024 for f in ("species.json", "species-cells.json")})
