/* مدقّق — ترجمات النصوص الجديدة (الهيرو وصفحة الأدوات الإضافية) لكل لغة.
   بتتدمج في الكتالوج بعد تحميله، والمفتاح هو النص العربي زي باقي الكتالوج. */
(function () {
  'use strict';
  var ADD = {
    fr: {
      "لوحة الوحدات": "Tableau des modules",
      "دفتر الديون": "Registre des dettes",
      "المرتجعات": "Retours",
      "ورق الكاشير": "Bordereau de caisse",
      "المشاريع": "Projets",
      "نسخة احتياطية واسترجاع": "Sauvegarde et restauration",
      "نزّل نسخة احتياطية": "Télécharger une sauvegarde",
      "استرجع من ملف": "Restaurer depuis un fichier",
      "قائمة أكوادك المسجّلة (اختياري)": "Votre liste de codes enregistrés (facultatif)",
      "ارفع قائمة الأكواد": "Importer la liste des codes",

      'اللوحة': "Tableau de bord",
      'فحص': "Contrôle",
      'المنافسون': "Concurrents",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Vérifiez votre facture avant que le portail ne la rejette',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Importez la facture : l’outil vous montre les erreurs et l’argent en jeu avant l’envoi.',
      'ارفع فاتورتك': 'Importer votre facture',
      'اجذب نموذج': 'Télécharger un exemple',
      'ملف ما بيطلع من جهازك.': 'Votre fichier ne quitte jamais votre appareil.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Entièrement gratuit — sans abonnement, sans carte, sans inscription.',
      'أدوات إضافية': 'Outils supplémentaires',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Tout ce qui n’est pas un contrôle de facture, au même endroit. Le contrôle a sa propre page ci-dessus.'
    },
    es: {
      "لوحة الوحدات": "Panel de módulos",
      "دفتر الديون": "Libro de deudas",
      "المرتجعات": "Devoluciones",
      "ورق الكاشير": "Hoja de caja",
      "المشاريع": "Proyectos",
      "نسخة احتياطية واسترجاع": "Copia de seguridad y restauración",
      "نزّل نسخة احتياطية": "Descargar una copia",
      "استرجع من ملف": "Restaurar desde un archivo",
      "قائمة أكوادك المسجّلة (اختياري)": "Tu lista de códigos registrados (opcional)",
      "ارفع قائمة الأكواد": "Sube la lista de códigos",

      'اللوحة': "Panel",
      'فحص': "Revisión",
      'المنافسون': "Competidores",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Revisa tu factura antes de que el portal la rechace',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Sube la factura y la herramienta te muestra los errores y el dinero en riesgo antes de enviarla.',
      'ارفع فاتورتك': 'Sube tu factura',
      'اجذب نموذج': 'Descargar un ejemplo',
      'ملف ما بيطلع من جهازك.': 'Tu archivo nunca sale de tu dispositivo.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Totalmente gratis: sin suscripción, sin tarjeta y sin registro.',
      'أدوات إضافية': 'Herramientas adicionales',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Todo lo que no es revisión de facturas, en un solo lugar. La revisión tiene su propia página arriba.'
    },
    de: {
      "لوحة الوحدات": "Modulübersicht",
      "دفتر الديون": "Schuldenbuch",
      "المرتجعات": "Rücksendungen",
      "ورق الكاشير": "Kassenbeleg",
      "المشاريع": "Projekte",
      "نسخة احتياطية واسترجاع": "Sicherung und Wiederherstellung",
      "نزّل نسخة احتياطية": "Sicherung herunterladen",
      "استرجع من ملف": "Aus Datei wiederherstellen",
      "قائمة أكوادك المسجّلة (اختياري)": "Ihre registrierte Codeliste (optional)",
      "ارفع قائمة الأكواد": "Codeliste hochladen",

      'اللوحة': "Übersicht",
      'فحص': "Prüfung",
      'المنافسون': "Wettbewerber",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Prüfen Sie Ihre Rechnung, bevor das Portal sie ablehnt',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Laden Sie die Rechnung hoch: Das Werkzeug zeigt Fehler und gefährdetes Geld vor dem Versand.',
      'ارفع فاتورتك': 'Rechnung hochladen',
      'اجذب نموذج': 'Beispiel laden',
      'ملف ما بيطلع من جهازك.': 'Ihre Datei verlässt Ihr Gerät nie.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Völlig kostenlos — kein Abo, keine Karte, keine Anmeldung.',
      'أدوات إضافية': 'Weitere Werkzeuge',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Alles außer der Rechnungsprüfung an einem Ort. Die Prüfung hat ihre eigene Seite oben.'
    },
    pt: {
      "لوحة الوحدات": "Painel de módulos",
      "دفتر الديون": "Livro de dívidas",
      "المرتجعات": "Devoluções",
      "ورق الكاشير": "Folha de caixa",
      "المشاريع": "Projetos",
      "نسخة احتياطية واسترجاع": "Cópia de segurança e restauro",
      "نزّل نسخة احتياطية": "Baixar uma cópia",
      "استرجع من ملف": "Restaurar de um ficheiro",
      "قائمة أكوادك المسجّلة (اختياري)": "A sua lista de códigos registados (opcional)",
      "ارفع قائمة الأكواد": "Carregar a lista de códigos",

      'اللوحة': "Painel",
      'فحص': "Verificação",
      'المنافسون': "Concorrentes",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Verifique a sua fatura antes de o portal a rejeitar',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Carregue a fatura e a ferramenta mostra os erros e o dinheiro em risco antes do envio.',
      'ارفع فاتورتك': 'Carregar a fatura',
      'اجذب نموذج': 'Baixar um exemplo',
      'ملف ما بيطلع من جهازك.': 'O seu ficheiro nunca sai do seu dispositivo.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Totalmente grátis — sem assinatura, sem cartão e sem registo.',
      'أدوات إضافية': 'Ferramentas adicionais',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Tudo o que não é verificação de faturas num só lugar. A verificação tem a sua própria página acima.'
    },
    ru: {
      "لوحة الوحدات": "Панель модулей",
      "دفتر الديون": "Книга долгов",
      "المرتجعات": "Возвраты",
      "ورق الكاشير": "Кассовый лист",
      "المشاريع": "Проекты",
      "نسخة احتياطية واسترجاع": "Резервная копия и восстановление",
      "نزّل نسخة احتياطية": "Скачать копию",
      "استرجع من ملف": "Восстановить из файла",
      "قائمة أكوادك المسجّلة (اختياري)": "Ваш список кодов (необязательно)",
      "ارفع قائمة الأكواد": "Загрузить список кодов",

      'اللوحة': "Панель",
      'فحص': "Проверка",
      'المنافسون': "Конкуренты",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Проверьте счёт до того, как портал его отклонит',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Загрузите счёт — инструмент покажет ошибки и сумму под угрозой до отправки.',
      'ارفع فاتورتك': 'Загрузить счёт',
      'اجذب نموذج': 'Скачать образец',
      'ملف ما بيطلع من جهازك.': 'Ваш файл не покидает устройство.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Полностью бесплатно — без подписки, карты и регистрации.',
      'أدوات إضافية': 'Дополнительные инструменты',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Всё, что не проверка счетов, в одном месте. У проверки своя страница выше.'
    },
    tr: {
      "لوحة الوحدات": "Modül paneli",
      "دفتر الديون": "Borç defteri",
      "المرتجعات": "İadeler",
      "ورق الكاشير": "Kasa fişi",
      "المشاريع": "Projeler",
      "نسخة احتياطية واسترجاع": "Yedekleme ve geri yükleme",
      "نزّل نسخة احتياطية": "Yedek indir",
      "استرجع من ملف": "Dosyadan geri yükle",
      "قائمة أكوادك المسجّلة (اختياري)": "Kayıtlı kod listeniz (isteğe bağlı)",
      "ارفع قائمة الأكواد": "Kod listesini yükleyin",

      'اللوحة': "Panel",
      'فحص': "Kontrol",
      'المنافسون': "Rakipler",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Portal reddetmeden faturanızı kontrol edin',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Faturayı yükleyin; araç göndermeden önce hataları ve risk altındaki tutarı gösterir.',
      'ارفع فاتورتك': 'Faturanızı yükleyin',
      'اجذب نموذج': 'Örnek indir',
      'ملف ما بيطلع من جهازك.': 'Dosyanız cihazınızdan çıkmaz.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Tamamen ücretsiz — abonelik, kart ve kayıt yok.',
      'أدوات إضافية': 'Ek araçlar',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Fatura kontrolü dışındaki her şey tek yerde. Kontrolün kendi sayfası yukarıda.'
    },
    zh: {
      "لوحة الوحدات": "模块面板",
      "دفتر الديون": "债务台账",
      "المرتجعات": "退货",
      "ورق الكاشير": "收银单",
      "المشاريع": "项目",
      "نسخة احتياطية واسترجاع": "备份与恢复",
      "نزّل نسخة احتياطية": "下载备份",
      "استرجع من ملف": "从文件恢复",
      "قائمة أكوادك المسجّلة (اختياري)": "你的登记编码清单（可选）",
      "ارفع قائمة الأكواد": "上传编码清单",

      'اللوحة': "面板",
      'فحص': "检查",
      'المنافسون': "竞争对手",

      'افحص فاتورتك قبل ما البوابة ترفضها': '在门户拒绝之前检查你的发票',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': '上传发票，工具会在发送前告诉你错误和受影响的金额。',
      'ارفع فاتورتك': '上传发票',
      'اجذب نموذج': '下载示例',
      'ملف ما بيطلع من جهازك.': '你的文件不会离开你的设备。',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': '完全免费——无需订阅、无需银行卡、无需登录。',
      'أدوات إضافية': '附加工具',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': '所有非发票检查的功能都在一处。检查有单独的页面在上方。'
    },
    hi: {
      "لوحة الوحدات": "मॉड्यूल पैनल",
      "دفتر الديون": "उधार बही",
      "المرتجعات": "वापसी",
      "ورق الكاشير": "कैशियर पर्ची",
      "المشاريع": "परियोजनाएँ",
      "نسخة احتياطية واسترجاع": "बैकअप और पुनर्स्थापना",
      "نزّل نسخة احتياطية": "बैकअप डाउनलोड करें",
      "استرجع من ملف": "फ़ाइल से बहाल करें",
      "قائمة أكوادك المسجّلة (اختياري)": "आपकी पंजीकृत कोड सूची (वैकल्पिक)",
      "ارفع قائمة الأكواد": "कोड सूची अपलोड करें",

      'اللوحة': "डैशबोर्ड",
      'فحص': "जाँच",
      'المنافسون': "प्रतिस्पर्धी",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'पोर्टल के मना करने से पहले अपना बिल जाँचें',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'बिल अपलोड करें; भेजने से पहले टूल गलतियाँ और दाँव पर लगी रकम दिखाता है।',
      'ارفع فاتورتك': 'अपना बिल अपलोड करें',
      'اجذب نموذج': 'नमूना डाउनलोड करें',
      'ملف ما بيطلع من جهازك.': 'आपकी फ़ाइल आपके डिवाइस से बाहर नहीं जाती।',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'पूरी तरह मुफ़्त — कोई सदस्यता नहीं, कोई कार्ड नहीं, कोई लॉगिन नहीं।',
      'أدوات إضافية': 'अतिरिक्त टूल',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'बिल जाँच के अलावा सब कुछ एक जगह। जाँच का अपना पेज ऊपर है।'
    },
    id: {
      "لوحة الوحدات": "Panel modul",
      "دفتر الديون": "Buku utang",
      "المرتجعات": "Pengembalian",
      "ورق الكاشير": "Slip kasir",
      "المشاريع": "Proyek",
      "نسخة احتياطية واسترجاع": "Cadangan dan pemulihan",
      "نزّل نسخة احتياطية": "Unduh cadangan",
      "استرجع من ملف": "Pulihkan dari berkas",
      "قائمة أكوادك المسجّلة (اختياري)": "Daftar kode terdaftar Anda (opsional)",
      "ارفع قائمة الأكواد": "Unggah daftar kode",

      'اللوحة': "Dasbor",
      'فحص': "Pemeriksaan",
      'المنافسون': "Pesaing",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'Periksa faktur Anda sebelum portal menolaknya',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'Unggah faktur; alat ini menunjukkan kesalahan dan uang yang berisiko sebelum dikirim.',
      'ارفع فاتورتك': 'Unggah faktur Anda',
      'اجذب نموذج': 'Unduh contoh',
      'ملف ما بيطلع من جهازك.': 'Berkas Anda tidak pernah keluar dari perangkat.',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'Sepenuhnya gratis — tanpa langganan, tanpa kartu, tanpa masuk.',
      'أدوات إضافية': 'Alat tambahan',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'Semua yang bukan pemeriksaan faktur ada di satu tempat. Pemeriksaan punya halaman sendiri di atas.'
    },
    ur: {
      "لوحة الوحدات": "ماڈیول پینل",
      "دفتر الديون": "قرض دفتر",
      "المرتجعات": "واپسیاں",
      "ورق الكاشير": "کیشیئر پرچی",
      "المشاريع": "منصوبے",
      "نسخة احتياطية واسترجاع": "بیک اپ اور بحالی",
      "نزّل نسخة احتياطية": "بیک اپ ڈاؤن لوڈ کریں",
      "استرجع من ملف": "فائل سے بحال کریں",
      "قائمة أكوادك المسجّلة (اختياري)": "آپ کی رجسٹرڈ کوڈ فہرست (اختیاری)",
      "ارفع قائمة الأكواد": "کوڈ فہرست اپ لوڈ کریں",

      'اللوحة': "ڈیش بورڈ",
      'فحص': "جانچ",
      'المنافسون': "حریف",

      'افحص فاتورتك قبل ما البوابة ترفضها': 'پورٹل کے مسترد کرنے سے پہلے اپنا بل جانچیں',
      'ارفع الفاتورة، والأداة تقولك الأخطاء والفلوس على المحك قبل ما تبعتها.': 'بل اپ لوڈ کریں؛ بھیجنے سے پہلے اوزار غلطیاں اور داؤ پر لگی رقم دکھاتا ہے۔',
      'ارفع فاتورتك': 'اپنا بل اپ لوڈ کریں',
      'اجذب نموذج': 'نمونہ ڈاؤن لوڈ کریں',
      'ملف ما بيطلع من جهازك.': 'آپ کی فائل آپ کے آلے سے باہر نہیں جاتی۔',
      'مجاني بالكامل — مفيش اشتراك، ولا كارت، ولا تسجيل دخول.': 'مکمل مفت — کوئی سبسکرپشن، کوئی کارڈ، کوئی لاگ اِن نہیں۔',
      'أدوات إضافية': 'اضافی اوزار',
      'كل اللي مش فحص فواتير، في مكان واحد. الفحص ليه صفحته لوحده فوق.': 'بل جانچ کے علاوہ سب کچھ ایک جگہ۔ جانچ کا اپنا صفحہ اوپر ہے۔'
    }
  };
  var cat = window.MQ_I18N_CATALOG || (window.MQ_I18N_CATALOG = {});
  Object.keys(ADD).forEach(function (lang) {
    cat[lang] = cat[lang] || {};
    Object.keys(ADD[lang]).forEach(function (k) { if (!cat[lang][k]) cat[lang][k] = ADD[lang][k]; });
  });
})();
