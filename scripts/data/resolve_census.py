"""Las especies de los censos (Reef Life Survey y Seasearch) que no están en la caché de iNaturalist: se buscan por nombre científico.
Muchas son sinónimos (Carangoides ferdau ahora es Caranx ferdau): iNaturalist devuelve el taxón vigente.
Salida: data/cache/census-taxa.json {binomio: [id, nombre vigente, antepasados, foto, licencia, autoría] o 0 si no se encuentra}."""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fetch_fauna import CACHE, ROOT, get
OUT = ROOT / "data/cache/census-taxa.json"

def main():
    known = {s[2] for f in CACHE.glob("*.json") for s in json.loads(f.read_text(encoding="utf8"))["sp"]}
    done = json.loads(OUT.read_text(encoding="utf8")) if OUT.exists() else {}
    files = [ROOT / "data/cache" / f for f in ("rls-fauna.json", "seasearch-fauna.json") if (ROOT / "data/cache" / f).exists()]
    want = sorted({x for f in files for c in json.loads(f.read_text(encoding="utf8")) for x in c["sp"]} - known - set(done))
    print("por buscar", len(want), flush=True)
    for k, name in enumerate(want):
        d = get("taxa", q=name, rank="species", per_page=5, is_active="true") or {}
        hit = next((t for t in d.get("results", []) if name.lower() in (t.get("name", "").lower(), (t.get("matched_term") or "").lower())), None)
        p = (hit or {}).get("default_photo") or {}
        done[name] = [hit["id"], hit["name"], hit.get("ancestor_ids", []), p.get("square_url"), p.get("license_code"), p.get("attribution")] if hit else 0
        if k % 50 == 0: OUT.write_text(json.dumps(done, ensure_ascii=False), encoding="utf8"); print(k, len(want), flush=True)
    OUT.write_text(json.dumps(done, ensure_ascii=False), encoding="utf8")
    print("encontradas", sum(1 for v in done.values() if v), "de", len(done))

if __name__ == "__main__": main()
