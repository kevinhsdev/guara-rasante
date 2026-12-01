// Estúdio escuro: o carro só aparece onde a lâmina de luz passa. Duas RectAreaLight (uma deitada
// por cima, uma em pé do lado da câmera) andam juntas no eixo do carro; o chão pega a mesma luz.
// No capítulo do vento entram a grade do túnel e os filetes de fumaça que contornam a forma.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { criaCarro } from './carro.js';
import { teto, base, xDe, X0 } from './forma.js';

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);

export function criaCena(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { return null; }
  if (!renderer.getContext()) return null;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  RectAreaLightUniformsLib.init();

  // celular ou toque: modelo de 126 mil triângulos, sem espelho no chão e sem bloom
  const leve = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const cena = new THREE.Scene();
  cena.background = new THREE.Color('#0a1416');
  // estúdio de reflexos: softboxes compridas no escuro. É o que desenha as linhas de luz na lataria
  const estudio = new THREE.Scene();
  estudio.background = new THREE.Color('#020405');
  const caixa = (w, h, k, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4ea').multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); estudio.add(m);
  };
  caixa(9, 0.9, 5, 0, 5, 0, Math.PI / 2, 0);          // faixa comprida no teto
  caixa(9, 0.35, 3, 0, 1.6, 5, 0, 0);                  // faixa lateral do lado da câmera
  caixa(9, 0.35, 1.6, 0, 2.4, -5, 0, 0);               // contra do outro lado
  caixa(2.4, 3, 1.2, -6, 2, 0, 0, Math.PI / 2);        // painel atrás da cauda
  caixa(1.2, 2, 0.8, 6, 1.5, 2.5, 0, Math.PI / 2);     // recorte frio no nariz
  const pm = new THREE.PMREMGenerator(renderer);
  cena.environment = pm.fromScene(estudio, 0.02).texture;
  cena.environmentIntensity = 0.55;
  pm.dispose();

  cena.fog = new THREE.Fog('#0a1416', 14, 34); // o chão some no escuro, sem linha de horizonte
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const carro = criaCarro();
  let eixos = [xDe(0.18), xDe(0.8)];
  cena.add(carro.grupo);
  // o modelo gerado (700 kB) troca o procedural quando chega; se falhar, o procedural fica
  const carregado = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(`${import.meta.env.BASE_URL}${leve ? 'rasante-leve' : 'rasante'}.glb`)
    .then(g => {
      const m = carro.usaModelo(g.scene); eixos = m.eixos; montaVento(u => m.perfil(xDe(u)));
      if (!leve) {
        reflexo = carro.grupo.clone(); reflexo.scale.y = -1;
        // no reflexo (14% por baixo do chão) não precisa de pintura física: cor chapada pela máscara e um degradê
        const barato = new THREE.MeshBasicMaterial({ map: carro.mapa });
        barato.onBeforeCompile = sh => {
          Object.assign(sh.uniforms, carro.tinta);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;\nuniform vec3 uCorA;')
            .replace('#include <map_fragment>', `#include <map_fragment>
float l = dot(diffuseColor.rgb, vec3(.299, .587, .114));
diffuseColor.rgb = mix(vec3(.01), uCorA * .55, smoothstep(.1, .2, l)) * (.35 + .65 * smoothstep(0., 1.1, vY));`);
        };
        reflexo.traverse(o => {
          if (!o.isMesh) return;
          if (o.material === carro.sombraMat) o.visible = false;
          else if (o.material.map === carro.mapa) o.material = barato;
        });
        cena.add(reflexo);
      }
    })
    .catch(e => console.warn('modelo do Rasante não carregou; fica o carro em código', e));

  // lâminas
  const quente = new THREE.Color('#fff1e2');
  const topo = new THREE.RectAreaLight(quente, 22, 0.16, 7);
  const lado = new THREE.RectAreaLight(quente, 14, 0.14, 2.4);
  cena.add(topo, lado);
  const posLamina = x => {
    topo.position.set(x, 2.7, 0.9); topo.lookAt(x, 0, 0.3);
    lado.position.set(x, 1.0, 4.2); lado.lookAt(x, 0.5, 0);
  };

  // chão: escuro, um pouco de brilho, pega a lâmina
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#0b1618', roughness: 0.82, metalness: 0, envMapIntensity: 0, transparent: !leve, opacity: 0.86 }));
  chao.position.y = 0.001;
  cena.add(chao);
  // chão encerado: uma cópia do carro de cabeça para baixo sob o chão translúcido (14%).
  // Um Reflector de verdade custava 1 s por quadro numa GPU integrada; isto custa um desenho a mais.
  let reflexo = null;

  // grade do túnel (shader): linhas que somem com a distância
  const grade = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uA: { value: 0 }, uCor: { value: new THREE.Color('#7fa29c') } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform float uA; uniform vec3 uCor;
      void main(){ vec2 g = abs(fract(vP*2.)-.5)/fwidth(vP*2.); float l = 1.-min(min(g.x,g.y),1.);
      float f = 1.-smoothstep(2.,11.,length(vP*vec2(.7,1.)));
      gl_FragColor = vec4(uCor, l*f*uA*.5); }`,
  }));
  grade.position.y = 0.003;
  cena.add(grade);

  // filetes de vento: linhas que passam por cima (e por baixo) da forma, com traço que corre
  const ventoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uCor: { value: new THREE.Color('#ff7a52') } },
    vertexShader: 'attribute float aS; attribute float aF; varying float vS; varying float vF; void main(){ vS=aS; vF=aF; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float vS; varying float vF; uniform float uT; uniform float uA; uniform vec3 uCor;
      void main(){ float d = fract(vS*3.2 - uT + vF); float tr = smoothstep(0.,.08,d)*(1.-smoothstep(.35,.9,d));
      float borda = smoothstep(0.,.12,vS)*(1.-smoothstep(.85,1.,vS));
      gl_FragColor = vec4(uCor, (.12 + .88*tr)*borda*uA*.55); }`,
  });
  const linhas = new THREE.Group();
  const N = 34, M = 160, xi = X0 + 2.2, xf = -X0 - 3.2;
  // tetoDe(u): altura do teto ao longo do carro; refeito quando o modelo chega
  function montaVento(tetoDe) {
    for (const l of [...linhas.children]) { l.geometry.dispose(); linhas.remove(l); }
    for (let k = 0; k < N; k++) {
      const zf = -0.6 + 1.2 * ((k * 0.618) % 1), alto = k % 6 !== 0;
      const y0 = alto ? 0.2 + 1.3 * ((k * 0.381) % 1) : 0.06 + 0.06 * ((k * 0.7) % 1);
      const pos = new Float32Array(M * 3), s = new Float32Array(M), f = new Float32Array(M).fill((k * 0.137) % 1);
      for (let i = 0; i < M; i++) {
        const t = i / (M - 1), x = xi + (xf - xi) * t, u = (X0 - x) / (2 * X0);
        // o perfil do teto, estendido: o ar sobe antes do nariz e desce devagar na esteira
        const tt = (u < 0 ? tetoDe(0) * Math.exp(u * 7) : u > 1 ? tetoDe(1) * Math.exp(-(u - 1) * 2.4) : tetoDe(u)) * (1 - 0.35 * zf * zf) + 0.05;
        let y;
        if (alto) { const k = 14; y = Math.log(Math.exp(k * y0) + Math.exp(k * tt)) / k; }
        else y = u > -0.05 && u < 1.05 ? Math.min(y0, base(clamp(u)) - 0.04) : y0;
        pos.set([x, y, zf], i * 3); s[i] = t;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
      g.setAttribute('aF', new THREE.BufferAttribute(f, 1));
      linhas.add(new THREE.Line(g, ventoMat));
    }
  }
  montaVento(teto);
  cena.add(linhas);

  // ---------- pós: bloom só no que passa de 1 (faróis, lanterna, barramentos, linha do corte) ----------
  let composer = null, dprMaxComp = 2;
  if (!leve) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    dprMaxComp = 1.5; // MSAA em meia-precisão fica caro acima disso
    composer.addPass(new RenderPass(cena, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 1.0));
    composer.addPass(new OutputPass());
  }

  // ---------- medidas ----------
  let W = 1, H = 1, dprMax = 2;
  function medir() {
    W = Math.max(1, canvas.clientWidth || innerWidth); H = Math.max(1, canvas.clientHeight || innerHeight);
    dprMax = matchMedia('(max-width: 760px)').matches ? 1.5 : composer ? dprMaxComp : 2;
    renderer.setPixelRatio(Math.min(devicePixelRatio, dprMax * qualidade));
    renderer.setSize(W, H, false);
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, H); }
    camera.aspect = W / H;
  }
  let qualidade = 1, lento = 0;
  medir();

  // ---------- estado suavizado ----------
  const s = { lam: 2, cam: new THREE.Vector3(5, 1.2, 5), alvo: new THREE.Vector3(0, 0.5, 0), mx: 0, my: 0, giro: 0, vento: 0, rodas: 0 };
  const v3 = new THREE.Vector3();
  let tVento = 0;

  function render(q, dt, tempo) {
    // a aba pode abrir escondida (tamanho 0): mede de novo quando o canvas ganha tamanho
    if (canvas.clientWidth && (canvas.clientWidth !== W || canvas.clientHeight !== H)) medir();
    // qualidade adaptativa: quadros acima de 24 ms por ~3 s descem um degrau de DPR
    if (dt > 0.024) lento += dt; else lento = Math.max(0, lento - dt * 0.5);
    if (lento > 3 && qualidade > 0.6) { qualidade -= 0.2; lento = 0; medir(); }
    // máquina fraca: primeiro sai o reflexo do chão, depois o bloom
    if (reflexo) reflexo.visible = qualidade > 0.85;
    if (composer && qualidade < 0.7) { composer.dispose(); composer = null; }

    const k = 1 - Math.exp(-4.5 * dt), kl = 1 - Math.exp(-6 * dt);
    s.cam.lerp(v3.fromArray(q.cam), dt ? k : 1);
    s.alvo.lerp(v3.fromArray(q.alvo), dt ? k : 1);
    s.lam += (q.lamina - s.lam) * (dt ? kl : 1);
    s.mx += (q.mx - s.mx) * k; s.my += (q.my - s.my) * k;
    s.giro += (q.giro - s.giro) * (dt ? k : 1);
    s.vento += (q.vento - s.vento) * (dt ? k : 1);

    // órbita curta do mouse em volta do alvo
    // tela em pé: a câmera recua para o carro caber na largura (o fov do three é vertical)
    const recuo = camera.aspect < 1.2 ? Math.max(1, 1.25 / camera.aspect) * 0.85 : 1;
    camera.position.copy(s.cam).sub(s.alvo).multiplyScalar(Math.max(1, recuo)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -s.mx * 0.12).add(s.alvo);
    camera.position.y += s.my * 0.18;
    camera.fov = q.fov; camera.updateProjectionMatrix();
    camera.setViewOffset(W, H, -q.ox * W, -q.oy * H, W, H);
    camera.lookAt(s.alvo);

    carro.grupo.rotation.y = s.giro;
    if (reflexo) { reflexo.rotation.y = s.giro; reflexo.children.forEach((c, i) => { c.rotation.copy(carro.grupo.children[i].rotation); }); }
    posLamina(s.lam);
    topo.intensity = 22 * q.luz; lado.intensity = 14 * q.luz;
    carro.lanternaMat.color.setRGB(1, 0.2, 0.08).multiplyScalar(0.45 + 0.9 * q.traseira);

    tVento += dt * (0.25 + s.vento * 0.9);
    ventoMat.uniforms.uT.value = tVento;
    ventoMat.uniforms.uA.value = s.vento;
    linhas.visible = s.vento > 0.01;
    grade.material.uniforms.uA.value = s.vento;
    grade.visible = s.vento > 0.01;
    s.rodas += dt * s.vento * 9; carro.rola(s.rodas);

    // raio-x: a lâmina vira plano de corte; a mecânica só existe enquanto o carro está aberto
    carro.raioX.uCorte.value = q.corte;
    carro.interior.visible = q.corte < 3;

    if (composer) composer.render(); else renderer.render(cena, camera);
  }

  /** onde um ponto do carro cai na tela, em px (para as cotas) */
  function projeta(x, y, z) {
    v3.set(x, y, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, carro.grupo.rotation.y).project(camera);
    return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H, v3.z];
  }

  return { debug: { cena, topo, lado, camera, renderer }, render, medir, projeta, tinta: carro.tinta, eixos: () => eixos, compilar: () => carregado.then(() => renderer.compileAsync ? renderer.compileAsync(cena, camera) : null) };
}
