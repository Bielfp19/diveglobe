"""Une las fuentes abiertas en public/data/sites.json. Solo biblioteca estándar."""
import collections, csv, json, math, pathlib, re, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[2]; RAW = ROOT / "data/raw"; OUT = ROOT / "public/data"
SOURCES = ["openstreetmap", "thermocline", "wikidata", "noaa-florida-keys", "noaa-thunder-bay", "fwc", "commons", "reef-life-survey", "seasearch", "manual", "simac"]
TIERS = ["dive", "survey", "feature"]
TYPES = ["reef", "wreck", "wall", "cave", "lake", "artificial", "drift", "training", "shore"]

BIZ = re.compile(r"""\b(div(e|ing)\s?-?(cent(er|re)s?|clubs?|shops?|schools?|resorts?|college|academy|base|station|team|company|service|hotel|lodge)
 |scuba\s?(cent|club|school|shop)\w*|centre\s+de\s+(bus|plong)\w*|centr[eo]\s+(de\s+)?(buceo|immersion\w*|sub\w*|mergulho)|escuela\s+de\s+buceo|club\s+(de\s+)?(buceo|plong\w*|sub\w*|immersi\w*)
 |plong[ée]e\s+club|tauch(schule|basis|club|center|centrum|zentrum|shop|sport\w*|verein)|duik(school|centrum|club)|dykk(er)?(klubb|senter)|sukel\w*(kerho|keskus)
 |padi|ssi|cmas|fips|hotel|resort|adventures?|cb|buceo|subaqua\s+club|bsac)\b""", re.I | re.X)
BIZ_END = re.compile(r"(\bdiving|\w{4,}\s+divers|\bscuba|\bdivers\s+(club|inn))$", re.I)

# «Alpha Plongée» es un centro; «Site de plongée de la Perle», un punto.
BIZ_MORE = re.compile(r"^(?!.*\bsites?\s+de\s+plong).*\w\s+plong[ée]e$|^plong[ée]e\s+\w+$|\bindoor\b|tauchturm|^centre\s+international|activit[ée]s\s+sub|^scuba\s+(junction|lanka)|scuba\s+instruction|\bdiving\s+(menorca|indo|pirates|safari)|rec\s+diving|shark\s+diving\s+indonesia|surf\s+shop|\baquatic\s+club|\bsub\s+club\b|-sub$|^sub\s+aqua$", re.I)
# Revisados uno a uno: negocios, objetos en tierra o notas sueltas de OpenStreetMap.
DENY = {"l embarrancat", "lady g'diver", "immersion56", "abyss garden", "barbados blue", "asd posidonia", "la bulle", "escuba", "flock camera", "anden", "aqua tenero", "zur anne", "two oceans aquarium"}

BIZ_WORLD = re.compile(r"(дайв|водолаз)\S*[\s-]*(центр|клуб|школ)|潜水(中心|中心|センター|ショップ|用品)|ダイビング(サービス|ショップ|センター|スクール|クラブ)|다이빙\s*(샵|센터|스쿨)|ศูนย์ดำน้ำ|مركز|καταδυτικό\s+κέντρο|dalış\s+(merkezi|okulu|kulübü)|(centrum|szkoła|klub|baza)\s+nurk\w+|potápěčsk\w+\s+(centrum|klub)|(ronilački|ronjenje)\s+(centar|klub)|potapljašk\w+\s+(center|klub)", re.I)

def is_business(t):
    if t.get("scuba_diving:divespot") == "yes" and not t.get("shop"): return False
    if any(k in t for k in ("shop", "office", "club", "phone", "contact:phone", "opening_hours")): return True
    if t.get("amenity") in ("dive_centre", "school", "training", "restaurant", "boat_rental", "toilets", "parking"): return True
    if t.get("leisure") in ("sports_centre", "swimming_pool", "marina") or t.get("tourism") in ("hotel", "hostel", "museum"): return True
    if "building" in t: return True
    n = t.get("name", "")
    return bool(BIZ_WORLD.search(n) or BIZ.search(n) or BIZ_END.search(n.strip()) or BIZ_MORE.search(n.strip()) or n.strip().lower() in DENY)

def words(n):
    n = unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode().lower().replace("'", "")
    return [w for w in re.findall("[a-z0-9]+", n)]
GENERIC = set("the el la les els lo il le l de del d of reef arrecife escull recif rock rocks roca wreck pecio ss mv ms hms uss dive site spot point punta cove cala bay island illa isla beach playa platja wall cave north south east west nord sud est oest norte sur este oeste n s e w i ii iii inner outer".split())

def km(a, b):
    r = math.radians; dl = (b["lon"] - a["lon"] + 180) % 360 - 180
    return 6371 * math.hypot(r(dl) * math.cos(r((a["lat"] + b["lat"]) / 2)), r(b["lat"] - a["lat"]))

def same_site(a, b, max_km=1.5):
    d = km(a, b)
    if d > max_km: return False
    wa, wb = set(words(a["name"])), set(words(b["name"]))
    if not wa or not wb: return d < 0.02
    if wa == wb: return True
    ca, cb = wa - GENERIC, wb - GENERIC
    if not ca or not cb: return False
    diff = wa ^ wb
    if any(w.isdigit() for w in diff) or diff & {"north", "south", "east", "west", "nord", "sud", "est", "oest", "norte", "sur", "este", "oeste", "i", "ii", "iii", "inner", "outer", "n", "s", "e", "w"}: return False
    return ca <= cb or cb <= ca

SIDE_W = {"north", "south", "east", "west", "nord", "sud", "est", "oest", "norte", "sur", "este", "oeste", "i", "ii", "iii", "inner", "outer", "n", "s", "e", "w"}
def sound(w):
    """El esqueleto de una palabra: la primera letra y las consonantes, sin repetir. Barayka y Bareika, Ghozlani y Gozlani, Sha'ab y Shaab."""
    return re.sub(r"(.)\1+", r"\1", w[:1] + re.sub(r"[aeiouyhw]", "", w[1:]))
def own_list(n): return [w for w in words(n) if w not in GENERIC and not w.isdigit()]
def lev(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        nxt = [i]
        for j, y in enumerate(b, 1): nxt.append(min(row[j] + 1, nxt[j - 1] + 1, row[j - 1] + (x != y)))
        row = nxt
    return row[-1]
def alike(a, b, max_km=3):
    """El mismo punto escrito de otra manera: mismas palabras propias por su sonido, a pocas letras, cerca y sin cambiar de lado ni de número."""
    if km(a, b) > max_km: return False
    wa, wb = own_list(a["name"]), own_list(b["name"])
    if not wa or not wb or len(wa) != len(wb) or {sound(w) for w in wa} != {sound(w) for w in wb}: return False
    if not any(len(w) >= 5 and len(sound(w)) >= 3 for w in wa): return False
    xa, xb = set(words(a["name"])), set(words(b["name"]))
    if xa == xb: return False  # el mismo nombre más lejos de lo que une `same_site`: son dos sitios («Diving Spot», «Kormoran»)
    side = lambda x: {w for w in x if w in SIDE_W or re.fullmatch(r"[nsew]{1,3}", w)}
    if side(xa) != side(xb) or {w for w in xa if w.isdigit()} != {w for w in xb if w.isdigit()}: return False
    return lev(" ".join(sorted(wa)), " ".join(sorted(wb))) <= 2

def parse_depth(v):
    if v is None: return None
    s = str(v).lower().replace(",", "."); nums = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", s)]
    if not nums: return None
    m = max(nums)
    if re.search(r"(ft|feet|'|pies)", s): m *= 0.3048
    m = round(m)
    return m if 1 <= m <= 150 else None

def site_type(t):
    v = " ".join([t.get("scuba_diving:type", ""), t.get("type_hint", "")] + [k.split(":")[-1] for k, x in t.items() if k.startswith("scuba_diving:type:") and x == "yes"]).lower()
    if "wreck" in v or t.get("historic") == "wreck" or "wreck" in (t.get("seamark:type") or ""): return "wreck"
    for k, w in (("wall", "wall"), ("cave", "cave"), ("cavern", "cave"), ("cenote", "cave"), ("artificial", "artificial"), ("drift", "drift"), ("reef", "reef"), ("quarry", "lake"), ("lake", "lake"), ("training", "training")):
        if k in v: return w
    if t.get("natural") == "cave_entrance": return "cave"
    if t.get("natural") == "reef" or "reef" in t: return "reef"
    if t.get("natural") in ("water", "spring") or t.get("landuse") == "quarry" or t.get("water") in ("lake", "quarry", "reservoir", "pond"): return "lake"
    return None

def clean_name(n):
    if not n: return None
    n = re.sub(r"\s+", " ", n.split("/")[-1] if n.startswith("Diving ") else n).strip(" -–,;")
    n = re.sub(r"\s*\((buceig|buceo|diving|tauchen|plongée)\)$", "", n, flags=re.I)
    n = re.sub(r"^sites?\s+de\s+plongée\s*(-\s*|de\s+(la\s+|l'\s*)?)?(?=\S)", "", n, flags=re.I).strip(" -–,;")
    if "?" in n or re.fullmatch(r"(good\s+|diving\s+(and|&)\s+)?snork\w+(\s+(spot|reef|point))?", n, re.I): return None
    if len(n) < 2 or not re.search(r"[^\W\d_]{2}", n) or len(n) > 80: return None
    if re.match(r"^[A-Z]{2,6}[-_ ]?\d{3,}\w*$", n) or re.match(r"^Q\d+$", n): return None
    return n

# Natural Earth 1:10 m (dominio público): el de 1:50 m no tiene las islas pequeñas, y San Andrés salía en Nicaragua y Malpelo en Panamá.
# Los territorios sin código van con el país donde se bucea: las bases británicas de Chipre, en Chipre; los bancos del Caribe que administra Colombia, en Colombia.
NO_CODE = {"Kosovo": "XK", "N. Cyprus": "CY", "Somaliland": "SO", "Dhekelia": "CY", "Akrotiri": "CY", "Cyprus U.N. Buffer Zone": "CY", "USNB Guantanamo Bay": "CU", "Bajo Nuevo Bank": "CO", "Serranilla Bank": "CO"}
class Countries:
    def __init__(self):
        self.polys = []; self.grid = collections.defaultdict(list)
        for f in json.load(open(RAW / "ne10" / "ne_10m_admin_0_countries.geojson", encoding="utf8"))["features"]:
            p = f["properties"]; cc = p.get("ISO_A2_EH") or p.get("ISO_A2")
            if not cc or cc == "-99": cc = NO_CODE.get(p["NAME"], "")
            g = f["geometry"]
            for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
                ring = poly[0]; xs = [q[0] for q in ring]; ys = [q[1] for q in ring]
                self.polys.append((min(xs), min(ys), max(xs), max(ys), ring, cc))
                for x, y in ring: self.grid[(math.floor(y), math.floor(x))].append((x, y, cc))
    def inside(self, lat, lon):
        """El país si el punto cae dentro de su silueta; si no (en el agua), cadena vacía."""
        for x0, y0, x1, y1, ring, cc in self.polys:
            if x0 <= lon <= x1 and y0 <= lat <= y1:
                inside = False; j = len(ring) - 1
                for i in range(len(ring)):
                    xi, yi = ring[i]; xj, yj = ring[j]
                    if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: inside = not inside
                    j = i
                if inside: return cc or "?"
        return ""
    def inland_km(self, lat, lon):
        """Cuánto tierra adentro está un punto (0 en el agua): distancia al borde de la silueta que lo contiene, en km."""
        best = None; k = math.cos(math.radians(lat))
        for x0, y0, x1, y1, ring, cc in self.polys:
            if not (x0 <= lon <= x1 and y0 <= lat <= y1): continue
            inside = False; j = len(ring) - 1
            for i in range(len(ring)):
                xi, yi = ring[i]; xj, yj = ring[j]
                if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: inside = not inside
                j = i
            if not inside: continue
            for (ax, ay), (bx, by) in zip(ring, ring[1:]):
                ax, bx, px = (ax - lon) * k, (bx - lon) * k, 0.0; ay, by, py = ay - lat, by - lat, 0.0
                dx, dy = bx - ax, by - ay; t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1)))
                d = math.hypot(ax + t * dx, ay + t * dy) * 111.2
                if best is None or d < best: best = d
        return best or 0
    def at(self, lat, lon):
        for x0, y0, x1, y1, ring, cc in self.polys:
            if x0 <= lon <= x1 and y0 <= lat <= y1:
                inside = False; j = len(ring) - 1
                for i in range(len(ring)):
                    xi, yi = ring[i]; xj, yj = ring[j]
                    if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: inside = not inside
                    j = i
                if inside and cc: return cc
        # en el agua, o en un territorio sin país (las Spratly): el país más cercano
        best = (370, ""); c = {"lat": lat, "lon": lon}
        for r, far in ((4, 370), (9, 1100)):  # mar abierto (el arrecife Mellish, a 600 km de todo): se mira más lejos
            best = (far, "")
            for dy in range(-r, r + 1):
                for dx in range(-r - 1, r + 2):
                    for x, y, cc in self.grid.get((math.floor(lat) + dy, (math.floor(lon) + dx + 180) % 360 - 180), ()):
                        d = km(c, {"lat": y, "lon": x})
                        if d < best[0] and cc: best = (d, cc)
            if best[1]: break
        return best[1]

# De las categorías de buceo de Wikipedia: fuera lo que no es un punto (pueblos, islas enteras, comarcas, mares) y los pecios inalcanzables.
PLACE_KINDS = set("Q66661665 Q515 Q532 Q3957 Q486972 Q317548 Q165 Q23442 Q1402592 Q33837 Q39594 Q852031 Q1549591 Q2264924 Q34038 Q558116 Q204894 Q1322134 Q82794 Q24764 Q491713 Q45776 Q1172599 Q8072 Q393259 Q207524 Q555937 Q1377943 Q503481 Q503269 Q473972 Q46169 Q60773370 Q37989229 Q34918903 Q2006279 Q18618819 Q56809587 Q2616170 Q5162993 Q1761072 Q3191695 Q728904 Q27686 Q200023 Q1501 Q570116 Q2555896 Q3055118 Q188509 Q2630741 Q4853860 Q891854 Q3839081 Q35509 Q39804 Q697196 Q177380 Q150784 Q56061 Q42523 Q8502 Q216851 Q1851368 Q191992 Q491713 Q1785071 Q27686 Q124987021 Q170483".split()) - set("Q35509 Q39804 Q697196 Q170483 Q124987021 Q191992 Q4853860".split())
WRECK_KINDS = set("Q852190 Q428661 Q174736 Q11446 Q2811 Q12859788 Q778129 Q839954 Q697196 Q4818021 Q105999 Q204577 Q182531 Q1229765 Q1051067 Q898771 Q17205 Q178193 Q847478 Q2055880 Q214190 Q161705 Q15888 Q1165999 Q39804 Q1569963 Q14928 Q1121471 Q202527 Q25653 Q4748200 Q473932 Q191826 Q170483 Q4853860".split())
TOO_DEEP = {"wreck of the RMS Titanic", "SS Andrea Doria", "HMS Hermes", "HMS Prince of Wales", "HMS Repulse", "USS Oriskany (planned)", "SS United States", "HMHS Britannic", "USS Atlanta", "Karersee", "Drachenhauchloch", "Uamh an Claonaite", "Nettlebed Cave", "Tianya Haijiao", "SS Carl D. Bradley", "IMO 5289340", "Great Barrier Reef", "Great Southern Reef", "MS Jan Heweliusz disaster", "HMS Hood", "Gunilda", "SS Isaac M. Scott", "SS D.R. Hanna"}
def wiki_sites():
    p = RAW / "wiki-sites.json"
    for i in json.load(open(p, encoding="utf8")) if p.exists() else []:
        cats = [c for c in i["cats"] if c.startswith("en:") or c in ("fr:Site de plongée", "es:Sitios de buceo", "fr:Épave des îles d'Hyères", "fr:Épave de la Côte Vermeille")]
        if not cats or i["name"] in TOO_DEEP or (i["prec"] or 0) > .02 or set(i["kinds"]) & PLACE_KINDS: continue
        if re.search(r"\b(National Park|Marine Reserve|State Park|Conservation Park|Archipelago|Islands?|governorate|Peninsula|Centre|Hotel)\b|^sinking of|^Sistema", i["name"]): continue
        name = re.sub(r"\s*\((ship|barge|shipwreck|\d{4}|ship, \d{4}|Guam)\)$", "", i["name"]); name = re.sub(r"^wreck of the ", "", name)
        yield {**i, "name": name, "type": "wreck" if set(i["kinds"]) & WRECK_KINDS or re.match(r"(SS|HM\w{1,3}|US[SA]\w*|USCGC|MV|USAFS) |Japanese seaplane|Herzogin|L\.R\. Doty|Slava|W\. P\. Thew", name) else {"Q11292": "reef", "Q184358": "reef", "Q35509": "cave", "Q7180402": "cave", "Q23397": "lake", "Q188040": "lake", "Q863454": "shore", "Q124714": "lake"}.get(next(iter(i["kinds"]), "")), "alt": [v for k in ("ca", "es", "fr", "de", "it") if (v := i["labels"].get(k)) and v != name][:3]}

def load():
    """Genera candidatos en orden de fiabilidad."""
    rej = collections.Counter(); S = []
    def add(id, name, lat, lon, tier, src, **kw):
        n = clean_name(name)
        if not n: rej["nombre no válido " + src] += 1; return
        S.append({"id": id, "name": n, "lat": round(float(lat), 5), "lon": round(float(lon), 5), "tier": tier, "src": src, "type": None, "depth": None, "diff": None, "web": None, "wiki": None, "alt": [], **{k: v for k, v in kw.items() if v is not None}})
    manual = RAW / "manual-sites.json"
    if manual.exists():
        for i, m in enumerate(json.load(open(manual, encoding="utf8"))): add(m["id"], m["name"], m["lat"], m["lon"], "dive", "manual", type=m.get("type"), depth=m.get("depth"), web=m.get("ref"), alt=m.get("alt"))
    osm = json.load(open(RAW / "osm-scuba-2026-12-14.json", encoding="utf8"))["elements"]; biz_ids = set(); seen = set()
    for e in osm:
        t = e.get("tags", {}); c = e.get("center", e); id = e["type"][0] + str(e["id"])
        if is_business(t): rej["negocio OSM"] += 1; biz_ids.add(id); continue
        if "lat" not in c: continue
        name = t.get("name") or t.get("name:en")
        if not name: rej["sin nombre OSM"] += 1; continue
        seen.add(id); web = t.get("website") or t.get("url")
        latin = re.search("[a-zA-Z]", unicodedata.normalize("NFKD", name))
        add("o" + id, name if latin else t.get("name:en") or t.get("int_name") or name, c["lat"], c["lon"], "dive", "openstreetmap", type=site_type(t), depth=parse_depth(t.get("scuba_diving:maxdepth") or t.get("scuba_diving:depth") or t.get("maxdepth")),
            diff=t.get("scuba_diving:difficulty"), web=web if web and web.startswith("http") else None, wiki=t.get("wikipedia"), alt=[v for k in ("alt_name", "name:en", "name:ca", "name:es") if (v := t.get(k)) and v != name])
    for c in json.load(open(RAW / "opendiving-commons.json", encoding="utf8")):
        p = c["properties"]; x = p["extensions"]["opendivingcommons"]["source"]; lon, lat = c["geometry"]["coordinates"]
        src = {"wikidata": "wikidata", "noaa-florida-keys-moorings": "noaa-florida-keys", "noaa-thunder-bay-moorings": "noaa-thunder-bay", "fwc-artificial-reefs": "fwc"}.get(x, "commons")
        if is_business({"name": p["name"]}): rej["negocio " + src] += 1; continue
        q = [i["identifier"] for i in p.get("external_ids", []) if i["registry"] == "wikidata"]
        add("w" + q[0] if q else "c" + p["uuid"][:8], p["name"], lat, lon, "dive", src, type={"fwc": "artificial", "noaa-thunder-bay": "wreck"}.get(src), depth=parse_depth(p.get("depth_to")), alt=p.get("other_names"))
    for r in csv.DictReader(open(RAW / "dive-sites-open.csv", encoding="utf8")):  # otra lectura de OpenStreetMap con más etiquetas de buceo
        id = r["id"].removeprefix("osm:")
        if not r["id"].startswith("osm:") or id in seen or id in biz_ids: continue
        if is_business({"name": r["name"]}) or re.search(r"snorkel+ing( spot)?$|\b(divers|scuba|safari|pirates|alphasub|plong[ée]e|buceo)\b|\?", r["name"], re.I): rej["negocio dive-sites-open"] += 1; continue
        seen.add(id); add("o" + id, r["name"], r["lat"], r["lon"], "dive", "openstreetmap", type=r["site_type"] if r["site_type"] in TYPES else None, depth=parse_depth(r["max_depth_m"]), alt=[x for x in r["alt_names"].split(";") if x.strip()][:3])
    for w in wiki_sites(): add("w" + w["q"], w["name"], w["lat"], w["lon"], "dive", "wikidata", type=w["type"], wiki=w["wiki"], alt=w["alt"])
    late = []
    for f in ("sites-osm.csv", "sites-osm-world.csv"):
        for r in csv.DictReader(open(RAW / "thermocline" / f, encoding="utf8")):
            if r["type"] not in ("dive_site", "wreck", "reef", "artificial_reef"): rej["masa de agua sin confirmar"] += 1; continue
            kind, _, num = r["source_id"].partition("/"); id = kind[:1] + num
            if id in seen: continue
            if id in biz_ids or is_business({"name": r["name"]}): rej["negocio Thermocline"] += 1; continue
            seen.add(id); d = parse_depth(r["depth_ft"] + " ft") if r["depth_ft"] else None
            a = ("o" + id, r["name"], r["lat"], r["lon"], "dive" if r["type"] == "dive_site" else "feature", "thermocline")
            k = dict(type={"wreck": "wreck", "reef": "reef", "artificial_reef": "artificial"}.get(r["type"]), depth=d, alt=[x for x in r["other_names"].split("; ") if x])
            if r["type"] == "dive_site": add(*a, **k)
            else: late.append((a, k))
    for r in json.load(open(RAW / "rls-sites.json", encoding="utf8")):
        add("r" + re.sub(r"\W+", "-", r["name"].lower())[:40] + f"{r['lat']:.1f}", r["name"], r["lat"], r["lon"], "survey", "reef-life-survey", n=r["surveys"], approx=1)
    p = RAW / "seasearch-sites.json"
    if p.exists():
        for r in json.load(open(p, encoding="utf8")): add("s" + re.sub(r"\W+", "-", r["name"].lower())[:40] + f"{r['lat']:.1f}", r["name"], r["lat"], r["lon"], "survey", "seasearch", n=None, approx=1)
    p = RAW / "simac-sites.json"
    if p.exists():  # estaciones de arrecife del INVEMAR en Colombia: varias por arrecife, se juntan por el nombre
        for r in json.load(open(p, encoding="utf8")):
            n = simac_name(r["name"])
            if n: add("m" + re.sub(r"\W+", "-", n.lower())[:40] + f"{r['lat']:.2f}", n, r["lat"], r["lon"], "survey", "simac", n=r["days"] or None, approx=None)
    for a, k in late: add(*a, **k)
    return S, rej

def simac_name(raw):
    """«Parque Nacional Natural Tayrona, Bahía Chengue C1, Estación CHE 1» -> «Bahía Chengue». None si no es un arrecife (el emisario de San Andrés)."""
    n = re.sub(r"\s*,?\s*Estación\s.*$", "", raw.replace('""', '"').strip('"'))
    parts = [x.strip() for x in n.split(",") if x.strip() and not x.strip().startswith("al ")]
    if not parts: return None
    n = parts[-1]
    if len(parts) == 1 and parts[0].startswith(("Parque", "Reserva", "Santuario")): return None
    n = re.sub(r"^(Frente a|Noroeste( de)?)\s+", "", n); n = re.sub(r"\s+al (norte|sur) de.*$|\s+-\s+Sector.*$|\s+C\d$|\s+[MS]$|\s+(medio|somero)$|\s+(Norte|Sur)\s+(Externa|Interna)$", "", n)
    n = {"La Ventan": "La Ventana", "Azufrada": "La Azufrada"}.get(n, n); n = n[:1].upper() + n[1:]
    return None if n in ("Emisario",) else n

ALIKE = []  # lo unido por sonar igual, para revisarlo
def merge(S):
    grid = collections.defaultdict(list); out = []; merged = 0
    for s in S:
        g = (math.floor(s["lat"] * 20), math.floor(s["lon"] * 20)); hit = None; r = 1.5 if s["tier"] == "dive" else 3
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                for o in grid[(g[0] + dy, g[1] + dx)]:
                    if same_site(o, s, r) or any(same_site({**o, "name": a}, s, r) for a in o["alt"]): hit = o; break
                    if alike(o, s): hit = o; ALIKE.append((o["id"], s["id"], o["name"], s["name"], o["src"], s["src"], round(km(o, s), 1))); break
                if hit: break
            if hit: break
        if hit:
            merged += 1; hit.setdefault("also", set()).add(s["src"])
            for k in ("type", "depth", "diff", "web", "wiki", "n"):
                if not hit.get(k) and s.get(k): hit[k] = s[k]
            # un censo da la posición redondeada a 1 km; la carta náutica o OSM, la exacta: se queda la exacta
            if hit.get("approx") and not s.get("approx") and s["src"] in PRECISE: hit["lat"], hit["lon"] = s["lat"], s["lon"]; hit.pop("approx")
            if s["name"] != hit["name"] and s["name"] not in hit["alt"]: hit["alt"].append(s["name"])
        else: grid[g].append(s); out.append(s)
    return out, merged

# Wikidata, Wikivoyage y la colección común suelen dar la posición de un artículo, a veces a decenas de km; un pecio con nombre propio no está en dos sitios.
VAGUE = {"wikidata", "wikivoyage", "commons"}; PRECISE = {"openstreetmap", "noaa-florida-keys", "noaa-thunder-bay", "fwc", "thermocline", "manual"}
def own_words(n): return frozenset(w for w in words(n) if w not in GENERIC and not w.isdigit())
def twins(sites, max_km=60):
    """Mismo nombre propio (una palabra de 5 letras o más) con una posición vaga y otra precisa: se queda la precisa."""
    by = collections.defaultdict(list); gone = set(); moved = []; alias = {}
    for s in sites:
        k = own_words(s["name"])
        if k and max(map(len, k)) >= (4 if s["type"] == "wreck" else 5) and s["tier"] in ("dive", "feature"): by[k].append(s)
    for k, group in by.items():
        sure = [s for s in group if s["src"] in PRECISE]
        for v in (s for s in group if s["src"] in VAGUE and s["tier"] == "dive"):
            near = min(sure, key=lambda s: km(s, v), default=None)
            if near and 1.5 < km(near, v) <= max_km:
                moved.append((v["name"], v["src"], near["src"], near["tier"], round(km(near, v), 1)))
                # si lo preciso es solo un accidente de la carta (un pecio o un bajo), el punto de buceo toma su posición
                if near["tier"] == "feature": gone.add(id(near)); v["lat"], v["lon"] = near["lat"], near["lon"]; v.setdefault("also", set()).add(near["src"]); alias[near["id"]] = v["id"]; continue
                gone.add(id(v)); alias[v["id"]] = near["id"]
                near.setdefault("also", set()).add(v["src"])
                for f in ("type", "depth", "wiki", "web"):
                    if not near.get(f) and v.get(f): near[f] = v[f]
                if v["name"] != near["name"] and v["name"] not in near["alt"]: near["alt"].append(v["name"])
    return [s for s in sites if id(s) not in gone], moved, alias

def keep_ids(rows, alias):
    """Un punto que existía y ya no sale (cambió de nombre en la fuente, se fusionó…) sigue llevando a algún sitio: al más cercano a menos
    de 1,5 km. Así una inmersión guardada con su identificador no se queda sin punto. Los alias antiguos se conservan y se encadenan."""
    old = OUT / "sites.json"
    if not old.exists(): return alias
    prev = json.load(open(old, encoding="utf8")); have = {r[0] for r in rows}; out = {**prev.get("alias", {}), **alias}
    grid = collections.defaultdict(list)
    for r in rows: grid[(math.floor(r[2] * 20), math.floor(r[3] * 20))].append(r)
    for r in prev["sites"]:
        if r[0] in have or r[0] in out: continue
        cand = [(km({"lat": r[2], "lon": r[3]}, {"lat": o[2], "lon": o[3]}), o[0], o) for a in (-1, 0, 1) for b in (-1, 0, 1) for o in grid.get((math.floor(r[2] * 20) + a, math.floor(r[3] * 20) + b), [])]
        named = [c for c in cand if c[0] < 3 and r[1] in [c[2][1], *(c[2][10].get("a", []) if len(c[2]) > 10 else [])]]  # el que se lo quedó (lleva su nombre)
        near = min(named or [c for c in cand if c[0] < 1.5], default=None, key=lambda c: c[0])
        if near: out[r[0]] = near[1]
    for k in list(out):
        if k in have: del out[k]; continue  # vuelve a existir
        v, n = out[k], 0
        while v not in have and v in out and n < 6: v, n = out[v], n + 1
        if v in have and v != k: out[k] = v
        else: del out[k]
    print("alias:", len(out), "de ellos nuevos por puntos que ya no salen:", len(set(out) - set(prev.get("alias", {})) - set(alias)))
    return out

DIFF = {"beginner": 1, "easy": 1, "novice": 1, "1": 1, "intermediate": 2, "medium": 2, "moderate": 2, "2": 2, "advanced": 3, "difficult": 3, "hard": 3, "expert": 3, "3": 3}
def main():
    S, rej = load(); n = len(S); sites, merged = merge(S); sites, moved, alias = twins(sites); C = Countries(); ids = collections.Counter(); rows = []
    for m in moved: print("gemelo lejano:", *m)
    alias.update({b: a for a, b, *_ in ALIKE})
    (ROOT / "data/cache/alike.txt").write_text("\n".join(f"{d} km\t{x} [{sx}]\t=\t{y} [{sy}]" for _, _, x, y, sx, sy, d in ALIKE), encoding="utf8"); print("unidos por sonar igual:", len(ALIKE))
    # varios pecios de un artículo con la misma coordenada exacta: es la de la isla o la bahía, no la de cada uno
    same = collections.Counter((s["lat"], s["lon"]) for s in sites if s["src"] in VAGUE)
    for s in sites:
        if s["src"] in VAGUE and same[(s["lat"], s["lon"])] > 1: s["approx"] = 1
    for s in sites:
        ids[s["id"]] += 1
        if ids[s["id"]] > 1: s["id"] += f"_{ids[s['id']]}"
        s["cc"] = C.at(s["lat"], s["lon"])
        x = {k: v for k, v in {"a": s["alt"][:4], "w": s["web"], "k": s["wiki"], "n": s.get("n"), "x": s.get("approx"), "o": sorted(SOURCES.index(a) for a in s.get("also", set()) - {s["src"]})}.items() if v}
        rows.append([s["id"], s["name"], s["lat"], s["lon"], TIERS.index(s["tier"]), TYPES.index(s["type"]) if s["type"] in TYPES else -1, s["cc"], s["depth"] or 0, DIFF.get(str(s["diff"]).lower(), 0), SOURCES.index(s["src"])] + ([x] if x else []))
    OUT.mkdir(parents=True, exist_ok=True)
    alias = keep_ids(rows, alias)
    (OUT / "sites.json").write_text(json.dumps({"v": "2026-12-14", "sources": SOURCES, "tiers": TIERS, "types": TYPES, "sites": rows, "alias": alias}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    rep = {"candidatos": n, "fusionados": merged, "gemelos_lejanos": len(moved), "total": len(rows), "por_nivel": collections.Counter(s["tier"] for s in sites), "por_fuente": collections.Counter(s["src"] for s in sites), "descartados": rej, "con_profundidad": sum(1 for r in rows if r[7]), "con_tipo": sum(1 for r in rows if r[5] >= 0), "paises": len({s["cc"] for s in sites}), "top_paises": collections.Counter(s["cc"] for s in sites if s["tier"] != "feature").most_common(25)}
    (ROOT / "data/report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf8"); print(json.dumps(rep, ensure_ascii=False, indent=1))
if __name__ == "__main__": main()
