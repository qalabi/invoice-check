# -*- coding: utf-8 -*-
import json, os
keys = ["آخر 12 من {n}"]
T = {
 "fr": ["12 derniers sur {n}"],
 "es": ["últimos 12 de {n}"],
 "de": ["letzte 12 von {n}"],
 "pt": ["últimos 12 de {n}"],
 "ru": ["последние 12 из {n}"],
 "zh": ["最近 12 项，共 {n}"],
 "hi": ["{n} में से पिछले 12"],
 "id": ["12 terakhir dari {n}"],
 "tr": ["{n} içinden son 12"],
 "ur": ["{n} میں سے پچھلے 12"],
}
base = "i18n/translations"; added = {}
for code, vals in T.items():
    p = os.path.join(base, code + ".json"); d = json.load(open(p, encoding="utf-8")); n = 0
    for k, v in zip(keys, vals):
        if not d.get(k): d[k] = v; n += 1
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True); added[code] = n
print(added)
