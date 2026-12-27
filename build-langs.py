#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مدقّق — مسارات لغات حقيقية /fr/ /de/ … بدل ?lang=xx.

المصدر: i18n/src/index.html (نسخة مجمّدة) — والصفحة واحدة لأن الموقع SPA.
الناتج: dist/ — العربي في الجذر، و11 لغة في مجلداتها، وsitemap بالمبدلات.
"""
import os, re, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')
SRC = os.path.join(ROOT, 'i18n', 'src')
BASE = 'https://qalabi.github.io/invoice-check'
LANGS = ['ar', 'en', 'fr', 'es', 'de', 'pt', 'ru', 'zh', 'hi', 'id', 'tr', 'ur']
RTL = {'ar', 'ur'}
KEEP = {'.git', 'dist', 'i18n', 'node_modules'}


def url(lang):
    return BASE + '/' if lang == 'ar' else BASE + '/' + lang + '/'


def head_block(lang):
    out = ['<link rel="canonical" href="%s">' % url(lang)]
    for l in LANGS:
        out.append('<link rel="alternate" hreflang="%s" href="%s">' % (l, url(l)))
    out.append('<link rel="alternate" hreflang="x-default" href="%s">' % url('ar'))
    return ''.join(out)


def absolutize(html):
    def sub(m):
        a, v = m.group(1), m.group(2)
        if v.startswith(('http://', 'https://', '//', '#', 'mailto:', 'data:', 'javascript:', '/')):
            return m.group(0)
        return a + '="' + BASE + '/' + v + '"'
    return re.sub(r'(href|src)="([^"]+)"', sub, html)


def build_page(src, lang):
    h = src
    d = 'rtl' if lang in RTL else 'ltr'
    h = re.sub(r'<html[^>]*>', '<html lang="%s" dir="%s">' % (lang, d), h, count=1)
    h = re.sub(r'<link rel="canonical"[^>]*>', '', h)
    h = re.sub(r'<link rel="alternate" hreflang="[^"]*"[^>]*>', '', h)
    h = absolutize(h)
    h = h.replace('</head>', head_block(lang) + '</head>', 1)
    # كل صفحة لغتها مثبتة من المسار — حتى العربي، عشان <html lang> ما يتغيّرش من التخزين
    h = h.replace('</head>', '<script>window.MADQ_FIXED_LANG="%s";</script>' % lang + '</head>', 1)
    # ?lang=xx يتحوّل للمسار الصح من أي صفحة (حتى العربي)
    redirect = ('<script>(function(){var m=/[?&]lang=([a-z]{2})(?:&|$)/.exec(location.search);'
                "if(!m||m[1]==='%s')return;"
                "if(m[1]==='ar'){location.replace('%s/'+location.hash);return;}"
                "location.replace('%s/'+m[1]+'/'+location.hash);})();</script>") % (lang, BASE, BASE)
    h = h.replace('</head>', redirect + '</head>', 1)
    return h


def sitemap():
    rows = []
    for l in LANGS:
        rows.append('  <url><loc>%s</loc>' % url(l))
        for l2 in LANGS:
            rows.append('    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>' % (l2, url(l2)))
        rows.append('    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % url('ar'))
        rows.append('  </url>')
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
            + '\n'.join(rows) + '\n</urlset>\n')


def main():
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)
    for name in os.listdir(ROOT):
        if name in KEEP or name.endswith('.html') or name == 'sitemap.xml':
            continue
        s, d = os.path.join(ROOT, name), os.path.join(DIST, name)
        shutil.copytree(s, d) if os.path.isdir(s) else shutil.copy2(s, d)
    src = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
    n = 0
    for lang in LANGS:
        html = build_page(src, lang)
        if lang == 'ar':
            out = os.path.join(DIST, 'index.html')
        else:
            os.makedirs(os.path.join(DIST, lang), exist_ok=True)
            out = os.path.join(DIST, lang, 'index.html')
        open(out, 'w', encoding='utf-8').write(html)
        n += 1
    open(os.path.join(DIST, 'sitemap.xml'), 'w', encoding='utf-8').write(sitemap())
    print('langs:', len(LANGS), '| files:', n, '| sitemap urls:', len(LANGS))


if __name__ == '__main__':
    main()
