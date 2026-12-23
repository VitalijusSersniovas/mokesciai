const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');

test('the salary field offers net pay by default and gross pay beside it', () => {
  const wages = html.slice(html.indexOf('id="wages-panel"'), html.indexOf('id="pension-panel"'));
  const choices = wages.match(/<input\b[^>]*\bname="wage-basis"[^>]*>/g) ?? [];
  assert.equal(choices.length, 2);
  for (const choice of choices) assert.match(choice, /\btype="radio"/);
  assert.deepEqual(choices.map(tag => tag.match(/\bvalue="([^"]+)"/)?.[1]).sort(), ['gross', 'net']);
  for (const tag of choices) assert.equal(/\schecked\b/.test(tag), tag.includes('value="net"'));
});

test('the mobile total follows income and precedes purchases, with one annual result', () => {
  const ids = [...html.matchAll(/\bid="(wages-panel|mobile-total|pirkiniai)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['wages-panel', 'mobile-total', 'pirkiniai']);
  assert.equal(html.match(/\bid="total-amount"/g)?.length, 1);
});

test('expandable sections use plain-language headings', () => {
  const summaries = [...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)]
    .map(m => m[1].replace(/<[^>]+>/g, '').trim());
  for (const heading of ['Daugiau pasirinkimų', 'Kur keliauja pajamų mokestis ir draudimo įmokos?', 'Kaip skaičiuojame?']) {
    assert.ok(summaries.includes(heading), heading);
  }
});
