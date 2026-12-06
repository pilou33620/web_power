"use strict";
// ============================================================ nouvelle partie, sauvegarde, chargement
function toutEffacer() {
  for (const u of [...UNITES]) { jeter(u.grp); jeter(u.grue); jeter(u.halo); u.eti?.remove(); u.t.occ = null; }
  ARETES = new Map(); EAU_SALE = true; RESEAUX = []; EGOUTS = [];
  for (const l of [...LIGNES]) jeter(l.grp);
  UNITES = []; LIGNES = []; TRANSFOS = new Map(); ROTORS.length = 0; FUMEES.splice(0, FUMEES.length, ...FUMEES.filter(f => f.q && f.q.ville && f.q.ville.tuiles.indexOf(f.q) < f.q.ville.base));
  for (const t of LISTE) t.npyl = 0;
  for (const v of VILLES) { for (const t of v.tuiles.slice(v.base)) { jeter(t.grpQ); t.grpQ = null; t.ville = null; t.quartier = null; t.t = t.t0; t.top = TERR[t.t].h; FUMEES.splice(0, FUMEES.length, ...FUMEES.filter(f => f.q !== t)); } v.tuiles.length = v.base; v.i = 0; v.hab = v.hab0; v.etaitServie = undefined; v.prochaine = AN0 + 5; v.rang = v.rang0 || v.rang; v.bac = null; if (!v.base) v.el?.remove(); }
  VILLES = VILLES.filter(v => v.base > 0);
  IMP.p = IMP.c = 0;
}
function genererCarte(def) {
  for (const v of VILLES) { for (const t of v.tuiles) jeter(t.grpQ); v.el?.remove(); }
  FUMEES.length = 0; ROTORS.length = 0; jeter(FRONT); FRONT = null;
  genererTerrain(def); construirePlateau();
  for (const v of VILLES) { v.hab0 = v.hab; v.rang0 = v.rang; for (const t of v.tuiles) dessinerQuartier(t, false); }
  dessinerFrontieres(); majAcceptation(); ARETES = new Map(); EAU_SALE = true; dessinerEau(); dessinerRoutes(); dessinerMini();
  selT = null; placeAnneau(selR, null); placeAnneau(survolR, null);
}
function installationsDepart() {  // 2000 : une ville nouvelle, sans aucune installation ; seule l'interconnexion de la région voisine attend à la frontière
  if (FRONT_T && !FRONT_T.occ) creerUnite(FRONT_T, 'frontiere', { immediat: true, nom: 'Interconnexion avec la région voisine' });
  S.ordre = ['imp']; trierOrdre(); S.dec.camions = 0;
  const v0 = VILLES[0]; v0.grace = S.min + S.grace; v0.etaitServie = false;  // un an pour la raccorder
}
function prechauffer() {
  majAcceptation(); topologie();
  const m0 = S.min; S.min = m0 - 1440;
  for (; S.min < m0; S.min += 15) { pas(S.min, true); reseau(); }
  S.min = m0; S.jour = nouveauCumul(); S.an = nouveauCumul();
  pas(S.min, true); reseau(); S.jour = nouveauCumul(); S.an = nouveauCumul();
  for (const [k, b] of INJ) if (!ILES.some(i => i.slack === k)) console.assert(Math.abs(b - BR.reduce((a, r) => a + (r.ba === k ? r.f : r.bb === k ? -r.f : 0), 0)) < 1e-3, 'loi des nœuds', k);
}
function nouvellePartie(diff, def = carteDef('valmont')) {
  toutEffacer(); genererCarte(def); S = etatInitial(diff); S.carte = def; gs = 99 + (def.graine || 0); uid = 0; IMP.cap = 0;
  installationsDepart(); dessinerFrontieres(); dessinerRoutes(); prechauffer();
  log(`${AN0} · ${CARTE.nom}. ${VILLES[0].nom}, ville nouvelle de ${nf(VILLES[0].hab)} habitants, sort de terre sans aucune installation : environ ${nf(pointeEstimee())} MW à la pointe, de l’eau à capter et des déchets à collecter. Vous avez un an pour l’équiper, puis jusqu’en 2050 pour faire grandir la région.`);
  log(`${ERES[0].nom} · ${ERES[0].txt}${FRONT_T ? ' L’interconnexion avec la région voisine attend à la frontière : une ligne 225 kV permet d’importer en attendant vos centrales.' : ' Sur une île, aucune interconnexion n’est possible.'}`, 'bon');
  S.enJeu = true; S.pause = false; S.vit = 1;
  if (BANC_ON) return;
  majBarre(); majLentilles(); majLentille(); couleurCables(); dessinerMini(); hud();
  ouvrir(!portrait() ? 'accueil' : 'carte');
  cible.set(VILLES[0].centre.x + 30, 0, VILLES[0].centre.z + 20); distc = 330; majCam();
  sauver();
}
const CLE = 'gridmaster-campagne-v1';
let sauverKO = false;  // prévient une seule fois quand le navigateur refuse d'enregistrer
function sauver() {
  if (!S?.enJeu || BANC_ON) return;
  try { localStorage.setItem(CLE, JSON.stringify(donneesPartie())); if (sauverKO) { sauverKO = false; log('La sauvegarde automatique fonctionne de nouveau.', 'bon'); } }
  catch (e) { if (!sauverKO) { sauverKO = true; log('Sauvegarde automatique impossible : le navigateur refuse d’enregistrer (navigation privée ou stockage plein). Exportez la partie depuis le menu pour ne pas la perdre.', 'mauvais'); toast('La partie n’est plus enregistrée : exportez-la depuis le menu.'); } }
}
function donneesPartie() {
  const d = { debut: AN0, S: { ...S, hist: S.hist.slice(-96), fhist: undefined, D: undefined }, uid, gs, carte: CARTE,
    unites: UNITES.map(u => ({ id: u.id, type: u.type, k: u.t.k, nom: u.nom, dispo: u.dispo, panne: u.panne, fin: u.fin, debut: u.debut, soc: u.soc, mode: u.mode, niv: u.niv, etapes: u.etapes, reut: u.reut, rempli: u.rempli, amelio: u.amelio })),
    aretes: [...ARETES.values()].map(e => [e.a.k, e.b.k, e.type, e.an]),
    lignes: LIGNES.map(l => ({ id: l.id, a: l.a.k, b: l.b.k, kv: l.kv, fin: l.fin, hs: l.hs, chemin: l.tuiles.map(t => t.k) })), villes: VILLES.map(v => ({ nom: v.nom, couleur: v.couleur, rang: v.rang, rayon: v.rayon, i: v.i, prochaine: v.prochaine, fondee: v.fondee, grace: v.grace, base: v.base, bac: v.bac, moy: v.moy, sauvage: v.sauvage, centre: v.centre.k, tuiles: v.tuiles.map(t => [t.k, t.quartier]) })) };
  return d;
}
const partieValide = d => d && typeof d === 'object' && d.S && typeof d.S.min === 'number' && DIFF[d.S.diff] && Array.isArray(d.unites) && Array.isArray(d.villes) && Array.isArray(d.lignes) && d.carte ? d : null;
// les parties de l'ancienne version (1900 → 2050) n'ont pas « debut » : leurs dates ne veulent plus rien dire
const ancienne = d => d.debut !== AN0;
const MSG_ANCIENNE = 'Cette partie vient de l’ancienne version du jeu (campagne 1900 → 2050) : elle ne peut plus être chargée. Lancez une nouvelle campagne, qui commence en 2000.';
function lireSauvegarde() { try { return partieValide(JSON.parse(localStorage.getItem(CLE))); } catch (e) { return null; } }
// export et import d'un fichier : une partie par fichier, pour en garder plusieurs ou changer d'appareil
function exporterPartie() {
  const d = S.enJeu ? donneesPartie() : lireSauvegarde(); if (!d) { toast('Aucune partie à exporter.'); return; }
  const a = document.createElement('a'), an = Math.floor(annee(d.S.min));
  a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
  a.download = `gridmaster-${(d.carte.id || 'carte')}-${an}.json`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(`Partie de ${an} exportée.`, 'ok');
}
function importerPartie() {
  const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';
  f.onchange = async () => {
    let d = null; try { d = partieValide(JSON.parse(await f.files[0].text())); } catch (e) { /* fichier illisible */ }
    if (!d) { toast('Ce fichier n’est pas une partie GridMaster.'); return; }
    if (charger(d)) { $('#modale').hidden = true; sauver(); }
  };
  f.click();
}
function charger(d = lireSauvegarde()) {
  if (!d) { toast('Aucune partie enregistrée.'); return false; }
  if (ancienne(d)) { toast(MSG_ANCIENNE); return false; }
  toutEffacer(); genererCarte(d.carte);
  S = Object.assign(etatInitial(d.S.diff), d.S, { fhist: Array(200).fill(50), enJeu: true, pause: true }); uid = d.uid; gs = d.gs;
  for (const v of VILLES) { for (const t of v.tuiles) { jeter(t.grpQ); t.grpQ = null; t.ville = null; t.quartier = null; t.t = t.t0; t.top = TERR[t.t].h; } v.el?.remove(); }
  FUMEES.splice(0, FUMEES.length, ...FUMEES.filter(f => !f.q)); VILLES = [];
  for (const x of d.villes) {
    const v = { ...x, centre: T.get(x.centre), tuiles: [], servie: false };
    for (const [k, q] of x.tuiles) { const t = T.get(k); Object.assign(t, { ville: v, quartier: q, t: 'ville' }); t.top = TERR.ville.h; v.tuiles.push(t); dessinerQuartier(t, false); }
    v.hab = v.hab0 = habVille(v); v.rang0 = v.base ? 'capitale' : v.rang; VILLES.push(v);
  }
  for (const s of d.unites) { const u = creerUnite(T.get(s.k), s.type, { immediat: !s.fin, nom: s.nom, fin: s.fin }); Object.assign(u, { id: s.id, dispo: s.dispo, panne: s.panne, debut: s.debut, soc: s.soc, mode: s.mode }); if (s.niv !== undefined) u.niv = s.niv; if (s.etapes) u.etapes = s.etapes; if (s.reut) u.reut = true; if (s.rempli !== undefined) u.rempli = s.rempli; if (s.amelio) u.amelio = s.amelio; }
  if (!d.S.dec) S.dec.camions = Math.ceil(besoinCamions() * 1.15);  // partie enregistrée avant les déchets
  for (const [a, b, ty, an] of d.aretes || []) ajouteArete(T.get(a), T.get(b), ty, an);
  dessinerEau(); dessinerRoutes(); topoEau();
  for (const s of d.lignes) { const l = tracerLigne(T.get(s.a), T.get(s.b), s.kv, { immediat: !s.fin, chemin: s.chemin.map(k => T.get(k)) }); if (l) Object.assign(l, { id: s.id, fin: s.fin, hs: s.hs }); if (l && l.fin) dessinerLigne(l); }
  dessinerFrontieres(); majAcceptation(); topologie(); dispatch(S.min); for (const u of [...UNITES, IMP]) u.p = actifU(u) ? u.c : 0; reseau();
  majBarre(); majLentilles(); majLentille(); couleurCables(); dessinerMini(); hud(); S.pause = false;
  ouvrir(!portrait() ? 'accueil' : 'carte'); cible.set(VILLES[0].centre.x + 30, 0, VILLES[0].centre.z + 20); majCam();
  toast(`Partie reprise au ${dateTxt(S.min)}.`, 'ok'); return true;
}
