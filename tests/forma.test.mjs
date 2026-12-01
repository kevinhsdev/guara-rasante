// A curva monótona não pode ondular entre os pontos (senão o teto do carro ganha calombos),
// e o roteiro precisa devolver pose válida em qualquer ponto, inclusive fora de 0..1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { curva, teto, base, largura } from '../src/gl/forma.js';
import { pose, capitulo } from '../src/roteiro.js';

test('curva passa pelos pontos e não ultrapassa vizinhos monótonos', () => {
  const f = curva([[0, 0], [0.5, 1], [1, 1]]);
  assert.equal(f(0), 0); assert.equal(f(0.5), 1); assert.equal(f(1), 1);
  for (let u = 0.5; u <= 1; u += 0.01) assert.ok(f(u) <= 1 + 1e-9, `ondulou em ${u}`);
});

test('a carroceria fecha: teto acima da base em todo o comprimento', () => {
  for (let u = 0; u <= 1; u += 0.01) {
    assert.ok(teto(u) > base(u) + 0.05, `teto encostou na base em ${u}`);
    assert.ok(largura(u) > 0.2);
  }
});

test('pose sem NaN de -0.5 a 1.5, e capítulos de texto não se sobrepõem', () => {
  for (let p = -0.5; p <= 1.5; p += 0.01) for (const estreito of [false, true]) {
    const q = pose(p, estreito);
    for (const v of [...q.cam, ...q.alvo, q.fov, q.ox, q.oy, q.lamX, q.corte]) assert.ok(Number.isFinite(v), `NaN em p=${p}`);
  }
  assert.equal(capitulo(0), 'topo'); assert.equal(capitulo(0.25), 'linha'); assert.equal(capitulo(0.12), null);
  assert.equal(capitulo(0.75), 'dentro');
  // o raio-x abre só no capítulo Por dentro e fecha antes da Cor
  assert.equal(pose(0.5).corte, 99); assert.ok(pose(0.78).corte < -2); assert.ok(pose(0.9).corte > 2);
});
