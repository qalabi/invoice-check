/* مدقّق، ذكاء الشركات: الجزء ٣. */
window.MQ_C = window.MQ_C || [];

MQ_C.push({
  id:'stampli', g:'g2', name:'Stampli', country_ar:'أمريكا', country_en:'US',
  ar:'Stampli', en:'Stampli',
  exc_ar:'محادثة على كل فاتورة: الموافقة والسؤال والملاحظة بيحصلوا في نفس مكان الفاتورة، غير في إيميلات متفرقة.',
  exc_en:'A conversation on every invoice: approval, questions and notes happen on the invoice itself, not in scattered emails.',
  facts:[
    { ar:'جولة ٦١ مليون دولار بقيادة Blackstone في أكتوبر ٢٠٢٣.', en:'A $61M funding round led by Blackstone in October 2023.',
      mark:'ok', src:'https://www.prnewswire.com/news-releases/accounts-payable-automation-solution-stampli-announces-61m-venture-funding-round-led-by-blackstone-301945745.html', lbl:'PR Newswire' }
  ],
  pros_ar:['الموافقة بتحصل في نفس مكان الفاتورة، فمفيش فواتير تايهة في الإيميل','كل فاتورة ليها سجل محادثة واضح','بتمسك دورة الاعتماد كاملة من الاستلام للدفع','بتتكامل مع أنظمة المحاسبة الشائعة'],
  pros_en:['Approval happens on the invoice itself, so nothing gets lost in email','Every invoice has a clear conversation trail','Handles the full approval cycle from capture to payment','Integrates with common accounting systems'],
  cons_ar:['مؤسسية، والتسعير غير معلن','لا تحلل الفاتورة بقواعد بلد معين','بتحتاج ربط بأنظمة المحاسبة والمشتريات','لا يوجد نسخة عربية'],
  cons_en:['Enterprise, with unpublished pricing','Does not check an invoice against a specific country\u2019s rules','Needs integration with accounting and purchasing systems','No Arabic version'],
  take:[
    { ar:'محادثة وسؤال جوه الفاتورة نفسها بدل إيميلات.', en:'A conversation and questions inside the invoice instead of emails.', st:'have' },
    { ar:'سجل اعتماد واضح: مين راجع، إمتى، وافق ولا رفض.', en:'A clear approval log: who reviewed, when, approved or rejected.', st:'have' }
  ]
});

MQ_C.push({
  id:'nanonets', g:'g2', name:'Nanonets', country_ar:'أمريكا والهند', country_en:'US and India',
  ar:'Nanonets', en:'Nanonets',
  exc_ar:'تسعير بالتشغيل: بتدفع على قد الشغل ما تعمله، غير اشتراك كبير شهري ثابت.',
  exc_en:'Usage-based pricing: you pay for the work actually done, not a big fixed monthly subscription.',
  facts:[
    { ar:'١٠٠ دولار شهريًا مقابل ١٠٠ credit بعد ٥٠ دولار رصيد مجاني، والتشغيل بـ٠٫٠٢ و٠٫١٠ و٠٫٣٠ دولار للبلوك حسب التعقيد.', en:'$100 a month for 100 credits after $50 of free credits, with runs priced at $0.02, $0.10 and $0.30 per block depending on complexity.',
      mark:'ok', src:'https://www.nanonets.com/pricing/', lbl:'Nanonets' },
    { ar:'فاتورة عادية بتاخد ٤ لـ٦ بلوكات، أي أقل من ٢ دولار للفاتورة كاملة (حساب الشركة).', en:'A typical invoice takes 4–6 blocks, so under $2 per invoice end to end (the company\u2019s own arithmetic).',
      mark:'wn', src:'https://www.nanonets.com/pricing/', lbl:'Nanonets' }
  ],
  pros_ar:['تسعير على قد الشغل، غير على عدد المستخدمين','تقرأ صيغ كتير: صور، PDF، إيميل','بتبدأ برصيد مجاني من غير كارت','بتتكامل مع ERP وقواعد بيانات'],
  pros_en:['Pay for usage, not per user','Reads many formats: images, PDFs, email','Starts with free credit and no card','Integrates with ERP and databases'],
  cons_ar:['بتستخرج البيانات، لا تحكم على صحتها بقواعد محاسبية','التسعير بالبلوك صعب توقعه لفريق كبير','جودة الاستخراج بتعتمد على وضوح الصورة','لا يوجد عربي في الواجهة'],
  cons_en:['It extracts data but does not judge it against accounting rules','Block pricing is hard to forecast for a large team','Extraction quality depends on how clear the scan is','No Arabic interface'],
  take:[
    { ar:'تسعير على قد الشغل: العميل يدفع على الفواتير التي فحصها، غير اشتراك.', en:'Usage pricing: the customer pays for the invoices checked, not a subscription.', st:'quick' }
  ]
});

MQ_C.push({
  id:'apex', g:'g2', name:'APEX Analytix', country_ar:'أمريكا', country_en:'US',
  ar:'APEX Analytix', en:'APEX Analytix',
  exc_ar:'منع واسترجاع المدفوعات الزائدة على مستوى الموردين: بتفحص تاريخ المدفوعات كلها وتلاقي الأموال التي اتدفعت زيادة أو مرتين.',
  exc_en:'Preventing and recovering overpayments across the supplier base: it scans payment history and finds money paid twice or too much.',
  facts:[
    { ar:'تقول إنها بتمنع أو بترجّع ٩ مليار دولار مدفوعات زائدة سنويًا.', en:'It says it prevents or recovers $9 billion in overpayments every year.',
      mark:'wn', src:'https://www.apexanalytix.com/', lbl:'APEX Analytix' }
  ],
  pros_ar:['تعمل على أموال دُفعت بالفعل، فالعائد فوري وواضح','بتفحص المورد نفسه غير الفاتورة فقط','سجل تدقيق قوي لكل عملية','تعمل مع أنظمة ERP الكبيرة'],
  pros_en:['Works on money already paid, so the return is immediate and clear','Checks the supplier itself, not only the invoice','A strong audit trail for every action','Works with large ERP systems'],
  cons_ar:['مؤسسية، ومحتاجة تاريخ مدفوعات كبير علشان تبقى مفيدة','بتحلل بعد الدفع، غير قبله','لا يوجد نسخة عربية ولا تسعير معلن','أرقامها التسويقية غير متحققة مستقلة'],
  cons_en:['Enterprise, and it needs a long payment history to be useful','Analyzes after payment, not before','No Arabic version and no published pricing','Its marketing figures are not independently verified'],
  take:[
    { ar:'فحص التكرار والزيادة في الدفع مقابل أرشيف الفواتير، غير الفاتورة لوحدها.', en:'Duplicate and overpayment checks against the invoice archive, not a single invoice.', st:'have' }
  ]
});

MQ_C.push({
  id:'mrpeasy', g:'g3', name:'MRPeasy', country_ar:'إستونيا', country_en:'Estonia',
  ar:'MRPeasy', en:'MRPeasy',
  exc_ar:'أرخص وأسرع نظام تصنيع تشتغل بيه فورًا، بسعر معلن على النت ومن غير مكالمة مبيعات.',
  exc_en:'The cheapest, fastest manufacturing system you can run immediately, with published pricing and no sales call.',
  facts:[
    { ar:'خطة Starter بـ٤٩ دولار للمستخدم شهريًا، ومن بعد ١٠ مستخدمين كل ١٠ إضافيين بـ٧٩ دولار شهريًا.', en:'Starter is $49 per user per month; after the first 10 users, each additional 10 users costs $79 a month.',
      mark:'ok', src:'https://mrpeasy.com/pricing', lbl:'MRPeasy pricing' }
  ],
  pros_ar:['سعر معلن، اشتراك أونلاين، لا يوجد تفاوض','بتغطي مخزون ومشتريات وإنتاج وتكلفة في مكان واحد','تبدأ في يوم، غير في ٦ شهور','مناسبة للمصنع الصغير التي لن يدفع ١٠٠ ألف دولار'],
  pros_en:['Published price, online subscription, no negotiation','Covers inventory, purchasing, production and costing in one place','You start in a day, not in six months','Fits the small factory that will not pay $100,000'],
  cons_ar:['غير محسّن: بتسجّل وتتابع، لا تخبرك أفضل خطة','الجدولة فيها أساسية','غير مناسبة لمصنع متعدد المواقع ومعقد','واجهة عملية غير جميلة'],
  cons_en:['Not optimised: it records and tracks, it does not tell you the best plan','Scheduling is basic','Not suited to a complex multi-site manufacturer','A practical, not a beautiful, interface'],
  take:[
    { ar:'سعر معلن وتجربة من غير مكالمة مبيعات.', en:'Published pricing and a trial with no sales call.', st:'have' }
  ]
});

MQ_C.push({
  id:'katana', g:'g3', name:'Katana', country_ar:'إستونيا', country_en:'Estonia',
  ar:'Katana', en:'Katana',
  exc_ar:'مخزون وتصنيع لمتجر إلكتروني: بيربط المخزون بالتصنيع بالبيع في واجهة نظيفة وسريعة.',
  exc_en:'Inventory and manufacturing for an online store: it links stock, production and sales in a clean, fast interface.',
  facts:[
    { ar:'خطة مجانية بـ٠ دولار لحد ٣٠ صنف (SKU) بمستخدمين وتكاملات غير محدودة، والخطة المدفوعة Advantage بعرض سعر مخصص.', en:'A free plan at $0 up to 30 SKUs with unlimited users and integrations; the paid Advantage plan is custom-quoted.',
      mark:'ok', src:'https://katanamrp.com/pricing/', lbl:'Katana pricing' }
  ],
  pros_ar:['خطة مجانية حقيقية تبدأ بيها من غير كارت','واجهة حديثة وسهلة لصاحب المصنع الصغير','بتربط المخزون بالتصنيع بالبيع','تكاملات جاهزة مع المتاجر'],
  pros_en:['A real free plan you can start on with no card','A modern interface that is easy for a small manufacturer','Links inventory to production and sales','Ready integrations with online stores'],
  cons_ar:['الخطة المدفوعة عرض سعر، فالسعر غير معلن','لا يوجد تحسين ولا تخطيط متقدم','غير لمصنع كبير أو متعدد المواقع','لا يوجد عربي'],
  cons_en:['The paid plan is a custom quote, so the price is not published','No optimisation or advanced planning','Not for a large or multi-site manufacturer','No Arabic'],
  take:[
    { ar:'خطة مجانية صغيرة يجربها العميل قبل ما يدفع.', en:'A small free plan the customer can try before paying.', st:'have' }
  ]
});
