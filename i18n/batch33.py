# -*- coding: utf-8 -*-
import json, os
keys = [
 "{n} فاتورة فيها ملاحظات",
 "{n} فاتورة فيها ملاحظات·one",
 "{n} سطور محتاجة تصحيح",
 "{n} سطور محتاجة تصحيح·one",
 "{n} فاتورة ({s} محتاجة تعيين أعمدة)",
 "{n} فاتورة ({s} محتاجة تعيين أعمدة)·one",
 "فيه {n}: {b}، و{w}.",
]
T = {
 "fr": ["{n} factures avec des remarques","{n} facture avec des remarques",
        "{n} lignes à corriger","{n} ligne à corriger",
        "{n} factures ({s} à mapper)","{n} facture ({s} à mapper)",
        "Il y a {n} : {b}, et {w}."],
 "es": ["{n} facturas con avisos","{n} factura con avisos",
        "{n} líneas por corregir","{n} línea por corregir",
        "{n} facturas ({s} por mapear)","{n} factura ({s} por mapear)",
        "Hay {n}: {b}, y {w}."],
 "de": ["{n} Rechnungen mit Hinweisen","{n} Rechnung mit Hinweisen",
        "{n} Zeilen zu korrigieren","{n} Zeile zu korrigieren",
        "{n} Rechnungen ({s} ohne Spaltenzuordnung)","{n} Rechnung ({s} ohne Spaltenzuordnung)",
        "Es gibt {n}: {b}, und {w}."],
 "pt": ["{n} faturas com avisos","{n} fatura com avisos",
        "{n} linhas a corrigir","{n} linha a corrigir",
        "{n} faturas ({s} por mapear)","{n} fatura ({s} por mapear)",
        "Há {n}: {b}, e {w}."],
 "ru": ["{n} счётов с замечаниями","{n} счёт с замечаниями",
        "{n} строк на исправление","{n} строка на исправление",
        "{n} счетов ({s} без сопоставления)","{n} счёт ({s} без сопоставления)",
        "Есть {n}: {b}, и {w}."],
 "zh": ["{n} 张发票有备注","{n} 张发票有备注",
        "{n} 行要改","{n} 行要改",
        "{n} 张发票（{s} 张待对应列）","{n} 张发票（{s} 张待对应列）",
        "共 {n}：{b}，{w}。"],
 "hi": ["{n} बिलों में नोट हैं","{n} बिल में नोट हैं",
        "{n} पंक्तियाँ सुधारनी हैं","{n} पंक्ति सुधारनी है",
        "{n} बिल ({s} में कॉलम मैपिंग बाकी)","{n} बिल ({s} में कॉलम मैपिंग बाकी)",
        "कुल {n}: {b}, और {w}।"],
 "id": ["{n} faktur dengan catatan","{n} faktur dengan catatan",
        "{n} baris perlu diperbaiki","{n} baris perlu diperbaiki",
        "{n} faktur ({s} perlu pemetaan kolom)","{n} faktur ({s} perlu pemetaan kolom)",
        "Ada {n}: {b}, dan {w}."],
 "tr": ["{n} faturada not var","{n} faturada not var",
        "{n} satır düzeltilmeli","{n} satır düzeltilmeli",
        "{n} fatura ({s} sütun eşlemesi gerek)","{n} fatura ({s} sütun eşlemesi gerek)",
        "Toplam {n}: {b}, ve {w}."],
 "ur": ["{n} بلوں میں نوٹ ہیں","{n} بل میں نوٹ ہیں",
        "{n} سطریں درست کرنی ہیں","{n} سطر درست کرنی ہے",
        "{n} بل ({s} میں کالم میپنگ باقی)","{n} بل ({s} میں کالم میپنگ باقی)",
        "کل {n}: {b}، اور {w}۔"],
}
base = "i18n/translations"; added = {}
for code, vals in T.items():
    assert len(vals) == len(keys), (code, len(vals))
    p = os.path.join(base, code + ".json"); d = json.load(open(p, encoding="utf-8")); n = 0
    for k, v in zip(keys, vals):
        if not d.get(k): d[k] = v; n += 1
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True); added[code] = n
print(added)
