import unittest
from build_sites import is_business, same_site, parse_depth, site_type, clean_name, Countries, alike, simac_name

class T(unittest.TestCase):
    def test_business(self):
        for n in ["CB Almasub", "Al Boom Diving", "Swahil Divers", "Club de plongée de Fond Capot", "Tauchschule Nord", "Centro de Buceo Islas Medas", "PADI 5 Star Resort", "Abyss Plongée", "Indoor-Tauchcenter dive4life", "Diving Menorca", "Flock Camera"]:
            self.assertTrue(is_business({"name": n}), n)
        for n in ["SS Thistlegorm", "Divers Cove", "El Dofí Nord", "Diver's Paradise Reef", "la Vaca", "School of Rays", "Site de plongée de Locum", "Snorkeler's Cove", "Vortex Spring", "Cova de la Reina"]:
            self.assertFalse(is_business({"name": n}), n)
        self.assertTrue(is_business({"name": "Medes", "shop": "scuba_diving"}))
        self.assertFalse(is_business({"name": "Dive Club Rock", "scuba_diving:divespot": "yes"}))
    def test_same_site(self):
        a = {"name": "SS Thistlegorm", "lat": 27.8141, "lon": 33.9200}
        self.assertTrue(same_site(a, {"name": "Thistlegorm", "lat": 27.8150, "lon": 33.9210}))
        self.assertFalse(same_site(a, {"name": "Thistlegorm", "lat": 28.5, "lon": 33.9}))
        self.assertFalse(same_site({"name": "Exit 1", "lat": 1, "lon": 73}, {"name": "Exit 2", "lat": 1.001, "lon": 73}))
        self.assertFalse(same_site({"name": "Dofí Nord", "lat": 42.05, "lon": 3.22}, {"name": "Dofí Sud", "lat": 42.0505, "lon": 3.22}))
        self.assertFalse(same_site({"name": "Shark Reef", "lat": 1, "lon": 73}, {"name": "Reef", "lat": 1.001, "lon": 73}))
    def test_alike(self):
        a = {"name": "Marsa Bareika", "lat": 27.7866, "lon": 34.2178}
        self.assertTrue(alike(a, {"name": "Marsa Barayka", "lat": 27.7881, "lon": 34.2067}))
        self.assertTrue(alike({"name": "Ghozlani", "lat": 27.8, "lon": 34.3}, {"name": "Gozlani", "lat": 27.801, "lon": 34.3}))
        self.assertFalse(alike(a, {"name": "Marsa Barayka", "lat": 27.9, "lon": 34.2}))  # a 13 km: otro sitio
        self.assertFalse(alike({"name": "Diving Spot", "lat": 1, "lon": 73}, {"name": "Diving Spot", "lat": 1.02, "lon": 73}))  # mismo nombre lejos: dos sitios
        self.assertFalse(alike({"name": "Bonner Rocks NE", "lat": 1, "lon": 73}, {"name": "Bonner Rocks NW", "lat": 1, "lon": 73}))
        self.assertFalse(alike({"name": "Canyon", "lat": 1, "lon": 73}, {"name": "Cannon", "lat": 1, "lon": 73}))
    def test_simac(self):
        self.assertEqual(simac_name('Parque Nacional Natural Tayrona, Bahía Chengue C1, Estación CHE 1'), "Bahía Chengue")
        self.assertEqual(simac_name('"Reserva de Biosfera ""Sea Flower"", little Reef, Estación LIT 1"'), "Little Reef")
        self.assertEqual(simac_name('Parque Nacional Natural Gorgona, Playa Blanca al norte de la formación coralina, Estación PLA 3'), "Playa Blanca")
        self.assertEqual(simac_name('Ensenada Sapzurro, fuera de la punta rocosa, Sapzurro M, Estación ZAP 1'), "Sapzurro")
        self.assertIsNone(simac_name('Reserva de Biosfera Sea Flower, Emisario Estación EMI 1'))
    def test_depth(self):
        self.assertEqual(parse_depth("25"), 25); self.assertEqual(parse_depth("30 m"), 30); self.assertEqual(parse_depth("12-18"), 18)
        self.assertEqual(parse_depth("60 ft"), 18); self.assertEqual(parse_depth("-22"), 22)
        self.assertIsNone(parse_depth("deep")); self.assertIsNone(parse_depth("5000")); self.assertIsNone(parse_depth("0"))
    def test_type(self):
        self.assertEqual(site_type({"historic": "wreck"}), "wreck"); self.assertEqual(site_type({"scuba_diving:type": "reef:sand"}), "reef")
        self.assertEqual(site_type({"scuba_diving:type:wall": "yes"}), "wall"); self.assertEqual(site_type({"water": "quarry", "natural": "water"}), "lake"); self.assertIsNone(site_type({}))
    def test_name(self):
        self.assertEqual(clean_name("Diving the Cape Peninsula and False Bay/Josh's Reef"), "Josh's Reef"); self.assertIsNone(clean_name("12")); self.assertIsNone(clean_name("point of interest? rock?")); self.assertIsNone(clean_name("Good snorkeling"))
        self.assertEqual(clean_name("Cap de Begur (Buceig)"), "Cap de Begur"); self.assertEqual(clean_name("Site de Plongée de Meillerie"), "Meillerie"); self.assertEqual(clean_name("Snorkeler's Cove"), "Snorkeler's Cove"); self.assertIsNone(clean_name("AIMS-20104S1"))
    def test_islands(self):
        C = Countries()
        self.assertEqual(C.at(12.55, -81.70), "CO"); self.assertEqual(C.at(13.35, -81.37), "CO"); self.assertEqual(C.at(4.0, -81.6), "CO")  # San Andrés, Providencia, Malpelo
        self.assertEqual(C.at(-17.37, 155.86), "AU")  # Mellish, mar abierto
    def test_country(self):
        c = Countries()
        self.assertEqual(c.at(42.047, 3.224), "ES"); self.assertEqual(c.at(27.814, 33.92), "EG"); self.assertEqual(c.at(50.6, -2.45), "GB"); self.assertEqual(c.at(48.5, -5.1), "FR"); self.assertEqual(c.at(-40, -120), "")
    def test_tidy(self):
        from extract_diveboard import tidy
        self.assertEqual(tidy("Tracey’S Bommie"), "Tracey’s Bommie"); self.assertEqual(tidy("Bajo De Piles Ii"), "Bajo De Piles II"); self.assertEqual(tidy("L'Aquarium"), "L'Aquarium"); self.assertEqual(tidy("Phuket   Shark Point"), "Phuket Shark Point")
    def test_twins(self):
        from build_sites import twins
        S = lambda name, src, lat, tier="dive", **k: {"id": src + name, "name": name, "lat": lat, "lon": 3.0, "tier": tier, "src": src, "type": "wreck", "alt": [], **k}
        a, b, c = S("SS Mendi", "wikidata", 50.6), S("Mendi", "thermocline", 50.5, "feature"), S("Palancar Reef", "openstreetmap", 20.0)
        out, moved, alias = twins([a, b, c, S("Palancar Reef", "wikidata", 20.04), S("Medes", "wikidata", 42.0)])
        self.assertEqual([x["name"] for x in out], ["SS Mendi", "Palancar Reef", "Medes"]); self.assertEqual(a["lat"], 50.5); self.assertEqual(alias, {"thermoclineMendi": "wikidataSS Mendi", "wikidataPalancar Reef": "openstreetmapPalancar Reef"})
    def test_inland(self):
        c = Countries(); self.assertEqual(c.inland_km(42.047, 3.26), 0); self.assertGreater(c.inland_km(40.4, -3.7), 200)
    def test_diveboard_names(self):
        from extract_diveboard import own, strong, sides, full
        self.assertFalse(strong(own("Black Rock"))); self.assertTrue(strong(own("Elphinstone Reef"))); self.assertTrue(strong(own("Typo"), wreck=True))
        self.assertNotEqual(sides("East Tennants"), sides("West Tennants 4")); self.assertNotEqual(full("Cala Pedrosa"), full("la Pedrosa")); self.assertEqual(own("Cala Pedrosa"), own("la Pedrosa"))
unittest.main()
