"use strict";
// ============================================================ la carte réelle de la Gironde : terrain, villes, lieux, et les réseaux tels qu'on les reprend en 2000
// Les données (GIRONDE, 02b-gironde.js) viennent d'outils/gironde.py. Les ouvrages sont posés près de leur vraie place, sur la première case qui les accepte.
const caseGir = (lon, lat) => {  // la case d'un lieu
  const D = GIRONDE, r0 = Math.round((D.lat1 - lat) / D.dy); let b = null, bd = Infinity;
  for (let r = Math.max(0, r0 - 1); r <= Math.min(ROWS - 1, r0 + 1); r++) for (let c = 0; c < COLS; c++) { const d = (c + (r & 1) / 2 - (lon - D.lon0) / D.dx) ** 2 + .75 * (r - (D.lat1 - lat) / D.dy) ** 2; if (d < bd) { bd = d; b = LISTE[r * COLS + c]; } }
  return b;
};
const LIEUX_GIR = [['Dune du Pilat', -1.213, 44.59], ['Phare de Cordouan', -1.173, 45.586, 'phare'], ['Citadelle de Blaye', -.67, 45.14, 'citadelle']];  // nom, longitude, latitude, dessin du moteur
function terrainReel() {
  const D = GIRONDE, SOL = { m: 'mer', l: 'lac', f: 'foret', c: 'colline', p: 'plaine', v: 'prairie', g: 'prairie', d: 'dune' };
  nouvelleGrille(D.cols, D.rows);
  LISTE.forEach((t, i) => { const s = D.sol[i]; t.brume = s === '.'; t.t = SOL[s] || 'prairie'; t.e = 0; t.m = bruit(t.col * .3, t.row * .3); t.vigne = s === 'v';
    const k = hache(t.q, t.r, 47);  // des pins dans les Landes et le Médoc, des feuillus à l'est de la Garonne, des rangs de vigne ; pas les palmiers que le moteur sème au sud de sa carte
    t.nature = s === 'f' ? (t.col > 25 && t.row < 46 && k < .6 ? 'feuillue' : 'coniferes') : s === 'v' ? (k < .7 ? 'vigne' : 'prairie') : s === 'c' ? 'feuillue' : s === 'p' ? 'ble' : s === 'd' || s === '.' ? '' : k < .7 ? 'prairie' : 'verger'; });
  for (const t of LISTE) if (t.t === 'mer' && voisins(t).some(n => !estEau(n) && !n.brume)) t.t = 'cote';
  // les fleuves : une case de confluent appartient à plusieurs ; son débit est celui du plus gros, et un affluent s'arrête de dessiner là où il le rejoint
  const suite = new Map(), plusGros = [...D.fleuves].sort((a, b) => b.debit - a.debit);
  for (const f of plusGros) {
    const c = f.cases.map(i => LISTE[i]), n = c.findIndex(t => estEau(t) || suite.has(t)), L = n < 0 ? c : c.slice(0, n + 1);
    L.forEach((t, i) => { if (!estEau(t) && !suite.has(t)) { suite.set(t, L[i + 1] || null); t.debit = f.debit; if (t.t === 'foret' || t.t === 'colline') t.t = 'prairie'; } });
    CHAINES.push(Object.assign([...L], { large: f.debit > 300 ? 2 : f.debit > 50 ? 1.4 : 1 }));
  }
  const reste = t => { let n = 0; while ((t = suite.get(t))) n++; return n; };  // (combien de cases jusqu'à l'embouchure : l'amont passe avant l'aval dans RIV)
  RIV = [...suite.keys()].sort((a, b) => reste(b) - reste(a)); RIV.forEach((t, i) => { t.riviere = i; });
  for (const t of RIV) { const s = suite.get(t); t.aval = s?.riviere ?? -1; if (s && estEau(s)) t.versMer = s; }
  D.villes.forEach((d, n) => {
    const v = { nom: d.nom, centre: LISTE[d.q[0][0]], couleur: COULEURS_V[n % COULEURS_V.length], tuiles: [], rang: d.q.length > 1 ? 'ville' : 'village', rayon: 1, i: n, servie: true, fondee: AN0, prochaine: AN0 + 3 + Math.floor(hache(n, 1, 7) * 20), prochNiv: AN0 + 2 + Math.floor(hache(n, 2, 7) * 12), k: 1 };
    for (const [i, q] of d.q) { const t = LISTE[i]; Object.assign(t, { ville: v, quartier: q, t: 'ville', niv: q === 'centre' ? (d.pop > 5e4 ? 3 : d.pop > 15e3 ? 2 : 1) : d.pop > 2e5 ? 2 : 1 }); v.tuiles.push(t); }
    v.base = v.tuiles.length; v.k = d.pop / habVille(v); v.hab = habVille(v); VILLES.push(v);
  });
  for (const [nom, lon, lat, dessin] of LIEUX_GIR) {
    const c = caseGir(lon, lat), t = nom === 'Dune du Pilat' ? LISTE.find(t => t.t === 'dune') : dessin === 'phare' ? [c, ...voisins(c)].find(estEau) : [c, ...voisins(c)].find(t => libre(t));
    if (t) { t.site = nom; t.dessin = dessin; if (dessin === 'phare') t.t = 'dune'; }  // un îlot de sable au large
  }
  FRONT_T = caseGir(-.02, 45.1); FRONT_T = LISTE.filter(t => libre(t) && !t.vigne && voisins(t).some(n => n.brume)).sort((a, b) => dist(a, FRONT_T) - dist(b, FRONT_T))[0];  // vers le Périgord
  for (const t of LISTE) t.ferme = !libre(t) || t === FRONT_T || VILLES.some(v => v.tuiles.some(x => dist(x, t) < 2)) ? null : t.vigne ? (hache(t.q, t.r, 41) < .4 ? 'vigne' : null) : t.t === 'plaine' && hache(t.q, t.r, 41) < .4 ? 'culture' : t.t === 'prairie' && hache(t.q, t.r, 41) < .15 ? 'elevage' : null;
}

// ------------------------------------------------------------ les ouvrages en service en 2000 : [type, niveau, nom, longitude, latitude, année de construction]
const OUVRAGES_GIR = [
  ['nucleaire', 3, 'Centrale du Blayais, tranches 1 à 3', -.69, 45.256, 1982], ['nucleaire', 1, 'Centrale du Blayais, tranche 4', -.66, 45.27, 1983], ['tac', 2, 'Centrale d’Ambès', -.56, 45.03, 1985],
  ['poste', 3, 'Poste de Braud', -.62, 45.24, 1981], ['poste', 3, 'Poste de Cubnezais', -.41, 45.08, 1978], ['poste', 3, 'Poste de Saucats', -.60, 44.66, 1979], ['poste', 2, 'Poste du Marquis', -.47, 45.0, 1965], ['poste', 2, 'Poste de Bruges', -.63, 44.95, 1968], ['poste', 2, 'Poste de Pessac', -.78, 44.80, 1972],
  ['poste', 2, 'Poste de Floirac', -.44, 44.83, 1970], ['poste', 2, 'Poste de Villenave', -.55, 44.74, 1974], ['poste', 1, 'Poste de Libourne', -.20, 44.95, 1976], ['poste', 1, 'Poste de Langon', -.22, 44.51, 1980], ['poste', 1, 'Poste de Facture', -.93, 44.66, 1971], ['poste', 1, 'Poste de Lesparre', -.90, 45.27, 1984],
  ['incin', 3, 'Incinérateur de Bègles', -.53, 44.79, 1998], ['incin', 3, 'Incinérateur de Cenon', -.48, 44.86, 1984], ['tri', 3, 'Centre de tri de Bègles', -.52, 44.77, 1998], ['tri', 1, 'Centre de tri d’Illats', -.38, 44.60, 1998],
  ['decharge', 3, 'Décharge de Lapouyade', -.28, 45.10, 1994], ['decharge', 2, 'Décharge d’Audenge', -.95, 44.72, 1990], ['decharge', 1, 'Décharge de Naujac', -1.03, 45.25, 1990], ['compost', 2, 'Compostage de Saint-Selve', -.48, 44.67, 1995], ['compost', 1, 'Compostage de Vensac', -1.03, 45.41, 1995],
  ['decheterie', 1, 'Déchèterie de Mérignac', -.74, 44.87, 1992], ['decheterie', 1, 'Déchèterie de Libourne', -.2, 44.88, 1993],
  ['garage', 2, 'Dépôt de Bordeaux', -.66, 44.77, 1985], ['garage', 1, 'Dépôt de Lormont', -.47, 44.90, 1988], ['garage', 1, 'Dépôt de Libourne', -.27, 44.88, 1988], ['garage', 1, 'Dépôt de Langon', -.28, 44.53, 1988], ['garage', 1, 'Dépôt du Bassin', -1.02, 44.70, 1988], ['garage', 1, 'Dépôt du Médoc', -.96, 45.26, 1988], ['garage', 1, 'Dépôt de Blaye', -.60, 45.12, 1988], ['garage', 1, 'Dépôt du Réolais', -.06, 44.65, 1988],
  ['quai', 1, 'Quai de transfert du Médoc', -.90, 45.22, 1995], ['quai', 1, 'Quai de transfert de Langon', -.2, 44.60, 1995], ['quai', 1, 'Quai de transfert du Libournais', -.1, 44.92, 1995],
  ['step', 3, 'Station Louis-Fargue', -.56, 44.87, 1974], ['step', 3, 'Station Clos de Hilde', -.53, 44.80, 1996], ['step', 2, 'Station de Biganos', -1.0, 44.67, 1974], ['step', 1, 'Station de Libourne', -.25, 44.90, 1985], ['step', 1, 'Station de Langon', -.24, 44.57, 1985],
  ['forage', 3, 'Champ captant du Thil-Gamarde', -.70, 44.93, 1970], ['forageP', 3, 'Source de Budos et forages de Léognan', -.6, 44.71, 1968], ['forageP', 3, 'Forages de Saint-Médard', -.79, 44.91, 1972], ['forageP', 3, 'Forages de Pessac', -.72, 44.76, 1975], ['forageP', 3, 'Forages de l’Entre-deux-Mers', -.42, 44.87, 1978], ['forageP', 2, 'Forages de Carbon-Blanc', -.44, 44.91, 1980],
  ['prise', 2, 'Prise d’eau de la Garonne', -.46, 44.75, 1990], ['potab', 2, 'Usine de potabilisation de Cadaujac', -.48, 44.78, 1990],
  ['chateau', 3, 'Réservoir de Béquet', -.62, 44.75, 1965], ['chateau', 3, 'Réservoir de Mérignac', -.75, 44.84, 1970], ['chateau', 3, 'Réservoir de Lormont', -.46, 44.88, 1972], ['forageP', 2, 'Forages du Bassin', -1.08, 44.60, 1975], ['forageP', 1, 'Forage du Nord-Bassin', -1.05, 44.76, 1980], ['chateau', 2, 'Château d’eau du Bassin', -1.12, 44.60, 1975],
];
const DETTE_GIR = { facile: 2000, normal: 3000, difficile: 4000 };  // M€, remboursés en 20 ans
// les lignes de transport : [de, à, kV, combien]
const LIGNES_GIR = [
  ['Centrale du Blayais, tranches 1 à 3', 'Poste de Braud', 400, 2], ['Centrale du Blayais, tranche 4', 'Poste de Braud', 400, 1], ['Poste de Braud', 'Poste de Cubnezais', 400, 3], ['Poste de Cubnezais', 'Poste de Saucats', 400, 2],
  ['Centrale d’Ambès', 'Poste du Marquis', 225, 1], ['Poste de Cubnezais', 'Poste du Marquis', 225, 2], ['Poste du Marquis', 'Poste de Bruges', 225, 1], ['Poste du Marquis', 'Poste de Floirac', 225, 1], ['Poste de Bruges', 'Poste de Pessac', 225, 1], ['Poste de Floirac', 'Poste de Villenave', 225, 1],
  ['Poste de Villenave', 'Poste de Saucats', 225, 2], ['Poste de Saucats', 'Poste de Pessac', 225, 2], ['Poste de Saucats', 'Poste de Facture', 225, 1], ['Poste de Saucats', 'Poste de Langon', 225, 1], ['Poste de Cubnezais', 'Poste de Libourne', 225, 1], ['Poste de Libourne', 'Poste de Langon', 225, 1], ['Poste de Bruges', 'Poste de Lesparre', 225, 1],
];
/** La case la plus proche du lieu qui accepte l'ouvrage ; une station d'épuration ou un ouvrage d'eau garde un passage libre vers sa ville. */
function posteGir(type, c) { return LISTE.filter(t => dist(t, c) < 9 && !raison(t, type)).sort((a, b) => dist(a, c) - dist(b, c) || a.k.localeCompare(b.k))[0]; }
const age = (u, an) => { u.debut = (an - AN0) * 365 * 1440; return u; };
function reseauGironde() {
  S.rd.acquis = ['fuites', 'desodo', 'cag', 'ozone', 'tasseuse', 'lixiviats', 'selective', 'desulfu', 'scada', 'tarifs']; S.grace = 30 * 1440;
  const par = {}, poser = (type, niveau, nom, lon, lat, an) => { const t = posteGir(type, caseGir(lon, lat)); if (!t) { console.warn('sans place :', nom); return null; } const u = age(creerUnite(t, type, { immediat: true, nom, niveau }), an); par[nom] = u; return u; };
  creerUnite(FRONT_T, 'frontiere', { immediat: true, nom: 'Interconnexion avec le Périgord' });
  for (const o of OUVRAGES_GIR) poser(...o);
  const ville = n => VILLES.find(v => v.nom === n), unites = ty => UNITES.filter(u => u.type === ty), pres = (L, t) => [...L].sort((a, b) => dist(a, t) - dist(b, t) || a.k.localeCompare(b.k));
  // ---- électricité : le transport en 400 et 225 kV, puis la répartition en 63 kV
  for (const [a, b, kv, n] of LIGNES_GIR) for (let i = 0; i < n; i++) tracerLigne(par[a].t, par[b].t, kv, { immediat: true });
  for (let i = 0; i < 2; i++) tracerLigne(par['Poste de Cubnezais'].t, FRONT_T, 400, { immediat: true });
  const postes = unites('poste').map(u => u.t), besoin = v => v.tuiles.reduce((s, t) => s + mwQ(t), 0), relies = new Set(), reste = [...VILLES].sort((a, b) => besoin(b) - besoin(a));
  const cabler = (v, cibles, n) => { for (const c of pres(cibles, v.centre)) { if (!n) break; if (c !== v.centre && tracerLigne(v.centre, c, 63, { immediat: true })) n--; } return n; };
  while (reste.length) {  // les plus grosses villes d'abord, sur plusieurs postes ; une ville cernée par ses voisines passe par l'une d'elles
    const i = reste.findIndex(v => { const n = Math.ceil(besoin(v) / 75), C = [...relies].map(x => x.centre); return besoin(v) < 30 ? cabler(v, [...postes, ...C], 2) < 2 : cabler(v, postes, n) < n || cabler(v, C, 1) < 1; });  // (une petite ville : deux lignes vers ce qu'elle a de plus près)
    if (i < 0) break; relies.add(reste[i]); reste.splice(i, 1);
  }
  for (const u of unites('incin')) tracerLigne(u.t, pres([...postes, ...VILLES.map(v => v.centre)], u.t).find(c => chemin(u.t, c)), 63, { immediat: true });
  // ---- eau et égouts : un réseau pour la métropole, un pour le Bassin, et un par ville ailleurs
  const tuyaux = (a, b, type, an) => { const p = cheminEau(a, b, FAM[type]); if (p) for (let i = 1; i < p.length; i++) ajouteArete(p[i - 1], p[i], type, an); return !!p; };
  const bord = (v, t) => pres(v.tuiles, t)[0];
  const arbre = (vs, type, an) => {  // de proche en proche
    const dedans = [vs[0]], dehors = vs.slice(1);
    while (dehors.length) { let m = null; for (const a of dedans) for (const b of dehors) for (const x of a.tuiles) { const y = bord(b, x), d = dist(x, y); if (!m || d < m[0]) m = [d, b, x, y]; } tuyaux(m[2], m[3], type, an); dedans.push(m[1]); dehors.splice(dehors.indexOf(m[1]), 1); }
  };
  const raccorder = (u, vs, an) => {  // un ouvrage d'eau vers la ville du réseau la plus proche
    const type = TYPES[u.type].role === 'epuration' ? 'usee' : u.type === 'prise' ? 'brute' : 'potable', buts = u.type === 'prise' ? unites('potab').map(p => p.t) : pres(vs.map(v => bord(v, u.t)), u.t);
    if (!buts.some(b => tuyaux(u.t, b, type, an))) console.warn('ouvrage non relié :', u.nom);
  };
  const cub = VILLES.slice(0, GIRONDE.villes.filter(v => v.cub).length).concat(ville('Cestas')), bassin = ['La Teste-de-Buch', 'Arcachon', 'Gujan-Mestras', 'Biganos', 'Andernos-les-Bains', 'Lège-Cap-Ferret'].map(ville), eaux = UNITES.filter(estEauU);
  for (const [vs, an] of [[cub, 1968], [bassin, 1975]]) { arbre(vs, 'potable', an); arbre(vs, 'usee', an); }
  for (const u of unites('potab')) u.etapes = ['sable', 'charbon', 'ozone'];
  for (const u of eaux) { const v = VILLES.find(v => u.nom.endsWith(' ' + v.nom)) || VILLES.map(v => [dist(bord(v, u.t), u.t), v]).sort((a, b) => a[0] - b[0])[0][1]; raccorder(u, cub.includes(v) ? cub : bassin.includes(v) ? bassin : [v], 1975); }
  for (const v of VILLES) if (!cub.includes(v) && !bassin.includes(v)) {
    const pour = (type, niveau, nom, an) => { const t = posteGir(type, v.centre); if (!t) return; const u = age(creerUnite(t, type, { immediat: true, nom: `${nom} ${/^[AEIOUÉ]/.test(v.nom) ? 'd’' : 'de '}${v.nom}`.replace('de Le ', 'du '), niveau }), an); raccorder(u, [v], an); };
    pour('forageP', 1, 'Forage', 1978); pour('chateau', 1, 'Château d’eau', 1970);
    if (!eaux.some(u => u.type === 'step' && u.nom.endsWith(' ' + v.nom))) pour('lagunage', Math.min(3, Math.ceil(v.hab * 1.2 / 5000)), 'Lagunage', 1988);
  }
  // ---- la dette du Blayais et des réseaux, reprise avec eux
  const dette = DETTE_GIR[S.diff]; emprunter(dette); S.argent -= dette * 1e6;
  // ---- déchets : le tri commence, la flotte suit le besoin
  Object.assign(S.dec.modes, { verre: 1, emb: 1 }); S.dec.camions = Math.ceil(besoinCamions() * 1.2);
  for (const v of VILLES) { bacs(v); const p = prodEstimee(v) * 1.15 + v.tuiles.filter(t => t.quartier === 'industriel').length * 4; v.moy = { res: p * .75, emb: p * .2, verre: p * .08, bio: p * .05 }; }  // des bacs déjà à la bonne taille
  for (const u of unites('decharge')) { u.rempli = capVol(u) * .35; S.dec.L.prod += u.rempli; S.dec.L.enfoui += u.rempli; }
  S.ordre = ['imp']; for (const u of UNITES) if (TYPES[u.type].f && !TYPES[u.type].fatal) S.ordre.push(u.id); trierOrdre();
  dessinerEau();
}
