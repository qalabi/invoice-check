/* مدقّق، ذكاء الشركات: البيانات. الجزء ١: التعريفات والتجميع + أول ٥ شركات.
   كل رقم جنبه رابطه. لا يوجد رقم من غير مصدر. */
window.MQ_META = {
  updated: '2026-12-20',
  groups: [
    { id:'g1', ar:'ذكاء القرار الصناعي والتخطيط', en:'Industrial decision intelligence and planning',
      d_ar:'شركات بتبيع قرار تشغيلي: تشتري ماذا، تنتج ماذا، على أي خط، وإمتى. من مكوك لحد Kinaxis وo9.',
      d_en:'Companies selling an operating decision: what to buy, what to make, on which line, and when. From Makkook to Kinaxis and o9.' },
    { id:'g2', ar:'تحليل الفواتير وأتمتة الحسابات الدائنة', en:'Invoice analysis and accounts-payable automation',
      d_ar:'شركات تقرأ الفاتورة وتستخرج بياناتها وتمررها للموافقة والدفع. هذه أقرب فئة لمدقّق.',
      d_en:'Companies that read the invoice, extract its data, and push it through approval and payment. The closest category to Mudaqqiq.' },
    { id:'g3', ar:'أنظمة إدارة المصانع والمخزون', en:'Factory and inventory management systems',
      d_ar:'أنظمة تشغيل جاهزة تشتغل بيها من أول يوم، بسعر معلن في الأغلب.',
      d_en:'Ready operating systems you can run from day one, mostly with published pricing.' },
    { id:'g4', ar:'تشغيل الفرق والجدولة والتوصيل', en:'Workforce scheduling and delivery routing',
      d_ar:'أدوات بتحل مشكلة جدولة أو توزيع واحدة، وبتعملها أرخص وأسرع من أي حد.',
      d_en:'Tools that solve one scheduling or routing problem, cheaper and faster than anyone else.' }
  ],
  strengths: [
    { ar:'محرك تحسين رياضي حقيقي: بيبيعوا أفضل حل تحت القيود، غير تحذير.', en:'A real mathematical optimisation engine: they sell the best feasible plan, not a warning.',
      who:'Makkook, Optessa, River Logic, ToolsGroup, Kinaxis, Routific' },
    { ar:'سيناريوهات ومقارنة بدائل في دقايق.', en:'Scenarios and side-by-side alternatives in minutes.',
      who:'Kinaxis, River Logic, o9, ToolsGroup' },
    { ar:'ربط القرار بالأموال، لا الوحدات.', en:'Tying the decision to money, not to units.',
      who:'River Logic, Makkook, ToolsGroup' },
    { ar:'تفسير القرار وإمكانية التحقق منه.', en:'Explaining the decision so it can be checked.',
      who:'Makkook, River Logic, o9' },
    { ar:'الوصول للقيمة في أسابيع غير سنين.', en:'Value in weeks, not years.',
      who_ar:'Pelico (١٢ أسبوع), MRPeasy (يوم), Routific (فوري), Algebra AI', who_en:'Pelico (12 weeks), MRPeasy (a day), Routific (instant), Algebra AI' },
    { ar:'تسعير معلن ومباشر من غير مكالمة مبيعات.', en:'Published, direct pricing with no sales call.',
      who:'MRPeasy, When I Work, Routific, Nanonets, Katana, Odoo, Frappe' },
    { ar:'بيانات وسياق محلي للمنطقة.', en:'Local data and local context.',
      who:'Intelmatix, Makkook, Modulus, Fabritec, Algebra AI' },
    { ar:'تعمل من غير فريق بيانات عند العميل.', en:'Runs without a data team at the customer.',
      who:'Intelmatix, Makkook, Pelico, Algebra AI' },
    { ar:'تكامل مع الأنظمة القائمة (ERP / MES / SCADA).', en:'Integration with existing systems (ERP / MES / SCADA).',
      who_ar:'أغلب القايمة', who_en:'Most of the list' },
    { ar:'تقرير إداري جاهز للإدارة العليا.', en:'An executive report ready for the top floor.',
      who:'o9, Kinaxis, River Logic' },
    { ar:'دعم عربي وحضور ميداني قريب.', en:'Arabic support and a local, on-the-ground presence.',
      who:'Intelmatix, Fabritec, Makkook, Modulus' }
  ],
  weaknesses: [
    { ar:'أسعار مؤسسية: أقل صفقة معقولة عندهم بعيدة جدًا عن مصنع متوسط.', en:'Enterprise pricing: their smallest sensible deal is far above a mid-sized factory.' },
    { ar:'تنفيذ شهور ومحتاج استشاري، غير تنصيب.', en:'A months-long implementation with a consultant, not an install.' },
    { ar:'محتاجين داتا نظيفة وربط أنظمة قبل ما يشتغلوا تمامًا.', en:'They need clean data and system integrations before they work at all.' },
    { ar:'لا يوجد تجربة قبل الشراء: Kinaxis وo9 وToolsGroup وOptessa لن تعرف سعرهم ولا تجربهم لوحدك.', en:'No trial before buying: you will not learn Kinaxis, o9, ToolsGroup or Optessa pricing, or try them alone.' },
    { ar:'النتيجة بالوحدات لا الأموال. Kinaxis نفسها بتعتبر هذا عيب في منتجها.', en:'Results in units, not money. Kinaxis itself treats that as a gap in its own product.' },
    { ar:'كل واحد قوي في قطاع واحد: Pelico إيروسبيس، Optessa سيارات، When I Work شيفتات، Routific توصيل.', en:'Each is strong in one sector: Pelico in aerospace, Optessa in automotive, When I Work in shifts, Routific in delivery.' },
    { ar:'بيوقفوا عند التوصية: لا يوجد حد بيصلّح الملف ولا بينفّذ الإجراء بدل العميل.', en:'They stop at the recommendation: nobody fixes the file or executes the action for the customer.' },
    { ar:'شركات صغيرة = مخاطرة استمرارية حقيقية.', en:'Small companies mean real continuity risk.' },
    { ar:'النتائج التسويقية غير متحققة مستقلة: ٤٠٪ نقص أقل، ١٥٪ تسليم في الموعد، ٨٠٪ دقة، كلها من الشركات.', en:'Marketing results are not independently verified: 40% fewer shortages, 15% better on-time delivery, 80% accuracy all come from the companies themselves.' },
    { ar:'MENA والعربي ضعيف عند الكبار، والتسعير لا العملة المحلية.', en:'MENA and Arabic are weak at the big players, and pricing is not in local currency.' }
  ],
  gaps: [
    { ar:'رقم بالأموال على كل ملاحظة، وسطر واحد فوق التقرير: الأموال على المحك كذا.', en:'A money figure on every note, and one line above the report: this much is at stake.', st:'have' },
    { ar:'ملف مصحّح جاهز يرفعه العميل فورًا.', en:'A corrected file the customer can re-upload straight away.', st:'have' },
    { ar:'محرك تحسين صغير داخل المتصفح: توزيع كمية على مخازن بأقل تكلفة، أفضل مزيج شراء، توزيع شيفتات.', en:'A small optimisation engine in the browser: allocate quantity across warehouses at least cost, best purchase mix, shift allocation.', st:'big' },
    { ar:'سيناريوهات: قارن خطتك بخطتين تلاتة بالأرقام.', en:'Scenarios: compare your plan with two or three others in numbers.', st:'have' },
    { ar:'تنبؤ بسيط من تاريخ المبيعات بالموسمية.', en:'A simple forecast from sales history with seasonality.', st:'have' },
    { ar:'تقرير شهري تنفيذي بالأموال والاتجاه، يتقرأ في دقيقة.', en:'A monthly executive report with money and trend, readable in a minute.', st:'quick' },
    { ar:'فحص دليل الأصناف المرجعي.', en:'Checking items against a reference master.', st:'big' },
    { ar:'سجل تدقيق واعتماد: مين راجع، إمتى، وافق ولا رفض، ويبان لكل الفريق.', en:'An audit and approval log: who reviewed, when, approved or rejected, visible to the whole team.', st:'quick' },
    { ar:'الشات يبني التحليل بالكلام، لا س يجيب على سؤال.', en:'A chat that builds the analysis in words, not only answers a question.', st:'have' },
    { ar:'API وتكامل مع أنظمة العملاء.', en:'An API and integration with customers\u2019 systems.', srv:1, st:'big' }
  ]
};

window.MQ_C = window.MQ_C || [];

MQ_C.push({
  id:'makkook', g:'g1', hot:true, name:'Makkook.AI (DIOS)', country_ar:'مصر', country_en:'Egypt',
  ar:'مكوك، Makkook.AI (DIOS)', en:'Makkook.AI (DIOS)',
  exc_ar:'إن فريق التشغيل نفسه هو التي يبني القرار الرياضي ويعدّله، من غير ما يستنى محلل بيانات، والنظام يقعد فوق أنظمة المصنع الموجودة (ERP / MES / SCADA) كطبقة قرار، لا ديل عنها.',
  exc_en:'The operations team itself builds and edits the mathematical decision without waiting for a data analyst, and the system sits on top of the plant\u2019s existing systems (ERP / MES / SCADA) as a decision layer, not a replacement.',
  facts:[
    { ar:'طلبت ٣٥ مليون جنيه مقابل ٥٪ (تقييم ٧٠٠ مليون)، والعرض النهائي ٣٥ مليون مقابل ٧٪ (تقييم ٥٠٠ مليون) زائد ١٣٪ أسهم استشارية بتنزل لـ٨٪ عند تقييم ٢٠ مليون دولار.', en:'Asked 35M EGP for 5% (a 700M EGP valuation); the final offer was 35M for 7% (a 500M valuation) plus 13% advisory shares falling to 8% at a $20M valuation.',
      mark:'ok', src:'https://shark-tank-egypt.directory/en/makkook-ai/', lbl:'Shark Tank Egypt Directory' },
    { ar:'٦ تنفيذات ناجحة مع ٦ عملاء كبار و١٤ مليون جنيه قيمة عقود في ٧ شهور، رقم من الشركة نفسها.', en:'Six successful implementations with six large clients and 14M EGP of contract value in seven months, the company\u2019s own figure.',
      mark:'wn', src:'https://makkook.ai/resources/is-it-just-another-ai-tool-what-we-told-the-sharks-on-shark-tank-egypt', lbl:'Makkook' },
    { ar:'مكتب في القاهرة ومكتب في المنامة، البحرين.', en:'An office in Cairo and one in Manama, Bahrain.',
      mark:'ok', src:'https://makkook.ai/resources/is-it-just-another-ai-tool-what-we-told-the-sharks-on-shark-tank-egypt', lbl:'Makkook' },
    { ar:'داتا العميل بتفضل على سيرفراته، كلام الشركة.', en:'Client data stays on the client\u2019s own servers, the company\u2019s claim.',
      mark:'wn', src:'https://shark-tank-egypt.directory/en/makkook-ai/', lbl:'Shark Tank Egypt Directory' }
  ],
  pros_ar:['جوهر رياضي يعطي أفضل حل تحت القيود، غير اقتراح يتناقش فيه','أهداف متعددة في نموذج واحد: إنتاج وتأخير وتكلفة','بتحسّن الشركة كلها غير المصنع فقط','تقيس جودة الحل وبتشرح البدائل والمقايضات','بتنشر على سيرفر العميل، فالداتا ما بتخرجش','تكلفتها لمصنع مصري أقل بكتير من منصة عالمية'],
  pros_en:['A mathematical core that returns the best feasible plan, not a suggestion to debate','Several objectives in one model: output, lateness, cost','Optimises the whole company, not just the plant','Scores the quality of the solution and explains alternatives and trade-offs','Deploys on the customer\u2019s server, so data does not leave','Far cheaper than a global platform for a local factory'],
  cons_ar:['صغيرة: ٦ عملاء وعمر قصير، فمخاطرة استمرارية حقيقية','كل عميل محتاج نمذجة مخصصة، فالبيع ما بيتوسعش لوحده','تغطية جغرافية ضيقة: مصر والبحرين','لا يوجد منتج تقدر تجربه لوحدك، كله ديمو ومكالمات مبيعات','التسعير غير معلن، فالمقارنة صعبة'],
  cons_en:['Small: six clients and a short history, so real continuity risk','Every client needs bespoke modelling, so sales do not scale on their own','Narrow geography: Egypt and Bahrain','No product you can try alone; it is all demos and sales calls','Pricing is not published, so comparison is hard'],
  take:[
    { ar:'حساب العائد قبل التعاقد: العميل يشوف الفايدة بالأرقام قبل ما يدفع.', en:'Return computed before the contract: the customer sees the benefit in numbers before paying.', st:'have' },
    { ar:'تفسير البدائل والمقايضات جنب القرار، غير قرار أعمى.', en:'Alternatives and trade-offs explained next to the decision, not a blind answer.', st:'have' }
  ]
});

MQ_C.push({
  id:'kinaxis', g:'g1', name:'Kinaxis (Maestro)', country_ar:'كندا', country_en:'Canada',
  ar:'Kinaxis, Maestro', en:'Kinaxis (Maestro)',
  exc_ar:'التخطيط المتزامن على توأم رقمي كامل لسلسلة التوريد، بمحرك بيحسب السيناريو في ثواني، ومعاه أكبر مرجعية مؤسسية في السوق.',
  exc_en:'Concurrent planning on a full digital twin of the supply chain, with an engine that computes a scenario in seconds, and the largest enterprise reference base in the market.',
  facts:[
    { ar:'إيراد سنة ٢٠٢٥ الكاملة ٥٤٨٫٠ مليون دولار، والإيراد السنوي المتكرر ARR وصل ٤٣٣ مليون (+٢٠٪)، وأكتر من ١٠٠ صفقة برمجيات فوق مليون دولار قيمة تعاقد، و٢٠ صفقة فوق مليون دولار قيمة سنوية.', en:'FY2025 total revenue $548.0M, annual recurring revenue $433M (+20%), more than 100 software deals above $1M in total contract value and more than 20 above $1M in average annual value.',
      mark:'ok', src:'https://www.kinaxis.com/en/news/press-releases/2026/kinaxis-inc-reports-record-fourth-quarter-2025-results', lbl:'Kinaxis Q4/FY2025 results' },
    { ar:'بتتوقع إيراد ٦٢٠–٦٣٥ مليون دولار في ٢٠٢٦، بهامش EBITDA معدّل ٢٥–٢٦٪.', en:'Guides to $620–635M revenue in 2026 at a 25–26% adjusted EBITDA margin.',
      mark:'ok', src:'https://www.kinaxis.com/en/news/press-releases/2026/kinaxis-inc-reports-record-fourth-quarter-2025-results', lbl:'Kinaxis Q4/FY2025 results' }
  ],
  pros_ar:['أسرع محرك سيناريوهات في السوق تقريبًا','عمق تخطيط العرض والطلب على مستوى مؤسسة كاملة','تكامل واسع مع ERP وأنظمة التصنيع','مرجعية عملاء ضخمة تفتح باب البيع في الشركات الكبيرة','بدأت تضيف وكلاء ذكاء اصطناعي فوق المنصة'],
  pros_en:['Probably the fastest scenario engine on the market','Deep supply and demand planning across a whole enterprise','Broad ERP and manufacturing-system integration','A huge customer base that opens doors at large companies','Has started adding AI agents on top of the platform'],
  cons_ar:['السعر مؤسسي، لا يوجد أي مدخل للمصنع المتوسط','لا يوجد مشتريات ولا إدارة موردين، لازم نظام تاني معاها','التركيب مشروع كامل غير تنصيب، وأغلب التكلفة في تغيير إجراءات الناس','النتيجة بالوحدات لا الأموال، ومش تقول أثر القرار على هامش الربح أو الكاش','منحنى تعلم حاد، ومحتاجة مركز خبرة داخلي','تسعير مبهم تمامًا، كل رقم تفاوض'],
  cons_en:['Enterprise pricing with no entry point for a mid-sized factory','No purchasing or supplier management; you need another system alongside','Installation is a full project, and most of the cost is changing how people work','Results in units, not money; it does not say what the decision does to margin or cash','A steep learning curve and an internal centre of expertise','Completely opaque pricing; every number is a negotiation'],
  take:[
    { ar:'مقارنة السيناريوهات بالأرقام جنب بعض، مدقّق أصبح عنده بدائل للمقارنة.', en:'Side-by-side scenario comparison in numbers, Mudaqqiq now has alternatives to compare.', st:'have' },
    { ar:'تنبؤ بسيط من تاريخ المبيعات بالموسمية.', en:'A simple forecast from sales history with seasonality.', st:'have' }
  ]
});

MQ_C.push({
  id:'o9', g:'g1', name:'o9 Solutions', country_ar:'أمريكا والهند', country_en:'US and India',
  ar:'o9 Solutions', en:'o9 Solutions',
  exc_ar:'دمج التخطيط التجاري والطلب والعرض والمالية في نموذج واحد على مقياس مؤسسي كبير.',
  exc_en:'Merging commercial, demand, supply and financial planning into one model at large enterprise scale.',
  facts:[
    { ar:'الإيراد السنوي المتكرر نما ٤٧٪ في ٢٠٢٣، واتنفذ أكتر من ٧٠ عملية تشغيل (go-live) في نفس السنة، والشبكة ١٧ مكتب عالمي.', en:'Annual recurring revenue grew 47% in 2023, with 70-plus go-lives that year and 17 offices worldwide.',
      mark:'ok', src:'https://o9solutions.com/news/o9-solutions-grows-annual-recurring-revenue-by-47-in-2023', lbl:'o9 Solutions' },
    { ar:'تقييمها وصل ٣٫٧ مليار دولار في يوليو ٢٠٢٣، بعد ما كان ٢٫٧ مليار في الجولة التي قبلها.', en:'Its valuation reached $3.7B in July 2023, up from $2.7B in its previous round.',
      mark:'ok', src:'https://o9solutions.com/news/o9-solutions-grows-annual-recurring-revenue-by-47-in-2023', lbl:'o9 Solutions' }
  ],
  pros_ar:['بتربط قرار الطلب بقرار العرض بقرار الأموال في مكان واحد','تغطية قطاعات واسعة: أغذية، أدوية، إلكترونيات، سيارات، ملابس','نموذج بيانات قوي يسمح بمحاكاة سيناريوهات معقدة','لوحات إدارية جاهزة للإدارة العليا'],
  pros_en:['Links the demand decision, the supply decision and the money decision in one place','Wide sector coverage: food, pharma, electronics, automotive, apparel','A strong data model that supports complex scenario simulation','Executive dashboards ready for the top floor'],
  cons_ar:['تقيلة ومكلفة، تنفيذ شهور ومحتاج شركاء تنفيذ','محتاجة داتا نظيفة ومعمارية بيانات كاملة قبل ما تبدأ','لا يوجد منتج للمصنع الصغير أو المتوسط','التسعير غير معلن، والحجم الفعلي للصفقة يُحدَّد بالتفاوض'],
  cons_en:['Heavy and expensive; implementation takes months and needs delivery partners','Needs clean data and a complete data architecture before it starts','No product for a small or mid-sized factory','Pricing is not published and the real deal size is negotiated'],
  take:[
    { ar:'تقرير إداري يتقرأ في دقيقة، التقرير الشهري في مدقّق.', en:'An executive report readable in a minute, the monthly report in Mudaqqiq.', st:'have' },
    { ar:'لوحة واحدة تربط الطلب بالعرض بالأموال.', en:'One board linking demand, supply and money.', st:'big' }
  ]
});

MQ_C.push({
  id:'toolsgroup', g:'g1', name:'ToolsGroup / Decion', country_ar:'إيطاليا وأمريكا', country_en:'Italy and US',
  ar:'ToolsGroup, Decion', en:'ToolsGroup / Decion',
  exc_ar:'تحسين المخزون متعدد المستويات والتنبؤ الاحتمالي: ٣٠ سنة نماذج مخزون، وبتقيس المخزون في كل مستوى من شبكة التوزيع.',
  exc_en:'Multi-echelon inventory optimisation and probabilistic forecasting: 30 years of inventory models, measuring stock at every level of the network.',
  facts:[
    { ar:'٣٠ سنة في السوق، وأكتر من ٤٠٠ عميل و٤٥ دولة و٤٠ شريك، ووسّعت من التصنيع والتوزيع للتجزئة باستحواذها على JustEnough وOnera.', en:'30 years in the market, 400+ customers across 45+ countries, 40+ partners, and it expanded from manufacturing and distribution into retail by acquiring JustEnough and Onera.',
      mark:'ok', src:'https://www.toolsgroup.com/about/', lbl:'ToolsGroup' }
  ],
  pros_ar:['أعمق نموذج مخزون في القايمة، بتحسب المخزون في كل مستوى من الشبكة','نتائج سريعة على تقليل المخزون ورفع التوفر','قاعدة عملاء كبيرة في التجزئة وقطع الغيار','ملكية صندوق استثمار قوي، فمستقرة ماليًا'],
  pros_en:['The deepest inventory model on the list, calculating stock at every level of the network','Fast results on cutting inventory and raising availability','A large customer base in retail and spare parts','Strong private-equity ownership, so it is financially stable'],
  cons_ar:['تخطيط فقط، لا يوجد تنفيذ على أرض المصنع','التنفيذ محتاج شغل داتا كبير ومدة طويلة','حضور ضعيف في الشرق الأوسط، ومفيش عربي','واجهة قديمة نسبيًا، ومنتجها الجديد Decion ما زال بيثبت نفسه'],
  cons_en:['Planning only, no execution on the plant floor','Implementation needs heavy data work over a long period','Weak presence in the Middle East and no Arabic','A relatively dated interface, and its new Decion product is still proving itself'],
  take:[
    { ar:'تحويل المخزون الراكد لمبلغ بالأموال جوه تحليل الشركة.', en:'Turning dead stock into a money figure inside company analysis.', st:'have' },
    { ar:'تحسين كمية المخزون لكل صنف على مستوى أكتر من مخزن.', en:'Optimising stock quantity per item across more than one warehouse.', st:'big' }
  ]
});

MQ_C.push({
  id:'riverlogic', g:'g1', name:'River Logic', country_ar:'أمريكا', country_en:'US',
  ar:'River Logic', en:'River Logic',
  exc_ar:'ربط قرار سلسلة التوريد بالقوائم المالية: تخبرك القرار هذا هيعمل ماذا في الأرباح والميزانية والكاش.',
  exc_en:'Tying the supply-chain decision to the financial statements: what the decision does to profit, the balance sheet and cash.',
  facts:[
    { ar:'أعلنت تحالف استراتيجي مع AlixPartners في ٩ يوليو ٢٠٢٥ لتحسين بصمة التصنيع وسلسلة القيمة، أي بتبيع عبر الاستشاريين.', en:'Announced a strategic alliance with AlixPartners on 9 July 2025 for manufacturing-footprint and value-chain optimisation, it sells through consultants.',
      mark:'ok', src:'https://www.prnewswire.com/news-releases/alixpartners-announces-strategic-alliance-with-river-logic-for-next-generation-manufacturing-footprint-and-value-chain-optimization-302501310.html', lbl:'PR Newswire' }
  ],
  pros_ar:['اللغة ما يفهمها المدير المالي: قوائم مالية، غير وحدات','سيناريوهات تصميم شبكة التوريد والمصانع','فريق صغير متخصص، قرارات سريعة','تحالف مع شركة استشارات كبيرة بيفتح لها صفقات'],
  pros_en:['The CFO\u2019s language: financial statements, not units','Supply-network and plant-footprint design scenarios','A small specialist team that decides fast','An alliance with a large consultancy that opens deals'],
  cons_ar:['شركة صغيرة جدًا، مخاطرة استمرارية عالية','كل شيء consultant-led، لا يوجد بيع مباشر','لا يوجد طبقة تنفيذ، بتقف عند التحليل','علامة تجارية ضعيفة خارج دواير التخطيط'],
  cons_en:['A very small company with high continuity risk','Everything is consultant-led; no direct sale','No execution layer; it stops at analysis','A weak brand outside planning circles'],
  take:[
    { ar:'كل ملاحظة بمبلغ في قائمة الدخل، ومجموع فوق التقرير.', en:'Every note carries a figure in the P&L, with a total above the report.', st:'have' }
  ]
});
