#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مدقّق — بصمة app2.js في كل صفحة، بدل رقم بيتكتب بالإيد.

المشكلة: الصفحات بتحمّل app2.js?v=131، وapp2.js هو اللي بيحمّل وحدة مدقّق
بنسختها. لو الرقم ما اتغيّرش، متصفح الزائر بيفضل على app2.js قديم من الكاش
ويطلب وحدة قديمة، وإحنا مش شايفين ده لأن متصفح الاختبار جديد دايمًا.

الحل: الرقم = أول ٨ حروف من md5 محتوى app2.js. الملف بيتغيّر → الرقم بيتغيّر.

الاستخدام:
    python3 stamp-app2.py          # يحدّث الصفحات المخدومة + dist
    python3 stamp-app2.py --check  # يطبع الرقم الحالي ويقول فيه صفحات قديمة ولا لأ
"""
import os, re, sys, hashlib

ROOT = os.path.dirname(os.path.abspath(__file__))
APP2 = os.path.join(ROOT, 'app2.js')
TARGET_DIRS = ['.', 'en', 'fr', 'es', 'de', 'pt', 'ru', 'zh', 'hi', 'id', 'tr', 'ur',
               'i18n/src', 'dist']
PATTERN = re.compile(r'app2\.js\?v=[^"\'&\s]*')


def fingerprint():
    with open(APP2, 'rb') as fh:
        return hashlib.md5(fh.read()).hexdigest()[:8]


def pages():
    for d in TARGET_DIRS:
        base = os.path.join(ROOT, d)
        if not os.path.isdir(base):
            continue
        for name in os.listdir(base):
            if name.endswith('.html'):
                yield os.path.join(base, name)
        # مجلدات اللغات جوه dist
        if d == 'dist':
            for sub in os.listdir(base):
                subdir = os.path.join(base, sub)
                if os.path.isdir(subdir):
                    for name in os.listdir(subdir):
                        if name.endswith('.html'):
                            yield os.path.join(subdir, name)


def main():
    fp = fingerprint()
    check = '--check' in sys.argv
    changed, stale = 0, []
    for fp_path in pages():
        with open(fp_path, encoding='utf-8') as fh:
            html = fh.read()
        if 'app2.js?v=' not in html:
            continue
        found = set(PATTERN.findall(html))
        new = PATTERN.sub('app2.js?v=' + fp, html)
        if new != html:
            stale.append(os.path.relpath(fp_path, ROOT))
            if not check:
                with open(fp_path, 'w', encoding='utf-8') as fh:
                    fh.write(new)
                changed += 1
        elif found - {'app2.js?v=' + fp}:
            stale.append(os.path.relpath(fp_path, ROOT))
    print('app2 fingerprint:', fp)
    if check:
        print('stale pages:', len(stale))
        for p in stale:
            print('  -', p)
    else:
        print('updated pages:', changed)


if __name__ == '__main__':
    main()
