#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مدقّق — فجوة الإنجليزي: كل نص عربي ظاهر مالوش إنجليزي.

المصدر: نفس قايمة ملفات i18n-source.py.
الإنجليزي بيتجمّع من ٣ أماكن:
  1) أزواج T('عربي','english') في الكود.
  2) قاموس EN جوه app.js.
  3) window.MQ_I18N_EN في cat.madq.js.
أي نص عربي مش في التلاتة = فجوة.

    python3 tools/i18n-en-gap.py            # الأرقام + أكبر الملفات
    python3 tools/i18n-en-gap.py --list     # كل الناقص، ملف ملف
"""
import json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ['index.html', 'tools.html', 'app.js', 'app2.js',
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


def span_pairs(path):
    """<span class=i18n-ar>عربي</span><span class=i18n-en>English</span> — الإنجليزي موجود في الـHTML نفسه."""
    if not path.endswith('.html'):
        return set()
    s = open(path, encoding='utf-8').read()
    rx = re.compile(r'class="[^"]*(?:i18n-ar|t-ar)[^"]*"[^>]*>(.*?)</span>\s*<span[^>]*class="[^"]*(?:i18n-en|t-en)[^"]*"[^>]*>(.*?)</span>', re.S)
    out = set()
    for a, e in rx.findall(s):
        a = re.sub(r'<[^>]+>', '', a).strip()
        e = re.sub(r'<[^>]+>', '', e).strip()
        if a and e and AR.search(a):
            out.add(a)
    return out


def en_pairs(path):
    """T('عربي','english') — بما فيها اللي على أكتر من سطر."""
    s = open(path, encoding='utf-8').read()
    return set(re.findall(r"T\(\s*'([^'\\\n]*[\u0600-\u06FF][^'\\\n]*)'\s*,\s*'([^'\\\n]+)'", s))


def js_object(path, marker):
    """يقرا كائن JS ({...}) اللي بيبدأ بعد marker ويرجّع مفاتيحه."""
    if not os.path.exists(path):
        return set()
    s = open(path, encoding='utf-8').read()
    i = s.find(marker)
    if i < 0:
        return set()
    j = s.find('{', i)
    depth, k = 0, j
    while k < len(s):
        if s[k] == '{':
            depth += 1
        elif s[k] == '}':
            depth -= 1
            if depth == 0:
                break
        k += 1
    body = s[j:k + 1]
    return set(re.findall(r"'([^'\\\n]*[\u0600-\u06FF][^'\\\n]*)'\s*:", body)) | \
           set(re.findall(r'"([^"\\\n]*[\u0600-\u06FF][^"\\\n]*)"\s*:', body))


def main():
    have = set()
    for f in FILES:
        p = os.path.join(ROOT, f)
        if not os.path.exists(p):
            continue
        for a, e in en_pairs(p):
            if e.strip():
                have.add(a.strip())
    have |= js_object(os.path.join(ROOT, 'app.js'), 'const EN = {')
    have |= js_object(os.path.join(ROOT, 'cat.madq.js'), 'MQ_I18N_EN')
    for f in FILES:
        have |= span_pairs(os.path.join(ROOT, f))

    per_file = collections.OrderedDict()
    total = set()
    allar = set()
    for f in FILES:
        p = os.path.join(ROOT, f)
        if not os.path.exists(p):
            continue
        strs = ar_strings(p)
        allar |= strs
        miss = {x for x in strs if x not in have}
        if miss:
            per_file[f] = miss
        total |= miss

    covered = len(allar & have)
    print('نصوص عربية ظاهرة: %d · لها إنجليزي: %d · بلا إنجليزي: %d' % (
        len(allar), covered, len(allar - have)))
    for f, miss in sorted(per_file.items(), key=lambda kv: -len(kv[1])):
        print('  %-32s %4d' % (f, len(miss)))
    if '--list' in sys.argv:
        for f, miss in sorted(per_file.items(), key=lambda kv: -len(kv[1])):
            print('\n== ' + f)
            for x in sorted(miss):
                print('  ' + x[:160].replace('\n', ' '))


if __name__ == '__main__':
    main()
