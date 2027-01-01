// Opciones 1–3 sin suplementos: soya texturizada y legumbre en el almuerzo, el tazón con yogur griego y
// leche, y la cena salada caliente (tipo de cena).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setExclusiones } from '../public/js/data/exclusiones.js';
import { setHogarExclusiones } from '../public/js/core/exclusiones.js';
import {
  DIAS, semanaInicial, aplicarCambio, ranurasDe, tipoCena, cambiosRanura, defaultDay, nombreOpcion, etiquetaRanura,
} from '../public/js/core/menu.js';
import { diaValido, cambiosDe, toca } from '../public/js/core/compat.js';
import { HOGAR_POR_DEFECTO, validarHogar } from '../public/js/core/household.js';
import { generarLista } from '../public/js/core/shopping.js';
import { costosLista } from '../public/js/core/costs.js';
import { semanaNueva, validarSemana, heredarFijadas } from '../public/js/core/storage.js';
import { elegir } from '../public/js/core/state.js';
import { partesComida } from '../public/js/core/menu-lectura.js';
import { FOOD } from '../public/js/data/foods.js';
import { ITEM } from '../public/js/data/purchase.js';
import { PRECIO_G } from '../public/js/data/precios.js';
import { PREPARACION } from '../public/js/data/preparacion.js';
import { CENA, CENA_SALADA } from '../public/js/data/dinner.js';

const hogar = validarHogar(HOGAR_POR_DEFECTO.map((p) => ({ ...p, suplementos: false })));
after(() => { setExclusiones([]); setHogarExclusiones(null); });
const ranura = (plantilla, id) => plantilla.ranuras.find((r) => r.id === id);
const compra = (s) => costosLista(generarLista(s, hogar), {}).compra;

test('soya texturizada: alimento completo (nutrientes, compra, precio y preparación)', () => {
  const s = FOOD.soya;
  assert.ok(s && s.rol === 'proteico' && s.forma === 'cocido');
  assert.ok(s.por100.prot > 15 && s.por100.prot < 20, 'hidratada: ~17 g de proteína por 100 g');
  assert.ok(s.por100.hierro > 2 && s.por100.fibra > 4);
  assert.ok(ITEM.soya && PRECIO_G.soya > 0 && PREPARACION.soya);
});

test('sin suplementos: proteína vegetal en el almuerzo y semana más barata que con yogur en cada cena', () => {
  setHogarExclusiones(hogar);
  setExclusiones([]);
  const base = compra(semanaInicial('muy_economico'));
  setExclusiones(['suplementos']);
  const alm = cambiosRanura(ranurasDe('almuerzo', defaultDay('lun')).find((r) => r.id === 'proteina'), 'pechuga');
  for (const id of ['soya', 'soya_grande', 'lentejas_grande', 'frijoles_grande']) assert.ok(alm.includes(id), id);
  for (const modo of ['variado', 'economico', 'muy_economico']) {
    const s = semanaInicial(modo);
    assert.deepEqual(DIAS.filter((d) => !diaValido(s[d], d, hogar)), [], modo);
    if (modo === 'muy_economico') {
      assert.ok(DIAS.some((d) => /soya|_grande/.test(s[d].almuerzo.ranuras.proteina)), 'la proteína pasa al almuerzo');
      assert.ok(compra(s) < base * 1.12, `${Math.round(compra(s))} frente a ${Math.round(base)} con polvos`);
    }
  }
  setExclusiones([]);
});

test('sin suplementos sigue el tazón con leche y yogur griego (porción adicional)', () => {
  setExclusiones(['suplementos']);
  const d = defaultDay('lun');
  const prot = cambiosRanura(ranura(CENA, 'proteina'), d.cena.proteina);
  assert.ok(prot.includes('yogur_griego_extra') && prot.includes('sin_porcion') && !prot.includes('proteina_vegetal'));
  assert.ok(cambiosRanura(ranura(CENA, 'base'), 'yogur_griego').includes('leche'));
  setExclusiones([]);
  assert.ok(!cambiosRanura(ranura(CENA, 'proteina'), 'proteina_vegetal').includes('sin_porcion'), 'con polvos no se ofrece');
});

test('cena salada: el cambio de tipo pone sus ranuras con los valores por defecto y vuelve al tazón', () => {
  const d = defaultDay('lun');
  assert.equal(tipoCena(d), 'tazon');
  const s = aplicarCambio(d, { comida: 'cena', ranura: 'tipo', opcion: 'salada' });
  assert.equal(tipoCena(s), 'salada');
  assert.deepEqual(ranurasDe('cena', s).map((r) => r.id), CENA_SALADA.ranuras.map((r) => r.id));
  assert.equal(s.cena.proteina, 'frijoles');
  assert.equal(nombreOpcion('cena', s, 'tipo', 'salada'), 'Salada caliente');
  assert.equal(etiquetaRanura('cena', s, 'tipo'), 'Tipo de cena');
  assert.equal(partesComida('cena', s)[0].ranura, 'proteina', 'la proteína va primero');
  assert.ok(cambiosDe(s).some((c) => c.ranura === 'tipo' && c.opcion === 'tazon'));
  assert.ok(!cambiosDe(s, { conTipo: false }).some((c) => c.ranura === 'tipo'));
  assert.ok(toca({ comida: 'cena', ranura: 'tipo', opcion: 'tazon' }, ['cena.fruta']), 'un pin de la cena protege el tipo');
  const t = aplicarCambio(s, { comida: 'cena', ranura: 'tipo', opcion: 'tazon' });
  assert.deepEqual(t.cena, d.cena);
});

test('cena salada: se guarda, se valida y el pin del tipo pasa a la semana siguiente', () => {
  let st = { semana: semanaNueva('2026-W01'), config: { personas: hogar } };
  st = elegir(st, 'mar', { comida: 'cena', ranura: 'tipo', opcion: 'salada' });
  st = elegir(st, 'mar', { comida: 'cena', ranura: 'proteina', opcion: 'soya' });
  assert.deepEqual(st.semana.fijadas.mar.sort(), ['cena.proteina', 'cena.tipo']);
  const v = validarSemana(JSON.parse(JSON.stringify(st.semana)), '2026-W01');
  assert.equal(v.dias.mar.cena.tipo, 'salada');
  assert.equal(v.dias.mar.cena.proteina, 'soya');
  // Opción desconocida: toma la de la cena salada por defecto, no la del tazón.
  const raro = JSON.parse(JSON.stringify(st.semana));
  raro.dias.mar.cena.pan = 'no_existe';
  assert.equal(validarSemana(raro, '2026-W01').dias.mar.cena.pan, ranura(CENA_SALADA, 'pan').porDefecto);
  const sig = heredarFijadas(semanaNueva('2026-W02'), st.semana);
  assert.equal(sig.dias.mar.cena.tipo, 'salada');
  assert.equal(sig.dias.mar.cena.proteina, 'soya');
  // Volver al tazón quita los pines de las ranuras de la salada.
  st = elegir(st, 'mar', { comida: 'cena', ranura: 'tipo', opcion: 'tazon' });
  assert.deepEqual(st.semana.fijadas.mar, ['cena.tipo']);
  assert.equal(st.semana.dias.mar.cena.tipo, undefined);
});

test('sin lácteos ni suplementos, la reparación puede elegir la cena salada', () => {
  setHogarExclusiones(hogar);
  setExclusiones(['suplementos', 'lacteos']);
  const s = semanaInicial('variado');
  const saladas = DIAS.filter((d) => tipoCena(s[d]) === 'salada');
  assert.ok(saladas.length > 0);
  // Es la combinación más difícil: no todos los días alcanzan a cumplir (lo dice el aviso del día).
  assert.ok(DIAS.filter((d) => diaValido(s[d], d, hogar)).length >= 5);
  setExclusiones([]);
});

test('cenas del hogar: salada martes, jueves y sábado; lo fijado se respeta; todos los días cumplen', async () => {
  const { setCenas: setCenasEstado } = await import('../public/js/core/state.js');
  const { setCenas, nombreComida } = await import('../public/js/core/menu.js');
  setHogarExclusiones(hogar);
  setExclusiones([]);
  let st = { config: { personas: hogar, menuInicial: 'variado', reparto: { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 }, exclusiones: [] }, semana: semanaNueva('2026-W01'), prefs: {} };
  st = { ...st, semana: { ...st.semana, fijadas: { ...st.semana.fijadas, jue: ['cena.fruta'] } } };
  st = setCenasEstado(st, 'algunas');
  assert.equal(st.config.cenas, 'algunas');
  assert.deepEqual(DIAS.filter((d) => tipoCena(st.semana.dias[d]) === 'salada'), ['mar', 'sab'], 'el jueves tiene la cena fijada');
  for (const d of DIAS) assert.ok(diaValido(st.semana.dias[d], d, hogar), d);
  assert.equal(nombreComida('cena', st.semana.dias.mar), 'Cena salada');
  assert.equal(nombreComida('cena', st.semana.dias.lun), 'Cena');
  // El menú inicial (semanas nuevas) también trae la cena preferida, y cumple.
  setCenas('salada');
  const s = semanaInicial('muy_economico');
  assert.ok(DIAS.every((d) => tipoCena(s[d]) === 'salada' && diaValido(s[d], d, hogar)));
  setCenas('tazon');
  assert.ok(DIAS.every((d) => tipoCena(semanaInicial('variado')[d]) === 'tazon'));
});

test('porciones servibles: la arepa de la cena salada no baja de media arepa', async () => {
  const { porcionesComida, MINIMO_UNIDAD } = await import('../public/js/core/portions.js');
  const nina = validarHogar([{ genero: 'M', kcal: 1230, suplementos: false }])[0];
  const d = aplicarCambio(defaultDay('lun'), { comida: 'cena', ranura: 'tipo', opcion: 'salada' });
  const conSoya = aplicarCambio(d, { comida: 'cena', ranura: 'proteina', opcion: 'soya' });
  const arepa = porcionesComida('cena', conSoya, 'lun', nina).find((x) => x.food === 'arepa_maiz');
  assert.ok(arepa.g >= MINIMO_UNIDAD.cena.arepa_maiz - 0.5, `${arepa.g} g`);
});

test('informe: la proteína por comida y por origen suma el total', async () => {
  const { proteinaPersona, origenProteina } = await import('../public/js/core/informe.js');
  setExclusiones([]);
  const s = semanaInicial('variado');
  const r = proteinaPersona(s, hogar, hogar[0]);
  const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(suma(r.comidas) - r.total) < 1e-6 && Math.abs(suma(r.origen) - r.total) < 1e-6);
  assert.ok(r.origen.polvos > 0 && r.origen.animal > 0);
  assert.equal(origenProteina('soya'), 'vegetal');
  assert.equal(origenProteina('proteina_vegetal'), 'polvos');
});

test('costo de cada preferencia de cenas: distinto del tazón y sin cambiar la preferencia vigente', async () => {
  const { costoConCenas } = await import('../public/js/core/presupuesto.js');
  const { setCenas, cenasPreferidas } = await import('../public/js/core/menu.js');
  setHogarExclusiones(hogar); setExclusiones([]); setCenas('tazon');
  const st = { config: { personas: hogar, menuInicial: 'variado', exclusiones: [], cenas: 'tazon' } };
  const [t, a] = ['tazon', 'algunas'].map((v) => costoConCenas(st, v));
  assert.ok(t > 0 && a > 0 && t !== a, `${t} ${a}`);
  assert.equal(cenasPreferidas(), 'tazon');
});

test('niños: verduras y hojas en plato de niño (60 % de 4 a 8 años, 80 % de 9 a 13), y el día sigue cumpliendo', async () => {
  const { porcionesComida, factorVerdura } = await import('../public/js/core/portions.js');
  const [adulto, nina, nino] = validarHogar([{ genero: 'M', kcal: 1300 }, { genero: 'M', kcal: 1300, anios: 6 }, { genero: 'H', kcal: 1900, anios: 11 }]);
  assert.equal(factorVerdura(nina), 0.6); assert.equal(factorVerdura(nino), 0.8); assert.equal(factorVerdura(adulto), 1);
  const d = defaultDay('mar');
  const g = (p, f) => porcionesComida('almuerzo', d, 'mar', p).filter((x) => x.food === f).reduce((t, x) => t + x.g, 0);
  const verdura = porcionesComida('almuerzo', d, 'mar', adulto).find((x) => FOOD[x.food].rol === 'fijo' && !FOOD[x.food].alCocinar);
  if (verdura) assert.ok(Math.abs(g(nina, verdura.food) / g(adulto, verdura.food) - 0.6) < 0.05, verdura.food);
  const H = [adulto, nina];
  setHogarExclusiones(H); setExclusiones([]);
  const s = semanaInicial('variado');
  for (const dd of DIAS) assert.ok(diaValido(s[dd], dd, H), dd);
});

test('el editor dice por qué un día no cumple: a quién le falta qué', async () => {
  const { motivoDia } = await import('../public/js/core/compat.js');
  const H = HOGAR_POR_DEFECTO;
  setHogarExclusiones(H); setExclusiones([]);
  const s = semanaInicial('variado');
  const nombres = H.map((p, i) => `Persona ${i + 1}`);
  assert.equal(motivoDia(s.vie, 'vie', H, nombres), null);
  const d = aplicarCambio(s.vie, { comida: 'almuerzo', ranura: 'proteina', opcion: 'huevo' });
  if (!diaValido(d, 'vie', H)) assert.match(motivoDia(d, 'vie', H, nombres), /^A Persona .+ les? falta ~\d+ g de proteína hoy(: con un cambio pequeño alcanza)?\.$/);
});

test('rotación semanal: la próxima semana corre los días un lugar y todos siguen cumpliendo', async () => {
  const { rotacionDe, diaInicial, setCenas } = await import('../public/js/core/menu.js');
  const { semanaNueva } = await import('../public/js/core/storage.js');
  assert.equal((rotacionDe('2027-01-04') - rotacionDe('2026-12-28') + 7) % 7, 1);
  const H = HOGAR_POR_DEFECTO;
  setHogarExclusiones(H); setExclusiones([]); setCenas('tazon');
  const s0 = semanaInicial('variado', 0); const s1 = semanaInicial('variado', 1);
  assert.deepEqual(s1.mar, s0.lun, 'el martes toma el menú del lunes');
  assert.deepEqual(s1.lun, s0.dom);
  for (const d of DIAS) assert.ok(diaValido(s1[d], d, H), d);
  // semanaNueva con la rotación de la semana pedida
  const n = semanaNueva('2027-01-04', 'variado', rotacionDe('2027-01-04'));
  assert.deepEqual(n.dias.lun, diaInicial('lun', 'variado', rotacionDe('2027-01-04')));
});
