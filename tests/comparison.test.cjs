const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'docs', name), 'utf8');
const { comparePrice, formatUnitPrice, referencePrices, tankCount } = vm.runInNewContext(
  require('./fixtures/fuel-week.cjs')() + '\n' + read('comparison.js') + '\n({ comparePrice, formatUnitPrice, referencePrices, tankCount })'
);

test('divisible purchases are rounded down to the affordable tenth', () => {
  const diesel = referencePrices.find((price) => price.label === 'Dyzelinas');
  assert.equal(comparePrice(100, diesel).quantity, 0.4);
  assert.equal(comparePrice(216, diesel).quantity, 0.9);
  assert.equal(comparePrice(217, diesel).quantity, 1);
  assert.equal(comparePrice(1, diesel).value, '< 0,1 l');
  assert.equal(comparePrice(0, diesel).value, '0 l');
});

test('fuel comparisons include the 2027 excise change at the dated 2026 LEA prices with diesel featured and petrol available', () => {
  const featured = referencePrices.slice(0, 4);
  const petrol = referencePrices.find((price) => price.label === 'Benzinas');
  assert.equal(featured[2].label, 'Dyzelinas');
  assert.equal(featured[2].cents, 217);
  assert.equal(featured[2].source.date, '2026-12-14 – 2026-12-18');
  assert.ok(referencePrices.indexOf(petrol) >= featured.length);
  assert.equal(petrol.cents, 170.6);
  assert.equal(comparePrice(1706, petrol).value, '10 l');
  assert.equal(petrol.source.date, featured[2].source.date);
  assert.ok(referencePrices.some((price) => price.type === 'Transportas'));
});

test('the regulated electricity price refers to the 2027 first-half tariff', () => {
  const electricity = referencePrices.find((price) => price.label === 'Elektra');
  assert.match(formatUnitPrice(electricity), /0,295/);
  assert.equal(comparePrice(1475, electricity).quantity, 50);
  assert.equal(comparePrice(1474, electricity).quantity, 49.9);
  assert.equal(electricity.source.date, '2027 m. sausis–birželis');
});

test('whole purchases retain the exact break point at the listed retail price', () => {
  const phone = referencePrices.find((price) => price.label === 'iPhone 17');
  assert.match(formatUnitPrice(phone), /1\s099,00/);
  assert.equal(comparePrice(109899, phone).quantity, 0);
  assert.equal(comparePrice(109899, phone).remaining, 109899);
  assert.equal(comparePrice(109900, phone).quantity, 1);
  assert.equal(comparePrice(109900, phone).remaining, 0);
});

test('MacBook Air comparison uses a dated retail price and whole laptops', () => {
  const laptop = referencePrices.find((price) => price.label === 'Apple MacBook Air');
  assert.match(laptop.detail, /M5, 16 GB RAM, 512 GB SSD/);
  assert.match(formatUnitPrice(laptop), /1\s332,33/);
  assert.equal(laptop.source.date, '2026-12-21');
  assert.equal(new URL(laptop.source.url).hostname, 'istore.lt');
  assert.equal(laptop.photo, 7);
  assert.equal(comparePrice(133232, laptop).quantity, 0);
  assert.equal(comparePrice(133233, laptop).quantity, 1);
  assert.equal(comparePrice(1060834, laptop).quantity, 7);
  assert.equal(comparePrice(1060834, laptop).remaining, 128203);
});


test('tank quantities use the correct Lithuanian plural form', () => {
  for (const [n, unit] of [[0,'bakų'], [1,'bakas'], [11,'bakų'], [20,'bakų'], [21,'bakas'], [82,'bakai'], [115,'bakų']]) {
    assert.equal(tankCount(n), n + ' ' + unit);
  }
});

test('the 12 new comparisons use distinct illustrations, identifiable sources and whole tickets or packs', () => {
  const added = referencePrices.filter(item => item.photo >= 16 && item.photo < 28);
  assert.equal(new Set(added.map(item => item.photo)).size, 12);
  for (const item of added) {
    assert.ok(item.source.url.startsWith('https://'));
    assert.equal(item.source.date, '2026-12-21');
    assert.ok(item.source.name && item.source.kind && item.detail && item.whole);
    assert.equal(comparePrice(item.cents - 1, item).quantity, 0);
    assert.equal(comparePrice(item.cents * 2, item).quantity, 2);
  }
});
