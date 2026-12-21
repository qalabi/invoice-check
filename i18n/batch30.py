# -*- coding: utf-8 -*-
import json, os
keys = ["إجمالي الملاحظات","المتوسط","خطأ","الشهر"]
T = {
 "fr": ["Total des remarques","Moyenne","Erreur","Mois"],
 "es": ["Total de avisos","Promedio","Error","Mes"],
 "de": ["Hinweise gesamt","Durchschnitt","Fehler","Monat"],
 "pt": ["Total de avisos","Média","Erro","Mês"],
 "ru": ["Всего замечаний","Среднее","Ошибка","Месяц"],
 "zh": ["备注总数","平均","错误","月份"],
 "hi": ["कुल नोट","औसत","त्रुटि","महीना"],
 "id": ["Total catatan","Rata-rata","Kesalahan","Bulan"],
 "tr": ["Toplam not","Ortalama","Hata","Ay"],
 "ur": ["کل نوٹ","اوسط","خرابی","مہینہ"],
}
base = "i18n/translations"; added = {}
for code, vals in T.items():
    assert len(vals) == len(keys), (code, len(vals))
    p = os.path.join(base, code + ".json"); d = json.load(open(p, encoding="utf-8")); n = 0
    for k, v in zip(keys, vals):
        if not d.get(k): d[k] = v; n += 1
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True); added[code] = n
print(added)
