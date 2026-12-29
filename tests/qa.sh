#!/usr/bin/env bash
# مدقّق — بوّابة الجودة قبل أي دفع: تتشغّل على الموقع الحيّ وترجّع كود غير صفر لو فيه فشل.
# الاستخدام: bash tests/qa.sh [base-url]
BASE="${1:-https://qalabi.github.io/invoice-check}"
LANGS=("" en/ de/ fr/ es/ pt/ ru/ tr/ hi/ id/ ur/ zh/)
fail=0
run=0
say(){ printf '%s\n' "$*"; }
bad(){ say "FAIL  $*"; fail=$((fail+1)); }
ok(){ run=$((run+1)); }

say "== ١. اللغات: canonical + ١٣ hreflang + عنوان"
for p in "${LANGS[@]}"; do
  html="$(curl -s --max-time 20 "$BASE/$p")"
  can="$(printf '%s' "$html" | grep -o 'rel="canonical" href="[^"]*"' | head -1 | sed 's/.*href="//;s/"//')"
  n="$(printf '%s' "$html" | grep -o 'hreflang="[a-zA-Z-]*"' | wc -l | tr -d ' ')"
  ttl="$(printf '%s' "$html" | grep -o '<title>[^<]\+' | head -1 | sed 's/<title>//')"
  want="$BASE/$p"
  run=$((run+1)); [ "$can" = "$want" ] || bad "canonical في /$p = '$can' والمفروض '$want'"
  run=$((run+1)); [ "$n" -ge 13 ] || bad "hreflang في /$p = $n والمفروض ١٣"
  run=$((run+1)); [ -n "$ttl" ] || bad "عنوان فاضي في /$p"
done

say "== ٢. كل سكربت وستايل في الصفحة بيرجع ٢٠٠"
for src in $(curl -s --max-time 20 "$BASE/" | grep -o 'src="[^"]*\.js?v=[0-9]*"\|href="[^"]*\.css?v=[0-9]*"' | sed 's/^[a-z]*="//;s/"$//' | sort -u); do
  case "$src" in http*) url="$src";; *) url="$BASE/$src";; esac
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$url")"
  run=$((run+1)); [ "$code" = "200" ] || bad "$src بيرجع $code"
done

say "== ٣. نسخة الـservice worker موجودة"
run=$((run+1)); curl -s --max-time 20 "$BASE/sw.js" | grep -q 'madq-v[0-9]\+' || bad "sw.js مفيهوش رقم نسخة"

say "== ٣ب. تغطية الترجمة: أي نص عربي من غير ترجمة في لغة = نص إنجليزي في الصفحة"
BASE_MISSING=59
cov="$(node tests/i18n-coverage.mjs 2>/dev/null | tail -n +2)"
printf '%s\n' "$cov" | while IFS=$'\t' read -r lg _ miss; do
  n="$(printf '%s' "$miss" | tr -dc '0-9')"
  [ -z "$n" ] && continue
  if [ "$n" -gt "$BASE_MISSING" ]; then say "FAIL  $lg فيها $n نص من غير ترجمة (السقف $BASE_MISSING)"; fi
done
run=$((run+1))
if printf '%s\n' "$cov" | awk -F'\t' '{gsub(/[^0-9]/,"",$3); if ($3+0 > 75) bad=1} END{exit bad?0:1}'; then
  bad "فيه لغة عدّت سقف النصوص غير المترجمة (١٤٤)"
fi

say "== ٣ب. بوابة اللغة: صفر عامية في الخام"
run=$((run+1))
if ! node tests/colloquial.mjs >/tmp/coll.log 2>&1; then
  bad "فيه كلمات عامية في الخام: $(tail -1 /tmp/coll.log)"
fi

say "== ٤. الصفحات الأساسية بترجع ٢٠٠"
for u in "" competitors/ en/ 404.html; do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$BASE/$u")"
  run=$((run+1)); [ "$code" = "200" ] || bad "/$u بيرجع $code"
done

if [ "$fail" -eq 0 ]; then say "النتيجة: $run فحص · ٠ فشل"; else say "النتيجة: $run فحص · $fail فشل"; fi
exit $((fail > 0))
