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


# ---------------------------------------------------------------- ?v= لكل ملف
SITE = 'https://qalabi.github.io/invoice-check/'
VER_REF = re.compile(r"((?:https?://)?[A-Za-z0-9_][A-Za-z0-9_./-]*\.(?:js|css|json|webmanifest|png|svg|woff2))\?v=([A-Za-z0-9._-]+)")
# dist مخرَج بناء مش بيتخدم من الموقع: ?v= جواه بيحسب نسخة dist من الملف، والصفحات
# الحقيقية بتحسب نسخة الجذر — فلو دخل هنا يبقى فيه مصدرين للحقيقة. app2 في dist بيتختم لوحده.
SKIP_DIRS = {'.git', 'node_modules', 'vendor', '__pycache__', 'i18n/translations', 'dist'}
_hash_cache = {}


def file_hash(fp):
    if fp not in _hash_cache:
        with open(fp, 'rb') as fh:
            _hash_cache[fp] = hashlib.md5(fh.read()).hexdigest()[:8]
    return _hash_cache[fp]


def catset_hash():
    """cat.<lang>.js مش اسم واحد: app.js بيبني الاسم وقت التشغيل (cat.' + l + '.js).
    البصمة على كل الكتالوجات مع بعض — أي كتالوج بيتغيّر، الرقم بيتغيّر."""
    h = hashlib.md5()
    for name in sorted(os.listdir(ROOT)):
        if re.match(r'cat\.[a-z]{2}\.js$', name):
            with open(os.path.join(ROOT, name), 'rb') as fh:
                h.update(name.encode('utf-8'))
                h.update(fh.read())
    return h.hexdigest()[:8]


def resolve_ref(ref, page_dir):
    """None = مرجع خارجي مش بتاعنا (بيتساب زي ما هو). 'external' = مش لاقي الملف."""
    if ref.startswith('http'):
        if not ref.startswith(SITE):
            return 'external'
        ref = ref[len(SITE):]
    for base in (page_dir, ROOT):
        cand = os.path.normpath(os.path.join(base, ref))
        if os.path.isfile(cand):
            return cand
    return None


def versioned_files():
    out = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel = os.path.relpath(dirpath, ROOT)
        if rel != '.' and any(rel == d or rel.startswith(d + os.sep) for d in SKIP_DIRS):
            dirnames[:] = []
            continue
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith('.')]
        for name in filenames:
            if name.endswith('.html'):
                out.append(os.path.join(dirpath, name))
            elif name.endswith('.js') and dirpath == ROOT and not name.endswith('.min.js'):
                out.append(os.path.join(dirpath, name))
    return sorted(set(out))


def stamp_versions(check=False):
    """كل ?v= = بصمة محتوى الملف. مفيش رقم بيتكتب بالإيد.
    بيرجّع (عدد الملفات اللي اتغيّرت، قايمة القديم، قايمة اللي مش قادر أحلّه)."""
    changed, stale, unresolved = 0, [], []
    for fp in versioned_files():
        try:
            txt = open(fp, encoding='utf-8').read()
        except (OSError, UnicodeDecodeError):
            continue
        page_dir = os.path.dirname(fp)
        rel = os.path.relpath(fp, ROOT)

        def sub(m):
            ref, val = m.group(1), m.group(2)
            if ref == '.js':
                h = catset_hash()
            else:
                target = resolve_ref(ref, page_dir)
                if target == 'external':
                    return m.group(0)
                if not target:
                    if (rel, ref) not in unresolved:
                        unresolved.append((rel, ref))
                    return m.group(0)
                h = file_hash(target)
            if h != val:
                stale.append((rel, ref, val, h))
            return ref + '?v=' + h

        new = VER_REF.sub(sub, txt)
        if new != txt and not check:
            with open(fp, 'w', encoding='utf-8') as fh:
                fh.write(new)
            changed += 1
    return changed, stale, unresolved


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
    if not check:
        # ?v= بيغيّر محتوى الملفات اللي بنحسب بصمتها، والبصمة دي بتغيّر ?v= تاني.
        # فبنكرّر لحد ما الحالة تثبت — نقطة ثابتة، مش ترتيب عشوائي.
        for it in range(1, 7):
            _hash_cache.clear()
            vchanged, _vstale, _un = stamp_versions(False)
            stamp_sw(False)
            if not vchanged:
                print('?v= stabilized after', it - 1, 'passes')
                break
        else:
            print('WARN: ?v= لم يستقر بعد 6 مرات')
    _hash_cache.clear()
    vchanged, vstale, unresolved = stamp_versions(check)
    print('?v= files changed:', vchanged, '| stale ?v= values:', len(vstale), '| unresolved refs:', len(unresolved))
    if check:
        for rel, ref, old_v, new_v in vstale[:15]:
            print('  ?v= %-28s %-30s %s -> %s' % (rel, ref, old_v, new_v))
        if len(vstale) > 15:
            print('  ... و %d غيرهم' % (len(vstale) - 15))
        for rel, ref in unresolved[:10]:
            print('  UNRESOLVED %s: %s' % (rel, ref))
        print('stale pages:', len(stale))
        for p in stale:
            print('  -', p)
        bad = 0
        if vstale:
            bad += 1
            print('FAIL: %d ?v= مش مطابق لمحتوى الملف — شغّل python3 stamp-app2.py' % len(vstale))
        if unresolved:
            print('WARN: %d مرجع ?v= مش لاقي ملفه (مش بيفشل، بس لازم يتراجع)' % len(unresolved))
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
