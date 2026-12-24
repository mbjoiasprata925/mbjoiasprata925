// Peças de prata desenhadas em 3D. Cada função em PECAS monta um modelo.
import * as T from './vendor/three.module.min.js';
const { PI, sin, cos, abs, sign, min, max } = Math, TAU = PI * 2;

const prata = new T.MeshStandardMaterial({ color: 0xf4f5f8, metalness: 1, roughness: .055 });
const prataEsc = new T.MeshStandardMaterial({ color: 0x8b8d95, metalness: 1, roughness: .35 });
// A pedra é traçada por dentro: o raio entra, bate nas facetas e sai com leve arco-íris
const pedra = (() => {
  const pl = [[0, 1, 0, .36]], faz = (n, r, y, d, o) => { const L = Math.hypot(r, y); for (let i = 0; i < n; i++) { const a = (i + o) / n * TAU; pl.push([r * cos(a) / L, y / L, r * sin(a) / L, d]); } };
  faz(8, .34, .44, .585, .5); faz(8, .5, .3, .87, 0); faz(8, .92, -1, .655, .5); faz(8, 1.12, -1, .73, 0);
  return new T.ShaderMaterial({ defines: { N: pl.length }, uniforms: { P: { value: pl.map(v => new T.Vector4(...v)) } },
    vertexShader: `varying vec3 lp; flat varying vec3 lc; flat varying mat3 mw;
      void main(){ mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m=m*instanceMatrix;
      #endif
      lp=position; lc=(inverse(m)*vec4(cameraPosition,1.)).xyz; mw=mat3(m); gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.); }`,
    fragmentShader: `varying vec3 lp; flat varying vec3 lc; flat varying mat3 mw; uniform vec4 P[N];
      float cx(vec3 d,vec3 c,float a,float b){return smoothstep(a,b,dot(d,normalize(c)));}
      vec3 env(vec3 d){ d=normalize(mw*d); float h=d.y*.5+.5; vec3 c=mix(vec3(.035,.030,.022),vec3(.34,.33,.38),smoothstep(.25,1.,h));
        c+=vec3(2.6)*cx(d,vec3(0,1,.1),.80,.86)+vec3(3.6)*cx(d,vec3(-.8,.35,.5),.90,.93)+vec3(3.)*cx(d,vec3(.85,.4,.35),.94,.96)+vec3(1.7)*cx(d,vec3(.3,.25,1.),.95,.97)+vec3(1.5)*cx(d,vec3(-.2,.5,-1.),.9,.94)+vec3(1.25,.95,.5)*cx(d,vec3(-.4,-.5,.8),.9,.95);
        c+=vec3(9.)*(cx(d,vec3(.35,.8,.5),.992,.996)+cx(d,vec3(-.35,.65,.65),.993,.997)+cx(d,vec3(.7,.1,.7),.994,.998)+cx(d,vec3(-.7,-.1,-.6),.993,.997)); return c; }
      void main(){ vec3 n=normalize(cross(dFdx(lp),dFdy(lp))), v=normalize(lp-lc); if(dot(n,v)>0.)n=-n;
        float f=.17+.83*pow(1.-max(0.,-dot(n,v)),5.); vec3 cor=env(reflect(v,n))*f, d=refract(v,n,1./2.2), p=lp*.998, luz=vec3(0.); float peso=1.;
        for(int b=0;b<5;b++){ float t=1e3; vec3 m=vec3(0,1,0); for(int i=0;i<N;i++){ float q=dot(d,P[i].xyz); if(q>1e-4){ float k=(P[i].w-dot(p,P[i].xyz))/q; if(k<t){t=max(k,0.);m=P[i].xyz;} } }
          p+=d*t*.999; vec3 r=refract(d,-m,2.2);
          if(dot(r,r)>.01){ vec3 a=refract(d,-m,2.13), c=refract(d,-m,2.28); if(dot(c,c)<.01)c=r; if(dot(a,a)<.01)a=r; luz+=peso*.8*vec3(env(a).r,env(r).g,env(c).b); peso*=.2; }
          d=reflect(d,m); }
        luz+=peso*env(d)*.45; cor+=luz*(1.-f); gl_FragColor=vec4(cor*1.05,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
})();
const perola = new T.MeshPhysicalMaterial({ color: 0xf7efe9, metalness: .05, roughness: .28, clearcoat: 1, clearcoatRoughness: .12, iridescence: .35, envMapIntensity: .8 });

const malha = (g, m = prata) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const pot = (v, e) => sign(v) * Math.pow(abs(v), e);

// Aro de anel: largura e espessura podem variar ao longo da volta
function aro(R, larg, esp, { quina = .75, topo = 9, n = 220, m = 28 } = {}) {
  const L = typeof larg === 'function' ? larg : () => larg, E = typeof esp === 'function' ? esp : () => esp;
  const p = [], ix = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, w = L(a), t = E(a);
    for (let j = 0; j < m; j++) {
      const f = j / m * TAU, r = R + t / 2 + t / 2 * pot(cos(f), quina), z = w / 2 * pot(sin(f), quina);
      p.push(r * sin(a), min(r * cos(a), topo), z);
      const i2 = (i + 1) % n, j2 = (j + 1) % m, A = i * m + j, B = i2 * m + j, C = i2 * m + j2, D = i * m + j2;
      ix.push(A, B, C, A, C, D);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const no = g.attributes.normal, ps = g.attributes.position;             // garante normais para fora
  let s = 0; for (let j = 0; j < m; j++) s += no.getY(j) * (ps.getY(j) - R - E(0) / 2);
  if (s < 0) { for (let k = 0; k < ix.length; k += 3) { const x = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = x; } g.setIndex(ix); g.computeVertexNormals(); }
  return malha(g);
}

// Lapidação brilhante
const gemaGeo = (() => {
  const v = [], anel = (n, r, y, o = 0) => Array.from({ length: n }, (_, i) => new T.Vector3(r * cos((i + o) / n * TAU), y, r * sin((i + o) / n * TAU)));
  const tri = (a, b, c) => { const nn = b.clone().sub(a).cross(c.clone().sub(a)), ce = a.clone().add(b).add(c); if (nn.dot(ce) < 0) [b, c] = [c, b]; v.push(...a, ...b, ...c); };
  const mesa = anel(8, .56, .36), cin = anel(16, 1, .02), cin2 = anel(16, 1, -.05), pav = anel(8, .48, -.52, .5), top = new T.Vector3(0, .36, 0), cul = new T.Vector3(0, -.92, 0);
  for (let i = 0; i < 8; i++) {
    const k = (i + 1) % 8, c0 = cin[2 * i], c1 = cin[2 * i + 1], c2 = cin[(2 * i + 2) % 16], d0 = cin2[2 * i], d1 = cin2[2 * i + 1], d2 = cin2[(2 * i + 2) % 16];
    tri(top, mesa[i], mesa[k]); tri(mesa[i], c0, c1); tri(mesa[i], c1, mesa[k]); tri(mesa[k], c1, c2);
    tri(c0, d0, d1); tri(c0, d1, c1); tri(c1, d1, d2); tri(c1, d2, c2);
    tri(d0, d1, pav[i]); tri(d1, d2, pav[i]); tri(d2, pav[i], pav[k]); tri(pav[i], pav[k], cul);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v.flatMap(x => x), 3)); g.computeVertexNormals(); return g;
})();

function gema(r, garras = 4) {                       // pedra com garras, mesa voltada para +Y
  const g = new T.Group(), p = malha(gemaGeo, pedra); p.scale.setScalar(r); g.add(p);
  for (let i = 0; i < garras; i++) {
    const a = (i + .5) / garras * TAU, c = new T.CatmullRomCurve3([[.42, -.95], [.86, -.42], [1.03, .02], [.9, .2]].map(([x, y]) => new T.Vector3(x * r * cos(a), y * r, x * r * sin(a))));
    g.add(malha(new T.TubeGeometry(c, 14, r * .085, 8)));
    const b = malha(new T.SphereGeometry(r * .115, 12, 10)); b.position.set(.9 * r * cos(a), .2 * r, .9 * r * sin(a)); g.add(b);
  }
  const cesta = malha(new T.TorusGeometry(r * .6, r * .06, 10, 40)); cesta.rotation.x = PI / 2; cesta.position.y = -.7 * r; g.add(cesta);
  return g;
}
const orienta = (o, pos, dir) => { o.position.copy(pos); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); return o; };

function varias(geo, mat, mats) {
  const im = new T.InstancedMesh(geo, mat, mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; return im;
}
function pedrinhas(lista, r) {                       // lista de {p, d}: fileira cravejada
  const g = new T.Group(), q = new T.Quaternion(), y = new T.Vector3(0, 1, 0), s = new T.Vector3(r, r, r);
  g.add(varias(gemaGeo, pedra, lista.map(({ p, d }) => new T.Matrix4().compose(p, q.clone().setFromUnitVectors(y, d), s))));
  const gr = [];
  lista.forEach(({ p, d, t }) => { const lado = t.clone().cross(d).normalize();
    for (const a of [-1, 1]) for (const b of [-1, 1]) gr.push(new T.Matrix4().compose(p.clone().addScaledVector(t, a * r * .98).addScaledVector(lado, b * r * .62).addScaledVector(d, r * .12), q, new T.Vector3(r * .2, r * .2, r * .2))); });
  g.add(varias(new T.SphereGeometry(1, 10, 8), prata, gr)); return g;
}

// Corrente: elos ao longo de uma curva
function corrente(curva, { elo = .07, fio = .2, along = 1.5, passo = 1.62, giro = PI / 2, base = 0, fechada = false, larg = 1 } = {}) {
  const L = curva.getLength(); let n = Math.round(L / (elo * passo * along)); if (fechada && n % 2) n++;
  curva.arcLengthDivisions = 600; curva.updateArcLengths();
  const geo = new T.TorusGeometry(1, fio, 10, 28); const ms = [], X = new T.Vector3(1, 0, 0), q = new T.Quaternion(), q2 = new T.Quaternion();
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, p = curva.getPointAt(u), t = curva.getTangentAt(u);
    const up = new T.Vector3(0, 1, 0), z = t.clone().cross(up); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); const y = z.clone().cross(t).normalize();
    q.setFromRotationMatrix(new T.Matrix4().makeBasis(t, y, z)); q2.setFromAxisAngle(X, base + (i % 2) * giro);
    ms.push(new T.Matrix4().compose(p, q.clone().multiply(q2), new T.Vector3(elo * along, elo * larg, elo)));
  }
  return varias(geo, prata, ms);
}
const laco = (rx, rz, y = 0) => new T.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return new T.Vector3(rx * sin(a), y, rz * cos(a)); }), true);
function colo(y0, op = {}) {                         // corrente em V que sai pelo alto da imagem
  const g = new T.Group();
  for (const s of [-1, 1]) g.add(corrente(new T.CubicBezierCurve3(new T.Vector3(s * .07, y0, 0), new T.Vector3(s * .5, y0 + .55, 0), new T.Vector3(s * .95, y0 + 1.7, -.1), new T.Vector3(s * 1.5, y0 + 4.2, -.5)), { elo: .05, ...op }));
  const a = malha(new T.TorusGeometry(.1, .024, 12, 36)); a.position.y = y0 - .07; a.rotation.y = PI / 2; a.scale.y = 1.35; g.add(a); return g;
}

const coracaoPts = (s, n = 90) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return new T.Vector2(16 * sin(t) ** 3 * s / 17, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2.5) * s / 17); });
const coracaoVazado = (s, r) => malha(new T.TubeGeometry(new T.CatmullRomCurve3(coracaoPts(s, 70).map(p => new T.Vector3(p.x, p.y, 0)), true), 220, r, 14, true));
function coracaoCheio(s, alt = .3) {
  const g = new T.ExtrudeGeometry(new T.Shape(coracaoPts(s * .74, 110)), { depth: .01, bevelEnabled: true, bevelThickness: s * alt, bevelSize: s * .26, bevelSegments: 16, curveSegments: 4 });
  g.translate(0, 0, -.005); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return malha(junta(g));
}
function junta(g) {                                  // une vértices iguais para a superfície ficar lisa
  const p = g.attributes.position, mp = new Map(), out = [], ix = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join(); if (!mp.has(k)) { mp.set(k, out.length / 3); out.push(p.getX(i), p.getY(i), p.getZ(i)); } ix.push(mp.get(k)); }
  const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(out, 3)); h.setIndex(ix); h.computeVertexNormals(); return h;
}
function estrela(s, e = .1) {
  const sh = new T.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? s * .45 : s, a = i / 10 * TAU; return new T.Vector2(r * sin(a), r * cos(a)); }));
  const g = new T.ExtrudeGeometry(sh, { depth: e * .3, bevelEnabled: true, bevelThickness: e * .4, bevelSize: s * .1, bevelSegments: 5 }); g.translate(0, 0, -e * .15); return malha(g);
}

// Gravação: texto desenhado em textura sobre o metal
function gravacao(txt, w, h, cor = '#34303a') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d');
  const tex = new T.CanvasTexture(c); tex.anisotropy = 8; tex.colorSpace = T.SRGBColorSpace;
  const o = new T.Mesh(new T.PlaneGeometry(w, h, 40, 1), new T.MeshStandardMaterial({ map: tex, transparent: true, metalness: .3, roughness: .6, polygonOffset: true, polygonOffsetFactor: -4 }));
  o.userData.escreve = s => { x.clearRect(0, 0, c.width, c.height); s = (s || '').trim(); let f = c.height * .8; const fonte = k => x.font = `italic 500 ${k}px "Cormorant Garamond", "Palatino Linotype", Georgia, serif`;
    fonte(f); const L = x.measureText(s).width; if (L > c.width * .92) fonte(f *= c.width * .92 / L); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(255,255,255,.75)'; x.fillText(s, c.width / 2 + 2, c.height * .52 + 3); x.fillStyle = cor; x.fillText(s, c.width / 2, c.height * .52); tex.needsUpdate = true; };
  o.userData.escreve(txt); return o;
}
const curvar = (g, R) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R, r = R + p.getZ(i); p.setXYZ(i, r * sin(a), p.getY(i), r * cos(a)); } g.computeVertexNormals(); return g; };
function chapa(w, h, r, e) {
  const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b);
  const N = 30; for (let i = 0; i <= N; i++) s.lineTo(-a + r + (w - 2 * r) * i / N, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.absarc(a - r, b - r, r, 0, PI / 2);
  for (let i = 0; i <= N; i++) s.lineTo(a - r - (w - 2 * r) * i / N, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.absarc(-a + r, -b + r, r, PI, PI * 1.5);
  return s;
}
function chapaCurva(w, h, R, e) {                    // plaquinha que acompanha o pulso
  const nx = 60, ny = 14, p = [], ix = [], lado = (z, inv) => { const o = p.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = i / nx * 2 - 1, v = j / ny * 2 - 1, hh = h / 2 * Math.pow(1 - Math.pow(abs(u), 9), .5), borda = Math.pow(max(abs(u) ** 14, abs(v) ** 10), 1.2); p.push(u * w / 2, v * hh, z * (1 - borda)); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const A = o + i * (ny + 1) + j, B = A + ny + 1; inv ? ix.push(A, A + 1, B, B, A + 1, B + 1) : ix.push(A, B, A + 1, B, B + 1, A + 1); } };
  lado(e / 2); lado(-e / 2, 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return malha(curvar(g, R));
}

// Colar inteiro, com a corrente dando a volta no pescoço
function colar(y0, op = {}) { const p = [[0, y0, .62], [.4, y0 + .5, .56], [.8, y0 + 1.15, .3], [1, y0 + 1.75, -.12], [.78, y0 + 2.15, -.52], [.38, y0 + 2.32, -.74], [0, y0 + 2.36, -.8]], v = q => new T.Vector3(...q), c = new T.CatmullRomCurve3([...p.map(v), ...p.slice(1, -1).reverse().map(([x, y, z]) => v([-x, y, z]))], true, 'centripetal'); return corrente(c, { elo: .055, fechada: true, ...op }); }

// Corrente grossa de elos achatados em pares, com fecho gaveta (igual à CR01)
function eloLargo(W, D, k, larg, alt) {                // um elo oval, deitado sobre o elo seguinte
  const n = 72, m = 14, c = [], p = [], ix = [];
  for (let i = 0; i < n; i++) { const t = i / n * TAU, x = D * pot(sin(t), .85), y = W * pot(cos(t), .85); c.push(new T.Vector3(x + k * y, y, x * .42)); }
  for (let i = 0; i < n; i++) { const t = c[(i + 1) % n].clone().sub(c[(i + n - 1) % n]).normalize(), fora = new T.Vector3(-.39, 0, .92); fora.addScaledVector(t, -fora.dot(t)).normalize(); const b = t.clone().cross(fora);
    for (let j = 0; j < m; j++) { const f = j / m * TAU, q = c[i].clone().addScaledVector(b, larg * pot(cos(f), .8)).addScaledVector(fora, alt * pot(sin(f), .8)); p.push(q.x, q.y, q.z); const A = i * m + j, B = (i + 1) % n * m + j, C = (i + 1) % n * m + (j + 1) % m, E = i * m + (j + 1) % m; ix.push(A, C, B, A, E, C); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function correnteLarga() {
  const pts = [[0, -1.42, .5], [.42, -1.24, .5], [.74, -.72, .42], [.93, 0, .28], [1, .62, .02], [.8, 1.12, -.42], [.42, 1.36, -.78], [0, 1.42, -.9]], v = p => new T.Vector3(...p);
  const curva = new T.CatmullRomCurve3([...pts.map(v), ...pts.slice(1, -1).reverse().map(([x, y, z]) => v([-x, y, z]))], true, 'centripetal'); curva.arcLengthDivisions = 1200;
  const passo = .196, L = curva.getLength(), fecho = .205, vao = .275, n = Math.round((L - 2 * vao) / passo), geo = eloLargo(.108, .112, .75, .0365, .027), ms = [], fosca = new T.MeshStandardMaterial({ color: 0xf6f7fa, metalness: 1, roughness: .36, emissive: 0xffffff, emissiveIntensity: .03 });
  const base = u => { const p = curva.getPointAt(u), t = curva.getTangentAt(u), fora = new T.Vector3(p.x * .3, 0, 1); fora.addScaledVector(t, -fora.dot(t)).normalize(); return { p, m: new T.Matrix4().makeBasis(t, fora.clone().cross(t).normalize(), fora) }; };
  for (let i = 0; i <= n; i++) { const u = fecho + (vao + i / n * (L - 2 * vao)) / L; for (const d of [-1, 1]) { const uu = (u + d * .045 / L) % 1, b = base(uu); ms.push(b.m.clone().setPosition(b.p.clone().addScaledVector(new T.Vector3().setFromMatrixColumn(b.m, 1), d * .056).addScaledVector(new T.Vector3().setFromMatrixColumn(b.m, 2), d * .012))); } }
  const g = new T.Group(); g.add(varias(geo, fosca, ms));
  const b = base(fecho), f = new T.Group(), cx = new T.ExtrudeGeometry(chapa(.27, .3, .018), { depth: .1, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 4 }); cx.translate(0, 0, -.05); f.add(malha(cx, new T.MeshStandardMaterial({ color: 0xf1f2f5, metalness: 1, roughness: .24 })));
  for (const s of [-1, 1]) { const w = malha(new T.TubeGeometry(new T.CatmullRomCurve3([[-.12, s * .168, 0], [-.04, s * .185, .02], [.06, s * .176, .02], [.13, s * .195, 0], [.175, s * .245, 0]].map(v)), 40, .0105, 10)); f.add(w); const e = malha(new T.SphereGeometry(.019, 14, 12)); e.position.set(.175, s * .245, 0); f.add(e); const d = malha(new T.CylinderGeometry(.017, .017, .06, 14)); d.position.set(-.12, s * .168, 0); d.rotation.z = PI / 2; f.add(d); }
  f.applyMatrix4(b.m.clone().setPosition(b.p)); g.add(f); g.scale.setScalar(1.06); return g;
}

const G = (...o) => { const g = new T.Group(); if (o.length) g.add(...o); return g; };
const noAro = (R, a) => { const d = new T.Vector3(sin(a), cos(a), 0); return { p: d.clone().multiplyScalar(R), d, t: new T.Vector3(cos(a), -sin(a), 0) }; };
const emPe = (g, y = -.35, tomba = 0) => { g.rotation.set(tomba, 0, 0); return G(g); };

const frente = (...o) => { const g = G(...o); g.position.z = .62; return g; };
// cam: [giro inicial, altura da câmera em graus, distância]; chao: altura da sombra
export const PECAS = {
  'anel-solitario': () => { const s = gema(.42); s.position.y = 1.5; return { g: G(aro(1, a => .15 + .05 * abs(sin(a / 2)), .13), s), chao: -1.13, cam: [-.55, 20, 6.3], y: .28 }; },
  'anel-cravejado': () => { const l = []; for (let i = -10; i <= 10; i++) l.push(noAro(1.135, i * .148)); return { g: G(aro(1, .2, .13, { quina: .5 }), pedrinhas(l, .083)), chao: -1.13, cam: [-.75, 24, 5.5], y: 0 }; },
  'anel-trancado': () => { const f = o => { class C extends T.Curve { getPoint(u, v = new T.Vector3()) { const a = u * TAU, k = a * 7 + o, r = 1.08 + .075 * cos(k); return v.set(r * sin(a), r * cos(a), .105 * sin(k)); } } return malha(new T.TubeGeometry(new C(), 700, .072, 14, true)); }; return { g: G(f(0), f(TAU / 3), f(TAU / 1.5)), chao: -1.22, cam: [-.7, 22, 5.6], y: 0 }; },
  'anel-coracao': () => { const c = coracaoVazado(.42, .062); c.position.set(0, 1.1, 0); c.rotation.x = -.95; c.position.z = .12; const p = gema(.13); p.position.set(0, 1.2, .22); p.rotation.x = .62; return { g: G(aro(1, .13, .11), c), chao: -1.11, cam: [-.4, 34, 5.6], y: .1 }; },
  'anel-sinete': t => { const k = a => Math.pow(max(0, cos(a)), 3); const e = gravacao(t || 'M', .62, .62); e.rotation.x = -PI / 2; e.position.y = 1.246; return { g: G(aro(1, a => .3 + .72 * k(a), a => .1 + .3 * k(a), { topo: 1.24, quina: .62, n: 320, m: 40 }), e), chao: -1.1, cam: [-.5, 40, 5.6], y: .05, esc: e }; },
  'aliancas': () => { const a = aro(1, .34, .1, { quina: .8 }), b = aro(.86, .34, .1, { quina: .8 }), fr = r => { const o = malha(new T.TorusGeometry(r, .014, 8, 160), prataEsc); o.position.z = 0; return o; }; const A = G(a, fr(1.1)), B = G(b, fr(.96)); const p = gema(.085, 4); p.position.y = .99; B.add(p); A.position.set(-.5, 0, -.25); A.rotation.y = .25; B.position.set(.62, -.13, .42); B.rotation.set(0, -.45, 0); return { g: G(A, B), chao: -1.1, cam: [-.25, 24, 6.4], y: -.02 }; },
  'argola-lisa': () => { const f = () => G(malha(new T.TorusGeometry(1, .1, 28, 160))); const a = f(), b = f(); a.position.set(-.62, 0, -.2); a.rotation.y = .5; b.position.set(.62, 0, .3); b.rotation.y = -.35; return { g: G(a, b), chao: -1.1, cam: [-.1, 18, 6.5], y: 0 }; },
  'argola-cravejada': () => { const f = () => { const l = []; for (let i = 0; i < 34; i++) l.push(noAro(1.1, .35 + i / 34 * (TAU - .7))); return G(aro(1, .17, .1, { quina: .5 }), pedrinhas(l, .074)); }; const a = f(), b = f(); a.position.set(-.62, 0, -.25); a.rotation.y = .75; b.position.set(.62, 0, .3); b.rotation.y = -.55; return { g: G(a, b), chao: -1.12, cam: [-.05, 18, 6.6], y: 0 }; },
  'brinco-ponto-luz': () => { const f = () => { const g = gema(.62), h = malha(new T.CylinderGeometry(.045, .045, 1.05, 14)); h.position.y = -.95; g.add(h); return G(g); }; const a = f(), b = f(); a.children[0].rotation.set(1.25, 0, .32); a.position.set(-.78, 0, 0); b.children[0].rotation.set(.75, 0, -.5); b.position.set(.78, .06, .1); return { g: G(a, b), chao: -.68, cam: [0, 16, 5.4], y: 0 }; },
  'brinco-perola': () => { const f = () => { const h = malha(new T.TorusGeometry(.34, .05, 18, 80)); h.position.y = .95; const p = malha(new T.SphereGeometry(.42, 64, 48), perola); p.position.y = -.05; const c = malha(new T.SphereGeometry(.15, 24, 12, 0, TAU, 0, PI / 2)); c.position.y = .3; const e = malha(new T.TorusGeometry(.085, .024, 10, 30)); e.position.y = .5; e.rotation.y = PI / 2; const l = pedrinhas(Array.from({ length: 7 }, (_, i) => { const q = noAro(.385, PI - .9 + i * .3); q.p.y += .95; return q; }), .045); return G(h, p, c, e, l); }; const a = f(), b = f(); a.position.x = -.62; b.position.set(.62, 0, .15); a.rotation.y = .35; b.rotation.y = -.5; return { g: G(a, b), chao: null, cam: [0, 6, 5.6], y: .4 }; },
  'colar-ponto-luz': () => { const g = gema(.62, 4); g.rotation.x = PI / 2 - .12; g.position.y = -.51; const n = malha(new T.TorusGeometry(.09, .03, 12, 30)); n.position.y = .2; return { g: G(colar(.3), frente(g, n)), chao: null, cam: [-.3, 8, 5.2], y: .32 }; },
  'colar-coracao': () => { const c = coracaoCheio(.72); c.position.y = -.5; const n = malha(new T.TorusGeometry(.09, .03, 12, 30)); n.position.y = .2; return { g: G(colar(.3), frente(c, n)), chao: null, cam: [-.3, 8, 5.4], y: .2 }; },
  'colar-medalha': t => { const d = malha(new T.CylinderGeometry(.82, .82, .07, 120)); d.rotation.x = PI / 2; const r = malha(new T.TorusGeometry(.82, .055, 18, 140)); const e = gravacao(t || 'Maria', 1.36, .52); e.position.z = .042; const m = G(d, r, e); m.position.y = -.82; const n = malha(new T.TorusGeometry(.1, .032, 12, 30)); n.position.y = .15; return { g: G(colar(.28), frente(m, n)), chao: null, cam: [-.3, 8, 6], y: .05, esc: e }; },
  'corrente-elos': () => ({ g: G(corrente(laco(1.36, 1.2), { elo: .135, fio: .3, along: 1.45, passo: 1.2, base: PI / 4, fechada: true })), chao: -.14, cam: [.35, 44, 5.9], y: 0 }),
  'corrente-grossa': () => ({ g: G(correnteLarga()), chao: null, cam: [.12, 4, 6.9], y: 0 }),
  'pulseira-riviera': () => { const n = 42, R = 1.3, l = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, d = new T.Vector3(sin(a), .55, cos(a)).normalize(); return { p: new T.Vector3(R * sin(a), 0, R * cos(a)), d, t: new T.Vector3(cos(a), 0, -sin(a)) }; }); const t = malha(new T.TorusGeometry(R - .05, .045, 12, 160)); t.rotation.x = PI / 2; t.position.y = -.07; return { g: G(pedrinhas(l, .096), t), chao: -.14, cam: [.3, 38, 5.6], y: 0 }; },
  'pulseira-plaquinha': t => { const R = 1.3, w = 1.5, p = chapaCurva(w, .4, R, .07), e = gravacao(t || 'Para sempre', 1.24, .3); curvar(e.geometry, R + .043); const c = new T.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const a = .56 + i / 39 * (TAU - 1.12); return new T.Vector3(R * sin(a), 0, R * cos(a)); })); return { g: G(p, e, corrente(c, { elo: .07, fio: .27 })), chao: -.21, cam: [-.28, 24, 5.5], y: .02, esc: e }; },
  'pulseira-berloques': () => { const R = 1.25, g = G(); const t = malha(new T.TorusGeometry(R, .06, 16, 200)); t.rotation.x = PI / 2; g.add(t); g.add(varias(new T.TorusGeometry(.062, .014, 8, 20), prata, Array.from({ length: 120 }, (_, i) => { const a = i / 120 * TAU; return new T.Matrix4().makeRotationY(a).setPosition(R * sin(a), 0, R * cos(a)).multiply(new T.Matrix4().makeRotationY(PI / 2)); })));
    const por = (a, o, cai = 0) => { const h = G(o); h.position.set(R * sin(a), -cai, R * cos(a)); h.rotation.y = a; g.add(h); }; const conta = () => { const c = malha(new T.SphereGeometry(.17, 32, 24)); c.scale.set(.8, 1, 1); const x = G(c); for (const s of [-1, 1]) { const r = malha(new T.TorusGeometry(.115, .032, 10, 30)); r.rotation.y = PI / 2; r.position.x = s * .12; x.add(r); } return x; };
    const gemada = () => { const r = malha(new T.CylinderGeometry(.13, .13, .2, 40)); r.rotation.z = PI / 2; const l = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, d = new T.Vector3(0, cos(a), sin(a)); return { p: d.clone().multiplyScalar(.135), d, t: new T.Vector3(1, 0, 0) }; }); return G(r, pedrinhas(l, .038)); };
    por(-.95, conta()); por(-.62, gemada()); const el = () => { const e = malha(new T.TorusGeometry(.1, .028, 12, 30)); e.rotation.y = PI / 2; return e; }; const co = coracaoCheio(.25); co.position.y = -.36; por(-.28, G(el(), co)); por(0, conta()); const es = estrela(.24, .1); es.position.y = -.36; por(.28, G(el(), es)); por(.62, gemada()); por(.95, conta());
    return { g, chao: -.62, cam: [-.2, 24, 5.5], y: -.08 }; },
  'tornozeleira': () => { const R = 1.3, n = 74, g = G(varias(new T.SphereGeometry(1, 20, 16), prata, Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = i % 5 ? .042 : .078; return new T.Matrix4().makeScale(r, r, r).setPosition(R * sin(a), 0, R * cos(a)); }))); const f = malha(new T.TorusGeometry(R, .014, 8, 160)); f.rotation.x = PI / 2; g.add(f); [-.5, 0, .5].forEach((a, i) => { const e = i === 1 ? estrela(.2, .09) : estrela(.14, .07); e.position.set(R * sin(a), i === 1 ? -.3 : -.23, R * cos(a)); e.rotation.y = a; const l = malha(new T.TorusGeometry(.045, .014, 8, 20)); l.position.set(R * sin(a), -.07, R * cos(a)); l.rotation.y = a + PI / 2; g.add(e, l); }); return { g, chao: -.55, cam: [-.2, 26, 5.4], y: -.08 }; },
};

function estudio(ren) {                              // softboxes que a prata reflete
  const s = new T.Scene(), cx = (w, h, i, x, y, z, cor = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(cor).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y*.5+.5;vec3 c=mix(vec3(.075,.068,.060),vec3(.62,.61,.64),smoothstep(.22,.8,h));c*=1.-.8*smoothstep(.10,.0,abs(p.y+.16+.12*p.x));gl_FragColor=vec4(c,1.);}' })));
  cx(9, 6, 4.2, 0, 9, 1); cx(3, 9, 5.5, -8, 2.5, 4); cx(1.6, 9, 4.5, 8, 3, 3); cx(7, 5, 1.7, 1.5, 3.4, 9); cx(9, 1.6, 1.1, 0, -2.8, 9); cx(9, 3, 2.4, 0, 3.4, -9); cx(1.2, 7, 3, -4.5, 2, -8); cx(4, 1.4, 1.1, -3, -5, 6, 0xffc873);
  const p = new T.PMREMGenerator(ren), t = p.fromScene(s, .012).texture; p.dispose(); return t;
}

// Foto comum + mapa de profundidade = peça com volume, que gira e brilha
const borda = () => { const g = new T.PlaneGeometry(2.6, 2.6, 240, 240), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - .5) * 1.3 + .5, (u.getY(i) - .5) * 1.3 + .5); return g; };   // sobra espelhada nas beiradas
const fotoMat = () => new T.ShaderMaterial({ transparent: true, uniforms: { foto: { value: null }, prof: { value: null }, amp: { value: .5 }, luz: { value: new T.Vector3() }, tela: { value: new T.Vector2(1, 1) }, r: { value: 1 }, redondo: { value: 0 }, vis: { value: 1 } },
  vertexShader: `uniform sampler2D prof; uniform float amp; varying vec2 u; varying vec3 q;
    void main(){ u=uv; vec2 e=vec2(.006,0.); float d=texture2D(prof,uv).r*.4+(texture2D(prof,uv+e).r+texture2D(prof,uv-e).r+texture2D(prof,uv+e.yx).r+texture2D(prof,uv-e.yx).r)*.15;
      vec4 v=modelViewMatrix*vec4(position.xy,(d-.55)*amp,1.); q=v.xyz; gl_Position=projectionMatrix*v; }`,
  fragmentShader: `uniform sampler2D foto,prof; uniform vec3 luz; uniform vec2 tela; uniform float r,redondo,vis; varying vec2 u; varying vec3 q;
    float l(vec2 p){return dot(texture2D(foto,p).rgb,vec3(.3,.59,.11));} float d(vec2 p){return texture2D(prof,p).r;}
    void main(){ vec2 c=gl_FragCoord.xy-tela*.5; float f=redondo>.5?length(c):max(abs(c.x),abs(c.y)); float a=1.-smoothstep(r-1.2,r+.2,f); if(a<=0.)discard;
      vec3 cor=texture2D(foto,u).rgb; vec2 e=vec2(.0042,0.),g=vec2(.012,0.);
      vec3 n=normalize(vec3((l(u-e)-l(u+e))*1.5+(d(u-g)-d(u+g))*3.,(l(u-e.yx)-l(u+e.yx))*1.5+(d(u-g.yx)-d(u+g.yx))*3.,1.));
      float L=l(u), mx=max(cor.r,max(cor.g,cor.b)), mn=min(cor.r,min(cor.g,cor.b)), sat=(mx-mn)/(mx+.001), metal=smoothstep(.42,.8,L)*(1.-smoothstep(.08,.27,sat));
      vec3 h=normalize(normalize(luz)+normalize(-q)); float s=pow(max(dot(n,h),0.),42.), s2=pow(max(dot(n,h),0.),7.);
      cor+=metal*(s*.75+(s2-.55)*.16)+smoothstep(.25,.6,sat)*s*.22*mx; gl_FragColor=vec4(cor,a*vis); }` });

// Maior raio que a peça ocupa em cada altura quando dá a volta completa
function volta(g) { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), v = new T.Vector3(), m = new T.Matrix4(), i4 = new T.Matrix4(), f = new Map();
  g.traverse(x => { if (!x.isMesh) return; const p = x.geometry.attributes.position, n = x.isInstancedMesh ? x.count : 1, ps = Math.ceil(p.count / (n > 1 ? 90 : 5000)); for (let i = 0; i < n; i++) { m.multiplyMatrices(inv, x.matrixWorld); if (x.isInstancedMesh) { x.getMatrixAt(i, i4); m.multiply(i4); } for (let j = 0; j < p.count; j += ps) { v.fromBufferAttribute(p, j).applyMatrix4(m); const k = Math.round(v.y * 25), h = Math.hypot(v.x, v.z), o = f.get(k); if (!o || h > o[0]) f.set(k, [h, v.y]); } } });
  const P = []; for (const [h, y] of f.values()) for (let i = 0; i < 24; i++) P.push([h * sin(i / 24 * TAU), y, h * cos(i / 24 * TAU)]); return P; }
// Distância e altura da câmera para a peça caber sempre: dentro do círculo (redondo) ou do quadro
function cabe(P, e, tan, asp, d, redondo) { const ce = cos(e), se = sin(e), mede = (k, y0) => { let a = 0, lo = 9, hi = -9; for (const [x, y, z] of P) { const Y = y - y0, w = k - (Y * se + z * ce), px = x / w / tan, py = (Y * ce - z * se) / w / tan; if (w < .2) return [9, 0]; lo = min(lo, py); hi = max(hi, py); a = max(a, redondo ? Math.hypot(px, py) / d : max(abs(px) / asp, abs(py))); } return [a, (lo + hi) / 2]; };
  let y0 = 0, k = 8; for (let r = 0; r < 5; r++) { let a = 1.5, b = 60; for (let i = 0; i < 22; i++) { const c = (a + b) / 2; mede(c, y0)[0] > 1 ? a = c : b = c; } k = b; y0 += mede(k, y0)[1] * k * tan / ce; } return [k, y0]; }

export function criarPalco(canvas, { sombra = .5, dpr = min(2, devicePixelRatio || 1) } = {}) {
  const ren = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
  ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.08; ren.shadowMap.enabled = true; ren.shadowMap.type = T.VSMShadowMap;
  const cena = new T.Scene(); cena.environment = estudio(ren);
  const cam = new T.PerspectiveCamera(30, 1, .1, 60), luz = new T.DirectionalLight(0xffffff, 1.3); luz.position.set(-2.2, 6, 2.6); luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024); luz.shadow.radius = 14; luz.shadow.blurSamples = 25; luz.shadow.bias = -.0006; Object.assign(luz.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 14 }); cena.add(luz);
  const chao = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ color: 0x000000, opacity: sombra })); chao.rotation.x = -PI / 2; chao.receiveShadow = true; cena.add(chao);
  const eixo = new T.Group(); cena.add(eixo); let at = null, zoom = 1;
  const limpa = o => o.traverse(x => { if (x.userData.foto) { x.material.uniforms.foto.value?.dispose(); x.material.uniforms.prof.value?.dispose(); x.material.dispose(); } if (x.geometry && x.geometry !== gemaGeo) x.geometry.dispose(); if (x.material?.map) { x.material.map.dispose(); x.material.dispose(); } });
  let fm = null, corte = { d: 100, redondo: false };
  const api = {
    giro: 0, inclina: 0,
    trocarFoto(foto, prof, c) { if (at) { eixo.remove(at.g); limpa(at.g); } fm = fotoMat(); const tx = i => { const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
      fm.uniforms.foto.value = tx(foto); fm.uniforms.prof.value = tx(prof); const m = new T.Mesh(borda(), fm), w = foto.naturalWidth, h = foto.naturalHeight; if (w > h) m.scale.x = w / h; else m.scale.y = h / w; m.userData.foto = 1; at = { g: G(m), foto: 1, cam: [0, 0, 1], y: 0 }; eixo.add(at.g); chao.visible = false; api.giro = 0; api.inclina = 0; if (c) corte = c; api.enquadra(); },
    corta(c) { corte = c; api.enquadra(); },
    trocar(tipo, texto) { eixo.rotation.set(0, 0, 0); if (at) { eixo.remove(at.g); limpa(at.g); } at = PECAS[tipo](texto); eixo.add(at.g); api.giro = 0; api.inclina = 0; chao.visible = at.chao !== null; chao.position.y = at.chao ?? 0; api.enquadra(); },
    escrever(s) { at?.esc?.userData.escreve(s); }, zoom(z) { zoom = z; api.enquadra(); },
    tamanho(w, h) { ren.setPixelRatio(dpr); ren.setSize(w, h, false); cam.aspect = w / h; api.enquadra(); },
    enquadra() { if (!at) return; if (at.foto) { const H = ren.domElement.height / dpr, k = H * 2 / (1.06 * corte.d) / (2 * Math.tan(PI / 12)); cam.position.set(0, 0, k); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); const u = fm.uniforms; u.tela.value.set(ren.domElement.width, ren.domElement.height); u.r.value = corte.d / 2 * dpr; u.redondo.value = corte.redondo ? 1 : 0; return; } const e = (at.cam[1] + api.inclina) * PI / 180, H = ren.domElement.height / dpr, chave = [Math.round(e * 30), H, cam.aspect, corte.d, corte.redondo].join(); if (at.chave !== chave) { at.chave = chave; at.P ||= volta(at.g); at.fit = cabe(at.P, Math.round(e * 30) / 30, Math.tan(PI / 12), cam.aspect * .9, corte.redondo ? corte.d / H * .84 : 1, corte.redondo); if (!corte.redondo) at.fit[0] *= 1.12; } const [k0, y0] = at.fit, k = k0 / zoom; cam.position.set(0, y0 + k * sin(e), k * cos(e)); cam.lookAt(0, y0, 0); cam.updateProjectionMatrix(); },
    render() { if (!at) return; if (at.foto) { const g = .36 * Math.tanh(api.giro / .5), i = .2 * Math.tanh(-api.inclina / 22); eixo.rotation.set(i, g, 0); fm.uniforms.luz.value.set(-g * 3.4 + .25, .75 + i * 3, 1.1); ren.toneMapping = T.NoToneMapping; ren.render(cena, cam); return; } ren.toneMapping = T.ACESFilmicToneMapping; eixo.rotation.y = at.cam[0] + api.giro; ren.render(cena, cam); },
    fim() { if (at) limpa(at.g); ren.dispose(); ren.forceContextLoss?.(); },
  };
  return api;
}
