
/* ============================================================
   فحص قبل الإرسال — أداة فحص فواتير قبل رفعها على بوابة الفوترة الإلكترونية
   كل الحسابات في المتصفح. لا يوجد أي رفع لأي سيرفر.
   ============================================================ */
const $ = id => document.getElementById(id);
const $$ = sel => Array.prototype.slice.call(document.querySelectorAll(sel));
/* عدّ عربي: 1 / 2 / 3-10 / 11+ */
function plCount(n, one, two, few, many){
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return n + ' ' + few;
  return n + ' ' + many;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const roundN = (n, d) => { const f = Math.pow(10, d == null ? 2 : d); return Math.round((n + Number.EPSILON) * f) / f; };
const round2 = n => roundN(n, 2);
const money = (n, d) => { const dd = (d == null ? 2 : d); return (n == null || isNaN(n)) ? '—' : Number(n).toLocaleString('en-US', {minimumFractionDigits:dd, maximumFractionDigits:dd}); };

/* ---------- normalization ---------- */
const AR_DIGITS = /[\u0660-\u0669]/g, FA_DIGITS = /[\u06F0-\u06F9]/g;
const toLatinDigits = s => String(s).replace(AR_DIGITS, d => String(d.charCodeAt(0) - 0x0660)).replace(FA_DIGITS, d => String(d.charCodeAt(0) - 0x06F0));
function normTxt(v){
  return String(v == null ? '' : v).toLowerCase()
    .replace(/[\u0623\u0625\u0622]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/\s+/g, ' ').trim();
}
/* عناوين الأعمدة: الشرطة السفلية والشرطة والنقطة والمسافات كلها فاصل واحد،
   لكي invoice_no = invoice no = Invoice-No = invoice.no. هذا للعناوين فقط،
   غير لقيم الخلايا (مقارنة الأكواد والأرقام ليها قواعدها). */
function normHead(v){
  return normTxt(String(v == null ? '' : v).replace(/[_\-\u2013\u2014.\/\\]+/g, ' '));
}

function toNum(v){
  if (v == null) return null;
  let s = toLatinDigits(String(v)).trim();
  if (!s) return null;
  s = s.replace(/[\u066B]/g, '.').replace(/[\u066C]/g, '').replace(/\u00A0/g, ' ');
  const neg = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, '');
  s = s.replace(/[^0-9.\-]/g, '');
  if (!s || s === '-' || s === '.' || !/^-?\d*\.?\d+$/.test(s)) return null;
  const n = parseFloat(s);
  if (isNaN(n)) return null;
  return neg ? -n : n;
}

/* ---------- GS1 check digit (GTIN-13) ---------- */
function gtinCheckDigit(d12){
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += (i % 2 === 0 ? 1 : 3) * Number(d12[i]);
  return (10 - (sum % 10)) % 10;
}
/* ---------- Luhn check digit ---------- */
function luhnOk(s){
  let sum = 0, alt = false;
  for (let i = s.length - 1; i >= 0; i--){
    let d = Number(s[i]);
    if (alt){ d *= 2; if (d > 9) d -= 9; }
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
}
function luhnDigit(prefix){
  for (let d = 0; d <= 9; d++){ if (luhnOk(prefix + d)) return d; }
  return null;
}

/* ---------- code analysis (بيتبع معايير الفحص) ---------- */
function analyzeCode(raw, prof){
  const p = prof || {};
  const orig = String(raw == null ? '' : raw).trim();
  const out = {empty: !orig, orig, clean:'', letters:'', hadO:false, hadSep:false, ok:false, correct:''};
  if (!orig) return out;
  let t = toLatinDigits(orig);
  out.hadO = /[Oo]/.test(t);
  out.hadSep = /[\s\u00A0\-_.\u2010-\u2015\u2212\u066B]/.test(t);
  t = t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1')
       .replace(/[\s\u00A0\-_.\u2010-\u2015\u2212\u066B]/g, '');
  out.clean = t;
  out.letters = t.replace(/[0-9]/g, '');
  const scheme = p.checkScheme || 'none';
  const need = Number(p.codeLen) || (scheme === 'gs1' ? 13 : 0);
  out.need = need;
  if (!out.letters && need && t.length === need && scheme !== 'none'){
    if (scheme === 'gs1'){
      const cd = gtinCheckDigit(t.slice(0, need - 1));
      out.ok = (cd === Number(t[need - 1]));
      out.correct = t.slice(0, need - 1) + cd;
    } else if (scheme === 'luhn'){
      out.ok = luhnOk(t);
      const d = luhnDigit(t.slice(0, need - 1));
      out.correct = t.slice(0, need - 1) + (d == null ? '' : d);
    }
  } else if (!out.letters && need && t.length === need){
    out.ok = true; out.correct = t;
  }
  return out;
}

/* ============================================================
   ملفات البلد — معايير قابلة للتعديل
   ============================================================ */
const PROFILES = [
  {key:'custom', name:'نسبة ضريبة غير مفروضة · طول الرقم الضريبي غير مفروض', nameEn:'VAT rate not assumed · tax number length not fixed', currency:'', decimals:2, vatRate:'', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'',
   note:'إعداد عام: لا يوجد نسبة ضريبة أو طول رقم ضريبي مفروض. اكتب نسبتك وطول الرقم بنفسك، أو اختر بلد من القائمة. أي فحص يعتمد على خانة فاضية يُتخطّى، والأداة تخبرك إنه تُخطّي.',
   noteEn:'General profile: no VAT rate or tax-number length is assumed. Enter your own, or pick a country from the list. Any check that depends on an empty field is skipped, and the tool tells you it was skipped.'},
  {key:'sa', name:'ضريبة قيمة مضافة 15% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 15% · tax number length not fixed', currency:'SAR', decimals:2, vatRate:'15', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://zatca.gov.sa/en/RulesRegulations/VAT/Pages/About-Vat.aspx', note:'نسبة ضريبة القيمة المضافة القياسية 15%. طول الرقم الضريبي غير مفروض هنا — سيبه فاضي لو غير متأكد.', noteEn:'Standard VAT rate 15%. Tax-number length is not assumed here; leave it empty unless you are sure.'},
  {key:'ae', name:'ضريبة قيمة مضافة 5% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 5% · tax number length not fixed', currency:'AED', decimals:2, vatRate:'5', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://tax.gov.ae/en/faq.aspx', note:'نسبة ضريبة القيمة المضافة القياسية 5%. طول الرقم الضريبي غير مفروض هنا.', noteEn:'Standard VAT rate 5%. Tax-number length is not assumed here.'},
  {key:'gb', name:'ضريبة قيمة مضافة 20% · رقم ضريبي 9 خانة', nameEn:'VAT 20% · tax number 9 digits', currency:'GBP', decimals:2, vatRate:'20', taxNoLen:'9', taxNoShape:'digits', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://www.gov.uk/vat-rates', srcAlt:'https://design.tax.service.gov.uk/hmrc-design-patterns/vat-registration-number', note:'نسبة الضريبة القياسية 20%، ورقم تسجيل الضريبة 9 أرقام.', noteEn:'Standard VAT rate 20%, and a VAT registration number of 9 digits.'},
  {key:'de', name:'ضريبة قيمة مضافة 19% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 19% · tax number length not fixed', currency:'EUR', decimals:2, vatRate:'19', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://usth.bundesfinanzministerium.de/usth/2024/A-Umsatzsteuergesetz/IV-Steuer-und-Vorsteuer/Paragraf-12/inhalt.html', note:'نسبة الضريبة القياسية 19%. طول الرقم الضريبي غير مفروض هنا.', noteEn:'Standard VAT rate 19%. Tax-number length is not assumed here.'},
  {key:'fr', name:'ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 20% · tax number length not fixed', currency:'EUR', decimals:2, vatRate:'20', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://bofip.impots.gouv.fr/bofip/1376-PGP.html/identifiant%3DBOI-TVA-LIQ-20-20140919', note:'نسبة الضريبة القياسية 20%. طول الرقم الضريبي غير مفروض هنا.', noteEn:'Standard VAT rate 20%. Tax-number length is not assumed here.'},
  {key:'tr', name:'ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 20% · tax number length not fixed', currency:'TRY', decimals:2, vatRate:'20', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Fyararli-bilgiler%2Fkdv-oranlari.pdf', note:'نسبة الضريبة القياسية 20%. طول الرقم الضريبي غير مفروض هنا.', noteEn:'Standard VAT rate 20%. Tax-number length is not assumed here.'},
  {key:'it', name:'ضريبة قيمة مضافة 22% · رقم ضريبي 11 خانة', nameEn:'VAT 22% · tax number 11 digits', currency:'EUR', decimals:2, vatRate:'22', taxNoLen:'11', taxNoShape:'digits', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://www.agenziaentrate.gov.it/portale/iva-regole-generali-aliquote-esenzioni-pagamento/norme-generali-e-aliquote', srcAlt:'https://www.agenziaentrate.gov.it/portale/agenzia/amministrazione-trasparente/servizi-erogati/carta-servizi/i-nostri-servizi/area-identificazione-del-contribuente/partita-iva', note:'نسبة الضريبة القياسية 22%، ورقم ضريبة القيمة المضافة 11 رقم.', noteEn:'Standard VAT rate 22%, and an 11-digit VAT number.'},
  {key:'es', name:'ضريبة قيمة مضافة 21% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 21% · tax number length not fixed', currency:'EUR', decimals:2, vatRate:'21', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://sede.agenciatributaria.gob.es/Sede/iva/calculo-iva-repercutido-clientes/tipos-impositivos-iva.html', note:'نسبة الضريبة القياسية 21%. الرقم الضريبي 9 خانات فيها حروف، فطول الأرقام غير مفروض هنا.', noteEn:'Standard VAT rate 21%. The tax number is 9 characters and includes letters, so no digit length is assumed here.'},
  {key:'nl', name:'ضريبة قيمة مضافة 21% · طول الرقم الضريبي غير مفروض', nameEn:'VAT 21% · tax number length not fixed', currency:'EUR', decimals:2, vatRate:'21', taxNoLen:'', taxNoShape:'any', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/btw_berekenen_aan_uw_klanten/btw_berekenen/btw_tarief/btw_tarief', note:'نسبة الضريبة القياسية 21%. رقم الضريبة الهولندي يحتوي حرف B، فطول الأرقام غير مفروض هنا.', noteEn:'Standard VAT rate 21%. The Dutch VAT number contains a B, so no digit length is assumed here.'},
  {key:'pl', name:'ضريبة قيمة مضافة 23% · رقم ضريبي 10 خانة', nameEn:'VAT 23% · tax number 10 digits', currency:'PLN', decimals:2, vatRate:'23', taxNoLen:'10', taxNoShape:'digits', taxNoPrefix:'', taxNoSuffix:'', codeLen:'', codeNumeric:false, checkScheme:'none',
   src:'https://podatki.gov.pl/en/value-added-tax/general-vat-rules-and-rates', srcAlt:'https://www.biznes.gov.pl/pl/portal/001406', note:'نسبة الضريبة القياسية 23%، والرقم الضريبي 10 أرقام.', noteEn:'Standard VAT rate 23%, and a 10-digit tax number.'}
];
function profClone(p){ return JSON.parse(JSON.stringify(p)); }
function profMerge(p){
  const base = profClone(PROFILES[0]);
  Object.keys(base).forEach(k => { if (p[k] === undefined || p[k] === null) p[k] = base[k]; });
  return p;
}
function profFind(key){
  const p = PROFILES.filter(x => x.key === key)[0];
  return p ? profClone(p) : null;
}
function profName(p){ return (isEN() ? ((p && p.nameEn) || (p && p.name)) : (p && p.name)) || T('مخصص', 'Custom'); }
function profNote(p){ return (isEN() ? ((p && p.noteEn) || (p && p.note)) : (p && p.note)) || ''; }
function profSrc(p){ return (isEN() ? ((p && p.srcEn) || (p && p.src)) : (p && p.src)) || ''; }
/* المصدر الرسمي الذي يتضمن الرقم، ومصدر آخر إذا كان الرقم الثاني (طول الرقم الضريبي) من صفحة أخرى */
function profSources(p){
  const a = profSrc(p), b = (p && p.srcAlt) || '';
  return b ? (a ? a + ' · ' + b : b) : a;
}
function profLabel(p){ return profName(p) + (p && p.edited ? T(' (معدّل)', ' (edited)') : ''); }
function profBlank(p){
  return !(Number(p && p.vatRate) > 0) && !Number(p && p.taxNoLen) && !Number(p && p.codeLen)
    && (!p || !p.checkScheme || p.checkScheme === 'none');
}
function profShort(p){
  const parts = [];
  if (Number(p.vatRate) > 0) parts.push(T('ضريبة ' + p.vatRate + '%', 'VAT ' + p.vatRate + '%'));
  if (Number(p.taxNoLen)) parts.push(T('رقم ضريبي ' + p.taxNoLen + ' رقم', p.taxNoLen + '-digit tax number'));
  if (Number(p.codeLen)) parts.push(T('كود ' + p.codeLen + ' رقم', p.codeLen + '-digit code'));
  if (p.checkScheme === 'gs1') parts.push(T('رقم تحقق GS1', 'GS1 check digit'));
  if (p.checkScheme === 'luhn') parts.push(T('رقم تحقق Luhn', 'Luhn check digit'));
  if (p.currency) parts.push(p.currency);
  return parts.length ? parts.join(' · ') : T('قواعد عامة — الفحوص الأساسية تعمل، ولو تريد قواعد بلد معيّنة اخترها من «تغيير الدولة أو المعايير».', 'General rules — the basic checks run; pick a country from “Change country or rules” if you need its rules.');
}
function profStrip(inv){
  const p = (inv && inv.profile) || PROFILES[0];
  return '<span class="chip info">' + esc(T('معايير الفحص: ', 'Check settings: ')) + esc(profLabel(p)) + '</span>'
    + '<span class="muted" style="font-size:12.5px">' + esc(profShort(p)) + '</span>'
    + '<div style="flex:1"></div>'
    + '<button class="btn ghost sm" onclick="openProf()" type="button">' + esc(T('تعديل المعايير', 'Edit parameters')) + '</button>';
}

/* ============================================================
   تعرّف تلقائي على مصدر الفاتورة — البلد ومعيار الفاتورة
   ============================================================ */
function detectApply(fileTexts, invs){
  if (!window.MADQ_DETECT){ S.detect = null; renderDetect(); return; }
  let d = null;
  try { d = window.MADQ_DETECT.detect({ texts: fileTexts || [], invs: invs || [] }); } catch(e){ d = null; }
  S.detect = d;
  const savedProfile = (invs || []).some(i => i && i.remembered && i.profile && i.profile.key !== 'custom');
  const untouched = !S.profile || (S.profile.key === 'custom' && !S.profile.edited);
  /* بلد غير متأكدين منه ما بيتطبّقش تلقائيًا: نحن نقترح، ولا نقرر. القواعد العامة هي الافتراضي. */
  if (d && d.country && untouched && !savedProfile && d.confidence === 'high'){
    const p = profFind(d.country);
    if (p){ S.profile = p; S.profileSource = 'auto'; S.profile.edited = false; profApplyToInvoices(); }
  }
  profSyncUI(false);
  renderDetect();
}

function detectName(key){
  const p = profFind(key);
  return p ? profName(p) : '';
}

function detectHTML(){
  const d = S.detect;
  if (!d) return '';
  /* القواعد ما تتطبق فعلاً على الفاتورة المعروضة — ممكن تكون بروفايل محفوظ للملف
     نفسه، لا الضرورة S.profile. الكارت لازم يقول الحقيقة التي الفحص بيمشي عليها. */
  const invNow = (S.invoices && S.invoices[S.cur]) || null;
  const pNow = (invNow && invNow.profile) || S.profile || PROFILES[0];
  const savedFromFile = !!(invNow && invNow.remembered);
  const opts = PROFILES.map(p => '<option value="' + p.key + '"' + (p.key === pNow.key ? ' selected' : '') + '>' + esc(profName(p)) + '</option>').join('');
  const stdChip = d.standard ? '<span class="dtchip">' + esc(T('معيار الفاتورة: ', 'invoice standard: ') + (isEN() ? d.standard.en : d.standard.ar)) + '</span>' : '';
  const sel = '<label class="dtlab" for="dtSel">' + esc(T('غير هذا؟ غيّره', 'Not this? Change it')) + '</label>'
    + '<select id="dtSel" class="dtsel" onchange="detectPick(this.value)">' + opts + '</select>';
  if (!d.country){
    const weak = d.confidence === 'low'
      ? T('الإشارات ما في الملف متعادلة أو ضعيفة، فغير هخمّن بلد.', 'The signals in the file are weak or tied, so I will not guess a country.')
      : T('لا توجد إشارات كفاية في الملف (عملة، IBAN، رقم ضريبي، عنوان).', 'Not enough signals in the file (currency, IBAN, tax number, address).');
    const savedNote = savedFromFile;
    const applied = (pNow && pNow.key !== 'custom')
      ? T('القواعد المطبقة الآن: معايير «', 'Rules now applied: "') + profName(pNow) + T('» — ', '" — ')
        + (savedNote ? T('محفوظة من ملف سابق بنفس الأعمدة، غير من التعرّف. ', 'saved from an earlier file with the same columns, not from detection. ')
                     : T('غير من التعرّف. ', 'not from detection. '))
        + T('يمكنك تغييرها من القائمة أعلاه.', 'You can change it from the list above.')
      : T('الأداة ماشية على «عام / دولي»: لا يوجد نسبة ضريبة ولا طول رقم ضريبي مفروض. يمكنك اختيار بلد من القائمة أعلاه.', 'The tool is on "General / international": no VAT rate or tax-number length is assumed. You can pick a country from the list above.');
    return '<div class="dtcard unknown"><div class="dthead">'
      + '<span class="chip warn">' + esc(T('غير عارف بلد الفاتورة', 'Invoice country not detected')) + '</span>'
      + stdChip + '<div style="flex:1"></div>' + sel + '</div>'
      + '<div class="dtn">' + esc(weak) + ' ' + esc(applied) + '</div></div>';
  }
  const conf = d.confidence === 'high' ? T('إشارات قوية', 'strong signals') : T('إشارات متوسطة', 'medium signals');
  const chips = (d.reasons || []).map(r => '<span class="dtchip">' + esc(isEN() ? r.en : r.ar) + '</span>').join('');
  return '<div class="dtcard"><div class="dthead">'
    + '<span class="chip ' + (d.confidence === 'high' ? 'ok' : 'warn') + '">'
    + esc(d.confidence === 'high'
        ? T('اتعرّفت على: ', 'Detected: ') + detectName(d.country)
        : T('غالبًا ', 'Likely ') + detectName(d.country) + T(' (ثقة متوسطة)', ' (medium confidence)')) + '</span>'
    + '<span class="dtconf">' + esc(conf) + '</span>' + stdChip
    + '<div style="flex:1"></div>' + sel + '</div>'
    + '<div class="dtwhy">' + chips + '</div>'
    + '<div class="dtn">' + esc(T('التعرّف هذا من إشارات الملف نفسه، غير تصنيف ضريبي. القواعد المطبقة الآن: معايير «', 'This comes from the file\'s own signals, not a tax classification. Rules now applied: "')) + esc(profName(pNow)) + esc(T('».', '".')) + '</div>'
    + (pNow.key !== d.country
        ? '<div class="dtn dtmismatch">' + esc(T('الملف شكله من «', 'The file looks like "') + detectName(d.country) + T('» لكن المطبّق معايير «', '" but the rules applied are "') + profName(pNow) + (savedFromFile ? T('» (محفوظة لنفس الأعمدة).', '" (saved for the same columns).') : T('».', '".')))
          + ' <button class="btn ghost sm" type="button" onclick="detectPick(\'' + d.country + '\')">' + esc(T('طبّق «', 'Apply "') + detectName(d.country) + T('»', '"')) + '</button></div>'
        : '')
    + '</div>';
}

function renderDetect(){
  ['dtMap','dtSheet'].forEach(id => { const el = $(id); if (el) el.innerHTML = detectHTML(); });
}

function detectPick(key){
  pickProfile(key);
  if (S.detect) S.detect.manual = true;
  renderDetect();
}

/* ---------- constants ---------- */
const FIELDS = [
  {k:'code',      label:'كود الصنف', req:true},
  {k:'desc',      label:'وصف الصنف', req:false},
  {k:'unit',      label:'الوحدة', req:false},
  {k:'qty',       label:'الكمية', req:true},
  {k:'price',     label:'سعر الوحدة', req:true},
  {k:'discount',  label:'الخصم', req:false},
  {k:'lineTotal', label:'إجمالي السطر', req:false},
  {k:'lineVat',   label:'ضريبة السطر', req:false},
  {k:'taxNo',     label:'الرقم الضريبي (لو في عمود)', req:false}
];
const HDR_FIELDS = [
  {k:'invoiceNo',   label:'رقم الفاتورة'},
  {k:'date',        label:'تاريخ الفاتورة'},
  {k:'customer',    label:'اسم العميل'},
  {k:'taxNo',       label:'الرقم الضريبي للعميل'},
  {k:'vatRate',     label:'نسبة الضريبة %'},
  {k:'statedNet',   label:'الإجمالي قبل الضريبة (من الملف)'},
  {k:'statedVat',   label:'ضريبة القيمة المضافة (من الملف)'},
  {k:'statedGross', label:'الإجمالي المستحق (من الملف)'}
];
const HKEYS = [
  ['taxNo',       ['الرقم الضريبي للعميل','الرقم الضريبي','رقم التسجيل الضريبي','التسجيل الضريبي','tax registration','trn','tax no','vat no']],
  ['invoiceNo',   ['رقم الفاتورة','فاتورة رقم','invoice no','invoice #','invoice number']],
  ['date',        ['تاريخ الفاتورة','تاريخ','date']],
  ['customer',    ['اسم العميل','العميل','customer','client']],
  ['statedNet',   ['اجمالي قبل الضريبة','الاجمالي قبل الضريبة','صافي الفاتورة','subtotal','net total','total before tax']],
  ['statedVat',   ['ضريبة القيمة المضافة','قيمة الضريبة','مبلغ الضريبة','vat total','vat amount','total vat']],
  ['statedGross', ['اجمالي مستحق','الاجمالي المستحق','اجمالي الفاتورة','الاجمالي الكلي','grand total','total due','total']],
  ['statedSales', ['اجمالي المبيعات','إجمالي المبيعات','المبيعات','total sales','sales total']],
  ['statedDiscount', ['اجمالي الخصم','إجمالي الخصم','خصم الفاتورة','total discount','discount total']],
  ['statedItemsDiscount', ['خصم الاصناف','خصم الأصناف','خصم البنود','items discount','total items discount']],
  ['currency', ['العملة','عملة الفاتورة','عملة التعامل','currency','invoice currency']]
];

/* ---------- state ---------- */
const S = {
  mode: 'invoice',                  // invoice | file
  file: null,                       // الملف في وضع المتطلبات
  reqs: [],                         // المتطلبات التي اتقرت
  fileReport: [],                   // نتيجة تقييم المتطلبات
  profile: profClone(PROFILES[0]),  // معايير الفحص الشغال
  profileSource: 'none',            // none | auto (استنتجناها) | user (اخترها المستخدم)
  sessionKeys: {},                  // مفاتيح الفواتير التي اترفعت في الجلسة هذه — لكشف التكرار بين الرفعات
  invoices: [],   // فواتير الدفعة
  cur: 0,         // الفاتورة المفتوحة
  filter: 'all',
  checkedAt: '',
  lastView: 'upload',
  detect: null       // نتيجة التعرّف التلقائي على مصدر الفاتورة
};
const LS_KEY = 'invoiceCheck.mapping.v3';
const LS_ARCHIVE = 'invoiceCheck.archive.v1';
const CUR = () => S.invoices[S.cur] || null;

/* ---------- column guessing ---------- */
function guessField(head){
  const h = normHead(head);
  if (!h) return null;
  /* «ال» التعريف كانت بتكسر المطابقة: «الرقم الضريبي للعميل» لا يحتوي «رقم ضريبي»،
     فعمود الرقم الضريبي كان بيتساب فاضي وأي عمود ضريبي تاني (الخاص البائع) كان بيكسب.
     بنطابق النسخة من غير «ال» أيضًا. */
  const stripAl = (v) => String(v).replace(/(^|[\s\-_/])ال/g, '$1');
  const hs = stripAl(h);
  const has = (...ws) => ws.some(w => { const n = normTxt(w); return h.includes(n) || hs.includes(stripAl(n)); });
  /* الرقم الضريبي المطلوب هو الخاص العميل/المشتري، غير البائع/المورد. */
  const sellerCol = /بائع|مورد|seller|vendor|supplier/.test(h);
  const buyerCol = /عميل|مشتري|customer|buyer|client/.test(h);
  if (has('رمز qr','رمز الاستجابة','qr','كيو ار')) return 'qr';
  if (has('باركود','بار كود','barcode','gtin','ean','كود الصنف','كود صنف','كود المنتج','item code','item no','sku','upc')) return 'code';
  if (has('رقم ضريبي','رقم التسجيل','التسجيل الضريبي','tax registration','tax no','trn','vat no','vat number')) return (sellerCol && !buyerCol) ? null : 'taxNo';
  /* «الإجمالي قبل الضريبة» فيه كلمة «ضريبة»، فلو فحصنا الضريبة الأول كان عمود الصافي
     يُقرأ ضريبة. الصافي يتفحص قبلها. */
  if (has('قبل الضريبة','قبل ضريبه','subtotal','net total','net amount','before tax','excl')) return 'lineTotal';
  if (has('ضريبة السطر','ضريبه السطر','vat','tax','ضريبة','ضريبه')) return 'lineVat';
  if (has('خصم','discount')) return 'discount';
  if (has('اجمالي','total','amount','قيمة','قيمه','net')) return 'lineTotal';
  if (has('كمية','كميه','عدد','qty','quantity','quant')) return 'qty';
  if (has('سعر','price','rate')) return 'price';
  if (has('وحدة','وحده','unit','uom')) return 'unit';
  if (has('كود','code')) return 'code';
  if (has('وصف','بيان','صنف','description','desc','item','product','اسم الصنف')) return 'desc';
  return null;
}

/* ---------- table detection ---------- */
function detectTable(rows, offset){
  let best = -1, bestScore = 0;
  const limit = Math.min(rows.length, 30);
  for (let i = 0; i < limit; i++){
    const cells = (rows[i] || []).map(c => normTxt(c)).filter(Boolean);
    if (cells.length < 3) continue;
    const seen = {}; let score = 0;
    cells.forEach(c => { const f = guessField(c); if (f && !seen[f]) { seen[f] = 1; score++; } });
    if (score > bestScore) { bestScore = score; best = i; }
  }
  if (best < 0 || bestScore < 3) return null;
  const headers = (rows[best] || []).map((c, i) => String(c == null ? '' : c).trim() || ('عمود ' + (i + 1)));
  const data = [];
  let blankRun = 0;
  for (let i = best + 1; i < rows.length; i++){
    const r = rows[i] || [];
    const nonEmpty = r.filter(c => String(c == null ? '' : c).trim() !== '');
    if (!nonEmpty.length){ blankRun++; if (blankRun >= 3) break; else continue; }
    blankRun = 0;
    const joined = normTxt(nonEmpty.join(' '));
    /* صفوف الإجماليات تحت الجدول: توقف الجدول، لا تُحسب بندًا. */
    const firstCell = normTxt(String(nonEmpty[0] == null ? '' : nonEmpty[0]));
    const totalsWord = /(اجمالي|الاجمالي|total|subtotal|خصم|discount|ضريبة|vat|tax|مستحق|amount due|صافي|net)/.test(joined);
    const looksLikeItem = /^[A-Za-z0-9\u0621-\u064A]/.test(firstCell) && nonEmpty.length >= 4;
    if (totalsWord && !looksLikeItem) break;
    if (nonEmpty.length <= 3 && totalsWord && !/^[0-9]/.test(firstCell)) break;
    data.push({rowNo: i + 1 + (offset || 0), cells: r});
  }
  return {headerRow: best, headers, data};
}

/* ---------- header block (key/value rows above the table) ---------- */
function findHeaderValues(rows, upto){
  const out = {}, src = {};
  for (let i = 0; i < upto; i++){
    const r = rows[i] || [];
    for (let c = 0; c < r.length; c++){
      const t = normHead(r[c]).replace(/[.:\-\u2013\u2014\s]+$/, '');
      if (!t || t.length > 40) continue;
      for (let h = 0; h < HKEYS.length; h++){
        const key = HKEYS[h][0], kws = HKEYS[h][1];
        if (out[key] !== undefined) continue;
        let km = null;
        const hit = kws.some(k => { const kk = normTxt(k); if (t === kk || t.startsWith(kk + ' ') || t.startsWith(kk + ':') || t.startsWith(kk + ' :')){ km = kk; return true; } return false; });
        if (!hit) continue;
        let v = '';
        /* القيمة في نفس الخلية: «رقم الفاتورة: 1024» — كذلك الـPDF بيطلّعها، خلية واحدة لكل سطر */
        const rest = km ? t.slice(km.length).replace(/^[\s:：\-\u2013\u2014]+/, '').trim() : '';
        if (rest && !kws.some(k => normTxt(rest).startsWith(normTxt(k)))) v = rest;
        if (!v) for (let d = c + 1; d < r.length; d++){ const x = String(r[d] == null ? '' : r[d]).trim(); if (x !== ''){ v = x; break; } }
        if (!v) for (let d = c - 1; d >= 0; d--){ const x = String(r[d] == null ? '' : r[d]).trim(); if (x !== ''){ v = x; break; } }
        if (!v) continue;
        if (kws.some(k => normTxt(v).startsWith(normTxt(k)))) continue;
        out[key] = v; src[key] = true;
      }
    }
  }
  /* استخراج النص من PDF عربي أحيانًا بيلخبط ترتيب حروف العناوين («رقم الفاتو:ةر»).
     فلو الحقل ما زال فاضي، بندوّر على القيمة بنمط مباشر: جذع الكلمة + أرقام. غير تخمين،
     شرط إن الجذع نفسه موجود. */
  if (out.invoiceNo === undefined || !String(out.invoiceNo || '').trim()){
    for (let i = 0; i < upto; i++){
      const joined = (rows[i] || []).map(x => String(x == null ? '' : x)).join(' ');
      const m = joined.match(/فاتو[\s\S]{0,10}?([A-Za-z0-9][A-Za-z0-9\-\/]{1,})/);
      if (m && !/فاتو/.test(m[1])){ out.invoiceNo = m[1]; src.invoiceNo = true; break; }
    }
  }
  if (out.date === undefined || !String(out.date || '').trim()){
    for (let i = 0; i < upto; i++){
      const joined = (rows[i] || []).map(x => String(x == null ? '' : x)).join(' ');
      const m = joined.match(/\b(\d{1,4}[-\/.]\d{1,2}[-\/.]\d{1,4})\b/);
      if (m){ out.date = m[1]; src.date = true; break; }
    }
  }
  return {out, src};
}

/* ============================================================
   اللغة: عربي (افتراضي، RTL) / إنجليزي (LTR) — تُحفظ في المتصفح
   ============================================================ */
const LS_LANG = 'mudaqqiq.lang';
let LANG = 'ar';
try { LANG = (window.MQ_I18N ? MQ_I18N.detect() : 'ar'); } catch(e){}
if (window.MQ_I18N) MQ_I18N.set(LANG);
/* isEN معناها «الواجهة غير عربي» — أي لغة أخرى بتاخد النص الإنجليزي كأساس،
   وبعدها طبقة اللغات بتترجمه للغة الزائر. */
const isEN = () => LANG !== 'ar';

/* نص ديناميكي: T('عربي {n}', 'English {n}', {n: ...}) */
function T(ar, en, vars, enOne){
  /* vars.n === 1 معناها صيغة المفرد: بنجرّب مفتاح «…·one» في الكتالوج، وللإنجليزي بناخد enOne لو اتبعت */
  const one = !!(vars && Number(vars.n) === 1);
  let s = window.MQ_I18N ? MQ_I18N.tr(ar, en, LANG, one) : (isEN() ? (en == null ? ar : en) : ar);
  if (one && enOne && LANG === 'en') s = enOne;
  if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
  return s;
}

/* جمع إنجليزي بسيط */
function pl(n, one, many){ return n === 1 ? one : n + ' ' + many; }

function profFieldLabel(f){ return isEN() ? (f.en || f.label) : f.label; }
function optLabel(f, o){
  if (!isEN()) return o[1];
  const M = {'أي شكل':'any shape', 'أرقام فقط':'digits only', 'ممكن حروف':'letters allowed', 'لا يوجد':'none', 'GS1 (مود 10)':'GS1 (mod 10)'};
  return M[o[1]] || o[1];
}

/* عدّادات جاهزة */
/* العدّادات: العربي بصيغه، وأي لغة أخرى بصيغة الجمع الخاصة بها من طبقة اللغات */
function counted(kind, n, arPhrase, enPhrase){
  if (LANG === 'ar') return arPhrase;
  const s = (window.MQ_I18N && MQ_I18N.noun) ? MQ_I18N.noun(kind, n, LANG) : null;
  return s || enPhrase;
}
function noteCount(n){ return counted('note', n, plCount(n, 'ملاحظة واحدة', 'ملاحظتين', 'ملاحظات', 'ملاحظة'), pl(n, 'one note', 'notes')); }
function invCount(n){ return counted('invoice', n, plCount(n, 'فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة'), pl(n, 'one invoice', 'invoices')); }
function rowCount(n){ return counted('row', n, plCount(n, 'سطر واحد', 'سطرين', 'سطور', 'سطر'), pl(n, 'one row', 'rows')); }
function colCount(n){ return counted('row', n, plCount(n, 'عمود واحد', 'عمودين', 'أعمدة', 'عمود'), pl(n, 'one column', 'columns')); }
function sheetCount(n){ return counted('row', n, plCount(n, 'شيت واحد', 'شيتين', 'شيتات', 'شيت'), pl(n, 'one sheet', 'sheets')); }
function monthCount(n){ return counted('month', n, plCount(n, 'شهر واحد', 'شهرين', 'شهور', 'شهر'), pl(n, 'one month', 'months')); }
function checkCount(n){ return counted('check', n, plCount(n, 'فحص واحد', 'فحصين', 'فحوصات', 'فحص'), pl(n, 'one check', 'checks')); }
function errorCount(n){ return counted('error', n, plCount(n, 'خطأ واحد', 'خطأين', 'أخطاء', 'خطأ'), pl(n, 'one error', 'errors')); }
function reviewCount(n){ return counted('review', n, plCount(n, 'مراجعة واحدة', 'مراجعتين', 'مراجعات', 'مراجعة'), pl(n, 'one review', 'reviews')); }

/* أسماء حقول التعيين بالعربي والإنجليزي */
const FLD_EN = {code:'Item code', desc:'Item description', unit:'Unit', qty:'Quantity', price:'Unit price', discount:'Discount', lineTotal:'Line total', lineVat:'Line VAT', taxNo:'Tax number (if there is a column)'};
const HDR_EN = {invoiceNo:'Invoice number', date:'Invoice date', customer:'Customer name', taxNo:'Customer tax number', vatRate:'VAT rate %', statedNet:'Subtotal (from file)', statedVat:'VAT (from file)', statedGross:'Amount due (from file)'};
/* الإنجليزي: قاموس الصفحة + كتالوج الوحدات اللي بيوصل بعد التحميل (cat.madq.js) */
function enOf(key){
  try { if (EN && Object.prototype.hasOwnProperty.call(EN, key)) return EN[key]; } catch (e) {}
  try { if (window.MQ_I18N_EN && Object.prototype.hasOwnProperty.call(window.MQ_I18N_EN, key)) return window.MQ_I18N_EN[key]; } catch (e) {}
  return null;
}
function fLabel(f){ return T(f.label, FLD_EN[f.k] || f.label); }
function hLabel(f){ return T(f.label, HDR_EN[f.k] || f.label); }

/* قاموس النصوص الثابتة في الصفحة (مفتاحه النص العربي مثل ما هو) */
const EN = {
  /* شريط الخطوات + نماذج الحساب (كانت عربي على /en/) */
  'أدوات إضافية': 'More tools',
  'الحساب': 'Account',
  'العملة': 'Currency',
  'المبلغ': 'Amount',
  /* قراءة فاتورة من صورة (OCR) — مسار «مطابقة» */
  'أو اقرا فاتورة من صورة (JPG/PNG)': 'Or read an invoice from a picture (JPG/PNG)',
  'اقرا صورة الفاتورة': 'Read the invoice picture',
  'صورة JPG أو PNG. القراءة بتحصل على جهازك، والصورة ما بتطلعش لأي سيرفر.': 'JPG or PNG image. Reading happens on your device; the picture is never sent to any server.',
  'المحفوظ على جهازك فقط، وغير يُخرج لأي سيرفر.': 'Kept on your device only, and never sent to any server.',
  'الأرشيف': 'Archive',
  'التحليل': 'Analysis',
  'الفواتير': 'Invoices',
  'اختر ملفات من جهازك': 'Choose files from your device',
  'اختر ملفات من جهازك': 'Choose files from your device',
  'اختر الوضع بنفسك': 'Pick the mode yourself',
  'اختر الوضع بنفسك': 'Pick the mode yourself',

  /* فوتر: لينكات المجموعة */
  'أدوات القرار: الموسمية، التقرير الشهري، سجل الاعتماد': 'Decision tools: seasonality, monthly report, sign-off log',
  'ذكاء الشركات، ٢٢ شركة نافسناها': 'Company intelligence: 22 competitors we studied',
  'حاسبة عائد الادخار': 'Savings yield calculator',
  'حسابك في كل المواقع': 'Your account on all sites',
  '© 2026 مدقق · Mudaqqiq — جميع الحقوق محفوظة. يُمنع نسخ الموقع أو تصميمه أو بياناته أو إعادة نشره دون إذن كتابي. · All rights reserved.': '© 2026 Mudaqqiq — All rights reserved. Copying, redesigning, or republishing this site or its data without written permission is not allowed.',
  /* فواتير الشحن + اقتراح كود HS */
  'فواتير الشحن': 'Freight invoices',
  'مقارنة بالسعر المتفق عليه': 'Compared with the agreed rate',
  'ارفع فاتورة الناقل وورقة الأسعار المتفق عليها (CSV أو xlsx). الأداة تقارن بندًا ببند، وتفصل المؤكد عن الذي يحتاج مراجعة. الملفات تُقرأ في المتصفح فقط.': 'Upload the carrier invoice and the agreed rate sheet (CSV or xlsx). The tool compares line by line and separates what is certain from what needs a check. Files are read in the browser only.',
  'فاتورة الناقل': 'Carrier invoice',
  'ورقة الأسعار المتفق عليها': 'Agreed rate sheet',
  'قارن الفاتورة': 'Compare the invoice',
  'جرّب على عيّنة وهمية': 'Try a made-up sample',
  'نزّل العيّنة CSV': 'Download the sample CSV',
  'أعمدة الفاتورة:': 'Invoice columns:',
  '— وأعمدة ورقة الأسعار:': '— rate sheet columns:',
  '. العمود': '. The',
  'اختياري، ولو موجود كل عملة تُحسب على حدة.': 'column is optional; when it is there, each currency is totalled on its own.',
  'اقتراح كود HS': 'HS code suggestion',
  'اقتراح غير تصنيف معتمد': 'A suggestion, not an approved classification',
  'اكتب وصف المنتج بالإنجليزي. الأداة بتسأل جدول التعريفة الرسمي (GOV.UK) وترجّع أقرب أكواد مع وصفها ولينك الصفحة الرسمية.': 'Type the product description in English. The tool asks the official UK tariff (GOV.UK) and returns the closest codes with their descriptions and a link to the official page.',
  'وصف المنتج': 'Product description',
  'اقترح أكواد': 'Suggest codes',
  'الاقتراح غير تصنيف معتمد: التصنيف المعتمد بيصدر من الجمارك في بلد الوصول، وبيتغير حسب الخامة والاستخدام والتغليف. راجعه مع مخلّص جمركي قبل أي إقرار.': 'The suggestion is not an approved classification: a binding classification comes from customs in the destination country, and it changes with the material, the use and the packaging. Check it with a customs broker before you declare.',
  'البحث يُرسَل لخدمة التعريفة الرسمية وقت الضغط فقط. متكتبش أسماء عملاء أو أسعار أو أي بيانات خاصة.': 'The search is sent to the official tariff service only when you press the button. Do not type customer names, prices or any private data.',
  'مصادر رسمية:': 'Official sources:',
  'فاتورة الناقل مقابل ورقة الأسعار المتفق عليها، بأي عملة.': 'The carrier invoice against the agreed rate sheet, in any currency.',
  'اقتراح كود جمركي من جدول تعريفة رسمي، مع مصدره.': 'A customs code suggestion from an official tariff, with its source.',
  'الأرقام': 'Numbers',
  'التقرير': 'Report',
  'من ملف': 'From a file',
  'من غير ملف — أرقام قليلة': 'No file: a few numbers',
  'عندك ملف جرد أو موازنة؟ ارفعه. غير عندك؟ اكتب الأرقام التي تعرفها والتقرير يُخرج مثل ما هو.': 'Have an inventory or budget file? Upload it. Not? Enter the numbers you know and the report comes out the same.',
  'موازنة المشروع من أرقامك': 'Your project budget from your numbers',
  'من غير ملف': 'No file',
  'احسب': 'Calculate',
  'اكتب ما تعرفه فقط. واترك الباقي فارغًا، والأداة تخبرك بسبب النقص.': 'Write only what you know. Leave the rest empty and the tool tells you what is missing.',
  'احسب واعرض التقرير': 'Calculate and see the report',
  'رجوع للملف': 'Back to the file',
  'تعديل الأرقام': 'Edit the numbers',
  'عندي ملف بدل الأرقام': 'I have a file instead',
  'طباعة / PDF': 'Print / PDF',
  'تنزيل الدراسة (ملف)': 'Download the study (file)',
  'تقرير مالي شهري': 'Monthly financial report',
  'حاسبة عائد الادخار': 'Savings yield calculator',
  'مدقق': 'Mudaqqiq',
  'الأرشيف': 'Archive',
  'الفواتير': 'Invoices',
  'افحص فواتيرك الإلكترونية قبل رفعها على البوابة.': 'Check your files before you submit them.',
  'الملف': 'File',
  'الأعمدة': 'Columns',
  'الدفعة': 'Batch',
  'الفاتورة': 'Invoice',
  'النتائج': 'Findings',
  'المراجعة': 'Review',
  'المتطلبات': 'Requirements',
  'التحليل': 'Analysis',
  'البيانات في المتصفح فقط': 'Stays in your browser',
  'وضع الفحص': 'Check mode',
  'تفحص فواتيرك قبل ما ترسلها، وتحلل ملف شركة أو مصنع، وتعمل دراسة جدوى وتكلفة — كله من أرقامك.': 'Check your invoices before you send them, analyse a company or factory file, and run a cost and feasibility study — all from your numbers.',
  'ارفع أي ملف، والأداة تعرف نوعه وتعمله التحليل.': 'Drop any file and the tool works out what it is and analyses it.',
  'كل الأوضاع وما يجري التحقق منه': 'Every mode and what it checks',
  'اختر الوضع بنفسك': 'Pick the mode yourself',
  'ارفع الملف وسيختار الوضع المناسب تلقائيًا.': 'Drop the file and it picks the right mode by itself.',
  'تلقائي': 'Automatic',
  'ارفع الملف': 'Upload the file',
  'ما الذي يمكنك فعله هنا': 'What you can do here',
  'ترفع الفواتير قبل ما ترسلها، وتشوف الأكواد والبيانات والحسابات.': 'Upload invoices before you send them and check codes, data and totals.',
  'متطلباتك': 'Your requirements',
  'تكتب ما تحتاجه سطرًا لكل بند، وتقارن به أي ملف.': 'Write what you need, one line per item, and check any file against it.',
  'تحليل شركة': 'Company analysis',
  'ترفع ملف الشركة وتشوف العجز والزيادة والتسعير والموازنة وأخطاء البيانات.': 'Upload the company file and see shortages, surpluses, pricing, budget and data errors.',
  'تحليل مصنع': 'Factory analysis',
  'ترفع ملف الإنتاج وتعرف تكلفة الوحدة وربحها ونقطة التعادل لكل منتج.': 'Upload the production file and get unit cost, profit and break-even for each product.',
  'حساب التكلفة': 'Cost calculation',
  'تحسب تكلفة منتج وربحه من أرقامك أو من ملف، والمعادلة مكتوبة جنب كل رقم.': 'Work out a product cost and profit from your numbers or a file, with the formula beside every figure.',
  'دراسة جدوى': 'Feasibility study',
  'تدخل أرقام المشروع لتعرف هل هو مجدٍ، وما الذي يوقفه.': 'Enter the project numbers and see whether it works and what breaks it.',
  'التكلفة ودراسة الجدوى': 'Cost and feasibility',
  'أي ملف': 'Any file',
  'ترفع أي جدول بأي أعمدة، والأداة تخبرك بما فيه وتُخرج لك خطة من أرقامه.': 'Upload any table with any columns, and the tool tells you what is in it and gives you a plan from its numbers.',
  'تحليل أي ملف': 'Any file analysis',
  'ارفع أي ملف جدول': 'Upload any table file',
  'اسحب أي ملف هنا': 'Drop any file here',
  'الشيت': 'Sheet',
  'ملف آخر': 'Another file',
  'تغيير الدولة أو المعايير': 'Change country or parameters',
  'من ملف مصنع': 'From a factory file',
  'التكاليف التي ليست في الملف': 'Costs that are not in the file',
  'الملف يعطيك الأصناف والكميات والأسعار وتكلفة الوحدة. الإيجار والمرتبات الثابتة بتكتبها هنا.': 'The file gives you items, quantities, prices and unit cost. Rent and fixed salaries go here.',
  'تكاليف شهرية ثابتة': 'Fixed monthly costs',
  'إيجار ومرتبات وأي شيء بتدفعها كل شهر وغير تتغيّر مع الكمية.': 'Rent, salaries and anything you pay every month that does not change with volume.',
  'تكاليف مرة واحدة': 'One-off costs',
  'تأسيس ومعدات وتراخيص.': 'Setup, equipment and licences.',
  'النقد المتوفر لديك': 'Cash you have',
  'هدف الربح السنوي': 'Annual profit target',
  'هل لديك ملف إنتاج أو تكاليف؟ ارفعه والأداة تحسب منه. وإلا، اكتب الأرقام التي تعرفها ويُخرج التقرير ما لديك.': 'Have a production or cost file? Upload it and the tool works from it. No file? Enter the numbers you know and the report comes out the same.',
  'فحص فواتير': 'Invoice check',
  'فحص ملف مقابل متطلباتك': 'File vs your requirements',
  'تحليل ملف شركة': 'Company file analysis',
  'الوضع الأصلي: فحص فاتورة أو دفعة فواتير بكل الفحوص، مع معايير الفحص وورقة المراجعة.': 'The original mode: check one invoice or a batch, with the country profile and the review sheet.',
  'متطلباتك': 'Your requirements',
  'سطر لكل شيء': 'One per line',
  'افحص المتطلبات': 'Check requirements',
  'اكتب ما تدور عليه بكلامك، سطر لكل شيء: اسم عمود، خانة، إجمالي، تاريخ، أو شرط مثل «الكمية أكبر من 0».': 'Write what you are looking for, one item per line: a column name, a field, a total, a date, or a condition such as "quantity greater than 0".',
  'ما الذي نتحقق منه': 'What gets checked',
  'ما هذا الملف؟': 'What this file is',
  '— نوعه، وورقاته، وسطوره، وأعمدته، وجملة تقول ما شكله.': '— its type, sheets, rows, columns, and a sentence on what it looks like.',
  'كل متطلب': 'Each requirement',
  '— موجود أو ناقص، وأين بالضبط، والقيم التي وجدتها.': '— found or missing, exactly where, and the values found.',
  'سبب النقص': 'Why it is missing',
  '— لا يوجد عمود بهذا الاسم، أو العمود موجود فارغًا، أو موجود في جزء من السطور فقط، أو القيم خارج الشرط الذي كتبته.': '— no column by that name, the column exists but is empty, it covers only some rows, or the values are outside your condition.',
  'مطابقة تقريبية': 'Approximate match',
  '— إذا كان الاسم قريبًا من عمود موجود، تخبرك الأداة بالعمود الذي طابقه ونسبة التشابه.': '— when a name is close to an existing column, it shows which column matched and how close.',
  'غير متقيّم': 'Not evaluated',
  '— أي متطلب غير قادر أقيّمه يخبرك السبب، وغير يُحسب ناقص.': '— anything that cannot be evaluated says why, and is not counted as missing.',
  'xlsx و xls و csv مدعومين.': 'xlsx, xls and csv are supported.',
  'ملفات PDF غير مدعومة حتى الآن': 'PDF is not supported',
  '— قراءة نص PDF داخل المتصفح من غير سيرفر غير موثوقة، فغير بنعملها نصّها.': '— reading PDF text in the browser without a server is not reliable, so we do not fake it.',
  'ما الذي نحلله': 'What gets analysed',
  'العجز والزيادة': 'Shortages and surpluses',
  '— (المسجل − المعدود) لكل صنف في كل جرد، بالوحدات وبالأموال، ومن أول جرد لآخر جرد.': '— recorded minus counted per item per count, in units and in money, from the first count to the last.',
  'الأصناف المتكررة': 'Repeat offenders',
  '— الأصناف التي تكرر عجزها في أكثر من جرد، مرتبة بعدد الجردات وبالقيمة.': '— items short in more than one count, ranked by count and by value.',
  'التركيز': 'Concentration',
  '— العجز متجمّع في أي تصنيف أو مخزن، ونسبته من الإجمالي.': '— where the shortage piles up, by category or store, and its share of the total.',
  'التسعير': 'Pricing',
  '— أصناف تُباع تحت التكلفة، أسعار تغيّرت بشكل حاد، والهامش لكل صنف.': '— items sold below cost, sharp price changes, and the margin per item.',
  'الموازنة': 'Budget',
  '— الفعلي مقابل المخطط، وإجمالي العجز، والبنود التي عليها أكبر فرق.': '— actual against plan, the total overspend, and the lines carrying most of it.',
  'أخطاء البيانات': 'Data errors',
  '— تكرار، خانات فاضية، كميات سالبة، تواريخ غير مفهومة، وكود بأكثر من اسم.': '— duplicates, blank cells, negative quantities, unreadable dates, and a code with more than one name.',
  'كل حكم مكتوب بجانبه الحساب الذي أُخذ منه والسطور التي وراءه. لا يوجد متوسط صناعة ولا مقارنة بشركات أخرى، وما لا تحتويه بيانات الملف يُكتب إنه غير محتسب. ملفك هو مصدر كل رقم في التقرير.': 'Every finding shows the calculation behind it and the rows it came from. No industry average, no comparison with other companies, and anything the file has no data for is listed as not computed. Your file is the only source of every number in this report.',
  'معايير الفحص': 'Check settings',
  'تعديل المعايير': 'Edit parameters',
  'ارفع ملفات الفواتير': 'Upload your invoices',
  'ملف أو أكثر، أو ملف فيه شيت لكل فاتورة. الأداة تفحص الأكواد والبيانات والحسابات، وتُخرج ورقة مراجعة تطبعها PDF.': 'One file or more, or one file with a sheet per invoice. It checks codes, data and totals, and produces a review sheet you can print.',
  'اسحب ملفات الفواتير هنا': 'Drop your invoices here',
  'Excel أو CSV أو XML أو JSON — xlsx / xls / csv / xml / json · أكثر من ملف مرة واحدة': 'Excel, CSV, XML or JSON — xlsx / xls / csv / xml / json · several files at once',
  'اختر ملفات من جهازك': 'Choose files from your device',
  'نزّل قالب فاضي واملا فيه، أو جرّب نموذج جاهز:': 'Download an empty template, or try a sample file:',
  'قالب فاضي (Excel)': 'Empty template (Excel)',
  'نموذج فيه أخطاء': 'Sample with errors',
  'نموذج CSV': 'CSV sample',
  'قالب محاسب': 'Accountant template',
  'قالب مستورد': 'Importer template',
  'قالب مصنع': 'Factory template',
  'جرّب نموذج جاهز — بيانات وهمية لشركة خيالية، غير شركة حقيقية:': 'Try a sample — fictional data for a made-up company, not a real one:',
  'نموذج شركة (Excel)': 'Company sample (Excel)',
  'ما الذي نفحصه': 'What gets checked',
  'كود الصنف ناقص': 'Missing item code',
  '— خانة الكود فاضية.': '— the code cell is empty.',
  'كود مكرر': 'Duplicate code',
  '— نفس الكود في أكثر من سطر في نفس الفاتورة.': '— the same code on more than one line in the same invoice.',
  'طول الكود': 'Code length',
  '— غير مطابق لطول كود الصنف في معايير الفحص.': '— does not match the code length in the country profile.',
  'حسب الملف': 'per profile',
  'رقم التحقق': 'Check digit',
  '— آخر خانة غير مطابقة لحساب رقم التحقق في معايير الفحص (GS1 أو Luhn).': '— the last digit does not match the check-digit scheme in the country profile (GS1 or Luhn).',
  'حروف أو رموز في الكود': 'Letters or symbols in the code',
  '— حرف O بدل صفر، مسافة، شرطة.': '— a letter O instead of zero, a space, a dash.',
  'بيانات السطر': 'Line data',
  '— وصف فاضي، وحدة فاضية، كمية صفر أو سالبة، سعر فاضي، إجمالي أو ضريبة سطر فاضية.': '— empty description, unit, zero or negative quantity, empty price, empty line total or line tax.',
  'إجمالي السطر': 'Line total',
  '— غير مطابق للكمية × السعر − الخصم.': '— does not equal quantity × price − discount.',
  'الضريبة على السطر': 'Line tax',
  '— غير نسبة الضريبة في معايير الفحص.': '— does not match the tax rate in the country profile.',
  'بيانات الفاتورة': 'Invoice data',
  '— رقم الفاتورة، التاريخ (وشكله)، اسم العميل، والرقم الضريبي (طوله وشكله حسب معايير الفحص).': '— invoice number, date (and its format), customer name, and tax number (length and shape per the country profile).',
  'إجماليات الفاتورة': 'Invoice totals',
  '— غير مطابقة لمجموع السطور.': '— do not match the sum of the lines.',
  'حروف ومسافات غير طبيعية': 'Odd characters and spaces',
  '— حروف مخفية أو تالفة في الوصف أو الكود أو الاسم.': '— hidden or corrupted characters in the description, code or name.',
  'الأداة': 'The tool',
  'غير': 'does not',
  'قادرة على التأكد من صحة كود الصنف. هذا يحتاج دليل الأصناف الرسمي للجهة التي تتعامل معها، ولم يتوفر لدينا بعد.': 'verify that a code belongs to the right item. That needs the official item catalogue of the authority you deal with, which we do not have yet.',
  'الملفات تُقرأ داخل المتصفح فقط. لا يوجد شيء بتترفع على أي سيرفر، والبيانات لا تسيب جهازك.': 'Files are read inside the browser only. Nothing is uploaded to any server and your data does not leave your device.',
  'الشيت': 'Sheet',
  'ملفات أخرى': 'Other files',
  'الأعمدة في ملفك': 'The columns in your file',
  '— قولّي كل خانة في الأداة تقرا من أي عمود': '— tell me which column each field reads from',
  'ما جلبته من الملف معلَّم عليه «من الملف». عدّل ما يحتاج تعديلًا.': 'What came from the file is marked "from the file". Edit what needs editing.',
  'كمّل': 'Continue',
  'ارجع للملفات': 'Back to files',
  'الفواتير في الدفعة': 'Invoices in the batch',
  'افحص الكل': 'Check all',
  'الملف / الشيت': 'File / sheet',
  'رقم الفاتورة': 'Invoice number',
  'العميل': 'Customer',
  'السطور': 'Lines',
  'الحالة': 'Status',
  'إجراء': 'Action',
  'كل شيت فيه جدول سطور يُعامل كفاتورة مستقلة. لو ملف فيه شيت لكل فاتورة، ارفعه مرة واحدة وستجد كل الفواتير هنا.': 'Every sheet with a line table is treated as one invoice. If a file has a sheet per invoice, upload it once and all invoices appear here.',
  'استخدمت تعيين الأعمدة الذي حفظته سابقًا، لأن عناوين الأعمدة هي نفسها. إذا كان الملف مختلفًا، اضغط «تعديل الأعمدة».': 'Reused the column mapping you saved before, because the headers are the same. If the file is different, press "Edit columns".',
  'الفاتورة الإلكترونية — فحص قبل الإرسال': 'E-invoice — check before submission',
  'مراجعة بيانات السطور قبل رفعها على بوابة الفوترة الإلكترونية': 'Review line data before submitting to the e-invoicing portal',
  'فاتورة إلكترونية — شركات': 'E-invoice — businesses',
  'سطور الفاتورة': 'Invoice lines',
  'الكل': 'All',
  'فيها مشاكل': 'With issues',
  'سليمة': 'Clean',
  'تعديل الأعمدة': 'Edit columns',
  'افحص الفاتورة': 'Check invoice',
  'اسحب الجدول لليسار تشوف باقي الأعمدة.': 'Scroll the table to see the remaining columns.',
  'الفحص يبحث عن 11 شيئًا:': 'The check looks for 11 things:',
  'كود ناقص، كود مكرر، طول الكود ورقم التحقق (حسب معايير الفحص)، حروف أو رموز في الكود، بيانات السطر، إجمالي السطر، ضريبة السطر، بيانات الفاتورة وشكل التاريخ، إجمالياتها، وحروف ومسافات غير طبيعية.': 'missing code, duplicate code, code length and check digit (per the country profile), letters or symbols in the code, line data, line total, line tax, invoice data and date format, invoice totals, and odd characters and spaces.',
  'أرقام السطور هذه هي أرقام الصفوف في ملفك بالضبط، لكي تلاقيها بسرعة في Excel.': 'These line numbers are the exact row numbers in your file, so you can find them quickly in Excel.',
  'الملاحظات بالتفصيل': 'The findings in detail',
  'الأداة بتفحص': 'The tool checks',
  'شكل البيانات والحسابات': 'the shape of the data and the totals',
  'فقط. التحقق من إن الكود الخاص الصنف الصح، ومن إن الرقم الضريبي مسجّل فعلاً على البوابة، ورفع الفاتورة نفسه — هذه على المحاسب وعلى بوابة الفوترة الإلكترونية.': 'only. Verifying that a code belongs to the right item, that the tax number is actually registered, and submitting the invoice itself are up to the accountant and the e-invoicing portal.',
  'اعمل ورقة المراجعة': 'Create the review sheet',
  'ارجع للفاتورة': 'Back to the invoice',
  'افحص ملفات أخرى': 'Check other files',
  'ورقة المراجعة': 'Review sheet',
  'طباعة / حفظ PDF': 'Print / save PDF',
  'ارجع للنتائج': 'Back to findings',
  'ملف آخر': 'Another file',
  'عدّل المتطلبات': 'Edit requirements',
  'الأداة تقرأ الملف في المتصفح فقط. كل حكم يُؤخذ من الخلايا نفسها، ولا يوجد قاعدة تُضاف من عندنا. الحكم يُقال بالاسم الذي وجدناه في الملف.': 'The file is read in the browser only. Every judgement comes from the cells themselves, and no rule is added by us. Findings are worded with the names found in your file.',
  '— قولّي كل خانة تقرا من أي عمود': '— tell me which column each field reads from',
  'حلّل الملف': 'Analyse the file',
  'ارجع للملف': 'Back to the file',
  'تحليل ملف الشركة': 'Company file analysis',
  'أرشيف الفحص': 'Check archive',
  'طباعة الملخص': 'Print summary',
  'امسح الأرشيف': 'Clear archive',
  'ارجع للفواتير': 'Back to invoices',
  'الأرشيف محفوظ في المتصفح هذا فقط، على الجهاز هذا. لو مسحت بيانات المتصفح أو فتحت الأداة من جهاز تاني، لن تلاقيه.': 'The archive is stored in this browser only, on this device. If you clear browser data or open the tool on another device, it will not be there.',
  'مدقق — أداة تفحص ملفاتك قبل اعتمادها: فواتير، متطلبات، أو ملف شركة كامل.': 'Mudaqqiq — checks your files before you sign them off: invoices, requirements, or a whole company file.',
  'للتواصل:': 'Contact:',
  'إعدادات الفحص': 'Check settings',
  'تم': 'Done',
  'تمام': 'OK',
  'رجّع قيم البلد': 'Reset to profile values',
  'تقدير — حاسبة نسبة': 'Taqdeer — percentage calculator',
  'حاسبة نسبة مئوية لأي درجات — غير تحليل مالي.': 'A percentage calculator for any marks — not financial analysis.',
  'تقدير — حاسبة النسبة المئوية': 'Taqdeer — percentage calculator',
  'غير تحليل مالي': 'Not financial analysis',
  'حاسبة نسبة عامة لأي درجات: اكتب مجموعك والنهاية العظمى، وتعرف نسبتك وكام درجة ناقصة لنسبة معينة. غير أداة تحليل مالي، وملهاش علاقة بالفواتير.': 'A general percentage calculator for any marks: enter your total and the maximum to see your percentage and how many marks you are short of a target. It is not a financial analysis tool and has nothing to do with invoices.',
  'النهاية العظمى (المجموع الكلي)': 'Maximum (total marks)',
  'مجموعك': 'Your total',
  'النسبة المطلوبة (%)': 'Percentage you want (%)',
  'كيف تُحسب: النسبة = (مجموعك ÷ النهاية العظمى) × 100. الدرجة النهائية تكتبها بنفسك، فالحاسبة تشتغل مع أي مدرسة أو جامعة أو اختبار. مثال: 150 من 200 = 75%.': 'How it is worked out: percentage = (your total ÷ the maximum) × 100. You enter the maximum, so the calculator works for any school, university or exam. Example: 150 out of 200 = 75%.',
  'حاسبة نسبة مئوية لأي درجات: مجموعك والنهاية العظمى، وكام درجة ناقصة لنسبة معينة. غير تحليل مالي.': 'A percentage calculator for any marks: your total, the maximum, and the marks missing for a target. Not financial analysis.',
  'كل الأوضاع وما يجري التحقق منه': 'Every mode and what it checks',
  'فاتورة أو دفعة، مع الأكواد والحسابات وورقة مراجعة.': 'One invoice or a batch, with codes, totals and a review sheet.',
  'تكتب ما تحتاجه سطرًا لكل بند، وتقارن به أي ملف.': 'Write what you need, one per line, and check any file against it.',
  'جرد وتسعير وموازنة وأخطاء بيانات في ملف الشركة.': 'Stock counts, pricing, budget and data errors in the company file.',
  'تكلفة الوحدة والتعادل والتدفق، من ملف مصنع أو من أرقامك.': 'Unit cost, break-even and cash flow, from a factory file or your own numbers.',
  'أي جدول، والأداة تخبرك بمحتواه وتُخرج خطة من أرقامه.': 'Any table: it tells you what is in it and gives you a plan from its numbers.',
  'ملف الشهر، والتقرير مع مقارنة بالشهر السابق.': 'The month file, and the report compared with last month.',
  'حصيلة — عائد الادخار': 'Haseela — savings yield',
  'المبلغ والنسبة والمدة، وتعرف العائد شهري وربع سنوي وسنوي.': 'Amount, rate and term: monthly, quarterly and yearly yield.',
  'حصيلة — حاسبة عائد الادخار': 'Haseela — savings yield calculator',
  'اكتب المبلغ ونسبة العائد والمدة، وتعرف كام هتاخد شهريًا وربع سنويًا وسنويًا، وفي نهاية المدة.': 'Enter the amount, the annual rate and the term to see what you get monthly, quarterly, yearly and at maturity.',
  'سعر العائد السنوي (%)': 'Annual rate (%)',
  'مدة الشهادة (سنوات)': 'Certificate term (years)',
  'احسب العائد': 'Calculate the yield',
  'كيف نحسب: العائد السنوي = المبلغ × النسبة ÷ 100. الشهري = السنوي ÷ 12، والربع سنوي = السنوي ÷ 4. ويُردّ المبلغ الأصلي في نهاية المدة، ولا يتأثر بالعائد المصروف. وتعرض الحاسبة العائد الإجمالي قبل أي ضرائب أو رسوم.': 'How it is worked out: yearly yield = amount × rate ÷ 100. Monthly = yearly ÷ 12, quarterly = yearly ÷ 4. The principal comes back at maturity and is not affected by the yield paid out. The calculator shows the gross yield before any tax or fees.',
  'تكتب المبلغ والنسبة والمدة، وتعرف العائد شهري وربع سنوي وسنوي وإجمالي المدة، بأي عملة.': 'Enter the amount, rate and term to see the monthly, quarterly, yearly and total yield, in any currency.'
};


/* ---------- تطبيق اللغة على النصوص الثابتة ---------- */
const AR_ORIG = new WeakMap();      // نص أصلي لكل عقدة نصية
const ATTR_ORIG = new WeakMap();    // قيم أصلية للخصائص

function dynAncestor(node){
  let el = node.parentNode;
  while (el && el.nodeType === 1){
    if (el.hasAttribute && el.hasAttribute('data-dyn')) return true;
    el = el.parentNode;
  }
  return false;
}

/* عنوان الصفحة ووصفها بيتغيّروا مع الوضع. وضع «تقدير» صفحة حاسبة مستقلة في نظر البحث،
   فلازم يظهر بعنوانه هو مش بعنوان أداة الفواتير. */
const META_DEFAULT = { title:null, desc:null };
function applyModeMeta(){
  const score = !!(typeof S !== 'undefined' && S && S.mode === 'score');
  const md = document.querySelector('meta[name="description"]');
  if (md && META_DEFAULT.desc == null) META_DEFAULT.desc = md.getAttribute('content');
  const title = score
    ? T('حاسبة مجموع الثانوية العامة والنسبة المئوية — تقدير', 'Secondary-school total and percentage calculator — Taqdeer')
    : (META_DEFAULT.title || T('مدقق — فحص الملفات قبل الإرسال', 'Mudaqqiq — check your files before you submit'));
  if (META_DEFAULT.title == null && !score) META_DEFAULT.title = title;
  document.title = title;
  if (md){
    md.setAttribute('content', score
      ? T('اكتب مجموعك والنهاية العظمى، واحسب نسبتك المئوية فورًا، وكم درجة تفصلك عن النسبة التي تريدها. حاسبة مجانية تعمل على الموبايل بدون تسجيل.', 'Enter your total and the maximum, see your percentage at once, and how many marks you need for the grade you want. Free, no sign-up, works on mobile.')
      : (META_DEFAULT.desc || ''));
  }
}
function applyStaticLang(){
  const en = isEN();
  document.documentElement.lang = LANG;
  document.documentElement.dir = window.MQ_I18N ? MQ_I18N.dirOf(LANG) : (en ? 'ltr' : 'rtl');
  /* العنوان والوصف بيتغيّروا مع الوضع: صفحة الحاسبة لازم تظهر في البحث بعنوانها هي،
     مش بعنوان أداة الفواتير. */
  applyModeMeta();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let n;
  while ((n = walker.nextNode())){
    const p = n.parentNode;
    if (!p || p.nodeType !== 1) continue;
    if (/^(SCRIPT|STYLE)$/.test(p.nodeName)) continue;
    if (dynAncestor(n)) continue;
    if (!AR_ORIG.has(n)) AR_ORIG.set(n, n.nodeValue);
    const ar = AR_ORIG.get(n);
    const key = ar.trim();
    if (!key) continue;
    n.nodeValue = window.MQ_I18N
      ? MQ_I18N.staticText(ar, key, LANG, EN)
      : (en ? (function(v){ return v ? ar.replace(key, v) : ar; })(enOf(key)) : ar);
  }
  /* الخصائص: placeholder / title / aria-label */
  Array.prototype.slice.call(document.querySelectorAll('[placeholder],[title],[aria-label]')).forEach(el => {
    if (!ATTR_ORIG.has(el)) ATTR_ORIG.set(el, {});
    const store = ATTR_ORIG.get(el);
    ['placeholder','title','aria-label'].forEach(at => {
      if (!el.hasAttribute(at)) return;
      if (!(at in store)) store[at] = el.getAttribute(at);
      const ar = store[at];
      const key = String(ar || '').trim();
      if (!key) return;
      el.setAttribute(at, window.MQ_I18N ? MQ_I18N.staticText(ar, key, LANG, EN) : (en ? (enOf(key) || ar) : ar));
    });
  });
  $$('#langSw .lbtn').forEach(b => b.classList.toggle('on', b.dataset.l === LANG));
  const langSel = document.getElementById('mqLang');
  if (langSel && langSel.value !== LANG) langSel.value = LANG;
}

/* إعادة رسم الشاشات الديناميكية بعد تغيير اللغة */
function refreshLang(){
  applyStaticLang();
  try {
    setModeCopy();
    setSteps();
    if (S.mode === 'co' && S.co){
      if (S.co.res) renderCo(); else renderCoMap();
    }
    if (S.mode === 'bud' && S.co && S.lastView === 'co-map') renderCoMap();
    if (S.mode === 'any' && S.any && S.lastView === 'any') renderAny();
    if (S.mode === 'file' && S.file) renderFileScreen();
    if (S.mode === 'invoice' && S.invoices.length){
      /* الملاحظات تُحسب بالنص المترجم وقت الفحص، فلما اللغة تتغيّر لازم نعيد الفحص
         لكي نص الملاحظة يتبع اللغة الجديدة بدل ما يفضل بلغة قديمة */
      try { S.invoices.forEach(function (v) { if (v && v.checked) runChecks(v); }); } catch (e) {}
      if (S.lastView === 'batch') renderBatch();
      if (S.lastView === 'map'){ renderMap(); renderHdrForm(); }
      if (S.lastView === 'sheet') renderSheet();
      if (S.lastView === 'issues') renderIssues();
      if (S.lastView === 'review') renderPaper();
    }
    if (S.lastView === 'archive') renderArchive();
  if (S.lastView === 'insights' && window.madqModules && window.madqModules.insights) window.madqModules.insights();
  if (S.lastView === 'invoices' && window.madqModules && window.madqModules.invoices) window.madqModules.invoices();
    if (S.lastView === 'bud') renderBudForm();
    if (S.lastView === 'budrep') renderBudRep();
    if (S.lastView === 'sav' && typeof renderSavings === 'function') renderSavings();
    if (S.lastView === 'score' && typeof renderScore === 'function') renderScore();
    if (typeof profSyncUI === 'function') profSyncUI(true);
  } catch(e){}
  /* شريط «عرفته: …» بيتكتب مرة واحدة وقت التعرّف على الملف، فكان يفضل بلغة قديمة بعد تغيير اللغة.
     خارج الـtry حتى إذا وقع شيء أعلاه، الشريط يفضل بيتحدّث. */
  try { if (S.autoPick && typeof showAutoNotice === 'function') showAutoNotice(S.autoPick); } catch(e){}
}

/* كتالوج كل لغة في ملف لوحده. لو اللغة المطلوبة غير محمّلة، نجيبها الأول بعدين نطبّق. */
function ensureCatalog(l, done){
  if (!l || l === 'ar' || l === 'en' || (window.MQ_I18N_CATALOG && window.MQ_I18N_CATALOG[l])) { done(); return; }
  const s = document.createElement('script');
  var _b = '';
  try { var _t = document.querySelector('script[src*="app.js"]'); if (_t && _t.src) _b = _t.src.replace(/[?#].*$/, '').replace(/[^\/]*$/, ''); } catch (e) {}
  s.src = _b + 'cat.' + l + '.js?v=9';
  s.onload = function(){ done(); };
  s.onerror = function(){ done(); };
  document.head.appendChild(s);
}

document.addEventListener('DOMContentLoaded', function(){
  try {
    document.querySelectorAll('[data-id-go]').forEach(function(b){
      b.addEventListener('click', function(){
        var to = b.getAttribute('data-id-go');
        try { go(to); } catch (e) {}
        var el = document.getElementById('s-upload') || document.body;
        if (el && el.scrollIntoView) el.scrollIntoView({block:'start'});
      });
    });
    paintIdentityScore();
  } catch (e) {}
});

function setLang(l){
  const fixed = window.MQ_I18N && window.MQ_I18N.norm(window.MADQ_FIXED_LANG);
  if (fixed) { location.href = window.MQ_I18N.langHref ? MQ_I18N.langHref(l) : ('/invoice-check/' + (l === 'ar' ? '' : l + '/')); return; }
  const ok = window.MQ_I18N ? MQ_I18N.norm(l) : (l === 'en' ? 'en' : 'ar');
  if (ok && ok !== 'ar' && !(window.MQ_I18N_CATALOG && window.MQ_I18N_CATALOG[ok])){
    ensureCatalog(ok, function(){ applyLang(ok); });
    return;
  }
  applyLang(ok);
}

function applyLang(ok){
  LANG = ok || 'ar';
  if (window.MQ_I18N) MQ_I18N.set(LANG);
  try { localStorage.setItem(LS_LANG, LANG); } catch(e){}
  /* الرابط بيفضل شايل اللغة لكي المشاركة والسيو */
  try {
    const u = new URL(location.href);
    if (LANG === 'ar') u.searchParams.delete('lang'); else u.searchParams.set('lang', LANG);
    history.replaceState(null, '', u.toString());
  } catch(e){}
  refreshLang();
  go(S.lastView || 'upload');
}

/* ---------- mapping memory ---------- */
function signature(headers){ return headers.map(h => normTxt(h)).join('|').slice(0, 400); }
function saveMapping(sig, m, prof){
  try {
    const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    /* البلد المتعرَّف عليه ما لا يُحفظ: يُحسب من جديد كل مرة. التي المستخدم اختره بنفسه فقط هو التي يتخزن. */
    const keepProf = (prof && S.profileSource === 'user') ? profClone(prof) : null;
    all[sig] = {v:4, fields:m || {}, profile: keepProf, profileSource: keepProf ? 'user' : null};
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch(e){}
}
function loadMapping(sig){
  try {
    const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    let m = all[sig];
    if (m && Number(m.v || 0) < 4){ m.profile = null; m.v = 4; m.profileSource = null; try { all[sig] = m; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch(e){} }
    if (!m){
      /* ترحيل التعيينات القديمة (كانت لوحدها من غير ملف بلد) */
      try {
        const old = JSON.parse(localStorage.getItem('invoiceCheck.mapping.v2') || '{}');
        if (old[sig] && typeof old[sig] === 'object'){ m = {v:3, fields: old[sig], profile: null}; all[sig] = m; localStorage.setItem(LS_KEY, JSON.stringify(all)); }
      } catch(e2){}
    }
    if (!m || typeof m !== 'object') return null;
    if (!m.fields && !m.profile && m.v === undefined) m = {v:3, fields:m, profile:null};  // نسخة قديمة: كانت التعيينات لوحدها
    return {fields: (m.fields && typeof m.fields === 'object') ? m.fields : {}, profile: m.profile ? profMerge(m.profile) : null};
  } catch(e){ return null; }
}

/* ---------- نص (OCR أو PDF) → صفوف ----------
   بنقسّم السطر على مسافتين أو أكثر أو تاب. لو السطر طلع خلية واحدة، بنجرّب
   الشكل الشائع في الفواتير: وصف … رقم رقم (كمية وسعر/إجمالي). لو غير واضح
   بنسيبه صف واحد بعمود واحد، والسطر هذا بيتعلّم «راجع السطر هذا» بدل التخمين. */
const COL_WORDS = ['كود الصنف','كود البند','وصف الصنف','إجمالي السطر','اجمالي السطر','سعر الوحدة','الكمية','الكميه','الإجمالي','الاجمالي','الوصف','الصنف','الوحدة','السعر','الخصم','الضريبة','item code','description','quantity','unit price','line total','total','price','qty','unit','discount','vat','code'];
/* صفوف من نص صورة فاتورة: الكود والكمية والسعر والإجمالي، والأرقام الملزوقة بتتفصل.
   لا نخمّن صفًا غير مقروء — نأخذ فقط ما فيه كود وكمية وسعر وإجمالي. */
function parsePhotoRows(text){
  var out = [];
  var num = function(x){ var v = Number(String(x || '').replace(/[^\d.\-]/g, '')); return isFinite(v) ? v : null; };
  var splitGlued = function(tok){
    var m = String(tok).match(/^(-?)(\d{1,3}(?:,\d{3})*\.\d{2})(-?\d{1,3}(?:,\d{3})*\.\d{2})$/);
    return m ? [m[1] + m[2], m[3]] : null;
  };
  String(text || '').split(/\r?\n/).forEach(function(line){
    var codeM = String(line).match(/([A-Z]{1,2}-\d{2,4})\s+(\d{1,3})/);
    if (!codeM) return;
    var toks = String(line).match(/-?\d[\d.,]*/g) || [];
    if (toks.length < 3) return;
    var tail = toks[toks.length - 1], priceTok = null, priceIdx = toks.length - 2;
    var g = splitGlued(tail);
    if (g) { priceTok = g[0]; tail = g[1]; priceIdx = toks.length - 1; }
    else { priceTok = toks[toks.length - 2]; }
    var qtyTok = priceIdx > 0 ? toks[priceIdx - 1] : null;
    var qty = num(qtyTok);
    /* «.2» في القراءة معناها -2 (السالب بيتقري بنقطة) */
    if (/(?:^|\s)\.\d+\s/.test(String(line)) && qty != null) qty = -Math.abs(qty);
    var desc = String(line).replace(/([A-Z]{1,2}-\d{2,4})\s+\d{1,3}/, ' ').replace(/[\d.,\-\u200e\u200f]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 80);
    out.push({ code: codeM[1], no: Number(codeM[2]), desc: desc, qty: qty, price: num(priceTok), total: num(tail) });
  });
  return out.filter(function(r){ return r.qty != null && r.price != null && r.total != null; });
}
function photoRowsCsv(rows, hf){
  var q = function(v){ var t = String(v == null ? '' : v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  var head = ['Invoice No','Invoice Date','Customer','Item Code','Description','Quantity','Unit Price','Discount','Line Total'];
  var lines = [head.join(',')];
  rows.forEach(function(r){
    lines.push([q((hf && hf.invoiceNo) || ''), q((hf && hf.date) || ''), q((hf && hf.seller) || ''),
      q(r.code), q(r.desc), r.qty, r.price, 0, r.total].join(','));
  });
  return lines.join('\n');
}
function textToRows(text){
  const out = [];
  const lines = String(text || '').split(/\r?\n/);
  lines.forEach(function(line){
    const raw = String(line || '').replace(/\u00a0/g, ' ');
    if (!raw.trim()) { out.push([]); return; }
    let cells = raw.split(/\s{2,}|\t|\s*\|\s*/).map(c => c.trim()).filter(c => c !== '');
    if (cells.length < 2){
      /* سطر عناوين ملزوق («كود الصنف الوصف الكمية السعر الإجمالي»): بنقسّمه على أسماء الأعمدة نفسها */
      const low = raw.toLowerCase();
      const hits = [];
      COL_WORDS.forEach(function(w){
        let from = 0, idx;
        while ((idx = low.indexOf(w.toLowerCase(), from)) > -1){ hits.push({i: idx, w: w.length}); from = idx + w.length; }
      });
      const uniq = [];
      hits.sort((a, b) => a.i - b.i).forEach(function(h){
        if (!uniq.length || h.i >= uniq[uniq.length - 1].i + uniq[uniq.length - 1].w) uniq.push(h);
      });
      if (uniq.length >= 3){
        cells = uniq.map((h, k) => raw.slice(h.i, k + 1 < uniq.length ? uniq[k + 1].i : raw.length).trim()).filter(c => c !== '');
      } else {
        /* سطر بند: النص الأول، وبعده كل رقم خلية لوحده — الترتيب مثل ما هو، والسطر بيتعلّم للمراجعة */
        const parts = raw.trim().split(/\s+/);
        const nums = [];
        parts.forEach(function(p){ if (/^[-+]?\d[\d.,]*$/.test(p)) nums.push(p); });
        if (nums.length >= 2){
          const firstNum = raw.trim().indexOf(nums[0]);
          const head = raw.trim().slice(0, firstNum).trim();
          const tail = raw.trim().slice(firstNum).split(/\s+/).filter(Boolean);
          cells = (head ? [head] : []).concat(tail);
        } else cells = [raw.trim()];
      }
    }
    out.push(cells);
  });
  return out;
}
/* علامة «راجع السطر هذا»: خلية فيها عربي ولاتيني وأرقام مخلوطين أو ترتيب لا اين */
function shakyRow(cells){
  const joined = (cells || []).join(' ');
  const hasAr = /[\u0600-\u06FF]/.test(joined);
  const hasLat = /[A-Za-z]/.test(joined);
  const nums = (joined.match(/\d[\d.,]*/g) || []).length;
  return (hasAr && hasLat && nums >= 2);
}

/* ---------- reading files ---------- */
async function readWorkbook(file){
  const name = file.name || T('ملف', 'file');
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf'){
    if (!window.MADQ_PDF) return {name, error:T('قارئ الـPDF غير محمّل على الصفحة هذه.', 'The PDF reader is not loaded on this page.'), sheets:[]};
    try {
      const r = await window.MADQ_PDF.rows(file);
      if (!r.chars) return {name, error:T('هذا الـPDF لا يوجد فيه نص قابل للتحديد — يبدو مسحًا ضوئيًا (صورة). والمسح يحتاج قارئ صور، وهو غير متاح في هذه النسخة بعد.', 'This PDF has no selectable text — it looks like a scan. Scans need the image reader, which this version does not have yet.'), sheets:[]};
      return {name, sheets:[{name:'PDF', rows:r.rows, offset:0}]};
    } catch(e){
      return {name, error:T('غير قادر أقرا الـPDF هذا. جرّب تصدّره Excel، أو اتأكد إنه غير محمي بكلمة سر.', 'I cannot read this PDF. Try exporting it to Excel, or check that it is not password protected.'), sheets:[]};
    }
  }
  if (['xlsx','xls','csv','xml','json'].indexOf(ext) < 0) return {name, error:T('الملف لازم يكون xlsx أو xls أو csv أو pdf أو xml أو json', 'The file must be xlsx, xls, csv, pdf, xml or json'), sheets:[]};
  if ((ext === 'xml' || ext === 'json') && window.MDQ_XML){
    try {
      const sheets = window.MDQ_XML.toSheets(await file.text(), ext);
      if (!sheets.length) return {name, error:T('ملف ' + ext.toUpperCase() + ' هذا لا يوجد فيه سطور أصناف أقدر أقراها (كمية وسعر). جرّب تصدّره Excel.', 'No readable item lines (quantity and price) in this ' + ext.toUpperCase() + ' file. Try exporting it to Excel.'), sheets:[]};
      return {name, sheets};
    } catch (e){
      return {name, error:T('غير قادر أقرا ملف ' + ext.toUpperCase() + ' هذا — شكله غير سليم.', 'I cannot read this ' + ext.toUpperCase() + ' file — it looks malformed.'), sheets:[]};
    }
  }
  try {
    await loadXLSX();
    const buf = await file.arrayBuffer();
    let wb;
    if (ext === 'csv'){
      let txt = new TextDecoder('utf-8').decode(buf);
      if (txt.indexOf('\uFFFD') >= 0){ try { txt = new TextDecoder('windows-1256').decode(buf); } catch(e){} }
      wb = XLSX.read(txt.replace(/^\uFEFF/, ''), {type:'string', raw:false});
    } else {
      wb = XLSX.read(new Uint8Array(buf), {type:'array', cellDates:true});
    }
    const sheets = wb.SheetNames.map(n => {
      const ws = wb.Sheets[n];
      const rng = ws && ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : {s:{r:0}};
      const rows = XLSX.utils.sheet_to_json(ws, {header:1, raw:false, defval:'', blankrows:true});
      return {name:n, rows, offset: rng.s.r};
    }).filter(s => s.rows.some(r => (r || []).some(c => String(c == null ? '' : c).trim() !== '')));
    return {name, sheets};
  } catch (e){
    return {name, error:T('غير قادر أقرا الملف', 'I cannot read this file'), sheets:[]};
  }
}

/* ---------- تعبئة بيانات الفاتورة من أعمدة الجدول ---------- */
function hdrFromColumns(inv){
  if (!inv || !inv.headers || !inv.data) return inv;
  inv.hdrAuto = inv.hdrAuto || [];
  const heads = inv.headers.map(function(h){ return normHead(h); });
  const data = inv.data;
  const keys = ['invoiceNo','date','customer','taxNo','statedNet','statedVat','statedGross','currency'];
  keys.forEach(function(key){
    const cur = String(inv.hdr[key] == null ? '' : inv.hdr[key]).trim();
    if (cur) return;
    const row = (HKEYS.filter(function(h){ return h[0] === key; })[0] || [])[1] || [];
    if (!row.length) return;
    let best = -1, bestScore = 0;
    heads.forEach(function(h, i){
      if (!h) return;
      let score = 0;
      row.forEach(function(k){
        const kk = normTxt(k);
        if (!kk) return;
        if (h === kk) score = Math.max(score, 3);
        else if (h.indexOf(kk) >= 0) score = Math.max(score, 2);
      });
      if (score > bestScore){ bestScore = score; best = i; }
    });
    if (best < 0) return;
    const counts = {};
    let top = '', topN = 0;
    data.forEach(function(d){
      const v = String(((d.cells || [])[best]) == null ? '' : (d.cells || [])[best]).trim();
      if (!v) return;
      counts[v] = (counts[v] || 0) + 1;
      if (counts[v] > topN){ topN = counts[v]; top = v; }
    });
    if (!top) return;
    /* إجماليات الفاتورة: لا تُقرأ من عمود سطري. لو القيم تختلف بين السطور فهذا عمود
       إجمالي/ضريبة لكل سطر، وليس إجمالي الفاتورة — نتركه فارغًا بدل رقم مخترع. */
    if (key === 'statedNet' || key === 'statedVat' || key === 'statedGross' || key === 'statedDiscount' || key === 'statedSales'){
      const distinct = Object.keys(counts).length;
      if (distinct > 1) return;
    }
    inv.hdr[key] = top;
    inv.hdrSrc[key] = true;
    inv.hdrAuto.push({k: key, name: String(inv.headers[best] || '')});
  });
  return inv;
}

/* ---------- invoice objects ---------- */
function makeInvoice(fileName, sheetName, t){
  const sig = signature(t.headers);
  const saved = loadMapping(sig);
  const auto = {};
  t.headers.forEach((h, i) => { const f = guessField(h); if (f && auto[f] === undefined) auto[f] = i; });
  let mapping = {};
  if (saved){
    Object.keys(saved.fields || {}).forEach(k => {
      const v = (saved.fields || {})[k];
      if (v === '' || v == null) mapping[k] = '';
      else if (Number(v) >= 0 && Number(v) < t.headers.length) mapping[k] = Number(v);
    });
  } else {
    mapping = auto;
  }
  const hv = findHeaderValues(t.rowsAll, t.headerRow);
  const savedProf = (saved && saved.profile && saved.profileSource === 'user') ? saved.profile : null;
  const prof = savedProf ? profMerge(savedProf) : profClone(S.profile);
  const hdr = Object.assign({invoiceNo:'', date:'', customer:'', taxNo:'', vatRate:(Number(prof.vatRate) > 0 ? prof.vatRate : ''), statedNet:'', statedVat:'', statedGross:'', statedSales:'', statedDiscount:'', statedItemsDiscount:'', currency:''}, hv.out);
  const inv = {
    id: fileName + '::' + sheetName,
    fileName, sheetName,
    headers: t.headers, data: t.data, headerRow: t.headerRow, rowsAll: t.rowsAll || null, rowsOffset: t.rowsOffset || 0,
    mapping, hdr, hdrSrc: hv.src || {}, profile: prof,
    remembered: !!saved,
    needsMap: (mapping.code === '' || mapping.code == null),
    lines: [], findings: [], notes: [], sums: {},
    checked: false, checkedAt: ''
  };
  try { hdrFromColumns(inv); } catch(e){}
  if (!inv.needsMap) buildLines(inv);
  return inv;
}

async function loadFiles(fileList){
  $('loadErr').textContent = '';
  const files = Array.prototype.slice.call(fileList || []);
  if (!files.length) return;
  const zips = files.filter(f => /\.zip$/i.test(f.name));
  if (zips.length) return loadZipFile(zips[0]);
  /* صورة = قراءة بصرية، غير شيت. بنوديها لمسار القارئ بدل ما نرفضها. */
  const imgs = files.filter(f => /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif|bmp|tiff?|heic)$/i.test(f.name || ''));
  if (imgs.length && typeof window.MQ_readImage === 'function') return window.MQ_readImage(imgs[0]);
  if (S.mode === 'auto') return autoLoad(files);
  if (S.mode === 'file') return loadFileForReqs(files);
  if (S.mode === 'any') return loadAnyFile(files);
  if (S.mode === 'co' || S.mode === 'bud') return loadCoFile(files);
  if (S.mode === 'month') return (window.MDQ_MONTH ? window.MDQ_MONTH.load(files) : Promise.resolve());
  const invs = [], errors = [];
  let fileTexts = [];
  try { if (window.MADQ_DETECT && window.MADQ_DETECT.readTexts) fileTexts = await window.MADQ_DETECT.readTexts(files); } catch(e){ fileTexts = []; }
  for (let i = 0; i < files.length; i++){
    const wb = await readWorkbook(files[i]);
    if (!wb || wb.error){ errors.push((wb && wb.name || files[i].name) + ': ' + ((wb && wb.error) || T('غير قادر أقراه', 'cannot read it'))); continue; }
    let found = 0;
    const errBefore = errors.length;
    wb.sheets.forEach(sh => {
      const t = detectTable(sh.rows, sh.offset);
      if (!t || !t.data.length) return;
      t.rowsAll = sh.rows; t.rowsOffset = sh.offset || 0;
      const inv = makeInvoice(wb.name, sh.name, t);
      if (!inv.needsMap && inv.lines.length === 0){ errors.push(wb.name + ' / ' + sh.name + ': ' + T('الجدول فاضي — املا سطور الأصناف الأول', 'the table is empty — fill the item rows first')); return; }
      invs.push(inv);
      found++;
    });
    if (!found && errors.length === errBefore) errors.push(wb.name + ': ' + T('لا يوجد فيه شيت فيه جدول سطور', 'no sheet in it has a line table'));
  }
  if (!invs.length){
    $('loadErr').textContent = errors.length ? errors.join(' · ') : T('لا يوجد فواتير في الملفات هذه.', 'No invoices in these files.');
    return;
  }
  /* تكرار بين الرفعات في نفس الجلسة: نفس رقم الفاتورة ونفس العميل ونفس الإجمالي. */
  invs.forEach(function(iv){
    const k = dupKeyOf(iv);
    if (!k) return;
    if (S.sessionKeys[k]){ iv.sessionDup = S.sessionKeys[k]; }
    else S.sessionKeys[k] = (iv.hdr && iv.hdr.invoiceNo) ? String(iv.hdr.invoiceNo) : '—';
  });
  S.invoices = invs;
  S.cur = 0;
  try { detectApply(fileTexts, invs); } catch(e){}
  if (errors.length) $('loadErr').textContent = T('تُخطّي: ', 'Skipped: ') + errors.join(' · ');
  const firstNeeds = S.invoices.findIndex(i => i.needsMap);
  if (S.invoices.length === 1 && firstNeeds < 0){
    showRemembered(S.invoices[0]);
    go('sheet');
  } else if (firstNeeds >= 0){
    S.cur = firstNeeds;
    go('map');
  } else {
    go('batch');
  }
  /* لو الفاتورة اتقدمت قبل كذلك في نفس الجلسة، الشاشة لازم تقولها — غير سطر مخفي في الدفعة */
  const dupInv = S.invoices.filter(i => i.sessionDup)[0];
  if (dupInv){
    setTimeout(function(){
      const host = document.querySelector('.screen.on') || document.body;
      const old = document.getElementById('mqDupBanner');
      if (old) old.remove();
      const bn = document.createElement('div');
      bn.id = 'mqDupBanner';
      bn.style.cssText = 'margin:12px 0;padding:11px 13px;border-radius:12px;background:#fdecec;border:1px solid #f3c2c2;font-size:13.5px;color:#8c1c1c';
      bn.textContent = T('رُفعت هذه الفاتورة من قبل في الجلسة نفسها — رقم ', 'This invoice was already uploaded in this session: no. ') + (dupInv.sessionDup || '');
      host.insertBefore(bn, host.firstChild);
    }, 400);
  }
}

function buildLines(inv){
  const m = inv.mapping;
  const val = (row, k) => {
    const idx = m[k];
    if (idx === '' || idx == null) return '';
    const v = row[idx];
    return String(v == null ? '' : v).trim();
  };
  const lines = [];
  inv.data.forEach(d => {
    const code = val(d.cells, 'code');
    const desc = val(d.cells, 'desc');
    const unit = val(d.cells, 'unit');
    const qty = toNum(val(d.cells, 'qty'));
    const price = toNum(val(d.cells, 'price'));
    const disc = toNum(val(d.cells, 'discount'));
    const lt = toNum(val(d.cells, 'lineTotal'));
    const lvRaw = toNum(val(d.cells, 'lineVat'));
    /* سقف منطقي: ضريبة أكبر من وعاء السطر (أو رقم فلكي) مش ضريبة — دي غالبًا خانة رقم ضريبي.
       الرقم الغلط أسوأ من «ناقص»، فبنحوّلها لـ«ناقص» بدل ما تطلع للعميل. */
    const vatBase = lt != null ? lt : (qty != null && price != null ? round2(qty * price - (disc == null ? 0 : disc)) : null);
    const lv = saneVat(lvRaw, vatBase);
    if (lvRaw != null && lv == null) inv.vatSuspect = (inv.vatSuspect || 0) + 1;
    if (!code && !desc && qty == null && price == null && lt == null) return;
    lines.push({rowNo: d.rowNo, code, desc, unit, qty, price, disc: disc == null ? 0 : disc,
                lt, lv, qr: val(d.cells, 'qr'), taxNo: val(d.cells, 'taxNo')});
  });
  inv.lines = lines;
  if (!inv.hdr.taxNo){
    const fromLine = lines.map(l => l.taxNo).filter(Boolean)[0];
    if (fromLine){ inv.hdr.taxNo = fromLine; inv.hdrSrc.taxNo = true; }
  }
  return lines.length;
}

/* نسبة الضريبة: التي في الفاتورة الأول، وبعدها معايير الفحص. لو الاتنين فاضيين → null (الفحص يُتخطّى) */
function vatRateOf(inv){
  if (!inv) return null;
  const h = toNum(inv.hdr && inv.hdr.vatRate);
  if (h != null && h > 0) return h;
  const p = toNum(inv.profile && inv.profile.vatRate);
  return (p == null || p <= 0) ? null : p;
}
function vatRate(){ return vatRateOf(CUR()); }
function dpOf(inv){
  const d = inv && inv.profile ? Number(inv.profile.decimals) : 2;
  return (d >= 0 && d <= 4) ? d : 2;
}
/* عملة العرض: عملة الملف نفسه الأول (لو فيه عمود عملة)، وبعدها عملة معايير الفحص.
   لكي ما نعرضش مبالغ بعملة بروفايل محفوظ على ملف بعملة أخرى. */
function curOf(inv){
  /* العملة التي في الفاتورة فقط. لا يوجد عملة مكتوبة = لا يوجد رمز، ولا يوجد اختراع من البروفايل. */
  const own = (inv && inv.hdr && inv.hdr.currency) ? String(inv.hdr.currency).trim() : '';
  return own;
}
function moneyC(inv, n){ const c = curOf(inv); return money(n, dpOf(inv)) + (c ? ' ' + c : ''); }
function showRemembered(inv){
  const el = $('rememberNote');
  if (inv && inv.remembered && !inv.needsMap) el.classList.remove('hidden');
  else el.classList.add('hidden');
}

/* ---------- mapping screen ---------- */
function invLabel(inv, i){
  const no = inv.hdr.invoiceNo ? (' — ' + inv.hdr.invoiceNo) : '';
  return '#' + (i + 1) + ' ' + inv.fileName + (inv.sheetName ? ' / ' + inv.sheetName : '') + no;
}
function fillInvSelect(sel, current, onPick){
  if (!sel) return;
  const wrap = sel.closest('.mapf') || sel.parentNode;
  if (S.invoices.length > 1){
    wrap.classList.remove('hidden');
    sel.innerHTML = S.invoices.map((inv, i) => '<option value="' + i + '"' + (i === current ? ' selected' : '') + '>' + esc(invLabel(inv, i)) + '</option>').join('');
    sel.onchange = () => onPick(Number(sel.value));
  } else {
    wrap.classList.add('hidden');
  }
}

function renderMap(){
  const inv = CUR();
  if (!inv) return;
  $('mapFile').textContent = inv.fileName + ' — ' + inv.sheetName;
  $('mapMeta').textContent = T(inv.data.length + ' سطر بيانات', pl(inv.data.length, 'one data row', 'data rows')) + ' · ' + T(inv.headers.length + ' عمود', pl(inv.headers.length, 'one column', 'columns'))
    + (S.invoices.length > 1 ? ' · ' + T('فاتورة {a} من {b}', 'invoice {a} of {b}', {a: S.cur + 1, b: S.invoices.length}) : '');
  fillInvSelect($('mapInvSel'), S.cur, i => { S.cur = i; renderMap(); renderHdrForm(); });
  $('sheetWrap').classList.add('hidden');
  $('mapRemembered').textContent = inv.remembered ? T('استخدمت تعيين الأعمدة الذي حفظته سابقًا لنفس العناوين — عدّله إن احتجت.', 'I used the column mapping you saved before for the same headers — change it if you need.') : '';

  const grid = $('mapGrid');
  grid.innerHTML = FIELDS.map(f => {
    const cur = inv.mapping[f.k];
    const opts = ['<option value="">— ' + esc(T('غير موجود', 'not present')) + ' —</option>'].concat(inv.headers.map((h, i) => {
      const sel = (cur !== '' && cur != null && Number(cur) === i) ? ' selected' : '';
      return '<option value="' + i + '"' + sel + '>' + esc(h) + '</option>';
    })).join('');
    const hint = f.k === 'code' ? '<div class="hint">' + esc(T('لازم تحدده — من غيره لا يوجد فحص.', 'You must set it — without it there is no check.')) + '</div>'
               : (f.k === 'qty' || f.k === 'price') ? '<div class="hint">' + esc(T('من غيره لن قدر أفحص الحسابات.', 'Without it I cannot check the arithmetic.')) + '</div>' : '';
    return '<div class="mapf' + (f.req ? ' req' : '') + '"><label for="m_' + f.k + '">' + esc(fLabel(f)) + '</label>'
      + '<select id="m_' + f.k + '" data-f="' + f.k + '" class="' + ((cur !== '' && cur != null) ? 'ok' : '') + '">' + opts + '</select>' + hint + '</div>';
  }).join('');
  $('mapProfStrip').innerHTML = profStrip(inv);
  grid.querySelectorAll('select').forEach(s => {
    s.onchange = () => {
      const k = s.dataset.f;
      inv.mapping[k] = s.value === '' ? '' : Number(s.value);
      s.classList.toggle('ok', s.value !== '');
      if (k === 'code') inv.needsMap = (s.value === '');
      updateMapErr();
    };
  });
  updateMapErr();
}

function updateMapErr(){
  const inv = CUR();
  if (!inv) return;
  const has = k => inv.mapping[k] !== '' && inv.mapping[k] != null;
  let msg = '';
  if (!has('code')) msg = T('حدد عمود كود الصنف الأول.', 'Set the item code column first.');
  else if (!has('qty') || !has('price')) msg = T('لا يوجد عمود كمية أو سعر — الفحص هيشتغل على الأكواد والبيانات فقط.', 'No quantity or price column — the check will run on codes and data only.');
  $('mapErr').textContent = msg;
  $('mapErr').style.color = has('code') ? 'var(--amber)' : 'var(--red)';
  $('btnMapGo').disabled = !has('code');
  $('btnMapGo').style.opacity = has('code') ? 1 : .55;
}

function renderHdrForm(){
  const inv = CUR();
  if (!inv) return;
  const grid = $('hdrGrid');
  grid.innerHTML = HDR_FIELDS.map(f => {
    const badge = inv.hdrSrc[f.k] ? '<span class="badge-src">' + esc(T('من الملف', 'from file')) + '</span>' : '';
    const val = inv.hdr[f.k] == null ? '' : String(inv.hdr[f.k]);
    const type = f.k === 'vatRate' ? 'number' : 'text';
    const extra = f.k === 'vatRate' ? ' step="0.01" min="0" max="100"' : '';
    return '<div class="mapf"><label for="h_' + f.k + '">' + badge + esc(hLabel(f)) + '</label>'
      + '<input id="h_' + f.k + '" data-h="' + f.k + '" type="' + type + '"' + extra + ' value="' + esc(val) + '"></div>';
  }).join('');
  grid.querySelectorAll('input').forEach(inp => {
    inp.oninput = () => {
      const k = inp.dataset.h;
      inv.hdr[k] = inp.value;
      inv.hdrSrc[k] = false;
      const lab = inp.parentNode.querySelector('.badge-src');
      if (lab) lab.remove();
      if (inv.checked) runChecks(inv);
    };
  });
}

/* ---------- navigation ---------- */
function go(name){
  const map = {upload:'s-upload', map:'s-map', batch:'s-batch', sheet:'s-sheet', issues:'s-issues', review:'s-review', archive:'s-archive', file:'s-file', 'co-map':'s-co-map', more:'s-more', co:'s-co', bud:'s-bud', budrep:'s-budrep', any:'s-any', insights:'s-insights', invoices:'s-invoices', pay:'s-pay', sav:'s-sav', score:'s-score', freight:'s-freight', hs:'s-hs', ship:'s-ship', parties:'s-parties', expenses:'s-expenses', profit:'s-profit', purchases:'s-purchases', inventory:'s-inventory', debts:'s-debts', docs:'s-docs', prices:'s-prices', reorder:'s-reorder', cash:'s-cash', approvals:'s-approvals', landed:'s-landed', returns:'s-returns', cashier:'s-cashier', reports:'s-reports', projects:'s-projects', match:'s-match'};
  const id = map[name] || 's-upload';
  $$('.screen').forEach(s => s.classList.remove('on'));
  $(id).classList.add('on');
  $$('.step').forEach(st => st.classList.remove('active'));
  const st = document.querySelector('.step[data-go="' + name + '"]');
  if (st) st.classList.add('active');
  S.lastView = name;
  if (name === 'insights' && window.madqModules && window.madqModules.insights) window.madqModules.insights();
  if (name === 'invoices' && window.madqModules && window.madqModules.invoices) window.madqModules.invoices();
  if (name === 'pay' && window.MADQ_PAY) window.MADQ_PAY.render();
  setSteps();
  if (name === 'map'){ renderMap(); renderHdrForm(); }
  if (name === 'batch') renderBatch();
  if (name === 'sheet') renderSheet();
  if (name === 'issues') renderIssues();
  if (name === 'review') renderPaper();
  if (name === 'archive') renderArchive();
  if (name === 'file') renderFileScreen();
  if (name === 'co-map') renderCoMap();
  if (name === 'co') renderCo();
  if (name === 'bud') renderBudForm();
  if (name === 'budrep') renderBudRep();
  if (name === 'sav') renderSavings();
  if (name === 'score') renderScore();
  window.scrollTo(0, 0);
}
function setSteps(){
  const inv = CUR();
  const has = {
    upload: true,
    map: S.invoices.length > 0,
    batch: S.invoices.length > 1,
    sheet: !!(inv && inv.lines.length),
    issues: S.invoices.some(i => i.checked),
    invoices: S.invoices.some(i => i.checked),
    review: !!(inv && inv.checked),
    file: !!(S.file && S.file.sheets && S.file.sheets.length),
    'co-map': !!S.co,
    co: !!(S.co && S.co.res),
    bud: true,
    budrep: !!S.budRes,
    any: !!(S.any && S.any.sheets && S.any.sheets.length),
    sav: true,
    score: true,
  };
  $$('.step').forEach(st => {
    const m = st.dataset.mode || 'invoice';
    if (m !== S.mode){ st.classList.add('hidden'); return; }
    const k = st.dataset.go;
    st.classList.toggle('locked', !has[k]);
    st.classList.toggle('hidden', k === 'batch' && S.invoices.length < 2);
  });
}
function bindGo(){ $$('[data-go]').forEach(b => { b.onclick = () => go(b.dataset.go); }); }

/* ============================================================
   الفحص
   ============================================================ */
function nowStr(){
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/* عزل الأجزاء الحسابية لكي ترتيب الأرقام ما يتقلبش في النص العربي */
function L(s){ return '\u2066' + s + '\u2069'; }

/* ---------- تواريخ ---------- */
function mkDate(y, m, d){
  y = Number(y); m = Number(m); d = Number(d);
  if (!y || !m || !d) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}
function parseDateLoose(s){
  const raw = toLatinDigits(String(s == null ? '' : s)).trim();
  if (!raw) return null;
  if (/^\d{5}$/.test(raw)){
    const n = Number(raw);
    if (n > 20000 && n < 80000) return new Date(Date.UTC(1899, 11, 30) + n * 86400000);
  }
  let m;
  if ((m = raw.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/))) return mkDate(m[1], m[2], m[3]);
  if ((m = raw.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/))){
    let y = Number(m[3]); if (y < 100) y += 2000;
    return mkDate(y, m[2], m[1]) || mkDate(y, m[1], m[2]);
  }
  if ((m = raw.match(/^(\d{4})-(\d{1,2})$/))) return mkDate(m[1], m[2], 1);
  return null;
}
function dateFindings(raw, label){
  const out = [];
  const txt = String(raw == null ? '' : raw).trim();
  if (!txt) return out;
  const d = parseDateLoose(txt);
  if (!d){
    out.push({sev:'bad', type: T(label + ' غير مفهوم', label + ' not understood'),
      why: T('التاريخ المكتوب «{v}» لا صيغة أقدر أقراها (سنة-شهر-يوم مثلًا).', 'The date written as "{v}" is not a format I can read (year-month-day, for example).', {v: txt}),
      fix: T('اكتب التاريخ بصيغة 2026-12-02.', 'Write the date as 2026-12-02.')});
    return out;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((d - today) / 86400000);
  if (diffDays > 1){
    out.push({sev:'warn', type: T(label + ' في المستقبل', label + ' is in the future'),
      why: T('التاريخ بعد اليوم بـ {n} يومًا. تواريخ الفواتير عادةً اليوم أو قبله.', 'The date is {n} days after today. Invoice dates are usually today or earlier.', {n: diffDays}),
      fix: T('راجع التاريخ قبل الإرسال.', 'Check the date before sending.')});
  } else if (diffDays < -400){
    out.push({sev:'warn', type: T(label + ' قديم', label + ' is old'),
      why: T('التاريخ أقدم من سنة وشهر (من {n} يوم). الفواتير القديمة بتحتاج مراجعة قبل رفعها.', 'The date is more than a year and a month old ({n} days). Old invoices need a review before uploading.', {n: Math.abs(diffDays)}),
      fix: T('اتأكد إن هذا تاريخ الفاتورة الصح.', 'Make sure this is the right invoice date.')});
  }
  return out;
}

/* ---------- حروف ومسافات غير طبيعية ---------- */
const WEIRD = [
  {re:/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/, label: () => T('حروف تحكم مخفية', 'hidden control characters')},
  {re:/\uFFFD/, label: () => T('حرف تالف (؟) من ترميز غلط', 'a broken character from a wrong encoding')},
  {re:/[\u200B\u200C\u200D\uFEFF]/, label: () => T('حروف صفرية مخفية', 'hidden zero-width characters')},
  {re:/[\u200E\u200F\u202A-\u202E]/, label: () => T('علامات اتجاه مخفية', 'hidden direction marks')},
  {re:/\u00A0/, label: () => T('مسافة غير عادية', 'an unusual space')},
  {re:/\t/, label: () => T('تاب', 'a tab')}
];
function weirdIn(s){
  const t = String(s == null ? '' : s);
  if (!t) return [];
  const out = [];
  WEIRD.forEach(w => { if (w.re.test(t)) out.push(w.label()); });
  return out;
}
function cleanText(s){
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[\u200B\u200C\u200D\uFEFF\u200E\u200F\u202A-\u202E]/g, '')
    .replace(/\uFFFD/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/* ---------- كود الصنف ---------- */
function codeFinding(l, prof){
  const p = prof || {};
  const a = analyzeCode(l.code, p);
  const from = p.name || '';
  if (a.empty) return {sev:'bad', type: T('كود ناقص', 'Missing item code'),
    why: T('خانة كود الصنف فاضية. كل سطر لازم يكون عليه كود صنف قبل الإرسال.', 'The item code cell is empty. Every line needs an item code before the file is sent.'),
    fix: T('اكتب كود الصنف من دليل أصناف الشركة.', 'Write the item code from the company item list.')};

  if (p.codeNumeric && a.letters){
    return {sev:'bad', type: T('كود فيه حروف', 'Code contains letters'), from:from,
      why: T('الكود فيه حروف ({c}) — وملف «{p}» يقول إن أكواد الأصناف أرقام فقط.', 'The code contains letters ({c}) — and the "{p}" profile says item codes are digits only.', {c: a.letters, p: from}),
      fix: T('راجع الكود من دليل الأصناف واكتبه أرقام فقط.', 'Check the code in the item list and write digits only.')};
  }
  const need = Number(p.codeLen) || 0;
  if (need && a.clean.length !== need){
    return {sev:'bad', type: T('طول الكود غلط', 'Wrong code length'), from:from,
      why: T('الكود {n} خانة، وملف «{p}» يقول {m} خانة.', 'The code is {n} digits, and the "{p}" profile says {m} digits.', {n: a.clean.length, p: from, m: need}),
      fix: T('راجع الكود: لازم يكون {m} خانة بالضبط.', 'Check the code: it must be exactly {m} digits.', {m: need})};
  }
  /* حرف O أو I أو l بدل رقم: الصفحة كانت بتحوّلهم بصمت، وما كانتش تقول للعميل إن الكود مكتوب غلط. */
  if (a.hadO){
    return {sev:'warn', type: T('حرف O بدل صفر', 'Letter O instead of zero'), from:from,
      why: T('الكود مكتوب فيه حرف O («{c}») — غالبًا الصفر اتكتب O، والنظام قراه صفرًا.', 'The code contains the letter O ("{c}") — most likely a zero typed as O, and the system read it as zero.', {c: String(l.code)}),
      fix: T('اكتب الكود أرقامًا فقط: {v}', 'Write the code in digits only: {v}', {v: a.clean})};
  }
  const codeRules = !!(Number(p.codeLen) || p.codeNumeric || (p.checkScheme && p.checkScheme !== 'none'));
  const shapeFrom = codeRules ? from : '';
  /* كود مركّب بصيغة <حرفين>-<٩ أرقام>-<كود داخلي>: الشرطة جزء من الكود نفسه، فمنعلّمهاش غلط
     إلا لو ملف الفحص بيطلب أرقام فقط أو طول معيّن (وساعتها اتفحصت فوق). */
  if (/^[A-Z]{2}-\d{9}-[A-Za-z0-9._-]+$/i.test(String(l.code == null ? '' : l.code).trim())) return null;
  /* الشُرَط والمسافات في الكود مقبولة: ما في قاعدة عامة تمنعها، ولا نعلّم كودًا بالخطأ
     من غير ملف فحص يطلب شكلًا معيّنًا (والشكل بيتفحص فوق لو الملف حدده). */
  if (p.checkScheme && p.checkScheme !== 'none' && need && a.clean.length === need && !a.ok){
    return {sev:'bad', type: T('رقم التحقق غلط', 'Wrong check digit'), from:from,
      why: T('الكود {n} خانة، فقط آخر خانة (رقم التحقق) غير مطابقة لحساب {s}.', 'The code is {n} digits, but the last digit (the check digit) does not match the {s} calculation.', {n: need, s: (p.checkScheme === 'gs1' ? 'GS1' : 'Luhn')}),
      fix: T('الكود الصح: {c}', 'The right code: {c}', {c: a.correct})};
  }
  return null;
}

/* ضريبة معقولة؟ لازم تكون ≥ 0 وأقل من وعاء السطر. أي حاجة غير كده بتترجع null («ناقص»). */
function saneVat(v, base){
  if (v == null || !isFinite(v)) return null;
  if (v < 0) return null;
  if (v > 1e9) return null;
  if (base != null && base > 0 && v > base + 0.005) return null;
  return v;
}

function lineNet(l){ return l.lt != null ? l.lt : (l.qty != null && l.price != null ? round2(l.qty * l.price - l.disc) : 0); }

function runChecks(inv){
  const findings = [], notes = [], skipped = [];
  const prof = inv.profile || profClone(PROFILES[0]);
  const rateN = vatRateOf(inv);
  const hasRate = rateN != null && rateN > 0;
  const rate = hasRate ? rateN / 100 : 0;
  const dp = dpOf(inv);
  const tol = Math.max(0.02, 2 * Math.pow(10, -dp));

  /* ---------- ما يتخطى ---------- */
  if (inv.vatSuspect){
    notes.push(T('عمود الضريبة فيه ' + inv.vatSuspect + ' قيمة أكبر من قيمة السطر نفسه (تبدو أرقامًا ضريبية لا مبالغ)، فحُسبت «ناقصة» ولم تُستخدم في أي حساب.',
      'The VAT column holds ' + inv.vatSuspect + ' value(s) larger than the line amount itself (they look like tax numbers, not amounts), so they were treated as missing and left out of every calculation.'));
  }
  if (!hasRate) skipped.push(T('نسبة الضريبة غير متحددة في معايير الفحص، ففحوص الضريبة (على السطر وعلى إجمالي الفاتورة) اتخطت.', 'The VAT rate is not set in the country profile, so the VAT checks (on the line and on the invoice total) were skipped.'));
  if (!Number(prof.codeLen)) skipped.push(T('طول كود الصنف غير متحدد في معايير الفحص، ففحص طول الكود تُخطّي.', 'The item code length is not set in the country profile, so the code length check was skipped.'));
  if (!prof.checkScheme || prof.checkScheme === 'none') skipped.push(T('رقم التحقق (Check digit) غير متحدد في معايير الفحص، ففحص رقم التحقق تُخطّي.', 'The check digit scheme is not set in the country profile, so the check digit check was skipped.'));
  if (!Number(prof.taxNoLen)) skipped.push(T('طول الرقم الضريبي غير متحدد في معايير الفحص، ففحص طول الرقم الضريبي تُخطّي.', 'The tax number length is not set in the country profile, so the tax number length check was skipped.'));

  /* ---------- بيانات الفاتورة ---------- */
  if (!String(inv.hdr.invoiceNo || '').trim()){
    findings.push({scope:'header', sev:'bad', type: T('رقم الفاتورة ناقص', 'Invoice number missing'),
      why: T('الفاتورة من غير رقم. مرجعها بيضيع في المتابعة.', 'The invoice has no number. Its reference is lost in follow-up.'),
      fix: T('اكتب رقم الفاتورة في بيانات الفاتورة (خطوة الأعمدة).', 'Write the invoice number in the invoice details (the columns step).')});
  } else {
    const w = weirdIn(inv.hdr.invoiceNo);
    if (w.length) findings.push({scope:'header', sev:'warn', type: T('رقم الفاتورة فيه حروف مخفية', 'Invoice number has hidden characters'),
      why: T('رقم الفاتورة فيه {w}. الحروف هذه لا تظهر لكن تجعل البحث والترتيب غلط.', 'The invoice number contains {w}. These characters do not show, but they break searching and sorting.', {w: w.join(T('، ', ', '))}),
      fix: T('امسح الحروف هذه من الخانة: {v}', 'Remove these characters from the cell: {v}', {v: cleanText(inv.hdr.invoiceNo)})});
  }
  const dateRaw = String(inv.hdr.date || '').trim();
  if (!dateRaw){
    findings.push({scope:'header', sev:'bad', type: T('تاريخ الفاتورة ناقص', 'Invoice date missing'),
      why: T('تاريخ الفاتورة فاضي. البوابة محتاجاه في كل فاتورة.', 'The invoice date is empty. The portal needs it on every invoice.'),
      fix: T('اكتب تاريخ الفاتورة بصيغة سنة-شهر-يوم.', 'Write the invoice date as year-month-day.')});
  } else {
    dateFindings(dateRaw, T('تاريخ الفاتورة', 'Invoice date')).forEach(f => findings.push(Object.assign({scope:'header'}, f)));
  }
  if (!String(inv.hdr.customer || '').trim()){
    findings.push({scope:'header', sev:'bad', type: T('اسم العميل ناقص', 'Customer name missing'),
      why: T('اسم العميل فاضي. الفاتورة الإلكترونية لازم يكون فيها اسم المتلقي.', 'The customer name is empty. An e-invoice must carry the recipient name.'),
      fix: T('اكتب اسم العميل في بيانات الفاتورة.', 'Write the customer name in the invoice details.')});
  } else {
    const w = weirdIn(inv.hdr.customer);
    if (w.length) findings.push({scope:'header', sev:'warn', type: T('اسم العميل فيه حروف مخفية', 'Customer name has hidden characters'),
      why: T('الاسم فيه {w}.', 'The name contains {w}.', {w: w.join(T('، ', ', '))}),
      fix: T('امسح الحروف هذه من الاسم.', 'Remove these characters from the name.')});
  }

  /* ---------- الرقم الضريبي ---------- */
  const taxRaw = String(inv.hdr.taxNo == null ? '' : inv.hdr.taxNo).trim();
  const taxLatin = toLatinDigits(taxRaw);
  const taxDigits = taxLatin.replace(/[^0-9]/g, '');
  const hasTaxContext = (inv.mapping.lineVat !== '' && inv.mapping.lineVat != null)
    || toNum(inv.hdr.statedVat) != null
    || inv.lines.some(function(l){ return l.lv != null && Math.abs(Number(l.lv)) > 0; });
  if (!taxRaw && hasTaxContext){
    findings.push({scope:'header', sev:'bad', type: T('الرقم الضريبي ناقص', 'Tax number missing'),
      why: T('لا يوجد رقم تسجيل ضريبي للعميل. البوابة محتاجاه في كل فاتورة.', 'There is no customer tax registration number. The portal needs it on every invoice.'),
      fix: T('اكتب الرقم الضريبي للعميل في بيانات الفاتورة.', 'Write the customer tax number in the invoice details.')});
  } else {
    if (prof.taxNoShape === 'digits' && /[^\d\s\-\/]/.test(taxLatin)){
      findings.push({scope:'header', sev:'bad', type: T('الرقم الضريبي فيه حروف', 'Tax number contains letters'), from:prof.name,
        why: T('الرقم فيه حروف، وملف «{p}» يقول الرقم أرقام فقط.', 'The number contains letters, and the "{p}" profile says the number is digits only.', {p: prof.name}),
        fix: T('اكتب الرقم أرقام فقط: {v}', 'Write the number as digits only: {v}', {v: taxDigits})});
    }
    if (Number(prof.taxNoLen) && taxDigits.length !== Number(prof.taxNoLen)){
      findings.push({scope:'header', sev:'bad', type: T('الرقم الضريبي غلط', 'Wrong tax number'), from:prof.name,
        why: T('الرقم فيه {n} رقم، وملف «{p}» يقول {m} رقم.', 'The number has {n} digits, and the "{p}" profile says {m} digits.', {n: taxDigits.length, p: prof.name, m: prof.taxNoLen}),
        fix: T('اطلب الرقم الصح من العميل ({m} رقم) وحدّثه قبل الإرسال.', 'Get the right number from the customer ({m} digits) and update it before sending.', {m: prof.taxNoLen})});
    }
    if (prof.taxNoPrefix && taxDigits && !taxDigits.startsWith(String(prof.taxNoPrefix))){
      findings.push({scope:'header', sev:'warn', type: T('الرقم الضريبي غير مثل المتوقع', 'Tax number is not as expected'), from:prof.name,
        why: T('الرقم لا يبدأ بـ {v}، وهذا الشكل ما كتبته في معايير الفحص.', 'The number does not start with {v}, which is the shape you set in the country profile.', {v: prof.taxNoPrefix}),
        fix: T('راجع الرقم، أو عدّل الشكل في معايير الفحص لو غير صح.', 'Check the number, or change the shape in the country profile if it is wrong.')});
    }
    if (prof.taxNoSuffix && taxDigits && !taxDigits.endsWith(String(prof.taxNoSuffix))){
      findings.push({scope:'header', sev:'warn', type: T('الرقم الضريبي غير مثل المتوقع', 'Tax number is not as expected'), from:prof.name,
        why: T('الرقم لا ينتهي بـ {v}، وهذا الشكل ما كتبته في معايير الفحص.', 'The number does not end with {v}, which is the shape you set in the country profile.', {v: prof.taxNoSuffix}),
        fix: T('راجع الرقم، أو عدّل الشكل في معايير الفحص لو غير صح.', 'Check the number, or change the shape in the country profile if it is wrong.')});
    }
  }

  /* ---------- شكل الرقم الضريبي: بنية موثقة، من غير ادعاء أنه «صالح» ---------- */
  if (inv.hdr && String(inv.hdr.taxNo || '').trim() && window.MQ_VATID){
    try {
      const vr = window.MQ_VATID.check(inv.hdr.taxNo);
      if (vr.status === 'format-bad'){
        findings.push({scope:'header', sev:'warn', type: T('شكل الرقم الضريبي غير مطابق', 'Tax number format does not match'),
          why: T('الرقم يبدأ بـ {p}، وبنيته الموثقة: {n}. الرقم كما هو: {v}. هذا فحص شكل فقط — وليس تحققًا من تسجيل الرقم.',
                 'The number starts with {p}; its documented structure is {n}. The number as given: {v}. This is a format check only — not a check that the number is registered.',
                 {p: vr.prefix, n: vr.note, v: inv.hdr.taxNo}),
          fix: T('راجع الرقم مع الطرف الآخر. لو الرقم سليم فعلاً، الشكل هنا ناقص.', 'Check the number with the other party. If the number is genuinely right, this format entry is incomplete.'),
          ref: T('تركيب أرقام ضريبة القيمة المضافة', 'VAT number structure'), src: vr.source});
      }
    } catch (e) {}
  }

  /* ---------- تكرار الأكواد ---------- */
  const groups = {};
  inv.lines.forEach(l => {
    const a = analyzeCode(l.code, prof);
    if (a.clean && a.clean.length >= 4){ (groups[a.clean] = groups[a.clean] || []).push(l); }
  });

  const hasVatCol = inv.mapping.lineVat !== '' && inv.mapping.lineVat != null;
  const hasTotalCol = inv.mapping.lineTotal !== '' && inv.mapping.lineTotal != null;

  /* ---------- السطور ---------- */
  inv.lines.forEach(l => {
    const base = {scope:'line', row:l.rowNo, desc:cleanText(l.desc)};

    const cf = codeFinding(l, prof);
    if (cf) findings.push(Object.assign({}, base, cf));

    const g = groups[analyzeCode(l.code, prof).clean];
    /* نفس الكود في سطرين متطابقين = سطر مكرر (بيتكشف لوحده). التحذير هنا بس لما
       الكود يتكرر بوصف أو سعر مختلف — ساعتها في لبس حقيقي. */
    const conflict = g && g.length > 1 && g.some(function(o){
      if (o.rowNo === l.rowNo) return false;
      const d1 = String(l.desc || '').trim(), d2 = String(o.desc || '').trim();
      const p1 = Number(l.price), p2 = Number(o.price);
      return (d1 && d2 && d1 !== d2) || (isFinite(p1) && isFinite(p2) && p1 !== p2);
    });
    if (conflict){
      const others = g.filter(r => r.rowNo !== l.rowNo).map(function(r){ return r.rowNo; }).join(T('، ', ', '));
      findings.push(Object.assign({}, base, {sev:'warn', type: T('كود مكرر', 'Duplicate code'),
        why: T('نفس الكود متكرر في السطر {r} أيضًا.', 'The same code also appears on row {r}.', {r: others}),
        fix: T('إذا سُجّل الصنف مرتين فاحذف السطر الزائد أو اجمع الكميات في سطر واحد.', 'If the item was entered twice, remove the extra row or merge the quantities into one row.')}));
    }

    if (!String(l.desc || '').trim()){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('وصف الصنف ناقص', 'Item description missing'),
        why: T('خانة وصف الصنف فاضية. الفاتورة تحتاج وصفًا لكل سطر.', 'The item description cell is empty. The invoice needs a description on every line.'),
        fix: T('اكتب وصف الصنف.', 'Write the item description.')}));
    }
    if (!String(l.unit || '').trim() && inv.mapping.unit !== '' && inv.mapping.unit != null){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('الوحدة ناقصة', 'Unit missing'),
        why: T('خانة الوحدة فاضية (شيكارة، متر، قطعة...).', 'The unit cell is empty (bag, metre, piece...).'),
        fix: T('اكتب وحدة القياس.', 'Write the unit of measure.')}));
    }

    /* حروف ومسافات غريبة في السطر */
    const wl = [];
    const WLBL = {الوصف:'Description', الوحدة:'Unit', الكود:'Code'};
    [['الوصف', l.desc], ['الوحدة', l.unit], ['الكود', l.code]].forEach(pair => {
      const w = weirdIn(pair[1]);
      if (w.length) wl.push(T(pair[0], WLBL[pair[0]]) + ': ' + w.join(T('، ', ', ')));
    });
    if (wl.length){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('حروف أو مسافات غير طبيعية', 'Unusual characters or spaces'),
        why: T('السطر فيه حروف مخفية أو تالفة — {w}.', 'The row has hidden or broken characters — {w}.', {w: wl.join(' · ')}),
        fix: T('امسح السطر واكتبه تاني، أو نضّفه من الملف الأصلي.', 'Retype the row, or clean it in the original file.')}));
    }

    if (l.qty == null){
      /* في PDF: النص ممكن يكون ناقص، فلا نعلّم السطر خطأ — نعلّم الملف «اتقرا جزئيًا». */
      if (/\.pdf$/i.test(String(inv.fileName || ''))) inv.pdfPartial = true;
      else findings.push(Object.assign({}, base, {sev:'bad', type: T('الكمية ناقصة', 'Quantity missing'),
        why: T('الكمية غير رقم أو فاضية، فغير قادر أحسب إجمالي السطر.', 'The quantity is not a number or is empty, so I cannot compute the line total.'),
        fix: T('اكتب الكمية رقم.', 'Write the quantity as a number.')}));
    } else if (l.qty <= 0){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('الكمية صفر أو سالبة', 'Quantity is zero or negative'),
        why: T('الكمية {q}. الفواتير لا تقبل كميات صفر أو سالبة.', 'The quantity is {q}. Invoices do not accept zero or negative quantities.', {q: l.qty}),
        fix: T('اكتب الكمية الصح، ولو الصنف مرتجع اعمله إشعار دائن.', 'Write the right quantity; if the item was returned, issue a credit note.')}));
    }
    /* الفحص نفسه تُخطّي (لا يوجد عمود سعر وحدة واضح): ما نعلنش كل سطر خطأ. */
    if (l.price == null && !inv.priceUnmapped){
      findings.push(Object.assign({}, base, {sev:'bad', type: T('سعر الوحدة ناقص', 'Unit price missing'),
        why: T('سعر الوحدة غير رقم أو فاضي، فغير قادر أحسب إجمالي السطر.', 'The unit price is not a number or is empty, so I cannot compute the line total.'),
        fix: T('اكتب سعر الوحدة رقم.', 'Write the unit price as a number.')}));
    } else if (l.price < 0){
      findings.push(Object.assign({}, base, {sev:'bad', type: T('سعر سالب', 'Negative price'),
        why: T('سعر الوحدة {v} بالسالب.', 'The unit price is {v}, negative.', {v: money(l.price)}),
        fix: T('اكتب السعر الصح موجب.', 'Write the right price as a positive number.')}));
    } else if (l.price === 0){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('السعر صفر', 'Price is zero'),
        why: T('سعر الوحدة صفر. لو هذا هدية أو عينة، سيبها؛ لو غلط، صحّحها.', 'The unit price is zero. If this is a gift or a sample, leave it; if it is a mistake, fix it.'),
        fix: T('راجع السعر قبل الإرسال.', 'Check the price before sending.')}));
    }

    if (hasTotalCol && l.lt == null){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('إجمالي السطر فاضي', 'Line total is empty'),
        why: T('خانة إجمالي السطر فاضية. الأفضل تكون مكتوبة أو بمعادلة = الكمية × السعر − الخصم.', 'The line total cell is empty. It is better written or set as a formula = quantity × price − discount.'),
        fix: T('اجعل الخانة تحتوي معادلة = الكمية × السعر − الخصم.', 'Put a formula in the cell: = quantity × price − discount.')}));
    }
    if (hasVatCol && l.lv == null && hasRate){
      findings.push(Object.assign({}, base, {sev:'warn', type: T('ضريبة السطر فاضية', 'Line VAT is empty'),
        why: T('خانة الضريبة فاضية على السطر هذا.', 'The VAT cell is empty on this row.'),
        fix: T('اجعل الخانة تحتوي {p}% من إجمالي السطر.', 'Put {p}% of the line total in the cell.', {p: rateN})}));
    }

    if (l.qty != null && l.price != null && l.qty > 0){
      const net = roundN(l.qty * l.price - l.disc, dp);
      if (l.lt != null){
        const eqNet = Math.abs(l.lt - net) <= tol;
        const eqGross = l.lv != null && Math.abs(l.lt - (net + l.lv)) <= tol;
        if (!eqNet && !eqGross){
          /* إجمالي أقل من الكمية × السعر قد يكون خصم سطر. وليس خطأً مؤكدًا. */
          if (l.lt < net){
            findings.push(Object.assign({}, base, {sev:'warn', type: T('فرق بين الكمية × السعر والإجمالي', 'Gap between quantity × price and the total'),
              why: T('المسجل {a}، والكمية × السعر {b}. الفرق {d} — ممكن خصم على السطر، وليس مؤكدًا أنه خطأ.', 'Recorded {a}, quantity × price {b}. The gap is {d} — that may be a line discount, not a confirmed mistake.', {a: money(l.lt, dp), b: money(net, dp), d: money(roundN(net - l.lt, dp), dp)}),
              fix: T('راجعه: إذا كان على السطر خصم فاكتبه في عمود الخصم، وإلا فاجعل الإجمالي {v}.', 'Check it: if the line has a discount, put it in the discount column; if not, set the total to {v}.', {v: money(net, dp)})}));
            return;
          }
          findings.push(Object.assign({}, base, {sev:'bad', type: T('إجمالي السطر غلط', 'Wrong line total'),
            why: T('المسجل {a}، والصح {b}.', 'Recorded {a}, and the right figure is {b}.', {a: money(l.lt, dp), b: L(l.qty + ' × ' + money(l.price, dp) + (l.disc ? ' − ' + T('خصم', 'discount') + ' ' + money(l.disc, dp) : '') + ' = ' + money(net, dp))}),
            fix: T('اجعل الإجمالي {v}، أو راجع الكمية والسعر.', 'Set the total to {v}, or check the quantity and price.', {v: money(net, dp)})}));
        }
      }
      if (l.lv != null && hasRate){
        const baseAmt = (l.lt != null && Math.abs(l.lt - net) <= tol) ? l.lt : net;
        const exp = roundN(baseAmt * rate, dp);
        if (Math.abs(l.lv - exp) > tol){
          findings.push(Object.assign({}, base, {sev:'bad', type: T('الضريبة غير {p}%', 'VAT is not {p}%', {p: rateN}), from:prof.name,
            why: T('الضريبة المسجلة {a}، و{b} حسب نسبة ملف «{p}».', 'Recorded VAT {a}, and {b} at the rate in the "{p}" profile.', {a: money(l.lv, dp), b: L(rateN + '% ' + T('من', 'of') + ' ' + money(baseAmt, dp) + ' = ' + money(exp, dp)), p: prof.name}),
            fix: T('اجعل الضريبة {v}، أو عدّل النسبة في معايير الفحص لو غير صح.', 'Set VAT to {v}, or change the rate in the country profile if it is wrong.', {v: money(exp, dp)})}));
        }
      }
    }
  });

  /* ---------- سطر مكرر حرفيًا داخل نفس الفاتورة ---------- */
  (function(){
    const seen = {}, groups = [];
    inv.lines.forEach(function(l){
      const cells = [l.code, l.qty, l.price, l.disc, l.lt, l.lv].map(function(v){ return v == null ? '' : String(v); }).join('|');
      if (!cells.replace(/\|/g, '').trim()) return;
      if (seen[cells] == null) { seen[cells] = groups.length; groups.push({rows:[l.rowNo], line:l}); }
      else groups[seen[cells]].rows.push(l.rowNo);
    });
    groups.forEach(function(g){
      if (g.rows.length < 2) return;
      inv.hasDupRows = true;
      findings.push({scope:'header', sev:'bad', type: T('سطر مكرر', 'Duplicate row'),
        row: g.rows[1],
        why: T('السطر {r} مطابق حرفيًا للسطر {f}: نفس الكود والكمية والسعر والإجمالي. المجموع محسوب مرتين.', 'Row {r} is identical to row {f}: same code, quantity, price and total. The amount is counted twice.', {r: g.rows[1], f: g.rows[0]}),
        fix: T('احذف السطر المكرر {r} أو صحّح بياناته لو كان صنفًا مختلفًا.', 'Delete duplicate row {r}, or correct its data if it is a different item.', {r: g.rows[1]})});
    });
  })();

  /* PDF: النص المستخرج ليس دائمًا نقيًا — نقولها مرة واحدة بدل ما نعلّم كل سطر. */
  if (inv.pdfPartial){
    findings.push({scope:'header', sev:'warn', type: T('قُرئ الملف جزئيًا', 'The file was read only in part'),
      why: T('النص المستخرج من PDF غير نقي: بعض السطور وصلت دون كمية أو سعر. الأرقام الظاهرة حُسبت، والناقص لم يُحسب.',
              'The text taken from the PDF is not clean: some rows arrived without a quantity or a price. The visible figures were counted; the missing ones were not.'),
      fix: T('لو عندك نسخة Excel أو CSV من نفس الفاتورة، ارفعها لفحص كامل. أو راجع السطور الناقصة يدويًا.',
             'If you have an Excel or CSV copy of the same invoice, upload it for a full check. Or review the incomplete rows by hand.')});
  }

  /* عمود سعر الوحدة غير موجود: نقولها بصراحة بدل ما نخترع عمود. */
  if (inv.mapping.price === '' || inv.mapping.price == null){
    findings.push({scope:'header', sev:'warn', type: T('لا يوجد عمود سعر وحدة', 'No unit price column'),
      why: T('الملف ليس فيه عمود سعر وحدة واضح، فحساب إجمالي السطر من الكمية × السعر لم يُنفَّذ. ونُفِّذت بقية الفحوص.',
              'The file has no clear unit price column, so the quantity × price line-total check was skipped. The other checks ran.'),
      fix: T('أضف عمود سعر الوحدة إن كان موجودًا في ملفك الأصلي، ثم ارفع الملف مرة أخرى.',
             'Add a unit price column if your original file has one, then upload it again.')});
  }

  /* ---------- إجماليات الفاتورة ---------- */
  const sumNet = roundN(inv.lines.reduce((a, l) => a + lineNet(l), 0), dp);
  const withVat = inv.lines.filter(l => l.lv != null);
  const expVat = hasRate ? roundN(sumNet * rate, dp) : null;
  const sumVat = hasRate
    ? ((withVat.length === inv.lines.length && inv.lines.length) ? roundN(withVat.reduce((a, l) => a + l.lv, 0), dp) : expVat)
    : roundN(withVat.reduce((a, l) => a + l.lv, 0), dp);
  const statedNet = toNum(inv.hdr.statedNet), statedVat = toNum(inv.hdr.statedVat), statedGross = toNum(inv.hdr.statedGross);

  if (statedNet != null && Math.abs(statedNet - sumNet) > Math.max(tol, 0.05)){
    findings.push({scope:'header', sev:'bad', type: T('إجمالي الفاتورة غير مطابق', 'Invoice subtotal does not match'),
      why: T('المكتوب في الفاتورة {a}، ومجموع السطور {b} — الفرق {c}.', 'Written on the invoice {a}, and the sum of the lines {b} — a difference of {c}.', {a: money(statedNet, dp), b: money(sumNet, dp), c: money(roundN(statedNet - sumNet, dp), dp)}),
      fix: T('راجع الإجمالي في الفاتورة أو السطور التي فيه.', 'Check the invoice total or the lines inside it.')});
  }
  if (hasRate && statedVat != null && Math.abs(statedVat - sumVat) > Math.max(tol, 0.05)){
    const vatFromLines = withVat.length === inv.lines.length && inv.lines.length > 0;
    const whyVat = vatFromLines
      ? T('الضريبة المكتوبة {a}، ومجموع ضريبة السطور {b}.', 'Written VAT {a}, and the sum of the line VAT {b}.', {a: money(statedVat, dp), b: money(sumVat, dp)})
        + (Math.abs(sumVat - expVat) > Math.max(tol, 0.05) ? ' ' + T('و{p}% من إجمالي السطور ({n}) = {v}.', 'And {p}% of the subtotal ({n}) = {v}.', {p: rateN, n: money(sumNet, dp), v: money(expVat, dp)}) : '')
      : T('الضريبة المكتوبة {a}، والصح {b}، أي {p}% من {n}.', 'Written VAT {a}, and the right figure is {b}, meaning {p}% of {n}.', {a: money(statedVat, dp), b: money(sumVat, dp), p: rateN, n: money(sumNet, dp)});
    findings.push({scope:'header', sev:'bad', type: T('ضريبة الفاتورة غير مطابقة', 'Invoice VAT does not match'), from:prof.name,
      why:whyVat,
      fix: T('اجعل ضريبة الفاتورة {v}', 'Set the invoice VAT to {v}', {v: money(sumVat, dp)})
        + (vatFromLines && Math.abs(sumVat - expVat) > Math.max(tol, 0.05) ? T('، وراجع ضريبة السطور التي ليست {p}%', ', and check the lines whose VAT is not {p}%', {p: rateN}) : '') + '.'});
  }
  if (statedGross != null){
    const grossNet = (statedNet != null ? statedNet : sumNet);
    const grossVat = hasRate ? (statedVat != null ? statedVat : expVat) : (statedVat != null ? statedVat : sumVat);
    const expGross = roundN(grossNet + grossVat, dp);
    if (Math.abs(statedGross - expGross) > Math.max(tol, 0.05)){
      findings.push({scope:'header', sev:'bad', type: T('الإجمالي المستحق غير مطابق', 'Amount due does not match'),
        why: T('المكتوب {a}، والصح {b} (إجمالي قبل الضريبة + الضريبة).', 'Written {a}, and the right figure is {b} (subtotal + VAT).', {a: money(statedGross, dp), b: money(expGross, dp)}),
        fix: T('راجع الإجمالي المستحق في الفاتورة.', 'Check the amount due on the invoice.')});
    }
  }
  if (statedNet == null && statedVat == null && statedGross == null){
    notes.push(T('الملف غير فيه إجماليات فاتورة (قبل الضريبة / الضريبة / المستحق)، فمقارنة الإجماليات لم تُجرَ. الأداة حسبت الإجمالي من السطور.', 'The file has no invoice totals (subtotal / VAT / amount due), so the totals comparison did not run. The tool computed the total from the lines.'));
  }
  if (!hasVatCol && inv.lines.length && hasRate){
    notes.push(T('لا يوجد عمود ضريبة على السطر، فالضريبة اتفحصت على مستوى إجمالي الفاتورة فقط.', 'There is no per-line VAT column, so VAT was checked at the invoice total level only.'));
  }

  findings.sort((a, b) => {
    if (a.scope !== b.scope) return a.scope === 'header' ? -1 : 1;
    return (a.row || 0) - (b.row || 0);
  });

  inv.findings = findings;
  inv.notes = notes;
  inv.skipped = skipped;
  inv.sums = {net: sumNet, vat: sumVat, expVat, statedNet, statedVat, statedGross, rate: rateN, hasRate, dp};
  return findings;
}

function findingsForRow(inv, row){ return inv.findings.filter(f => f.scope === 'line' && f.row === row); }
function badRowsOf(inv){ return inv.lines.filter(l => findingsForRow(inv, l.rowNo).some(f => f.sev === 'bad')).length; }
function warnOnlyRowsOf(inv){ return inv.lines.filter(l => { const fs = findingsForRow(inv, l.rowNo); return fs.length && !fs.some(f => f.sev === 'bad'); }).length; }
function headerFindingsOf(inv){ return inv.findings.filter(f => f.scope === 'header'); }
function profFindingsOf(inv){ return inv.findings.filter(f => f.from); }

/* ============================================================
   الأرشيف (في المتصفح هذا فقط)
   ============================================================ */
function loadArchive(){
  try { const a = JSON.parse(localStorage.getItem(LS_ARCHIVE) || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; }
}
function saveArchive(a){
  try { localStorage.setItem(LS_ARCHIVE, JSON.stringify(a.slice(-800))); } catch(e){}
}
function addArchive(invs){
  const a = loadArchive();
  const ts = nowStr();
  invs.forEach(inv => {
    const rec = {
      ts, fileName: inv.fileName, sheetName: inv.sheetName,
      invoiceNo: String(inv.hdr.invoiceNo || '').trim(), customer: String(inv.hdr.customer || '').trim(),
      date: String(inv.hdr.date == null ? '' : inv.hdr.date).trim(), gross: (inv.sums && inv.sums.gross != null ? inv.sums.gross : null),
      profile: (inv.profile && inv.profile.name) || '',
      lines: inv.lines.length, findings: inv.findings.length,
      bad: inv.findings.filter(f => f.sev === 'bad').length,
      warn: inv.findings.filter(f => f.sev === 'warn').length
    };
    const last = a[a.length - 1];
    if (last && last.ts === rec.ts && last.fileName === rec.fileName && last.sheetName === rec.sheetName
        && last.invoiceNo === rec.invoiceNo && last.findings === rec.findings) return;
    a.push(rec);
  });
  saveArchive(a);
}

/* ============================================================
   الدفعة
   ============================================================ */
/* ============================================================
   تكرار الفاتورة في الدفعة — بصمة من رقم الفاتورة والعميل والإجمالي
   ============================================================ */
function dupKeyOf(inv){
  const h = inv.hdr || {};
  const no = String(h.invoiceNo == null ? "" : h.invoiceNo).trim().toLowerCase();
  const cu = String(h.customer == null ? "" : h.customer).trim().toLowerCase();
  const gr = String(h.statedGross == null ? "" : h.statedGross).trim();
  if (!no && !gr) return "";
  return no + "|" + cu + "|" + gr;
}
function dupPairs(){
  const seen = {}; const out = [];
  S.invoices.forEach(function(inv, i){
    const k = dupKeyOf(inv);
    if (!k) return;
    if (seen[k] === undefined) seen[k] = i;
    else out.push({ first: seen[k], dup: i });
  });
  return out;
}
function renderBatch(){
  const n = S.invoices.length;
  const checked = S.invoices.filter(i => i.checked).length;
  const withIssues = S.invoices.filter(i => i.checked && i.findings.length).length;
  const totalFindings = S.invoices.reduce((a, i) => a + (i.checked ? i.findings.length : 0), 0);
  $('batchStats').innerHTML =
      '<div class="stat"><div class="k">' + esc(T('الفواتير في الدفعة', 'Invoices in the batch')) + '</div><div class="v num">' + n + '</div></div>'
    + '<div class="stat"><div class="k">' + esc(T('اتفحصت', 'Checked')) + '</div><div class="v num">' + checked + '</div></div>'
    + '<div class="stat red"><div class="k">' + esc(T('فيها ملاحظات', 'With notes')) + '</div><div class="v num">' + withIssues + '</div></div>'
    + '<div class="stat amber"><div class="k">' + esc(T('إجمالي الملاحظات', 'Total notes')) + '</div><div class="v num">' + totalFindings + '</div></div>'
    + '<div class="stat green"><div class="k">' + esc(T('سليمة', 'Clean')) + '</div><div class="v num">' + (checked - withIssues) + '</div></div>';
  $('batchCount').textContent = invCount(n);
  renderAging();

  const dups = dupPairs();
  if (dups.length){
    const list = dups.map(function(d){ return "#" + (d.dup + 1) + " " + T("مكرر من", "duplicate of") + " #" + (d.first + 1); }).join(" · ");
    $('batchStats').innerHTML += '<div class="stat red" style="grid-column:1/-1"><div class="k">' + esc(T("تكرار محتمل في الدفعة", "Possible duplicate in the batch")) + '</div><div class="v num">' + dups.length + '</div><div class="muted" style="font-size:12px">' + esc(list) + '</div></div>';
  }

  $('batchRows').innerHTML = S.invoices.map((inv, i) => {
    let chip = '<span class="chip info">' + esc(T('ما زال ما اتفحصتش', 'Not checked yet')) + '</span>';
    if (inv.sessionDup) chip = '<span class="chip bad">' + esc(T('مرفوعة قبل كذلك في نفس الجلسة — رقم ', 'Already uploaded in this session: no. ') + esc(String(inv.sessionDup))) + '</span>';
    else if (inv.needsMap) chip = '<span class="chip warn">' + esc(T('تحتاج تعيين أعمدة', 'Needs column mapping')) + '</span>';
    else if (inv.checked) chip = inv.findings.length
      ? '<span class="chip ' + (badRowsOf(inv) || headerFindingsOf(inv).length ? 'bad' : 'warn') + '">' + noteCount(inv.findings.length) + '</span>'
      : '<span class="chip ok">' + esc(T('سليمة', 'Clean')) + '</span>';
    return '<tr>'
      + '<td class="c muted">' + (i + 1) + '</td>'
      + '<td>' + esc(inv.fileName) + '<div class="muted" style="font-size:11.5px">' + esc(inv.sheetName) + '</div></td>'
      + '<td class="num">' + esc(inv.hdr.invoiceNo || '—') + '</td>'
      + '<td>' + esc(inv.hdr.customer || '—') + '</td>'
      + '<td class="c num">' + inv.lines.length + '</td>'
      + '<td>' + chip + '</td>'
      + '<td>' + (inv.needsMap
          ? '<button class="btn sm" onclick="openInv(' + i + ', true)" type="button">' + esc(T('عيّن الأعمدة', 'Map columns')) + '</button>'
          : '<button class="btn sm" onclick="openInv(' + i + ')" type="button">' + esc(T('افتح', 'Open')) + '</button>') + '</td></tr>';
  }).join('');

  $('batchCards').innerHTML = S.invoices.map((inv, i) => {
    let chip = '<span class="chip info">' + esc(T('ما زال ما اتفحصتش', 'Not checked yet')) + '</span>';
    if (inv.needsMap) chip = '<span class="chip warn">' + esc(T('تحتاج أعمدة', 'Needs columns')) + '</span>';
    else if (inv.checked) chip = inv.findings.length
      ? '<span class="chip ' + (badRowsOf(inv) || headerFindingsOf(inv).length ? 'bad' : 'warn') + '">' + noteCount(inv.findings.length) + '</span>'
      : '<span class="chip ok">سليمة</span>';
    return '<div class="bcard">'
      + '<div class="top"><div class="nm">' + esc(inv.fileName) + '<div class="muted" style="font-size:12px;font-weight:400">' + esc(inv.sheetName) + '</div></div>' + chip + '</div>'
      + '<div class="meta"><span>' + esc(T('رقم الفاتورة', 'Invoice no.')) + ' <b>' + esc(inv.hdr.invoiceNo || '—') + '</b></span>'
      + '<span>' + esc(T('العميل', 'Customer')) + ' <b>' + esc(inv.hdr.customer || '—') + '</b></span>'
      + '<span><b>' + inv.lines.length + '</b> ' + esc(T('سطر', 'rows')) + '</span></div>'
      + '<div class="act"><button class="btn sm' + (inv.needsMap ? '' : ' primary') + '" onclick="openInv(' + i + (inv.needsMap ? ', true' : '') + ')" type="button">'
      + (inv.needsMap ? T('عيّن الأعمدة', 'Map columns') : T('افتح', 'Open')) + '</button></div></div>';
  }).join('');

  const sumLines = S.invoices.reduce((a, i) => a + i.lines.length, 0);
  const sumNet = round2(S.invoices.reduce((a, i) => a + (i.checked ? i.sums.net : 0), 0));
  const sumVat = round2(S.invoices.reduce((a, i) => a + (i.checked ? (i.sums.expVat != null ? i.sums.expVat : i.sums.vat) : 0), 0));
  $('batchTotals').innerHTML =
      '<div class="box"><div class="k">' + esc(T('إجمالي السطور', 'Total rows')) + '</div><div class="v num">' + sumLines + '</div></div>'
    + '<div class="box"><div class="k">' + esc(T('إجمالي قبل الضريبة (للفواتير المفحوصة)', 'Subtotal (for the checked invoices)')) + '</div><div class="v num">' + money(sumNet) + '</div></div>'
    + '<div class="box"><div class="k">' + esc(T('الضريبة', 'VAT')) + '</div><div class="v num">' + money(sumVat) + '</div></div>'
    + '<div class="box" style="border-left:0"><div class="k">' + esc(T('حالة الدفعة', 'Batch status')) + '</div><div class="v">'
    + (checked === 0 ? T('ما زال ما اتفحصتش', 'Not checked yet') : (withIssues ? '<span style="color:var(--red)">' + T('{n} فاتورة فيها ملاحظات', '{n} invoices with notes', {n: withIssues}, '{n} invoice with notes') + '</span>' : '<span style="color:var(--green)">' + T('كله سليم', 'All clean') + '</span>'))
    + '</div></div>';
  cmpFill();
  $('btnCheckAll').textContent = checked ? T('افحص الكل مرة أخرى', 'Check all again') : T('افحص الكل ({n})', 'Check all ({n})', {n: n});
}


/* ---------- مقارنة فاتورتين ---------- */

function dupSig(inv){
  const ls = inv.lines.map(l => cmpKey(l) + '|' + (Number(l.qty) || 0) + '|' + (Number(l.price) || 0)).sort().join(';');
  return ls ? String(inv.hdr.customer || '').trim().toLowerCase() + '#' + ls : '';
}
function renderDup(){
  const box = $('cmpDup'); if (!box) return;
  const groups = new Map();
  S.invoices.forEach((inv, i) => { if (inv.needsMap) return; const sg = dupSig(inv); if (!sg) return; if (!groups.has(sg)) groups.set(sg, []); groups.get(sg).push(i); });
  const dups = [...groups.values()].filter(g => g.length > 1);
  if (!dups.length){ box.innerHTML = ''; return; }
  box.innerHTML = dups.map(g => '<div class="issue warn"><div class="ico">!</div><div class="body"><div class="t">' + esc(T('نفس المحتوى في أكثر من ملف', 'Same content in more than one file')) + '<span class="chip warn">' + g.length + '</span></div>'
    + '<div class="why">' + esc(T('الفواتير هذه ليها نفس العميل ونفس السطور بالكود والكمية والسعر، حتى لو اسم الملف أو رقم الفاتورة مختلف: ', 'These invoices have the same customer and the same rows by code, quantity and price, even if the file name or invoice number differs: ')) + g.map(i => esc((S.invoices[i].hdr.invoiceNo || '—') + ' (' + S.invoices[i].fileName + ')')).join(' · ') + '</div>'
    + '<div class="fix"><b>' + esc(T('الإجراء:', 'Action:')) + '</b> ' + esc(T('اتأكد إنها غير نفس الفاتورة اتبعتت مرتين. هذا اشتباه غير خطأ مؤكد.', 'Make sure it is not the same invoice sent twice. This is a suspicion, not a confirmed error.')) + '</div></div></div>').join('');
}
function cmpFill(){
  const opts = S.invoices.map((inv, i) => '<option value="' + i + '">' + esc((inv.hdr.invoiceNo || T('من غير رقم', 'no number')) + ' · ' + inv.fileName) + '</option>').join('');
  const a = $('cmpA'), b = $('cmpB'); if (!a || !b) return;
  const ca = a.value, cb = b.value;
  a.innerHTML = opts; b.innerHTML = opts;
  a.value = ca !== '' && ca in S.invoices ? ca : '0';
  b.value = cb !== '' && cb in S.invoices ? cb : String(Math.min(1, S.invoices.length - 1));
  $('cmpTitle').textContent = T('قارن بين فاتورتين', 'Compare two invoices');
  $('cmpHint').textContent = T('اختر نسختين من نفس الفاتورة. المقارنة تُطابق السطور بالكود لا الترتيب، فلو الصفوف تبدّلت لا يوجد مشكلة.', 'Pick two versions of the same invoice. Rows are matched by item code, not by order, so reordered rows are fine.');
  $('cmpGo').textContent = T('قارن', 'Compare');
  renderDup();
  $('cmpCard').style.display = S.invoices.length > 1 ? '' : 'none';
}
function cmpKey(l){ return String(l.code == null || l.code === '' ? l.desc : l.code).trim().toLowerCase(); }
function cmpGroup(inv){
  const m = new Map();
  inv.lines.forEach(l => { const k = cmpKey(l); if (!m.has(k)) m.set(k, []); m.get(k).push(l); });
  return m;
}
function cmpSum(arr, f){ return round2(arr.reduce((a, l) => a + (Number(l[f]) || 0), 0)); }
function runCompare(){
  const a = S.invoices[+$('cmpA').value], b = S.invoices[+$('cmpB').value], out = $('cmpOut');
  if (!a || !b || a === b){ out.innerHTML = '<div class="note"><div>ℹ</div><div>' + esc(T('اختر فاتورتين مختلفتين.', 'Pick two different invoices.')) + '</div></div>'; return; }
  const ga = cmpGroup(a), gb = cmpGroup(b), rows = [];
  const num = v => money(v);
  ga.forEach((la, k) => {
    const lb = gb.get(k), d = la[0].desc || k;
    if (!lb){ rows.push({t:'rem', d, k, note: T('موجود في الأولى فقط', 'Only in the first')}); return; }
    const ch = [];
    [['qty', T('الكمية', 'Quantity')], ['price', T('السعر', 'Price')], ['lt', T('إجمالي السطر', 'Line total')], ['lv', T('ضريبة السطر', 'Line VAT')]].forEach(([f, lab]) => {
      const x = f === 'qty' || f === 'lt' || f === 'lv' ? cmpSum(la, f) : (Number(la[0][f]) || 0), y = f === 'qty' || f === 'lt' || f === 'lv' ? cmpSum(lb, f) : (Number(lb[0][f]) || 0);
      if (Math.abs(x - y) > 0.005) ch.push(lab + ': ' + num(x) + ' ← ' + num(y));
    });
    if (la.length !== lb.length) ch.push(T('عدد مرات ظهور الكود: ', 'Times the code appears: ') + la.length + ' ← ' + lb.length);
    if (ch.length) rows.push({t:'chg', d, k, note: ch.join(' | ')});
  });
  gb.forEach((lb, k) => { if (!ga.has(k)) rows.push({t:'add', d: lb[0].desc || k, k, note: T('موجود في الثانية فقط', 'Only in the second')}); });
  const hd = [];
  [['invoiceNo', T('رقم الفاتورة', 'Invoice no.')], ['date', T('التاريخ', 'Date')], ['customer', T('العميل', 'Customer')], ['taxNo', T('الرقم الضريبي', 'Tax no.')]].forEach(([f, lab]) => {
    const x = String(a.hdr[f] == null ? '' : a.hdr[f]).trim(), y = String(b.hdr[f] == null ? '' : b.hdr[f]).trim();
    if (x !== y) hd.push(lab + ': ' + (x || '—') + ' ← ' + (y || '—'));
  });
  const tag = {chg: T('اتغيّر', 'Changed'), add: T('اتضاف', 'Added'), rem: T('اتشال', 'Removed')};
  const cls = {chg: 'warn', add: 'info', rem: 'bad'};
  const head = '<div class="stats"><div class="stat amber"><div class="k">' + esc(T('سطور اتغيّرت', 'Changed rows')) + '</div><div class="v num">' + rows.filter(r => r.t === 'chg').length + '</div></div>'
    + '<div class="stat"><div class="k">' + esc(T('اتضافت', 'Added')) + '</div><div class="v num">' + rows.filter(r => r.t === 'add').length + '</div></div>'
    + '<div class="stat red"><div class="k">' + esc(T('اتشالت', 'Removed')) + '</div><div class="v num">' + rows.filter(r => r.t === 'rem').length + '</div></div>'
    + '<div class="stat"><div class="k">' + esc(T('فروق في بيانات الفاتورة', 'Invoice detail differences')) + '</div><div class="v num">' + hd.length + '</div></div></div>';
  if (!rows.length && !hd.length){ out.innerHTML = head + '<div class="note"><div>✓</div><div>' + esc(T('النسختين متطابقتين في السطور وبيانات الفاتورة.', 'The two versions match in rows and invoice details.')) + '</div></div>'; return; }
  out.innerHTML = head
    + (hd.length ? '<div class="issue warn"><div class="ico">!</div><div class="body"><div class="t">' + esc(T('بيانات الفاتورة', 'Invoice details')) + '</div><div class="why">' + hd.map(esc).join('<br>') + '</div></div></div>' : '')
    + '<div class="table-scroll"><table class="grid"><thead><tr><th>' + esc(T('الكود', 'Code')) + '</th><th>' + esc(T('الصنف', 'Item')) + '</th><th>' + esc(T('الحالة', 'Status')) + '</th><th>' + esc(T('التفاصيل (الأولى ← الثانية)', 'Details (first ← second)')) + '</th></tr></thead><tbody>'
    + rows.map(r => '<tr><td class="num">' + esc(r.k) + '</td><td>' + esc(r.d) + '</td><td><span class="chip ' + cls[r.t] + '">' + tag[r.t] + '</span></td><td class="num">' + esc(r.note) + '</td></tr>').join('')
    + '</tbody></table></div><div class="muted" style="margin-top:8px;font-size:12px">' + esc(T('الأرقام الظاهرة من ملفك كما هي. الفرق لا أي خطأ بالضرورة، راجعه مع صاحب الفاتورة.', 'Figures are shown as in your file. A difference is not necessarily an error; check it with the invoice owner.')) + '</div>';
}
document.addEventListener('click', e => { if (e.target && e.target.id === 'cmpGo') runCompare(); });

function openInv(i, mapping){
  S.cur = i;
  const inv = CUR();
  if (mapping || (inv && inv.needsMap)) go('map');
  else go('sheet');
}

/* ============================================================
   الشيت
   ============================================================ */
function renderSheet(){
  const inv = CUR();
  if (!inv) return;
  const hasVat = inv.mapping.lineVat !== '' && inv.mapping.lineVat != null;
  $('lineCount').textContent = rowCount(inv.lines.length);
  $('sheetSub').textContent = T('من ملف: {f} — شيت: {s}', 'From file: {f} — sheet: {s}', {f: inv.fileName, s: inv.sheetName});
  fillInvSelect($('sheetInvSel'), S.cur, i => { S.cur = i; showRemembered(CUR()); renderSheet(); });
  showRemembered(inv);

  const taxRaw = String(inv.hdr.taxNo || '');
  const taxDigits = toLatinDigits(taxRaw).replace(/[^0-9]/g, '');
  const taxLen = Number(inv.profile && inv.profile.taxNoLen) || 0;
  const taxShape = (inv.profile && inv.profile.taxNoShape) || 'any';
  const taxBad = !!taxRaw.trim() && ((taxLen && taxDigits.length !== taxLen) || (taxShape === 'digits' && /[^\d\s\-\/]/.test(toLatinDigits(taxRaw))));
  $('hdrFields').innerHTML = [
    [T('العميل', 'Customer'), inv.hdr.customer || '—', !String(inv.hdr.customer || '').trim()],
    [T('رقم التسجيل الضريبي', 'Tax registration number'), inv.hdr.taxNo || '—', taxBad],
    [T('رقم الفاتورة', 'Invoice number'), inv.hdr.invoiceNo || '—', !String(inv.hdr.invoiceNo || '').trim()],
    [T('تاريخ الفاتورة', 'Invoice date'), inv.hdr.date || '—', !String(inv.hdr.date || '').trim()]
  ].map(f => '<div class="f' + (f[2] ? ' bad' : '') + '"><div class="k">' + esc(f[0]) + '</div><div class="v num">' + esc(f[1]) + '</div></div>').join('');
  $('sheetProfStrip').innerHTML = profStrip(inv);

  $('gridHead').innerHTML = '<tr>'
    + '<th style="width:56px">' + esc(T('السطر', 'Row')) + '</th><th style="width:150px">' + esc(T('كود الصنف', 'Item code')) + (inv.profile && inv.profile.checkScheme === 'gs1' ? ' (GS1)' : '') + '</th><th>' + esc(T('وصف الصنف', 'Item description')) + '</th>'
    + '<th class="c-unit" style="width:92px">' + esc(T('الوحدة', 'Unit')) + '</th><th class="c" style="width:72px">' + esc(T('الكمية', 'Qty')) + '</th>'
    + '<th class="money" style="width:104px">' + esc(T('سعر الوحدة', 'Unit price')) + '</th><th class="c c-disc" style="width:80px">' + esc(T('الخصم', 'Discount')) + '</th>'
    + '<th class="money" style="width:110px">' + esc(T('إجمالي السطر', 'Line total')) + '</th>'
    + (hasVat ? '<th class="money" style="width:110px">' + esc(T('ضريبة السطر', 'Line VAT')) + '</th>' : '')
    + '<th class="c-status" style="width:160px">' + esc(T('الحالة', 'Status')) + '</th></tr>';

  const list = inv.lines.filter(l => {
    if (S.filter === 'all') return true;
    const fs = findingsForRow(inv, l.rowNo);
    if (S.filter === 'ok') return !fs.length;
    return fs.length > 0;
  });

  const narrow = window.matchMedia('(max-width:760px)').matches;
  $('rows').innerHTML = list.map(l => {
    const fs = findingsForRow(inv, l.rowNo);
    const worst = fs.some(f => f.sev === 'bad') ? 'bad' : (fs.length ? 'warn' : '');
    const cls = inv.checked && worst ? (worst === 'warn' ? 'flag b' : 'flag') : '';
    const codeCell = l.code ? '<span class="code">' + esc(l.code) + '</span>' : '<span class="code miss">— ' + esc(T('فاضي', 'empty')) + ' —</span>';
    let status = '<span class="muted" style="font-size:12px">—</span>';
    if (inv.checked){
      if (!fs.length) status = '<span class="chip ok">' + esc(T('سليم', 'Clean')) + '</span>';
      else {
        const label = narrow ? (worst === 'bad' ? T('خطأ', 'Error') : T('ملاحظة', 'Note')) : (fs[0].type + (fs.length > 1 ? ' +' + (fs.length - 1) : ''));
        status = '<span class="chip ' + (worst === 'bad' ? 'bad' : 'warn') + '">' + esc(label) + '</span>';
      }
    }
    return '<tr id="r' + l.rowNo + '" class="' + cls + '">'
      + '<td class="c muted">' + l.rowNo + '</td>'
      + '<td>' + codeCell + '</td>'
      + '<td class="desc">' + esc(l.desc || '—') + '</td>'
      + '<td class="muted c-unit">' + esc(l.unit || '—') + '</td>'
      + '<td class="c num">' + (l.qty == null ? '—' : l.qty) + '</td>'
      + '<td class="money">' + (l.price == null ? '—' : money(l.price)) + '</td>'
      + '<td class="c muted c-disc">' + (l.disc ? money(l.disc) : '—') + '</td>'
      + '<td class="money">' + (l.lt == null ? '—' : money(l.lt)) + '</td>'
      + (hasVat ? '<td class="money">' + (l.lv == null ? '—' : money(l.lv)) + '</td>' : '')
      + '<td class="c-status">' + status + '</td></tr>';
  }).join('');

  const dp = dpOf(inv), cur = curOf(inv), rateN = vatRateOf(inv), hasRate = rateN != null && rateN > 0;
  /* لوحة الأرقام تختفي إلى أن يكون فيه سطور مقروءة: صفر مش نتيجة، وصفر قبل الفحص يوهم. */
  const totalsBox = $('totals'); if (totalsBox) totalsBox.hidden = !inv.lines.length;
  const sumNet = inv.checked ? inv.sums.net : roundN(inv.lines.reduce((a, l) => a + lineNet(l), 0), dp);
  const sumVat = inv.checked ? (inv.sums.expVat != null ? inv.sums.expVat : inv.sums.vat) : (hasRate ? roundN(sumNet * rateN / 100, dp) : 0);
  /* الضريبة اللي في الملف رقم معروف حتى لو النسبة مش محددة: تتكتب، مش شرطة.
     الشرطة معناها «مافيش معلومة»، والصفر معناه «مفيش ضريبة». */
  const vatKnown = inv.checked ? (inv.sums && (inv.sums.expVat != null || inv.sums.vat != null)) : hasRate;
  const badRows = inv.checked ? inv.lines.filter(l => findingsForRow(inv, l.rowNo).length).length : 0;
  $('totals').innerHTML =
      '<div class="box"><div class="k">' + esc(T('الإجمالي قبل الضريبة', 'Subtotal')) + '</div><div class="v num">' + (inv.incompleteRows ? esc(inv.incompleteRows === 1 ? T('غير محسوب — فيه سطر واحد غير متقرّي', 'not computed: one row was not read') : T('غير محسوب — فيه {n} سطور غير متقرّية', 'not computed: {n} rows were not read', {n: inv.incompleteRows})) : money(sumNet, dp) + (cur ? ' ' + esc(cur) : '')) + '</div></div>'
    + '<div class="box"><div class="k">' + (hasRate ? T('ضريبة القيمة المضافة {p}%', 'VAT {p}%', {p: rateN}) : esc(T('الضريبة — النسبة غير محددة في معايير الفحص', 'VAT — the rate is not set in the country profile'))) + '</div><div class="v num">' + (vatKnown ? money(sumVat, dp) : '—') + '</div></div>'
    + '<div class="box"><div class="k">' + esc(T('الإجمالي المستحق', 'Amount due')) + '</div><div class="v num">' + (inv.incompleteRows ? esc(inv.incompleteRows === 1 ? T('غير محسوب — فيه سطر واحد غير متقرّي', 'not computed: one row was not read') : T('غير محسوب — فيه {n} سطور غير متقرّية', 'not computed: {n} rows were not read', {n: inv.incompleteRows})) : money(roundN(sumNet + sumVat, dp), dp) + (cur ? ' ' + esc(cur) : '')) + '</div></div>'
    + (!cur ? '<div class="box" style="border-left:0;grid-column:1/-1"><div class="k">' + esc(T('العملة غير مكتوبة في الفاتورة', 'The currency is not written on the invoice')) + '</div><div class="v" style="font-size:13px;opacity:.8">' + esc(T('الأرقام معروضة دون رمز عملة — نقرأ ما هو مكتوب، ولا نفترض.', 'The numbers are shown without a currency symbol — we read what is written, we do not assume.')) + '</div></div>' : '')
    + '<div class="box" style="border-left:0"><div class="k">' + esc(T('حالة الفاتورة', 'Invoice status')) + '</div><div class="v" id="fileState">'
    + (inv.checked ? (badRows ? '<span style="color:var(--red)">' + esc(T('فيها أخطاء', 'Has errors')) + '</span>' : '<span style="color:var(--green)">' + esc(T('سليمة', 'Clean')) + '</span>') : esc(T('ما زال ما اتفحصتش', 'Not checked yet')))
    + '</div></div>';
}

/* ============================================================
   النتائج
   ============================================================ */
function findingsHTML(findings, idx){
  const bad = findings.filter(f => f.sev === 'bad'), sus = findings.filter(f => f.sev !== 'bad');
  const sec = (cls, title, sub, arr) => arr.length
    ? '<div class="fsplit ' + cls + '"><div class="fsplit-h"><b>' + esc(title) + '</b> <span class="chip ' + (cls === 'conf' ? 'bad' : 'warn') + '">' + arr.length + '</span><div class="fsplit-s">' + esc(sub) + '</div></div>' + arr.map(f => issueCard(f, idx)).join('') + '</div>'
    : '';
  /* الحكم والأخطاء المؤكدة أولًا وظاهرين، والاشتباه مطويّ إلى أن العميل يطلبه. */
  const susHtml = sec('sus', T('اشتباه للمراجعة', 'Suspected, please review'), T('ممكن تكون سليمة. راجعها بنفسك قبل ما تقرر.', 'They may be fine. Review them yourself before deciding.'), sus);
  return sec('conf', T('أخطاء مؤكدة', 'Confirmed errors'), T('الفحص أثبتها من الأرقام أو القواعد في ملفك. لازم تتصلح قبل الإرسال.', 'The check proved these from the numbers or rules in your file. Fix them before sending.'), bad)
       + (susHtml ? '<details class="fold"><summary>' + esc(T('اشتباه للمراجعة', 'Suspected, please review')) + ' <span class="chip warn">' + sus.length + '</span></summary>' + susHtml + '</details>' : '');
}
function issueCard(f, invIndex){
  const isH = f.scope === 'header';
  const title = isH ? esc(T('بيانات الفاتورة', 'Invoice details')) : (esc(T('السطر ', 'Row ')) + f.row + (f.desc ? ' — ' + esc(f.desc) : ''));
  let colTxt = '';
  if (!isH){
    const inv0 = S.invoices[invIndex], ty = String(f.type || '');
    const fld = /الإجمالي المستحق|إجمالي الفاتورة|ضريبة الفاتورة|gross|invoice total|invoice VAT/i.test(ty) ? '' :
      /إجمالي السطر|line total/i.test(ty) ? 'lineTotal' :
      /ضريبة السطر|الضريبة غير|line VAT|VAT is not|VAT isn/i.test(ty) ? 'lineVat' :
      /كمية|quantity/i.test(ty) ? 'qty' :
      /سعر|price/i.test(ty) ? 'price' :
      /كود|code/i.test(ty) ? 'code' :
      /وصف|description/i.test(ty) ? 'desc' :
      /الوحدة|unit/i.test(ty) ? 'unit' : '';
    const ci = inv0 && fld ? inv0.mapping[fld] : null;
    if (ci !== null && ci !== '' && ci != null){
      let n = Number(ci) + 1, L = '';
      while (n > 0){ const r = (n - 1) % 26; L = String.fromCharCode(65 + r) + L; n = Math.floor((n - 1) / 26); }
      colTxt = ' · ' + T('عمود {c}', 'column {c}', {c: L}) + (inv0.headers[ci] ? ' (' + inv0.headers[ci] + ')' : '');
    }
  }
  const ln = isH ? esc(T('على مستوى الفاتورة', 'invoice level')) : esc(T('صف {r} في ملفك', 'row {r} in your file', {r: f.row}) + colTxt);
  return '<div class="issue ' + (f.sev === 'bad' ? 'bad' : 'warn') + '">'
    + '<div class="ico">' + (f.sev === 'bad' ? '×' : '!') + '</div>'
    + '<div class="body"><div class="t">' + title + ' <span class="ln">' + ln + '</span>'
    + '<span class="chip ' + (f.sev === 'bad' ? 'bad' : 'warn') + '">' + esc(f.type) + '</span>'
    + (f.from ? '<span class="chip pchip">' + esc(T('حسب ملف: ', 'per profile: ')) + esc(f.from) + '</span>' : '') + '</div>'
    + '<div class="why">' + esc(f.why) + '</div>'
    + '<div class="fix"><b>' + esc(T('الإجراء:', 'Action:')) + '</b> ' + esc(f.fix) + '</div></div>'
    + '<div class="act">' + (isH
        ? '<button class="btn sm" onclick="openInv(' + invIndex + ', true)" type="button">' + esc(T('انتقل إلى بيانات الفاتورة', 'Go to invoice details')) + '</button>'
        : '<button class="btn sm" onclick="showLine(' + invIndex + ',' + f.row + ')" type="button">' + esc(T('وريني السطر', 'Show me the row')) + '</button>')
    + '</div></div>';
}

/* بلوك «اتفحص بملف ماذا» + الفحوص التي اتخطت */
function profReportBlock(list){
  const groups = [], idx = {};
  list.forEach(inv => {
    const p = (inv && inv.profile) || PROFILES[0];
    const lab = profLabel(p);
    if (idx[lab] === undefined){ idx[lab] = groups.length; groups.push({p, lab, skipped: []}); }
    (inv.skipped || []).forEach(s => { if (groups[idx[lab]].skipped.indexOf(s) < 0) groups[idx[lab]].skipped.push(s); });
  });
  return groups.map(g =>
      '<div class="pbox"><div class="prow"><span class="chip info">' + esc(T('اتفحص بملف: ', 'Checked with profile: ')) + esc(g.lab) + '</span>'
    + '<span class="muted" style="font-size:12.5px">' + esc(profShort(g.p)) + '</span></div>'
    + (g.skipped.length
        ? '<div class="skipped"><b>' + esc(T('فحوص اتخطت لكي معايير الفحص:', 'Checks skipped because of the country profile:')) + '</b><ul>' + g.skipped.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></div>'
        : '<div class="muted" style="font-size:12px;margin-top:4px">' + esc(T('كل الفحوص اشتغلت — معايير الفحص فيه كل القيم التي تحتاجها.', 'All checks ran — the country profile has every value they need.')) + '</div>')
    + (profNote(g.p) ? '<div class="muted" style="font-size:12px;margin-top:6px">' + esc(profNote(g.p)) + '</div>' : '')
    + (profSources(g.p) ? '<div class="muted" style="font-size:11.5px;margin-top:3px">' + esc(profSources(g.p)) + '</div>' : '')
    + '</div>').join('');
}

function renderIssues(){
  const multi = S.invoices.length > 1;
  const list = multi ? S.invoices.filter(i => i.checked) : [CUR()].filter(Boolean);
  const totalFindings = list.reduce((a, i) => a + i.findings.length, 0);
  const withIssues = list.filter(i => i.findings.length).length;

  if (!multi){
    const inv = list[0];
    if (!inv) return;
    const lineBad = badRowsOf(inv), lineWarn = warnOnlyRowsOf(inv);
    $('stats').innerHTML =
        '<div class="stat"><div class="k">' + esc(T('إجمالي السطور', 'Total rows')) + '</div><div class="v num">' + inv.lines.length + '</div></div>'
      + '<div class="stat red"><div class="k">' + esc(T('سطور فيها أخطاء', 'Rows with errors')) + '</div><div class="v num">' + lineBad + '</div></div>'
      + '<div class="stat amber"><div class="k">' + esc(T('سطور فيها ملاحظات فقط', 'Rows with notes only')) + '</div><div class="v num">' + lineWarn + '</div></div>'
      + '<div class="stat green"><div class="k">' + esc(T('سطور سليمة', 'Clean rows')) + '</div><div class="v num">' + (inv.lines.length - lineBad - lineWarn) + '</div></div>'
      + '<div class="stat amber"><div class="k">' + esc(T('ملاحظات على بيانات الفاتورة', 'Notes on the invoice details')) + '</div><div class="v num">' + headerFindingsOf(inv).length + '</div></div>';
    $('issueCount').textContent = noteCount(inv.findings.length);
    $('checkedAt').textContent = T('اتفحصت في {t}', 'Checked at {t}', {t: inv.checkedAt});
    const items = inv.findings.length ? [findingsHTML(inv.findings, S.cur)] : [];
    if (!items.length){
      items.push('<div class="issue" style="border-color:#bfe0dc;background:#f7fcfb"><div class="ico" style="background:var(--green-bg);color:var(--green)">✓</div>'
        + '<div class="body"><div class="t">' + esc(T('لا توجد ملاحظات', 'No notes')) + '</div><div class="why">' + esc(T('كل السطور عدّت الفحص: الأكواد سليمة، الحسابات مطابقة، وبيانات الفاتورة مظبوطة.', 'Every row passed: codes are clean, the arithmetic matches, and the invoice details are in order.')) + '</div></div></div>');
    }
    (inv.notes || []).forEach(n => items.push('<div class="note" style="margin-top:10px"><div>ℹ</div><div>' + esc(n) + '</div></div>'));
    $('issues').innerHTML = items.join('');
    $('issuesProf').innerHTML = profReportBlock([inv]);
    bindGo();
    return;
  }

  /* دفعة: مجمّعة بالفاتورة */
  $('stats').innerHTML =
      '<div class="stat"><div class="k">' + esc(T('فواتير اتفحصت', 'Invoices checked')) + '</div><div class="v num">' + list.length + '</div></div>'
    + '<div class="stat red"><div class="k">' + esc(T('فواتير فيها ملاحظات', 'Invoices with notes')) + '</div><div class="v num">' + withIssues + '</div></div>'
    + '<div class="stat green"><div class="k">' + esc(T('فواتير سليمة', 'Clean invoices')) + '</div><div class="v num">' + (list.length - withIssues) + '</div></div>'
    + '<div class="stat amber"><div class="k">' + esc(T('إجمالي الملاحظات', 'Total notes')) + '</div><div class="v num">' + totalFindings + '</div></div>'
    + '<div class="stat"><div class="k">' + esc(T('إجمالي السطور', 'Total rows')) + '</div><div class="v num">' + list.reduce((a, i) => a + i.lines.length, 0) + '</div></div>';
  $('issueCount').textContent = T('{n} في {m}', '{n} across {m}', {n: noteCount(totalFindings), m: invCount(list.length)});
  $('checkedAt').textContent = T('اتفحصت في {t}', 'Checked at {t}', {t: S.checkedAt});

  const groups = list.map(inv => {
    const idx = S.invoices.indexOf(inv);
    const cards = inv.findings.length
      ? findingsHTML(inv.findings, idx)
      : '<div class="issue" style="border-color:#bfe0dc;background:#f7fcfb"><div class="ico" style="background:var(--green-bg);color:var(--green)">✓</div>'
        + '<div class="body"><div class="t">' + esc(T('لا توجد ملاحظات', 'No notes')) + '</div><div class="why">' + esc(T('كل السطور عدّت الفحص.', 'Every row passed.')) + '</div></div></div>';
    return '<div class="card" style="margin-bottom:14px">'
      + '<div class="toolbar" style="flex-wrap:wrap">'
      + '<h2 class="sec">' + esc(inv.hdr.invoiceNo || T('فاتورة من غير رقم', 'Invoice with no number')) + '</h2>'
      + '<span class="chip info">' + esc(inv.fileName) + ' · ' + esc(inv.sheetName) + '</span>'
      + '<span class="chip info">' + esc(rowCount(inv.lines.length)) + '</span>'
      + (inv.findings.length ? '<span class="chip ' + (badRowsOf(inv) || headerFindingsOf(inv).length ? 'bad' : 'warn') + '">' + noteCount(inv.findings.length) + '</span>' : '<span class="chip ok">' + esc(T('سليمة', 'Clean')) + '</span>')
      + '<div class="grow"></div>'
      + '<button class="btn sm" onclick="openInv(' + idx + ')" type="button">' + esc(T('افتح الفاتورة', 'Open the invoice')) + '</button>'
      + '<button class="btn sm" onclick="openReview(' + idx + ')" type="button">' + esc(T('ورقة المراجعة', 'Review sheet')) + '</button>'
      + '</div><div style="padding:12px 16px 2px">' + cards + '</div></div>';
  }).join('');
  $('issues').innerHTML = groups;
  $('issuesProf').innerHTML = profReportBlock(list);
  bindGo();
}

function showLine(invIndex, row){
  S.cur = invIndex;
  S.filter = 'all';
  $$('#filters button').forEach(b => b.classList.toggle('on', b.dataset.f === 'all'));
  go('sheet');
  const tr = $('r' + row);
  if (tr){
    tr.classList.add('hl', 'pulse');
    tr.scrollIntoView({block:'center'});
    setTimeout(() => tr.classList.remove('hl'), 2200);
  }
}
function openReview(i){
  S.cur = i;
  go('review');
}

/* ============================================================
   ورقة المراجعة
   ============================================================ */
function renderPaper(){
  const inv = CUR();
  if (!inv) return;
  fillInvSelect($('revInvSel'), S.cur, i => { S.cur = i; renderPaper(); });
  const stamp = inv.findings.length
    ? '<div class="stamp">' + esc(T('تحتاج تصحيحًا', 'Needs fixing')) + '<small>' + noteCount(inv.findings.length) + '</small></div>'
    : '<div class="stamp" style="border-color:var(--green);color:var(--green)">' + esc(T('جاهزة للمراجعة', 'Ready to review')) + '<small>' + esc(T('لا توجد ملاحظات', 'no notes')) + '</small></div>';
  $('revChip').textContent = inv.findings.length ? T('تحتاج تصحيحًا: {n}', 'Needs fixing: {n}', {n: noteCount(inv.findings.length)}) : T('لا توجد ملاحظات', 'No notes');
  $('revChip').className = 'chip ' + (inv.findings.length ? 'warn' : 'ok');

  const rows = inv.findings.map(f => {
    const isH = f.scope === 'header';
    return '<tr><td class="c">' + (isH ? '—' : f.row) + '</td>'
      + '<td>' + (isH ? esc(T('بيانات الفاتورة', 'Invoice details')) : esc(f.desc || '—')) + '</td>'
      + '<td class="c"><span class="chip ' + (f.sev === 'bad' ? 'bad' : 'warn') + '">' + esc(f.type) + '</span>'
      + (f.from ? '<div class="muted" style="font-size:10.5px">' + esc(T('حسب ملف: ', 'per profile: ')) + esc(f.from) + '</div>' : '') + '</td>'
      + '<td style="font-size:11.5px">' + esc(f.why) + '</td>'
      + '<td style="font-size:11.5px">' + esc(f.fix) + '</td></tr>';
  }).join('') || '<tr><td colspan="5" style="text-align:center;padding:14px">' + esc(T('لا توجد ملاحظات — كل السطور عدّت الفحص.', 'No notes. Every row passed the check.')) + '</td></tr>';

  const cleanRows = inv.lines.filter(l => !findingsForRow(inv, l.rowNo).length).map(l =>
      '<tr><td class="c">' + l.rowNo + '</td><td>' + esc(l.desc || '—') + '</td>'
    + '<td><span class="code">' + esc(l.code || '—') + '</span></td>'
    + '<td class="c num">' + (l.qty == null ? '—' : l.qty) + '</td>'
    + '<td class="money">' + (l.lt == null ? '—' : money(l.lt)) + '</td></tr>').join('')
    || '<tr><td colspan="5" style="text-align:center;padding:14px">' + esc(T('لا توجد سطور سليمة.', 'No clean rows.')) + '</td></tr>';

  const lineBad = badRowsOf(inv), lineWarn = warnOnlyRowsOf(inv);
  const ref = 'CHK-' + String(inv.checkedAt).replace(/[^0-9]/g, '').slice(0, 12);
  const cardFindings = inv.findings.map(f => {
    const isH = f.scope === 'header';
    return '<div class="fc"><div class="h">' + (isH ? esc(T('بيانات الفاتورة', 'Invoice details')) : esc(T('السطر ', 'Row ')) + f.row)
      + '<span class="chip ' + (f.sev === 'bad' ? 'bad' : 'warn') + '">' + esc(f.type) + '</span>'
      + (f.from ? '<span class="chip pchip">' + esc(T('حسب ملف: ', 'per profile: ')) + esc(f.from) + '</span>' : '') + '</div>'
      + '<div class="w">' + esc(f.why) + '</div>'
      + '<div class="f">' + esc(f.fix) + '</div></div>';
  }).join('') || '<div class="fc"><div class="h">' + esc(T('لا توجد ملاحظات', 'No notes')) + '</div><div class="w">' + esc(T('كل السطور عدّت الفحص.', 'Every row passed.')) + '</div></div>';
  const cardClean = inv.lines.filter(l => !findingsForRow(inv, l.rowNo).length).map(l =>
      '<div class="cl"><div>' + l.rowNo + ' — ' + esc(l.desc || '—') + '</div>'
    + '<div class="code">' + esc(l.code || '—') + '</div></div>').join('')
    || '<div class="cl">' + esc(T('لا توجد سطور سليمة.', 'No clean rows.')) + '</div>';

  const rateNow = vatRateOf(inv);
  $('paper').innerHTML = `
   <div class="ph">
     <div>
       <h1>${esc(T('ورقة مراجعة فاتورة قبل الإرسال', 'Invoice review sheet before sending'))}</h1>
       <div class="ref">${esc(T('مرجع الفحص', 'Check reference'))} <span class="num">${esc(ref)}</span> · ${esc(T('الملف: ', 'File: '))}${esc(inv.fileName)} / ${esc(inv.sheetName)} · ${esc(inv.checkedAt)}</div>
     </div>
     ${stamp}
   </div>
   <div class="pgrid">
     <div><div class="k">${esc(T('العميل', 'Customer'))}</div><div class="v">${esc(inv.hdr.customer || '—')}</div></div>
     <div><div class="k">${esc(T('رقم الفاتورة', 'Invoice number'))}</div><div class="v num">${esc(inv.hdr.invoiceNo || '—')}</div></div>
     <div><div class="k">${esc(T('تاريخ الفاتورة', 'Invoice date'))}</div><div class="v num">${esc(inv.hdr.date || '—')}</div></div>
     <div><div class="k">${esc(T('الرقم الضريبي للعميل', 'Customer tax number'))}</div><div class="v num">${esc(inv.hdr.taxNo || '—')}</div></div>
     <div><div class="k">${esc(T('نوع المستند', 'Document type'))}</div><div class="v">${esc(T('فاتورة إلكترونية — شركات', 'E-invoice (business)'))}</div></div>
     <div><div class="k">${esc(T('الإجمالي قبل الضريبة (من السطور)', 'Subtotal (from the lines)'))}</div><div class="v num">${money(inv.sums.net)}</div></div>
     <div><div class="k">${esc(T('معايير الفحص', 'Check settings'))}</div><div class="v">${esc(profLabel(inv.profile))}</div></div>
     <div><div class="k">${(rateNow != null && rateNow > 0) ? esc(T('ضريبة القيمة المضافة {p}%', 'VAT {p}%', {p: rateNow})) : esc(T('الضريبة — النسبة غير محددة', 'VAT: the rate is not set'))}</div><div class="v num">${money(inv.sums.expVat != null ? inv.sums.expVat : inv.sums.vat, dpOf(inv))}</div></div>
     <div><div class="k">${esc(T('الإجمالي المستحق', 'Amount due'))}</div><div class="v num">${money(roundN(inv.sums.net + (inv.sums.expVat != null ? inv.sums.expVat : inv.sums.vat), dpOf(inv)), dpOf(inv))}${curOf(inv) ? ' ' + esc(curOf(inv)) : ''}</div></div>
   </div>
   <h3 class="pt">${esc(T('ملخص الفحص', 'Check summary'))}</h3>
   <div class="sumrow">
     <div class="s"><div class="k">${esc(T('سطور الفاتورة', 'Invoice rows'))}</div><div class="v num">${inv.lines.length}</div></div>
     <div class="s"><div class="k">${esc(T('سطور فيها أخطاء', 'Rows with errors'))}</div><div class="v num" style="color:var(--red)">${lineBad}</div></div>
     <div class="s"><div class="k">${esc(T('سطور فيها ملاحظات فقط', 'Rows with notes only'))}</div><div class="v num" style="color:var(--amber)">${lineWarn}</div></div>
     <div class="s"><div class="k">${esc(T('سطور سليمة', 'Clean rows'))}</div><div class="v num" style="color:var(--green)">${inv.lines.length - lineBad - lineWarn}</div></div>
     <div class="s"><div class="k">${esc(T('ملاحظات على بيانات الفاتورة', 'Notes on the invoice details'))}</div><div class="v num" style="color:var(--amber)">${headerFindingsOf(inv).length}</div></div>
   </div>
   <div class="table-wrap">
   <h3 class="pt">${esc(T('الملاحظات والإجراء المطلوب', 'Notes and the action needed'))} (${inv.findings.length})</h3>
   <table class="mini issues">
     <thead><tr><th style="width:8%">${esc(T('السطر', 'Row'))}</th><th style="width:16%">${esc(T('الصنف', 'Item'))}</th><th style="width:16%">${esc(T('الملاحظة', 'Note'))}</th><th style="width:37%">${esc(T('السبب', 'Reason'))}</th><th style="width:23%">${esc(T('الإجراء', 'Action'))}</th></tr></thead>
     <tbody>${rows}</tbody>
   </table>
   </div>
   <div class="table-wrap">
   <h3 class="pt">${esc(T('السطور السليمة — جاهزة للإرسال', 'Clean rows, ready to send'))}</h3>
   <table class="mini">
     <thead><tr><th style="width:50px">${esc(T('السطر', 'Row'))}</th><th>${esc(T('الصنف', 'Item'))}</th><th style="width:150px">${esc(T('كود الصنف', 'Item code'))}</th><th style="width:70px">${esc(T('الكمية', 'Qty'))}</th><th style="width:110px">${esc(T('إجمالي السطر', 'Line total'))}</th></tr></thead>
     <tbody>${cleanRows}</tbody>
   </table>
   </div>
   <div class="cards">
     <h3 class="pt">${esc(T('الملاحظات والإجراء المطلوب', 'Notes and the action needed'))} (${inv.findings.length})</h3>
     ${cardFindings}
     <h3 class="pt">${esc(T('السطور السليمة — جاهزة للإرسال', 'Clean rows, ready to send'))}</h3>
     ${cardClean}
   </div>
   <div class="profbox">
     <b>${esc(T('معايير الفحص:', 'Check settings:'))}</b> ${esc(profLabel(inv.profile))} — ${esc(profShort(inv.profile))}
     ${(inv.skipped && inv.skipped.length) ? '<div style="margin-top:4px"><b>' + esc(T('فحوص اتخطت:', 'Checks skipped:')) + '</b> ' + inv.skipped.map(s => esc(s)).join(' ') + '</div>' : ''}
     ${profSources(inv.profile) ? '<div style="margin-top:4px;font-size:10.5px">' + esc(profSources(inv.profile)) + '</div>' : ''}
   </div>
   <div class="sign">
     <div class="s"><div class="line"></div><div class="k">${esc(T('اسم المراجع', 'Reviewer name'))}</div></div>
     <div class="s"><div class="line"></div><div class="k">${esc(T('التوقيع', 'Signature'))}</div></div>
     <div class="s"><div class="line"></div><div class="k">${esc(T('تاريخ المراجعة', 'Review date'))}</div></div>
   </div>
   <div class="pfoot">
     <div>${esc(T('الفحص بيغطي شكل البيانات والحسابات: كود ناقص، كود مكرر، طول الكود ورقم التحقق (حسب معايير الفحص)، حروف أو رموز غريبة، بيانات السطر، الرقم الضريبي، إجمالي السطر، ضريبة السطر، وإجماليات الفاتورة.', 'The check covers the shape of the data and the arithmetic: missing code, duplicate code, code length and check digit (per the country profile), unusual characters or symbols, line data, the tax number, the line total, the line VAT, and the invoice totals.'))}</div>
     <div>${esc(T('الأداة لا تتأكد أن كود الصنف هو الصحيح — وهذا يحتاج دليل الأصناف الرسمي للجهة التي تتعامل معها. ورفع الفاتورة على البوابة مسؤولية المحاسب.', 'The tool does not verify that a code belongs to the right item. That needs the official item list of the entity you deal with. Uploading the invoice to the portal is the accountant responsibility.'))}</div>
   </div>`;
}

/* ============================================================
   الأرشيف
   ============================================================ */
function renderArchive(){
  const a = loadArchive();
  const total = a.length;
  const withIssues = a.filter(r => r.findings > 0).length;
  const totalFindings = a.reduce((x, r) => x + r.findings, 0);
  const last = total ? a[a.length - 1].ts : '—';
  const months = {};
  a.forEach(r => {
    const m = r.ts.slice(0, 7);
    if (!months[m]) months[m] = {n:0, bad:0, f:0};
    months[m].n++; if (r.findings > 0) months[m].bad++; months[m].f += r.findings;
  });
  const mkeys = Object.keys(months).sort().reverse();
  const monthRows = mkeys.map(m => '<tr><td class="c num">' + esc(m) + '</td><td class="c num">' + months[m].n + '</td>'
    + '<td class="c num">' + months[m].bad + '</td><td class="c num">' + months[m].f + '</td></tr>').join('')
    || '<tr><td colspan="4" style="text-align:center;padding:12px">' + esc(T('لا يوجد فحوصات ما زال.', 'No checks yet.')) + '</td></tr>';

  const recs = a.slice().reverse().slice(0, 100);
  const recRows = recs.map(r => '<tr>'
    + '<td class="c num" style="white-space:nowrap">' + esc(r.ts) + '</td>'
    + '<td>' + esc(r.fileName) + (r.sheetName ? ' <span class="muted">/ ' + esc(r.sheetName) + '</span>' : '')
    + (r.profile ? '<div class="muted" style="font-size:11px">' + esc(T('ملف ', 'profile ')) + esc(r.profile) + '</div>' : '') + '</td>'
    + '<td class="num">' + esc(r.invoiceNo || '—') + '</td>'
    + '<td class="c num">' + r.lines + '</td>'
    + '<td class="c num">' + r.findings + '</td>'
    + '<td class="c"><span class="chip ' + (r.findings ? (r.bad ? 'bad' : 'warn') : 'ok') + '">' + (r.findings ? noteCount(r.findings) : esc(T('سليمة', 'Clean'))) + '</span></td></tr>').join('')
    || '<tr><td colspan="6" style="text-align:center;padding:12px">' + esc(T('لا يوجد فحوصات في الأرشيف ما زال. افحص فاتورة وستجدها هنا.', 'Nothing in the archive yet. Check an invoice and it will appear here.')) + '</td></tr>';

  $('archivePaper').innerHTML = `
   <div class="ph">
     <div>
       <h1>${esc(T('أرشيف فحص الفواتير', 'Invoice check archive'))}</h1>
       <div class="ref">${esc(T('ملخص الفحص المحفوظ على الجهاز هذا', 'Check summary saved on this device'))} · ${esc(T('اتطبع في ', 'printed at '))}${esc(nowStr())}</div>
     </div>
     <div class="stamp" style="border-color:var(--brand);color:var(--brand)">${esc(T('أرشيف محلي', 'Local archive'))}<small>${esc(T('في المتصفح فقط', 'browser only'))}</small></div>
   </div>
   <h3 class="pt">${esc(T('الإجمالي', 'Totals'))}</h3>
   <div class="sumrow">
     <div class="s"><div class="k">${esc(T('فحوصات مسجّلة', 'Checks recorded'))}</div><div class="v num">${total}</div></div>
     <div class="s"><div class="k">${esc(T('فواتير فيها ملاحظات', 'Invoices with notes'))}</div><div class="v num" style="color:var(--red)">${withIssues}</div></div>
     <div class="s"><div class="k">${esc(T('إجمالي الملاحظات', 'Total notes'))}</div><div class="v num" style="color:var(--amber)">${totalFindings}</div></div>
     <div class="s"><div class="k">${esc(T('آخر فحص', 'Last check'))}</div><div class="v num" style="font-size:12.5px">${esc(last)}</div></div>
   </div>
   <h3 class="pt">${esc(T('الملخص الشهري', 'Monthly summary'))}</h3>
   <div class="table-scroll">
   <table class="mini">
     <thead><tr><th style="width:120px">${esc(T('الشهر', 'Month'))}</th><th style="width:110px">${esc(T('فواتير', 'Invoices'))}</th><th style="width:140px">${esc(T('فيها ملاحظات', 'With notes'))}</th><th>${esc(T('إجمالي الملاحظات', 'Total notes'))}</th></tr></thead>
     <tbody>${monthRows}</tbody>
   </table>
   </div>
   <h3 class="pt">${esc(T('آخر 100 فحص', 'Last 100 checks'))}</h3>
   <div class="table-scroll">
   <table class="mini recs">
     <thead><tr><th style="width:130px">${esc(T('التاريخ', 'Date'))}</th><th>${esc(T('الملف / الشيت', 'File / sheet'))}</th><th style="width:120px">${esc(T('رقم الفاتورة', 'Invoice number'))}</th><th style="width:60px">${esc(T('السطور', 'Rows'))}</th><th style="width:70px">${esc(T('ملاحظات', 'Notes'))}</th><th style="width:110px">${esc(T('الحالة', 'Status'))}</th></tr></thead>
     <tbody>${recRows}</tbody>
   </table>
   </div>
   <div class="pfoot">
     <div>${esc(T('الأرشيف محفوظ في هذا المتصفح فقط، على هذا الجهاز. ومسح بيانات المتصفح أو فتح الأداة من جهاز آخر لن يُظهر لك هذه الفحوصات.', 'The archive is saved in this browser only, on this device. Clearing browser data or opening the tool on another device will not show these checks.'))}</div>
     <div>${esc(T('الأرقام هذه سجل فحص، غير إقرار ضريبي.', 'These figures are a check log, not a tax filing.'))}</div>
   </div>`;
}

/* ============================================================
   القالب والنماذج
   ============================================================ */
function buildTemplate(){
  const head = [
    ['قالب فاتورة إلكترونية — اكتب بياناتك في الخانات التي تحت، وامسح أي صف غير محتاجه','','','','','','','',''],
    ['رقم الفاتورة',''],
    ['تاريخ الفاتورة',''],
    ['اسم العميل',''],
    ['الرقم الضريبي للعميل',''],
    ['الإجمالي قبل الضريبة',''],
    ['ضريبة القيمة المضافة',''],
    ['الإجمالي المستحق',''],
    [],
    ['#','كود الصنف','وصف الصنف','الوحدة','الكمية','سعر الوحدة','الخصم','إجمالي السطر','ضريبة السطر']
  ];
  const rows = [];
  for (let i = 1; i <= 15; i++) rows.push([i, '', '', '', '', '', '', '', '']);
  return head.concat(rows);
}
function demoRate(){
  /* نسبة المثال: بتتبع معايير الفحص المختارة. لو لا يوجد نسبة محددة بنستخدم 10% كمثال واضح إنه مثال. */
  const r = toNum(S.profile && S.profile.vatRate);
  return (r != null && r > 0) ? r : 10;
}
function mkCode(seq){
  const base = '622103110' + String(seq).padStart(3, '0');
  return base + gtinCheckDigit(base);
}
function oCode(){
  const c = mkCode(8);
  const i = c.lastIndexOf('0');
  return c.slice(0, i) + 'O' + c.slice(i + 1);
}
function buildSample(){
  const items = [
    {code:mkCode(1),  desc:'ورق طباعة A4 — 80 جم', unit:'رزمة', qty:40,  price:18.50},
    {code:mkCode(2),  desc:'كرتون تغليف مموّج', unit:'رزمة', qty:2, price:385.00},
    {code:mkCode(3),  desc:'حبر طابعة أسود', unit:'خرطوشة', qty:12, price:42.00, total:540},
    {code:mkCode(4),  desc:'لمبة LED 12 وات', unit:'قطعة', qty:5, price:32.00},
    {code:mkCode(5),  desc:'دهان بلاستيك أبيض 20 لتر', unit:'برميل', qty:6, price:145.00},
    {code:'',         desc:'قفازات عمل — مقاس كبير', unit:'زوج', qty:85, price:27.50},
    {code:mkCode(6),  desc:'ورق طباعة A3 — 80 جم', unit:'رزمة', qty:30, price:95.00},
    {code:mkCode(7).slice(0, 12), desc:'خرطوشة حبر ملوّن', unit:'خرطوشة', qty:4, price:78.00},
    {code:mkCode(5),  desc:'كابل كهرباء 3 أطراف 2.5 مم', unit:'متر', qty:200, price:3.45},
    {code:oCode(),    desc:'لمبة LED 9 وات', unit:'قطعة', qty:50, price:6.80},
    {code:mkCode(9),  desc:'ماسورة PVC 2 بوصة', unit:'متر', qty:60, price:4.60},
    {code:mkCode(9),  desc:'ماسورة PVC 2 بوصة', unit:'متر', qty:60, price:4.60},
    {code:mkCode(10).slice(0, 12) + String((Number(mkCode(10)[12]) + 1) % 10), desc:'صاج مجلفن 1 مم', unit:'متر مربع', qty:25, price:31.00},
    {code:mkCode(11), desc:'مسامير صاج 5 سم', unit:'كيلو', qty:15, price:5.50},
    {code:mkCode(12), desc:'خدمة نقل وتوريد', unit:'نقلة', qty:2, price:150.00, vat:36}
  ];
  const table = ['#', 'كود الصنف', 'وصف الصنف', 'الوحدة', 'الكمية', 'سعر الوحدة', 'الخصم', 'إجمالي السطر', 'ضريبة السطر'];
  const rows = [];
  let sum = 0;
  items.forEach((it, i) => {
    const net = it.total != null ? it.total : round2(it.qty * it.price);
    const vat = it.vat != null ? it.vat : round2(it.qty * it.price * demoRate() / 100);
    sum = round2(sum + net);
    rows.push([i + 1, it.code, it.desc, it.unit, it.qty, it.price, '', net, vat]);
  });
  const statedNet = round2(sum - 120.5);
  const statedVat = round2(statedNet * demoRate() / 100);
  const statedGross = round2(statedNet + statedVat);
  const head = [
    ['فاتورة إلكترونية — نموذج تجريبي (بيانات وهمية، لكي تشوف الأداة تعمل)'],
    ['رقم الفاتورة', 'INV-2026-0451'],
    ['تاريخ الفاتورة', '2026-12-02'],
    ['اسم العميل', 'شركة توريدات عالمية — مثال'],
    ['الرقم الضريبي للعميل', '123456789'],
    ['العملة', 'USD'],
    ['الإجمالي قبل الضريبة', statedNet],
    ['ضريبة القيمة المضافة', statedVat],
    ['الإجمالي المستحق', statedGross],
    []
  ];
  return head.concat([table], rows);
}
function saveBlob(blob, name){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
}
async function downloadTemplate(){
  try { await loadXLSX(); } catch(e){ alert(T('غير قادر أحمّل مكتبة الإكسل', 'Could not load the spreadsheet library')); return; }
  const ws = XLSX.utils.aoa_to_sheet(buildTemplate());
  ws['!cols'] = [{wch:6},{wch:18},{wch:34},{wch:12},{wch:9},{wch:12},{wch:9},{wch:14},{wch:12}];
  for (let r = 11; r <= 25; r++){
    ws['H' + r] = {t:'n', f:'E' + r + '*F' + r + '-G' + r};
    ws['I' + r] = {t:'n', f:'ROUND(H' + r + '*' + (demoRate() / 100) + ',2)'};
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'الفاتورة');
  const tips = [
    ['كيف تستخدم القالب'],
    ['1) املا بيانات الفاتورة فوق: رقم الفاتورة، التاريخ، اسم العميل، الرقم الضريبي للعميل (طوله حسب معايير الفحص).'],
    ['2) كل صنف في سطر: كود الصنف (طوله ورقم التحقق حسب معايير الفحص)، وصف، الوحدة، الكمية، سعر الوحدة، والخصم لو فيه.'],
    ['3) خانات «إجمالي السطر» و«ضريبة السطر» فيها معادلات — متكتبش فيها، تُحسب لوحدها.'],
    ['4) إجماليات الفاتورة فوق (قبل الضريبة / الضريبة / المستحق) سيبها فاضية لو غير تريد تحسبها؛ الأداة بتحسبها من السطور.'],
    ['5) متضيفش صفوف فوق صف العناوين، ومتدمجش خلايا، ومتغيرش أسماء الأعمدة.'],
    ['6) امسح الصفوف التي غير محتاجها، احفظ الملف، وارفعه على الأداة.']
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tips), 'تعليمات');
  const p = S.profile;
  const profRows = [
    ['معايير الفحص التي أُنشئ بها القالب'],
    ['البلد', profLabel(p)],
    ['العملة', p.currency || '—'],
    ['نسبة الضريبة %', Number(p.vatRate) > 0 ? p.vatRate : '— (غير محددة)'],
    ['طول الرقم الضريبي', Number(p.taxNoLen) ? p.taxNoLen : '— (غير محدد)'],
    ['طول كود الصنف', Number(p.codeLen) ? p.codeLen : '— (غير محدد)'],
    ['رقم التحقق', p.checkScheme === 'gs1' ? 'GS1 (مود 10)' : (p.checkScheme === 'luhn' ? 'Luhn' : '— (غير محدد)')],
    [],
    ['معادلة الضريبة في القالب اتعملت بالنسبة التي فوق. إن غيّرت الملف في الأداة، فنزّل القالب مرة أخرى.']
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(profRows), 'معايير الفحص');
  const out = XLSX.write(wb, {type:'array', bookType:'xlsx'});
  saveBlob(new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'invoice-template.xlsx');
}

async function downloadRoleTemplate(role){
  try { await loadXLSX(); } catch(e){ alert(T('غير قادر أحمّل مكتبة الإكسل', 'Could not load the spreadsheet library')); return; }
  const R = {
    acc: {name: 'accountant', note: 'خدمات ومصروفات شهرية لعميل واحد', items: [['خدمة مسك دفاتر — شهر', 'شهر', 1, 2500], ['إعداد إقرار ضريبي', 'إقرار', 1, 1800], ['استشارة محاسبية', 'ساعة', 4, 600]]},
    imp: {name: 'importer', note: 'بضاعة مستوردة بالكرتونة والطبلية', items: [['بضاعة مستوردة — كرتونة 24 قطعة', 'كرتونة', 120, 310], ['طبلية تغليف', 'طبلية', 8, 450], ['خدمة تخليص ونقل', 'شحنة', 1, 3200]]},
    fac: {name: 'factory', note: 'خامات ومنتجات تامة بالوزن والعدد', items: [['خامة بلاستيك حبيبات', 'كيلو', 2500, 42], ['علبة تعبئة 500 مل', 'ألف علبة', 12, 1900], ['صنف تام الصنع — دفعة', 'دفعة', 3, 6400]]}
  }[role];
  const table = ['#', 'كود الصنف', 'وصف الصنف', 'الوحدة', 'الكمية', 'سعر الوحدة', 'الخصم', 'إجمالي السطر', 'ضريبة السطر'];
  let sum = 0;
  const rows = R.items.map((it, i) => { const net = round2(it[2] * it[3]); sum = round2(sum + net); return [i + 1, mkCode(20 + i + (role === 'imp' ? 10 : role === 'fac' ? 20 : 0)), it[0], it[1], it[2], it[3], '', net, round2(net * demoRate() / 100)]; });
  const vat = round2(sum * demoRate() / 100);
  const head = [['قالب ' + (role === 'acc' ? 'محاسب' : role === 'imp' ? 'مستورد' : 'مصنع') + ' — ' + R.note + ' (بيانات وهمية، بدّلها ببياناتك)'], ['رقم الفاتورة', 'INV-2026-0001'], ['تاريخ الفاتورة', '2026-12-04'], ['اسم العميل', 'اكتب اسم العميل'], ['الرقم الضريبي للعميل', ''], ['الإجمالي قبل الضريبة', sum], ['ضريبة القيمة المضافة', vat], ['الإجمالي المستحق', round2(sum + vat)], []];
  const ws = XLSX.utils.aoa_to_sheet(head.concat([table], rows));
  ws['!cols'] = [{wch:6},{wch:18},{wch:34},{wch:12},{wch:9},{wch:12},{wch:9},{wch:14},{wch:12}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'الفاتورة');
  const out = XLSX.write(wb, {type:'array', bookType:'xlsx'});
  saveBlob(new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'invoice-template-' + R.name + '.xlsx');
}
document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('[data-role]'); if (b) downloadRoleTemplate(b.dataset.role); });
async function downloadSample(kind){
  try { await loadXLSX(); } catch(e){ alert(T('غير قادر أحمّل مكتبة الإكسل', 'Could not load the spreadsheet library')); return; }
  const ws = XLSX.utils.aoa_to_sheet(buildSample());
  ws['!cols'] = [{wch:6},{wch:18},{wch:34},{wch:12},{wch:9},{wch:12},{wch:9},{wch:14},{wch:12}];
  if (kind === 'csv'){
    const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
    saveBlob(new Blob([csv], {type:'text/csv;charset=utf-8'}), 'invoice-check-sample.csv');
    return;
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'الفاتورة');
  const out = XLSX.write(wb, {type:'array', bookType:'xlsx'});
  saveBlob(new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'invoice-check-sample.xlsx');
}

/* ============================================================
   معايير الفحص — الكارت والمودال
   ============================================================ */
const PROF_FIELDS = [
  {k:'currency',    label:'العملة', en:'Currency', t:'text', ph:'USD / EUR / SAR'},
  {k:'decimals',    label:'خانات عشرية', en:'Decimal places', t:'number', min:0, max:4},
  {k:'vatRate',     label:'نسبة الضريبة %', en:'VAT rate %', t:'number', step:'0.01', min:0, max:100},
  {k:'taxNoLen',    label:'طول الرقم الضريبي (خانات)', en:'Tax number length (digits)', t:'number', min:0, max:30},
  {k:'taxNoShape',  label:'شكل الرقم الضريبي', en:'Tax number shape', t:'select', opts:[['any','أي شكل'],['digits','أرقام فقط']]},
  {k:'taxNoPrefix', label:'الرقم الضريبي يبدأ بـ (اختياري)', en:'Tax number starts with (optional)', t:'text'},
  {k:'taxNoSuffix', label:'وينتهي بـ (اختياري)', en:'Ends with (optional)', t:'text'},
  {k:'codeLen',     label:'طول كود الصنف (خانات)', en:'Item code length (digits)', t:'number', min:0, max:30},
  {k:'codeNumeric', label:'أكواد الأصناف', en:'Item codes', t:'select', opts:[['0','ممكن حروف'],['1','أرقام فقط']]},
  {k:'checkScheme', label:'رقم التحقق', en:'Check digit', t:'select', opts:[['none','لا يوجد'],['gs1','GS1 (مود 10)'],['luhn','Luhn']]}
];

function profSyncUI(rebuild){
  const p = S.profile;
  const seg = PROFILES.length > 1 ? PROFILES.map(x => '<button type="button" class="psegbtn' + (x.key === p.key ? ' on' : '') + '" data-p="' + x.key + '">' + esc(profName(x)) + '</button>').join('') : '';
  ['profSeg','profSeg2'].forEach(id => { const el = $(id); if (el) { el.innerHTML = seg; const wr = el.closest('.subsec') || el.parentNode; if (!seg && wr) wr.style.display = 'none'; } });
  ['profSeg','profSeg2'].forEach(id => { const el = $(id); if (el) el.querySelectorAll('.psegbtn').forEach(btn => { btn.onclick = () => pickProfile(btn.dataset.p); }); });
  const chip = $('profChip');
  if (chip){ chip.textContent = profLabel(p) + (profBlank(p) ? T(' · قواعد عامة', ' · general rules') : ''); chip.className = 'chip ' + (profBlank(p) ? 'info' : 'info'); }
  const sum = $('profSum'); if (sum) sum.textContent = profShort(p);
  const nt = $('profNoteTxt'); if (nt) nt.textContent = profNote(p);
  const mn = $('profModalNote'); if (mn) mn.textContent = profNote(p) + (profSources(p) ? ' ' + profSources(p) : '');
  if (typeof renderDetect === 'function') renderDetect();
  if (rebuild) renderProfFields();
}

function renderProfFields(){
  const grid = $('profFields');
  if (!grid) return;
  const p = S.profile;
  grid.innerHTML = PROF_FIELDS.map(f => {
    const v = p[f.k];
    const val = f.k === 'codeNumeric' ? (v ? '1' : '0') : (v == null ? '' : String(v));
    let inp;
    if (f.t === 'select'){
      inp = '<select id="pf_' + f.k + '" data-pf="' + f.k + '">' + f.opts.map(o =>
        '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + esc(optLabel(f, o)) + '</option>').join('') + '</select>';
    } else {
      const extra = (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '')
        + (f.step ? ' step="' + f.step + '"' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '');
      inp = '<input id="pf_' + f.k + '" data-pf="' + f.k + '" type="' + f.t + '"' + extra + ' value="' + esc(val) + '">';
    }
    const hint = (f.k === 'vatRate' && !(Number(p.vatRate) > 0)) ? '<div class="hint">' + esc(T('سيبه فاضي لو غير عارف النسبة — فحوص الضريبة هتتخطى.', 'Leave it empty if you do not know the rate: the VAT checks will be skipped.')) + '</div>'
      : (f.k === 'codeLen' && !Number(p.codeLen)) ? '<div class="hint">' + esc(T('فاضي = فحص طول الكود هيتخطى.', 'Empty = the code length check is skipped.')) + '</div>'
      : (f.k === 'taxNoLen' && !Number(p.taxNoLen)) ? '<div class="hint">' + esc(T('فاضي = فحص طول الرقم الضريبي هيتخطى.', 'Empty = the tax number length check is skipped.')) + '</div>' : '';
    return '<div class="mapf"><label for="pf_' + f.k + '">' + esc(profFieldLabel(f)) + '</label>' + inp + hint + '</div>';
  }).join('');
  grid.querySelectorAll('[data-pf]').forEach(el => {
    const h = () => {
      const k = el.dataset.pf;
      let v = el.value;
      if (el.tagName === 'SELECT'){
        if (k === 'codeNumeric') v = (v === '1');
      } else if (el.type === 'number'){
        v = (v === '' ? '' : Number(v));
        if (v !== '' && isNaN(v)) v = '';
      } else {
        v = String(v).trim();
      }
      S.profile[k] = v;
      S.profile.edited = true;
      profSyncUI(false);
      profApplyToInvoices();
    };
    el.oninput = h;
    el.onchange = h;
  });
}

function profApplyToInvoices(){
  S.invoices.forEach(inv => {
    inv.profile = profClone(S.profile);
    inv.hdr.vatRate = (Number(inv.profile.vatRate) > 0 ? inv.profile.vatRate : '');
    if (inv.checked) runChecks(inv);
  });
  saveProfileForAll();
  if (S.lastView === 'map') renderMap();
  if (S.lastView === 'sheet') renderSheet();
  if (S.lastView === 'issues') renderIssues();
  if (S.lastView === 'review') renderPaper();
  if (S.lastView === 'batch') renderBatch();
}

function saveProfileForAll(){
  S.invoices.forEach(inv => {
    const sig = signature(inv.headers);
    const cur = loadMapping(sig);
    const fields = (inv.mapping && Object.keys(inv.mapping).length) ? inv.mapping : (cur ? cur.fields : {});
    saveMapping(sig, fields, inv.profile);
  });
}

function pickProfile(key){
  const preset = profFind(key);
  if (!preset) return;
  S.profile = preset;
  S.profileSource = 'user';
  S.profile.edited = false;
  profSyncUI(true);
  profApplyToInvoices();
}
function openProf(){
  const m = $('profModal');
  if (!m) return;
  profSyncUI(true);
  m.classList.remove('hidden');
  document.body.classList.add('noscroll');
}
function closeProf(){
  const m = $('profModal');
  if (!m) return;
  m.classList.add('hidden');
  document.body.classList.remove('noscroll');
}

/* ============================================================
   التشغيل
   ============================================================ */
function runCheck(){
  const inv = CUR();
  if (!inv) return;
  if (inv.checked){ go('issues'); return; }
  const bar = document.querySelector('#bar i');
  const b1 = $('btnCheck'), b2 = $('btnCheck2');
  b1.disabled = b2.disabled = true;
  let p = 0;
  const t = setInterval(() => {
    p += 9;
    if (bar) bar.style.width = Math.min(p, 100) + '%';
    if (p >= 100){ clearInterval(t); setTimeout(() => { b1.disabled = b2.disabled = false; markChecked(); }, 120); }
  }, 45);
}
function markChecked(){
  const inv = CUR();
  const ts = nowStr();
  runChecks(inv);
  inv.checked = true;
  inv.checkedAt = ts;
  S.checkedAt = ts;
  addArchive([inv]);
  const badRows = inv.lines.filter(l => findingsForRow(inv, l.rowNo).length).length;
  const cb = $('checkbar');
  cb.classList.add('scan');
  cb.querySelector('.txt').innerHTML = '<b>' + esc(T('خلص الفحص:', 'Check done:')) + '</b> ' + T('{n} على {r}', '{n} across {r}', {n: noteCount(inv.findings.length), r: rowCount(inv.lines.length)})
    + (badRows ? T(' — {n} سطر فيهم مشاكل.', ' — {n} rows have problems.', {n: badRows}) : T(' — لا توجد مشاكل.', ' — no problems.'))
    + '<br><span style="color:var(--ink2);font-size:12.5px">' + esc(T('كل ملاحظة مكتوب جنبها سببها والإجراء المطلوب. الملاحظات التي على بيانات الفاتورة أعلاه في خطوة الأعمدة.', 'Every note shows its reason and the action needed. Notes about the invoice details are up in the columns step.')) + '</span>';
  const b2 = $('btnCheck2');
  b2.textContent = T('انظر الملاحظات ({n})', 'See the notes ({n})', {n: inv.findings.length});
  b2.onclick = () => go('issues');
  const b1 = $('btnCheck');
  b1.textContent = T('النتائج ({n})', 'Results ({n})', {n: inv.findings.length});
  b1.onclick = () => go('issues');
  setSteps();
  renderSheet();
  renderBatch();
}
function checkAll(){
  const ready = S.invoices.filter(i => !i.needsMap);
  if (!ready.length) return;
  const ts = nowStr();
  ready.forEach(inv => { runChecks(inv); inv.checked = true; inv.checkedAt = ts; });
  S.checkedAt = ts;
  addArchive(ready);
  const skipped = S.invoices.length - ready.length;
  if (skipped) $('batchCount').textContent = T('{n} فاتورة ({s} تحتاج تعيين أعمدة)', '{n} invoices ({s} need column mapping)', {n: S.invoices.length, s: skipped}, '{n} invoice ({s} need column mapping)');
  go('issues');
}
function renderProfileInit(){
  S.profile = profMerge(S.profile);
  profSyncUI(true);
}

/* ============================================================
   وضع حصيلة: عائد الادخار — كل رقم مما المستخدم كتبه
   ============================================================ */
function savNum(n){
  if (!isFinite(n)) n = 0;
  return n.toLocaleString('en-US', {maximumFractionDigits: 2, minimumFractionDigits: 0});
}
function savEsc(s){ return String(s).replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c])); }
function renderSavings(){
  const out = $('svOut'); if (!out) return;
  const amt = Number(($('svAmt') || {}).value) || 0;
  const rate = (Number(($('svRate') || {}).value) || 0) / 100;
  const yrs = Math.max(1, Math.floor(Number(($('svYrs') || {}).value) || 1));
  const cur = ($('svCur') || {}).value || 'USD';
  const yr = amt * rate;
  const yrsAr = yrs === 1 ? 'سنة' : (yrs === 2 ? 'سنتين' : (yrs <= 10 ? yrs + ' سنوات' : yrs + ' سنة'));
  const yrsEn = yrs === 1 ? '1 year' : yrs + ' years';
  const rows = [
    [T('العائد السنوي', 'Yearly yield'), yr],
    [T('العائد الشهري', 'Monthly yield'), yr / 12],
    [T('العائد الربع سنوي', 'Quarterly yield'), yr / 4],
    [T('إجمالي العائد على ' + yrsAr, 'Total yield over ' + yrsEn), yr * yrs],
    [T('المبلغ + العائد في النهاية', 'Amount plus yield at maturity'), amt + yr * yrs]
  ];
  out.innerHTML = '<div class="savout">' + rows.map((r, i) =>
    '<div class="savrow' + (i === rows.length - 1 ? ' sum' : '') + '"><span>' + savEsc(r[0]) + '</span><b>' + savEsc(savNum(r[1]) + ' ' + cur) + '</b></div>'
  ).join('') + '</div>';
}
/* ============================================================
   وضع تقدير: حاسبة النسبة المئوية — نسبة عامة، غير تحليل مالي
   ============================================================ */
function renderScore(){
  const maxIn = $('scMax'), totIn = $('scTot'), wantIn = $('scWant');
  const out = $('scOut'), out2 = $('scOut2');
  if (!out) return;
  const max = Number(maxIn && maxIn.value) || 0;
  const tot = Number(totIn && totIn.value) || 0;
  const want = Number(wantIn && wantIn.value) || 0;
  const row = (k, v, sum) => '<div class="savrow' + (sum ? ' sum' : '') + '"><span>' + savEsc(k) + '</span><b>' + savEsc(v) + '</b></div>';
  const marks = T('درجة', 'marks');
  let html;
  if (!(max > 0)){
    html = row(T('اكتب النهاية العظمى الأول.', 'Enter the maximum total first.'), '—');
  } else if (tot > max){
    html = row(T('المجموع أكبر من ' + savNum(max), 'Your total is above ' + savNum(max)), T('راجع الرقم', 'check the number'));
  } else {
    html = row(T('النسبة المئوية', 'Percentage'), savNum(tot / max * 100) + '%', true) +
           row(T('المتبقي للنهاية العظمى', 'Left to the maximum'), savNum(max - tot) + ' ' + marks);
  }
  out.innerHTML = '<div class="savout">' + html + '</div>';

  if (!out2) return;
  let html2;
  if (!(max > 0)){
    html2 = row(T('اكتب النهاية العظمى لكي نعرف الدرجة المطلوبة.', 'Enter the maximum total to work out the marks you need.'), '—');
  } else {
    const need = Math.ceil(max * want / 100 * 2) / 2;
    html2 = row(T('المجموع المطلوب', 'Total you need'), savNum(need) + ' ' + T('من', 'out of') + ' ' + savNum(max), true);
    if (!tot){
      html2 += row(T('اكتب مجموعك لكي تشوف الفرق.', 'Enter your total to see the gap.'), '—');
    } else {
      const d = Math.round((need - tot) * 2) / 2;
      const lbl = d > 0 ? T('ناقصك', 'You are short by') : (d < 0 ? T('هذا أعلى من مجموعك بـ', 'That is above your total by') : T('انت واصلها بالفعل', 'You already have it'));
      html2 += row(lbl, (d === 0 ? '0 ' : savNum(Math.abs(d)) + ' ') + marks);
    }
  }
  out2.innerHTML = '<div class="savout">' + html2 + '</div>';
}
function bindScore(){
  ['scMax','scTot','scWant'].forEach(id => { const e = $(id); if (e) e.oninput = renderScore; });
}

function bindSavings(){
  ['svAmt','svRate','svYrs'].forEach(id => { const e = $(id); if (e) e.oninput = renderSavings; });
  const c = $('svCur'); if (c) c.onchange = renderSavings;
  const b = $('btnSavRun'); if (b) b.onclick = renderSavings;
}

function init(){
  bindGo();
  if (typeof bindSavings === 'function') bindSavings();
  if (typeof bindScore === 'function') bindScore();
  const drop = $('drop'), file = $('file');
  $('pick').onclick = e => { e.stopPropagation(); file.click(); };
  drop.onclick = () => file.click();
  drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
  ['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = e.dataTransfer.files; if (f && f.length) loadFiles(f); });
  file.onchange = () => { if (file.files && file.files.length) loadFiles(file.files); file.value = ''; };
  /* الهيرو: زر الرفع وزر النموذج */
  const heroPick = $('heroPick'), heroSample = $('heroSample');
  if (heroPick) heroPick.onclick = () => { const f = $('file'); if (f) f.click(); };
  if (heroSample) heroSample.onclick = () => { const b = $('dlXlsx'); if (b) b.click(); };

  $('dlTpl').onclick = downloadTemplate;
  $('dlXlsx').onclick = () => downloadSample('xlsx');
  $('dlCsv').onclick = () => downloadSample('csv');

  renderProfileInit();
  $$('#langSw .lbtn').forEach(b => { b.onclick = () => setLang(b.dataset.l); });
  applyStaticLang();
  $$('#modeSeg .psegbtn').forEach(b => { b.onclick = () => setMode(b.dataset.m); });
  if ($('btnReqRun')) $('btnReqRun').onclick = () => {
    S.reqs = parseReqs($('reqBox').value);
    if (!S.file){ $('loadErr').textContent = T('ارفع ملف الأول، وبعدها المتطلبات هتتقيّم عليه.', 'Upload a file first, then the requirements will be evaluated against it.'); return; }
    $('loadErr').textContent = '';
    renderFileScreen();
    go('file');
  };
  if ($('btnFileOther')) $('btnFileOther').onclick = () => { go('upload'); file.click(); };
  if ($('btnCoRun')) $('btnCoRun').onclick = coRun;
  if ($('btnBudRun')) $('btnBudRun').onclick = budRun;
  if ($('btnBudRun2')) $('btnBudRun2').onclick = budRun;
  if ($('btnBudPrint')) $('btnBudPrint').onclick = () => window.print();
  if ($('btnBudExport')) $('btnBudExport').onclick = budExport;
  if ($('btnBudEdit')) $('btnBudEdit').onclick = () => go('bud');
  if ($('btnBudBack')) $('btnBudBack').onclick = () => go('upload');
  if ($('btnBudFile')) $('btnBudFile').onclick = () => { S.coTab = 'file'; go('upload'); };
  $$('#coTab .psegbtn').forEach(btn => {
    btn.onclick = () => {
      $$('#coTab .psegbtn').forEach(x => x.classList.remove('on'));
      btn.classList.add('on');
      S.coTab = btn.dataset.cot;
      go(btn.dataset.cot === 'manual' ? 'bud' : 'upload');
    };
  });
  if ($('btnAnyPrint')) $('btnAnyPrint').onclick = () => window.print();
  if ($('btnAnyOther')) $('btnAnyOther').onclick = () => { go('upload'); file.click(); };
  if ($('btnPartsPrint')) $('btnPartsPrint').onclick = () => window.print();
  if ($('btnPartsOther')) $('btnPartsOther').onclick = () => { go('upload'); file.click(); };
  if ($('dlCoSample')) $('dlCoSample').onclick = buildCoSample;
  /* وضع من الرابط: /invoice-check/?mode=bud (جدوى) أو ?mode=month (موجز) وغيرهم.
     الوضع التي جاي من الرابط بيفضل ثابت، لا يتمسح بالـauto. */
  const __urlMode = (() => { try { return new URLSearchParams(location.search).get('mode'); } catch (e) { return null; } })();
  const __MODES = ['invoice','file','co','bud','any','month','sav','score','freight','hs','ship','parties','expenses','profit','purchases','inventory','debts','docs','prices','reorder','cash','approvals','landed','returns','cashier','reports','projects','match'];
  if (__urlMode && __MODES.indexOf(__urlMode) >= 0) {
    setMode(__urlMode);
  } else {
    setMode('auto');
    S.modeSet = false;
  }
  /* عدّادات الهيرو تُحسب من الصفحة نفسها، غير أرقام مكتوبة بإيد. */
  (function(){
    const el = $('proofProfiles');
    if (el) el.textContent = String(PROFILES.filter(p => p.key !== 'custom').length);
    const em = $('proofModes');
    const n = document.querySelectorAll('#modeSeg .psegbtn[data-m]').length;
    if (em && n) em.textContent = String(n);
  })();
  if ($('btnModePanel')) $('btnModePanel').onclick = () => openModePanel();
  $('btnProfEdit').onclick = openProf;
  if ($('btnProfClose')) $('btnProfClose').onclick = closeProf;
  if ($('btnProfDone')) $('btnProfDone').onclick = closeProf;
  if ($('btnProfReset')) $('btnProfReset').onclick = () => pickProfile(S.profile.key);
  const pm = $('profModal');
  if (pm) pm.onclick = ev => { if (ev.target === pm) closeProf(); };
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeProf(); });

  $('btnMapGo').onclick = () => {
    const inv = CUR();
    if (!inv) return;
    if (inv.mapping.code === '' || inv.mapping.code == null){ updateMapErr(); return; }
    if (!buildLines(inv)){ $('mapErr').textContent = T('لا توجد سطور بيانات في الشيت هذا.', 'No data rows in this sheet.'); return; }
    inv.needsMap = false;
    saveMapping(signature(inv.headers), inv.mapping, inv.profile);
    inv.checked = false; inv.findings = [];
    const next = S.invoices.findIndex(i => i.needsMap);
    if (next >= 0){ S.cur = next; go('map'); return; }
    if (S.invoices.length === 1){ showRemembered(inv); go('sheet'); }
    else { go('batch'); }
  };
  $('btnOther').onclick = () => { S.invoices = []; S.cur = 0; setSteps(); file.click(); };
  $('btnBackUp').onclick = () => go('upload');
  $('btnEdit').onclick = () => go('map');
  $('btnCheck').onclick = runCheck;
  $('btnCheck2').onclick = runCheck;
  $('btnCheckAll').onclick = checkAll;
  $('btnArchive').onclick = () => go('archive');
  if ($('btnPay')) $('btnPay').onclick = () => go('pay');
  $('btnBatchArchive').onclick = () => go('archive');
  $('btnArchiveClear').onclick = () => {
    if (window.confirm(T('تمسح أرشيف الفحص كله من المتصفح هذا؟ لن ينفع نرجّعه.', 'Delete the whole check archive from this browser? It cannot be undone.'))){
      saveArchive([]);
      renderArchive();
    }
  };
  $$('#filters button').forEach(b => {
    b.onclick = () => { S.filter = b.dataset.f; $$('#filters button').forEach(x => x.classList.remove('on')); b.classList.add('on'); renderSheet(); };
  });
  setSteps();
}
document.addEventListener('DOMContentLoaded', init);

/* ============================================================
   الوضع التاني: فحص ملف مقابل متطلباتك
   ============================================================ */

function numOf(v){
  if (v == null) return null;
  const s = toLatinDigits(String(v)).replace(/[\u066C,\s]/g, '').replace(/\u066B/g, '.').replace(/[^0-9.\-]/g, '');
  if (!s || s === '-' || s === '.') return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

/* رقم صريح: الخلية كلها رقم (بتسمح بفاصلة آلاف ونقطة عشرية وكود عملة من ٣ حروف أو رمز عملة أو % بعد الرقم)
   لكي «عميل 2» أو SKU-2001 مايتعاملوش كأرقام في شروط المقارنة */
function numStrict(v){
  if (v == null) return null;
  let s = toLatinDigits(String(v)).trim();
  if (!s) return null;
  s = s.replace(/\u066C/g, ',').replace(/\u066B/g, '.').replace(/\s+/g, '');
  s = s.replace(/\s*(?:[$€£¥₺₽₹₩₪₫₴%])+$/, '');
  s = s.replace(/\s[A-Za-z]{3}$/, '');
  if (!/^[+-]?[0-9][0-9,]*(\.[0-9]+)?$/.test(s)) return null;
  const n = parseFloat(s.replace(/,/g, ''));
  return isNaN(n) ? null : n;
}

/* ---------- قراءة سطر متطلب ---------- */
const REQ_OPS = [
  {re: /بين\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:و|to|-)\s*([0-9]+(?:[.,][0-9]+)?)/, op: 'between'},
  {re: /(?:أكبر من|اكبر من|أكثر من|اكثر من|أعلى من|اعلى من|>)\s*([0-9]+(?:[.,][0-9]+)?)/, op: '>'},
  {re: /(?:أقل من|اقل من|أصغر من|اصغر من|تحت|<)\s*([0-9]+(?:[.,][0-9]+)?)/, op: '<'},
  {re: /(?:يساوي|يساوى|بساوي|بيساوي|=)\s*([0-9]+(?:[.,][0-9]+)?)/, op: '='}
];
function parseReq(raw){
  const text = String(raw == null ? '' : raw).replace(/^[\s\-*•·]+/, '').replace(/^[0-9]+[.)]\s*/, '').trim();
  if (!text) return null;
  let op = null, a = null, b = null, field = text;
  for (let i = 0; i < REQ_OPS.length; i++){
    const o = REQ_OPS[i];
    const m = text.match(o.re);
    if (m){
      op = o.op; a = numOf(m[1]); b = (o.op === 'between' ? numOf(m[2]) : null);
      field = text.slice(0, m.index).trim();
      break;
    }
  }
  if (op && (!field || a == null || (op === 'between' && b == null))){ op = null; a = null; b = null; field = text; }
  return {text: text, field: field, op: op, a: a, b: b, norm: normTxt(field)};
}
function parseReqs(txt){
  return String(txt == null ? '' : txt).split(/[\r\n]+/).map(parseReq).filter(Boolean);
}

/* ---------- تشابه الأسماء ---------- */
function bigrams(s){
  const t = String(s || '').replace(/\s+/g, ' ').trim(), out = {};
  for (let i = 0; i < t.length - 1; i++){ const g = t.substr(i, 2); out[g] = (out[g] || 0) + 1; }
  return out;
}
function diceSim(a, b){
  const A = bigrams(a), B = bigrams(b);
  let inter = 0, na = 0, nb = 0;
  Object.keys(A).forEach(k => { na += A[k]; if (B[k]) inter += Math.min(A[k], B[k]); });
  Object.keys(B).forEach(k => { nb += B[k]; });
  if (!na || !nb) return 0;
  return (2 * inter) / (na + nb);
}
/* مفتاح المقارنة: نشيل «ال» التعريف من أول الكلمات لكي «الاجمالى» يطابق «إجمالي» */
function normKey(s){
  return normTxt(s).split(' ').map(function(t){ return t.replace(/^ال/, ''); }).join(' ').trim();
}
function matchScore(reqNorm, colNorm){
  if (!reqNorm || !colNorm) return 0;
  const rk = normKey(reqNorm), ck = normKey(colNorm);
  if (rk === ck) return 1;
  if (ck.indexOf(rk) >= 0 || rk.indexOf(ck) >= 0) return 0.94;
  reqNorm = rk; colNorm = ck;
  const a = reqNorm.split(' ').filter(t => t.length > 1), b = colNorm.split(' ').filter(t => t.length > 1);
  const common = a.filter(t => b.indexOf(t) >= 0).length;
  if (common) return 0.7 + 0.24 * (common / Math.max(a.length, b.length));
  const s = diceSim(reqNorm, colNorm);
  return s >= 0.72 ? 0.6 + 0.3 * s : 0;
}

/* ---------- كشف الجدول في أي ملف ---------- */
function detectTableGeneric(rows){
  const limit = Math.min(rows.length, 25);
  let best = -1, bestScore = -1;
  for (let i = 0; i < limit; i++){
    const cells = (rows[i] || []).map(c => String(c == null ? '' : c).trim());
    const nonEmpty = cells.filter(Boolean);
    if (nonEmpty.length < 2) continue;
    const textCells = nonEmpty.filter(c => numOf(c) == null).length;
    let score = nonEmpty.length * 2 + textCells;
    if (i + 1 < rows.length) score += 2;
    if (score > bestScore){ bestScore = score; best = i; }
  }
  if (best < 0) return null;
  const rawHead = (rows[best] || []).map(c => String(c == null ? '' : c).trim());
  let lastFilled = rawHead.length - 1;
  while (lastFilled >= 0 && !rawHead[lastFilled]) lastFilled--;
  const width = Math.max(lastFilled + 1, 1);
  const headers = [];
  for (let i = 0; i < width; i++) headers.push(rawHead[i] || ('عمود ' + (i + 1)));
  const data = [];
  let blankRun = 0;
  for (let i = best + 1; i < rows.length; i++){
    const r = rows[i] || [];
    const ne = r.filter(c => String(c == null ? '' : c).trim() !== '');
    if (!ne.length){ blankRun++; if (blankRun >= 3) break; continue; }
    blankRun = 0;
    data.push({rowNo: i + 1, cells: r});
  }
  return {headerRow: best, headers: headers, data: data, width: width};
}

function analyzeSheet(name, rows){
  const t = detectTableGeneric(rows);
  if (!t || !t.data.length) return null;
  const cols = t.headers.map((h, i) => ({i: i, name: h, norm: normTxt(h), filled: 0, numeric: 0, total: 0, samples: []}));
  t.data.forEach(d => {
    cols.forEach(c => {
      const v = String((d.cells || [])[c.i] == null ? '' : (d.cells || [])[c.i]).trim();
      c.total++;
      if (v !== ''){
        c.filled++;
        if (numOf(v) != null) c.numeric++;
        if (c.samples.length < 4 && c.samples.indexOf(v) < 0) c.samples.push(v);
      }
    });
  });
  return {name: name, headerRow: t.headerRow, headers: t.headers, data: t.data, cols: cols, rows: t.data.length, width: cols.length};
}

/* ---------- وصف الملف بكلام عادي ---------- */
function guessPurpose(sh){
  const hs = ' ' + sh.cols.map(c => c.norm).join(' ') + ' ';
  const has = function(){ for (let i = 0; i < arguments.length; i++){ if (hs.indexOf(normTxt(arguments[i])) >= 0) return true; } return false; };
  if (has('كود الصنف', 'باركود', 'sku', 'item code', 'كود المنتج') && has('كمية', 'qty', 'quantity'))
    return T('جدول أصناف أو فاتورة: كود صنف مع كمية وسعر وإجماليات.', 'An item or invoice table: item code with quantity, price and totals.');
  if (has('مبلغ', 'amount', 'قيمة') && has('تاريخ', 'date'))
    return T('سجل حركة مالية أو مدفوعات: مبالغ وتواريخ.', 'A financial movement or payments log: amounts and dates.');
  if (has('مخزون', 'رصيد', 'stock', 'inventory', 'مستودع'))
    return T('جدول مخزون: أصناف وأرصدة أو كميات.', 'A stock table: items and balances or quantities.');
  if (has('ايميل', 'email', 'بريد') || has('تليفون', 'هاتف', 'phone', 'mobile', 'موبايل'))
    return T('قائمة عملاء أو جهات اتصال: بيانات تواصل.', 'A customer or contacts list: contact details.');
  if (has('وظيفة', 'job', 'راتب', 'salary', 'مسمى'))
    return T('بيانات وظائف أو توظيف.', 'Job or recruitment data.');
  return T('جدول بيانات عادي: {l}{more}.', 'A plain data table: {l}{more}.', {l: sh.cols.slice(0, 4).map(c => '«' + c.name + '»').join('، '), more: sh.cols.length > 4 ? T(' وغيرها', ' and more') : ''});
}
function fileKindLabel(kind, nSheets){
  if (kind === 'csv') return T('ملف CSV (شيت واحد)', 'CSV file (one sheet)');
  if (kind === 'xls') return T('ملف Excel قديم (xls) — {n}', 'Old Excel file (xls) — {n}', {n: T(plCount(nSheets, 'شيت واحد', 'شيتين', 'شيتات', 'شيت'), pl(nSheets, 'one sheet', 'sheets'))});
  return T('ملف Excel (xlsx) — {n}', 'Excel file (xlsx) — {n}', {n: T(plCount(nSheets, 'شيت واحد', 'شيتين', 'شيتات', 'شيت'), pl(nSheets, 'one sheet', 'sheets'))});
}

/* ---------- البحث عن خانة بقيمة (صفوف «اسم: قيمة») ---------- */
function findLabelValue(req, sheets){
  for (let s = 0; s < sheets.length; s++){
    const sh = sheets[s];
    const rows = sh.data;
    const scan = Math.min(rows.length, 200);
    for (let i = 0; i < scan; i++){
      const cells = rows[i].cells || [];
      for (let c = 0; c < cells.length; c++){
        const cellNorm = normTxt(cells[c]);
        if (!cellNorm) continue;
        if (matchScore(req.norm, cellNorm) < 0.94) continue;
        let v = '';
        for (let d = c + 1; d < cells.length; d++){ const x = String(cells[d] == null ? '' : cells[d]).trim(); if (x !== ''){ v = x; break; } }
        if (!v) continue;
        return {where: T('شيت {s} · الخانة «{c}» في السطر {r}', 'sheet {s} · the cell "{c}" on row {r}', {s: sh.name, c: String(cells[c]).trim(), r: rows[i].rowNo}), values: [v], total: 1, filled: 1};
      }
    }
  }
  return null;
}

/* ---------- تقييم متطلب واحد ---------- */
function evalRequirement(req, sheets){
  const cands = [];
  sheets.forEach(sh => {
    sh.cols.forEach(c => {
      const sc = matchScore(req.norm, c.norm);
      if (sc > 0) cands.push({sh: sh, col: c, score: sc});
    });
  });
  cands.sort((x, y) => y.score - x.score);
  const best = cands[0];

  if (!best){
    const lab = findLabelValue(req, sheets);
    if (lab){
      const r = {req: req, status: 'ok', where: lab.where, values: lab.values, note: T('لقيتها كخانة في الملف، غير كعمود في جدول.', 'found as a cell in the file, not as a table column')};
      if (req.op) applyConstraint(r, [numOf(lab.values[0])]);
      return r;
    }
    return {req: req, status: 'missing',
      why: T('لا يوجد عمود ولا خانة في الملف اسمها قريب من «{f}». اتأكد من الاسم أو اكتبه مثل ما هو في الملف.', 'No column or cell in the file is close to "{f}". Check the name or write it exactly as it appears in the file.', {f: req.field})};
  }

  const col = best.col, sh = best.sh;
  const out = {req: req, col: col, sheet: sh, approx: best.score < 0.99, score: best.score,
    where: T('شيت {s} · عمود «{c}»{h}', 'sheet {s} · column "{c}"{h}', {s: sh.name, c: col.name, h: col.filled ? T(' (السطر {r} فيه عناوين الأعمدة)', ' (row {r} holds the headers)', {r: sh.headerRow}) : ''}),
    values: col.samples, filled: col.filled, total: col.total};

  if (!col.total){
    out.status = 'empty';
    out.why = T('العمود «{c}» موجود، فقط الجدول تحته لا يوجد فيه سطور بيانات.', 'The column "{c}" exists, but the table under it has no data rows.', {c: col.name});
    return out;
  }
  if (!col.filled){
    out.status = 'empty';
    out.why = T('العمود «{c}» موجود في شيت {s}، فقط كل خلاياه فاضية (0 من {n} سطر).', 'The column "{c}" exists in sheet {s}, but every cell is empty (0 of {n} rows).', {c: col.name, s: sh.name, n: col.total});
    return out;
  }
  if (col.filled < col.total){
    const missing = [];
    sh.data.forEach(d => {
      const v = String((d.cells || [])[col.i] == null ? '' : (d.cells || [])[col.i]).trim();
      if (v === '' && missing.length < 12) missing.push(d.rowNo);
    });
    out.status = 'partial';
    out.missingRows = missing;
    out.why = T('العمود موجود، فقط فيه {e} سطر فاضي من {t} (السطور: {r}).', 'The column exists, but {e} of {t} rows are empty (rows: {r}).', {e: col.total - col.filled, t: col.total, r: missing.join(T('، ', ', ')) + ((col.total - col.filled) > missing.length ? '...' : '')});
    if (req.op) applyConstraint(out, columnNumbers(sh, col));
    return out;
  }

  out.status = 'ok';
  if (req.op) applyConstraint(out, columnNumbers(sh, col));
  return out;
}

function columnNumbers(sh, col){
  const out = [];
  let textCount = 0, textSample = '';
  sh.data.forEach(d => {
    const v = String((d.cells || {})[col.i] == null ? '' : (d.cells || {})[col.i]).trim();
    if (v === '') return;
    const n = numStrict(v);
    if (n != null) out.push({row: d.rowNo, n: n});
    else { textCount++; if (!textSample) textSample = v; }
  });
  out.textCount = textCount;
  out.textSample = textSample;
  return out;
}

function applyConstraint(out, nums){
  const req = out.req;
  if (nums.textCount > nums.length){
    out.status = 'notEval';
    out.condOk = false;
    out.why = T('الشرط رقمي، والعمود الذي طابقته فيه نص غير أرقام{e}، فلم أتمكن من تقييم الشرط بدل أن أخمّن.', 'The condition is numeric but the matched column holds text{e}, so the condition was not evaluated rather than guessed.', {e: nums.textSample ? T(' (مثال: «' + nums.textSample + '»)', ' (example: "' + nums.textSample + '")') : ''});
    return;
  }
  if (!nums.length){
    out.status = 'notEval';
    out.why = T('الشرط الذي كتبته على أرقام، والعمود هذا غير فيه أرقام أقدر أقيّمها.', 'Your condition is numeric, and this column has no numbers I can evaluate.');
    return;
  }
  const bad = nums.filter(x => {
    if (req.op === '>') return !(x.n > req.a);
    if (req.op === '<') return !(x.n < req.a);
    if (req.op === '=') return Math.abs(x.n - req.a) > 0.0001;
    if (req.op === 'between') return !(x.n >= req.a && x.n <= req.b);
    return false;
  });
  const opTxt = req.op === 'between' ? T('بين {a} و {b}', 'between {a} and {b}', {a: req.a, b: req.b}) : (req.op + ' ' + req.a);
  if (bad.length){
    out.status = 'range';
    out.why = T('{b} قيمة من {n} غير مطابقة للشرط ({op}) — مثلًا السطر {r} = {v}{r2}.', '{b} of {n} values are outside the condition ({op}) — for example row {r} = {v}{r2}.', {b: bad.length, n: nums.length, op: opTxt, r: bad[0].row, v: bad[0].n, r2: bad.length > 1 ? T('، والسطر ' + bad[1].row + ' = ' + bad[1].n, ', and row ' + bad[1].row + ' = ' + bad[1].n) : ''});
    out.badRows = bad.slice(0, 10).map(x => x.row);
  } else {
    out.condOk = true;
  }
}

/* ---------- شاشة الملف ---------- */
function renderFileScreen(){
  const f = S.file;
  if (!f) return;
  const totalRows = f.sheets.reduce((a, s) => a + s.rows, 0);
  const totalCols = f.sheets.reduce((a, s) => a + s.cols.length, 0);
  const reqs = S.reqs;
  const evaluated = reqs.map(r => evalRequirement(r, f.sheets));
  S.fileReport = evaluated;
  const ok = evaluated.filter(r => r.status === 'ok').length;
  const bad = evaluated.filter(r => r.status === 'missing' || r.status === 'empty' || r.status === 'range').length;
  const part = evaluated.filter(r => r.status === 'partial').length;
  const skip = evaluated.filter(r => r.status === 'notEval').length;

  $('fileStats').innerHTML =
      '<div class="stat"><div class="k">' + esc(T('الشيتات', 'Sheets')) + '</div><div class="v num">' + f.sheets.length + '</div></div>'
    + '<div class="stat"><div class="k">' + esc(T('السطور', 'Rows')) + '</div><div class="v num">' + totalRows + '</div></div>'
    + '<div class="stat green"><div class="k">' + esc(T('متطلبات موجودة', 'Found')) + '</div><div class="v num">' + ok + '</div></div>'
    + '<div class="stat amber"><div class="k">' + esc(T('ناقصة جزئيًا', 'Partly missing')) + '</div><div class="v num">' + part + '</div></div>'
    + '<div class="stat red"><div class="k">' + esc(T('ناقصة', 'Missing')) + '</div><div class="v num">' + bad + '</div></div>';
  $('fileKind').textContent = fileKindLabel(f.kind, f.sheets.length);

  const sheetBlocks = f.sheets.map(sh =>
      '<div class="sblock">'
    + '<div class="srow"><b>' + esc(sh.name) + '</b>'
    + '<span class="muted">' + esc(T(plCount(sh.rows, 'سطر واحد', 'سطرين', 'سطور', 'سطر'), pl(sh.rows, 'one row', 'rows'))) + ' · ' + esc(T(plCount(sh.cols.length, 'عمود واحد', 'عمودين', 'أعمدة', 'عمود'), pl(sh.cols.length, 'one column', 'columns'))) + ' · ' + esc(T('العناوين في السطر {r}', 'headers on row {r}', {r: sh.headerRow})) + '</span></div>'
    + '<div class="chips">' + sh.cols.map(c => '<span class="colchip">' + esc(c.name) + (c.filled < c.total ? ' <i>(' + c.filled + '/' + c.total + ')</i>' : '') + '</span>').join('') + '</div>'
    + '<div class="muted" style="font-size:12.5px;margin-top:6px">' + esc(guessPurpose(sh)) + '</div>'
    + '</div>').join('');

  $('fileSummary').innerHTML =
      '<div class="muted" style="font-size:13px;margin:6px 0 10px">' + esc(T('الملف: ', 'File: ')) + '<b>' + esc(f.name) + '</b> — ' + esc(fileKindLabel(f.kind, f.sheets.length))
    + ' · ' + esc(T(plCount(totalRows, 'سطر واحد', 'سطرين', 'سطور', 'سطر'), pl(totalRows, 'one row', 'rows'))) + ' · ' + esc(T(plCount(totalCols, 'عمود واحد', 'عمودين', 'أعمدة', 'عمود'), pl(totalCols, 'one column', 'columns'))) + '</div>'
    + sheetBlocks;

  if (!reqs.length){
    $('reqCount').textContent = T('لا يوجد متطلبات', 'No requirements');
    $('reqReport').innerHTML = '<div class="note" style="margin:12px 16px 16px"><div>ℹ</div><div>' + esc(T('مكتبتش متطلبات. ارجع لخطوة الملف واكتب ما تدور عليه، سطر لكل شيء، وبعدها اضغط «افحص المتطلبات».', 'You wrote no requirements. Go back to the file step, write what you are looking for one per line, then press "Check requirements".')) + '</div></div>';
    setSteps();
    return;
  }

  $('reqCount').textContent = T(plCount(reqs.length, 'متطلب واحد', 'متطلبين', 'متطلبات', 'متطلب'), pl(reqs.length, 'one requirement', 'requirements'))
    + ' — ' + T('{ok} موجود، {p} ناقص جزئيًا، {b} ناقص', '{ok} found, {p} partly missing, {b} missing', {ok: ok, p: part, b: bad})
    + (skip ? T('، {s} غير متقيّم', ', {s} not evaluated', {s: skip}) : '');
  $('reqReport').innerHTML = evaluated.map(reqCard).join('');
  setSteps();
}

function reqCard(r){
  const st = r.status;
  const cls = (st === 'ok') ? 'ok' : (st === 'partial' || st === 'notEval') ? 'warn' : 'bad';
  const ico = (st === 'ok') ? '✓' : (st === 'partial') ? '!' : (st === 'notEval') ? '?' : '×';
  const label = {ok: T('موجود', 'Found'), partial: T('ناقص جزئيًا', 'Partly missing'), empty: T('موجود فقط فاضي', 'Present but empty'), missing: T('غير موجود', 'Missing'), range: T('قيم برا الشرط', 'Values outside the condition'), notEval: T('غير متقيّم', 'Not evaluated')}[st] || st;
  let body = '';
  if (r.where) body += '<div class="why"><b>' + esc(T('أين:', 'Where:')) + '</b> ' + esc(r.where) + '</div>';
  if (r.values && r.values.length) body += '<div class="why"><b>' + esc(T('القيم:', 'Values:')) + '</b> ' + esc(r.values.slice(0, 4).join(' · ')) + (r.values.length > 4 ? ' …' : '') + '</div>';
  if (r.why) body += '<div class="why">' + esc(r.why) + '</div>';
  if (r.condOk) body += '<div class="fix">' + esc(T('كل القيم مطابقة للشرط التي كتبته.', 'Every value meets your condition.')) + '</div>';
  if (r.status === 'range' && r.badRows) body += '<div class="fix">' + esc(T('السطور ما را الشرط: {r}.', 'Rows outside the condition: {r}.', {r: r.badRows.join(T('، ', ', '))})) + '</div>';
  if (r.status === 'ok' && !r.why && !r.condOk) body += '<div class="fix">' + esc(T('موجود في كل السطور.', 'Present on every row.')) + '</div>';
  return '<div class="issue ' + (cls === 'ok' ? 'okcard' : cls) + '">'
    + '<div class="ico">' + ico + '</div>'
    + '<div class="body"><div class="t">' + esc(r.req.text) + ' <span class="chip ' + (cls === 'ok' ? 'ok' : cls === 'warn' ? 'warn' : 'bad') + '">' + label + '</span>'
    + (r.approx ? '<span class="chip pchip">' + esc(T('مطابقة تقريبية ', 'Approximate match ')) + Math.round(r.score * 100) + '%</span>' : '') + '</div>'
    + body + '</div></div>';
}

/* ---------- تحميل ملف في وضع المتطلبات ---------- */
async function loadFileForReqs(fileList){
  const files = Array.prototype.slice.call(fileList || []);
  if (!files.length) return;
  const f = files[0];
  $('loadErr').textContent = '';
  const ext = (String(f.name || '').split('.').pop() || '').toLowerCase();
  if (ext === 'pdf'){
    $('loadErr').textContent = T('ملفات PDF غير مدعومة حتى الآن في الأداة. حوّل الملف لـ Excel أو CSV، أو استخدم وضع فحص الفواتير للملفات التي عندك.', 'PDF files are not supported yet. Convert the file to Excel or CSV, or use the invoice mode for the files you have.');
    return;
  }
  if (['xlsx', 'xls', 'csv'].indexOf(ext) < 0){
    $('loadErr').textContent = T('الملف لازم يكون xlsx أو xls أو csv أو xml أو json.', 'The file must be xlsx, xls, csv, xml or json.');
    return;
  }
  const wb = await readWorkbook(f);
  if (!wb || wb.error){ $('loadErr').textContent = (wb && wb.error) || T('غير قادر أقرا الملف.', 'I cannot read this file.'); return; }
  const sheets = [];
  wb.sheets.forEach(sh => { const a = analyzeSheet(sh.name, sh.rows); if (a) sheets.push(a); });
  if (!sheets.length){
    $('loadErr').textContent = T('لا يوجد جدول مفهوم في الملف هذا (لا يوجد صف عناوين وسطور بيانات تحته).', 'No readable table in this file (no header row with data under it).');
    return;
  }
  S.file = {name: wb.name || f.name, kind: ext, sheets: sheets};
  if (files.length > 1) $('loadErr').textContent = T('اتفحص أول ملف فقط ({n}). لو تريد ملف آخر، ارفعه لوحده.', 'Only the first file was checked ({n}). For another file, upload it on its own.', {n: wb.name || f.name});
  S.reqs = parseReqs($('reqBox').value);
  renderFileScreen();
  go('file');
}

/* ---------- تبديل الوضع ---------- */
function setModeCopy(){
  const au = S.mode === 'auto';
  const fm = S.mode === 'file', cm = S.mode === 'co', im = S.mode === 'invoice', bm = S.mode === 'bud', am = S.mode === 'any', sm = S.mode === 'sav';
  document.body.classList.toggle('autoMode', au);
  if (au) showAutoNotice(null);
  const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
  show('profCard', im && !au); show('checksCard', im && !au); show('samplesRow', im && !au);
  show('budTabCard', bm);
  show('reqCard', fm); show('fileHelpCard', fm);
  show('coHelpCard', cm); show('coSampleRow', cm);
  $$('#modeSeg .psegbtn').forEach(b => b.classList.toggle('on', b.dataset.m === S.mode));
  const mc = $('modeChip');
  if (mc){
    /* اسم الشريحة من خريطة واحدة لكل الأوضاع — أي وضع جديد يتضاف هنا مرة واحدة. */
    const CHIP = {
      auto: ['تلقائي', 'Automatic'],
      invoice: ['فحص فواتير', 'Invoice check'],
      file: ['فحص ملف مقابل متطلباتك', 'File vs your requirements'],
      co: ['تحليل ملف شركة', 'Company file analysis'],
      bud: ['التكلفة ودراسة الجدوى', 'Cost and feasibility'],
      any: ['تحليل أي ملف', 'Any file analysis'],
      inventory: ['المخزون والأصناف', 'Inventory and items'],
      returns: ['المرتجعات', 'Returns'],
      purchases: ['المشتريات', 'Purchases'],
      ship: ['سجل الشحنات', 'Shipments log'],
      parties: ['العملاء والموردون', 'Customers and suppliers'],
      expenses: ['المصروفات والإيرادات الأخرى', 'Expenses and other income'],
      profit: ['تكلفة وصافي ربح لكل صنف', 'Cost and net profit per item'],
      reports: ['التقارير', 'Reports'],
      debts: ['دفتر الديون', 'Debt ledger'],
      docs: ['مستندات الشركة والعقود', 'Company documents and contracts'],
      prices: ['مراقبة الأسعار', 'Price watch'],
      reorder: ['نقطة إعادة الطلب', 'Reorder point'],
      cash: ['التدفق النقدي المتوقع', 'Projected cash flow'],
      approvals: ['سجل الاعتماد', 'Approval log'],
      landed: ['التكلفة الواقعة والهامش', 'Landed cost and margin'],
      cashier: ['ورق الكاشير', 'Cashier sheets'],
      projects: ['المشاريع', 'Projects'],
      month: ['تقرير مالي شهري', 'Monthly financial report']
    };
    const pair = CHIP[S.mode] || CHIP.invoice;
    mc.textContent = T(pair[0], pair[1]);
    mc.className = 'chip info';
  }
  if (S.mode === 'freight' || S.mode === 'hs'){
    const isFr = S.mode === 'freight';
    ['samplesRow','profCard','checksCard','reqCard','fileHelpCard','coHelpCard','budTabCard','coSampleRow'].forEach(id => { const e5 = $(id); if (e5) e5.classList.add('hidden'); });
    const mc5 = $('modeChip');
    if (mc5){ mc5.textContent = isFr ? T('فواتير الشحن', 'Freight invoices') : T('اقتراح كود HS', 'HS code suggestion'); mc5.className = 'chip info'; }
    const mn5 = $('modeNote');
    if (mn5) mn5.textContent = isFr
      ? T('وضع فواتير الشحن: فاتورة الناقل مقابل ورقة الأسعار المتفق عليها، بأي عملة. الفرق بيتسمى «للمراجعة» غير مسترد.', 'Freight mode: the carrier invoice against the agreed rate sheet, in any currency. Every difference is “to review”, not a refund.')
      : T('وضع اقتراح كود HS: اقتراح من جدول تعريفة رسمي مع لينك المصدر — اقتراح غير تصنيف معتمد، وغير بديل عن مخلّص جمركي.', 'HS suggestion mode: a suggestion from an official tariff with its source link — not an approved classification, and not a substitute for a customs broker.');
    return;
  }
  if (S.mode === 'sav'){
    /* وضع حصيلة: حساب فقط، لا يوجد ملف ولا تعيين أعمدة */
    ['samplesRow','profCard','checksCard','reqCard','fileHelpCard','coHelpCard','budTabCard'].forEach(id => { const e3 = $(id); if (e3) e3.classList.add('hidden'); });
    const mc3 = $('modeChip'); if (mc3){ mc3.textContent = T('حصيلة — عائد الادخار', 'Haseela — savings yield'); mc3.className = 'chip info'; }
    const mn3 = $('modeNote'); if (mn3) mn3.textContent = T('وضع حصيلة: اكتب المبلغ والنسبة والمدة، وتشوف العائد الشهري والربع سنوي والسنوي وإجمالي المدة — بأي عملة، من غير ملف.', 'Haseela mode: enter the amount, the rate and the term to see monthly, quarterly, yearly and total yield, in any currency, with no file.');
    if (typeof renderSavings === 'function') renderSavings();
    return;
  }
  if (S.mode === 'score'){
    /* وضع تقدير: حاسبة نسبة عامة — لا يوجد ملف، ولا يوجد أي علاقة بالتحليل المالي */
    ['samplesRow','profCard','checksCard','reqCard','fileHelpCard','coHelpCard','budTabCard'].forEach(id => { const e4 = $(id); if (e4) e4.classList.add('hidden'); });
    const mc4 = $('modeChip'); if (mc4){ mc4.textContent = T('تقدير — حاسبة نسبة', 'Taqdeer — percentage calculator'); mc4.className = 'chip info'; }
    const mn4 = $('modeNote'); if (mn4) mn4.textContent = T('وضع تقدير: حاسبة نسبة مئوية لأي درجات — غير تحليل مالي. اكتب مجموعك والنهاية العظمى، وكام درجة ناقصة لنسبة معينة.', 'Taqdeer mode: a percentage calculator for any marks — not financial analysis. Enter your total and the maximum, and see the marks missing for a target percentage.');
    if (typeof renderScore === 'function') renderScore();
    applyModeMeta();
    return;
  }
  if (S.mode === 'month'){
    const mc2 = $('modeChip'); if (mc2) mc2.textContent = T('تقرير مالي شهري', 'Monthly financial report');
    const ut2 = $('uploadTitle'); if (ut2) ut2.textContent = T('ارفع ملف الشهر', 'Upload the month file');
    const us2 = $('uploadSub'); if (us2) us2.textContent = T('ملف xlsx أو csv فيه تاريخ ومبلغ. ارفع ملف الشهر الذي فات معاه لو تريد مقارنة.', 'An xlsx or csv with a date and an amount. Add last month\'s file too if you want the comparison.');
    const dt2 = $('dropTitle'); if (dt2) dt2.textContent = T('اسحب ملف الشهر هنا', 'Drop the month file here');
    const ds2 = $('dropSub'); if (ds2) ds2.textContent = T('xlsx / xls / csv / xml / json · يُقرأ في المتصفح فقط', 'xlsx / xls / csv / xml / json · read in the browser only');
    ['samplesRow','profCard','checksCard','reqCard','fileHelpCard','coHelpCard','budTabCard'].forEach(id => { const e2 = $(id); if (e2) e2.classList.add('hidden'); });
    const mn2 = $('modeNote'); if (mn2) mn2.textContent = T('الوضع السادس: تقرير مالي شهري — ارفع ملف الشهر، والتقرير يطلع من أرقامك مع مقارنة بالشهر السابق.', 'Sixth mode: monthly financial report — upload the month file and the report is built from your numbers, compared with last month.');
    /* نصوص وضع الشهر اتظبطت فوق؛ من غير الخروج هنا كانت بتتبدّل بنصوص وضع الفواتير. */
    return;
  }
  const ut = $('uploadTitle'), us = $('uploadSub'), dt = $('dropTitle'), ds = $('dropSub');
  if (ut) ut.textContent = au ? T('ارفع الملف', 'Upload the file')
    : am ? T('ارفع أي ملف جدول', 'Upload any table file')
    : bm ? T('ارفع ملف المصنع أو الإنتاج', 'Upload the factory or production file')
    : cm ? T('ارفع ملف الشركة', 'Upload the company file')
    : (fm ? T('ارفع الملف الذي تريد فحصه', 'Upload the file you want to check') : T('ارفع ملفات الفواتير', 'Upload your invoices'));
  if (us) us.textContent = au
    ? T('أي ملف Excel أو CSV — والأداة تعرف نوعه وتظهر النتيجة فورًا.',
        'Any Excel or CSV file — the tool works out what it is and gives you the result straight away.')
    : am
    ? T('أي جدول xlsx / xls / csv، بأي أعمدة. الأداة تقرأ ما فيه، وتخبرك بما فيه، وتطلعلك خطة عمل من أرقامه.',
        'Any xlsx / xls / csv table, whatever its columns. It reads what is in the file, tells you what it holds, and gives you a plan built from its numbers.')
    : bm
    ? T('ملف واحد (xlsx / xls / csv) فيه أصناف وكميات وأسعار وتكلفة الوحدة. الأداة تحسب تكلفة الوحدة وربحها ونقطة التعادل لكل منتج، وبنفس شكل التقرير.',
        'One file (xlsx / xls / csv) with items, quantities, prices and unit cost. It works out unit cost, contribution and break-even per product, in the same report style.')
    : cm
    ? T('ملف واحد في المرة (xlsx / xls / csv). الأداة تحلله: العجز والزيادة، التسعير، الموازنة، وأخطاء البيانات — وكل حكم جنبه كيف اتحسب.',
        'One file at a time (xlsx / xls / csv). It analyses shortages and surpluses, pricing, budget and data errors, and shows how every finding was calculated.')
    : (fm
      ? T('ملف واحد في المرة. الأداة تخبرك ما هذا الملف؟، وما الموجود فيه وما الناقص ولماذا.',
          'One file at a time. It tells you what the file is, what it has, what is missing and why.')
      : T('ملف أو أكثر، أو ملف فيه شيت لكل فاتورة. الأداة تفحص الأكواد والبيانات والحسابات، وتُخرج ورقة مراجعة تطبعها PDF.',
          'One file or more, or one file with a sheet per invoice. It checks codes, data and totals, and produces a review sheet you can print.'));
  if (dt) dt.textContent = au ? T('اسحب الملف هنا', 'Drop the file here')
    : am ? T('اسحب أي ملف هنا', 'Drop any file here')
    : bm ? T('اسحب ملف المصنع هنا', 'Drop the factory file here')
    : cm ? T('اسحب ملف الشركة هنا', 'Drop the company file here')
    : (fm ? T('اسحب الملف هنا', 'Drop the file here') : T('اسحب ملفات الفواتير هنا', 'Drop your invoices here'));
  if (ds) ds.textContent = au ? T('xlsx / xls / csv · يُقرأ في المتصفح فقط', 'xlsx / xls / csv · read in the browser only') : cm ? T('Excel أو CSV — xlsx / xls / csv · ملف واحد', 'Excel or CSV — xlsx / xls / csv · one file')
    : (fm ? T('Excel أو CSV — xlsx / xls / csv', 'Excel or CSV — xlsx / xls / csv')
      : T('Excel أو CSV — xlsx / xls / csv · أكثر من ملف مرة واحدة', 'Excel or CSV — xlsx / xls / csv · several files at once'));
  const mn = $('modeNote');
  if (mn) mn.textContent = au
    ? T('الوضع التلقائي: ارفع الملف والأداة تختار. الاختيار اليدوي أدناه إن أردت التحكم بنفسك.',
        'Automatic: upload and the tool picks. Pick manually below if you want control.')
    : am
    ? T('الوضع الخامس: أي ملف — تحليل لأي جدول وخطة عمل من أرقامه، من غير تعيين أعمدة.',
        'Fifth mode: any file — an analysis of any table and a plan built from its numbers, with no column mapping.')
    : bm
    ? T('الوضع الرابع: التكلفة ودراسة الجدوى — من ملف مصنع أو من أرقامك، وتقرير واحد بنفس الشكل.',
        'Fourth mode: cost and feasibility — from a factory file or from your own numbers, one report in the same style.')
    : cm
    ? T('الوضع الثالث: تحليل ملف شركة — جرد وتسعير وموازنة وأخطاء بيانات، وخطط مكتوبة لكل مشكلة.',
        'Third mode: company file analysis — stock counts, pricing, budget and data errors, with a written plan for each problem.')
    : (fm
      ? T('اكتب متطلباتك سطر لكل شيء، ارفع الملف، والأداة تخبرك ما هذا الملف؟، وما الموجود وما الناقص ولماذا.',
          'Write your requirements one per line, upload the file, and it tells you what the file is, what it has, what is missing and why.')
      : T('الوضع الأصلي: فحص فاتورة أو دفعة فواتير بالفحوص التسعة والعشرين، مع معايير الفحص وورقة المراجعة.',
          'The original mode: check one invoice or a batch, with the country profile and the review sheet.'));
}

function setMode(m){
  S.modeSet = true;
  S.mode = (m === 'file' || m === 'co' || m === 'bud' || m === 'any' || m === 'auto' || m === 'invoice' || m === 'month' || m === 'sav' || m === 'score' || m === 'freight' || m === 'hs' || m === 'ship' || m === 'parties' || m === 'expenses' || m === 'profit' || m === 'purchases' || m === 'inventory' || m === 'debts' || m === 'docs' || m === 'prices' || m === 'reorder' || m === 'cash' || m === 'approvals' || m === 'landed' || m === 'returns' || m === 'cashier' || m === 'reports' || m === 'projects' || m === 'match') ? m : 'auto';
  setModeCopy();
  setSteps();
  var _screenFor = { sav: 'sav', score: 'score', freight: 'freight', hs: 'hs', ship: 'ship', parties: 'parties', expenses: 'expenses', profit: 'profit', purchases: 'purchases', inventory: 'inventory', debts: 'debts', docs: 'docs', prices: 'prices', reorder: 'reorder', cash: 'cash', approvals: 'approvals', landed: 'landed', returns: 'returns', cashier: 'cashier', reports: 'reports', projects: 'projects', match: 'match' };
  go(_screenFor[S.mode] || 'upload');
}

/* ============================================================
   الوضع الثالث: تحليل ملف شركة — جرد / تسعير / موازنة / أخطاء
   كل حكم يُحسب من الخلايا. التي لم تُحسب يُقال إنه لم تُحسب.
   ============================================================ */

const CO_ROLES = [
  {k:'name',   label:'اسم الصنف',          en:'Item name',        hint:'مثل ما هو مكتوب في الملف', enHint:'as written in the file'},
  {k:'code',   label:'كود الصنف',          en:'Item code',        hint:'بيمنع خلط الأصناف التي اسمها متشابه', enHint:'stops look-alike items from being mixed'},
  {k:'date',   label:'تاريخ الجرد',        en:'Count date',       hint:'من غيره لا يوجد تتبع من جرد للتاني', enHint:'without it there is no count-to-count trend'},
  {k:'rec',    label:'الكمية المسجلة',     en:'Recorded qty',     hint:'رصيد الدفاتر / النظام', enHint:'book / system balance'},
  {k:'cnt',    label:'الكمية المعدودة',    en:'Counted qty',      hint:'التي اتعدّ في الجرد الفعلي', enHint:'what the physical count found'},
  {k:'cost',   label:'تكلفة الوحدة',       en:'Unit cost',        hint:'بتحوّل العجز لأموال', enHint:'turns the shortage into money'},
  {k:'price',  label:'سعر البيع',          en:'Selling price',    hint:'لفحص البيع تحت التكلفة', enHint:'to check selling below cost'},
  {k:'budget', label:'الموازنة (المخطط)',  en:'Budget (plan)',    hint:'للقسم التي جنبه الفعلي', enHint:'paired with actual'},
  {k:'actual', label:'الفعلي (المصروف)',   en:'Actual (spent)',   hint:'للفرق عن الموازنة', enHint:'for the gap against budget'},
  {k:'cat',    label:'التصنيف',            en:'Category',         hint:'لتجميع العجز بالفئة', enHint:'to group the shortage by category'},
  {k:'loc',    label:'الموقع / المخزن',    en:'Location / store', hint:'لتجميع العجز بالمكان', enHint:'to group the shortage by place'}
];

const CO_KW = {
  name:   ['اسم الصنف','اسم المنتج','الصنف','المنتج','البند','البيان','الوصف','item name','item','product','description'],
  code:   ['كود الصنف','كود المنتج','الكود','كود','رمز','باركود','sku','item code','code','barcode'],
  date:   ['تاريخ الجرد','تاريخ العد','تاريخ','يوم الجرد','الشهر','date','period'],
  rec:    ['الكمية المسجلة','الكمية الدفترية','رصيد النظام','رصيد الدفاتر','المسجل','الدفتري','system qty','recorded','book qty','رصيد'],
  cnt:    ['الكمية المعدودة','العدد الفعلي','الجرد الفعلي','المعدود','الفعلي بالعد','counted','physical','count'],
  cost:   ['تكلفة الوحدة','تكلفة الشراء','التكلفة','تكلفة','cost','unit cost'],
  price:  ['سعر البيع','سعر الوحدة','سعر','price','selling price','unit price'],
  budget: ['الموازنة','الميزانية','المخطط','المستهدف','budget','plan','target'],
  actual: ['الفعلي','المصروف','المنفق','actual','spent','expense'],
  cat:    ['التصنيف','الفئة','المجموعة','النوع','category','group','type'],
  loc:    ['الموقع','المخزن','الفرع','المستودع','location','warehouse','store','branch']
};

function coRoleScore(headNorm, k){
  const kws = CO_KW[k] || [];
  let best = 0;
  for (let i = 0; i < kws.length; i++){
    const w = normTxt(kws[i]);
    if (!w) continue;
    let sc = 0;
    if (headNorm === w) sc = 100 + w.length;
    else if (headNorm.indexOf(w) >= 0) sc = 50 + w.length;
    else if (w.indexOf(headNorm) >= 0 && headNorm.length >= 3) sc = 20 + headNorm.length;
    if (sc > best) best = sc;
  }
  return best;
}

function coAutoMap(headers){
  const hn = headers.map(h => normTxt(h));
  const cand = [];
  CO_ROLES.forEach(r => {
    hn.forEach((h, i) => {
      const sc = coRoleScore(h, r.k);
      if (sc > 0) cand.push({k: r.k, i: i, sc: sc});
    });
  });
  cand.sort((a, b) => b.sc - a.sc);
  const map = {}, usedCol = {};
  cand.forEach(c => {
    if (map[c.k] !== undefined) return;
    if (usedCol[c.i]) return;
    map[c.k] = c.i;
    usedCol[c.i] = 1;
  });
  return map;
}

const LS_COMAP = 'invoiceCheck.comap.v1';
function coSaveMap(sig, map){
  try {
    const all = JSON.parse(localStorage.getItem(LS_COMAP) || '{}');
    all[sig] = map;
    localStorage.setItem(LS_COMAP, JSON.stringify(all));
  } catch(e){}
}
function coLoadMap(sig){
  try {
    const all = JSON.parse(localStorage.getItem(LS_COMAP) || '{}');
    const m = all[sig];
    if (!m || typeof m !== 'object') return null;
    return m;
  } catch(e){ return null; }
}

/* ---------- قيم وأرقام وتواريخ ---------- */
function coVal(v){
  if (v == null) return null;
  const s = toLatinDigits(String(v)).trim();
  if (!s) return null;
  const strict = numStrict(s);
  if (strict != null) return strict;
  const m = s.match(/^[^0-9\-+]*([\-+]?[0-9][0-9,]*(?:\.[0-9]+)?)[^0-9]*$/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ''));
  return isNaN(n) ? null : n;
}

function coDate(v){
  if (v == null) return null;
  let s = toLatinDigits(String(v)).trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if (m) return coDateParts(+m[1], +m[2], +m[3], false);
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
  if (m){
    let a = +m[1], b = +m[2], y = +m[3];
    if (y < 100) y += 2000;
    if (a > 12 && b <= 12) return coDateParts(y, b, a, false);
    if (b > 12 && a <= 12) return coDateParts(y, a, b, false);
    return coDateParts(y, b, a, true);   // يوم/شهر هو الغالب في الملفات هذه
  }
  m = s.match(/^(\d{1,2})\s+([A-Za-z\u0600-\u06FF]+)\s+(\d{4})/);
  if (m) return null;   // أسماء شهور: منخذهاش لكي منخمنش
  if (/^\d{5}(\.\d+)?$/.test(s)){
    const n = parseFloat(s);
    if (n > 20000 && n < 80000){
      const d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
      return coDateParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), false);
    }
  }
  return null;
}
function coDateParts(y, mo, d, ambiguous){
  if (!(y > 1900 && y < 2200) || !(mo >= 1 && mo <= 12) || !(d >= 1 && d <= 31)) return null;
  const t = Date.UTC(y, mo - 1, d);
  const key = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  return {key: key, t: t, y: y, mo: mo, d: d, ambiguous: !!ambiguous};
}

/* ---------- تحميل ملف الوضع الثالث ---------- */
async function loadCoFile(files){
  $('loadErr').textContent = '';
  const f = files[0];
  if (!f) return;
  if (files.length > 1) $('loadErr').textContent = T('الوضع هذا بيحلل ملف واحد. هحلل أول ملف ({n}).', 'This mode analyses one file. Analysing the first one ({n}).', {n: f.name});
  const wb = await readWorkbook(f);
  if (!wb || wb.error){ $('loadErr').textContent = (wb && wb.error) || T('غير قادر أقرا الملف.', 'I cannot read this file.'); return; }
  const sheets = [];
  wb.sheets.forEach(sh => { const a = analyzeSheet(sh.name, sh.rows); if (a) sheets.push(a); });
  if (!sheets.length){
    $('loadErr').textContent = T('لا يوجد جدول مفهوم في الملف هذا (لا يوجد صف عناوين وسطور بيانات تحته).', 'No readable table in this file (no header row with data under it).');
    return;
  }
  S.co = {name: wb.name || f.name, kind: (String(f.name).split('.').pop() || '').toLowerCase(), sheets: sheets, idx: 0, map: {}, remembered: false, res: null};
  coPickSheet(0);
  go('co-map');
}

function coPickSheet(i){
  const co = S.co;
  if (!co) return;
  co.idx = i;
  const sh = co.sheets[i];
  const sig = 'co:' + signature(sh.headers);
  const saved = coLoadMap(sig);
  if (saved && Object.keys(saved).length){ co.map = {}; Object.keys(saved).forEach(k => { co.map[k] = saved[k]; }); co.remembered = true; }
  else { co.map = coAutoMap(sh.headers); co.remembered = false; }
  co.res = null;
}

function renderCoMap(){
  const co = S.co;
  if (!co) return;
  const sh = co.sheets[co.idx];
  $('coMapFile').textContent = co.name + ' — ' + sh.name;
  $('coMapMeta').textContent = sh.rows + ' سطر بيانات · ' + sh.headers.length + ' عمود · العناوين في السطر ' + sh.headerRow;
  const sel = $('coSheetSel');
  sel.innerHTML = co.sheets.map((s, i) => '<option value="' + i + '"' + (i === co.idx ? ' selected' : '') + '>' + esc(s.name) + ' (' + s.rows + ' سطر)</option>').join('');
  sel.onchange = () => { coPickSheet(Number(sel.value)); renderCoMap(); };
  $('coMapRemembered').textContent = co.remembered
    ? T('استخدمت تعيين الأعمدة الذي حفظته سابقًا لنفس العناوين — عدّله إن احتجت.', 'Reused the column mapping you saved before for the same headers — change it if needed.')
    : T('خمّنت التعيين من العناوين. راجع كل خانة وصحّحها لو غلط.', 'I guessed the mapping from the headers. Check every field and correct it if it is wrong.');

  const be = $('budFileExtra'); if (be) be.classList.toggle('hidden', S.mode !== 'bud');
  if (S.mode === 'bud' && typeof budLoadFileExtras === 'function') budLoadFileExtras();
  const br = $('btnCoRun'); if (br) br.textContent = S.mode === 'bud' ? T('احسب التكلفة', 'Work out the cost') : T('حلّل الملف', 'Analyse the file');
  const grid = $('coMapGrid');
  grid.innerHTML = CO_ROLES.map(r => {
    const cur = co.map[r.k];
    const opts = ['<option value="">— ' + esc(T('غير في الملف', 'not in the file')) + ' —</option>'].concat(sh.headers.map((h, i) =>
      '<option value="' + i + '"' + (cur != null && Number(cur) === i ? ' selected' : '') + '>' + esc(h) + '</option>')).join('');
    return '<div class="mapf"><label for="cm_' + r.k + '">' + esc(T(r.label, r.en)) + '</label>'
      + '<select id="cm_' + r.k + '" data-f="' + r.k + '" class="' + (cur != null ? 'ok' : '') + '">' + opts + '</select>'
      + (r.hint ? '<div class="hint">' + esc(T(r.hint, r.enHint)) + '</div>' : '') + '</div>';
  }).join('');
  grid.querySelectorAll('select').forEach(s => {
    s.onchange = () => {
      const k = s.dataset.f;
      co.map[k] = s.value === '' ? '' : Number(s.value);
      s.classList.toggle('ok', s.value !== '');
      coCheckMap();
    };
  });
  coCheckMap();
}

function coCheckMap(){
  const co = S.co;
  if (!co) return;
  const m = co.map || {};
  const has = k => m[k] !== '' && m[k] != null;
  const notes = [];
  if (S.mode === 'bud'){
    if (!has('price')) notes.push(T('حدد عمود سعر البيع — من غيره لا يوجد ربح للوحدة.', 'Pick the selling price column — without it there is no profit per unit.'));
    if (!has('cost')) notes.push(T('حدد عمود تكلفة الوحدة — من غيره لا يوجد تكلفة تتحسب.', 'Pick the unit cost column — without it there is no cost to work out.'));
    if (!has('rec') && !has('cnt')) notes.push(T('حدد عمود الكمية — من غيره لا يوجد حجم يتحسب عليه.', 'Pick the quantity column — without it there is no volume to work on.'));
    const errB = $('coMapErr');
    errB.textContent = notes.join(' ');
    const okB = has('price') && has('cost') && (has('rec') || has('cnt'));
    errB.style.color = okB ? 'var(--ink2)' : 'var(--amber)';
    $('btnCoRun').disabled = !okB;
    $('btnCoRun').style.opacity = okB ? 1 : .55;
    return;
  }
  if (!has('name') && !has('code')) notes.push(T('حدد عمود اسم الصنف أو كوده — من غيرهم لا يوجد تحليل أصناف.', 'Pick the item name or code column — without one there is no item analysis.'));
  if (!has('rec') || !has('cnt')) notes.push(T('يحتاج الكمية المسجلة والمعدودة لحساب العجز والزيادة. ومن دونهما سيفحص التسعير والموازنة فقط.', 'Recorded and counted quantities are needed for shortages. Without them only pricing and budget are checked.'));
  if (!has('cost') && !has('price')) notes.push(T('لا يوجد تكلفة ولا سعر — العجز سيُحسب بالوحدات فقط من غير أموال.', 'No cost and no price — the shortage will be counted in units only, without money.'));
  if (!has('date')) notes.push(T('لا يوجد تاريخ جرد — لا يوجد تتبع من جرد للتاني.', 'No count date — no count-to-count trend.'));
  const err = $('coMapErr');
  err.textContent = notes.join(' ');
  err.style.color = (has('name') || has('code')) ? 'var(--amber)' : 'var(--red)';
  const ok = has('name') || has('code');
  $('btnCoRun').disabled = !ok;
  $('btnCoRun').style.opacity = ok ? 1 : .55;
}

/* ---------- الحساب ---------- */
function coRows(){
  const co = S.co, sh = co.sheets[co.idx], m = co.map || {};
  const cell = (d, k) => {
    const i = m[k];
    if (i == null || i === '') return '';
    const v = (d.cells || [])[i];
    return v == null ? '' : String(v).trim();
  };
  return sh.data.map(d => {
    const o = {
      rowNo: d.rowNo, name: cell(d, 'name'), code: cell(d, 'code'), cat: cell(d, 'cat'), loc: cell(d, 'loc'),
      dateRaw: cell(d, 'date'), rec: coVal(cell(d, 'rec')), cnt: coVal(cell(d, 'cnt')),
      cost: coVal(cell(d, 'cost')), price: coVal(cell(d, 'price')),
      budget: coVal(cell(d, 'budget')), actual: coVal(cell(d, 'actual'))
    };
    const dt = coDate(o.dateRaw);
    o.date = dt ? dt.key : ''; o.dateT = dt ? dt.t : 0; o.dateAmbig = dt ? dt.ambiguous : false;
    o.item = normTxt(o.code || '') || normTxt(o.name || '') || ('#' + o.rowNo);
    o.label = o.name || o.code || ('سطر ' + o.rowNo);
    return o;
  });
}

function coUniq(arr){
  const seen = {}, out = [];
  arr.forEach(r => { if (!seen[r.item]){ seen[r.item] = 1; out.push(r); } });
  return out;
}
function coSum(arr, f){ let s = 0; arr.forEach(x => { const v = f(x); if (v != null && !isNaN(v)) s += v; }); return s; }

function coAnalyze(){
  const co = S.co, m = co.map || {};
  const has = k => m[k] !== '' && m[k] != null;
  const rows = coRows();
  const R = { n: rows.length, rows: rows, notes: [], findings: [], acts: [], dates: [], basis: 'none' };

  const canQty = has('rec') && has('cnt');
  const unitOf = r => (r.cost != null && r.cost > 0) ? r.cost : ((r.price != null && r.price > 0) ? r.price : null);
  R.basis = has('cost') ? 'cost' : (has('price') ? 'price' : 'none');

  /* العجز والزيادة */
  const shortRows = [], surRows = [];
  if (canQty){
    rows.forEach(r => {
      if (r.rec == null || r.cnt == null) return;
      const d = r.rec - r.cnt;
      r.diff = d;
      const u = unitOf(r);
      r.unit = u;
      r.val = u == null ? null : Math.abs(d) * u;
      if (d > 0) shortRows.push(r);
      else if (d < 0) surRows.push(r);
    });
  }
  R.canQty = canQty;
  R.shortRows = shortRows; R.surRows = surRows;
  R.shortU = coSum(shortRows, r => r.diff);
  R.shortV = coSum(shortRows, r => r.val);
  R.surU = coSum(surRows, r => -r.diff);
  R.surV = coSum(surRows, r => r.val);

  /* حسب تاريخ الجرد */
  const byDate = {};
  if (canQty){
    rows.forEach(r => {
      if (r.rec == null || r.cnt == null) return;
      const k = r.date || '—';
      if (!byDate[k]) byDate[k] = {key: k, t: r.dateT || 0, label: r.date || 'من غير تاريخ', n: 0, shortU: 0, shortV: 0, surU: 0, surV: 0, items: {}, amb: false};
      const g = byDate[k];
      g.n++;
      if (r.dateAmbig) g.amb = true;
      if (r.diff > 0){ g.shortU += r.diff; g.shortV += (r.val || 0); g.items[r.item] = 1; }
      else if (r.diff < 0){ g.surU += -r.diff; g.surV += (r.val || 0); }
    });
  }
  R.dates = Object.keys(byDate).map(k => byDate[k]).sort((a, b) => a.t - b.t);

  /* الأصناف المتكررة */
  const byItem = {};
  if (canQty){
    shortRows.forEach(r => {
      const k = r.item;
      if (!byItem[k]) byItem[k] = {item: k, label: r.label, code: r.code, times: {}, units: 0, value: 0, rows: [], dates: {}};
      const g = byItem[k];
      g.times[r.date || ('row' + r.rowNo)] = 1;
      g.units += r.diff;
      g.value += (r.val || 0);
      if (g.rows.length < 20) g.rows.push(r.rowNo);
      if (r.date) g.dates[r.date] = 1;
    });
  }
  R.repeat = Object.keys(byItem).map(k => byItem[k]).map(g => {
    g.timesN = Object.keys(g.times).length;
    g.datesN = Object.keys(g.dates).length;
    return g;
  }).filter(g => g.timesN > 1).sort((a, b) => (b.datesN - a.datesN) || (b.value - a.value) || (b.units - a.units));
  R.itemsShort = Object.keys(byItem).length;
  R.topItems = Object.keys(byItem).map(k => byItem[k]).sort((a, b) => (b.value - a.value) || (b.units - a.units)).slice(0, 8);

  /* التركيز */
  const conc = (field, list) => {
    const g = {};
    list.forEach(r => {
      const k = String(r[field] || '').trim() || '—';
      if (!g[k]) g[k] = {key: k, units: 0, value: 0, n: 0};
      g[k].units += r.diff; g[k].value += (r.val || 0); g[k].n++;
    });
    const arr = Object.keys(g).map(k => g[k]).sort((a, b) => (b.value - a.value) || (b.units - a.units));
    arr.forEach(x => { x.share = R.shortV > 0 ? (x.value / R.shortV * 100) : 0; });
    return arr;
  };
  R.byCat = has('cat') ? conc('cat', shortRows) : null;
  R.byLoc = has('loc') ? conc('loc', shortRows) : null;

  /* التسعير */
  R.canPrice = has('price');
  R.below = [];
  R.margins = [];
  if (R.canPrice){
    rows.forEach(r => {
      if (r.price == null || r.price <= 0) return;
      if (r.cost != null && r.cost > 0){
        const mg = (r.price - r.cost) / r.price;
        r.margin = mg;
        R.margins.push(r);
        if (r.price < r.cost) R.below.push(r);
      }
    });
  }
  const bi = {};
  R.below.forEach(r => { if (!bi[r.item]) bi[r.item] = r; });
  R.belowItems = Object.keys(bi).map(k => bi[k]).sort((a, b) => a.margin - b.margin);
  R.avgMargin = R.margins.length ? R.margins.reduce((a, r) => a + r.margin, 0) / R.margins.length : null;
  R.lowMargin = coUniq(R.margins.slice().sort((a, b) => a.margin - b.margin)).slice(0, 5);
  const priceGroups = {};
  if (R.canPrice){
    rows.forEach(r => {
      if (r.price == null || r.price <= 0) return;
      if (!priceGroups[r.item]) priceGroups[r.item] = {item: r.item, label: r.label, min: r.price, max: r.price, rowMin: r.rowNo, rowMax: r.rowNo, n: 0};
      const g = priceGroups[r.item];
      g.n++;
      if (r.price < g.min){ g.min = r.price; g.rowMin = r.rowNo; }
      if (r.price > g.max){ g.max = r.price; g.rowMax = r.rowNo; }
    });
  }
  R.priceJumps = Object.keys(priceGroups).map(k => priceGroups[k])
    .filter(g => g.n > 1 && g.min > 0 && (g.max / g.min) >= 1.2)
    .map(g => { g.ratio = g.max / g.min; g.pct = (g.ratio - 1) * 100; return g; })
    .sort((a, b) => b.ratio - a.ratio);

  /* الموازنة */
  R.canBudget = has('budget') && has('actual');
  R.bRows = [];
  if (R.canBudget){
    rows.forEach(r => {
      if (r.budget == null && r.actual == null) return;
      const b = r.budget == null ? 0 : r.budget;
      const a = r.actual == null ? 0 : r.actual;
      r.bDiff = a - b;
      R.bRows.push(r);
    });
  }
  R.bBudget = coSum(R.bRows, r => r.budget == null ? 0 : r.budget);
  R.bActual = coSum(R.bRows, r => r.actual == null ? 0 : r.actual);
  R.bDiff = R.bActual - R.bBudget;
  R.bOver = R.bRows.filter(r => r.bDiff > 0).sort((a, b) => b.bDiff - a.bDiff);
  R.bUnder = R.bRows.filter(r => r.bDiff < 0);
  R.bTop = R.bOver.slice(0, 5);
  R.bTopSum = coSum(R.bTop, r => r.bDiff);
  R.bOverSum = coSum(R.bOver, r => r.bDiff);
  R.bTopShare = R.bOverSum > 0 ? (R.bTopSum / R.bOverSum * 100) : 0;

  /* أخطاء البيانات */
  const errs = {dupes: [], blank: [], neg: [], dates: [], mismatch: [], badDate: []};
  const keySeen = {};
  rows.forEach(r => {
    if (!r.name && !r.code) errs.blank.push(r);
    else if (has('rec') && r.rec == null) errs.blank.push(r);
    else if (has('cnt') && r.cnt == null) errs.blank.push(r);
    if ((r.rec != null && r.rec < 0) || (r.cnt != null && r.cnt < 0)) errs.neg.push(r);
    if (r.dateRaw && !r.date) errs.badDate.push(r);
    if (r.code || r.name){
      const k = r.item + '|' + (r.date || '');
      if (keySeen[k]) errs.dupes.push(r);
      else keySeen[k] = 1;
    }
  });
  if (has('date')){
    let prev = null;
    rows.forEach(r => {
      if (!r.dateT) return;
      if (prev != null && r.dateT < prev) errs.dates.push(r);
      prev = r.dateT;
    });
  }
  if (has('code') && has('name')){
    const codeNames = {};
    rows.forEach(r => {
      if (!r.code || !r.name) return;
      if (!codeNames[r.code]) codeNames[r.code] = {};
      codeNames[r.code][normTxt(r.name)] = r.name;
    });
    Object.keys(codeNames).forEach(c => {
      const names = Object.keys(codeNames[c]);
      if (names.length > 1) errs.mismatch.push({code: c, names: names.map(k => codeNames[c][k])});
    });
  }
  R.errs = errs;

  /* التي ماتحسبش */
  if (!canQty) R.notes.push(T('قسم العجز والزيادة ماتحسبش: لازم عمود الكمية المسجلة وعمود الكمية المعدودة.', 'The shortage section was not computed: it needs both the recorded and the counted quantity columns.'));
  if (canQty && !has('date')) R.notes.push(T('لا يوجد عمود تاريخ جرد، فلا يوجد تتبع من أول جرد لآخره ولا مقارنة بين الجردات.', 'There is no count date column, so there is no trend from the first count to the last, and no comparison between counts.'));
  if (canQty && R.basis === 'none') R.notes.push(T('العجز اتعدّ بالوحدات فقط: لا يوجد عمود تكلفة ولا سعر يتحوّل بيه لأموال.', 'The shortage is counted in units only: there is no cost or price column to turn it into money.'));
  if (canQty && R.basis === 'price') R.notes.push(T('حُسبت قيمة العجز بسعر البيع (لا يوجد عمود تكلفة) — وهذه قيمة بيع لا تكلفة.', 'The shortage value used the selling price (no cost column) — that is a sales value, not a cost.'));
  if (!R.canPrice) R.notes.push(T('فحص التسعير ماتحسبش: لا يوجد عمود سعر بيع.', 'Pricing was not checked: there is no selling price column.'));
  if (R.canPrice && !has('cost')) R.notes.push(T('الهامش والبيع تحت التكلفة ماتحسبوش: لا يوجد عمود تكلفة.', 'Margin and selling below cost were not computed: there is no cost column.'));
  if (!R.canBudget) R.notes.push(T('قسم الموازنة ماتحسبش: لازم عمود الموازنة وعمود الفعلي مع بعض.', 'The budget section was not computed: it needs the budget and actual columns together.'));
  if (!has('cat')) R.notes.push(T('تجميع العجز بالتصنيف ماتحسبش: لا يوجد عمود تصنيف.', 'Grouping the shortage by category was not computed: there is no category column.'));
  if (!has('loc')) R.notes.push(T('تجميع العجز بالموقع ماتحسبش: لا يوجد عمود موقع أو مخزن.', 'Grouping the shortage by location was not computed: there is no location or store column.'));

  return R;
}

/* ---------- الأحكام ---------- */
const coNF = n => money(n, 0);
const coMF = n => money(n, 2);

function coRowTable(headers, body){
  return '<div class="table-wrap"><table class="mini"><thead><tr>' + headers.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

function coFindings(R){
  const F = [];
  const add = (sev, sec, title, rule, html, rows) => {
    F.push({id: 'f' + (F.length + 1), sev: sev, sec: sec, title: title, rule: rule, html: html, rows: rows || []});
  };
  const topShare = (R.topItems.length && R.shortV > 0) ? (R.topItems[0].value / R.shortV * 100) : 0;
  const H_ITEM = T('الصنف', 'Item'), H_CODE = T('الكود', 'Code'), H_UNITS = T('وحدات', 'Units'), H_VAL = T('القيمة', 'Value'), H_COUNTS = T('عدد الجردات', 'Counts');

  if (R.canQty && R.shortU > 0){
    const body = R.topItems.slice(0, 6).map(it =>
      '<tr><td>' + esc(it.label) + '</td><td>' + (it.code ? esc(it.code) : '—') + '</td><td>' + coNF(it.units) + '</td><td>' + coMF(it.value) + '</td><td>' + it.timesN + '</td></tr>').join('');
    add('high', 'short',
      R.basis !== 'none'
        ? T('إجمالي العجز {u} وحدة بقيمة {v}', 'Total shortage {u} units, worth {v}', {u: coNF(R.shortU), v: coMF(R.shortV)})
        : T('إجمالي العجز {u} وحدة', 'Total shortage {u} units', {u: coNF(R.shortU)}),
      T('الحكم: مجموع (الكمية المسجلة − الكمية المعدودة) لكل سطر فيه فرق موجب. المصدر: {n} سطر في الملف.',
        'Rule: sum of (recorded − counted) for every row with a positive difference. Source: {n} rows in the file.', {n: R.shortRows.length}),
      coRowTable([H_ITEM, H_CODE, T('وحدات ناقصة', 'Short units'), H_VAL, H_COUNTS], body) +
      '<div class="cfoot">' + T('أعلى صنف بيمثل {p}% من قيمة العجز.', 'The top item accounts for {p}% of the shortage value.', {p: coMF(topShare)}) + '</div>',
      R.shortRows.map(r => r.rowNo));
  }

  if (R.canQty && R.dates.length > 1){
    const maxV = Math.max.apply(null, R.dates.map(d => d.shortV).concat([1]));
    const bars = R.dates.map(d =>
      '<div class="cobar"><span class="lbl">' + esc(d.label) + '</span><span class="track"><span class="fill" style="width:' + Math.max(2, Math.round(d.shortV / maxV * 100)) + '%"></span></span><span class="val">' + coMF(d.shortV) + '</span></div>').join('');
    const first = R.dates[0], last = R.dates[R.dates.length - 1];
    const up = last.shortV > first.shortV, down = last.shortV < first.shortV;
    add('med', 'short',
      T('العجز من أول جرد لآخر جرد: {d}', 'Shortage from the first count to the last: {d}', {d: up ? T('زاد', 'up') : (down ? T('قل', 'down') : T('فضل مثل ما هو', 'flat'))}),
      T('الحكم: قيمة العجز لكل تاريخ جرد على حدة، مرتبة بالتاريخ. المقارنة بين أول جرد ({a}) وآخر جرد ({b}).',
        'Rule: shortage value per count date, sorted by date. Comparison between the first count ({a}) and the last ({b}).', {a: first.label, b: last.label}),
      bars + '<div class="cfoot">' + T('أول جرد: {a} · آخر جرد: {b} · فرق {c}.', 'First count: {a} · last count: {b} · change {c}.', {a: coMF(first.shortV), b: coMF(last.shortV), c: coMF(last.shortV - first.shortV)}) + '</div>',
      []);
  }

  if (R.repeat.length){
    const body = R.repeat.slice(0, 8).map(g =>
      '<tr><td>' + esc(g.label) + '</td><td>' + (g.code ? esc(g.code) : '—') + '</td><td>' + g.datesN + '</td><td>' + coNF(g.units) + '</td><td>' + coMF(g.value) + '</td></tr>').join('');
    add('high', 'short',
      T('{n} صنف اتكرر عجزهم في أكثر من جرد', '{n} items were short in more than one count', {n: R.repeat.length}),
      T('الحكم: نفس الصنف (بالكود لو موجود، وإلا بالاسم) طلع عليه عجز في أكثر من تاريخ جرد.',
        'Rule: the same item (by code when present, otherwise by name) was short on more than one count date.'),
      coRowTable([H_ITEM, H_CODE, T('جردات', 'Counts'), H_UNITS, H_VAL], body), []);
  }

  if (R.canQty && R.surU > 0){
    const body = R.surRows.slice(0, 8).map(r =>
      '<tr><td>' + r.rowNo + '</td><td>' + esc(r.label) + '</td><td>' + coNF(-r.diff) + '</td><td>' + (r.val != null ? coMF(r.val) : '—') + '</td></tr>').join('');
    add('med', 'short',
      T('زيادة في العدّ {u} وحدة في {n} سطر', 'Surplus of {u} units across {n} rows', {u: coNF(R.surU), n: R.surRows.length}),
      T('الحكم: الكمية المعدودة أكبر من المسجلة. أي إما استلام غير مسجل، أو خطأ في العدّ أو التسجيل.',
        'Rule: counted quantity is higher than recorded. That means either an unrecorded receipt, or a counting/recording error.'),
      coRowTable([T('السطر', 'Row'), H_ITEM, T('زيادة', 'Surplus'), H_VAL], body), R.surRows.map(r => r.rowNo));
  }

  const concBlock = (title, arr, rule) => {
    if (!arr || !arr.length) return;
    const body = arr.slice(0, 6).map(g =>
      '<tr><td>' + esc(g.key) + '</td><td>' + coNF(g.units) + '</td><td>' + coMF(g.value) + '</td><td>' + coMF(g.share) + '%</td></tr>').join('');
    add(arr[0].share >= 35 ? 'med' : 'low', 'conc', title, rule,
      coRowTable([T('المجموعة', 'Group'), H_UNITS, H_VAL, T('نسبة من العجز', 'Share of shortage')], body), []);
  };
  concBlock(
    R.byCat && R.byCat[0] ? T('العجز مركّز في: {k}', 'Shortage concentrated in: {k}', {k: R.byCat[0].key}) : '',
    R.byCat,
    T('الحكم: تجميع قيمة العجز على عمود التصنيف مثل ما هو في الملف.', 'Rule: shortage value grouped by the category column as it is in the file.'));
  concBlock(
    R.byLoc && R.byLoc[0] ? T('العجز مركّز في: {k}', 'Shortage concentrated in: {k}', {k: R.byLoc[0].key}) : '',
    R.byLoc,
    T('الحكم: تجميع قيمة العجز على عمود الموقع / المخزن مثل ما هو في الملف.', 'Rule: shortage value grouped by the location / store column as it is in the file.'));

  if (R.below.length){
    const body = R.belowItems.slice(0, 10).map(r =>
      '<tr><td>' + r.rowNo + '</td><td>' + esc(r.label) + '</td><td>' + coMF(r.price) + '</td><td>' + coMF(r.cost) + '</td><td>' + coMF(r.margin * 100) + '%</td></tr>').join('');
    add('high', 'price',
      T('{n} أصناف تُباع تحت التكلفة', '{n} items are sold below cost', {n: R.belowItems.length}),
      T('الحكم: سعر البيع أقل من تكلفة الوحدة في نفس السطر.', 'Rule: selling price is below unit cost on the same row.'),
      coRowTable([T('السطر', 'Row'), H_ITEM, T('سعر البيع', 'Price'), T('التكلفة', 'Cost'), T('الهامش', 'Margin')], body),
      R.below.map(r => r.rowNo));
  }

  if (R.priceJumps.length){
    const body = R.priceJumps.slice(0, 8).map(g =>
      '<tr><td>' + esc(g.label) + '</td><td>' + coMF(g.min) + '</td><td>' + coMF(g.max) + '</td><td>' + coMF(g.pct) + '%</td></tr>').join('');
    add('med', 'price',
      T('{n} أصناف سعرها اتغير بشكل حاد', '{n} items changed price sharply', {n: R.priceJumps.length}),
      T('الحكم: نفس الصنف لماذا أكثر من سعر في الملف، والفرق بين أقل سعر وأعلى سعر 20% أو أكثر.',
        'Rule: the same item has more than one price in the file, and the gap between its lowest and highest price is 20% or more.'),
      coRowTable([H_ITEM, T('أقل سعر', 'Lowest'), T('أعلى سعر', 'Highest'), T('الفرق', 'Gap')], body), []);
  }

  if (R.avgMargin != null && R.margins.length){
    add(R.avgMargin < 0 ? 'high' : 'low', 'price',
      T('متوسط الهامش {m}% على {n} سطر فيه سعر وتكلفة', 'Average margin {m}% across {n} rows with price and cost', {m: coMF(R.avgMargin * 100), n: R.margins.length}),
      T('الحكم: متوسط (سعر البيع − التكلفة) ÷ سعر البيع لكل سطر فيه السعر والتكلفة. هذا متوسط بسيط لسطور الملف، غير متوسط للسوق.',
        'Rule: average of (price − cost) ÷ price for every row with both. A simple average of the rows in this file, not a market average.'),
      R.lowMargin.map(r => '<div class="cfoot">' + T('أقل هامش: {n} — {m}% (سطر {r})', 'Lowest margin: {n} — {m}% (row {r})', {n: esc(r.label), m: coMF(r.margin * 100), r: r.rowNo}) + '</div>').join(''), []);
  }

  if (R.canBudget && R.bDiff > 0){
    const body = R.bTop.map(r =>
      '<tr><td>' + r.rowNo + '</td><td>' + esc(r.label) + '</td><td>' + coMF(r.budget) + '</td><td>' + coMF(r.actual) + '</td><td>' + coMF(r.bDiff) + '</td></tr>').join('');
    add(R.bTopShare >= 50 ? 'high' : 'med', 'budget',
      T('عجز في الموازنة {v}', 'Budget overspend of {v}', {v: coMF(R.bDiff)}),
      T('الحكم: مجموع (الفعلي − الموازنة) لكل سطر، والمصروف فوق المخطط. الموازنة الكلية {b} والفعلي {a}.',
        'Rule: sum of (actual − budget) per row where spending exceeded the plan. Total budget {b}, actual {a}.', {b: coMF(R.bBudget), a: coMF(R.bActual)}),
      coRowTable([T('السطر', 'Row'), T('البند', 'Line'), T('الموازنة', 'Budget'), T('الفعلي', 'Actual'), T('الفرق', 'Gap')], body) +
      '<div class="cfoot">' + T('أعلى {n} سطر بيمثلوا {p}% من إجمالي الزيادة ({s}). وفيه {u} سطر مصروفه أقل من الموازنة.',
        'The top {n} lines account for {p}% of the total overspend ({s}). {u} lines came in under budget.', {n: R.bTop.length, p: coMF(R.bTopShare), s: coMF(R.bOverSum), u: R.bUnder.length}) + '</div>',
      R.bOver.map(r => r.rowNo));
  } else if (R.canBudget && R.bDiff <= 0 && R.bRows.length){
    add('low', 'budget', T('لا يوجد عجز في الموازنة', 'No budget overspend'),
      T('الحكم: مجموع الفعلي ({a}) أقل من أو يساوي مجموع الموازنة ({b}).', 'Rule: total actual ({a}) is at or below total budget ({b}).', {a: coMF(R.bActual), b: coMF(R.bBudget)}), '', []);
  }

  const E = R.errs;
  if (E.dupes.length){
    add('low', 'data', T('{n} سطر مكرر', '{n} duplicate rows', {n: E.dupes.length}),
      T('الحكم: نفس الصنف (أو نفس الكود) في نفس تاريخ الجرد ظهر في أكثر من سطر.', 'Rule: the same item (or code) on the same count date appears on more than one row.'),
      '<div class="cfoot">' + T('السطور: {r}', 'Rows: {r}', {r: E.dupes.slice(0, 12).map(r => r.rowNo).join(', ') + (E.dupes.length > 12 ? '…' : '')}) + '</div>', E.dupes.map(r => r.rowNo));
  }
  if (E.blank.length){
    add('low', 'data', T('{n} سطر ناقص بيانات', '{n} rows with missing data', {n: E.blank.length}),
      T('الحكم: سطر لا يوجد فيه اسم ولا كود صنف، أو الكمية التي عليها الحساب فارغة.', 'Rule: a row with no item name or code, or an empty quantity that a calculation depends on.'),
      '<div class="cfoot">' + T('السطور: {r}', 'Rows: {r}', {r: E.blank.slice(0, 12).map(r => r.rowNo).join(', ') + (E.blank.length > 12 ? '…' : '')}) + '</div>', E.blank.map(r => r.rowNo));
  }
  if (E.neg.length){
    add('low', 'data', T('{n} سطر بكمية سالبة', '{n} rows with a negative quantity', {n: E.neg.length}),
      T('الحكم: الكمية المسجلة أو المعدودة فيها رقم أقل من صفر.', 'Rule: the recorded or counted quantity is below zero.'),
      '<div class="cfoot">' + T('السطور: {r}', 'Rows: {r}', {r: E.neg.slice(0, 12).map(r => r.rowNo).join(', ')}) + '</div>', E.neg.map(r => r.rowNo));
  }
  if (E.badDate.length){
    add('low', 'data', T('{n} سطر تاريخه غير مفهوم', '{n} rows with an unreadable date', {n: E.badDate.length}),
      T('الحكم: الخانة فيها قيمة لكن غير قادر أقراها كتاريخ، فالسطر هذا غير داخل في التتبع بالتاريخ.', 'Rule: the cell has a value that cannot be read as a date, so that row is left out of the date trend.'),
      '<div class="cfoot">' + T('السطور: {r}', 'Rows: {r}', {r: E.badDate.slice(0, 12).map(r => r.rowNo + ' («' + (r.dateRaw || '') + '»)').join(', ')}) + '</div>', E.badDate.map(r => r.rowNo));
  }
  if (E.dates.length){
    add('low', 'data', T('{n} سطر تاريخه غير في ترتيبه', '{n} rows are out of date order', {n: E.dates.length}),
      T('الحكم: تاريخ السطر أقدم مما قبله في الملف. غير غلط بالضرورة، فقط ممكن يلخبط أي مقارنة بالترتيب.', 'Rule: a row date is older than the one before it. Not necessarily wrong, but it can confuse any order-based comparison.'),
      '<div class="cfoot">' + T('السطور: {r}', 'Rows: {r}', {r: E.dates.slice(0, 12).map(r => r.rowNo).join(', ')}) + '</div>', E.dates.map(r => r.rowNo));
  }
  if (E.mismatch.length){
    add('med', 'data', T('{n} كود بأكثر من اسم', '{n} codes with more than one name', {n: E.mismatch.length}),
      T('الحكم: نفس الكود ظهر باسم صنف مختلف. واحد منهم غالبًا غلط، وممكن يخلي العجز يتوزع على صنفين.', 'Rule: the same code appears under a different item name. One of them is probably wrong, and it can split the shortage across two items.'),
      E.mismatch.slice(0, 6).map(m => '<div class="cfoot">' + T('الكود {c}: {n}', 'Code {c}: {n}', {c: esc(m.code), n: m.names.map(nm => '«' + esc(nm) + '»').join(' / ')}) + '</div>').join(''), []);
  }
  return F;
}

/* ---------- التقرير ---------- */
function coRun(){
  const co = S.co;
  if (!co) return;
  if (S.mode === 'bud'){ budFromFile(); return; }
  const sh = co.sheets[co.idx];
  const R = coAnalyze();
  R.findings = coFindings(R);
  R.plans = coPlans(R);
  R.method = coMethod(R);
  R.ambig = R.rows.some(r => r.dateAmbig);
  co.res = R;
  coSaveMap('co:' + signature(sh.headers), co.map);
  renderCo();
  go('co');
}

function coSummary(R){
  const P = [];
  const dates = R.dates.filter(d => d.key !== '—');
  P.push(dates.length > 1
    ? T('الملف فيه {n} سطر على {c} جرد من {a} لـ{b}.', 'The file has {n} rows across {c} counts, from {a} to {b}.', {n: coNF(R.n), c: dates.length, a: dates[0].label, b: dates[dates.length - 1].label})
    : T('الملف فيه {n} سطر{when}.', 'The file has {n} rows{when}.', {n: coNF(R.n), when: dates.length === 1 ? T(' في جرد ' + dates[0].label, ' in the count of ' + dates[0].label) : ''}));
  if (R.canQty){
    if (R.shortU > 0){
      P.push(R.basis !== 'none'
        ? T('إجمالي العجز {u} وحدة بقيمة {v} في {n} سطر.', 'Total shortage is {u} units, worth {v}, across {n} rows.', {u: coNF(R.shortU), v: coMF(R.shortV), n: R.shortRows.length})
        : T('إجمالي العجز {u} وحدة في {n} سطر.', 'Total shortage is {u} units across {n} rows.', {u: coNF(R.shortU), n: R.shortRows.length}));
      if (R.topItems.length) P.push(T('أكبر صنف ناقص هو «{n}» بـ{u} وحدة{v}.', 'The largest short item is "{n}", {u} units{v}.', {n: R.topItems[0].label, u: coNF(R.topItems[0].units), v: R.basis !== 'none' ? ' (' + coMF(R.topItems[0].value) + ')' : ''}));
      if (R.repeat.length) P.push(T('{n} صنف عجزهم متكرر في أكثر من جرد، وهذا هو الذي يستحق المراجعة أولًا.', '{n} items were short in more than one count, and that is what deserves attention first.', {n: R.repeat.length}));
      if (R.dates.length > 1){
        const f = R.dates[0], l = R.dates[R.dates.length - 1];
        P.push(T('قيمة العجز {d} من {a} لـ{b}.', 'Shortage value went {d} from {a} to {b}.', {d: l.shortV > f.shortV ? T('زادت', 'up') : (l.shortV < f.shortV ? T('قلت', 'down') : T('فضلت مثل ما هي', 'flat')), a: coMF(f.shortV), b: coMF(l.shortV)}));
      }
    } else {
      P.push(T('لا يوجد فرق بين الكمية المسجلة والمعدودة في أي سطر.', 'Recorded and counted quantities match on every row.'));
    }
    if (R.surU > 0) P.push(T('وفيه زيادة في العدّ {u} وحدة في {n} سطر.', 'There is also a surplus of {u} units across {n} rows.', {u: coNF(R.surU), n: R.surRows.length}));
  }
  if (R.belowItems.length) P.push(T('{n} صنف سعر بيعه أقل من تكلفته.', '{n} items are priced below cost.', {n: R.belowItems.length}));
  if (R.avgMargin != null) P.push(T('متوسط الهامش على السطور التي فيها سعر وتكلفة {m}%.', 'Average margin on rows with price and cost is {m}%.', {m: coMF(R.avgMargin * 100)}));
  if (R.canBudget){
    if (R.bDiff > 0) P.push(T('المصروف فوق الموازنة بـ{v}، وأكبر {n} بند بيمثلوا {p}% من الزيادة.', 'Spending is over budget by {v}, and the top {n} lines account for {p}% of it.', {v: coMF(R.bDiff), n: R.bTop.length, p: coMF(R.bTopShare)}));
    else if (R.bRows.length) P.push(T('المصروف في حدود الموازنة (فرق {v}).', 'Spending is within budget (difference {v}).', {v: coMF(R.bDiff)}));
  }
  const errN = R.errs.dupes.length + R.errs.blank.length + R.errs.neg.length + R.errs.badDate.length + R.errs.mismatch.length + R.errs.dates.length;
  if (errN) P.push(T('وفيه {n} أمور في الملف نفسه تحتاج تنظيفًا (تكرار، خانة فاضية، كمية سالبة، تاريخ غير مفهوم) — مذكورة تحت.', 'There are also {n} issues in the file itself that need cleaning (duplicates, blank cells, negative quantities, unreadable dates) — listed below.', {n: errN}));
  return P.join(' ');
}

const CO_SEC_LABEL = () => ({short: T('العجز والزيادة', 'Shortages and surpluses'), conc: T('التركيز', 'Concentration'), price: T('التسعير', 'Pricing'), budget: T('الموازنة', 'Budget'), data: T('أخطاء البيانات', 'Data errors')});
const CO_SEV_LABEL = () => ({high: T('خطورة عالية', 'High'), med: T('متوسط', 'Medium'), low: T('بسيط', 'Low')});

function renderCo(){
  const co = S.co, R = co && co.res;
  if (!R) return;
  const sh = co.sheets[co.idx];
  const chip = $('coChip');
  if (chip){
    const bad = (R.canQty && R.shortU > 0) || R.belowItems.length || (R.canBudget && R.bDiff > 0);
    chip.textContent = bad ? T('توجد مشاكل تحتاج مراجعة', 'Has issues to review') : T('لا توجد مشاكل محسوبة', 'No computed issues');
    chip.className = 'chip ' + (bad ? 'warn' : 'info');
  }
  const h = [];
  h.push('<div class="cohead"><div class="cot">' + esc(T('تحليل ملف شركة', 'Company file analysis')) + '</div>'
    + '<div class="cosub">' + esc(co.name) + ' — ' + esc(T('شيت «{s}»', 'sheet "{s}"', {s: sh.name})) + '</div>'
    + '<div class="cosub2">' + esc(T('{n} سطر · {c} جرد · كل الأرقام من الملف نفسه', '{n} rows · {c} counts · every number comes from the file itself', {n: coNF(R.n), c: (R.dates.filter(d => d.key !== '—').length || '—')})) + '</div></div>');

  const tiles = [
    [T('سطور الملف', 'Rows'), coNF(R.n)],
    [T('جردات', 'Counts'), R.dates.filter(d => d.key !== '—').length || '—'],
    [T('وحدات ناقصة', 'Units short'), R.canQty ? coNF(R.shortU) : '—'],
    [T('قيمة العجز', 'Shortage value'), R.canQty ? (R.basis !== 'none' ? coMF(R.shortV) : T('بالوحدات فقط', 'units only')) : '—'],
    [T('عجز الموازنة', 'Budget overspend'), R.canBudget ? coMF(R.bDiff) : '—']
  ];
  h.push('<div class="co-stats">' + tiles.map(t => '<div class="co-stat"><div class="k">' + t[0] + '</div><div class="v">' + t[1] + '</div></div>').join('') + '</div>');

  h.push('<div class="coproblem"><span class="lbl">' + esc(T('المشكلة', 'The problem')) + '</span> ' + esc(coProblem(R)) + '</div>');
  h.push('<h3 class="pt">' + esc(T('الخلاصة', 'Summary')) + '</h3><p class="cosum">' + esc(coSummary(R)) + '</p>');
  const others = co.sheets.filter((s, i) => i !== co.idx).map(s => '«' + s.name + '»');
  if (others.length) h.push('<div class="cfoot">' + esc(T('الملف فيه شيتات أخرى: {l} — للتحليل الخاصة بها ارجع لـ«الأعمدة» واختر الشيت.', 'The file has other sheets: {l} — to analyse them, go back to "Columns" and pick the sheet.', {l: others.join(', ')})) + '</div>');

  const secLabel = CO_SEC_LABEL(), sevLabel = CO_SEV_LABEL();
  ['short', 'conc', 'price', 'budget', 'data'].forEach(sec => {
    const list = R.findings.filter(f => f.sec === sec);
    if (!list.length) return;
    h.push('<h3 class="pt">' + esc(secLabel[sec]) + '</h3>');
    list.forEach(f => {
      h.push('<div class="cofind ' + f.sev + '" id="' + f.id + '">'
        + '<div class="h"><span class="t">' + esc(f.title) + '</span><span class="sev ' + f.sev + '">' + sevLabel[f.sev] + '</span></div>'
        + '<div class="rule">' + esc(f.rule) + '</div>' + f.html + '</div>');
    });
  });

  h.push('<h3 class="pt">' + esc(T('الخطة — مقسومة على ما تعالجه', 'The plan — split by what it treats')) + '</h3>');
  (R.plans || []).forEach(p => {
    h.push('<div class="cplan"><div class="cph">' + esc(p.title) + '</div><div class="cpw">' + esc(p.why) + '</div>');
    h.push('<ol class="coacts">' + p.steps.map(s => '<li><div class="at">' + esc(s.t) + '</div>'
      + '<div class="am">' + esc(T('مين: {w} · تقيس بعدها: {m}', 'Who: {w} · Measure next: {m}', {w: s.who, m: s.m})) + '</div></li>').join('') + '</ol>');
    h.push('</div>');
  });
  h.push('<h3 class="pt">' + esc(T('طريقة الشغل — كيف يتقسم العمل', 'How the work is split')) + '</h3>');
  h.push('<ol class="coacts">' + (R.method || []).map(s => '<li><div class="at">' + esc(s.t) + '</div>'
    + '<div class="am">' + esc(s.who) + '</div></li>').join('') + '</ol>');

  if (R.notes.length || R.ambig){
    h.push('<h3 class="pt">' + esc(T('ما لا يُحتسب ولماذا', 'Not computed, and why')) + '</h3><ul class="conotes">'
      + R.notes.map(n => '<li>' + esc(n) + '</li>').join('')
      + (R.ambig ? '<li>' + esc(T('التواريخ التي شكلها يوم/شهر اتقريت على إنها يوم/شهر. لو ملفك شهر/يوم، رتّب التواريخ في الملف أو اكتبها سنة-شهر-يوم.', 'Dates written day/month were read as day/month. If your file is month/day, sort the dates or write them as year-month-day.')) + '</li>' : '')
      + '</ul>');
  }

  h.push('<div class="corule">' + esc(T('لا يوجد مقارنة بشركات أخرى، ولا متوسط صناعة، ولا نسبة من عندنا: كل رقم فوق تُحسب من سطور ملفك، وكل حكم مكتوب جنبه كيف اتُّخذ. الحاجات التي الملف لا تحتوي على بياناتها مكتوبة فوق إنها غير محسوبة. الأداة لا تعرف سبب العجز من الملف لوحده — تخبرك أين وكام، والسبب انت التي تسجله.',
    'No comparison with other companies, no industry average, no figure of our own: every number above is computed from your rows, and every finding shows how it was reached. Anything the file has no data for is listed above as not computed. The tool cannot know the cause of a shortage from the file alone — it tells you where and how much; you record the cause.')) + '</div>');
  $('coPaper').innerHTML = h.join('');
}

/* ---------- الخطط الثلاث وطريقة الشغل ---------- */
function coProblem(R){
  const bits = [];
  if (R.canQty && R.shortU > 0){
    const n = R.repeat.length;
    bits.push(T('عجز في المخزون {u} وحدة{v}{rep}', 'A stock shortage of {u} units{v}{rep}', {
      u: coNF(R.shortU),
      v: R.basis !== 'none' ? T(' بقيمة {x}', ', worth {x}', {x: coMF(R.shortV)}) : '',
      rep: n ? T('، وأغلبه متكرر في {n} صنف', ', mostly repeating across {n} items', {n: n}) : ''
    }));
  }
  if (R.belowItems.length) bits.push(T('{n} صنف بيتباع تحت التكلفة', '{n} items sold below cost', {n: R.belowItems.length}));
  if (R.canBudget && R.bDiff > 0) bits.push(T('مصروف فوق الموازنة بـ{v}', 'spending over budget by {v}', {v: coMF(R.bDiff)}));
  if (!bits.length) return T('الملف لا يحتوي على عجز محسوب ولا بيع تحت التكلفة ولا فرق موازنة. المشكلة غير في الأرقام التي في الملف — انظر التي لم تُحسب تحت.',
    'The file shows no computed shortage, no selling below cost and no budget gap. The problem is not in the numbers in this file — see what was not computed below.');
  return bits.slice(0, 2).join(T('، و', ', and ')) + '.';
}

function coPlans(R){
  const P = [];
  const locs = (R.byLoc || []).filter(x => x.key !== '—').slice(0, 3).map(x => '«' + x.key + '»');
  const locTxt = locs.join(T('، ', ', '));

  const s1 = [];
  s1.push({
    t: T('ثبّت طريقة عدّ واحدة: نفس الأصناف، نفس اليوم من الشهر، نفس الترتيب. لا يوجد مقارنة بين جردين بطريقتين مختلفتين.',
      'Fix one counting method: same items, same day of the month, same order. You cannot compare two counts taken two different ways.'),
    who: T('ما يعدّ ينفّذ، والمحاسب يراجع الورقة قبل ما تتسجل.', 'The counter does it; the accountant reviews the sheet before it is recorded.'),
    m: T('هل صارت الأرقام قابلة للمقارنة من جرد إلى آخر (فرق العجز بين الجردين)', 'whether the numbers are comparable count to count (the shortage change between counts)')
  });
  if (R.repeat.length){
    s1.push({
      t: T('ابدأ بالأصناف التي تكرر عجزها: {l}. عدّهم فعليًا وسجّل سبب كل فرق (سرقة / تلف / استلام غير مسجل / خطأ تسجيل) جنب السطر.',
        'Start with the repeat offenders: {l}. Count them physically and record the cause of every difference (theft / damage / unrecorded receipt / recording error) next to the row.', {l: R.repeat.slice(0, 5).map(g => '«' + g.label + '»').join(T('، ', ', '))}),
      who: T('مسؤول المخزن يسجّل السبب، والمحاسب يتأكد إن السبب مكتوب غير تقدير.', 'The storekeeper records the cause; the accountant checks it is written down, not estimated.'),
      m: T('قيمة عجز الأصناف هذه في الجرد الجاي', 'the shortage value of these items in the next count')
    });
  }
  if (R.surU > 0){
    s1.push({
      t: T('راجع الزيادة في العدّ ({u} وحدة): إما استلام اتحسب مرتين، أو استلام غير متسجل في الدفاتر.', 'Review the surplus ({u} units): either a receipt counted twice, or a receipt missing from the books.', {u: coNF(R.surU)}),
      who: T('أمين المخزن مع المشتريات.', 'The storekeeper with purchasing.'),
      m: T('عدد سطور الزيادة', 'the number of surplus rows')
    });
  }
  if (locTxt){
    s1.push({
      t: T('قلّل صلاحية الوصول للمخازن التي عليها أكبر عجز ({l}): من يعدّ لا يكون هو من يصرف.', 'Limit access to the stores carrying the biggest shortage ({l}): the person who counts should not be the person who issues stock.', {l: locTxt}),
      who: T('المدير يحدد صلاحيات الصرف لكل موقع.', 'The manager sets issue permissions per location.'),
      m: T('قيمة العجز لكل موقع', 'the shortage value per location')
    });
  }
  s1.push({
    t: T('اعتماد مزدوج: كل جرد عليه توقيع التي عدّ والتي راجع، والفرق فوق حد معين يتوقف ويتشرح قبل ما يتقفل.', 'Double sign-off: every count is signed by the counter and the reviewer, and any difference above a set limit is held and explained before it is closed.'),
    who: T('من عدّ + المراجع + المدير يعتمد.', 'Counter + reviewer + manager approval.'),
    m: T('عدد الفروق التي أُغلقت دون سبب مكتوب', 'the number of differences closed without a written cause')
  });
  P.push({
    key: 'short',
    title: T('خطة معالجة العجوزات', 'Shortage plan'),
    why: (R.canQty && R.shortU > 0)
      ? T('مبنية على {n} سطر عجز في الملف{rep}.', 'Built on {n} shortage rows in the file{rep}.', {n: R.shortRows.length, rep: R.repeat.length ? T(' و{r} صنف متكرر', ' and {r} repeat items', {r: R.repeat.length}) : ''})
      : T('لا يوجد عجز في الملف — الخطة هذه وقائية لكي يفضل كذلك.', 'No shortage in this file — this plan is preventive so it stays that way.'),
    steps: s1
  });

  const s2 = [];
  const best = coUniq((R.margins || []).slice().sort((a, b) => b.margin - a.margin)).slice(0, 5);
  if (best.length){
    s2.push({
      t: T('الأصناف هذه أعلى هامش في ملفك: {l}. لو بعت منها أكثر، كل وحدة بتجيب هامش أعلى من المتوسط.',
        'These items carry your highest margin: {l}. Selling more of them means each unit brings in more margin than average.',
        {l: best.map(r => '«' + r.label + '» (' + coMF(r.margin * 100) + '%)').join(T('، ', ', '))}),
      who: T('المبيعات تركز عليهم في العرض والزيارة.', 'Sales focuses on them in offers and visits.'),
      m: T('الهامش الإجمالي الشهري', 'total monthly margin')
    });
  }
  if (R.belowItems.length){
    s2.push({
      t: T('الأصناف ما تتباع تحت التكلفة ({l}): قبل ما تبيع منها أكثر، عدّل السعر أو وقف البيع — كل وحدة زيادة بتخسّر.',
        'Items sold below cost ({l}): before selling more of them, fix the price or stop selling — every extra unit loses money.',
        {l: R.belowItems.slice(0, 4).map(r => '«' + r.label + '»').join(T('، ', ', '))}),
      who: T('المدير يقرر السعر، والمبيعات تلتزم بالسعر الجديد.', 'The manager sets the price; sales follows it.'),
      m: T('الهامش لكل صنف منهم', 'the margin on each of them')
    });
  }
  s2.push({
    t: T('حدّد لكل صنف سعر أدنى مسموح (أرضية) ومحدش يبيع تحته من غير موافقة.', 'Set a minimum allowed price (floor) per item, and nobody sells below it without approval.'),
    who: T('المدير يحدد الأرضية، والمحاسب يراجع الفواتير التي تحت الأرضية.', 'The manager sets the floor; the accountant reviews invoices below it.'),
    m: T('عدد السطور التي بِيعت تحت الأرضية', 'the number of rows sold below the floor')
  });
  s2.push({
    t: T('قيس كل شهر: متوسط الهامش، وعدد الأصناف التي هامشها أقل من المتوسط.', 'Measure every month: average margin, and how many items sit below that average.'),
    who: T('المحاسب يطلع الأرقام، والمدير يراجع.', 'The accountant produces the numbers; the manager reviews.'),
    m: T('متوسط الهامش ونصيب أعلى 5 أصناف من المبيعات', 'average margin and the share of the top 5 items')
  });
  if (!best.length) s2.push({
    t: T('ملفك مافيهوش سعر وتكلفة مع بعض، فغير قادر أخبرك أي صنف هامشه أعلى. ضيف عمود التكلفة وارجع للوضع هذا.', 'Your file has no price and cost together, so I cannot tell you which item has the higher margin. Add a cost column and come back to this mode.'),
    who: T('المحاسب.', 'The accountant.'),
    m: T('الهامش لكل صنف', 'the margin per item')
  });
  P.push({
    key: 'sales',
    title: T('خطة زيادة المبيعات', 'Sales growth plan'),
    why: R.margins.length
      ? T('مبنية على هامش كل صنف من السعر والتكلفة التي في الملف. الملف مافيهوش كميات مبيعات، فلا يوجد تقدير للطلب — هذه توصية هامش غير توقع مبيعات.', 'Built on each item\'s margin from the price and cost in the file. The file has no sales quantities, so there is no demand estimate — this is a margin recommendation, not a sales forecast.')
      : T('مبنية على ما في الملف؛ لا يوجد تكلفة، فالهامش غير محسوب.', 'Built on what the file has; there is no cost, so margin is not computed.'),
    steps: s2
  });

  const s3 = [];
  if (R.belowItems.length){
    s3.push({
      t: T('عدّل سعر {n} الذي تحت التكلفة (أقل هامش {m}%).', 'Fix the price of {n} sold below cost (lowest margin {m}%).', {n: R.belowItems.length === 1 ? T('الصنف الوحيد', 'the single item') : T('{c} أصناف', '{c} items', {c: R.belowItems.length}), m: coMF(R.belowItems[0].margin * 100)}),
      who: T('المدير يعتمد السعر الجديد.', 'The manager approves the new price.'),
      m: T('الهامش لكل صنف منهم', 'the margin on each of them')
    });
  }
  if (R.priceJumps.length){
    s3.push({
      t: T('راجع قفزات السعر: {l}. لو غير مقصودة، فيه سطر بسعر غلط.', 'Review the price jumps: {l}. If they were not intended, a row carries a wrong price.',
        {l: R.priceJumps.slice(0, 4).map(g => '«' + g.label + '» (' + coMF(g.pct) + '%)').join(T('، ', ', '))}),
      who: T('المحاسب يقارن بفواتير الشراء.', 'The accountant compares with purchase invoices.'),
      m: T('عدد الأصناف التي تغيّر سعرها دون سبب', 'the number of items whose price changed without a reason')
    });
  }
  if (R.canBudget && R.bDiff > 0 && R.bTop.length){
    s3.push({
      t: T('حدّد سقف شهري للبنود التي عليها أكبر فرق: {l}.', 'Set a monthly cap on the lines with the biggest gap: {l}.',
        {l: R.bTop.slice(0, 3).map(r => '«' + r.label + '» (' + coMF(r.bDiff) + ')').join(T('، ', ', '))}),
      who: T('مسؤول كل بند يلتزم بالسقف، والمحاسب يراجع الفرق شهري.', 'Each line owner sticks to the cap; the accountant reviews the gap monthly.'),
      m: T('الفرق بين الفعلي والموازنة لكل بند', 'the actual-versus-budget gap per line')
    });
  }
  if (R.lowMargin.length && R.avgMargin != null){
    s3.push({
      t: T('الأصناف التي هامشها أقل من المتوسط ({m}%): راجع تكلفة الشراء أو السعر — هذه ما تاكل الربح.', 'Items below the average margin ({m}%): review purchase cost or price — these are the ones eating the profit.', {m: coMF(R.avgMargin * 100)}),
      who: T('المشتريات تتفاوض على التكلفة، والمدير يقرر السعر.', 'Purchasing negotiates the cost; the manager sets the price.'),
      m: T('متوسط الهامش الشهري', 'the monthly average margin')
    });
  }
  s3.push({
    t: T('قيس بعد كل خطوة: متوسط الهامش، وفرق الموازنة، وقيمة العجز. التلاتة هذه هما ما يقولوا إذا كانت الخطة تعمل.', 'Measure after every step: average margin, budget gap, and shortage value. Those three tell you whether the plan is working.'),
    who: T('المحاسب يطلع تقرير شهري صفحة واحدة.', 'The accountant produces a one-page monthly report.'),
    m: T('التلاتة مع بعض كل شهر', 'all three together, every month')
  });
  P.push({
    key: 'profit',
    title: T('خطة زيادة الأرباح', 'Profit plan'),
    why: (R.belowItems.length || R.priceJumps.length || (R.canBudget && R.bDiff > 0))
      ? T('مبنية على التسعير والموازنة التي في الملف.', 'Built on the pricing and budget in the file.')
      : T('مبنية على الهامش المحسوب من الملف.', 'Built on the margin computed from the file.'),
    steps: s3
  });

  return P;
}

function coMethod(R){
  const locs = (R.byLoc || []).filter(x => x.key !== '—').slice(0, 3).map(x => x.key);
  const M = [];
  M.push({
    t: T('التقسيم: ما يعدّ هو ما يسجّل السبب، والمحاسب بيراجع الورقة، والمدير يعتمد الفرق الذي يتجاوز الحد. لا يوجد حد يعمل التلاتة لوحده.', 'Division of work: the counter records the cause, the accountant reviews the sheet, and the manager approves differences above the limit. No one does all three alone.'),
    who: T('عدّ / مراجعة / اعتماد', 'count / review / approve')
  });
  if (locs.length){
    M.push({
      t: T('كل موقع لماذا مسؤول عدّ لوحده ({l})، والأرقام بتتجمع في ورقة واحدة قبل المراجعة.', 'Each location has its own counter ({l}), and the numbers are collected into one sheet before review.', {l: locs.join(T('، ', ', '))}),
      who: T('مسؤول لكل موقع', 'one owner per location')
    });
  } else {
    M.push({
      t: T('لو الملف لا يوجد فيه عمود موقع، اقسم العدّ بالمخزن أو الرف، وحدد مسؤول لكل جزء قبل الجرد الجاي.', 'If the file has no location column, split the count by store or shelf, and name an owner for each part before the next count.'),
      who: T('المدير يحدد', 'set by the manager')
    });
  }
  M.push({
    t: T('الترتيب: عدّ فعلي → تسجيل السبب → مراجعة المحاسب → اعتماد المدير → خطة الشهر الجاي. نفس الترتيب كل شهر.', 'Order: physical count → record the cause → accountant review → manager approval → next month\'s plan. Same order every month.'),
    who: T('خطوات متسلسلة', 'sequential steps')
  });
  M.push({
    t: T('الموعد: جرد واحد في الشهر في يوم ثابت، والمراجعة في نفس الأسبوع، والتقرير قبل آخر الشهر.', 'Timing: one count a month on a fixed day, review in the same week, report before month end.'),
    who: T('مواعيد ثابتة', 'fixed dates')
  });
  M.push({
    t: T('الورقة: استخدم نفس الأعمدة التي في هذا الملف كل مرة، لكي الأداة تقراها وتقارن من غير تعيين جديد.', 'The sheet: use the same columns as this file every time, so the tool reads and compares it without a new mapping.'),
    who: T('قالب واحد ثابت', 'one fixed template')
  });
  return M;
}

/* ---------- نموذج شركة تجريبية (بيانات وهمية، ثابتة) ---------- */
function coRnd(seed){ let x = seed; return function(){ x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }

const CO_SAMPLE_ITEMS = [
  ['مواد بناء', 'أسمنت 50 كجم|أسمنت مقاوم|رمل ناعم (م3)|رمل خشن (م3)|طوب أحمر (1000)|طوب أسمنتي (1000)|جير حي (كجم)|جبس أبيض (كجم)|حصى (م3)|سن (م3)|بلوك خفيف (عدد)|مونة جاهزة (شيكارة)', 40, 480],
  ['حديد', 'حديد 8 مم (طن)|حديد 10 مم (طن)|حديد 12 مم (طن)|حديد 16 مم (طن)|حديد 20 مم (طن)|شبك حديد (م2)|مسامير 5 سم (كجم)|مسامير 10 سم (كجم)|زوايا حديد (م)|خوص حديد (م)|صاج مجلفن (م2)|أسياخ ربط (كجم)', 30, 2100],
  ['دهانات', 'دهان أبيض 20 لتر|دهان بلاستيك 9 لتر|دهان زيت 9 لتر|أساس مائي 20 لتر|سيلر 20 لتر|معجون 25 كجم|تنر 4 لتر|فرشاة 4 بوصة|رول دهان|شريط لاصق|صنفرة (م2)|سبراي دهان', 60, 950],
  ['كهرباء', 'أسلاك 1.5 (لفة)|أسلاك 2.5 (لفة)|أسلاك 4 (لفة)|كابل 2×4 (م)|مواسير PVC (عدد)|علب كهرباء (عدد)|مفاتيح (عدد)|برايز (عدد)|قواطع 16A|قواطع 32A|لوحة توزيع|لمبات LED', 50, 1400],
  ['سباكة', 'مواسير PPR 20 (م)|مواسير PPR 25 (م)|كوع PPR 20|تي PPR 20|محبس 1/2|محبس 3/4|سيفون|خلاط حوض|خلاط دش|مواسير صرف 110 (م)|كوع صرف 110|غطاء صرف', 70, 620],
  ['تشطيبات', 'بلاط سيراميك (م2)|بلاط بورسلين (م2)|سيراميك حائط (م2)|رخام (م2)|باركيه (م2)|أسقف جبس (م2)|كرانيش (م)|ورق حائط (لفة)|رمل تسوية (شيكارة)|غراء بلاط (شيكارة)|فواصل بلاط (عدد)|إسفنج عزل (لفة)', 45, 900],
  ['عدد وأدوات', 'شاكوش|مفتاح إنجليزي|مفتاح فرنساوي|منشار حديد|منشار خشب|ميزان ماء|متر 5 م|جلخ|دريل|بنطة 6 مم|بنطة 10 مم|صنفرة كهرباء', 25, 2600],
  ['مستلزمات موقع', 'خوذة أمان|قفاز عمل|كمامة|نظارة واقية|شريط تحذير (لفة)|مشمع بلاستيك (لفة)|أكياس رمل (100)|حبال (لفة)|سلم ألومنيوم|عربة يد|صندوق عدد|شنطة إسعاف', 20, 850]
];

function coSampleRows(){
  const rng = coRnd(20261203);
  const dates = ['2026-08-31', '2026-09-30', '2026-10-31', '2026-11-30'];
  const locs = ['المخزن الرئيسي', 'مخزن الفرع', 'مخزن الموقع'];
  const items = [];
  let n = 0;
  CO_SAMPLE_ITEMS.forEach(g => {
    const cat = g[0], names = g[1].split('|'), lo = g[2], hi = g[3];
    names.forEach((nm, j) => {
      n++;
      const cost = Math.round((lo + rng() * (hi - lo)) / 5) * 5 || lo;
      const margin = 0.12 + rng() * 0.28;
      let price = Math.round(cost * (1 + margin) / 5) * 5;
      items.push({
        code: 'SKU-' + (1000 + n), name: nm, cat: cat, loc: locs[n % 3],
        base: 40 + Math.round(rng() * 760), cost: cost, price: price
      });
    });
  });

  /* أنماط العجز: متكرر كل جرد / غايب جرد وراجع / متقطع / زيادة */
  const shortEvery = [], shortSkip = [], shortSome = [], surplus = [];
  for (let i = 0; i < items.length; i++){
    const p = rng();
    if (p < 0.13) shortEvery.push(i);
    else if (p < 0.24) shortSkip.push(i);
    else if (p < 0.50) shortSome.push(i);
    else if (p < 0.55) surplus.push(i);
  }
  /* أصناف تُباع تحت التكلفة */
  const below = [];
  while (below.length < 6){ const k = Math.floor(rng() * items.length); if (below.indexOf(k) < 0) below.push(k); }
  below.forEach(k => { items[k].price = Math.round(items[k].cost * 0.93 / 5) * 5 || items[k].cost - 5; });
  /* قفزات سعر في آخر جردين */
  const jumps = [];
  while (jumps.length < 3){ const k = Math.floor(rng() * items.length); if (jumps.indexOf(k) < 0 && below.indexOf(k) < 0) jumps.push(k); }

  const rows = [['كود الصنف', 'اسم الصنف', 'التصنيف', 'الموقع', 'تاريخ الجرد', 'الكمية المسجلة', 'الكمية المعدودة', 'تكلفة الوحدة', 'سعر البيع']];
  dates.forEach((d, di) => {
    items.forEach((it, ii) => {
      const rec = it.base;
      let short = 0;
      if (shortEvery.indexOf(ii) >= 0) short = Math.max(1, Math.round(rec * (0.01 + 0.012 * di + rng() * 0.02)));
      else if (shortSkip.indexOf(ii) >= 0) short = (di === 2) ? 0 : Math.max(1, Math.round(rec * (0.008 + rng() * 0.025)));
      else if (shortSome.indexOf(ii) >= 0) short = (rng() < 0.45) ? Math.max(1, Math.round(rec * (0.005 + rng() * 0.03))) : 0;
      let cnt = rec - short;
      if (surplus.indexOf(ii) >= 0 && (di === 1 || di === 3)) cnt = rec + Math.max(1, Math.round(rec * (0.01 + rng() * 0.02)));
      let price = it.price;
      if (jumps.indexOf(ii) >= 0 && di >= 2) price = Math.round(price * 1.35 / 5) * 5;
      rows.push([it.code, it.name, it.cat, it.loc, d, rec, cnt, it.cost, price]);
    });
  });

  const budget = [['البند', 'الموازنة', 'الفعلي'],
    ['إيجار المخزن', 14000, 14000],
    ['رواتب وأجور', 96000, 112500],
    ['كهرباء ومياه', 5200, 7400],
    ['نقل وشحن', 18500, 26800],
    ['صيانة معدات', 7000, 5200],
    ['مصاريف إدارية', 4200, 4600],
    ['تسويق', 9000, 9000],
    ['تأمينات', 3800, 3800],
    ['عمولات بيع', 11000, 9800],
    ['مصاريف بنكية', 1200, 1650],
    ['أدوات ومستهلكات', 4500, 5300],
    ['صيانة سيارات', 3600, 2900]];

  const readme = [['نموذج تجريبي — بيانات وهمية بالكامل'],
    ['هذا ملف شركة خيالية لكي تشوف شكل التحليل. لا يوجد شركة حقيقية وراه، ولا أرقام حقيقية.'],
    ['شيت «الجرد»: 96 صنف × 4 جردات شهرية (8 / 9 / 10 / 11 من 2026).'],
    ['فيه أصناف عجزها متكرر كل جرد، وأصناف غابت جرد ورجعت، وأصناف عجزها متقطع، وأصناف زيادتها في العدّ أكثر من المسجل.'],
    ['وفيه 6 أصناف سعرها أقل من تكلفتها، و3 أصناف سعرها قفز في آخر جردين.'],
    ['شيت «الموازنة»: 12 بند، والعجز مركّز في الرواتب والنقل والشحن والكهرباء.'],
    ['اختر الشيت من الأداة بعد ما ترفع الملف، أو ارفع الملف في الوضع الثالث «تحليل ملف شركة».']];

  return {rows: rows, budget: budget, readme: readme};
}

function coSampleBook(){
  const d = coSampleRows();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(d.rows), 'الجرد');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(d.budget), 'الموازنة');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(d.readme), 'اقرأني');
  return wb;
}

async function buildCoSample(){
  try { await loadXLSX(); } catch(e){ alert(T('غير قادر أحمّل مكتبة الإكسل', 'Could not load the spreadsheet library')); return; }
  const wb = coSampleBook();
  const out = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
  saveBlob(new Blob([out], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'sample-company.xlsx');
}

/* ============================================================
   وضع «من غير ملف» — موازنة مشروع من أرقام قليلة
   المحرك كله دوال نقية: بتاخد الأرقام وبترجّع نتائج، والعرض في مكان تاني.
   ============================================================ */

const BUD_ONE = [
  {k:'cars',      ar:'سيارات / مركبات',        en:'Vehicles',            hint:''},
  {k:'machines',  ar:'ماكينات ومعدات',         en:'Machines and equipment', hint:''},
  {k:'fitout',    ar:'تجهيز المكان',           en:'Place fit-out',       hint:''},
  {k:'deposit',   ar:'تأمين إيجار / دفعة مقدمة', en:'Rent deposit / advance', hint:''},
  {k:'licences',  ar:'تراخيص ورسوم بدء',       en:'Licences and setup fees', hint:''},
  {k:'stock',     ar:'مخزون أول',              en:'Opening stock',       hint:''},
  {k:'oneOther',  ar:'مصاريف بدء أخرى',       en:'Other setup costs',   hint:''}
];
const BUD_MON = [
  {k:'rent',      ar:'إيجار',                  en:'Rent'},
  {k:'salaries',  ar:'مرتبات',                 en:'Salaries'},
  {k:'fuel',      ar:'وقود',                   en:'Fuel'},
  {k:'maint',     ar:'صيانة',                  en:'Maintenance'},
  {k:'insurance', ar:'تأمين',                  en:'Insurance'},
  {k:'licmon',    ar:'رسوم وتراخيص شهرية',      en:'Monthly fees and licences'},
  {k:'utils',     ar:'كهربا ومياه',            en:'Utilities'},
  {k:'marketing', ar:'تسويق',                  en:'Marketing'},
  {k:'monOther',  ar:'مصاريف شهرية أخرى',     en:'Other monthly costs'}
];

function budNum(v){
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(/[^\d.\-]/g, ''));
  return isFinite(n) ? n : null;
}
function budSum(list, obj){
  let s = 0, any = false;
  list.forEach(f => { const v = budNum(obj && obj[f.k]); if (v != null){ s += v; any = true; } });
  return any ? s : 0;
}
function budFilled(list, obj){
  return list.filter(f => budNum(obj && obj[f.k]) != null);
}
function budDef(inp){
  const d = {
    name:'', place:'', unit:'', price:'', vc:'', units:'', days:'',
    cash:'', goal:'', months:6, sp:10, sr:10, sv:20,
    one:{}, mon:{}
  };
  return Object.assign(d, inp || {});
}

/* الحساب الأساسي */
function budCalc(inp){
  const s = budDef(inp);
  const oneOff = budSum(BUD_ONE, s.one);
  const monthly = budSum(BUD_MON, s.mon);
  const price = budNum(s.price), vc = budNum(s.vc), units = budNum(s.units), days = budNum(s.days);
  const R = {s, oneOff, monthly, skipped:[], ok:false};

  const oneKnown = budFilled(BUD_ONE, s.one).length;
  const monKnown = budFilled(BUD_MON, s.mon).length;
  R.oneKnown = oneKnown; R.monKnown = monKnown;

  /* التي ما ينفعش يتحسب يُقال وليه */
  if (days != null && (days < 1 || days > 31)){
    R.skipped.push(T('أيام الشغل في الشهر {d} غير رقم شهر ({d} خارج 1–31)، فاتجاهلت.', 'Working days a month is {d}, outside 1–31, so it was ignored.', {d: days}));
  }
  const daysOk = (days != null && days >= 1 && days <= 31) ? days : null;
  const unitsM = (units != null && daysOk != null) ? units * daysOk : null;
  const contrib = (price != null && vc != null) ? price - vc : null;
  const revM = (price != null && unitsM != null) ? price * unitsM : null;
  const varM = (vc != null && unitsM != null) ? vc * unitsM : null;
  const costM = (varM != null) ? varM + monthly : null;
  const profitM = (revM != null && costM != null) ? revM - costM : null;
  const capital = oneOff;

  R.unitsM = unitsM; R.contrib = contrib; R.revM = revM; R.varM = varM; R.costM = costM; R.profitM = profitM;
  R.capital = capital; R.price = price; R.vc = vc; R.units = units; R.days = daysOk;
  R.profitY = profitM != null ? profitM * 12 : null;

  if (profitM != null) R.ok = true;

  /* التعادل */
  if (contrib != null && contrib > 0 && monthly > 0 && unitsM != null){
    R.beU = monthly / contrib;
    R.beDays = daysOk ? R.beU / daysOk : null;
    R.beShare = unitsM > 0 ? R.beU / unitsM : null;
    R.beRev = R.beU * price;
  } else if (contrib != null && contrib <= 0){
    R.beWhy = T('لا يوجد تعادل: سعر البيع غير أعلى من التكلفة المتغيرة للوحدة، فكل وحدة بتبيعها بتزوّد الخسارة.', 'No break-even: the price is not above the variable cost per unit, so every unit sold adds to the loss.');
  } else if (monthly === 0){
    R.beWhy = T('لا يوجد تكاليف شهرية مُدخلة، فالتعادل غير محسوب.', 'No monthly costs entered, so break-even is not computed.');
  }

  /* الكاش والاسترداد */
  const cash = budNum(s.cash);
  R.cash = cash;
  R.months = (budNum(s.months) != null && budNum(s.months) > 0) ? budNum(s.months) : 6;
  R.runway = (cash != null && profitM != null && profitM < 0 && (cash - capital) > 0) ? (cash - capital) / (-profitM) : null;
  R.payback = (profitM != null && profitM > 0 && capital > 0) ? capital / profitM : null;
  R.cashAfterStart = (cash != null) ? cash - capital : null;

  /* 12 شهر كاش داخل وخارج (بافتراض ثبات الأرقام) */
  if (profitM != null && cash != null){
    const rows = [];
    let c = cash - capital;
    for (let m = 1; m <= 12; m++){
      c += profitM;
      rows.push({m, in: revM || 0, out: costM || 0, net: profitM, end: c});
    }
    R.months12 = rows;
  }

  /* أين الأموال بتروح */
  const buckets = [];
  BUD_MON.forEach(f => { const v = budNum(s.mon[f.k]); if (v) buckets.push({ar: f.ar, en: f.en, v, part: null}); });
  if (varM) buckets.push({ar:'تكلفة متغيرة (مواد/تشغيل لكل وحدة)', en:'Variable cost per unit', v: varM, part: null});
  const total = buckets.reduce((a, b) => a + b.v, 0);
  if (total > 0) buckets.forEach(b => { b.part = b.v / total; });
  buckets.sort((a, b) => b.v - a.v);
  R.buckets = buckets;
  R.bucketTotal = total;

  /* الهدف السنوي والعمل من الآخر */
  const goal = budNum(s.goal);
  R.goal = goal;
  if (goal != null && profitM != null){
    const Tm = goal / 12;
    R.goalM = Tm;
    R.goalMet = profitM >= Tm;
    R.goalSurplus = R.goalMet ? (profitM - Tm) * 12 : null;
    R.paths = [];
    if (!R.goalMet){
      if (unitsM && unitsM > 0){
        const ps = vc + (Tm + monthly) / unitsM;
        R.paths.push({k:'price', rel: ps / price - 1,
          ar:'السعر المطلوب لكل وحدة = التكلفة المتغيرة + (الهدف الشهري + التكاليف الشهرية) ÷ الوحدات الشهرية',
          en:'Required price per unit = variable cost + (monthly target + monthly costs) ÷ monthly units',
          line: T('ترفع السعر لـ {p} بدل {q}، أي {d}.', 'Raise the price to {p} instead of {q}, a change of {d}.', {p: money(ps), q: money(price), d: budPct(ps / price - 1)})});
      }
      if (contrib != null && contrib > 0 && unitsM){
        const us = (Tm + monthly) / contrib;
        R.paths.push({k:'vol', rel: us / unitsM - 1,
          ar:'الوحدات الشهرية المطلوبة = (الهدف الشهري + التكاليف الشهرية) ÷ هامش الوحدة',
          en:'Required monthly units = (monthly target + monthly costs) ÷ contribution per unit',
          line: T('تبيع {u} وحدة شهرياً بدل {v}، أي {d}.', 'Sell {u} units a month instead of {v}, a change of {d}.', {u: budInt(us), v: budInt(unitsM), d: budPct(us / unitsM - 1)})});
      } else if (contrib != null && contrib <= 0){
        R.volNote = T('مسار الحجم غير ممكن: هامش الوحدة صفر أو سالب.', 'The volume path is not possible: contribution per unit is zero or negative.');
      }
      if (costM){
        const gap = Tm - profitM;
        R.paths.push({k:'cost', rel: -gap / costM,
          ar:'الخفض الشهري المطلوب = الهدف الشهري − الربح الشهري الحالي',
          en:'Required monthly cut = monthly target − current monthly profit',
          line: T('تخفض التكاليف {g} شهرياً، أي {d} من تكاليفك الشهرية.', 'Cut costs by {g} a month, which is {d} of your monthly costs.', {g: money(gap), d: budShare(gap / costM)})});
      }
      if (R.paths.length) R.paths.sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel));
    }
  }

  /* الحساسية */
  const sp = budNum(s.sp), sr = budNum(s.sr), sv = budNum(s.sv);
  const spOk = (sp != null && sp > 0 && sp <= 100) ? sp : null;
  const srOk = (sr != null && sr > 0 && sr <= 100) ? sr : null;
  const svOk = (sv != null && sv > 0 && sv <= 100) ? sv : null;
  if (sp != null && spOk == null) R.skipped.push(T('نسبة هبوط السعر {v}% خارج 1–100، فاتجاهلت.', 'The price-drop percentage {v}% is outside 1–100, so it was ignored.', {v: sp}));
  if (sr != null && srOk == null) R.skipped.push(T('نسبة ارتفاع المواد {v}% خارج 1–100، فاتجاهلت.', 'The materials-rise percentage {v}% is outside 1–100, so it was ignored.', {v: sr}));
  if (sv != null && svOk == null) R.skipped.push(T('نسبة هبوط الحجم {v}% خارج 1–100، فاتجاهلت.', 'The volume-drop percentage {v}% is outside 1–100, so it was ignored.', {v: sv}));
  if (profitM != null && price != null && vc != null && unitsM != null){
    const pr = (p, u) => u * (p - vc) - monthly;
    const rows = [{k:'base', ar:'الأرقام مثل ما هي', en:'As entered', m: profitM}];
    if (spOk != null) rows.push({k:'sp', ar:'السعر −' + spOk + '%', en:'Price −' + spOk + '%', m: pr(price * (1 - spOk / 100), unitsM)});
    if (srOk != null) rows.push({k:'sr', ar:'المواد +' + srOk + '%', en:'Materials +' + srOk + '%', m: pr(price, unitsM) - (budNum(s.vc) != null ? 0 : 0) - (unitsM * (vc * srOk / 100))});
    if (svOk != null) rows.push({k:'sv', ar:'الحجم −' + svOk + '%', en:'Volume −' + svOk + '%', m: pr(price, unitsM * (1 - svOk / 100))});
    if (spOk != null && srOk != null && svOk != null) rows.push({k:'all', ar:'التلاتة مع بعض', en:'All three together', m: pr(price * (1 - spOk / 100), unitsM * (1 - svOk / 100)) - unitsM * (vc * srOk / 100)});
    rows.forEach(r => { r.diff = r.m - profitM; r.part = profitM !== 0 ? r.diff / Math.abs(profitM) : null; r.neg = r.m < 0; });
    R.sens = rows;
  }

  /* ما يجب أن يتحقق */
  const must = [];
  if (R.beU != null && unitsM){
    must.push(R.fromFile
      ? T('تبيع على الأقل {u} وحدة شهرياً، أي {p} من الحجم الذي في الملف.', 'Sell at least {u} units a month, which is {p} of the volume in the file.', {u: budInt(R.beU), p: budShare(R.beShare)})
      : T('تبيع على الأقل {u} وحدة شهرياً ({d} يومياً)، أي {p} من طاقتك المُدخلة.', 'Sell at least {u} units a month ({d} a day), which is {p} of the volume you entered.', {u: budInt(R.beU), d: budInt(R.beDays), p: budShare(R.beShare)}));
  }
  if (R.beRev != null) must.push(T('يغطي الإيراد الشهري {r} على الأقل.', 'Monthly revenue covers at least {r}.', {r: money(R.beRev)}));
  if (R.cashAfterStart != null){
    must.push(R.cashAfterStart >= 0
      ? T('الكاش بعد التأسيس يكون موجب ({c}).', 'Cash after setup stays positive ({c}).', {c: money(R.cashAfterStart)})
      : T('الكاش المُدخل مايغطيش تكاليف التأسيس: الناقص {c}.', 'The cash entered does not cover setup costs: {c} short.', {c: money(-R.cashAfterStart)}));
  }
  if (R.runway != null) must.push(T('مع الخسارة الحالية، الكاش المتبقي بعد التأسيس يكفي {m} شهر قبل ما يخلص.', 'At the current loss, the cash left after setup lasts {m} months before it runs out.', {m: budInt(R.runway)}));
  if (cash != null && R.cashAfterStart != null && R.cashAfterStart <= 0 && profitM != null) must.push(T('الكاش المُدخل مايغطيش التأسيس، فالخسارة الشهرية تُضاف على ناقص من أول شهر.', 'The cash entered does not cover setup, so the monthly loss is added to a shortfall from month one.'));
  if (R.payback != null) must.push(T('رأس المال يرجع في {m} شهر لو الأرقام فضلت مثل ما هي.', 'The capital comes back in {m} months if the numbers stay as they are.', {m: budInt(R.payback)}));
  if (profitM != null) must.push(T('كل ما تنتجه/بتقدمه بيتباع: هذا افتراض الأداة غير معلومة.', 'Everything you produce or deliver sells: this is the tool assumption, not a fact.'));
  R.must = must;

  /* التي ناقص للحكم */
  R.missing = [];
  if (price == null) R.missing.push(T('سعر البيع للوحدة', 'the selling price per unit'));
  if (vc == null) R.missing.push(T('التكلفة المتغيرة للوحدة (مواد أو تشغيل لكل وحدة)', 'the variable cost per unit'));
  if (units == null) R.missing.push(T('عدد الوحدات أو الخدمات في اليوم', 'units or services per day'));
  if (daysOk == null) R.missing.push(T('أيام الشغل في الشهر (1–31)', 'working days a month (1–31)'));
  if (monthly === 0) R.missing.push(T('التكاليف الشهرية', 'the monthly costs'));

  /* الحكم */
  if (profitM == null){
    R.verdict = T('غير كفاية أرقام للحكم ما زال. الناقص: {l}.', 'Not enough numbers to judge yet. Missing: {l}.', {l: R.missing.join(T('، ', ', '))});
  } else if (profitM != null){
    const worst = (R.sens || []).filter(r => r.k !== 'base').sort((a, b) => a.m - b.m)[0];
    if (profitM > 0){
      R.verdict = T('تنفع بالأرقام هذه: بتكسب {m} شهرياً ({y} في السنة).', 'It works at these numbers: it makes {m} a month ({y} a year).', {m: money(profitM), y: money(profitM * 12)});
      if (worst && worst.m < 0) R.breaks = T('أضعف نقطة: {n} — عندها تتحول لخسارة {l} شهرياً.', 'Weakest point: {n} turns it into a loss of {l} a month.', {n: worst.ar && isEN() ? worst.en : worst.ar, l: money(-worst.m)});
      else if (worst) R.breaks = T('أضعف نقطة: {n} — الربح ينزل لـ {l} شهرياً.', 'Weakest point: {n} brings the profit down to {l} a month.', {n: isEN() ? worst.en : worst.ar, l: money(worst.m)});
    } else if (profitM === 0){
      R.verdict = T('بالأرقام هذه هي بالضبط على التعادل: لا ربح ولا خسارة.', 'At these numbers it sits exactly at break-even: no profit, no loss.');
    } else {
      R.verdict = T('غير نافعة بالأرقام هذه: بتخسر {m} شهرياً ({y} في السنة).', 'It does not work at these numbers: it loses {m} a month ({y} a year).', {m: money(-profitM), y: money(-profitM * 12)});
      const best = (R.paths || [])[0];
      if (best) R.fix = T('أقرب مخرج: {l}', 'Nearest way out: {l}', {l: best.line});
      else if (R.beWhy) R.fix = R.beWhy;
    }
  }
  R.assumptions = [
    T('12 شهر في السنة بالعدد نفسه من أيام العمل.', '12 months a year with the same working days.'),
    T('التكاليف الشهرية ثابتة وماتتغيّرش مع الحجم.', 'Monthly costs stay the same and do not change with volume.'),
    T('الأرقام قبل الضرايب والفوائد والتمويل.', 'Figures are before taxes, interest and financing.'),
    T('لا يوجد مواسم: الشغل ثابت طول السنة.', 'No seasonality: work is flat all year.'),
    T('لا يوجد سعر سوق مُضمَّن: كل رقم هنا من إدخالك أو مُعلَّم إنه تقدير.', 'No market prices are included: every number here is yours or marked as an estimate.')
  ];
  return R;
}

function budPct(x){ if (x == null || !isFinite(x)) return '—'; return (x >= 0 ? '+' : '−') + Math.abs(Math.round(x * 1000) / 10) + '%'; }
function budShare(x){ if (x == null || !isFinite(x)) return '—'; return (Math.round(x * 1000) / 10) + '%'; }
function budInt(x){ if (x == null || !isFinite(x)) return '—'; return new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(Math.round(x)); }

/* ============================================================
   «من غير ملف» — الشاشة والتقرير
   ============================================================ */
const BUD_KEY = 'invoiceCheck.bud.v1';

function budLoad(){
  try { const j = JSON.parse(localStorage.getItem(BUD_KEY) || 'null'); if (j && typeof j === 'object') return j; } catch(e){}
  return {name:'', place:'', unit:'', price:'', vc:'', units:'', days:'', cash:'', goal:'', months:6, sp:10, sr:10, sv:20, one:{}, mon:{}};
}
function budSave(){ try { localStorage.setItem(BUD_KEY, JSON.stringify(S.bud)); } catch(e){} }

function budField(o){
  const v = o.val == null ? '' : String(o.val);
  return '<div class="mapf' + (o.wide ? ' wide' : '') + '"><label for="' + o.id + '">' + esc(o.label) + '</label>'
    + '<input id="' + o.id + '" data-bud="' + o.key + '"' + (o.sub ? ' data-sub="' + o.sub + '"' : '')
    + ' type="' + (o.text ? 'text' : 'number') + '"' + (o.text ? '' : ' inputmode="decimal" step="any" min="0"')
    + ' value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>'
    + (o.hint ? '<div class="hint">' + esc(o.hint) + '</div>' : '') + '</div>';
}

function renderBudForm(){
  if (!S.bud) S.bud = budLoad();
  const b = S.bud;
  const base = [
    {id:'b_name', key:'name', text:true, wide:true, label:T('اسم المشروع', 'Project name'), val:b.name, ph:T('مثال: مغسلة عربيات', 'e.g. car wash')},
    {id:'b_place', key:'place', text:true, wide:true, label:T('المكان', 'Place'), val:b.place, ph:T('المدينة أو الحي', 'City or area')},
    {id:'b_unit', key:'unit', text:true, label:T('الوحدة ما تبيعها', 'What you sell (unit)'), val:b.unit, ph:T('غسلة، قطعة، ساعة', 'wash, piece, hour')},
    {id:'b_price', key:'price', label:T('سعر الوحدة', 'Price per unit'), val:b.price},
    {id:'b_vc', key:'vc', label:T('تكلفة الوحدة المتغيرة', 'Variable cost per unit'), val:b.vc, hint:T('المواد أو المستهلكات لكل وحدة، من غير الإيجار والمرتبات.', 'Materials or consumables per unit, excluding rent and salaries.')},
    {id:'b_units', key:'units', label:T('كم وحدة في اليوم', 'Units per day'), val:b.units},
    {id:'b_days', key:'days', label:T('أيام الشغل في الشهر', 'Working days a month'), val:b.days, hint:T('من 1 لـ 31.', '1 to 31.')}
  ];
  let html = '<div class="budgrid">' + base.map(budField).join('') + '</div>';

  html += '<h3 class="pt">' + esc(T('تكاليف التأسيس — بتدفعها مرة واحدة', 'Setup costs — paid once')) + '</h3>'
    + '<div class="budgrid">' + BUD_ONE.map(f => budField({id:'o_' + f.k, key:f.k, sub:'one', label:isEN() ? f.en : f.ar, val:(b.one || {})[f.k]})).join('') + '</div>'
    + '<div class="budtot" id="budOneTot"></div>';

  html += '<h3 class="pt">' + esc(T('التكاليف الشهرية — بتدفعها كل شهر', 'Monthly costs — paid every month')) + '</h3>'
    + '<div class="budgrid">' + BUD_MON.map(f => budField({id:'m_' + f.k, key:f.k, sub:'mon', label:isEN() ? f.en : f.ar, val:(b.mon || {})[f.k]})).join('') + '</div>'
    + '<div class="budtot" id="budMonTot"></div>';

  html += '<h3 class="pt">' + esc(T('الكاش والهدف (اختياري)', 'Cash and target (optional)')) + '</h3>'
    + '<div class="budgrid">'
    + budField({id:'b_cash', key:'cash', label:T('النقد المتوفر لديك', 'Cash you have'), val:b.cash})
    + budField({id:'b_goal', key:'goal', label:T('ربح سنوي مستهدف', 'Annual profit target'), val:b.goal})
    + budField({id:'b_months', key:'months', label:T('كاش احتياطي يكفي كام شهر', 'Cash buffer, how many months'), val:b.months, hint:T('هدفك أنت، غير معيار.', 'Your own target, not a benchmark.')})
    + budField({id:'b_sp', key:'sp', label:T('حساسية: هبوط السعر %', 'Sensitivity: price drop %'), val:b.sp})
    + budField({id:'b_sr', key:'sr', label:T('حساسية: ارتفاع التكلفة %', 'Sensitivity: cost rise %'), val:b.sr})
    + budField({id:'b_sv', key:'sv', label:T('حساسية: هبوط الحجم %', 'Sensitivity: volume drop %'), val:b.sv})
    + '</div>';

  html += '<div class="note" style="margin-top:14px"><div>ℹ</div><div>'
    + esc(T('كل خانة اختيارية. والأداة تحسب ما تستطيع، وما لا تستطيع حسابه تخبرك بسبب نقصه بدلًا من التخمين. وهذه الأرقام تُحفظ في متصفحك فقط.',
           'Every field is optional. The tool computes what it can and tells you what is missing instead of guessing. These numbers are saved in your browser only.'))
    + '</div></div>';

  $('budForm').innerHTML = html;
  const upd = () => {
    S.bud = budRead();
    const t1 = $('budOneTot'), t2 = $('budMonTot');
    if (t1) t1.innerHTML = '<b>' + esc(T('إجمالي التأسيس', 'Setup total')) + '</b> <span class="num">' + money(budSum(BUD_ONE, S.bud.one)) + '</span>';
    if (t2) t2.innerHTML = '<b>' + esc(T('إجمالي الشهري', 'Monthly total')) + '</b> <span class="num">' + money(budSum(BUD_MON, S.bud.mon)) + '</span>';
  };
  $$('#budForm [data-bud]').forEach(el => {
    el.oninput = () => {
      const k = el.dataset.bud, sub = el.dataset.sub;
      if (sub){ S.bud[sub] = S.bud[sub] || {}; S.bud[sub][k] = el.value; }
      else S.bud[k] = el.value;
      budSave(); upd();
    };
  });
  upd();
}

function budRead(){
  const b = S.bud || {};
  return {
    name:b.name || '', place:b.place || '', unit:b.unit || '',
    price:b.price, vc:b.vc, units:b.units, days:b.days,
    cash:b.cash, goal:b.goal, months:b.months, sp:b.sp, sr:b.sr, sv:b.sv,
    one:Object.assign({}, b.one || {}), mon:Object.assign({}, b.mon || {})
  };
}

/* ---------- رسوم بيانية بـ SVG ---------- */
function budCut(s, n){ s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function budBars(items, opt){
  const w = 320, rowh = 30, barH = 12;
  const h = items.length * rowh + 4;
  const max = Math.max.apply(null, items.map(i => Math.abs(i.v))) || 1;
  return '<svg class="budchart" viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" role="img">'
    + items.map((it, i) => {
        const y = i * rowh + 2;
        const bw = Math.max(3, Math.round((Math.abs(it.v) / max) * (w - 8)));
        const x = w - 4 - bw;
        const col = it.neg ? 'var(--red)' : (it.col || 'var(--brand)');
        return '<text x="' + (w / 2) + '" y="' + (y + 10) + '" font-size="10.5" text-anchor="middle" fill="#3C3C43">'
            + esc(budCut(it.n + ' · ' + it.t, 34)) + '</text>'
          + '<rect x="' + x + '" y="' + (y + 14) + '" width="' + bw + '" height="' + barH + '" rx="4" fill="' + col + '" opacity=".85"></rect>';
      }).join('') + '</svg>';
}
function budLine(rows){
  const w = 340, h = 120, padL = 6, padB = 18;
  const vals = rows.map(r => r.end);
  const max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
  const span = (max - min) || 1;
  const x = i => padL + i * ((w - padL * 2) / Math.max(1, rows.length - 1));
  const y = v => 8 + (h - padB - 8) * (1 - (v - min) / span);
  const pts = rows.map((r, i) => x(i).toFixed(1) + ',' + y(r.end).toFixed(1)).join(' ');
  const zeroY = (min <= 0 && max >= 0) ? y(0) : null;
  return '<svg class="budchart" viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" role="img">'
    + (zeroY != null ? '<line x1="' + padL + '" y1="' + zeroY.toFixed(1) + '" x2="' + (w - padL) + '" y2="' + zeroY.toFixed(1) + '" stroke="#C7C7CC" stroke-dasharray="3 3"></line>' : '')
    + '<polyline points="' + pts + '" fill="none" stroke="' + (vals[vals.length - 1] < 0 ? 'var(--red)' : 'var(--brand)') + '" stroke-width="2.4"></polyline>'
    + rows.map((r, i) => '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(r.end).toFixed(1) + '" r="2.6" fill="' + (r.end < 0 ? 'var(--red)' : 'var(--brand)') + '"></circle>').join('')
    + '<text x="' + (padL + 8) + '" y="' + (h - 4) + '" font-size="9.5" text-anchor="middle" fill="#8E8E93">' + esc(T('شهر 1', 'M1')) + '</text>'
    + '<text x="' + (w - padL - 8) + '" y="' + (h - 4) + '" font-size="9.5" text-anchor="middle" fill="#8E8E93">' + esc(T('شهر 12', 'M12')) + '</text>'
    + '</svg>';
}

/* ---------- التقرير ---------- */
function budRun(){
  S.budFileRows = null;
  S.bud = budRead();
  budSave();
  S.budRes = budCalc(S.bud);
  renderBudRep();
  go('budrep');
}


/* حفظ الدراسة كملف: نفس الأرقام التي على الشاشة، ملف ينزل عند الزائر ويفضل معاه. */
function budExport(){
  const bud = S.bud || (typeof budLoad === 'function' ? budLoad() : null);
  const res = S.budRes || (bud && typeof budCalc === 'function' ? budCalc(bud) : null);
  if (!bud) return;
  const name = String((bud && bud.name) || 'study').replace(/[^0-9A-Za-z\u0600-\u06FF-]+/g, '-').slice(0, 40) || 'study';
  const payload = { tool: 'Mudaqqiq', mode: 'feasibility', savedAt: new Date().toISOString(), inputs: bud, result: res };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'feasibility-' + name + '.json';
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
}

function renderBudRep(){
  const R = S.budRes || budCalc(S.bud || budLoad());
  const b = R.s;
  const name = (b.name || '').trim() || T('مشروع من غير اسم', 'Unnamed project');
  const dp = 2;

  const tile = (k, v, cls) => '<div class="co-stat ' + (cls || '') + '"><div class="k">' + esc(k) + '</div><div class="v num">' + esc(v) + '</div></div>';
  const tiles = '<div class="co-stats">'
    + tile(T('الربح الشهري', 'Monthly profit'), R.profitM == null ? '—' : money(R.profitM, dp), R.profitM == null ? '' : (R.profitM < 0 ? 'red' : 'green'))
    + tile(T('الربح السنوي', 'Annual profit'), R.profitY == null ? '—' : money(R.profitY, dp), R.profitY == null ? '' : (R.profitY < 0 ? 'red' : 'green'))
    + tile(T('وحدات التعادل شهرياً', 'Break-even units a month'), R.beU == null ? '—' : budInt(R.beU))
    + tile(T('تكاليف التأسيس', 'Setup costs'), money(R.oneOff, dp))
    + tile(T('التكاليف الشهرية', 'Monthly costs'), money(R.monthly, dp))
    + '</div>';

  const verdict = '<div class="budverdict ' + (R.profitM == null ? '' : (R.profitM > 0 ? 'ok' : 'bad')) + '">'
    + '<div class="vt">' + esc(R.verdict || '') + '</div>'
    + (R.breaks ? '<div class="vs">' + esc(R.breaks) + '</div>' : '')
    + (R.fix ? '<div class="vs">' + esc(R.fix) + '</div>' : '')
    + '</div>';

  const charts = [];
  if (R.beU != null && R.unitsM){
    charts.push('<div class="budchartbox"><h4>' + esc(T('التعادل مقابل طاقتك', 'Break-even against your volume')) + '</h4>'
      + budBars([
          {n:T('طاقتك المُدخلة', 'Volume entered'), t:budInt(R.unitsM), v:R.unitsM},
          {n:T('ما يجب بيعه', 'Needed to break even'), t:budInt(R.beU), v:R.beU, col:'var(--amber)'}
        ], {labelW:120})
      + '<div class="bsum">' + esc(T('لازم تبيع {p} من طاقتك لكي تغطي التكاليف.', 'You need to sell {p} of your volume to cover costs.', {p: budShare(R.beShare)})) + '</div></div>');
  }
  if (R.months12){
    charts.push('<div class="budchartbox"><h4>' + esc(T('الكاش على 12 شهر', 'Cash over 12 months')) + '</h4>'
      + budLine(R.months12)
      + '<div class="bsum">' + esc(T('الكاش في آخر السنة {a}، والفرق عن البداية {d}.', 'Cash at the end of the year {a}, a change of {d} from the start.', {a: money(R.months12[11].end), d: money(R.months12[11].end - (R.cashAfterStart == null ? 0 : R.cashAfterStart))})) + '</div></div>');
  }
  if (R.buckets && R.buckets.length){
    charts.push('<div class="budchartbox"><h4>' + esc(T('أين الأموال بتروح كل شهر', 'Where the money goes each month')) + '</h4>'
      + budBars(R.buckets.slice(0, 6).map(x => ({n:isEN() ? x.en : x.ar, t:budShare(x.part), v:x.v})), {labelW:110})
      + '<div class="bsum">' + esc(T('أكبر بند {n} ({p})، وإجمالي ما يتصرف شهرياً {t}.', 'The biggest line is {n} ({p}), and the total spent a month is {t}.', {n: isEN() ? R.buckets[0].en : R.buckets[0].ar, p: budShare(R.buckets[0].part), t: money(R.bucketTotal)})) + '</div></div>');
  }

  const tbl = (rows, head) => '<div class="table-wrap"><table class="mini"><thead><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map(r => '<tr>' + r.map((c, i) => '<td' + (i ? ' class="num"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';

  let fileSec = '';
  if (S.budFileRows && S.budFileRows.length){
    const rows = S.budFileRows;
    const body = rows.map(r => [r.label, budInt(r.qty), r.price == null ? '—' : money(r.price, dp), r.cost == null ? '—' : money(r.cost, dp),
      (r.price == null || r.cost == null || !r.price) ? '—' : Math.round((r.price - r.cost) / r.price * 1000) / 10 + '%']);
    fileSec = '<h3 class="pt">' + esc(T('المنتجات في الملف', 'The products in the file')) + '</h3>'
      + tbl(body, [T('الصنف', 'Item'), T('الكمية', 'Quantity'), T('سعر الوحدة', 'Unit price'), T('تكلفة الوحدة', 'Unit cost'), T('الهامش', 'Margin')])
      + '<div class="muted" style="font-size:12px;margin-top:6px">' + esc(T('أرقام التقرير فوق متوسط مرجح على كل المنتجات التي في الملف، إلا منتجًا واحدًا.', 'The report figures above are a weighted average across every product in the file, not one product.')) + '</div>';
  }


  const oneRows = BUD_ONE.filter(f => budNum((b.one || {})[f.k]) != null).map(f => [isEN() ? f.en : f.ar, money(budNum(b.one[f.k]), dp)]);
  const monRows = BUD_MON.filter(f => budNum((b.mon || {})[f.k]) != null).map(f => [isEN() ? f.en : f.ar, money(budNum(b.mon[f.k]), dp)]);

  const parts = [];
  parts.push('<div class="cohead"><div class="cot">' + esc(name) + '</div>'
    + '<div class="cosub">' + esc([b.place, R.fromFile ? T('من ملف: ' + R.fromFile, 'From the file: ' + R.fromFile) : T('بدون ملف — أرقامك التي كتبتها', 'No file: the numbers you entered')].filter(Boolean).join(' · ')) + '</div></div>');
  parts.push(verdict);
  if (fileSec) parts.push(fileSec);
  parts.push(tiles);
  parts.push('<h3 class="pt">' + esc(T('نظرة سريعة', 'At a glance')) + '</h3>');
  parts.push('<div class="budcharts">' + charts.join('') + '</div>');

  parts.push('<h3 class="pt">' + esc(T('التعادل', 'Break-even')) + '</h3>');
  const beRows = [];
  if (R.contrib != null) beRows.push([T('هامش الوحدة (السعر − المتغيرة)', 'Contribution per unit (price − variable)'), money(R.contrib, dp)]);
  if (R.beU != null) beRows.push([T('وحدات التعادل شهرياً', 'Break-even units a month'), budInt(R.beU)]);
  if (R.beDays != null && !R.fromFile) beRows.push([T('وحدات التعادل يومياً', 'Break-even units a day'), budInt(R.beDays)]);
  if (R.beShare != null) beRows.push([T('نسبة من طاقتك', 'Share of your volume'), budShare(R.beShare)]);
  if (R.beRev != null) beRows.push([T('إيراد التعادل شهرياً', 'Break-even revenue a month'), money(R.beRev, dp)]);
  if (R.payback != null) beRows.push([T('استرداد رأس المال (شهور)', 'Capital payback (months)'), budInt(R.payback)]);
  if (R.runway != null) beRows.push([T('الكاش يكفي (شهور)', 'Cash lasts (months)'), budInt(R.runway)]);
  if (R.cashAfterStart != null) beRows.push([T('الكاش بعد التأسيس', 'Cash after setup'), money(R.cashAfterStart, dp)]);
  if (beRows.length) parts.push(tbl(beRows, [T('البند', 'Item'), T('الرقم', 'Figure')]));
  if (R.beWhy) parts.push('<div class="note"><div>ℹ</div><div>' + esc(R.beWhy) + '</div></div>');

  if (R.goal != null){
    parts.push('<h3 class="pt">' + esc(T('الهدف السنوي', 'The annual target')) + '</h3>');
    if (R.goalMet){
      parts.push('<div class="cosum">' + esc(T('هدفك {g} في السنة يتحقق بالأرقام هذه، وفوقه {s}.', 'Your target of {g} a year is met at these numbers, with {s} to spare.', {g: money(R.goal), s: money(R.goalSurplus)})) + '</div>');
    } else if (R.paths && R.paths.length){
      parts.push('<div class="cosum">' + esc(T('الهدف {g} في السنة لا يتحقق بالأرقام هذه. الطرق التي توصله، مرتبة بما يكون تغييره أقل:', 'The target of {g} a year is not met at these numbers. Ways to reach it, ordered by the smallest change:', {g: money(R.goal)})) + '</div>');
      parts.push('<ol class="budpaths">' + R.paths.map(p => '<li><div>' + esc(p.line) + '</div><div class="pf">' + esc(T('المعادلة: ', 'Formula: ')) + esc(isEN() ? p.en : p.ar) + '</div></li>').join('') + '</ol>');
      parts.push('<div class="muted" style="font-size:12px">' + esc(T('الترتيب حسابي، غير معناه إن التغيير سهل في السوق.', 'The order is arithmetic; it does not mean the change is easy in the market.')) + '</div>');
    }
    if (R.volNote) parts.push('<div class="note"><div>ℹ</div><div>' + esc(R.volNote) + '</div></div>');
  }

  if (R.sens){
    parts.push('<h3 class="pt">' + esc(T('لو الأرقام تغيّرت', 'If the numbers change')) + '</h3>');
    parts.push(tbl(R.sens.map(r => [isEN() ? r.en : r.ar, money(r.m, dp), r.diff == null ? '—' : (r.diff >= 0 ? '+' : '−') + money(Math.abs(r.diff), dp)]),
      [T('الحالة', 'Case'), T('الربح الشهري', 'Monthly profit'), T('الفرق', 'Difference')]));
  }

  if (R.must && R.must.length){
    parts.push('<h3 class="pt">' + esc(T('ما يجب التحقق منه', 'What must be true')) + '</h3>');
    parts.push('<ul class="budmust">' + R.must.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>');
  }

  if (oneRows.length || monRows.length){
    parts.push('<h3 class="pt">' + esc(T('الموازنة كاملة', 'The full budget')) + '</h3>');
    if (oneRows.length){
      parts.push('<h4 class="bsub">' + esc(T('مرة واحدة', 'Paid once')) + '</h4>');
      parts.push(tbl(oneRows.concat([[T('الإجمالي', 'Total'), money(R.oneOff, dp)]]), [T('البند', 'Item'), T('المبلغ', 'Amount')]));
    }
    if (monRows.length){
      parts.push('<h4 class="bsub">' + esc(T('كل شهر', 'Every month')) + '</h4>');
      parts.push(tbl(monRows.concat([[T('الإجمالي', 'Total'), money(R.monthly, dp)]]), [T('البند', 'Item'), T('المبلغ', 'Amount')]));
    }
  }

  // ---------- the market: fixed question list, no market data included ----------
  var MQ = [
    [T('كم وحدة بيشتريها عملاؤك المحتملون فعلاً كل شهر بسعرك؟', 'How many units do your likely customers actually buy each month at your price?'),
     T('إن كل ما تعمله بيتباع', 'That everything you make sells')],
    [T('بكم بيبيع غيرك شيء زيها لنفس نوع العميل؟', 'What do others charge for something similar to the same kind of customer?'),
     T('السعر الذي وضعته', 'The price you entered')],
    [T('هل يقبل العميل أقل سعر؟ وأعلى سعر؟ وما الذي يجعله يرفض؟', 'Will the customer accept your lowest price? Your highest? What would make them refuse?'),
     T('السعر وسعر التعادل', 'The price and the break-even price')],
    [T('هل سعر الخام أو المورد يتغير خلال السنة، وممكن تثبته؟', 'Does the raw material price change during the year, and can you fix it?'),
     T('التكلفة المتغيرة للوحدة', 'Variable cost per unit')],
    [T('ماذا تكاليف النقل والتخزين والتوزيع التي لم تُدخلها بعد؟', 'What transport, storage and distribution costs have you not entered yet?'),
     T('التكلفة المتغيرة', 'Variable cost')],
    [T('العميل بيدفع كاش ولا بأجل؟ وبيتأخر قد ماذا؟', 'Do customers pay at once or later, and how late do payments run?'),
     T('النقد الذي في يدك', 'The cash you have')],
    [T('كام شهر ممكن يعدي من غير بيع من أول ما تصرف؟', 'How many months can pass with no sales after you spend?'),
     T('الكاش على 12 شهر', 'Cash over 12 months')],
    [T('فيه مواسم بيقف فيها البيع أو الشغل؟', 'Are there seasons when selling or work stops?'),
     T('أيام الشغل والحجم الشهري', 'Working days and monthly volume')],
    [T('ماذا التراخيص والموافقات والرسوم المطلوبة قبل ما تبدأ؟', 'What licences, approvals and fees are needed before you start?'),
     T('التكاليف ما تتدفع مرة واحدة', 'The costs paid once')]
  ];
  parts.push('<h3 class="pt">' + esc(T('السوق', 'The market')) + '</h3>');
  parts.push('<div class="note"><div>ℹ</div><div><b>' + esc(T('بيانات السوق غير مضمّنة في هذه الدراسة.', 'Market data is not included in this study.')) + '</b> ' + esc(T('لا يوجد أرقام طلب ولا أسعار منافسين ولا معدلات نمو.', 'No demand figures, competitor prices or growth rates.')) + '</div></div>');
  parts.push('<div class="muted" style="font-size:12.5px;margin:10px 0 6px">' + esc(T('اسأل عن الحاجات هذه بنفسك. كل سؤال مربوط بافتراض في الأرقام أعلاه:', 'Find these out yourself. Each question is tied to an assumption in the numbers above:')) + '</div>');
  parts.push(tbl(MQ.map(q => [q[0], q[1]]), [T('سؤال تسأله', 'Question to find out'), T('الافتراض ما يختبره', 'The assumption it tests')]));

  if (R.missing && R.missing.length){
    parts.push('<h3 class="pt">' + esc(T('ناقص لكي الحكم يكون أدق', 'Missing, for a sharper verdict')) + '</h3>');
    parts.push('<div class="note"><div>ℹ</div><div>' + esc(R.missing.join(T('، ', ', '))) + '</div></div>');
  }
  if (R.skipped && R.skipped.length){
    parts.push('<h3 class="pt">' + esc(T('أشياء اتجاهلت', 'Things ignored')) + '</h3>');
    parts.push('<ul class="budmust">' + R.skipped.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>');
  }

  parts.push('<h3 class="pt">' + esc(T('الافتراضات', 'Assumptions')) + '</h3>');
  parts.push('<ul class="budmust">' + R.assumptions.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>');

  parts.push('<div class="pfoot"><div>' + esc(T('كل رقم في التقرير هذا من إدخالك، أو محسوب من إدخالك بمعادلة مكتوبة جنبه. الأداة مابتدورش على أسعار السوق ومابتخترعش أرقام: لو تريد سعر حقيقي، بنجيبه من السوق وبنكتب إنه بحث غير إدخال منك.', 'Every figure here is yours or computed from yours with its formula written beside it. The tool does not look up market prices and does not invent numbers: if you want a real price, we research it and label it as researched, not as yours.')) + '</div></div>');

  $('budPaper').innerHTML = parts.join('');
}


/* ============================================================
   «من ملف مصنع» — التكلفة والربح من ملف الإنتاج
   بتحوّل سطور الملف لأرقام، وبعدها نفس محرك الموازنة بيحسب التقرير.
   ============================================================ */
function budFromFile(){
  const co = S.co;
  if (!co) return;
  const sh = co.sheets[co.idx];
  const rows = coRows();
  const list = [];
  rows.forEach(r => {
    const qty = (r.rec != null && r.rec > 0) ? r.rec : ((r.cnt != null && r.cnt > 0) ? r.cnt : null);
    if (qty == null) return;
    if (r.price == null && r.cost == null) return;
    list.push({label: r.label, qty: qty, price: r.price, cost: r.cost});
  });
  if (!list.length){
    $('coMapErr').textContent = T('لا يوجد سطر فيه كمية وسعر أو تكلفة. راجع تعيين الأعمدة.', 'No row has a quantity with a price or a cost. Check the column mapping.');
    return;
  }
  const num = id => { const el = $(id); const v = el ? budNum(el.value) : null; return v; };
  const totQty = list.reduce((a, r) => a + r.qty, 0);
  let rev = null, varC = null;
  list.forEach(r => { if (r.price != null){ rev = (rev || 0) + r.qty * r.price; } if (r.cost != null){ varC = (varC || 0) + r.qty * r.cost; } });
  const avgPrice = (rev != null && totQty > 0) ? rev / totQty : null;
  const avgCost = (varC != null && totQty > 0) ? varC / totQty : null;

  const inp = {
    name: co.name, place: '', unit: T('وحدة', 'unit'),
    price: avgPrice == null ? '' : String(avgPrice),
    vc: avgCost == null ? '' : String(avgCost),
    units: String(totQty), days: '1',
    cash: num('bf_cash') == null ? '' : String(num('bf_cash')),
    goal: num('bf_goal') == null ? '' : String(num('bf_goal')),
    months: (S.bud && S.bud.months) || 6,
    sp: (S.bud && S.bud.sp) || 10, sr: (S.bud && S.bud.sr) || 10, sv: (S.bud && S.bud.sv) || 20,
    one: {}, mon: {}
  };
  const fx = num('bf_fixed'); if (fx != null) inp.mon.monOther = String(fx);
  const on = num('bf_one'); if (on != null) inp.one.oneOther = String(on);

  S.budFileRows = list;
  S.budRes = budCalc(inp);
  S.budRes.fromFile = co.name + ' — ' + sh.name;
  budSaveFileExtras(inp);
  renderBudRep();
  go('budrep');
}

/* الحاجات ما تتكتب جنب الملف تُحفظ لوحدها لكي متتكتبش كل مرة */
function budSaveFileExtras(inp){
  try {
    const o = JSON.parse(localStorage.getItem('invoiceCheck.budfile.v1') || '{}') || {};
    if (inp.mon && inp.mon.monOther != null) o.fixed = inp.mon.monOther;
    if (inp.one && inp.one.oneOther != null) o.one = inp.one.oneOther;
    if (inp.cash !== '') o.cash = inp.cash;
    if (inp.goal !== '') o.goal = inp.goal;
    localStorage.setItem('invoiceCheck.budfile.v1', JSON.stringify(o));
  } catch(e){}
}
function budLoadFileExtras(){
  let o = {};
  try { o = JSON.parse(localStorage.getItem('invoiceCheck.budfile.v1') || '{}') || {}; } catch(e){}
  const put = (id, v) => { const el = $(id); if (el && v != null && el.value === '') el.value = v; };
  put('bf_fixed', o.fixed); put('bf_one', o.one); put('bf_cash', o.cash); put('bf_goal', o.goal);
}

/* ============================================================
   الوضع الخامس: «أي ملف» — تحليل عام لأي جدول، وخطة عمل من أرقامه
   لا يوجد تعيين أعمدة ولا يوجد افتراضات: بنقرا ما في الملف مثل ما هو.
   كل رقم في التقرير محسوب من خلايا الملف، ومكتوب جنبه كيف اتحسب.
   ============================================================ */

const AN_ID_KW    = ['كود','رمز','باركود','رقم الفاتورة','رقم الطلب','id','code','sku','barcode','reference','ref'];
const AN_NAME_KW  = ['اسم','صنف','منتج','بند','بيان','وصف','عميل','مورد','item','name','product','description','customer','vendor','supplier','account'];
const AN_MONEY_KW = ['سعر','تكلفة','مبلغ','قيمة','إجمالي','صافي','ربح','مصروف','مدفوع','مدين','دائن','price','cost','amount','value','total','net','profit','expense','paid','revenue','sales','debit','credit','balance'];
const AN_QTY_KW   = ['كمية','عدد','وحدات','qty','quantity','units','count','pcs'];
const AN_DATE_KW  = ['تاريخ','يوم','شهر','سنة','فترة','date','day','month','year','period'];

function anNum(v){
  if (v == null) return null;
  return numStrict(v);
}

function anColProfile(sh, i){
  const rows = sh.data;
  const vals = rows.map(d => {
    const c = (d.cells || [])[i];
    return c == null ? '' : String(c).trim();
  });
  const filled = vals.filter(v => v !== '');
  const nums = [], dates = [];
  const freq = {};
  filled.forEach(v => {
    freq[v] = (freq[v] || 0) + 1;
    const n = anNum(v);
    if (n != null) nums.push(n);
    const dt = coDate(v);
    if (dt) dates.push(dt.t);
  });
  const distinct = Object.keys(freq).length;
  let type = 'empty';
  if (filled.length){
    if (nums.length >= filled.length * 0.8) type = 'num';
    else if (dates.length >= filled.length * 0.8) type = 'date';
    else type = 'text';
  }
  const name = (sh.headers[i] || '').trim() || ('#' + (i + 1));
  const norm = normTxt(name);
  const has = list => list.some(k => norm.indexOf(normTxt(k)) >= 0);
  let role = '';
  if (type === 'date' || has(AN_DATE_KW)) role = 'date';
  else if (has(AN_MONEY_KW)) role = 'money';
  else if (has(AN_QTY_KW)) role = 'qty';
  else if (has(AN_ID_KW)) role = 'id';
  else if (has(AN_NAME_KW)) role = 'name';
  if (!role && type === 'num') role = 'num';
  if (!role) role = type === 'text' ? 'text' : '';

  const o = {i: i, name: name, norm: norm, role: role, type: type, filled: filled.length, total: rows.length,
    distinct: distinct, nums: nums, dates: dates, freq: freq, blanks: rows.length - filled.length};

  if (type === 'num' && nums.length){
    const s = nums.slice().sort((a, b) => a - b);
    const sum = s.reduce((a, b) => a + b, 0);
    o.sum = sum; o.mean = sum / s.length; o.min = s[0]; o.max = s[s.length - 1];
    o.median = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    o.zeros = s.filter(x => x === 0).length;
    o.negs = s.filter(x => x < 0).length;
    if (s.length >= 8){
      const q = p => { const k = (s.length - 1) * p; const f = Math.floor(k), c = Math.ceil(k); return f === c ? s[f] : s[f] + (s[c] - s[f]) * (k - f); };
      o.q1 = q(0.25); o.q3 = q(0.75); o.iqr = o.q3 - o.q1;
    }
  }
  if (type === 'date' && dates.length){
    const s = dates.slice().sort((a, b) => a - b);
    o.dMin = s[0]; o.dMax = s[s.length - 1];
  }
  if (type === 'text'){
    o.top = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 5).map(v => ({v: v, n: freq[v]}));
    o.numericShare = filled.length ? nums.length / filled.length : 0;
  }
  return o;
}

function anProfile(sh){
  const cols = sh.headers.map((h, i) => anColProfile(sh, i));
  const P = {sh: sh, cols: cols, rows: sh.rows, width: sh.headers.length};
  P.cells = P.rows * P.width;
  P.blanks = cols.reduce((a, c) => a + c.blanks, 0);
  P.blankPct = P.cells ? P.blanks / P.cells : 0;
  P.empty = cols.filter(c => c.type === 'empty');
  P.nums = cols.filter(c => c.type === 'num');
  P.money = cols.filter(c => c.role === 'money' && c.type === 'num');
  P.qty = cols.filter(c => c.role === 'qty' && c.type === 'num');
  P.dates = cols.filter(c => c.type === 'date');
  P.texts = cols.filter(c => c.type === 'text');
  P.idCol = cols.filter(c => c.role === 'id')[0] || null;
  P.nameCol = cols.filter(c => c.role === 'name' && c.type === 'text')[0]
    || cols.filter(c => c.type === 'text' && c.distinct >= Math.min(5, P.rows))[0] || null;

  /* سطور مكررة */
  const seen = {}, dupRows = [];
  sh.data.forEach((d, k) => {
    const key = (d.cells || []).map(c => String(c == null ? '' : c).trim()).join('\u0001');
    if (key.replace(/\u0001/g, '') === '') return;
    if (seen[key] != null) dupRows.push(d.rowNo); else seen[key] = d.rowNo;
  });
  P.dupRows = dupRows;

  /* سطر إجمالي جوّه البيانات (يُحسب مرتين) */
  P.totalRows = [];
  P.nums.forEach(c => {
    if (c.filled < 4) return;
    const colVals = sh.data.map(d => anNum((d.cells || [])[c.i]));
    const sumAll = colVals.reduce((a, v) => a + (v == null ? 0 : v), 0);
    sh.data.forEach((d, k) => {
      const v = colVals[k];
      if (v == null) return;
      const others = sumAll - v;
      if (Math.abs(v - others) <= Math.max(0.01, Math.abs(others) * 0.005) && Math.abs(v) > 0)
        if (P.totalRows.indexOf(d.rowNo) < 0) P.totalRows.push(d.rowNo);
    });
  });

  /* قيم شاذة */
  P.outliers = [];
  P.nums.forEach(c => {
    if (!c.iqr || c.iqr <= 0) return;
    const hi = c.q3 + 3 * c.iqr, lo = c.q1 - 3 * c.iqr;
    const hits = [];
    sh.data.forEach(d => {
      const v = anNum((d.cells || [])[c.i]);
      if (v == null) return;
      if (v > hi || v < lo) hits.push({rowNo: d.rowNo, v: v});
    });
    if (hits.length) P.outliers.push({col: c, hits: hits});
  });
  return P;
}

function anDateLabel(t){
  if (t == null) return '—';
  const d = new Date(t);
  const y = d.getUTCFullYear(), m = String(d.getUTCMonth() + 1).padStart(2, '0'), dd = String(d.getUTCDate()).padStart(2, '0');
  return '\u200E' + y + '-' + m + '-' + dd + '\u200E';
}

/* ---------- ملاحظات على البيانات ---------- */
function anFindings(P){
  const F = [];
  const add = (sev, title, body, rule) => F.push({sev: sev, title: title, body: body, rule: rule});

  if (P.totalRows.length){
    add('high', T('يوجد سطر إجمالي داخل البيانات', 'There is a totals row inside the data'),
      T('السطر {r} قيمته بتساوي مجموع باقي السطور، فلو حسبت المجموع كله سيُحسب مرتين. امسحه قبل أي حساب.', 'Row {r} equals the sum of every other row, so a total over the whole column counts it twice. Remove it before any calculation.', {r: P.totalRows.slice(0, 3).map(n => '#' + n).join(', ')}),
      T('القاعدة: قيمة السطر = مجموع باقي السطور ±0.5%.', 'Rule: the row equals the sum of the other rows ±0.5%.'));
  }
  if (P.dupRows.length){
    add(P.dupRows.length > P.rows * 0.05 ? 'high' : 'med', T('سطور مكررة', 'Duplicate rows'),
      T('{n} سطر متكرر بنفس القيم بالضبط (أولهم سطر {r}). أي مجموع فيه بيتضاعف بالتكرار هذا.', '{n} rows repeat the same values exactly (first at row {r}). Any total that includes them is doubled.', {n: P.dupRows.length, r: '#' + P.dupRows[0]}),
      T('القاعدة: كل خانات السطر متطابقة.', 'Rule: every cell in the row matches.'));
  }
  if (P.idCol){
    const freq = P.idCol.freq;
    const dups = Object.keys(freq).filter(k => freq[k] > 1 && k !== '');
    if (dups.length){
      add('med', T('كود أو رقم متكرر', 'A repeated code or number'),
        T('عمود «{c}» فيه {n} قيمة متكررة، أكثرها «{v}» اتكررت {k} مرة. هذا يا إما تكرار في التسجيل يا إما أكثر من سطر لنفس الحاجة.', 'Column "{c}" has {n} repeated values; the most repeated is "{v}" ({k} times). Either the same record is entered twice or one item spans several rows.', {c: P.idCol.name, n: dups.length, v: dups[0], k: freq[dups[0]]}),
        T('القاعدة: تكرار القيمة في عمود الكود.', 'Rule: the same value in the code column.'));
    }
  }
  if (P.blanks && P.blankPct > 0.02){
    const worst = P.cols.filter(c => c.blanks > 0).sort((a, b) => b.blanks - a.blanks).slice(0, 3)
      .map(c => '«' + c.name + '» (' + c.blanks + ')').join('، ');
    add(P.blankPct > 0.2 ? 'high' : 'med', T('خانات فاضية', 'Empty cells'),
      T('{n} خانة فاضية من {t} ({p}). أكثرها: {w}. الخانة الفاضية غير صفر، ولو حسبت متوسط عليها النتيجة تتغيّر.', '{n} empty cells out of {t} ({p}). Worst: {w}. An empty cell is not a zero, and it changes any average you take.', {n: P.blanks, t: P.cells, p: anPct(P.blankPct), w: worst}),
      T('القاعدة: عدد الخانات الفاضية ÷ كل الخانات.', 'Rule: empty cells ÷ all cells.'));
  }
  P.outliers.slice(0, 3).forEach(o => {
    const top = o.hits.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
    add('med', T('قيم بعيدة عن باقي العمود', 'Values far from the rest of the column'),
      T('عمود «{c}» فيه {n} قيمة بعيدة (أكبرها {v} في سطر {r}). الوسيط {m}، فالقيمة هذه غير من نفس النوع.', 'Column "{c}" has {n} far-off values (the largest is {v} at row {r}). The median is {m}, so it does not look like the same kind of entry.', {c: o.col.name, n: o.hits.length, v: money(top.v), r: '#' + top.rowNo, m: money(o.col.median)}),
      T('القاعدة: قيمة أكبر من الربع الثالث + 3× المدى الربيعى، أو أصغر من الأول − 3× المدى.', 'Rule: above the third quartile + 3× IQR, or below the first − 3× IQR.'));
  });
  P.nums.forEach(c => {
    if (c.filled >= 8 && c.negs > 0 && c.negs <= c.filled * 0.1)
      add('low', T('قيم سالبة في عمود موجب', 'Negative values in a positive column'),
        T('عمود «{c}» فيه {n} قيمة سالبة من {t}. لو هذه مرتجعات أو خصومات، لازم تتحسب لوحدها لكي المجموع يكون مفهوم.', 'Column "{c}" has {n} negative values out of {t}. If those are returns or discounts, count them separately so the total reads correctly.', {c: c.name, n: c.negs, t: c.filled}),
        T('القاعدة: عدد القيم السالبة ÷ القيم المليانة.', 'Rule: negative values ÷ filled values.'));
  });
  P.cols.forEach(c => {
    if (c.type !== 'empty' && c.distinct === 1 && P.rows > 3)
      add('low', T('عمود بقيمة واحدة', 'A column with one value'),
        T('عمود «{c}» فيه قيمة واحدة في كل السطور («{v}»). غالباً غير مفيد في التحليل، أو النوع هذا كله واحد.', 'Column "{c}" holds one value on every row ("{v}"). It adds nothing to the analysis, or the whole set is the same type.', {c: c.name, v: c.top && c.top.length ? c.top[0].v : ''}),
        T('القاعدة: عدد القيم المختلفة = 1.', 'Rule: distinct values = 1.'));
  });
  P.cols.forEach(c => {
    if (P.rows >= 10 && c.type !== 'empty' && c.filled < P.rows * 0.2)
      add('low', T('عمود شبه فاضي', 'A mostly empty column'),
        T('عمود «{c}» مليان في {n} سطر فقط من {t}.', 'Column "{c}" is filled on only {n} of {t} rows.', {c: c.name, n: c.filled, t: P.rows}),
        T('القاعدة: أقل من 20% من السطور.', 'Rule: under 20% of the rows.'));
  });
  P.cols.forEach(c => {
    if (c.type === 'text' && c.numericShare >= 0.3 && c.numericShare < 0.8)
      add('low', T('عمود مخلوط أرقام ونص', 'A column mixing numbers and text'),
        T('عمود «{c}»: {p} من القيم أرقام والباقي نص. أي حساب عليه هيتخطى النص من غير ما يقول.', 'Column "{c}": {p} of the values are numbers and the rest are text. Any calculation on it silently drops the text.', {c: c.name, p: anPct(c.numericShare)}),
        T('القاعدة: نسبة القيم الرقمية بين 30% و80%.', 'Rule: the share of numeric values is between 30% and 80%.'));
  });
  const today = Date.now();
  P.dates.forEach(c => {
    if (c.dMax && c.dMax > today + 86400000 * 400)
      add('low', T('تواريخ في المستقبل البعيد', 'Dates far in the future'),
        T('عمود «{c}» فيه تاريخ {d}. راجع التاريخ هذا، غالباً غلطة كتابة.', 'Column "{c}" has a date of {d}. Check it; it is usually a typo.', {c: c.name, d: anDateLabel(c.dMax)}),
        T('القاعدة: تاريخ بعد اليوم بأكثر من سنة.', 'Rule: a date more than a year from today.'));
  });
  return F;
}

function anPct(x){ return (Math.round(x * 1000) / 10) + '%'; }

/* ---------- الخطة ---------- */
function anPlan(P, F){
  const A = [];
  const push = (t) => A.push(t);
  if (P.totalRows.length)
    push(T('احذف سطر الإجمالي ({r}) من البيانات، واجعل المجاميع تُحسب من الأداة؛ وإلا فكل مجموع في هذا التقرير يُحسب مرتين.', 'Delete the totals row ({r}) from the data and let the tool add things up. Otherwise every total here counts it twice.', {r: P.totalRows.map(n => '#' + n).join(', ')}));
  if (P.dupRows.length)
    push(T('اشيل {n} سطر مكرر قبل أي رفع أو تسليم، وراجع السطور التي حولها.', 'Remove the {n} duplicate rows before you send or submit the file, and check the rows around them.', {n: P.dupRows.length}));
  if (P.idCol && P.idCol.distinct < P.rows * 0.9)
    push(T('راجع عمود «{c}»: فيه {n} قيمة مختلفة فقط لـ {r} سطر. لو المفروض كل سطر رقمه مختلف، فيه تكرار.', 'Check column "{c}": {n} distinct values for {r} rows. If every row should have its own number, something repeats.', {c: P.idCol.name, n: P.idCol.distinct, r: P.rows}));
  if (P.blanks && P.blankPct > 0.02)
    push(T('املا الخانات الفاضية ({n}) أو سيبها فاضية بقرار: أي متوسط في التقرير هذا اتحسب على المليان فقط.', 'Fill the {n} empty cells or leave them out on purpose: every average here is over the filled cells only.', {n: P.blanks}));
  P.money.slice(0, 2).forEach(c => {
    if (!P.nameCol) return;
    const rows = P.sh.data.map(d => ({label: String(((d.cells || [])[P.nameCol.i]) || '').trim() || ('#' + d.rowNo), v: anNum((d.cells || [])[c.i])}))
      .filter(r => r.v != null).sort((a, b) => b.v - a.v);
    if (!rows.length) return;
    const tot = rows.reduce((a, r) => a + r.v, 0);
    const share = tot ? rows[0].v / tot : 0;
    push(T('«{n}» لوحده {p} من «{c}» ({v} من {t}). هذا البند الذي يستحق المراجعة أولًا: راجع سعره أو تكلفته قبل أي شيء آخر.', '"{n}" alone is {p} of "{c}" ({v} of {t}). That is the line to review first: check its price or cost before anything else.', {n: rows[0].label, p: anPct(share), c: c.name, v: money(rows[0].v), t: money(tot)}));
  });
  if (P.dates.length && P.money.length){
    const dcol = P.dates[0], mcol = P.money[0];
    const byMonth = {};
    P.sh.data.forEach(d => {
      const dt = coDate((d.cells || [])[dcol.i]);
      const v = anNum((d.cells || [])[mcol.i]);
      if (!dt || v == null) return;
      const k = String(dt.y) + '-' + String(dt.mo).padStart(2, '0');
      byMonth[k] = (byMonth[k] || 0) + v;
    });
    const keys = Object.keys(byMonth).sort();
    if (keys.length >= 2){
      const a = byMonth[keys[0]], b = byMonth[keys[keys.length - 1]];
      const diff = b - a;
      push(T('«{c}» {dir} من {v1} في {m1} لـ {v2} في {m2} ({d}). راجع الشهرين هذه الأول.', '"{c}" went {dir} from {v1} in {m1} to {v2} in {m2} ({d}). Start with those two months.', {c: mcol.name, dir: diff >= 0 ? T('زاد', 'up') : T('قل', 'down'), v1: money(a), v2: money(b), m1: keys[0], m2: keys[keys.length - 1], d: (diff >= 0 ? '+' : '−') + money(Math.abs(diff))}));
    }
  }
  if (!A.length)
    push(T('الملف نظيف من ناحية التكرار والخانات الفارغة. الخطوة التالية: حدّد ما تريد معرفته منه (أكبر بند، الاتجاه الشهري، أو مقارنة بمتطلبات)، وأحسبه لك من الأرقام نفسها.', 'The file is clean of duplicates and empty cells. Next step: say what you want from it (biggest line, monthly trend, or a check against your requirements) and I work it out from the same numbers.'));
  return A;
}

/* ---------- التقرير ---------- */
function anTable(rows, head){
  return '<div class="table-wrap"><table class="mini"><thead><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map(r => '<tr>' + r.map((c, i) => '<td' + (i ? ' class="num"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';
}

function anTypeLabel(c){
  if (c.type === 'num') return c.role === 'money' ? T('أرقام (أموال)', 'Numbers (money)') : (c.role === 'qty' ? T('أرقام (كمية)', 'Numbers (quantity)') : T('أرقام', 'Numbers'));
  if (c.type === 'date') return T('تواريخ', 'Dates');
  if (c.type === 'text') return T('نص', 'Text');
  return T('فاضي', 'Empty');
}

function anStatLine(c){
  if (c.type === 'num' && c.filled){
    return T('المجموع {s} · المتوسط {m} · من {a} لـ {b}', 'Total {s} · Average {m} · {a} to {b}', {s: money(c.sum), m: money(c.mean), a: money(c.min), b: money(c.max)});
  }
  if (c.type === 'date' && c.dMin != null){
    return T('من {a} لـ {b}', '{a} to {b}', {a: anDateLabel(c.dMin), b: anDateLabel(c.dMax)});
  }
  if (c.type === 'text' && c.top && c.top.length){
    return T('أكثرها تكراراً: {v} ({n})', 'Most common: {v} ({n})', {v: c.top[0].v, n: c.top[0].n});
  }
  return '—';
}

function anTopTable(P){
  if (!P.nameCol) return '';
  const mcol = P.money[0] || P.qty[0];
  if (!mcol) return '';
  const rows = P.sh.data.map(d => ({
    label: String(((d.cells || [])[P.nameCol.i]) || '').trim() || ('#' + d.rowNo),
    v: anNum((d.cells || [])[mcol.i])
  })).filter(r => r.v != null).sort((a, b) => b.v - a.v);
  if (!rows.length) return '';
  const tot = rows.reduce((a, r) => a + r.v, 0);
  const top = rows.slice(0, 5);
  const body = top.map(r => [r.label, money(r.v), tot ? anPct(r.v / tot) : '—']);
  return '<h3 class="pt">' + esc(T('أكبر 5 بنود في «{c}»', 'The top 5 lines in "{c}"', {c: mcol.name})) + '</h3>'
    + anTable(body, [P.nameCol.name, mcol.name, T('من الإجمالي', 'Of the total')])
    + '<div class="muted" style="font-size:12px;margin-top:6px">' + esc(T('المجموع {t} على {n} سطر. النسبة = قيمة البند ÷ المجموع.', 'Total {t} across {n} rows. Share = the line ÷ the total.', {t: money(tot), n: rows.length})) + '</div>';
}

function renderAny(){
  const A = S.any;
  if (!A || !A.sheets || !A.sheets.length) return;
  const sh = A.sheets[A.idx || 0];
  const P = anProfile(sh);
  A.P = P;
  let F = anFindings(P);
  let plan = anPlan(P, F);
  const I = anPlanInfo(P, sh);
  if (I.isPlan){
    F = anPlanFindings(I).concat(F);
    plan = anPlanActions(I).concat(plan);
  }
  A.F = F;

  const name = A.name || T('ملف', 'File');
  const purpose = I.isPlan
    ? T('خطة عمل: مهام، مسؤولين، تواريخ وتكاليف. التقييم تحت مبني على الخلايا هذه نفسها.',
        'An action plan: tasks, owners, dates and costs. The assessment below is built from those cells.')
    : ((typeof guessPurpose === 'function') ? guessPurpose(sh) : '');
  const dr = P.dates.length ? T(' · من {a} إلى {b}', ' · {a} to {b}', {a: anDateLabel(P.dates[0].dMin), b: anDateLabel(P.dates[0].dMax)}) : '';

  const tiles = '<div class="co-stats">'
    + '<div class="co-stat"><div class="k">' + esc(T('سطور', 'Rows')) + '</div><div class="v num">' + esc(budInt(P.rows)) + '</div></div>'
    + '<div class="co-stat"><div class="k">' + esc(T('أعمدة', 'Columns')) + '</div><div class="v num">' + esc(budInt(P.width)) + '</div></div>'
    + '<div class="co-stat"><div class="k">' + esc(T('خانات مليانة', 'Cells filled')) + '</div><div class="v num">' + esc(anPct(1 - P.blankPct)) + '</div></div>'
    + '<div class="co-stat"><div class="k">' + esc(T('ملاحظات', 'Findings')) + '</div><div class="v num">' + esc(budInt(F.length)) + '</div></div>'
    + '<div class="co-stat"><div class="k">' + esc(T('خطوات الخطة', 'Plan steps')) + '</div><div class="v num">' + esc(budInt(plan.length)) + '</div></div>'
    + '</div>';

  const sevLabel = s => s === 'high' ? T('خطورة عالية', 'High') : (s === 'med' ? T('متوسط', 'Medium') : T('بسيط', 'Low'));
  const findHtml = F.length
    ? F.map(f => '<div class="cofind"><div class="h"><span class="chip ' + (f.sev === 'high' ? 'bad' : (f.sev === 'med' ? 'warn' : 'info')) + '">' + esc(sevLabel(f.sev)) + '</span> ' + esc(f.title) + '</div>'
        + '<div class="b">' + esc(f.body) + '</div><div class="m">' + esc(f.rule) + '</div></div>').join('')
    : '<div class="note"><div>ℹ</div><div>' + esc(T('لا يوجد خطأ في البيانات نفسها: لا يوجد سطر إجمالي داخل البيانات، ولا توجد قيم شاذة واضحة.', 'Nothing wrong in the data itself: no duplicates, no totals row inside the data, and no obvious far-off values.')) + '</div></div>';

  const parts = [];
  parts.push('<div class="cohead"><div class="cot">' + esc(name) + '</div>'
    + '<div class="cosub">' + esc(T('شيت «{s}» · {r} سطر · {c} عمود', 'Sheet "{s}" · {r} rows · {c} columns', {s: sh.name, r: P.rows, c: P.width})) + (dr ? '<span class="dtr">' + esc(dr) + '</span>' : '') + '</div></div>');
  if (purpose) parts.push('<div class="cosum">' + esc(purpose) + '</div>');
  if (A.perFile && A.perFile.length){
    parts.push('<h3 class="pt">' + esc(T('الملفات داخل الملف', 'The files inside')) + '</h3>');
    parts.push(anTable(A.perFile.map(f => [f.file, budInt(f.sheets), budInt(f.rows), budInt(f.cols)]),
      [T('الملف', 'File'), T('شيتات', 'Sheets'), T('سطور', 'Rows'), T('أعمدة', 'Columns')]));
    parts.push('<div class="muted" style="font-size:12px;margin-top:6px">' + esc(T('التحليل تحت مجمّع على كل الملفات. العمود الذي ليس موجودًا في ملف يكون فارغًا.', 'The analysis below combines every file. A column that a file does not have is left blank for its rows.')) + '</div>');
    if (A.skipped && A.skipped.length) parts.push('<div class="muted" style="font-size:12px;margin-top:4px">' + esc(T('تُخطّي: ', 'Skipped: ') + A.skipped.slice(0, 8).join(' · ')) + '</div>');
  }
  parts.push(tiles);
  parts.push('<h3 class="pt">' + esc(T('الخلاصة', 'The short version')) + '</h3>');
  parts.push('<div class="budverdict ' + (F.some(f => f.sev === 'high') ? 'bad' : (F.length ? '' : 'ok')) + '">'
    + '<div class="vt">' + esc(F.some(f => f.sev === 'high')
      ? T('الملف فيه {n} شيء لازم تتصلح قبل ما تعتمد عليه.', 'The file has {n} things to fix before you rely on it.', {n: F.filter(f => f.sev === 'high').length})
      : (F.length ? T('الملف مقروء، وفيه {n} شيء تتحسن.', 'The file reads fine, with {n} things worth improving.', {n: F.length}) : T('الملف نظيف من ناحية البيانات.', 'The data itself is clean.'))) + '</div>'
    + '<div class="vs">' + esc(T('الأرقام كلها من الملف. لا يوجد أي رقم سوق أو متوسط قطاعي أو تخمين.', 'Every figure comes from the file. No market figure, sector average or guess.')) + '</div></div>');

  const planSec = anPlanSection(P, I);
  if (planSec) parts.push(planSec);

  parts.push('<h3 class="pt">' + esc(T('ما في الملف', 'What the file holds')) + '</h3>');
  parts.push(anTable(P.cols.map(c => [c.name, anTypeLabel(c), c.filled + '/' + c.total, budInt(c.distinct), anStatLine(c)]),
    [T('العمود', 'Column'), T('النوع', 'Type'), T('مليان', 'Filled'), T('قيم مختلفة', 'Distinct'), T('الأرقام', 'Figures')]));

  const topT = anTopTable(P);
  if (topT) parts.push(topT);

  const numRows = P.nums.filter(c => c.filled).slice(0, 8).map(c => [c.name, money(c.sum), money(c.mean), money(c.min), money(c.max)]);
  if (numRows.length){
    parts.push('<h3 class="pt">' + esc(T('أرقام الأعمدة الرقمية', 'Figures for the numeric columns')) + '</h3>');
    parts.push(anTable(numRows, [T('العمود', 'Column'), T('المجموع', 'Total'), T('المتوسط', 'Average'), T('الأصغر', 'Smallest'), T('الأكبر', 'Largest')]));
  }

  parts.push('<h3 class="pt">' + esc(T('ملاحظات على البيانات', 'Notes on the data')) + '</h3>');
  parts.push(findHtml);

  parts.push('<h3 class="pt">' + esc(T('الخطة', 'The plan')) + '</h3>');
  parts.push('<ol class="budpaths">' + plan.map(p => '<li><div>' + esc(p) + '</div></li>').join('') + '</ol>');

  parts.push('<h3 class="pt">' + esc(T('الطريقة', 'How this was worked out')) + '</h3>');
  parts.push('<ul class="budmust">'
    + '<li>' + esc(T('كل رقم هنا مجموع أو متوسط أو عدد محسوب من خلايا الشيت هذا، ولا يوجد رقم من خارج الملف.', 'Every figure here is a sum, average or count computed from this sheet. Nothing comes from outside the file.')) + '</li>'
    + '<li>' + esc(T('الخانة الفاضية تُحسب فاضية غير صفر، والمتوسطات على المليان فقط.', 'An empty cell counts as empty, not zero, and averages are over filled cells only.')) + '</li>'
    + '<li>' + esc(T('التواريخ تُقرأ بالشكل يوم/شهر/سنة، والملف التي فيه تواريخ مكتوبة بأسماء الشهور بتتساب من غير تخمين.', 'Dates are read day/month/year; dates written with month names are left out rather than guessed.')) + '</li>'
    + '<li>' + esc(T('لا توجد بيانات سوق ولا أسعار منافسين ولا متوسطات قطاعية في التحليل هذا.', 'There is no market data, competitor pricing or sector average in this analysis.')) + '</li>'
    + '</ul>');

  parts.push('<div class="pfoot"><div>' + esc(T('الأداة تقرأ الملف في المتصفح فقط، وغير بترفع شيء لأي سيرفر. لو تريد تحليل أعمق لعمود معيّن أو مقارنة بمتطلباتك، قول وأنا أحسبها من نفس الأرقام.', 'The file is read in the browser only and nothing is uploaded. If you want a deeper look at one column or a check against your requirements, say so and I work it out from the same numbers.')) + '</div></div>');

  $('anyPaper').innerHTML = parts.join('');
  const sel = $('anySheetSel');
  if (sel){
    sel.innerHTML = A.sheets.map((s, i) => '<option value="' + i + '"' + (i === (A.idx || 0) ? ' selected' : '') + '>' + esc(s.name) + ' (' + s.rows + ')</option>').join('');
    sel.onchange = () => { A.idx = Number(sel.value); renderAny(); };
  }
  const meta = $('anyMeta');
  if (meta) meta.textContent = A.name + ' — ' + sh.name;
}

async function loadAnyFile(files){
  $('loadErr').textContent = '';
  const f = files[0];
  if (!f) return;
  if (files.length > 1) $('loadErr').textContent = T('الوضع هذا بيحلل ملف واحد. هحلل أول ملف ({n}).', 'This mode analyses one file. Analysing the first one ({n}).', {n: f.name});
  const wb = await readWorkbook(f);
  if (!wb || wb.error){ $('loadErr').textContent = (wb && wb.error) || T('غير قادر أقرا الملف.', 'I cannot read this file.'); return; }
  const sheets = [];
  wb.sheets.forEach(sh => { const a = analyzeSheet(sh.name, sh.rows); if (a && a.data.length) sheets.push(a); });
  if (!sheets.length){
    $('loadErr').textContent = T('لا يوجد جدول مفهوم في الملف هذا. لازم يكون فيه صف عناوين وسطور تحته.', 'No readable table in this file. It needs a header row with data under it.');
    return;
  }
  S.any = {name: wb.name || f.name, sheets: sheets, idx: 0};
  renderAny();
  go('any');
}

/* ============================================================
   الاتجاه التاني: خطة مرفوعة — تقييم ونتائج
   لو الملف شكله خطة عمل، بنقيّمها: مين مسؤول، إمتى، بكام،
   وأين تتعطل، وما الذي يتغير. لا توجد معايير من خارج الملف.
   ============================================================ */

const AN_TASK_KW   = ['مهمة','مهام','خطوة','خطوات','نشاط','إجراء','مرحلة','بند العمل','task','step','activity','action','milestone','deliverable','work item'];
const AN_OWNER_KW  = ['مسؤول','مالك','منفذ','الجهة','owner','assignee','responsible','lead','who'];
const AN_STATUS_KW = ['حالة','الحالة','الوضع','نسبة الإنجاز','status','state','progress'];
const AN_START_KW  = ['بداية','بدء','يبدأ','start','begin','from'];
const AN_END_KW    = ['نهاية','انتهاء','تسليم','استحقاق','deadline','due','end','finish','target date'];
const AN_REV_KW    = ['إيراد','ايراد','مبيعات','دخل','عائد','revenue','income','sales','return'];

function anPlanInfo(P, sh){
  const byKw = (list, cols) => cols.filter(c => list.some(k => c.norm.indexOf(normTxt(k)) >= 0))[0] || null;
  const sheetName = normTxt(sh.name || '');
  const nameHit = /خطة|خطه|plan|roadmap|برنامج/.test(sheetName);

  const taskCol = byKw(AN_TASK_KW, P.texts) || (nameHit ? P.nameCol : null);
  const ownerCol = byKw(AN_OWNER_KW, P.texts);
  const statusCol = byKw(AN_STATUS_KW, P.texts);
  const startCol = byKw(AN_START_KW, P.dates);
  const endCol = byKw(AN_END_KW, P.dates) || (P.dates.length && !startCol ? P.dates[0] : (P.dates.length > 1 ? P.dates[1] : null));
  const costCol = byKw(['ميزانية','موازنة','تكلفة','budget','cost','amount','spend'], P.nums) || P.money[0] || null;
  const revCol = byKw(AN_REV_KW, P.nums);

  const isPlan = !!(nameHit || taskCol) && (!!ownerCol || !!endCol || !!statusCol || !!costCol || P.texts.length > 0);
  const I = {isPlan: isPlan, taskCol: taskCol, ownerCol: ownerCol, statusCol: statusCol,
    startCol: startCol, endCol: endCol, costCol: costCol, revCol: revCol, sh: sh};

  if (!isPlan) return I;

  const cell = (d, c) => c ? String(((d.cells || [])[c.i]) == null ? '' : (d.cells || [])[c.i]).trim() : '';
  const rows = sh.data.filter(d => {
    if (P.totalRows.indexOf(d.rowNo) >= 0) return false;
    return cell(d, taskCol) !== '';
  });
  I.rows = rows;
  I.tasks = rows.length;
  I.dated = rows.filter(d => { const c = endCol || startCol; return c && coDate(cell(d, c)); });
  I.owned = rows.filter(d => cell(d, ownerCol) !== '');
  I.costed = rows.filter(d => costCol && anNum(cell(d, costCol)) != null);
  I.totalCost = I.costed.reduce((a, d) => a + anNum(cell(d, costCol)), 0);

  const doneWords = ['تم','خلص','مكتمل','منتهي','منجز','done','complete','completed','closed','finished'];
  I.overdue = I.dated.filter(d => {
    const c = endCol || startCol;
    const dt = coDate(cell(d, c));
    const st = normTxt(cell(d, statusCol));
    const isDone = doneWords.some(w => st.indexOf(normTxt(w)) >= 0);
    return dt && dt.t < Date.now() - 86400000 && !isDone;
  });
  I.badOrder = (startCol && endCol) ? rows.filter(d => {
    const a = coDate(cell(d, startCol)), b = coDate(cell(d, endCol));
    return a && b && b.t < a.t;
  }) : [];
  I.lastDate = I.dated.length ? Math.max.apply(null, I.dated.map(d => { const c = endCol || startCol; return coDate(cell(d, c)).t; })) : null;
  I.statuses = {};
  rows.forEach(d => { const s = cell(d, statusCol); if (s) I.statuses[s] = (I.statuses[s] || 0) + 1; });
  I.revTotal = revCol ? rows.reduce((a, d) => a + (anNum(cell(d, revCol)) || 0), 0) : null;

  I.byMonth = {};
  if (costCol && I.dated.length){
    rows.forEach(d => {
      const c = endCol || startCol;
      const dt = coDate(cell(d, c));
      const v = anNum(cell(d, costCol));
      if (!dt || v == null) return;
      const k = dt.y + '-' + String(dt.mo).padStart(2, '0');
      const o = I.byMonth[k] || (I.byMonth[k] = {v: 0, n: 0});
      o.v += v; o.n++;
    });
  }
  return I;
}

function anPlanFindings(I){
  const F = [];
  if (!I.isPlan) return F;
  const add = (sev, title, body, rule) => F.push({sev: sev, title: title, body: body, rule: rule});
  const cell = (d, c) => c ? String(((d.cells || [])[c.i]) == null ? '' : (d.cells || [])[c.i]).trim() : '';

  if (I.overdue.length)
    add('high', T('مهام فات تاريخها', 'Tasks past their date'),
      T('{n} مهمة من {t} تاريخها عدّى ومكتوب إنها ما زال غير خلصت، أولها «{x}». الخطة التي فيها مهام فائتة أصبحت قائمة متأخرات.', '{n} of {t} tasks are past their date and not marked done; the first is "{x}". A plan with overdue tasks has become a backlog.', {n: I.overdue.length, t: I.tasks, x: cell(I.overdue[0], I.taskCol) || '#' + I.overdue[0].rowNo}),
      T('القاعدة: تاريخ النهاية قبل اليوم والحالة غير «تم».', 'Rule: the end date is before today and the status is not done.'));

  if (I.badOrder.length)
    add('high', T('مهام بتنتهي قبل ما تبدأ', 'Tasks that end before they start'),
      T('{n} مهمة تاريخ نهايتها قبل بدايتها، فأي ترتيب زمني مبني عليها غلط.', '{n} tasks end before they start, so any timeline built on them is wrong.', {n: I.badOrder.length}),
      T('القاعدة: تاريخ النهاية < تاريخ البداية.', 'Rule: end date < start date.'));

  const noOwner = I.tasks - I.owned.length;
  if (I.ownerCol && noOwner > 0)
    add(noOwner > I.tasks * 0.3 ? 'med' : 'low', T('مهام من غير مسؤول', 'Tasks with no owner'),
      T('{n} مهمة من {t} لا يوجد جنبها اسم حد. المهمة التي لا مسؤول لها لا تُنفَّذ.', '{n} of {t} tasks have no name against them. A task with no owner does not get done.', {n: noOwner, t: I.tasks}),
      T('القاعدة: خانة المسؤول فاضية.', 'Rule: the owner cell is empty.'));
  else if (!I.ownerCol)
    add('med', T('لا يوجد عمود مسؤول', 'No owner column'),
      T('الخطة مفيهاش عمود يقول مين المسؤول عن كل مهمة، فلا يوجد طريقة تعرف مين متأخر.', 'The plan has no column saying who owns each task, so there is no way to tell who is behind.', {}),
      T('القاعدة: لا يوجد عمود عناوينه فيها «مسؤول / مالك / owner».', 'Rule: no column headed owner, assignee or responsible.'));

  const noDate = I.tasks - I.dated.length;
  if (noDate > 0)
    add(noDate > I.tasks * 0.3 ? 'med' : 'low', T('مهام من غير تاريخ', 'Tasks with no date'),
      T('{n} مهمة من {t} لا يوجد ليها تاريخ. ما لا تاريخ له لا يُحسب في أي جدول زمني، وسيظهر أنه متأخر.', '{n} of {t} tasks have no date. Anything without a date cannot sit on a timeline and will never show up as late.', {n: noDate, t: I.tasks}),
      T('القاعدة: خانة التاريخ فاضية.', 'Rule: the date cell is empty.'));

  if (I.costCol && I.costed.length < I.tasks)
    add('low', T('مهام من غير تكلفة', 'Tasks with no cost'),
      T('{n} مهمة من {t} لا يوجد ليها تكلفة، فالإجمالي {c} أقل من الحقيقة.', '{n} of {t} tasks have no cost, so the total of {c} is below the real one.', {n: I.tasks - I.costed.length, t: I.tasks, c: money(I.totalCost)}),
      T('القاعدة: خانة التكلفة فاضية.', 'Rule: the cost cell is empty.'));

  if (I.revTotal != null && I.costed.length && I.revTotal < I.totalCost)
    add('high', T('الإيراد في الخطة أقل من التكلفة', 'The plan earns less than it costs'),
      T('الإيراد الذي في الخطة {r} والتكلفة {c}، فالفرق {d}. الخطة كذلك بتخسر بأرقامها هي، قبل أي ظرف خارجي.', 'The plan shows {r} of revenue against {c} of cost, a gap of {d}. On its own numbers it loses money before anything external goes wrong.', {r: money(I.revTotal), c: money(I.totalCost), d: money(I.revTotal - I.totalCost)}),
      T('القاعدة: مجموع الإيراد − مجموع التكلفة.', 'Rule: total revenue − total cost.'));
  return F;
}

function anPlanActions(I){
  const A = [];
  if (!I.isPlan) return A;
  if (I.overdue.length) A.push(T('اقفل أو أعد جدولة {n} مهمة فات تاريخها قبل أي شيء آخر، واكتب لكل واحدة تاريخ جديد.', 'Close or reschedule the {n} overdue tasks first, and give each one a new date.', {n: I.overdue.length}));
  if (I.badOrder.length) A.push(T('صحّح {n} مهمة نهايتها قبل بدايتها، وإلا الترتيب كله غلط.', 'Fix the {n} tasks that end before they start, or the whole order is wrong.', {n: I.badOrder.length}));
  const noOwner = I.tasks - I.owned.length;
  if (I.ownerCol && noOwner) A.push(T('اكتب اسم مسؤول لكل مهمة ({n} مهمة ناقصة).', 'Put a name against every task ({n} are missing one).', {n: noOwner}));
  const noDate = I.tasks - I.dated.length;
  if (noDate) A.push(T('حدد تاريخ لكل مهمة ({n} مهمة من غير تاريخ).', 'Give every task a date ({n} have none).', {n: noDate}));
  if (I.costCol && I.costed.length < I.tasks) A.push(T('كمّل تكلفة المهام الناقصة ({n})، لأن الإجمالي الحالي {c} أقل من الحقيقة.', 'Fill in the missing task costs ({n}); the current total of {c} is below the real one.', {n: I.tasks - I.costed.length, c: money(I.totalCost)}));
  if (I.revTotal != null && I.costed.length && I.revTotal < I.totalCost) A.push(T('الخطة بأرقامها هذه بتخسر {d}. قبل التنفيذ: قلل التكلفة، أو ارفع الإيراد، أو قسّمها مراحل تبدأ بالجزء ما يغطي نفسه.', 'On these numbers the plan loses {d}. Before starting: cut the cost, raise the revenue, or phase it so the first stage pays for itself.', {d: money(I.totalCost - I.revTotal)}));
  if (I.byMonth && Object.keys(I.byMonth).length >= 2){
    const keys = Object.keys(I.byMonth).sort();
    const top = keys.slice().sort((a, b) => I.byMonth[b].v - I.byMonth[a].v)[0];
    A.push(T('أكبر شهر في الصرف {m} ({v}). راجعه: لو المبلغ هذا غير متاح في وقته، الخطة بتتوقف عنده.', 'The heaviest spending month is {m} ({v}). Check it: if that money is not available then, the plan stops there.', {m: top, v: money(I.byMonth[top].v)}));
  }
  return A;
}

function anPlanSection(P, I){
  if (!I.isPlan) return '';
  const cell = (d, c) => c ? String(((d.cells || [])[c.i]) == null ? '' : (d.cells || [])[c.i]).trim() : '';
  const dateFmt = v => { const dt = coDate(v); return dt ? anDateLabel(dt.t) : (v || '—'); };
  const head = [T('المهمة', 'Task')];
  if (I.ownerCol) head.push(T('المسؤول', 'Owner'));
  if (I.startCol) head.push(T('البداية', 'Start'));
  if (I.endCol) head.push(T('النهاية', 'End'));
  if (I.statusCol) head.push(T('الحالة', 'Status'));
  if (I.costCol) head.push(T('التكلفة', 'Cost'));

  const rows = I.rows.slice(0, 15).map(d => {
    const r = [cell(d, I.taskCol) || ('#' + d.rowNo)];
    if (I.ownerCol) r.push(cell(d, I.ownerCol) || '—');
    if (I.startCol) r.push(dateFmt(cell(d, I.startCol)));
    if (I.endCol) r.push(dateFmt(cell(d, I.endCol)));
    if (I.statusCol) r.push(cell(d, I.statusCol) || '—');
    if (I.costCol){ const v = anNum(cell(d, I.costCol)); r.push(v == null ? '—' : money(v)); }
    return r;
  });

  const out = [];
  out.push('<h3 class="pt">' + esc(T('الخطة التي رفعتها', 'The plan you uploaded')) + '</h3>');
  out.push('<div class="cosum">' + esc(T('{n} مهمة. منها {d} بتاريخ، و{o} بمسؤول، و{c} بتكلفة. إجمالي التكلفة {t}{last}.',
    '{n} tasks: {d} with a date, {o} with an owner, {c} with a cost. Total cost {t}{last}.',
    {n: I.tasks, d: I.dated.length, o: I.owned.length, c: I.costed.length, t: money(I.totalCost),
     last: I.lastDate ? T('، وآخر تاريخ فيها ' + anDateLabel(I.lastDate), ', the last date being ' + anDateLabel(I.lastDate)) : ''})) + '</div>');
  out.push(anTable(rows, head));
  if (I.rows.length > 15) out.push('<div class="muted" style="font-size:12px;margin-top:6px">' + esc(T('أول 15 مهمة من {n}.', 'The first 15 of {n} tasks.', {n: I.rows.length})) + '</div>');

  if (I.byMonth && Object.keys(I.byMonth).length){
    const keys = Object.keys(I.byMonth).sort();
    out.push('<h4 class="bsub">' + esc(T('الصرف على شهور الخطة', 'Spend across the plan months')) + '</h4>');
    out.push(anTable(keys.map(k => ['\u200E' + k + '\u200E', budInt(I.byMonth[k].n), money(I.byMonth[k].v)]),
      [T('الشهر', 'Month'), T('مهام', 'Tasks'), T('التكلفة', 'Cost')]));
  }

  if (I.statuses && Object.keys(I.statuses).length){
    const st = Object.keys(I.statuses).sort((a, b) => I.statuses[b] - I.statuses[a]).slice(0, 6);
    out.push('<h4 class="bsub">' + esc(T('الحالة مثل ما هي مكتوبة', 'Status as written')) + '</h4>');
    out.push(anTable(st.map(s => [s, budInt(I.statuses[s])]), [T('الحالة', 'Status'), T('مهام', 'Tasks')]));
  }

  const bad = I.overdue.length || I.badOrder.length || (I.revTotal != null && I.costed.length && I.revTotal < I.totalCost);
  const v1 = bad
    ? T('الخطة هذه غير جاهزة للتنفيذ بأرقامها: {r}.', 'This plan is not ready to run on its own numbers: {r}.', {r: [
        I.overdue.length ? (I.overdue.length === 1 ? T('مهمة واحدة فايتة', '1 overdue task') : T('{n} مهام فايتة', '{n} overdue tasks', {n: I.overdue.length})) : '',
        I.badOrder.length ? (I.badOrder.length === 1 ? T('مهمة واحدة بترتيب مقلوب', '1 task in reversed order') : T('{n} مهام بترتيب مقلوب', '{n} tasks in reversed order', {n: I.badOrder.length})) : '',
        (I.revTotal != null && I.costed.length && I.revTotal < I.totalCost) ? T('إيراد أقل من التكلفة', 'revenue below cost') : ''
      ].filter(Boolean).join('، ')})
    : T('الخطة متسقة داخلياً: كل مهمة ليها تاريخ ومسؤول، ولا يوجد ترتيب مقلوب، والإيراد غير أقل من التكلفة.', 'The plan is internally consistent: every task has a date and an owner, no reversed order, and revenue is not below cost.');
  const v2 = I.costCol
    ? T('ما تطلعه بأرقامها: {t} تكلفة على {n} مهمة{rev}.', 'What it produces on its numbers: {t} of cost across {n} tasks{rev}.', {t: money(I.totalCost), n: I.tasks, rev: I.revTotal != null ? T('، مقابل إيراد {r}، أي فرق {d}', ', against {r} of revenue, a difference of {d}', {r: money(I.revTotal), d: money(I.revTotal - I.totalCost)}) : ''})
    : '';
  out.push('<div class="budverdict ' + (bad ? 'bad' : 'ok') + '"><div class="vt">' + esc(v1) + '</div>' + (v2 ? '<div class="vs">' + esc(v2) + '</div>' : '') + '</div>');
  return out.join('');
}


/* ---------- البحث ---------- */

/* ---------- الرفع ---------- */

/* ============================================================
   الوضع التلقائي: الملف يدخل، والأداة تعرف نوعه لوحدها وتشغّل
   التحليل المناسب فورًا. الاختيار اليدوي باقي مثل ما هو تحت.
   ============================================================ */

const AUTO_INV_W  = ['فاتورة','فواتير','invoice','bill'];
const AUTO_TAX_W  = ['ضريبة','vat','tax'];
const AUTO_CUST_W = ['عميل','customer'];
const AUTO_STOCK_W = ['مخزون','رصيد','stock','inventory','on hand','المتاح','متاح','available'];
const AUTO_MIN_W  = ['حد أدنى','الحد الأدنى','نقطة الطلب','reorder','min level'];
const AUTO_CO_W   = ['جرد','عجز','معدود','مسجل','stocktake','variance','shortage'];
const AUTO_BUD_W  = ['موازنة','budget','الفعلي','actual'];

function autoHas(hs, list){ return list.some(k => hs.indexOf(normTxt(k)) >= 0); }

function autoPickMode(wb, fname){
  let best = {mode: 'any', score: 0, why: T('جدول بيانات عام', 'a general data table'), whyAr: 'جدول بيانات عام', whyEn: 'a general data table'};
  const take = (mode, score, whyAr, whyEn) => {
    if (score > best.score) best = {mode: mode, score: score, why: T(whyAr, whyEn), whyAr: whyAr, whyEn: whyEn};
  };

  (wb.sheets || []).forEach(sh => {
    let a = null;
    try { a = analyzeSheet(sh.name, sh.rows); } catch (e) { a = null; }
    if (!a || !a.data.length) return;
    let P = null;
    try { P = anProfile(a); } catch (e) { P = null; }
    const hs = ' ' + (a.headers || []).map(h => normTxt(h)).join(' ') + ' ';
    const shn = normTxt(sh.name);
    const qtyCols = P ? P.qty.length : 0;
    const hasQty = qtyCols > 0;
    const hasMoney = !!(P && P.money.length);
    const hasCode = !!(P && P.idCol);
    const hasDate = !!(P && P.dates.length);
    const hasCust = autoHas(hs, AUTO_CUST_W);

    let inv = 0;
    if (autoHas(hs, AUTO_INV_W) || shn.indexOf(normTxt('فاتورة')) >= 0 || shn.indexOf('invoice') >= 0) inv += 4;
    if (autoHas(hs, AUTO_TAX_W)) inv += 3;
    if (hasCust && hasQty && hasMoney) inv += 2;
    if (hasCode && hasQty && hasMoney) inv += 1;
    // اقتراح الفواتير من غير رقم فاتورة: عمودين على الأقل من (سعر/كمية/إجمالي/ضريبة)
    const moneySignals = (hasQty ? 1 : 0) + (hasMoney ? 1 : 0) + (autoHas(hs, AUTO_TAX_W) ? 1 : 0);
    if (moneySignals >= 2) inv += 4;
    if (inv && !(hasQty && hasMoney) && moneySignals < 2) inv = 0;


    let co = 0;
    if (autoHas(hs, AUTO_CO_W)) co += 4;
    if (autoHas(hs, AUTO_BUD_W) || shn.indexOf(normTxt('موازنة')) >= 0) co += 2;
    if (qtyCols >= 2) co += 2;
    if (hasDate && hasCust) co -= 1;

    take('invoice', inv, 'الملف فيه فواتير', 'the file holds invoices');
    take('co', co, 'الملف فيه جرد وعجز وموازنة', 'the file holds a stock count and a budget');
  });

  if (best.score < 4) return {mode: 'any', score: best.score, why: T('جدول بيانات عام', 'a general data table'), whyAr: 'جدول بيانات عام', whyEn: 'a general data table'};
  return {mode: best.mode, score: best.score, why: best.why, whyAr: best.whyAr, whyEn: best.whyEn};
}

function autoLabel(m){
  if (m === 'invoice') return T('فحص فواتير', 'Invoice check');
  if (m === 'co') return T('تحليل شركة', 'Company analysis');
  if (m === 'bud') return T('التكلفة ودراسة الجدوى', 'Cost and feasibility');
  if (m === 'file') return T('متطلباتك', 'Your requirements');
  return T('تحليل عام', 'General analysis');
}

function showAutoNotice(pick, name){
  const el = $('autoNotice');
  if (!el) return;
  if (!pick){
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');
  const whyTxt = pick.whyAr ? T(pick.whyAr, pick.whyEn || pick.why) : pick.why;
  el.innerHTML = '<span class="chip info">' + esc(T('تلقائي', 'Automatic')) + '</span>'
    + '<span class="anowhy">' + esc(T('عرفته: {m} — {w}.', 'Picked: {m} — {w}.', {m: autoLabel(pick.mode), w: whyTxt})) + '</span>'
    + '<div style="flex:1"></div>'
    + '<button class="btn ghost sm" id="btnAutoChange" type="button">' + esc(T('غير هذا؟ غيّر الوضع', 'Not this? Change the mode')) + '</button>';
  const b = $('btnAutoChange');
  if (b) b.onclick = () => openModePanel();
}

function openModePanel(){
  /* المحدد مخفي في الرئيسية بتصميم المرحلة ١ — الزر يجب أن يعرضه فعلًا، لا أن يفعل شيئًا. */
  const seg = $('modeSeg');
  const hidden = !seg || getComputedStyle(seg).display === 'none';
  if (hidden) document.body.classList.add('show-modes');
  const d = $('morePanel');
  if (d){ d.open = true; }
  if (seg) seg.scrollIntoView({behavior: 'smooth', block: 'center'});
}

async function autoRun(pick, files){
  S.autoPick = pick;
  S.mode = (pick.mode === 'invoice' || pick.mode === 'co' || pick.mode === 'any') ? pick.mode : 'any';
  try { setModeCopy(); setSteps(); } catch (e) {}
  showAutoNotice(pick);
  if (S.mode === 'co') return loadCoFile(files);
  if (S.mode === 'any') return loadAnyFile(files);
  await loadFiles(files);
  if (!S.invoices || !S.invoices.length){
    S.mode = 'any';
    try { setModeCopy(); setSteps(); } catch (e) {}
    return loadAnyFile(files);
  }
}

async function autoLoad(files){
  $('loadErr').textContent = '';
  const f = files[0];
  if (!f) return;
  const wb = await readWorkbook(f);
  if (!wb || wb.error){
    $('loadErr').textContent = (wb && wb.error) || T('غير قادر أقرا الملف.', 'I cannot read this file.');
    return;
  }
  let pick = autoPickMode(wb, f.name);
  /* PDF فاتورة: العمود الذي اسمه مشوّه بيخلي التعرّف ما يشوفش «فاتورة»، فبنستخدم النص نفسه. */
  if (/[.](pdf)$/i.test(String(f.name || '')) && pick.mode === 'any'){
    let txt = '';
    try { txt = (wb.sheets || []).map(function(sh){ return (sh.rows || []).map(function(r){ return (r || []).join(' '); }).join(' '); }).join(' '); } catch (e) { txt = ''; }
    if (/فاتورة|invoice|ضريبة|vat|total/i.test(txt)){
      pick = {mode: 'invoice', score: 9, why: T('الملف فيه فاتورة', 'the file holds an invoice'), whyAr: 'الملف فيه فاتورة', whyEn: 'the file holds an invoice'};
    }
  }
  return autoRun(pick, files);
}

/* ============================================================
   ملف واحد جواه ملفات: نفتح الـ zip في المتصفح، نطلّع منه
   كل xlsx / xls / csv، ونعمل تحليل واحد مجمّع + سطر لكل ملف.
   لا يوجد سيرفر ولا يوجد رفع: كل شيء يُحل داخل الصفحة.
   ============================================================ */

function zipU16(dv, o){ return dv.getUint16(o, true); }
function zipU32(dv, o){ return dv.getUint32(o, true); }

function zipEntries(buf){
  const dv = new DataView(buf);
  let eocd = -1;
  const min = Math.max(0, buf.byteLength - 66000);
  for (let i = buf.byteLength - 22; i >= min; i--){
    if (dv.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = zipU16(dv, eocd + 10);
  let off = zipU32(dv, eocd + 16);
  const out = [];
  for (let k = 0; k < count; k++){
    if (off + 46 > buf.byteLength || dv.getUint32(off, true) !== 0x02014b50) break;
    const method = zipU16(dv, off + 10);
    const csize = zipU32(dv, off + 20);
    const usize = zipU32(dv, off + 24);
    const nameLen = zipU16(dv, off + 28);
    const extraLen = zipU16(dv, off + 30);
    const cmtLen = zipU16(dv, off + 32);
    const lho = zipU32(dv, off + 42);
    let name = '';
    try { name = new TextDecoder('utf-8').decode(new Uint8Array(buf, off + 46, nameLen)); }
    catch (e) { name = ''; }
    off += 46 + nameLen + extraLen + cmtLen;
    if (!name || name.slice(-1) === '/') continue;
    if (lho + 30 > buf.byteLength) continue;
    const lnameLen = zipU16(dv, lho + 26);
    const lextraLen = zipU16(dv, lho + 28);
    const start = lho + 30 + lnameLen + lextraLen;
    if (start + csize > buf.byteLength) continue;
    out.push({name: name, method: method, data: new Uint8Array(buf, start, csize), size: usize});
  }
  return out;
}

async function zipInflate(u8){
  if (typeof DecompressionStream === 'undefined') throw new Error('no-inflate');
  const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function zipBaseName(p){
  const parts = String(p).split('/');
  return parts[parts.length - 1];
}
function zipIsSheet(n){ return /\.(xlsx|xlsm|xls|csv)$/i.test(n); }
function zipSkipName(n){
  const b = zipBaseName(n);
  return /^\./.test(b) || /^__MACOSX\//.test(n) || /^~\$/.test(b) || /\.DS_Store$/i.test(b);
}

/* يرجّع {files:[File], skipped:[أسماء], failed:bool} */
async function expandZip(file){
  const buf = await file.arrayBuffer();
  const entries = zipEntries(buf);
  if (!entries) return {files: [], skipped: [], failed: true};
  const files = [], skipped = [];
  for (let i = 0; i < entries.length; i++){
    const e = entries[i];
    if (zipSkipName(e.name)) continue;
    if (!zipIsSheet(e.name)){ skipped.push(zipBaseName(e.name)); continue; }
    let bytes = e.data;
    if (e.method === 8){
      try { bytes = await zipInflate(e.data); }
      catch (err) { skipped.push(zipBaseName(e.name)); continue; }
    } else if (e.method !== 0){
      skipped.push(zipBaseName(e.name));
      continue;
    }
    const name = zipBaseName(e.name);
    const type = /\.csv$/i.test(name) ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    try { files.push(new File([bytes], name, {type: type})); }
    catch (err) { files.push(new Blob([bytes], {type: type})); files[files.length - 1].name = name; }
  }
  return {files: files, skipped: skipped, failed: false};
}

/* ---------- تحليل ملفات متعددة ---------- */
async function autoLoadMulti(files){
  const wbs = [];
  for (let i = 0; i < files.length; i++){
    const wb = await readWorkbook(files[i]);
    if (wb && !wb.error) wbs.push({wb: wb, name: wb.name || files[i].name});
  }
  if (!wbs.length){
    $('loadErr').textContent = T('لا يوجد ملف جدول مفهوم داخل الملف المضغوط.', 'No readable spreadsheet inside the archive.');
    return;
  }
  let pick = {mode: 'any', score: 0, why: T('جداول بيانات', 'data tables')};
  wbs.forEach(w => {
    const p = autoPickMode(w.wb, w.name);
    if ((p.score || 0) > (pick.score || 0)) pick = p;
    else if (!pick.score && p.mode === 'any') pick = p;
  });
  S.autoPick = pick;
  S.mode = pick.mode === 'invoice' ? 'invoice' : 'any';
  try { setModeCopy(); setSteps(); } catch (e) {}
  showAutoNotice(pick);
  if (S.mode === 'invoice'){
    await loadFiles(files);
    if (S.invoices && S.invoices.length) return;
    S.mode = 'any';
    try { setModeCopy(); setSteps(); } catch (e) {}
  }
  return loadAnyMulti(files);
}

/* دمج كل الشيتات في جدول واحد بعناوين موحّدة */
function anyMergeSheets(wbs){
  const heads = [];
  const addHead = h => { const k = normTxt(h); if (!k) return; if (!heads.some(x => x.k === k)) heads.push({k: k, name: String(h).trim()}); };
  wbs.forEach(w => w.wb.sheets.forEach(sh => {
    const a = analyzeSheet(sh.name, sh.rows);
    if (a) a.headers.forEach(addHead);
  }));
  const sheets = [];
  wbs.forEach(w => {
    (w.wb.sheets || []).forEach(sh => {
      const a = analyzeSheet(sh.name, sh.rows);
      if (!a || !a.data.length) return;
      const data = a.data.map(d => {
        const cells = heads.map(h => {
          const idx = (a.headers || []).findIndex(x => normTxt(x) === h.k);
          return idx < 0 ? '' : (d.cells || [])[idx];
        });
        return {cells: cells, rowNo: d.rowNo};
      });
      sheets.push({name: sh.name, file: w.name, headers: heads.map(h => h.name), data: data, rows: data.length, width: heads.length});
    });
  });
  return sheets;
}

async function loadAnyMulti(files){
  const wbs = [];
  for (let i = 0; i < files.length; i++){
    const wb = await readWorkbook(files[i]);
    if (wb && !wb.error) wbs.push({wb: wb, name: wb.name || files[i].name});
  }
  const sheets = anyMergeSheets(wbs);
  if (!sheets.length){
    $('loadErr').textContent = T('لا يوجد جدول مفهوم في الملفات هذه.', 'No readable table in these files.');
    return;
  }
  const perFile = wbs.map(w => {
    let rows = 0, cols = 0, sheetsN = 0;
    (w.wb.sheets || []).forEach(sh => { const a = analyzeSheet(sh.name, sh.rows); if (a && a.data.length){ rows += a.data.length; cols = Math.max(cols, a.headers.length); sheetsN++; } });
    return {file: w.name, rows: rows, cols: cols, sheets: sheetsN};
  });
  S.any = {name: S.archiveName || wbs[0].name, sheets: sheets, idx: 0, perFile: perFile, skipped: S.archiveSkipped || []};
  renderAny();
  go('any');
}

/* ---------- نقطة الدخول ---------- */
async function loadZipFile(file){
  $('loadErr').textContent = '';
  let res = null;
  try { res = await expandZip(file); }
  catch (e) { res = {files: [], skipped: [], failed: true}; }
  if (!res || res.failed){
    $('loadErr').textContent = T('غير قادر أفتح الملف المضغوط هذا. جرّب zip عادي (غير rar ولا 7z).', 'I cannot open this archive. Try a plain zip (not rar or 7z).');
    return;
  }
  if (!res.files.length){
    $('loadErr').textContent = T('الملف المضغوط مافيهوش أي xlsx أو xls أو csv جواه.', 'The archive holds no xlsx, xls or csv files.');
    return;
  }
  S.archiveName = String(file.name).replace(/\.zip$/i, '');
  S.archiveSkipped = res.skipped;
  if (res.skipped.length) $('loadErr').textContent = T('تُخطّي: ', 'Skipped: ') + res.skipped.slice(0, 6).join(' · ');
  return autoLoadMulti(res.files);
}

/* ============================================================
   صفر إدخال + الحكم
   1) الأداة تعرف أعمدة الملف لوحدها من غير ما تسأل.
   2) بعد الرفع بتفحص فورًا وبتوصل للنتيجة، غير لشاشة إعدادات.
   3) أول شيء على شاشة النتيجة: الحكم — ماذا الغلط، بيكلّفك قد ماذا،
      تبدأ بإيه، وبعده ماذا. الاختيار اليدوي باقي مثل ما هو تحت.
   ============================================================ */

/* ---------- 1. قاموس الأعمدة ---------- */
const AF_KEYS = {
  code:      ['كود الصنف','كود','الكود','رمز الصنف','رمز','باركود','رقم الصنف','sku','item code','itemcode','code','product code','barcode'],
  desc:      ['وصف الصنف','وصف','الوصف','بيان','اسم الصنف','الصنف','الاسم','description','desc','item name','product name','item','product','name'],
  unit:      ['وحدة القياس','وحدة','الوحدة','unit','uom','measure'],
  qty:       ['الكمية','كمية','الكميه','العدد','عدد','qty','qnty','quantity','quant'],
  price:     ['سعر الوحدة','سعر الوحده','سعر','السعر','price','unit price','rate'],
  discount:  ['الخصم','خصم','discount','disc'],
  lineTotal: ['إجمالي السطر','اجمالي السطر','إجمالي البند','قيمة السطر','إجمالي','اجمالي','القيمة','line total','linetotal','total','amount','net','subtotal'],
  lineVat:   ['ضريبة السطر','الضريبة','ضريبة','vat amount','vat total','vat','tax amount','tax','ضريبة القيمة المضافة'],
  taxNo:     ['الرقم الضريبي','رقم التسجيل الضريبي','رقم ضريبي','رقم الضريبة','tax id','taxid','tax number','tax no','tax code','vat id','vatid','vat number','vat no','trn','tin']
};

/* عنوان عمود رقم ضريبي: tax_id · Tax No. · TRN · الرقم الضريبي — مش عمود مبلغ. */
function isTaxNumberHead(h){
  const x = normHead(String(h == null ? '' : h));
  return /(رقم\s*(ال)?ضريبي|الرقم\s*(ال)?ضريبي|رقم\s*التسجيل|tax\s*(id|number|no|code|reg)|vat\s*(id|number|no|reg)|\btrn\b|\btin\b)/.test(x);
}

function afHit(h, list){
  let sc = 0;
  const hh = normHead(h);
  for (let i = 0; i < list.length; i++){
    const n = normTxt(list[i]);
    if (!n) continue;
    const nh = normHead(n);
    /* التطابق الكامل أقوى من أي تطابق جزئي — «tax id» لازم يغلب «tax». */
    if (h === n || hh === nh) return 100;
    /* كلمة كاملة جوه العنوان: «tax» في «tax id» مش كلمة كاملة، في «vat tax» آه. */
    if ((' ' + hh + ' ').indexOf(' ' + nh + ' ') >= 0) sc = Math.max(sc, 90);
    if (h.indexOf(n) === 0) sc = Math.max(sc, Math.max(40, 60 - (h.length - n.length) * 4));
    else if (h.indexOf(n) >= 0) sc = Math.max(sc, Math.max(20, 30 - (h.length - n.length) * 3));
  }
  return sc;
}

function afColStats(inv, i){
  const vals = inv.data.map(d => (d.cells || [])[i]);
  const filled = vals.filter(v => v != null && String(v).trim() !== '');
  const nums = filled.map(toNum).filter(v => v != null);
  const uniq = {};
  filled.forEach(v => { uniq[String(v).trim()] = 1; });
  const ints = nums.filter(v => Math.abs(v - Math.round(v)) < 1e-9).length;
  const decs = nums.length - ints;
  return {
    filled: filled.length, total: vals.length, nums: nums.length,
    numericShare: filled.length ? nums.length / filled.length : 0,
    distinct: Object.keys(uniq).length,
    distinctShare: filled.length ? Object.keys(uniq).length / filled.length : 0,
    intShare: nums.length ? ints / nums.length : 0,
    decShare: nums.length ? decs / nums.length : 0,
    avgLen: filled.length ? filled.reduce((a, v) => a + String(v).trim().length, 0) / filled.length : 0
  };
}

/* يعرف الأعمدة من اسم العمود الأول، وبعدها من شكل البيانات */
function autoFillMapping(inv){
  if (!inv || !inv.headers || !inv.data || !inv.data.length) return inv;
  const hs = inv.headers.map(h => normTxt(h));
  const taken = {};
  Object.keys(inv.mapping || {}).forEach(k => {
    const v = inv.mapping[k];
    if (v !== '' && v != null) taken[Number(v)] = k;
  });
  const guess = {};
  const order = ['code','desc','unit','qty','price','discount','taxNo','lineVat','lineTotal'];
  order.forEach(k => {
    if (inv.mapping[k] !== '' && inv.mapping[k] != null) return;
    let best = 0, bi = -1;
    hs.forEach((h, i) => {
      if (!h || taken[i]) return;
      let sc = afHit(h, AF_KEYS[k] || []);
      /* «Tax Number» فيه كلمة tax، فعمود الضريبة كان بياخده قبل الرقم الضريبي. */
      if (k === 'lineVat' && isTaxNumberHead(h)) sc = 0;
      /* الرقم الضريبي المطلوب الخاص العميل: عمود البائع/المورد ما يأخذه، والعميل يترجّح. */
      if (k === 'taxNo'){
        const hh = normTxt(h);
        const isSeller = /بائع|مورد|seller|vendor|supplier/.test(hh);
        const isBuyer = /عميل|مشتري|customer|buyer|client/.test(hh);
        if (isSeller && !isBuyer) sc = 0;
        else if (isBuyer) sc += 20;
      }
      if (sc > best){ best = sc; bi = i; }
    });
    if (bi >= 0 && best >= 30){ inv.mapping[k] = bi; taken[bi] = k; guess[k] = bi; }
  });

  /* حماية: عمود الضريبة ما ياخدش مكان سعر الوحدة. إذا حدث ذلك، نلغيه ونقول إن الفحص تُخطّي. */
  (function(){
    const pi = inv.mapping.price;
    if (pi === '' || pi == null) return;
    const h = normTxt(inv.headers[pi] || '');
    if (/ضريبة|ضريبه|vat|tax/.test(h) && !/سعر|price/.test(h)){
      inv.mapping.price = '';
      inv.priceUnmapped = true;
    }
    /* عمود «إجمالي» أو «amount» اتحط مكان سعر الوحدة؟ فهو إجمالي السطر، وليس سعرًا. */
    if (/(اجمالي|إجمالي|total|amount|قيمة)/.test(h) && !/سعر|price|rate|وحدة|unit/.test(h)){
      inv.mapping.price = '';
      inv.priceUnmapped = true;
    }
    /* أو قيمه هي نفس قيم عمود إجمالي السطر في أغلب السطور — فهو ليس سعر وحدة. */
    const li = inv.mapping.lineTotal;
    if (inv.mapping.price !== '' && li !== '' && li != null && Number(li) !== Number(inv.mapping.price)){
      let same = 0, both = 0;
      inv.data.forEach(r => {
        const cells = (r && r.cells) || [];
        const a = toNum(cells[inv.mapping.price]), b = toNum(cells[li]);
        if (a == null || b == null) return;
        both++;
        if (Math.abs(a - b) < 0.005) same++;
      });
      if (both >= 3 && same / both >= 0.8){
        inv.mapping.price = '';
        inv.priceUnmapped = true;
      }
    }
  })();

  /* شكل البيانات: لما الاسم ميقولش */
  const stats = inv.headers.map((h, i) => afColStats(inv, i));
  const freeCols = () => inv.headers.map((h, i) => i).filter(i => !taken[i]);

  const needShape = k => inv.mapping[k] === '' || inv.mapping[k] == null;

  if (needShape('code')){
    let bi = -1, bs = 0;
    freeCols().forEach(i => {
      const s = stats[i];
      if (!s.filled || s.numericShare > 0.5 || s.avgLen < 3) return;
      const sc = s.distinctShare;
      if (sc > bs && s.filled >= inv.data.length * 0.7){ bs = sc; bi = i; }
    });
    if (bi >= 0 && bs >= 0.85){ inv.mapping.code = bi; taken[bi] = 'code'; guess.code = bi; }
  }
  if (needShape('desc')){
    let bi = -1, bl = 0;
    freeCols().forEach(i => {
      const s = stats[i];
      if (!s.filled || s.numericShare > 0.5) return;
      if (s.avgLen > bl){ bl = s.avgLen; bi = i; }
    });
    if (bi >= 0 && bl >= 5){ inv.mapping.desc = bi; taken[bi] = 'desc'; guess.desc = bi; }
  }
  if (needShape('qty')){
    let bi = -1, bs = 0;
    freeCols().forEach(i => {
      const s = stats[i];
      if (!s.nums || s.numericShare < 0.8 || s.intShare < 0.8) return;
      if (s.intShare > bs){ bs = s.intShare; bi = i; }
    });
    if (bi >= 0){ inv.mapping.qty = bi; taken[bi] = 'qty'; guess.qty = bi; }
  }
  if (needShape('price')){
    let bi = -1, bs = 0;
    freeCols().forEach(i => {
      const s = stats[i];
      if (!s.nums || s.numericShare < 0.8) return;
      if (s.decShare > bs && s.decShare >= 0.4){ bs = s.decShare; bi = i; }
    });
    if (bi >= 0){ inv.mapping.price = bi; taken[bi] = 'price'; guess.price = bi; }
  }
  /* إجمالي السطر من الحساب: كمية × سعر */
  if (needShape('lineTotal') && inv.mapping.qty !== '' && inv.mapping.price !== '' && inv.mapping.qty != null && inv.mapping.price != null){
    const qi = Number(inv.mapping.qty), pi = Number(inv.mapping.price);
    let bi = -1, bs = 0;
    freeCols().forEach(i => {
      const s = stats[i];
      if (!s.nums || s.numericShare < 0.8) return;
      let hit = 0, n = 0;
      inv.data.forEach(d => {
        const q = toNum((d.cells || [])[qi]), p = toNum((d.cells || [])[pi]), v = toNum((d.cells || [])[i]);
        if (q == null || p == null || v == null) return;
        n++;
        if (Math.abs(q * p - v) <= Math.max(0.02, Math.abs(q * p) * 0.02)) hit++;
      });
      if (!n) return;
      const sc = hit / n;
      if (sc > bs && sc >= 0.7){ bs = sc; bi = i; }
    });
    if (bi >= 0){ inv.mapping.lineTotal = bi; taken[bi] = 'lineTotal'; guess.lineTotal = bi; }
  }

  /* عمود رقم ضريبي ما يفضلش محسوب «ضريبة سطر» بعد أي تمريرة تعيين. */
  (function(){
    const li = inv.mapping.lineVat;
    if (li == null || li === '') return;
    const h = normTxt(inv.headers[li] || '');
    if (isTaxNumberHead(h)){
      inv.mapping.lineVat = '';
      if (inv.mapping.taxNo === '' || inv.mapping.taxNo == null){ inv.mapping.taxNo = li; }
      if (guess.lineVat != null) delete guess.lineVat;
    }
  })();

  inv.needsMap = false;
  inv.autoMap = Object.keys(guess).map(k => ({k: k, name: String(inv.headers[guess[k]] || '')}));
  if (inv.autoMap.length) inv.remembered = false;
  return inv;
}

/* ---------- 2. ربط: قبل الإنشاء وبعد الفحص ---------- */
const _mkInvoice = makeInvoice;
makeInvoice = function(){
  const inv = _mkInvoice.apply(null, arguments);
  try { autoFillMapping(inv); if (!inv.needsMap) buildLines(inv); } catch (e) {}
  return inv;
};

const _runChecks = runChecks;
runChecks = function(inv){
  const out = _runChecks.apply(null, arguments);
  try {
    if (inv && inv.mapping && (inv.mapping.code === '' || inv.mapping.code == null)){
      const keep = inv.findings.filter(f => !/(كود|code)/i.test(String(f.type || '')));
      const dropped = inv.findings.length - keep.length;
      inv.findings = keep;
      if (dropped){
        inv.notes = inv.notes || [];
        inv.notes.push(T('الملف لا يحتوي على عمود كود أصناف واضح، ففحوص الأكواد (التكرار والطول ورقم التحقق) لم تُنفَّذ. لو عندك عمود كود، غيّر الأعمدة من زرار «غيّر الأعمدة» التي تحت الحكم.', 'The file has no clear item-code column, so the code checks (duplicates, length, check digit) were skipped. If you do have a code column, change the columns with the "Change columns" button under the verdict.'));
      }
    }
  } catch (e) {}
  return out;
};

/* بعد الرفع: الفحص يعمل لوحده والنتيجة هي التي تظهر */
const _loadFiles = loadFiles;
loadFiles = async function(){
  try { const v = $('verdict'); if (v) v.innerHTML = ''; } catch (e) {}
  const out = await _loadFiles.apply(null, arguments);
  try { autoCheckAfterLoad(); } catch (e) {}
  return out;
};

function autoCheckAfterLoad(){
  if (S.mode !== 'invoice' && S.mode !== 'auto') return;
  const on = document.querySelector('.screen.on');
  const id = on ? on.id : '';
  if (id !== 's-sheet' && id !== 's-batch' && id !== 's-map') return;
  const ready = (S.invoices || []).filter(i => !i.needsMap);
  if (!ready.length) return;
  checkAll();
}

/* عدّ عربي مظبوط */
const VW = {
  rows: n => plCount(n, 'سطر واحد', 'سطرين', 'سطور', 'سطر'),
  rowsEn: n => n === 1 ? '1 row' : n + ' rows',
  rowsAdj: n => (n === 2 ? 'تحتاج تصحيحًا' : (n >= 3 && n <= 10 ? 'تحتاج تصحيحًا' : 'يحتاج تصحيحًا')),
  invs: n => plCount(n, 'فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة'),
  invsEn: n => n === 1 ? '1 invoice' : n + ' invoices',
  notes: n => plCount(n, 'ملاحظة واحدة', 'ملاحظتين', 'ملاحظات', 'ملاحظة'),
  notesEn: n => n === 1 ? '1 note' : n + ' notes'
};

/* ---------- 3. الحكم على الفواتير ---------- */
function invValues(inv){
  const badSet = {}, warnSet = {};
  inv.findings.forEach(f => {
    if (f.scope !== 'line' || f.row == null) return;
    if (f.sev === 'bad') badSet[f.row] = 1; else warnSet[f.row] = 1;
  });
  const val = l => (l.lt != null ? l.lt : ((l.qty != null && l.price != null) ? l.qty * l.price : null));
  let total = 0, totalKnown = 0, badVal = 0, badKnown = 0, badNoVal = 0, badGap = 0;
  /* سطر دائن (قيمته سالبة) لا يُحسب «خسارة» — فهو يقلل الفاتورة ولا يزيدها. */
  const lineByNo = {};
  inv.lines.forEach(l => { lineByNo[l.rowNo] = l; });
  inv.lines.forEach(l => {
    const v = val(l);
    if (v != null){ total += v; totalKnown++; }
    if (badSet[l.rowNo]){
      if (v != null && v > 0){ badVal += v; badKnown++; }
      else if (v == null) badNoVal++;
      /* الفرق المؤكد في الأرقام: المسجل − (الكمية × السعر − الخصم). يتجمع بند بند. */
      if (l.lt != null && l.qty != null && l.price != null){
        badGap += Math.abs(l.lt - (l.qty * l.price - (l.disc || 0)));
      }
    }
  });
  /* السطر المكرر بيضاعف مبلغه: قيمته تدخل الخسارة مرة واحدة (الزيادة). */
  inv.findings.forEach(f => {
    if (f.scope !== 'header' || f.type !== 'سطر مكرر' || f.row == null) return;
    const l = lineByNo[f.row];
    const v = l ? val(l) : null;
    if (v != null && v > 0){ badVal += v; badKnown++; }
  });
  return {
    inv: inv, badRows: Object.keys(badSet).length,
    warnRows: Object.keys(warnSet).filter(r => !badSet[r]).length,
    total: total, totalKnown: totalKnown, badVal: badVal, badKnown: badKnown, badNoVal: badNoVal,
    badGap: Math.round(badGap * 100) / 100
  };
}

function verdictInvData(){
  const list = (S.invoices || []).filter(i => i.checked);
  const use = list.length ? list : (S.invoices || []).filter(i => !i.needsMap);
  if (!use.length) return null;
  const rows = use.map(invValues);
  const byType = {};
  let headerBad = 0, headerWarn = 0, lines = 0;
  rows.forEach(r => {
    lines += r.inv.lines.length;
    r.inv.findings.forEach(f => {
      if (f.scope !== 'line'){ if (f.sev === 'bad') headerBad++; else headerWarn++; return; }
      const g = byType[f.type] = byType[f.type] || {n: 0, bad: 0, rows: {}};
      g.n++; if (f.sev === 'bad') g.bad++;
      g.rows[f.row] = 1;
    });
  });
  Object.keys(byType).forEach(k => { byType[k].rowCount = Object.keys(byType[k].rows).length; });
  const types = Object.keys(byType).map(k => ({type: k, n: byType[k].n, bad: byType[k].bad, rows: byType[k].rowCount}))
    .sort((a, b) => (b.bad - a.bad) || (b.rows - a.rows));
  return {
    invs: use.length, lines: lines, rows: rows,
    badRows: rows.reduce((a, r) => a + r.badRows, 0),
    warnRows: rows.reduce((a, r) => a + r.warnRows, 0),
    badVal: rows.reduce((a, r) => a + r.badVal, 0),
    badGap: Math.round(rows.reduce((a, r) => a + (r.badGap || 0), 0) * 100) / 100,
    badKnown: rows.reduce((a, r) => a + r.badKnown, 0),
    totalVal: rows.reduce((a, r) => a + r.total, 0),
    headerBad: headerBad, headerWarn: headerWarn,
    types: types, first: rows[0].inv
  };
}

/* تصدير الملاحظات CSV: المحاسب يبعته للي بيجهّز الملف بدل ما يقرا الشاشة */
function findingsCsv(){
  const rows = [['invoice', 'file', 'sheet', 'scope', 'row', 'severity', 'note', 'reason', 'action']];
  (S.invoices || []).forEach(inv => {
    (inv.findings || []).forEach(f => {
      rows.push([
        inv.hdr && inv.hdr.invoiceNo ? inv.hdr.invoiceNo : '',
        inv.fileName || '',
        inv.sheetName || '',
        f.scope === 'header' ? 'invoice' : 'line',
        f.row == null ? '' : f.row,
        f.sev === 'bad' ? 'error' : 'warn',
        f.type || '', f.why || '', f.fix || ''
      ]);
    });
  });
  return rows.map(r => r.map(c => {
    const v = String(c == null ? '' : c);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join(',')).join('\r\n');
}
/* كارت الهوية: النتيجة من فحوص فعلية — نجح/فشل/تخطّى. لا رقم بلا مصدر. */
function paintIdentityScore(){
  const v = document.getElementById('mqScore');
  const n = document.getElementById('mqScoreNote');
  if (!v || !n) return;
  const st = window.MQ_STATS;
  if (!st || !st.run){
    v.textContent = '—';
    n.textContent = T('تُحسب من فحوص فعلية بعد رفع ملف. لا يوجد رقم تجميلي.', 'Computed from real checks once you upload a file. No decorative number.');
    return;
  }
  const score = Math.round(100 * st.pass / st.run);
  v.textContent = String(score) + '/100';
  n.textContent = T(
    '{p} فحص من {t}: نجح {ok} · فشل {bad} · تُخطّي {sk}',
    '{p} checks of {t}: {ok} passed · {bad} failed · {sk} skipped',
    { p: st.run, t: st.total, ok: st.pass, bad: st.fail, sk: st.skip });
}

/* تقرير احترافي للطباعة/الحفظ PDF — يُبنى من بيانات الفحص نفسها، بلا سيرفر وبلا رقم ليس من الملف. */
function printReport(){
  const doc = buildReportHtml(true);
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.open(); w.document.write(doc); w.document.close();
}

function buildReportHtml(fullDoc){
  const invs = S.invoices || [];
  const all = [];
  invs.forEach(inv => (inv.findings || []).forEach(f => all.push({inv: inv, f: f})));
  const bad = all.filter(x => x.f.sev === 'bad');
  const warn = all.filter(x => x.f.sev !== 'bad');
  const D = (function(){ try { return verdictInvData(); } catch(e){ return null; } })();
  const gap = D && D.badGap != null ? D.badGap : null;
  const money = v => (v == null ? '—' : String(v));
  const dt = new Date();
  const stamp = dt.getFullYear() + '-' + String(dt.getMonth()+1).padStart(2,'0') + '-' + String(dt.getDate()).padStart(2,'0')
    + ' ' + String(dt.getHours()).padStart(2,'0') + ':' + String(dt.getMinutes()).padStart(2,'0');
  const rowsHtml = all.map(x => {
    const f = x.f, inv = x.inv;
    return '<tr><td>' + esc((inv.hdr && inv.hdr.invoiceNo) || '—') + '</td>'
      + '<td>' + esc(f.scope === 'header' ? T('بيانات الفاتورة','Invoice details') : T('السطر ','Line ') + (f.row == null ? '—' : f.row)) + '</td>'
      + '<td>' + esc(f.sev === 'bad' ? T('خطأ مؤكد','Confirmed error') : T('ملاحظة','Note')) + '</td>'
      + '<td>' + esc(f.type || '') + '</td>'
      + '<td>' + esc(f.why || '') + '</td>'
      + '<td>' + esc(f.fix || '') + '</td></tr>';
  }).join('');
  const doc = '<!doctype html><html lang="' + (isEN() ? 'en' : 'ar') + '" dir="' + (isEN() ? 'ltr' : 'rtl') + '"><head><meta charset="utf-8">'
    + '<title>' + esc(T('تقرير فحص الفواتير — مدقق', 'Invoice check report — Mudaqqiq')) + '</title><style>'
    + '@page{size:A4;margin:16mm}body{font:12px/1.7 system-ui,"Segoe UI",Tahoma,sans-serif;color:#15201b;margin:0}'
    + 'h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #dfe7e3;padding-bottom:4px}'
    + '.brand{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #12372a;padding-bottom:10px}'
    + '.muted{color:#5c6b64;font-size:11px}.kpis{display:flex;gap:10px;margin:12px 0;flex-wrap:wrap}'
    + '.kpi{border:1px solid #dfe7e3;border-radius:8px;padding:8px 12px;min-width:120px}'
    + '.kpi b{display:block;font-size:16px}.kpi span{font-size:11px;color:#5c6b64}'
    + 'table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #e3eae6;padding:5px 6px;text-align:start;vertical-align:top}'
    + 'th{background:#f4f8f6}footer{margin-top:18px;font-size:10.5px;color:#5c6b64;border-top:1px solid #dfe7e3;padding-top:8px}'
    + '.btn{display:inline-block;margin:14px 0;padding:8px 14px;border:1px solid #12372a;border-radius:8px;background:#12372a;color:#fff;font:inherit;cursor:pointer}'
    + '@media print{.btn{display:none}}</style></head><body>'
    + '<div class="brand"><div><h1>' + esc(T('تقرير فحص الفواتير','Invoice check report')) + '</h1>'
    + '<div class="muted">' + esc(T('مدقق — فحص الملفات قبل الإرسال','Mudaqqiq — check files before you send them')) + '</div></div>'
    + '<div class="muted">' + esc(stamp) + '</div></div>'
    + '<button class="btn" onclick="window.print()">' + esc(T('اطبع أو احفظ PDF','Print or save as PDF')) + '</button>'
    + '<h2>' + esc(T('الملخص','Summary')) + '</h2><div class="kpis">'
    + '<div class="kpi"><b>' + esc(String(invs.length)) + '</b><span>' + esc(T('ملفات مفحوصة','Files checked')) + '</span></div>'
    + '<div class="kpi"><b>' + esc(String(bad.length)) + '</b><span>' + esc(T('أخطاء مؤكدة','Confirmed errors')) + '</span></div>'
    + '<div class="kpi"><b>' + esc(String(warn.length)) + '</b><span>' + esc(T('ملاحظات','Notes')) + '</span></div>'
    + (gap != null ? '<div class="kpi"><b>' + esc(String(Math.round(gap*100)/100)) + '</b><span>' + esc(T('الفرق المؤكد في الأرقام','Confirmed gap in the figures')) + '</span></div>' : '')
    + '</div>'
    + '<h2>' + esc(T('الملاحظات','Findings')) + '</h2>'
    + (all.length ? '<table><thead><tr><th>' + esc(T('الفاتورة','Invoice')) + '</th><th>' + esc(T('الموضع','Where')) + '</th><th>' + esc(T('النوع','Type')) + '</th><th>' + esc(T('الملاحظة','Finding')) + '</th><th>' + esc(T('السبب','Why')) + '</th><th>' + esc(T('الإجراء','Action')) + '</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>'
      : '<p class="muted">' + esc(T('لا توجد ملاحظات في هذا الفحص.','No findings in this check.')) + '</p>')
    + '<footer>' + esc(T('هذا التقرير مبني على الأرقام الموجودة في ملفاتك أنت. أي فحص لم يُنفَّذ مذكور في شاشة الفحص ولم يُحسب هنا. التقرير ليس شهادة ضريبية ولا رأيًا قانونيًا.', 'This report is built from the numbers in your own files. Any check that was not run is listed on the check screen and is not counted here. It is not a tax certificate or legal opinion.')) + '</footer>'
    + '</body></html>';
  return doc;
}

/* ملف PDF حقيقي: المتصفح بيرسم التقرير (فالعربي بيتشكّل صح)، وبعدها الصورة
   بتتقسم على صفحات A4 وتتحمّل. المكتبات بتتحمّل عند الطلب فقط. */
function loadScriptOnce(src){
  return new Promise(function(res, rej){
    if (document.querySelector('script[src="' + src + '"]')) return res();
    var sc = document.createElement('script');
    sc.src = src; sc.async = true;
    sc.onload = function(){ res(); };
    sc.onerror = function(){ rej(new Error('load-failed')); };
    document.head.appendChild(sc);
  });
}

async function reportPdf(){
  const btn = document.getElementById('btnPrintReport');
  const old = btn ? btn.textContent : '';
  try {
    if (btn) btn.textContent = T('بجهّز الملف…', 'Preparing the file…');
    await loadScriptOnce('vendor/html2canvas.min.js?v=d7530aa0');
    await loadScriptOnce('vendor/jspdf.umd.min.js?v=4b16d1b6');
    if (!window.html2canvas || !(window.jspdf && window.jspdf.jsPDF)) throw new Error('lib-missing');
    const html = buildReportHtml();
    const css = (html.match(/<style>([\s\S]*?)<\/style>/) || ['',''])[1];
    const body = (html.match(/<body>([\s\S]*)<\/body>/) || ['',''])[1].replace(/<button[\s\S]*?<\/button>/, '');
    const holder = document.createElement('div');
    holder.setAttribute('dir', isEN() ? 'ltr' : 'rtl');
    holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;padding:24px;box-sizing:border-box;';
    holder.innerHTML = '<style>' + css + '</style>' + body;
    document.body.appendChild(holder);
    const canvas = await window.html2canvas(holder, {scale: 2, backgroundColor: '#ffffff', useCORS: false});
    document.body.removeChild(holder);
    const jsPDF = window.jspdf.jsPDF;
    const pdf = new jsPDF({unit: 'mm', format: 'a4', orientation: 'portrait'});
    const pw = 210, ph = 297;
    const imgW = pw, imgH = canvas.height * pw / canvas.width;
    let left = imgH, pos = 0;
    const pageCanvas = document.createElement('canvas');
    const ctx = pageCanvas.getContext('2d');
    const sliceH = Math.floor(canvas.width * ph / pw);
    while (left > 0){
      pageCanvas.width = canvas.width;
      pageCanvas.height = Math.min(sliceH, canvas.height - pos);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(canvas, 0, pos, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);
      const img = pageCanvas.toDataURL('image/jpeg', 0.92);
      if (pos > 0) pdf.addPage();
      pdf.addImage(img, 'JPEG', 0, 0, imgW, pageCanvas.height * pw / canvas.width);
      pos += pageCanvas.height;
      left = canvas.height - pos;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    pdf.save('mudaqqiq-report-' + stamp + '.pdf');
  } catch (e) {
    try { printReport(); } catch (e2) {}
  } finally {
    if (btn) btn.textContent = old;
  }
}

function exportFindings(){
  const csv = '\uFEFF' + findingsCsv();
  const n = (S.invoices || []).reduce((a, i) => a + (i.findings ? i.findings.length : 0), 0);
  saveBlob(new Blob([csv], {type:'text/csv;charset=utf-8'}), 'mudaqqiq-notes-' + String(n) + '.csv');
}

/* تعبئة متغيّرات في نص جاهز (للعربي والإنجليزي ما يتكتبوا هنا مباشرة) */
function fmt(tpl, vars){
  let s = tpl;
  if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
  return s;
}
/* جملة الحكم: لو اللغة ليها ترجمة بالمعرّف بنستخدمها، وإلا العربي أو الإنجليزي مثل الأول */
function VS(id, params, arText, enText){
  try {
    if (window.MQ_I18N && MQ_I18N.tpl){
      const r = MQ_I18N.tpl(id, params);
      if (r != null) return r;
    }
  } catch (e) {}
  return isEN() ? enText : arText;
}

function renderVerdictInv(){
  const el = $('verdict');
  if (!el) return;
  const D = verdictInvData();
  if (!D){ el.innerHTML = ''; return; }
  const inv0 = D.first;
  const money0 = n => moneyC(inv0, n);
  const cur = curOf(inv0);
  const share = D.totalVal > 0 && D.badKnown ? (D.badVal / D.totalVal) : null;

  let kind = 'ok', head = '', sub = '';
  if (D.badRows || D.headerBad){
    kind = 'bad';
    if (D.badRows){
      const arRows = VW.rows(D.badRows) + ' ' + VW.rowsAdj(D.badRows);
      const enRows = VW.rowsEn(D.badRows) + (D.badRows === 1 ? ' needs' : ' need');
      head = D.invs > 1
        ? VS('verdict.rowsBadMulti', {rows: D.badRows, invs: D.invs},
            arRows + ' قبل الإرسال، في ' + VW.invs(D.invs) + '.',
            enRows + ' fixing before you send them, across ' + VW.invsEn(D.invs) + '.')
        : VS('verdict.rowsBadOne', {rows: D.badRows},
            arRows + ' قبل الإرسال.',
            enRows + ' fixing before you send it.');
      /* مع سطور فيها أخطاء، فيه كمان ملاحظات حرجة على بيانات الفاتورة نفسها — تتقال،
         وإلا الحكم يبان أصغر من المشكلة. */
      if (D.headerBad){
        head += ' ' + (D.headerBad === 1
          ? VS('verdict.headerBadOne', {},
              'وفيه أيضًا ملاحظة حرجة واحدة على بيانات الفاتورة نفسها.',
              'There is also one critical note on the invoice details themselves.')
          : VS('verdict.headerBadMany', {n: D.headerBad},
              'وفيه أيضًا ' + D.headerBad + ' ملاحظات حرجة على بيانات الفاتورة نفسها.',
              'There are also ' + D.headerBad + ' critical notes on the invoice details themselves.'));
      }
    } else {
      head = VS('verdict.headerBad', {notes: D.headerBad},
        VW.notes(D.headerBad) + ' في بيانات الفاتورة نفسها لازم تتظبط قبل الإرسال.',
        VW.notesEn(D.headerBad) + (D.headerBad === 1 ? ' in the invoice details needs' : ' in the invoice details need') + ' fixing before you send.');
    }
    /* رقم واحد بس: الفرق المؤكد في الأرقام، مجموع بندًا بندًا من الملف. لا نسبة ولا مبلغ آخر. */
    const gapVars = {v: money0(D.badGap || 0)};
    sub = D.badRows > 0
      ? (D.badGap > 0
        ? VS('verdict.gapOne', gapVars,
            fmt('الفرق المؤكد في الأرقام: {v} — مفصّل سطر بسطر تحت.', gapVars),
            fmt('Confirmed gap in the figures: {v} — itemised line by line below.', gapVars))
        : VS('verdict.gapZero', {},
            'لا يوجد فرق رقمي مؤكد. الأخطاء المعلَّمة في البيانات نفسها، لا في الحساب.',
            'No confirmed numeric gap. The flagged problems are in the data itself, not the arithmetic.'))
      : '';
  } else if (D.warnRows || D.headerWarn){
    kind = 'warn';
    const w = D.warnRows + D.headerWarn;
    head = VS('verdict.warnHead', {notes: w},
      'لا يوجد شيء بتوقف القبول. ' + VW.notes(w) + ' تستاهل نظرة قبل الإرسال.',
      'Nothing blocks acceptance. ' + VW.notesEn(w) + ' worth a look before sending.');
    sub = VS('verdict.warnSub', {},
      'الملاحظات هذه غير أخطاء حساب، لكنها تجعل الفاتورة أضعف في المراجعة.',
      'These are not arithmetic errors, but they make the invoice weaker under review.');
  } else {
    kind = 'ok';
    head = VS('verdict.ok', {}, 'الملف عدّى الفحص. جاهز للإرسال.', 'The file passed. Ready to send.');
    sub = D.totalVal > 0 ? VS('verdict.okSub', {t: money0(D.totalVal)},
      fmt('قيمة الفواتير {t}. لا يوجد سطر فيه خطأ حساب ولا بيانات ناقصة.', {t: money0(D.totalVal)}),
      fmt('The invoices come to {t}. No row has an arithmetic error or missing data.', {t: money0(D.totalVal)})) : '';
  }

  /* الترتيب: ما الذي تبدأ به */
  const steps = [];
  D.types.filter(t => t.bad).slice(0, 2).forEach(t => {
    steps.push(VS('verdict.stepBlock', {type: t.type, rows: t.rows},
      '«' + t.type + '» — ' + VW.rows(t.rows) + '. هذه وحدها توقف القبول، فابدأ بها.',
      '"' + t.type + '" — ' + VW.rowsEn(t.rows) + '. These block acceptance, start here.'));
  });
  if (D.headerBad) steps.push(VS('verdict.stepHeader', {notes: D.headerBad},
    VW.notes(D.headerBad) + ' على بيانات الفاتورة نفسها (رقم أو تاريخ أو رقم ضريبي).',
    VW.notesEn(D.headerBad) + ' on the invoice details themselves (number, date or tax number).'));
  D.types.filter(t => !t.bad).slice(0, 2).forEach(t => {
    steps.push(VS('verdict.stepTidy', {type: t.type, rows: t.rows},
      '«' + t.type + '» — ' + VW.rows(t.rows) + '. تحسين، غير شرط قبول.',
      '"' + t.type + '" — ' + VW.rowsEn(t.rows) + '. A tidy-up, not a condition for acceptance.'));
  });

  const hdrCols = (inv0.hdrAuto || []).map(g => {
    const hf = HDR_FIELDS.filter(x => x.k === g.k)[0] || {label: g.k};
    return T(hf.label, HDR_EN[g.k] || hf.label) + ' ← «' + g.name + '»';
  });
  const cols = (inv0.autoMap || []).map(g => {
    const lbl = {code: T('الكود', 'Code'), desc: T('الوصف', 'Description'), unit: T('الوحدة', 'Unit'), qty: T('الكمية', 'Quantity'), price: T('السعر', 'Price'), discount: T('الخصم', 'Discount'), lineTotal: T('إجمالي السطر', 'Line total'), lineVat: T('الضريبة', 'VAT'), taxNo: T('الرقم الضريبي', 'Tax number')}[g.k] || g.k;
    return lbl + ' ← «' + g.name + '»';
  }).concat(hdrCols);

  el.innerHTML = '<div class="vcard ' + kind + '">'
    + '<div class="vk">' + esc(T('الحكم', 'The verdict')) + '</div>'
    + '<div class="vh">' + esc(head) + '</div>'
    + (sub ? '<div class="vs">' + esc(sub) + '</div>' : '')
    + (steps.length ? '<ol class="vacts">' + steps.slice(0, 3).map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' : '')
    + '<div class="vfoot">'
    + (cols.length ? '<span class="vcols">' + esc(T('عرفت الأعمدة لوحدي: ', 'Columns I worked out myself: ')) + esc(cols.join(' · ')) + '</span>' : '')
    + (cols.length ? '<button class="btn ghost sm" id="btnFixCols" type="button">' + esc(T('غيّر الأعمدة', 'Change columns')) + '</button>' : '')
    + '<button class="btn ghost sm" id="btnExpNotes" type="button">' + esc(T('تنزيل الملاحظات (CSV)', 'Download the notes (CSV)')) + '</button>'
    + '<button class="btn sm" id="btnPrintReport" type="button">' + esc(T('تقرير احترافي (PDF)', 'Professional report (PDF)')) + '</button>'
    + '<div style="flex:1"></div>'
    + '<span class="vnext">' + esc(T('الخطوة ما عده: ورقة المراجعة تطلع للمحاسب.', 'Next: the review sheet goes to the accountant.')) + '</span>'
    + '</div></div>';

  const b = $('btnFixCols');
  if (b) b.onclick = () => { S.cur = S.invoices.indexOf(inv0) >= 0 ? S.invoices.indexOf(inv0) : 0; go('map'); };
  const eb = $('btnExpNotes');
  if (eb) eb.onclick = () => { try { exportFindings(); } catch (e) {} };
  const pb = $('btnPrintReport');
  if (pb) pb.onclick = () => { try { reportPdf(); } catch (e) { try { printReport(); } catch (e2) {} } };
  try { paintIdentityScore(); } catch (e) {}
}

const _renderIssues = renderIssues;
renderIssues = function(){
  const r = _renderIssues.apply(null, arguments);
  try { renderVerdictInv(); } catch (e) {}
  return r;
};

/* ---------- 4. الحكم على «أي ملف» ---------- */
const _renderAny = renderAny;
renderAny = function(){
  const r = _renderAny.apply(null, arguments);
  try { renderVerdictAny(); } catch (e) {}
  return r;
};

function renderVerdictAny(){
  const A = S.any;
  const el = $('anyPaper');
  if (!A || !el || !A.P) return;
  const F = A.F || [];
  const high = F.filter(f => f.sev === 'high');
  const med = F.filter(f => f.sev === 'med');
  let kind = 'ok', head = '', sub = '';
  if (high.length){
    kind = 'bad';
    head = VS('verdict.anyHigh', {things: high.length},
      fmt('{n} شيء في الملف هذا بتغيّر أي رقم هتحسبه من غير ما تعدّها.', {n: high.length}),
      fmt('{n} things in this file change any number you calculate unless you deal with them.', {n: high.length}));
    sub = VS('verdict.anyFirst', {t: high[0].title}, fmt('أولها: {t}.', {t: high[0].title}), fmt('First: {t}.', {t: high[0].title}));
  } else if (med.length){
    kind = 'warn';
    head = VS('verdict.anyMed', {things: med.length},
      fmt('الحساب ماشي، فقط {n} شيء تجعل أرقامك أقل دقة.', {n: med.length}),
      fmt('The maths holds, but {n} things make your numbers less reliable.', {n: med.length}));
    sub = VS('verdict.anyFirst', {t: med[0].title}, fmt('أولها: {t}.', {t: med[0].title}), fmt('First: {t}.', {t: med[0].title}));
  } else {
    kind = 'ok';
    head = VS('verdict.anyOk', {},
      'الملف نظيف من ناحية البيانات: لا سطر إجمالي داخل البيانات، ولا خانات فارغة مؤثرة.',
      'The file is clean: no duplicates, no totals row inside the data, no empty cells that matter.');
    sub = VS('verdict.anyOkSub', {},
      'الخطوة ما عده: أخبرني تريد تعرف ماذا منه، وأنا أحسبه من نفس الأرقام.',
      'Next: tell me what you want out of it and I work it out from the same numbers.');
  }
  let plan = [];
  try { plan = anPlan(A.P, F).slice(0, 3); } catch (e) { plan = []; }
  el.insertAdjacentHTML('afterbegin', '<div class="vcard ' + kind + '">'
    + '<div class="vk">' + esc(T('الحكم', 'The verdict')) + '</div>'
    + '<div class="vh">' + esc(head) + '</div>'
    + (sub ? '<div class="vs">' + esc(sub) + '</div>' : '')
    + (plan.length ? '<ol class="vacts">' + plan.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' : '')
    + '</div>');
}

/* الرجوع لشاشة الرفع = البدء من جديد بالوضع التلقائي.
   لو المستخدم اختر وضع بنفسه، setMode يحذف autoPicked فاختياره بيفضل. */
const _go = go;
go = function(name){
  try {
    if (name === 'upload' && !S.modeSet){
      S.mode = 'auto';
      setModeCopy(); setSteps();
    }
  } catch (e) {}
  return _go.apply(null, arguments);
};

/* تحليل الشركة: التحليل يعمل لوحده بالتعيين التي عرفه، وشاشة الأعمدة باقية للتعديل */
const _loadCoFile = loadCoFile;
loadCoFile = async function(){
  const out = await _loadCoFile.apply(null, arguments);
  try {
    if (S.mode === 'co' && S.co && S.co.sheets && S.co.sheets.length){
      const keys = Object.keys(S.co.map || {});
      if (keys.length >= 2) coRun();
    }
  } catch (e) {}
  return out;
};

/* ============================================================
   أشياء إكسل لا يعملها دون معادلة أو Pivot أو أداة أخرى:
   1) تلخيص بأي عمود بضغطة: مجموع ونسبة وعدد، ورسم من نفس الأرقام.
   2) تنضيف: سطور مكررة، مسافات وحروف مخفية، نص وأرقام مخلوطة،
      ونسخة منضّفة تتنزّل من المتصفح.
   الاثنان داخل شاشة النتيجة نفسها، ولا توجد شاشة جديدة.
   ============================================================ */

function axNum(v){ const n = numOf(String(v == null ? '' : v).trim()); return n; }

function axSheet(){
  const A = S.any;
  if (!A || !A.sheets || !A.sheets.length) return null;
  return A.sheets[A.idx || 0];
}

/* ---------- 1. تلخيص من غير Pivot ---------- */
function axGroupCols(sh){
  const out = [];
  (sh.cols || []).forEach(c => {
    if (c.filled < 2) return;
    const numericShare = c.filled ? c.numeric / c.filled : 0;
    if (numericShare < 0.8) out.push({i: c.i, name: c.name, kind: 'text'});
  });
  return out;
}
function axValueCols(sh){
  let P = null;
  try { P = anProfile(sh); } catch (e) { P = null; }
  const dateI = {}, moneyI = {};
  if (P){ (P.dates || []).forEach(c => { dateI[c.i] = 1; }); (P.money || []).forEach(c => { moneyI[c.i] = 1; }); }
  const out = [];
  (sh.cols || []).forEach(c => {
    if (c.filled < 2 || dateI[c.i]) return;
    const numericShare = c.filled ? c.numeric / c.filled : 0;
    if (numericShare >= 0.8) out.push({i: c.i, name: c.name, kind: 'num', money: !!moneyI[c.i]});
  });
  out.sort((a, b) => (b.money ? 1 : 0) - (a.money ? 1 : 0));
  return out;
}
function axGroups(n){
  if (n === 1) return T('مجموعة واحدة', '1 group');
  if (n === 2) return T('مجموعتين', '2 groups');
  if (n >= 3 && n <= 10) return T(n + ' مجموعات', n + ' groups');
  return T(n + ' مجموعة', n + ' groups');
}

function axSummarize(gi, vi){
  const sh = axSheet();
  if (!sh) return null;
  const g = {};
  let total = 0, filled = 0, rows = 0;
  sh.data.forEach(d => {
    const cells = d.cells || [];
    let key = gi == null ? '' : String(cells[gi] == null ? '' : cells[gi]).trim();
    if (key === '') key = T('(فاضي)', '(blank)');
    const v = vi == null ? null : axNum(cells[vi]);
    rows++;
    const e = g[key] = g[key] || {key: key, n: 0, sum: 0, hasSum: 0};
    e.n++;
    if (v != null){ e.sum += v; e.hasSum++; total += v; filled++; }
  });
  const list = Object.keys(g).map(k => g[k]).sort((a, b) => (vi == null ? b.n - a.n : b.sum - a.sum));
  return {list: list, total: total, filled: filled, rows: rows, groups: list.length, vi: vi, gi: gi};
}

function axBars(list, total, useSum){
  const top = list.slice(0, 8);
  if (!top.length) return '';
  const max = Math.max.apply(null, top.map(x => useSum ? x.sum : x.n)) || 1;
  const H = 128, W = 640, bw = Math.floor((W - 8) / top.length) - 8;
  let bars = '';
  top.forEach((x, i) => {
    const val = useSum ? x.sum : x.n;
    const h = Math.max(2, Math.round((val / max) * (H - 30)));
    const x0 = 4 + i * (bw + 8);
    bars += '<rect x="' + x0 + '" y="' + (H - 22 - h) + '" width="' + bw + '" height="' + h + '" rx="3" fill="#C2993F" opacity="' + (i === 0 ? 1 : 0.55) + '"></rect>';
    const lbl = String(x.key).length > 9 ? String(x.key).slice(0, 8) + '…' : String(x.key);
    bars += '<text x="' + (x0 + bw / 2) + '" y="' + (H - 8) + '" font-size="9" fill="#5C6675" text-anchor="middle">' + esc(lbl) + '</text>';
  });
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" style="display:block">' + bars + '</svg>';
}

function axSummaryHTML(){
  const sh = axSheet();
  if (!sh) return '';
  const gcols = axGroupCols(sh), vcols = axValueCols(sh);
  if (!gcols.length && !vcols.length) return '';
  const st = (S.ax = S.ax || {});
  if (st.gi === undefined) st.gi = gcols.length ? gcols[0].i : null;
  if (st.vi === undefined) st.vi = vcols.length ? vcols[0].i : null;
  if (st.gi != null && !gcols.some(c => c.i === st.gi)) st.gi = gcols.length ? gcols[0].i : null;
  if (st.vi != null && !vcols.some(c => c.i === st.vi)) st.vi = vcols.length ? vcols[0].i : null;
  const S2 = axSummarize(st.gi, st.vi);
  if (!S2) return '';
  const useSum = st.vi != null;
  const gname = st.gi == null ? '—' : (sh.headers[st.gi] || '—');
  const vname = st.vi == null ? '—' : (sh.headers[st.vi] || '—');
  const rows = S2.list.slice(0, 12).map(x => {
    const val = useSum ? money(x.sum) : budInt(x.n);
    const share = useSum ? (S2.total ? x.sum / S2.total : 0) : (S2.rows ? x.n / S2.rows : 0);
    return '<tr><td>' + esc(x.key) + '</td><td class="num">' + esc(budInt(x.n)) + '</td><td class="num">' + esc(val) + '</td><td class="num">' + esc(budShare(share)) + '</td></tr>';
  }).join('');

  return '<div class="axblk">'
    + '<h3 class="pt">' + esc(T('لخّص الملف من غير Pivot', 'Summarise the file without a pivot table')) + '</h3>'
    + '<div class="axrow">'
    + '<label class="axl">' + esc(T('جمّع بالعمود', 'Group by')) + '</label>'
    + '<select id="axG">' + (gcols.length ? gcols.map(c => '<option value="' + c.i + '"' + (c.i === st.gi ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') : '<option value="">—</option>') + '</select>'
    + '<label class="axl">' + esc(T('اجمع', 'Total')) + '</label>'
    + '<select id="axV">' + (vcols.length ? vcols.map(c => '<option value="' + c.i + '"' + (c.i === st.vi ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') : '<option value="">—</option>') + '</select>'
    + '</div>'
    + '<div class="axsum">' + esc(useSum
      ? T('{g} اتقسّم على ' + axGroups(S2.groups) + '. إجمالي «' + vname + '» {t}، وأكبر مجموعة «{k}» لوحدها {p}.',
          '{g} splits into ' + budInt(S2.groups) + ' groups. The total of "' + vname + '" is {t}, and the largest group "' + '{k}' + '" alone is {p}.',
          {g: gname, t: money(S2.total), k: S2.list.length ? S2.list[0].key : '—', p: budShare(S2.total ? (S2.list[0] ? S2.list[0].sum / S2.total : 0) : 0)})
      : T('{g} اتقسّم على ' + axGroups(S2.groups) + '، وأكبر مجموعة فيها {n} سطر.', '{g} splits into ' + budInt(S2.groups) + ' groups; the biggest has {n} rows.', {g: gname, n: S2.list.length ? S2.list[0].n : 0}))
    + '</div>'
    + axBars(S2.list, S2.total, useSum)
    + '<div class="axscroll"><table class="grid axt"><thead><tr><th>' + esc(gname) + '</th><th class="num">' + esc(T('سطور', 'Rows')) + '</th><th class="num">' + esc(useSum ? vname : T('عدد', 'Count')) + '</th><th class="num">' + esc(T('نسبته', 'Share')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + (S2.list.length > 12 ? '<div class="muted" style="font-size:12px;margin-top:6px">' + esc(T('باقي ' + budInt(S2.list.length - 12) + ' مجموعة في الملف، غير معروضة هنا.', budInt(S2.list.length - 12) + ' more groups are in the file, not shown here.')) + '</div>' : '')
    + '</div>';
}

/* ---------- 2. تنضيف ---------- */
function axCleanScan(){
  const sh = axSheet();
  if (!sh) return null;
  const seen = {}, dups = [];
  let hidden = 0, hiddenCells = [], mixed = 0, empty = 0;
  sh.data.forEach(d => {
    const cells = d.cells || [];
    const sig = cells.map(c => String(c == null ? '' : c).trim()).join('\u0001');
    if (seen[sig]) dups.push(d.rowNo); else seen[sig] = 1;
    cells.forEach((c, i) => {
      const raw = c == null ? '' : String(c);
      const t = raw.trim();
      if (t === ''){ empty++; return; }
      if (raw !== t || /[\u200b-\u200f\u00a0\u202a-\u202e]/.test(raw)){
        hidden++;
        if (hiddenCells.length < 3) hiddenCells.push(T('سطر ' + d.rowNo + ' عمود «' + (sh.headers[i] || '') + '»', 'row ' + d.rowNo + ', column "' + (sh.headers[i] || '') + '"'));
      }
    });
  });
  (sh.cols || []).forEach(c => {
    if (c.filled >= 4 && c.numeric > 0 && c.numeric < c.filled) mixed++;
  });
  return {dups: dups, hidden: hidden, hiddenCells: hiddenCells, mixed: mixed, empty: empty, rows: sh.data.length};
}

function axCleanHTML(){
  const C = axCleanScan();
  if (!C) return '';
  const nothing = !C.dups.length && !C.hidden && !C.mixed;
  const lines = [];
  if (C.dups.length) lines.push(T(budInt(C.dups.length) + ' سطر مكرر بالضبط (أولهم سطر ' + C.dups[0] + ') — يُحسب مرتين في أي مجموع.', budInt(C.dups.length) + ' rows repeat exactly (first at row ' + C.dups[0] + ') — they count twice in any total.'));
  if (C.hidden) lines.push(T(budInt(C.hidden) + ' خانة فيها مسافة زيادة أو حرف مخفي — بتمنع المطابقة والتجميع.', budInt(C.hidden) + ' cells carry a stray space or a hidden character — they break matching and grouping.'));
  if (C.mixed) lines.push(T(budInt(C.mixed) + ' عمود فيه أرقام ونص مخلوطين — أي معادلة عليه بتتخطى النص من غير ما تقول.', budInt(C.mixed) + ' columns mix numbers and text — any formula on them drops the text silently.'));
  return '<div class="axblk">'
    + '<h3 class="pt">' + esc(T('نضّف الملف من غير معادلات', 'Clean the file without formulas')) + '</h3>'
    + (nothing
      ? '<div class="axsum">' + esc(T('لا مسافات زائدة ولا أعمدة مختلطة. الملف نظيف كما هو.', 'No duplicates, no stray spaces, no mixed columns. The file is clean as it stands.')) + '</div>'
      : '<ul class="axlist">' + lines.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>')
    + '<div class="axrow" style="margin-top:10px">'
    + '<button class="btn" id="axDl" type="button">' + esc(T('نزّل نسخة منضّفة (CSV)', 'Download the cleaned copy (CSV)')) + '</button>'
    + '<span class="muted" style="font-size:12px">' + esc(T('من غير سطور مكررة، ومن غير مسافات زيادة. يُنفَّذ في المتصفح، الملف لا يخرج من جهازك.', 'No duplicate rows, no stray spaces. It is made in the browser; the file never leaves your device.')) + '</span>'
    + '</div></div>';
}

function axDownloadClean(){
  const sh = axSheet();
  if (!sh) return;
  const seen = {};
  const out = [sh.headers.map(h => String(h == null ? '' : h).trim())];
  sh.data.forEach(d => {
    const cells = (d.cells || []).map(c => String(c == null ? '' : c).replace(/[\u200b-\u200f\u00a0\u202a-\u202e]/g, '').trim());
    const sig = cells.join('\u0001');
    if (seen[sig]) return;
    seen[sig] = 1;
    out.push(cells);
  });
  const csv = out.map(r => r.map(v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], {type: 'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cleaned-' + String(sh.name || 'file').replace(/[^\w\-]+/g, '-').slice(0, 40) + '.csv';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

/* ---------- دمجها في شاشة «أي ملف» ---------- */
const _renderAny2 = renderAny;
renderAny = function(){
  const r = _renderAny2.apply(null, arguments);
  try {
    const el = $('anyPaper');
    if (!el || !axSheet()) return r;
    const wrap = document.createElement('div');
    wrap.innerHTML = axSummaryHTML() + axCleanHTML();
    el.appendChild(wrap);
    const g = $('axG'), v = $('axV');
    if (g) g.onchange = () => { S.ax.gi = Number(g.value); renderAny(); };
    if (v) v.onchange = () => { S.ax.vi = v.value === '' ? null : Number(v.value); renderAny(); };
    const dl = $('axDl');
    if (dl) dl.onclick = axDownloadClean;
  } catch (e) {}
  return r;
};

/* التلخيص والتنضيف بيتعادوا مع كل شيت جديد */
const _loadAnyFile2 = loadAnyFile;
loadAnyFile = async function(){
  S.ax = {};
  const r = await _loadAnyFile2.apply(null, arguments);
  try { if (typeof renderAny === 'function') renderAny(); } catch (e) {}
  return r;
};


/* ============================================================
   أعمار الدفعة — من تاريخ الفاتورة نفسه، بلا أي مصدر خارجي
   ============================================================ */
function invDateOf(inv){
  const d = String((inv.hdr || {}).date == null ? "" : inv.hdr.date).trim();
  if (!d) return null;
  let t = Date.parse(d);
  if (isNaN(t)){
    const m2 = d.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m2){ const dd = +m2[1], mm = +m2[2], y = +m2[3] < 100 ? 2000 + (+m2[3]) : +m2[3]; t = new Date(y, mm - 1, dd).getTime(); }
  }
  return isNaN(t) ? null : t;
}
function agingBuckets(){
  const now = Date.now();
  const b = [{ n: 0, v: 0 }, { n: 0, v: 0 }, { n: 0, v: 0 }];
  let undated = 0;
  S.invoices.forEach(function(inv){
    const t = invDateOf(inv);
    const s = inv.sums || {};
    const amt = s.gross != null ? s.gross : (s.net != null ? s.net : 0);
    if (t == null){ undated++; return; }
    const days = Math.floor((now - t) / 86400000);
    if (days <= 30){ b[0].n++; b[0].v += amt; }
    else if (days <= 60){ b[1].n++; b[1].v += amt; }
    else { b[2].n++; b[2].v += amt; }
  });
  return { b: b, undated: undated };
}
function renderAging(){
  if (!S.invoices.length) return;
  var el = document.getElementById("batchTotals");
  if (!el) return;
  const a = agingBuckets();
  const f = function(v){ return round2(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); };
  const cell = function(label, o){ return "<div class=\"box aging-cell\"><div class=\"k\">" + esc(label) + "</div><div class=\"v num\">" + o.n + "</div><div class=\"muted\" style=\"font-size:12px\">" + esc(f(o.v)) + "</div></div>"; };
  /* المدى الرقمي بيتعرض في span dir=ltr عشان bidi ما يقلبش الأقل والأعلى — المفتاح نفسه ما يُمَس */
  const ltrRange = function(label){ return String(label).replace(/(\d+\+?)\s*[–-]\s*(\d+)/, '<span dir="ltr">$1 – $2</span>'); };
  const cellHtml = function(label, o){ return "<div class=\"box aging-cell\"><div class=\"k\">" + label + "</div><div class=\"v num\">" + o.n + "</div><div class=\"muted\" style=\"font-size:12px\">" + esc(f(o.v)) + "</div></div>"; };
  const html =
    cellHtml(ltrRange(esc(T("أعمار: 0–30 يوم", "Aging: 0–30 days"))), a.b[0]) +
    cellHtml(ltrRange(esc(T("أعمار: 31–60 يوم", "Aging: 31–60 days"))), a.b[1]) +
    cellHtml(ltrRange(esc(T("أعمار: 61+ يوم", "Aging: 61+ days"))), a.b[2]);
  setTimeout(function(){ const host = document.getElementById("batchTotals"); if (host){ var old = host.querySelectorAll(".aging-cell"); for (var i2 = 0; i2 < old.length; i2++) old[i2].parentNode.removeChild(old[i2]); host.insertAdjacentHTML("afterbegin", html); } }, 0);
}

(function(){
  'use strict';
  function rp(){
    var lead = 30, safety = 7;
    try {
      var l = parseInt(localStorage.getItem('mq_lead_days'), 10); if (!isNaN(l) && l > 0) lead = l;
      var s = parseInt(localStorage.getItem('mq_safety_days'), 10); if (!isNaN(s) && s >= 0) safety = s;
    } catch(e){}
    return { lead: lead, safety: safety };
  }
  function rowsOf(R){
    if (R.rows && R.rows.length) return R.rows;
    return (R.shortRows || []).concat(R.surRows || []);
  }
  function reorderRows(){
    var co = S.co, R = co && co.res;
    if (!R) return [];
    var p = rp(), byItem = {};
    rowsOf(R).forEach(function(r){
      if (r.rec == null) return;
      var k = r.item || r.code || ('row' + r.rowNo);
      if (!byItem[k]) byItem[k] = { label: r.label || r.item || k, code: r.code || '', unit: (r.unit == null ? null : r.unit), pts: [] };
      byItem[k].pts.push({ t: r.dateT || 0, qty: r.rec, price: r.unit });
    });
    var out = [];
    Object.keys(byItem).forEach(function(k){
      var g = byItem[k];
      if (g.pts.length < 2) return;
      g.pts.sort(function(a, b){ return a.t - b.t; });
      var a = g.pts[0], b = g.pts[g.pts.length - 1];
      if (!a.t || !b.t || b.t <= a.t) return;
      var days = (b.t - a.t) / 86400000;
      if (days < 7) return;
      var used = a.qty - b.qty;
      if (!(used > 0)) return;
      var rate = used / days;
      var point = rate * (p.lead + p.safety);
      var qty = Math.max(0, Math.ceil(point - b.qty));
      if (qty <= 0) return;
      out.push({ label: g.label, code: g.code, last: b.qty, rate: rate, point: point, qty: qty, value: (b.price == null ? null : qty * b.price), days: Math.round(days) });
    });
    out.sort(function(x, y){ return (y.value || 0) - (x.value || 0) || y.qty - x.qty; });
    return out;
  }
  function renderReorder(){
    var host = document.getElementById('coPaper');
    if (!host) return;
    var old = host.querySelector('.reorder-sec');
    if (old) old.parentNode.removeChild(old);
    var p = rp(), rows = reorderRows();
    var sec = document.createElement('div');
    sec.className = 'reorder-sec';
    var h = '<h3 class="pt">' + esc(T('حد إعادة الطلب — من معدل الصرف في ملفك', 'Reorder point — from the usage rate in your file')) + '</h3>';
    h += '<p class="cosum">' + esc(T(
      'الطريقة: (المسجل في أول جرد − المسجل في آخر جرد) ÷ الأيام بينهم = معدل الصرف اليومي. نقطة إعادة الطلب = المعدل × (مدة التوريد + الأمان). الكمية المقترحة = النقطة − آخر مسجل. مدة التوريد ' + p.lead + ' يوم والأمان ' + p.safety + ' يوم.',
      'Method: (recorded at the first count − recorded at the last count) ÷ days between them = daily usage. Reorder point = rate × (lead time + safety). Suggested qty = point − last recorded. Lead time ' + p.lead + ' days, safety ' + p.safety + ' days.')) + '</p>';
    h += '<div style="display:flex;gap:16px;flex-wrap:wrap;margin:10px 0;font-size:13px">'
      + '<label>' + esc(T('مدة التوريد (يوم)', 'Lead time (days)')) + ' <input id="mqLead" type="number" min="1" step="1" value="' + p.lead + '" style="width:84px"></label>'
      + '<label>' + esc(T('أمان (يوم)', 'Safety (days)')) + ' <input id="mqSafety" type="number" min="0" step="1" value="' + p.safety + '" style="width:84px"></label>'
      + '</div>';
    if (!rows.length){
      h += '<div class="coproblem">' + esc(T('لا يوجد صنف عنده جردين بتاريخين مختلفين ومعدل صرف موجب، فالبيانات غير كافية لحساب حد إعادة الطلب. لازم نفس الأصناف تظهر في جردين بتواريخ مختلفة.', 'No item appears in two counts with different dates and a positive usage rate, so the data is not enough for a reorder point. The same items need to appear in two counts with different dates.')) + '</div>';
    } else {
      h += '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>'
        + [T('الصنف', 'Item'), T('آخر مسجل', 'Last recorded'), T('معدل الصرف/يوم', 'Usage / day'), T('نقطة إعادة الطلب', 'Reorder point'), T('الكمية المقترحة', 'Suggested qty'), T('القيمة', 'Value')]
            .map(function(x){ return '<th style="text-align:right;padding:6px;border-bottom:1px solid #ddd">' + esc(x) + '</th>'; }).join('')
        + '</tr></thead><tbody>';
      rows.slice(0, 12).forEach(function(r){
        var money = (r.value == null) ? '—' : (typeof coMF === 'function' ? coMF(r.value) : String(Math.round(r.value)));
        h += '<tr>'
          + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(r.label) + (r.code ? ' <span class="muted">' + esc(r.code) + '</span>' : '') + '</td>'
          + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(String(r.last)) + '</td>'
          + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(r.rate.toFixed(2)) + '</td>'
          + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(r.point.toFixed(1)) + '</td>'
          + '<td style="padding:6px;border-bottom:1px solid #f0f0f0"><b>' + esc(String(r.qty)) + '</b></td>'
          + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(money) + '</td>'
          + '</tr>';
      });
      h += '</tbody></table></div>';
      if (rows.length > 12) h += '<p class="cosum">' + esc(T('بيتعرض أعلى ١٢ صنف بالقيمة. الإجمالي: ' + rows.length + '  صنف يحتاج شراء.', 'Showing the top 12 by value. Total: ' + rows.length + ' items need buying.')) + '</p>';
    }
    sec.innerHTML = h;
    host.appendChild(sec);
    var li = document.getElementById('mqLead'), si = document.getElementById('mqSafety');
    function apply(){
      try { localStorage.setItem('mq_lead_days', String(parseInt(li.value, 10) || 30)); localStorage.setItem('mq_safety_days', String(parseInt(si.value, 10) || 0)); } catch(e){}
      renderReorder();
    }
    if (li) li.onchange = apply;
    if (si) si.onchange = apply;
  }
  if (typeof renderCo === 'function'){
    var _rc = renderCo;
    renderCo = function(){ _rc.apply(null, arguments); try { renderReorder(); } catch(e){} };
  }
  window.MQ_reorderRows = reorderRows; window.MQ_renderReorder = renderReorder;
})();

(function(){
  'use strict';
  function money(v){
    if (v == null) return '—';
    return (typeof round2 === 'function' ? round2(v) : Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function dateOf(s){
    var d = String(s == null ? '' : s).trim();
    if (!d) return null;
    var t = Date.parse(d);
    if (isNaN(t)){
      var m = d.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
      if (m){ var dd = +m[1], mm = +m[2], y = +m[3] < 100 ? 2000 + (+m[3]) : +m[3]; t = new Date(y, mm - 1, dd).getTime(); }
    }
    return isNaN(t) ? null : t;
  }
  function scan(){
    var a = (typeof loadArchive === 'function') ? loadArchive() : [];
    var now = Date.now(), overdue = 0, overdueV = 0, dups = 0, seen = {}, undated = 0;
    a.forEach(function(r){
      var t = dateOf(r.date);
      var g = (typeof r.gross === 'number') ? r.gross : null;
      if (t == null){ undated++; }
      else {
        var due = t + 30 * 86400000;
        if (due < now){ overdue++; if (g != null) overdueV += g; }
      }
      var k = String(r.invoiceNo || '').trim().toLowerCase() + '|' + String(r.customer || '').trim().toLowerCase() + '|' + (r.gross == null ? '' : r.gross);
      if (k !== '||'){
        if (seen[k]) dups++; else seen[k] = 1;
      }
    });
    return { overdue: overdue, overdueV: overdueV, dups: dups, total: a.length, undated: undated };
  }
  function render(){
    var host = document.getElementById('s-upload');
    if (!host) return;
    var old = host.querySelector('.mq-today');
    if (old) old.parentNode.removeChild(old);
    var s = scan();
    if (!s.total) return;
    var lines = [];
    if (s.overdue === 1) lines.push(T('عندك فاتورة واحدة فاتت ٣٠ يوم من تاريخها — بقيمة {v}.', 'You have 1 invoice past 30 days from its date — worth {v}.', { v: money(s.overdueV) }));
    else if (s.overdue > 1) lines.push(T('عندك {n} فواتير فاتت ٣٠ يوم من تاريخها — بإجمالي {v}.', 'You have {n} invoices past 30 days from their date — worth {v}.', { n: s.overdue, v: money(s.overdueV) }));
    if (s.dups === 1) lines.push(T('وفاتورة واحدة شكلها مكرر في أرشيفك.', 'And 1 invoice looks duplicated in your archive.'));
    else if (s.dups > 1) lines.push(T('و{n} فواتير شكلها مكرر في أرشيفك.', 'And {n} invoices look duplicated in your archive.', { n: s.dups }));
    if (!lines.length) return;
    var card = document.createElement('div');
    card.className = 'mq-today';
    card.style.cssText = 'margin:0 0 16px;padding:14px 16px;border-radius:14px;background:#fff8e6;border:1px solid #f0d9a8;font-size:14px';
    card.innerHTML = '<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">'
      + '<div><div style="font-weight:700;margin-bottom:6px">' + esc(T('اليوم — يحتاج انتباهك', 'Today — needs your attention')) + '</div>'
      + '<ul style="margin:0;padding-inline-start:18px">' + lines.map(function(l){ return '<li style="margin:4px 0">' + esc(l) + '</li>'; }).join('') + '</ul>'
      + '<div style="margin-top:8px"><a href="#" id="mqTodayGo" style="font-weight:600">' + esc(T('افتح الأرشيف', 'Open the archive')) + '</a></div></div>'
      + '<button type="button" id="mqTodayX" aria-label="close" style="border:0;background:transparent;font-size:18px;cursor:pointer;line-height:1">&times;</button>'
      + '</div>';
    host.insertBefore(card, host.firstChild);
    var x = document.getElementById('mqTodayX');
    if (x) x.onclick = function(e){ e.preventDefault(); card.parentNode.removeChild(card); };
    var go2 = document.getElementById('mqTodayGo');
    if (go2) go2.onclick = function(e){
      e.preventDefault();
      var b = document.getElementById('btnArchive');
      if (b) b.click();
    };
  }
  window.MQ_today = render;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(render, 400); });
  else setTimeout(render, 400);
})();

(function(){
  'use strict';
  var BTN_ID = 'mqMicBtn';
  function lang(){
    try {
      if (typeof LANG !== 'undefined' && LANG) return LANG === 'ar' ? 'ar' : LANG;
    } catch(e){}
    return 'ar';
  }
  function supported(){
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  function inject(){
    var q = document.getElementById('mtQ');
    if (!q || document.getElementById(BTN_ID)) return;
    var btn = document.createElement('button');
    btn.id = BTN_ID;
    btn.type = 'button';
    btn.className = 'btn';
    btn.title = T('اسأل بصوتك', 'Ask by voice');
    btn.setAttribute('aria-label', T('اسأل بصوتك', 'Ask by voice'));
    btn.textContent = '\uD83C\uDFA4';
    btn.style.cssText = 'min-width:44px;font-size:16px;line-height:1';
    if (!supported()){
      btn.style.opacity = '0.45';
      btn.title = T('المتصفح هذا لا يدعم الإدخال الصوتي — اكتب سؤالك عادي', 'This browser does not support voice input — type your question instead');
    }
    btn.onclick = function(){
      if (!supported()){
        alert(T('المتصفح هذا لا يدعم الإدخال الصوتي. اكتب سؤالك في الخانة مثل العادي.', 'This browser does not support voice input. Type your question in the box as usual.'));
        return;
      }
      var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      var rec = new Rec();
      rec.lang = lang();
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      btn.textContent = '\u25CF';
      btn.style.color = '#c0392b';
      var done = function(){
        btn.textContent = '\uD83C\uDFA4';
        btn.style.color = '';
      };
      rec.onresult = function(ev){
        var text = '';
        try { text = ev.results[0][0].transcript || ''; } catch(e){}
        if (text){
          q.value = text;
          q.dispatchEvent(new Event('input', { bubbles: true }));
          var ask = document.getElementById('mtAskBtn');
          if (ask) ask.click();
        }
        done();
      };
      rec.onerror = function(){
        done();
        alert(T('لم أستطع سماع الصوت. تأكد من السماح للموقع بالميكروفون، أو اكتب سؤالك.', 'I could not hear the microphone. Check that the site is allowed to use it, or type your question.'));
      };
      rec.onend = done;
      try { rec.start(); } catch(e){ done(); }
    };
    q.insertAdjacentElement('afterend', btn);
  }
  function watch(){
    inject();
    if (window.MutationObserver){
      var mo = new MutationObserver(function(){ inject(); });
      mo.observe(document.body, { childList: true, subtree: true });
    } else {
      setInterval(inject, 1200);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
  window.MQ_voiceInject = inject;
})();

(function(){
  'use strict';
  function num(s){
    var t = String(s == null ? '' : s).replace(/[^\d.,\-]/g, '').replace(/,/g, '');
    var v = parseFloat(t);
    return isNaN(v) ? null : v;
  }
  function dateOf(s){
    var d = String(s == null ? '' : s).trim();
    if (!d) return null;
    var t = Date.parse(d);
    if (isNaN(t)){
      var m = d.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
      if (m){ var dd = +m[1], mm = +m[2], y = +m[3] < 100 ? 2000 + (+m[3]) : +m[3]; t = new Date(y, mm - 1, dd).getTime(); }
    }
    return isNaN(t) ? null : t;
  }
  function splitLine(line){
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++){
      var ch = line[i];
      if (ch === '"'){ if (q && line[i+1] === '"'){ cur += '"'; i++; } else q = !q; }
      else if ((ch === ',' || ch === ';' || ch === '\t') && !q){ out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(function(x){ return x.trim().replace(/^"|"$/g, ''); });
  }
  function parse(text){
    var lines = String(text || '').split(/\r?\n/).filter(function(l){ return l.trim(); });
    if (!lines.length) return [];
    var rows = lines.map(splitLine);
    var header = rows[0];
    var iDate = -1, iAmt = -1, iDesc = -1;
    header.forEach(function(h, i){
      var k = h.toLowerCase();
      if (iDate < 0 && /date|تاريخ/.test(k)) iDate = i;
      if (iAmt < 0 && /amount|total|value|مبلغ|قيمة/.test(k)) iAmt = i;
      if (iDesc < 0 && /desc|narrat|reference|details|بيان|وصف|مرجع/.test(k)) iDesc = i;
    });
    var start = 1;
    if (iDate < 0 || iAmt < 0){
      iDate = 0; iAmt = -1; iDesc = 2;
      for (var c = 1; c < header.length; c++){ if (num(header[c]) != null && iAmt < 0) { iAmt = c; break; } }
      if (iAmt < 0) iAmt = 1;
      start = 0;
    }
    var out = [];
    for (var r = start; r < rows.length; r++){
      var row = rows[r];
      var t = dateOf(row[iDate]);
      var a = num(row[iAmt]);
      if (a == null) continue;
      out.push({ t: t, amount: Math.abs(a), desc: iDesc >= 0 ? String(row[iDesc] || '') : '', raw: row.join(' ') });
    }
    return out;
  }
  function invAmount(inv){
    var s = inv.sums || {};
    if (s.gross != null) return s.gross;
    if (s.net != null) return s.net;
    return null;
  }
  function invDate(inv){
    var d = String((inv.hdr || {}).date == null ? '' : (inv.hdr || {}).date).trim();
    return dateOf(d);
  }
  function match(bankRows){
    var invs = (S.invoices || []).map(function(inv, i){
      return { i: i, inv: inv, amount: invAmount(inv), t: invDate(inv), no: String((inv.hdr || {}).invoiceNo || '').trim() };
    });
    var usedInv = {}, usedBank = {}, matched = [];
    bankRows.forEach(function(b, bi){
      for (var k = 0; k < invs.length; k++){
        var v = invs[k];
        if (usedInv[k] || v.amount == null) continue;
        var amtOk = Math.abs(Math.abs(v.amount) - b.amount) <= Math.max(0.02, Math.abs(v.amount) * 0.005);
        if (!amtOk) continue;
        var dayOk = true;
        if (v.t && b.t) dayOk = Math.abs(v.t - b.t) <= 5 * 86400000;
        var refOk = v.no && b.desc && b.desc.toLowerCase().indexOf(v.no.toLowerCase()) >= 0;
        if (dayOk || refOk){
          usedInv[k] = 1; usedBank[bi] = 1;
          matched.push({ invoice: k, bank: bi, byRef: !!refOk });
          break;
        }
      }
    });
    var bankOnly = bankRows.filter(function(_, i){ return !usedBank[i]; });
    var invOnly = invs.filter(function(_, k){ return !usedInv[k]; });
    return { matched: matched, bankOnly: bankOnly, invOnly: invOnly, nBank: bankRows.length, nInv: invs.length };
  }
  function money(v){
    if (v == null) return '—';
    return (typeof round2 === 'function' ? round2(v) : Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function render(res){
    var host = document.getElementById('mqBankOut');
    if (!host) return;
    var h = '<div style="margin-top:10px;font-size:14px">';
    h += '<div style="font-weight:700;margin-bottom:6px">' + esc(T('نتيجة المطابقة', 'Match result')) + '</div>';
    h += '<div>' + esc(T('كشف البنك: {a} حركة · الفواتير: {b}', 'Bank rows: {a} · invoices: {b}', { a: res.nBank, b: res.nInv })) + '</div>';
    h += '<div>' + esc(T('متطابق: {n}', 'Matched: {n}', { n: res.matched.length })) + ' · ' + esc(T('في البنك فقط: {n}', 'In the bank only: {n}', { n: res.bankOnly.length })) + ' · ' + esc(T('في الفواتير فقط: {n}', 'In the invoices only: {n}', { n: res.invOnly.length })) + '</div>';
    if (res.bankOnly.length){
      h += '<div style="margin-top:8px"><b>' + esc(T('حركات في البنك من غير فاتورة', 'Bank rows with no invoice')) + '</b><ul style="margin:4px 0;padding-inline-start:18px">'
        + res.bankOnly.slice(0, 8).map(function(b){ return '<li>' + esc((b.desc || '—').slice(0, 50)) + ' — ' + esc(money(b.amount)) + '</li>'; }).join('') + '</ul></div>';
    }
    if (res.invOnly.length){
      h += '<div style="margin-top:8px"><b>' + esc(T('فواتير من غير حركة في البنك', 'Invoices with no bank row')) + '</b><ul style="margin:4px 0;padding-inline-start:18px">'
        + res.invOnly.slice(0, 8).map(function(v){ return '<li>' + esc(v.no || ('#' + (v.i + 1))) + ' — ' + esc(money(v.amount)) + '</li>'; }).join('') + '</ul></div>';
    }
    h += '</div>';
    host.innerHTML = h;
  }
  function panel(){
    var host = document.getElementById('s-batch');
    if (!host || document.getElementById('mqBankCard')) return;
    var card = document.createElement('div');
    card.id = 'mqBankCard';
    card.style.cssText = 'margin:16px 0;padding:14px 16px;border:1px solid #e2e2e2;border-radius:14px;background:#fff';
    card.innerHTML = '<div style="font-weight:700">' + esc(T('طابِق كشف البنك', 'Match a bank statement')) + '</div>'
      + '<div class="muted" style="font-size:13px;margin:4px 0 10px">' + esc(T('ارفع كشف CSV (تاريخ، مبلغ، بيان). المطابقة بتتم على جهازك: مبلغ قريب وتاريخ ±٥ أيام أو رقم الفاتورة داخل البيان.', 'Upload a CSV statement (date, amount, description). Matching runs on your device: close amount and a date within ±5 days, or the invoice number inside the description.')) + '</div>'
      + '<input id="mqBankFile" type="file" accept=".csv,.txt" style="font:inherit">'
      + '<div id="mqBankOut"></div>';
    host.insertBefore(card, host.firstChild);
    var inp = document.getElementById('mqBankFile');
    inp.onchange = function(){
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function(){
        try { render(match(parse(String(fr.result || '')))); }
        catch(e){ var o = document.getElementById('mqBankOut'); if (o) o.textContent = String(e); }
      };
      fr.readAsText(f);
    };
  }
  function watch(){
    panel();
    if (window.MutationObserver){ new MutationObserver(panel).observe(document.body, { childList: true, subtree: true }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  window.MQ_bankParse = parse;
  window.MQ_bankMatch = match;
  window.MQ_bankRender = render;
})();

(function(){
  'use strict';
  function rowsOf(R){
    if (R.rows && R.rows.length) return R.rows;
    return (R.shortRows || []).concat(R.surRows || []);
  }
  function abc(){
    var co = S.co, R = co && co.res;
    if (!R) return null;
    var byItem = {};
    rowsOf(R).forEach(function(r){
      if (r.rec == null) return;
      var k = r.item || r.code || ('row' + r.rowNo);
      var g = byItem[k] || (byItem[k] = { label: r.label || r.item || k, code: r.code || '', qty: 0, price: (r.unit == null ? null : r.unit) });
      g.qty += (r.rec || 0);
      if (r.unit != null) g.price = r.unit;
      if (r.dateT && (!g.t || r.dateT > g.t)) g.t = r.dateT;
    });
    var list = Object.keys(byItem).map(function(k){
      var g = byItem[k];
      return { label: g.label, code: g.code, qty: g.qty, price: g.price, value: (g.price == null ? 0 : g.qty * g.price) };
    }).filter(function(x){ return x.value > 0; }).sort(function(a, b){ return b.value - a.value; });
    if (!list.length) return null;
    var total = list.reduce(function(a, x){ return a + x.value; }, 0);
    var run = 0;
    list.forEach(function(x){
      run += x.value;
      var p = run / total;
      x.share = x.value / total;
      x.cls = p <= 0.8 ? 'A' : (p <= 0.95 ? 'B' : 'C');
    });
    var counts = { A: 0, B: 0, C: 0 }, vals = { A: 0, B: 0, C: 0 };
    list.forEach(function(x){ counts[x.cls]++; vals[x.cls] += x.value; });
    return { list: list, total: total, counts: counts, vals: vals };
  }
  function render(){
    var host = document.getElementById('coPaper');
    if (!host) return;
    var old = host.querySelector('.abc-sec');
    if (old) old.parentNode.removeChild(old);
    var a = abc();
    if (!a) return;
    var f = function(v){ return (typeof coMF === 'function' ? coMF(v) : String(Math.round(v))); };
    var sec = document.createElement('div');
    sec.className = 'abc-sec';
    var h = '<h3 class="pt">' + esc(T('تصنيف الأصناف بقيمة المخزون (A / B / C)', 'Items ranked by stock value (A / B / C)')) + '</h3>';
    h += '<p class="cosum">' + esc(T('الطريقة: قيمة كل صنف = الكمية المسجلة × سعره، مرتّبة من الأعلى. أول ٨٠٪ من قيمة المخزون = A، ما عده لحد ٩٥٪ = B، والباقي = C. التصنيف يخبرك أين أموالك واقفة لكي تراقبها الأول.', 'Method: each item value = recorded quantity × its price, sorted high to low. The first 80% of stock value is A, the next up to 95% is B, the rest is C. The class tells you where your money sits, so you watch it first.')) + '</p>';
    h += '<div style="display:flex;gap:14px;flex-wrap:wrap;margin:10px 0">'
      + ['A', 'B', 'C'].map(function(k){
          return '<div class="box" style="padding:10px 14px;border:1px solid #e4e4e4;border-radius:12px"><div style="font-size:12px;opacity:.7">' + esc(T('فئة ', 'Class ') + k) + '</div><div style="font-weight:700;font-size:18px">' + a.counts[k] + '</div><div style="font-size:12px">' + esc(f(a.vals[k])) + '</div></div>';
        }).join('') + '</div>';
    h += '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>'
      + [T('الصنف', 'Item'), T('الكمية', 'Qty'), T('القيمة', 'Value'), T('النسبة', 'Share'), T('الفئة', 'Class')]
          .map(function(x){ return '<th style="text-align:right;padding:6px;border-bottom:1px solid #ddd">' + esc(x) + '</th>'; }).join('')
      + '</tr></thead><tbody>';
    a.list.slice(0, 12).forEach(function(x){
      h += '<tr>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(x.label) + (x.code ? ' <span class="muted">' + esc(x.code) + '</span>' : '') + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(String(x.qty)) + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(f(x.value)) + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc((x.share * 100).toFixed(1) + '%') + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0"><b>' + esc(x.cls) + '</b></td>'
        + '</tr>';
    });
    h += '</tbody></table></div>';
    if (a.list.length > 12) h += '<p class="cosum">' + esc(T('بيتعرض أعلى ١٢ صنف بالقيمة من إجمالي ' + a.list.length + '.', 'Showing the top 12 by value out of ' + a.list.length + '.')) + '</p>';
    sec.innerHTML = h;
    host.appendChild(sec);
  }
  window.MQ_abc = abc;
  window.MQ_abcRender = render;
  if (typeof renderCo === 'function'){
    var _rc = renderCo;
    renderCo = function(){ _rc.apply(null, arguments); try { render(); } catch(e){} };
  }
})();

(function(){
  'use strict';
  function num(v){ var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(n) ? 0 : n; }
  function money(v){ return (typeof round2 === 'function' ? round2(v) : Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function calc(inv, cost, basis){
    var lines = (inv && inv.lines) || [];
    var totVal = 0, totQty = 0;
    lines.forEach(function(l){ totVal += num(l.lineTotal); totQty += num(l.qty); });
    var out = lines.map(function(l){
      var v = num(l.lineTotal), q = num(l.qty);
      var share = basis === 'qty' ? (totQty ? q / totQty : 0) : (totVal ? v / totVal : 0);
      var alloc = cost * share;
      var landedUnit = q ? (v + alloc) / q : null;
      return { desc: l.desc || l.code || '', qty: q, unit: (q ? v / q : null), alloc: alloc, landedUnit: landedUnit, share: share };
    });
    return { lines: out, totVal: totVal, totQty: totQty, cost: cost };
  }
  function render(){
    var host = document.getElementById('mqLandedOut');
    if (!host) return;
    var sel = document.getElementById('mqLandedInv');
    var invs = S.invoices || [];
    if (sel && sel.options.length !== invs.length){
      sel.innerHTML = invs.map(function(inv, i){
        return '<option value="' + i + '">' + esc((inv.hdr && inv.hdr.invoiceNo) || inv.fileName || ('#' + (i + 1))) + '</option>';
      }).join('');
      sel.value = '0';
    }
    var idx = sel ? parseInt(sel.value, 10) : 0;
    if (isNaN(idx) || idx < 0) idx = 0;
    var inv = (S.invoices || [])[idx];
    if (!inv){ host.innerHTML = ''; return; }
    var cost = num((document.getElementById('mqFreight') || {}).value) + num((document.getElementById('mqCustoms') || {}).value);
    var basis = (document.getElementById('mqBasis') || {}).value || 'value';
    var r = calc(inv, cost, basis);
    var h = '<div style="font-size:14px;margin-top:10px">';
    h += '<div>' + esc(T('إجمالي تكلفة الوصول: {c} موزّعة على {n} سطر', 'Total landed cost: {c} across {n} lines', { c: money(cost), n: r.lines.length })) + '</div>';
    if (!r.lines.length){ h += '<div class="muted">' + esc(T('الفاتورة هذه مفيهاش سطور محسوبة.', 'This invoice has no computed lines.')) + '</div></div>'; host.innerHTML = h; return; }
    h += '<div style="overflow:auto;margin-top:8px"><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>'
      + [T('السطر', 'Line'), T('الكمية', 'Qty'), T('سعر الوحدة', 'Unit price'), T('نصيبه من التكلفة', 'Allocated cost'), T('تكلفة الوحدة بعد الوصول', 'Landed unit cost')]
          .map(function(x){ return '<th style="text-align:right;padding:6px;border-bottom:1px solid #ddd">' + esc(x) + '</th>'; }).join('')
      + '</tr></thead><tbody>';
    r.lines.slice(0, 10).forEach(function(l){
      h += '<tr>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(String(l.desc).slice(0, 40)) + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(String(l.qty)) + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(l.unit == null ? '—' : money(l.unit)) + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0">' + esc(money(l.alloc)) + '</td>'
        + '<td style="padding:6px;border-bottom:1px solid #f0f0f0"><b>' + esc(l.landedUnit == null ? '—' : money(l.landedUnit)) + '</b></td>'
        + '</tr>';
    });
    h += '</tbody></table></div>';
    if (r.lines.length > 10) h += '<div class="muted" style="font-size:12px">' + esc(T('أول ١٠ سطور من ' + r.lines.length + '.', 'First 10 of ' + r.lines.length + ' lines.')) + '</div>';
    h += '</div>';
    host.innerHTML = h;
  }
  function panel(){
    var host = document.getElementById('s-batch');
    if (!host || document.getElementById('mqLandedCard')) return;
    var card = document.createElement('div');
    card.id = 'mqLandedCard';
    card.style.cssText = 'margin:16px 0;padding:14px 16px;border:1px solid #e2e2e2;border-radius:14px;background:#fff';
    var opts = (S.invoices || []).map(function(inv, i){
      return '<option value="' + i + '">' + esc((inv.hdr && inv.hdr.invoiceNo) || inv.fileName || ('#' + (i + 1))) + '</option>';
    }).join('');
    card.innerHTML = '<div style="font-weight:700">' + esc(T('توزيع تكلفة الوصول', 'Landed cost split')) + '</div>'
      + '<div class="muted" style="font-size:13px;margin:4px 0 10px">' + esc(T('اكتب الشحن والجمارك، واختر التوزيع بالقيمة أو بالكمية. الأداة تحسب نصيب كل سطر وتكلفة الوحدة بعد الوصول — كلها من أرقام فاتورتك.', 'Enter freight and customs, then split by value or by quantity. Each line gets its share and its landed unit cost — all from your invoice numbers.')) + '</div>'
      + '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:13px;align-items:flex-end">'
      + '<label>' + esc(T('الفاتورة', 'Invoice')) + '<br><select id="mqLandedInv" style="font:inherit;padding:6px">' + opts + '</select></label>'
      + '<label>' + esc(T('الشحن', 'Freight')) + '<br><input id="mqFreight" type="number" step="any" value="0" style="width:110px;padding:6px"></label>'
      + '<label>' + esc(T('الجمارك', 'Customs')) + '<br><input id="mqCustoms" type="number" step="any" value="0" style="width:110px;padding:6px"></label>'
      + '<label>' + esc(T('التوزيع', 'Split by')) + '<br><select id="mqBasis" style="font:inherit;padding:6px"><option value="value">' + esc(T('بالقيمة', 'By value')) + '</option><option value="qty">' + esc(T('بالكمية', 'By quantity')) + '</option></select></label>'
      + '</div><div id="mqLandedOut"></div>';
    host.insertBefore(card, host.firstChild);
    ['mqLandedInv', 'mqFreight', 'mqCustoms', 'mqBasis'].forEach(function(id){
      var el = document.getElementById(id);
      if (el) el.onchange = render;
    });
    render();
  }
  function watch(){
    panel();
    if (window.MutationObserver) new MutationObserver(panel).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  window.MQ_landedCalc = calc;
  window.MQ_landedRender = render;
})();

(function(){
  'use strict';
  var FIELDS = [
    { key: 'invoiceNo', ar: 'رقم الفاتورة', en: 'Invoice number', label: 'invoice', aliases: ['رقم الفاتورة', 'رقم الفاتوره', 'فاتورة رقم', 'invoice no', 'invoice number', 'inv no', 'bill no'], impact_ar: 'من غيره لا نعرف نربط الملف بأي فاتورة.', impact_en: 'Without it the file cannot be tied to any invoice.' },
    { key: 'date', ar: 'التاريخ', en: 'Date', label: 'date', aliases: ['التاريخ', 'تاريخ الفاتورة', 'تاريخ', 'invoice date'], impact_ar: 'من غيره لا يوجد استحقاق ولا أعمار ديون.', impact_en: 'Without it there is no due date and no aging.' },
    { key: 'customer', ar: 'العميل', en: 'Customer', label: 'customer', aliases: ['العميل', 'اسم العميل', 'الزبون', 'المشتري', 'bill to', 'client'], impact_ar: 'من غيره لا يوجد مطابقة مع كشف البنك.', impact_en: 'Without it there is no matching against a bank statement.' },
    { key: 'total', ar: 'الإجمالي', en: 'Total', label: 'total', aliases: ['الإجمالي', 'الاجمالي', 'إجمالي الفاتورة', 'المجموع', 'amount due', 'grand total'], impact_ar: 'من غيره لا يوجد فحص حسابات ولا أعمار.', impact_en: 'Without it there are no arithmetic checks and no aging.' },
    { key: 'taxNo', ar: 'الرقم الضريبي', en: 'Tax number', label: 'tax', aliases: ['الرقم الضريبي', 'الرقم الضريبى', 'الرقم الضريبي للعميل', 'tax no', 'vat no', 'tax number'], impact_ar: 'من غيره الفاتورة غير مكتملة للفحص الضريبي.', impact_en: 'Without it the invoice is not complete for a tax check.' }
  ];
  function lang(){ try { if (typeof LANG !== 'undefined' && LANG) return LANG; } catch(e){} return 'ar'; }
  function T(a,b){
    var l = lang();
    if (window.MQ_I18N && MQ_I18N.tr) return MQ_I18N.tr(a, b, l);
    return l === 'en' ? b : a;
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function card(){
    var host = document.getElementById('s-upload');
    if (!host || document.getElementById('mqReaderCard')) return;
    var el = document.createElement('div');
    el.id = 'mqReaderCard';
    el.style.cssText = 'margin:16px 0;padding:14px 16px;border:1px solid #e2e2e2;border-radius:14px;background:#fff';
    el.innerHTML = '<div style="font-weight:700;font-size:16px">' + esc(T('ارفع أي ملف — شيت أو PDF أو صورة', 'Upload any file: spreadsheet, PDF or image')) + '</div>'
      + '<div class="muted" style="font-size:13px;margin:4px 0 10px">' + esc(T('نقرأه هنا في المتصفح، ونعرض النص الذي فيه، ونبيّن ما ينقص قبل أي تحليل. ولا رفع إلى أي مكان.', 'Read here in the browser. We show the text inside and say what is missing before any analysis. Nothing is uploaded.')) + '</div>'
      + '<input id="mqReaderFile" type="file" accept=".pdf,.txt,.csv,.tsv,.json,.xml,.png,.jpg,.jpeg,.webp" style="font:inherit">'
      + '<div id="mqReaderOut"></div>';
    /* بعد الهيرو وزر الرفع بالضبط، قبل منطقة السحب: أول شيء تحت الزرار، غير فوق العنوان */
    var anchor = document.getElementById('drop');
    if (anchor && anchor.parentNode === host) host.insertBefore(el, anchor); else host.appendChild(el);
    document.getElementById('mqReaderFile').onchange = function(){
      var f = this.files && this.files[0];
      if (!f) return;
      runRead(f);
    };
  }

  /* القراءة نفسها — مسار واحد للكارت ولزر الهيرو. */
  function runRead(f){
    if (!f) return;
    card();
    {
      var out = document.getElementById('mqReaderOut');
      out.innerHTML = '<div class="muted" style="margin-top:10px">' + esc(T('بقرا…', 'Reading…')) + '</div>';
      var t0 = Date.now(), lastP = 0, tick = null;
      var paint = function(){
        var secs = Math.round((Date.now() - t0) / 1000);
        out.innerHTML = '<div class="muted" style="margin-top:10px">'
          + esc(isImg
              ? T('هذه صورة — سأقرأها بصريًا. المرة الأولى تستغرق وقتًا لأن محرك القراءة يُحمَّل، وبعدها يكون سريعًا.', 'This is a picture, so I read it visually. The first time takes a while while the reader downloads; after that it is quick.')
              : T('بقرا…', 'Reading…'))
          + ' · ' + secs + ' ' + esc(T('ثانية', 's'))
          + (lastP ? ' · ' + Math.round(lastP * 100) + '%' : '') + '</div>';
      };
      var nm = String(f.name || '').toLowerCase();
      var ex = (nm.split('.').pop() || '');
      var isImg = /^(png|jpg|jpeg|webp|gif|bmp|tif|tiff|heic)$/.test(ex) || /^image\//.test(String(f.type || ''));
      if (isImg) { paint(); tick = setInterval(paint, 1000); }
      /* الشيتات ليها مسار التحليل الكامل — بنسلّمها له بدل ما نعرض نص خام. */
      if (['xlsx','xls','csv','tsv','xml','json'].indexOf(ex) > -1 && typeof window.loadFiles === 'function'){
        out.innerHTML = '';
        this.value = '';
        window.loadFiles([f]);
        return;
      }
      if (!window.MQReader){ if (tick) { clearInterval(tick); tick = null; } out.innerHTML = '<div class="muted">' + esc(T('القارئ غير محمّل على الصفحة هذه.', 'The reader is not loaded on this page.')) + '</div>'; return; }
      window.MQReader.read(f, { onProgress: function(p){ lastP = p || 0; if (isImg) paint(); } }).then(function(r){
        if (tick) { clearInterval(tick); tick = null; }
        var h = '';
        if (!r.ok){
          h += '<div style="margin-top:10px;padding:10px 12px;background:#fff8e6;border:1px solid #f0d9a8;border-radius:10px">'
            + esc(r.note || r.reason) + '</div>';
          if (r.kind === 'spreadsheet'){
            h += '<div class="muted" style="margin-top:6px;font-size:13px">' + esc(T('الشيتات ليها قارئها على الصفحة الرئيسية — ارفعه من «ارفع الملف» فوق.', 'Spreadsheets have their own reader on the main screen — upload it with the button above.')) + '</div>';
          }
          out.innerHTML = h;
          return;
        }
        var miss = window.MQReader.missing(r.text, FIELDS);
        /* النص هذا لازم يودّي لفحص حقيقي، غير يقف عند العرض. */
        if (r.kind === 'image'){
          var rows = textToRows(r.text);
          var tb = null;
          try { tb = detectTable(rows); } catch (e) { tb = null; }
          /* صورة = حقول رأسية فقط. سحب جدول كامل من صورة غير دقيق، وغير بنعمله. */
          var hf = {};
          (function(){
            var t = String(r.text || '');
            var pick = function(re){ var m = t.match(re); return m ? String(m[1] || '').trim() : ''; };
            hf.invoiceNo = pick(/رقم\s*الفاتور[^\d\n]{0,12}([A-Za-z0-9\-\/]{2,})/i) || pick(/invoice\s*(?:no|number|#)[^A-Za-z0-9\n]{0,8}([A-Za-z0-9\-\/]{2,})/i);
            hf.date = pick(/(\d{1,4}[-\/.]\d{1,2}[-\/.]\d{1,4})/);
            /* الرقم الضريبي: القراءة من صورة عربية بتعكس ترتيب المجموعات (200-145-678 → 678-145-200). */
            (function(){
              var m = String(t).match(/(?:الرقم\s*الضريبي|رقم\s*التسجيل|vat\s*no|tax\s*no)[^\d\n]{0,14}(\d{2,4}[\-\/]\d{2,4}[\-\/]\d{2,4})/i);
              if (!m) return;
              var parts = m[1].split(/[\-\/]/).filter(Boolean);
              if (parts.length >= 3 && parts.every(function(x){ return x.length === 3; })) parts = parts.reverse();
              hf.taxNo = parts.join('-');
            })();
            hf.seller = pick(/^(?:من|البائع|المورد|seller|from)\s*[:：]\s*(.+)$/im)
              || (t.split(/\r?\n/).map(function(x){ return String(x).trim(); })
                    .filter(function(x){ return x && /(شركة|مؤسسة|مصنع|مورد|مكتب|مركز|Ltd|LLC|Company|Co\.)/i.test(x) && !/فاتورة/.test(x); })[0] || '').trim();
            /* رقم من صورة ما يتكتبش إلا لو واثقين فيه: التسمية ملتصقة بالرقم، والرقم معقول،
               والإجمالي أكبر من الضريبة. وإلا يكون فارغًا ويقول المستخدم «راجعه». */
            var numOf = function(x){ var v = Number(String(x || '').replace(/[^\d.]/g, '')); return isFinite(v) ? v : null; };
            var lineWith = function(re){
              var lines = String(t).split(/\r?\n/);
              for (var i = 0; i < lines.length; i++){ if (re.test(lines[i])) return lines[i]; }
              return '';
            };
            var lastNum = function(line){
              var m = String(line).match(/\d[\d.,]*/g);
              return m && m.length ? m[m.length - 1] : '';
            };
            /* «15%» تُقرأ أحيانًا «9615» وتلتصق بالمبلغ الذي بعدها (9615397.50).
               الرقم الملزوق ليس مبلغًا: لا نأخذ منه إلا آخر مبلغ عشري معقول. */
            var intLen = function(x){ return String(x || '').replace(/[^\d]/g, '').replace(/\..*$/, '').length; };
            var cleanNum = function(x){
              var v = String(x || '');
              if (intLen(v) <= 6) return v;
              var m = v.match(/(\d{1,3}(?:,\d{3})*\.\d{2})$/);
              return m ? m[1] : '';
            };
            var pickLine = function(re, neg){
              var ls = String(t).split(/\r?\n/);
              for (var i = ls.length - 1; i >= 0; i--){
                if (re.test(ls[i]) && !(neg && neg.test(ls[i]))) return ls[i];
              }
              return '';
            };
            /* الإجمالي المستحق هو الإجمالي. وإذا لم يوجد، فآخر سطر «إجمالي» يختلف عن «قبل الضريبة». */
            var dueLine = pickLine(/(?:المستحق|amount\s*due|total\s*due|balance\s*due)/i);
            var totLine = dueLine || pickLine(/(?:الإجمالي|الإجمالى|الاجمالي|إجمالي|total)/i,
              /(قبل الضريبة|subtotal|before\s*tax)/i);
            if (totLine) hf.total = cleanNum(lastNum(totLine));
            /* «الإجمالي قبل الضريبة» ليس سطر ضريبة، ولا «بدون ضريبة». */
            var vatLine = '';
            String(t).split(/\r?\n/).some(function(ln){
              if (!/(?:ضريبة|vat|tax)/i.test(ln)) return false;
              if (/(قبل الضريبة|بدون ضريبة|before tax|excl)/i.test(ln)) return false;
              vatLine = ln; return true;
            });
            if (vatLine) hf.vat = cleanNum(lastNum(vatLine));
            /* فحص المعقولية: رقم الإجمالي لازم يكون أكبر من الضريبة، وما يكونش رقم هاتف أو رقم ضريبي. */
            var tv = numOf(hf.total), vv = numOf(hf.vat);
            if (tv != null && (tv <= 0 || tv > 1e7 || /\d{9,}/.test(String(hf.total).replace(/[.,]/g, '')))) { hf.total = ''; tv = null; }
            if (vv != null && (vv <= 0 || vv > 1e7)) { hf.vat = ''; vv = null; }
            if (tv != null && vv != null && tv < vv) { hf.total = ''; }
            /* رقم الفاتورة: الصور بتلخبط التسمية، فبنقبل شكل الرقم نفسه. */
            if (!hf.invoiceNo){
              var invm = String(t).match(/\b(INV|FA|INVOICE|BILL)[\s\-\/]?\d{2,}[\-\/]?\d*/i);
              if (invm) hf.invoiceNo = invm[0].replace(/\s+/g, '');
            }
          })();
          hf.seller = String(hf.seller || '').replace(/\s*(رقم\s*[:：].*|INV[-\s]?\S*)\s*$/i, '').trim();
          var box = function(id, label, val){
            return '<label style="display:block;margin-top:8px;font-size:13px">' + esc(label)
              + '<input class="mq-hf" data-k="' + id + '" value="' + esc(val) + '" style="display:block;width:100%;margin-top:3px;padding:6px 8px;font:inherit;border:1px solid #ddd;border-radius:8px"></label>';
          };
          /* الصورة بقت تدخل نفس محرك الفحص: بنحوّل الجدول المقروء لـCSV ونسلّمه للمسار المختبر. */
          var photoRows = [];
          try { photoRows = parsePhotoRows(r.text); } catch (e) { photoRows = []; }
          var photoCheck = photoRows.length >= 2
            ? '<button type="button" id="mqPhotoCheck" class="btn" style="margin-top:10px">'
              + esc(T('افحص الجدول المقروء (' + photoRows.length + ' سطور)', 'Check the table I read (' + photoRows.length + ' rows)')) + '</button>'
            : '';
          h += '<div style="margin-top:12px;padding:12px 14px;border:1px solid #cfe3d8;background:#f3fbf6;border-radius:12px">'
            + '<div style="font-weight:700;margin-bottom:4px">' + esc(T('الحقول التي استطعت قراءتها من الصورة', 'The fields I could read from the picture')) + '</div>'
            + '<div style="font-size:13px;margin-bottom:6px">' + esc(T('راجعها وصحّحها — هذه قراءة تقريبية، غير جدول كامل.', 'Check and correct them — this is a rough reading, not a full table.')) + '</div>'
            + box('invoiceNo', T('رقم الفاتورة', 'Invoice number'), hf.invoiceNo)
            + box('date', T('التاريخ', 'Date'), hf.date)
            + box('seller', T('اسم البائع', 'Seller'), hf.seller)
            + box('total', T('الإجمالي', 'Total'), hf.total)
            + box('vat', T('الضريبة', 'VAT'), hf.vat)
            + box('taxNo', T('الرقم الضريبي', 'Tax number'), hf.taxNo)
            + '<button type="button" id="mqHfCopy" class="btn ghost" style="margin-top:10px">' + esc(T('انسخ ما كتبته', 'Copy what I typed')) + '</button>'
            + photoCheck
            + '<div class="muted" style="font-size:12.5px;margin-top:6px">' + esc(T('الجدول المقروء من الصورة تقريبي: راجع الأرقام قبل الاعتماد.', 'The table read from the picture is approximate: review the numbers before relying on it.')) + '</div>'
            + '</div>';
          setTimeout(function(){
            var pc = document.getElementById('mqPhotoCheck');
            if (pc) pc.onclick = function(){
              try {
                var csv = photoRowsCsv(photoRows, hf);
                var file = new File([csv], 'invoice-from-photo.csv', { type: 'text/csv' });
                window.loadFiles([file]);
              } catch (e) {}
            };
            var b = document.getElementById('mqHfCopy');
            if (!b) return;
            b.onclick = function(){
              var vals = [];
              out.querySelectorAll('.mq-hf').forEach(function(el){
                if (String(el.value || '').trim()) vals.push(el.getAttribute('data-k') + ': ' + String(el.value).trim());
              });
              var txt = vals.join('\n');
              try {
                if (navigator.clipboard) navigator.clipboard.writeText(txt);
                else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
                b.textContent = T('نُسخ', 'Copied');
              } catch (e) { b.textContent = T('لم أتمكن من النسخ', 'Could not copy'); }
            };
          }, 0);
        }
        h += '<div style="margin-top:10px;font-size:14px">'
          + esc(T('النوع: ', 'Type: ')) + esc(r.kind) + ' · '
          + esc(T('الحجم: ', 'Size: ')) + esc(String(r.bytes)) + ' '
          + esc(T('بايت', 'bytes')) + (r.pages ? ' · ' + esc(T('صفحات: ', 'pages: ')) + esc(String(r.pages)) : '')
          + (r.confidence ? ' · ' + esc(T('ثقة القراءة: ', 'read confidence: ')) + esc(String(r.confidence)) + '%' : '')
          + '</div>';
        h += '<div style="margin-top:8px;font-size:13px;font-family:ui-monospace,monospace;background:#fafafa;border:1px solid #eee;border-radius:10px;padding:10px;max-height:140px;overflow:auto;white-space:pre-wrap">'
          + esc(r.text.slice(0, 800)) + (r.text.length > 800 ? ' …' : '') + '</div>';
        /* الصورة: الحقول الرأسية هي كل ما نستطيع قوله. الشريط لازم يعدّها بصدق. */
        /* العدّ من الحقول المعروضة نفسها، ليس رقمًا ثابتًا — أي حقل جديد يدخل العدّ تلقائيًا. */
        var imgKeys = ['invoiceNo','date','seller','total','vat','taxNo'];
        var imgHave = 0, imgTotal = imgKeys.length;
        if (r.kind === 'image'){
          imgHave = imgKeys.filter(function(k){ return String((hf && hf[k]) || '').trim() !== ''; }).length;
        }
        if (r.kind === 'image' && imgHave < imgTotal){
          h += '<div style="margin-top:12px;padding:10px 12px;background:#fff8e6;border:1px solid #f0d9a8;border-radius:10px;font-size:13.5px">'
            + esc(T('ظاهر ' + imgHave + ' من ' + imgTotal + ' حقول. أكمل الباقي قبل الفحص — القراءة من صورة تقريبية.',
                    imgHave + ' of ' + imgTotal + ' fields are visible. Fill the rest before checking — reading a picture is approximate.'))
            + '</div>';
        } else if (r.kind === 'image'){
          h += '<div style="margin-top:12px;color:#1e7b4f;font-weight:600">' + esc(T('كل الحقول ظاهرة — راجعها قبل الفحص.', 'All fields are visible — review them before checking.')) + '</div>';
        } else if (miss.missing.length){
          h += '<div style="margin-top:12px;padding:12px 14px;background:#fff8e6;border:1px solid #f0d9a8;border-radius:12px">'
            + '<div style="font-weight:700;margin-bottom:6px">' + esc(T('ناقص للتحليل', 'Missing for the analysis')) + '</div><ul style="margin:0;padding-inline-start:18px;font-size:13.5px">';
          miss.missing.forEach(function(k){
            var f = FIELDS.filter(function(x){ return x.key === k; })[0];
            if (!f) return;
            h += '<li style="margin:4px 0"><b>' + esc(T(f.ar, f.en)) + '</b> — ' + esc(T(f.impact_ar, f.impact_en)) + '</li>';
          });
          h += '</ul></div>';
        } else if (r.kind !== 'image') {
          h += '<div style="margin-top:12px;color:#1e7b4f;font-weight:600">' + esc(T('كل الحقول الأساسية ظاهرة في الملف — جاهز للتحليل.', 'All the core fields are there — ready for analysis.')) + '</div>';
        }
        out.innerHTML = h;
      });
    }
  }
  function watch(){
    card();
    if (window.MutationObserver) new MutationObserver(card).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  window.MQ_readerCard = card;
  /* زر الهيرو: صورة تختار من نفس المكان، والقراءة تظهر في الكارت التي تحته. */
  window.MQ_readImage = function (file) {
    card();
    var c = document.getElementById('mqReaderCard');
    if (c) { try { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { c.scrollIntoView(); } }
    runRead(file);
  };
})();

/* لوحة الوحدات: أرقام حيّة من التخزين المحلي، وضغطة تفتح الوحدة. */
(function () {
  'use strict';
  var K = { inv: 'madq:inventory:v1', debts: 'madq:debts:v1', ret: 'madq:returns:v1', cash: 'madq:cashier:v1', proj: 'madq:projects:v1' };
  function rd(k) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v || {}; } catch (e) { return {}; } }
  function set(name, n) {
    var els = document.querySelectorAll('[data-c="' + name + '"]');
    for (var i = 0; i < els.length; i++) els[i].textContent = String(n);
  }
  function paint() {
    var inv = rd(K.inv), d = rd(K.debts), r = rd(K.ret), c = rd(K.cash), p = rd(K.proj);
    set('inv-items', (inv.items || []).length);
    set('debts-rows', (d.rows || []).length);
    set('ret-rows', (r.rows || []).length);
    set('cash-receipts', (c.receipts || []).length);
    set('proj-count', (p.projects || []).length);
    var withData = 0;
    if ((inv.items || []).length) withData++;
    if ((d.rows || []).length) withData++;
    if ((r.rows || []).length) withData++;
    if ((c.receipts || []).length) withData++;
    set('rep-modules', withData);
  }
  function wire() {
    var box = document.getElementById('dash');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.dash-c') : null;
      if (!b) return;
      var m = b.getAttribute('data-m');
      var btn = document.querySelector('#modeSeg .psegbtn[data-m="' + m + '"]');
      if (btn) btn.click();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e2) { window.scrollTo(0, 0); }
    });
    paint();
    var up = document.getElementById('s-upload');
    if (up && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(up);
    }
    document.addEventListener('visibilitychange', paint);
    if (window.MutationObserver) new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    setInterval(function () { if (!document.hidden) paint(); }, 5000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();

/* شريط تنقّل ثابت: خمسة اختصارات تحت الشاشة، بيوصلوا لنفس أزرار الأوضاع. */
(function () {
  'use strict';
  var ITEMS = [
    ['dash', 'اللوحة', 'Dashboard'],
    ['invoice', 'فحص', 'Check'],
    ['more', 'أدوات إضافية', 'More tools'],
    ['competitors', 'المنافسون', 'Competitors']
  ];
  function go(mode) {
    if (mode === 'more') { var m = document.getElementById('s-more'); if (m) { go2('more'); } return; }
    if (mode === 'competitors') { location.href = 'competitors/'; return; }
    if (mode === 'dash') {
      /* اللوحة مخفية في صفحة الأدوات — من أي صفحة أخرى نروح الرئيسية الأول وبعدين ننزل عليها. */
      var d = document.getElementById('dash');
      var hidden = !d || getComputedStyle(d).display === 'none';
      if (hidden) {
        var base = location.pathname.replace(/[^\/]*$/, '');
        location.href = base + '#dash';
        return;
      }
      try { d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { d.scrollIntoView(); }
      return;
    }
    var btn = document.querySelector('#modeSeg .psegbtn[data-m="' + mode + '"]');
    if (btn) btn.click();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e2) { window.scrollTo(0, 0); }
  }
  function go2(name) {
    if (typeof window.go === 'function') return window.go(name);
    var m = document.getElementById('s-more');
    if (m) { document.querySelectorAll('.screen').forEach(function (x) { x.classList.remove('on'); }); m.classList.add('on'); }
  }
  function build() {
    if (document.getElementById('qnav')) return;
    /* الرئيسية = رفع وحكم وفقط: الشريط بيتبني في صفحة الأدوات وحدها */
    if (document.body.classList.contains('pg-home')) return;
    var nav = document.createElement('nav');
    nav.id = 'qnav';
    nav.setAttribute('aria-label', 'التنقّل السريع');
    ITEMS.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'qnav-b';
      b.setAttribute('data-q', it[0]);
      var a = document.createElement('span'); a.className = 'i18n-ar'; a.textContent = it[1];
      var e = document.createElement('span'); e.className = 'i18n-en'; e.textContent = it[2];
      b.appendChild(a); b.appendChild(e);
      b.addEventListener('click', function () { go(it[0]); });
      nav.appendChild(b);
    });
    document.body.appendChild(nav);
    document.body.classList.add('has-qnav');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();

/* الموبايل: عنوان الهيرو كان بياكل أول شاشة. بنصغّره بالجافاسكريبت لأنه بيغلب أي قاعدة CSS
   متعارضة، وبنرجّعه مثل ما كان على الديسكتوب. */
(function () {
  'use strict';
  function fit() {
    var t = document.getElementById('heroTitle');
    if (!t) return;
    t.style.fontSize = (window.innerWidth <= 760) ? '22px' : '';
    t.style.lineHeight = (window.innerWidth <= 760) ? '1.3' : '';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fit); else fit();
  window.addEventListener('resize', fit);
})();

/* مدخل مطابقة أمر الشراء من شاشة الفاتورة نفسها — بيفتح شاشة المطابقة الموجودة. */
(function () {
  'use strict';
  function wire() {
    var a = document.getElementById('goMatch');
    if (!a || a.getAttribute('data-wired')) return;
    a.setAttribute('data-wired', '1');
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var btn = document.querySelector('#modeSeg .psegbtn[data-m="match"]');
      if (btn) btn.click();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e2) { window.scrollTo(0, 0); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
