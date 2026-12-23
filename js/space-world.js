/* ============================================================
   space-world.js — "מסע החלל": ההמשך של האי הכיתתי
   ------------------------------------------------------------
   window.Space = { open, close, ready(k), launched(k), renderHome(k) }

   נתונים (נשמרים בכיתה, באותו save/ענן של האתר):
     klass.space = { v:1, base, t, seen, items:[{id,p,s,c,t}] }
       base = סך הנקודות של הכיתה ברגע ההמראה · s = מספר המקום על הכוכב · c = המחיר ששולם

   כסף: אותה קופה של האי. קנייה מעבירה מ-island.coins ל-island.spent, ולכן
   הסכום coins+spent לא משתנה לעולם — הוא קובע אילו איים פתוחים (syncIslandRegions).
   ============================================================ */
(function () {
'use strict';
var SC = window.SpaceContent, FX = window.SpaceFX;
if (typeof THREE === 'undefined' || !SC || !FX) { console.error('[Space] חסר THREE או space-content.js'); return; }

var PL = SC.PLANETS, R = 5, SLOTS = 16, DIST = 25, PITCH = .3, BIG = 1.25;
var calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
var fmt = function (n) { return Math.round(n).toLocaleString('he-IL'); };
var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
function $(r) { return S.root.querySelector('[data-r="' + r + '"]'); }

/* ---------- נתונים ---------- */
function klass() { return window.AK && AK.getActiveClass ? AK.getActiveClass() : null; }
function teacher() { return !!(window.AK && AK.isTeacher); }
function total(k) { return (k.island.coins || 0) + (k.island.spent || 0); }
function ready(k) {
  if (!k || !k.island) return false;
  if (k.space) return true;
  var defs = window.Island && Island.regions ? Island.regions() : [];
  return defs.length > 0 && defs.every(function (d) { return (k.island.regions || []).indexOf(d.id) >= 0; });
}
function launched(k) { return !!(k && k.space); }
function items(k) { if (!k.space) return []; if (!Array.isArray(k.space.items)) k.space.items = []; return k.space.items; }
function progress(k) { return k.space ? Math.max(0, total(k) - (k.space.base || 0)) : 0; }
function isOpen(k, i) { return !!k.space && progress(k) >= PL[i].need; }
function openCount(k) { var n = 0; PL.forEach(function (p, i) { if (isOpen(k, i)) n++; }); return n; }
function kinds(k, i) { var o = {}; onPlanet(k, PL[i].id).forEach(function (x) { o[x.id] = 1; }); return Object.keys(o).length; }
function price(it, k) { return window.AK && AK.price ? AK.price(it.cost, k) : it.cost; }
function onPlanet(k, id) { return items(k).filter(function (x) { return x.p === id; }); }
function log(k, txt) { k.island.history = k.island.history || []; k.island.history.unshift({ t: Date.now(), txt: txt }); k.island.history.length = Math.min(50, k.island.history.length); }

/* ---------- רעש וקרקע ---------- */
function hash(x, y, z) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
var TB = new Float32Array(512), PM = new Uint8Array(512); for (var ti = 0; ti < 512; ti++) { TB[ti] = hash(ti & 255, 5, 9); PM[ti] = Math.floor(hash(ti & 255, 2, 7) * 256); }
function lat(x, y, z) { return TB[PM[PM[x & 255] + (y & 255)] + (z & 255)]; }
function noise(x, y, z) {
  var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = x - X, g = y - Y, h = z - Z;
  f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h);
  function L(a, b, t) { return a + (b - a) * t; }
  return L(L(L(lat(X, Y, Z), lat(X + 1, Y, Z), f), L(lat(X, Y + 1, Z), lat(X + 1, Y + 1, Z), f), g),
    L(L(lat(X, Y, Z + 1), lat(X + 1, Y, Z + 1), f), L(lat(X, Y + 1, Z + 1), lat(X + 1, Y + 1, Z + 1), f), g), h);
}
function ground(i, d) { /* 0..1 */
  var o = i * 17.3 + 5; return noise(d.x * 2.1 + o, d.y * 2.1 + o, d.z * 2.1) * .7 + noise(d.x * 5 + o, d.y * 5, d.z * 5 + o) * .3;
}
var CRATERS = []; for (var ci = 0; ci < 11; ci++) { var cy = hash(ci, 3, 1) * 1.7 - .85, ca = ci * 2.4, cr = Math.sqrt(1 - cy * cy); CRATERS.push({ d: new THREE.Vector3(Math.cos(ca) * cr, cy, Math.sin(ca) * cr), r: .16 + hash(ci, 9, 2) * .14 }); }
function step(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
function surf(i, d) { /* מישורים מדורגים עם מצוק קטן ביניהם */
  var p = PL[i], n = ground(i, d);
  if (p.sea) return R + (n < p.sea ? 0 : .05 * step(p.sea, p.sea + .015, n) + .2 * step(p.sea + .035, p.sea + .06, n) + (n - p.sea) * .5);
  var h = -.12 + .17 * step(.422, .446, n) + .2 * step(.582, .606, n) + (n - .5) * p.amp;
  if (p.craters) CRATERS.forEach(function (c) { var a = d.angleTo(c.d) / c.r; if (a < 1.3) h += a < 1 ? -.2 * (1 - a * a) + .07 * a * a : .07 * step(1.3, 1, a); });
  return R + h;
}
/* 16 מקומות בנייה, כולם בצד שפונה לכיתה: רואים את כל מה שנבנה במבט אחד, בלי לסובב */
var DIRS = []; for (var si = 0; si < SLOTS; si++) { var sz = 1 - (1 - Math.cos(1.13)) * (si + .5) / SLOTS, sr = Math.sqrt(1 - sz * sz), sa = si * 2.399963 + .4; DIRS.push(new THREE.Vector3(Math.cos(sa) * sr, Math.sin(sa) * sr, sz).applyAxisAngle(new THREE.Vector3(1, 0, 0), -.52)); }
DIRS.sort(function (a, b) { return b.y - a.y; });
function standOn(o, i, d, lift) { /* עומד על הכוכב, הפנים אל הצופה */
  var up = d, z = new THREE.Vector3(0, -1, 0).addScaledVector(d, d.y);
  if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize();
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, z), up, z));
  o.position.copy(d).multiplyScalar(surf(i, d) - .05 + (lift || 0));
}

function planetMesh(i, detail) {
  FX.init(); var m = new THREE.Mesh(FX.landGeo(i, detail, surf, ground), FX.landMat(PL[i])); m.receiveShadow = true; return m;
}
function planetExtras(i) {
  var p = PL[i], g = new THREE.Group(), n, m, k;
  for (n = 0; n < (p.clouds || 0) * 2; n++) {
    m = new SC.Model(); for (k = 0; k < 6; k++) m.s(.36 - Math.abs(k - 2.3) * .06, '#ffffff', k * .27 - .68, hash(n, k, 1) * .13, (hash(n, k, 5) - .5) * .3, [1.15, .8, 1]);
    var c = m.build(1), a = n * 2.4 + i, y = -.6 + n * .15, r = Math.sqrt(1 - y * y) * (R + 2.4); c.position.set(Math.cos(a) * r, y * (R + 2.4), Math.sin(a) * r); c.lookAt(0, c.position.y, 0); c.scale.setScalar(.7 + hash(n, 2, 2) * .7); g.add(c);
  }
  return g;
}
function planetRing(i) { var r = FX.ring(R, PL[i].ring, i); r.rotation.set(Math.PI / 2 - .3, .25, 0); return r; }

/* ---------- מצב ---------- */
var S = {
  root: null, ren: null, scene: null, cam: null, raf: 0, last: 0, t: 0, planets: [], cur: 0, map: false, sel: null, move: null, tip: null,
  look: new THREE.Vector3(), eye: new THREE.Vector3(0, 0, 60), yaw: 0, yawT: 0, pitch: PITCH, pitchT: PITCH, fx: [], sig: '', fly: null, busy: false
};
/* הכוכבים מסודרים כנחש בשתי שורות, מימין לשמאל */
function pos(i) { var c = i < 4 ? i : 7 - i; return new THREE.Vector3((1.5 - c) * 17, i < 4 ? -8.5 : 9.5, [0, -3, 1, -2, -3, 1, -3, 0][i]); }

var BUTTONS = '<button class="sp-round" data-a="prev" aria-label="הכוכב הקודם">›</button><button class="sp-round" data-a="next" aria-label="הכוכב הבא">‹</button>';
function dom() {
  var r = document.createElement('div'); r.id = 'spaceRoot'; r.dir = 'rtl'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-label', 'מסע החלל של הכיתה');
  r.innerHTML =
    '<canvas data-r="cv" aria-label="כוכב לכת בתלת־ממד. גוררים כדי לסובב"></canvas>' +
    '<div class="sp-labels" data-r="labels"></div>' +
    '<div class="sp-top"><div class="sp-title"><b data-r="name"></b><span data-r="sub"></span></div>' +
    '<div class="sp-purse"><b data-r="purse"></b><span>נקודות לבנייה</span></div>' +
    '<nav class="sp-nav"><button data-a="map" data-r="mapbtn">מפת הכוכבים</button><button data-a="island">לאי שלנו</button><button data-a="close">חזרה לכיתה</button></nav></div>' +
    '<div class="sp-arrows" data-r="arrows">' + BUTTONS + '</div>' +
    '<div class="sp-goal" data-r="goal"><div class="sp-goaltxt" data-r="goaltxt"></div><div class="sp-track"><i data-r="fill"></i></div></div>' +
    '<div class="sp-hint" data-r="hint" role="status"></div><div class="sp-tip" data-r="tip"></div>' +
    '<div class="sp-shelf" data-r="shelf"></div><div class="sp-stage" data-r="stage"></div>';
  document.body.appendChild(r); S.root = r;
  r.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a, b.dataset.v); });
  document.addEventListener('keydown', function (e) {
    if (!S.raf) return;
    if (e.key === 'Escape') { if (S.sel || S.move || S.tip) cancel(); else close(); }
    else if (S.busy || $('stage').innerHTML) return;
    else if (e.key === 'ArrowLeft') go(S.cur + 1); else if (e.key === 'ArrowRight') go(S.cur - 1);
  });
}
function act(a, v) {
  if (a === 'close') return close();
  if (a === 'island') { close(); if (window.openClassIsland) openClassIsland(); return; }
  if (S.busy) return;
  if (a === 'map') { cancel(); S.map = !S.map; ui(); }
  else if (a === 'prev') go(S.cur - 1); else if (a === 'next') go(S.cur + 1);
  else if (a === 'goto') { S.map = false; go(+v, true); }
  else if (a === 'pick') { S.tip = null; S.move = null; S.sel = S.sel === v ? null : v; if (S.sel) face(); ui(); }
  else if (a === 'auto') { var f = freeSlots(); if (f.length) { var s = bestSlot(f); put(s); } }
  else if (a === 'cancel') cancel();
  else if (a === 'move') { S.move = S.tip; S.tip = null; S.sel = null; face(); ui(); }
  else if (a === 'back') giveBack();
  else if (a === 'launch') launch();
  else if (a.slice(0, 2) === 'tm') timerAct(a, v);
  else if (a === 'okstage') { $('stage').innerHTML = ''; }
}
function cancel() { S.sel = S.move = S.tip = null; ui(); }

/* ---------- סצנה ---------- */
function scene() {
  FX.init(); var i, cv = FX.canvas; cv.setAttribute('aria-label', 'כוכב לכת בתלת־ממד. גוררים כדי לסובב'); $('cv').replaceWith(cv);
  S.ren = FX.ren;
  S.scene = new THREE.Scene(); S.cam = new THREE.PerspectiveCamera(40, 1, .5, 400);
  FX.sky(S.scene); FX.trail(S.scene); S.scene.add(new THREE.HemisphereLight(0xfff4e2, 0x6a5aa8, .1)); S.back = new THREE.DirectionalLight(0xffffff, .7); S.scene.add(S.back, S.back.target);
  S.sun = new THREE.DirectionalLight(0xffecd0, .92); S.sun.castShadow = true; S.sun.shadow.mapSize.set(2048, 2048); S.sun.shadow.bias = -.0006; S.sun.shadow.normalBias = .035; S.sun.shadow.radius = 3;
  var sc = S.sun.shadow.camera; sc.left = sc.bottom = -8.5; sc.right = sc.top = 8.5; sc.near = 1; sc.far = 60; S.scene.add(S.sun, S.sun.target);
  /* שביל בין הכוכבים */
  var curve = new THREE.CatmullRomCurve3(PL.map(function (p, i) { return pos(i); })), dots = curve.getSpacedPoints(120);
  S.path = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots), new THREE.PointsMaterial({ color: 0xffe3a3, size: .55, transparent: true, opacity: .9 })); S.scene.add(S.path);
  PL.forEach(function (p, i) {
    var g = new THREE.Group(), ball = planetMesh(i, 38), it = new THREE.Group(), ex = planetExtras(i); g.position.copy(pos(i)); var lf = FX.life(i, p, surf, ground, DIRS, SC); g.add(ball, ex, it, lf); var fixed = new THREE.Group(); fixed.position.copy(pos(i)); fixed.add(FX.atmo(R, p.air)); if (p.ring) fixed.add(planetRing(i)); S.scene.add(fixed); S.scene.add(g); var hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), transparent: true, depthWrite: false, opacity: .5 })); hl.scale.setScalar(R * 3.9); hl.position.copy(pos(i)).z -= R; hl.visible = false; S.scene.add(hl); S.planets.push({ life: lf, fixed: fixed, halo: hl, g: g, ball: ball, items: it, ex: ex, sig: '' });
  });
  S.rocket = SC.rocket(); S.rocket.scale.setScalar(.9); S.scene.add(S.rocket);
  /* אי ההמראה — מזכיר את האי שממנו באים */
  var im = new SC.Model(), pad = pos(0); im.c(4.2, 3.4, .7, '#74bd62', 0, -1.6, 0, null, 11).c(4.6, 3.9, .5, '#f0dca4', 0, -2, 0, null, 11).k(3.9, 3.6, '#a5693c', 0, -5.6, 0, [Math.PI, 0, 0], 9).c(1.1, 1.2, .2, '#aab4c4', 0, -.95, 0, null, 20);
  [[-2.6, .6], [2.7, -1], [-1.6, -2.2], [1.8, 1.9]].forEach(function (q, j) { var h = 1.3 + j % 2 * .5; im.c(.1, .16, h, '#a5693c', q[0], -.95, q[1]); for (var l = 0; l < 6; l++) { var w = l / 6 * Math.PI * 2; im.s(.42, j % 2 ? '#4fb06a' : '#2f7d52', q[0] + Math.cos(w) * .42, -.95 + h, q[1] + Math.sin(w) * .42, [1.2, .35, 1.2]); } });
  im.b(.9, .6, .8, '#f3e8cd', -2.4, -.9, -.9).k(.8, .6, '#f2543d', -2.4, -.3, -.9, [0, Math.PI / 4, 0], 4);
  for (var gx = 0; gx < 70; gx++) { var ga = gx * 2.4, gr = 1.5 + 2.3 * Math.sqrt(hash(gx, 3, 3)); if (gx % 3) im.k(.05, .28, gx % 2 ? '#4a9f4c' : '#8fd070', Math.cos(ga) * gr, -.92, Math.sin(ga) * gr); else { im.c(.015, .015, .2, '#3c8f4d', Math.cos(ga) * gr, -.92, Math.sin(ga) * gr, null, 6).s(.08, ['#ff6f91', '#ffd34d', '#ffffff'][gx % 9 / 3], Math.cos(ga) * gr, -.68, Math.sin(ga) * gr, [1, .6, 1]); } }
  S.pad = im.build(1); S.pad.position.set(pad.x, pad.y - 46, pad.z + 5); S.scene.add(S.pad);
  S.puffs = new THREE.Group(); for (var pf = 0; pf < 22; pf++) { var cm = new SC.Model(); for (var pk = 0; pk < 7; pk++) cm.s(.95 - Math.abs(pk - 2.8) * .15, '#ffffff', pk * .62 - 1.8, hash(pf, pk, 1) * .4, (hash(pf, pk, 6) - .5) * .8, [1.15, .8, 1]); var pc = cm.build(1); pc.position.set(pad.x + (pf % 2 ? 1 : -1) * (3 + hash(pf, 1, 1) * 5), pad.y - 44 + pf * 1.9, pad.z + 4 - hash(pf, 2, 1) * 7); S.puffs.add(pc); } S.scene.add(S.puffs);
  S.rings = new THREE.Group(); var geo = new THREE.TorusGeometry(.8, .09, 6, 28); geo.rotateX(Math.PI / 2); S.ringMat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true }); S.nums = new THREE.Group();
  for (i = 0; i < SLOTS; i++) { var m = new THREE.Mesh(geo, S.ringMat); S.rings.add(m); var nc = document.createElement('canvas'); nc.width = nc.height = 96; var nx = nc.getContext('2d'); nx.fillStyle = '#26304d'; nx.beginPath(); nx.arc(48, 48, 44, 0, 7); nx.fill(); nx.fillStyle = '#ffc83d'; nx.font = '700 56px Fredoka,Heebo,sans-serif'; nx.textAlign = 'center'; nx.textBaseline = 'middle'; nx.fillText(i + 1, 48, 52); var ntx = new THREE.CanvasTexture(nc); ntx.encoding = THREE.sRGBEncoding; var ns = new THREE.Sprite(new THREE.SpriteMaterial({ map: ntx, depthWrite: false })); ns.scale.setScalar(.95); ns.position.copy(DIRS[i]).multiplyScalar(R + .75); S.nums.add(ns); }
  input(cv); window.addEventListener('resize', size);
}
function halo() { if (S.ht) return S.ht; var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 62, 128, 128, 128); g.addColorStop(0, 'rgba(255,200,90,.6)'); g.addColorStop(.3, 'rgba(255,190,80,.2)'); g.addColorStop(1, 'rgba(255,205,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return S.ht = new THREE.CanvasTexture(c); }
function size() { if (!S.ren || !S.raf) return; var w = innerWidth, h = innerHeight; FX.size(w, h); S.cam.aspect = w / h; S.cam.updateProjectionMatrix(); }

var UPY = new THREE.Vector3(0, 1, 0);
/* דמויות נשענות קצת אחורה, כדי שהכיתה תראה פנים ולא ראש מלמעלה */
function lean(o, i, slot, id) {
  standOn(o, i, DIRS[slot]); if (SC.TOYS.indexOf(id) < 0) return; var d = DIRS[slot], ax = new THREE.Vector3().crossVectors(d, UPY); if (ax.lengthSq() < 1e-4) return;
  o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(ax.normalize(), Math.min(.95, d.angleTo(UPY) * .62))); o.position.addScaledVector(d, .1);
}
function trash(o) { o.traverse(function (q) { if (q.geometry && !q.geometry.userData.shared) q.geometry.dispose(); }); }
/* טוענים את הדמויות של הכוכב שנמצאים בו ואת מה שכבר נבנה; כשדמות מגיעה היא מחליפה את הדגם הפשוט */
function loadToys() {
  var k = klass(); if (!k) return Promise.resolve(); var here = PL[S.cur].items.map(function (x) { return x.id; });
  var first = Promise.all(here.map(want1)); first.then(function () { items(k).forEach(function (x) { want1(x.id); }); }); return first;
}
function want1(id) {
  if (SC.loaded(id)) return Promise.resolve(); return SC.load(id).then(function (ok) {
    if (ok) S.planets.forEach(function (P) { P.items.children.forEach(function (o) { var u = o.userData, b; if (u.key.split('|')[1] !== id || u.body.userData.toy) return; b = SC.build(id); b.position.copy(u.body.position); b.rotation.copy(u.body.rotation); o.remove(u.body); trash(u.body); o.add(b); u.body = b; }); });
  });
}
function syncItems(i, k, dropNew) {
  var P = S.planets[i], list = onPlanet(k, PL[i].id), sig = k.id + list.map(function (x) { return x.id + x.s; }).join();
  P.halo.visible = kinds(k, i) === 8;
  if (P.sig === sig) return;
  var want = {}; list.forEach(function (x) { want[k.id + '|' + x.id + '|' + x.s] = x; });
  P.items.children.slice().forEach(function (o) { if (!want[o.userData.key]) { P.items.remove(o); trash(o); } else delete want[o.userData.key]; });
  Object.keys(want).forEach(function (key) {
    var x = want[key], o = new THREE.Group(), body = SC.build(x.id); if (!DIRS[x.s]) return;
    o.add(body); o.userData = { key: key, slot: x.s, body: body, seed: hash(x.s, i, 4) * 6 }; lean(o, i, x.s, x.id); o.scale.setScalar(BIG); P.items.add(o);
    if (dropNew) drop(o);
  });
  P.sig = sig;
}
function parachute() {
  var m = new SC.Model(), c = ['#f2543d', '#fff8ec']; for (var i = 0; i < 10; i++) m._add(new THREE.SphereGeometry(1, 2, 5, i / 10 * Math.PI * 2, Math.PI / 5, 0, Math.PI / 2), c[i % 2], 0, 2.5, 0, null, [1, .75, 1]);
  for (i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2; m.c(.012, .012, 1.75, '#fff8ec', Math.cos(a) * .5, 1.65 - .875 + .05, Math.sin(a) * .5, [Math.sin(a) * .58, 0, -Math.cos(a) * .58], 4); }
  return m.build();
}
function drop(o) {
  if (calm) return; var ch = parachute(); o.add(ch); o.userData.body.position.y = 7; ch.position.y = 7; S.busy = true;
  S.fx.push({ t: 0, d: 1.7, f: function (p) {
    var y = 7 * Math.pow(1 - p, 1.5), w = Math.sin(p * 9) * .16 * (1 - p); o.userData.body.position.y = ch.position.y = y; o.userData.body.rotation.z = ch.rotation.z = w;
  }, end: function () { o.remove(ch); o.userData.body.position.y = 0; o.userData.body.rotation.z = 0; S.busy = false; puff(o); squash(o); var it = SC.item(o.userData.key.split('|')[1]); if (it && it.say && S.raf && !S.sel && !$('stage').innerHTML) hint('<b>' + it.n + ':</b> ' + it.say); } });
}
function squash(o) { S.fx.push({ t: 0, d: .5, f: function (p) { var s = Math.sin(p * Math.PI * 3) * .16 * (1 - p); o.scale.set(BIG * (1 + s), BIG * (1 - s), BIG * (1 + s)); }, end: function () { o.scale.setScalar(BIG); } }); }
function jump(o) { if (calm) return; var b = o.userData.body; S.fx.push({ t: 0, d: .75, f: function (p) { b.position.y = Math.sin(p * Math.PI) * 1.1; b.rotation.y = p * Math.PI * 2; }, end: function () { b.position.y = 0; b.rotation.y = 0; squash(o); } }); }
function puff(o) {
  var g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true }), geo = new THREE.IcosahedronGeometry(.16, 1); for (var i = 0; i < 10; i++) g.add(new THREE.Mesh(geo, mat)); o.add(g);
  S.fx.push({ t: 0, d: .7, f: function (p) { mat.opacity = 1 - p; g.children.forEach(function (m, i) { var a = i / 10 * Math.PI * 2, r = .5 + p * 1.1; m.position.set(Math.cos(a) * r, .15 + p * .4, Math.sin(a) * r); m.scale.setScalar(1 - p * .5); }); }, end: function () { o.remove(g); geo.dispose(); mat.dispose(); } });
}

/* ---------- קלט ---------- */
var ray = new THREE.Raycaster();
function input(cv) {
  var d = null;
  cv.addEventListener('pointerdown', function (e) { S.touch = performance.now(); d = { x: e.clientX, y: e.clientY, yaw: S.yawT, p: S.pitchT, m: 0 }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) { if (!d || S.map) return; S.touch = performance.now(); var dx = e.clientX - d.x, dy = e.clientY - d.y; d.m = Math.max(d.m, Math.hypot(dx, dy)); if (d.m > 6) { S.yawT = d.yaw + dx * .007; S.pitchT = clamp(d.p + dy * .005, -.35, 1.25); } });
  cv.addEventListener('pointerup', function (e) { var c = d && d.m <= 6; d = null; if (c && !S.busy) tap(e); });
  cv.addEventListener('pointercancel', function () { d = null; });
}
function hitPlanet(e, i) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), S.cam);
  return ray.intersectObject(S.planets[i].ball)[0];
}
function tap(e) {
  if ($('stage').innerHTML) return;
  if (S.map) { for (var i = 0; i < PL.length; i++) if (hitPlanet(e, i)) { S.map = false; go(i, true); return; } return; }
  var P = S.planets[S.cur], h = hitPlanet(e, S.cur);
  if (S.sel || S.move) {
    if (!h) return; var l = P.g.worldToLocal(h.point.clone()).normalize(), best = -1, b = .32;
    freeSlots().forEach(function (s) { var a = l.angleTo(DIRS[s]); if (a < b) { b = a; best = s; } });
    if (best < 0) return hint('בחרו אחד מהמספרים'); return put(best);
  }
  var hits = ray.intersectObjects(P.items.children, true), o = hits[0] && (!h || hits[0].distance < h.distance + .3) ? hits[0].object : null;
  while (o && !(o.userData && o.userData.key)) o = o.parent;
  if (!o) { S.tip = null; ui(); return; }
  var again = S.tip === o.userData.slot; S.tip = o.userData.slot; AK.playSound('coin'); if (!S.fx.length) jump(o); if (!again) ui();
}
function freeSlots() { var k = klass(), used = {}; onPlanet(k, PL[S.cur].id).forEach(function (x) { used[x.s] = 1; }); return DIRS.map(function (d, i) { return i; }).filter(function (i) { return !used[i]; }); }
function bestSlot(f) { /* הפנוי הקרוב ביותר למרכז המבט */
  var v = new THREE.Vector3(Math.sin(-S.yaw) * .75, .75, Math.cos(S.yaw) * .75).normalize(); return f.slice().sort(function (a, b) { return DIRS[a].angleTo(v) - DIRS[b].angleTo(v); })[0];
}
function face() { S.touch = performance.now(); S.yawT = 0; S.pitchT = PITCH; }

/* ---------- קנייה, הזזה, החזרה ---------- */
function put(slot) {
  var k = klass(); if (!teacher() || !k || !k.space || !isOpen(k, S.cur)) return;
  if (freeSlots().indexOf(slot) < 0) return;
  if (S.move !== null) {
    var m = onPlanet(k, PL[S.cur].id).filter(function (x) { return x.s === S.move; })[0]; S.move = null;
    if (m) { m.s = slot; AK.save(); } refresh(false); return;
  }
  var it = SC.item(S.sel); if (!it || it.p !== PL[S.cur].id) return;
  var c = price(it, k); if (k.island.coins < c) { AK.playSound('error'); return hint('חסרות עוד ' + fmt(c - k.island.coins) + ' נקודות'); }
  k.island.coins -= c; k.island.spent = (k.island.spent || 0) + c;
  var before = kinds(k, S.cur), here = S.cur, kid = k.id;
  items(k).push({ id: it.id, p: it.p, s: slot, c: c, t: Date.now() }); log(k, '🚀 נוסף ' + it.n + ' ל' + PL[S.cur].name);
  S.sel = null; AK.playSound('buy'); AK.save(); refresh(true);
  if (before === 7 && kinds(k, S.cur) === 8) setTimeout(function () { if (!S.raf || S.cur !== here || klass().id !== kid) return; cancel(); AK.playSound('rankup'); AK.burstConfetti(innerWidth / 2, innerHeight / 3, 90); S.planets[here].items.children.forEach(function (o, n) { setTimeout(function () { jump(o); }, n * 130); }); stage('<div class="sp-card"><h2>האוסף מלא!</h2><p>אספתם את כל 8 הדברים של ' + PL[here].name + '. מעכשיו הוא זוהר במפה.</p><button class="sp-go" data-a="okstage">יש!</button></div>'); }, calm ? 200 : 3200);
}
function giveBack() {
  var k = klass(); if (!teacher() || !k || S.tip === null) return;
  var x = onPlanet(k, PL[S.cur].id).filter(function (q) { return q.s === S.tip; })[0]; S.tip = null; if (!x) return ui();
  k.space.items.splice(k.space.items.indexOf(x), 1); var c = Math.min(x.c || 0, k.island.spent || 0); k.island.coins += c; k.island.spent -= c;
  log(k, '↩️ הוחזר ' + ((SC.item(x.id) || {}).n || '')); AK.playSound('coin'); AK.save(); refresh(false); hint('חזרו לקופה ' + fmt(c) + ' נקודות');
}
function refresh(dropNew) { var k = klass(); if (!k) return; loadToys(); PL.forEach(function (p, i) { syncItems(i, k, dropNew && i === S.cur); }); S.sig = signature(k); ui(); }
function signature(k) { return k.id + k.island.coins + '/' + k.island.spent + JSON.stringify(k.space || 0); }

/* ---------- ניווט ---------- */
function go(i, force) {
  i = clamp(i, 0, PL.length - 1); if (i === S.cur && !force) return;
  if (i !== S.cur && !calm) { var a = S.rocket.position.clone(), b = pos(i); S.fly = { t: 0, a: a, b: b, c: a.clone().add(b).multiplyScalar(.5).add(new THREE.Vector3(0, 7, 9)) }; }
  S.map = false; S.cur = i; S.sel = S.move = S.tip = null; S.yaw = S.yawT = 0; S.pitchT = PITCH; ui(); loadToys();
}
var skyId = '';
function sky(p, map) { var id = map ? 'map' : p.id; if (skyId === id) return; var first = !skyId; skyId = id; if (map) FX.skyTo('#0b0d2a', '#3c2f7a', '#5a86ff', first); else FX.skyTo(p.sky[0], p.sky[1], p.air, first); S.root.style.setProperty('--air', p.air); }

/* ---------- תמונות אמיתיות של הדגמים לכרטיסים ---------- */
/* התמונות מוכנות מראש ב-img/space. דגם חדש בלי תמונה? Space.shot('i<id>') מצלם אותו */
var THUMB = {};
function shot(key, make, dist, high) {
  if (THUMB[key]) return THUMB[key];
  try {
    var o = make(), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), rad = dist || Math.max(z.x * 1.05, z.y, z.z) * 2.35;
    if (dist) c.set(0, 0, 0); THUMB[key] = FX.shot(o, new THREE.Vector3(c.x + rad * .32, c.y + rad * (high || .3), c.z + rad * .92), c); trash(o);
  } catch (e) { console.warn('[Space] thumb', e); return ''; }
  return THUMB[key];
}
function thumb(key) { return 'img/space/' + key + '.webp?v=2'; }
function itemShot(id) { return shot('i' + id, function () { return SC.build(id); }); }
function planetShot(i) { return shot('p' + i, function () { var g = new THREE.Group(); g.add(planetMesh(i, 26), planetExtras(i), FX.life(i, PL[i], surf, ground, [], SC, .7)); if (PL[i].ring) g.add(planetRing(i)); return g; }, PL[i].ring ? 42 : 28, .3); }

/* ---------- ממשק ---------- */
var hintT = 0;
function hint(t, keep) { var h = $('hint'); h.innerHTML = t; h.classList.toggle('on', !!t); clearTimeout(hintT); if (t && !keep) hintT = setTimeout(ui, 2600); }
function ui() {
  var k = klass(); if (!S.root || !k) return; var p = PL[S.cur], open = isOpen(k, S.cur), pr = progress(k), go_ = launched(k), T = teacher();
  sky(p, S.map); S.root.classList.toggle('map', S.map); S.root.classList.toggle('prelaunch', !go_);
  $('name').textContent = S.map ? 'מפת הכוכבים' : p.name;
  $('sub').textContent = S.map ? openCount(k) + ' מתוך ' + PL.length + ' כוכבים פתוחים' : 'כוכב ' + (S.cur + 1) + ' מתוך ' + PL.length + ' · ' + (kinds(k, S.cur) === 8 ? 'האוסף מלא!' : 'אספתם ' + kinds(k, S.cur) + ' מתוך 8');
  $('purse').textContent = fmt(k.island.coins); $('mapbtn').textContent = S.map ? 'חזרה לכוכב' : 'מפת הכוכבים';
  var ar = $('arrows').children; ar[0].disabled = S.cur === 0; ar[1].disabled = S.cur === PL.length - 1;
  /* יעד: הכוכב הבא שעוד לא נפתח */
  var nx = -1; PL.forEach(function (q, i) { if (nx < 0 && !isOpen(k, i)) nx = i; });
  if (nx > 0) { var lo = PL[nx - 1].need, hi = PL[nx].need; $('goaltxt').innerHTML = 'עוד <b>' + fmt(hi - pr) + '</b> נקודות חדשות עד ' + PL[nx].name + '<small>קנייה לא מורידה מהפס</small>'; $('fill').style.width = clamp((pr - lo) / (hi - lo) * 100, 2, 100) + '%'; }
  else { $('goaltxt').textContent = 'כל הכוכבים פתוחים!'; $('fill').style.width = '100%'; }
  /* מדף */
  var sh = $('shelf'), html = '';
  if (go_ && !S.map) {
    html = p.items.map(function (it) {
      var c = price(it, k), miss = c - k.island.coins, has = onPlanet(k, p.id).filter(function (x) { return x.id === it.id; }).length;
      return '<button class="sp-item' + (S.sel === it.id ? ' sel' : '') + (miss > 0 ? ' poor' : '') + '" data-a="pick" data-v="' + it.id + '"' + (!open || !T || miss > 0 ? ' disabled' : '') + ' aria-pressed="' + (S.sel === it.id) + '"><img alt="" src="' + thumb('i' + it.id) + '"><b>' + it.n + '</b><span>' + fmt(c) + '</span>' + (has ? '<em>' + has + '</em>' : '') + '</button>';
    }).join('');
  }
  if (sh._h !== html) { var x = sh.scrollLeft; sh.innerHTML = sh._h = html; sh.scrollLeft = x; } sh.classList.toggle('locked', !open);
  /* הנחיה */
  var it = S.sel && SC.item(S.sel), msg = '';
  if (go_ && !S.map) {
    if (it && !freeSlots().length) msg = 'הכוכב הזה מלא! אפשר לבנות בכוכב אחר, או ללחוץ על מבנה ולהחזיר אותו <button data-a="cancel">הבנתי</button>';
    else if (it) msg = 'איפה לשים: <b>' + it.n + '</b>? בחרו מספר <button data-a="auto">בחרו בשבילנו</button><button data-a="cancel">ביטול</button>';
    else if (S.move !== null) msg = 'לאן להזיז? בחרו מספר <button data-a="cancel">ביטול</button>';
    else if (!open) msg = p.name + ' ייפתח כשתרוויחו עוד <b>' + fmt(p.need - pr) + '</b> נקודות. בינתיים מותר להציץ!';
  }
  hint(msg, true);
  var tip = $('tip'), tx = S.tip !== null && onPlanet(k, p.id).filter(function (q) { return q.s === S.tip; })[0];
  tip.innerHTML = tx ? '<b>' + SC.item(tx.id).n + '</b><q>' + SC.item(tx.id).say + '</q>' + (T ? '<button data-a="move">הזזה</button><button data-a="back">להחזיר ולקבל ' + fmt(tx.c || 0) + '</button>' : '') : ''; tip.classList.toggle('on', !!tx);
  /* טבעות */
  S.rings.children.concat(S.nums.children).forEach(function (m) { m.visible = false; });
  if (S.rings.parent) S.rings.parent.remove(S.rings, S.nums);
  if (it || S.move !== null) { S.planets[S.cur].g.add(S.rings, S.nums); freeSlots().forEach(function (s) { var m = S.rings.children[s]; m.visible = S.nums.children[s].visible = true; standOn(m, S.cur, DIRS[s], .14); }); }
  /* תוויות המפה */
  $('labels').innerHTML = S.map ? PL.map(function (q, i) { var o = isOpen(k, i); return '<button class="sp-label' + (o ? '' : ' lock') + (i === S.cur ? ' cur' : '') + '" data-a="goto" data-v="' + i + '"><b>' + q.name + '</b><span>' + (o ? (kinds(k, i) === 8 ? 'האוסף מלא!' : 'אספתם ' + kinds(k, i) + ' מתוך 8') : 'עוד ' + fmt(q.need - pr)) + '</span></button>'; }).join('') : '';
}

/* ---------- המראה וחגיגות ---------- */
function stage(html) { $('stage').innerHTML = html; }
function preLaunch(k) {
  var n = (k.island.items || []).length;
  if (waiting(k)) return stage('<div class="sp-card side"><h2>החללית מתדלקת.<br>ממריאים בעוד</h2><div class="sp-clock" dir="ltr">' + clock(k) + '</div>' +
    (teacher() ? '<div class="sp-timer"><button data-a="tmadd" data-v="-5">5 דקות פחות</button><button data-a="tmadd" data-v="5">עוד 5 דקות</button><button data-a="tmstop">ביטול הטיימר</button></div>' : '<p>ההמראה תהיה בכיתה, ביחד עם המורה.</p>') + '</div>');
  stage('<div class="sp-card side"><h2>סיימתם את האיים.<br>עכשיו ממריאים לחלל!</h2><p>פתחתם את כל 8 האיים ובניתם ' + fmt(n) + ' מבנים. האי נשאר שלכם, ואפשר לחזור אליו תמיד.</p>' +
    '<p class="sp-carry"><b>' + fmt(k.island.coins) + '</b> נקודות עולות איתכם לחללית</p>' +
    (teacher() ? '<button class="sp-go" data-a="launch">ממריאים!</button><div class="sp-timer"><button data-a="tmset" data-v="-5" aria-label="פחות 5 דקות">−</button><button class="main" data-a="tmstart">להפעיל טיימר של <b>' + S.mins + '</b> דקות</button><button data-a="tmset" data-v="5" aria-label="עוד 5 דקות">+</button></div>' : '<p>ההמראה תהיה בכיתה, ביחד עם המורה.</p>') + '</div>');
}

/* ---------- טיימר להמראה: עד שהוא נגמר אי אפשר להמריא. שעת הסיום נשמרת בכיתה, אז רענון לא מאפס אותו ---------- */
S.mins = 60;
function waiting(k) { return !!(k && !k.space && k.spaceAt > Date.now()); }
function clock(k) { var s = Math.max(0, Math.ceil((k.spaceAt - Date.now()) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, z = function (n) { return (n < 10 ? '0' : '') + n; }; return (h ? h + ':' : '') + z(m) + ':' + z(s % 60); }
function timerAct(a, v) {
  var k = klass(); if (!teacher() || !k || k.space) return;
  if (a === 'tmset') { S.mins = clamp(S.mins + +v, 5, 180); return preLaunch(k); }
  if (a === 'tmstart') k.spaceAt = Date.now() + S.mins * 60000;
  if (a === 'tmadd') { if (!waiting(k)) return; k.spaceAt = Math.max(Date.now() + 1000, k.spaceAt + v * 60000); }
  if (a === 'tmstop') { /* לחיצה כפולה, שלא יתבטל בטעות באמצע השיעור */
    if (Date.now() - (S.sure || 0) > 4000) { S.sure = Date.now(); var b = S.root.querySelector('[data-a=tmstop]'); if (b) b.textContent = 'בטוח? ללחוץ שוב'; setTimeout(function () { if (b) b.textContent = 'ביטול הטיימר'; }, 4000); return; }
    S.sure = 0; delete k.spaceAt;
  }
  AK.playSound('coin'); AK.save(); pulse();
}
function pulse() {
  var k = klass(); if (!k) return;
  var w = waiting(k), key = k.id + '|' + (k.spaceAt || 0) + '|' + w, inside = S.raf && S.root.classList.contains('prelaunch') && !S.busy && !S.lift;
  if (key !== S.tkey) {
    var done = S.tkey === k.id + '|' + k.spaceAt + '|true' && !w && !k.space; S.tkey = key;
    if (ready(k) && !k.space) { if (typeof renderIslandMap === 'function') renderIslandMap(); if (inside) preLaunch(k); }
    if (done) { AK.playSound('rankup'); AK.burstConfetti(innerWidth / 2, innerHeight / 3, 70); }
  }
  if (!w) return;
  var c = clock(k), left = Math.ceil((k.spaceAt - Date.now()) / 1000), all = document.querySelectorAll('.sp-clock');
  for (var i = 0; i < all.length; i++) if (all[i].textContent !== c) { all[i].textContent = c; all[i].classList.toggle('last', left <= 10); if (!i && left <= 10) AK.playSound('coin'); }
}
setInterval(pulse, 250);
function launch() {
  var k = klass(); if (!teacher() || !k || k.space || S.busy || waiting(k)) return; S.busy = true;
  var n = 3; (function tick() { if (!S.raf) return void (S.busy = false); if (n) { stage('<div class="sp-count">' + n + '</div>'); AK.playSound('coin'); n--; return setTimeout(tick, 850); } fire(); })();
  function fire() {
    stage('');
    k = klass(); /* הענן אולי החליף את האובייקט בזמן הספירה */
    if (k && !k.space) { k.space = { v: 1, base: total(k), t: Date.now(), seen: 1, items: [] }; delete k.spaceAt; log(k, '🚀 הכיתה המריאה לחלל!'); AK.save(); }
    AK.playSound('rankup'); S.lift = { t: 0 };
  }
}
function celebrate(k) {
  var n = openCount(k); if (!k.space || n <= (k.space.seen || 1)) return;
  if (teacher()) { k.space.seen = n; AK.save(); }
  go(n - 1, true); AK.playSound('rankup'); AK.burstConfetti(innerWidth / 2, innerHeight / 3, 70);
  stage('<div class="sp-card"><h2>הגעתם ל' + PL[n - 1].name + '!</h2><p>8 דברים חדשים מחכים לכם במדף.</p><button class="sp-go" data-a="okstage">יוצאים לחקור</button></div>');
}

/* ---------- לולאה ---------- */
function anim(o, t) {
  o.traverse(function (c) {
    var a = c.userData.anim; if (!a) return;
    if (a.spin) c.rotation[a.spin] = t * a.v; else if (a.rock) c.rotation[a.axis] = Math.sin(t * a.v) * a.rock;
    else if (a.bob) c.position.y = c.userData.y0 + Math.sin(t * a.v) * a.bob; else if (a.slide) c.position.x = Math.sin(t * a.v) * a.slide;
    else if (a.flame) c.scale.y = .8 + Math.sin(t * 40) * .2;
  });
}
var V = new THREE.Vector3(), E = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
var lastNow = 0;
function frame(now) {
  if (!S.raf) return; S.raf = requestAnimationFrame(frame);
  var dt = clamp((now - S.last) / 1000 || .016, 0, .05); S.last = now; S.t += dt; var t = calm ? 0 : S.t, k = klass(); if (!k) return;
  if (now - (S.chk || 0) > 1000) { S.chk = now; if (!S.busy && !S.lift && signature(k) !== S.sig) { var was = S.sig.indexOf(k.id) === 0; if (!was) S.sel = S.move = S.tip = null; refresh(false); if (launched(k)) { if ($('stage').querySelector('.sp-carry')) stage(''); celebrate(k); } } }
  /* מצלמה */
  var P = pos(S.cur), wide = S.cam.aspect, e = 1 - Math.exp(-dt * 3.6);
  if (S.map) { V.set(0, 1.2, 0); E.set(0, 1.2, Math.max(innerHeight < 680 ? 62 : 56, 100 / wide)); }
  else if (!launched(k)) { var side = wide > 1.2 ? 4.2 : 0; V.copy(S.pad.position).add(E.set(side, .2, 0)); E.set(side * .6, 3, 15).add(S.pad.position); }
  else { var d = DIST * Math.max(1, 1.25 / wide) * (innerHeight < 680 ? 1.12 : 1); V.copy(P).y -= innerHeight < 680 ? 1.5 : .35; E.set(0, Math.sin(S.pitch) * d, Math.cos(S.pitch) * d).add(P); }
  if (S.lift) {
    S.lift.t += dt; var q = Math.min(1, S.lift.t / (calm ? .1 : 4.6)), r = S.rocket.position; r.set(P.x + 7.5 * Math.pow(q, 3), P.y - 46 * (1 - q * q) + 4 * q * q, P.z + 5); S.rocket.rotation.set(0, S.t, 0);
    if (q < .72) { V.copy(r); E.copy(r).add(new THREE.Vector3(Math.sin(S.t * 60) * .07, 1.2, 15)); e = 1 - Math.exp(-dt * 9); }
    if (q >= 1) { S.lift = null; S.busy = false; AK.burstConfetti(innerWidth / 2, innerHeight / 3, 80); S.fly = { t: .999, a: r.clone(), b: r.clone(), c: r.clone() }; refresh(false); hint('הגעתם לירח! מה קונים ראשון?'); }
  } else if (S.fly) {
    S.fly.t = Math.min(1, S.fly.t + dt / 1.5); q = S.fly.t; q = q * q * (3 - 2 * q); var f = S.fly, o = S.rocket.position.clone(), tgt = orbit(t);
    S.rocket.position.copy(f.a).multiplyScalar((1 - q) * (1 - q)).addScaledVector(f.c, 2 * q * (1 - q)).addScaledVector(tgt, q * q);
    o.sub(S.rocket.position).negate(); if (o.lengthSq() > 1e-6) S.rocket.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(UP, o.normalize()), .3); if (S.fly.t >= 1) S.fly = null;
  } else { var a = orbit(t); S.rocket.position.lerp(a, .2); var dir = orbit(t + .05).sub(orbit(t - .05)); if (dir.lengthSq() < 1e-8) dir.copy(UP); S.rocket.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), .15); }
  if (!launched(k) && !S.lift) { S.rocket.position.copy(S.pad.position); S.rocket.quaternion.identity(); } S.pad.visible = S.puffs.visible = !launched(k) || !!S.lift; S.rocket.children[S.rocket.children.length - 1].visible = launched(k) || !!S.lift; S.path.visible = S.map;
  S.look.lerp(V, e); S.eye.lerp(E, e); S.cam.position.copy(S.eye); S.cam.lookAt(S.look);
  /* כשלא נוגעים: נדנוד עדין, וחזרה לצד שבו בונים */
  if (!calm && !S.sel && S.move === null && S.tip === null && !S.map && !S.busy && now - (S.touch || 0) > 5000) { S.yawT += (Math.sin(t * .4) * .16 - S.yawT) * Math.min(1, dt * .9); S.pitchT += (PITCH - S.pitchT) * Math.min(1, dt * .9); }
  S.yaw += (S.yawT - S.yaw) * (1 - Math.exp(-dt * 9)); S.pitch += (S.pitchT - S.pitch) * (1 - Math.exp(-dt * 6));
  S.planets.forEach(function (p, i) { var c = i === S.cur && !S.map; p.g.rotation.y = c ? S.yaw : t * .06 + i; p.g.visible = S.map || !!S.fly || Math.abs(pos(i).x - S.look.x) < 24; p.fixed.visible = p.g.visible; if (p.sh !== c) { p.sh = c; p.life.children.forEach(function (m) { m.castShadow = c && m.userData.sh; }); p.ex.traverse(function (m) { if (m.isMesh) m.castShadow = c; }); p.items.visible = true; } p.ex.rotation.y = PL[i].clouds ? t * .035 : 0; if (c || S.map) p.items.children.forEach(function (o) { anim(o.userData.body, t + o.userData.seed); }); });
  anim(S.rocket, S.t); S.ringMat.opacity = calm ? 1 : .85 + Math.sin(S.t * 5) * .15;
  S.sun.target.position.copy(S.map ? S.look : !launched(k) ? S.pad.position : P); S.sun.position.copy(S.sun.target.position).add(E.set(-9, 15, 15)); S.sun.castShadow = !S.map;
  for (var i = S.fx.length - 1; i >= 0; i--) { var x = S.fx[i]; x.t += dt; if (x.t >= x.d) { S.fx.splice(i, 1); x.end(); } else x.f(x.t / x.d); }
  var dayT = S.lift ? clamp(1 - S.lift.t / 2.6, 0, 1) : launched(k) ? 0 : 1; FX.tick(dt, t, S.cam, dayT); FX.trailTick(dt, S.rocket, launched(k) || !!S.lift);
  S.back.position.copy(S.sun.target.position).add(E.set(12, 7, -14)); S.back.target.position.copy(S.sun.target.position); S.back.color.set(PL[S.cur].air).convertSRGBToLinear();
  FX.frame(S.scene, S.cam); if (FX.watch(now - lastNow)) size(); lastNow = now;
  if (S.map) { var L = $('labels').children; for (i = 0; i < L.length; i++) { V.copy(pos(i)); V.y -= R + 1.1; V.project(S.cam); L[i].style.transform = 'translate(-50%,0) translate(' + ((V.x + 1) / 2 * innerWidth).toFixed(1) + 'px,' + ((1 - V.y) / 2 * innerHeight).toFixed(1) + 'px)'; } }
}
function orbit(t) { var a = S.sel || S.move !== null ? 3.5 : t * .4 + 2.4, r = R + 3.4; return pos(S.cur).add(new THREE.Vector3(Math.cos(a) * r, 1.8 + Math.sin(a) * 1.6, Math.sin(a) * r)); }

/* ---------- כניסה ויציאה ---------- */
function open() {
  var k = klass(); if (!ready(k)) { if (window.AK) AK.toast('קודם פותחים את כל 8 האיים, ואז ממריאים!'); return; }
  try { if (window.Island && Island.close) Island.close(); } catch (e) {}
  var ir = document.getElementById('ak-island-root'); if (ir) ir.style.display = 'none';
  if (!S.root) { /* פעם ראשונה: בניית העולם לוקחת כמה שניות, אז קודם מציגים שמשהו קורה */
    dom(); S.root.classList.add('prelaunch'); stage('<div class="sp-warm">מחממים מנועים...</div>');
    setTimeout(function () { scene(); if (S.root.style.display !== 'none') enter(); }, 80); return;
  }
  if (S.scene) { S.root.style.display = 'block'; enter(); }
}
function enter() {
  var k = klass(); if (!ready(k)) return close();
  /* מבנה שיושב על מקום שלא קיים עובר למקום פנוי באותו כוכב */
  var its = (k.space && k.space.items) || [];
  its.forEach(function (x) { if (x.s < SLOTS) return; for (var n = 0; n < SLOTS; n++) if (!its.some(function (y) { return y.p === x.p && y.s === n; })) { x.s = n; return; } });
  S.root.style.display = 'block'; document.body.style.overflow = 'hidden'; S.sel = S.move = S.tip = null; S.map = false; S.busy = false; stage('');
  S.cur = launched(k) ? openCount(k) - 1 : 0; S.yaw = S.yawT = 0; S.pitch = S.pitchT = PITCH; S.eye.copy(pos(S.cur)).add(new THREE.Vector3(0, 12, 48)); S.look.copy(pos(S.cur)); if (!launched(k)) { S.eye.copy(S.pad.position).add(new THREE.Vector3(4, 6, 24)); S.look.copy(S.pad.position); } S.rocket.position.copy(orbit(0));
  S.last = performance.now(); if (!S.raf) S.raf = requestAnimationFrame(frame); size(); refresh(false);
  if (!launched(k)) preLaunch(k); else celebrate(k);
}
function close() {
  if (!S.root) return; cancelAnimationFrame(S.raf); S.raf = 0; S.lift = S.fly = null; S.busy = false;
  S.fx.splice(0).forEach(function (x) { x.end(); }); S.busy = false; S.root.style.display = 'none'; document.body.style.overflow = '';
  if (typeof renderAll === 'function') renderAll();
}

/* ---------- השער במסך הכיתה ---------- */
function renderHome(k) {
  var el = document.getElementById('spaceHome'); if (!el) return false;
  var fb = document.getElementById('spaceFooterBtn'); if (fb) fb.style.display = ready(k) ? '' : 'none';
  if (!ready(k)) { el.style.display = 'none'; return false; }
  var go_ = launched(k), pr = progress(k), nx = -1; PL.forEach(function (q, i) { if (nx < 0 && !isOpen(k, i)) nx = i; });
  var html = '<div class="sh-txt"><h2>' + (go_ ? 'מסע החלל' : waiting(k) ? 'ממריאים לחלל בעוד' : k.spaceAt ? 'הגיע הזמן להמריא!' : 'האיים הושלמו. מוכנים להמריא?') + '</h2>' + (waiting(k) ? '<div class="sp-clock" dir="ltr"></div>' : '') + '<p><b>' + fmt(k.island.coins) + '</b> נקודות לבנייה' + (go_ ? ' · ' + items(k).length + ' מבנים בחלל' : ' עולות איתכם לחלל') + '</p>' +
    '<button onclick="Space.open()">' + (go_ ? 'לחללית' : waiting(k) ? 'לראות את החללית' : 'להמראה') + '</button></div><ol class="sh-row">' +
    PL.map(function (p, i) { var o = go_ && isOpen(k, i); return '<li class="' + (o ? 'open' : i === nx ? 'next' : 'lock') + '"><img alt="" src="' + thumb('p' + i) + '"><b>' + p.name + '</b><span>' + (o ? 'פתוח' : go_ ? 'עוד ' + fmt(p.need - pr) : i ? fmt(p.need) + ' נק׳' : 'התחנה הראשונה') + '</span></li>'; }).join('') + '</ol>';
  if (el._h !== html) { el.innerHTML = el._h = html; var ck = el.querySelector('.sp-clock'); if (ck) ck.textContent = clock(k); } el.style.display = ''; return true;
}

/* שער גם מתוך האי: מי שסיים את כל האיים רואה שם כפתור המראה */
if (window.Island && Island.open) {
  var islandOpen = Island.open;
  Island.open = function () {
    var out = islandOpen.apply(this, arguments), root = document.getElementById('ak-island-root'), k = klass(); if (!root) return out;
    var b = document.getElementById('spaceFromIsland');
    if (!b) { b = document.createElement('button'); b.id = 'spaceFromIsland'; b.onclick = open; root.appendChild(b); }
    b.textContent = launched(k) ? '🚀 לחללית' : '🚀 ממריאים לחלל!'; b.style.display = ready(k) && (teacher() || launched(k)) ? '' : 'none'; return out;
  };
}

window.Space = { open: open, close: close, ready: ready, launched: launched, renderHome: renderHome, shot: function (key) { return key[0] === 'p' ? planetShot(+key.slice(1)) : itemShot(key.slice(1)); }, _S: S };
/* המסך הראשי כבר צויר לפני שהקובץ הזה נטען */
try { if (typeof renderIslandMap === 'function' && document.getElementById('loadingScreen').style.display === 'none') renderIslandMap(); } catch (e) {}
})();
/* קישור ישיר לחלל: אותה כתובת עם #space בסוף */
if (location.hash === '#space' && window.Space) (function wait(n) {
  var l = document.getElementById('loadingScreen');
  if (l && l.style.display === 'none') return Space.open();
  if (n) setTimeout(function () { wait(n - 1); }, 300);
})(60);
