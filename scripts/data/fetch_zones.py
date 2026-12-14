"""Zonas de buceo conocidas para el buscador. Posición y nombres: Wikidata (CC0).
La posición esperada solo sirve para descartar homónimos: se acepta el resultado a menos de `km`."""
import json, math, pathlib, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
UA = {"User-Agent": "dive-map-builder/1.0"}
# nombre para buscar | lat | lon | zoom
ZONES = """Medes Islands|42.05|3.22|13
Cap de Creus|42.32|3.32|11
Formigues Islands|41.86|3.18|12
L'Escala|42.12|3.13|11
L'Estartit|42.05|3.2|12
Costa Brava|41.9|3.1|9
Columbretes Islands|39.9|0.68|12
Tabarca|38.17|-0.47|12
Cabo de Palos|37.63|-0.69|12
Cabo de Gata|36.75|-2.2|10
La Herradura|36.73|-3.74|12
Tarifa|36.01|-5.6|12
Cabrera Archipelago|39.14|2.94|11
Mallorca|39.6|3.0|8
Menorca|39.97|4.08|9
Ibiza|38.98|1.43|9
Formentera|38.7|1.45|10
El Hierro|27.75|-18.0|10
La Restinga|27.64|-17.98|12
Lanzarote|29.04|-13.63|9
Fuerteventura|28.36|-14.0|8
Tenerife|28.27|-16.6|9
Gran Canaria|27.96|-15.6|9
La Palma|28.66|-17.86|9
Cíes Islands|42.22|-8.9|12
Berlengas|39.41|-9.51|12
Azores|38.5|-28.0|6
Santa Maria Island|36.97|-25.1|10
Madeira|32.75|-17.0|9
Port-Cros National Park|43.0|6.4|11
Calanques National Park|43.2|5.45|10
Lavezzi Islands|41.34|9.25|11
Corsica|42.0|9.0|7
Sardinia|40.0|9.0|7
Ustica|38.71|13.18|11
Lampedusa|35.5|12.6|11
Portofino|44.3|9.2|11
Giglio Island|42.36|10.9|11
Malta|35.9|14.45|10
Gozo|36.05|14.25|11
Comino|36.01|14.34|13
Vis|43.04|16.15|10
Kornati|43.8|15.3|10
Santorini|36.4|25.45|10
Zakynthos|37.8|20.8|9
Cyprus|35.0|33.0|8
Kaş|36.2|29.64|11
Scapa Flow|58.9|-3.05|10
Farne Islands|55.63|-1.62|12
Isles of Scilly|49.92|-6.3|11
Lundy|51.18|-4.67|12
Silfra|64.25|-21.12|12
Lofoten|68.2|14.0|7
Sharm el-Sheikh|27.9|34.33|10
Ras Muhammad National Park|27.73|34.25|12
Dahab|28.5|34.51|11
Hurghada|27.25|33.82|10
Marsa Alam|25.07|34.9|9
Zabargad Island|23.6|36.2|10
Daedalus Reef|24.92|35.87|12
Eilat|29.55|34.95|11
Aqaba|29.53|35.0|11
Port Sudan|19.6|37.2|8
Djibouti|11.6|43.1|8
Zanzibar|-6.1|39.4|9
Pemba Island|-5.2|39.8|9
Mafia Island|-7.85|39.8|10
Watamu|-3.35|40.02|11
Diani Beach|-4.3|39.58|11
Tofo|-23.85|35.55|11
Ponta do Ouro|-26.85|32.89|11
Sodwana Bay|-27.53|32.68|11
Aliwal Shoal|-30.26|30.83|12
Protea Banks|-30.83|30.48|11
Gansbaai|-34.58|19.35|11
Cape Town|-33.93|18.42|9
Seychelles|-4.7|55.5|8
Aldabra|-9.4|46.4|9
Mauritius|-20.2|57.5|9
Réunion|-21.1|55.5|9
Mayotte|-12.8|45.15|10
Nosy Be|-13.3|48.25|10
Maldives|3.2|73.2|6
Ari Atoll|3.87|72.83|9
Baa Atoll|5.2|73.0|9
Fuvahmulah|-0.3|73.42|12
Lakshadweep|10.57|72.64|7
Andaman Islands|12.5|92.75|7
Havelock Island|12.0|93.0|11
Trincomalee|8.57|81.23|10
Musandam|26.2|56.25|9
Daymaniyat Islands|23.85|58.1|11
Similan Islands|8.65|97.65|11
Ko Tao|10.1|99.84|12
Ko Phi Phi Don|7.74|98.77|12
Phuket|7.9|98.35|9
Ko Lanta|7.6|99.05|10
Mergui Archipelago|11.5|98.2|7
Sipadan|4.11|118.63|12
Mabul|4.24|118.63|12
Layang-Layang|7.37|113.84|12
Tioman Island|2.8|104.17|11
Perhentian Islands|5.92|102.73|11
Nha Trang|12.25|109.19|10
Con Dao|8.69|106.6|10
Bali|-8.35|115.1|8
Tulamben|-8.27|115.6|13
Nusa Penida|-8.73|115.54|11
Gili Islands|-8.35|116.05|12
Komodo National Park|-8.55|119.48|9
Raja Ampat|-0.5|130.5|7
Bunaken|1.62|124.75|12
Lembeh Strait|1.47|125.23|12
Wakatobi|-5.6|123.8|8
Derawan Islands|2.28|118.24|9
Alor Island|-8.25|124.7|9
Banda Islands|-4.55|129.9|10
Ambon Island|-3.65|128.2|10
Cenderawasih Bay|-2.5|135.3|8
Togian Islands|-0.4|121.9|9
Atauro|-8.25|125.6|10
Tubbataha Reef|8.85|119.92|10
Apo Reef|12.67|120.45|11
Apo Island|9.07|123.27|13
Coron|12.0|120.2|10
Malapascua|11.33|124.11|12
Moalboal|9.95|123.4|11
Anilao|13.75|120.9|11
Puerto Galera|13.5|120.95|11
Panglao|9.58|123.77|11
Okinawa Island|26.5|127.93|8
Yonaguni|24.46|123.0|11
Ishigaki|24.4|124.2|10
Izu Islands|34.0|139.4|7
Ogasawara|27.08|142.2|9
Green Island|22.66|121.49|12
Jeju Island|33.38|126.55|9
Palau|7.4|134.5|8
Chuuk Lagoon|7.4|151.8|9
Yap|9.53|138.12|10
Bikini Atoll|11.6|165.4|10
Guam|13.45|144.78|10
Kimbe Bay|-5.4|150.3|9
Milne Bay|-10.4|150.6|8
Solomon Islands|-9.0|160.0|6
Espiritu Santo|-15.3|166.9|9
New Caledonia|-21.3|165.5|7
Fiji|-17.8|178.0|7
Taveuni|-16.85|-179.97|10
Tonga|-20.0|-174.8|7
Great Barrier Reef|-18.3|147.7|6
Cairns|-16.92|145.77|9
Ningaloo|-22.6|113.7|8
Exmouth|-21.93|114.13|10
Lord Howe Island|-31.55|159.08|11
Byron Bay|-28.64|153.6|11
South West Rocks|-30.88|153.04|11
Jervis Bay|-35.05|150.75|11
Kangaroo Island|-35.8|137.2|9
Poor Knights Islands|-35.47|174.73|12
Milford Sound|-44.64|167.9|11
Rangiroa|-15.1|-147.6|9
Fakarava|-16.3|-145.6|9
Moorea|-17.53|-149.83|11
Bora Bora|-16.5|-151.74|11
Galápagos Islands|-0.6|-90.6|7
Darwin Island|1.68|-92.0|12
Wolf Island|1.38|-91.82|12
Cocos Island|5.53|-87.06|11
Malpelo Island|4.0|-81.6|12
Coiba|7.47|-81.78|10
Bocas del Toro|9.34|-82.24|10
Caño Island|8.71|-83.88|11
Easter Island|-27.12|-109.35|11
Fernando de Noronha|-3.85|-32.42|11
Abrolhos Marine National Park|-17.97|-38.7|10
Arraial do Cabo|-22.97|-42.02|11
Puerto Madryn|-42.77|-65.04|10
Revillagigedo Islands|18.8|-112.0|7
Socorro Island|18.79|-110.97|10
Guadalupe Island|29.03|-118.28|10
Cabo Pulmo National Park|23.43|-109.4|11
La Paz|24.14|-110.31|9
Cozumel|20.43|-86.92|10
Isla Mujeres|21.24|-86.74|12
Playa del Carmen|20.63|-87.07|11
Tulum|20.21|-87.46|11
Belize Barrier Reef|17.3|-88.0|8
Great Blue Hole|17.32|-87.53|12
Utila|16.1|-86.93|11
Roatán|16.38|-86.4|10
Corn Islands|12.17|-83.05|11
San Andrés|12.55|-81.72|11
Providencia Island|13.35|-81.37|11
Santa Marta|11.24|-74.2|10
Los Roques archipelago|11.85|-66.75|10
Bonaire|12.18|-68.26|10
Curaçao|12.18|-69.0|9
Aruba|12.52|-69.97|10
Tobago|11.23|-60.7|10
Grenada|12.1|-61.67|10
Saint Lucia|13.9|-60.97|10
Dominica|15.42|-61.37|10
Guadeloupe|16.25|-61.55|9
Saba|17.63|-63.23|12
Sint Eustatius|17.49|-62.97|12
Turks and Caicos Islands|21.78|-71.8|8
Grand Cayman|19.32|-81.24|10
Little Cayman|19.69|-80.05|11
Jardines de la Reina|20.8|-78.9|9
Isla de la Juventud|21.7|-82.8|9
Bahamas|24.5|-76.5|6
Bimini|25.73|-79.27|10
Tiger Beach|26.86|-79.04|11
Bermuda|32.3|-64.78|10
Key Largo|25.1|-80.43|10
Florida Keys|24.7|-81.2|8
Flower Garden Banks National Marine Sanctuary|27.9|-93.7|9
Cape Hatteras|35.25|-75.53|9
Channel Islands of California|34.0|-119.8|8
Santa Catalina Island|33.38|-118.42|10
Monterey Bay|36.8|-121.9|9
Vancouver Island|49.6|-125.5|7
Tobermory|45.25|-81.66|11
Hawaii|19.6|-155.5|8
Maui|20.8|-156.33|9
Oahu|21.47|-157.98|9
Galway Bay|53.2|-9.2|9
Saint Abbs|55.9|-2.13|12
Cape Verde|16.0|-24.0|7
São Tomé and Príncipe|0.4|6.8|8
Antarctic Peninsula|-65.0|-62.0|4""".splitlines()

def get(host="www.wikidata.org", **p):
    r = urllib.request.Request(f"https://{host}/w/api.php?" + urllib.parse.urlencode({"format": "json", "maxlag": 5, **p}), headers=UA)
    for t in range(4):
        time.sleep(5)
        try:
            d = json.load(urllib.request.urlopen(r, timeout=60))
            if "error" not in d: return d
            wait = 30
        except urllib.error.HTTPError as e: wait = int(e.headers.get("Retry-After") or 60 * (t + 1)); print("HTTP", e.code, "espera", wait, flush=True)
        time.sleep(wait)
    raise SystemExit("Wikidata no responde: probar más tarde")

def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(h)))

rows = [(r.split("|")[0], *map(float, r.split("|")[1:])) for r in ZONES]
# título de Wikipedia en inglés cuando no coincide con el nombre
TITLE = {"Cape Town": "Cape Town", "La Palma": "La Palma", "Green Island": "Green Island, Taiwan", "Cairns": "Cairns", "Santa Maria Island": "Santa Maria Island", "Guadalupe Island": "Guadalupe Island", "La Paz": "La Paz, Baja California Sur",
         "Calanques National Park": "Calanques National Park", "Formigues Islands": "Formigues Islands", "Tobermory": "Tobermory, Ontario", "Providencia Island": "Isla de Providencia", "San Andrés": "San Andrés (island)", "Byron Bay": "Byron Bay, New South Wales",
         "Caño Island": "Caño Island", "Gili Islands": "Gili Islands", "Havelock Island": "Swaraj Dweep", "Comino": "Comino", "Wolf Island": "Wolf Island (Galápagos)", "Darwin Island": "Darwin Island", "Cyprus": "Cyprus", "Grenada": "Grenada", "Dominica": "Dominica",
         "Moorea": "Mo'orea", "Exmouth": "Exmouth, Western Australia", "Coron": "Coron, Palawan", "Malapascua": "Malapascua Island", "Panglao": "Panglao Island", "Anilao": "Mabini, Batangas", "Tofo": "Tofo, Mozambique", "Tulum": "Tulum", "Giglio Island": "Isola del Giglio",
         "Pemba Island": "Pemba Island", "Bimini": "Bimini", "Bahamas": "The Bahamas", "Tabarca": "Tabarca", "Ibiza": "Ibiza", "Vis": "Vis (island)", "Kornati": "Kornati Islands National Park", "Lundy": "Lundy", "Roatán": "Roatán", "Jervis Bay": "Jervis Bay",
         "Ishigaki": "Ishigaki Island", "Yonaguni": "Yonaguni", "Ogasawara": "Bonin Islands", "Izu Islands": "Izu Islands", "Espiritu Santo": "Espiritu Santo", "Mayotte": "Mayotte", "Saint Abbs": "St Abbs", "Alor Island": "Alor Island", "Con Dao": "Côn Đảo",
         "Daymaniyat Islands": "Ad Dimaniyat Islands", "Perhentian Islands": "Perhentian Islands", "Ko Phi Phi Don": "Ko Phi Phi Don", "La Herradura": "La Herradura, Spain", "L'Estartit": "L'Estartit", "Santa Marta": "Santa Marta", "Port Sudan": "Port Sudan",
         "Los Roques archipelago": "Los Roques Archipelago", "Channel Islands of California": "Channel Islands (California)", "Santa Catalina Island": "Santa Catalina Island (California)", "Ningaloo": "Ningaloo Coast", "Abrolhos Marine National Park": "Abrolhos Marine National Park",
         "Revillagigedo Islands": "Revillagigedo Islands", "Portofino": "Portofino", "Tiger Beach": "Tiger Beach", "Mabul": "Mabul Island", "Tioman Island": "Tioman Island", "Cape Hatteras": "Cape Hatteras", "Cape Verde": "Cape Verde", "Atauro": "Atauro Island", "Bunaken": "Bunaken"}
TITLE |= {"Kornati": "Kornati", "Sharm el-Sheikh": "Sharm El Sheikh", "Tofo": "Tofo, Mozambique", "Cabo de Palos": "Cabo de Palos", "Byron Bay": "Byron Bay", "South West Rocks": "South West Rocks, New South Wales", "Moorea": "Moorea", "Wolf Island": "Wolf Island (Ecuador)",
          "Bocas del Toro": "Bocas del Toro Archipelago", "Caño Island": "Isla del Caño", "Providencia Island": "Providencia Island", "Saba": "Saba (island)", "Phuket": "Phuket Island", "Musandam": "Musandam Peninsula", "Raja Ampat": "Raja Ampat Islands", "Wakatobi": "Wakatobi National Park",
          "Atauro": "Atauro", "Malapascua": "Malapascua", "Havelock Island": "Havelock Island", "Ko Lanta": "Ko Lanta", "Layang-Layang": "Swallow Reef", "Channel Islands of California": "Channel Islands of California", "Oahu": "Oahu", "Cabrera Archipelago": "Cabrera, Balearic Islands", "Lavezzi Islands": "Lavezzi Islands",
          "La Herradura": "La Herradura, Granada"}
found = {}
for k in range(0, len(rows), 45):
    part = rows[k:k + 45]; by = {TITLE.get(r[0], r[0]): r for r in part}
    q = get("en.wikipedia.org", action="query", titles="|".join(by), redirects=1, prop="pageprops", ppprop="wikibase_item")["query"]
    back = {x["to"]: x["from"] for x in q.get("redirects", [])}; norm = {x["to"]: x["from"] for x in q.get("normalized", [])}
    qid = {}
    for pg in q["pages"].values():
        t = back.get(pg["title"], pg["title"]); t = norm.get(t, t)
        if "pageprops" in pg and t in by: qid[pg["pageprops"]["wikibase_item"]] = by[t]
    ents = get(action="wbgetentities", ids="|".join(qid), props="claims|labels|aliases", languages="ca|es|en")["entities"]
    for i, e in ents.items():
        r = qid.get(i); c = e.get("claims", {}).get("P625")
        v = c and c[0]["mainsnak"].get("datavalue", {}).get("value")
        if not r or not v: continue
        name, la, lo, z = r; d = km(la, lo, v["latitude"], v["longitude"])
        if d > (450 if z <= 8 else 60): print("lejos", name, round(d)); continue
        lab = {k: x["value"] for k, x in e.get("labels", {}).items()}
        alt = sorted({a["value"] for q in e.get("aliases", {}).values() for a in q if len(a["value"]) < 40} | {name})[:8]
        found[name] = {"q": i, "ca": lab.get("ca"), "es": lab.get("es"), "en": lab.get("en", name), "alt": alt, "lat": round(v["latitude"], 4), "lon": round(v["longitude"], 4), "z": int(z)}
out = [found[r[0]] for r in rows if r[0] in found]
(ROOT / "public/data/zones.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
print(len(out), "zonas; sin encontrar:", [r[0] for r in rows if r[0] not in found])
