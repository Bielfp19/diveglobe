"""Puntos de buceo país por país: recorre las categorías de buceo de varias Wikipedias y toma nombre y posición de Wikidata (CC0)."""
import json, pathlib, re, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]; UA = {"User-Agent": "dive-map-builder/1.0"}
ROOTS = {"en": ["Category:Underwater diving sites", "Category:Underwater diving sites by country", "Category:Wreck diving sites", "Category:Reef diving regions"],
         "fr": ["Catégorie:Site de plongée"], "de": ["Kategorie:Tauchgewässer", "Kategorie:Tauchplatz"], "es": ["Categoría:Sitios de buceo"], "it": ["Categoria:Siti di immersione"], "pl": ["Kategoria:Miejsca nurkowe"]}
SKIP = re.compile(r"people|divers$|personn|organi|compan|film|equipment|books|accident|deaths|images|stubs", re.I)

def get(host, **p):
    r = urllib.request.Request(f"https://{host}/w/api.php?" + urllib.parse.urlencode({"format": "json", "maxlag": 5, **p}), headers=UA)
    for t in range(6):
        time.sleep(1.5 if "wikipedia" in host else 5)
        try:
            d = json.load(urllib.request.urlopen(r, timeout=60))
            if "error" not in d: return d
            wait = 20
        except urllib.error.HTTPError as e: wait = int(e.headers.get("Retry-After") or 60)
        except Exception as e: print("reintento", e, flush=True); wait = 15
        time.sleep(wait)
    raise SystemExit(f"{host} no responde")

items = {}
for lang, roots in ROOTS.items():
    host, seen, todo = f"{lang}.wikipedia.org", set(), [(r, 0, "") for r in roots]
    while todo:
        cat, depth, _ = todo.pop(0)
        if cat in seen: continue
        seen.add(cat); cont = {}
        while True:
            d = get(host, action="query", generator="categorymembers", gcmtitle=cat, gcmlimit=200, gcmtype="page|subcat", prop="pageprops", ppprop="wikibase_item", **cont)
            for pg in d.get("query", {}).get("pages", {}).values():
                if pg["ns"] == 14:
                    if depth < 4 and not SKIP.search(pg["title"]): todo.append((pg["title"], depth + 1, cat))
                elif q := pg.get("pageprops", {}).get("wikibase_item"): items.setdefault(q, set()).add(f"{lang}:{cat.split(':', 1)[1]}")
            if "continue" not in d: break
            cont = d["continue"]
    print(lang, len(seen), "categorías;", len(items), "artículos", flush=True)
out, ids = [], sorted(items)
for k in range(0, len(ids), 50):
    for i, e in get("www.wikidata.org", action="wbgetentities", ids="|".join(ids[k:k + 50]), props="claims|labels|sitelinks", languages="en|es|ca|fr|de|it|pl")["entities"].items():
        c = e.get("claims", {}); v = c.get("P625", [{}])[0].get("mainsnak", {}).get("datavalue", {}).get("value")
        L = {a: b["value"] for a, b in e.get("labels", {}).items()}
        if not v or not L: continue
        kinds = [x["mainsnak"]["datavalue"]["value"]["id"] for x in c.get("P31", []) if "datavalue" in x["mainsnak"]]
        w = next((f"{l}:{e['sitelinks'][l + 'wiki']['title']}" for l in ("es", "en", "fr", "de", "it", "pl") if l + "wiki" in e.get("sitelinks", {})), None)
        out.append({"q": i, "name": L.get("en") or next(iter(L.values())), "labels": L, "lat": round(v["latitude"], 5), "lon": round(v["longitude"], 5), "prec": v.get("precision"), "kinds": kinds, "cats": sorted(items[i])[:6], "wiki": w})
    print(k, len(ids), flush=True)
(ROOT / "data/raw/wiki-sites.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf8"); print("hecho", len(out))
