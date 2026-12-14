"""Guías de buceo de Wikivoyage (CC BY-SA): nombre y posición de cada punto descrito. -> data/raw/wikivoyage-sites.json"""
import collections, json, pathlib, re, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
def api(lang, **p):
    r = urllib.request.Request(f"https://{lang}.wikivoyage.org/w/api.php?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "maxlag": 5, **p}), headers={"User-Agent": "dive-map-builder/1.0"})
    for t in range(6):
        time.sleep(3)
        try:
            d = json.load(urllib.request.urlopen(r, timeout=60))
            if "error" not in d: return d
            wait = 15
        except urllib.error.HTTPError as e: wait = int(e.headers.get("Retry-After") or 60)
        time.sleep(wait)
    raise SystemExit("Wikivoyage no responde")
num = lambda x: float(x) if re.fullmatch(r"-?\d{1,3}(\.\d+)?", x.strip()) else None
LIST = re.compile(r"\{\{\s*(marker|listing|see|do|vcard)\s*((?:\|[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)+)\}\}", re.S | re.I)
BAD = re.compile(r"\b(slipway|aquarium|harbour entrance|parking|hospital|airport|hotel|resort|lodge|shop|scuba|divers?|diving (cent|school|college)\w*|charters?|club|restaurant|camp\w*|launch|chamber|museum|boat ramp|marina)\b", re.I)
out = []
for lang, queries in {"en": ['intitle:"Diving"', 'insource:"dive site" insource:"marker"'], "de": ['intitle:"Tauchen"', 'insource:"Tauchplatz"'], "fr": ['intitle:"plongée"'], "it": ['intitle:"immersioni"'], "es": ['intitle:"buceo"']}.items():
    titles = []
    for q in queries:
        off = 0
        while off is not None and off < 1000:
            d = api(lang, action="query", list="search", srsearch=q, srlimit=200, sroffset=off); titles += [x["title"] for x in d["query"]["search"]]; off = d.get("continue", {}).get("sroffset")
    titles = list(dict.fromkeys(titles)); n0 = len(out)
    for k in range(0, len(titles), 40):
        for pg in api(lang, action="query", titles="|".join(titles[k:k + 40]), prop="revisions", rvprop="content", rvslots="main")["query"]["pages"]:
            if "revisions" not in pg: continue
            t, w = pg["title"], pg["revisions"][0]["slots"]["main"]["content"]; guide = bool(re.search(r"^(Diving|Tauchen|Plong|Immersion|Buceo)", t))
            g = re.search(r"\{\{geo\|([-\d.]+)\|([-\d.]+)", w)
            if guide and "/" in t and g and num(g[1]) is not None and num(g[2]) is not None and not BAD.search(t.split("/")[-1]): out.append({"name": t.split("/")[-1], "lat": num(g[1]), "lon": num(g[2]), "page": f"{lang}:{t}", "own": 1})
            for m in LIST.finditer(w):
                a = {x.split("=", 1)[0].strip().lower(): x.split("=", 1)[1].strip() for x in re.split(r"\|(?![^\[]*\]\])", m[2]) if "=" in x}
                name = re.sub(r"'{2,}|<[^>]+>|\[\[([^|\]]*\|)?|\]\]", "", a.get("name", "")).strip(); lat, lon = num(a.get("lat", "")), num(a.get("long", ""))
                if not name or lat is None or lon is None or BAD.search(name): continue
                line = w[w.rfind("\n", 0, m.start()) + 1:m.end()]; head = re.findall(r"^=+\s*(.*?)\s*=+\s*$", w[:m.start()], re.M)
                dive = re.search(r"dive ?sites?|wreck|reef|pinnacle|tauchpl|tauchgebiet|wrack|riff", " ".join(head[-3:]) + " " + a.get("type", ""), re.I)
                if (guide and dive) or (not guide and head and re.search(r"dive ?sites?|tauchpl", " ".join(head[-2:]), re.I)): out.append({"name": name, "lat": lat, "lon": lon, "page": f"{lang}:{t}", "head": head[-1] if head else ""})
    print(lang, len(titles), "páginas;", len(out) - n0, flush=True)
seen, rows = set(), []
for s in out:
    k = (s["name"].lower(), round(s["lat"], 3), round(s["lon"], 3))
    if k not in seen: seen.add(k); rows.append(s)
(ROOT / "data/raw/wikivoyage-sites.json").write_text(json.dumps(rows, ensure_ascii=False, indent=0), encoding="utf8"); print(len(rows), collections.Counter(r["page"].split("/")[0] for r in rows).most_common(40))
