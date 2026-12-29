const fs = require('fs');
const path = require('path');
const { validate } = require('../eta-validator.js');

const dir = path.join(__dirname, '..');
const pack = JSON.parse(fs.readFileSync(path.join(dir, 'eta-rules.json'), 'utf8'));

const cases = [
  { file: 'valid-invoice.json', expectErrors: 0, expectIds: [] },
  { file: 'valid-credit-note.json', expectErrors: 0, expectIds: [] },
  {
    file: 'invalid-math.json', expectErrors: null,
    expectIds: ['ETA-LINE-05', 'ETA-LINE-06', 'ETA-LINE-07', 'ETA-LINE-15', 'ETA-INV-05', 'ETA-INV-06', 'ETA-INV-07']
  },
  {
    file: 'invalid-structure.json', expectErrors: null,
    expectIds: ['ETA-STR-03', 'ETA-STR-04', 'ETA-STR-05', 'ETA-CORE-03', 'ETA-CORE-05', 'ETA-CORE-08', 'ETA-LINE-03', 'ETA-LINE-04', 'ETA-CUR-01', 'ETA-SIG-01']
  },
  {
    file: 'legacy-2020-schema.json', expectErrors: null,
    expectIds: ['ETA-STR-05', 'ETA-CORE-01', 'ETA-CORE-02', 'ETA-CUR-01']
  }
];

let failures = 0;
const expected = {};

for (const c of cases) {
  const doc = JSON.parse(fs.readFileSync(path.join(dir, 'samples', c.file), 'utf8'));
  const r = validate(doc, pack);
  const ids = [...new Set(r.documents.flatMap(d => d.findings.map(f => f.ruleId)))].sort();
  expected[c.file] = {
    errors: r.counts.errors,
    warnings: r.counts.warnings,
    rule_ids: ids
  };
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

expected._notes = {
  generated: new Date().toISOString(),
  meaning: 'rule_ids lists every rule the engine reports on the sample. The invalid samples are meant to trigger the listed rules plus any cascading ones.',
  valid_samples: 'valid-invoice.json and valid-credit-note.json carry a fake Base64 signature string, not a real CAdES-BES value. Everything except the signature cryptography should pass.'
};

fs.writeFileSync(path.join(dir, 'samples', 'expected-results.json'), JSON.stringify(expected, null, 2) + '\n');
console.log(failures === 0 ? '\nALL OK' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
