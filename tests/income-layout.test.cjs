const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');

test('one visible monthly salary field accepts only take-home pay', () => {
  const wages = html.slice(html.indexOf('id="wages-panel"'), html.indexOf('id="pension-panel"'));
  assert.equal(html.match(/\bid="wages"/g)?.length, 1);
  assert.match(wages, /<input\b[^>]*\bid="wages"/);
  assert.match(wages, /<label\b(?![^>]*(?:\bhidden\b|sr-only))[^>]*\bfor="wages"[^>]*>Atlyginimas į rankas per mėnesį<\/label>/);
  assert.doesNotMatch(html, /wage-basis|value="gross"/);
  assert.doesNotMatch(wages, /type="radio"|role="(?:radiogroup|switch)"|<select\b|Ant popieriaus/i);
});

test('one annual result follows purchases before optional settings on both screen sizes', () => {
  const ids = [...html.matchAll(/\bid="(wages-panel|pirkiniai|purchase-list|annual-total|annual-parts|income-part|purchase-part|employer-part|advanced-settings)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['wages-panel', 'pirkiniai', 'purchase-list', 'annual-total', 'annual-parts', 'income-part', 'purchase-part', 'employer-part', 'advanced-settings']);
  assert.equal(html.match(/\bid="total-amount"/g)?.length, 1);
});

test('expandable sections use plain-language headings', () => {
  const summaries = [...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)]
    .map(m => m[1].replace(/<[^>]+>/g, '').trim());
  for (const heading of ['Daugiau pasirinkimų', 'Kur keliauja pajamų mokestis ir draudimo įmokos?', 'Kaip skaičiuojame?']) {
    assert.ok(summaries.includes(heading), heading);
  }
});
