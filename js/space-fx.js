/* ============================================================
   space-fx.js — המראה של "מסע החלל": אור, זוהר, אטמוספרה, ערפיליות, קרקע וצמחייה
   window.SpaceFX. אין כאן נתונים ואין קניות, רק גרפיקה.
   ============================================================ */
(function () {
'use strict';
if (typeof THREE === 'undefined') return;
var F = { t: { value: 0 }, env: null, ren: null, low: 0 }, PI = Math.PI;
var lin = function (h) { return new THREE.Color(h).convertSRGBToLinear(); };
var FS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
var NOISE = 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}' +
  'float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}' +
  '';
function rnd(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }

/* ---------- מנוע ציור + אור סביבתי ---------- */
var quad, qcam, qs;
function pass(mat, target) { quad.material = mat; F.ren.setRenderTarget(target || null); F.ren.render(qs, qcam); }
F.init = function () {
  if (F.ren) return;
  F.canvas = document.createElement('canvas');
  F.ren = new THREE.WebGLRenderer({ canvas: F.canvas, antialias: false, powerPreference: 'high-performance' });
  F.ren.shadowMap.enabled = true; F.ren.shadowMap.type = THREE.PCFSoftShadowMap; F.ren.setClearColor(0, 0); F.ren.debug.checkShaderErrors = false;
  qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs = new THREE.Scene(); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  /* סטודיו קטן שממנו מגיעות ההשתקפויות */
  var s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 16), a = g.attributes.position, c = new Float32Array(a.count * 3);
  for (var i = 0; i < a.count; i++) { var y = a.getY(i) / 20, k = y > 0 ? [.42 + y * .3, .5 + y * .35, .72 + y * .4] : [.42 + y * .2, .3 + y * .1, .42 + y * .12]; c.set(k, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  [[-9, 12, 9, 4.5, 7], [12, 5, 6, 3, 2.5], [2, 4, -14, 5, 2]].forEach(function (l) { var m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.color.setRGB(l[4], l[4] * .93, l[4] * .84); var p = new THREE.Mesh(new THREE.CircleGeometry(l[3], 24), m); p.position.set(l[0], l[1], l[2]); p.lookAt(0, 0, 0); s.add(p); });
  var pm = new THREE.PMREMGenerator(F.ren); F.env = pm.fromScene(s, .02).texture; F.ren.setRenderTarget(null);
};

/* ---------- זוהר (bloom), טון קולנועי, כהות בשוליים ---------- */
var RT = null, half = THREE.HalfFloatType;
function rt(w, h, ms) { var o = { type: half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }, gl2 = F.ren.capabilities.isWebGL2; var r = ms && gl2 ? new THREE.WebGLMultisampleRenderTarget(w, h, o) : new THREE.WebGLRenderTarget(w, h, o); if (r.samples) r.samples = 4; return r; }
var DOWN = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, vertexShader: FS,
  fragmentShader: 'uniform sampler2D m;uniform vec2 px;uniform float first;varying vec2 vUv;vec3 g(vec2 o){vec3 c=min(texture2D(m,vUv+o*px).rgb,vec3(9.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.7,l);}return c;}void main(){gl_FragColor=vec4(g(vec2(0))*.2+(g(vec2(1,1))+g(vec2(-1,1))+g(vec2(1,-1))+g(vec2(-1,-1)))*.2,1.);}' });
var UPM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { m: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: FS,
  fragmentShader: 'uniform sampler2D m;uniform vec2 px;varying vec2 vUv;void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(m,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.,1.);}' });
var COMP = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { m: { value: null }, b: { value: null }, k: { value: .5 }, v: { value: 1 }, t: F.t }, vertexShader: FS,
  fragmentShader: 'uniform sampler2D m,b;uniform float k,v,t;varying vec2 vUv;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}' +
    'void main(){vec4 s=texture2D(m,vUv);vec3 c=s.rgb;if(k>0.)c+=texture2D(b,vUv).rgb*k;vec2 q=vUv-.5;c*=1.-v*dot(q,q)*.75;c=aces(c*.92);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.14),0.);' +
    'c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9,78.2)))*43758.5)-.5)/180.*v;gl_FragColor=vec4(c,v>0.?1.:s.a);}' });
F.size = function (w, h) {
  var pr = F.low > 1 ? .8 : F.low ? 1 : Math.min(1.5, window.devicePixelRatio || 1); F.ren.setPixelRatio(pr); F.ren.setSize(w, h, false);
  if (RT) RT.forEach(function (r) { r.dispose(); }); w = Math.round(w * pr); h = Math.round(h * pr); RT = [rt(w, h, true)]; for (var i = 1; i < 7; i++) RT.push(rt(Math.max(2, w >> i), Math.max(2, h >> i)));
};
F.frame = function (scene, cam) {
  F.ren.setRenderTarget(RT[0]); F.ren.clear(); F.ren.render(scene, cam); F.ren.autoClear = false; var i;
  for (i = 1; i < RT.length; i++) { DOWN.uniforms.m.value = RT[i - 1].texture; DOWN.uniforms.px.value.set(1 / RT[i - 1].width, 1 / RT[i - 1].height); DOWN.uniforms.first.value = i === 1 ? 1 : 0; pass(DOWN, RT[i]); }
  for (i = RT.length - 1; i > 1; i--) { UPM.uniforms.m.value = RT[i].texture; UPM.uniforms.px.value.set(1 / RT[i].width, 1 / RT[i].height); pass(UPM, RT[i - 1]); }
  COMP.uniforms.m.value = RT[0].texture; COMP.uniforms.b.value = RT[1].texture; COMP.uniforms.k.value = .3; COMP.uniforms.v.value = 1; pass(COMP, null); F.ren.autoClear = true;
};
/* מחשב חלש: מורידים איכות לבד במקום לגמגם */
var ac = 0, an = 0, skip = 0;
F.watch = function (ms) { if (document.hidden || ms > 400 || skip++ < 90) return; ac += ms; if (++an < 90) return; var avg = ac / an; ac = an = 0; if (avg > 30 && F.low < 2) { F.low++; skip = 0; return true; } };
/* צילום דגם לכרטיס */
var TS = null;
F.shot = function (o, pos, look, n) {
  F.init(); if (!TS) { TS = { s: new THREE.Scene(), c: new THREE.PerspectiveCamera(28, 1, .1, 200), a: rt(256, 256, true), b: new THREE.WebGLRenderTarget(256, 256) }; var l = new THREE.DirectionalLight(0xfff0d8, 1.05); l.position.set(-4, 6, 6); var r = new THREE.DirectionalLight(0xa8c4ff, .6); r.position.set(6, 3, -5); TS.s.add(l, r, new THREE.HemisphereLight(0xffffff, 0x9a86b8, .12)); }
  TS.s.add(o); TS.c.position.copy(pos); TS.c.lookAt(look); F.ren.setRenderTarget(TS.a); F.ren.clear(); F.ren.render(TS.s, TS.c); TS.s.remove(o);
  COMP.uniforms.m.value = TS.a.texture; COMP.uniforms.k.value = 0; COMP.uniforms.v.value = 0; pass(COMP, TS.b);
  var d = new Uint8Array(262144); F.ren.readRenderTargetPixels(TS.b, 0, 0, 256, 256, d); F.ren.setRenderTarget(null);
  var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), im = x.createImageData(256, 256); for (var y = 0; y < 256; y++) im.data.set(d.subarray((255 - y) * 1024, (256 - y) * 1024), y * 1024); x.putImageData(im, 0, 0); return c.toDataURL();
};

/* ---------- שמיים ---------- */
var U = { n: { value: null }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, g: { value: new THREE.Color() }, day: { value: 0 }, t: F.t }, goal = { a: new THREE.Color(), b: new THREE.Color(), g: new THREE.Color() };
F.sky = function (scene) {
  /* הערפילית נאפתה מראש לתמונה (R/G/B = שלוש שכבות עשן); חישוב חי שלה עיכב את הפתיחה בשניות */
  var tex = new THREE.TextureLoader().load('img/space/nebula.webp'); tex.wrapS = THREE.RepeatWrapping; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; U.n.value = tex;
  var m = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;varying vec4 s;void main(){d=position;s=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=s;}',
    fragmentShader: 'uniform sampler2D n;uniform vec3 a,b,g;uniform float day;varying vec3 d;varying vec4 s;void main(){vec3 e=normalize(d);float y=s.y/s.w*.5+.5;vec2 uv=vec2(atan(e.z,e.x)/6.28318+.5,asin(e.y)/3.14159+.5);vec3 q=texture2D(n,uv).rgb;' +
      'vec3 c=mix(b*.62,a,smoothstep(-.1,.75,y));c+=g*q.r*q.r*(.35+.4*q.b);c+=b*q.g*.55*(.4+q.b);c*=.75+.35*q.b;c+=pow(q.r*q.g,2.)*vec3(1.,.85,.7)*.55;' +
      'vec3 dy=mix(vec3(1.,.66,.42),vec3(.13,.42,.86),smoothstep(0.,.75,y));gl_FragColor=vec4(mix(c,dy,day),1.);}' }));
  m.renderOrder = -20; m.frustumCulled = false; scene.add(m); F.dome = m;
  var N = 2200, p = new Float32Array(N * 3), k = new Float32Array(N * 3), z = new Float32Array(N * 2), i, cs = [[1, .95, .85], [.75, .85, 1], [1, .8, .62], [.95, .8, 1]];
  for (i = 0; i < N; i++) { var a = rnd(i, 1) * 2 * PI, y = rnd(i, 2) * 2 - 1, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 150, y * 150, Math.sin(a) * r * 150], i * 3); k.set(cs[i % 4], i * 3); z.set([Math.pow(rnd(i, 3), 7) * 9 + 1.5, rnd(i, 4) * 6.3], i * 2); }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.setAttribute('z', new THREE.BufferAttribute(z, 2));
  F.stars = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: false, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: F.t, day: U.day, pr: { value: 1.4 } },
    vertexShader: 'attribute vec2 z;attribute vec3 color;uniform float t,pr;varying vec3 c;varying float big;void main(){float w=.65+.35*sin(t*(1.+fract(z.y)*2.)+z.y);c=color*w;big=step(5.5,z.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=z.x*pr*(1.+big*1.8);}',
    fragmentShader: 'uniform float day;varying vec3 c;varying float big;void main(){vec2 q=gl_PointCoord-.5;float r=length(q),i=smoothstep(.5,0.,r);i=i*i*mix(1.,.5,big)+big*(smoothstep(.028,0.,abs(q.x))+smoothstep(.028,0.,abs(q.y)))*smoothstep(.5,0.,r)*1.1;gl_FragColor=vec4(c*i*(1.4+big)*(1.-day),1.);}' }));
  F.stars.renderOrder = -19; F.stars.frustumCulled = false; scene.add(F.stars);
  /* כוכב נופל */
  F.comet = new THREE.Mesh(new THREE.PlaneGeometry(16, .28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float o;varying vec2 v;void main(){float s=1.-abs(v.y-.5)*2.;gl_FragColor=vec4(vec3(1.,.9,.75)*pow(v.x,3.)*s*s*o*3.,1.);}' })); F.comet.renderOrder = -18; scene.add(F.comet);
};
F.skyTo = function (a, b, g, now) { goal.a.copy(lin(a)); goal.b.copy(lin(b)); goal.g.copy(lin(g)); if (now) { U.a.value.copy(goal.a); U.b.value.copy(goal.b); U.g.value.copy(goal.g); } };
F.tick = function (dt, t, cam, day) {
  F.t.value = t; var e = 1 - Math.exp(-dt * 2.2); U.a.value.lerp(goal.a, e); U.b.value.lerp(goal.b, e); U.g.value.lerp(goal.g, e); U.day.value += (day - U.day.value) * (1 - Math.exp(-dt * 4)); F.dome.position.copy(cam.position); F.stars.position.copy(cam.position); F.dome.rotation.y = F.stars.rotation.y = t * .004;
  var q = (t % 8.5) / 1.1, n = Math.floor(t / 8.5); F.comet.visible = t > 3 && q < 1; if (F.comet.visible) { var a = -.35 - rnd(n, 5) * .4; F.comet.material.uniforms.o.value = Math.sin(q * PI); F.comet.rotation.z = a; F.comet.position.set(cam.position.x - 40 + rnd(n, 6) * 40 + q * 38 * Math.cos(a), cam.position.y + 22 + rnd(n, 7) * 10 + q * 38 * Math.sin(a), cam.position.z - 85); }
};
F.day = U.day;

/* ---------- קרקע: צבע חלק לכל פיקסל, מים עם קצף, שפה זוהרת ---------- */
F.landMat = function (p) {
  var cs = p.land.map(lin), T = p.sea ? [p.sea, p.sea + .045] : [.44, .6], m = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0, envMap: F.env, envMapIntensity: .3 });
  m.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, { c0: { value: cs[0] }, c1: { value: cs[1] }, c2: { value: cs[2] }, th: { value: new THREE.Vector3(T[0], T[1], p.sea ? 1 : 0) }, air: { value: lin(p.air) }, ut: F.t });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aN;varying float vN;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN=aN;vP=normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 c0,c1,c2,th,air;uniform float ut;varying float vN;varying vec3 vP;float wet;' + NOISE)
      .replace('#include <color_fragment>', 'float w1=n3(vP*26.),w2=n3(vP*70.),nn=vN+(w1-.5)*.012;float e=.004+fwidth(vN)*.7;float k1=smoothstep(th.x-e,th.x+e,nn),k2=smoothstep(th.y-e,th.y+e,nn);wet=th.z*(1.-k1);vec3 g=mix(mix(c0,c1,k1),c2,k2);' +
        'g*=.86+.2*w1+.12*w2;float cl=exp(-pow((nn-th.x)/.016,2.))*step(nn,th.x)+exp(-pow((nn-th.y)/.016,2.))*step(nn,th.y);if(th.z<.5)g*=1.-.3*cl;' +
        'if(wet>.01){float d=th.x-nn;vec3 q=mix(c0*1.5+vec3(.02,.16,.12),c0*.5,smoothstep(0.,.17,d));float r=n3(vP*16.+vec3(ut*.25)),f=smoothstep(.72,1.,sin(d*150.-ut*1.1+r*4.))*smoothstep(.07,.0,d)+smoothstep(.012,.0,d);q=mix(q,vec3(.95),clamp(f,0.,1.)*.85);q+=smoothstep(.78,.95,n3(vP*42.+vec3(0,ut*.5,0)))*.12;g=mix(g,q,wet);}diffuseColor.rgb=g;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,wet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);totalEmissiveRadiance+=air*(pow(rim,3.4)*.5);');
  };
  return m;
};
F.landGeo = function (i, detail, surf, ground) {
  var g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, nr = g.attributes.normal, N = new Float32Array(a.count), memo = {}, d = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), q = new THREE.Vector3(), h = .014;
  for (var v = 0; v < a.count; v++) {
    d.fromBufferAttribute(a, v).normalize(); var key = Math.round(d.x * 2e3) + ',' + Math.round(d.y * 2e3) + ',' + Math.round(d.z * 2e3), m = memo[key];
    if (!m) {
      t1.set(d.z, 0, -d.x); if (t1.lengthSq() < 1e-5) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(d, t1); var r = surf(i, d), p0 = d.clone().multiplyScalar(r), S = function (t, s) { q.copy(d).addScaledVector(t, s * h).normalize(); return q.clone().multiplyScalar(surf(i, q)); };
      var n = S(t1, 1).sub(S(t1, -1)).cross(S(t2, 1).sub(S(t2, -1))).normalize(); if (n.dot(d) < 0) n.negate(); m = memo[key] = [p0, n, ground(i, d)];
    }
    a.setXYZ(v, m[0].x, m[0].y, m[0].z); nr.setXYZ(v, m[1].x, m[1].y, m[1].z); N[v] = m[2];
  }
  g.setAttribute('aN', new THREE.BufferAttribute(N, 1)); return g;
};
F.atmo = function (R, color) {
  return new THREE.Mesh(new THREE.SphereGeometry(R * 1.3, 64, 40), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: lin(color) }, day: U.day },
    vertexShader: 'varying vec3 n,v,w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);w=normalize(mat3(modelMatrix)*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 c;uniform float day;varying vec3 n,v,w;void main(){float d=abs(dot(normalize(n),normalize(v)))/.639;float i=pow(clamp(d,0.,1.),4.2);gl_FragColor=vec4(c*i*(.38+.5*max(0.,dot(normalize(w),normalize(vec3(-.55,.75,-.2)))))*(1.-day),1.);}' }));
};
F.ring = function (R, color, i) {
  var g = new THREE.Group(), geo = new THREE.RingGeometry(R * 1.45, R * 2.05, 128, 1), m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { c: { value: lin(color) }, r: { value: new THREE.Vector2(R * 1.45, R * 2.05) } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + 'uniform vec3 c;uniform vec2 r;varying vec3 p;void main(){float x=(length(p)-r.x)/(r.y-r.x),b=.35+.65*n3(vec3(x*22.,1.,3.));b*=.7+.3*n3(vec3(x*70.,4.,2.));b*=smoothstep(0.,.08,x)*smoothstep(1.,.85,x)*(1.-.85*smoothstep(.03,.0,abs(x-.58)));gl_FragColor=vec4(c*(.7+.5*b),b*.72);}' }));
  g.add(m); var n = 170, im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.07, 0), new THREE.MeshStandardMaterial({ color: lin(color), roughness: .6, envMap: F.env }), n), o = new THREE.Object3D();
  for (var k = 0; k < n; k++) { var a = rnd(k, i) * 2 * PI, r = R * (1.5 + rnd(k, i + 5) * .52); o.position.set(Math.cos(a) * r, Math.sin(a) * r, (rnd(k, 8) - .5) * .25); o.rotation.set(k, k * 2, 0); o.scale.setScalar(.4 + rnd(k, 9) * 1.5); o.updateMatrix(); im.setMatrixAt(k, o.matrix); }
  im.frustumCulled = false; g.add(im); return g;
};

/* ---------- צמחייה וקישוטים: מה שהופך כדור לעולם ---------- */
var D = {
  rock: function (m, c) { m._add(flat(new THREE.DodecahedronGeometry(.2, 0)), c || '#8c94ab', 0, .08, 0, [.4, .3, 0], [1.2, .8, 1])._add(flat(new THREE.DodecahedronGeometry(.11, 0)), c || '#8c94ab', .24, .04, .08); },
  tuft: function (m, c) { for (var i = 0; i < 5; i++) { var a = i * 1.26; m._add(new THREE.ConeGeometry(.032, .26, 5), c, Math.cos(a) * .06, .11, Math.sin(a) * .06, [Math.sin(a) * .4, 0, -Math.cos(a) * .4]); } },
  flower: function (m, c) { m.c(.014, .018, .22, '#3c8f4d', 0, 0, 0, null, 6); for (var i = 0; i < 5; i++) m.s(.055, c, Math.cos(i * 1.257) * .07, .23, Math.sin(i * 1.257) * .07, [1, .5, 1]); m.s(.045, '#ffd34d', 0, .25, 0); },
  tree: function (m, c) { m.c(.05, .08, .4, '#8a5a38', 0, 0, 0, null, 9).s(.3, c, 0, .62, 0).s(.2, c, .18, .5, .1).s(.2, c, -.17, .53, -.06); },
  acacia: function (m, c) { m.c(.04, .07, .55, '#8a5a38', 0, 0, 0, [0, 0, .1], 9).s(.36, c, -.04, .66, 0, [1.25, .38, 1.25]).s(.22, c, .22, .56, .1, [1.2, .4, 1.2]); },
  cypress: function (m) { m.c(.03, .04, .12, '#7a5236', 0, 0, 0, null, 8).s(.17, '#2f6b48', 0, .52, 0, [.75, 2.7, .75]); },
  palm: function (m) { m.c(.035, .06, .36, '#b07a48', .02, 0, 0, [0, 0, -.12], 9).c(.03, .036, .34, '#b07a48', .09, .32, 0, [0, 0, -.25], 9); for (var i = 0; i < 7; i++) { var a = i * .9; m.s(.2, i % 2 ? '#3fae62' : '#58c46f', .13 + Math.cos(a) * .18, .64, Math.sin(a) * .18, [Math.abs(Math.cos(a)) * .8 + .35, .16, Math.abs(Math.sin(a)) * .8 + .35]); } m.s(.045, '#7a4f2d', .18, .6, .05); },
  gumdrop: function (m, c) { m.h(.2, c, 0, 0, 0, [1, 1.25, 1]); },
  pop: function (m, c) { m.c(.018, .018, .42, '#ffffff', 0, 0, 0, null, 7).s(.13, c, 0, .5, 0, [1, 1, .55]).t(.075, .016, '#ffffff', 0, .5, .065); },
  sprinkle: function (m, c) { m.c(.035, .035, .2, c, 0, -.05, 0, [0, .4, PI / 2], 9).s(.035, c, -.1, .05, .0).s(.035, c, .1, .05, 0); },
  lamp: function (m, c) { m.c(.02, .03, .55, '#5b4a7d', 0, 0, 0, null, 8).s(.09, c + '*', 0, .62, 0); },
  shard: function (m, c) { m.o(.12, c, 0, .2, 0, [.7, 2.3, .7], [0, 0, .12]).o(.08, c, .14, .1, .05, [.7, 2, .7], [0, 0, -.4]); },
  glowcap: function (m, c) { m.c(.03, .045, .2, '#cfc4ff', 0, 0, 0, null, 8).h(.13, c + '*', 0, .17, 0, [1, .8, 1]); },
  wave: function (m) { m.t(.13, .022, '#ffffff', 0, .0, 0, null, PI).t(.09, .018, '#ffffff', .24, 0, .02, null, PI); }
};
function flat(g) { g.userData.flat = 1; return g; }
/* [דגם, צבע, כמות, גודל, רצועת קרקע 0/1/2 או -1 לכל מקום, מרחק ממקום בנייה] */
var LIFE = {
  moon: [['rock', '#7a849f', 46, 1, -1, .24], ['rock', '#c5cbdc', 60, .55, -1, .2], ['shard', '#8fd8ff', 16, .9, 0, .27]],
  candy: [['sprinkle', '#ff5d8f', 90, .8, -1, .17], ['sprinkle', '#ffd34d', 90, .8, -1, .17], ['sprinkle', '#5cc3ff', 90, .8, -1, .17], ['gumdrop', '#7ee0a0', 26, 1, -1, .26], ['gumdrop', '#ff7a5c', 26, 1, -1, .26], ['gumdrop', '#b48cff', 24, .8, -1, .25], ['pop', '#ff5d8f', 20, 1.2, 2, .26], ['pop', '#5cc3ff', 20, 1.2, 1, .26]],
  animals: [['tuft', '#7fae3c', 330, 1.1, -1, .17], ['tuft', '#d9c257', 170, 1.1, 2, .17], ['acacia', '#5f9a3c', 34, 1.25, 1, .29], ['acacia', '#7eb044', 24, 1.05, 2, .29], ['rock', '#b49a74', 28, .9, -1, .25], ['flower', '#ff8a5c', 50, 1, 0, .19]],
  ocean: [['palm', '', 44, 1.35, 2, .24], ['tuft', '#4aa65a', 170, 1, 2, .17], ['rock', '#b9a68a', 24, .8, 1, .2], ['wave', '', 60, 1, 0, .22], ['flower', '#ff7da8', 30, 1, 2, .18]],
  fun: [['lamp', '#ffd566', 34, 1.2, -1, .25], ['lamp', '#ff7aa8', 26, 1.2, -1, .25], ['sprinkle', '#e8503a', 80, .7, -1, .17], ['sprinkle', '#3b8fe8', 80, .7, -1, .17], ['tree', '#ff9a4d', 22, .9, 1, .28], ['tree', '#4fb58a', 22, .9, 2, .28], ['tuft', '#d98a2b', 130, 1, -1, .17]],
  garden: [['tuft', '#3d9a4c', 300, 1.15, -1, .17], ['flower', '#ff6f91', 90, 1.25, -1, .18], ['flower', '#ffffff', 80, 1.1, -1, .18], ['flower', '#b18cff', 80, 1.2, 2, .18], ['flower', '#ff9a3c', 60, 1.2, 1, .18], ['tree', '#3f9f55', 36, 1.25, 0, .29], ['tree', '#ffa9c6', 26, 1.15, 1, .29]],
  crystal: [['shard', '#6ff0e0', 60, 1.25, -1, .24], ['shard', '#ff9ce0', 54, 1.25, -1, .24], ['shard', '#8fb4ff', 60, 1, -1, .23], ['glowcap', '#7ffcea', 44, 1.1, 0, .22], ['glowcap', '#ffb3ea', 40, 1.1, 1, .22], ['rock', '#5c5796', 40, 1, -1, .25]],
  jerusalem: [['cypress', '', 54, 1.25, -1, .26], ['tree', '#8aa06a', 34, .95, 2, .28], ['rock', '#e8d6aa', 60, .9, -1, .22], ['tuft', '#8fa552', 220, 1, 2, .17], ['flower', '#e8503a', 80, 1.1, 2, .18]]
};
F.life = function (i, p, surf, ground, dirs, SC, less) {
  var g = new THREE.Group(), T = p.sea ? [p.sea, p.sea + .045] : [.44, .6], o = new THREE.Object3D(), d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s = i * 991 + 7, R = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
  LIFE[p.id].forEach(function (L) {
    var m = new SC.Model(); m.lite = 1; D[L[0]](m, L[1]); var b = m.build(), n = Math.round(L[2] * (less || 1)), mats = [], tries = n * 14;
    while (mats.length < n && tries--) {
      var y = R() * 1.94 - .97, a = R() * 2 * PI, r = Math.sqrt(1 - y * y); d.set(Math.cos(a) * r, y, Math.sin(a) * r); var v = ground(i, d), tier = v < T[0] - .015 ? 0 : v > T[1] + .015 ? 2 : v > T[0] + .012 && v < T[1] - .008 ? 1 : 9;
      if (tier === 9 || (L[4] >= 0 && tier !== L[4]) || (p.sea && L[4] < 0 && !tier)) continue; var near = false; for (var k = 0; k < dirs.length; k++) if (d.dot(dirs[k]) > Math.cos(L[5])) { near = true; break; } if (near) continue;
      o.position.copy(d).multiplyScalar(surf(i, d) - .02); o.quaternion.setFromUnitVectors(Y, d).multiply(q.setFromAxisAngle(Y, R() * 6.28)); o.scale.setScalar(L[3] * (.7 + R() * .6)); o.updateMatrix(); mats.push(o.matrix.clone());
    }
    b.children.forEach(function (c) { var im = new THREE.InstancedMesh(c.geometry, c.material, Math.max(1, mats.length)); mats.forEach(function (x, j) { im.setMatrixAt(j, x); }); im.count = mats.length; im.userData.sh = c.castShadow && !/tuft|sprinkle|flower|wave/.test(L[0]); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; g.add(im); });
  });
  return g;
};

/* ---------- שובל הרקטה ---------- */
F.trail = function (scene) {
  var N = 120, p = new Float32Array(N * 3), l = new Float32Array(N), v = [], k = 0, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('l', new THREE.BufferAttribute(l, 1)); for (var i = 0; i < N; i++) v.push(new THREE.Vector3());
  var pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 900 } }, vertexShader: 'attribute float l;uniform float h;varying float a;void main(){a=l;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=h*(.22+.55*(1.-l))/-p.z*step(.01,l);}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5);float i=smoothstep(.5,0.,r);gl_FragColor=vec4(mix(vec3(.9,.22,.12),vec3(2.2,1.5,.6),a)*i*i*a*a*.9,1.);}' })); pts.frustumCulled = false; scene.add(pts);
  var tail = new THREE.Vector3(); F.trailTick = function (dt, rocket, on) { pts.visible = rocket.visible; pts.material.uniforms.h.value = innerHeight * 1.5; for (var i = 0; i < N; i++) if (l[i] > 0) { l[i] = Math.max(0, l[i] - dt * .95); p[i * 3] += v[i].x * dt; p[i * 3 + 1] += v[i].y * dt; p[i * 3 + 2] += v[i].z * dt; }
    if (on) for (var e = 0; e < 2; e++) { tail.set((Math.random() - .5) * .14, -.55 - e * .1, (Math.random() - .5) * .14); rocket.localToWorld(tail); p.set([tail.x, tail.y, tail.z], k * 3); l[k] = 1; v[k].set((Math.random() - .5) * .35, (Math.random() - .5) * .35, (Math.random() - .5) * .35); k = (k + 1) % N; } g.attributes.position.needsUpdate = g.attributes.l.needsUpdate = true; };
};
/* קופסה עם פינות עגולות */
F.box = function (w, h, d) {
  var g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), a = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], r = Math.min(.09, Math.min(w, h, d) * .32), P = [0, 0, 0], q = [0, 0, 0];
  for (var i = 0; i < a.count; i++) { var v = [a.getX(i), a.getY(i), a.getZ(i)], L = 0; for (var k = 0; k < 3; k++) { var u = Math.abs(v[k]), z = Math.sign(v[k]), f = u > .45 ? 1 : u > .25 ? .5 : 0, x = z * (H[k] - r + r * f); P[k] = z * (H[k] - r); q[k] = x - P[k]; L += q[k] * q[k]; } L = Math.sqrt(L) || 1; a.setXYZ(i, P[0] + q[0] / L * r, P[1] + q[1] / L * r, P[2] + q[2] / L * r); n.setXYZ(i, q[0] / L, q[1] / L, q[2] / L); }
  return g;
};
window.SpaceFX = F;
})();
