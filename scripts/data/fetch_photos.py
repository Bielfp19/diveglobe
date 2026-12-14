"""Foto con licencia abierta para los cromos épicos y legendarios cuya foto principal en iNaturalist es de todos los derechos reservados.
   Primero las demás fotos de la ficha del animal; si ninguna vale, la observación abierta más votada. Salida: data/raw/photos.json"""
import json, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / "data/raw/photos.json"; API = "https://api.inaturalist.org/v1/"
OPEN = {"cc0", "cc-by", "cc-by-nc", "cc-by-sa", "cc-by-nc-sa"}

def get(path):
    time.sleep(1.5)
    with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "dive-map/1.0"}), timeout=60) as r: return json.load(r)

def good(p): return p and p.get("license_code") in OPEN and "inaturalist-open-data" in (p.get("url") or "")

def main():
    rows = json.loads((ROOT / "public/data/species.json").read_text("utf-8")); have = json.loads(OUT.read_text("utf-8")) if OUT.exists() else {}
    want = [(i, r[0]) for i, r in rows.items() if r[7] > 2 and not r[5] and i not in have]; print(len(want), "por buscar")
    for i, sci in want:
        photos = [x["photo"] for x in get(f"taxa/{i}")["results"][0].get("taxon_photos", [])]; p = next((x for x in photos if good(x)), None)
        if not p:
            q = urllib.parse.urlencode({"taxon_id": i, "photo_license": ",".join(sorted(OPEN)), "quality_grade": "research", "order_by": "votes", "per_page": 10})
            p = next((x for o in get("observations?" + q)["results"] for x in o["photos"] if good(x)), None)
        if p: have[i] = [p["url"].replace("/medium.", "/square."), p["license_code"], p["attribution"]]
        print(sci, "sí" if p else "NO", flush=True); OUT.write_text(json.dumps(have, ensure_ascii=False, indent=0), "utf-8")

if __name__ == "__main__": main()
