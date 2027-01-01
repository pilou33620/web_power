#!/usr/bin/env python3
"""Fabrique js/02b-gironde.js : la Gironde en hexagones de 3 km, d'après des données réelles.
Occupation du sol : ESA WorldCover 2021 (10 m) ; relief : Terrain Tiles (terrarium) ; communes : gregoiredavid/france-geojson (IGN, INSEE).
Usage : pip install rasterio numpy shapely pillow ; python3 outils/gironde.py [image de contrôle.png]"""
import io, json, math, os, sys, urllib.request
import numpy as np, rasterio
from PIL import Image
from rasterio.windows import from_bounds
from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union
from shapely.prepared import prep

KM, COLS, ROWS = 3, 46, 62
LON0, LAT1, COS = -1.34, 45.60, math.cos(math.radians(44.88))  # centre de la case (0, 0)
DX, DY = KM / (111.32 * COS), KM * math.sqrt(3) / 2 / 111.2
ici = lambda c, r: (LON0 + (c + (r & 1) / 2) * DX, LAT1 - r * DY)
def case(lon, lat):
    r0 = round((LAT1 - lat) / DY)
    return min(((c, r) for r in range(max(0, r0 - 1), min(ROWS, r0 + 2)) for c in range(COLS)), key=lambda k: ((ici(*k)[0] - lon) / DX) ** 2 + ((ici(*k)[1] - lat) / DY * .866) ** 2)
def voisins(c, r):
    d = r & 1
    return [(x, y) for x, y in [(c + 1, r), (c + d, r - 1), (c - 1 + d, r - 1), (c - 1, r), (c - 1 + d, r + 1), (c + d, r + 1)] if 0 <= x < COLS and 0 <= y < ROWS]

def lire(url):
    with urllib.request.urlopen(url, timeout=60) as f: return f.read()
GEO = 'https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements/33-gironde/'
COMMUNES = {f['properties']['nom']: shape(f['geometry']).buffer(0) for f in json.loads(lire(GEO + 'communes-33-gironde.geojson'))['features']}
DEP = unary_union(list(COMMUNES.values())).buffer(.002)

# ── occupation du sol, à 80 m
PAS = 8 / 12000
W, E, S, N = -1.6, .6, 44.0, 45.8
SOL = np.zeros((round((N - S) / PAS), round((E - W) / PAS)), np.uint8)
for lat in (42, 45):
    for nom, lon in (('W003', -3), ('E000', 0)):
        w, e, s, n = max(W, lon), min(E, lon + 3), max(S, lat), min(N, lat + 3)
        with rasterio.open(f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{lat}{nom}_Map.tif') as f:
            h, l = round((n - s) / PAS), round((e - w) / PAS)
            a = f.read(1, window=from_bounds(w, s, e, n, f.transform), out_shape=(h, l), boundless=True, fill_value=80)
        y, x = round((N - n) / PAS), round((w - W) / PAS); SOL[y:y + h, x:x + l] = a
SOL[SOL == 0] = 80  # (au large, le satellite ne classe rien : de l'eau)
# ── relief
Z = 10; tuiles = {}
def alt(lon, lat):
    x, y = (lon + 180) / 360 * 2 ** Z, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** Z
    k = (int(x), int(y))
    if k not in tuiles: tuiles[k] = np.asarray(Image.open(io.BytesIO(lire(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{Z}/{k[0]}/{k[1]}.png'))).convert('RGB')).astype(float)
    r, g, b = tuiles[k][int((y % 1) * 256), int((x % 1) * 256)]
    return r * 256 + g + b / 256 - 32768

DANS = [(dx, dy) for dx in np.linspace(-.48, .48, 17) for dy in np.linspace(-.64, .64, 19) if abs(dx) < .5 and abs(dy) * .866 / .866 < (2 / 3) * (1 - abs(dx)) ]  # l'intérieur d'un hexagone, en pas de colonne et de ligne
part, haut = {}, {}
for r in range(ROWS):
    for c in range(COLS):
        lo, la = ici(c, r); P = [(lo + dx * DX, la + dy * DY) for dx, dy in DANS]
        k = [SOL[min(SOL.shape[0] - 1, max(0, int((N - y) / PAS))), min(SOL.shape[1] - 1, max(0, int((x - W) / PAS)))] for x, y in P]
        part[c, r] = {n: sum(v in s for v in k) / len(k) for n, s in dict(arbres=(10, 20), pre=(30, 90), champ=(40,), bati=(50,), nu=(60,), eau=(80,)).items()}
        haut[c, r] = float(np.mean([alt(*p) for p in P[::9]]))

# ── fleuves : leur cours, d'amont en aval (longitude, latitude)
B = case(-.5675, 44.842); BX = [ici(B[0] + (B[1] & 1), B[1] + 1), ici(*B), ici(B[0] + (B[1] & 1), B[1] - 1)]  # le quartier de Bordeaux du moteur dessine la Garonne, du sud-est au nord-est
FLEUVES = {
    'Ciron': [(-.19, 44.33), (-.27, 44.41), (-.33, 44.48), (-.30, 44.54), (-.285, 44.585)],
    'Dropt': [(.12, 44.64), (.07, 44.645), (-.03, 44.63), (-.13, 44.595), (-.15, 44.575)],
    'Garonne': [(.10, 44.53), (.02, 44.56), (-.04, 44.578), (-.10, 44.57), (-.16, 44.57), (-.25, 44.56), (-.29, 44.59), (-.33, 44.635), (-.42, 44.70), (-.48, 44.745), (-.53, 44.785), *BX, (-.535, 44.905), (-.54, 44.95), (-.555, 45.0), (-.60, 45.04)],
    'Dronne': [(-.02, 45.17), (-.06, 45.12), (-.12, 45.05)],
    'Isle': [(.05, 45.03), (-.03, 45.01), (-.12, 45.05), (-.17, 45.0), (-.24, 44.92)],
    'Dordogne': [(.22, 44.845), (.13, 44.84), (.02, 44.84), (-.05, 44.85), (-.12, 44.83), (-.19, 44.83), (-.20, 44.87), (-.24, 44.91), (-.32, 44.91), (-.38, 44.945), (-.45, 44.97), (-.50, 45.01), (-.56, 45.03), (-.60, 45.045)],
    'Leyre': [(-.72, 44.42), (-.78, 44.46), (-.83, 44.50), (-.88, 44.54), (-.94, 44.60), (-1.00, 44.64), (-1.03, 44.66)],
}
deDans, grand = prep(DEP), {}
def eau(k): return part[k]['eau'] > .5
def cours(P):
    L = []
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        for i in range(41):
            k = case(x0 + (x1 - x0) * i / 40, y0 + (y1 - y0) * i / 40)
            if not L or L[-1] != k: L.append(k)
    i = 0  # sans détour : deux cases voisines se suivent
    while i < len(L):
        for j in range(len(L) - 1, i + 1, -1):
            if L[j] in voisins(*L[i]) or L[j] == L[i]: L[i + 1:j] = [] ; break
        i += 1
    for i in range(1, len(L)):
        if L[i] not in voisins(*L[i - 1]): raise SystemExit(f'fleuve coupé en {L[i]}')
    return L
riv = {}
for n, P in FLEUVES.items():
    L = [k for k in cours(P) if deDans.contains(Point(*ici(*k))) or eau(k)]
    for i, k in enumerate(L):  # il s'arrête à la première eau (estuaire, bassin)
        if i and eau(k): L = L[:i + 1]; break
    riv[n] = L
# un affluent rejoint son fleuve par le plus court
for n, m in (('Ciron', 'Garonne'), ('Dropt', 'Garonne'), ('Isle', 'Dordogne'), ('Dronne', 'Isle')):
    L = riv[n]; fin = min(riv[m], key=lambda k: math.hypot(k[0] - L[-1][0], k[1] - L[-1][1]))
    L = L + [k for k in cours([ici(*L[-1]), ici(*fin)]) if k not in L]
    riv[n] = L[:next(i for i, k in enumerate(L) if k in riv[m]) + 1]
lit = {k for L in riv.values() for k in L if not eau(k)}

# ── le terrain : m mer, l lac, f forêt, c collines, p plaine cultivée, v vigne, g prairie, d dune, . hors du département
ocean, file = set(), [k for k in part if k[0] == 0 and eau(k)]
ocean.update(file)
while file:
    for v in voisins(*file.pop()):
        if v not in ocean and eau(v): ocean.add(v); file.append(v)
rive, f2 = {k: 0 for k in [*lit, *(k for k in ocean if ici(*k)[0] > -1.05 and ici(*k)[1] > 44.95)]}, []
f2 = list(rive)
for k in f2:
    for v in voisins(*k):
        if v not in rive: rive[v] = rive[k] + 1; f2.append(v)
# les vignobles, que le satellite classe en prairie : (ouest, est, sud, nord, part d'arbres au plus, distance à l'eau au plus)
VIGNES = [(-1.0, -.62, 44.96, 45.42, .55, 3), (-.60, -.22, 44.50, 44.76, .5, 2), (-.70, -.42, 45.02, 45.24, .5, 9), (-.36, .04, 44.83, 45.03, .5, 9), (-.48, .22, 44.56, 44.83, .36, 9)]
def sol(k):
    lo, la = ici(*k); p = part[k]; dedans = deDans.contains(Point(lo, la))
    if eau(k): return 'm' if k in ocean else 'l' if dedans else '.'
    if not dedans: return '.'
    if k == case(-1.213, 44.59): return 'd'  # la dune du Pilat
    if haut[k] > 5 and any(w < lo < e and s < la < n and p['arbres'] < a and rive[k] <= r for w, e, s, n, a, r in VIGNES): return 'v'
    return 'f' if p['arbres'] > .5 else 'c' if haut[k] > 88 else 'p' if p['champ'] > .2 else 'g'
TER = {k: sol(k) for k in part}

# ── les villes : 28 de la CUB, 24 du département ; population de 1999 (milliers), et ce que sont leurs quartiers après le centre
CUB = {'Bordeaux': (215.4, 'affaires residentiel hopital residentiel industriel'), 'Mérignac': (62, 'aeroport affaires residentiel industriel residentiel'), 'Pessac': (56.1, 'hopital residentiel industriel residentiel'),
    'Talence': (37.2, 'residentiel'), 'Villenave-d\'Ornon': (27.5, 'residentiel industriel'), 'Saint-Médard-en-Jalles': (25.6, 'industriel residentiel'), 'Bègles': (22.5, ''), 'Gradignan': (22.2, 'residentiel'), 'Le Bouscat': (22.5, ''),
    'Cenon': (21.3, ''), 'Lormont': (21.3, ''), 'Eysines': (18.4, 'residentiel'), 'Floirac': (16.2, 'residentiel'), 'Blanquefort': (13.9, 'industriel residentiel'), 'Ambarès-et-Lagrave': (11.2, 'residentiel industriel'), 'Bruges': (10.6, 'affaires'),
    'Le Haillan': (8.1, 'industriel'), 'Le Taillan-Médoc': (7.9, 'residentiel'), 'Bassens': (7, 'port industriel'), 'Carbon-Blanc': (6.6, ''), 'Parempuyre': (6.6, 'residentiel'), 'Artigues-près-Bordeaux': (5.9, 'affaires'), 'Martignas-sur-Jalle': (5.5, 'residentiel'),
    'Saint-Aubin-de-Médoc': (5.4, 'residentiel'), 'Bouliac': (3.2, 'affaires'), 'Ambès': (2.8, 'industriel'), 'Saint-Louis-de-Montferrand': (1.8, ''), 'Saint-Vincent-de-Paul': (.9, '')}
AUTRES = {'La Teste-de-Buch': (23, 'residentiel'), 'Libourne': (21.8, 'hopital residentiel industriel'), 'Cestas': (16.9, 'industriel residentiel'), 'Gujan-Mestras': (15, 'residentiel'), 'Arcachon': (11.5, 'residentiel'), 'Andernos-les-Bains': (9.3, 'residentiel'),
    'Saint-André-de-Cubzac': (7.2, 'residentiel'), 'Coutras': (7, 'residentiel'), 'Biganos': (7, 'industriel'), 'Lège-Cap-Ferret': (6.3, ''), 'Langon': (6.2, 'hopital residentiel'), 'Pauillac': (5.2, ''), 'Blaye': (4.7, ''), 'Lesparre-Médoc': (4.7, 'hopital'), 'Bazas': (4.4, ''),
    'La Réole': (4.2, ''), 'Lacanau': (3.1, ''), 'Castillon-la-Bataille': (3.1, ''), 'Créon': (2.9, ''), 'Sainte-Foy-la-Grande': (2.8, ''), 'Soulac-sur-Mer': (2.7, ''), 'Cadillac': (2.4, ''), 'Saint-Émilion': (2.3, ''), 'Sauveterre-de-Guyenne': (1.8, '')}
# le bourg, quand il n'est pas au milieu de sa commune
BOURG = {'Bordeaux': (-.5675, 44.842), 'Mérignac': (-.645, 44.842), 'Pessac': (-.631, 44.806), 'La Teste-de-Buch': (-1.14, 44.632), 'Lacanau': (-1.077, 44.979), 'Lège-Cap-Ferret': (-1.147, 44.795), 'Saint-Médard-en-Jalles': (-.72, 44.896), 'Cestas': (-.68, 44.745), 'Biganos': (-.97, 44.643),
    'Libourne': (-.243, 44.917), 'Arcachon': (-1.17, 44.658), 'Lesparre-Médoc': (-.937, 45.306), 'Soulac-sur-Mer': (-1.125, 45.512), 'Pauillac': (-.748, 45.2), 'Ambès': (-.53, 45.012), 'Bassens': (-.517, 44.902), 'Blaye': (-.66, 45.127), 'Langon': (-.25, 44.553), 'Andernos-les-Bains': (-1.1, 44.742)}
VILLES = {**CUB, **AUTRES}
for n in VILLES: COMMUNES.setdefault(n, COMMUNES.get(n.removeprefix('Le ').removeprefix('La ')))  # (la source écrit les communes sans leur article)
BERGES = {case(-.60, 44.885), case(-.50, 44.79)}  # gardées libres pour les deux stations d'épuration de la métropole
libre = lambda k: TER[k] not in 'ml.d' and k not in lit and k not in BERGES
hexa = {k: Polygon([(ici(*k)[0] + x * DX, ici(*k)[1] + y * DY) for x, y in ((0, .667), (.5, .333), (.5, -.333), (0, -.667), (-.5, -.333), (-.5, .333))]) for k in part}
aire = {n: {k: COMMUNES[n].intersection(h).area / h.area for k, h in hexa.items() if COMMUNES[n].intersects(h)} for n in VILLES}
centre, pris = {'Bordeaux': case(*BOURG['Bordeaux'])}, {}
pris[centre['Bordeaux']] = 'Bordeaux'  # (la Garonne passe dans le centre de Bordeaux : son quartier la dessine)
if centre['Bordeaux'] not in lit: raise SystemExit('la Garonne ne passe pas à Bordeaux')
coeur = lambda n: BOURG.get(n) or COMMUNES[n].representative_point().coords[0]
ecart = lambda k, p: math.hypot((ici(*k)[0] - p[0]) / DX, (ici(*k)[1] - p[1]) / DY * .866)
quart = {n: [] for n in VILLES}
# Bordeaux d'abord, sur ses 49 km² : au plus près de sa commune, le reste de la CUB se serre autour
Q = [k for k in aire['Bordeaux'] if libre(k)]
for t in VILLES['Bordeaux'][1].split():
    k = max((k for k in Q if k not in pris and any(pris.get(v) for v in voisins(*k))), key=lambda k: aire['Bordeaux'][k]); pris[k] = 'Bordeaux'; quart['Bordeaux'].append((k, t))
# puis Ambès, dont la zone industrielle n'aurait plus de place entre les deux fleuves
k = min((k for k in aire['Ambès'] if libre(k)), key=lambda k: ecart(k, coeur('Ambès'))); centre['Ambès'] = k; pris[k] = 'Ambès'
k = max((v for v in voisins(*k) if libre(v)), key=lambda v: aire['Ambès'].get(v, 0)); pris[k] = 'Ambès'; quart['Ambès'].append((k, 'industriel'))
# les centres : chaque ville prend la case la plus proche de son bourg, les plus serrées d'abord
for n in sorted(VILLES, key=lambda n: sum(a for k, a in aire[n].items() if libre(k))):
    if n in centre: continue
    k = min((k for k in part if libre(k) and k not in pris and ecart(k, coeur(n)) < 4), key=lambda k: ecart(k, coeur(n)) - .8 * aire[n].get(k, 0)); centre[n] = k; pris[k] = n
# puis leurs autres quartiers, sur les cases bâties de la commune qui touchent la ville
for n in VILLES: quart[n].insert(0, (centre[n], 'centre'))
for tour in range(7):
    for n, (_, q) in VILLES.items():
        q = q.split()
        if tour >= len(q) or n in ('Bordeaux', 'Ambès'): continue
        T = [k for k, _ in quart[n]]
        C = [k for k in {v for t in T for v in voisins(*t)} if libre(k) and k not in pris]
        if not C: print('sans place :', n, q[tour], file=sys.stderr); continue
        vise = {'aeroport': (-.715, 44.83), 'port': (-.53, 44.91)}.get(q[tour])
        k = min(C, key=(lambda k: ecart(k, vise)) if vise else (lambda k: -aire[n].get(k, 0) - part[k]['bati'] * 1.5 + .3 * ecart(k, coeur(n)))); pris[k] = n; quart[n].append((k, q[tour]))

num = lambda k: k[1] * COLS + k[0]
ordre = ['Ciron', 'Dropt', 'Garonne', 'Dronne', 'Isle', 'Dordogne', 'Leyre']
DEBIT = {'Ciron': 7, 'Dropt': 6, 'Garonne': 600, 'Dronne': 20, 'Isle': 60, 'Dordogne': 380, 'Leyre': 19}  # m³/s, ordres de grandeur
d = dict(cols=COLS, rows=ROWS, lon0=LON0, lat1=LAT1, dx=round(DX, 6), dy=round(DY, 6), sol=''.join(TER[c, r] for r in range(ROWS) for c in range(COLS)),
    fleuves=[dict(nom=n, debit=DEBIT[n], cases=[num(k) for k in riv[n]]) for n in ordre],
    villes=[dict(nom=n.replace("'", '’'), pop=round(p * 1000), cub=int(n in CUB), q=[[num(k), t] for k, t in quart[n]]) for n, (p, _) in VILLES.items()])
with open(os.path.join(os.path.dirname(__file__), '..', 'js', '02b-gironde.js'), 'w', encoding='utf-8') as f:
    f.write('"use strict";\n// Fabriqué par outils/gironde.py (ESA WorldCover 2021, Terrain Tiles, communes IGN-INSEE) : ne pas modifier à la main.\n// sol, case par case : m mer et estuaire, l lac, f forêt, c collines, p plaine, v vigne, g prairie, d dune, . hors du département ; fleuves d’amont en aval ; villes : population de 1999, quartiers [case, type].\nconst GIRONDE = ' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')
from collections import Counter
print('berges', [(k, any(v in lit for v in voisins(*k)), TER[k]) for k in BERGES]); print(Counter(d['sol']), 'quartiers', len(pris), {n: len(L) for n, L in riv.items()})
if len(sys.argv) > 1:
    from PIL import ImageDraw
    e = 22; im = Image.new('RGB', (int((COLS + 1) * e), int(ROWS * e * .866 + e)), '#222'); g = ImageDraw.Draw(im)
    COL = dict(m='#3b7fb5', l='#6fb6dd', f='#3f7a34', c='#a2a65a', p='#d8cf6e', v='#9a5a86', g='#8fc95a', d='#f3e0a0'); COL['.'] = '#6a6457'
    QC = dict(centre='#ffffff', residentiel='#ffb36b', affaires='#7cc0f2', industriel='#8d8f96', hopital='#ff5a4a', aeroport='#c3b0ea', port='#222266')
    qt = {k: t for n in quart for k, t in quart[n]}
    for r in range(ROWS):
        for c in range(COLS):
            x, y = (c + .5 + (r & 1) / 2) * e, (r * .866 + .6) * e
            g.polygon([(x + a * e, y + b * e) for a, b in ((0, .577), (.5, .289), (.5, -.289), (0, -.577), (-.5, -.289), (-.5, .289))], fill=QC[qt[c, r]] if (c, r) in qt else COL[TER[c, r]])
            if (c, r) in lit: g.ellipse([x - 5, y - 5, x + 5, y + 5], fill='#1e5fa0')
    for n, k in centre.items(): g.text(((k[0] + .2 + (k[1] & 1) / 2) * e, (k[1] * .866 + .3) * e), n[:12], fill='#000')
    im.save(sys.argv[1])
