#!/usr/bin/env python3
"""Precios mayoristas semanales del SIPSA (DANE) para los ítems de compra de la app (§14.8).

Fuente: DANE, SIPSA — Boletín semanal de precios mayoristas (anexo en Excel).
Las condiciones del portal del DANE permiten usar y transformar su información citando la fuente:
«Fuente: Departamento Administrativo Nacional de Estadística: www.dane.gov.co».

Uso:
  python3 tools/sipsa.py                     descarga el anexo más reciente y escribe tools/precios/sipsa-actual.json
  python3 tools/sipsa.py --anexo ruta.xlsx   usa un anexo ya descargado
  python3 tools/sipsa.py --base              escribe además tools/precios/sipsa-base.json (semana de referencia)

Para cada ítem guarda el precio medio en Bucaramanga (media de sus mercados que lo reporten) y la
mediana nacional, en pesos por kilo (por unidad en los huevos). Si la descarga falla, termina con
código 0 sin tocar nada: el generador sigue con los precios de la semana anterior.
"""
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
    'arveja': ['Arveja verde seca importada', 'Arveja amarilla seca importada'],
    'frijoles': ['Fríjol cargamanto rojo', 'Fríjol radical', 'Fríjol nima calima'],
    'avena': ['Avena en hojuelas'],
    'arepa_maiz': ['Harina precocida de maíz'],
    'pasta_integral': ['Pastas alimenticias'],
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


def precios(datos):
    """Por ítem, todas sus variedades presentes (en el orden de MAPA) con el precio medio en
    Bucaramanga (o None) y la mediana nacional. El generador compara semanas con la misma variedad
    y el mismo mercado."""
    out = {}
    for item, candidatos in MAPA.items():
        variantes = []
        for prod in candidatos:
            m = datos.get(prod)
            if not m:
                continue
            bga = [v for k, v in m.items() if k.startswith(CIUDAD)]
            variantes.append({
                'producto': prod,
                'bucaramanga': round(statistics.mean(bga), 1) if bga else None,
                'nacional': round(statistics.median(m.values()), 1),
            })
        if variantes:
            out[item] = {'unidad': 'unidad' if item == 'huevos' else 'kg', 'variantes': variantes}
    return out


def main(argv):
    SALIDA.mkdir(parents=True, exist_ok=True)
    try:
        if '--anexo' in argv:
            anexo = Path(argv[argv.index('--anexo') + 1])
            archivo = anexo.name
        else:
            anexo, archivo = ultimo_anexo()
        datos, semana = leer(anexo)
    except Exception as e:  # sin conexión, 502, cambio de formato…: se conservan los precios anteriores
        print(f'SIPSA no disponible ({e}); se conservan los precios anteriores.')
        return 0
    res = {
        'fuente': 'Fuente: DANE, SIPSA — Boletín semanal de precios mayoristas (www.dane.gov.co)',
        'semana': semana,
        'archivo': archivo,
        'ciudad': CIUDAD,
        'productos': precios(datos),
    }
    texto = json.dumps(res, ensure_ascii=False, indent=1, sort_keys=True) + '\n'
    (SALIDA / 'sipsa-actual.json').write_text(texto, encoding='utf-8')
    if '--base' in argv:
        (SALIDA / 'sipsa-base.json').write_text(texto, encoding='utf-8')
    faltan = sorted(set(MAPA) - set(res['productos']))
    print(f"SIPSA {semana}: {len(res['productos'])} ítems; sin dato: {', '.join(faltan) or 'ninguno'}")
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
