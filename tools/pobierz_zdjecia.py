#!/usr/bin/env python3
"""Pobiera brakujące zdjęcia z Wikipedii/Wikimedia Commons do app/src/main/assets/img.

Działa przyrostowo: rusza tylko pozycje, których jeszcze nie ma albo którym
zmienił się tytuł artykułu. Zapisuje też autorów i licencje (zdjecia.json).
Zamiast tytułu artykułu można podać konkretny plik: Odpowiedź=File:Nazwa.jpg
"""
import hashlib, io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'app/src/main/assets/img')
META = os.path.join(ROOT, 'content/zdjecia.json')
UA = 'TheFloorHobbyApp/1.0 (https://github.com/Kacperpe/TheFloor) python-urllib'


def get(url, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            return urllib.request.urlopen(req, timeout=60).read()
        except Exception as e:
            wait = 5 * (i + 1)
            if getattr(e, 'code', 0) == 404 or i == tries - 1:
                raise
            time.sleep(wait)


def api(host, **p):
    p.update(format='json', formatversion='2')
    return json.loads(get(f'https://{host}/w/api.php?' + urllib.parse.urlencode(p)))


def chunks(xs, n):
    for i in range(0, len(xs), n):
        yield xs[i:i + n]


def key(cat, title):
    return cat + '_' + hashlib.sha1(title.encode()).hexdigest()[:10]


def main():
    items, cat = [], None
    for line in open(os.path.join(ROOT, 'content/zdjecia.txt'), encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        if line.startswith('@'):
            cat = line[1:].split(';')[0]
            continue
        title = line.split('=', 1)[1]
        items.append((key(cat, title), title))
    os.makedirs(OUT, exist_ok=True)
    meta = json.load(open(META, encoding='utf-8')) if os.path.exists(META) else {}
    want = {k for k, _ in items}
    for k in list(meta):
        if k not in want:
            del meta[k]
    for f in os.listdir(OUT):
        if f[:-5] not in want:
            os.remove(os.path.join(OUT, f))
    todo = [(k, t) for k, t in items
            if k not in meta or not os.path.exists(os.path.join(OUT, k + '.webp'))]
    print('do pobrania:', len(todo))

    # tytuł artykułu -> plik głównego zdjęcia
    files = {t: t[5:] for _, t in todo if t.startswith('File:')}
    titles = sorted({t for _, t in todo if not t.startswith('File:')})
    for ch in chunks(titles, 50):
        q = api('en.wikipedia.org', action='query', prop='pageimages', piprop='name',
                pilimit='50', redirects='1', titles='|'.join(ch))['query']
        step = {}
        for m in q.get('normalized', []) + q.get('redirects', []):
            step[m['from']] = m['to']
        pages = {p['title']: p.get('pageimage') for p in q['pages']}
        for t in ch:
            r = t
            for _ in range(4):
                r = step.get(r, r)
            files[t] = pages.get(r)

    # plik -> adres miniatury i licencja
    names = sorted({f.replace('_', ' ') for f in files.values() if f})
    info = {}
    for ch in chunks(names, 40):
        q = api('en.wikipedia.org', action='query', prop='imageinfo', iiprop='url|extmetadata',
                iiurlwidth='960', iiextmetadatafilter='Artist|LicenseShortName',
                titles='|'.join('File:' + n for n in ch))['query']
        norm = {m['to']: m['from'] for m in q.get('normalized', [])}
        for p in q['pages']:
            if p.get('imageinfo'):
                info[norm.get(p['title'], p['title'])[5:]] = p['imageinfo'][0]

    bad = []
    for k, t in todo:
        f = files.get(t)
        ii = info.get((f or '').replace('_', ' '))
        if not ii:
            bad.append(t)
            continue
        try:
            im = Image.open(io.BytesIO(get(ii.get('thumburl') or ii['url'])))
            if im.mode in ('RGBA', 'LA', 'P'):
                im = im.convert('RGBA')
                bg = Image.new('RGBA', im.size, 'white')
                im = Image.alpha_composite(bg, im)
            im = im.convert('RGB')
            im.thumbnail((640, 640))
            im.save(os.path.join(OUT, k + '.webp'), quality=66, method=6)
        except Exception as e:
            bad.append(f'{t} ({e})')
            continue
        em = ii.get('extmetadata', {})
        artist = re.sub(r'\s+', ' ', re.sub('<[^>]+>', '', em.get('Artist', {}).get('value', ''))).strip()
        meta[k] = {'t': t, 'plik': f.replace('_', ' '), 'autor': artist[:120],
                   'lic': em.get('LicenseShortName', {}).get('value', '')}
        time.sleep(0.15)
    json.dump(meta, open(META, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    open(os.path.join(ROOT, 'content/braki.txt'), 'w', encoding='utf-8').write('\n'.join(bad) + '\n' if bad else '')
    print('gotowe:', len(meta), 'braki:', len(bad))
    for b in bad:
        print('  brak:', b)


if __name__ == '__main__':
    main()
