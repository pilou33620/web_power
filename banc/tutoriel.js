// Essai du tutoriel guidé : ses étapes jouées comme un joueur, à la souris, sur les boutons et les hexagones de la carte. Usage : node tutoriel.js <url de la page du jeu> (même prérequis que banc.js).
const { chromium } = require('playwright'), assert = require('assert');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1200, height: 720 } }), erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  await p.goto(process.argv[2] + '?qualite=leger'); await p.waitForFunction(() => window.GM, null, { timeout: 120000 });
  /** Clique là où `chercher` (code exécuté dans la page) trouve un point que rien ne cache ; il renvoie [x, y, valeur]. */
  const cliquer = async (chercher, arg) => { const [x, y, r] = await (await p.waitForFunction(chercher, arg, { timeout: 60000 }).catch(() => assert.fail('rien à cliquer : ' + arg))).jsonValue(); await p.mouse.move(x, y); await p.mouse.click(x, y); return r; };
  const bouton = s => cliquer(s => {
    const e = [...document.querySelectorAll(s)].find(x => x.offsetParent && !x.disabled); if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return e.contains(document.elementFromPoint(x, y)) && [x, y];
  }, s);
  /** La case visible la plus proche de Valmont qui remplit la condition (code) ; renvoie sa clé. */
  const hexagone = c => cliquer(c => {
    const o = VILLES[0].centre, z = toile.getBoundingClientRect(), f = eval('t => ' + c);
    for (const t of LISTE.filter(f).sort((a, b) => dist(a, o) - dist(b, o))) { const v = ecran(t.x, Math.max(t.top, 0), t.z), x = v.x + z.left, y = v.y + z.top; if (document.elementFromPoint(x, y) === toile && tuileSous(x, y) === t) return [x, y, t.k]; }
  }, c);
  const outil = k => bouton(`#chantier [data-id=${k}]`), poser = async k => { await outil(k); return hexagone(`!raison(t, '${k}')`); }, VILLE = 't === VILLES[0].centre';
  const relier = async (k, a, b) => { await outil(k); await hexagone(a); await p.waitForFunction(() => depart); await hexagone(b); };
  let n = 0; const etape = async titre => { n++; await p.waitForFunction(t => GUIDE[S.tuto?.i]?.t === t, titre, { timeout: 60000 }).catch(async () => assert.fail(`« ${titre} » attendue, le tutoriel en est à « ${await p.evaluate(() => GUIDE[S.tuto?.i]?.t)} »`)); };
  const suite = () => bouton('[data-act=guide-suivant]'), montrer = () => bouton('[data-act=guide-montrer]');

  await bouton('[data-act=tuto-partie]');
  await etape('Bienvenue dans la vallée'); await suite();
  await etape('Passez en vue Électricité'); await montrer();
  await etape('Construisez une turbine'); const tac = await poser('tac');
  await etape('Reliez-la à la ville'); await relier('ligne', `t.k === '${tac}'`, VILLE);
  await etape('Accélérez le temps'); await bouton('#temps [data-id="6"]'); await p.waitForFunction(() => !S.pause); await p.evaluate(() => GM.avancer(185));  // le chantier de la turbine, sans attendre l'affichage
  await etape('Agrandissez la turbine'); assert.ok(await p.evaluate(() => S.pause && S.argent > 1e6 * coutNiveau(UNITES.find(u => u.type === 'tac')))); await montrer(); await bouton('[data-act=agrandir]');
  await etape('Passez en vue Eau'); await montrer();
  await etape('Captez l’eau'); const forage = await poser('forage');
  await etape('Posez un château d’eau'); const chateau = await poser('chateau');
  await etape('Tracez les conduites'); await relier('conduite', `t.k === '${forage}'`, VILLE); await p.waitForFunction(() => VILLES[0].res && !mode);
  await etape('Tracez les conduites'); n--; await relier('conduite', `t.k === '${chateau}'`, VILLE);  // le château d'eau n'est pas encore relié : l'étape attend
  await etape('Couvrez tous les besoins');
  while (await p.evaluate(() => eauReliee() < eauVoulue())) { const avant = await p.evaluate(() => eauReliee()), f = await poser('forage'); await relier('conduite', `t.k === '${f}'`, VILLE); await p.waitForFunction(a => eauReliee() > a, avant); }
  await etape('Posez une station d’épuration'); const step = await poser('step');
  await etape('Tracez l’égout'); await relier('egout', VILLE, `t.k === '${step}'`);
  await etape('Regardez l’onglet Eau'); await montrer();
  await etape('Passez en vue Déchets'); await montrer();
  await etape('Posez une décharge'); await poser('decharge'); await bouton('[data-act=enquete][data-id=concerter]');
  await etape('Posez un dépôt de camions'); await poser('garage');
  await etape('Achetez des camions'); await montrer();
  for (let c; (c = await p.evaluate(() => S.dec.camions)) < await p.evaluate(() => Math.ceil(besoinCamions()));) { await bouton('#contenu-panneau [data-act=camion][data-id="5"]'); await p.waitForFunction(c => S.dec.camions > c, c); }
  await etape('Satisfaites le centre-ville'); await montrer(); await bouton('[data-act=freq-dec][data-id=res][data-k="3"]');
  await etape('Regardez les malus d’un bâtiment'); await montrer(); await hexagone('t.occ?.type === "decharge"');
  await etape('Les trois réseaux sont liés'); await suite();
  await etape('À vous de jouer'); await suite();
  const r = await p.evaluate(() => [GUIDE.length, S.tuto, document.querySelector('#guide').hidden, S.argent > 0]);
  await b.close();
  assert.deepEqual(r, [n, null, true, true]); assert.deepEqual(erreurs, []);
  console.log(`tutoriel guidé : les ${n} étapes se jouent et se valident`);
})().catch(e => { console.error(e.message); process.exit(1); });
