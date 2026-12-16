"""Poblaciones cerca de los puntos de buceo, para poder decir «Canyon · Dahab» y buscar por población.
Fuente: GeoNames (CC BY 4.0), cities1000 y admin1CodesASCII, bajados a data/cache/geonames:
  https://download.geonames.org/export/dump/cities1000.zip  https://download.geonames.org/export/dump/admin1CodesASCII.txt
Salida: public/data/towns.json = {"r": [región…], "t": [[nombre, región, lat, lon, población], …], "l": [[ca, es] o 0, …]} (ver fetch_region_names.py). Solo biblioteca estándar."""
import json, math, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]; GN = ROOT / "data/cache/geonames"; OUT = ROOT / "public/data"
REACH = 30  # km: más allá, el punto no es «de» esa población

def sites():
    for f in ("sites.json", "extra.json", "diveboard.json"):
        p = OUT / f
        if not p.exists(): continue
        for r in json.loads(p.read_text(encoding="utf8"))["sites"]: yield r[2], r[3]

def km(a, b, c, d):
    x = math.radians(d - b) * math.cos(math.radians((a + c) / 2)); y = math.radians(c - a); return 6371 * math.hypot(x, y)
score = lambda k, pop: k - 4 * math.log10(pop + 10)

def main():
    cell = lambda a, b: (math.floor(a * 4), math.floor(b * 4))  # casillas de 0,25°
    near = set()
    for lat, lon in sites():
        y, x = cell(lat, lon)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1): near.add((y + a, x + b))
    adm = {}
    for line in open(GN / "admin1CodesASCII.txt", encoding="utf8"):
        k, name, ascii_, _ = line.rstrip("\n").split("\t"); adm[k] = name
    regions, towns = {}, []
    for line in open(GN / "cities1000.txt", encoding="utf8"):
        f = line.rstrip("\n").split("\t"); lat, lon = float(f[4]), float(f[5])
        if cell(lat, lon) not in near or f[6] != "P" or f[7] in ("PPLX", "PPLH", "PPLQ", "PPLW"): continue
        r = adm.get(f"{f[8]}.{f[10]}", "")
        towns.append([f[1], regions.setdefault(r, len(regions)), round(lat, 3), round(lon, 3), int(f[14] or 0)])
    # cada punto se queda con la mejor: cerca y, a igual distancia, la más grande (la misma cuenta que en `towns.ts`)
    grid = {}
    for i, t in enumerate(towns): grid.setdefault(cell(t[2], t[3]), []).append(i)
    keep = set()
    for lat, lon in sites():
        y, x = cell(lat, lon); best, bv = None, 1e9
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for i in grid.get((y + a, x + b), ()):
                    t = towns[i]; k = km(lat, lon, t[2], t[3])
                    if k > REACH: continue
                    if k <= 12 and t[4] >= 20000: keep.add(i)  # las grandes cercanas, para buscar por ellas
                    v = score(k, t[4])
                    if v < bv: best, bv = i, v
        if best is not None: keep.add(best)
    towns = [towns[i] for i in sorted(keep)]; used = sorted({t[1] for t in towns}); ri = {r: n for n, r in enumerate(used)}
    names = list(regions)
    for t in towns: t[1] = ri[t[1]]
    out = {"r": [names[r] for r in used], "t": towns}
    from fetch_region_names import attach; attach(out)  # los nombres en catalán y castellano, si ya se bajaron
    (OUT / "towns.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print("poblaciones", len(towns), "regiones", len(regions), (OUT / "towns.json").stat().st_size // 1024, "KB")

if __name__ == "__main__": main()
