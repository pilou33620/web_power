// Essai de la fluidité : baisse d'office de la qualité, calendrier sans Date, simulation bornée par image. Usage : node fluidite.js <url de la page du jeu> (même prérequis que banc.js).
const { chromium } = require('playwright'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), erreurs = [];
  const ouvrir = async (suite = '') => {
    const p = await (await b.newContext({ viewport: { width: 400, height: 300 } })).newPage(); p.on('pageerror', e => erreurs.push(e.message));
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });  // la boucle ne tourne pas : l'essai appelle lui-même
    await p.goto(process.argv[2] + suite); await p.waitForFunction(() => window.GM);
    await p.evaluate(() => { let t = 1e6; Object.defineProperty(E3.modeles, 'pret', { get: () => window.charge !== true }); window.jouer = (ips, s) => { for (let i = 0; i < ips * s; i++) surveiller(t += 1000 / ips); return MOTEUR.qualite.niveau; }; surveiller(t); });
    return p;
  };
  const p = await ouvrir(), q = await ouvrir('?qualite=normal');
  const r = await p.evaluate(() => {
    const o = { q: [jouer(30, 24), (window.charge = true, jouer(10, 20)), (window.charge = false, jouer(20, 5)), jouer(20, 12)], garde: localStorage.getItem('gridmaster-qualite'), dates: 0 };
    for (let m = -4000; m < 50 * 366 * 1440; m += 1234.5) { const d = date(m), a = d.getUTCFullYear(); if (heure(m) !== d.getUTCHours() + d.getUTCMinutes() / 60 || annee(m) !== a || jourAn(m) !== (Date.UTC(a, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(a, 0, 0)) / 864e5) o.dates++; }
    nouvellePartie('normal'); S.vit = VITESSES.length - 1; const vrai = pas, m0 = S.min; let n = 0; pas = m => { n++; const t = performance.now(); while (performance.now() - t < 2); vrai(m); }; tic(.05); pas = vrai; o.pas = n; o.min = S.min - m0; return o;  // un ordinateur vingt fois trop lent
  });
  assert.deepEqual(r.q, ['normal', 'normal', 'normal', 'leger']); assert.equal(r.garde, 'leger'); assert.equal(r.dates, 0); assert.equal(r.pas, 16); assert.ok(r.min > 0);
  assert.equal(await q.evaluate(() => jouer(10, 30)), 'normal');  // choisie par le joueur : on n'y touche pas
  await b.close(); assert.deepEqual(erreurs, []);
  console.log('fluidité : qualité d’office, calendrier et simulation bornée, tout est bon');
})().catch(e => { console.error(e.message); process.exit(1); });
