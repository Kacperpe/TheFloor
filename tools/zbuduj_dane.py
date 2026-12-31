#!/usr/bin/env python3
"""Skleja content/*.txt i zdjęcia w jeden plik app/src/main/assets/dane.js."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(R, 'app/src/main/assets')
import hashlib


def key(cat, title):
    return cat + '_' + hashlib.sha1(title.encode()).hexdigest()[:10]


def read(name):
    cats = []
    for line in open(os.path.join(R, 'content', name), encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        if line.startswith('@'):
            h = line[1:].split(';')
            cats.append({'id': h[0], 'n': h[1], 'e': h[2], 'q': h[3], 'k': h[4] if len(h) > 4 else 'foto', 't': []})
        else:
            cats[-1]['t'].append(line.split('=', 1) if name.startswith('zdj') else line.rsplit('=', 1))
    return cats


out, credits = [], []
mp = os.path.join(R, 'content/zdjecia.json')
meta = json.load(open(mp, encoding='utf-8')) if os.path.exists(mp) else {}
for c in read('zdjecia.txt'):
    t = []
    for a, title in c['t']:
        k = key(c['id'], title)
        if os.path.exists(f'{A}/img/{k}.webp'):
            t.append({'i': f'img/{k}.webp', 'a': a})
            m = meta.get(k, {})
            credits.append([a, m.get('autor', ''), m.get('lic', ''), m.get('plik', '')])
    c['t'] = t
    out.append(c)
out += json.load(open(os.path.join(R, 'content/kraje.json'), encoding='utf-8'))
for c in read('teksty.txt'):
    c['t'] = [{'x': x, 'a': a} for x, a in c['t']]
    out.append(c)
out = [c for c in out if len(c['t']) >= 10]
poz = json.load(open(os.path.join(R, 'content/poziomy.json'), encoding='utf-8'))
for c in out:  # l: 1 łatwe, 3 trudne, brak = normalne
    p = {k: int(n) for n, ks in poz.get(c['id'], {}).items() for k in ks}
    for x in c['t']:
        n = p.get(x.get('x', x['a']))
        if n:
            x['l'] = n
with open(f'{A}/dane.js', 'w', encoding='utf-8') as f:
    f.write('window.DANE=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    f.write('window.AUTORZY=' + json.dumps(credits, ensure_ascii=False, separators=(',', ':')) + ';\n')
for c in out:
    print(f"{c['id']:14}{len(c['t'])}")
