"""data/cache/diveboard-sites.json (GBIF) -> public/data/diveboard.json. Archivo aparte por su licencia CC BY-NC 4.0."""
import collections, hashlib, json, pathlib, re
from build_sites import Countries, clean_name, is_business, same_site
ROOT = pathlib.Path(__file__).resolve().parents[2]

def tidy(n):
    n = re.sub(r"(?<=[a-z])(['’])([A-Z])\b(?=\s|$)", lambda m: m[1] + m[2].lower(), n)  # Tracey'S -> Tracey's
    n = re.sub(r"\b(Ii|Iii|Iv|Vi|Vii|Uss|Hms|Htms|Ss|Usat|Usts)\b", lambda m: m[0].upper(), n)
    n = clean_name(re.sub(r"\s{2,}", " ", n)); return n and n[:1].upper() + n[1:]

def main():
    C, grid, out = Countries(), collections.defaultdict(list), []
    raw = [o for o in json.load(open(ROOT / "data/cache/diveboard-sites.json", encoding="utf8")) if o["lat"] or o["lon"]]
    for o in sorted(raw, key=lambda o: (-o["n"], o["name"], o["lat"])):
        name, lat, lon = tidy(o["name"]), round(o["lat"], 5), round(o["lon"], 5)
        if not name or re.match(r"unnamed|unknown|no name|test\b", name, re.I) or is_business({"name": name}): continue
        s = {"name": name, "lat": lat, "lon": lon, "sp": collections.Counter(o["sp"]), "days": set(o["days"]), "cc": o["cc"]}
        g = (int(lat // .05), int(lon // .05))
        hit = next((o for a in (-1, 0, 1) for b in (-1, 0, 1) for o in grid[(g[0] + a, g[1] + b)] if same_site(o, s, 1.5)), None)
        if hit: hit["sp"] += s["sp"]; hit["days"] |= s["days"]; continue
        if s["cc"] in (None, "ZZ"): s["cc"] = C.at(lat, lon)
        grid[g].append(s); out.append(s)
    rows = [["d" + hashlib.sha1(f"{s['name']}|{s['lat']}|{s['lon']}".encode()).hexdigest()[:9], s["name"], s["lat"], s["lon"], s["cc"], max(1, len(s["days"])), s["sp"].most_common(60)] for s in out]
    assert len({r[0] for r in rows}) == len(rows)
    (ROOT / "public/data/diveboard.json").write_text(json.dumps({"licence": "CC BY-NC 4.0, Diveboard via GBIF", "sites": rows}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(len(raw), "lugares ->", len(rows), collections.Counter(r[4] for r in rows).most_common(12))
if __name__ == "__main__": main()
