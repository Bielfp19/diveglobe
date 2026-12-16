import unittest
from check_requests import decide, named

SITES = [{"id": "on1", "names": ["Marsa Bareika"], "lat": 27.7866, "lon": 34.2178, "cc": "EG"},
         {"id": "on2", "names": ["Canyon", "The Canyon"], "lat": 28.57, "lon": 34.52, "cc": "EG"}]
q = lambda who, sid, name, lat, lon, how="trip": {"who": who, "siteId": sid, "name": name, "lat": lat, "lon": lon, "cc": "EG", "how": how, "status": "pending"}
none = lambda q: None

class T(unittest.TestCase):
    def test_named(self):
        self.assertTrue(named("Marsa Barayka", "Marsa Bareika")); self.assertTrue(named("Mashraba", "Mashraba Reef"))
        self.assertFalse(named("Mashraba", "Gabr el Bint")); self.assertFalse(named("Reef", "Shark Reef"))
    def test_known(self):
        l, f = decide([q("a", "u1", "Marsa Barayka", 27.80, 34.25)], SITES, none, none)
        self.assertEqual(l[0]["status"], "known"); self.assertEqual(l[0]["result"]["id"], "on1"); self.assertEqual(f, [])
    def test_far_is_not_known(self):
        l, _ = decide([q("a", "u1", "Marsa Barayka", 25.0, 34.9)], SITES, none, none)  # a 300 km, con zona de viaje (40 km)
        self.assertEqual(l[0]["status"], "alone")
    def test_found(self):
        wiki = lambda x: {"id": "wQ1", "name": "Mashraba", "lat": 28.49, "lon": 34.51, "src": "wikidata", "ref": "Q1"}
        l, f = decide([q("a", "u1", "Mashraba", 28.5, 34.5)], SITES, wiki, none)
        self.assertEqual(l[0]["status"], "found"); self.assertEqual(f[0]["id"], "wQ1"); self.assertEqual(f[0]["cc"], "EG")
    def test_found_but_ours(self):
        osm = lambda x: {"id": "on2", "name": "Canyon", "lat": 28.57, "lon": 34.52, "src": "openstreetmap", "ref": "node/2"}
        l, f = decide([q("a", "u1", "Kanyon Dahab", 28.0, 34.0, "country")], SITES, none, osm)
        self.assertEqual(l[0]["status"], "known"); self.assertEqual(f, [])
    def test_place_only_moves_the_zone(self):
        osm = lambda x: {"id": "on9", "name": "Mashraba", "lat": 28.49, "lon": 34.51, "src": "openstreetmap", "ref": "node/9", "near": True}
        l, f = decide([q("a", "u1", "Mashraba", 28.5, 34.5)], SITES, none, osm)
        self.assertEqual(l[0]["status"], "alone"); self.assertEqual(l[0]["result"], {"near": "Mashraba", "lat": 28.49, "lon": 34.51}); self.assertEqual(f, [])
    def test_people(self):
        l, f = decide([q("a", "u1", "Mashraba", 28.50, 34.50), q("b", "u9", "Mashrabba", 28.52, 34.51), q("a", "u2", "Lonely", 10, 10)], SITES, none, none)
        st = {x["siteId"]: x["status"] for x in l}
        self.assertEqual(st, {"u1": "public", "u9": "public", "u2": "alone"}); self.assertEqual(len(f), 1); self.assertEqual(f[0]["src"], "people")
    def test_same_person_twice_is_not_people(self):
        l, f = decide([q("a", "u1", "Mashraba", 28.50, 34.50), q("a", "u3", "Mashraba", 28.51, 34.50)], SITES, none, none)
        self.assertEqual({x["status"] for x in l}, {"alone"}); self.assertEqual(f, [])

if __name__ == "__main__": unittest.main()
