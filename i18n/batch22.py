import json, os

keys = [
 "أوضاع فحص",
 "ملفات بلد جاهزة",
 "ملف بيطلع من جهازك",
 "ورقة مراجعة للطباعة",
 "اسحب الملف هنا",
 "أي ملف Excel أو CSV — والأداة تعرف نوعه وتطلعلك النتيجة على طول.",
 "الوضع التلقائي: ارفع الملف والأداة تختار. الاختيار اليدوي تحت لو عايز تتحكم إنت.",
 "حلّل الملف",
 "اختار ملفات من جهازك",
 "فاتورة أو دفعة، مع الأكواد والحسابات وورقة مراجعة.",
]

T = {
 "fr": ["modes de contrôle", "profils pays", "fichiers envoyés à un serveur", "feuille de revue imprimable",
        "Déposez le fichier ici",
        "Tout fichier Excel ou CSV — l'outil reconnaît son type et vous donne le résultat tout de suite.",
        "Automatique : déposez le fichier, l'outil choisit. Choisissez manuellement ci-dessous si vous voulez garder la main.",
        "Analyser le fichier", "Choisir des fichiers sur votre appareil",
        "Une facture ou un lot, avec les codes, les totaux et une feuille de revue."],
 "es": ["modos de comprobación", "perfiles de país", "archivos enviados a un servidor", "hoja de revisión imprimible",
        "Arrastra el archivo aquí",
        "Cualquier archivo Excel o CSV: la herramienta detecta qué es y te da el resultado al momento.",
        "Automático: sube el archivo y la herramienta elige. Elige manualmente abajo si quieres control.",
        "Analizar el archivo", "Elegir archivos de tu dispositivo",
        "Una factura o un lote, con los códigos, los totales y una hoja de revisión."],
 "de": ["Prüfmodi", "Länderprofile", "an einen Server gesendete Dateien", "druckbares Prüfblatt",
        "Datei hier ablegen",
        "Jede Excel- oder CSV-Datei – das Tool erkennt sie und liefert sofort das Ergebnis.",
        "Automatisch: Datei ablegen, das Tool wählt. Unten manuell wählen, wenn du selbst entscheiden willst.",
        "Datei analysieren", "Dateien vom Gerät wählen",
        "Eine Rechnung oder ein Stapel, mit Codes, Summen und einem Prüfblatt."],
 "pt": ["modos de verificação", "perfis de país", "arquivos enviados a um servidor", "folha de revisão para imprimir",
        "Arraste o arquivo aqui",
        "Qualquer arquivo Excel ou CSV — a ferramenta descobre o que é e mostra o resultado na hora.",
        "Automático: envie o arquivo e a ferramenta escolhe. Escolha manualmente abaixo se quiser controle.",
        "Analisar o arquivo", "Escolher arquivos do seu dispositivo",
        "Uma fatura ou um lote, com os códigos, os totais e uma folha de revisão."],
 "ru": ["режимы проверки", "профили стран", "файлы, отправленные на сервер", "печатный лист проверки",
        "Перетащите файл сюда",
        "Любой файл Excel или CSV — инструмент сам определит тип и сразу покажет результат.",
        "Автоматически: загрузите файл, и инструмент выберет режим. Ниже можно выбрать вручную.",
        "Проверить файл", "Выбрать файлы с устройства",
        "Один счёт или пакет: с кодами, итогами и листом проверки."],
 "zh": ["检查模式", "国家配置", "发送到服务器的文件", "可打印的复核单",
        "将文件拖到此处",
        "任何 Excel 或 CSV 文件——工具会自动识别类型并立即给出结果。",
        "自动：上传文件，工具自行选择。想自己控制就在下方手动选择。",
        "分析文件", "从设备选择文件",
        "一张或一批发票，含编码、合计和复核单。"],
 "hi": ["जाँच मोड", "देश प्रोफ़ाइल", "सर्वर पर भेजी गई फ़ाइलें", "प्रिंट करने योग्य समीक्षा शीट",
        "फ़ाइल यहाँ छोड़ें",
        "कोई भी Excel या CSV फ़ाइल — टूल खुद पहचान लेता है और तुरंत नतीजा देता है।",
        "स्वचालित: फ़ाइल अपलोड करें और टूल चुन लेगा। नियंत्रण चाहिए तो नीचे खुद चुनें।",
        "फ़ाइल का विश्लेषण करें", "अपने डिवाइस से फ़ाइलें चुनें",
        "एक चालान या बैच, कोड, जोड़ और समीक्षा शीट के साथ।"],
 "id": ["mode pemeriksaan", "profil negara", "file dikirim ke server", "lembar tinjauan cetak",
        "Letakkan file di sini",
        "File Excel atau CSV apa pun — alat mengenali jenisnya dan langsung memberi hasil.",
        "Otomatis: unggah file dan alat memilih. Pilih manual di bawah bila ingin mengatur sendiri.",
        "Analisis file", "Pilih file dari perangkat Anda",
        "Satu faktur atau satu batch, dengan kode, total, dan lembar tinjauan."],
 "tr": ["kontrol modları", "ülke profilleri", "sunucuya gönderilen dosyalar", "yazdırılabilir inceleme sayfası",
        "Dosyayı buraya bırakın",
        "Herhangi bir Excel veya CSV dosyası — araç türünü anlar ve sonucu hemen verir.",
        "Otomatik: dosyayı yükleyin, araç seçsin. Kontrol sizde olsun isterseniz aşağıdan elle seçin.",
        "Dosyayı incele", "Cihazınızdan dosya seç",
        "Tek fatura veya bir grup: kodlar, toplamlar ve inceleme sayfasıyla."],
 "ur": ["جانچ کے موڈ", "ملکی پروفائل", "سرور کو بھیجی گئی فائلیں", "قابلِ طباعت جائزہ شیٹ",
        "فائل یہاں چھوڑیں",
        "کوئی بھی Excel یا CSV فائل — ٹول خود پہچان لیتا ہے اور فوراً نتیجہ دیتا ہے۔",
        "خودکار: فائل اپ لوڈ کریں اور ٹول چن لے گا۔ خود کنٹرول چاہیں تو نیچے سے منتخب کریں۔",
        "فائل کا تجزیہ کریں", "اپنے ڈیوائس سے فائلیں منتخب کریں",
        "ایک بل یا بیچ، کوڈز، میزان اور جائزہ شیٹ کے ساتھ۔"],
}

base = "i18n/translations"
added = {}
for code, vals in T.items():
    assert len(vals) == len(keys), (code, len(vals))
    p = os.path.join(base, code + ".json")
    data = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    n = 0
    for k, v in zip(keys, vals):
        if not data.get(k):
            data[k] = v
            n += 1
    json.dump(data, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    added[code] = n
print(added)
