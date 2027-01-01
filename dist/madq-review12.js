/* مدقّق — عرض «مراجعة ١٢ شهر»: زرار + فورم ٤ حقول + شاشة شكر.
   الطلب بيروح لنفس مكان قايمة البريد: جدول masar_emails على سوبابيز
   (نفس ما بيبعته masar-mail.js في فوتر الموقع) — إدخال بس، مفيش قراءة.
   لو الإدخال فشل، بنفتح رسالة بريد جاهزة فيها كل الأجوبة، فالطلب ما يضيعش. */
(function () {
  'use strict';
  if (window.__mqReview12) return;
  window.__mqReview12 = 1;

  var SB = 'https://looepytttvyowhtenmnp.supabase.co';
  var KEY = 'sb_publishable_plh7kOsXIUyhygzfOLwrGA_udznt6Df';
  var PV = 'https://looepytttvyowhtenmnp.supabase.co/rest/v1/pageviews';
  var MAILTO = 'dxm9611@gmail.com';   /* مؤقت: نفس بريد الطلبات المسجّل — يتبدّل لو اتحدد غيره */

  function lang() {
    var l = String(document.documentElement.getAttribute('lang') || '').slice(0, 2).toLowerCase();
    return l || 'ar';
  }
  function isAr() { return lang() === 'ar'; }
  function T(ar, en) { return isAr() ? ar : en; }
  /* حدث ضغطة: نفس جدول pageviews بنفس أعمدة العدّاد، بمسار مميّز وبلا أي بيانات شخصية */
  function track(path) {
    try {
      var tz = '';
      try { var t = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/'); if (t[1]) tz = t[1].replace(/_/g, ' ').slice(0, 40); } catch (e) {}
      fetch(PV, {
        method: 'POST', keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify([{ site: 'invoice-check', path: path, country: tz,
          device: (window.matchMedia && matchMedia('(max-width: 640px)').matches) ? 'mobile' : 'desktop', referrer: '' }])
      }).catch(function () {});
    } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var CLIENT_COUNTS = function () {
    return [
      T('أقل من ١٠', 'Fewer than 10'),
      T('١٠–٣٠', '10–30'),
      T('٣١–١٠٠', '31–100'),
      T('أكثر من ١٠٠', 'More than 100')
    ];
  };
  var SYSTEMS = function () {
    return [
      T('Excel / CSV', 'Excel / CSV'),
      T('Zoho أو QuickBooks', 'Zoho or QuickBooks'),
      T('نظام آخر', 'Another system'),
      T('لست متأكدًا', 'Not sure')
    ];
  };

  function card() {
    var d = document.createElement('section');
    d.className = 'card';
    d.id = 'ocReview12';
    d.setAttribute('style', 'margin:18px auto;max-width:760px;padding:22px 24px;border:1px solid var(--line,#e3e6ee);border-radius:14px;background:#fff');
    d.innerHTML =
      '<h2 style="margin:0 0 8px;font-size:20px">' + esc(T('افحص آخر ١٢ شهر لفواتير عملائك', 'Check the last 12 months of your clients invoices')) + '</h2>'
      + '<p style="margin:0 0 14px;line-height:1.7;color:#39425a">' + esc(T(
        'مراجعة واحدة تكشف المدفوعات المكررة، والإشعارات الدائنة اللي محدش سجّلها، وتغيّر بيانات بنك الموردين. ١٤٩ دولار، مقابل تقرير. مفيش التزام بعده.',
        'One review that finds duplicate payments, credit notes nobody logged, and changed supplier bank details. $149, for a report. No commitment after it.')) + '</p>'
      + '<button class="btn primary" id="ocR12Open" type="button">' + esc(T('اطلب مراجعة ١٢ شهر', 'Request a 12-month review')) + '</button>'
      + '<form id="ocR12Form" hidden style="margin-top:16px;display:grid;gap:10px;max-width:520px">'
      + '  <label>' + esc(T('إيميلك', 'Your email')) + ' <span style="color:#a33">*</span>'
      + '    <input id="ocR12Mail" type="email" required inputmode="email" placeholder="name@example.com" style="width:100%;padding:9px 10px;border:1px solid #cfd6e4;border-radius:8px;font:inherit"></label>'
      + '  <label>' + esc(T('اسم المكتب', 'Office name'))
      + '    <input id="ocR12Office" type="text" style="width:100%;padding:9px 10px;border:1px solid #cfd6e4;border-radius:8px;font:inherit"></label>'
      + '  <label>' + esc(T('كام عميل عندك؟', 'How many clients do you have?'))
      + '    <select id="ocR12Clients" style="width:100%;padding:9px 10px;border:1px solid #cfd6e4;border-radius:8px;font:inherit"></select></label>'
      + '  <label>' + esc(T('فواتير عملائك بتطلع من إيه؟', 'Where do your clients invoices come from?'))
      + '    <select id="ocR12System" style="width:100%;padding:9px 10px;border:1px solid #cfd6e4;border-radius:8px;font:inherit"></select></label>'
      + '  <div style="font-size:13px;color:#5b6678">' + esc(T('مش بنطلب تليفون، ومش بنبعت أكتر من رسالة واحدة.', 'We do not ask for a phone number, and we send one message only.')) + '</div>'
      + '  <div style="font-size:13px;color:#5b6678">' + esc(T('ملفاتك بتتقري عشان المراجعة بس، ومش بتتشارك مع حد.', 'Your files are read for the review only and are not shared with anyone.')) + '</div>'
      + '  <div id="ocR12Msg" style="font-size:13px;color:#a33"></div>'
      + '  <button class="btn primary" id="ocR12Send" type="submit">' + esc(T('اطلب مراجعة ١٢ شهر', 'Request a 12-month review')) + '</button>'
      + '</form>'
      + '<div id="ocR12Done" hidden style="margin-top:14px;line-height:1.8">'
      + '  <p style="margin:0 0 6px;font-weight:600">' + esc(T('وصلنا. بنرد في يوم عمل واحد.', 'We have it. We reply within one working day.')) + '</p>'
      + '  <p style="margin:0 0 6px">' + esc(T('المراجعة ١٤٩ دولار، لمرة واحدة، وبتاخد ٥ أيام عمل من يوم ما توصلنا الملفات.', 'The review is $149, once, and takes 5 working days from the day your files reach us.')) + '</p>'
      + '  <p style="margin:0 0 6px">' + esc(T('بتستلم: المدفوعات المكررة، الإشعارات الدائنة اللي مش متسجلة، تغيّرات بيانات بنك الموردين، وفروق الأسعار. كل بند بمبلغه ومرجعه في ملفك.', 'You get: duplicate payments, credit notes nobody logged, changed supplier bank details, and price gaps. Every item with its amount and its reference in your file.')) + '</p>'
      + '  <p style="margin:0">' + esc(T('بتستلم التقرير، وتقرر بعدها. مفيش التزام.', 'You get the report, then decide. No commitment.')) + '</p>'
      + '</div>';
    return d;
  }

  function mount() {
    if (document.getElementById('ocReview12')) return;
    var host = document.getElementById('masar-mail') || document.getElementById('leadLine');
    var box = card();
    if (host && host.parentNode) host.parentNode.insertBefore(box, host.nextSibling);
    else document.body.appendChild(box);
    wire(box);
  }

  function wire(box) {
    var open = box.querySelector('#ocR12Open');
    var form = box.querySelector('#ocR12Form');
    var done = box.querySelector('#ocR12Done');
    var msg = box.querySelector('#ocR12Msg');
    var selC = box.querySelector('#ocR12Clients');
    var selS = box.querySelector('#ocR12System');
    CLIENT_COUNTS().forEach(function (t, i) { selC.appendChild(new Option(t, t)); });
    SYSTEMS().forEach(function (t, i) { selS.appendChild(new Option(t, t)); });

    open.addEventListener('click', function () {
      track('#review12-click');
      form.hidden = false;
      open.hidden = true;
      box.querySelector('#ocR12Mail').focus();
    });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var email = String(box.querySelector('#ocR12Mail').value || '').trim();
      var office = String(box.querySelector('#ocR12Office').value || '').trim().slice(0, 80);
      var clients = selC.value, system = selS.value;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        msg.textContent = T('اكتب بريدًا صحيحًا.', 'Enter a valid email.');
        return;
      }
      var btn = box.querySelector('#ocR12Send');
      btn.disabled = true;
      msg.style.color = '#5b6678';
      msg.textContent = T('جارٍ الإرسال…', 'Sending…');
      var detail = ['review12m', office, clients, system].join(' · ');
      var body = [{ email: email, site: 'invoice-check#review-12m: ' + detail.slice(0, 140), lang: lang(), consent: true }];
      fetch(SB + '/rest/v1/masar_emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY, Prefer: 'return=minimal' },
        body: JSON.stringify(body)
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        form.hidden = true; done.hidden = false;
      }).catch(function () {
        btn.disabled = false;
        msg.style.color = '#a33';
        msg.textContent = T('الإرسال ما نجحش. افتح الرسالة الجاهزة وابعتها.', 'Sending failed. Open the prepared message and send it.');
        var href = 'mailto:' + MAILTO + '?subject=' + encodeURIComponent(T('طلب مراجعة ١٢ شهر', 'Request a 12-month review'))
          + '&body=' + encodeURIComponent([T('إيميل', 'Email') + ': ' + email, T('اسم المكتب', 'Office') + ': ' + office,
            T('عدد العملاء', 'Clients') + ': ' + clients, T('النظام', 'System') + ': ' + system].join('\n'));
        var a = document.createElement('a');
        a.href = href; a.className = 'btn'; a.style.marginTop = '8px';
        a.textContent = T('افتح الرسالة الجاهزة', 'Open the prepared message');
        if (!box.querySelector('#ocR12Fallback')) { a.id = 'ocR12Fallback'; msg.parentNode.insertBefore(a, msg.nextSibling); }
      });
    });
  }

  function boot() { try { mount(); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 1500);
  window.addEventListener('load', boot);
})();
