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

وبيختم كمان sw.js: اسم الكاش = madq-v<md5 أول ٨ حروف من محتوى ملفات الـSHELL>.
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


SW = os.path.join(ROOT, 'sw.js')


def shell_files(missing=None):
    """ملفات الـSHELL المذكورة في sw.js نفسها — نفس القائمة اللي الكاش بيحفظها.
    الملف الناقص ما يتخطاش في صمت: اسمه بيترجع في missing والبصمة بتفشل،
    لأن بصمة على ملفات ناقصة = اسم كاش بيدّعي إنه مالكة وهو مش مالكها."""
    try:
        txt = open(SW, encoding='utf-8').read()
    except OSError:
        return []
    m = re.search(r'const SHELL = \[(.*?)\];', txt, re.S)
    if not m:
        return []
    names = re.findall(r"'([^']+)'", m.group(1))
    out = []
    for n in names:
        if n in ('./', ''):
            continue
        fp = os.path.join(ROOT, n)
        if os.path.isfile(fp):
            out.append((n, fp))
        elif missing is not None:
            missing.append(n)
    return out


def shell_fingerprint(missing=None):
    """حتمية بالكامل: نفس محتوى الملفات = نفس الاسم بالحرف.
    مفيش تاريخ، مفيش وقت، مفيش ترتيب من نظام الملفات (sorted)، مفيش عشوائية.
    عشان كده أي وكيل يشغّل السكربت على نفس الشجرة بيطلع نفس sw.js."""
    h = hashlib.md5()
    for name, fp in sorted(shell_files(missing)):
        h.update(name.encode('utf-8'))
        with open(fp, 'rb') as fh:
            h.update(fh.read())
    return h.hexdigest()[:8]


def stamp_sw(check=False):
    """اسم كاش الـService Worker من محتوى ملفاته: أي نشر بيعمل كاش جديد ويمسح القديم.
    في وضع --check ما بيكتبش: بيقارن ويقول، ويرجّع (ver, current)."""
    if not os.path.exists(SW):
        return None, None
    missing = []
    ver = 'madq-v' + shell_fingerprint(missing)
    txt = open(SW, encoding='utf-8').read()
    m = re.search(r"const VER = '([^']*)';", txt)
    current = m.group(1) if m else None
    if not check:
        new = re.sub(r"const VER = '[^']*';", "const VER = '%s';" % ver, txt, count=1)
        if new != txt:
            with open(SW, 'w', encoding='utf-8') as fh:
                fh.write(new)
    return ver, current, missing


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
    ver, current, missing = stamp_sw(check)
    print('service worker cache:', current if check else ver, '(computed:', ver + ')')
    if check:
        print('stale pages:', len(stale))
        for p in stale:
            print('  -', p)
        bad = 0
        if missing:
            bad += 1
            print('FAIL: ملفات في SHELL مش موجودة:', ', '.join(missing))
        if current != ver:
            bad += 1
            print('FAIL: اسم الكاش في sw.js = %s، والمحسوب = %s — شغّل python3 stamp-app2.py' % (current, ver))
        if stale:
            bad += 1
            print('FAIL: صفحات فيها app2.js?v= قديم — شغّل python3 stamp-app2.py')
        print('RESULT:', 'OK' if not bad else 'STALE')
        sys.exit(1 if bad else 0)
    print('updated pages:', changed)


if __name__ == '__main__':
    main()
