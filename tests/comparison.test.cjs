const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'docs', name), 'utf8');
const { comparePrice, formatUnitPrice, referencePrices, tankCount, priceReportRows } = vm.runInNewContext(
  require('./fixtures/fuel-week.cjs')() + '\n' + read('comparison.js') + '\n({ comparePrice, formatUnitPrice, referencePrices, tankCount, priceReportRows })'
);

test('one entry per product, diesel by the litre, avocados by the piece', () => {
  const report = priceReportRows(985080, [], 'd');
  assert.equal(report.example, undefined);
  const items = report.items;
  assert.equal(items.filter(item => item.label.startsWith('Dyzelinas')).length, 1);
  assert.equal(items.some(item => item.id.startsWith('tank')), false);
  assert.equal(items[0].id, 'diesel');
  assert.match(items[0].quantity, /^5\s051,6 l$/u);
  const avocado = items.find(item => item.id === 'avocado');
  assert.match(avocado.quantity, /^12\s469 vnt\.$/u);
  assert.match(avocado.price, /0,79\s+€ \/ vnt\./u);
  assert.equal(avocado.url, 'https://mokesciu-kortele.artfulhippo5.chatgpt.site/v2/2026/d/avocado/985080');
  const fruit = referencePrices.find(p => p.id === 'avocado');
  assert.equal(comparePrice(78,fruit).quantity,0);
  assert.equal(comparePrice(79,fruit).quantity,1);
  assert.equal(comparePrice(158,fruit).quantity,2);
  assert.equal(fruit.source.date,'2026-12-23');
  assert.equal(new URL(fruit.source.url).hostname, 'www.rimi.lt');
});

test('divisible purchases are rounded down to the affordable tenth', () => {
  const diesel = referencePrices.find((price) => price.label === 'Dyzelinas');
  assert.equal(comparePrice(100, diesel).quantity, 0.5);
  assert.equal(comparePrice(194, diesel).quantity, 0.9);
  assert.equal(comparePrice(195, diesel).quantity, 1);
  assert.equal(comparePrice(1, diesel).value, '< 0,1 l');
  assert.equal(comparePrice(0, diesel).value, '0 l');
});

test('fuel comparisons use the Jan–Nov 2026 LEA prices with diesel featured and petrol available', () => {
  const featured = referencePrices.slice(0, 4);
  const petrol = referencePrices.find((price) => price.label === 'Benzinas');
  assert.equal(featured[2].label, 'Dyzelinas');
  assert.equal(featured[2].cents, 195);
  assert.equal(featured[2].source.date, '2026 m. sausis–lapkritis');
  assert.ok(referencePrices.indexOf(petrol) >= featured.length);
  assert.equal(petrol.cents, 172);
  assert.equal(comparePrice(1720, petrol).value, '10 l');
  assert.equal(petrol.source.date, featured[2].source.date);
  assert.ok(referencePrices.some((price) => price.type === 'Transportas'));
});

test('the regulated electricity price uses both half-year tariffs for 2026', () => {
  const electricity = referencePrices.find((price) => price.label === 'Elektra');
  assert.match(formatUnitPrice(electricity), /0,23/);
  assert.equal(comparePrice(1150, electricity).quantity, 50);
  assert.equal(comparePrice(1149, electricity).quantity, 49.9);
  assert.equal(electricity.source.date, '2026 m. sausis–gruodis');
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


test('old shared baskets keep their original Lithuanian tank labels', () => {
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

test('individual links identify only the item, tax scope, cent total and applicable fuel price', () => {
  const {items} = priceReportRows(1789922, [], 'd');
  assert.equal(items.length, 47);
  assert.equal(new Set(items.map(item=>item.url)).size, items.length);
  for (const {id,url} of items) {
    const link = new URL(url);
    assert.equal(link.origin, 'https://mokesciu-kortele.artfulhippo5.chatgpt.site');
    assert.equal(link.search + link.hash, '');
    const parts = link.pathname.split('/');
    assert.deepEqual(parts.slice(1,6), ['v2','2026','d',id,'1789922']);
    assert.equal(parts.length, ['diesel','petrol'].includes(id) ? 7 : 6);
  }
  const laptop = items.find(row=>row.id === 'laptop');
  assert.match(laptop.quantity, /^13\s+vnt\./);
  assert.equal(laptop.url,'https://mokesciu-kortele.artfulhippo5.chatgpt.site/v2/2026/d/laptop/1789922');
  assert.match(priceReportRows(1789922, [], 'xb').items[0].url, /2026\/xb\//);
  for (const [sum,kind] of [[0,'d'],[-1,'p'],[1.52,'t'],[null,'d'],[1200,undefined],[1200,'../a']]) {
    assert.ok(priceReportRows(sum, [], kind).items.every(item=>!item.url));
  }
});

test('manual fuel prices carry into the comparison and shared litres even with an estimated excise', () => {
  for (const key of ['diesel','petrol']) {
    const {items} = priceReportRows(855260,[{key,quantity:50,unitCost:2,ownPrice:true,estimatedTax:'excise'}],'p');
    const fuel = items.find(row=>row.id===key);
    assert.equal(new URL(fuel.url).pathname, '/v2/2026/p/'+key+'/855260/20000');
    assert.equal(items[0], fuel);
    assert.equal(items.filter(item => item.id === key).length, 1);
    assert.match(items[0].quantity, /^4\s276,3 l$/u);
  }
});
