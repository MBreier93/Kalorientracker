"""Wandelt den Bundeslebensmittelschlüssel (BLS 4.0) in eine kompakte JSON-Datei für die App um.

Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 —
Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0. Lizenz: CC BY 4.0.

Aufruf:  python3 scripts/bls_convert.py <BLS_4_0_2025_DE.zip oder .xlsx> [src/data/bls.json]

Ausgabe: Liste von [Code, Name, kcal, Eiweiß g, Kohlenhydrate g, Fett g], alles pro 100 g essbarem Anteil.
"""
import io, json, re, sys, zipfile
import openpyxl

def open_workbook(path):
    if path.lower().endswith('.zip'):
        z = zipfile.ZipFile(path)
        names = [n for n in z.namelist() if n.lower().endswith('.xlsx') and 'daten' in n.lower()] or \
                [n for n in z.namelist() if n.lower().endswith('.xlsx')]
        if not names:
            sys.exit('Keine .xlsx-Datei im ZIP gefunden: ' + ', '.join(z.namelist()))
        print('Lese', names[0])
        return openpyxl.load_workbook(io.BytesIO(z.read(names[0])), read_only=True, data_only=True)
    return openpyxl.load_workbook(path, read_only=True, data_only=True)

# Spaltenerkennung über die Überschrift. Reihenfolge = Priorität.
PATTERNS = {
    'kcal': [r'kcal'],
    'protein': [r'^PROT', r'\bProtein\b', r'Eiwei'],
    'carbs': [r'^CHO\b', r'Kohlenhydrate,? verf', r'^Kohlenhydrate'],
    'fat': [r'^FAT\b', r'^Fett\b(?!s)', r'\bFett,? gesamt'],
}

def find_columns(header):
    found = {}
    for key, pats in PATTERNS.items():
        for pat in pats:
            for i, h in enumerate(header):
                if i < 3 or not h:
                    continue
                if re.search(pat, str(h), re.IGNORECASE):
                    found[key] = i
                    break
            if key in found:
                break
    missing = [k for k in PATTERNS if k not in found]
    if missing:
        sys.exit('Spalten nicht gefunden: ' + ', '.join(missing))
    return found

def num(v):
    if v is None or v == '':
        return 0.0
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().replace(',', '.')
    try:
        return float(s)
    except ValueError:
        return 0.0

def main():
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 else 'src/data/bls.json'
    ws = open_workbook(src).worksheets[0]
    rows = ws.iter_rows(values_only=True)
    header = list(next(rows))
    cols = find_columns(header)
    for k, i in cols.items():
        print(f'{k:8} -> Spalte {i}: {header[i]}')
    out = []
    for r in rows:
        if not r or not r[0] or not r[1]:
            continue
        kcal = num(r[cols['kcal']])
        out.append([str(r[0]).strip(), str(r[1]).strip(), round(kcal), round(num(r[cols['protein']]), 1),
                    round(num(r[cols['carbs']]), 1), round(num(r[cols['fat']]), 1)])
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(out)} Lebensmittel nach {dst} geschrieben')

if __name__ == '__main__':
    main()
