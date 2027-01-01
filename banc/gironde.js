// Essai de la carte de la Gironde dans le vrai jeu : tout est servi dès le départ, les rivières se rejoignent, la sauvegarde rend la même partie, et les autres cartes gardent leur taille. Usage : node gironde.js <url de la page du jeu> (même prérequis que banc.js).
const { chromium } = require('playwright'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }), erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (/sans place|non relié/.test(m.text())) erreurs.push(m.text()); });
  await p.goto(process.argv[2] + '?qualite=leger'); await p.waitForFunction(() => window.GM);
  const r = await p.evaluate(() => {
    const jours = n => { for (const fin = S.min + n * 1440; S.min < fin;) { S.imb = integrer(15); S.min += 15; pas(S.min); } };
    const etat = () => ({ sansCourant: VILLES.filter(v => !v.servie).map(v => v.nom), sansEau: VILLES.filter(v => !v.res || v.res.taux < .98 || !v.res.conf).map(v => v.nom), sansEgout: VILLES.filter(v => !v.egout).map(v => v.nom), bacs: VILLES.filter(v => v.deborde).map(v => v.nom), delestage: S.delestage });
    nouvellePartie('normal', carteDef('gironde')); S.pause = true; const o = { villes: VILLES.length, hab: habTot(), cases: E3.grid.cells.length };
    o.installations = UNITES.length; jours(7); o.etat = etat();
    const nom = n => RIV.findIndex(t => t.ville?.nom === n), mer = RIV.map((_, i) => i).filter(i => RIV[i].aval < 0), max = RIV.reduce((a, t, i) => (t.amonts.length > RIV[a].amonts.length ? i : a), 0);
    o.affluents = GIRONDE.fleuves.filter(f => { const i = LISTE[f.cases[0]].riviere; return enAval(i, max) >= 0; }).map(f => f.nom); o.boucle = RIV.some((t, i) => t.aval >= 0 && t.aval <= i); o.mer = mer.length; o.bordeaux = RIV[nom('Bordeaux')].debit; o.porte = E3.rivers.portes.has(num(VILLES[0].centre));
    const d = JSON.parse(JSON.stringify(donneesPartie())), avant = [habTot(), LIGNES.length, ARETES.size, UNITES.length]; charger(d); S.pause = true; o.relu = JSON.stringify(avant) === JSON.stringify([habTot(), LIGNES.length, ARETES.size, UNITES.length]); jours(2); o.etatRelu = etat();
    nouvellePartie('normal'); S.pause = true; o.retour = [E3.grid.cells.length, LISTE.length, VILLES.length]; return o;
  });
  // la maquette : la même carte sans le jeu, qui n'écrase pas la partie enregistrée
  await p.goto('about:blank'); await p.goto(process.argv[2] + '?qualite=leger#maquette'); await p.waitForSelector('html[data-maquette=prete]', { state: 'attached' });
  const m = await p.evaluate(() => {
    const avant = localStorage.getItem(CLE), s = $('#mq-lieu'), o = [...s.options].find(o => o.textContent === 'Arcachon'); s.value = o.value; s.dispatchEvent(new Event('change')); sauver();
    const v = VILLES.find(v => v.nom === 'Arcachon'), r = { villes: VILLES.length, lieux: s.options.length, nom: $('#mq-nom').textContent, pres: Math.abs(cible.x - v.centre.x) < 1, jour: heure(S.min), enJeu: S.enJeu, partie: JSON.parse(avant).carte.id, intacte: localStorage.getItem(CLE) === avant };
    $('#mq-nuit').click(); r.nuit = heure(S.min); return r;
  });
  // le bouton du menu y mène, et on en revient avec sa partie
  const charge = sel => Promise.all([p.waitForNavigation(), p.evaluate(s => document.querySelector(s).click(), sel)]);
  await charge('#maquette [data-act=maquette]'); await p.waitForFunction(() => window.GM); assert.ok(await p.evaluate(() => !MAQUETTE && !!document.querySelector('[data-act=continuer]')));
  await p.evaluate(() => document.querySelector('[data-act=carte][data-id=gironde]').click()); await charge('#modale [data-act=maquette]'); await p.waitForSelector('html[data-maquette=prete]', { state: 'attached' });
  await b.close(); console.log(JSON.stringify(r)); assert.ok(m.lieux > 150); delete m.lieux; assert.deepEqual(m, { villes: 52, nom: 'Arcachon', pres: true, jour: 13, enJeu: false, partie: 'valmont', intacte: true, nuit: 23 });
  const bon = { sansCourant: [], sansEau: [], sansEgout: [], bacs: [], delestage: 0 };
  assert.equal(r.villes, 52); assert.equal(r.cases, 2852); assert.ok(r.hab > 8e5 && r.hab < 9e5); assert.deepEqual(r.etat, bon); assert.deepEqual(r.etatRelu, bon); assert.ok(r.relu); assert.ok(r.porte && !r.boucle);
  assert.deepEqual(r.affluents, ['Ciron', 'Dropt', 'Garonne', 'Dronne', 'Isle', 'Dordogne']); assert.equal(r.mer, 2); assert.deepEqual(r.retour, [630, 630, 1]); assert.deepEqual(erreurs, []);
  console.log('gironde : les 52 villes sont servies dès le départ, rivières, sauvegarde, retour aux autres cartes et maquette, tout est bon');
})().catch(e => { console.error(e.message); process.exit(1); });
