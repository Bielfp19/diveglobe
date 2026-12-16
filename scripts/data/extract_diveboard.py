"""data/cache/diveboard-sites.json (GBIF) -> public/data/diveboard.json. Archivo aparte por su licencia CC BY-NC 4.0.

Diveboard lo apuntaba cada buceador a mano: hay el mismo punto en varios sitios y alguno en tierra. Por eso, después de juntar lo que está a menos de 1,5 km:
  * si el nombre es el de un punto de la base (sites.json, extra.json) a menos de 40 km, lo registrado pasa a ese punto y no tiene alfiler propio (`to`);
  * dos puntos de Diveboard con el mismo nombre a menos de 40 km son uno: se queda el más registrado;
  * tierra adentro (más de 10 km) solo se queda lo que puede ser un lago, una cantera, un río o un cenote: un nombre de mar o uno que ya está en la costa, fuera;
  * los acuarios y las piscinas, fuera.
Los identificadores que desaparecen quedan en `alias`, para las inmersiones que ya los usaban."""
import collections, hashlib, json, pathlib, re
from build_sites import Countries, GENERIC, alike, clean_name, is_business, km, own_list, same_site, sound, words
ROOT = pathlib.Path(__file__).resolve().parents[2]

def tidy(n):
    n = re.sub(r"(?<=[a-z])(['’])([A-Z])\b(?=\s|$)", lambda m: m[1] + m[2].lower(), n)  # Tracey'S -> Tracey's
    n = re.sub(r"\b(Ii|Iii|Iv|Vi|Vii|Uss|Hms|Htms|Ss|Usat|Usts)\b", lambda m: m[0].upper(), n)
    n = clean_name(re.sub(r"\s{2,}", " ", n)); return n and n[:1].upper() + n[1:]

# «The Aquarium» o «Swimming Pool» también son arrecifes: solo cuentan como acuario o piscina si están en tierra
TANK = re.compile(r"\b(aquarium|acuario|aqu[aà]rium|piscina|swimming pool|dive pool|dive tank|shark tank|indoor|hallenbad|schwimmbad)\b|mandalay bay", re.I)
INST = re.compile(r"\b(national|georgia|dubai|melbourne|manly|denver|sydney|sea ?life)\s+aquarium\b|oceanarium|shark tank|whale shark tank|mandalay bay|hallenbad|schwimmbad|\bindoor\b", re.I)
SEA = re.compile(r"\b(reef|reefs|arrecife|recife|r[ée]cif|marsa|sharm|ras|coral|corals|atoll|bommie|thila|giri|kandu|cayo|manta|ocean|pacific|atlantic|caribbean|red sea)\b", re.I)
FRESH = re.compile(r"\b(lake|lago|lac|see|meer|jezero|jezioro|tó|järvi|sjø|sjön|tjern|vann|quarry|cantera|carri[eè]re|steinbruch|groeve|pit|grube|pond|reservoir|embalse|barragem|dam|river|r[ií]o|rivi[eè]re|fluss|spring|springs|cenote|sinkhole|cave|cueva|gruta|lagoa|laguna|park|blue hole|gravel)\b", re.I)

COMMON = set("black white blue red green yellow golden silver pink coral corals manta mantas shark sharks turtle turtles eagle moray napoleon barracuda barracudas garden gardens house canyon canyons lighthouse aquarium paradise pinnacle pinnacles bommie channel drift corner cathedral lagoon table tower castle arches tunnel tunnels marine sanctuary reserve night heaven basin jetty jetties pier harbour harbor anchor fish valley secret hidden little small great grand big old new long south north east west".split())
SIDE = set("north south east west nord sud est oest norte sur este oeste inner outer upper lower i ii iii n s e w".split())
def own(n): return frozenset(w for w in words(n) if w not in GENERIC and not w.isdigit())
def strong(k, wreck=False): return bool(k) and any(len(w) >= (4 if wreck else 5) and w not in COMMON for w in k)
ART = set("el la les els lo los las l the de del dels d of s".split())
def full(n): return frozenset(w for w in words(n) if w not in ART and not w.isdigit())
def sides(n): return frozenset(w for w in words(n) if w in SIDE or w.isdigit())

def base_sites():
    out = []
    for f in ("sites.json", "extra.json"):
        p = ROOT / "public/data" / f
        if not p.exists(): continue
        d = json.loads(p.read_text(encoding="utf8"))
        for r in d["sites"]:
            if d["tiers"][r[4]] == "feature": continue
            out.append({"id": r[0], "name": r[1], "lat": r[2], "lon": r[3], "cc": r[6], "k": own(r[1]), "alt": [own(a) for a in (r[10].get("a", []) if len(r) > 10 else [])], "names": [r[1], *(r[10].get("a", []) if len(r) > 10 else [])], "wreck": r[5] >= 0 and d["types"][r[5]] == "wreck"})
    return out

def main():
    C, grid, out = Countries(), collections.defaultdict(list), []
    raw = [o for o in json.load(open(ROOT / "data/cache/diveboard-sites.json", encoding="utf8")) if o["lat"] or o["lon"]]
    drop = collections.Counter()
    for o in sorted(raw, key=lambda o: (-o["n"], o["name"], o["lat"])):
        name, lat, lon = tidy(o["name"]), round(o["lat"], 5), round(o["lon"], 5)
        if not name or re.match(r"unnamed|unknown|no name|test\b", name, re.I) or is_business({"name": name}): continue
        s = {"name": name, "lat": lat, "lon": lon, "sp": collections.Counter(o["sp"]), "days": set(o["days"]), "cc": o["cc"]}
        g = (int(lat // .05), int(lon // .05))
        hit = next((o for a in (-1, 0, 1) for b in (-1, 0, 1) for o in grid[(g[0] + a, g[1] + b)] if same_site(o, s, 1.5) or alike(o, s)), None)
        if hit: hit["sp"] += s["sp"]; hit["days"] |= s["days"]; continue
        if s["cc"] in (None, "ZZ"): s["cc"] = C.at(lat, lon)
        grid[g].append(s); out.append(s)
    for s in out: s["id"] = "d" + hashlib.sha1(f"{s['name']}|{s['lat']}|{s['lon']}".encode()).hexdigest()[:9]; s["k"] = own(s["name"]); s["in"] = C.inland_km(s["lat"], s["lon"])
    out = [s for s in out if not (INST.search(s["name"]) or TANK.search(s["name"]) and s["in"] > 8) or drop.update(["acuario o piscina"])]

    # 1. el mismo punto de la base, con el nombre igual o con el de la base dentro del suyo («S.S. Thistlegorm Wreck»)
    base = base_sites(); by_word = collections.defaultdict(list)
    for b in base:
        for k in [b["k"], *b["alt"]]:
            for w in k: by_word[w].append((b, k))
    def match(s, reach):
        if not s["k"]: return None
        best = None
        for w in s["k"]:
            for b, k in by_word.get(w, ()):
                if not strong(k, b["wreck"]) or not (k == s["k"] or k <= s["k"]) or sides(b["name"]) != sides(s["name"]): continue
                # nombre idéntico: hasta `reach`; igual sin las palabras genéricas («Cala Pedrosa», «la Pedrosa»): 8 km, o 30 si es largo; contenido: 8 km
                d = km(b, s); lim = reach if full(b["name"]) == full(s["name"]) else (30 if max(map(len, k)) >= 8 else 8) if k == s["k"] else 8
                if d <= lim and (best is None or d < best[0]): best = (d, b)
        if best is None:  # escrito de otra manera (Marsa Barayka, Marsa Bareika): por el sonido, a menos de 3 km
            for b in by_sound.get(frozenset(sound(w) for w in own_list(s["name"])), ()):
                if any(alike({**b, "name": n}, s) for n in b["names"]) and (best is None or km(b, s) < best[0]): best = (km(b, s), b)
        return best
    by_sound = collections.defaultdict(list)
    for b in base:
        for n in b["names"]: by_sound[frozenset(sound(w) for w in own_list(n))].append(b)
    alias, keep, moved = {}, [], collections.Counter()
    for s in out:
        m = match(s, 40)
        if m and (m[0] > 1.5 or m[1]["k"] != s["k"]): s["to"] = m[1]["id"]; moved["unido a un punto de la base"] += 1
        keep.append(s)

    # 2. tierra adentro: si el nombre ya está en la costa del mismo país, es ese; si suena a mar, fuera
    coast = collections.defaultdict(list)
    for b in base:
        if strong(b["k"]): coast[(b["k"], b["cc"])].append(b)
    out2 = []
    for s in keep:
        if "to" not in s and s["in"] > 10:
            twin = [b for b in coast.get((s["k"], s["cc"]), []) if km(b, s) < 300 and sides(b["name"]) == sides(s["name"]) and C.inland_km(b["lat"], b["lon"]) < 3]
            if twin: s["to"] = min(twin, key=lambda b: km(b, s))["id"]; moved["tierra adentro, ya en la costa"] += 1
            elif SEA.search(s["name"]) and not FRESH.search(s["name"]): drop["tierra adentro con nombre de mar"] += 1; continue
        out2.append(s)

    # 3. Diveboard repetido a sí mismo: mismo nombre propio, mismo país, a menos de 40 km
    free = sorted((s for s in out2 if "to" not in s), key=lambda s: -len(s["days"])); same = collections.defaultdict(list); final = []; cells = collections.defaultdict(list)
    near_free = lambda s: [t for a in (-1, 0, 1) for b in (-1, 0, 1) for t in cells[(int(s["lat"] // .05) + a, int(s["lon"] // .05) + b)]]
    for s in out2:
        if "to" in s: final.append(s); continue
    for s in free:
        twin = next((t for t in same[(s["k"], s["cc"])] if km(t, s) <= 40 and sides(t["name"]) == sides(s["name"])), None) if strong(s["k"]) else None
        twin = twin or next((t for t in near_free(s) if alike(t, s)), None)
        if twin: twin["sp"] += s["sp"]; twin["days"] |= s["days"]; alias[s["id"]] = twin["id"]; moved["repetido dentro de Diveboard"] += 1; continue
        same[(s["k"], s["cc"])].append(s); final.append(s); cells[(int(s["lat"] // .05), int(s["lon"] // .05))].append(s)

    rows = [[s["id"], s["name"], s["lat"], s["lon"], s["cc"], max(1, len(s["days"])), s["sp"].most_common(60)] + ([s["to"]] if "to" in s else []) for s in final]
    assert len({r[0] for r in rows}) == len(rows)
    (ROOT / "public/data/diveboard.json").write_text(json.dumps({"licence": "CC BY-NC 4.0, Diveboard via GBIF", "sites": rows, "alias": alias}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(len(raw), "lugares ->", len(rows), "con alfiler propio:", sum(1 for r in rows if len(r) == 7), dict(moved), dict(drop))
if __name__ == "__main__": main()
