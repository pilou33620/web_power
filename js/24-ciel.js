"use strict";
// ============================================================ ciel : jour et nuit, météo, saisons, pannes et pollution vues sur la carte
// Rendus par le moteur, d'après l'horloge, la météo et l'état des réseaux du jeu.
const SAISON_MOIS = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0];  // hiver, printemps, été, automne
/** L'heure du moteur (jour 7 h 30 – 18 h 30, crépuscule jusqu'à 21 h, aube dès 5 h), d'après la hauteur du soleil : les jours d'hiver sont plus courts. */
function heureMoteur(m) {
  const h = heure(m), u = clamp((.2 - soleil(m).el) / .28, 0, 1); if (u >= 1) return h < 12 ? clamp(h, 0, 5) : clamp(h, 21, 24);
  if (u > 0) return h < 12 ? 7.5 - u * 2.5 : 18.5 + u * 2.5;
  let d = 0; while (d < 9 && soleil(m - h * 60 + (12.5 + d) * 60).el > .2) d += .25;  // demi-durée du plein jour
  return 13 + 5.5 * clamp((h - 12.5) / Math.max(1, d), -1, 1);
}
const pluieDe = (w, m) => (S.evt && S.evt.tempete > m ? 1 : clamp((w.neb - .72) / .25, 0, 1));
function genreMeteo(w, m) {  // un des WEATHERS du moteur
  const mo = date(m).getUTCMonth(), h = heure(m), matin = (mo >= 9 || mo <= 1) && h > 4.5 && h < 9.5 && w.vent < 5, froid = w.temp < 1.5;
  if (S.evt && S.evt.tempete > m) return froid ? 'blizzard' : 'orage';
  if (pluieDe(w, m) > 0) return froid ? 'neige' : 'pluie';
  return matin ? 'brume' : w.temp > 30 ? 'canicule' : w.temp < -2 ? 'gel' : w.neb > .6 ? 'nuageux' : 'clair';
}
// une ville coupée par le délestage reste noire (une part des villes servies, toujours les mêmes d'abord)
const coupee = v => S.delestage > 1 && hache(v.centre.q, v.centre.r, 61) < clamp(S.delestage / Math.max(1, S.demServie), .15, 1);
const marcheU = u => !u.fin && (estDecU(u) && TYPES[u.type].tj ? enService(u) && u.q > 1 : TYPES[u.type].mw ? actifU(u) && Math.abs(u.p) > .5 : enService(u) && alimente(u) > 0);
let cleNoir = '', cleSec = '';
/** Courant, eau et fumées de chaque quartier : sans courant, ses fenêtres s'éteignent ; sans eau, ses bassins et ses champs sèchent ; à l'arrêt, il ne fume plus. */
function majQuartiers() {
  const noirs = [], secs = [];
  for (const v of VILLES) { if (!v.servie || coupee(v)) noirs.push(...v.tuiles.map(num)); if (v.res && v.res.taux < .6) secs.push(...v.tuiles.map(num)); }
  for (const u of UNITES) { const ok = marcheU(u), it = caseM(u.t).building; if (it) it.calme = !ok; if (!ok && !u.fin) noirs.push(num(u.t)); }
  if (S.evt.secheresse > S.min) for (const t of LISTE) if (t.ferme) secs.push(num(t));
  if (noirs.join() !== cleNoir) { cleNoir = noirs.join(); E3.ville.eteindre(noirs); }
  if (secs.join() !== cleSec) { cleSec = secs.join(); E3.ville.assecher(secs); }
}
/** Pollution vue sur la carte : l'air autour du charbon et de l'incinérateur, la rivière en aval des rejets, le sol des décharges pleines et des dépôts sauvages. */
function majPollution(w) {
  const P = new Map(), noter = (t, k, x) => { if (x > .04 && !t.brume) { const p = P.get(t) || P.set(t, { i: num(t) }).get(t); p[k] = Math.min(1, Math.max(p[k] || 0, x)); } };
  for (const u of UNITES) {
    if (u.fin) continue;
    const air = (estCharbon(u) ? (amel(u, 'filtres') ? .25 : .8) : u.type === 'incin' ? (amel(u, 'fumees') ? .1 : .4) : 0) * (marcheU(u) ? 1 : 0);
    if (air) { noter(u.t, 'air', air); for (const n of voisins(u.t)) noter(n, 'air', air * .6); }
    if (u.type === 'decharge') { const r = (u.rempli || 0) / capVol(u); if (r > .8) { noter(u.t, 'sol', r); for (const n of voisins(u.t)) if (!n.ville) noter(n, 'sol', (r - .8) * 3); } }
  }
  RIV.forEach((t, i) => noter(t, 'eau', ((S.eau.pollu?.[i] || 0) - .15) * 1.2));
  for (const v of VILLES) if (v.sauvage > v.hab / 1000) for (const t of v.tuiles) noter(t, 'sol', clamp(v.sauvage / Math.max(1, v.hab / 1000) * .12, 0, .8));
  E3.pollution.set([...P.values()]); E3.pollution.vent(E3.weather.s.windDir, clamp(w.vent / 25, 0, 1));
}
const debutPanne = new WeakMap();  // unité → minute du début de sa panne (hors de l'unité, qui est sauvegardée)
let meteoTic = 0, fumTic = 0, foudreTic = 2, lentTic = 0, moisVu = -1, cleEpid = '', cortegeTic = 0;
/** Les grévistes de la collecte défilent au centre de chaque ville et devant leurs dépôts ; animCiel relance le cortège (14 s) tant que la grève dure. */
function cortege() {
  cortegeTic = 15; const defile = (t, ou) => t && E3.ville.evenement('cortege', caseM(t), { ou });
  for (const v of VILLES) defile(v.tuiles.find(t => t.quartier === 'centre'), 'centre'); for (const u of UNITES) if (u.type === 'garage' && !u.fin) defile(u.t, 'garage');
}
function animCiel(dt) {
  const w = meteo(S.min), d = date(S.min), mo = d.getUTCMonth(), vite = !S.pause && VITESSES[S.vit][0] >= 1440;  // au-delà d'un jour par seconde, le ciel reste à midi plutôt que de clignoter
  // les vues des réseaux, où l'on construit, restent en plein jour
  const A = E3.ambiance, W = E3.weather, but = vite || vue !== 'carte' ? 13 : heureMoteur(S.min), ec = ((but - A.hour + 36) % 24) - 12; A.setHour(A.hour + ec * Math.min(1, dt * 3));
  W.windBase = Math.min(1, .15 + clamp(w.vent / 25, 0, 1) * .6); W.s.windDir = .6 + Math.sin(S.min / 4000);
  if ((meteoTic -= dt) < 0) { meteoTic = vite ? 5 : 1; const g = genreMeteo(w, S.min); if (g !== W.current) W.set(g); MOTEUR.saison(SAISON_MOIS[mo]); }
  teinterPaysage(Math.min(1, dt * 6));  // les vues des réseaux assombrissent la carte
  if ((lentTic -= dt) < 0) {
    lentTic = 1; majQuartiers(); majPollution(w); if (S.dec.greve > S.min && --cortegeTic < 0) cortege();
    if (!vite && mo !== moisVu) { moisVu = mo; const v = VILLES[Math.floor(Math.random() * VILLES.length)]; for (const x of mo === 11 || mo === 6 ? VILLES : [v]) { const c = x.tuiles.find(t => t.quartier === 'centre'); if (c) E3.ville.evenement(mo === 11 ? 'noel' : mo === 6 ? 'fete' : mo === 1 ? 'carnaval' : 'marche', caseM(c)); } }
    const ep = (S.eau.crises || []).filter(c => c.fin > S.min).map(c => c.v).join(); if (ep !== cleEpid) { cleEpid = ep; for (const v of VILLES) { const h = ep.includes(v.nom) && v.tuiles.find(t => t.quartier === 'hopital'); if (h) E3.ville.evenement('epidemie', caseM(h)); } }
  }
  // une installation qui tombe en panne fume noir deux jours
  if ((fumTic -= dt) < 0) { fumTic = .12; for (const u of UNITES) { if (!(u.panne > S.min)) { debutPanne.delete(u); continue; } if (!debutPanne.has(u)) debutPanne.set(u, S.min); if (S.min - debutPanne.get(u) < 2880) { const c = caseM(u.t); E3.particles.emit('smoke', c.x + (Math.random() - .5) * .3, Math.max(c.h, 0) + .35, c.z + (Math.random() - .5) * .3); } } }
  // la foudre frappe un pylône pendant l'orage
  if (W.current === 'orage' && (foudreTic -= dt) < 0) { foudreTic = 3 + Math.random() * 5; const P = LIGNES.flatMap(l => l.pylones.map(p => [p.x, p.z, p.y + .62 * ECH_KV[l.kv]])), p = P[Math.floor(Math.random() * P.length)]; if (p) W.strike(...p); }
}
