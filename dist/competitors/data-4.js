/* مدقّق، ذكاء الشركات: الجزء ٤. */
window.MQ_C = window.MQ_C || [];

MQ_C.push({
  id:'odoo', g:'g3', name:'Odoo', country_ar:'بلجيكا', country_en:'Belgium',
  ar:'Odoo', en:'Odoo',
  exc_ar:'كل تطبيقات الشركة في نظام واحد بسعر مستخدم واحد: محاسبة، مخزون، تصنيع، مشتريات، مبيعات.',
  exc_en:'Every company app in one system at one per-user price: accounting, inventory, manufacturing, purchasing, sales.',
  facts:[
    { ar:'تطبيق واحد مجاني تمامًا، وخطة Standard من ٣١٫١٠ دولار للمستخدم شهريًا، وخطة Custom من ٦١ دولار (بالدفع السنوي).', en:'One app free; Standard from $31.10 per user per month and Custom from $61.00 (annual billing).',
      mark:'ok', src:'https://www.odoo.com/pricing', lbl:'Odoo pricing' }
  ],
  pros_ar:['وحدات كتير بسعر واحد، فمفيش أدوات متفرقة','سعر معلن ويبدأ من مجاني','مجتمع كبير وإضافات مفتوحة','بتغطي المحاسبة والتصنيع والمخزون مع بعض'],
  pros_en:['Many modules at one price, so no scattered tools','Published pricing that starts free','A large community and open add-ons','Covers accounting, manufacturing and inventory together'],
  cons_ar:['التنفيذ محتاج شريك، غير تنصيب','جودة الإضافات متفاوتة','غير محسّن: بيسجّل ويدير، لا يخبرك أفضل قرار','النسخة السحابية مقفولة على التخصيص'],
  cons_en:['Implementation needs a partner; it is not an install','Add-on quality varies','Not optimised: it records and manages, it does not give the best decision','The cloud edition is closed to customisation'],
  take:[
    { ar:'وحدات مترابطة بسعر واحد بدل أدوات متفرقة.', en:'Connected modules at one price instead of separate tools.', st:'have' }
  ]
});

MQ_C.push({
  id:'erpnext', g:'g3', name:'ERPNext / Frappe', country_ar:'الهند', country_en:'India',
  ar:'ERPNext, Frappe', en:'ERPNext / Frappe',
  exc_ar:'مفتوح المصدر بالكامل: تدفع على حجم الموقع ما تشغله، غير على عدد المستخدمين.',
  exc_en:'Fully open source: you pay for the size of the site you run, not for the number of users.',
  facts:[
    { ar:'Frappe Cloud من ٢٥ دولار شهريًا على المنصة الجديدة، أو من ١٠ دولارات شهريًا على Classic؛ وخطة ٥ دولارات اتقفلت للعملاء الجدد في ١ ديسمبر ٢٠٢٦.', en:'Frappe Cloud from $25 a month on the new platform, or from $10 a month on Classic; the $5 plan closed to new customers on 1 December 2026.',
      mark:'ok', src:'https://frappe.io/erpnext/pricing', lbl:'Frappe Cloud pricing' }
  ],
  pros_ar:['لا يوجد قفل على عدد المستخدمين، فالفريق كله يدخل','مفتوح المصدر: تقدر تعدّل وتستضيف عندك','بيغطي محاسبة ومخزون وتصنيع ومشتريات','مجتمع قوي ووثائق واضحة'],
  pros_en:['No per-user lock, so the whole team can get in','Open source: you can modify it and host it yourself','Covers accounting, inventory, manufacturing and purchasing','A strong community and clear documentation'],
  cons_ar:['محتاج مبرمج أو شريك للتنصيب والتخصيص','الواجهة قديمة نسبيًا','لا يوجد تحسين ولا تخطيط ذكي','الدعم بيتوقف على مزود الخدمة'],
  cons_en:['Needs a developer or partner to install and customise','A relatively dated interface','No optimisation or smart planning','Support depends on the hosting provider'],
  take:[
    { ar:'لا يوجد قفل على عدد المستخدمين: الفريق كله يشوف النتايج.', en:'No per-user lock: the whole team sees the results.', srv:1, st:'quick' }
  ]
});

MQ_C.push({
  id:'tulip', g:'g3', name:'Tulip', country_ar:'أمريكا', country_en:'US',
  ar:'Tulip', en:'Tulip',
  exc_ar:'منصة تشغيل للعامل على أرض المصنع: تطبيقات بتتبني من غير كود وبتشتغل على تابلت أو موبايل.',
  exc_en:'A frontline-operations platform for the worker on the floor: no-code apps that run on a tablet or phone.',
  facts:[
    { ar:'Mitsubishi Electric استثمرت فيها ووقّعت اتفاق تحالف استراتيجي في ٢٢ ديسمبر ٢٠٢٥، والتقرير عن قيمة الاستثمار بيتكلم عن ١٢٠ مليون دولار.', en:'Mitsubishi Electric invested and signed a strategic alliance on 22 December 2025, with the reported investment value at $120M.',
      mark:'ok', src:'https://tulip.co/press/tulip-announces-investment-and-strategic-alliance-agreement-from-mitsubishi-electric/', lbl:'Tulip' },
    { ar:'مكاتب في سومرفيل (أمريكا) وميونخ وبودابست وسنغافورة وتل أبيب وطوكيو.', en:'Offices in Somerville (US), Munich, Budapest, Singapore, Tel Aviv and Tokyo.',
      mark:'ok', src:'https://tulip.co/press/tulip-announces-investment-and-strategic-alliance-agreement-from-mitsubishi-electric/', lbl:'Tulip' }
  ],
  pros_ar:['العامل بيستخدم تطبيق بسيط، غير شيت إكسل','تطبيقات بتتبني بسرعة من غير مبرمج','تعمل على تابلت وموبايل في أرض المصنع','شريك صناعي كبير مثل Mitsubishi'],
  pros_en:['The worker uses a simple app, not an Excel sheet','Apps get built quickly without a programmer','Runs on tablets and phones on the plant floor','A large industrial partner in Mitsubishi Electric'],
  cons_ar:['مؤسسية، والتسعير غير معلن','بتحتاج بنية تحتية وربط بأنظمة المصنع','لا تحلل الفواتير ولا الملفات المالية','لا يوجد عربي'],
  cons_en:['Enterprise, with unpublished pricing','Needs infrastructure and integration with plant systems','Does not analyze invoices or financial files','No Arabic'],
  take:[
    { ar:'شاشة تشغيل بسيطة للعامل بدل إكسل، بنفس فكرة «ارفع الملف وخلاص».', en:'A simple operator screen instead of Excel, in the same spirit as upload-and-done.', st:'big' }
  ]
});

MQ_C.push({
  id:'wheniwork', g:'g4', name:'When I Work', country_ar:'أمريكا', country_en:'US',
  ar:'When I Work', en:'When I Work',
  exc_ar:'جدولة شيفتات على الموبايل بأرخص وأسرع تجربة في السوق: الموظف نفسه بياخد شيفته ويبدّلها.',
  exc_en:'Mobile shift scheduling with the cheapest, fastest experience in the market: the employee takes and swaps shifts themselves.',
  facts:[
    { ar:'خطة Essentials بـ٢٫٥ دولار للمستخدم شهريًا، وخطة المواقع المتعددة ٥ دولارات.', en:'Essentials is $2.50 per user per month; the multi-location plan is $5.',
      mark:'ok', src:'https://www.wheniwork.com/pricing/', lbl:'When I Work pricing' }
  ],
  pros_ar:['أرخص منتج في القايمة كلها','الموظف بياخد شيفته ويبدّلها من الموبايل','تكامل مع أنظمة الرواتب ونقاط البيع','قواعد جدولة وصلاحيات وتقارير في الخطة الوسطى'],
  pros_en:['The cheapest product on the whole list','The employee takes and swaps shifts from their phone','Integrates with payroll and point of sale','Scheduling rules, permissions and reports in the middle plan'],
  cons_ar:['شيفتات فقط، لا يوجد إنتاج ولا مخزون ولا فواتير','لا تحسّن تكلفة العمالة ولا المهارات، بتسهّل الجدول فقط','أمريكية في الامتثال والقوانين','لا يوجد عربي'],
  cons_en:['Shifts only: no production, inventory or invoices','Does not optimise labour cost or skills; it only makes the schedule easier','US-centric in compliance and law','No Arabic'],
  take:[
    { ar:'الموظف يشوف ويعدّل بنفسه من الموبايل.', en:'The employee sees and edits it themselves from the phone.', st:'big' }
  ]
});

MQ_C.push({
  id:'routific', g:'g4', name:'Routific', country_ar:'كندا', country_en:'Canada',
  ar:'Routific', en:'Routific',
  exc_ar:'تسعير بالطلب لا المستخدم، ومسارات توصيل بتتحسب في دقايق.',
  exc_en:'Pricing per order, not per user, and delivery routes computed in minutes.',
  facts:[
    { ar:'مجاني لحد ١٠٠ طلب في الشهر، و١٥٠ دولار شهريًا لحد ١٠٠٠ طلب، وبعدها سنتات للطلب، وكل المميزات مفتوحة.', en:'Free up to 100 orders a month, $150 a month up to 1,000 orders, then cents per order, with every feature open.',
      mark:'ok', src:'https://routific.com/pricing', lbl:'Routific pricing' },
    { ar:'تقول إن عملاءها شافوا مسافة ووقت قيادة أقل ١٥٪ لـ٤٠٪ مقارنة بالتخطيط اليدوي.', en:'It says its customers saw 15%–40% less mileage and drive time than manual planning.',
      mark:'wn', src:'https://routific.com/pricing', lbl:'Routific pricing' }
  ],
  pros_ar:['أنضف نموذج تسعير في القايمة: بيدفع على قد شغله','نتيجة فورية: مسارات في دقايق','تتبع للعميل وإثبات تسليم بالصورة والتوقيع','API يدخل جوه أي نظام'],
  pros_en:['The cleanest pricing model on the list: pay for the work','Immediate results: routes in minutes','Customer tracking and proof of delivery with photo and signature','An API that fits into any system'],
  cons_ar:['توزيع وتوصيل فقط، لا يوجد تصنيع ولا مخزون','سقفها صغير، بتبدأ تخنق عند الأحجام الكبيرة','لا يوجد تخطيط متعدد الأيام ولا قيود مصنع'],
  cons_en:['Delivery and routing only, with no manufacturing or inventory','Its ceiling is low; it starts to strain at large volumes','No multi-day planning and no plant constraints'],
  take:[
    { ar:'تحسين مسار أو توزيع كمية بأقل تكلفة، نفس فكرة محرك التحسين الصغير.', en:'Optimising a route or an allocation at least cost, the same idea as the small optimisation engine.', st:'big' }
  ]
});
