"use strict";
// ============================================================ la maquette : index.html#maquette montre la carte de la Gironde sans le jeu, temps arrêté
// Le même plateau et les mêmes vues que la partie ; seuls les menus, l'argent et l'horloge disparaissent (css/style.css, [data-maquette]).
const LIEUX_MQ = [];
function ficheMaquette(t) {
  const u = t.occ, v = t.ville, q = v && QUART[t.quartier].nom;
  $('#mq-nom').textContent = v ? v.nom : nomTuile(t);
  $('#mq-txt').textContent = t.brume ? 'Hors de la Gironde.' : v ? `${q} · ${nf(Math.round(v.hab / 100) * 100)} habitants environ, ${v.tuiles.length} quartier${v.tuiles.length > 1 ? 's' : ''}` : u ? `${TYPES[u.type].nom}, niveau ${nU(u)} · en service depuis ${annee(u.debut)}` : t.site ? 'Lieu touristique' : t.ferme ? { vigne: 'Vignoble', culture: 'Grandes cultures', elevage: 'Élevage' }[t.ferme] : 'Case de 3 km';
}
function allerMaquette(t, d) { selectionner(t); cible.set(t.x, 0, t.z + (innerWidth < 700 ? d * .22 : 0)); distc = d; majCam(); }  // (sur téléphone, le panneau tient le bas de l'écran)
function ensembleMaquette() { selT = null; placeAnneau(selR, null); $('#mq-nom').textContent = 'Gironde'; $('#mq-txt').textContent = `${VILLES.length} villes, ${nf(Math.round(habTot() / 1000) * 1000)} habitants en 2000. Une case fait 3 km. ${matchMedia('(pointer: coarse)').matches ? 'Glissez pour avancer, pincez pour zoomer, deux doigts pour tourner.' : 'Glissez pour avancer, molette pour zoomer, clic droit pour tourner.'}`; $('#mq-lieu').value = ''; cible.set(innerWidth < 700 ? 0 : -60, 0, innerWidth < 700 ? 90 : 0); distc = RIG.maxDist * R; majCam(); }  // (décalé pour laisser la place du panneau)
/** Un jour d'été sans pluie ni brume, à cette heure. */
function heureMaquette(h) { let m = 170 * 1440 + (h - 8) * 60; while (m < 240 * 1440 && genreMeteo(meteo(m), m) !== 'clair') m += 1440; S.min = m; meteoTic = 0; E3.ambiance.setHour(heureMoteur(m)); }  // (la minute 0 est à 8 h)
if (MAQUETTE) {
  nouvellePartie('normal', carteDef('gironde')); S.enJeu = false; ouvrir('carte'); $('#modale').hidden = true; heureMaquette(13);
  E3.quartiersVie.vueCarte = false;  // de loin, les vrais quartiers et non les pastilles de la partie
  const parNom = (a, b) => a[0].localeCompare(b[0], 'fr'), quartier = q => LISTE.find(t => t.quartier === q), R_ = { elec: 'Électricité', eau: 'Eau', dechets: 'Déchets' };
  const groupes = [['Lieux', [...LISTE.filter(t => t.site).map(t => [t.site, t]), ['Aéroport de Mérignac', quartier('aeroport')], ['Port de Bassens', quartier('port')]]], ['Villes', VILLES.map(v => [v.nom, v.centre])], ...Object.entries(R_).map(([r, n]) => [n, UNITES.filter(u => reseauU(u) === r).map(u => [u.nom, u.t])])];
  const el = document.createElement('section'); el.id = 'maquette'; el.className = 'flottant'; el.setAttribute('aria-label', 'Maquette de la Gironde');
  el.innerHTML = `<div aria-live="polite"><h1 id="mq-nom"></h1><p id="mq-txt"></p></div>
    <select id="mq-lieu" aria-label="Aller à un lieu"><option value="">Aller à…</option>${groupes.map(([n, L]) => `<optgroup label="${n}">${L.filter(l => l[1]).sort(parNom).map(l => `<option value="${LIEUX_MQ.push(l[1]) - 1}">${l[0]}</option>`).join('')}</optgroup>`).join('')}</select>
    <div class="mq-l" role="group" aria-label="Réseau montré">${[['carte', 'Carte'], ...Object.entries(R_)].map(([k, n]) => `<button type="button" data-act="vue" data-id="${k}" class="${k === 'carte' ? 'actif' : ''}">${n}</button>`).join('')}</div>
    <div class="mq-l"><button type="button" id="mq-tout">Vue d’ensemble</button><button type="button" id="mq-nuit" aria-pressed="false">Nuit</button><button type="button" id="mq-noms" class="actif" aria-pressed="true">Noms</button></div>
    ${location.hash === '#maquette' ? '<button type="button" data-act="maquette">Retour au jeu</button>' : ''}`;
  $('#zone').append(el);
  const bascule = (b, f) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.classList.toggle('actif', on); f(on); });
  $('#mq-lieu').addEventListener('change', e => { const t = LIEUX_MQ[e.target.value]; if (t) allerMaquette(t, t.ville ? 200 : 80); });
  $('#mq-tout').addEventListener('click', ensembleMaquette);
  bascule($('#mq-nuit'), on => { if (on) choisirVue('carte'); heureMaquette(on ? 23 : 13); });  // (les vues des réseaux restent en plein jour)
  bascule($('#mq-noms'), on => { ETI.hidden = !on; });
  ensembleMaquette(); document.documentElement.dataset.maquette = 'prete';
}
