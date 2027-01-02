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



META = {
 'en': ('Mudaqqiq — check your files before you submit',
        "Mudaqqiq — check your invoices and files before you approve them: item codes, line data, calculations, your requirements, or a full company file analysis. Files are read in the browser.", 'en_US'),
 'fr': ("Mudaqqiq — vérifiez vos fichiers avant l'envoi",
        "Mudaqqiq — vérifiez vos factures et vos fichiers avant de les valider : codes d'articles, données des lignes, calculs, vos exigences ou l'analyse complète d'un dossier d'entreprise. Tout est lu dans le navigateur.", 'fr_FR'),
 'es': ('Mudaqqiq — revisa tus archivos antes de enviarlos',
        'Mudaqqiq — revisa tus facturas y archivos antes de aprobarlos: códigos de artículo, datos de las líneas, cálculos, tus requisitos o el análisis completo de un archivo de empresa. Todo se lee en el navegador.', 'es_ES'),
 'de': ('Mudaqqiq — Dateien prüfen, bevor Sie sie einreichen',
        'Mudaqqiq — prüfen Sie Ihre Rechnungen und Dateien, bevor Sie sie freigeben: Artikelcodes, Positionsdaten, Berechnungen, Ihre Anforderungen oder die vollständige Analyse einer Firmendatei. Alles läuft im Browser.', 'de_DE'),
 'pt': ('Mudaqqiq — verifique seus arquivos antes de enviar',
        'Mudaqqiq — verifique suas faturas e arquivos antes de aprová-los: códigos de item, dados das linhas, cálculos, seus requisitos ou a análise completa de um arquivo da empresa. Tudo é lido no navegador.', 'pt_BR'),
 'ru': ('Mudaqqiq — проверьте файлы перед отправкой',
        'Mudaqqiq — проверьте счета и файлы до утверждения: коды позиций, данные строк, расчёты, ваши требования или полный анализ файла компании. Всё обрабатывается в браузере.', 'ru_RU'),
 'zh': ('Mudaqqiq — 提交前检查你的文件',
        'Mudaqqiq — 提交前检查你的发票和文件：物料编码、明细行数据、计算、你的要求，或完整的公司文件分析。所有内容都在浏览器中读取。', 'zh_CN'),
 'hi': ('Mudaqqiq — भेजने से पहले फ़ाइलें जाँचें',
        'Mudaqqiq — जमा करने से पहले अपने इनवॉइस और फ़ाइलें जाँचें: आइटम कोड, पंक्ति डेटा, गणनाएँ, आपकी आवश्यकताएँ, या पूरी कंपनी फ़ाइल का विश्लेषण। सब कुछ ब्राउज़र में पढ़ा जाता है।', 'hi_IN'),
 'id': ('Mudaqqiq — periksa berkas sebelum dikirim',
        'Mudaqqiq — periksa faktur dan berkas Anda sebelum disetujui: kode item, data baris, perhitungan, kebutuhan Anda, atau analisis berkas perusahaan secara penuh. Semua dibaca di browser.', 'id_ID'),
 'tr': ('Mudaqqiq — göndermeden önce dosyaları denetleyin',
        'Mudaqqiq — faturalarınızı ve dosyalarınızı onaylamadan önce denetleyin: ürün kodları, satır verileri, hesaplar, gereksinimleriniz veya tam bir şirket dosyası analizi. Her şey tarayıcıda okunur.', 'tr_TR'),
 'ur': ('Mudaqqiq — بھیجنے سے پہلے فائلیں جانچیں',
        'Mudaqqiq — جمع کرانے سے پہلے اپنے انوائس اور فائلیں جانچیں: آئٹم کوڈز، سطروں کا ڈیٹا، حساب، آپ کی ضروریات، یا کمپنی فائل کا مکمل تجزیہ۔ سب کچھ براؤزر میں پڑھا جاتا ہے۔', 'ur_PK'),
}


ATTR_TX = {"كود الصنف&#10;وصف الصنف&#10;إجمالي السطر&#10;الرقم الضريبي للعميل&#10;الكمية أكبر من 0": {"en": "Item code&#10;Item description&#10;Line total&#10;Customer tax number&#10;Quantity greater than 0", "fr": "Code article&#10;Description de l'article&#10;Total de la ligne&#10;Numéro fiscal du client&#10;Quantité supérieure à 0", "es": "Código de artículo&#10;Descripción del artículo&#10;Total de la línea&#10;NIF del cliente&#10;Cantidad mayor que 0", "de": "Artikelcode&#10;Artikelbeschreibung&#10;Zeilensumme&#10;Steuernummer des Kunden&#10;Menge größer als 0", "pt": "Código do item&#10;Descrição do item&#10;Total da linha&#10;Número fiscal do cliente&#10;Quantidade maior que 0", "ru": "Код позиции&#10;Описание позиции&#10;Итог строки&#10;Налоговый номер клиента&#10;Количество больше 0", "zh": "物料编码&#10;物料描述&#10;行合计&#10;客户税号&#10;数量大于 0", "hi": "आइटम कोड&#10;आइटम विवरण&#10;पंक्ति कुल&#10;ग्राहक कर संख्या&#10;मात्रा 0 से अधिक", "id": "Kode item&#10;Deskripsi item&#10;Total baris&#10;Nomor pajak pelanggan&#10;Jumlah lebih dari 0", "tr": "Ürün kodu&#10;Ürün açıklaması&#10;Satır toplamı&#10;Müşteri vergi numarası&#10;Miktar 0'dan büyük", "ur": "آئٹم کوڈ&#10;آئٹم کی تفصیل&#10;سطری کا مجموعہ&#10;گاہک کا ٹیکس نمبر&#10;مقدار 0 سے زیادہ"}, "خطوات الفحص": {"en": "Check steps", "fr": "Étapes de vérification", "es": "Pasos de la verificación", "de": "Prüfschritte", "pt": "Etapas da verificação", "ru": "Шаги проверки", "zh": "检查步骤", "hi": "जाँच के चरण", "id": "Langkah pemeriksaan", "tr": "Denetim adımları", "ur": "جانچ کے مراحل"}, "اختيار ملفات الفواتير": {"en": "Choose invoice files", "fr": "Choisir les fichiers de factures", "es": "Elegir archivos de facturas", "de": "Rechnungsdateien auswählen", "pt": "Escolher arquivos de faturas", "ru": "Выбор файлов счетов", "zh": "选择发票文件", "hi": "इनवॉइस फ़ाइलें चुनें", "id": "Pilih berkas faktur", "tr": "Fatura dosyalarını seç", "ur": "انوائس فائلیں منتخب کریں"}, "مصنع الواحة": {"en": "Delta Factory", "fr": "Usine du Delta", "es": "Fábrica del Delta", "de": "Delta-Werk", "pt": "Fábrica do Delta", "ru": "Завод «Дельта»", "zh": "三角洲工厂", "hi": "डेल्टा फ़ैक्टरी", "id": "Pabrik Delta", "tr": "Delta Fabrikası", "ur": "ڈیلٹا فیکٹری"}, "شاحن 20 واط": {"en": "20W charger", "fr": "Chargeur 20 W", "es": "Cargador de 20 W", "de": "20-W-Ladegerät", "pt": "Carregador de 20 W", "ru": "Зарядное устройство 20 Вт", "zh": "20 瓦充电器", "hi": "20W चार्जर", "id": "Pengisi daya 20 W", "tr": "20 W şarj cihazı", "ur": "20 واٹ چارجر"}, "شركة الأفق للتجارة": {"en": "Nile Trading Company", "fr": "Société commerciale du Nil", "es": "Compañía Comercial del Nilo", "de": "Nils Handelsgesellschaft", "pt": "Companhia Comercial do Nilo", "ru": "Торговая компания «Нил»", "zh": "尼罗河贸易公司", "hi": "नाइल ट्रेडिंग कंपनी", "id": "Perusahaan Dagang Nil", "tr": "Nil Ticaret Şirketi", "ur": "نیل تجارتی کمپنی"}, "إيجار المخزن — ديسمبر": {"en": "Warehouse rent — December", "fr": "Loyer de l'entrepôt — décembre", "es": "Alquiler del almacén — diciembre", "de": "Lagerhalle — Dezember", "pt": "Aluguel do armazém — dezembro", "ru": "Аренда склада — декабрь", "zh": "仓库租金 — 十二月", "hi": "गोदाम का किराया — दिसंबर", "id": "Sewa gudang — Desember", "tr": "Depo kirası — Aralık", "ur": "گودام کا کرایہ — دسمبر"}, "إيجار / كهربا / شحن": {"en": "Rent / electricity / freight", "fr": "Loyer / électricité / fret", "es": "Alquiler / electricidad / flete", "de": "Miete / Strom / Fracht", "pt": "Aluguel / eletricidade / frete", "ru": "Аренда / электричество / доставка", "zh": "租金 / 电费 / 运费", "hi": "किराया / बिजली / भाड़ा", "id": "Sewa / listrik / pengiriman", "tr": "Kira / elektrik / navlun", "ur": "کرایہ / بجلی / مال برداری"}, "قطعة": {"en": "pcs", "fr": "pce", "es": "pza", "de": "Stk", "pt": "un", "ru": "шт", "zh": "件", "hi": "इकाई", "id": "pcs", "tr": "adet", "ur": "عدد"}}


CATALOG_TAG = '<script src="madq-i18n-catalog.js?v=144"></script>'

def catalog_tag(lang):
    """الترجمات لكل لغة في ملف لوحدها: 810 كيلوبايت لكل زائر بقوا ~80 كيلوبايت."""
    if lang in ('ar', 'en'):
        return ''  # العربي هو النص الأصلي، والإنجليزي هو الاحتياطي في الكود — مش محتاجين كتالوج
    return '<script src="cat.%s.js?v=3"></script>' % lang

BUNDLE_FROM = 'madq-insights.js'   # من هنا لآخر الصفحة: وحدات تُدمج في ملف واحد

def bundle_sources(html):
    """قائمة ملفات الوحدات اللي بتتحمّل بعد app.js — بتتدمج في madq-bundle.js."""
    tags = [t.split('?')[0] for t in re.findall(r'<script src="([^"]+)"', html)]
    if BUNDLE_FROM not in tags:
        return []
    start = tags.index(BUNDLE_FROM)
    out = []
    for t in tags[start:]:
        if t.startswith('http') or t.startswith('//'):
            continue
        f = t.split('?')[0]
        if f.startswith('madq-i18n-catalog') or f.startswith('cat.'):
            continue
        if os.path.exists(os.path.join(ROOT, f)):
            out.append(f)
    return out

def make_bundle(files):
    parts = ['/* مدقق — وحدات مجمّعة في ملف واحد: عدد الطلبات من 59 إلى ~15. */']
    for f in files:
        parts.append('\n/* ---- %s ---- */\n' % f)
        parts.append(open(os.path.join(ROOT, f), encoding='utf-8').read())
    return ''.join(parts)

def localize_attrs(html, lang):
    for ar, table in ATTR_TX.items():
        v = table.get(lang)
        if not v:
            continue
        html = html.replace('"%s"' % ar, '"%s"' % v)
    return html

def url(lang):
    return BASE + '/' if lang == 'ar' else BASE + '/' + lang + '/'


LANG_CSS = ('<style>.langlinks{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:18px 12px 26px;'
            'font-size:12.5px}.langlinks a{color:inherit;opacity:.72;text-decoration:none;border:1px solid rgba(0,0,0,.12);'
            'border-radius:999px;padding:4px 10px}.langlinks a:hover{opacity:1}.langlinks a[aria-current]{opacity:1;font-weight:600}'
            '</style>')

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


REL_BAD = re.compile(r'(?:src|href)="(?!https?://|//|#|mailto:|data:|javascript:|tel:)([^"]*)"')

def assert_no_relative(html, lang, page):
    """حارس: أي مسار نسبي في صفحة لغة هيتحل جوّه مجلد اللغة ويرجع 404.
    البناء يفشل بدل ما الصفحة تتنشر مكسورة."""
    bad = sorted({m.group(1) for m in REL_BAD.finditer(html) if m.group(1).strip()})
    if bad:
        raise SystemExit('بناء مرفوض: مسار نسبي في %s/%s -> %s' % (lang, page, bad[:6]))


def build_page(src, lang):
    h = src
    # الترجمات: ملف اللغة دي بس. العربي مش محتاج كتالوج.
    h = h.replace(CATALOG_TAG, catalog_tag(lang))
    # الوحدات: تاج واحد بدل عشرات الطلبات (نفس الترتيب).
    for f in BUNDLE_FILES:
        h = re.sub(r'<script src="%s(\?[^"]*)?"></script>\s*' % re.escape(f), '', h)
    if BUNDLE_FILES:
        h = h.replace('</body>', '<script src="madq-bundle.js?v=1"></script>\n</body>', 1)
    d = 'rtl' if lang in RTL else 'ltr'
    h = re.sub(r'<html[^>]*>', '<html lang="%s" dir="%s">' % (lang, d), h, count=1)
    if lang in META:
        t, desc, loc = META[lang]
        h = re.sub(r'<title>[^<]*</title>', '<title>%s</title>' % t.replace('"', '&quot;'), h, count=1)
        h = re.sub(r'<meta name="description" content="[^"]*">',
                   '<meta name="description" content="%s">' % desc.replace('"', '&quot;'), h, count=1)
        h = re.sub(r'<meta property="og:title" content="[^"]*">',
                   '<meta property="og:title" content="%s">' % t.replace('"', '&quot;'), h, count=1)
        h = re.sub(r'<meta property="og:description" content="[^"]*">',
                   '<meta property="og:description" content="%s">' % desc.replace('"', '&quot;'), h, count=1)
        h = re.sub(r'<meta property="og:locale" content="[^"]*">',
                   '<meta property="og:locale" content="%s">' % loc, h, count=1)
        h = re.sub(r'<meta property="og:site_name" content="[^"]*">',
                   '<meta property="og:site_name" content="Mudaqqiq">', h, count=1)
        h = h.replace('"name": "مدقق"', '"name": "Mudaqqiq"', 1)
        h = re.sub(r'"description": "[^"]*"', '"description": "%s"' % desc.replace('"','\\"'), h, count=1)
    # مبدّل لغة بلينكات حقيقية في صفحة الأدوات: ١٢ لينك تعرّف محركات البحث بالنسخ المترجمة.
    if 'tools.html' in src:
        names = {'ar': 'العربية', 'en': 'English', 'fr': 'Français', 'es': 'Español', 'de': 'Deutsch',
                 'pt': 'Português', 'ru': 'Русский', 'zh': '中文', 'hi': 'हिन्दी', 'id': 'Bahasa Indonesia',
                 'tr': 'Türkçe', 'ur': 'اردو'}
        links = ''.join('<a href="%stools.html" hreflang="%s"%s>%s</a>' % (
            (BASE + '/' if l == 'ar' else BASE + '/' + l + '/'), l,
            ' aria-current="page"' if l == lang else '', names.get(l, l)) for l in LANGS)
        h = h.replace('</body>', '<nav class="langlinks" aria-label="Language">%s</nav>\n</body>' % links, 1)

    # صفحة الأدوات المترجمة يتيمة: كل لينك ليها من الصفحة الرئيسية يروح لنسخة اللغة نفسها.
    if lang != 'ar':
        h = re.sub(r'href="([^"]*?)tools\.html"', lambda m: 'href="%s/%s/tools.html"' % (BASE, lang), h)
        # أي صفحة فرعية ليها نسخة حقيقية في مجلد اللغة → اللينك يروح عليها.
        # الشرط على وجود المجلد نفسه، مش على قايمة مكتوبة بالإيد: القايمة كانت بتنسى لغة
        # فالزائر بيدوس «Decision tools» فيلاقي صفحة عربية. المجلد موجود = النسخة موجودة.
        for _sub in ('decision', 'competitors', 'e-invoice', 'api', 'accounts', 'certificate'):
            if os.path.isdir(os.path.join(ROOT, lang, _sub)):
                h = re.sub(r'href="([^"]*?)%s/"' % re.escape(_sub),
                           lambda m, _s=_sub: 'href="%s/%s/%s/"' % (BASE, lang, _s), h)
                h = re.sub(r'href="([^"]*?)%s/index\.html"' % re.escape(_sub),
                           lambda m, _s=_sub: 'href="%s/%s/%s/"' % (BASE, lang, _s), h)
        h = re.sub(r'href="([^"]*?)/\?mode=', lambda m: 'href="%s/%s/?mode=' % (BASE, lang), h)
    h = re.sub(r'<link rel="canonical"[^>]*>', '', h)
    h = re.sub(r'<link rel="alternate" hreflang="[^"]*"[^>]*>', '', h)
    h = absolutize(h)
    h = h.replace('</head>', head_block(lang) + LANG_CSS + '</head>', 1)
    # كل صفحة لغتها مثبتة من المسار — حتى العربي، عشان <html lang> ما يتغيّرش من التخزين
    h = h.replace('</head>', '<script>window.MADQ_FIXED_LANG="%s";</script>' % lang + '</head>', 1)
    # ?lang=xx يتحوّل للمسار الصح من أي صفحة (حتى العربي)
    redirect = ('<script>(function(){var m=/[?&]lang=([a-z]{2})(?:&|$)/.exec(location.search);'
                "if(!m||m[1]==='%s')return;"
                "if(m[1]==='ar'){location.replace('%s/'+location.hash);return;}"
                "location.replace('%s/'+m[1]+'/'+location.hash);})();</script>") % (lang, BASE, BASE)
    h = h.replace('</head>', redirect + '</head>', 1)
    h = localize_attrs(h, lang)
    return h


# ---------- صفحات داخلية مترجمة (أدوات القرار …) ----------
TRANSLATED = {'decision': ['de'], 'competitors': []}   # competitors بيتخفي لحد ما الصفحة تخلص ١٠٠٪   # لغة واحدة كل مرة، بعد ما تتأكد حيًّا

def build_decision(lang):
    """نسخة اللغة من decision/: نفس المصدر، بمسارات مطلقة وتحميل الكتالوج.
    العربي هو المصدر وما بيتغيّرش."""
    import os as _os
    src_dir = _os.path.join(ROOT, 'decision')
    out_dir = _os.path.join(DIST, lang, 'decision')
    _os.makedirs(out_dir, exist_ok=True)
    for name in ('index.html', 'tools.css', 'tools.js', 'opt.js', 'master.js'):
        s = open(_os.path.join(src_dir, name), encoding='utf-8').read()
        # مسارات مطلقة (الحارس هيرفض أي نسبي)
        # ../X من جوّه decision/ يعني جذر الموقع
        s = s.replace('"../', '"' + BASE + '/')
        # الباقي نسبي لنفس المجلد -> مجلد اللغة
        s = re.sub(r'(src|href)="(?!https?://|//|#|mailto:|data:|javascript:|/)', r'\1="' + BASE + '/' + lang + '/decision/', s)
        if name == 'index.html':
            d = 'rtl' if lang in RTL else 'ltr'
            s = re.sub(r'<html[^>]*>', '<html lang="%s" dir="%s">' % (lang, d), s, count=1)
            head = ('<script>window.MADQ_FIXED_LANG="%s";</script>' % lang
                    + '<script src="%s/madq-i18n.js?v=5"></script>' % BASE
                    + '<script src="%s/cat.%s.js?v=9"></script>' % (BASE, lang)
                    + '<script>(function(){function go(){try{'
                      'var c=(window.MQ_I18N_CATALOG||{})["%s"]||{};'
                      'var nodes=document.querySelectorAll(".t-ar");'
                      'for(var i=0;i<nodes.length;i++){var e=nodes[i];var k=(e.textContent||"").trim();'
                      'if(Object.prototype.hasOwnProperty.call(c,k)){e.textContent=c[k];'
                      'var sib=e.parentElement&&e.parentElement.querySelector(".t-en");if(sib)sib.style.display="none";}'
                      'else{var s2=e.parentElement&&e.parentElement.querySelector(".t-en");if(s2){e.style.display="none";s2.style.display="";}}'
                      '}}catch(err){}}if(document.readyState!=="loading")go();else document.addEventListener("DOMContentLoaded",go);})();</script>' % lang)
            s = s.replace('</head>', head + '</head>', 1)
        assert_no_relative(s, lang, 'decision/' + name)
        open(_os.path.join(out_dir, name), 'w', encoding='utf-8').write(s)


TEXT_TRANS = """<script>(function(){function go(){try{
var c=(window.MQ_I18N_CATALOG||{})["%s"]||{};
var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null,false),n,list=[];
while((n=w.nextNode()))list.push(n);
for(var i=0;i<list.length;i++){var v=list[i].nodeValue||"";var t=v.trim();
if(t&&Object.prototype.hasOwnProperty.call(c,t)){list[i].nodeValue=v.replace(t,c[t]);}}
}catch(e){}}if(document.readyState!=="loading")go();else document.addEventListener("DOMContentLoaded",go);})();</script>"""


def build_competitors(lang):
    """نسخة اللغة من competitors/: نفس المصدر، بمسارات مطلقة وترجمة من الكتالوج."""
    import os as _os
    src_dir = _os.path.join(ROOT, 'competitors')
    out_dir = _os.path.join(DIST, lang, 'competitors')
    _os.makedirs(out_dir, exist_ok=True)
    for name in _os.listdir(src_dir):
        if not name.endswith(('.html', '.js')):
            continue
        s = open(_os.path.join(src_dir, name), encoding='utf-8').read()
        s = s.replace('"../', '"' + BASE + '/')
        s = re.sub(r'(src|href)="(?!https?://|//|#|mailto:|data:|javascript:|/)', r'\1="' + BASE + '/' + lang + '/competitors/', s)
        if name.endswith('.html'):
            d = 'rtl' if lang in RTL else 'ltr'
            s = re.sub(r'<html[^>]*>', '<html lang="%s" dir="%s">' % (lang, d), s, count=1)
            head = ('<script>window.MADQ_FIXED_LANG="%s";</script>' % lang
                    + '<script src="%s/madq-i18n.js?v=5"></script>' % BASE
                    + '<script src="%s/cat.%s.js?v=9"></script>' % (BASE, lang)
                    + (TEXT_TRANS % lang))
            s = s.replace('</head>', head + '</head>', 1)
        assert_no_relative(s, lang, 'competitors/' + name)
        open(_os.path.join(out_dir, name), 'w', encoding='utf-8').write(s)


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


BUNDLE_FILES = []
BUNDLE_VER = '1'

def main():
    global BUNDLE_FILES
    _src = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
    BUNDLE_FILES = bundle_sources(_src)
    print('bundle:', len(BUNDLE_FILES), 'files')
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)
    for name in os.listdir(ROOT):
        if name in KEEP or name.endswith('.html') or name == 'sitemap.xml':
            continue
        s, d = os.path.join(ROOT, name), os.path.join(DIST, name)
        shutil.copytree(s, d) if os.path.isdir(s) else shutil.copy2(s, d)
    n = 0
    for page in ('index.html', 'tools.html'):
        fp = os.path.join(SRC, page)
        if not os.path.exists(fp):
            continue
        src = open(fp, encoding='utf-8').read()
        for lang in LANGS:
            html = build_page(src, lang)
            if page != 'index.html':
                html = html.replace('</title>', ' — Tools</title>', 1) if lang != 'ar' else html.replace('</title>', ' — أدوات</title>', 1)
                html = html.replace('<link rel="canonical" href="%s">' % url(lang),
                                    '<link rel="canonical" href="%s">' % (url(lang).rstrip('/') + '/tools.html'), 1)
            if lang == 'ar':
                out = os.path.join(DIST, page)
            else:
                os.makedirs(os.path.join(DIST, lang), exist_ok=True)
                out = os.path.join(DIST, lang, page)
            assert_no_relative(html, lang, page)
            open(out, 'w', encoding='utf-8').write(html)
            n += 1
    for _pg, _langs in TRANSLATED.items():
        for _l in _langs:
            build_decision(_l)
            print('translated page:', _pg, _l)
    for _l in TRANSLATED.get('competitors', []):
        build_competitors(_l)
        print('translated page: competitors', _l)
    if BUNDLE_FILES:
        body = make_bundle(BUNDLE_FILES)
        open(os.path.join(DIST, 'madq-bundle.js'), 'w', encoding='utf-8').write(body)
        # بصمة المحتوى: أي تغيير في أي وحدة يغيّر الرابط، فما حدش ياخد نسخة قديمة من الكاش
        global BUNDLE_VER
        import hashlib
        BUNDLE_VER = hashlib.md5(body.encode('utf-8')).hexdigest()[:8]
        for root_dir, _dirs, files in os.walk(DIST):
            for fn in files:
                if fn.endswith('.html'):
                    fp = os.path.join(root_dir, fn)
                    h = open(fp, encoding='utf-8').read()
                    if 'madq-bundle.js?v=' in h:
                        import re as _re
                        h = _re.sub(r'madq-bundle\.js\?v=[^"]*', 'madq-bundle.js?v=' + BUNDLE_VER, h)
                        open(fp, 'w', encoding='utf-8').write(h)
        print('bundle version:', BUNDLE_VER)
    # بصمة app2.js: الملف بيتغيّر → الرابط بيتغيّر → الكاش بيتكسر لوحده.
    # رقم بيتكتب بالإيد = باج بيستنى يحصل (زائر بموديول قديم وإحنا مش شايفينه).
    import hashlib as _hl
    _app2 = os.path.join(ROOT, 'app2.js')
    if os.path.exists(_app2):
        APP2_VER = _hl.md5(open(_app2, 'rb').read()).hexdigest()[:8]
        for root_dir, _dirs, files in os.walk(DIST):
            for fn in files:
                if fn.endswith('.html'):
                    fp = os.path.join(root_dir, fn)
                    h = open(fp, encoding='utf-8').read()
                    if 'app2.js?v=' in h:
                        h2 = re.sub(r'app2\.js\?v=[^"\']*', 'app2.js?v=' + APP2_VER, h)
                        if h2 != h:
                            open(fp, 'w', encoding='utf-8').write(h2)
        print('app2 version:', APP2_VER)
    # الخريطة الكاملة (٢٨ رابط) جاية من sitemap-source.xml — بتغلب المولَّد
    src_map = os.path.join(ROOT, 'sitemap-source.xml')
    if os.path.exists(src_map):
        # lastmod حقيقي = يوم إعادة البناء (الصفحات اتولّدت النهارده)
        import datetime as _dt
        _today = _dt.date.today().isoformat()
        _sm_txt = open(src_map, encoding='utf-8').read()
        _sm_txt = re.sub(r'(<loc>[^<]*</loc>)(?!\s*<lastmod>)',
                         lambda m: m.group(1) + '\n    <lastmod>' + _today + '</lastmod>', _sm_txt)
        open(os.path.join(DIST, 'sitemap.xml'), 'w', encoding='utf-8').write(_sm_txt)
    else:
        open(os.path.join(DIST, 'sitemap.xml'), 'w', encoding='utf-8').write(sitemap())
    _sm = os.path.join(DIST, 'sitemap.xml')
    _urls = open(_sm, encoding='utf-8').read().count('<url>') if os.path.exists(_sm) else 0
    print('langs:', len(LANGS), '| files:', n, '| sitemap urls:', _urls)


def stamp():
    """اسم كاش sw.js و?v=app2.js مشتقين من محتوى الملفات — بيتحسبوا بعد كل بناء
    عشان محدش ينسى، والقيمة حتمية فمفيش تصادم بين وكلاء."""
    import subprocess, sys
    sp = os.path.join(ROOT, 'stamp-app2.py')
    if os.path.exists(sp):
        try:
            out = subprocess.run([sys.executable, sp], cwd=ROOT, capture_output=True, text=True)
            for line in (out.stdout or '').splitlines():
                if 'service worker cache' in line or 'app2 fingerprint' in line:
                    print(line)
            if out.returncode:
                print(out.stderr.strip()[:500])
        except Exception as e:
            print('stamp skipped:', e)


if __name__ == '__main__':
    main()
    stamp()
