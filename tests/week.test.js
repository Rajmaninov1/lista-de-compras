// T7 Semana (§9). Relanza los casos en procesos hijos con distintas zonas horarias.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { weekId, diaActual, proximoReinicio, etiquetaSemana } from '../public/js/core/week.js';

const L = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi);

export function casos() {
  const out = [];
  const eq = (a, b, msg) => { if (a !== b) out.push(`${msg}: ${a} ≠ ${b}`); };
  // Lunes 7-dic-2026: 02:59 → semana anterior; 03:00 → nueva
  eq(weekId(L(2026, 12, 7, 2, 59)), '2026-11-30', 'lunes 02:59');
  eq(weekId(L(2026, 12, 7, 3, 0)), '2026-12-07', 'lunes 03:00');
  eq(weekId(L(2026, 12, 13, 23, 59)), '2026-12-07', 'domingo 23:59');
  eq(weekId(L(2026, 12, 10, 12)), '2026-12-07', 'jueves');
  // Cambio de mes y de año
  eq(weekId(L(2026, 12, 31, 12)), '2026-12-28', 'fin de año');
  eq(weekId(L(2027, 1, 3, 23)), '2026-12-28', 'domingo de año nuevo');
  eq(weekId(L(2027, 1, 4, 3)), '2027-01-04', 'primer lunes del año');
  eq(weekId(L(2027, 3, 1, 2, 0)), '2027-02-22', 'lunes 1-mar 02:00');
  // 29 de febrero (2028 es bisiesto)
  eq(weekId(L(2028, 2, 29, 10)), '2028-02-28', '29 de febrero');
  // Semanas con cambio de horario (EE. UU.: 14-mar-2027 y 7-nov-2027; Chile: abril y septiembre)
  eq(weekId(L(2027, 3, 15, 3, 0)), '2027-03-15', 'lunes tras DST marzo');
  eq(weekId(L(2027, 3, 14, 12)), '2027-03-08', 'domingo DST marzo');
  eq(weekId(L(2027, 11, 8, 3, 0)), '2027-11-08', 'lunes tras DST noviembre');
  eq(weekId(L(2027, 11, 7, 12)), '2027-11-01', 'domingo DST noviembre');
  eq(weekId(L(2027, 4, 5, 3, 0)), '2027-04-05', 'lunes tras cambio Chile abril');
  eq(weekId(L(2027, 9, 6, 3, 0)), '2027-09-06', 'lunes tras cambio Chile septiembre');
  // Día actual y próximo reinicio
  eq(diaActual(L(2026, 12, 7, 2, 59)), 'dom', 'lunes 02:59 es domingo de la semana vigente');
  eq(diaActual(L(2026, 12, 7, 3, 0)), 'lun', 'lunes 03:00');
  eq(diaActual(L(2026, 12, 10, 12)), 'jue', 'jueves');
  const pr = proximoReinicio(L(2026, 12, 10, 12));
  eq(`${pr.getDate()} ${pr.getHours()}`, '14 3', 'próximo reinicio');
  const pr2 = proximoReinicio(L(2027, 3, 10, 12));
  eq(`${pr2.getDate()} ${pr2.getHours()}`, '15 3', 'próximo reinicio con DST');
  eq(etiquetaSemana('2026-12-07'), 'Semana del 7 al 13 de dic.', 'etiqueta');
  eq(etiquetaSemana('2026-12-28'), 'Semana del 28 de dic. al 3 de ene.', 'etiqueta cruzando mes');
  return out;
}

if (process.env.LC_WEEK_CHILD) {
  const f = casos();
  if (f.length) { console.error(f.join('\n')); process.exit(1); }
  process.exit(0);
}

test('T7: casos en la zona local', () => {
  assert.deepEqual(casos(), []);
});

for (const TZ of ['America/Bogota', 'America/New_York', 'America/Santiago']) {
  test(`T7: casos con TZ=${TZ}`, () => {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
      env: { ...process.env, TZ, LC_WEEK_CHILD: '1' }, encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr || r.stdout);
  });
}
