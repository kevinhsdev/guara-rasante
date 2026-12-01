window.__rasante = true;
import { lenis, reduzido } from './motion/rolagem.js';
import { pose, capitulo } from './roteiro.js';
import { X0, xDe, RODA } from './gl/forma.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const html = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const troca = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // = --troca, aproximada

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) scrollTo(0, 0);
requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add('assentou')));

const palco = $('.palco');
// three num chunk próprio; se não chegar (rede, WebGL), o site fica no modo estático
const gl = await import('./gl/cena.js').then(m => m.criaCena($('.palco3d'))).catch(() => null);
if (import.meta.env.DEV) window.__gl = gl;
const estatico = reduzido() || !gl;
if (estatico) html.classList.add('estatico');
const mqEstreito = matchMedia('(max-width: 760px)');
const mqFino = matchMedia('(hover: hover) and (pointer: fine)');

const progresso = () => clamp((scrollY - palco.offsetTop) / (palco.offsetHeight - innerHeight));
const yDoProgresso = p => palco.offsetTop + p * (palco.offsetHeight - innerHeight);

// ---------- abertura: a lâmina acende conforme o que realmente carregou ----------
const linhaAb = $('.abertura__linha'), contaAb = $('.abertura__conta b');
let real = 0, mostrado = 0, tPronto = 0;
const t0 = performance.now();
const tarefas = [
  document.fonts.ready,
  // movimento reduzido: o quadro parado se refaz quando o modelo chega
  gl ? gl.compilar().then(() => { if (estatico) desenhaParado(); }).catch(() => {}) : Promise.resolve(),
  new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))),
];
tarefas.forEach(p => p.then(() => { real += 1 / tarefas.length; }));
if (lenis) lenis.stop();
(function boot() {
  const s = (performance.now() - t0) / 1000;
  const teto = s > 9 ? 1 : real; // teto de 9 s: ninguém fica preso na abertura
  mostrado += (Math.min(teto, s / 1.1) - mostrado) * 0.14;
  const fim = teto > 0.99 && s > 1.25;
  if (fim) mostrado = 1;
  linhaAb.style.setProperty('--p', mostrado.toFixed(3));
  contaAb.textContent = Math.round(mostrado * 100);
  if (fim) { html.classList.add('is-pronto'); tPronto = performance.now(); lenis?.start(); return; }
  requestAnimationFrame(boot);
})();

// ---------- ponteiro ----------
const mouse = { x: 0, y: 0, mexeu: false };
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; mouse.mexeu = true;
}, { passive: true });

// ---------- capítulos (texto por marco) ----------
const caps = Object.fromEntries($$('.cap').map(el => [el.dataset.cap, el]));
let ativo;
function acende(id) {
  if (!estatico && (!tPronto || performance.now() - tPronto < 600)) id = null;
  if (id === ativo) return;
  caps[ativo]?.classList.remove('is-ativo');
  caps[id]?.classList.add('is-ativo');
  if (caps[id]) for (const b of $$('[data-conta]', caps[id])) conta(b);
  ativo = id;
  $('.cotas').classList.toggle('is-ativo', id === 'linha');
  $('.pinos').classList.toggle('is-ativo', id === 'dentro');
  marcaSecao();
}
function conta(b) {
  const fim = +b.dataset.conta, dec = +(b.dataset.dec || 0), ini = performance.now();
  const fmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (estatico) { b.textContent = fmt(fim); return; }
  (function passo(agora) {
    const t = clamp((agora - ini - 300) / 1500), e = 1 - Math.pow(1 - t, 3);
    b.textContent = fmt(fim * e);
    if (t < 1) requestAnimationFrame(passo);
  })(ini);
}

// ---------- cotas da Linha: pontos do carro projetados na tela ----------
const COTAS = {
  comp: { a: [X0, -0.32, 1.1], b: [-X0, -0.32, 1.1], ponta: 'v' },
  eixo: { a: [xDe(RODA.uD), -0.1, 1.1], b: [xDe(RODA.uT), -0.1, 1.1], ponta: 'v' },
  alt: { a: [-X0 - 0.3, 0, 0], b: [-X0 - 0.3, 1.12, 0], ponta: 'h' },
};
const cotaEls = Object.fromEntries($$('.cotas [data-cota]').map(g => [g.dataset.cota, g]));
function desenhaCotas() {
  for (const [id, c] of Object.entries(COTAS)) {
    const g = cotaEls[id], [l, p1, p2] = $$('line', g), t = $('text', g);
    const a = gl.projeta(...c.a), b = gl.projeta(...c.b);
    const set = (el, x1, y1, x2, y2) => { el.setAttribute('x1', x1); el.setAttribute('y1', y1); el.setAttribute('x2', x2); el.setAttribute('y2', y2); };
    set(l, a[0], a[1], b[0], b[1]);
    if (c.ponta === 'v') { set(p1, a[0], a[1] - 6, a[0], a[1] + 6); set(p2, b[0], b[1] - 6, b[0], b[1] + 6); t.setAttribute('x', (a[0] + b[0]) / 2 - 40); t.setAttribute('y', a[1] - 10); }
    else { set(p1, a[0] - 6, a[1], a[0] + 6, a[1]); set(p2, b[0] - 6, b[1], b[0] + 6, b[1]); t.setAttribute('x', a[0] - 84); t.setAttribute('y', (a[1] + b[1]) / 2); }
  }
}

// ---------- pinos do Por dentro: presos à bateria e aos motores ----------
const pinoEls = Object.fromEntries($$('[data-pino]').map(el => [el.dataset.pino, el]));
function desenhaPinos() {
  const [xd, xt] = gl.eixos();
  const alvos = { bateria: [0.15, 0.32, 0.25], dianteiro: [xd, 0.55, 0], traseiro: [xt, 0.55, 0] };
  for (const [id, c] of Object.entries(alvos)) {
    const [x, y] = gl.projeta(...c);
    pinoEls[id].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
}

// ---------- pintura: a cor nova entra exatamente onde a lâmina passa ----------
let varrida = null; // { ini, hex }
function pinta(hex) {
  if (!gl) return;
  const T = gl.tinta;
  if (varrida) T.uCorA.value.copy(T.uCorB.value); // trocou no meio: assenta a anterior e muda o alvo
  T.uCorB.value.set(hex);
  if (estatico) { T.uCorA.value.set(hex); T.uFrente.value = 99; desenhaParado(); return; }
  varrida = { ini: performance.now() };
}

// ---------- o laço do palco ----------
let ultimo = performance.now();
const DUR_VARRE = 1.7;
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min((agora - ultimo) / 1000, 1 / 20); ultimo = agora;
  if (document.hidden) return;
  const p = progresso();
  acende(capitulo(p));
  if (scrollY > palco.offsetTop + palco.offsetHeight) return; // o papel cobre tudo: dorme
  const q = pose(p, mqEstreito.matches);
  const t = agora / 1000;
  // lâmina livre: o cursor segura a luz; no toque (ou mouse parado) ela varre sozinha
  const livre = mqFino.matches && mouse.mexeu ? mouse.x * 3.4 : Math.sin(t * 0.45) * 3.3;
  q.lamina = livre + (q.lamX - livre) * q.lamRol;
  q.mx = mqFino.matches ? mouse.x : 0; q.my = mqFino.matches ? mouse.y : 0;
  q.giro = 0;
  if (varrida) {
    const k = clamp((agora - varrida.ini) / 1000 / DUR_VARRE), x = 3.2 - 6.4 * troca(k);
    q.lamina = x; gl.tinta.uFrente.value = x;
    if (k >= 1) { gl.tinta.uCorA.value.copy(gl.tinta.uCorB.value); gl.tinta.uFrente.value = 99; varrida = null; }
  }
  // chegada: a lâmina entra pela direita depois da abertura
  if (tPronto) { const e = clamp((agora - tPronto) / 1600); if (e < 1) q.lamina = 6 - (6 - q.lamina) * (1 - Math.pow(1 - e, 3)); }
  else q.lamina = 8;
  gl.render(q, dt, t);
  if (ativo === 'linha') desenhaCotas();
  if (ativo === 'dentro') desenhaPinos();
}
function desenhaParado() {
  if (!gl) return;
  const q = pose(0, mqEstreito.matches);
  Object.assign(q, { lamina: 0.6, mx: 0, my: 0, giro: 0, ox: mqEstreito.matches ? 0 : 0.12 });
  gl.render(q, 0, 0);
}

addEventListener('resize', () => { gl?.medir(); if (estatico) desenhaParado(); posicionaLuz(); });

// ---------- nav: some ao descer, volta ao subir; luz da seção ----------
const nav = $('.nav');
let yAnt = scrollY, acumulado = 0;
addEventListener('scroll', () => {
  const dy = scrollY - yAnt; yAnt = scrollY;
  acumulado = Math.sign(dy) === Math.sign(acumulado) ? acumulado + dy : dy;
  const esconde = scrollY > 80 && acumulado > 12, mostra = acumulado < -24 || scrollY < 80;
  if (esconde && !nav.classList.contains('is-escondida')) { nav.classList.add('is-escondida'); nav.inert = true; }
  else if (mostra && nav.classList.contains('is-escondida')) { nav.classList.remove('is-escondida'); nav.inert = false; }
  marcaSecao();
}, { passive: true });

const luz = $('.nav__luz'), links = $$('.nav__trilho a');
let secao = null;
function marcaSecao() {
  let s = ['linha', 'vento', 'forca', 'dentro', 'cor'].includes(ativo) ? ativo : null;
  if ($('#reserva').getBoundingClientRect().top < innerHeight * 0.5) s = null;
  if (s === secao) return;
  secao = s; posicionaLuz();
}
function posicionaLuz() {
  const a = links.find(l => l.dataset.alvo === secao);
  links.forEach(l => l.classList.toggle('is-ativo', l === a));
  if (!a) { luz.style.opacity = 0; return; }
  luz.style.opacity = 1; luz.style.width = a.offsetWidth + 'px'; luz.style.transform = `translateX(${a.offsetLeft}px)`;
}

// ---------- folha do celular ----------
const folha = $('#folha'), botaoMenu = $('.nav__menu');
function fechaFolha(devolveFoco) {
  if (folha.hidden) return;
  folha.classList.add('is-saindo'); botaoMenu.setAttribute('aria-expanded', 'false');
  setTimeout(() => { folha.hidden = true; folha.classList.remove('is-saindo'); }, 420);
  if (devolveFoco) botaoMenu.focus();
}
botaoMenu.addEventListener('click', () => {
  if (!folha.hidden) return fechaFolha();
  folha.hidden = false; folha.classList.add('is-saindo'); botaoMenu.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => requestAnimationFrame(() => { folha.classList.remove('is-saindo'); $('a', folha).focus({ preventScroll: true }); }));
});
addEventListener('keydown', e => { if (e.key === 'Escape') fechaFolha(true); });

// ---------- âncoras: as do palco viram progresso ----------
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1), alvo = id && document.getElementById(id);
  if (!alvo) return;
  e.preventDefault();
  fechaFolha();
  const y = !estatico && alvo.dataset.p ? yDoProgresso(+alvo.dataset.p) : id === 'topo' ? 0 : alvo.getBoundingClientRect().top + scrollY - (estatico ? 90 : 0);
  if (lenis) lenis.scrollTo(y, { duration: Math.min(2.2, 0.9 + Math.abs(y - scrollY) / innerHeight * 0.1) });
  else scrollTo({ top: y, behavior: estatico ? 'auto' : 'smooth' });
  const foco = alvo.closest('section, .cap') || alvo;
  foco.setAttribute('tabindex', '-1'); foco.focus({ preventScroll: true });
});

// ---------- cores: radiogroup que pinta o carro e segue até a reserva ----------
const botoesCor = $$('.cores [role=radio]'), selCor = $('#f-cor');
function escolhe(b, foca) {
  if (b.getAttribute('aria-checked') === 'true') return;
  botoesCor.forEach(x => { const sim = x === b; x.setAttribute('aria-checked', sim); x.tabIndex = sim ? 0 : -1; });
  if (foca) b.focus();
  const nome = b.dataset.cor, hex = b.dataset.hex;
  selCor.value = nome;
  grava('cor', nome);
  html.style.setProperty('--cor-escolhida', hex);
  pinta(hex);
}
botoesCor.forEach((b, i) => {
  b.tabIndex = i === 0 ? 0 : -1;
  b.addEventListener('click', () => escolhe(b));
  b.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let j = d ? (i + d + botoesCor.length) % botoesCor.length : e.key === 'Home' ? 0 : e.key === 'End' ? botoesCor.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault(); escolhe(botoesCor[j], true);
  });
});
selCor.addEventListener('change', () => {
  const b = botoesCor.find(x => x.dataset.cor === selCor.value);
  if (b) escolhe(b);
});

// ---------- reserva: quatro estados (foco, preenchido, erro, enviado) ----------
const form = $('.form'), ok = $('.form__ok');
const regras = {
  nome: v => v.trim().length >= 2 || 'Diga como podemos te chamar.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Esse e-mail parece incompleto.',
  cidade: v => v.trim().length >= 2 || 'Em que cidade você está?',
};
function valida(campo) {
  const r = regras[campo.name]?.(campo.value);
  const caixa = campo.closest('.campo'), erro = $('.campo__erro', caixa);
  const msg = r === true || r === undefined ? '' : r;
  caixa.classList.toggle('is-erro', !!msg);
  campo.setAttribute('aria-invalid', !!msg);
  if (msg) campo.setAttribute('aria-describedby', erro.id); else campo.removeAttribute('aria-describedby');
  erro.textContent = msg;
  return !msg;
}
form.addEventListener('focusout', e => { if (e.target.name in regras && e.target.value) valida(e.target); });
form.addEventListener('input', e => { if (e.target.closest('.is-erro')) valida(e.target); });
form.addEventListener('submit', e => {
  e.preventDefault();
  const campos = $$('input', form), ruins = campos.filter(c => !valida(c));
  if (ruins.length) { ruins[0].focus(); return; }
  const nome = form.nome.value.trim().split(/\s+/)[0];
  ok.hidden = false;
  ok.innerHTML = '';
  const b = document.createElement('b'); b.textContent = `Placa ${placaNum()} gravada, ${nome}.`;
  ok.append(b, ` Seu Rasante ${form.cor.value} está na fila da primeira série. (Estudo de site: nada foi enviado.)`);
  $('button[type=submit]', form).setAttribute('aria-disabled', 'true');
  placa.classList.remove('is-gravando'); void placa.offsetWidth;
  placa.classList.add('is-gravando', 'is-reservado');
});

// ---------- placa de chassi: cada letra entra gravada; o número sai do nome ----------
const placa = $('.placa'), metal = $('.placa__metal');
const campoPlaca = id => $(`[data-placa="${id}"]`);
const padrao = { nome: 'Seu nome', cidade: 'Sua cidade' };
function placaNum() { // número provisório e estável para o mesmo nome (1 a 300)
  const n = form.nome.value.trim().toLowerCase();
  if (!n) return '···';
  let h = 7; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return String(1 + h % 300).padStart(3, '0');
}
function grava(id, texto) {
  const el = campoPlaca(id);
  if (!el || el.textContent === texto) return;
  el.textContent = texto;
  if (estatico) return;
  el.classList.remove('grava'); void el.offsetWidth; el.classList.add('grava');
}
form.addEventListener('input', e => {
  const c = e.target;
  if (c.name in padrao) grava(c.name, c.value.trim() || padrao[c.name]);
  if (c.name === 'nome') { const n = placaNum(); grava('num', n); grava('vin', `GRA RS1 27 ${n === '···' ? '·····' : 'B' + n + 'X'}`); }
});
// o metal inclina e o brilho corre com o cursor
if (!estatico && mqFino.matches) {
  placa.addEventListener('pointermove', e => {
    const r = metal.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    metal.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); metal.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    metal.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`); metal.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`);
  });
  placa.addEventListener('pointerleave', () => { metal.style.setProperty('--rx', '0deg'); metal.style.setProperty('--ry', '0deg'); });
  const rodape = $('.rodape');
  rodape.addEventListener('pointermove', e => rodape.style.setProperty('--lx', `${(e.clientX / innerWidth * 100).toFixed(1)}%`));
}

// ---------- entradas fora do palco ----------
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('is-visto'); io.unobserve(e.target);
}), { rootMargin: '0px 0px -12% 0px' });
$$('.revela').forEach(el => io.observe(el));

// partida por último: tudo o que acende() usa já existe
if (!estatico) requestAnimationFrame(quadro);
else { desenhaParado(); acende(null); }
