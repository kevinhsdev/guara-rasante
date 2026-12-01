// Monta o Rasante em three. O carro principal é o modelo gerado (public/rasante.glb, Tripo);
// a carroceria paramétrica em código fica como reserva enquanto ele carrega ou se falhar.
// A pintura troca por frente de onda nos dois.
import * as THREE from 'three';

// ajuste do modelo gerado: giro para o nariz ficar em +x e achatamento da altura
export const MODELO = { giro: Math.PI / 2, alturaM: 1.16, roda: 0.36, rodaZ: 0.62, farolY: 0.5, lanternaY: 0.59 };
import { ponto, VIDRO, profVidro, teto, thetaNaAltura, ladoNaAltura, RODA, xDe, L } from './forma.js';

function superficie(nu, nv, f) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = [], p = [0, 0, 0];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    f(i / nu, j / nv, p);
    pos.set(p, (i * (nv + 1) + j) * 3);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// u com mais amostras nas pontas, onde a forma fecha depressa
const uDe = t => 0.5 - 0.5 * Math.cos(Math.PI * t);

export function criaCarro() {
  const grupo = new THREE.Group();

  // pintura: cor A atrás da frente, cor B já pintada (x > frente). uFrente percorre o carro com a lâmina.
  const tinta = {
    uCorA: { value: new THREE.Color('#e8532f') },
    uCorB: { value: new THREE.Color('#e8532f') },
    uFrente: { value: 99 },
  };
  // raio-x: tudo à frente de uCorte (x maior) deixa de ser lata e vira fantasma; dentro aparece a mecânica
  const raioX = { uCorte: { value: 99 } };
  const interior = new THREE.Group();
  interior.visible = false;
  grupo.add(interior);
  const quente = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
  function montaInterior(eixos, corpoGeo) {
    const [xd, xt] = eixos;
    // bateria no assoalho: módulos com fresta, de eixo a eixo
    const nx = 10, nz = 4, x0 = xt + 0.42, x1 = xd - 0.42, dx = (x1 - x0) / nx, dz = 1.2 / nz;
    const modulo = new THREE.InstancedMesh(new THREE.BoxGeometry(dx * 0.9, 0.09, dz * 0.9), new THREE.MeshPhysicalMaterial({ color: '#2a3134', metalness: 0.85, roughness: 0.38, clearcoat: 0.3 }), nx * nz);
    const mt = new THREE.Matrix4();
    for (let i = 0, n = 0; i < nx; i++) for (let j = 0; j < nz; j++) modulo.setMatrixAt(n++, mt.makeTranslation(x0 + dx * (i + 0.5), 0.24, -0.6 + dz * (j + 0.5)));
    const bandeja = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.06, 0.03, 1.28), new THREE.MeshStandardMaterial({ color: '#15191b', metalness: 0.6, roughness: 0.5 }));
    bandeja.position.set((x0 + x1) / 2, 0.185, 0);
    interior.add(modulo, bandeja);
    // barramentos acesos entre as fileiras: a única luz quente dentro do carro
    const barram = quente('#ff6a3d', 2.2);
    for (let j = 1; j < nz; j++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.04, 0.006, 0.012), barram);
      b.position.set((x0 + x1) / 2, 0.29, -0.6 + dz * j);
      interior.add(b);
    }
    // um motor em cada eixo: carcaça de alumínio, bobinas de cobre, semieixos até as rodas
    const alu = new THREE.MeshPhysicalMaterial({ color: '#9aa1a4', metalness: 1, roughness: 0.32 });
    const cobre = new THREE.MeshPhysicalMaterial({ color: '#c46a3a', metalness: 1, roughness: 0.3 });
    const aco = new THREE.MeshStandardMaterial({ color: '#4a5155', metalness: 1, roughness: 0.4 });
    const cabo = new THREE.MeshStandardMaterial({ color: '#ff5a1f', roughness: 0.45, emissive: '#ff4a10', emissiveIntensity: 0.35 });
    for (const x of [xd, xt]) {
      const motor = new THREE.Group();
      const carc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 40).rotateX(Math.PI / 2), alu);
      motor.add(carc);
      for (const s of [-1, 1]) {
        const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 40).rotateX(Math.PI / 2), cobre);
        bob.position.z = s * 0.195; motor.add(bob);
        const semi = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 12).rotateX(Math.PI / 2), aco);
        semi.position.z = s * 0.46; motor.add(semi);
      }
      for (let k = 0; k < 8; k++) { // aletas de arrefecimento
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.32, 0.3), alu);
        a.position.x = (x > 0 ? -1 : 1) * (0.16 + k * 0.022); a.scale.y = 1 - k * 0.07; motor.add(a);
      }
      motor.position.set(x, 0.36, 0);
      interior.add(motor);
      // cabos de alta tensão (laranja, como nos elétricos de verdade) da bateria ao motor
      for (const z of [-0.08, 0.08]) {
        const c = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x > 0 ? x1 : x0, 0.27, z * 3),
          new THREE.Vector3(x > 0 ? x1 + 0.12 : x0 - 0.12, 0.33, z * 2),
          new THREE.Vector3(x + (x > 0 ? -0.14 : 0.14), 0.42, z),
        ]);
        interior.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.014, 8), cabo));
      }
    }
    // fantasma da carroceria: só o contorno (fresnel) do que a lâmina já abriu, com a linha do corte acesa
    const fantasma = new THREE.Mesh(corpoGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...raioX, uCor: { value: new THREE.Color('#bfe3dc') }, uLuz: { value: new THREE.Color('#ff6a3d').multiplyScalar(3) } },
      vertexShader: `varying vec3 vLoc; varying vec3 vN; varying vec3 vV;
        void main(){ vLoc = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vLoc; varying vec3 vN; varying vec3 vV; uniform float uCorte; uniform vec3 uCor, uLuz;
        void main(){ if (vLoc.x <= uCorte) discard;
          float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.);
          float corte = exp(-abs(vLoc.x - uCorte) * 40.);
          gl_FragColor = vec4(uCor * f * .55 + uLuz * corte, 1.); }`,
    }));
    fantasma.renderOrder = 2;
    interior.add(fantasma);
  }
  const pintura = new THREE.MeshPhysicalMaterial({
    color: '#e8532f', metalness: 0.3, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide,
  });
  pintura.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, tinta);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLoc;\nvarying float vLado;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;\nvLado = abs(normal.z);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLoc;
varying float vLado;
uniform vec3 uCorA, uCorB;
uniform float uFrente;`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
// caixas de roda: furo onde a superfície olha para o lado; por dentro a carroceria é escura
float dD = length(vLoc.xy - vec2(${xDe(RODA.uD).toFixed(4)}, ${RODA.y.toFixed(3)}));
float dT = length(vLoc.xy - vec2(${xDe(RODA.uT).toFixed(4)}, ${RODA.y.toFixed(3)}));
if (min(dD, dT) < ${RODA.arco.toFixed(3)} && abs(vLoc.z) > 0.55 && vLado > 0.4) discard;
vec3 corP = mix(uCorA, uCorB, smoothstep(uFrente - 0.04, uFrente + 0.04, vLoc.x));
// saia e difusor em preto brilhante: aterra o carro e afina a lateral
corP = mix(corP, vec3(0.018), smoothstep(0.29, 0.25, vLoc.y));
vec4 diffuseColor = vec4( gl_FrontFacing ? corP : vec3(0.012), opacity );`);
  };

  const corpo = new THREE.Mesh(
    superficie(220, 120, (a, b, p) => ponto(uDe(a), b * Math.PI * 2, p)),
    pintura,
  );
  grupo.add(corpo);

  // tampas das pontas: nariz e painel traseiro (Kamm), em leque a partir do centro da seção
  const tampa = (u, sinal) => {
    const n = 120, pos = [], idx = [], p = [0, 0, 0];
    ponto(u, Math.PI / 2, p); const yT = p[1]; ponto(u, -Math.PI / 2, p);
    pos.push(xDe(u), (yT + p[1]) / 2, 0);
    for (let j = 0; j <= n; j++) { ponto(u, j / n * Math.PI * 2, p); pos.push(...p); }
    // visto de +x, θ crescente gira no sentido horário: a ordem é invertida no nariz para a face olhar para fora
    for (let j = 1; j <= n; j++) sinal > 0 ? idx.push(0, j + 1, j) : idx.push(0, j, j + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, pintura);
  };
  grupo.add(tampa(0, 1), tampa(1, -1));

  // vidro: a faixa acima da linha da janela, 3 mm para fora da pintura
  const vidroMat = new THREE.MeshPhysicalMaterial({ color: '#05090a', metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 });
  const vidro = new THREE.Mesh(superficie(90, 40, (a, b, p) => {
    const u = VIDRO[0] + (VIDRO[1] - VIDRO[0]) * a;
    const yb = teto(u) - Math.max(profVidro(u), 0.0005);
    const t0 = thetaNaAltura(u, yb);
    ponto(u, t0 + (Math.PI - 2 * t0) * b, p);
    p[1] += 0.003; p[2] *= 1.004;
  }), vidroMat);
  grupo.add(vidro);

  // barras de luz que abraçam o nariz e a cauda
  const barra = (u0, du, y, sinal) => {
    const pts = [];
    for (let k = -1; k <= 1.0001; k += 0.05) {
      const u = u0 + du * k * k;
      pts.push(new THREE.Vector3(xDe(u) + sinal * 0.006, y, k * ladoNaAltura(u, y) * 0.99));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.011, 6, false);
  };
  const farol = new THREE.Mesh(barra(0.03, 0.05, 0.5, 1), new THREE.MeshBasicMaterial({ color: '#fff4e6', toneMapped: false }));
  const farolMat = farol.material;
  const lanternaMat = new THREE.MeshBasicMaterial({ color: '#ff4a2a', toneMapped: false });
  const lanterna = new THREE.Mesh(barra(1, 0, 0.64, -1), lanternaMat);
  // boca de ar: faixa preta brilhante logo abaixo do farol
  const boca = new THREE.Mesh(barra(0.035, 0.06, 0.33, 1).scale(1, 2.6, 1), new THREE.MeshPhysicalMaterial({ color: '#030405', roughness: 0.15, clearcoat: 1 }));
  boca.geometry.translate(0, 0.33 - 0.33 * 2.6, 0);
  grupo.add(farol, lanterna, boca);

  // rodas: pneu em torno, aro turbina escuro, cubo
  const pneu = new THREE.LatheGeometry((() => {
    const pts = [], r = RODA.r, w = RODA.larg / 2;
    for (let i = 0; i <= 16; i++) {
      const a = -Math.PI / 2 + Math.PI * i / 16;
      pts.push(new THREE.Vector2(r - 0.07 + 0.07 * Math.cos(a) * 1.0, w * Math.sin(a)));
    }
    return pts;
  })(), 48);
  pneu.rotateX(Math.PI / 2);
  const pneuMat = new THREE.MeshStandardMaterial({ color: '#0b0d0e', roughness: 0.85 });
  const aroMat = new THREE.MeshPhysicalMaterial({ color: '#2a2e31', metalness: 0.9, roughness: 0.28, clearcoat: 0.6 });
  const aro = new THREE.Group();
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(RODA.r - 0.07, RODA.r - 0.07, 0.02, 40).rotateX(Math.PI / 2), aroMat);
  aro.add(disco);
  for (let k = 0; k < 10; k++) {
    const pa = new THREE.Mesh(new THREE.BoxGeometry(0.035, RODA.r - 0.12, 0.03), aroMat);
    pa.geometry.translate(0, (RODA.r - 0.12) / 2 + 0.05, 0);
    pa.rotation.z = k * Math.PI / 5;
    aro.add(pa);
  }
  const rodas = [];
  for (const uw of [RODA.uD, RODA.uT]) for (const s of [1, -1]) {
    const r = new THREE.Group();
    r.add(new THREE.Mesh(pneu, pneuMat));
    const a = aro.clone(); a.position.z = s * (RODA.larg / 2 - 0.02); a.scale.z = s;
    r.add(a);
    r.position.set(xDe(uw), RODA.y, s * RODA.z);
    grupo.add(r); rodas.push(r);
  }

  // sombra de contato: degradê radial esticado no chão
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), rad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rad.addColorStop(0, 'rgba(0,0,0,.92)'); rad.addColorStop(0.55, 'rgba(0,0,0,.55)'); rad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rad; g.fillRect(0, 0, 128, 128);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.2, 2.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sombra.position.y = 0.002;
  grupo.add(sombra);

  const procedural = grupo.children.filter(o => o !== sombra);

  return {
    grupo, tinta, raioX, interior, sombraMat: sombra.material, mapa: null, rodas, lanternaMat, materiais: [pintura, vidroMat, pneuMat, aroMat],
    /** gira as rodas (rad); o modelo gerado tem as rodas fundidas, então só vale para o procedural */
    rola(a) { for (const r of rodas) r.rotation.z = -a; },
    /**
     * Troca o carro em código pelo modelo gerado (Tripo). A textura vem prata e preta: o que é claro
     * vira pintura (e entra na frente de onda da troca de cor), o que é escuro fica vidro, pneu e friso.
     */
    usaModelo(cenaGltf) {
      const caixa = new THREE.Box3().setFromObject(cenaGltf), tam = caixa.getSize(new THREE.Vector3());
      const centro = caixa.getCenter(new THREE.Vector3());
      // tudo assado no espaço do grupo: nariz em +x, comprimento L, altura de cota, rodas no chão
      const k = L / Math.max(tam.x, tam.z), ky = MODELO.alturaM / tam.y;
      const M = new THREE.Matrix4()
        .makeTranslation(0, MODELO.alturaM / 2, 0)
        .multiply(new THREE.Matrix4().makeScale(k, ky, k))
        .multiply(new THREE.Matrix4().makeRotationY(tam.z > tam.x ? MODELO.giro : 0))
        .multiply(new THREE.Matrix4().makeTranslation(-centro.x, -centro.y, -centro.z));
      let malha;
      cenaGltf.updateMatrixWorld(true);
      cenaGltf.traverse(o => { if (o.isMesh && !malha) malha = o; });
      const g0 = malha.geometry.toNonIndexed();
      const g = new THREE.BufferGeometry();
      for (const nome of ['position', 'normal', 'uv']) {
        const at = g0.getAttribute(nome), n = at.itemSize, arr = new Float32Array(at.count * n);
        for (let i = 0; i < at.count; i++) for (let j = 0; j < n; j++) arr[i * n + j] = at.getComponent(i, j);
        g.setAttribute(nome, new THREE.BufferAttribute(arr, n));
      }
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, malha.matrixWorld));

      // rodas: centro x pelo que toca o chão (só pneu chega a y≈0); raio ajustado em MODELO.roda
      const P = g.getAttribute('position').array, nV = P.length / 3;
      const toque = { d: [], t: [] };
      for (let i = 0; i < nV; i++) if (P[i * 3 + 1] < 0.03) (P[i * 3] > 0 ? toque.d : toque.t).push(P[i * 3]);
      const meio = xs => { let a = Infinity, b = -Infinity; for (const x of xs) { if (x < a) a = x; if (x > b) b = x; } return (a + b) / 2; };
      const R = MODELO.roda, eixos = [toque.d.length ? meio(toque.d) : 1.45, toque.t.length ? meio(toque.t) : -1.4];
      const daRoda = (x, y, z) => {
        if (Math.abs(z) < MODELO.rodaZ || y > 2 * R + 0.02) return -1;
        for (let e = 0; e < 2; e++) if (Math.hypot(x - eixos[e], y - R) < R * 1.01) return e * 2 + (z > 0 ? 0 : 1);
        return -1;
      };
      // separa os triângulos: os quatro pneus/aros viram malhas próprias, com o eixo na origem
      const grupos = [[], [], [], [], []]; // 0..3 rodas, 4 carroceria
      for (let t = 0; t < nV / 3; t++) {
        let r = -2;
        for (let v = 0; v < 3; v++) {
          const i = (t * 3 + v) * 3, q = daRoda(P[i], P[i + 1], P[i + 2]);
          r = r === -2 ? q : (r === q ? r : -1);
        }
        grupos[r >= 0 ? r : 4].push(t);
      }
      const parte = tris => {
        const out = new THREE.BufferGeometry();
        for (const nome of ['position', 'normal', 'uv']) {
          const src = g.getAttribute(nome), n = src.itemSize, arr = new Float32Array(tris.length * 3 * n);
          tris.forEach((t, j) => arr.set(src.array.subarray(t * 3 * n, t * 3 * n + 3 * n), j * 3 * n));
          out.setAttribute(nome, new THREE.BufferAttribute(arr, n));
        }
        return out;
      };

      const mapa = malha.material.map;
      this.mapa = mapa;
      mapa.colorSpace = THREE.SRGBColorSpace;
      mapa.anisotropy = 8;
      // a textura da Tripo traz luz assada (manchas claras e azuladas): ela vira só máscara.
      // claro = pintura (cor uniforme, flocos metálicos sob verniz); escuro = vidro acima da cintura, plástico abaixo
      const m = new THREE.MeshPhysicalMaterial({ map: mapa, metalness: 0.55, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.02 });
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, tinta, raioX);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLoc;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = transformed;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
varying vec3 vLoc;
uniform vec3 uCorA, uCorB;
uniform float uFrente, uCorte;
float pinta, vidro;
vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
          .replace('void main() {', 'void main() {\n  if (vLoc.x > uCorte) discard; // corte do raio-x: a lâmina abre o carro')
          .replace('#include <map_fragment>', `#include <map_fragment>
float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
pinta = smoothstep(.045, .095, lum);
vidro = (1. - pinta) * smoothstep(.7, .78, vLoc.y);
vec3 cor = mix(uCorA, uCorB, smoothstep(uFrente - .04, uFrente + .04, vLoc.x));
vec3 tintaF = cor * (.93 + .1 * smoothstep(.3, .9, lum));
diffuseColor.rgb = mix(mix(vec3(.02), vec3(.004), vidro), tintaF, pinta);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.5, .03, vidro), roughnessFactor, pinta);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= pinta;')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
// flocos: cada grão de metal da tinta inclina a normal um pouco; o verniz por cima segue liso
normal = normalize(normal + pinta * .022 * (h3(floor(vLoc * 700.)) - .5));`);
      };
      // rodas: o claro da textura é aro (metal escovado), o escuro é pneu
      const mRoda = new THREE.MeshPhysicalMaterial({ map: mapa, metalness: 1, roughness: 0.3 });
      mRoda.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nfloat aro;')
          .replace('#include <map_fragment>', `#include <map_fragment>
float lr = dot(diffuseColor.rgb, vec3(.299, .587, .114));
aro = smoothstep(.12, .3, lr);
diffuseColor.rgb = mix(vec3(.018), vec3(.32, .33, .34) * (.6 + .6 * lr), aro);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.88, .26, aro);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = aro;');
      };

      for (const p of procedural) p.visible = false;
      const corpoM = new THREE.Mesh(parte(grupos[4]), m);
      grupo.add(corpoM);
      rodas.length = 0;
      for (let r = 0; r < 4; r++) {
        if (!grupos[r].length) continue;
        const gr = parte(grupos[r]), cx = eixos[r >> 1];
        gr.translate(-cx, -R, 0);
        const roda = new THREE.Mesh(gr, mRoda);
        roda.position.set(cx, R, 0);
        grupo.add(roda); rodas.push(roda);
        // sombra de contato de cada pneu: onde a borracha encosta, o chão escurece forte
        const marca = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.42).rotateX(-Math.PI / 2), sombra.material);
        marca.position.set(cx, 0.003, (r & 1 ? -1 : 1) * 0.8);
        grupo.add(marca);
      }

      // varreduras nos vértices (sem raycast, que custaria segundos em 200 mil triângulos)
      const B = corpoM.geometry.getAttribute('position').array, Nn = corpoM.geometry.getAttribute('normal').array;
      const passo = 0.1, x0 = -L / 2 - 0.05, tops = new Array(Math.ceil((L + 0.1) / passo) + 1).fill(0);
      for (let i = 0; i < B.length; i += 3) if (Math.abs(B[i + 2]) < 0.15) {
        const j = Math.round((B[i] - x0) / passo);
        if (j >= 0 && j < tops.length && B[i + 1] > tops[j]) tops[j] = B[i + 1];
      }
      let alto = 0; for (const t of tops) if (t > alto) alto = t;
      // barra de luz: em cada fatia de largura, o vértice mais à frente (ou atrás) na altura pedida
      const barra = (lado, y, cor, raio) => {
        const nz = 56, melhor = new Array(nz).fill(-1);
        for (let i = 0; i < B.length; i += 3) {
          if (Math.abs(B[i + 1] - y) > 0.03 || lado * B[i] < L / 2 - 0.45) continue;
          const j = Math.floor((B[i + 2] + 1.12) / 2.24 * nz);
          if (j >= 0 && j < nz && (melhor[j] < 0 || lado * B[i] > lado * B[melhor[j]])) melhor[j] = i;
        }
        const pts = [];
        for (const i of melhor) if (i >= 0) pts.push(new THREE.Vector3(B[i], y, B[i + 2]).addScaledVector(new THREE.Vector3(Nn[i], 0, Nn[i + 2]).normalize(), 0.012));
        if (pts.length < 6) return null;
        const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(1, -1)), 120, raio, 8), cor);
        grupo.add(tubo);
        return tubo;
      };
      barra(1, alto * MODELO.farolY, farol.material, 0.011);
      barra(-1, alto * MODELO.lanternaY, lanternaMat, 0.02);
      montaInterior(eixos, corpoM.geometry);
      return { perfil: x => { const i = Math.round((x - x0) / passo); return i < 0 || i >= tops.length ? 0 : tops[i]; }, eixos, R };
    },
  };
}
