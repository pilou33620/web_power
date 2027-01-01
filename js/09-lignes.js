"use strict";
// ============================================================ lignes électriques
// tracé au moindre coût : la montagne et la traversée d'un bras de mer peu profond coûtent plus cher, la haute mer est interdite
const poidsHex = t => (t.t === 'montagne' ? 3 : t.t === 'cote' || t.t === 'lac' ? 2.5 : t.t === 'colline' ? 1.4 : t.t === 'foret' ? 1.2 : 1);
const passable = (t, a, b) => t === a || t === b || (!t.brume && !t.site && t.t !== 'mer' && !t.occ && t !== FRONT_T && (!t.ville || t.ville === a.ville || t.ville === b.ville));  // dans sa propre ville, la ligne passe en souterrain
function chemin(a, b) {
  const d = new Map([[a, 0]]), prev = new Map([[a, null]]), fait = new Set(), { tas, pousser, tirer } = filePrio([0, a]);
  while (tas.length) {
    const [dm, t] = tirer(); if (fait.has(t)) continue; if (t === b) break; fait.add(t);
    for (const n of voisins(t)) if (passable(n, a, b)) { const v = dm + poidsHex(n); if (v < (d.get(n) ?? Infinity)) { d.set(n, v); prev.set(n, t); pousser([v, n]); } }
  }
  if (!prev.has(b)) return null;
  const p = []; for (let t = b; t; t = prev.get(t)) p.unshift(t); return p;
}
const poidsChemin = p => p.slice(1).reduce((a, t) => a + poidsHex(t), 0);
const bout = t => (t.ville ? t.ville.centre : t);
function finValide(t, kv) {
  t = bout(t);
  if (KV[kv].an > annee(S.min)) return `Le ${KV[kv].nom} arrive en ${KV[kv].an}`;
  if (t.ville) return kv <= 63 ? null : 'Une ville se raccorde en 15 ou 63 kV, par son poste source';
  if (!t.occ) return 'Une ligne relie deux ouvrages : poste, centrale ou ville';
  if (estEauU(t.occ)) return 'Les ouvrages d’eau se relient par conduites, dans la vue Eau';
  if (estDecU(t.occ) && !TYPES[t.occ.type].mw) return 'Les sites de déchets sont desservis par les camions de collecte';
  const ty = t.occ.type, mw = TYPES[ty].mw;
  if (ty === 'frontiere' && kv <= 63) return 'L’interconnexion se fait en 225 ou 400 kV';
  if (kv === 15 && mw > 15) return `${t.occ.nom} est trop puissante pour du 15 kV`;
  if (kv === 63 && mw > 150) return `${t.occ.nom} est trop puissante pour du 63 kV`;
  if (kv === 400 && !['poste', 'frontiere'].includes(ty) && mw < 400) return 'Le 400 kV est réservé aux postes et aux grosses centrales';
  // seul un poste transforme : une centrale reste soit en transport (225/400 kV), soit en répartition (15/63 kV)
  if (ty !== 'poste' && LIGNES.some(l => (l.a === t || l.b === t) && (l.kv > 63) !== (kv > 63))) return `${t.occ.nom} est déjà raccordée en ${kv > 63 ? '15/63' : '225/400'} kV : seul un poste 225/63 kV change de tension`;
  return null;
}
const bonusLignes = () => { const k = 1 + (rd('htls') ? .3 : 0), w = rd('dlr') && meteo(S.min), d = w && (w.temp < 8 || w.vent > 9) ? .15 : 0; return [k + d, k + (rd('compens') ? .1 : 0) + d]; };  // jusqu'à 63 kV, au-delà
const capLigne = (l, k = bonusLignes()) => KV[l.kv].cap * k[+(l.kv > 63)];
function tracerLigne(a, b, kv, { immediat = false, chemin: p0 = null } = {}) {
  a = bout(a); b = bout(b);
  const p = p0 || chemin(a, b); if (!p) return null;
  const l = { id: 'l' + (++uid), a, b, kv, tuiles: p, fin: immediat ? 0 : S.min + KV[kv].delai * MOIS_MIN, hs: 0, f: 0, taux: 0, sur: 0, len: p.length - 1 };
  l.nom = `${nomCourt(a)} – ${nomCourt(b)}`;
  LIGNES.push(l); dessinerLigne(l);
  return l;
}
const nomCourt = t => (t.ville ? t.ville.nom : t.occ ? (t.occ.type === 'poste' ? `Poste ${t.occ.nom.replace(/^Poste /, '')}` : t.occ.type === 'frontiere' ? 'Frontière' : t.occ.nom) : TERR[t.t].nom);
// ------------------------------------------------------------ dessin : pylônes, petits postes et fils de web_engine_3D (graphismes/engine/Lignes.js), en unités du moteur (une case de 1)
const ECH_KV = { 15: .5, 63: .9, 225: 1.25, 400: 1.6 }, PRISES_L = [[.463, .142], [.553, .105]], DECALS = [.42, -.42, .66, -.66, .2];
const LIG_G = new THREE.Group(); E3.scene.add(LIG_G);
const GEO_PYL = MOTEUR.pylone(), GEO_POSTE = MOTEUR.poste(), GEO_BOIS = E3.power.woodGeo;
/** Une version légère d'un dessin : ses n plus grands triangles (de loin, les fines barres d'un pylône ne se voient plus). */
function alleger(geo, n) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, T = [], V = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i += 3) { V.forEach((v, k) => v.fromBufferAttribute(p, i + k)); T.push([V[1].sub(V[0]).cross(V[2].sub(V[0])).lengthSq(), i]); }
  const garde = T.sort((a, b) => b[0] - a[0]).slice(0, n), o = new THREE.BufferGeometry();
  for (const [nom, at] of Object.entries(g.attributes)) { const k = 3 * at.itemSize, A = new at.array.constructor(garde.length * k); garde.forEach(([, i], j) => A.set(at.array.subarray(i * at.itemSize, i * at.itemSize + k), j * k)); o.setAttribute(nom, new THREE.BufferAttribute(A, at.itemSize, at.normalized)); }
  return o;
}
const LEGERS = new Map([[GEO_PYL, alleger(GEO_PYL, 90)], [GEO_POSTE, alleger(GEO_POSTE, 300)]]), LOIN_PYL = 45;
/** Les pylônes et les petits postes d'un secteur éloigné prennent leur dessin léger. */
function lodPylones() { for (const m of LIG_G.children) if (LEGERS.has(m.userData.geo)) m.geometry = m.boundingSphere.distanceToPoint(E3.camera.position) > LOIN_PYL ? LEGERS.get(m.userData.geo) : m.userData.geo; }
const MAT_FIL = new THREE.MeshBasicMaterial({ vertexColors: true }), MAT_FIL_LOIN = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .75 });
let lignesSales = false, FILS = null, sousLignes = new Set();
/** Calcule la place des pylônes, des postes et des fils d'une ligne ; majLignes() les dessine toutes ensemble. */
function dessinerLigne(l) {
  const ech = ECH_KV[l.kv], P0 = l.tuiles; let i0 = 0, i1 = P0.length - 1;
  while (i0 < i1 - 1 && P0[i0].ville && P0[i0 + 1].ville === P0[i0].ville) i0++;  // dans une ville, la ligne passe en souterrain
  while (i1 > i0 + 1 && P0[i1].ville && P0[i1 - 1].ville === P0[i1].ville) i1--;
  const C = P0.slice(i0, i1 + 1).map(caseM), n = C.length - 1;
  l.pyl = []; l.pylDec = l.pylDec || []; l.pylones = []; l.postes = [];
  const pts = [];
  for (let i = 1; i < n; i++) {
    const t = P0[i0 + i], u = C[i - 1], v = C[i + 1], dl = Math.hypot(v.x - u.x, v.z - u.z) || 1;
    if (t.ville) continue;
    if (l.pylDec[i] === undefined) { l.pylDec[i] = DECALS[t.npyl] ?? 0; t.npyl++; } l.pyl.push(t);
    const d = l.pylDec[i], p = { c: C[i], x: C[i].x - (v.z - u.z) / dl * d, z: C[i].z + (v.x - u.x) / dl * d, y: Math.max(.02, C[i].h) };
    pts.push(p); l.pylones.push(p);
  }
  // contre chaque bout, un petit poste clôturé dans la première case libre (en 15 kV, les fils vont droit au quartier)
  const bord = (c, v, q) => {
    const a = Math.atan2(c.z - v.z, c.x - v.x), libre = n > 1 && !v.building && v.h >= 0 && l.kv > 15, cote = q && (q.z - v.z) * Math.cos(a) - (q.x - v.x) * Math.sin(a) < 0 ? -1 : 1;
    if (!libre) return { x: c.x - Math.cos(a) * .62, z: c.z - Math.sin(a) * .62, y: Math.max(.02, c.h) + .2, bout: true };
    const x = v.x + Math.cos(a) * .66 - Math.sin(a) * .31 * cote, z = v.z + Math.sin(a) * .66 + Math.cos(a) * .31 * cote, y = Math.max(.01, v.h) + .004, P = { c: v, a, x, z, y };
    P.prises = [-.11, -.037, .037, .11].map(w => [x - Math.cos(a) * .12 - Math.sin(a) * w, y + .212, z - Math.sin(a) * .12 + Math.cos(a) * w]); l.postes.push(P); return P;
  };
  const S = [bord(C[0], C[1] , pts[0]), ...pts, bord(C[n], C[n - 1], pts.at(-1))], m = l.kv === 15 ? [[.93, .23]] : PRISES_L;
  S.forEach((p, i) => {
    const u = S[i - 1] || p, v = S[i + 1] || p, a = p.ang = Math.atan2(v.x - u.x, v.z - u.z);
    if (!p.prises || p.prises.length !== m.length * 2) p.prises = m.flatMap(([h, e]) => [-1, 1].map(s => [p.x + Math.cos(a) * e * s * (p.bout ? .5 : ech), p.y + (p.bout ? h * .1 : h * ech), p.z - Math.sin(a) * e * s * (p.bout ? .5 : ech)]));
  });
  l.fils = [];
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1], b = S[i], vx = b.x - a.x, vz = b.z - a.z, L = Math.hypot(vx, vz), rang = o => [...o.prises].sort((p, q) => (p[0] - q[0]) * -vz + (p[2] - q[2]) * vx), U = rang(a), V = rang(b);  // de gauche à droite : les fils ne se croisent pas
    U.forEach((p, j) => l.fils.push(Array.from({ length: 9 }, (_, k) => { const u = k / 8, q = V[j]; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - u * (1 - u) * .16 * L, p[2] + (q[2] - p[2]) * u]; })));
  }
  l.pts = S.map(p => new THREE.Vector3(p.x * R - OX, p.prises.reduce((s, q) => s + q[1], 0) / p.prises.length * R, p.z * R - OZ));
  l.long = []; let d = 0; l.pts.forEach((q, i) => { if (i) d += q.distanceTo(l.pts[i - 1]); l.long.push(d); });
  lignesSales = true;
}
/** Redessine toutes les lignes d'un coup, une fois par image au plus : un lot de pylônes, un lot de postes, un maillage de fils teintés par ligne. */
function majLignes() {
  if (!lignesSales || BANC_ON) return; lignesSales = false;
  for (const o of [...LIG_G.children]) { LIG_G.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); } FILS = null;
  const lot = (geo, tous) => {  // par secteurs : ceux qui sont hors du champ ne sont pas dessinés
    const S = new Map(); for (const p of tous) { const k = Math.floor(p[0] / 14) + ',' + Math.floor(p[2] / 14); (S.get(k) || S.set(k, []).get(k)).push(p); }
    for (const L of S.values()) { const m = new THREE.InstancedMesh(geo, E3.buildings.bodyMat, L.length); m.castShadow = m.receiveShadow = true; L.forEach(([x, y, z, a, s], i) => m.setMatrixAt(i, MD.compose(VA.set(x, y, z), QD.setFromAxisAngle(AXEY, a), SD.setScalar(s)))); m.computeBoundingSphere(); m.userData.geo = geo; LIG_G.add(m); }
  };
  const hauts = [], bois = [], postes = new Map(), X = [], I = [], F = [];
  for (const l of LIGNES) {
    for (const p of l.pylones) (l.kv === 15 ? bois : hauts).push([p.x, p.y, p.z, p.ang, ECH_KV[l.kv]]);
    for (const p of l.postes) postes.set(`${p.c.i}:${p.a.toFixed(2)}:${p.x.toFixed(2)}`, [p.x, p.y, p.z, -p.a, 1]);
    l.v0 = X.length / 3; l.f0 = F.length / 3;
    if (!l.fin) for (const f of l.fils) {  // les fils ne sont tirés qu'à la fin du chantier
      const a = f[0], b = f.at(-1), L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, r = .0035, nx = -(b[2] - a[2]) / L * r, nz = (b[0] - a[0]) / L * r;
      f.forEach((p, k) => { const o = X.length / 3; X.push(p[0] + nx, p[1] - r * .6, p[2] + nz, p[0] - nx, p[1] - r * .6, p[2] - nz, p[0], p[1] + r, p[2]); if (!k) return; F.push(...f[k - 1], ...p); for (const [u, v] of [[0, 1], [1, 2], [2, 0]]) I.push(o - 3 + u, o - 3 + v, o + u, o + u, o - 3 + v, o + v); });
    }
    l.v1 = X.length / 3; l.f1 = F.length / 3;
  }
  lot(GEO_PYL, hauts); lot(GEO_BOIS, bois); lot(GEO_POSTE, [...postes.values()]);
  if (X.length) {
    const geo = (P, Objet, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.length), 3)); const o = new Objet(g, mat); o.userData.noAO = true; o.frustumCulled = false; LIG_G.add(o); return o; };
    FILS = [geo(X, THREE.Mesh, MAT_FIL), geo(F, THREE.LineSegments, MAT_FIL_LOIN)]; FILS[0].geometry.setIndex(I);  // de près, des fils ronds ; de loin, un trait d'un pixel
  }
  for (const l of LIGNES) l.teinte = null; couleurCables(); majParticules();
  // la place prise au sol : ni maison, ni arbre, ni décor sous les pylônes et les fils
  const places = new Map(), place = (c, ...p) => { if (c) (places.get(c) || places.set(c, []).get(c)).push(p); };
  for (const l of LIGNES) { for (const p of l.pylones) place(p.c, p.x, p.z, .1); for (const p of l.postes) place(p.c, p.x, p.z, .24); for (const f of l.fils) for (const k of [1, 3, 5, 7]) { const c = E3.grid.at(f[k][0], f[k][2]); if (c && !c.building) place(c, f[k][0], f[k][2], .15, 1); } }
  const avant = JSON.stringify([...sousLignes].map(c => c.ligne)); for (const c of sousLignes) c.ligne = undefined; sousLignes = new Set(places.keys()); for (const [c, P] of places) c.ligne = P;
  if (JSON.stringify([...sousLignes].map(c => c.ligne)) !== avant) { E3.roads.decorSale = true; E3.liaisons.dirty = true; E3.liaisons.attente = 3; E3.vegetation.rebuild(); }
}
/** Teinte les fils d'une ligne. */
function teindre(l, hex) { if (!FILS) return; CA.set(hex); FILS.forEach((o, k) => { const at = o.geometry.attributes.color; for (let i = k ? l.f0 : l.v0, n = k ? l.f1 : l.v1; i < n; i++) at.setXYZ(i, CA.r, CA.g, CA.b); at.needsUpdate = true; }); }
function demolirLigne(l, silencieux = false) {
  LIGNES.splice(LIGNES.indexOf(l), 1); lignesSales = true;
  for (const t of l.pyl || []) t.npyl = Math.max(0, t.npyl - 1);
  if (!silencieux) log(`Ligne ${KV[l.kv].nom} ${l.nom} démontée.`, 'alerte');
}
// particules d'énergie le long des câbles : sens et vitesse selon le transit
let PART = null, PDATA = [];
function majParticules() {
  if (PART) { scene.remove(PART); PART.dispose(); }
  PDATA = []; for (const l of LIGNES) for (let i = 0, n = Math.max(1, Math.round(l.long.at(-1) / 18)); i < n; i++) PDATA.push({ l, s: i / n });
  PART = particules(PDATA.length, 0xfff1a0); scene.add(PART);
}
function animParticules(dt) {
  if (PART) PART.visible = vue === 'elec'; if (vue !== 'elec') return;
  PDATA.forEach((p, i) => {
    const L = p.l, tot = L.long.at(-1) || 1, actif = !L.fin && !(L.hs > S.min) && Math.abs(L.f) > .5;
    if (!actif) { MD.makeScale(0, 0, 0); PART.setMatrixAt(i, MD); return; }
    p.s = ((p.s + dt * Math.sign(L.f) * (8 + Math.min(40, Math.abs(L.f) / 6)) / tot) % 1 + 1) % 1; const d = p.s * tot;
    let k = 1; while (k < L.long.length - 1 && L.long[k] < d) k++;
    const u = (d - L.long[k - 1]) / ((L.long[k] - L.long[k - 1]) || 1);
    VA.lerpVectors(L.pts[k - 1], L.pts[k], u); VA.y = VA.y - u * (1 - u) * .16 * (L.long[k] - L.long[k - 1]);
    MD.makeTranslation(VA.x, VA.y, VA.z); PART.setMatrixAt(i, MD);
  });
  if (PART) PART.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------ dessin des conduites et de l'eau qui circule (vue Eau), et du réseau de chaleur (vues Électricité et Déchets ; sur la carte, des tranchées : topoEau)
const EAU_G = new THREE.Group(); EAU_G.visible = false; scene.add(EAU_G);
const CHAL_G = new THREE.Group(); CHAL_G.visible = false; scene.add(CHAL_G);
const posNoeud = (t, f) => new THREE.Vector3(t.x + DECAL[f][0], Math.max(t.top, -.6) + 1.1, t.z + DECAL[f][1]);
let FLUX_EAU = [], PART_EAU = null;
function dessinerEau() {
  for (const o of [...EAU_G.children, ...CHAL_G.children]) jeter(o); FLUX_EAU = [];
  const noeuds = new Map(), groupe = f => (f === 'c' ? CHAL_G : EAU_G);
  for (const e of ARETES.values()) {
    for (const t of [e.a, e.b]) { const k = e.f + '|' + t.k; (noeuds.get(k) || noeuds.set(k, { t, f: e.f, es: [] }).get(k)).es.push(e); }
    const [col, ray] = TUYAU[e.type], A = posNoeud(e.a, e.f), B = posNoeud(e.b, e.f);
    e.mat = matTuyau(col);
    const c = tuyau(A, B, ray, e.mat); c.userData.propre = true;
    groupe(e.f).add(c); if (e.f === 'c') continue;
    const h = new THREE.Vector3(0, ray * .8, 0);
    FLUX_EAU.push({ e, a: A.clone().add(h), b: B.clone().add(h), col: new THREE.Color(col).lerp(new THREE.Color(0xffffff), .65), v: e.type === 'secondaire' ? 7 : 11, taille: ray * .75 });
  }
  for (const { t, f, es } of noeuds.values()) {  // coude arrondi dans les virages, regard aux embranchements et aux extrémités
    const P = posNoeud(t, f), gros = es.reduce((a, e) => (TUYAU[e.type][1] > TUYAU[a.type][1] ? e : a)), ray = TUYAU[gros.type][1];
    if (es.length === 2) {
      const [n1, n2] = es.map(e => (e.a === t ? e.b : e.a));
      if (n1.q + n2.q === 2 * t.q && n1.r + n2.r === 2 * t.r) continue;
      groupe(f).add(coude(P, ray, gros.mat)); continue;
    }
    groupe(f).add(regard(P, ray));
  }
  // courant de la rivière
  const pts = []; for (const t of RIV) if (t.rivPts) for (const [x, z] of t.rivPts) pts.push(new THREE.Vector3(x, Math.max(t.top, 0) + .5, z));
  for (let i = 1; i < pts.length; i++) if (i % 2 === 0 && pts[i].distanceTo(pts[i - 1]) < R) FLUX_EAU.push({ riv: true, a: pts[i - 1], b: pts[i], col: new THREE.Color(0xe8fbff), v: 6, taille: .55 });
  if (PART_EAU) { scene.remove(PART_EAU); PART_EAU.dispose(); }
  const n = FLUX_EAU.reduce((s, f) => s + (f.riv ? 1 : 2), 0);
  PART_EAU = particules(n);
  let i = 0; for (const f of FLUX_EAU) for (let k = 0, nb = f.riv ? 1 : 2; k < nb; k++) { f.s = f.s || []; f.s.push(k / nb); PART_EAU.setColorAt(i++, f.col); }
  PART_EAU.visible = vue === 'eau'; scene.add(PART_EAU);
  majVetuste();
}
function animEau(dt) {
  if (!PART_EAU) return; PART_EAU.visible = vue === 'eau'; if (vue !== 'eau') return;
  let i = 0;
  for (const f of FLUX_EAU) {
    const coule = f.riv || (!(f.e.hs && f.e.hs > S.min) && (f.e.f === 'a' || (f.e.f === 'r' ? (S.eau.reutQ || 0) > 0 : (f.e.res?.taux ?? 1) > 0)));
    for (let k = 0; k < f.s.length; k++) {
      if (!coule || DOUX) { MD.makeScale(0, 0, 0); PART_EAU.setMatrixAt(i++, MD); continue; }
      f.s[k] = (f.s[k] + dt * f.v / Math.max(1, f.a.distanceTo(f.b))) % 1;
      VA.lerpVectors(f.a, f.b, f.s[k]); const e = f.taille; MD.makeScale(e, e, e).setPosition(VA.x, VA.y, VA.z); PART_EAU.setMatrixAt(i++, MD);
    }
  }
  PART_EAU.instanceMatrix.needsUpdate = true;
}
function majVetuste() {
  const a = annee(S.min);
  for (const e of ARETES.values()) { if (!e.mat) continue; if (S.lentille === 'vetuste' && !mode) { CA.setHex(0x5cc46a); CB.setHex(0xe5533f); e.mat.color.lerpColors(CA, CB, clamp((a - e.an) / 70, 0, 1)); } else e.mat.color.setHex(e.hs && e.hs > S.min ? 0x8a3a30 : TUYAU[e.type][0]); }
}
