#!/usr/bin/env python3
"""يبني peppol-rules.json من نصوص OpenPeppol الرسمية + التعريب وربط الفحص."""
import json, sys, os

HERE = os.path.dirname(os.path.abspath(__file__))
cen = {r['id']: r for r in json.load(open('/tmp/pep/cen_rules.json'))}
pep = {r['id']: r for r in json.load(open('/tmp/pep/pep_rules.json'))}
lists = json.load(open('/tmp/pep/codelists.json'))

S = 'cac:AccountingSupplierParty/cac:Party'
B = 'cac:AccountingCustomerParty/cac:Party'
LMT = 'cac:LegalMonetaryTotal'
SUBT = 'cac:TaxTotal/cac:TaxSubtotal'
LINE_AC = 'cac:InvoiceLine/cac:AllowanceCharge'

# (id, ar, fn, params, bt)
R = [
 ('BR-01','معرّف المواصفة (BT-24) إلزامي','present',{'paths':['cbc:CustomizationID']},'BT-24'),
 ('BR-02','رقم الفاتورة (BT-1) إلزامي','present',{'paths':['cbc:ID']},'BT-1'),
 ('BR-03','تاريخ الإصدار (BT-2) إلزامي','present',{'paths':['cbc:IssueDate']},'BT-2'),
 ('BR-04','نوع الفاتورة (BT-3) إلزامي','present',{'paths':['cbc:InvoiceTypeCode']},'BT-3'),
 ('BR-05','عملة الفاتورة (BT-5) إلزامية','present',{'paths':['cbc:DocumentCurrencyCode']},'BT-5'),
 ('BR-06','اسم البائع (BT-27) إلزامي','present',{'paths':[S+'/cac:PartyLegalEntity/cbc:RegistrationName']},'BT-27'),
 ('BR-07','اسم المشتري (BT-44) إلزامي','present',{'paths':[B+'/cac:PartyLegalEntity/cbc:RegistrationName']},'BT-44'),
 ('BR-08','عنوان البائع البريدي (BG-5) إلزامي','present',{'paths':[S+'/cac:PostalAddress']},'BG-5'),
 ('BR-09','دولة البائع (BT-40) إلزامية','present',{'paths':[S+'/cac:PostalAddress/cac:Country/cbc:IdentificationCode']},'BT-40'),
 ('BR-10','عنوان المشتري البريدي (BG-8) إلزامي','present',{'paths':[B+'/cac:PostalAddress']},'BG-8'),
 ('BR-11','دولة المشتري (BT-55) إلزامية','present',{'paths':[B+'/cac:PostalAddress/cac:Country/cbc:IdentificationCode']},'BT-55'),
 ('BR-12','مجموع صافي البنود (BT-106) إلزامي','present',{'paths':[LMT+'/cbc:LineExtensionAmount']},'BT-106'),
 ('BR-13','الإجمالي بدون ضريبة (BT-109) إلزامي','present',{'paths':[LMT+'/cbc:TaxExclusiveAmount']},'BT-109'),
 ('BR-14','الإجمالي مع ضريبة (BT-112) إلزامي','present',{'paths':[LMT+'/cbc:TaxInclusiveAmount']},'BT-112'),
 ('BR-15','المبلغ المستحق (BT-115) إلزامي','present',{'paths':[LMT+'/cbc:PayableAmount']},'BT-115'),
 ('BR-16','فاتورة واحدة على الأقل في المستند','minCount',{'path':'cac:InvoiceLine','min':1},'BG-25'),
 ('BR-21','رقم البند (BT-126) إلزامي في كل سطر','perLine',{'paths':['cbc:ID'],'msg_ar':'رقم البند مطلوب'},'BT-126'),
 ('BR-22','الكمية (BT-129) إلزامية في كل سطر','perLine',{'paths':['cbc:InvoicedQuantity'],'msg_ar':'الكمية مطلوبة'},'BT-129'),
 ('BR-23','وحدة قياس الكمية (BT-130) إلزامية','perLine',{'attrs':[{'path':'cbc:InvoicedQuantity','name':'unitCode'}],'msg_ar':'وحدة القياس مطلوبة كسمة unitCode'},'BT-130'),
 ('BR-24','صافي البند (BT-131) إلزامي','perLine',{'paths':['cbc:LineExtensionAmount'],'msg_ar':'صافي البند مطلوب'},'BT-131'),
 ('BR-25','اسم الصنف (BT-153) إلزامي','perLine',{'paths':['cac:Item/cbc:Name'],'msg_ar':'اسم الصنف مطلوب'},'BT-153'),
 ('BR-26','سعر الوحدة الصافي (BT-146) إلزامي','perLine',{'paths':['cac:Price/cbc:PriceAmount'],'msg_ar':'سعر الوحدة مطلوب'},'BT-146'),
 ('BR-27','سعر الوحدة لا يكون سالبًا','notNegative',{'paths':['cac:InvoiceLine/cac:Price/cbc:PriceAmount']},'BT-146'),
 ('BR-29','نهاية فترة الفاتورة لا تسبق بدايتها','dateOrder',{'first':'cac:InvoicePeriod/cbc:StartDate','second':'cac:InvoicePeriod/cbc:EndDate'},'BT-73/74'),
 ('BR-30','نهاية فترة البند لا تسبق بدايتها','lineDateOrder',{'first':'cac:InvoicePeriod/cbc:StartDate','second':'cac:InvoicePeriod/cbc:EndDate'},'BT-134/135'),
 ('BR-31','مبلغ الخصم على مستوى المستند (BT-92) إلزامي','perItem',{'list':'cac:AllowanceCharge','filter':{'path':'cbc:ChargeIndicator','value':'false'},'paths':['cbc:Amount']},'BT-92'),
 ('BR-32','فئة ضريبة الخصم على مستوى المستند (BT-95) إلزامية','perItem',{'list':'cac:AllowanceCharge','filter':{'path':'cbc:ChargeIndicator','value':'false'},'paths':['cac:TaxCategory/cbc:ID']},'BT-95'),
 ('BR-33','سبب الخصم على مستوى المستند أو كوده إلزامي','allowanceReason',{'indicator':'false'},'BT-97/98'),
 ('BR-36','مبلغ الرسم على مستوى المستند (BT-99) إلزامي','perItem',{'list':'cac:AllowanceCharge','filter':{'path':'cbc:ChargeIndicator','value':'true'},'paths':['cbc:Amount']},'BT-99'),
 ('BR-37','فئة ضريبة الرسم على مستوى المستند (BT-102) إلزامية','perItem',{'list':'cac:AllowanceCharge','filter':{'path':'cbc:ChargeIndicator','value':'true'},'paths':['cac:TaxCategory/cbc:ID']},'BT-102'),
 ('BR-38','سبب الرسم على مستوى المستند أو كوده إلزامي','allowanceReason',{'indicator':'true'},'BT-104/105'),
 ('BR-41','مبلغ خصم البند (BT-136) إلزامي','perItem',{'list':LINE_AC,'filter':{'path':'cbc:ChargeIndicator','value':'false'},'paths':['cbc:Amount']},'BT-136'),
 ('BR-42','سبب خصم البند أو كوده إلزامي','allowanceReason',{'scope':'line','indicator':'false'},'BT-139/140'),
 ('BR-43','مبلغ رسم البند (BT-141) إلزامي','perItem',{'list':LINE_AC,'filter':{'path':'cbc:ChargeIndicator','value':'true'},'paths':['cbc:Amount']},'BT-141'),
 ('BR-45','الوعاء الخاضع للفئة (BT-116) إلزامي في كل تفصيل ضريبي','perItem',{'list':SUBT,'paths':['cbc:TaxableAmount']},'BT-116'),
 ('BR-46','مبلغ ضريبة الفئة (BT-117) إلزامي في كل تفصيل ضريبي','perItem',{'list':SUBT,'paths':['cbc:TaxAmount']},'BT-117'),
 ('BR-47','كل تفصيل ضريبي يحتاج فئة ضريبة (BT-118)','perItem',{'list':SUBT,'paths':['cac:TaxCategory/cbc:ID']},'BT-118'),
 ('BR-48','نسبة الفئة (BT-119) إلزامية إلا لفئة «غير خاضعة»','perItem',{'list':SUBT,'filter':{'path':'cac:TaxCategory/cbc:ID','notValue':'O'},'paths':['cac:TaxCategory/cbc:Percent']},'BT-119'),
 ('BR-49','كود وسيلة الدفع (BT-81) إلزامي في تعليمات الدفع','paymentMeansCode',{},'BT-81'),
 ('BR-50','رقم حساب الدفع (BT-84) مطلوب مع التحويل البنكي','payeeAccount',{'whenAccountExists':True},'BT-84'),
 ('BR-52','مرجع المستند المساند (BT-122) إلزامي','perItem',{'list':'cac:AdditionalDocumentReference','paths':['cbc:ID']},'BT-122'),
 ('BR-53','مع عملة محاسبية يجب إرسال مبلغ الضريبة بها','taxCurrencyAmount',{},'BT-111'),
 ('BR-54','كل خاصية صنف تحتاج اسمًا وقيمة','perItem',{'list':'cac:InvoiceLine/cac:Item/cac:AdditionalItemProperty','paths':['cbc:Name','cbc:Value']},'BT-160/161'),
 ('BR-55','كل مرجع فاتورة سابقة يحتاج رقمًا','perItem',{'list':'cac:BillingReference/cac:InvoiceDocumentReference','paths':['cbc:ID']},'BT-25'),
 ('BR-57','عنوان التسليم يحتاج دولة','conditional',{'ifPath':'cac:Delivery/cac:DeliveryLocation','thenPaths':['cac:Delivery/cac:DeliveryLocation/cac:Address/cac:Country/cbc:IdentificationCode']},'BT-80'),
 ('BR-61','التحويل البنكي يحتاج رقم حساب','payeeAccount',{'whenCodes':['30','58']},'BT-84'),
 ('BR-62','العنوان الإلكتروني للبائع يحتاج schemeID','endpointScheme',{'party':'seller'},'BT-34'),
 ('BR-63','العنوان الإلكتروني للمشتري يحتاج schemeID','endpointScheme',{'party':'buyer'},'BT-49'),
 ('BR-64','المعرّف القياسي للصنف يحتاج schemeID','attrRequired',{'list':'cac:InvoiceLine/cac:Item/cac:StandardItemIdentification','element':'cbc:ID','attr':'schemeID'},'BT-157'),
 ('BR-65','تصنيف الصنف يحتاج listID','attrRequired',{'list':'cac:InvoiceLine/cac:Item/cac:CommodityClassification','element':'cbc:ItemClassificationCode','attr':'listID'},'BT-158'),

 ('BR-CO-09','الرقم الضريبي يبدأ ببادئة دولة ISO 3166-1','vatPrefix',{'parties':['seller','buyer','taxRep']},'BT-31/48/63'),
 ('BR-CO-10','مجموع صافي البنود = مجموع صافي كل بند','calc',{'name':'co10'},'BT-106'),
 ('BR-CO-11','مجموع الخصومات = مجموع مبالغ الخصم على مستوى المستند','calc',{'name':'co11'},'BT-107'),
 ('BR-CO-12','مجموع الرسوم = مجموع مبالغ الرسوم على مستوى المستند','calc',{'name':'co12'},'BT-108'),
 ('BR-CO-13','الإجمالي بدون ضريبة = صافي البنود − الخصومات + الرسوم','calc',{'name':'co13'},'BT-109'),
 ('BR-CO-14','إجمالي الضريبة = مجموع ضرائب الفئات','calc',{'name':'co14'},'BT-110'),
 ('BR-CO-15','الإجمالي مع الضريبة = الإجمالي بدونها + إجمالي الضريبة','calc',{'name':'co15'},'BT-112'),
 ('BR-CO-16','المبلغ المستحق = الإجمالي مع الضريبة − المدفوع + التقريب','calc',{'name':'co16'},'BT-115'),
 ('BR-CO-17','ضريبة الفئة = الوعاء × النسبة ÷ 100 بخانتين عشريتين','calc',{'name':'co17'},'BT-117'),
 ('BR-CO-18','الفاتورة تحتاج تفصيلًا ضريبيًا واحدًا على الأقل','vatBreakdownRequired',{},'BG-23'),
 ('BR-CO-19','فترة الفاتورة تحتاج تاريخ بداية أو نهاية','anyOf',{'ifPath':'cac:InvoicePeriod','of':['cac:InvoicePeriod/cbc:StartDate','cac:InvoicePeriod/cbc:EndDate'],'msg_ar':'فترة بلا تاريخ بداية ولا نهاية'},'BG-14'),
 ('BR-CO-26','البائع يحتاج معرّفًا واحدًا على الأقل ليُعرّف آليًا','sellerIdAny',{},'BT-29/30/31'),

 ('BR-DEC-01','مبلغ الخصم على مستوى المستند بخانتين عشريتين','decimals',{'paths':['cac:AllowanceCharge/cbc:Amount'],'max':2},'BT-92'),
 ('BR-DEC-05','مبلغ الرسم على مستوى المستند بخانتين عشريتين','decimals',{'paths':['cac:AllowanceCharge/cbc:Amount'],'max':2},'BT-99'),
 ('BR-DEC-09','مجموع صافي البنود بخانتين عشريتين','decimals',{'paths':[LMT+'/cbc:LineExtensionAmount'],'max':2},'BT-106'),
 ('BR-DEC-10','مجموع الخصومات بخانتين عشريتين','decimals',{'paths':[LMT+'/cbc:AllowanceTotalAmount'],'max':2},'BT-107'),
 ('BR-DEC-11','مجموع الرسوم بخانتين عشريتين','decimals',{'paths':[LMT+'/cbc:ChargeTotalAmount'],'max':2},'BT-108'),
 ('BR-DEC-12','الإجمالي بدون ضريبة بخانتين عشريتين','decimals',{'paths':[LMT+'/cbc:TaxExclusiveAmount'],'max':2},'BT-109'),
 ('BR-DEC-13','إجمالي الضريبة بخانتين عشريتين','decimals',{'paths':['cac:TaxTotal/cbc:TaxAmount'],'max':2},'BT-110'),
 ('BR-DEC-14','الإجمالي مع الضريبة بخانتين عشريتين','decimals',{'paths':[LMT+'/cbc:TaxInclusiveAmount'],'max':2},'BT-112'),
 ('BR-DEC-18','المبلغ المستحق بخانتين عشريتين','decimals',{'paths':[LMT+'/cbc:PayableAmount'],'max':2},'BT-115'),
 ('BR-DEC-19','الوعاء الخاضع للفئة بخانتين عشريتين','decimals',{'paths':[SUBT+'/cbc:TaxableAmount'],'max':2},'BT-116'),
 ('BR-DEC-20','مبلغ ضريبة الفئة بخانتين عشريتين','decimals',{'paths':[SUBT+'/cbc:TaxAmount'],'max':2},'BT-117'),
 ('BR-DEC-23','صافي البند بخانتين عشريتين','decimals',{'paths':['cac:InvoiceLine/cbc:LineExtensionAmount'],'max':2},'BT-131'),
 ('BR-DEC-24','مبلغ خصم البند بخانتين عشريتين','decimals',{'paths':[LINE_AC+'/cbc:Amount'],'max':2},'BT-136'),
 ('BR-DEC-27','مبلغ رسم البند بخانتين عشريتين','decimals',{'paths':[LINE_AC+'/cbc:Amount'],'max':2},'BT-141'),

 ('BR-CL-03','كل سمات العملة ISO 4217','attrCodeList',{'list':'iso4217','attr':'currencyID'},'BT-5'),
 ('BR-CL-04','عملة الفاتورة والعملة المحاسبية ISO 4217','codeList',{'list':'iso4217','paths':['cbc:DocumentCurrencyCode','cbc:TaxCurrencyCode'],'upper':True},'BT-5/6'),
 ('BR-CL-14','دول الأطراف ISO 3166-1','codeList',{'list':'iso3166','paths':[S+'/cac:PostalAddress/cac:Country/cbc:IdentificationCode',B+'/cac:PostalAddress/cac:Country/cbc:IdentificationCode','cac:Delivery/cac:DeliveryLocation/cac:Address/cac:Country/cbc:IdentificationCode'],'upper':True},'BT-40/55/80'),
 ('BR-CL-15','كل أكواد الدول في الفاتورة ISO 3166-1','codeList',{'list':'iso3166','paths':['cac:InvoiceLine/cac:Item/cac:OriginCountry/cbc:IdentificationCode'],'upper':True},'BT-159'),
 ('BR-CL-17','فئات الضريبة من قائمة UNCL5305','codeList',{'list':'vatCategory','paths':[SUBT+'/cac:TaxCategory/cbc:ID','cac:InvoiceLine/cac:Item/cac:ClassifiedTaxCategory/cbc:ID','cac:AllowanceCharge/cac:TaxCategory/cbc:ID'],'upper':True},'BT-118/151/95'),

 ('BR-S-05','الفئة العادية تحتاج نسبة أكبر من صفر','vatCategory',{'category':'S','ratePositive':True},'BT-152'),
 ('BR-S-08','الوعاء للفئة العادية = مجموع البنود والرسوم ناقص الخصومات','vatCategory',{'category':'S','taxableAmount':True},'BT-116'),
 ('BR-S-09','ضريبة الفئة العادية = الوعاء × النسبة','vatCategory',{'category':'S','taxAmountByRate':True},'BT-117'),
 ('BR-S-10','الفئة العادية بلا سبب إعفاء','vatCategory',{'category':'S','exemptionAbsent':True},'BT-120/121'),
 ('BR-Z-05','الفئة الصفرية بنسبة صفر','vatCategory',{'category':'Z','rateEquals':0},'BT-152'),
 ('BR-Z-08','الوعاء للفئة الصفرية = مجموع البنود','vatCategory',{'category':'Z','taxableAmount':True},'BT-116'),
 ('BR-Z-09','ضريبة الفئة الصفرية صفر','vatCategory',{'category':'Z','taxAmountZero':True},'BT-117'),
 ('BR-E-08','الوعاء للفئة المعفاة = مجموع البنود','vatCategory',{'category':'E','taxableAmount':True},'BT-116'),
 ('BR-E-09','ضريبة الفئة المعفاة صفر','vatCategory',{'category':'E','taxAmountZero':True},'BT-117'),
 ('BR-G-08','الوعاء لفئة التصدير = مجموع البنود','vatCategory',{'category':'G','taxableAmount':True},'BT-116'),
 ('BR-G-09','ضريبة فئة التصدير صفر','vatCategory',{'category':'G','taxAmountZero':True},'BT-117'),
 ('BR-IC-08','الوعاء للتوريد داخل الاتحاد = مجموع البنود','vatCategory',{'category':'K','taxableAmount':True},'BT-116'),
 ('BR-IC-09','ضريبة التوريد داخل الاتحاد صفر','vatCategory',{'category':'K','taxAmountZero':True},'BT-117'),
 ('BR-AE-08','الوعاء للاحتساب العكسي = مجموع البنود','vatCategory',{'category':'AE','taxableAmount':True},'BT-116'),
 ('BR-AE-09','ضريبة الاحتساب العكسي صفر','vatCategory',{'category':'AE','taxAmountZero':True},'BT-117'),
 ('BR-O-05','الفئة «غير خاضعة» بلا نسبة','vatCategory',{'category':'O','rateAbsent':True},'BT-152'),
 ('BR-O-08','الوعاء لغير الخاضعة = مجموع البنود','vatCategory',{'category':'O','taxableAmount':True},'BT-116'),
 ('BR-O-09','ضريبة غير الخاضعة صفر','vatCategory',{'category':'O','taxAmountZero':True},'BT-117'),

 ('PEPPOL-EN16931-R001','معرّف عملية الأعمال إلزامي','profile',{},'BT-23'),
 ('PEPPOL-EN16931-R003','مرجع المشتري أو مرجع أمر الشراء إلزامي','buyerReference',{},'BT-10/13'),
 ('PEPPOL-EN16931-R004','معرّف المواصفة يبدأ بمعرّف Peppol BIS Billing','specificationId',{'prefix':'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0'},'BT-24'),
 ('PEPPOL-EN16931-R005','العملة المحاسبية تختلف عن عملة الفاتورة','vatCurrencyDiffers',{},'BT-6'),
 ('PEPPOL-EN16931-R008','لا عناصر فارغة في المستند','emptyElements',{},''),
 ('PEPPOL-EN16931-R010','العنوان الإلكتروني للمشتري إلزامي','endpoint',{'party':'buyer'},'BT-49'),
 ('PEPPOL-EN16931-R020','العنوان الإلكتروني للبائع إلزامي','endpoint',{'party':'seller'},'BT-34'),
 ('PEPPOL-EN16931-R040','مبلغ الخصم = مبلغ الأساس × النسبة ÷ 100','allowanceAmountFromPct',{},'BG-20/21'),
 ('PEPPOL-EN16931-R041','النسبة تحتاج مبلغ أساس','allowancePair',{'needBase':True},'BG-20/21'),
 ('PEPPOL-EN16931-R042','مبلغ الأساس يحتاج نسبة','allowancePair',{'needPct':True},'BG-20/21'),
 ('PEPPOL-EN16931-R043','قيمة مؤشر الخصم true أو false','chargeIndicator',{},'BG-20/21'),
 ('PEPPOL-EN16931-R044','لا رسم على مستوى السعر، القيمة false فقط','priceChargeFalse',{},'BT-147'),
 ('PEPPOL-EN16931-R051','كل سمات العملة تساوي عملة الفاتورة','currencyAttrs',{},'BT-5'),
 ('PEPPOL-EN16931-R053','تفصيل ضريبي واحد فقط','taxTotalStructure',{'withSubtotals':1},'BG-23'),
 ('PEPPOL-EN16931-R054','مع العملة المحاسبية يوجد TaxTotal واحد بلا تفصيل','taxTotalStructure',{'withoutSubtotalsWhenTaxCurrency':True},'BT-111'),
 ('PEPPOL-EN16931-R061','الخصم المباشر يحتاج مرجع تفويض','mandate',{'whenCodes':['59']},'BT-89'),
 ('PEPPOL-EN16931-R120','صافي البند = الكمية × (السعر ÷ كمية الأساس) + الرسوم − الخصومات','lineMath',{},'BT-131'),
 ('PEPPOL-EN16931-R121','كمية أساس السعر أكبر من صفر','baseQtyPositive',{},'BT-149'),
 ('PEPPOL-EN16931-R130','وحدة كمية الأساس تساوي وحدة الكمية','unitCodeMatch',{},'BT-150'),
]

sources = [
 {'id':'peppol-rules-ubl','title':'Peppol BIS Billing 3.0 — EN16931 model bound to UBL','publisher':'OpenPeppol','url':'https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-tc434/','release':'May 2026','checked':'2026-12-29'},
 {'id':'peppol-rules-billing','title':'Peppol BIS Billing 3.0 — Rules for Peppol BIS 3.0 Billing','publisher':'OpenPeppol','url':'https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-peppol/','release':'May 2026','checked':'2026-12-29'},
 {'id':'peppol-structure','title':'UBL Invoice structure (cardinalities and BT mapping)','publisher':'OpenPeppol','url':'https://docs.peppol.eu/poacc/billing/3.0/syntax/ubl-invoice/tree/','release':'May 2026','checked':'2026-12-29'},
 {'id':'codelist-iso3166','title':'ISO 3166-1 alpha-2 country codes','publisher':'umpirsky/country-list (dataset)','url':'https://github.com/umpirsky/country-list','checked':'2026-12-29'},
 {'id':'codelist-iso4217','title':'ISO 4217 active currency codes','publisher':'datasets/currency-codes (dataset)','url':'https://github.com/datasets/currency-codes','checked':'2026-12-29'},
]

rules = []
missing = []
for rid, ar, fn, params, bt in R:
    off = cen.get(rid) or pep.get(rid)
    if not off:
        missing.append(rid)
        continue
    src = 'peppol-rules-billing' if rid.startswith('PEPPOL') else 'peppol-rules-ubl'
    rules.append({
        'id': rid,
        'flag': off['flag'],
        'ar': ar,
        'text_en': off['text'],
        'bt': bt,
        'check': {'fn': fn, 'params': params},
        'source': src,
    })

if missing:
    print('MISSING OFFICIAL TEXT:', missing)

pack = {
    'pack': {
        'id': 'peppol-bis-billing-3-ubl',
        'version': '1.0.0',
        'title_ar': 'حزمة تحقق فاتورة Peppol BIS Billing 3.0 (UBL 2.1)',
        'built': '2026-12-29',
        'release': 'Peppol BIS Billing 3.0 — إصدار مايو 2026',
        'scope_ar': 'فواتير UBL 2.1 المطابقة لـ Peppol BIS Billing 3.0 (Invoice). إشعارات الدائن (CreditNote) تُقرأ لكن قواعدها الخاصة غير مغطاة بعد.',
        'tolerance_ar': 'مقارنة المبالغ بدقة 0.01 بعد التقريب لخانتين، وهو ما تقوم به قواعد Peppol عند المقارنة.',
        'not_checkable_ar': [
            'صحة التوقيع الرقمي (XAdES) وسلسلة الشهادات: تحتاج مكتبات تشفير.',
            'عضوية الطرف في شبكة Peppol وصحة معرّفه في دليل SMP: يحتاج استعلامًا خارجيًا.',
            'أكواد الوحدات (UN/ECE Rec 20) وأكواد EAS وISO 6523 كاملة: القوائم ضخمة ولم تُضمَّن بعد.',
            'قواعد الدول (DE-R-*, DK-R-*, GR-R-*, IT-R-* وغيرها): موجودة في Peppol لكنها خاصة بدول، واستُبعدت من الحزمة بقرار النطاق.',
            'صحة ملف XML مقابل XSD الرسمي: الحزمة تفحص القواعد وبنية العناصر المستخدمة، لا المخطط الكامل.',
        ],
        'excluded_note_ar': 'قواعد Peppol الخاصة بدول بعينها موجودة في المصدر الرسمي ولم تُضمَّن هنا لأن الحزمة عالمية.',
        'reviewed': '2026-12-29',
    },
    'sources': sources,
    'profiles': ['urn:fdc:peppol.eu:2017:poacc:billing:01:1.0'],
    'codeLists': lists,
    'rules': rules,
}

out = os.path.join(HERE, 'peppol-rules.json')
json.dump(pack, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('rules:', len(rules), 'fatal:', sum(1 for r in rules if r['flag'] == 'fatal'), 'warning:', sum(1 for r in rules if r['flag'] == 'warning'))
print('codes:', len(lists['iso3166']), len(lists['iso4217']), len(lists['vatCategory']))
