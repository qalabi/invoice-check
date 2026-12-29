const fs = require('fs');
const path = require('path');
const { validate } = require('../peppol-validator.js');

const dir = path.join(__dirname, '..');
const pack = JSON.parse(fs.readFileSync(path.join(dir, 'peppol-rules.json'), 'utf8'));

const cases = [
  { file: 'valid-invoice.xml', expectErrors: 0, expectIds: [] },
  {
    file: 'invalid-math.xml', expectErrors: null,
    expectIds: ['BR-CO-13', 'BR-CO-14', 'BR-CO-15', 'BR-CO-16', 'BR-CO-17', 'BR-S-09']
  },
  {
    file: 'invalid-structure.xml', expectErrors: null,
    expectIds: ['BR-09', 'BR-23', 'BR-25', 'BR-27', 'BR-CL-03', 'BR-CL-17',
      'PEPPOL-EN16931-R001', 'PEPPOL-EN16931-R003', 'PEPPOL-EN16931-R004',
      'PEPPOL-EN16931-R005', 'PEPPOL-EN16931-R008', 'PEPPOL-EN16931-R010',
      'PEPPOL-EN16931-R054']
  }
];

let failures = 0;
const expected = {};

for (const c of cases) {
  const xml = fs.readFileSync(path.join(dir, 'samples', c.file), 'utf8');
  const r = validate(xml, pack);
  const ids = [...new Set(r.findings.map(f => f.ruleId))].sort();
  expected[c.file] = { errors: r.counts.errors, warnings: r.counts.warnings, rule_ids: ids };
  console.log(`\n== ${c.file}: errors=${r.counts.errors} warnings=${r.counts.warnings}`);
  console.log('   ' + ids.join(', '));

  if (c.expectErrors !== null && r.counts.errors !== c.expectErrors) {
    console.error(`   FAIL expected ${c.expectErrors} errors`);
    failures++;
  }
  const missing = c.expectIds.filter(id => !ids.includes(id));
  if (missing.length) {
    console.error('   FAIL missing: ' + missing.join(', '));
    failures++;
  }
}

// كل قاعدة في الحزمة يجب أن تكون لها دالة فحص موجودة، ونص رسمي، ومصدر
const engine = require('../peppol-validator.js');
for (const rule of pack.rules) {
  if (!rule.text_en || !rule.source) { console.error('FAIL rule metadata ' + rule.id); failures++; }
}
const unknown = pack.rules.filter(r => !['present', 'minCount', 'notNegative', 'dateOrder', 'lineDateOrder',
  'calc', 'decimals', 'codeList', 'vatCategory', 'sellerIdAny', 'vatPrefix', 'profile', 'specificationId',
  'buyerReference', 'emptyElements', 'currencyAttrs', 'taxTotalStructure', 'vatCurrencyDiffers', 'endpoint',
  'endpointScheme', 'chargeIndicator', 'priceChargeFalse', 'allowancePair', 'allowanceAmountFromPct', 'lineMath',
  'baseQtyPositive', 'unitCodeMatch', 'netPriceFromGross', 'allowanceReason', 'vatBreakdownRequired',
  'paymentMeansCode', 'cardPanMasked', 'perLine', 'perItem', 'conditional', 'payeeAccount', 'mandate',
  'attrCodeList', 'attrRequired', 'taxCurrencyAmount', 'anyOf'].includes(r.check.fn));
if (unknown.length) { console.error('FAIL unknown checks: ' + unknown.map(r => r.id).join(', ')); failures++; }

expected._notes = {
  generated: new Date().toISOString(),
  pack: pack.pack.id + ' v' + pack.pack.version,
  rules: pack.rules.length,
  release: pack.pack.release,
  meaning: 'rule_ids هي كل قاعدة أطلقتها الحزمة على العيّنة. العيّنات المعطوبة تُنتج أخطاء متتابعة إضافية فوق المتوقع.'
};
fs.writeFileSync(path.join(dir, 'samples', 'expected-results.json'), JSON.stringify(expected, null, 2) + '\n');
console.log(failures === 0 ? '\nALL OK' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
