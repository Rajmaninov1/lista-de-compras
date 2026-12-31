// Perfil de las personas: edad en años, calculadora de kcal, objetivo de peso, embarazo o lactancia,
// niños y adolescentes, y meta de proteína por peso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarHogar, claveHogar } from '../public/js/core/household.js';
import { kcalSugeridas, admiteObjetivo } from '../public/js/core/calorias.js';
import { umbrales } from '../public/js/core/thresholds.js';
import { aporteSuplementos, nutrientesDia } from '../public/js/core/nutrition.js';
import { porcionesComida, factorProteina } from '../public/js/core/portions.js';
import { semanaInicial, DIAS } from '../public/js/core/menu.js';
import { diaValido } from '../public/js/core/compat.js';
import { notaPersona } from '../public/js/core/score.js';

const persona = (x) => validarHogar([{ suplementos: false, kcal: 1900, genero: 'H', ...x }])[0];

test('la edad en años fija el grupo de metas; sin ella se conserva el grupo guardado', () => {
  assert.equal(persona({ anios: 7 }).edad, '4-8');
  assert.equal(persona({ anios: 16 }).edad, '14-18');
  assert.equal(persona({ anios: 60, edad: '19-50' }).edad, '51-70');
  assert.equal(persona({ edad: '71+' }).edad, '71+');
  assert.equal(persona({ anios: 2 }).anios, null, 'menos de 4 años no se admite');
  assert.equal(persona({ peso: 500 }).peso, null);
  assert.equal(persona({ peso: 72.46 }).peso, 72.5);
});

test('embarazo y lactancia: solo mujeres de 14 a 50 años; sin objetivo de bajar o subir', () => {
  assert.equal(persona({ genero: 'H', estado: 'lactancia' }).estado, null);
  assert.equal(persona({ genero: 'M', anios: 55, estado: 'embarazo2' }).estado, null);
  const e = persona({ genero: 'M', anios: 30, estado: 'embarazo2', objetivo: 'bajar' });
  assert.equal(e.estado, 'embarazo2');
  assert.equal(e.objetivo, 'mantener');
  assert.equal(persona({ anios: 12, objetivo: 'bajar' }).objetivo, 'mantener', 'niños sin objetivo de peso');
  assert.ok(admiteObjetivo(persona({ anios: 40 })));
});

test('calculadora: Mifflin-St Jeor en adultos, IOM en niños, embarazo y objetivo', () => {
  assert.equal(kcalSugeridas(persona({})), null, 'faltan datos');
  // Hombre, 55 años, 80 kg, 178 cm, ligera: (800 + 1.112,5 − 275 + 5) × 1,375 = 2.258 → 2.250.
  assert.equal(kcalSugeridas(persona({ anios: 55, peso: 80, estatura: 178 })).kcal, 2250);
  // Mujer, 30 años, 60 kg, 165 cm, moderada: (600 + 1.031,25 − 150 − 161) × 1,55 = 2.047 → 2.050.
  const m = { genero: 'M', anios: 30, peso: 60, estatura: 165, actividad: 'moderada' };
  assert.equal(kcalSugeridas(persona(m)).kcal, 2050);
  assert.equal(kcalSugeridas(persona({ ...m, estado: 'embarazo3' })).kcal, 2500, '+452 kcal');
  assert.equal(kcalSugeridas(persona({ ...m, objetivo: 'bajar' })).kcal, 1750, '−15 %');
  // Niño de 7 años, 24 kg, 122 cm, poco activo: 88,5 − 433,3 + 1,13 × (640,8 + 1.101,66) + 20 = 1.644 → 1.650.
  assert.equal(kcalSugeridas(persona({ anios: 7, peso: 24, estatura: 122 })).kcal, 1650);
});

test('metas por perfil: niños, embarazo y lactancia', () => {
  const nino = umbrales(persona({ anios: 7, kcal: 1400 })).min;
  assert.ok(Math.abs(nino.calcio - 900) < 1e-9 && Math.abs(nino.vitC - 22.5) < 1e-9);
  const adolescente = umbrales(persona({ anios: 15, kcal: 2400 })).min;
  assert.ok(Math.abs(adolescente.calcio - 1170) < 1e-9);
  const emb = umbrales(persona({ genero: 'M', anios: 30, kcal: 1800, estado: 'embarazo1' })).min;
  assert.ok(Math.abs(emb.hierro - 24.3) < 1e-9 && Math.abs(emb.folato - 540) < 1e-9);
  const ap = aporteSuplementos(persona({ genero: 'M', anios: 30, estado: 'lactancia' }));
  assert.equal(ap.folato, 680, 'ácido fólico del prenatal');
  assert.equal(ap.hierro, 0, 'sin hierro supuesto');
});

test('proteína por peso: sube la meta, la regla y los proteicos', () => {
  const base = persona({ genero: 'M', kcal: 1600, anios: 30, peso: 65 });
  const ent = persona({ genero: 'M', kcal: 1600, anios: 30, peso: 65, protPorKg: 2 });
  assert.equal(factorProteina(base), 1);
  assert.ok(factorProteina(ent) > 1);
  // 130 g (2 g × 65 kg), sin pasar del 33 % de 1.600 kcal (132 g): regla dura al 90 %.
  assert.ok(Math.abs(umbrales(ent).min.prot - 117) < 1e-9);
  assert.notEqual(claveHogar([base]), claveHogar([ent]));
  const day = semanaInicial('variado').lun;
  const prot = (p) => porcionesComida('cena', day, 'lun', p).filter((x) => ['pechuga', 'huevo', 'yogur_griego', 'bebida_proteica', 'proteina_vegetal'].includes(x.food)).reduce((s, x) => s + x.g, 0);
  assert.ok(prot(ent) >= prot(base));
  const v = nutrientesDia(day, 'lun', ent);
  assert.ok(notaPersona(v, ent).nota <= notaPersona(v, base).nota + 1e-9, 'la meta más alta no sube la nota con la misma comida');
});

test('los menús iniciales sirven para niños, adolescentes, embarazo, lactancia y quien entrena', () => {
  const casos = [
    { genero: 'H', kcal: 1400, anios: 7 }, { genero: 'M', kcal: 1700, anios: 11 }, { genero: 'H', kcal: 2600, anios: 16 },
    { genero: 'M', kcal: 2000, anios: 30, estado: 'embarazo2' }, { genero: 'M', kcal: 1900, anios: 30, estado: 'lactancia' },
    { genero: 'H', kcal: 2400, anios: 30, peso: 80, protPorKg: 2 },
  ];
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const s = semanaInicial(modo);
    for (const c of casos) {
      const p = persona(c);
      for (const d of DIAS) assert.ok(diaValido(s[d], d, [p]), `${modo} ${d} ${JSON.stringify(c)}`);
    }
  }
});

test('creatina: apagada por defecto y nunca en menores de 18 años', async () => {
  const { HOGAR_POR_DEFECTO, personaPorDefecto } = await import('../public/js/core/household.js');
  const S = await import('../public/js/core/state.js');
  assert.ok(HOGAR_POR_DEFECTO.every((p) => !p.suplementos), 'el hogar de ejemplo no trae creatina');
  assert.equal(personaPorDefecto('H').suplementos, false);
  assert.equal(validarHogar([{ genero: 'H', kcal: 1900 }])[0].suplementos, false, 'sin el dato, no se asume');
  assert.equal(persona({ suplementos: true, anios: 15 }).suplementos, false, 'menor de 18: se apaga');
  assert.equal(persona({ suplementos: true, anios: 30 }).suplementos, true);
  // Poner una edad menor en Ajustes la apaga
  let st = { config: { personas: [persona({ id: 'a', suplementos: true })] } };
  st = S.actualizarPersona(st, st.config.personas[0].id, { anios: 12 });
  assert.equal(st.config.personas[0].suplementos, false);
});

test('calorías de referencia para niños y adolescentes sin peso ni estatura', async () => {
  const { kcalReferencia } = await import('../public/js/core/calorias.js');
  assert.equal(kcalReferencia({ genero: 'H', anios: 30 }), null, 'adultos: no');
  const n = (g, a) => kcalReferencia({ genero: g, anios: a, actividad: 'ligera', objetivo: 'mantener' });
  assert.ok(n('H', 6) >= 1300 && n('H', 6) <= 1700, `niño de 6: ${n('H', 6)}`);
  assert.ok(n('M', 16) >= 1800 && n('M', 16) <= 2300, `adolescente de 16: ${n('M', 16)}`);
  for (const g of ['H', 'M']) for (let a = 5; a <= 18; a++) assert.ok(n(g, a) >= n(g, a - 1) - 100, `crece con la edad (${g} ${a})`);
});
