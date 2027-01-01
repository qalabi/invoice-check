#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مدقّق — مصدر واحد للترجمة.

بيستخرج كل نص عربي ظاهر في ملفات الموقع، ويجمع الترجمة الموجودة لكل لغة
من cat.<lang>.js، ويطلّع ملف واحد i18n/source.json:
    { "نص عربي": { "de": "...", "fr": "..." } }
وبيطبع كام نص ناقص في كل لغة.

الاستخدام:
    python3 tools/i18n-source.py            # يبني المصدر ويطبع التغطية
    python3 tools/i18n-source.py --check     # يطبع الناقص بس (يفشل لو فيه ناقص)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ['fr', 'es', 'de', 'pt', 'ru', 'zh', 'hi', 'id', 'tr', 'ur']
FILES = ['index.html', 'tools.html', 'app.js',
         'decision/index.html', 'decision/tools.js', 'decision/opt.js', 'decision/master.js',
         'competitors/index.html', 'competitors/page.js',
         'e-invoice/index.html', 'e-invoice/peppol-validator.js', 'api/index.html']
FILES += ['competitors/data-%d.js' % i for i in range(1, 6)]

AR = re.compile(r'[\u0600-\u06FF]')


def ar_strings(path):
    s = open(path, encoding='utf-8').read()
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    out = set(re.findall(r"'([^'\\\n]*[\u0600-\u06FF][^'\\\n]*)'", s))
    out |= set(re.findall(r'"([^"\\\n]*[\u0600-\u06FF][^"\\\n]*)', s))
    out |= set(re.findall(r'>([^<>\n{}]*[\u0600-\u06FF][^<>\n{}]*)<', s))
    return {x.strip() for x in out if len(AR.findall(x)) >= 3}


def catalog(lang):
    p = os.path.join(ROOT, 'cat.%s.js' % lang)
    if not os.path.exists(p):
        return {}
    s = open(p, encoding='utf-8').read()
    try:
        start = s.index('=', s.index('"%s"' % lang)) + 1
        end = s.rindex('};')
        return json.loads(s[start:end + 1])
    except Exception:
        return {}


def main():
    keys = set()
    for f in FILES:
        p = os.path.join(ROOT, f)
        if os.path.exists(p):
            keys |= ar_strings(p)
    cats = {l: catalog(l) for l in LANGS}
    src = {}
    for k in sorted(keys):
        row = {l: cats[l][k] for l in LANGS if k in cats[l]}
        if row:
            src[k] = row
    out = os.path.join(ROOT, 'i18n', 'source.json')
    json.dump(src, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    missing_total = 0
    print('نصوص عربية ظاهرة: %d | في المصدر بمترجمات: %d' % (len(keys), len(src)))
    for l in LANGS:
        miss = [k for k in keys if k not in cats[l]]
        missing_total += len(miss)
        print('  %-3s مترجم %4d · ناقص %4d' % (l, len(keys) - len(miss), len(miss)))
    print('إجمالي الخانات الناقصة: %d' % missing_total)
    if '--check' in sys.argv and missing_total:
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
