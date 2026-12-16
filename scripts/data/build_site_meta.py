"""País y región de cada punto público, para que el servidor cuente países y zonas en los puntos (tabla public.site_meta).
La región es la de la población más cercana a menos de 30 km (GeoNames, la misma cuenta que src/lib/towns.ts); los identificadores
antiguos (alias) llevan los datos del punto que los sustituye.
Salida: data/cache/site_meta.sql (vacía la tabla y la vuelve a llenar). Para cargarla:
  npx supabase db query --remote=<proyecto> -f data/cache/site_meta.sql"""
import json, math, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]; DATA = ROOT / "public/data"; REACH = 30

def km(a, b, c, d):
    p = math.radians
    return 12742 * math.asin(math.sqrt(math.sin(p(c - a) / 2) ** 2 + math.cos(p(a)) * math.cos(p(c)) * math.sin(p(d - b) / 2) ** 2))

def main():
    towns = json.loads((DATA / "towns.json").read_text(encoding="utf8")); grid = {}
    for i, t in enumerate(towns["t"]): grid.setdefault((math.floor(t[2] * 4), math.floor(t[3] * 4)), []).append(i)
    def region(lat, lon):
        best, bv, y, x = -1, math.inf, math.floor(lat * 4), math.floor(lon * 4)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for i in grid.get((y + a, x + b), []):
                    t = towns["t"][i]; k = km(lat, lon, t[2], t[3])
                    if k > REACH: continue
                    v = k - 4 * math.log10(t[4] + 10)
                    if v < bv: bv, best = v, i
        return towns["r"][towns["t"][best][1]] if best >= 0 else ""
    out = {}
    for f in ("sites", "extra"):
        d = json.loads((DATA / f"{f}.json").read_text(encoding="utf8"))
        for r in d["sites"]: out[r[0]] = (r[6] or "", region(r[2], r[3]))
        for old, new in (d.get("alias") or {}).items():
            if new in out and old not in out: out[old] = out[new]
    q = lambda s: "'" + s.replace("'", "''") + "'"
    rows = sorted(out.items()); lines = ["begin;", "delete from public.site_meta;"]
    for k in range(0, len(rows), 1000):
        lines.append("insert into public.site_meta (id, cc, region) values " + ",".join(f"({q(i)},{q(cc[:2])},{q(rg[:120])})" for i, (cc, rg) in rows[k:k + 1000]) + ";")
    lines.append("commit;")
    (ROOT / "data/cache/site_meta.sql").write_text("\n".join(lines) + "\n", encoding="utf8")
    print("puntos", len(rows), "con región", sum(1 for _, (_, r) in rows if r), "con país", sum(1 for _, (c, _) in rows if c))

if __name__ == "__main__": main()
