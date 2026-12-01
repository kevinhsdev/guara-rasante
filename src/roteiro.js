// Roteiro de câmera do palco: função pura p (0..1 do palco) → pose. Sem estado: rolar rápido,
// voltar ou pular por âncora sempre dá o quadro certo. Cada capítulo tem pose de chegada e de saída
// iguais (a câmera assenta) e as passagens usam smootherstep.
// lamRol: peso da lâmina presa à rolagem (1 no capítulo Linha, onde rolar é passar a luz).

const K = [
  //  p      câmera            alvo            fov  vento traseira lamRol luz
  { p: 0,    cam: [6.0, 1.05, 7.0], alvo: [0, .5, 0],  fov: 30, vento: 0, traseira: 0, lamRol: 0, luz: 1 },
  { p: .07,  cam: [6.0, 1.05, 7.0], alvo: [0, .5, 0],  fov: 30, vento: 0, traseira: 0, lamRol: 0, luz: 1 },
  { p: .13,  cam: [0, .62, 9.4],    alvo: [0, .55, 0], fov: 30, vento: 0, traseira: 0, lamRol: 1, luz: 1 },
  { p: .28,  cam: [0, .62, 9.4],    alvo: [0, .55, 0], fov: 30, vento: 0, traseira: 0, lamRol: 1, luz: 1 },
  { p: .34,  cam: [-1.2, 1.8, 9.6], alvo: [0, .5, 0],  fov: 32, vento: 1, traseira: 0, lamRol: 0, luz: .7 },
  { p: .46,  cam: [-1.2, 1.8, 9.6], alvo: [0, .5, 0],  fov: 32, vento: 1, traseira: 0, lamRol: 0, luz: .7 },
  { p: .52,  cam: [-5.6, .5, 3.4],  alvo: [0, .55, 0], fov: 30, vento: 0, traseira: 1, lamRol: 0, luz: .8 },
  { p: .61,  cam: [-5.6, .5, 3.4],  alvo: [0, .55, 0], fov: 30, vento: 0, traseira: 1, lamRol: 0, luz: .8 },
  { p: .67,  cam: [3.2, 4.6, 5.6],  alvo: [0, .3, 0],  fov: 30, vento: 0, traseira: 0, lamRol: 1, luz: .55 },
  { p: .80,  cam: [3.2, 4.6, 5.6],  alvo: [0, .3, 0],  fov: 30, vento: 0, traseira: 0, lamRol: 1, luz: .55 },
  { p: .86,  cam: [5.6, 3.7, 7.2],  alvo: [0, .35, 0], fov: 30, vento: 0, traseira: 0, lamRol: 0, luz: 1 },
  { p: 1,    cam: [5.6, 3.7, 7.2],  alvo: [0, .35, 0], fov: 30, vento: 0, traseira: 0, lamRol: 0, luz: 1 },
];
const LINHA = [.13, .28], DENTRO = [.67, .76, .80, .86]; // abre, aberto, fecha

// enquadramento por capítulo (deslocamento de lente em fração da tela): o carro dá lugar ao texto.
// [p onde a passagem começa, ox, oy]; a passagem dura 0,06.
const ENQ = {
  largo: [[0, .13, .03], [.07, 0, .06], [.28, .21, 0], [.46, .22, 0], [.61, .15, .02], [.80, .17, 0]],
  estreito: [[0, 0, -.13], [.07, 0, -.16], [.28, 0, -.16], [.46, 0, -.15], [.61, 0, -.17], [.80, 0, -.14]],
};

const suave = t => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

export function pose(p, estreito = false) {
  p = Math.min(Math.max(p, 0), 1);
  let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
  const a = K[i], b = K[i + 1], t = suave(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
  const q = {};
  for (const k of ['fov', 'vento', 'traseira', 'lamRol', 'luz']) q[k] = lerp(a[k], b[k], t);
  q.cam = a.cam.map((v, j) => lerp(v, b.cam[j], t));
  q.alvo = a.alvo.map((v, j) => lerp(v, b.alvo[j], t));
  const c01 = v => Math.min(1, Math.max(0, v));
  // na Linha a lâmina segue a rolagem de ponta a ponta (linear: é a mão de quem rola)
  q.lamX = lerp(3.6, -3.6, c01((p - LINHA[0]) / (LINHA[1] - LINHA[0])));
  // Por dentro: a lâmina vira plano de corte e abre o carro do nariz à cauda; na saída ele se fecha
  q.corte = 99;
  if (p > DENTRO[0] - 0.04 && p < DENTRO[3]) {
    const abre = suave(c01((p - DENTRO[0]) / (DENTRO[1] - DENTRO[0]))), fecha = suave(c01((p - DENTRO[2]) / (DENTRO[3] - DENTRO[2])));
    q.corte = lerp(lerp(2.6, -2.6, abre), 2.6, fecha);
    q.lamX = q.corte;
  }
  const E = estreito ? ENQ.estreito : ENQ.largo;
  let j = 0; while (j < E.length - 1 && p >= E[j + 1][0]) j++;
  const tt = j > 0 ? suave(Math.min(1, (p - E[j][0]) / 0.06)) : 1, ant = E[Math.max(0, j - 1)];
  q.ox = lerp(ant[1], E[j][1], tt); q.oy = lerp(ant[2], E[j][2], tt);
  return q;
}

/** qual capítulo de texto está ativo em p (o texto entra por marco, nunca por scrub) */
export function capitulo(p) {
  if (p < 0.05) return 'topo';
  if (p > 0.15 && p < 0.27) return 'linha';
  if (p > 0.36 && p < 0.45) return 'vento';
  if (p > 0.54 && p < 0.60) return 'forca';
  if (p > 0.70 && p < 0.79) return 'dentro';
  if (p > 0.88) return 'cor';
  return null;
}
