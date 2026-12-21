# -*- coding: utf-8 -*-
import json, os
keys = ["متوسط","{n} شهر","آخر 12 شهر من {n}"]
T = {
 "fr": ["moyenne","{n} mois","12 derniers sur {n} mois"],
 "es": ["promedio","{n} meses","últimos 12 de {n} meses"],
 "de": ["Durchschnitt","{n} Monate","letzte 12 von {n} Monaten"],
 "pt": ["média","{n} meses","últimos 12 de {n} meses"],
 "ru": ["среднее","{n} мес.","последние 12 из {n} мес."],
 "zh": ["平均","{n} 个月","最近 12 个月，共 {n} 个月"],
 "hi": ["औसत","{n} महीने","{n} महीनों में से पिछले 12"],
 "id": ["rata-rata","{n} bulan","12 terakhir dari {n} bulan"],
 "tr": ["ortalama","{n} ay","{n} ayın son 12'si"],
 "ur": ["اوسط","{n} مہینے","{n} مہینوں میں سے پچھلے 12"],
}
base = "i18n/translations"; added = {}
for code, vals in T.items():
    p = os.path.join(base, code + ".json"); d = json.load(open(p, encoding="utf-8")); n = 0
    for k, v in zip(keys, vals):
        if not d.get(k): d[k] = v; n += 1
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True); added[code] = n
print(added)
