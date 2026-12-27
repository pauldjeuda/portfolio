// Portfolio de Paul Herve Djeuda : mise en scene du personnage 3D au scroll et a la souris
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, DirectionalLight, PMREMGenerator, AnimationMixer, Euler, Quaternion, Mesh, PlaneGeometry, Vector3,
  MeshBasicMaterial, CanvasTexture, NeutralToneMapping, PCFSoftShadowMap, LoopOnce,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {MeshoptDecoder as DecodeurJS} from './node_modules/meshoptimizer/meshopt_decoder_reference.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const racine = document.documentElement, toile = $('#perso'), mot = $('.mot'), halo = $('.halo');
const scenes = $$('.scene'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mele = (a, b, t) => a + (b - a) * t;
const vers = (a, b, vitesse, dt) => a + (b - a) * (1 - Math.exp(-vitesse * dt));

/* ---------- les poses : position sur la maquette de 1440 x 900 ----------
   x : centre du personnage, h : hauteur en pixels, pied : hauteur du sol, tour : orientation en degres
   vue : cadrage dans les blocs du telephone (hauteur visible en metres, centre) */
const POSES = {
  accueil:     {clip: 'Accueil',      x: 730,  h: 1180, pied: 1302, tour: 0,   vue: [1.5, 1.16]},
  profil:      {clip: 'Bras croises', x: 285,  h: 1360, pied: 1470, tour: 14,  vue: [1.2, 1.30]},
  expertises:  {clip: 'Ordinateur',   x: 1225, h: 790,  pied: 866,  tour: -26, vue: [1.42, 1.18]},
  experience:  {clip: 'Marche',       x: 740,  h: 392,  pied: 838,  tour: 78,  vue: [2.1, .96]},
  chatbot:     {clip: 'Songe',        x: 1262, h: 762,  pied: 726,  tour: -16, vue: [1.8, .85]},
  modele:      {clip: 'Presente',     x: 172,  h: 735,  pied: 867,  tour: 8,   vue: [1.6, 1.1]},
  handihelper: {clip: 'Reflexion',    x: 1200, h: 1130, pied: 1262, tour: -22, vue: [1.2, 1.30]},
  projets:     {clip: 'Accueil',      x: 226,  h: 1090, pied: 1240, tour: 14,  vue: [1.3, 1.24]},
  kiva:        {clip: 'Bras croises', x: 1205, h: 1090, pied: 1236, tour: -16, vue: [1.3, 1.24]},
  locapharm:   {clip: 'Presente',     x: 205,  h: 880,  pied: 1012, tour: 12,  vue: [1.3, 1.24]},
  methode:     {clip: 'Pointe',       x: 1238, h: 1040, pied: 1168, tour: -10, vue: [1.3, 1.24]},
  formation:   {clip: 'Attente',      x: 455,  h: 405,  pied: 616,  tour: 40,  vue: [2.1, .96]},
  audela:      {clip: 'Basket',       x: 800,  h: 690,  pied: 846,  tour: 18,  vue: [2.1, .96]},
  contact:     {clip: 'Salut',        x: 1180, h: 1560, pied: 1700, tour: -4,  vue: [1.2, 1.34]},
};
const TAILLE = 1.84, PAS = .78, FOULEE = 1.9; // metres : hauteur du personnage, longueur d'un cycle de marche et de course
const cles = scenes.map(s => POSES[s.dataset.pose]);

/* ---------- 1. la page : elements qui apparaissent, menu, chiffres ---------- */
$$('.scene').forEach(s => $$('[data-r]', s).forEach(e => e.style.setProperty('--d', e.dataset.r)));
function compte(e) {
  const fin = +e.dataset.n, dec = fin % 1 ? 2 : 0, t0 = performance.now();
  const ecrit = v => { e.textContent = v.toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec}); };
  if (calme) return ecrit(fin);
  (function pas(t) { const k = borne((t - t0) / 1400); ecrit(k < 1 ? +(fin * (1 - (1 - k) ** 4)).toFixed(dec) : fin); if (k < 1) requestAnimationFrame(pas); })(t0);
}
function montre(e) { if (e.classList.contains('vu')) return; e.classList.add('vu'); $$('[data-n]', e).forEach(compte); }
const guetteur = new IntersectionObserver(l => l.forEach(i => { if (i.isIntersecting && !scene) { montre(i.target); guetteur.unobserve(i.target); } }), {rootMargin: '0px 0px -8% 0px'});

const menu = $('.menu'), nav = $('#nav');
const ferme = (o = false) => { nav.classList.toggle('ouvert', o); menu.setAttribute('aria-expanded', o); };
menu.addEventListener('click', () => ferme(!nav.classList.contains('ouvert')));
nav.addEventListener('click', e => e.target.closest('a') && ferme());
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('ouvert')) { ferme(); menu.focus(); } });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.tete')) ferme(); });

// une carte garde le focus clavier visible meme quand le rail defile
// au clavier, la fenetre de lecture va jusqu'au lien choisi
document.addEventListener('focusin', e => { const i = scenes.findIndex(s => s.contains(e.target)); if (!petit || i < 0 || e.target === scenes[i] || !G.reste[i]) return; const y = e.target.getBoundingClientRect().top - flux[i].getBoundingClientRect().top - 90; scrollTo({top: reperes[i].debut + (G.long[i] - G.reste[i]) / 2 + borne(y, 0, G.reste[i]), behavior: 'smooth'}); });

/* ---------- 2. deux mises en page : scene epinglee (ordinateur) ou colonne (telephone) ---------- */
let scene = false, petit = false, haut = false, reperes = [], L = innerWidth, V = innerHeight, B = V, k3d = null; // petit : tablette ou telephone, haut : tenu debout
const fens = $$('.fen'), flux = $$('.flux'), sondes = $$('.sonde');
// scenes dont le contenu passe de cote, panneau par panneau : nombre de panneaux apres le titre
const RAILS = {expertises: $$('.expertise').length, experience: $$('.mission').length, formation: 3}; scenes.forEach(e => e.classList.toggle('rail', e.id in RAILS));
const large = matchMedia('(min-width:1000px) and (min-height:560px)');
function mesure() {
  L = racine.clientWidth; const g = large.matches, s = k3d !== false, pt = s && !g;
  if (s !== scene || pt !== petit || !reperes.length) {
    const garde = scenes[courante] || null;
    scene = s; petit = pt; racine.classList.toggle('gd', s && g); racine.classList.toggle('pt', pt); suivi.s = undefined; $$('.piste,.jeu,.flux').forEach(e => e.style.transform = ''); scenes.forEach(e => e.style.height = '');
    if (!s) { $$('[data-r]').forEach(e => guetteur.observe(e)); $$('.piste,.jeu,.halo,.mot').forEach(e => e.style.transform = ''); cadres.forEach(e => { e.style.opacity = e.style.visibility = ''; e.o = null; }); cartes.forEach(e => e.inert = false); $$('.active').forEach(e => e.classList.remove('active')); range(null); if (!k3d) $$('.slot').forEach(e => e.hidden = k3d === false); }
    else { document.body.insertBefore(toile, $('.chargement')); bloc = null; }
    if (garde && courante) garde.scrollIntoView({behavior: 'instant'});
  }
  V = innerHeight; if (petit) fenetres(); prenom();
  reperes = scenes.map(e => { const h = e.offsetTop; return {debut: h, fin: h + e.offsetHeight - V}; });
  k3d && taille();
}
/* le grand prenom : la tete du personnage passe entre PAUL et HERVE, toutes les lettres restent visibles */
let decale = 0;
function prenom() {
  if (!scene) return;
  const [a, b] = $$('span', mot).map(e => { mot.style.setProperty('--mf', '100px'); return e.getBoundingClientRect().width / 100; });
  const m = Math.max(10, L * .016), c = cles[0]; let g, f, x; decale = 0;
  if (petit && !haut) { g = L * .03; f = Math.min((L - 2 * m - g) / (a + b), V * .4); x = (L - (a + b) * f) / 2 + a * f; } // couche : le prenom est derriere le texte, sans trou
  else {
    const h = petit ? placePetit(0, 0).h : c.h * ech().h; g = h * .146;
    if (petit) { f = Math.min((L - 2 * m - g) / (a + b), V * .3); x = (L - g - (a + b) * f) / 2 + a * f + g / 2; decale = x - L / 2; }
    else { const u = ech(); x = u.o + c.x * u.x - h * .006; const mt = Math.max(98 * u.y, 78, V - 812 * u.h), dessous = V - 100 * u.y - Math.max(...$$('.accueil-g,.accueil-d').map(e => e.offsetHeight)) - 10;
      f = Math.min((L - m - x - g / 2) / b, (x - g / 2 - m) / a, V * .296, Math.max(120, (dessous - mt) / .86)); mot.style.setProperty('--mt', mt.toFixed(1) + 'px'); }
  }
  for (const [k, v] of [['--mf', f], ['--mc', x], ['--mg', g]]) mot.style.setProperty(k, v.toFixed(1) + 'px');
}
document.fonts && document.fonts.ready.then(prenom);
/* tablette et telephone : ou est le texte, ou est le personnage */
const COTES = {accueil: -1, profil: -1, parcours: -1, methode: 1, expertises: 1, experience: -1, projets: -1, kiva: 1, locapharm: -1, chatbot: 1, modele: -1, handihelper: 1, formation: 0, audela: -1, contact: 1};
let G = {};
function fenetres() {
  B = sondes[0].offsetHeight || innerHeight; V = sondes[1].offsetHeight || B; haut = V >= L * 1.05; racine.classList.toggle('haut', haut); racine.classList.toggle('cote', !haut);
  const css = (e, o) => { for (const k in o) e.style.setProperty(k, typeof o[k] === 'number' ? o[k] + 'px' : o[k]); };
  const ww = Math.round(haut ? Math.min(L - 44, 640) : Math.min(L * .5 - 34, 560)), z = Math.round(64 + (B - 64) * (B < 700 ? .41 : .46));
  G = {z, ww, long: [], reste: [], pw: Math.round(Math.min(L * .84, 640)), m0: Math.round(B * (haut ? .5 : .56)), dm: Math.round(B * .034)};
  G.assise = Math.round(haut ? 64 + (z - 64) * .66 : B * .58); css(racine, {'--ecran': B, '--pw': G.pw, '--m0': G.m0, '--dm': G.dm, '--ww': ww});
  scenes.forEach((e, i) => {
    const c = COTES[e.dataset.pose], x = haut ? (L - ww) / 2 : c < 0 ? L * .5 + 10 : 24, chat = e.dataset.pose === 'chatbot', sh = haut ? 116 : B * .34;
    const y = haut ? (chat ? G.assise + sh + 6 : z + 2) : 62, w = B - y; css(e, {'--wx': Math.round(x), '--wy': y, '--wh': w});
    if (chat) css(e, {'--sx': haut ? x : L * .5 + 10, '--sy': G.assise, '--sw': ww, '--sh': sh}); if (e.dataset.pose === 'experience' || e.dataset.pose === 'audela') css(e, {'--sol': haut ? z - 6 : B - 22});
    const rail = RAILS[e.id], f = flux[i].offsetHeight; G.reste[i] = rail ? 0 : Math.max(0, f - w); G.libre = G.libre || []; G.libre[i] = haut || rail === 3 ? 0 : Math.max(0, (w - f) / 2);
    G.long[i] = Math.round(rail ? (rail + 1) * Math.max(260, B * .5) : G.reste[i] + Math.max(160, B * .4)); const t = G.long[i] + V + 'px'; if (e.style.height !== t) e.style.height = t;
  });
}
function placePetit(i, p) {
  const c = cles[i], nom = scenes[i].dataset.pose, k = COTES[nom], [hv, cy] = c.vue, r = {nom, tour: c.tour, poids: {[c.clip]: 1}, ombre: 1, coupe: V + 80};
  const entier = (pied, dessus, m = 9) => { r.pied = pied; r.h = Math.min((pied - dessus) * .99, L * m); };
  r.x = haut ? L * .5 + (nom === 'accueil' ? decale : nom === 'audela' ? 0 : k * Math.min(L * .14, 110)) : L * (.5 + k * .245);
  if (nom === 'chatbot') { const ppm = Math.min((G.assise - 72) / 1.1, haut ? 9e9 : L * .36); r.h = ppm * TAILLE; r.pied = G.assise + .455 * ppm; r.ombre = 0; r.x = haut ? L * .5 + G.ww * (L < 561 ? .31 : .27) : L * .5 + 10 + G.ww * .8; }
  else if (nom === 'experience') { entier(haut ? G.z - 6 : B - 22, haut ? 70 : 96, .8); r.poids = {Marche: allure, Attente: 1 - allure}; r.tour = mele(35, elan < -.02 ? -78 : 78, allure); }
  else if (nom === 'audela') entier(haut ? G.z - 6 : B - 22, haut ? 70 : 96, .8);
  else if (nom === 'formation') { // le rail avance, elle monte quand la marche suivante passe sous ses pieds
    const q = cran(3, p), n = Math.floor(q), f = q - n, saut = doux(.4, .62, f), w = doux(.2, .42, f) * (1 - doux(.58, .8, f)); r.x = L / 2; entier(G.m0 - (n + saut) * G.dm, 0); r.h = Math.min((G.m0 - 3 * G.dm - 70) * .99, L * .9);
    r.poids = {Monte: w, Marche: (1 - w) * allure, Attente: (1 - w) * (1 - allure)}; r.tour = mele(q > 2.98 ? -12 : 24, elan < -.02 ? -72 : 70, Math.max(w, allure));
  } else { // gros plans, comme sur grand ecran
    const ppm = haut ? (G.z - 64 + 14) / hv : Math.min((B - 70) / hv, L * .4); r.h = ppm * TAILLE; r.pied = haut ? 64 + (G.z - 50) / 2 + cy * ppm - 7 : V + (cy - hv / 2) * ppm; if (haut) r.coupe = G.z + 10; if (nom === 'accueil' && !haut) r.tour = 10;
  }
  return r;
}
// avancee d'un rail : il s'arrete sur chaque panneau
function cran(n, p) { const v = borne((p - .02) / .94) * n, k = Math.min(n - 1, Math.floor(v)); return k + doux(.3, .92, v - k); }
let allure = 0, xRail = {}, glisse = 0;
function decorPetit(c, dt) {
  let marche = 0;
  scenes.forEach((e, i) => {
    const q = c.t - i; if (Math.abs(q) >= 1) return; const passe = q > 0 ? -q * 130 : -q * 70, n = RAILS[e.id];
    if (!n) { const y = G.libre[i] - borne(borne(q < 0 ? 0 : q > 0 ? 1 : c.p) * G.long[i] - (G.long[i] - G.reste[i]) / 2, 0, G.reste[i]); flux[i].style.transform = `translate3d(0,${(y + passe).toFixed(1)}px,0)`; return; }
    const v = cran(n, local(i)), pas = n === 3 ? G.pw : G.ww + (haut ? 16 : 32), x = (n === 3 ? (L - G.pw) / 2 : 0) - v * pas, d = x - (xRail[i] ?? x); xRail[i] = x;
    flux[i].style.transform = `translate3d(${x.toFixed(1)}px,${(n === 3 ? 0 : G.libre[i] * 0 + passe).toFixed(1)}px,0)`; if (n === 3) { if (Math.abs(d) > marche) marche = Math.abs(d); avant.piste = -d; }
    const on = Math.round(v) - 1; $$('.expertise,.mission>.carte', e).forEach((m, j) => m.classList.toggle('active', j === on));
    if (e.id === 'experience') { marche = Math.max(marche, Math.abs(d)); avant.piste = -d; glisse += d; e.style.setProperty('--glisse', glisse.toFixed(1) + 'px'); }
    if (e.id === 'expertises') cartes.forEach(m => m.inert = false);
  });
  allure = vers(allure, doux(4, 70, marche / dt), 10, dt);
}
// position dans l'histoire : un entier = scene epinglee, entre deux = passage d'une scene a l'autre
function position(y) {
  for (let i = 0; i < reperes.length; i++) {
    const r = reperes[i], n = reperes[i + 1];
    if (y <= r.fin || !n) return {t: i, p: borne((y - r.debut) / Math.max(1, r.fin - r.debut))};
    if (y < n.debut) return {t: i + (y - r.fin) / (n.debut - r.fin), p: 1};
  }
}
const ech = () => { const x = Math.min(L / 1440, V * 1.45 / 900), y = V / 900; return {x, y, o: (L - 1440 * x) / 2, h: Math.min(y, x * 1.01)}; };

/* ---------- 3. le personnage ---------- */
let bloc = null, souris = {x: 0, y: 0, la: false, t: 0}, regard = {x: 0, y: 0}, geste = null, courante = 0;
const charge = src => new Promise((ok, non) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = non; document.head.append(s); });

async function cree() {
  const rendu = new WebGLRenderer({canvas: toile, antialias: true, alpha: true, powerPreference: 'high-performance'});
  await charge('assets/personnage.js');
  const bin = atob(window.PERSONNAGE), oct = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) oct[i] = bin.charCodeAt(i);
  window.PERSONNAGE = null;
  const decodeur = await MeshoptDecoder.ready.then(() => MeshoptDecoder, () => DecodeurJS); // version sans WebAssembly si le navigateur le bloque
  const glb = await new GLTFLoader().setMeshoptDecoder(decodeur).parseAsync(oct.buffer, '');
  rendu.toneMapping = NeutralToneMapping; rendu.toneMappingExposure = .95; rendu.shadowMap.enabled = true; rendu.shadowMap.type = PCFSoftShadowMap;
  const S = new Scene(), mobile = matchMedia('(pointer:coarse)').matches;
  S.environment = new PMREMGenerator(rendu).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .80;
  const cle = new DirectionalLight('#fff8f2', 1.1); cle.position.set(-1.2, 2.4, 3.6); cle.castShadow = true; cle.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
  Object.assign(cle.shadow.camera, {left: -1.3, right: 1.3, top: 2.1, bottom: -1.3}); cle.shadow.bias = -.0004; cle.shadow.normalBias = .02; S.add(cle);
  for (const [c, i, x, y, z] of [['#ffffff', .5, 2.4, 1.6, 2.8], ['#cfdcff', 1.3, -1.8, 2.2, -2.6], ['#cfdcff', 1.3, 2.2, 2, -2.4]]) { const l = new DirectionalLight(c, i); l.position.set(x, y, z); S.add(l); }
  const corps = new Group(), os = {}; corps.add(glb.scene); S.add(corps);
  glb.scene.traverse(o => {
    if (o.isBone) os[o.name.replace(/^mixamorig:?/, '')] = o;
    if (o.isMesh) { o.frustumCulled = false; const n = o.material.name; o.castShadow = n !== 'Verres' && n !== 'Cils'; o.receiveShadow = true; }
  });
  // ombre douce au sol
  const t = document.createElement('canvas'); t.width = t.height = 128; const g = t.getContext('2d'), d = g.createRadialGradient(64, 64, 4, 64, 64, 62); d.addColorStop(0, 'rgba(6,10,40,.62)'); d.addColorStop(1, 'rgba(6,10,40,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  const ombre = new Mesh(new PlaneGeometry(1.1, .8), new MeshBasicMaterial({map: new CanvasTexture(t), transparent: true, depthWrite: false})); ombre.rotation.x = -Math.PI / 2; ombre.position.y = .004; S.add(ombre);
  S.updateMatrixWorld(true); const devant = new Vector3(0, 0, 1).applyQuaternion(os.Head.getWorldQuaternion(new Quaternion()).invert()); // direction du visage
  const mix = new AnimationMixer(glb.scene), actes = {};
  for (const a of glb.animations) { const x = mix.clipAction(a); x.enabled = true; x.setEffectiveWeight(0); x.play(); actes[a.name] = x; }
  actes.Marche.timeScale = 0;
  return {rendu, S, corps, os, devant, ombre, mix, actes, cam: new PerspectiveCamera(18, 1, .1, 30), poids: {}, phase: 0, dpr: Math.min(devicePixelRatio, mobile ? 2 : 1.75), l: 0, h: 0};
}
function taille() {
  const l = scene ? L : bloc?.clientWidth || 1, h = scene ? V : bloc?.clientHeight || 1;
  if (k3d.l === l && k3d.h === h && k3d.fin === k3d.dpr) return; k3d.fin = k3d.dpr;
  k3d.l = l; k3d.h = h; k3d.rendu.setPixelRatio(k3d.dpr); k3d.rendu.setSize(l, h, false);
}
function range(b) { // telephone : la toile se glisse dans le bloc visible, elle defile donc avec la page
  if (b === bloc) return; bloc = b; if (!b) return;
  b.append(toile); if (k3d) { taille(); k3d.arrive = 0; for (const n in k3d.poids) k3d.poids[n] = 0; }
}

/* ce que fait le personnage a l'instant t : ou il est, comment il est tourne, quelles animations */
const E = new Euler(), Q = new Quaternion(), F = new Vector3();
const SUIVEURS = ['Head', 'Neck', 'Spine2', 'LeftEye', 'RightEye'], COU = 62, CADENCE = 2.2, VOLTE = 420; // COU et VOLTE en degres (et degres par seconde), CADENCE en cycles de marche par seconde ; les os qui suivent la souris ; la tete ne tourne jamais de plus de 62 degres par rapport au corps
let suivi = {t: 0, p: 0}, avant = {x: null}, elan = 0, intro = calme ? 1 : 0; // calme : l'option « reduire les animations » coupe la parallaxe, l'entree et les defilements automatiques, pas le personnage
function etatScene() {
  const e = ech(), i = Math.min(cles.length - 1, Math.floor(suivi.t)), u = suivi.t - i, a = place(i, e, u ? 1 : suivi.p), b = u ? place(i + 1, e, 0) : a;
  const r = {poids: {}, ombre: 1}, ajoute = (n, w) => { if (w > 0) r.poids[n] = (r.poids[n] || 0) + w; };
  if (!u) { Object.assign(r, a); r.poids = {...a.poids}; return r; }
  const loin = Math.abs(b.x - a.x) > (petit ? L * .12 : 150 * e.x) || a.nom === 'formation';
  const f = doux(0, 1, u); r.x = mele(a.x, b.x, doux(.12, .9, u)); r.h = a.h * (b.h / a.h) ** f; r.pied = mele(a.pied, b.pied, f); r.ombre = mele(a.ombre, b.ombre, f); r.coupe = mele(a.coupe, b.coupe, f);
  let wa, wb, wm = 0;
  if (loin) { wa = 1 - doux(.05, .32, u); wb = doux(.68, .95, u); wm = Math.max(0, 1 - wa - wb); } else { wa = 1 - doux(.2, .8, u); wb = 1 - wa; }
  const sens = Math.sign(b.x - a.x) * (elan < -.02 ? -1 : 1), marche = wm * doux(.02, .3, Math.abs(elan)); // si le scroll s'arrete en chemin, elle s'arrete aussi
  for (const n in a.poids) ajoute(n, a.poids[n] * wa); for (const n in b.poids) ajoute(n, b.poids[n] * wb);
  ajoute('Marche', marche); ajoute('Attente', wm - marche);
  r.tour = a.tour * wa + b.tour * wb + sens * (marche * 74 + (wm - marche) * 20); r.enMarche = wm;
  return r;
}
function place(i, e, p) {
  if (petit) return placePetit(i, p);
  const c = cles[i], nom = scenes[i].dataset.pose, ppm = c.h * e.h / TAILLE;
  const r = {nom, x: e.o + c.x * e.x, h: c.h * e.h, pied: c.pied * e.y, tour: c.tour, poids: {[c.clip]: 1}, ombre: 1};
  if (c.pied > 900) r.pied = V + (c.pied - 900) * e.h;                       // plans rapproches : cadres depuis le bas de l'ecran
  if (nom === 'expertises' || nom === 'modele' || nom === 'experience' || nom === 'audela') r.pied = c.pied * e.y;
  if (nom === 'chatbot') { r.pied = 545 * e.y + .455 * ppm; r.ombre = 0; }  // assise sur le bord de la carte
  if (nom === 'experience') { const m = doux(.03, .4, Math.abs(elan)); r.poids = {Marche: m, Attente: 1 - m}; r.tour = mele(35, elan < -.02 ? -78 : 78, m); }
  if (nom === 'formation') {                                                   // un pas par diplome
    const hauts = [616, 564, 512], xs = [464, 735, 1150], q = borne((p - .06) / .8) * 2, k = Math.min(1, Math.floor(q)), v = borne(q - k);
    const x = mele(xs[k], xs[k + 1], v), saut = doux(.18, .42, v) * 1; // elle passe la marche au debut du deplacement
    const m = Math.sin(Math.PI * doux(0, 1, v)) ** .6, w = doux(.04, .2, v) * (1 - doux(.34, .5, v)), bouge = m * doux(.02, .3, Math.abs(elan));
    r.x = e.o + x * e.x; r.pied = mele(hauts[k], hauts[k + 1], saut) * e.y;
    r.poids = {Monte: w, Marche: (1 - w) * bouge, Attente: (1 - w) * (1 - bouge)}; r.tour = mele(q > 1.98 ? -12 : 30, elan < -.02 ? -74 : 70, Math.max(w, bouge));
  }
  return r;
}
function anime(dt) {
  const K = k3d; let r;
  if (scene) r = etatScene();
  else {
    if (!bloc) return false;
    const c = POSES[bloc.dataset.pose], [hv, cy] = c.vue, ppm = K.h / hv; K.arrive = Math.min(1, (K.arrive || 0) + dt * 1.6);
    r = {x: K.l / 2, h: ppm * TAILLE, pied: K.h / 2 + cy * ppm, tour: c.tour, poids: {[c.clip]: 1}, ombre: c.clip === 'Songe' ? 0 : 1};
  }
  // arrivee : elle monte de derriere son prenom
  if (scene && suivi.t < .5 && intro < 1) { intro = Math.min(1, intro + dt / 1.7); const k = 1 - (1 - intro) ** 4; r.h *= mele(1.55, 1, k); r.pied += (1 - k) * V * 1.35; }
  // gestes : survol, clic, souris immobile
  const fixe = scene ? suivi.t % 1 === 0 && !/chatbot|experience|formation|audela/.test(scenes[suivi.t].dataset.pose) : !/Songe|Basket|Marche/.test(POSES[bloc.dataset.pose].clip);
  if (geste && (geste.fin < performance.now() || !fixe)) geste = null;
  if (geste) { r.poids = {[geste.clip]: 1}; r.tour = geste.tour; }
  const ppm = r.h / TAILLE;
  // la marche avance de la distance vraiment parcourue : les pieds ne glissent pas
  const vie = false, dx = avant.x === null ? 0 : (r.x - avant.x + (avant.piste ?? 0)) / ppm; avant.x = r.x; avant.piste = 0;
  // au-dela, ce ne sont plus des jambes humaines
  K.phase += Math.min(CADENCE * dt, Math.abs(dx) / (vie ? FOULEE : PAS)); if (scene && vie && suivi.t % 1 === 0 || !scene) K.phase += dt / (vie ? .72 : 1.25);
  let somme = 0; for (const n in K.actes) {
    const cible = r.poids[n] || 0, w = K.poids[n] = vers(K.poids[n] || 0, cible, r.enMarche ? 16 : 7, dt), a = K.actes[n];
    if (w > .002 && !a.actif) { a.actif = true; if (n !== 'Marche') a.time = 0; } else if (w <= .002) a.actif = false;
    a.poids = w > .002 ? w : 0; somme += a.poids; if (n === 'Marche') a.time = (K.phase % 1) * a.getClip().duration;
  }
  // un demi-tour prend le temps d'un vrai demi-tour
  K.tour ??= r.tour; K.tour += borne(vers(K.tour, r.tour, 9, dt) - K.tour, -VOLTE * dt, VOLTE * dt); K.corps.rotation.y = K.tour * Math.PI / 180;
  for (const n in K.actes) K.actes[n].setEffectiveWeight(somme ? K.actes[n].poids / somme : 0); // la somme vaut toujours 1 : jamais de retour vers la pose de base
  for (const n of SUIVEURS) { const o = K.os[n]; if (o?.userData.pose) o.quaternion.copy(o.userData.pose); } // on retire le regard de l'image precedente, sinon il s'accumule
  K.mix.update(dt);
  for (const n of SUIVEURS) { const o = K.os[n]; if (o) (o.userData.pose ??= new Quaternion()).copy(o.quaternion); }
  // regard : la tete, le buste et les yeux suivent la souris
  const tete = r.pied - 1.62 * ppm, actif = souris.la && scene ? 1 : 0;
  const cx = actif * borne((Math.atan2(souris.x - r.x, L * .42) * 57 - K.tour) / 55, -1, 1), cyy = actif * borne((tete - souris.y) / (V * .7), -1, 1), f = r.enMarche ? .35 : r.poids.Songe > .5 ? .12 : r.poids.Ordinateur > .5 || r.poids.Reflexion > .5 ? .45 : 1; // tete posee sur la main ou penchee sur l'ecran : elle bouge a peine
  regard.x = vers(regard.x, cx * f, 6, dt); regard.y = vers(regard.y, cyy * f, 6, dt);
  K.corps.updateMatrixWorld(true); F.copy(K.devant).applyQuaternion(K.os.Head.getWorldQuaternion(Q)); // ou regarde deja sa tete dans l'animation
  const deja = ((Math.atan2(F.x, F.z) * 57.3 - K.tour) % 360 + 540) % 360 - 180, plus = borne(regard.x * 41, Math.min(0, -COU - deja), Math.max(0, COU - deja));
  const rx = plus / 41, ry = regard.y, o = K.os, tourne = (b, x, y) => b && b.quaternion.multiply(Q.setFromEuler(E.set(x, y, 0)));
  tourne(o.Head, -ry * .24, rx * .42); tourne(o.Neck, -ry * .1, rx * .22); tourne(o.Spine2, -ry * .03, rx * .07); tourne(o.LeftEye, -ry * .12, 0); tourne(o.RightEye, -ry * .12, 0);
  // camera : le personnage est rendu de face puis decale sur la page
  const D = 5.2, c = K.cam, axe = 1.15; c.fov = 2 * Math.atan(K.h / ppm / 2 / D) * 180 / Math.PI; c.aspect = K.l / K.h; c.position.set(0, axe, D); c.lookAt(0, axe, 0);
  c.setViewOffset(K.l, K.h, K.l / 2 - r.x, K.h / 2 - (r.pied - axe * ppm), K.l, K.h);
  K.ombre.visible = r.ombre > .05; K.ombre.material.opacity = r.ombre; K.ici = {x: r.x, haut: r.pied - 1.8 * ppm, bas: r.pied, l: .24 * ppm};
  if (!scene) toile.style.opacity = doux(0, .6, K.arrive);
  if (petit) toile.style.setProperty('--coupe', (r.coupe ?? V + 80).toFixed(1) + 'px');
  K.rendu.render(K.S, c); return r;
}

/* ---------- 4. la boucle ---------- */
const piste = $('.piste'), jeu = $('.jeu'), cartes = $$('.expertise'), missions = $$('.mission'), trait = $('.ligne i'), marches = $$('.marche'), liens = $$('.rubriques a');
const iExp = scenes.findIndex(s => s.id === 'experience'), iJeu = scenes.findIndex(s => s.id === 'expertises'), iForm = scenes.findIndex(s => s.id === 'formation');
const rub = {profil: 'profil', expertises: 'expertises', experience: 'experience', projets: 'projets', 'projet-dfr': 'projets', 'projet-sdn': 'projets', 'projet-sante': 'projets', 'projet-kiva': 'projets', 'projet-locapharm': 'projets', 'projet-sites': 'projets', formation: 'formation'};
let dernier = 0, xPiste = 0, lents = 0;
const local = i => suivi.t < i ? 0 : suivi.t > i ? 1 : suivi.p;
function decor(dt, r, c) {
  const e = ech(); if (petit) decorPetit(c, dt); else {
  // experience : la page avance de cote pendant qu'elle marche
  const pe = doux(0, 1, borne((local(iExp) - .12) / .82)) * .35 + borne((local(iExp) - .12) / .82) * .65, x = -(2540 - 400 * (7 - missions.length)) * e.x * pe;
  if (Math.abs(x - xPiste) > .01) { avant.piste = xPiste - x; xPiste = x; piste.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; }
  const pieds = e.o + 740 * e.x - x; trait.style.transform = `scaleX(${pieds / ((3840 - 400 * (7 - missions.length)) * e.x)})`;
  let on = 0; missions.forEach((m, i) => { const passe = pieds > e.o + (930 + 400 * i) * e.x - 60 * e.x; m.classList.toggle('passe', passe); if (passe) on = i; });
  missions.forEach((m, i) => m.firstElementChild.classList.toggle('active', i === on));
  // savoir-faire : une carte active par cran
  const n = Math.min(cartes.length - 1, Math.floor(borne((local(iJeu) - .02) / .93) * cartes.length)); cartes.forEach((c, i) => c.classList.toggle('active', i === n));
  // formation : un diplome par marche
  const pf = local(iForm); marches.forEach((m, i) => m.classList.toggle('active2', pf > [-1, .3, .66][i] && suivi.t > iForm - .4));
  }
  // le prenom et la lumiere
  const t = suivi.t, vis = mele(petit && !haut ? .3 : .95, .13, doux(.1, .75, t)); mot.style.opacity = vis; mot.style.transform = `translate3d(${(-souris.nx * 8).toFixed(1)}px,${(-souris.ny * 10).toFixed(1)}px,0)`;
  if (r) halo.style.transform = `translate3d(${r.x.toFixed(0)}px,${Math.min(petit ? V * (haut ? .36 : .6) : 620 * e.y, r.pied - r.h * .55).toFixed(0)}px,0)`;
}
souris.nx = souris.ny = 0;
function boucle(ms) {
  requestAnimationFrame(boucle); if (document.hidden) { dernier = ms; return; }
  const brut = (ms - dernier) / 1000, dt = Math.min(.05, brut || .016); dernier = ms;
  if (scene) {
    const c = position(scrollY), but = c.t + c.p * .0, avantT = suivi.t + suivi.p;
    // suivi amorti : elle rattrape le scroll avec un peu d'inertie
    const g = v => v.t + v.p, U = 1; // t et p ne bougent jamais ensemble : on amortit la somme « deroulee »
    const cible = c.t % 1 === 0 ? 2 * c.t + c.p * U : 2 * Math.floor(c.t) + 1 + (c.t % 1); let s = suivi.s ?? cible;
    s = Math.abs(cible - s) > 3.2 ? cible - Math.sign(cible - s) * 1.2 : vers(s, cible, 7, dt); if (Math.abs(cible - s) < .0006) s = cible;
    elan = vers(elan, (s - (suivi.s ?? s)) / dt * (Math.floor(s / 2) === iExp && s % 2 < 1 ? 4 : 2), 9, dt); suivi.s = s;
    const i = Math.min(cles.length - 1, Math.floor(s / 2)), reste = s - 2 * i; suivi.t = reste <= 1 ? i : i + reste - 1; suivi.p = Math.min(1, reste);
    cadres.forEach((e, j) => { const q = c.t - j, o = q >= 1 || q <= -1 ? 0 : q > 0 ? 1 - doux(.12, .5, q) : doux(-.8, -.3, q); if (e.o !== o) { e.o = o; e.style.opacity = o; e.style.visibility = o ? '' : 'hidden'; } });
    courante = Math.min(cles.length - 1, Math.round(c.t));
    scenes.forEach((e, j) => { if (!e.classList.contains('vu') && !racine.classList.contains('charge') && (c.t >= j - .42 && c.t < j + 1)) { e.classList.add('vu'); $$('[data-n]', e).forEach(compte); } });
    souris.nx = vers(souris.nx, souris.la && !calme ? souris.x / L * 2 - 1 : 0, 5, dt); souris.ny = vers(souris.ny, souris.la && !calme ? souris.y / V * 2 - 1 : 0, 5, dt);
    racine.style.setProperty('--px', souris.nx.toFixed(3)); racine.style.setProperty('--py', souris.ny.toFixed(3));
  } else {
    const m = scrollY + V * .5; courante = Math.max(0, scenes.filter(e => e.offsetTop <= m).length - 1);
    if (k3d) { let best = null, vu = 0; for (const b of blocs) { const q = b.getBoundingClientRect(), v = Math.min(V, q.bottom) - Math.max(0, q.top); if (v > vu + (b === bloc ? -80 : 0)) { vu = v; best = b; } } if (best) range(best); if (vu <= 0) { majNav(); return; } }
  }
  majNav(); films();
  const r = k3d && !racine.classList.contains('attend') ? anime(dt) : null; if (scene) decor(dt, r, position(scrollY));
  if (k3d && r && ms > 6000) { // machine lente : on baisse la finesse plutot que la fluidite
    lents = brut > .045 && brut < .5 ? lents + 1 : Math.max(0, lents - .5); if (lents > 40 && k3d.dpr > .8) { lents = 0; k3d.dpr = Math.max(.8, k3d.dpr * .75); if (k3d.dpr < 1) k3d.rendu.shadowMap.autoUpdate = false; taille(); k3d.rendu.render(k3d.S, k3d.cam); } // changer la taille efface la toile : on redessine aussitot
  }
}
// extraits video : charges et lus seulement quand leur scene est a l'ecran
const videos = $$('.film').map(v => ({v, i: scenes.findIndex(s => s.contains(v))}));
// images d'attente : chargees une section a l'avance, pas toutes a l'ouverture
function films() { for (const o of videos) { if (o.v.dataset.poster && Math.abs((scene ? suivi.t : courante) - o.i) < 1.6) { o.v.poster = o.v.dataset.poster; delete o.v.dataset.poster; } const ici = scene ? Math.abs(suivi.t - o.i) < .5 : o.i === courante; if (ici === o.on) continue; o.on = ici; if (calme) continue; if (ici) { if (!o.v.src) o.v.src = o.v.dataset.src; o.v.play().catch(() => {}); } else o.v.pause(); } }
const blocs = $$('.slot'), cadres = $$('.cadre');
let rubrique; function majNav() { const n = rub[scenes[courante].id]; if (n !== rubrique) { rubrique = n; liens.forEach(a => a.hash === '#' + n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); } }

/* ---------- 5. souris et gestes ---------- */
let repos; const fait = (clip, ms, tour) => { geste = {clip, tour, fin: performance.now() + ms}; };
const montrer = () => (k3d?.ici?.x ?? L) > (scene ? L : bloc?.clientWidth || 0) * .55 ? fait('Pointe', 1800, -14) : fait('Presente', 1800, 8);
const immobile = () => { clearTimeout(repos); repos = setTimeout(() => { if (scene && souris.la && !geste) fait('Montre', 4100, k3d?.tour || 0); immobile(); }, 8000); };
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; souris.x = e.clientX; souris.y = e.clientY; souris.la = true; immobile(); const i = k3d?.ici; document.body.classList.toggle('sur-elle', !!(scene && i && !e.target.closest('a,button') && Math.abs(e.clientX - i.x) < i.l && e.clientY > i.haut && e.clientY < i.bas)); }, {passive: true});
// au doigt : son regard suit le toucher, puis revient
let leve; for (const t of ['touchstart', 'touchmove']) addEventListener(t, e => { const d = e.touches[0]; souris.x = d.clientX; souris.y = d.clientY; souris.la = true; clearTimeout(leve); }, {passive: true});
for (const t of ['touchend', 'touchcancel']) addEventListener(t, () => { clearTimeout(leve); leve = setTimeout(() => { souris.la = false; }, 1400); }, {passive: true});
racine.addEventListener('pointerleave', () => { souris.la = false; });
document.addEventListener('pointerover', e => { const c = e.target.closest?.('[data-geste]'); if (c && scene && (courante || c.dataset.geste === 'salue')) { c.dataset.geste === 'salue' ? fait('Salut', 3500, 0) : montrer(); } });
document.addEventListener('click', e => { const i = k3d?.ici; if (scene ? document.body.classList.contains('sur-elle') || (petit && i && !e.target.closest('a,button') && Math.abs(e.clientX - i.x) < i.l && e.clientY > i.haut && e.clientY < Math.min(i.bas, haut ? G.z : V)) : e.target.closest('.slot')) courante ? montrer() : fait('Salut', 3500, 0); });

/* ---------- 6. liens internes : on arrive au bon moment de chaque scene ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const i = scenes.findIndex(s => '#' + s.id === a.hash); if (i < 0) return;
  e.preventDefault(); const y = scene ? reperes[i].debut + (reperes[i].fin - reperes[i].debut) * (i ? .12 : 0) : scenes[i].offsetTop - 60;
  scrollTo({top: Math.max(0, y), behavior: calme || (scene && Math.abs(y - scrollY) > V * (petit ? 3 : 5)) ? 'instant' : 'smooth'}); history.replaceState(null, '', a.hash); scenes[i].tabIndex = -1; scenes[i].focus({preventScroll: true});
});

/* ---------- 7. demarrage ---------- */
const pct = $('.pct'), barre = $('.chargement u'); let av = 0, pret = false;
const jauge = setInterval(() => { av = pret ? Math.min(100, av + 9) : av + (92 - av) * .06; pct.innerHTML = Math.round(av) + '&nbsp;%'; barre.style.transform = `scaleX(${av / 100})`; if (av >= 100) { clearInterval(jauge); racine.classList.remove('patiente'); ouvre(); } }, 30);
// reseau lent : au bout de 5 secondes la page s'ouvre, le personnage arrive des qu'il est telecharge
setTimeout(() => { if (!pret) { racine.classList.add('patiente'); ouvre(); } }, 5000);
function ouvre() { if (!racine.classList.contains('charge')) return; racine.classList.remove('charge'); if (location.hash) { const s = $(CSS.escape ? '#' + CSS.escape(location.hash.slice(1)) : location.hash); s && scrollTo({top: reperes[scenes.indexOf(s)]?.debut ?? 0, behavior: 'instant'}); } }
mesure(); requestAnimationFrame(boucle);
/* CV : lien de telechargement normal ; dans l'apercu Claude, qui bloque ces liens, on passe par sa fonction d'enregistrement */
if (window.claude && claude.use) claude.use('downloads').then(async d => {
  if (!d) return; const liens = $$('a[download]'); if (!liens.length) return;
  const cv = await fetch(liens[0].href).then(r => { if (!r.ok) throw 0; return r.blob(); });
  liens.forEach(a => a.addEventListener('click', e => { e.preventDefault(); d.save({filename: a.getAttribute('href').split('/').pop(), data: cv}).catch(() => {}); }));
}).catch(() => {});
new ResizeObserver(mesure).observe(document.body); addEventListener('resize', mesure); document.fonts?.ready.then(mesure);
cree().then(k => { k3d = k; mesure(); if (location.search === '?mesure') window.__m = {k, anime, suivi, souris, reperes: () => reperes, elan: v => { elan = v; }, place: (t, p) => { suivi.t = t; suivi.p = p; }}; if (!scene) range(blocs[0]); }).catch(e => { console.warn('Personnage 3D indisponible', e); k3d = false; reperes = []; mesure(); const b = blocs[0]; b.hidden = false; b.innerHTML = '<img src="assets/personnage.webp" alt="" style="position:absolute;left:50%;top:14px;height:386px;transform:translateX(-50%)">'; toile.remove(); }).finally(() => { pret = true; });
