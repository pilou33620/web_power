"use strict";
// ============================================================ boucle
S = etatInitial('normal');
genererCarte(carteDef('valmont'));
// une image : appelée par la boucle du moteur, après la caméra et avant le rendu
let rafraichi = 0, fEch = 0, image = 0;
function tic(dt0) {
  const maintenant = performance.now(), dt = Math.min(dt0, .05); suivreCam();
  if (BANC_ON) return;
  if (S.enJeu && !S.pause) {
    let dm = dt * VITESSES[S.vit][0], prochain = Math.floor(S.min / 15 + 1) * 15;
    let n = 0; while (dm > 1e-9 && n < 400) { const d = Math.min(dm, prochain - S.min); S.imb = integrer(d); S.min += d; dm -= d; if (S.min >= prochain - 1e-6) { S.min = prochain; pas(S.min); prochain += 15; n++; if (S.pause) break; } }  // la simulation ralentit si l'ordinateur ne suit pas
  }
  const k = 1.9 / Math.max(150, S.charge) * (rd('gridf') ? .5 : 1) * (rd('volants') ? .75 : 1);
  const cibleF = 50 + clamp(S.imb || 0, -400, 400) * k - (S.delestage > 1 ? .85 + Math.min(.4, S.delestage / Math.max(1, S.charge)) : 0) + (DOUX ? 0 : .012 * Math.sin(maintenant / 700) + .006 * Math.sin(maintenant / 230));
  S.f = lerp(S.f, cibleF, 1 - Math.exp(-dt * 4));
  if ((fEch += dt) > .1) { fEch = 0; S.fhist.push(S.f); S.fhist.shift(); }
  animCiel(dt);
  HALO_M.eau.opacity = HALO_M.elec.opacity = HALO_M.dechets.opacity = DOUX ? .8 : .55 + Math.sin(maintenant / 330) * .3;
  animParticules(dt); animEau(dt); placerEtiquettes();
  majRiviere(); majLignes();
  if (image++ % 8 === 0) majMini();
  if ((rafraichi += dt) > .25) {
    rafraichi = 0; if (EAU_SALE) topoEau(); hud(); couleurCables(); if (routesSale) { routesSale = false; dessinerRoutes(); }
    if (S.onglet !== 'carte' && !document.querySelector('#contenu-panneau :hover') && !document.querySelector('#contenu-panneau :focus')) ouvrir(S.onglet, true);
  }
}
majBarre(); majLentilles(); majLentille();
cible.set(VILLES[0].centre.x + 30, 0, VILLES[0].centre.z + 20); majCam(); redim();
E3.add({ update: tic });
menu();
window.GM = { __routes: () => dessinerRoutes(), __cam(t, d) { cible.set(t.x, 0, t.z + 12); distc = d; majCam(); }, topoEau, get ARETES() { return ARETES; }, get RESEAUX() { return RESEAUX; }, choisirVue, poserConduite, cheminEau, botEau, pasEau, accidentEau, crisesEau, demolir, botPollution, blocEauHex, panneauEau, panneauRD, panneauDechets, jourDechets, bilanDec, changerCamions, deployerMode, botDechets, equiperReut, etapeOk, bancPartie, botMois, STRATS, carteDef, CARTES, get CARTE() { return CARTE; }, get S() { return S; }, UNITES: () => UNITES, LIGNES: () => LIGNES, get VILLES() { return VILLES; }, get T() { return T; }, get LISTE() { return LISTE; }, TYPES, nouvellePartie, raison, finValide, chemin, n1, creerUnite, tracerLigne, terminer, agrandir, finirNiveau, ameliorer, densifierVille, pas, integrer, choisirMode, cliquer: (t, e = {}) => cliquer(t, e), avancer(jours) { S.min = Math.ceil(S.min / 15) * 15; const fin = S.min + jours * 1440; while (S.min < fin) { S.imb = integrer(15); S.min += 15; pas(S.min); } } };
