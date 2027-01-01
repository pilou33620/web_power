"use strict";
// ============================================================ caméra et commandes
// Celles du moteur (graphismes/engine/CameraRig.js) : glisser, pincer, tourner (clic droit ou deux doigts), molette, clavier (ZQSD ou flèches, A et E, + et −).
// Le jeu garde son regard (cible, distc) en ses unités : majCam() l'envoie au moteur, suivreCam() le relit à chaque image.
const cam = E3.camera, RIG = E3.rig; RIG.maxDist = 75;
const cible = new THREE.Vector3(); let distc = 330;
function majCam() { RIG.focus((cible.x + OX) / R, (cible.z + OZ) / R, distc / R); }
function suivreCam() { cible.set(RIG.target.x * R - OX, 0, RIG.target.z * R - OZ); distc = RIG.dist * R; }
let ZW = 1, ZH = 1;
function redim() { ZW = Math.max(1, toile.clientWidth); ZH = Math.max(1, toile.clientHeight); }
new ResizeObserver(redim).observe(toile);
const ray = new THREE.Raycaster(), PL = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), PT = new THREE.Vector3(), NDC = new THREE.Vector2();
/** Après ray.setFromCamera : le point du jeu (unités de 10) où le rayon touche le plan horizontal de hauteur y, dans PT. */
function auSol(y) { PL.constant = -y / R; if (!ray.ray.intersectPlane(PL, PT)) return null; return PT.set(PT.x * R - OX, y, PT.z * R - OZ); }
/** La position à l'écran (en pixels du canevas, dans VA) d'un point du jeu ; VA.z > 1 : derrière la caméra. */
function ecran(x, y, z) { VA.set((x + OX) / R, y / R, (z + OZ) / R).project(cam); VA.x = (VA.x + 1) / 2 * ZW; VA.y = (1 - VA.y) / 2 * ZH; return VA; }
const tuileSous = (cx, cy) => { const c = E3.pickCell(cx, cy); return c ? LISTE[c.i] : null; };
let fant = null, fantT = null, toucheT = null, selT = null;
for (const g of ['tap', 'rightclick']) E3.on(g, p => cliquer(tuileSous(p.x, p.y), p.event));
toile.addEventListener('pointermove', e => {
  toile.classList.toggle('glisse', !!e.buttons);
  if (e.pointerType === 'mouse' && !e.buttons) survoler(tuileSous(e.clientX, e.clientY), e.clientX, e.clientY);
});
toile.addEventListener('touchend', e => e.preventDefault());  // sinon le navigateur envoie un clic après coup au bouton apparu sous le doigt (fiche, panneau)
toile.addEventListener('pointerup', () => toile.classList.remove('glisse'));
toile.addEventListener('pointerleave', () => survoler(null));
