/* ============================================================
   space-content.js — קטלוג "מסע החלל": 8 כוכבי לכת, 8 מבנים בכל אחד
   ------------------------------------------------------------
   כל מבנה נבנה מצורות פשוטות ונאפה למודל אחד (קל למחשב של הכיתה).
   y בקופסה/גליל/חרוט = תחתית הצורה. צבע שמסתיים ב-* זוהר.
   להוסיף מבנה: שורה ב-items + פונקציה ב-BUILD עם אותו id.
   ============================================================ */
(function () {
'use strict';
var FX = window.SpaceFX;
if (typeof THREE === 'undefined' || !FX) return;

function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }

function fl(g, n) { if (n && n < 8) g.userData.flat = 1; return g; } /* מעט צלעות = פאות חדות */
/* ---------- בונה מודלים ---------- */
function Model() { this.parts = []; this.subs = []; }
Model.prototype._add = function (geo, c, x, y, z, r, s) {
  var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0));
  var sc = s ? new THREE.Vector3(s[0], s[1], s[2]) : new THREE.Vector3(1, 1, 1);
  var fl = geo.userData.flat; if (geo.index) geo = geo.toNonIndexed();
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, sc));
  var glow = c.charAt(c.length - 1) === '*';
  this.parts.push({ g: fl ? (geo.computeVertexNormals(), geo) : geo, c: lin(glow ? c.slice(0, -1) : c), glow: glow });
  return this;
};
Model.prototype.b = function (w, h, d, c, x, y, z, r) { return this._add(FX.box(w, h, d), c, x, (y || 0) + h / 2, z, r); };
Model.prototype.c = function (rt, rb, h, c, x, y, z, r, n) { return this._add(fl(new THREE.CylinderGeometry(rt, rb, h, n || 28), n), c, x, (y || 0) + h / 2, z, r); };
Model.prototype.k = function (rad, h, c, x, y, z, r, n) { return this._add(fl(new THREE.ConeGeometry(rad, h, n || 28), n), c, x, (y || 0) + h / 2, z, r); };
Model.prototype.s = function (rad, c, x, y, z, s) { return this._add(new THREE.SphereGeometry(rad, this.lite ? (rad > .15 ? 14 : 7) : rad > .3 ? 30 : rad > .12 ? 20 : 12, this.lite ? (rad > .15 ? 9 : 5) : rad > .3 ? 20 : rad > .12 ? 14 : 8), c, x, y, z, null, s); };
Model.prototype.t = function (rad, tube, c, x, y, z, r, arc) { return this._add(new THREE.TorusGeometry(rad, tube, this.lite ? 5 : 10, this.lite ? 14 : 36, arc || Math.PI * 2), c, x, y, z, r); };
Model.prototype.o = function (rad, c, x, y, z, s, r) { return this._add(fl(new THREE.OctahedronGeometry(rad, 0), 4), c, x, y, z, r, s); };
Model.prototype.h = function (rad, c, x, y, z, s) { return this._add(new THREE.SphereGeometry(rad, this.lite ? 14 : 32, this.lite ? 6 : 14, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, null, s); };
/* חלק נע: anim = {spin:'y',v:1} | {bob:0.1,v:2} | {rock:0.2,v:1,axis:'z'} */
Model.prototype.sub = function (x, y, z, anim) { var m = new Model(); this.subs.push({ m: m, p: [x, y, z], a: anim }); return m; };

var MAT = null, GLOW = null;
function mats() {
  if (!MAT) {
    FX.init();
    MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: 0, envMap: FX.env, envMapIntensity: .42, side: THREE.DoubleSide });
    GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.9, 1.9, 1.9), side: THREE.DoubleSide });
  }
}
function bake(parts, mat, ao) {
  var n = 0; parts.forEach(function (p) { n += p.g.attributes.position.count; });
  var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), o = 0;
  parts.forEach(function (p) {
    var a = p.g.attributes.position.array; pos.set(a, o); nor.set(p.g.attributes.normal.array, o);
    /* הצללה עדינה ליד הקרקע, שהדגם ישב ולא ירחף */
    for (var i = 0; i < a.length; i += 3) { var k = ao ? .6 + .4 * Math.min(1, Math.max(0, a[i + 1]) / .4) : 1; col[o + i] = p.c.r * k; col[o + i + 1] = p.c.g * k; col[o + i + 2] = p.c.b * k; }
    o += a.length; p.g.dispose();
  });
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  var m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = mat === MAT;
  return m;
}
Model.prototype.build = function (part) {
  mats();
  var g = new THREE.Group();
  var a = this.parts.filter(function (p) { return !p.glow; }), b = this.parts.filter(function (p) { return p.glow; });
  if (a.length) g.add(bake(a, MAT, !part));
  if (b.length) g.add(bake(b, GLOW));
  this.subs.forEach(function (s) {
    var c = s.m.build(1); c.position.set(s.p[0], s.p[1], s.p[2]);
    c.userData.anim = s.a; c.userData.y0 = s.p[1]; g.add(c);
  });
  return g;
};

var W = '#fff8ec', INK = '#26304d', GREY = '#aab4c4', RED = '#f2543d', YEL = '#ffc83d', BLU = '#3b8fe8',
    GRN = '#4fb06a', DGR = '#2f7d52', WOOD = '#a5693c', PNK = '#ff8fb0', STONE = '#ecd9ae', STONE2 = '#d3b982';
var PI = Math.PI;
function ring(n, f) { for (var i = 0; i < n; i++) { var a = i / n * PI * 2; f(Math.cos(a), Math.sin(a), i, a); } }
function eyes(m, x, y, z, r) { m.s(r, INK, -x, y, z); m.s(r, INK, x, y, z); }

/* ---------- 64 מבנים ---------- */
var BUILD = {
  /* ירח הבסיס */
  rover: function (m) {
    m.b(1.1, .22, .7, W, 0, .32, 0).b(.45, .3, .5, BLU, -.2, .54, 0).b(.3, .1, .5, YEL, .36, .54, 0);
    [-.42, 0, .42].forEach(function (x) { [-.4, .4].forEach(function (z) { m.c(.2, .2, .14, INK, x, .13, z, [PI / 2, 0, 0]); m.c(.09, .09, .16, GREY, x, .12, z, [PI / 2, 0, 0]); }); });
    m.c(.02, .02, .6, GREY, .42, .6, -.2); m.sub(.42, 1.25, -.2, { spin: 'y', v: 1.2 }).b(.3, .18, .1, INK, 0, -.05, 0).b(.2, .1, .02, '#8fe3ff*', 0, -.01, .06);
  },
  flag: function (m) {
    m.c(.35, .42, .12, GREY, 0, 0, 0).c(.035, .035, 1.9, W, 0, .1, 0).s(.07, YEL, 0, 2.02, 0);
    var f = m.sub(.03, 1.45, 0, { rock: .12, v: 2, axis: 'y' });
    f.b(1.15, .74, .03, '#ffffff', .58, -.25, 0).b(1.15, .1, .045, '#1f5fd0', .58, .32, 0).b(1.15, .1, .045, '#1f5fd0', .58, -.18, 0);
    f._add(new THREE.TorusGeometry(.17, .02, 4, 3), '#1f5fd0', .58, .12, 0, [0, 0, PI / 2], [1, 1, 1.6]);
    f._add(new THREE.TorusGeometry(.17, .02, 4, 3), '#1f5fd0', .58, .12, 0, [0, 0, -PI / 2], [1, 1, 1.6]);
  },
  spacedog: function (m) {
    var c = '#e9a45b'; m.s(.36, W, 0, .5, -.1, [.95, .95, 1.35]).b(.4, .3, .22, RED, 0, .55, -.5); [[-.2, .2], [.2, .2], [-.2, -.38], [.2, -.38]].forEach(function (p) { m.c(.09, .11, .32, W, p[0], 0, p[1]).c(.115, .115, .07, BLU, p[0], .06, p[1]); }); var h = m.sub(0, 1, .38, { rock: .16, v: 2.2, axis: 'z' }); h.s(.3, c, 0, 0, 0).s(.15, W, 0, -.09, .25, [1.1, .8, 1]).s(.06, INK, 0, -.03, .39).s(.12, '#8a5530', -.29, 0, 0, [.6, 1.7, .9]).s(.12, '#8a5530', .29, 0, 0, [.6, 1.7, .9]); eyes(h, .12, .08, .25, .045); h.t(.36, .045, '#bfefff', 0, .02, 0, [0, 0, 0]).t(.36, .045, '#bfefff', 0, -.22, 0, [PI / 2, 0, 0]); m.sub(0, .62, -.62, { rock: .6, v: 9, axis: 'z' }).c(.05, .07, .42, c, 0, 0, -.08, [-.5, 0, 0]);
  },
  astronaut: function (m) {
    [-.15, .15].forEach(function (x) { m.c(.12, .13, .4, W, x, .06, 0).b(.24, .13, .36, BLU, x, 0, .05); }); m.c(.31, .28, .55, W, 0, .42, 0).b(.5, .55, .2, GREY, 0, .45, -.32).b(.3, .18, .05, BLU, 0, .62, .29).s(.05, RED + '*', -.07, .71, .32).s(.05, YEL + '*', .07, .71, .32); m.s(.36, W, 0, 1.24, 0).s(.3, '#24406e', 0, 1.23, .12, [1, .85, .95]).s(.07, '#dff6ff*', -.12, 1.34, .37, [1.4, .7, .4]); m.c(.09, .1, .42, W, -.38, .48, 0, [0, 0, -.35]).s(.12, BLU, -.46, .47, 0); var a = m.sub(.3, .88, 0, { rock: .45, v: 4, axis: 'z' }); a.c(.1, .09, .46, W, .12, 0, 0, [0, 0, -.5]).s(.13, BLU, .26, .5, 0);
  },
  dome: function (m) {
    m.c(.85, .9, .18, GREY, 0, 0, 0, null, 20).h(.8, W, 0, .18, 0).t(.8, .05, RED, 0, .22, 0, [PI / 2, 0, 0]);
    m.b(.4, .5, .35, RED, 0, .1, .68).b(.26, .36, .05, INK, 0, .12, .85);
    ring(5, function (c, s, i) { if (i !== 1) m.s(.13, '#ffe08a*', c * .68, .55, s * .68); });
  },
  greenhouse: function (m) {
    m.b(1.5, .15, 1, GREY, 0, 0, 0);
    for (var i = 0; i < 5; i++) m.t(.5, .03, W, -.7 + i * .35, .15, 0, [0, PI / 2, 0], PI);
    m.b(1.4, .03, .03, W, 0, .63, 0);
    [-.5, -.17, .17, .5].forEach(function (x, i) { m.b(.24, .1, .8, '#6b4a33', x, .15, 0); [-.25, 0, .25].forEach(function (z) { m.s(.11, i % 2 ? GRN : DGR, x, .33, z); if (i % 2) m.s(.05, RED, x + .05, .42, z + .04); }); });
  },
  soccer: function (m) {
    m.b(1.9, .1, 1.2, '#3f9f52', 0, 0, 0).b(.03, .11, 1.1, W, 0, 0, 0).t(.24, .018, W, 0, .11, 0, [PI / 2, 0, 0]); [-.58, .58].forEach(function (z) { m.b(1.84, .11, .03, W, 0, 0, z); }); [-.9, .9].forEach(function (x) { m.b(.03, .11, 1.16, W, x, 0, 0); [-.32, .32].forEach(function (z) { m.c(.03, .03, .5, W, x, .1, z); }); m.b(.06, .06, .7, W, x, .57, 0); for (var i = 0; i < 5; i++) m.b(.012, .48, .012, '#dfe6f2', x + (x > 0 ? .1 : -.1), .1, -.26 + i * .13); }); var b = m.sub(.1, .34, .08, { bob: .2, v: 4 }); b.s(.17, '#ffffff', 0, 0, 0); [[0, .15, .07], [.13, 0, .1], [-.12, -.02, .11], [0, -.12, .12], [.1, .1, -.1]].forEach(function (p) { b.s(.055, INK, p[0], p[1], p[2]); });
  },
  launchpad: function (m) {
    m.c(.95, 1.05, .18, GREY, 0, 0, 0, null, 24).c(.7, .7, .03, YEL, 0, .18, 0, null, 24).c(.6, .6, .04, GREY, 0, .18, 0, null, 24);
    m.b(.14, 2, .14, RED, -.72, .18, 0); for (var i = 0; i < 4; i++) m.b(.4, .06, .08, RED, -.5, .6 + i * .4, 0);
    rocket(m, .12, .3);
  },
  /* כוכב הממתקים */
  lollipop: function (m) {
    [[0, 1.5, .42, RED], [-.5, .95, .27, YEL], [.48, 1.05, .3, '#7cc8ff']].forEach(function (l) {
      m.c(.045, .045, l[1], '#ffffff', l[0], 0, 0); m.c(l[2], l[2], .13, l[3], l[0], l[1] - .06, 0, [PI / 2, 0, 0], 22);
      m.t(l[2] * .62, .035, '#ffffff', l[0], l[1], .07).t(l[2] * .25, .035, '#ffffff', l[0], l[1], .07);
    });
  },
  gummy: function (m) {
    var c = '#ff6a5a'; m.s(.38, c, 0, .42, 0).s(.28, c, 0, .95, 0).s(.1, c, -.2, 1.18, 0).s(.1, c, .2, 1.18, 0);
    m.s(.14, c, -.36, .55, .14).s(.14, c, .36, .55, .14).s(.17, c, -.2, .12, .2).s(.17, c, .2, .12, .2).s(.11, '#ffa597', 0, .9, .24); eyes(m, .1, 1.02, .25, .04);
  },
  donut: function (m) {
    m.t(.55, .27, '#d99a52', 0, .8, 0).t(.55, .25, PNK, 0, .8, .06);
    var cs = [YEL, '#ffffff', BLU, GRN]; ring(14, function (c, s, i) { var r = i % 2 ? .47 : .64; m.b(.05, .13, .05, cs[i % 4], c * r, .74 + s * r, .3, [0, 0, i]); });
  },
  cupcake: function (m) {
    m.c(.5, .36, .5, BLU, 0, 0, 0, null, 12); ring(12, function (c, s) { m.b(.05, .48, .05, '#8cc4ff', c * .44, 0, s * .44); });
    m.s(.54, PNK, 0, .62, 0, [1, .5, 1]).s(.4, PNK, 0, .86, 0, [1, .55, 1]).s(.24, PNK, 0, 1.08, 0).s(.13, RED, 0, 1.32, 0);
  },
  icecream: function (m) {
    m.c(.5, .5, .1, '#fff', 0, 0, 0).k(.42, 1, '#dca05a', 0, .1, 0, [PI, 0, 0]);
    m.s(.4, '#fff3cf', -.17, 1.2, 0).s(.38, '#8a5636', .22, 1.25, .05).s(.38, PNK, .02, 1.62, 0).c(.05, .05, .6, '#c97b3c', -.25, 1.6, 0, [0, 0, .4]).s(.1, RED, .06, 2.02, 0);
  },
  cake: function (m) {
    [[.85, 0, '#ffd9e4'], [.62, .42, '#fff3cf'], [.38, .84, '#bfe6ff']].forEach(function (l) { m.c(l[0], l[0], .42, l[2], 0, l[1], 0, null, 24); ring(12, function (c, s) { m.s(.075, '#ffffff', c * l[0], l[1] + .42, s * l[0]); }); });
    [-.15, 0, .15].forEach(function (x, i) { m.c(.03, .03, .3, [RED, YEL, BLU][i], x, 1.26, 0).s(.05, '#ffb02e*', x, 1.62, 0, [1, 1.6, 1]); });
  },
  chocofountain: function (m) {
    var c = '#6e3d22', d = '#8c5230'; m.c(.9, .75, .3, W, 0, 0, 0, null, 20).c(.8, .8, .05, c, 0, .27, 0, null, 20).c(.12, .16, 1.4, d, 0, .3, 0).c(.55, .4, .12, d, 0, .75, 0).c(.32, .22, .1, d, 0, 1.2, 0).s(.17, c, 0, 1.72, 0);
    ring(8, function (x, z) { m.c(.05, .07, .45, c, x * .54, .32, z * .54); m.c(.04, .05, .4, c, x * .31, .84, z * .31); });
    ring(5, function (x, z, i) { m.s(.1, i % 2 ? RED : YEL, x * .82, .4, z * .82); });
  },
  candyhouse: function (m) {
    m.b(1.3, .85, 1, '#d08a4c', 0, 0, 0); m.b(1.05, .1, 1.2, '#ffffff', -.38, 1.1, 0, [0, 0, .72]).b(1.05, .1, 1.2, '#ffffff', .38, 1.1, 0, [0, 0, -.72]);
    m._add(new THREE.CylinderGeometry(.66, .66, .98, 3), '#d08a4c', 0, .98, 0, [PI / 2, PI, 0], [1, 1, .55]);
    [[-.7, .84], [-.42, 1.08], [-.15, 1.3], [.15, 1.3], [.42, 1.08], [.7, .84]].forEach(function (p, i) { [-.4, 0, .4].forEach(function (z, j) { m.s(.1, [RED, YEL, GRN, BLU][(i + j) % 4], p[0], p[1] + .12, z); }); });
    m.b(.34, .55, .06, '#7b4526', 0, 0, .5).s(.04, YEL, .1, .28, .56); [-.42, .42].forEach(function (x) { m.b(.26, .26, .06, '#ffe08a*', x, .35, .5).t(.19, .035, PNK, x, .48, .53); });
    m.c(.1, .1, .5, RED, -.4, 1.2, -.25);
  },
  /* כוכב הגנים */
  tulips: function (m) {
    [[-.35, .1, RED], [0, -.2, YEL], [.35, .1, PNK], [-.1, .35, '#b18cff'], [.25, -.38, '#ff9a3c']].forEach(function (t, i) { var h = .55 + i % 3 * .14; m.c(.03, .03, h, DGR, t[0], 0, t[1]).b(.07, .35, .2, GRN, t[0] + .09, .02, t[1], [0, 0, -.35]).s(.16, t[2], t[0], h + .08, t[1], [1, 1.25, 1]).k(.12, .14, t[2], t[0], h + .16, t[1], null, 5); });
  },
  mushrooms: function (m) {
    [[0, 0, 1], [.55, .2, .6], [-.48, .28, .5]].forEach(function (p) { var s = p[2]; m.c(.14 * s, .2 * s, .8 * s, W, p[0], 0, p[1]).h(.5 * s, RED, p[0], .72 * s, p[1], [1, .8, 1]).c(.48 * s, .4 * s, .05, '#ffe9d6', p[0], .7 * s, p[1]); ring(6, function (c, z, i) { m.s(.075 * s, '#ffffff', p[0] + c * .36 * s, (.98 - i % 2 * .1) * s, p[1] + z * .36 * s); }); });
  },
  sunflower: function (m) {
    m.c(.05, .07, 1.35, DGR, 0, 0, 0).b(.5, .05, .22, GRN, .25, .5, 0, [0, 0, .5]).b(.5, .05, .22, GRN, -.25, .7, 0, [0, 0, -.5]);
    var f = m.sub(0, 1.5, .08, { rock: .14, v: 1, axis: 'z' }); ring(14, function (c, s) { f.s(.15, YEL, c * .42, s * .42, 0, [1, 1, .4]); }); f.c(.32, .32, .12, '#6b4226', 0, -.06, .03, [PI / 2, 0, 0], 18); eyes(f, .1, .06, .11, .035); f.t(.11, .02, W, 0, -.02, .1, [0, 0, PI], PI);
  },
  beehive: function (m) {
    m.b(.75, .1, .6, WOOD, 0, .25, 0); [-.28, .28].forEach(function (x) { m.b(.08, .26, .4, WOOD, x, 0, 0); });
    [.44, .5, .46, .34, .18].forEach(function (r, i) { m.c(r * .88, r, .19, i % 2 ? '#f0b23a' : '#ffcf5e', 0, .35 + i * .19, 0); }); m.c(.12, .12, .08, INK, 0, .5, .44, [PI / 2, 0, 0]);
    var o = m.sub(0, .9, 0, { spin: 'y', v: 1.6 }); ring(3, function (c, s, i) { o.s(.09, YEL, c * .75, i * .15 - .1, s * .75, [1.3, 1, 1]).s(.05, INK, c * .75 + .08, i * .15 - .1, s * .75).s(.07, '#ffffff', c * .75, i * .15, s * .75, [.6, .4, 1.5]); });
  },
  butterflies: function (m) {
    m.s(.35, GRN, -.2, .2, 0, [1.2, .7, 1]).s(.28, DGR, .28, .17, .1); [[-.35, .45], [0, .4], [.3, .38]].forEach(function (p, i) { m.s(.08, [PNK, YEL, W][i], p[0], p[1], .18); });
    var o = m.sub(0, 1.05, 0, { spin: 'y', v: .9 }); [[.5, 0, '#ff8f3a'], [-.45, .25, '#58b7ff'], [0, .5, PNK]].forEach(function (p, i) { var z = i === 2 ? .5 : 0; o.c(.025, .025, .22, INK, p[0], p[1] - .1, z).b(.24, .22, .02, p[2], p[0] - .13, p[1], z, [0, .5, .2]).b(.24, .22, .02, p[2], p[0] + .13, p[1], z, [0, -.5, -.2]); });
  },
  orangetree: function (m) {
    m.c(.11, .18, .8, WOOD, 0, 0, 0).s(.58, GRN, 0, 1.25, 0).s(.38, DGR, -.4, 1.05, .1).s(.36, DGR, .4, 1.1, -.05); ring(9, function (c, s, i) { m.s(.1, '#ff9022', c * .54, 1.05 + i % 3 * .24, s * .54); });
    m.c(.22, .17, .2, '#c98a4b', .6, 0, .4); [[.55, .4], [.66, .36], [.6, .48]].forEach(function (p) { m.s(.09, '#ff9022', p[0], .24, p[1]); });
  },
  ladybug: function (m) {
    m.h(.72, RED, 0, .16, -.05, [1, .85, 1.1]).c(.7, .62, .12, INK, 0, .08, -.05).b(.035, .5, 1.3, INK, 0, .3, -.05).s(.36, INK, 0, .4, .72); [[-.35, .6, .15], [.35, .6, .15], [-.4, .5, -.35], [.4, .5, -.35], [-.2, .72, -.12], [.2, .72, -.12]].forEach(function (p) { m.s(.13, INK, p[0], p[1], p[2]); }); [-.14, .14].forEach(function (x) { m.s(.11, '#ffffff', x, .5, .99).s(.055, INK, x, .5, 1.09).c(.02, .02, .35, INK, x, .66, .78, [.4, 0, -x * 3]).s(.06, YEL, x * 1.8, 1.02, .86); }); [-.5, 0, .4].forEach(function (z) { m.b(1.6, .07, .09, INK, 0, 0, z); });
  },
  treehouse: function (m) {
    m.c(.2, .32, 1.1, WOOD, 0, 0, 0).c(.75, .75, .08, '#c58a52', 0, .95, 0).b(.8, .55, .7, '#e2b171', 0, 1.03, 0).k(.72, .5, RED, 0, 1.58, 0, [0, PI / 4, 0], 4).b(.22, .36, .04, '#7b4526', .12, 1.03, .36).b(.18, .18, .04, '#ffe08a*', -.2, 1.22, .36);
    m.s(.42, GRN, -.65, 1.45, -.2).s(.36, DGR, .65, 1.35, -.25).s(.4, GRN, .1, 1.5, -.62);
    [-.1, .1].forEach(function (x) { m.b(.035, 1, .035, WOOD, x + .1, 0, .7, [-.12, 0, 0]); }); for (var i = 0; i < 5; i++) m.b(.24, .035, .04, WOOD, .1, .12 + i * .18, .73 - i * .02);
  },
  /* כוכב הים */
  coral: function (m) {
    m.s(.3, '#c9b28a', 0, .08, 0, [2, .5, 1.6]); [[-.35, 0, '#ff6f7d'], [.1, -.15, '#ffa13d'], [.42, .12, '#b678ff']].forEach(function (p, i) { var x = p[0], z = p[1], c = p[2]; m.c(.07, .1, .7, c, x, .1, z); [[.16, .5, -.5], [-.16, .4, .5], [.1, .75, -.3]].forEach(function (q) { m.c(.05, .06, .4, c, x + q[0], q[1], z, [0, 0, q[2]]).s(.07, c, x + q[0] * 1.6, q[1] + .38, z); }); m.s(.09, c, x, .82, z); });
  },
  shell: function (m) {
    m.s(.35, '#e8cf9d', 0, .02, 0, [2, .4, 1.6]); for (var i = 0; i < 7; i++) { var a = (i - 3) * .3; m.s(.17, i % 2 ? '#ffd0dc' : PNK, Math.sin(a) * .42, .5 + Math.cos(a) * .28, -.18, [.75, 2, .45]); m.s(.15, i % 2 ? '#ffd0dc' : PNK, Math.sin(a) * .42, .16, .12 + Math.cos(a) * .22, [.8, .4, 2]); }
    m.s(.17, '#ffffff*', 0, .36, .12);
  },
  octopus: function (m) {
    var c = '#a56be0'; m.s(.44, c, 0, .82, 0, [1, 1.15, 1]); ring(8, function (x, z, i) { [[.36, .38, .15], [.55, .2, .13], [.74, .12, .11], [.88, .2, .085]].forEach(function (p) { m.s(p[2], i % 2 ? c : '#bd8bee', x * p[0], p[1], z * p[0]); }); }); [-.15, .15].forEach(function (x) { m.s(.14, '#ffffff', x, .92, .36).s(.075, INK, x, .92, .48); }); m.t(.1, .025, INK, 0, .7, .4, [0, 0, PI], PI); m.s(.07, PNK, -.3, .74, .32).s(.07, PNK, .3, .74, .32);
  },
  turtle: function (m) {
    m.h(.55, DGR, 0, .22, 0, [1, .75, 1.15]).c(.56, .5, .1, '#e6d08c', 0, .15, 0); ring(6, function (c, s) { m.s(.13, '#7ccf7a', c * .33, .48, s * .38, [1, .5, 1]); }); m.s(.13, '#7ccf7a', 0, .62, 0, [1, .5, 1]);
    m.s(.22, '#8fdc8a', 0, .4, .75); eyes(m, .1, .47, .92, .04); [[-.6, .4], [.6, .4], [-.5, -.45], [.5, -.45]].forEach(function (p) { m.s(.22, '#8fdc8a', p[0], .16, p[1], [1.3, .3, .8]); });
  },
  dolphin: function (m) {
    m.c(.7, .8, .06, '#bfeaff', 0, 0, 0, null, 20); ring(9, function (c, s) { m.s(.09, '#ffffff', c * .68, .08, s * .68); });
    var d = m.sub(0, .85, 0, { bob: .22, v: 2 }); [[-.62, -.3, .13], [-.42, -.02, .22], [-.15, .14, .29], [.14, .14, .3], [.4, 0, .25]].forEach(function (p) { d.s(p[2], '#4a90c9', p[0], p[1], 0, [1.25, 1, .9]); }); d.s(.2, '#dff3ff', .14, 0, 0, [1.7, .8, 1]).s(.1, '#4a90c9', .68, -.12, 0, [1.7, .7, .8]).k(.13, .32, '#3b79ad', -.02, .36, 0, [0, 0, .4]); d.b(.12, .04, .5, '#3b79ad', -.76, -.42, 0, [0, 0, .5]); d.s(.035, INK, .5, .06, .2).s(.035, INK, .5, .06, -.2);
  },
  submarine: function (m) {
    m.s(.5, YEL, 0, .6, 0, [1.55, 1, 1]).c(.24, .28, .35, YEL, 0, 1, 0).c(.035, .035, .35, INK, .05, 1.3, 0).b(.2, .08, .08, INK, .13, 1.6, 0); [-.35, 0, .35].forEach(function (x) { m.t(.14, .035, W, x, .65, .46).c(.13, .13, .04, '#9fe6ff*', x, .63, .45, [PI / 2, 0, 0]); });
    m.b(.9, .1, .5, RED, 0, .02, 0); var p = m.sub(-.85, .6, 0, { spin: 'x', v: 5 }); p.b(.06, .6, .13, RED, 0, -.3, 0).b(.06, .13, .6, RED, 0, -.065, 0);
  },
  lighthouse: function (m) {
    m.s(.5, '#9a8f86', 0, .05, 0, [1.6, .5, 1.5]); for (var i = 0; i < 5; i++) m.c(.36 - i * .035, .395 - i * .035, .32, i % 2 ? W : RED, 0, .2 + i * .32, 0); m.c(.34, .34, .06, INK, 0, 1.8, 0).c(.17, .17, .26, '#fff0a0*', 0, 1.86, 0).k(.27, .26, RED, 0, 2.12, 0);
    m.sub(0, 1.99, 0, { spin: 'y', v: 1 }).k(.16, .9, '#fff3b8*', 0, -.45, .55, [-PI / 2, 0, 0]); m.b(.18, .3, .04, INK, 0, .2, .38);
  },
  whale: function (m) {
    m.c(1, 1.05, .06, '#bfeaff', 0, 0, 0, null, 24); m.s(.68, '#3f6fb5', .1, .55, 0, [1.35, .85, 1]).s(.6, '#e3f0ff', .16, .38, 0, [1.35, .7, .98]).s(.3, '#3f6fb5', -.8, .75, 0, [1.3, .8, .7]);
    var t = m.sub(-1.05, .95, 0, { rock: .25, v: 1.6, axis: 'x' }); t.s(.24, '#3f6fb5', 0, .1, .24, [.7, .35, 1.3]).s(.24, '#3f6fb5', 0, .1, -.24, [.7, .35, 1.3]); m.s(.055, INK, .72, .62, .46).s(.055, INK, .72, .62, -.46);
    var w = m.sub(.15, 1.1, 0, { bob: .09, v: 4 }); w.c(.04, .06, .45, '#c9f1ff', 0, 0, 0).t(.18, .04, '#c9f1ff', .18, .42, 0, null, PI).t(.18, .04, '#c9f1ff', -.18, .42, 0, null, PI);
  },
  /* כוכב הלונה פארק */
  balloons: function (m) {
    m.b(.3, .2, .3, RED, 0, 0, 0).b(.06, .21, .31, YEL, 0, 0, 0); var g = m.sub(0, .2, 0, { rock: .07, v: 1.3, axis: 'z' });
    [[0, 1.45, 0, RED], [-.38, 1.2, .1, BLU], [.38, 1.25, 0, YEL], [-.15, 1, .3, GRN], [.2, .98, -.28, '#b18cff']].forEach(function (p) { g.s(.25, p[3], p[0], p[1], p[2], [1, 1.2, 1]); var l = Math.hypot(p[0], p[1] - .25); g.c(.012, .012, l, W, p[0] / 2, (p[1] - .25) / 2 - l / 2, p[2] / 2, [p[2] * .8, 0, -Math.atan2(p[0], p[1] - .25)], 5); });
  },
  popcorn: function (m) {
    m.b(.85, .5, .55, RED, 0, .25, 0); [-.3, 0, .3].forEach(function (x) { m.b(.12, .51, .57, W, x, .25, 0); }); [-.38, .38].forEach(function (x) { m.b(.05, .65, .05, YEL, x, .75, .22).b(.05, .65, .05, YEL, x, .75, -.22); }); m.b(1, .12, .7, RED, 0, 1.4, 0).k(.5, .25, YEL, 0, 1.52, 0, [0, PI / 4, 0], 4);
    for (var i = 0; i < 16; i++) m.s(.1, i % 3 ? '#fff6d6' : '#ffe08a', -.3 + (i % 5) * .15, .82 + Math.floor(i / 5) * .09, (i % 3 - 1) * .13); m.c(.22, .22, .07, INK, -.25, .13, .3, [PI / 2, 0, 0]).c(.22, .22, .07, INK, .25, .13, .3, [PI / 2, 0, 0]);
  },
  ballpit: function (m) {
    m.c(.9, .85, .42, BLU, 0, 0, 0, null, 20).c(.8, .8, .03, '#2a6bb8', 0, .41, 0, null, 20).t(.86, .09, YEL, 0, .42, 0, [PI / 2, 0, 0]); var cs = [RED, YEL, GRN, PNK, '#ffffff', '#58b7ff']; for (var i = 0; i < 34; i++) { var a = i * 2.4, r = Math.sqrt(i / 34) * .72; m.s(.13, cs[i % 6], Math.cos(a) * r, .48 + (i % 3) * .035, Math.sin(a) * r); }
  },
  bumpercar: function (m) {
    m.b(1.25, .16, .85, INK, 0, .05, 0).s(.55, BLU, 0, .32, 0, [1.05, .5, .72]).b(.4, .4, .5, W, -.22, .4, 0).b(.3, .1, .4, INK, .05, .5, 0).t(.13, .03, INK, .22, .68, 0, [0, PI / 2 - .5, 0]); [-.2, .2].forEach(function (z) { m.s(.09, '#fff0a0*', .55, .38, z); }); m.c(.02, .02, 1.2, GREY, -.5, .3, 0).s(.08, YEL + '*', -.5, 1.55, 0).b(.5, .05, .05, RED, .1, .6, .37);
  },
  slide: function (m) {
    [-.75, -.35].forEach(function (x) { [-.22, .22].forEach(function (z) { m.b(.06, 1.35, .06, YEL, x, 0, z); }); }); for (var i = 0; i < 5; i++) m.b(.05, .05, .44, RED, -.76, .2 + i * .22, 0); m.b(.5, .06, .5, RED, -.55, 1.15, 0).k(.42, .35, BLU, -.55, 1.5, 0, [0, PI / 4, 0], 4).b(.06, .4, .06, YEL, -.75, 1.2, .22).b(.06, .4, .06, YEL, -.75, 1.2, -.22);
    m.b(1.45, .05, .46, BLU, .28, .62, 0, [0, 0, -.78]).b(1.45, .16, .05, '#7cc8ff', .3, .62, .23, [0, 0, -.78]).b(1.45, .16, .05, '#7cc8ff', .3, .62, -.23, [0, 0, -.78]).b(.35, .05, .46, BLU, .92, .08, 0);
  },
  circus: function (m) {
    ring(12, function (c, s, i, a) { m.b(.46, .8, .06, i % 2 ? RED : W, c * .82, 0, s * .82, [0, PI / 2 - a, 0]); }); for (var i = 0; i < 12; i++) m._add(new THREE.ConeGeometry(1, .8, 1, 1, false, (i - .5) / 12 * PI * 2, PI / 6), i % 2 ? RED : W, 0, 1.2, 0); m.c(.025, .025, .4, INK, 0, 1.55, 0); m.sub(0, 1.85, 0, { rock: .3, v: 2.4, axis: 'y' }).b(.3, .16, .02, YEL, .16, 0, 0); m.b(.36, .55, .08, INK, 0, 0, .8);
  },
  carousel: function (m) {
    m.c(.95, 1, .14, RED, 0, 0, 0, null, 24).t(.96, .04, YEL, 0, .14, 0, [PI / 2, 0, 0]); var g = m.sub(0, .14, 0, { spin: 'y', v: .8 }); g.c(.13, .13, 1.15, YEL, 0, 0, 0);
    ring(6, function (c, s, i, a) { var x = c * .68, z = s * .68, k = i % 2 * .13, col = ['#ffffff', PNK, '#7cc8ff'][i % 3]; g.c(.018, .018, 1.15, YEL, x, 0, z).s(.15, col, x, .42 + k, z, [1, .8, 1]).s(.09, col, x - s * .17, .58 + k, z + c * .17).b(.04, .24, .04, col, x + s * .08, .16 + k, z - c * .08).b(.04, .24, .04, col, x - s * .08, .16 + k, z + c * .08); });
    for (var i = 0; i < 12; i++) g._add(new THREE.ConeGeometry(1.02, .5, 1, 1, false, i / 12 * PI * 2, PI / 6), i % 2 ? BLU : W, 0, 1.4, 0); ring(12, function (c, s) { g.s(.05, '#ffe25a*', c * .98, 1.14, s * .98); }); g.s(.1, YEL, 0, 1.7, 0);
  },
  ferris: function (m) {
    [-.32, .32].forEach(function (z) { m.b(.09, 1.4, .07, W, -.33, 0, z, [0, 0, -.46]).b(.09, 1.4, .07, W, .33, 0, z, [0, 0, .46]); }); m.b(1.4, .1, .9, GREY, 0, 0, 0);
    var g = m.sub(0, 1.3, 0, { spin: 'z', v: .35 }); g.t(.95, .04, RED, 0, 0, .2).t(.95, .04, RED, 0, 0, -.2).c(.12, .12, .7, YEL, 0, -.35, 0, [PI / 2, 0, 0]); ring(8, function (c, s, i, a) { g.b(1.9, .03, .03, W, 0, -.015, .2, [0, 0, a]); g.s(.16, [RED, YEL, BLU, GRN][i % 4], c * .95, s * .95, 0, [1, 1, 1.1]).s(.045, '#fff0a0*', c * .95, s * .95, .25); });
  },
  /* כוכב החיות */
  rabbit: function (m) {
    m.s(.36, W, 0, .36, -.05).s(.26, W, 0, .8, .12); [-.1, .1].forEach(function (x) { m.s(.09, W, x, 1.2, .06, [.8, 2.6, .6]).s(.055, PNK, x, 1.2, .11, [.7, 2.6, .5]).s(.12, W, x * 1.7, .08, .25, [1, .6, 1.6]); }); m.s(.13, W, 0, .32, -.42).s(.045, PNK, 0, .78, .38); eyes(m, .1, .88, .33, .04); m.k(.07, .34, '#ff8a2a', .28, .25, .32, [2.2, 0, 0]).s(.06, GRN, .28, .5, .2);
  },
  sheep: function (m) {
    [[0, .55, 0, .38], [-.3, .55, 0, .28], [.28, .58, 0, .28], [0, .75, 0, .3], [-.1, .55, .24, .24], [.1, .55, -.24, .24]].forEach(function (p) { m.s(p[3], '#fffdf6', p[0], p[1], p[2]); }); [[-.25, -.15], [-.25, .15], [.25, -.15], [.25, .15]].forEach(function (p) { m.c(.05, .05, .3, INK, p[0], 0, p[1]); }); m.s(.2, '#4a4458', .58, .75, 0, [1.2, 1, .9]).s(.13, '#fffdf6', .52, .95, 0); m.s(.035, '#fff', .72, .82, .12).s(.035, '#fff', .72, .82, -.12).s(.08, '#4a4458', .48, .78, .22, [.8, .5, 1.6]).s(.08, '#4a4458', .48, .78, -.22, [.8, .5, 1.6]);
  },
  penguin: function (m) {
    m.c(.6, .7, .14, '#dff4ff', 0, 0, 0, null, 9); var g = m.sub(0, .14, 0, { rock: .1, v: 2.4, axis: 'z' }); g.s(.4, INK, 0, .48, 0, [.9, 1.15, .85]).s(.33, '#ffffff', 0, .43, .1, [.85, 1.1, .85]).s(.28, INK, 0, 1.05, 0).s(.13, '#fff', -.09, 1.05, .19, [1, 1, .6]).s(.13, '#fff', .09, 1.05, .19, [1, 1, .6]).k(.07, .2, '#ff9a2e', 0, .88, .32, [PI / 2, 0, 0]); eyes(g, .09, 1.08, .27, .035); g.s(.15, INK, -.38, .55, 0, [.4, 1.7, .9]).s(.15, INK, .38, .55, 0, [.4, 1.7, .9]).s(.12, '#ff9a2e', -.15, .04, .16, [1, .4, 1.4]).s(.12, '#ff9a2e', .15, .04, .16, [1, .4, 1.4]).t(.24, .07, RED, 0, .84, 0, [PI / 2, 0, 0]);
  },
  flamingo: function (m) {
    m.c(.65, .65, .04, '#7fd6f5', 0, 0, 0, null, 16).c(.03, .03, .8, '#e8628a', 0, 0, 0).c(.03, .03, .4, '#e8628a', .12, .55, 0, [0, 0, .9]); m.s(.32, PNK, 0, .98, 0, [1.3, .85, .9]).s(.2, '#ff6f98', -.32, 1, 0, [1.4, .7, .8]); m.t(.2, .05, PNK, .36, 1.28, 0, [0, 0, -1.6], PI).t(.17, .05, PNK, .45, 1.62, 0, [0, 0, 0], PI).c(.05, .05, .24, PNK, .28, 1.42, 0).s(.12, PNK, .62, 1.6, 0).k(.06, .22, INK, .72, 1.4, 0, [0, 0, -2.6]); m.s(.028, INK, .66, 1.64, .1);
  },
  lion: function (m) {
    var c = '#f5b544'; m.s(.36, c, 0, .5, -.25, [.9, .9, 1.3]); [[-.2, .1], [.2, .1], [-.2, -.5], [.2, -.5]].forEach(function (p) { m.c(.09, .1, .4, c, p[0], 0, p[1]); }); ring(11, function (x, y) { m.s(.17, '#b8641f', x * .33, .92 + y * .33, .16); }); m.s(.31, c, 0, .92, .28).s(.13, '#fff0cf', 0, .82, .55, [1.3, .8, .8]).s(.06, INK, 0, .9, .64); eyes(m, .12, 1, .54, .042); m.s(.09, c, -.24, 1.24, .2).s(.09, c, .24, 1.24, .2).c(.03, .03, .5, c, 0, .45, -.85, [-.7, 0, 0]).s(.1, '#b8641f', 0, .95, -1.02);
  },
  giraffe: function (m) {
    var c = '#ffce62', d = '#b8702c'; m.s(.36, c, 0, .85, 0, [1.35, .8, .8]); [[-.3, -.15], [-.3, .15], [.3, -.15], [.3, .15]].forEach(function (p) { m.c(.055, .06, .7, c, p[0], 0, p[1]).c(.065, .07, .1, d, p[0], 0, p[1]); }); m.c(.09, .14, 1.05, c, .5, .95, 0, [0, 0, -.22]).s(.17, c, .7, 2.02, 0, [1.4, .9, .9]).s(.08, '#fff0cf', .92, 1.97, 0); [-.07, .07].forEach(function (z) { m.c(.02, .02, .18, d, .62, 2.1, z).s(.04, d, .62, 2.3, z).s(.03, INK, .78, 2.07, z * 2); });
    [[-.25, .98, .25], [.05, .9, .28], [.28, 1.02, .22], [-.1, .75, .27], [-.25, .98, -.25], [.05, .9, -.28], [.46, 1.3, .1], [.54, 1.6, .09], [.5, 1.45, -.11]].forEach(function (p) { m.s(.085, d, p[0], p[1], p[2], [1, 1, .4]); });
  },
  elephant: function (m) {
    var c = '#8fa3bd'; m.s(.52, c, -.1, .82, 0, [1.25, .95, .95]); [[-.4, -.25], [-.4, .25], [.2, -.25], [.2, .25]].forEach(function (p) { m.c(.15, .16, .55, c, p[0], 0, p[1]).c(.17, .17, .05, W, p[0], 0, p[1]); }); m.s(.38, c, .58, 1.1, 0); m.s(.32, '#a9bbd1', .42, 1.12, .42, [.3, 1.1, 1]).s(.32, '#a9bbd1', .42, 1.12, -.42, [.3, 1.1, 1]).s(.045, INK, .88, 1.2, .18).s(.045, INK, .88, 1.2, -.18); var t = m.sub(.9, 1, 0, { rock: .16, v: 1.6, axis: 'z' }); [[.04, -.05, .13], [.1, -.22, .115], [.13, -.39, .1], [.2, -.53, .09], [.31, -.58, .08]].forEach(function (p) { t.s(p[2], c, p[0], p[1], 0); }); m.c(.03, .045, .3, W, .82, .68, .15, [0, 0, -1]).c(.03, .045, .3, W, .82, .68, -.15, [0, 0, -1]); m.b(.6, .06, .8, RED, -.15, 1.28, 0);
  },
  ark: function (m) {
    m.c(1.1, 1.15, .06, '#6fc7ec', 0, 0, 0, null, 24); var g = m.sub(0, 0, 0, { rock: .05, v: 1.3, axis: 'z' }); [[1.35, .06, .55], [1.65, .26, .68], [1.85, .46, .76]].forEach(function (b, i) { g.b(b[0], .21, b[2], i % 2 ? '#b97a45' : WOOD, 0, b[1], 0); }); g.b(1.2, .5, .55, '#e2b171', 0, .67, 0).b(1.35, .07, .5, RED, 0, 1.27, .18, [.62, 0, 0]).b(1.35, .07, .5, RED, 0, 1.27, -.18, [-.62, 0, 0]); [-.38, 0, .38].forEach(function (x) { g.b(.2, .2, .04, '#ffe08a*', x, .86, .27); });
    g.c(.05, .07, .55, '#ffce62', .76, .62, 0).s(.12, '#ffce62', .82, 1.2, 0, [1.4, .9, .9]).s(.2, '#8fa3bd', -.76, .82, 0).c(.04, .05, .25, '#8fa3bd', -.93, .62, 0, [0, 0, -.4]); g.t(1.05, .035, RED, 0, .95, -.45, null, PI).t(.98, .035, YEL, 0, .95, -.45, null, PI).t(.91, .035, GRN, 0, .95, -.45, null, PI).t(.84, .035, BLU, 0, .95, -.45, null, PI); m.sub(0, 1.75, 0, { spin: 'y', v: .9 }).s(.09, '#ffffff', .6, 0, 0, [1, .8, 1.6]).b(.34, .02, .12, '#ffffff', .6, .02, 0);
  },
  /* כוכב הקריסטלים */
  crystals: function (m) {
    m.s(.35, '#4a4670', 0, .05, 0, [1.8, .5, 1.6]); [[0, .75, 0, '#6ff0e0', 1, 0], [-.36, .5, .1, '#ff9ce0', .65, .3], [.36, .52, .05, '#8fb4ff', .7, -.3], [.1, .35, .36, '#ffe27a', .45, -.1]].forEach(function (p) { m.o(.3, p[3], p[0], p[1], p[2], [p[4] * .8, p[4] * 2.4, p[4] * .8], [0, .4, p[5]]); });
  },
  minecart: function (m) {
    m.b(1.6, .05, .07, GREY, 0, .08, .28).b(1.6, .05, .07, GREY, 0, .08, -.28); for (var i = 0; i < 5; i++) m.b(.12, .06, .8, WOOD, -.64 + i * .32, 0, 0); m._add(new THREE.CylinderGeometry(.68, .5, .5, 4), '#6a7288', 0, .56, 0, [0, PI / 4, 0], [1, 1, .8]); [[-.3, .3], [.3, .3], [-.3, -.3], [.3, -.3]].forEach(function (p) { m.c(.15, .15, .07, INK, p[0], .2, p[1], [PI / 2, 0, 0]); }); ['#6ff0e0', '#ff9ce0', '#ffe27a', '#8fb4ff', '#6ff0e0', '#ff9ce0'].forEach(function (c, j) { m.o(.18, c, -.3 + j % 3 * .3, .88 + (j % 2) * .06, j < 3 ? .14 : -.14, [1, 1.3, 1], [j, j, 0]); });
  },
  robot: function (m) {
    m.b(.6, .55, .42, '#e8edf5', 0, .42, 0).b(.4, .22, .03, '#6ff0e0*', 0, .58, .22); [-.17, .17].forEach(function (x) { m.c(.09, .11, .42, '#6a7288', x, 0, 0).b(.2, .1, .32, INK, x, 0, .05); }); var h = m.sub(0, 1.02, 0, { rock: .35, v: 1.1, axis: 'y' }); h.b(.52, .4, .4, '#ff9f43', 0, 0, 0).s(.08, '#fff7c0*', -.12, .22, .2).s(.08, '#fff7c0*', .12, .22, .2).c(.02, .02, .2, GREY, 0, .4, 0).s(.06, RED + '*', 0, .64, 0); var a = m.sub(.38, .88, 0, { rock: .5, v: 3, axis: 'z' }); a.c(.06, .06, .45, '#6a7288', .08, 0, 0, [0, 0, -.35]).s(.1, '#ff9f43', .18, .46, 0); m.c(.06, .06, .45, '#6a7288', -.4, .45, 0, [0, 0, -.25]).s(.1, '#ff9f43', -.46, .44, 0);
  },
  lighttree: function (m) {
    m.c(.09, .17, .9, '#5b5488', 0, 0, 0); [[.35, .7, -.8], [-.35, .75, .8], [.2, 1, -.4], [-.18, 1.05, .4]].forEach(function (p) { m.c(.04, .06, .6, '#5b5488', p[0] * .6, p[1], 0, [0, 0, p[2]]); }); var cs = ['#7ffcea*', '#ffb3ea*', '#ffe98f*', '#a9c4ff*']; for (var i = 0; i < 20; i++) { var a = i * 2.4, y = 1 - i / 19 * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y * .8)) * .62; m.s(.1, cs[i % 4], Math.cos(a) * r, 1.4 + y * .5, Math.sin(a) * r); }
  },
  diamond: function (m) {
    m.c(.5, .65, .22, '#5b5488', 0, 0, 0, null, 8).c(.36, .4, .1, YEL, 0, .22, 0, null, 8); var g = m.sub(0, 1.15, 0, { spin: 'y', v: .9 }); g.c(.3, .5, .2, '#b7f6ff', 0, .12, 0, null, 8).k(.5, .65, '#6fd9f5', 0, -.53, 0, [PI, 0, 0], 8); m.sub(0, 1.1, 0, { spin: 'y', v: -.6 }).o(.06, '#ffffff*', .72, .3, 0).o(.05, '#ffffff*', -.6, -.2, .35).o(.05, '#ffffff*', .1, .5, -.68);
  },
  telescope: function (m) {
    ring(3, function (c, s) { m.c(.035, .045, .95, WOOD, c * .24, 0, s * .24, [s * -.45, 0, c * .45]); }); m.s(.13, YEL, 0, .92, 0); var g = m.sub(0, 1, 0, { spin: 'y', v: .25 }); g.c(.2, .15, .95, BLU, 0, -.3, .1, [.85, 0, 0]).c(.23, .23, .12, YEL, 0, .42, .5, [.85, 0, 0]).c(.18, .18, .03, '#bff4ff*', 0, .51, .55, [.85, 0, 0]).c(.08, .08, .2, INK, 0, -.24, -.33, [.85, 0, 0]);
  },
  racecar: function (m) {
    m.b(1.7, .16, .5, '#6ff0e0', 0, .18, 0).k(.27, .7, '#6ff0e0', 1.05, -.08, 0, [0, 0, -PI / 2], 4).o(.32, '#8fb4ff', -.1, .48, 0, [1.7, .8, .8]).s(.16, '#ff9ce0', 0, .66, 0).b(.1, .4, .08, '#8fb4ff', -.78, .3, .2).b(.1, .4, .08, '#8fb4ff', -.78, .3, -.2).b(.3, .06, .95, '#ff9ce0', -.8, .7, 0); [[-.55, .42], [-.55, -.42], [.6, .42], [.6, -.42]].forEach(function (p) { m.c(.25, .25, .2, INK, p[0], .15, p[1], [PI / 2, 0, 0]).o(.13, '#ffe27a', p[0], .25, p[1] * 1.27, [1, 1, .4]); }); [-.12, .12].forEach(function (z) { m.k(.09, .4, '#ffb02e*', -1.02, .1, z, [0, 0, PI / 2]); });
  },
  palace: function (m) {
    m.c(1, 1.1, .16, '#5b5488', 0, 0, 0, null, 8).b(1, .7, .8, '#a9c4ff', 0, .16, 0); [[-.62, .42, 1], [.62, .42, 1], [-.62, -.42, 1.15], [.62, -.42, 1.15]].forEach(function (p) { m.c(.17, .2, p[2], '#c6b6ff', p[0], .16, p[1], null, 6).k(.24, .55, '#ff9ce0', p[0], .16 + p[2], p[1], null, 6); }); m.c(.26, .32, 1.25, '#c6b6ff', 0, .7, -.08, null, 6).k(.36, .75, '#6ff0e0', 0, 1.95, -.08, null, 6); m.b(.28, .42, .05, '#fff2b8*', 0, .16, .41); [-.32, .32].forEach(function (x) { m.b(.14, .2, .05, '#fff2b8*', x, .5, .41); }); m.s(.06, '#ffffff*', 0, 2.75, -.08).b(.12, .2, .04, '#fff2b8*', 0, 1.35, .2);
  },
  /* כוכב ירושלים */
  olive: function (m) {
    m.c(.16, .27, .55, '#8d6e4f', 0, 0, 0, [0, 0, .12]).c(.1, .15, .5, '#8d6e4f', .2, .4, 0, [0, 0, -.6]).c(.1, .15, .5, '#8d6e4f', -.22, .4, 0, [0, 0, .6]); [[0, 1.15, 0, .42], [-.45, 1, .05, .34], [.45, 1, 0, .35], [.05, .98, .35, .3], [0, 1, -.35, .3]].forEach(function (p, i) { m.s(p[3], i % 2 ? '#8fa66b' : '#728c54', p[0], p[1], p[2]); }); ring(9, function (c, s, i) { m.s(.05, '#3f3a4e', c * .6, .92 + i % 3 * .15, s * .48); });
  },
  cat: function (m) {
    m.b(1, .5, .45, STONE, 0, 0, 0).b(.48, .02, .46, STONE2, .1, .25, 0); var c = '#f0973e'; m.s(.23, c, -.05, .72, 0, [1.1, 1.1, .9]).s(.19, c, .08, 1.08, .06).k(.075, .16, c, -.03, 1.2, .06, null, 4).k(.075, .16, c, .19, 1.2, .06, null, 4).s(.09, W, .09, 1.02, .2, [1.1, .7, .7]); m.s(.03, INK, .02, 1.12, .23).s(.03, INK, .16, 1.12, .23); m.sub(-.25, .56, 0, { rock: .3, v: 1.8, axis: 'x' }).c(.045, .045, .5, c, -.12, -.02, 0, [0, 0, .5]).s(.05, W, -.24, .45, 0);
  },
  stall: function (m) {
    m.b(1.4, .5, .6, WOOD, 0, 0, 0); [-.66, .66].forEach(function (x) { m.b(.06, 1.35, .06, WOOD, x, 0, .3).b(.06, 1.5, .06, WOOD, x, 0, -.3); }); for (var i = 0; i < 7; i++) m.b(.215, .05, .85, i % 2 ? W : RED, -.645 + i * .215, 1.38, .05, [.2, 0, 0]); [['#ff9022', -.45], [RED, -.15], ['#8a4fb5', .15], ['#7cc05a', .45]].forEach(function (p) { m.b(.27, .1, .5, '#d9a765', p[1], .5, .03); for (var j = 0; j < 6; j++) m.s(.075, p[0], p[1] - .07 + j % 2 * .14, .64, -.13 + Math.floor(j / 2) * .16); });
  },
  lightrail: function (m) {
    m.b(2, .04, .06, GREY, 0, 0, .2).b(2, .04, .06, GREY, 0, 0, -.2); var g = m.sub(0, .06, 0, { slide: .12, v: .9 }); [-.45, .45].forEach(function (x) { g.b(.84, .58, .52, '#e9edf3', x, .1, 0).b(.8, .24, .54, INK, x, .34, 0).b(.86, .08, .54, '#c0392b', x, .16, 0).b(.6, .06, .3, GREY, x, .68, 0); }); g.b(.1, .5, .44, '#6a7288', 0, .12, 0).s(.05, '#fff0a0*', .87, .25, .15).s(.05, '#fff0a0*', .87, .25, -.15).b(.3, .02, .3, INK, -.4, .92, 0).b(.03, .22, .03, INK, -.4, .72, 0);
  },
  windmill: function (m) {
    m.c(.42, .62, 1.3, STONE, 0, 0, 0, null, 12); [.35, .7, 1.05].forEach(function (y) { m.c(.56 - y * .11, .57 - y * .11, .03, STONE2, 0, y, 0, null, 12); }); m.h(.44, '#8f9aa8', 0, 1.3, 0, [1, 1, 1]).b(.24, .42, .06, WOOD, 0, 0, .58).b(.16, .2, .06, INK, 0, .82, .47); var g = m.sub(0, 1.42, .55, { spin: 'z', v: .8 }); g.c(.08, .08, .2, WOOD, 0, -.1, -.06, [PI / 2, 0, 0]); [0, 1, 2, 3].forEach(function (i) { var a = i * PI / 2, c = Math.cos(a), s = Math.sin(a); g.b(.95, .04, .04, WOOD, c * .47, s * .47 - .02, 0, [0, 0, a]).b(.7, .2, .02, W, c * .56 - s * .1, s * .56 + c * .1 - .1, .01, [0, 0, a]); });
  },
  jaffagate: function (m) {
    m.b(.55, 1.1, .5, STONE, -.62, 0, 0).b(.55, 1.1, .5, STONE, .62, 0, 0).b(1.8, .4, .5, STONE, 0, 1.1, 0).b(.7, .85, .1, INK, 0, 0, -.1).t(.35, .09, STONE2, 0, .8, .24, null, PI).b(.7, .3, .4, STONE, 0, .95, 0); for (var i = 0; i < 6; i++) m.b(.18, .2, .5, STONE, -.8 + i * .32, 1.5, 0); [[-.6, .3], [-.7, .7], [.62, .5], [.55, .85], [-.4, 1.25], [.3, 1.28]].forEach(function (p) { m.b(.22, .1, .03, STONE2, p[0], p[1], .25); }); m.b(.06, .3, .03, INK, -.62, .9, .26).b(.06, .3, .03, INK, .62, .1, .26);
  },
  chords: function (m) {
    m.b(2.1, .08, .42, '#d5dbe4', 0, .35, 0).b(2.1, .05, .03, '#7fb8d8', 0, .43, .2).b(2.1, .05, .03, '#7fb8d8', 0, .43, -.2).b(.16, .4, .3, '#b9c1cd', -.85, 0, 0).b(.16, .4, .3, '#b9c1cd', .85, 0, 0); m.b(.12, 1.3, .14, W, -.35, .3, 0, [0, 0, .18]).b(.12, 1, .14, W, -.27, 1.42, 0, [0, 0, -.42]); for (var i = 0; i < 11; i++) { var x1 = -.05 + i * .1, ty = 1.1 + i * .11, tx = ty < 1.55 ? -.3 - (ty - .9) * .18 : -.46 + (ty - 1.5) * .42, dx = x1 - tx, dy = .42 - ty, l = Math.hypot(dx, dy); m.b(l, .014, .014, '#ffffff', (x1 + tx) / 2, (.42 + ty) / 2, .1 - i % 2 * .2, [0, 0, Math.atan2(dy, dx)]); }
  },
  davidtower: function (m) {
    m.b(1.9, .55, 1.2, STONE2, 0, 0, 0); for (var i = 0; i < 6; i++) m.b(.18, .16, .14, STONE2, -.85 + i * .34, .55, .53); m.b(.6, .85, .6, STONE, -.55, .55, -.1); [-.75, -.55, -.35].forEach(function (x) { m.b(.13, .15, .6, STONE, x, 1.4, -.1); }); m.b(.5, .55, .5, STONE, .65, .55, -.2); [.48, .65, .82].forEach(function (x) { m.b(.1, .12, .5, STONE, x, 1.1, -.2); });
    m.c(.15, .19, 1.35, W, .18, .55, .05, null, 10).c(.25, .2, .1, STONE2, .18, 1.55, .05, null, 10).c(.12, .13, .35, W, .18, 1.65, .05, null, 10).k(.16, .35, '#8f9aa8', .18, 2, .05, null, 10); m.b(.28, .4, .04, INK, -.1, 0, .6); [[-.55, .95], [.65, .75]].forEach(function (p) { m.b(.09, .2, .04, '#ffe08a*', p[0], p[1], p[0] < 0 ? .2 : .06); }); m.k(.13, .7, DGR, -.85, .5, .5).k(.11, .55, DGR, .85, .5, .45);
  }
};
function rocket(m, x, y) {
  m.c(.27, .3, .85, W, x, y, 0, null, 16).c(.285, .285, .1, RED, x, y + .7, 0, null, 16).k(.27, .5, RED, x, y + .85, 0, null, 16).c(.2, .26, .14, INK, x, y - .12, 0);
  ring(3, function (c, s, i, a) { m.b(.3, .42, .05, RED, x + c * .36, y - .1, s * .36, [0, -a, 0]); });
  m.t(.13, .035, YEL, x, y + .5, .27).c(.12, .12, .04, '#9fe6ff*', x, y + .48, .27, [PI / 2, 0, 0]);
}

/* ---------- הכוכבים ----------
   need (ב-NEED למטה) = כמה נקודות הכיתה צוברת מרגע ההמראה עד שהכוכב נפתח.
   sky = שני צבעי הרקע, land = גווני הקרקע, sea = גובה המים (אם יש). */
function I(id, n) { return { id: id, n: n }; }
var PRICES = [300, 450, 700, 1000, 1500, 2200, 3200, 5000];
var PLANETS = [
  { id: 'moon', air: '#7fa8ff', name: 'ירח הבסיס', sky: ['#0f1b34', '#33497a'], land: ['#66718f', '#8f9ab6', '#bcc4d6'], amp: .16, craters: 1,
    items: [I('rover', 'רכב ירח'), I('flag', 'דגל ישראל'), I('spacedog', 'כלב חלל'), I('greenhouse', 'גינת ירקות'), I('astronaut', 'אסטרונאוט'), I('dome', 'בית על הירח'), I('soccer', 'מגרש כדורגל'), I('launchpad', 'עמדת שיגור')] },
  { id: 'candy', air: '#ff8fcb', name: 'כוכב הממתקים', sky: ['#26103c', '#a83f86'], land: ['#ff9dbb', '#ffc4d3', '#fff0dc'], amp: .2, ring: '#ffe3a3',
    items: [I('lollipop', 'סוכריות'), I('gummy', 'דובי גומי'), I('donut', 'דונאט ענק'), I('cupcake', 'קאפקייק'), I('icecream', 'גביע גלידה'), I('cake', 'עוגת קומות'), I('chocofountain', 'מזרקת שוקולד'), I('candyhouse', 'בית הממתקים')] },
  { id: 'garden', air: '#7dffc0', name: 'כוכב הגנים', sky: ['#0d3038', '#3f8a78'], land: ['#4f9d58', '#74bd62', '#a3d672'], amp: .22, clouds: 5,
    items: [I('tulips', 'צבעונים'), I('mushrooms', 'פטריות ענק'), I('sunflower', 'חמנייה שמחה'), I('beehive', 'כוורת דבש'), I('butterflies', 'גן פרפרים'), I('orangetree', 'עץ תפוזים'), I('ladybug', 'חיפושית ענקית'), I('treehouse', 'בית על העץ')] },
  { id: 'ocean', air: '#4fc8ff', name: 'כוכב הים', sky: ['#08233f', '#1f78a6'], land: ['#2c93cf', '#f0dca4', '#7cc47a'], amp: .3, sea: .56, clouds: 4,
    items: [I('coral', 'שונית אלמוגים'), I('shell', 'צדף עם פנינה'), I('octopus', 'תמנון'), I('turtle', 'צב ים'), I('dolphin', 'דולפין קופץ'), I('submarine', 'צוללת צהובה'), I('lighthouse', 'מגדלור'), I('whale', 'לווייתן')] },
  { id: 'fun', air: '#ffa65c', name: 'כוכב הלונה פארק', sky: ['#1f1040', '#b8486a'], land: ['#f2a93b', '#ffc857', '#ffe19a'], amp: .14, ring: '#ff7d5c',
    items: [I('balloons', 'בלונים'), I('popcorn', 'עגלת פופקורן'), I('ballpit', 'בריכת כדורים'), I('bumpercar', 'מכונית מתנגשת'), I('slide', 'מגלשה'), I('circus', 'אוהל קרקס'), I('carousel', 'קרוסלת סוסים'), I('ferris', 'גלגל ענק')] },
  { id: 'animals', air: '#8fe6a4', name: 'כוכב החיות', sky: ['#081f30', '#2c7f78'], land: ['#8fae4b', '#c2c765', '#ecdc9b'], amp: .24, clouds: 3,
    items: [I('rabbit', 'ארנב עם גזר'), I('sheep', 'כבשה'), I('penguin', 'פינגווין'), I('flamingo', 'פלמינגו'), I('lion', 'אריה'), I('giraffe', 'ג׳ירפה'), I('elephant', 'פיל'), I('ark', 'תיבת נח')] },
  { id: 'crystal', air: '#a07dff', name: 'כוכב הקריסטלים', sky: ['#0d1030', '#3f4aa0'], land: ['#3a3578', '#5f55a8', '#8d7fd6'], amp: .3, crystals: 1,
    items: [I('crystals', 'קריסטלים'), I('minecart', 'עגלת יהלומים'), I('robot', 'רובוט עוזר'), I('lighttree', 'עץ האורות'), I('diamond', 'יהלום מרחף'), I('telescope', 'טלסקופ'), I('racecar', 'מכונית מרוץ'), I('palace', 'ארמון הקריסטל')] },
  { id: 'jerusalem', air: '#ffc27a', name: 'כוכב ירושלים', sky: ['#1d1840', '#c0704f'], land: ['#c9a866', '#e3c98d', '#9fb06a'], amp: .24, clouds: 3,
    items: [I('olive', 'עץ זית'), I('cat', 'חתול ירושלמי'), I('stall', 'דוכן בשוק'), I('lightrail', 'הרכבת הקלה'), I('windmill', 'טחנת הרוח'), I('jaffagate', 'שער יפו'), I('chords', 'גשר המיתרים'), I('davidtower', 'מגדל דוד')] }
];
/* סדר הפתיחה והספים: משנים סדר כאן, והמחירים מתעדכנים לפי המקום */
var ORDER = ['moon', 'candy', 'animals', 'ocean', 'fun', 'garden', 'crystal', 'jerusalem'], NEED = [0, 6000, 14000, 24000, 36000, 50000, 66000, 84000];
PLANETS.sort(function (a, b) { return ORDER.indexOf(a.id) - ORDER.indexOf(b.id); }).forEach(function (p, i) { p.need = NEED[i]; });
/* מה כל דבר "אומר" כשהוא נוחת או כשלוחצים עליו */
var SAY = {
  rover: 'ביפ ביפ! מי חנה לי על המכתש?', flag: 'היי! אפשר לראות אותי מכדור הארץ?', spacedog: 'הב! מישהו ראה עצם מרחפת?', greenhouse: 'המלפפונים שלי עפו. שוב.', astronaut: 'שלום! איך מגרדים באף עם קסדה?', dome: 'נא לנגב אבק ירח בכניסה!', soccer: 'בעטתי לפני שעה. הכדור עוד באוויר!', launchpad: 'חמש, ארבע, שלוש... רגע, שכחתי סנדוויץ׳!',
  lollipop: 'מי ליקק אותי? אני רואה סימנים!', gummy: 'אני רך, אני דביק, ואני נדבקתי לרצפה.', donut: 'חסר לי משהו באמצע...', cupcake: 'זהירות, הכובע שלי מקצפת!', icecream: 'מהר מהר, אני נמס!', cake: 'של מי יום ההולדת? שלי!', chocofountain: 'בלופ. בלופ. בלופ. טעים.', candyhouse: 'אכלו לי את הדלת. מי זה היה?',
  rabbit: 'זה הגזר שלי. גם זה. וגם ההוא.', sheep: 'מממה? כבר בוקר?', penguin: 'למה כולם פה בלי חליפה?', flamingo: 'אני עומד על רגל אחת כבר שבוע!', lion: 'רררר! סליחה, זה היה פיהוק.', giraffe: 'מפה אני רואה את הכיתה שלכם!', elephant: 'אפצ׳י! אופס, מי הזיז את הכוכב?', ark: 'שניים שניים, בלי לדחוף!',
  coral: 'אל תדגדגו, אני רגיש!', shell: 'ששש... שומעים את הים?', octopus: 'כיף! כיף! כיף! נשארו לי עוד חמש ידיים.', turtle: 'אני... כבר... מגיע...', dolphin: 'ראיתם את הסלטה? עוד פעם!', submarine: 'מי פתח חלון?!', lighthouse: 'אני לא קורץ, אני עובד.', whale: 'סליחה, התעטשתי דרך הגב.',
  balloons: 'תחזיקו חזק, אחרת אנחנו עפים!', popcorn: 'פופ! פופ! פופ!', ballpit: 'איבדתי פה גרב. מישהו ראה?', bumpercar: 'בום! לא אני התחלתי.', slide: 'ויייייי! עוד פעם!', circus: 'גבירותיי ורבותיי... שכחתי את ההמשך.', carousel: 'הסוס שלי מנצח! רגע, אנחנו במעגל.', ferris: 'מלמעלה כולם נראים כמו נמלים!',
  tulips: 'מי קטף? מי קטף?!', mushrooms: 'אנחנו לא מטרייה. טוב, קצת.', sunflower: 'איפה השמש? אה, מאחוריי.', beehive: 'בזזז! הדבש עוד לא מוכן!', butterflies: 'פעם היינו זחלים. באמת!', orangetree: 'זהירות על הראש! פלופ.', ladybug: 'ספרתי את הנקודות שלי. יצא לי מיליון.', treehouse: 'סיסמה? בלי סיסמה לא עולים!',
  crystals: 'דינג! דינג! אנחנו מצלצלים.', minecart: 'אין לי ברקסים! זוזו!', robot: 'ביפ. סידרתי את החדר. ביפ. לאן נעלמה המיטה?', lighttree: 'מי מכבה אותי בלילה?', diamond: 'אני לא מסתובב, אתם מסתובבים!', telescope: 'אני רואה... עין ענקית. אה, זו שלך.', racecar: 'וררררום! סיימתי. מה, כבר?', palace: 'נא לא לדפוק, הדלת מזכוכית!',
  olive: 'אני בן אלף. נראה צעיר, נכון?', cat: 'מיאו. זה הפח שלי.', stall: 'רימונים! תמרים! הכול טרי מהחלל!', lightrail: 'התחנה הבאה: הירח!', windmill: 'יש פה רוח? לא? אז אני אסתובב לבד.', jaffagate: 'ברוכים הבאים! לא לשכוח כובע.', chords: 'חשבו שאני נבל ופרטו עליי!', davidtower: 'מלמעלה רואים את כל ירושלים!'
};
var INDEX = {};
PLANETS.forEach(function (p, pi) { p.items.forEach(function (it, i) { it.cost = Math.round(PRICES[i] * (1 + pi * .1) / 50) * 50; it.p = p.id; it.say = SAY[it.id] || ''; INDEX[it.id] = it; }); });

/* ---------- דמויות מבלנדר: models/<id>.bin ----------
   נטענות רק כשצריך (כ-70KB לדמות). עד שנטענו, או אם הטעינה נכשלה, מוצג הדגם הפשוט מ-BUILD.
   כל חלק = ציור אחד, והגאומטריה משותפת לכל העותקים. */
var TOYS = 'spacedog astronaut'.split(' ');
var TOY = {}, WAIT = {}, TRY = {}, TMAT = null, GLASS = null;
function toyMats() {
  mats(); if (TMAT) return;
  TMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMap: FX.env, envMapIntensity: .36 });
  TMAT.onBeforeCompile = function (s) { /* rf: חספוס לכל קודקוד, 1 = זוהר. הצבע שמור כשורש */
    s.vertexShader = 'attribute float rf;varying float vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rf;');
    s.fragmentShader = 'varying float vR;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor*vColor;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=min(1.,vR*1.275);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=step(.97,vR)*vColor*vColor*1.3;');
  };
  GLASS = new THREE.MeshStandardMaterial({ color: 0xbfe4ff, roughness: .05, envMap: FX.env, envMapIntensity: .8, transparent: true, opacity: .16, depthWrite: false });
  /* זכוכית: שקופה מלפנים, נראית רק בשוליים, כדי לא לעמעם את הפנים */
  GLASS.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat fz=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));gl_FragColor.a=.03+.6*fz*fz*fz+.5*smoothstep(1.,2.2,dot(reflectedLight.directSpecular,vec3(1.)));'); };
}
function parseToy(buf) {
  var n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
  return head.map(function (h) {
    var g = new THREE.BufferGeometry(), src = new Int16Array(buf, o, h.v * 3), pos = new Float32Array(h.v * 3), k = h.s / 32767; for (var i = 0; i < pos.length; i++) pos[i] = src[i] * k; o += h.v * 6;
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o, h.i), 1)); o += h.i * 2; g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var c = new THREE.InterleavedBuffer(new Uint8Array(buf, o, h.v * 4), 4); o += h.v * 4; g.setAttribute('color', new THREE.InterleavedBufferAttribute(c, 3, 0, true)); g.setAttribute('rf', new THREE.InterleavedBufferAttribute(c, 1, 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, h.v * 3), 3, true)); o += h.v * 3; o += (4 - o % 4) % 4; g.computeBoundingSphere();
    g.userData.shared = 1; return { h: h, g: g };
  });
}
function loadToy(id) {
  if (TOYS.indexOf(id) < 0) return Promise.resolve(false);
  return WAIT[id] || (WAIT[id] = fetch('models/' + id + '.bin?v=1').then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(function (b) { TOY[id] = parseToy(b); return true; }).catch(function (e) { console.warn('model', id, e); TRY[id] = (TRY[id] || 0) + 1; if (TRY[id] < 4) return new Promise(function (ok) { setTimeout(function () { WAIT[id] = null; loadToy(id).then(ok); }, 1500 * TRY[id]); }); return false; }));
}
function buildToy(id) {
  toyMats(); var g = new THREE.Group(), by = {}; g.userData.toy = 1;
  TOY[id].forEach(function (p) {
    var h = p.h, q = by[h.n]; if (!q) { q = by[h.n] = new THREE.Group(); q.position.fromArray(h.p); if (h.a) { q.userData.anim = h.a; q.userData.y0 = h.p[1]; } g.add(q); }
    var m = new THREE.Mesh(p.g, h.g ? GLASS : TMAT); m.castShadow = m.receiveShadow = !h.g; if (h.g) m.renderOrder = 5; q.add(m);
  });
  return g;
}

window.SpaceContent = {
  load: loadToy, loaded: function (id) { return !!TOY[id]; }, TOYS: TOYS,
  PLANETS: PLANETS, item: function (id) { return INDEX[id] || null; }, Model: Model, lin: lin,
  build: function (id) { if (TOY[id]) return buildToy(id); var m = new Model(); (BUILD[id] || BUILD.crystals)(m); return m.build(); },
  has: function (id) { return !!BUILD[id]; },
  rocket: function () { var m = new Model(); rocket(m, 0, 0); m.sub(0, -.12, 0, { flame: 1 }).k(.2, .7, '#ffb02e*', 0, -.7, 0, [PI, 0, 0]).k(.1, .42, '#fff3b8*', 0, -.42, 0, [PI, 0, 0]); return m.build(); }
};
})();
