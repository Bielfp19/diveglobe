"""Foto con licencia abierta para los cromos épicos y legendarios cuya foto principal en iNaturalist es de todos los derechos reservados.
   Primero las demás fotos de la ficha del animal; si ninguna vale, la observación abierta más votada. Salida: data/raw/photos.json"""
import json, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / "data/raw/photos.json"; API = "https://api.inaturalist.org/v1/"
OPEN = {"cc0", "cc-by", "cc-by-nc", "cc-by-sa", "cc-by-nc-sa"}

def get(path):
    for t in range(6):
        time.sleep(1.5)
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "Mozilla/5.0 (compatible; DiveGlobe)"}), timeout=60) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504): raise
            time.sleep(int(e.headers.get("Retry-After") or 20 * (t + 1)))
        except (urllib.error.URLError, TimeoutError) as e: print("reintento", e, flush=True); time.sleep(15 * (t + 1))
    raise RuntimeError("iNaturalist no responde: " + path)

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

def everyone():
    """Todos los que siguen sin foto abierta, de los más raros y más vistos a los demás. Primero las fotos de la ficha, de 30 en 30;
    a los que no tienen ninguna abierta, la observación abierta más votada, uno a uno. Reanudable."""
    rows = json.loads((ROOT / "public/data/species.json").read_text("utf-8")); have = json.loads(OUT.read_text("utf-8")) if OUT.exists() else {}
    cells = json.loads((ROOT / "public/data/species-cells.json").read_text("utf-8"))["sp"]; tried = ROOT / "data/cache/photos-tried.json"
    done = set(json.loads(tried.read_text("utf-8"))) if tried.exists() else set()
    want = sorted((i for i, r in rows.items() if not r[5] and i not in have and i not in done), key=lambda i: (-rows[i][7], -len(cells.get(i, []))))
    print(len(want), "por buscar", flush=True); left = []
    for k in range(0, len(want), 30):
        part = want[k:k + 30]
        for t in get("taxa/" + ",".join(part) + "?per_page=30")["results"]:
            p = next((x["photo"] for x in t.get("taxon_photos", []) if good(x["photo"])), None)
            if p: have[str(t["id"])] = [p["url"].replace("/medium.", "/square.").replace("/original.", "/square."), p["license_code"], p["attribution"]]
        left += [i for i in part if i not in have]
        OUT.write_text(json.dumps(have, ensure_ascii=False, indent=0), "utf-8"); print("fichas", k + len(part), "/", len(want), "con foto", len(have), flush=True)
    for n, i in enumerate(left):
        q = urllib.parse.urlencode({"taxon_id": i, "photo_license": ",".join(sorted(OPEN)), "quality_grade": "research", "order_by": "votes", "per_page": 10})
        try: p = next((x for o in get("observations?" + q)["results"] for x in o["photos"] if good(x)), None)
        except Exception as e: print("falla", i, e, flush=True); continue
        if p: have[i] = [p["url"].replace("/medium.", "/square.").replace("/original.", "/square."), p["license_code"], p["attribution"]]
        done.add(i)
        if n % 20 == 0 or p: OUT.write_text(json.dumps(have, ensure_ascii=False, indent=0), "utf-8"); tried.write_text(json.dumps(sorted(done)), "utf-8")
        if n % 50 == 0: print("observaciones", n, "/", len(left), "con foto", len(have), flush=True)
    OUT.write_text(json.dumps(have, ensure_ascii=False, indent=0), "utf-8"); tried.write_text(json.dumps(sorted(done)), "utf-8"); print("hecho", len(have), flush=True)

if __name__ == "__main__":
    import sys
    everyone() if "--all" in sys.argv else main()
