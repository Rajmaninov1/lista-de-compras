#!/usr/bin/env node
// Solo desarrollo (§5.5). Lee public/js/data/foods-base.js y los CSV de USDA
// FoodData Central (SR Legacy) en tools/usda-data/sr_legacy/ y escribe
// public/js/data/foods-nutrientes.js. Se detiene ante cualquier incoherencia.
//
// Uso: node tools/usda-extract.mjs [carpeta_sr_legacy]

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOODS } from '../public/js/data/foods-base.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SR = process.argv[2] || join(ROOT, 'tools/usda-data/sr_legacy');
const OUT = join(ROOT, 'public/js/data/foods-nutrientes.js');

// Ids de nutriente USDA → claves de §5.1 (azLibre no viene de USDA: vale 0).
export const NUTRIENT_IDS = {
  kcal: 1008, prot: 1003, carb: 1005, grasa: 1004, grasaSat: 1258, fibra: 1079,
  vitA: 1106, vitC: 1162, vitD: 1114, vitE: 1109, vitK: 1185,
  b1: 1165, b2: 1166, b3: 1167, b6: 1175, folato: 1190, b12: 1178, colina: 1180,
  calcio: 1087, hierro: 1089, magnesio: 1090, fosforo: 1091, potasio: 1092,
  zinc: 1095, selenio: 1103, cobre: 1098, sodio: 1093,
};
// Omega-3 de cadena larga (EPA + DHA, g): suma de dos registros. USDA solo los informa cuando
// el alimento los tiene, así que su ausencia vale 0 (vegetales, lácteos, cereales…).
const OMEGA3_IDS = { 1278: 'EPA', 1272: 'DHA' };
// ALA (omega-3 vegetal, g): 18:3 n-3 c,c,c (1404) o, si el registro no lo separa, 18:3 sin
// diferenciar (1270), que en vegetales es casi todo ALA. Sin registro vale 0.
const ALA_IDS = { 1404: 'ala', 1270: 'ala1270' };
const KEYS = [...Object.keys(NUTRIENT_IDS), 'omega3', 'ala'];
const BY_ID = Object.fromEntries(Object.entries(NUTRIENT_IDS).map(([k, v]) => [String(v), k]));
// Nutrientes declarados en las etiquetas de marca (§5.5).
const DECLARADOS = ['kcal', 'prot', 'carb', 'grasa', 'grasaSat', 'fibra', 'sodio', 'vitA', 'vitC', 'hierro', 'calcio'];
const SOLO_FORTIFICACION = ['vitD', 'b12'];

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

// Lector CSV mínimo (campos entre comillas, "" escapado).
function* csvRows(path) {
  const text = readFileSync(path, 'utf8');
  let i = 0;
  let header = null;
  while (i < text.length) {
    const row = [];
    let field = '';
    let quoted = false;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { i++; break; }
      else if (c !== '\r') field += c;
    }
    row.push(field);
    if (row.length === 1 && row[0] === '') continue;
    if (!header) { header = row; continue; }
    yield Object.fromEntries(header.map((h, j) => [h, row[j]]));
  }
}

// Registros que hacen falta.
const needed = new Set();
const addRef = (ref) => {
  needed.add(String(ref.fdc));
  for (const c of Object.values(ref.completar || {})) needed.add(String(c.fdc));
};
for (const f of FOODS) {
  const src = f.fuente;
  if (src.etiqueta) needed.add(String(src.analogoFdc));
  else if (src.mezcla) src.mezcla.forEach(addRef);
  else addRef(src);
}

const desc = new Map();
for (const r of csvRows(join(SR, 'food.csv'))) {
  if (needed.has(r.fdc_id)) desc.set(r.fdc_id, r.description);
}
const nutr = new Map();
for (const r of csvRows(join(SR, 'food_nutrient.csv'))) {
  if (!needed.has(r.fdc_id)) continue;
  if (OMEGA3_IDS[r.nutrient_id]) {
    if (!nutr.has(r.fdc_id)) nutr.set(r.fdc_id, {});
    const n = nutr.get(r.fdc_id);
    n.omega3 = (n.omega3 || 0) + Number(r.amount);
    continue;
  }
  if (ALA_IDS[r.nutrient_id]) {
    if (!nutr.has(r.fdc_id)) nutr.set(r.fdc_id, {});
    nutr.get(r.fdc_id)[ALA_IDS[r.nutrient_id]] = Number(r.amount);
    continue;
  }
  const k = BY_ID[r.nutrient_id];
  if (!k) continue;
  if (!nutr.has(r.fdc_id)) nutr.set(r.fdc_id, {});
  nutr.get(r.fdc_id)[k] = Number(r.amount);
}

for (const n of nutr.values()) {
  if (n.ala === undefined && n.ala1270 !== undefined) n.ala = n.ala1270;
  delete n.ala1270;
}

function checkDesc(fdc, expected, ctx) {
  const got = desc.get(String(fdc));
  if (got === undefined) fail(`${ctx}: el registro ${fdc} no existe en SR Legacy`);
  if (got !== expected) fail(`${ctx}: la descripción de ${fdc} no coincide.\n  esperada: ${expected}\n  en CSV:   ${got}`);
}

// Nutrientes completos de una referencia { fdc, desc, completar }.
function resolveRef(ref, ctx) {
  checkDesc(ref.fdc, ref.desc, ctx);
  const base = nutr.get(String(ref.fdc)) || {};
  const out = {};
  const estimados = [];
  for (const k of KEYS) {
    if (base[k] !== undefined) { out[k] = base[k]; continue; }
    if (k === 'omega3' || k === 'ala') { out[k] = 0; continue; }
    const c = ref.completar?.[k];
    if (!c) fail(`${ctx}: al registro ${ref.fdc} le falta «${k}» y no tiene entrada en completar`);
    checkDesc(c.fdc, c.desc, `${ctx} (completar ${k})`);
    const v = nutr.get(String(c.fdc))?.[k];
    if (v === undefined) fail(`${ctx}: el registro de completar ${c.fdc} tampoco trae «${k}»`);
    out[k] = v;
    estimados.push(k);
  }
  for (const k of Object.keys(ref.completar || {})) {
    if (base[k] !== undefined) fail(`${ctx}: completar declara «${k}», pero el registro ${ref.fdc} ya lo trae`);
  }
  return { por100: out, estimados };
}

const round = (x) => Math.round(x * 10000) / 10000;
const result = {};

for (const f of FOODS) {
  const src = f.fuente;
  const ctx = `alimento «${f.id}»`;
  if (src.etiqueta) {
    const et = src.etiqueta;
    checkDesc(src.analogoFdc, src.analogoDesc, `${ctx} (análogo)`);
    const an = nutr.get(String(src.analogoFdc));
    const esc = src.analogoEscala;
    if (!an?.[esc]) fail(`${ctx}: el análogo no trae «${esc}» para escalar`);
    // Escala: gramos de análogo por porción.
    const masa = (et[esc] / an[esc]) * 100;
    if (masa > et.porcion) fail(`${ctx}: masa implícita del análogo ${masa.toFixed(1)} g > porción ${et.porcion} g`);
    const por100 = {};
    const estimados = [];
    for (const k of KEYS) {
      // Declarado en la etiqueta (los 11 básicos o los que añada un producto fortificado): lo pone la app.
      if (DECLARADOS.includes(k) || et[k] !== undefined) continue;
      estimados.push(k);
      // Polvos y granola de marca: sin EPA/DHA (vegetales); vitamina D y B12 solo si se fortifican.
      if (SOLO_FORTIFICACION.includes(k) || k === 'omega3') { por100[k] = 0; continue; }
      const v = k === 'ala' ? (an[k] ?? 0) : an[k];
      if (v === undefined) fail(`${ctx}: el análogo no trae «${k}»`);
      // valor por porción = v * masa / 100 → por 100 g de producto:
      por100[k] = round(((v * masa) / 100) * (100 / et.porcion));
    }
    result[f.id] = { por100, estimados, masaAnalogo: round(masa) };
  } else if (src.mezcla) {
    const parts = src.mezcla.map((r, i) => resolveRef(r, `${ctx} (componente ${i + 1})`));
    const por100 = {};
    for (const k of KEYS) por100[k] = round(parts.reduce((s, p) => s + p.por100[k], 0) / parts.length);
    const estimados = [...new Set(parts.flatMap((p) => p.estimados))];
    result[f.id] = { por100, estimados };
  } else {
    const { por100, estimados } = resolveRef(src, ctx);
    for (const k of KEYS) por100[k] = round(por100[k]);
    result[f.id] = { por100, estimados };
  }
}

const header = `// GENERADO por tools/usda-extract.mjs desde USDA FoodData Central (SR Legacy, 2018-04).
// No editar a mano: volver a ejecutar «npm run usda».
// Valores por 100 g (o 100 ml) en la forma en que se pesa en el menú.
// En productos de marca solo están los nutrientes estimados (la etiqueta manda).
`;
const body = Object.entries(result).map(([id, v]) => `  ${JSON.stringify(id)}: ${JSON.stringify(v)},`).join('\n');
writeFileSync(OUT, `${header}export const NUTRIENTES = {\n${body}\n};\n`);
console.log(`OK: ${Object.keys(result).length} alimentos → ${OUT}`);
