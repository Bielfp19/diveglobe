"""Rareza de cada cromo: 0 común, 1 raro, 2 ultrarraro, 3 épico, 4 legendario.
Los tres primeros niveles salen de los datos: qué parte de las observaciones es de esa especie allí donde vive. Los animales que un
buceador va a buscar (tiburones, rayas, tortugas…) suben un nivel. Épicos y legendarios se completan con dos listas hechas a mano."""
import collections
SOUGHT = {"shark", "ray", "turtle", "mammal", "seahorse", "octopus"}
LEGEND = """Rhincodon typus|Mobula birostris|Cetorhinus maximus|Carcharodon carcharias|Sphyrna mokarran|Alopias pelagicus|Alopias vulpinus|Alopias superciliosus|Mola mola|Mola alexandrini|Masturus lanceolatus
Balaenoptera musculus|Balaenoptera physalus|Physeter macrocephalus|Megaptera novaeangliae|Orcinus orca|Eubalaena australis|Eubalaena glacialis|Eschrichtius robustus|Dugong dugon|Trichechus manatus|Monachus monachus|Neomonachus schauinslandi
Pristis pectinata|Pristis pristis|Pristis zijsron|Rhina ancylostoma|Dermochelys coriacea|Latimeria chalumnae|Latimeria menadoensis|Rhinopias frondosa|Rhinopias aphanes|Rhinopias eschmeyeri|Hapalochlaena lunulata|Hapalochlaena maculosa|Thaumoctopus mimicus|Wunderpus photogenicus|Phycodurus eques|Phyllopteryx dewysea
Regalecus glesne|Architeuthis dux|Tremoctopus violaceus|Tremoctopus gelatus|Megachasma pelagios|Istiophorus platypterus|Istiophorus albicans|Thunnus thynnus|Isurus oxyrinchus|Prionace glauca|Hexanchus griseus|Squatina squatina|Aptenodytes forsteri""".replace("\n", "|").split("|")
EPIC = """Mobula alfredi|Mobula mobular|Mobula tarapacana|Sphyrna lewini|Sphyrna zygaena|Sphyrna tiburo|Galeocerdo cuvier|Carcharhinus leucas|Carcharhinus longimanus|Carcharhinus falciformis|Carcharias taurus|Stegostoma tigrinum|Orectolobus maculatus|Eucrossorhinus dasypogon|Heterodontus portusjacksoni|Hydrolagus colliei|Aetobatus narinari|Aetobatus ocellatus|Rhynchobatus australiae|Gymnura altavela|Torpedo marmorata
Phyllopteryx taeniolatus|Hippocampus bargibanti|Hippocampus denise|Hippocampus pontohi|Hippocampus hippocampus|Hippocampus guttulatus|Hippocampus reidi|Hippocampus erectus|Solenostomus paradoxus|Solenostomus cyanopterus|Synchiropus splendidus|Antennarius pictus|Antennarius commerson|Antennarius striatus|Antennarius maculatus|Histrionotus ocellatus|Rhinomuraena quaesita|Cheilinus undulatus|Epinephelus lanceolatus|Epinephelus itajara|Bolbometopon muricatum|Lophius piscatorius|Zeus faber|Gymnothorax javanicus|Conger conger
Metasepia pfefferi|Ascarosepion pfefferi|Sepia apama|Ascarosepion apama|Enteroctopus dofleini|Amphioctopus marginatus|Argonauta argo|Nautilus pompilius|Hexabranchus sanguineus|Glaucus atlanticus|Melibe leonina|Hymenocera picta|Odontodactylus scyllarus|Macrocheira kaempferi|Stenopus spinosus|Corallium rubrum|Charonia tritonis|Charonia variegata|Pinna nobilis|Palinurus elephas|Homarus gammarus|Cyanea capillata
Eretmochelys imbricata|Lepidochelys olivacea|Natator depressus|Tursiops truncatus|Stenella longirostris|Stenella frontalis|Delphinus delphis|Grampus griseus|Globicephala melas|Globicephala macrorhynchus|Balaenoptera acutorostrata|Zalophus californianus|Zalophus wollebaeki|Enhydra lutris|Amblyrhynchus cristatus|Spheniscus demersus|Laticauda colubrina""".replace("\n", "|").split("|")

def tiers(cells, info):
    """cells: {celda: [(id, n)]}; info: {id: (nombre científico, grupo)} -> {id: nivel}"""
    n, around, where = collections.Counter(), collections.Counter(), collections.Counter()
    for sp in cells.values():
        total = sum(c for _, c in sp)
        for i, c in sp: n[i] += c; around[i] += total; where[i] += 1
    out = {}
    for i, (sci, g) in info.items():
        if sci in LEGEND: out[i] = 4; continue
        if sci in EPIC: out[i] = 3; continue
        p = n[i] / around[i] if around[i] else 0
        t = 0 if p >= .004 and n[i] >= 5 else 1 if p >= .0012 else 2
        out[i] = min(2, t + (g in SOUGHT))
    return out
