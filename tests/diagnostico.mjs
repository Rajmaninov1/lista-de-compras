// Diagnóstico (§5.4, §7A): imprime márgenes por nutriente, proporción de estados
// ✅/🟡/🔒 y notas de un menú inicial (MODO=variado|economico|muy_economico). Solo imprime; no hace aserciones.
//   npm run diagnostico [-- --opciones]   (con --opciones lista las cantidades de cada alternativa)

import { DIAS, diaInicial, COMIDAS, ranurasDe, PLATOS } from '../public/js/core/menu.js';
const defaultDay = (d) => diaInicial(d, process.env.MODO || 'variado');
import { nutrientesDia } from '../public/js/core/nutrition.js';
import { umbrales, fraccionGrasa } from '../public/js/core/thresholds.js';
import { estadosComida } from '../public/js/core/compat.js';
import { HOGAR_POR_DEFECTO } from '../public/js/core/household.js';
import { TOL_META, GRASA_MAX } from '../public/js/data/targets.js';

let notaDia = null;
try { ({ notaDia } = await import('../public/js/core/score.js')); } catch { /* score aún no existe */ }

const hogar = HOGAR_POR_DEFECTO;
const tipos = [...new Map(hogar.map((p) => [`${p.genero}${p.kcal}`, p])).values()];

console.log(`Mínimos al ${TOL_META * 100} % de la meta; grasa ≤ ${GRASA_MAX * 100} % (MODO=${process.env.MODO || 'variado'})\n`);
console.log('── Márgenes del menú por defecto (valor / umbral) ──');
for (const p of tipos) {
  const u = umbrales(p);
  console.log(`\n${p.genero} ${p.kcal} kcal, suplementos=${p.suplementos}`);
  console.log('día  ' + Object.keys(u.min).map((k) => k.padStart(8)).join('') + '   grasa%/máx');
  for (const d of DIAS) {
    const v = nutrientesDia(defaultDay(d), d, p);
    const cols = Object.entries(u.min).map(([k, x]) => (v[k] / x).toFixed(2).padStart(8)).join('');
    console.log(`${d}  ${cols}   ${(fraccionGrasa(v) * 100).toFixed(1)}/${(u.grasaMax * 100).toFixed(1)}`);
  }
}

console.log('\n── Estados de las opciones en la semana por defecto ──');
const cuenta = { ok: 0, cambio: 0, bloq: 0 };
const ejemplos = { cambio: [], bloq: [] };
for (const d of DIAS) {
  const day = defaultDay(d);
  for (const c of COMIDAS) {
    const est = estadosComida(day, d, hogar, c);
    for (const [r, ops] of Object.entries(est)) {
      for (const [o, e] of Object.entries(ops)) {
        if (!e) continue;
        cuenta[e]++;
        if (e !== 'ok' && ejemplos[e].length < 12) ejemplos[e].push(`${d}/${c}.${r}=${o}`);
      }
    }
  }
}
const total = cuenta.ok + cuenta.cambio + cuenta.bloq;
console.log(`✅ ${cuenta.ok} (${((100 * cuenta.ok) / total).toFixed(1)} %) · 🟡 ${cuenta.cambio} · 🔒 ${cuenta.bloq} · total ${total}`);
console.log('Criterio: entre 50 y 95 % ✅ y al menos alguna 🟡 o 🔒.');
console.log('🟡 ej.:', ejemplos.cambio.join(' '));
console.log('🔒 ej.:', ejemplos.bloq.join(' '));

if (notaDia) {
  console.log('\n── Notas del menú por defecto ──');
  for (const d of DIAS) {
    const r = notaDia(defaultDay(d), d, hogar);
    console.log(`${d}: ${r.nota.toFixed(1)} · bajo: ${r.bajo.join(', ') || '—'} · alto: ${r.alto.join(', ') || '—'}`);
    for (const pp of r.personas) console.log(`   ${pp.genero}${pp.kcal}: ${pp.nota.toFixed(1)}  bajo: ${pp.bajo.join(', ')}  alto: ${pp.alto.join(', ')}`);
  }
}

if (process.argv.includes('--opciones')) {
  console.log('\n── Cantidades base de cada opción (H / M) ──');
  const fmt = (q) => (q.g !== undefined ? `${q.g} g` : `${q.u} u${q.tam ? ` ${q.tam}` : ''}`);
  const day = defaultDay('lun');
  for (const c of ['desayuno', 'cena']) {
    for (const r of ranurasDe(c, day)) {
      for (const o of r.opciones) console.log(`${c}.${r.id}.${o.id}: ${o.items.map((i) => `${i.food} ${fmt(i.H)}/${fmt(i.M)}`).join(' + ')}`);
    }
  }
  for (const p of PLATOS) {
    for (const r of p.ranuras) {
      for (const o of r.opciones) console.log(`${p.id}.${r.id}.${o.id}: ${o.items.map((i) => `${i.food} ${fmt(i.H)}/${fmt(i.M)}`).join(' + ') || '—'}`);
    }
  }
}
