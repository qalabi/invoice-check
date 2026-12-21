import json, os

keys = [
 "جرد وتسعير وموازنة وأخطاء بيانات في ملف الشركة.",
 "تكلفة الوحدة والتعادل والتدفق، من ملف مصنع أو من أرقامك.",
 "أي جدول، والأداة تقولك فيه إيه وتطلع خطة من أرقامه.",
 "ملف الشهر، والتقرير مع مقارنة بالشهر اللي فات.",
 "حصيلة — عائد الادخار",
 "المبلغ والنسبة والمدة، وتعرف العائد شهري وربع سنوي وسنوي.",
 "تقدير — حاسبة نسبة",
 "حاسبة نسبة مئوية لأي درجات — مش تحليل مالي.",
]

T = {
 "fr": ["Inventaire, tarification, budget et erreurs de données dans le fichier de l'entreprise.",
        "Coût unitaire, point mort et trésorerie, depuis un fichier d'usine ou vos propres chiffres.",
        "N'importe quel tableau : l'outil vous dit ce qu'il contient et tire un plan de vos chiffres.",
        "Le fichier du mois, avec le rapport et la comparaison au mois précédent.",
        "Hacila — rendement de l'épargne",
        "Le montant, le taux et la durée : rendement mensuel, trimestriel et annuel.",
        "Taqdir — calculateur de pourcentage",
        "Calculateur de pourcentage pour n'importe quelle note — pas une analyse financière."],
 "es": ["Inventario, precios, presupuesto y errores de datos en el archivo de la empresa.",
        "Coste unitario, punto de equilibrio y flujo de caja, desde un archivo de fábrica o tus propios números.",
        "Cualquier tabla: la herramienta te dice qué contiene y saca un plan con tus números.",
        "El archivo del mes, con el informe y la comparación con el mes anterior.",
        "Hasila — rendimiento del ahorro",
        "El importe, la tasa y el plazo: rendimiento mensual, trimestral y anual.",
        "Taqdir — calculadora de porcentaje",
        "Calculadora de porcentaje para cualquier nota: no es un análisis financiero."],
 "de": ["Bestand, Preisgestaltung, Budget und Datenfehler in der Firmendatei.",
        "Stückkosten, Break-even und Cashflow – aus einer Werksdatei oder deinen eigenen Zahlen.",
        "Jede Tabelle: das Tool sagt dir, was drinsteht, und erstellt einen Plan aus deinen Zahlen.",
        "Die Datei des Monats, mit Bericht und Vergleich zum Vormonat.",
        "Hasila – Sparrendite",
        "Betrag, Satz und Laufzeit: Rendite pro Monat, Quartal und Jahr.",
        "Taqdir – Prozentrechner",
        "Prozentrechner für beliebige Noten – keine Finanzanalyse."],
 "pt": ["Inventário, preços, orçamento e erros de dados no arquivo da empresa.",
        "Custo unitário, ponto de equilíbrio e fluxo de caixa, a partir de um arquivo de fábrica ou dos seus números.",
        "Qualquer tabela: a ferramenta diz o que ela contém e monta um plano com os seus números.",
        "O arquivo do mês, com o relatório e a comparação com o mês anterior.",
        "Hasila — rendimento da poupança",
        "O valor, a taxa e o prazo: rendimento mensal, trimestral e anual.",
        "Taqdir — calculadora de percentagem",
        "Calculadora de percentagem para quaisquer notas — não é análise financeira."],
 "ru": ["Учёт, ценообразование, бюджет и ошибки данных в файле компании.",
        "Себестоимость единицы, точка безубыточности и денежный поток — из файла завода или ваших цифр.",
        "Любая таблица: инструмент скажет, что в ней, и составит план по вашим цифрам.",
        "Файл месяца: отчёт и сравнение с прошлым месяцем.",
        "Хасиля — доходность накоплений",
        "Сумма, ставка и срок: доходность в месяц, квартал и год.",
        "Такдир — калькулятор процентов",
        "Калькулятор процентов для любых оценок — не финансовый анализ."],
 "zh": ["公司文件中的盘点、定价、预算和数据错误。",
        "单位成本、盈亏平衡和现金流，来自工厂文件或你自己的数字。",
        "任何表格：工具会说明里面有什么，并依据你的数字给出方案。",
        "当月文件，附报告并与上月对比。",
        "哈西拉 — 储蓄回报",
        "金额、利率和期限：按月、按季和按年的回报。",
        "塔克迪尔 — 百分比计算器",
        "适用于任何分数的百分比计算器——不是财务分析。"],
 "hi": ["कंपनी फ़ाइल में स्टॉक, मूल्य निर्धारण, बजट और डेटा त्रुटियाँ।",
        "प्रति इकाई लागत, ब्रेक-ईवन और कैश फ़्लो — फ़ैक्टरी फ़ाइल या आपके अपने आँकड़ों से।",
        "कोई भी तालिका: टूल बताता है उसमें क्या है और आपके आँकड़ों से योजना बनाता है।",
        "महीने की फ़ाइल, रिपोर्ट और पिछले महीने से तुलना के साथ।",
        "हसीला — बचत पर रिटर्न",
        "रकम, दर और अवधि: मासिक, त्रैमासिक और वार्षिक रिटर्न।",
        "तक़दीर — प्रतिशत कैलकुलेटर",
        "किसी भी अंक के लिए प्रतिशत कैलकुलेटर — यह वित्तीय विश्लेषण नहीं है।"],
 "id": ["Stok, penetapan harga, anggaran, dan kesalahan data di file perusahaan.",
        "Biaya per unit, titik impas, dan arus kas, dari file pabrik atau angka Anda sendiri.",
        "Tabel apa pun: alat menjelaskan isinya dan menyusun rencana dari angka Anda.",
        "File bulan itu, dengan laporan dan perbandingan dengan bulan lalu.",
        "Hasila — imbal hasil tabungan",
        "Jumlah, suku bunga, dan jangka waktu: imbal hasil bulanan, kuartalan, dan tahunan.",
        "Taqdir — kalkulator persentase",
        "Kalkulator persentase untuk nilai apa pun — bukan analisis keuangan."],
 "tr": ["Şirket dosyasında stok, fiyatlama, bütçe ve veri hataları.",
        "Birim maliyet, başabaş ve nakit akışı — fabrika dosyasından veya kendi rakamlarınızdan.",
        "Herhangi bir tablo: araç içinde ne olduğunu söyler ve rakamlarınızdan plan çıkarır.",
        "Ayın dosyası, rapor ve önceki ayla karşılaştırma.",
        "Hasila — tasarruf getirisi",
        "Tutar, oran ve süre: aylık, üç aylık ve yıllık getiri.",
        "Takdir — yüzde hesaplayıcı",
        "Herhangi bir not için yüzde hesaplayıcı — finansal analiz değildir."],
 "ur": ["کمپنی فائل میں اسٹاک، قیمت گزاری، بجٹ اور ڈیٹا کی غلطیاں۔",
        "فی یونٹ لاگت، بریک ایون اور کیش فلو — فیکٹری فائل یا آپ کے اپنے اعداد سے۔",
        "کوئی بھی جدول: ٹول بتاتا ہے اس میں کیا ہے اور آپ کے اعداد سے منصوبہ بناتا ہے۔",
        "مہینے کی فائل، رپورٹ اور پچھلے مہینے سے موازنہ کے ساتھ۔",
        "حصیلہ — بچت پر منافع",
        "رقم، شرح اور مدت: ماہانہ، سہ ماہی اور سالانہ منافع۔",
        "تقدیر — فیصد کیلکولیٹر",
        "کسی بھی نمبر کے لیے فیصد کیلکولیٹر — یہ مالی تجزیہ نہیں ہے۔"],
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
            d[k] = v
            n += 1
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    added[code] = n
print(added)
