#!/usr/bin/env python3
"""Refresh scores in data/shows.json from the same public pages they came from.

    python3 scripts/refresh_scores.py            # everything, takes about 20 minutes
    python3 scripts/refresh_scores.py --limit 5  # quick check

It waits between requests on purpose. A score that can't be read is left as it was.
Editorial fields (ending, hook, note, interests, taste dials) are never touched: edit those by hand,
one show per line, in data/shows.json.
"""
import argparse, csv, gzip, io, json, pathlib, re, time, urllib.request

FILE = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'shows.json'

def get(url, raw=False):
    req = urllib.request.Request(url, headers={'User-Agent': 'next-watch personal watchlist (low volume)'})
    try:
        body = urllib.request.urlopen(req, timeout=60).read()
        return body if raw else body.decode('utf8', 'replace')
    except Exception as e:
        print('  could not read', url, e)

def rotten(t):
    m = re.search(r'\{"audienceScore":\{.*?"criticsScore":\{.*?\}', t or '')
    if not m: return None, None, None
    a, c = m.group(0).split('"criticsScore":')
    num = lambda s, k: (lambda x: int(x[1]) if x else None)(re.search(k + r'"?:"?(\d+)', s))
    return num(c, 'scorePercent'), num(a, 'scorePercent'), num(c, 'ratingCount')

def metacritic(t):
    c = re.search(r'"ratingValue":(\d+),"reviewCount":(\d+)', t or '')
    u = re.search(r'title="User score ([\d.]+) out of 10"[^>]*data-testid="global-score-value-wrapper"', t or '')
    return (int(c[1]) if c else None), (round(float(u[1]) * 10) if u else None), (int(c[2]) if c else None)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--limit', type=int); ap.add_argument('--dry-run', action='store_true')
    arg = ap.parse_args(); shows = json.loads(FILE.read_text()); ids = {o['id'] for o in shows}
    imdb = {}
    data = get('https://datasets.imdbws.com/title.ratings.tsv.gz', raw=True)
    if data:
        for row in csv.reader(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(data)), 'utf8'), delimiter='\t'):
            if row[0] in ids: imdb[row[0]] = (round(float(row[1]) * 10), round(int(row[2]) / 1000))
    for o in shows[:arg.limit]:
        old = list(o['s']); new = [None] * 6
        if o['id'] in imdb: new[0], o['v'] = imdb[o['id']]
        if o.get('ru'):
            new[1], new[2], n = rotten(get(o['ru'])); o['rn'] = n or o['rn']; time.sleep(1)
        if o.get('mu'):
            new[3], new[4], n = metacritic(get(o['mu'])); o['mn'] = n or o['mn']; time.sleep(1)
        if o.get('tu'):
            t = get('https://api.tvmaze.com/shows/' + o['tu'].split('/shows/')[1].split('/')[0]); avg = t and json.loads(t)['rating']['average']
            new[5] = round(avg * 10) if avg else None; time.sleep(.6)
        o['s'] = [n if n is not None else v for n, v in zip(new, old)]
        print(o['t'], old, '->', o['s'] if o['s'] != old else 'no change')
    if not arg.dry_run:
        FILE.write_text('[\n' + ',\n'.join(json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in shows) + '\n]')

if __name__ == '__main__': main()
