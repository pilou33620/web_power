// Le moteur de web_engine_3D (graphismes/engine et graphismes/modeles) : il tient le canevas #carte, la caméra et ses gestes, la boucle d'images, le terrain, la nature,
// les rivières, le ciel, la météo, les routes et leur trafic, et tous les quartiers, à trois niveaux.
// Le jeu, en scripts classiques (defer) qui partagent leurs déclarations, s'exécute après ce module, dans l'ordre des balises.
// Il garde ses unités (une case de 10, carte centrée sur l'origine) : ses superpositions (lignes, conduites, anneaux) vont dans MONDE, un groupe ramené
// à l'échelle du moteur (une case de 1, la case (0, 0) à l'origine).
import * as THREE from '../graphismes/three/three.module.js';
import { creerVille } from '../graphismes/engine/Ville.js';
import { rectGrid } from '../graphismes/engine/hex.js';
import { FogOfWar } from '../graphismes/engine/FogOfWar.js';
import { WEATHERS } from '../graphismes/engine/Weather.js';
import { U, FINESSE } from '../graphismes/engine/shared.js';
import { setSaison } from '../graphismes/engine/Epoques.js';
import { pylone, poste } from '../graphismes/engine/Lignes.js';
import { voie } from '../graphismes/engine/Buildings.js';
import { installerModeles } from '../graphismes/modeles/index.js';

const QUALITES = { leger: 'basse', normal: 'moyenne', riche: 'haute' }, CLE_Q = 'gridmaster-qualite';
const lireQ = () => { try { return new URLSearchParams(location.search).get('qualite') || localStorage.getItem(CLE_Q); } catch { return null; } };
const choisie = !!QUALITES[lireQ()], qualite = { choisie, niveau: choisie ? lireQ() : matchMedia('(pointer: coarse)').matches ? 'leger' : 'normal' }; // (choisie : par le joueur, le jeu n'y touche plus)

const canvas = document.getElementById('carte'), g = rectGrid(30, 21); // (la case i du moteur est LISTE[i], 01-outils.js ; monde() la refait à la taille de la carte)
for (const c of g.cells) c.h = 0.14;
const e = creerVille(canvas.parentElement, g, { canvas, quality: QUALITES[qualite.niveau], reglages: { dof: false } });
for (const w of Object.values(WEATHERS)) w.fog *= 0.35; // (la carte se joue : elle reste lisible par tous les temps)
/** Deux fois moins de triangles pour la même image : ni l'ombre des pièces de moins de 1,4 point de la carte d'ombres, ni (en léger) les pièces de moins d'un pixel ne se voient. */
const finesse = () => { FINESSE.k = qualite.niveau === 'leger' ? 1 : 0.7; FINESSE.ombre = e.q.shadow / 2; };
finesse();
e.terrain.brown = 0; // (lacs et rivière en eau claire)
e.ambiance.speed = 0; // (l'heure est celle du jeu)
e.fow = e.add(new FogOfWar(e)); e.fow.reveal = () => {}; // (un quartier posé ne découvre pas les terres d'à côté)
const NATURE = e.vegetation.scale = 0.4; // (des arbres à l'échelle des immeubles des quartiers : les installations restent visibles)
const CENTRES = []; // (les centres-villes dessinés d'après la vraie ville : { nom, cell })
installerModeles(e, CENTRES, { graine: 'gridmaster', nature: NATURE });

/** Une nouvelle carte, de cols colonnes : cases = [{ h, biome, lake, brume, nature, teinte }…] dans l'ordre des cases, chaines = les rivières ([indices] de la source à la mer). */
function monde(cases, chaines, graine, cols) {
  for (const c of [...g.cells]) { if (c.building) e.ville.retirer(c); c.road = false; }
  if (cases.length !== g.cells.length) { Object.assign(g, rectGrid(cols, cases.length / cols)); e.rig.bounds = g.extent * 0.85; }
  CENTRES.length = 0; e.rails.clear(); e.vehicles.clear(); e.rivers.portes.clear(); e.reseaux.set({}); e.pollution.vider();
  g.cells.forEach((c, i) => Object.assign(c, { building: null, road: false, rail: false, river: false, mer: false, reserve: false, ligne: undefined, moist: 0.5 }, cases[i], { temp: cases[i].lake ? 0.1 : 0.5 }));
  g.seed = graine; g.chains = chaines;
  e.terrain.build(g); e.rivers.build(chaines); e.liaisons.dirty = true;
  e.vegetation.populate(g, graine); e.clouds.layout(g, graine); e.horizon.build(g, graine); e.roads.rebuild();
  e.fow.init(g); g.cells.forEach((c, i) => { e.fow.explored[i] = cases[i].brume ? 0 : 1; }); e.fow.setOn(true);
  e.modeles.recommencer();
}

e.add({ update() { const f = e.scene.fog, k = Math.max(1, e.rig.dist / 75); f.near *= 1.8 * k; f.far *= 1.8 * k; U.uHFog.value *= 0.45 / k; } }); // (après l'ambiance : moins de voile, la région se regarde d'un seul coup d'œil)
const MONDE = new THREE.Group(); MONDE.scale.setScalar(0.1); e.scene.add(MONDE);
window.THREE = THREE;
let saison = -1;
window.MOTEUR = {
  e, canvas, MONDE, monde, CENTRES, pylone, poste, voie, qualite, saison: (s) => { if (s !== saison) setSaison(e, saison = s); }, // (setSaison réassemble tous les quartiers : seulement quand la saison change)
  reglerQualite(n) { if (!QUALITES[n]) return; qualite.niveau = n; qualite.choisie = true; e.setQuality(QUALITES[n]); e.setReglages({ dof: false }); finesse(); try { localStorage.setItem(CLE_Q, n); } catch { /* stockage refusé : le choix vaut pour cette visite */ } },
};
