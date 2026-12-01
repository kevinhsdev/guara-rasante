// A forma do Rasante, só matemática (sem three), para o 3D e para o teste.
// Eixos: x ao longo do carro (nariz em +X0), y para cima, z na largura. Medidas em metros.
// u vai de 0 (nariz) a 1 (cauda); cada seção é uma superelipse entre a base e o teto.

/** interpolação cúbica monótona (Fritsch-Carlson): passa pelos pontos e nunca ondula entre eles */
export function curva(pts) {
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return u => {
    if (u <= x[0]) return y[0];
    if (u >= x[n - 1]) return y[n - 1];
    let i = 0; while (u > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (u - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export const L = 4.6, X0 = L / 2;
export const RODA = { r: 0.37, y: 0.37, uD: 0.18, uT: 0.8, z: 0.82, larg: 0.28, arco: 0.45 };
export const xDe = u => X0 - u * L;

export const teto = curva([[0, .44], [.05, .55], [.22, .7], [.33, .84], [.45, 1.1], [.57, 1.12], [.77, .94], [.93, .83], [1, .76]]);
export const base = curva([[0, .3], [.05, .2], [.12, .16], [.88, .16], [.96, .24], [1, .38]]);
const larg0 = curva([[0, .3], [.05, .72], [.18, .96], [.5, .99], [.82, .98], [.95, .88], [1, .64]]);
const sino = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));
// para-lamas que incham sobre as rodas, como os ombros de uma ave
export const largura = u => larg0(u) + 0.055 * (sino(u, RODA.uD, 0.075) + sino(u, RODA.uT, 0.075));
// a cabine afina por cima (tumblehome), mais forte onde há vidro
const cabine = u => sino(u, 0.56, 0.2);
export const VIDRO = [0.28, 0.86];
export const profVidro = u => {
  const t = (u - VIDRO[0]) / (VIDRO[1] - VIDRO[0]);
  return t <= 0 || t >= 1 ? 0 : 0.34 * Math.pow(Math.sin(Math.PI * t), 0.5);
};
const NT = 2.1, NB = 3.2;
const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** ponto da carroceria em (u, θ); θ = 0 é o lado +z, π/2 o teto */
export function ponto(u, th, out = [0, 0, 0]) {
  const T = teto(u), B = base(u), W = largura(u);
  const yc = (T + B) / 2, H = (T - B) / 2;
  const c = Math.cos(th), s = Math.sin(th), n = s > 0 ? NT : NB;
  let z = W * pw(c, 2 / n);
  const y = yc + H * pw(s, 2 / n);
  if (s > 0) z *= 1 - (0.14 + 0.3 * cabine(u)) * s ** 3;
  // vinco de ombro: abaixo dele a lateral recua, e a lâmina desenha uma linha de luz no vinco
  const yS = yc + 0.12 * H;
  if (y < yS) z *= 1 - 0.08 * Math.pow((yS - y) / (yS - B), 0.85);
  const x = xDe(u);
  out[0] = x; out[1] = y; out[2] = z;
  return out;
}

/** θ em que a seção cruza a altura y pela metade de cima (para a linha da janela) */
export function thetaNaAltura(u, y) {
  const T = teto(u), B = base(u), yc = (T + B) / 2, H = (T - B) / 2;
  const k = Math.min(1, Math.max(0, (y - yc) / H));
  return Math.asin(Math.pow(k, NT / 2));
}

/** meia largura na altura y (metade de cima), para assentar faróis na superfície */
export function ladoNaAltura(u, y) {
  const th = thetaNaAltura(u, y);
  return ponto(u, th)[2];
}
