#!/usr/bin/env python3
"""
"Paranın gerçek değeri" için geçmiş veri tablosu: src/lib/market-history.ts dosyasını üretir.

Kaynaklar (ay sonu):
- TÜFE aylık % değişim: TCMB "Tüketici Fiyatları" sayfası (TÜİK verisi).
- Döviz: TCMB kur arşivi (ayın son iş günü, döviz alış).
- Altın / gümüş (USD/ons, ay sonu): data/metals.json (Alpha Vantage GOLD_SILVER_HISTORY; elle güncellenir).

Her ay TÜİK enflasyonu açıklayınca (ayın 3'ü):
    python3 scripts/market-history.py --fetch
ardından data/metals.json'a geçen ayın ay sonu ons fiyatlarını ekleyip yeniden çalıştırın, testleri koşun.
"""
import calendar
import datetime
import html
import json
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')
OUT = os.path.join(HERE, '..', 'src', 'lib', 'market-history.ts')
START = '2018-01'
TUFE_URL = 'https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Enflasyon+Verileri/Tuketici+Fiyatlari'
FX = ['USD', 'EUR', 'GBP', 'CHF']


def curl(url):
    r = subprocess.run(['curl', '-s', '-m', '30', '-A', 'Mozilla/5.0', '-w', '\n%{http_code}', url], capture_output=True, text=True)
    body, _, code = r.stdout.rpartition('\n')
    return code, body


def months(start, end):
    y, m = map(int, start.split('-'))
    while f'{y}-{m:02d}' <= end:
        yield f'{y}-{m:02d}'
        m += 1
        if m > 12:
            y, m = y + 1, 1


def fetch_tufe():
    code, s = curl(TUFE_URL)
    if code != '200':
        sys.exit(f'TÜFE sayfası alınamadı: {code}')
    d = {}
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', s, re.S):
        c = [html.unescape(re.sub('<[^>]+>', '', x)).strip() for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', row, re.S)]
        m = re.match(r'(\d\d)-(\d{4})$', c[0]) if c else None
        if m:
            d[f'{m[2]}-{m[1]}'] = {'yillik': float(c[1]), 'aylik': float(c[2])}
    json.dump(dict(sorted(d.items())), open(os.path.join(DATA, 'tufe.json'), 'w'), indent=0)
    return d


def fetch_fx(until):
    path = os.path.join(DATA, 'fx-month-end.json')
    have = json.load(open(path)) if os.path.exists(path) else {}
    for key in months(START, until):
        if key in have:
            continue
        y, m = map(int, key.split('-'))
        last = datetime.date(y, m, calendar.monthrange(y, m)[1])
        for back in range(10):
            day = last - datetime.timedelta(days=back)
            if day.weekday() >= 5:
                continue
            code, body = curl(f'https://www.tcmb.gov.tr/kurlar/{day:%Y%m}/{day:%d%m%Y}.xml')
            time.sleep(0.15)
            if code != '200' or 'Kod="USD"' not in body:
                continue
            fx = {}
            for c in FX:
                b = re.search(r'Kod="' + c + r'".*?<Unit>(\d+)</Unit>.*?<ForexBuying>([\d.]+)</ForexBuying>', body, re.S)
                if b:
                    fx[c] = round(float(b.group(2)) / int(b.group(1)), 4)
            have[key] = {'date': day.isoformat(), **fx}
            print(key, have[key], flush=True)
            break
    json.dump(dict(sorted(have.items())), open(path, 'w'), indent=0)
    return have


def check_tufe(t):
    """12 aylık değişimlerin çarpımı yıllık değişimi vermeli (TCMB tablosunun tutarlılığı)."""
    keys = sorted(t)
    for i in range(12, len(keys)):
        p = 1.0
        for k in keys[i - 11:i + 1]:
            p *= 1 + t[k]['aylik'] / 100
        if abs((p - 1) * 100 - t[keys[i]]['yillik']) > 0.35:
            sys.exit(f'TÜFE tutarsız: {keys[i]}')


def main():
    if '--fetch' in sys.argv:
        t = fetch_tufe()
        fetch_fx(max(t))
    t = json.load(open(os.path.join(DATA, 'tufe.json')))
    fx = json.load(open(os.path.join(DATA, 'fx-month-end.json')))
    metals = json.load(open(os.path.join(DATA, 'metals.json')))
    check_tufe(t)
    cpi_until = max(t)
    cpi = [t[k]['aylik'] for k in months(START, cpi_until)]
    # Ay sonu fiyatları: döviz ve madenin ikisi de olan aylar.
    n = min(len(metals['xau']), len(metals['xag']))
    price_until = list(months(metals['start'], '2100-12'))[n - 1]
    assert metals['start'] == START
    keys = list(months(START, price_until))
    missing = [k for k in keys if k not in fx]
    if missing:
        sys.exit(f'Döviz eksik: {missing}')

    def arr(xs, digits):
        return '[' + ', '.join(f'{x:.{digits}f}'.rstrip('0').rstrip('.') for x in xs) + ']'

    out = f"""/**
 * Geçmiş veri tablosu ("Paranın gerçek değeri"). ELLE DÜZENLEMEYİN: scripts/market-history.py üretir.
 *
 * - TÜFE aylık % değişim (TÜİK, TCMB yayını), {START} – {cpi_until}.
 * - Ay sonu döviz alış kurları (TCMB kur arşivi) ve altın/gümüş ons fiyatı (USD), {START} – {price_until}.
 * Diziler {START}'den başlar, her eleman bir ay.
 */
export const HISTORY_START = '{START}';
export const CPI_UNTIL = '{cpi_until}';
export const PRICES_UNTIL = '{price_until}';

/** TÜFE aylık % değişim. */
export const CPI_MONTHLY_PCT: number[] = {arr(cpi, 2)};

/** Ay sonu: 1 birim dövizin TL'si (döviz alış), altın/gümüş USD/ons. */
export const MONTH_END = {{
  USD: {arr([fx[k]['USD'] for k in keys], 4)},
  EUR: {arr([fx[k]['EUR'] for k in keys], 4)},
  GBP: {arr([fx[k]['GBP'] for k in keys], 4)},
  CHF: {arr([fx[k]['CHF'] for k in keys], 4)},
  XAU: {arr(metals['xau'][:n], 2)},
  XAG: {arr(metals['xag'][:n], 2)},
}};
"""
    open(OUT, 'w').write(out)
    print('yazıldı:', os.path.relpath(OUT), 'TÜFE', cpi_until, 'fiyat', price_until)


if __name__ == '__main__':
    main()
