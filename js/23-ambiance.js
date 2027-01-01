"use strict";
// ============================================================ routes et circulation
// Le jeu choisit les cases où passent les routes ; web_engine_3D les dessine, et y fait rouler voitures, bus, camions, train et bateaux. Décor, sans effet sur la simulation.
// b : une tuile, ou un ensemble de tuiles (la première atteinte termine) ; une route existante coûte moins cher, pour former des troncs communs
const cheminRoute = (a, b, deja = null) => {
  const fin = t => (b instanceof Set ? b.has(t) : t === b), d = new Map([[a, 0]]), bord = new Map(d), prev = new Map([[a, null]]), vu = new Set();  // bord : les tuiles atteintes, pas encore visitées
  const poids = t => (t.t === 'montagne' ? 12 : t.t === 'colline' ? 2 : t.t === 'foret' ? 1.3 : t.ville ? .6 : t.occ || t.ferme ? 8 : 1) * (deja && deja.has(t) ? .4 : 1);  // la route contourne les quartiers, les fermes et les montagnes
  let bout = null;
  for (;;) {
    let t = null, m = Infinity; for (const [k, v] of bord) if (v < m) { m = v; t = k; }
    if (!t) break; if (fin(t)) { bout = t; break; } vu.add(t); bord.delete(t);
    for (const n of voisins(t)) if (!vu.has(n) && (fin(n) || (!n.brume && !estEau(n)))) { const c = m + poids(n); if (c < (d.get(n) ?? Infinity)) { d.set(n, c); bord.set(n, c); prev.set(n, t); } }
  }
  if (!bout) return null; const p = []; for (let t = bout; t; t = prev.get(t)) p.unshift(t); return p;
};
let cleTrafic = '', cleRail = '';
function dessinerRoutes() {
  const liens = [], vus = new Set(), reseau = new Set(VILLES.flatMap(v => v.tuiles)), routes = new Set();
  const tracer = p => { if (!p || p.length < 2) return; for (const t of p) { reseau.add(t); if (!t.ville && !t.occ && !t.ferme) routes.add(t); } };
  // chaque ville vers ses deux voisines les plus proches, et la première vers la frontière ou le bord de la région
  VILLES.forEach(v => VILLES.filter(x => x !== v).sort((x, y) => dist(x.centre, v.centre) - dist(y.centre, v.centre)).slice(0, 2).forEach(x => { const k = [v.nom, x.nom].sort().join('|'); if (!vus.has(k)) { vus.add(k); liens.push([v.centre, x.centre]); } }));
  liens.sort((x, y) => dist(x[0], x[1]) - dist(y[0], y[1]));
  const bordure = LISTE.filter(t => !t.brume && !estEau(t) && t.t !== 'montagne' && voisins(t).some(n => n.brume)).sort((x, y) => dist(x, VILLES[0].centre) - dist(y, VILLES[0].centre))[0], sortie = FRONT_T || bordure;
  if (sortie) liens.push([VILLES[0].centre, sortie]);
  for (const [a, b] of liens) tracer(cheminRoute(a, b, reseau));
  // puis une desserte vers chaque ouvrage et chaque ferme que rien ne touche, du plus proche au plus loin
  const loin = t => Math.min(...VILLES.map(v => dist(v.centre, t)));
  for (const t of [...UNITES.filter(u => u.type !== 'frontiere' && !estEau(u.t)).map(u => u.t).sort((x, y) => loin(x) - loin(y)), ...LISTE.filter(t => t.ferme)]) if (!reseau.has(t) && !voisins(t).some(n => reseau.has(n))) tracer(cheminRoute(t, reseau, reseau));
  for (const t of LISTE) { const c = caseM(t); if (!c.building) E3.ville.route(c, routes.has(t)); }
  E3.ville.refaire();
  // le trafic suit la population et la flotte de collecte ; il ne repart de zéro que si les routes ou lui ont changé
  const hab = VILLES.reduce((s, v) => s + v.hab, 0), n = Math.round(clamp(6 + hab / 4000, 6, 70) / 6) * 6, cle = n + '|' + [...routes].map(num).sort((a, b) => a - b).join();
  const voie = VILLES.length > 1 ? cheminRoute(VILLES[0].centre, VILLES[1].centre, routes) : null, cleR = voie && voie.length > 3 ? voie.map(num).join() : '';
  if (cle === cleTrafic && cleR === cleRail) return; cleTrafic = cle;
  const V = E3.vehicles, rng = E3.ville.rng; V.clear(); V.addCars(n, rng);
  // le train entre les deux premières villes, sur sa voie le long de la route
  if (cleR !== cleRail) { cleRail = cleR; E3.rails.clear(); if (cleR) E3.rails.add(voie.map(caseM)); }
  if (cleR && E3.rails.lines[0]) V.addTrain(E3.rails.lines[0], 4);
  const mers = LISTE.filter(t => t.t === 'mer' && !t.brume && !t.occ && voisins(t).every(x => estEau(x) && !x.occ));
  for (let k = 0; k < Math.min(4, mers.length); k++) { const c = caseM(mers[Math.floor(k * mers.length / 4)]); V.addBoat(c.x, c.z, .9); }
}
