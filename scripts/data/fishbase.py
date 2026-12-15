"""FishBase y SeaLifeBase (CC BY-NC 4.0) -> data/cache/fishbase.json: nombres comunes y datos básicos de cada especie.

Tablas en parquet de la copia abierta de rfishbase (Source Cooperative), bajadas a data/cache/fishbase/{fb,slb}/:
  https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/cboettig/fishbase/{fb,slb}/v26.06/parquet/{comnames,species,stocks}.parquet
Necesita pyarrow. build_fauna.py lo usa para los nombres que faltan y para el dorso de los cromos."""
import collections, json, pathlib, re
import pyarrow.parquet as pq
ROOT = pathlib.Path(__file__).resolve().parents[2]; SRC = ROOT / "data/cache/fishbase"; OUT = ROOT / "data/cache/fishbase.json"
# Lista Roja de la UICN tal como la escribe FishBase -> código corto
IUCN = {"least concern": "LC", "near threatened": "NT", "vulnerable": "VU", "endangered": "EN", "critically endangered": "CR", "data deficient": "DD", "extinct in the wild": "EW", "extinct": "EX", "not evaluated": "NE"}
ZONE = {"reef-associated": "reef", "demersal": "bottom", "benthopelagic": "bottom", "bathydemersal": "deep", "bathypelagic": "deep", "pelagic-oceanic": "open", "pelagic-neritic": "open", "pelagic": "open", "sessile": "bottom", "benthic": "bottom"}

def table(server, name, cols):
    p = SRC / server / f"{name}.parquet"
    have = set(pq.read_schema(p).names)
    return pq.read_table(p, columns=[c for c in cols if c in have]).to_pylist()

def pick(rows, spain):
    """El nombre de España si lo hay; si no, el más repetido entre países; a igualdad, el más corto."""
    rows = [r for r in rows if not r.get("Misspelling") and r["ComName"] and len(r["ComName"]) <= 60]
    if not rows: return None
    here = [r["ComName"] for r in rows if str(r.get("C_Code")) == spain]
    n = collections.Counter(r["ComName"].strip() for r in rows)
    best = min(here or n, key=lambda x: (-(n[x] + 100 * (x in here)), len(x)))
    return best.strip()[:1].upper() + best.strip()[1:]

def main():
    out = {}
    for server in ("slb", "fb"):  # FishBase después: manda en los peces
        sp = {r["SpecCode"]: r for r in table(server, "species", ["SpecCode", "Genus", "Species", "FBname", "Length", "LTypeMaxM", "CommonLength", "Weight", "DepthRangeShallow", "DepthRangeDeep", "DepthRangeComShallow", "DepthRangeComDeep", "Fresh", "Brack", "Saltwater", "DemersPelag", "Dangerous", "LongevityWild"])}
        names = collections.defaultdict(lambda: collections.defaultdict(list))
        for r in table(server, "comnames", ["ComName", "SpecCode", "Language", "C_Code", "Misspelling"]):
            if r["Language"] in ("Catalan", "Spanish"): names[r["SpecCode"]][r["Language"]].append(r)
        iucn = {}
        for r in table(server, "stocks", ["SpecCode", "Level", "IUCN_Code"]):
            v = str(r.get("IUCN_Code") or "").strip(); c = v if v in ("LC", "NT", "VU", "EN", "CR", "DD", "EW", "EX") else "NT" if v == "LR/nt" else IUCN.get(v.lower())
            if c and (r["SpecCode"] not in iucn or str(r.get("Level")).lower() == "species in general"): iucn[r["SpecCode"]] = c
        for code, s in sp.items():
            sci = f"{s['Genus']} {s['Species']}".strip()
            if not s["Genus"] or not s["Species"]: continue
            o = {"db": server, "id": code}
            if (ca := pick(names[code]["Catalan"], "724")): o["ca"] = ca
            if (es := pick(names[code]["Spanish"], "724")): o["es"] = es
            if s.get("FBname"): o["en"] = s["FBname"].strip()
            num = lambda k: float(s[k]) if s.get(k) not in (None, "", 0) else None
            if (L := num("Length")): o["len"] = round(L, 1); o["lt"] = (s.get("LTypeMaxM") or "").strip() or None
            if (w := num("Weight")) and w >= 1000: o["kg"] = round(w / 1000, 1)
            a, b = num("DepthRangeShallow"), num("DepthRangeDeep")
            if b: o["depth"] = [int(a or 0), int(b)]
            if (lw := num("LongevityWild")): o["age"] = round(lw)
            o["water"] = "".join(k for k, f in (("s", "Saltwater"), ("b", "Brack"), ("f", "Fresh")) if s.get(f) in (-1, 1, True))
            if (z := ZONE.get(str(s.get("DemersPelag") or "").lower())): o["zone"] = z
            d = str(s.get("Dangerous") or "").lower()
            if re.search(r"venom|poison|traumatogenic|ciguatera|reports of", d): o["risk"] = "venom" if "venom" in d else "poison" if re.search(r"poison|ciguatera", d) else "bite"
            if code in iucn: o["iucn"] = iucn[code]
            out[sci] = o
        print(server, len(sp), "especies")
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(len(out), "en total;", sum("ca" in o for o in out.values()), "con catalán,", sum("es" in o for o in out.values()), "con castellano")

if __name__ == "__main__": main()
