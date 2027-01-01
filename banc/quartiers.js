// Essai des quartiers : niveaux, spécialités, croissance des villes, sauvegarde, oubli des pannes et tarif industriel, dans le vrai jeu. Usage : node quartiers.js <url de la page du jeu> (même prérequis que banc.js).
const { chromium } = require('playwright'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }), erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  await p.goto(process.argv[2] + '?qualite=leger'); await p.waitForFunction(() => window.GM);
  const r = await p.evaluate(() => {
    nouvellePartie('normal'); S.pause = true; S.argent = 1e9;
    const u = creerUnite(LISTE.find(t => !raison(t, 'eolien')), 'eolien', { immediat: true }), caps = [u.cap], o = { refus: [] }, variante = () => caseM(u.t).building.variant + 1;
    const avant = S.argent; agrandir(u); o.cout = (avant - S.argent) / 1e6; o.pendant = u.cap; o.refus.push(agrandir(u)); finirNiveau(u); caps.push(u.cap); agrandir(u); finirNiveau(u); caps.push(u.cap); o.refus.push(agrandir(u)); o.caps = caps; o.variante = variante();
    S.rd.acquis.push('li'); S.min = (Date.UTC(2020, 0, 1) - Date.UTC(2000, 0, 1)) / 60000;
    o.specs = ['atelier', 'panneaux', 'batteries'].map(k => ameliorer(u, k)); o.pose = E3.ville.quartier(caseM(u.t)).specialites;
    const v = VILLES[0], h = habVille(v); for (let i = 0; i < 20; i++) densifierVille(v, () => .5); o.villes = [habVille(v) > h, Math.max(...v.tuiles.map(t => t.niv || 1))];
    const d = JSON.parse(JSON.stringify(donneesPartie())); charger(JSON.parse(JSON.stringify(d))); S.pause = true; const w = UNITES.find(x => x.type === 'eolien');
    o.relu = [w.niveau, w.cap, w.amelio, VILLES[0].tuiles.map(t => t.niv || 1).join() === d.villes[0].tuiles.map(x => x[2]).join()];
    delete d.version; o.ancienne = charger(d); return o;
  });
  const oubli = await p.evaluate(() => {  // trois jours sans courant fâchent, mais trois mois sans coupure suffisent à redresser
    nouvellePartie('normal'); S.pause = true; S.min = S.grace + 1440; const m = [];
    S.jour.coupure = 4320; minuit(S.min); m.push(S.memCoup); for (let i = 0; i < 90; i++) minuit(S.min += 1440); return [...m, S.memCoup];
  });
  const cher = await p.evaluate(() => { S.tarif.ind = 96; S.sat = 70; minuit(S.min += 1440); const juste = S.sat; S.tarif.ind = 240; S.sat = 70; minuit(S.min += 1440); return juste - S.sat; });  // l'industrie trop chère fâche aussi
  await b.close();
  assert.deepEqual(r.caps, [60, 120, 180]); assert.equal(r.pendant, 60); assert.ok(r.cout > 0 && r.refus.every(Boolean)); assert.equal(r.variante, 3);
  assert.deepEqual(r.specs.map(x => !x), [true, true, false]); assert.deepEqual([...r.pose].sort(), ['atelier', 'panneaux']);
  assert.deepEqual(r.villes, [true, 3]); assert.deepEqual(r.relu, [3, 180, ['atelier', 'panneaux'], true]); assert.equal(r.ancienne, false); assert.equal(oubli[0], 280); assert.ok(oubli[1] < 20); assert.ok(cher > 1.5); assert.deepEqual(erreurs, []);
  console.log('quartiers : niveaux, spécialités, villes, sauvegarde, oubli des pannes et tarif industriel, tout est bon');
})().catch(e => { console.error(e.message); process.exit(1); });
