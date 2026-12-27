// Vista Preparar (§15): rutina del día de cocina (domingo) para la semana elegida.

import { h, btn } from './dom.js';
import { etiquetaSemana } from '../core/week.js';
import { num } from '../core/shopping.js';
import { planPreparacion, textoDias, NEVERA, CONGELADOR } from '../core/preparacion.js';
import { selectorSemana, notaProxima } from './semana-selector.js';
import { NOMBRE_MODO } from './settings-view.js';

let cache = null;

const peso = (g, liquido = false) => {
  const [u, U] = liquido ? ['ml', 'L'] : ['g', 'kg'];
  if (g >= 1000) return `${num(Math.round(g / 100) / 10, 1)} ${U}`;
  return `${num(Math.max(5, Math.round(g / 5) * 5))} ${u}`;
};

function cantidad(f) {
  if (f.unidades) return `${f.unidades} huevos`;
  return `${peso(f.total, f.liquido)}${f.seco ? ' secos' : ''}`;
}

function guarda(f) {
  const p = [];
  const mostrar = (g) => (f.unidades ? `${Math.round((g / f.total) * f.unidades)}` : peso(g, f.liquido));
  const enDias = (lista) => f.dias.filter((d) => lista.includes(d));
  if (f.tipo === 'picado') {
    p.push(`Nevera, en crudo (dura ~${f.dura} días)`);
    if (f.repicar > 0.5) p.push(`lo del ${textoDias(f.diasRepicar)} (${peso(f.repicar)}), prepáralo a mitad de semana`);
    return p.join(' · ');
  }
  if (f.tipo === 'entera' || f.tipo === 'momento' || f.tipo === 'nada') return '';
  if (f.nevera > 0.5) p.push(`Nevera (${textoDias(enDias(NEVERA))}): ${mostrar(f.nevera)}`);
  if (f.congelador > 0.5) p.push(`${f.tipo === 'huevos' ? 'Nevera también' : 'Congelador'} (${textoDias(enDias(CONGELADOR))}): ${mostrar(f.congelador)}`);
  if (f.fresco > 0.5) p.push(`Domingo, fresco: ${mostrar(f.fresco)}`);
  return p.join(' · ');
}

function fila(f, { conGuarda = true } = {}) {
  const g = conGuarda ? guarda(f) : '';
  return h('li', { class: 'prep-fila' },
    h('div', { class: 'prep-cab' },
      h('span', { class: 'prep-nombre', text: f.nombre }),
      h('span', { class: 'prep-cant', text: cantidad(f) }),
      h('span', { class: 'prep-dias', text: textoDias(f.dias) })),
    f.como ? h('p', { class: 'prep-como', text: f.como }) : null,
    g ? h('p', { class: 'prep-guarda', text: g }) : null);
}

function seccion(titulo, filas, opts = {}) {
  if (!filas.length) return null;
  return h('section', { class: 'prep-seccion' },
    h('h2', { text: titulo }),
    opts.ayuda ? h('p', { class: 'ayuda', text: opts.ayuda }) : null,
    h('ul', { class: 'prep-lista' }, filas.map((f) => fila(f, opts))));
}

function seccionMezclas(mezclas) {
  if (!mezclas.length) return null;
  return h('section', { class: 'prep-seccion' },
    h('h2', { text: 'Domingo: mezcla seca de la cena' }),
    h('p', { class: 'ayuda', text: 'Un frasco por persona con todo lo seco de la cena. Cada noche: pesa la porción, añade la leche y la fruta (o la pulpa). Muele la linaza antes de mezclarla.' }),
    h('ul', { class: 'prep-lista' }, mezclas.map((m) => h('li', { class: 'prep-fila' },
      h('div', { class: 'prep-cab' },
        h('span', { class: 'prep-nombre', text: m.persona }),
        h('span', { class: 'prep-cant', text: `${peso(m.partes.reduce((s, x) => s + x.total, 0))} en total` }),
        h('span', { class: 'prep-dias', text: textoDias(m.dias) })),
      h('p', { class: 'prep-como', text: m.partes.map((x) => `${x.nombre}: ${peso(x.total)}`).join(' · ') }),
      h('p', { class: 'prep-guarda', text: `Cada noche: ~${peso(m.porNoche)} de mezcla${m.varia ? ' (varía un poco según el día; la hoja de porciones del menú da el valor exacto)' : ''}` })))));
}

export function renderPreparar(app, root) {
  const sem = app.semanaElegida();
  const hogar = app.hogar();
  if (!cache || cache.dias !== sem.dias || cache.hogar !== hogar) cache = { dias: sem.dias, hogar, plan: planPreparacion(sem.dias, hogar) };
  const p = cache.plan;

  root.append(h('h1', { tabindex: '-1', text: 'Preparar la semana' }));
  root.append(selectorSemana(app));
  root.append(h('p', { class: 'lista-semana', text: etiquetaSemana(sem.weekId) }));
  if (sem.proxima) root.append(notaProxima(NOMBRE_MODO[app.state.config.menuInicial] ?? 'Variado'));
  root.append(h('p', { class: 'ayuda', text: 'Rutina para un día de cocina el domingo. Lo cocido dura 3–4 días en la nevera: lo de lunes a miércoles va a la nevera y lo de jueves a sábado al congelador, en bolsas planas con el día escrito (la noche anterior pasa a la nevera). El domingo se come fresco. Cantidades para todo el hogar, en peso de compra (seco o crudo): repártelas según la hoja de porciones del menú.' }));
  root.append(h('div', { class: 'lista-botones no-imprimir' },
    btn('Imprimir', { icon: 'print', onClick: () => window.print(), attrs: { 'data-fk': 'imprimir-prep' } })));

  const secciones = [
    seccion('Sábado en la noche: remojo', p.remojos.map((f) => ({ ...f, como: `Remojo ${f.remojo}.` })), { conGuarda: false }),
    seccion('Domingo: legumbres y cereales', p.cereales),
    seccion('Domingo: proteínas', p.proteinas),
    seccion('Domingo: verduras', p.verduras, { ayuda: 'Cocidas se digieren mejor que crudas: cremas y guisos, que además congelan bien. Pesa la verdura cruda antes de cocinarla y reparte la preparación en tantas partes como porciones.' }),
    seccion('Domingo: frutas', p.frutas, { ayuda: 'En compota o salsa cocida (5 min, sin azúcar; unas gotas de sucralosa si quieres) caen más livianas que crudas; la cocción corta conserva buena parte de la vitamina C. Congélalas en cubeteras; refrigeradas duran 4–5 días.' }),
    seccionMezclas(p.mezclas),
    seccion('Entre semana, el mismo día', p.momento, { conGuarda: false }),
    seccion('Sin preparación', p.nada, { conGuarda: false }),
  ].filter(Boolean);
  root.append(...secciones);
}
