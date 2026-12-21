# -*- coding: utf-8 -*-
import json, os
keys = [
 "فواتير فيها ملاحظات",
 "النوع زي ما اتكتب وقت الفحص، وبعدد المرات اللي ظهر فيها.",
 "الاسم اللي في الفاتورة",
 "ده اسم العميل/المورّد المكتوب في خانة الفاتورة نفسها، زي ما اتقرا من الملف.",
 "كل رقم هنا محسوب من سجلات الفحص نفسها. مفيش رقم مقدّر ولا رقم من برّه الأرشيف.",
 "المصدر: الأرشيف المحفوظ في المتصفح. سجّل دخولك والأرقام تيجي من حسابك على طول.",
 "المصدر: سجلات الأرشيف في حسابك (جدول madq_audits).",
]
T = {
 "fr": ["Factures avec remarques",
        "Le type tel qu'il a été écrit au moment de la vérification, avec le nombre de fois où il est apparu.",
        "Le nom sur la facture",
        "C'est le nom du client ou du fournisseur écrit dans le champ de la facture, tel qu'il a été lu dans le fichier.",
        "Chaque chiffre ici est calculé à partir des enregistrements de vérification eux-mêmes. Rien n'est estimé ni pris hors des archives.",
        "Source : les archives enregistrées dans ce navigateur. Connectez-vous et les chiffres viennent directement de votre compte.",
        "Source : les archives de votre compte (table madq_audits)."],
 "es": ["Facturas con avisos",
        "El tipo tal como se escribió al comprobar, con cuántas veces apareció.",
        "El nombre en la factura",
        "Es el nombre del cliente o proveedor escrito en el campo de la factura, tal como se leyó del archivo.",
        "Cada cifra de aquí sale de los propios registros de comprobación. Nada está estimado ni tomado de fuera del archivo.",
        "Fuente: el archivo guardado en este navegador. Inicia sesión y las cifras vienen de tu cuenta directamente.",
        "Fuente: los registros del archivo en tu cuenta (tabla madq_audits)."],
 "de": ["Rechnungen mit Hinweisen",
        "Die Art, wie sie beim Prüfen geschrieben wurde, mit der Zahl, wie oft sie vorkam.",
        "Der Name auf der Rechnung",
        "Das ist der Kunden- oder Lieferantenname im Feld der Rechnung, so wie er aus der Datei gelesen wurde.",
        "Jede Zahl hier stammt aus den Prüfprotokollen selbst. Nichts ist geschätzt oder von außerhalb des Archivs.",
        "Quelle: das in diesem Browser gespeicherte Archiv. Melde dich an, dann kommen die Zahlen direkt aus deinem Konto.",
        "Quelle: die Archivsätze in deinem Konto (Tabelle madq_audits)."],
 "pt": ["Faturas com avisos",
        "O tipo tal como foi escrito na verificação, com o número de vezes que apareceu.",
        "O nome na fatura",
        "É o nome do cliente ou fornecedor escrito no campo da fatura, tal como foi lido do ficheiro.",
        "Cada número aqui vem dos próprios registos de verificação. Nada é estimado nem tirado de fora do arquivo.",
        "Fonte: o arquivo guardado neste navegador. Entre na conta e os números vêm diretamente dela.",
        "Fonte: os registos do arquivo na sua conta (tabela madq_audits)."],
 "ru": ["Счета с замечаниями",
        "Тип так, как он был записан при проверке, и сколько раз он встретился.",
        "Имя в счёте",
        "Это имя клиента или поставщика, записанное в поле счёта, как оно прочитано из файла.",
        "Каждая цифра здесь взята из самих записей проверок. Ничего не оценено и не взято вне архива.",
        "Источник: архив, сохранённый в этом браузере. Войдите, и цифры придут прямо из вашего аккаунта.",
        "Источник: записи архива в вашем аккаунте (таблица madq_audits)."],
 "zh": ["有备注的发票",
        "类型按检查时的写法，以及出现的次数。",
        "发票上的名字",
        "这是发票栏里写的客户或供应商名字，按文件里读到的原样。",
        "这里的每个数字都来自检查记录本身。没有估算的数字，也没有来自存档之外的数字。",
        "来源：保存在这个浏览器里的存档。登录后数字直接来自你的账户。",
        "来源：你账户里的存档记录（madq_audits 表）。"],
 "hi": ["नोट वाले बिल",
        "प्रकार जैसा जाँच के समय लिखा गया, और कितनी बार आया।",
        "बिल पर लिखा नाम",
        "यह बिल के खाने में लिखा ग्राहक या आपूर्तिकर्ता का नाम है, जैसा फ़ाइल से पढ़ा गया।",
        "यहाँ हर अंक जाँच के रिकॉर्ड से ही निकला है। कोई अंक अनुमानित नहीं और न ही संग्रह से बाहर का।",
        "स्रोत: इस ब्राउज़र में सहेजा संग्रह। साइन इन करें तो अंक सीधे आपके खाते से आएँगे।",
        "स्रोत: आपके खाते के संग्रह रिकॉर्ड (तालिका madq_audits)।"],
 "id": ["Faktur dengan catatan",
        "Jenis sebagaimana ditulis saat pemeriksaan, beserta berapa kali muncul.",
        "Nama pada faktur",
        "Ini nama pelanggan atau pemasok yang tertulis di kolom faktur, seperti yang dibaca dari berkas.",
        "Setiap angka di sini dihitung dari catatan pemeriksaan itu sendiri. Tidak ada angka perkiraan atau dari luar arsip.",
        "Sumber: arsip yang tersimpan di peramban ini. Masuk dan angkanya langsung dari akun Anda.",
        "Sumber: catatan arsip di akun Anda (tabel madq_audits)."],
 "tr": ["Notu olan faturalar",
        "Tür, kontrolde yazıldığı hâliyle ve kaç kez çıktığıyla.",
        "Faturadaki isim",
        "Bu, fatura alanına yazılmış müşteri veya tedarikçi adı; dosyadan okunduğu gibi.",
        "Buradaki her sayı kontrol kayıtlarının kendisinden hesaplanır. Hiçbiri tahmin değil, arşiv dışından da değil.",
        "Kaynak: bu tarayıcıda saklanan arşiv. Giriş yapın, sayılar doğrudan hesabınızdan gelsin.",
        "Kaynak: hesabınızdaki arşiv kayıtları (madq_audits tablosu)."],
 "ur": ["نوٹ والے بل",
        "قسم جیسا جانچ کے وقت لکھا گیا، اور کتنی بار آیا۔",
        "بل پر لکھا نام",
        "یہ بل کے خانے میں لکھا گاہک یا سپلائر کا نام ہے، جیسا فائل سے پڑھا گیا۔",
        "یہاں ہر عدد جانچ کے ریکارڈ سے ہی نکلا ہے۔ کوئی عدد اندازے کا نہیں اور نہ محفوظ شدہ سے باہر کا۔",
        "ماخذ: اسی براؤزر میں محفوظ شدہ۔ سائن اِن کریں تو اعداد سیدھے آپ کے اکاؤنٹ سے آئیں گے۔",
        "ماخذ: آپ کے اکاؤنٹ کے محفوظ شدہ ریکارڈ (ٹیبل madq_audits)۔"],
}
base = "i18n/translations"
added = {}
for code, vals in T.items():
    assert len(vals) == len(keys), (code, len(vals))
    p = os.path.join(base, code + ".json")
    d = json.load(open(p, encoding="utf-8"))
    n = 0
    for k, v in zip(keys, vals):
        if not d.get(k):
            d[k] = v; n += 1
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    added[code] = n
print(added)
