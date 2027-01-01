"use strict";
// ============================================================ nouvelle partie, sauvegarde, chargement
function toutEffacer() {
  for (const u of UNITES) { jeter(u.halo); u.eti?.remove(); u.t.occ = null; }
  ARETES = new Map(); EAU_SALE = true; RESEAUX = []; EGOUTS = [];
  UNITES = []; LIGNES = []; TRANSFOS = new Map(); lignesSales = true;
  IMP.p = IMP.c = 0;
}
function genererCarte(def) {
  for (const v of VILLES) v.el?.remove();
  jeter(FRONT); FRONT = null;
  genererTerrain(def); construirePlateau();
  for (const v of VILLES) { v.hab0 = v.hab; v.rang0 = v.rang; for (const t of v.tuiles) dessinerQuartier(t, false); }
  dessinerFrontieres(); majAcceptation(); ARETES = new Map(); EAU_SALE = true; dessinerEau(); cleTrafic = cleRail = ''; routesSale = true; dessinerMini();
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
  if (def.reel) reseauGironde(); else installationsDepart();
  dessinerFrontieres(); prechauffer();
  if (def.reel) log(`${AN0} · Gironde. Vous reprenez les réseaux de ${VILLES.length} villes et ${nf(habTot())} habitants : environ ${nf(pointeEstimee())} MW à la pointe, l’eau de toutes les communes et leurs déchets. Tout fonctionne, mais les ouvrages vieillissent, la nappe profonde baisse et les villes grandissent : tenez jusqu’en 2050.`);
  else log(`${AN0} · ${CARTE.nom}. ${VILLES[0].nom}, ville nouvelle de ${nf(VILLES[0].hab)} habitants, sort de terre sans aucune installation : environ ${nf(pointeEstimee())} MW à la pointe, de l’eau à capter et des déchets à collecter. Vous avez un an pour l’équiper, puis jusqu’en 2050 pour faire grandir la région.`);
  log(`${ere().nom} · ${ere().txt}${def.reel ? '' : FRONT_T ? ' L’interconnexion avec la région voisine attend à la frontière : une ligne 225 kV permet d’importer en attendant vos centrales.' : ' Sur une île, aucune interconnexion n’est possible.'}`, 'bon');
  S.enJeu = true; S.pause = false; S.vit = 1;
  if (BANC_ON) return;
  majBarre(); majLentilles(); majLentille(); couleurCables(); dessinerMini(); hud();
  ouvrir(!portrait() ? 'accueil' : 'carte');
  cible.set(VILLES[0].centre.x + 30, 0, VILLES[0].centre.z + 20); distc = def.reel ? 450 : 330; majCam();
  sauver();
}
const CLE = 'gridmaster-campagne-v2', VERSION_PARTIE = 2;  // v2 : installations et villes en quartiers, à trois niveaux
let sauverKO = false, sauveA = 0;  // prévient une seule fois quand le navigateur refuse d'enregistrer ; l'heure de la dernière sauvegarde
function sauver() {
  if (!S?.enJeu || BANC_ON || MAQUETTE) return;  // (la maquette n'écrase jamais la partie du joueur)
  sauveA = performance.now();
  try { localStorage.setItem(CLE, JSON.stringify(donneesPartie())); if (sauverKO) { sauverKO = false; log('La sauvegarde automatique fonctionne de nouveau.', 'bon'); } }
  catch (e) { if (!sauverKO) { sauverKO = true; log('Sauvegarde automatique impossible : le navigateur refuse d’enregistrer (navigation privée ou stockage plein). Exportez la partie depuis le menu pour ne pas la perdre.', 'mauvais'); toast('La partie n’est plus enregistrée : exportez-la depuis le menu.'); } }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) sauver(); });  // (onglet quitté ou fermé entre deux sauvegardes)
function donneesPartie() {
  const d = { version: VERSION_PARTIE, debut: AN0, S: { ...S, hist: S.hist.slice(-96), fhist: undefined, D: undefined }, uid, gs, carte: CARTE,
    unites: UNITES.map(u => ({ id: u.id, type: u.type, k: u.t.k, nom: u.nom, dispo: u.dispo, panne: u.panne, fin: u.fin, debut: u.debut, soc: u.soc, mode: u.mode, niv: u.niv, etapes: u.etapes, reut: u.reut, rempli: u.rempli, amelio: u.amelio, niveau: u.niveau, agr: u.agr, agrD: u.agrD })),
    aretes: [...ARETES.values()].map(e => [e.a.k, e.b.k, e.type, e.an]),
    lignes: LIGNES.map(l => ({ id: l.id, a: l.a.k, b: l.b.k, kv: l.kv, fin: l.fin, hs: l.hs, chemin: l.tuiles.map(t => t.k) })), villes: VILLES.map(v => ({ nom: v.nom, couleur: v.couleur, rang: v.rang, rayon: v.rayon, i: v.i, prochaine: v.prochaine, fondee: v.fondee, grace: v.grace, base: v.base, bac: v.bac, moy: v.moy, sauvage: v.sauvage, centre: v.centre.k, prochNiv: v.prochNiv, k: v.k, tuiles: v.tuiles.map(t => [t.k, t.quartier, t.niv || 1]) })) };
  return d;
}
const partieValide = d => d && typeof d === 'object' && d.S && typeof d.S.min === 'number' && DIFF[d.S.diff] && Array.isArray(d.unites) && Array.isArray(d.villes) && Array.isArray(d.lignes) && d.carte ? d : null;
// les parties d'avant les quartiers ne se convertissent pas
const ancienne = d => d.version !== VERSION_PARTIE;
const MSG_ANCIENNE = 'Cette partie vient d’une ancienne version du jeu, sans les quartiers : elle ne peut plus être chargée. Lancez une nouvelle campagne.';
function lireSauvegarde() { try { return partieValide(JSON.parse(localStorage.getItem(CLE) || localStorage.getItem('gridmaster-campagne-v1'))); } catch (e) { return null; } }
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
  for (const v of VILLES) { for (const t of v.tuiles) { Object.assign(t, { ville: null, quartier: null, t: t.t0 }); retirerQ(t); } v.el?.remove(); }
  VILLES = [];
  for (const x of d.villes) {
    const v = { ...x, centre: T.get(x.centre), tuiles: [], servie: false };
    for (const [k, q, niv] of x.tuiles) { const t = T.get(k); retirerFerme(t); Object.assign(t, { ville: v, quartier: q, t: 'ville', niv }); v.tuiles.push(t); dessinerQuartier(t, false); }
    v.hab = v.hab0 = habVille(v); v.rang0 = v.base ? 'capitale' : v.rang; VILLES.push(v);
  }
  for (const s of d.unites) { const u = creerUnite(T.get(s.k), s.type, { immediat: !s.fin, nom: s.nom, fin: s.fin, niveau: s.niveau || 1, amelio: s.amelio || null }); Object.assign(u, { id: s.id, agr: s.agr || 0, agrD: s.agrD, dispo: s.dispo, panne: s.panne, debut: s.debut, soc: s.soc, mode: s.mode }); if (s.niv !== undefined) u.niv = s.niv; if (s.etapes) u.etapes = s.etapes; if (s.reut) u.reut = true; if (s.rempli !== undefined) u.rempli = s.rempli; }
  if (!d.S.dec) S.dec.camions = Math.ceil(besoinCamions() * 1.15);  // partie enregistrée avant les déchets
  for (const [a, b, ty, an] of d.aretes || []) ajouteArete(T.get(a), T.get(b), ty, an);
  dessinerEau(); topoEau();
  for (const s of d.lignes) { const l = tracerLigne(T.get(s.a), T.get(s.b), s.kv, { immediat: !s.fin, chemin: s.chemin.map(k => T.get(k)) }); if (l) Object.assign(l, { id: s.id, fin: s.fin, hs: s.hs }); if (l && l.fin) dessinerLigne(l); }
  dessinerFrontieres(); majAcceptation(); topologie(); dispatch(S.min); for (const u of [...UNITES, IMP]) u.p = actifU(u) ? u.c : 0; reseau();
  majBarre(); majLentilles(); majLentille(); couleurCables(); dessinerMini(); hud(); S.pause = false;
  ouvrir(!portrait() ? 'accueil' : 'carte'); cible.set(VILLES[0].centre.x + 30, 0, VILLES[0].centre.z + 20); majCam();
  toast(`Partie reprise au ${dateTxt(S.min)}.`, 'ok'); return true;
}
