/* مدقّق — ترجمات النصوص الجديدة (الهيرو وصفحة الأدوات الإضافية) لكل لغة.
   بتتدمج في الكتالوج بعد تحميله، والمفتاح هو النص العربي زي باقي الكتالوج. */
(function () {
  'use strict';
  var ADD = {
    fr: {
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
