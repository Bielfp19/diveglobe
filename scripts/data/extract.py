"""Reduce las descargas grandes a ficheros pequeños y versionables en data/raw.
Uso: python extract.py <carpeta de descargas>"""
import collections, csv, glob, io, json, pathlib, re, sys, zipfile
ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = pathlib.Path(sys.argv[1]); RAW = ROOT / "data/raw"
csv.field_size_limit(10**8)

def dump(name, data):
    (RAW / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8"); print(name, len(data))

z = zipfile.ZipFile(SRC / "dl/thermo/t.zip")
for f in ("sites-osm.csv", "sites-osm-world.csv", "LICENSE.txt"):
    (RAW / "thermocline" / f).write_bytes(z.read(f))

commons = []
for f in glob.glob(str(SRC / "repos/opendiving-commons/sites/*/*.geojson")):
    commons.append(json.load(open(f, encoding="utf8")))
dump("opendiving-commons.json", commons)

# Reef Life Survey: el TSV no trae cabecera; se localizan las columnas con meta.xml
z = zipfile.ZipFile(SRC / "dl/rls/rls.zip")
idx = {m[1].split("/")[-1]: int(m[0]) for m in re.findall(r'index="(\d+)"\s+term="([^"]+)"', z.read("meta.xml").decode("utf8"))}
need = ["locality", "decimalLatitude", "decimalLongitude", "country", "eventDate", "scientificName"]
print({k: idx.get(k) for k in need})
sites = {}
for row in csv.reader(io.TextIOWrapper(z.open("occurrence.tsv"), "utf8"), delimiter="\t"):
    g = lambda k: row[idx[k]]
    if not g("locality") or not g("decimalLatitude"): continue
    s = sites.setdefault((g("locality"), g("country")), {"pts": collections.Counter(), "dates": set(), "sp": collections.Counter()})
    s["pts"][(float(g("decimalLatitude")), float(g("decimalLongitude")))] += 1
    s["dates"].add(g("eventDate")[:10]); s["sp"][g("scientificName")] += 1
rls = []
for (name, country), s in sites.items():
    (lat, lon), _ = s["pts"].most_common(1)[0]
    rls.append({"name": name, "country": country, "lat": lat, "lon": lon, "surveys": len(s["dates"]), "species": len(s["sp"])})
dump("rls-sites.json", rls)

# Diveboard (CC BY-NC): lugar + especies avistadas
occ = json.load(open(SRC / "dl/diveboard/occ.json"))
places = {}
for o in occ:
    if not o["locality"] or o["decimalLatitude"] is None: continue
    p = places.setdefault((o["locality"].strip(), round(o["decimalLatitude"], 3), round(o["decimalLongitude"], 3)), {"cc": o["countryCode"], "sp": collections.Counter(), "dives": set()})
    if o["species"]: p["sp"][o["species"]] += 1
    p["dives"].add((o["eventDate"] or "")[:10])
dump("diveboard-sites.json", [{"name": k[0], "lat": k[1], "lon": k[2], "cc": v["cc"], "days": len(v["dives"]), "sp": v["sp"].most_common(60)} for k, v in places.items()])
