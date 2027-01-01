"use strict";
// ============================================================ le jeu dans web_engine_3D
// Le moteur (js/01-moteur.js) dessine la carte et les quartiers ; le jeu lui dit ce qu'il y a sur chaque case, et pose ses lignes, conduites et superpositions dans MONDE,
// en ses unités : une case de R = 10, la carte centrée sur l'origine.
const { MONDE, e: E3 } = MOTEUR;
const scene = MONDE, toile = MOTEUR.canvas, zone = $('#zone');
const VA = new THREE.Vector3(), VB = new THREE.Vector3(), MD = new THREE.Matrix4(), QD = new THREE.Quaternion(), SD = new THREE.Vector3(), AXEY = new THREE.Vector3(0, 1, 0);
/** La case du moteur sous une tuile du jeu, et l'inverse (même ordre). */
const num = t => t.row * COLS + t.col, caseM = t => (BANC_ON ? t.fictive ||= { i: num(t), x: (t.x + OX) / R, z: (t.z + OZ) / R, h: t.top / R } : E3.grid.cells[num(t)]);  // (le banc d'essai joue sans le moteur, dont la grille reste celle de la partie affichée)
/** Retire un dessin du jeu et libère ses géométries (et ses matériaux à lui : userData.propre). */
function jeter(obj) { if (!obj) return; obj.parent?.remove(obj); obj.traverse(o => { if (!o.geometry) return; if (!o.userData.partage) o.geometry.dispose(); if (o.userData.propre) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); }

// ============================================================ tuyaux et gouttes des superpositions
const GEO_TUYAU = new THREE.CylinderGeometry(1, 1, 1, 8), GEO_BOULE = new THREE.SphereGeometry(1, 10, 8), GEO_REGARD = new THREE.CylinderGeometry(1, 1.1, 1, 12), GEO_GOUTTE = new THREE.SphereGeometry(.55, 6, 5), MAT_REGARD = new THREE.MeshStandardMaterial({ color: 0x8d9299, roughness: .6 });
const matTuyau = col => new THREE.MeshStandardMaterial({ color: col, roughness: .45 });
const forme = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.userData.partage = true; m.castShadow = true; return m; };
function tuyau(a, b, r, mat) { const m = forme(GEO_TUYAU, mat), l = a.distanceTo(b); m.position.lerpVectors(a, b, .5); m.quaternion.setFromUnitVectors(AXEY, VB.subVectors(b, a).normalize()); m.scale.set(r, l, r); return m; }
function coude(p, r, mat) { const m = forme(GEO_BOULE, mat); m.position.copy(p); m.scale.setScalar(r * 1.02); return m; }
function regard(p, r) { const m = forme(GEO_REGARD, MAT_REGARD); m.position.copy(p); m.scale.set(r * 2, r * 2.6, r * 2); return m; }
function particules(n, col = 0xffffff) { const m = new THREE.InstancedMesh(GEO_GOUTTE, new THREE.MeshBasicMaterial({ color: col }), Math.max(1, n)); m.count = n; m.frustumCulled = false; return m; }

// ============================================================ la carte du jeu au format du moteur
const TEINTES = { coniferes: 0x4f7036, feuillue: 0x678a3a, vigne: 0xa59a4c };  // le sol d'une carte réelle, pour lire de loin les forêts et les vignobles
/** Hauteur et biome de chaque case ; la mer se creuse en s'éloignant des côtes, les montagnes ne sont pas toutes de la même hauteur. */
function construirePlateau() {
  const loin = new Map(LISTE.filter(t => !estEau(t)).map(t => [t, 0])), file = [...loin.keys()];
  for (const t of file) for (const n of voisins(t)) if (!loin.has(n)) { loin.set(n, loin.get(t) + 1); file.push(n); }
  const cases = LISTE.map(t => {
    const k = t.ville ? t.t0 : t.t, h = k === 'mer' ? -Math.min(1.6, .3 + .3 * (loin.get(t) ?? 9)) : estEau(t) ? -.29 : k === 'montagne' ? .9 + hache(t.q, t.r, 51) * .7 : k === 'colline' ? .42 : k === 'dune' && !t.dessin ? .5 : .14;
    t.top = h * R;
    return { h, nature: t.nature, teinte: TEINTES[t.nature], lake: k === 'lac', brume: t.brume, biome: h < -.5 ? 'deep' : h < 0 ? 'shallow' : k === 'montagne' ? (h > 1.3 ? 'snow' : 'rock') : k === 'foret' ? 'forest' : k === 'dune' ? 'beach' : k === 'plaine' || k === 'colline' ? 'grass' : 'meadow' };
  });
  const ch = CHAINES.map(c => c.map(num)).filter(c => c.length > 1); CHAINES.forEach((c, i) => { if (c.large) ch[i].large = c.large; });
  if (!BANC_ON) { MONDE.position.set(OX / R, 0, OZ / R); RIG.maxDist = Math.max(75, COLS * 2.6); MOTEUR.monde(cases, ch, 'gridmaster-' + GRAINE, COLS); }
  for (const t of RIV) { const l = E3.rivers.lits.get(num(t)); t.rivPts = l ? l.map(([x, z]) => [x * R - OX, z * R - OZ]) : null; }  // le courant de la vue Eau suit le lit du moteur
  // fermes : culture sur les plaines, élevage sur les prairies
  FERMES.length = 0;
  for (const t of LISTE) if (t.dessin) poserQ(t, t.dessin, { niv: 3 }); else if (t.ferme) { poserQ(t, 'agricole', { specs: t.ferme === 'vigne' ? ['vignoble'] : [] }); if (t.ferme === 'culture' && t.dr <= 2) FERMES.push(rivProche(t) ?? 0); }
}

// ============================================================ les quartiers : villes, fermes et installations
const Q_VILLE = { centre: 'centre', residentiel: 'residentiel', affaires: 'commerce', industriel: 'industrie', hopital: 'hopital', village: 'residentiel', aeroport: 'aerodrome', port: 'port' };
const Q_INST = type => (type === 'charbonG' ? 'thermique' : type);
const AU_FIL = new Set(['fil', 'barrage']);  // la rivière traverse ces quartiers : ils dessinent leur part du lit
let riviereSale = false;
/** Pose le quartier du moteur sur la tuile (niveau 1 à 3, ou en chantier), avec ses spécialités. */
function poserQ(t, base, { niv = 1, chantier = false, specs = [], anim = false } = {}) {
  if (BANC_ON) return;
  const c = caseM(t); if (base === 'offshore') { c.mer = true; c.h = 0; }  // posé au niveau de la mer ; le terrain dessous reste de l'eau
  const it = E3.ville.poser(c, base, { etat: chantier ? 'chantier' : 'niveau' + niv, specialites: specs, animer: anim });
  const plan = MOTEUR.CENTRES.some(x => x.cell === c);  // le vrai centre de Bordeaux : le nord en haut, la Garonne dessinée dedans
  if (AU_FIL.has(base) || plan) { if (!chantier) it.rot = plan ? 0 : versAval(t); if (!chantier !== E3.rivers.portes.has(c.i)) { if (chantier) E3.rivers.portes.delete(c.i); else E3.rivers.portes.add(c.i); riviereSale = true; } }
}
/** L'angle qui met la sortie d'un ouvrage (son côté +x) vers l'aval. */
const versAval = t => -Math.max(0, caseM(t).n.findIndex(n => n && n.i === aval(t))) * Math.PI / 3;
const aval = t => { const n = RIV[t.aval] || t.versMer; return n ? num(n) : -1; };
function retirerQ(t) { if (BANC_ON) return; const c = caseM(t); E3.ville.retirer(c); if (c.mer) { c.mer = false; c.h = t.top / R; } if (E3.rivers.portes.delete(c.i)) riviereSale = true; }
function dessinerQuartier(t, anim) {
  if (CARTE.reel && !BANC_ON && t.ville.nom === 'Bordeaux' && t.quartier === 'centre' && !MOTEUR.CENTRES.length) MOTEUR.CENTRES.push({ nom: 'Bordeaux', cell: caseM(t) });
  poserQ(t, Q_VILLE[t.quartier], { niv: t.niv || 1, anim }); stylerQ(t); }
/** Le réseau hydrographique se retrace une fois, quels que soient le nombre d'usines posées. */
function majRiviere() { if (riviereSale) { riviereSale = false; E3.rivers.build(E3.grid.chains); } }

// l'aperçu avant la pose : le dessin du quartier, en transparence
const TRANSLU = new Map();
const translucide = m => { if (!TRANSLU.has(m)) { const c = m.clone(); c.transparent = true; c.opacity = .62; c.depthWrite = true; TRANSLU.set(m, c); } return TRANSLU.get(m); };
function apercuQ(type, t) {
  const g = new THREE.Group(), o = E3.modeles.apercu('moderne_q_' + Q_INST(type), 1);
  if (o) { o.scale.setScalar(R); o.traverse(m => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map(translucide) : translucide(m.material); m.castShadow = false; } }); g.add(o); }
  g.position.set(t.x, Math.max(t.top, 0), t.z); if (AU_FIL.has(type)) g.rotation.y = versAval(t);
  scene.add(g); return g;
}
