#!/usr/bin/env python3
"""Precios mayoristas semanales del SIPSA (DANE) para los ítems de compra de la app (§14.8).

Fuente: DANE, SIPSA — Boletín semanal de precios mayoristas (anexo en Excel).
Las condiciones del portal del DANE permiten usar y transformar su información citando la fuente:
«Fuente: Departamento Administrativo Nacional de Estadística: www.dane.gov.co».

Uso:
  python3 tools/sipsa.py                     descarga el anexo más reciente y escribe tools/precios/sipsa-actual.json
  python3 tools/sipsa.py --anexo ruta.xlsx   usa un anexo ya descargado

Para cada ítem guarda el precio medio en Bucaramanga (media de sus mercados que lo reporten) y la
mediana nacional, en pesos por kilo (por unidad en los huevos). Si la descarga falla o el anexo no se
entiende, no toca nada: el generador sigue con los precios de la semana anterior. Termina con código 1
(la tarea semanal queda en rojo y GitHub avisa) si los precios que quedan tienen más de DIAS_MAX días.
"""
import datetime
import json
import re
import statistics
import sys
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / 'tools' / 'precios'
PAGINA = 'https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa/mayoristas-boletin-semanal-1'
BASE_URL = 'https://www.dane.gov.co'
CIUDAD = 'Bucaramanga'
DIAS_MAX = 14        # antigüedad máxima de los precios sin dar error
ITEMS_MIN = 40       # con menos ítems, el anexo cambió de formato: no se usa
DESVIO_CIUDAD = 3    # precio de Bucaramanga a más de 3 veces (o menos de ⅓) del nacional: error de captura, se ignora
SALTO_SEMANA = 0.6   # cambio de más del 60 % de una semana a otra: se avisa para revisarlo
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

# Ítem de compra de la app → productos del SIPSA, en orden de preferencia.
MAPA = {
    # Verduras y hortalizas
    'tomate': ['Tomate chonto', 'Tomate chonto regional', 'Tomate Riogrande', 'Tomate riñón'],
    'tomate_salsa': ['Tomate chonto', 'Tomate chonto regional', 'Tomate Riogrande', 'Tomate riñón'],
    'zanahoria': ['Zanahoria', 'Zanahoria larga vida'],
    'brocoli': ['Brócoli'],
    'habichuela': ['Habichuela', 'Habichuela larga'],
    'acelga': ['Acelga'],
    'espinaca': ['Espinaca'],
    'repollo': ['Repollo blanco', 'Repollo verde'],
    'ahuyama': ['Ahuyama', 'Ahuyamín (Sakata)'],
    'mazorca': ['Chócolo mazorca'],
    'calabacin': ['Calabacín'],
    'cebollin': ['Cebollín chino', 'Cebolla junca'],
    'puerro': ['Cebolla puerro'],
    'pimenton': ['Pimentón'],
    'lechuga': ['Lechuga Batavia', 'Lechuga crespa verde'],
    'pepino': ['Pepino cohombro'],
    # Tubérculos y plátanos
    'papa': ['Papa capira', 'Papa única', 'Papa parda pastusa', 'Papa superior'],
    'platano': ['Plátano hartón maduro', 'Plátano dominico hartón maduro', 'Plátano hartón verde'],
    'yuca': ['Yuca ICA', 'Yuca criolla', 'Yuca llanera', 'Yuca chirosa'],
    # Frutas
    'naranja': ['Naranja Valencia', 'Naranja común', 'Naranja Sweet'],
    'mandarina': ['Mandarina común', 'Mandarina Oneco', 'Mandarina Arrayana'],
    'banano': ['Banano Urabá', 'Banano criollo'],
    'mango': ['Mango Tommy'],
    'guayaba': ['Guayaba pera', 'Guayaba común'],
    'papaya': ['Papaya Maradol', 'Papaya Paulina'],
    'mora': ['Mora de Castilla'],
    'fresa': ['Fresa'],
    'pina': ['Piña gold', 'Piña perolera'],
    'manzana': ['Manzana nacional', 'Manzana roja importada'],
    'pera': ['Pera nacional', 'Pera importada'],
    'arandanos': ['Arándano'],
    'aguacate': ['Aguacate Hass', 'Aguacate común'],
    # Carnes y pescados
    'pechuga': ['Pechuga de pollo'],
    'pernil': ['Pierna pernil con rabadilla', 'Pierna pernil sin rabadilla'],
    'cerdo': ['Carne de cerdo, lomo sin hueso'],
    'res': ['Carne de res, bola de pierna', 'Carne de res, centro de pierna', 'Carne de res, muchacho', 'Carne de res, cadera'],
    'trucha': ['Trucha en corte mariposa', 'Trucha entera fresca'],
    'salmon': ['Salmón, filete congelado'],
    'tilapia': ['Tilapia, filete congelado', 'Tilapia roja entera fresca'],
    'sardinas': ['Sardinas en lata'],
    'atun': ['Lomitos de atún en lata'],
    # Huevos y lácteos (huevos: $/unidad)
    'huevos': ['Huevo blanco A', 'Huevo rojo A'],
    'queso_campesino': ['Queso campesino'],
    # Granos, cereales y procesados
    'arroz_blanco': ['Arroz de primera', 'Arroz excelso'],
    'lentejas': ['Lenteja importada'],
    'garbanzos': ['Garbanzo importado'],
    'frijoles': ['Fríjol cargamanto rojo', 'Fríjol radical', 'Fríjol nima calima'],
    'avena': ['Avena en hojuelas'],
    'aceite': ['Aceite girasol'],
}


def ultimo_anexo():
    req = urllib.request.Request(PAGINA, headers={'User-Agent': 'Mozilla/5.0 (lista-de-compras; uso personal)'})
    html = urllib.request.urlopen(req, timeout=90).read().decode('utf-8', 'replace')
    enlaces = re.findall(r'href="([^"]*anex-SIPSASemanal-[^"]+\.xlsx)"', html)
    if not enlaces:
        raise RuntimeError('No se encontró el anexo en la página del boletín')
    url = enlaces[0] if enlaces[0].startswith('http') else BASE_URL + enlaces[0]
    destino = SALIDA / 'anexo-sipsa.xlsx'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (lista-de-compras; uso personal)'})
    destino.write_bytes(urllib.request.urlopen(req, timeout=120).read())
    return destino, url.rsplit('/', 1)[-1]


def leer(anexo):
    import openpyxl  # pip install openpyxl
    wb = openpyxl.load_workbook(anexo, read_only=True, data_only=True)
    datos = {}  # producto → {mercado: precio medio}
    semana = ''
    for ws in wb.worksheets:
        if not re.match(r'^1\.[1-8]$', ws.title.strip()):
            continue
        for r in ws.iter_rows(values_only=True):
            if r and isinstance(r[0], str) and 'Boletín semanal' in r[0] and not semana:
                semana = r[0].split(' - ', 1)[-1].strip()
            if r and len(r) >= 5 and isinstance(r[0], str) and isinstance(r[4], (int, float)):
                datos.setdefault(r[0].strip(), {})[str(r[1]).strip()] = float(r[4])
    return datos, semana


def avisar(texto):
    print(f'::warning::SIPSA: {texto}')  # GitHub lo muestra en el resumen de la tarea


def fin_semana(semana):
    """Último día de «19 al 24 de diciembre de 2026» (o «… de 2026 al 2 de enero de 2027»); None si no se entiende."""
    m = re.findall(r'(\d{1,2}) de ([a-záéíóú]+) (?:de|del) (\d{4})', (semana or '').lower())
    if not m or m[-1][1] not in MESES:
        return None
    dia, mes, ano = m[-1]
    return datetime.date(int(ano), MESES.index(mes) + 1, int(dia))


def codigo_por_edad(semana, hoy=None):
    fin = fin_semana(semana)
    dias = ((hoy or datetime.date.today()) - fin).days if fin else None
    if dias is None or dias > DIAS_MAX:
        print(f'::error::SIPSA: los precios son de «{semana}»' + (f', hace {dias} días' if dias is not None else ''))
        return 1
    return 0


def vigente(p):
    """Precio que usa el generador (igual que precioVigente en precios.mjs)."""
    v = next((x for x in p['variantes'] if x['bucaramanga']), p['variantes'][0])
    return v['bucaramanga'] or v['nacional']


def saltos(antes, ahora):
    out = []
    for item, p in ahora.items():
        if item in antes:
            a, b = vigente(antes[item]), vigente(p)
            if abs(b / a - 1) > SALTO_SEMANA:
                out.append(f'{item} pasó de {a} a {b}')
    return out


def precios(datos):
    """Por ítem, todas sus variedades presentes (en el orden de MAPA) con el precio medio en
    Bucaramanga (o None) y la mediana nacional. El generador usa la primera con dato de Bucaramanga
    (si no hay, la mediana nacional de la primera)."""
    out = {}
    for item, candidatos in MAPA.items():
        variantes = []
        for prod in candidatos:
            m = datos.get(prod)
            if not m:
                continue
            bga = [v for k, v in m.items() if k.startswith(CIUDAD)]
            nacional = round(statistics.median(m.values()), 1)
            ciudad = round(statistics.mean(bga), 1) if bga else None
            if ciudad and not nacional / DESVIO_CIUDAD <= ciudad <= nacional * DESVIO_CIUDAD:
                avisar(f'{prod}: {ciudad} en {CIUDAD} frente a {nacional} de mediana nacional; se usa la nacional')
                ciudad = None
            variantes.append({'producto': prod, 'bucaramanga': ciudad, 'nacional': nacional})
        if variantes:
            out[item] = {'unidad': 'unidad' if item == 'huevos' else 'kg', 'variantes': variantes}
    return out


def main(argv):
    SALIDA.mkdir(parents=True, exist_ok=True)
    guardado = SALIDA / 'sipsa-actual.json'
    anterior = json.loads(guardado.read_text(encoding='utf-8')) if guardado.exists() else {'semana': None, 'productos': {}}
    try:
        if '--anexo' in argv:
            anexo = Path(argv[argv.index('--anexo') + 1])
            archivo = anexo.name
        else:
            anexo, archivo = ultimo_anexo()
        datos, semana = leer(anexo)
        productos = precios(datos)
        if len(productos) < ITEMS_MIN or not fin_semana(semana):
            raise ValueError(f'anexo irreconocible: semana «{semana}», {len(productos)} ítems')
    except Exception as e:  # sin conexión, 502, cambio de formato…: se conservan los precios anteriores
        avisar(f'no disponible ({e}); se conservan los precios anteriores')
        return codigo_por_edad(anterior['semana'])
    for texto in saltos(anterior['productos'], productos):
        avisar(texto)
    res = {
        'fuente': 'Fuente: DANE, SIPSA — Boletín semanal de precios mayoristas (www.dane.gov.co)',
        'semana': semana,
        'archivo': archivo,
        'ciudad': CIUDAD,
        'productos': productos,
    }
    texto = json.dumps(res, ensure_ascii=False, indent=1, sort_keys=True) + '\n'
    guardado.write_text(texto, encoding='utf-8')
    faltan = sorted(set(MAPA) - set(res['productos']))
    print(f"SIPSA {semana}: {len(res['productos'])} ítems; sin dato: {', '.join(faltan) or 'ninguno'}")
    return codigo_por_edad(semana)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
