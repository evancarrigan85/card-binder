#!/usr/bin/env python3
"""Fill in the past of the sealed products' prices over time (tcgp/h/), from tcgcsv.com's daily archives of TCGplayer's
prices, so a chart of what a pack or a box has sold for starts long before the first weekly copy.

tools/tcgplayer.mjs keeps tcgp/h/<set>.json going, a day a week; this adds the 1st and 15th of each month from
February 2024 (the archives start on 8 February 2024) up to a week before the copy's own day. Each archive is one day
of every TCGplayer price, about 3 MB packed with 7-Zip's PPMd method, which Python reads with py7zr:

    pip install py7zr
    node tools/tcgplayer.mjs                 # first, so tcgp/ lists today's sealed products
    python3 -I tools/tcgp-history.py         # [--from 2024-02-15] [--to 2026-12-01] [folder, default tcgp]
    node tools/tcgp-check.mjs                # it must say "fine"

It reads only the sets with sealed products, keeps nothing it downloads, sends no personal details (a generic
User-Agent), and never changes a day already in a file. A day missing from the archive is skipped and said."""
import json, math, os, shutil, sys, tempfile, time, urllib.request
from datetime import date, timedelta

ARCHIVE = 'https://tcgcsv.com/archive/tcgplayer/prices-{}.ppmd.7z'
UA = 'card-binder (a fan-made card binder page)'
CAT = {'en': 3, 'ja': 85}  # TCGplayer's "Pokemon" and "Pokemon Japan"


def args():
    a, out = sys.argv[1:], {'from': '2024-02-15', 'to': None, 'dir': 'tcgp'}
    i = 0
    while i < len(a):
        if a[i] in ('--from', '--to'):
            out[a[i][2:]] = a[i + 1]; i += 2
        else:
            out['dir'] = a[i]; i += 1
    return out


def days(start, end):
    d = date.fromisoformat(start)
    while d <= end:
        if d.day in (1, 15):
            yield d.isoformat()
        d += timedelta(days=1)


def cents(x):
    return None if x is None else math.floor(x * 100 + 0.5) / 100


def num(x):  # as JavaScript writes it: 85, not 85.0
    return None if x is None else (int(x) if x == int(x) else x)


def write(path, h):
    lines = [json.dumps(k) + ':' + json.dumps([num(x) for x in v], separators=(',', ':')) for k, v in h['p'].items()]
    with open(path, 'w') as f:
        f.write('{"id":' + str(h['id']) + ',"d":' + json.dumps(h['d'], separators=(',', ':')) + ',"p":{\n' + ',\n'.join(lines) + '}}\n')


def fetch(url, to, tries=4):
    for i in range(1, tries + 1):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=120) as r, open(to, 'wb') as f:
                shutil.copyfileobj(r, f)
            return True
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
            if i == tries:
                raise
        except Exception:
            if i == tries:
                raise
        time.sleep(2 * i)


def main():
    import py7zr  # pip install py7zr
    o = args()
    idx = json.load(open(os.path.join(o['dir'], 'sets.json')))
    made = date.fromisoformat(idx['made'])
    end = date.fromisoformat(o['to']) if o['to'] else made - timedelta(days=7)
    sets = {}  # set id → (language, its sealed products' ids)
    for sid, lang, *_ in idx['sets']:
        d = json.load(open(os.path.join(o['dir'], f'{sid}.json')))
        if d.get('s'):
            sets[sid] = (lang, {r[1] for r in d['s']})
    hist = {sid: json.load(open(os.path.join(o['dir'], 'h', f'{sid}.json'))) for sid in sets}
    want = [d for d in days(o['from'], end) if any(d not in h['d'] for h in hist.values())]
    print(f'{len(sets)} sets with sealed products; {len(want)} days to read, {want[0] if want else "-"} to {want[-1] if want else "-"}')
    got = {sid: {} for sid in sets}  # set → day → product → price
    tmp = tempfile.mkdtemp(prefix='tcgp-history-')
    try:
        for n, day in enumerate(want, 1):
            arc = os.path.join(tmp, 'day.7z')
            if not fetch(ARCHIVE.format(day), arc):
                print(f'{day}: not in the archive, skipped'); continue
            with py7zr.SevenZipFile(arc) as z:
                names = set(z.getnames())
                targets = [f'{day}/{CAT[lang]}/{sid}/prices' for sid, (lang, _) in sets.items() if f'{day}/{CAT[lang]}/{sid}/prices' in names]
                z.extract(path=tmp, targets=targets)
            k = 0
            for sid, (lang, pids) in sets.items():
                f = os.path.join(tmp, day, str(CAT[lang]), str(sid), 'prices')
                if not os.path.exists(f):
                    continue
                for x in json.load(open(f)).get('results', []):
                    if x.get('productId') in pids and x.get('marketPrice') is not None and x['productId'] not in got[sid].setdefault(day, {}):
                        got[sid][day][x['productId']] = cents(x['marketPrice']); k += 1
            print(f'{day}: {k} prices ({n} of {len(want)})', flush=True)
            shutil.rmtree(os.path.join(tmp, day), ignore_errors=True); os.remove(arc)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    added = 0
    for sid, h in hist.items():
        old = dict(zip(h['d'], range(len(h['d']))))
        new_days = [d for d in got[sid] if d not in old and got[sid][d]]
        if not new_days:
            continue
        d_all = sorted(set(h['d']) | set(new_days))
        p = {}
        for k, v in h['p'].items():
            p[k] = [v[old[d]] if d in old else got[sid].get(d, {}).get(int(k)) for d in d_all]
        while len(d_all) > 1 and all(v[0] is None for v in p.values()):  # days before any of them had a price
            d_all.pop(0)
            for v in p.values():
                v.pop(0)
        write(os.path.join(o['dir'], 'h', f'{sid}.json'), {'id': sid, 'd': d_all, 'p': p})
        added += len(new_days)
    print(f'added {added} set-days of prices; now run node tools/tcgp-check.mjs')


if __name__ == '__main__':
    main()
