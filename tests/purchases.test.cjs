const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'docs');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

const totals = vm.runInNewContext(require('./fixtures/fuel-week.cjs')() + '\n' + read('purchases.js') + '\npurchaseTotalRow', {window: {}});
const amounts = rows => Array.from(totals(rows).amounts, ([, value]) => value.replace(/\s/gu, ' '));

test('only final annual purchase prices are added, with no row for an empty list', () => {
  assert.equal(totals([]), null);
  assert.match(totals([{price: 121, netPrice: 100}]).taxes, /^0,21\s€/);
  assert.match(totals([{price: 200, netPrice: 200}]).taxes, /^0,00\s€/);
  assert.equal(totals([{price: 100, netPrice: null}]).taxes, null);
  const bill = {price: 600000, netPrice: 495868};
  const fuel = {price: 420000, netPrice: 206356, estimatedTax: 'excise'};
  assert.deepEqual(amounts([bill]), ['6 000,00 €', '4 958,68 €']);
  assert.deepEqual(amounts([fuel, bill]), ['10 200,00 €', '≈ 7 022,24 €']);
  assert.deepEqual(amounts([{price: 1, netPrice: 1}, {price: 2, netPrice: 0}]), ['0,03 €', '0,01 €']);
});

test('each column carries its own estimate marker and never shows a partial sum as complete', () => {
  const bill = {price: 10000, netPrice: 8264};
  assert.deepEqual(amounts([bill, {price: 1850, netPrice: 745, estimatedTax: 'vat'}]), ['≈ 118,50 €', '≈ 90,09 €']);
  assert.deepEqual(amounts([bill, {price: 1200, netPrice: 300, estimatedCigarette: true}]), ['112,00 €', '≈ 85,64 €']);
  assert.deepEqual(amounts([bill, {price: 1000, netPrice: null}]), ['110,00 €', 'Neapskaičiuota']);
  const partial = [bill, {price: null, netPrice: null}];
  assert.deepEqual(amounts(partial), ['Neapskaičiuota', 'Neapskaičiuota']);
  assert.equal(totals(partial).taxes, null);
  assert.match(totals(partial).note, /trūksta/);
});

class TestElement {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.events = {};
    this.value = '';
  }

  append(...children) {
    this.children.push(...children);
    for (const child of children) if (typeof child === 'object') child.parentElement = this;
    if (this.tag === 'select' && this.value === '') {
      const first = this.children[0];
      this.value = first.tag === 'optgroup' ? first.children[0].value : first.value;
    }
  }

  replaceChildren(...children) {
    this.children = [];
    this.append(...children);
  }

  setAttribute() {}
  focus(options) { this.focused = true; this.preventScroll = options?.preventScroll; }
  scrollIntoView(options) { this.scrolls = [...(this.scrolls || []), options]; }
  remove() { this.parentElement.children = this.parentElement.children.filter(child => child !== this); }
  select() {}

  addEventListener(name, listener) {
    this.events[name] = listener;
  }

  dispatchEvent(event) {
    this.events[event.type]?.(event);
  }

  find(id) {
    if (this.id === id) return this;
    for (const child of this.children) {
      const match = child.find(id);
      if (match) return match;
    }
    return undefined;
  }
}

function purchaseForm(product = 'petrol', initialYear = 2025, preset) {
  const otherOnly = product === 'other';
  let year = initialYear;
  const ctx = {
    window: { matchMedia: query => ({ matches: query === '(prefers-reduced-motion: reduce)' }) },
    Event: class { constructor(type) { this.type = type; } },
    document: { createElement: (tag) => new TestElement(tag) },
  };
  vm.runInNewContext(require('./fixtures/fuel-week.cjs')() + '\n' + read('purchases.js'), ctx);
  const list = new TestElement('div');
  const add = new TestElement('button');
  const readInput = (field, options = {}) => {
    if (field.value === '') {
      if (options.required) showError(field, field.id + ': required');
      return null;
    }
    return Number(field.value.replace(',', '.'));
  };
  const showError = (field, message) => {
    const error = new Error(message);
    error.field = field.id;
    throw error;
  };
  const editor = ctx.window.createPurchaseEditor(list, add, readInput, showError, otherOnly, () => year);
  if (preset === undefined) add.dispatchEvent({ type: 'click', preventDefault() {} });
  else editor.add(preset);
  const field = (name) => list.find((otherOnly ? 'other-purchase-1-' : 'purchase-1-') + name);
  if (product && !otherOnly) {
    field('product').value = product;
    field('product').dispatchEvent({ type: 'change' });
  }
  const fill = (name, value) => {
    const input = field(name);
    input.value = String(value);
    input.dispatchEvent({ type: 'input' });
  };
  const chooseKind = key => {
    const radio = field('kind-' + key);
    for (const tile of radio.parentElement.parentElement.children) tile.children[0].checked = false;
    radio.checked = true;
    radio.dispatchEvent({type:'change'});
  };
  const choose = (name, value) => {
    field(name).value = value;
    field(name).dispatchEvent({type:'change'});
  };
  const setYear = (selectedYear) => {
    year = selectedYear;
    editor.refresh();
  };
  const methods = () => {
    const prices=new TestElement('div'), plans=new TestElement('div');
    ctx.window.renderPurchaseMethods(year,prices,plans);
    const textOf = node=>typeof node==='string' ? node : (node.textContent || '') + node.children.map(textOf).join('');
    return textOf(prices) + textOf(plans);
  };
  const result = () => editor.read()[0];
  return { list, editor, field, fill, choose, chooseKind, setYear, result, methods, entered: () => editor.read({skipUnused:true}), summary: () => ctx.purchaseResultRow(result()) };
}

test('simple calculator has one optional standard VAT field, with refinements after the seven choices', () => {
  const html = read('index.html');
  const form = html.slice(html.indexOf('<form id="tax-form"'), html.indexOf('</form>'));
  const [main, advanced] = form.split('<details id="advanced-settings">');
  assert.match(advanced, /<summary>Daugiau pasirinkimų<\/summary>/);
  for (const id of ['wage-settings','child-relief','income-mode','expense-settings','vat-home','vat-12','vat-5']) {
    assert.ok(advanced.includes('id="' + id + '"'), id);
    assert.ok(!main.includes('id="' + id + '"'), id);
  }
  assert.match(main, /id="wages"/);
  assert.deepEqual([...main.matchAll(/data-add="([^"]*)"/g)].map(m=>m[1]),
    ['food','petrol','diesel','gas','beer','cigarettes','']);
  assert.ok(advanced.includes('data-add="homeGas"'));
  assert.equal(form.match(/id="vat-standard"/g).length, 1);
  assert.match(main, /<details [^>]+id="food-entry" data-category="food" hidden>[\s\S]*Maistas, buitis ir namų sąskaitos[\s\S]*id="vat-standard"/);
  assert.doesNotMatch(form, /type="submit"|Rodyti rezultatus/);
});

test('the tax summary flows directly into products and then the allocation without view switches', () => {
  const html = read('index.html');
  assert.equal(html.match(/id="total-amount"/g).length, 1);
  assert.match(html, /<title>KIEK MOKESČIŲ SUMOKI PER METUS\?<\/title>/);
  assert.doesNotMatch(html, /wage-equivalent|Tiek uždirbi į rankas|Tikslesnis apskaičiavimas/);
  assert.match(html, /id="finish-food"[^>]*>Baigta/);
  const oldTabs = /\b(?:tab-(?:sum|basket|areas)|result-switch|next-areas|chooseTab|selectResult)\b|\brole\s*=\s*['"]?tab(?:list|panel)?\b/;
  for (const file of ['index.html', ...fs.readdirSync(root).filter(name => name.endsWith('.js'))]) {
    assert.ok(!oldTabs.test(read(file)), file + ' still references result tabs');
  }
  const panels = [...html.matchAll(/<[^>]*\sid="panel-(sum|products|areas)"[^>]*>/g)];
  assert.deepEqual(panels.map(m => m[1]), ['sum','products','areas']);
  for (const [tag] of panels) {
    assert.doesNotMatch(tag, /\shidden\b|\saria-hidden="true"|display:\s*none/);
  }
  assert.match(html, /href="#po-viena">Prekių sąrašas<\/a>/);
  assert.doesNotMatch(html, /compare-mode|show-products/i);
  assert.match(html, /<details id="mano-krepselis"[^>]*>\s*<summary>Susidėk savo krepšelį<\/summary>/);
  assert.match(html, /id="basket-editor"/);
  assert.deepEqual([...html.matchAll(/data-kind="([^"]+)"/g)].map(m=>m[1]), ['link','summary']);
  assert.match(html, /Kam ir kiek išleidau per metus\?/);
  assert.doesNotMatch(html, /choice-example|choice-note|Kiek kainavo kiekvienas pirkinys/);
  const order = ['panel-products', 'choice-heading', 'single-products', 'expand-products', 'mano-krepselis', 'panel-areas', 'asmeninis-biudzetas'];
  const positions = order.map(id => html.indexOf('id="' + id + '"'));
  assert.ok(positions.every((p,i) => p > (i ? positions[i-1] : 0)));
  assert.doesNotMatch(html, /Nustebink mane|value="individual"/);
  for (const id of ['mode-individual','mode-basket','individual-panel','comparison-total','comparison-caption','basket-surprise','prepare-share-card','live-total','share-purchases','purchase-goods','salary-net','annual-pay','purchase-ideas']) {
    for (const file of ['index.html','calculator.js','sharing.js','comparison.js']) {
      assert.ok(!read(file).includes('"' + id + '"'), file + ': ' + id);
    }
  }
  assert.doesNotMatch(read('calculator.js'), /installResultCardSharing/);
  assert.match(html, /basket-link\.js[\s\S]*share-card\.js[\s\S]*basket-share\.js[\s\S]*calculator\.js/);
  assert.match(read('calculator.js'), /createBasketEditor\(element\("basket-editor"\), summary =>/);
  assert.match(read('calculator.js'), /if \(staleResult\.hidden\) openBasketShare\(summary,/);
  assert.match(read('calculator.js'), /myBasket\.update\(totals\.total,/);
});

test('reopening the food group reuses the same amount and keeps it out of excise rows', () => {
  const ctx = {
    window: { matchMedia: () => ({ matches:true }) },
    document: { createElement: tag => new TestElement(tag) },
    Event: class { constructor(type) { this.type = type; } },
  };
  vm.runInNewContext(require('./fixtures/fuel-week.cjs')() + '\n' + read('purchases.js'), ctx);
  const list = new TestElement('div'), add = new TestElement('button');
  const food = new TestElement('details'), line = new TestElement('summary');
  const amount = new TestElement('input'), cost = new TestElement('strong'), remove = new TestElement('button');
  food.hidden = true;
  food.querySelector = selector => ({summary:line, '#vat-standard':amount, '#food-cost':cost, '#remove-food':remove})[selector];
  list.querySelector = selector => selector === '#food-entry' ? food : null;
  const editor = ctx.window.createPurchaseEditor(list, add, () => null, assert.fail, false, () => 2027);
  const readItems = daily => editor.read({skipUnused:true, daily});
  editor.add('food');
  amount.value = '500';
  editor.add('food');
  assert.equal(list.children.length, 1);
  assert.ok(amount.focused);
  assert.equal(readItems(600000).length, 0);
  assert.equal(cost.textContent.replace(/\s/g, ' '), '500,00 €');
  editor.add('diesel');
  assert.ok(!food.open && list.children[1].open);
  assert.equal(list.find('purchase-1-included'), undefined);
  line.dispatchEvent({type:'click',preventDefault() {}});
  assert.ok(food.open && !list.children[1].open);
  assert.equal(amount.value, '500');
  editor.clear();
  assert.ok(food.hidden && !food.open);
  assert.equal(amount.value, '');
  assert.equal(readItems(0).length, 0);
});

test('adding six purchases keeps earlier entries above the choices and only scrolls to the new row', () => {
  const html = read('index.html');
  const choices = html.indexOf('class="category-grid"');
  assert.ok(html.indexOf('id="purchase-list"') >= 0);
  assert.ok(html.indexOf('id="purchase-list"') < choices);
  assert.ok(choices < html.indexOf('id="advanced-settings"'));
  assert.ok(html.indexOf('id="advanced-settings"') < html.indexOf('id="add-purchase"'));
  const form = purchaseForm('', 2026, 'diesel');
  const items = [
    ['diesel', 'price', '300'], ['beer', 'quantity', '10'], ['petrol', 'price', '75'],
    ['cigarettes', 'quantity', '4'], ['homeGas', 'service-price', '15'], ['', 'service-price', '24'],
  ];
  const button = new TestElement('button');
  for (const [i, [key, field, value]] of items.entries()) {
    if (i) form.editor.add(key, button);
    const row = form.list.children[i];
    assert.ok(row.open);
    assert.ok(form.list.children.slice(0, i).every(item => !item.open));
    const input = name => row.find('purchase-' + (i + 1) + '-' + name);
    const first = input(['diesel','petrol','homeGas'].includes(key) ? field : 'kind-' + (key || 'sweetLight'));
    assert.ok(first.focused && first.preventScroll);
    assert.equal(row.scrolls[0].block, 'start');
    assert.equal(row.scrolls[0].behavior, 'instant');
    if (!key) {
      input('kind-publicTransport').checked = true;
      input('kind-publicTransport').dispatchEvent({type:'change'});
    }
    input(field).value = value;
    input(field).dispatchEvent({type:'input'});
    assert.equal(form.entered().length, i + 1);
    assert.ok(form.list.children.every(item => item.scrolls.length === 1));
  }
  assert.equal(form.field('price').value, '300');
  assert.equal(form.list.find('purchase-2-quantity').value, '10');
  form.list.find('purchase-6-remove').dispatchEvent({type:'click'});
  assert.ok(button.focused);
  assert.equal(form.entered().length, 5);
  form.editor.clear();
  assert.equal(form.list.children.length, 0);
  assert.equal(form.entered().length, 0);
});

function toggleLine(form, number = 1) {
  form.list.find('purchase-' + number + '-line').dispatchEvent({type:'click', preventDefault(){}});
}

function lineValues(form, number = 1) {
  return form.list.find('purchase-' + number + '-line').children.map(el => el.textContent.replace(/\s/gu, ' '));
}

test('switching from a fuel amount to beer and back edits the original line without losing the second purchase', () => {
  const form = purchaseForm('', 2026, 'diesel');
  form.fill('price','300');
  form.editor.add('beer');
  const second = form.list.find('purchase-2-quantity');
  second.value = '10';
  second.dispatchEvent({type:'input'});
  assert.deepEqual(lineValues(form), ['Dyzelinas','≈ 153,85 l','300,00 €']);
  const before = form.entered();
  toggleLine(form);
  assert.deepEqual(form.list.children.map(el => el.open), [true,false]);
  assert.deepEqual(lineValues(form,2), ['Alus','10 l','≈ 31,80 €']);
  assert.deepEqual(form.entered(),before);
  assert.equal(form.field('price').value,'300');
  form.fill('price', '120');
  form.fill('unit-price', '2');
  toggleLine(form,2);
  assert.deepEqual(form.list.children.map(el => el.open), [false,true]);
  assert.deepEqual(lineValues(form), ['Dyzelinas','60 l','120,00 €']);
  assert.equal(form.entered().length,2);
  assert.equal(form.entered()[0].price,144000);
  assert.deepEqual(form.entered()[1],before[1]);
  toggleLine(form,2);
  assert.ok(form.list.children.every(el => !el.open));
});

test('collapsed lines keep the actual quantity, unit, refined or suggested price', () => {
  const f = purchaseForm('', 2026, 'cigarettes');
  f.fill('quantity','4');
  f.fill('unit-price','6,20');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Cigaretės','4 pak.','24,80 €']);
  toggleLine(f);
  assert.equal(f.field('included'),undefined);
  assert.equal(f.field('unit-price').value,'6,20');
  f.chooseKind('heated');
  f.fill('quantity','10');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Kaitinamasis tabakas','10 vnt.','≈ 2,70 €']);
  const bill = purchaseForm('publicTransport',2026);
  bill.fill('service-price','25');
  toggleLine(bill);
  assert.deepEqual(lineValues(bill), ['Viešasis transportas','—','25,00 €']);
});

test('monthly gas summaries keep the selected m³ or MWh and never treat the fixed fee as consumption', () => {
  const f = purchaseForm('',2026,'homeGas');
  f.fill('service-price','15');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Gamtinės dujos','≈ 15,2 m³','15,00 €']);
  toggleLine(f);
  f.choose('gas-unit','MWh');
  f.fill('gas-quantity','0,105');
  f.fill('service-price','');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Gamtinės dujos','0,105 MWh','≈ 10,27 €']);
  toggleLine(f);
  f.fill('service-price','10,50');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Gamtinės dujos','0,105 MWh','10,50 €']);
});

test('blank and invalid entries never show example amounts or stale values in a collapsed line', () => {
  const f = purchaseForm('',2026,'petrol');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Benzinas','','Neįvesta']);
  assert.equal(f.entered().length, 0);
  toggleLine(f);
  f.fill('price','150');
  f.fill('unit-price','0,1');
  f.editor.add('diesel');
  assert.deepEqual(lineValues(f), ['Benzinas','','Pataisyti']);
  assert.throws(f.entered,/viršija kainą/);
  f.editor.expand(f.list.children[0]);
  assert.deepEqual(f.list.children.map(el => el.open), [true, false]);
  f.fill('unit-price','2');
  toggleLine(f);
  assert.deepEqual(lineValues(f), ['Benzinas','75 l','150,00 €']);
  assert.equal(f.entered().length, 1);
});

test('new purchase rows start without a choice or active price fields', () => {
  const blank = purchaseForm('');
  assert.equal(blank.field('product').value, '');
  assert.equal(blank.field('price'), undefined);
  assert.throws(blank.result, (error) => error.field === 'purchase-1-product');
});

test('purchase examples match the product and are not submitted as values', () => {
  const petrol = purchaseForm();
  assert.equal(petrol.field('price').placeholder, 'Pvz., 200');
  assert.equal(petrol.field('unit-price').placeholder, '1,423');
  assert.equal(petrol.field('price').value, '');
  assert.throws(petrol.result, /purchase-1-price: required/);

  const beer = purchaseForm('beer');
  assert.equal(beer.field('quantity').placeholder, 'Pvz., 9');
  assert.equal(beer.field('strength').placeholder, 'Pvz., 5');
  assert.equal(beer.field('unit-price').placeholder, '3,04');
  assert.equal(purchaseForm('spirits').field('strength').placeholder, 'Pvz., 40');
  assert.equal(purchaseForm('cigarettes').field('quantity').placeholder, 'Pvz., 10');
});

test('fuel volume follows the entered spending and preserves the litre price', () => {
  const petrol = purchaseForm();
  petrol.fill('price', 30);
  assert.equal(petrol.field('quantity'), undefined);
  assert.equal(petrol.field('unit-price').value, '');
  assert.equal(petrol.result().excise, 12978);
  assert.equal(petrol.result().netPrice, 16774);
  petrol.fill('unit-price', '1,5');
  petrol.fill('price', '60,00');
  assert.equal(petrol.field('unit-price').value, '1,5');
  assert.equal(petrol.result().monthly.quantity, 40);
  petrol.fill('price', '');
  assert.throws(petrol.result, /required/);
  petrol.fill('price', '0,01');
  assert.equal(petrol.result().price, 12);
  const diesel = purchaseForm('diesel');
  diesel.fill('price', '30,14');
  assert.equal(diesel.result().monthly.quantity, 20);
  assert.equal(diesel.field('unit-price').value, '');
});

test('retail benchmarks estimate prices unless the buyer edits the unit price', () => {
  const beer = purchaseForm('beer', 2026);
  assert.equal(beer.field('unit-price').placeholder,'3,18');
  assert.match(beer.methods(), /Numbeo.*2026-11-19/);
  beer.fill('quantity', 8);
  beer.fill('strength', 5);
  assert.equal(beer.result().monthly.price, 25.44);
  assert.equal(beer.result().missingPrice, false);
  assert.equal(beer.result().price, 30528);
  beer.fill('unit-price', '4,375');
  assert.equal(beer.result().price, 42000);
  assert.equal(beer.result().vat, 7289);
  beer.setYear(2025);
  assert.match(beer.methods(), /2025 m. vidurkis/);
  assert.equal(beer.field('unit-price').value, '4,375');
  beer.fill('unit-price', '');
  assert.equal(beer.result().monthly.price, 24.32);
});

test('unit price accepts the displayed reference on focus and preserves a manual edit', () => {
  for (const [key, expected] of [['petrol', '1,72'], ['beer', '3,18'], ['wine', '10,667'], ['cigarettes', '5,18']]) {
    const form = purchaseForm(key, 2026);
    form.fill(key === 'petrol' ? 'price' : 'quantity', 120);
    if (key === 'beer') form.fill('strength', 5);
    const input = form.field('unit-price');
    const estimated = form.result();
    input.dispatchEvent({ type: 'focus' });
    assert.equal(input.value, expected);
    assert.deepEqual(form.result(), estimated);
    assert.ok(estimated.estimatedTax);
    form.fill('unit-price', '12,08');
    input.dispatchEvent({ type: 'focus' });
    assert.equal(input.value, '12,08');
    assert.match(form.result().estimate,/Tavo kaina/);
    assert.equal(form.result().estimatedTax, null);
    assert.notEqual(form.result().netPrice, estimated.netPrice);
  }
  const tobacco = purchaseForm('tobacco', 2026);
  tobacco.field('unit-price').dispatchEvent({ type: 'focus' });
  assert.equal(tobacco.field('unit-price').value, '0,3238');
});

test('price examples disclose the package or volume assumptions and use dated references', () => {
  const wine = purchaseForm('wine', 2026);
  wine.fill('quantity', 3);
  assert.equal(wine.result().monthly.price, 32);
  assert.match(wine.methods(), /butelyje yra 0,75 l/);
  assert.match(wine.result().estimate, /10,666667 €\/l/);

  const gas = purchaseForm('gas', 2026);
  gas.fill('price', '41');
  assert.equal(gas.result().monthly.quantity, 50);
  assert.match(gas.result().estimate, /0,82 €\/l/);
  assert.match(gas.result().estimate,/0,53 kg/);
  assert.equal(gas.result().missingPrice, false);

  const heated = purchaseForm('heated', 2026);
  assert.equal(heated.field('unit-price').placeholder, '0,27');
  heated.setYear(2025);
  heated.fill('quantity',85);
  assert.equal(heated.result().price,23766);
});

test('household bills use monthly averages and apply VAT alone', () => {
  const energy = purchaseForm('electricity');
  assert.equal(energy.field('price'), undefined);
  energy.fill('service-price', 121);
  const electricity = energy.result();
  assert.equal(electricity.price, 145200);
  assert.equal(electricity.vat, 25200);
  assert.equal(electricity.excise, 0);
  assert.equal(electricity.netPrice, 120000);

  const heat = purchaseForm('heating');
  heat.fill('service-price', 91);
  assert.equal(heat.field('service-period'), undefined);
  assert.equal(heat.result().price, 109200);
  assert.equal(heat.result().vat, 9017);
  assert.equal(heat.result().netPrice, 100183);

  const other = purchaseForm('otherService');
  other.fill('service-price', 105);
  assert.throws(other.result, (error) => error.field === 'purchase-1-vat-rate');
  other.fill('vat-rate', '5');
  assert.equal(other.result().vat, 6000);
  other.fill('vat-rate', '0');
  assert.equal(other.result().vat, 0);
});

test('2025 road diesel annualizes monthly amounts and blocks an implausibly low checkout price', () => {
  const form = purchaseForm('diesel');
  form.fill('price', 73);
  form.fill('unit-price', '0,1');
  assert.throws(form.result, (error) => error.field === 'purchase-1-unit-price' && /viršija/.test(error.message));

  form.fill('unit-price', '1,46');
  const row = form.result();
  assert.equal(row.excise, 31176);
  assert.equal(row.vat, 15203);
  assert.equal(row.price, 87600);
  assert.equal(row.netPrice, 41221);
  assert.equal(row.missingPrice, false);
  assert.equal(row.taxExceedsPrice, false);
  assert.equal(row.estimatedTax, null);

  form.fill('unit-price', '');
  form.fill('price', '75,35');
  const partial = form.result();
  assert.equal(partial.excise, 31176);
  assert.equal(partial.vat, 15693);
  assert.equal(partial.netPrice, 43551);
  assert.equal(partial.estimatedTax, 'excise');
});

test('expenses alone estimate petrol excise and use actual VAT without old quantity input', () => {
  const form = purchaseForm();
  assert.equal(form.field('quantity'), undefined);
  form.fill('price', 50);
  const row = form.result();
  assert.equal(row.excise, 21630);
  assert.equal(row.vat, 10413);
  assert.equal(row.netPrice, 27957);
  assert.equal(row.estimatedTax, 'excise');
  assert.match(row.estimate, /35,1 l per mėnesį/);

  form.fill('unit-price', '1,515152');
  const refined = form.result();
  assert.equal(refined.excise, 20315);
  assert.equal(refined.vat, 10413);
  assert.equal(refined.estimatedTax, null);
});

test('cigarettes use the dated price reference and accept actual checkout spending', () => {
  const form = purchaseForm('cigarettes');
  assert.equal(form.field('max-retail'), undefined);
  form.fill('quantity', 1);
  let row = form.result();
  assert.equal(row.excise, 3758);
  assert.equal(row.minCigarette, false);
  assert.equal(row.missingPrice, false);
  assert.ok(row.netPrice > 0);

  form.fill('unit-price', 5);
  row = form.result();
  assert.equal(row.excise, 3722);
  assert.equal(row.estimatedCigarette, true);
  assert.equal(row.vat, 1041);

  form.fill('quantity', '0,5');
  form.fill('unit-price', '5,76');
  row = form.result();
  assert.equal(row.excise, 1975);
  assert.equal(row.estimatedCigarette, true);
});

test('beer uses exclusive ABV threshold and known reduced rate', () => {
  const standard = purchaseForm('beer');
  standard.fill('quantity', 40);
  standard.fill('strength', '0,5');
  assert.throws(standard.result, (error) => error.field === 'purchase-1-strength' && /0,5 %/.test(error.message));
  standard.fill('strength', '0,501');
  assert.equal(standard.result().excise, 2638);
  standard.fill('strength', 5);
  assert.equal(standard.result().excise, 26328);
  assert.equal(standard.result().missingPrice, false);

  const reduced = purchaseForm('beerReduced');
  reduced.fill('quantity', 40);
  reduced.fill('strength', 5);
  assert.equal(reduced.result().excise, 13164);
});

test('ethyl-alcohol and intermediate categories use their 2025 rates', () => {
  const spirits = purchaseForm('spirits');
  spirits.fill('quantity', '0,7');
  spirits.fill('strength', '1,2');
  assert.throws(spirits.result, (error) => error.field === 'purchase-1-strength' && /1,2 %/.test(error.message));
  spirits.fill('strength', 40);
  assert.equal(spirits.result().excise, 9334);

  const intermediate = purchaseForm('intermediate');
  intermediate.fill('quantity', 1);
  assert.throws(intermediate.result, /purchase-1-strength: required/);
  intermediate.fill('strength', '15');
  assert.equal(intermediate.result().excise, 3504);
  intermediate.fill('strength', '15,01');
  assert.equal(intermediate.result().excise, 4440);
  intermediate.fill('strength', '22');
  assert.equal(intermediate.result().excise, 4440);
  intermediate.fill('strength', '22,01');
  assert.throws(intermediate.result, (error) => error.field === 'purchase-1-strength' && /22 %/.test(error.message));
  intermediate.fill('unit-price', '10');
  intermediate.fill('quantity', '1');
  intermediate.fill('strength', '20');
  assert.equal(intermediate.result().excise, 4440);
});

test('other goods use monthly spending and the selected VAT rate', () => {
  const form = purchaseForm('other');
  form.fill('price', 5);
  form.fill('vat-rate', 9);
  assert.equal(form.result().vat, 495);

  assert.equal(form.field('quantity'), undefined);
  const row = form.result();
  assert.equal(row.vat, 495);
  assert.equal(row.netPrice, 5505);
  assert.equal(row.excise, 0);
  assert.equal(row.vatOnly, true);
  form.fill('vat-rate', 21);
  assert.equal(form.result().vat, 1041);
  form.fill('vat-rate', 0);
  assert.equal(form.result().vat, 0);
  assert.equal(form.result().netPrice, 6000);
});

test('beer uses the monthly quantity and label strength for excise', () => {
  const beer = purchaseForm('beer', 2026);
  beer.fill('quantity', 9);
  assert.equal(beer.field('strength').value, '5');
  const assumed = beer.result().excise;
  beer.fill('strength', 4);
  assert.ok(beer.result().excise < assumed);
  beer.fill('strength', '');
  assert.throws(beer.result, /strength/);
  beer.fill('strength', 5);
  assert.equal(beer.result().excise, Math.round(9 * 12 * 5 * 0.1274 * 100));
});

test('other purchases use their own editor and default to the standard VAT rate', () => {
  const regular = purchaseForm('');
  assert.equal(regular.field('product').children.some((group) =>
    group.children.some((option) => option.value === 'other')), false);
  const other = purchaseForm('other');
  assert.equal(other.field('product'), undefined);
  assert.equal(other.field('vat-rate').value, '21');
  other.fill('price', 12.1);
  assert.equal(other.result().vat, 2520);
});

test('heating and hot water may be entered separately or as one bill', () => {
  const payments = [['heating', 60], ['hotWater', 20], ['heatAndWater', 80]];
  const [heat, water, combined] = payments.map(([key, payment]) => {
    const purchase = purchaseForm(key);
    purchase.fill('service-price', payment);
    return purchase.result();
  });
  assert.equal(combined.price, heat.price + water.price);
  assert.ok(Math.abs(combined.vat - (heat.vat + water.vat)) <= 1);
  assert.equal(combined.excise, 0);
});

test('2026 fuel estimates use LEA prices and both road diesel rates for 304 and 61 days', () => {
  const petrol = purchaseForm('petrol', 2026);
  petrol.fill('price', 30);
  assert.equal(petrol.field('unit-price').placeholder, '1,72');
  assert.equal(petrol.result().excise, 11763);
  assert.equal(petrol.result().netPrice, 17989);
  assert.match(petrol.result().estimate, /2026 m. sausis–lapkritis.*1,72 €\/l/);

  petrol.setYear(2025);
  assert.equal(petrol.field('price').value, '30');
  assert.equal(petrol.field('unit-price').placeholder, '1,423');
  assert.equal(petrol.result().excise, 12978);

  const diesel = purchaseForm('diesel', 2026);
  diesel.fill('price','97,50');
  assert.ok(Math.abs(diesel.result().monthly.quantity - 50) < 1e-10);
  assert.equal(diesel.result().price, 117000);
  assert.equal(diesel.result().excise, Math.round(600 * 100 * (304 * 0.5536 + 61 * 0.5036) / 365));
  assert.equal(diesel.result().netPrice, 63979);
  assert.equal(diesel.result().estimatedTax, 'excise');
});

test('2026 annualized excise uses 2026 units and selected product category', () => {
  const inputs = [
    ['gas', 50, null, 11795],
    ['beer', 8, 5, 6115],
    ['beerReduced', 8, 5, 3058],
    ['lightWine', 2, null, 3552],
    ['wine', 2, null, 7104],
    ['intermediate', 1, 15, 4380],
    ['intermediate', 1, 15.01, 4932],
    ['spirits', 1, 40, 15024],
    ['cigarettes', 1, null, 3966],
    ['heated', 20, null, 2414],
    ['liquid', 10, null, 18720],
    ['tobacco', 25, null, 4056],
  ];
  for (const [product, quantity, strength, expected] of inputs) {
    const form = purchaseForm(product, 2026);
    if (product === 'gas') form.fill('price', quantity * 0.82);
    else form.fill('quantity', quantity);
    if (strength !== null) form.fill('strength', strength);
    assert.equal(form.result().excise, expected, product);
  }

  const cigarettes = purchaseForm('cigarettes', 2026);
  cigarettes.fill('quantity', 1);
  cigarettes.fill('unit-price', 6);
  assert.equal(cigarettes.result().excise, 4212);
});

test('2026 VAT uses the current bill rate and requires reconfirming unavailable reduced rates', () => {
  for (const service of ['heating', 'hotWater', 'heatAndWater']) {
    const form = purchaseForm(service, 2026);
    form.fill('service-price', 121);
    assert.equal(form.result().vat, 25200);
  }
  const transport = purchaseForm('publicTransport', 2026);
  transport.fill('service-price', 112);
  assert.equal(transport.result().vat, 14400);

  const other = purchaseForm('other');
  other.fill('price', 112);
  other.fill('vat-rate', 9);
  assert.equal(other.result().vat, 11097);
  other.setYear(2026);
  assert.deepEqual(other.field('vat-rate').children.map(({ value }) => value), ['', '21', '12', '5', '0']);
  assert.equal(other.field('price').value, '112');
  assert.equal(other.field('vat-rate').value, '');
  assert.throws(other.result, (error) => error.field === 'other-purchase-1-vat-rate');
  other.fill('vat-rate', 12);
  assert.equal(other.result().vat, 14400);
  other.fill('vat-rate', 0);
  other.setYear(2025);
  assert.equal(other.result().vat, 0);
});

test('household gas estimates volume from the bill and lets a supplied MWh amount override it', () => {
  const gas = purchaseForm('homeGas', 2026);
  gas.fill('service-price', 30);
  assert.equal(gas.result().estimatedTax,'excise');
  gas.choose('gas-unit','MWh');
  gas.fill('gas-quantity', 1);
  assert.equal(gas.result().estimatedTax,null);
  assert.equal(gas.result().excise, 600);
  assert.equal(gas.result().vat, 6248);
  gas.setYear(2025);
  assert.equal(gas.result().excise, 0);
  assert.equal(gas.result().missingExcise, false);
});

test('sweetened drinks use the selected sugar band and preserve historic VAT-only purchases', () => {
  for (const [product, excise] of [['sweetLight', 178], ['sweetHigh', 504]]) {
    const drink = purchaseForm(product, 2026);
    drink.fill('quantity', 2);
    drink.fill('unit-price', '2,5');
    assert.equal(drink.field('included'), undefined);
    assert.equal(drink.result().includedInDaily, undefined);
    assert.equal(drink.result().excise, excise);
    drink.setYear(2025);
    assert.equal(drink.result().excise, 0);
  }
});

test('changing LPG units across tax years preserves the physical quantity', () => {
  const gas = purchaseForm('gas', 2026);
  gas.fill('price', '41');
  const excise = gas.result().excise;
  gas.setYear(2025);
  assert.equal(gas.field('quantity').value, '26,5');
  assert.equal(gas.result().excise, excise);
  gas.setYear(2026);
  assert.equal(gas.field('price').value, '41');
});

test('the single input for each type yields correct annual taxes for equivalent purchases', () => {
  for (const [key, unitPrice, qty, expected] of [['wine', 10, 12, 42624], ['cigarettes', 6, 20, 84240], ['diesel', 2.4, 50, 32715]]) {
    const product = purchaseForm(key, 2026);
    if (key === 'diesel') product.fill('price', 120);
    else product.fill('quantity', qty);
    product.fill('unit-price', unitPrice);
    const result = product.result();
    assert.equal(result.price, 144000);
    assert.equal(result.monthly.quantity, qty);
    assert.equal(result.vat, 24992);
    assert.equal(result.excise, expected);
    assert.equal(result.netPrice, 144000 - 24992 - expected);
  }
});

test('a manual per-gram price overrides the estimated 2026 tobacco price', () => {
  const product = purchaseForm('tobacco', 2026);
  product.fill('quantity', 50);
  assert.equal(product.result().missingPrice, false);
  assert.equal(product.result().price, 1619 * 12);
  assert.equal(product.field('taxes'),undefined);
  product.fill('unit-price', '0,4');
  assert.equal(product.result().price,24000);
  assert.equal(product.result().excise, 8112);
});

test('wine and cigarette quantities use dated prices to estimate VAT', () => {
  for (const [key, cost, rate] of [['wine', 8 / 0.75, 2.96], ['cigarettes', 5.18, 2.01]]) {
    const product = purchaseForm(key, 2026);
    product.fill('quantity', 10);
    const result = product.result();
    const packsOrLitres = 120;
    const estimate = key === 'wine' ? packsOrLitres * rate : Math.max(3.248 * packsOrLitres, packsOrLitres * (rate + cost * 0.25));
    assert.equal(result.excise, Math.round(estimate * 100));
    assert.equal(result.price, Math.round(120 * cost * 100));
    assert.equal(result.estimatedTax, 'vat');
  }
});

test('petrol, purchases and services show just the full and net annual prices', () => {
  for (const [key, field, amount, gross, net] of [
    ['petrol', 'price', 350, '4 200,00 €', '≈ 2 098,74 €'],
    ['electricity', 'service-price', 40, '480,00 €', '396,69 €'],
    ['other', 'price', 12.10, '145,20 €', '120,00 €'],
  ]) {
    const form = purchaseForm(key, 2026);
    form.fill(field, amount);
    const row = form.summary();
    const pairs = Array.from(row.amounts, ([name, value]) => [name, value.replace(/\s/gu, ' ')]);
    assert.deepEqual(pairs, [['Kaina su mokesčiais', gross], ['Kaina be mokesčių', net]]);
    assert.equal(row.note, '');
    assert.ok(!('taxes' in row));
  }
});

test('annual diesel cost excludes both excise and VAT from the net price', () => {
  const purchase = purchaseForm('diesel', 2026);
  purchase.fill('price','100');
  purchase.fill('unit-price','2,00');
  const item = purchase.result();
  assert.equal(item.quantity, 600);
  assert.equal(item.price, 120000);
  assert.equal(item.vat, 20826);
  assert.equal(item.excise, 32715);
  assert.equal(item.netPrice, 66459);
  assert.equal(item.netPrice + item.excise + item.vat, item.price);
  assert.ok(!('exciseFree' in item));
});

test('finishing and reopening a purchase preserves the edited price and unrounded quantity', () => {
  const purchase = purchaseForm('', 2027, 'diesel');
  purchase.fill('price',100);
  purchase.fill('unit-price',2);
  assert.equal(purchase.result().monthly.quantity,50);
  purchase.fill('price',80);
  assert.equal(purchase.result().monthly.quantity,40);
  assert.equal(purchase.result().price, 96000);
  purchase.fill('price','89,19');
  purchase.fill('unit-price','2,111');
  const before = purchase.result();
  for (let i=0;i<5;i++) {
    purchase.field('finish').dispatchEvent({type:'click'});
    assert.ok(!purchase.list.children[0].open);
    assert.ok(purchase.field('line').focused);
    toggleLine(purchase);
    assert.equal(purchase.field('price').value,'89,19');
    assert.deepEqual(purchase.result(), before);
  }
});

test('gas requires a consistent monthly amount, quantity and unit price', () => {
  const gas = purchaseForm('homeGas', 2026);
  gas.fill('service-price',40);
  gas.choose('gas-unit','MWh');
  gas.fill('gas-fixed',0);
  gas.fill('unit-price',80);
  const item = gas.result();
  assert.equal(item.quantity,6);
  assert.equal(item.excise,300);
  assert.equal(item.netPrice,39369);
  gas.fill('gas-quantity',1);
  assert.throws(gas.result, error => error.field === 'purchase-1-unit-price');
});

test('drinks with a reference price calculate both taxes without entering a second amount', () => {
  const drink = purchaseForm('sweetHigh', 2026);
  drink.fill('quantity','1,5');
  const row = drink.result();
  assert.equal(row.price,3060);
  assert.ok(row.excise && row.vat);
  assert.equal(row.netPrice, row.price - row.excise - row.vat);
  assert.equal(row.estimatedTax, 'vat');
});

test('shortcuts isolate categories, preselect the right fuel and ignore unfinished blank rows', () => {
  const keys=['beer','beerReduced','lightWine','wine','intermediate','spirits','cigarettes','heated','liquid','tobacco',
    'petrol','diesel','homeGas','gas','sweetLight','sweetHigh','publicTransport'];
  for (const [preset, available] of Object.entries({
    beer:['beer','lightWine','wine','spirits'],
    cigarettes:['cigarettes','heated','liquid','tobacco'],
    petrol:[], diesel:[], gas:[], homeGas:[],
    '':['sweetLight','sweetHigh','publicTransport'],
  })) {
    const row = purchaseForm('',2026,preset);
    const visible = keys.filter(key=>row.field('kind-'+key));
    assert.deepEqual(visible.sort(),available.sort());
    assert.deepEqual(visible.filter(key=>row.field('kind-'+key).checked),preset && visible.length ? [preset] : []);
    for (const removed of ['product','by-amount','by-quantity','known-price','known-quantity']) {
      assert.equal(row.field(removed),undefined);
    }
    assert.equal(row.entered().length,0);
    if (['petrol','diesel','gas','beer','cigarettes'].includes(preset)) {
      row.field('unit-price').dispatchEvent({type:'focus'});
      assert.equal(row.entered().length,0);
      row.fill('unit-price','2,01');
      assert.throws(row.entered, /required/);
    }
    if (['petrol','diesel','gas'].includes(preset)) {
      row.fill('price','100');
      assert.equal(row.entered().length,1);
      assert.equal(row.entered()[0].key,preset);
      assert.ok(row.entered()[0].excise>0);
    }
  }
});

test('a 15 euro gas bill includes the monthly service charge in VAT but excludes it from volume',()=>{
  const gas=purchaseForm('',2026,'homeGas');
  assert.equal(gas.entered().length,0);
  gas.fill('service-price','15');
  const first=gas.result();
  assert.ok(Math.abs(first.quantity-(15-1.17)/0.91*0.0105*12)<1e-8);
  assert.deepEqual([first.price,first.vat,first.excise,first.netPrice],[18000,3124,96,14780]);
  assert.match(gas.field('price-example-amount').textContent,/15,2 m³/);
  assert.match(gas.field('price-example-basis').textContent,/0,91.*1,17/);
  gas.field('unit-price').dispatchEvent({type:'focus'});
  assert.equal(gas.field('unit-price').value,'0,91');
  assert.deepEqual(gas.result(),first);
  gas.fill('service-price','30');
  assert.equal(gas.field('unit-price').value,'0,67');
  assert.ok(Math.abs(gas.result().quantity-(30-3.99)/0.67*0.0105*12)<1e-8);
  gas.fill('service-price','1,17');
  assert.equal(gas.result().excise,0);
  gas.fill('service-price','1,16');
  assert.throws(gas.result,error=>error.field==='purchase-1-service-price');
});

test('gas tariffs can be overridden and units changed without changing the amount owed',()=>{
  const gas=purchaseForm('',2026,'homeGas');
  gas.fill('service-price','15');
  gas.choose('gas-plan','1');
  assert.ok(Math.abs(gas.result().quantity-(15-3.99)/0.67*0.0105*12)<1e-8);
  gas.fill('unit-price','0,55');
  gas.fill('gas-fixed','4');
  assert.equal(gas.result().excise,126);
  gas.fill('gas-quantity','20');
  gas.choose('gas-unit','MWh');
  assert.equal(gas.field('gas-quantity').value,'0,21');
  assert.equal(gas.result().excise,126);
  gas.choose('gas-unit','m³');
  assert.equal(gas.result().excise,126);
  gas.fill('gas-quantity','21');
  assert.throws(gas.result,error=>error.field==='purchase-1-unit-price');
});

test('quantity alone gives a full estimated gas bill, charging the fixed fee only once a month',()=>{
  const gas=purchaseForm('',2026,'homeGas');
  for(const [q,fee,rate] of [[25,1.17,0.91],[26,3.99,0.67],[2000,3.99,0.64]]){
    gas.fill('gas-quantity',q);
    const item=gas.result();
    assert.equal(item.price,Math.round((fee+q*rate)*1200));
    assert.equal(item.excise,Math.round(q*0.0105*12*50));
    assert.equal(item.estimatedTax,'vat');
    assert.match(gas.field('price-example-amount').textContent,/€/);
  }
});

test('taxes update without a second monthly summary or a receipt checkbox', () => {
  const f = purchaseForm('diesel',2026);
  assert.equal(f.field('taxes'),undefined);
  assert.equal(f.field('included'),undefined);
  f.fill('price','100');
  f.fill('unit-price','2');
  const first = f.result();
  assert.equal(first.price-first.netPrice,53541);
  f.fill('unit-price','2,10');
  assert.notEqual(f.result().netPrice,first.netPrice);
  const c = purchaseForm('',2027,'cigarettes');
  assert.equal(c.field('quantity').placeholder,'Pvz., 10');
  assert.equal(c.field('quantity').value,'');
  assert.equal(c.entered().length,0);
  c.fill('quantity','10');
  assert.equal(c.result().price,65640);
  assert.equal(c.field('taxes'),undefined);
});

test('changing drinks keeps litres, resets unrelated values and Enter closes just that row', () => {
  const f = purchaseForm('',2027,'beer');
  f.fill('quantity','9');
  assert.equal(f.result().key,'beer');
  f.chooseKind('wine');
  assert.equal(f.field('strength'),undefined);
  assert.equal(f.field('quantity').value,'9');
  assert.equal(f.entered().length,1);
  f.fill('quantity','4');
  f.fill('unit-price','12');
  const row = f.list.children[0];
  row.dispatchEvent({type:'keydown',key:'Enter',target:f.field('quantity'),preventDefault(){}});
  assert.equal(row.open,false);
  assert.deepEqual(lineValues(f),['Vynas > 8,5 %','4 l','48,00 €']);
  f.editor.add('beer');
  assert.equal(f.list.find('purchase-2-kind-beer').checked,true);
  assert.equal(f.field('kind-wine').checked,true);
  assert.equal(f.entered().length,1);
  toggleLine(f);
  assert.equal(f.field('unit-price').value,'12');
  f.chooseKind('spirits');
  assert.equal(f.field('unit-price').value,'');
  assert.equal(f.field('strength').value,'40');
});

test('2027 petrol, diesel and LPG use the statutory January schedule and respect entered prices', () => {
  for (const [key,excise] of [['petrol',35160],['diesel',37860],['gas',14536]]) {
    const f = purchaseForm(key,2027);
    f.fill('price','100');
    f.fill('unit-price','2');
    const r = f.result();
    assert.equal(r.quantity,600);
    assert.deepEqual([r.price,r.vat,r.excise,r.netPrice],[120000,20826,excise,120000-20826-excise]);
  }
  const gas = purchaseForm('gas',2026);
  gas.fill('price',100);
  gas.fill('unit-price',2);
  gas.setYear(2027);
  assert.equal(gas.result().monthly.quantity,50);
  assert.equal(gas.result().excise,14536);
});

test('2027 annual soda excise is six months at each rate and alcohol uses the new tariff', () => {
  for (const [key,strength,expected] of [
    ['sweetLight',null,1284],['sweetHigh',null,3660],['beer',5,8910],['beerReduced',5,4455],
    ['lightWine',null,20760],['wine',null,41520],['intermediate',null,54840],['spirits',40,169440],
  ]) {
    const f = purchaseForm(key,2027);
    f.fill('quantity','10');
    f.fill('unit-price','20');
    if (strength) f.fill('strength',strength);
    if (key==='intermediate') assert.equal(f.field('strength'),undefined);
    assert.equal(f.result().excise,expected,key);
    assert.equal(f.result().netPrice+f.result().vat+f.result().excise,240000);
  }
});

test('2027 tobacco rates cover both pack price branches and non-cigarette units', ()=>{
  for(const [key,price,expected] of [['cigarettes',5,4229],['cigarettes',6,4416],['liquid',6,4692],['tobacco',1,178],['heated',1,136]]) {
    const f=purchaseForm(key,2027);
    f.fill('quantity',1);
    f.fill('unit-price',price);
    assert.equal(f.result().excise,expected,key);
  }
});

test('gas tariffs and projected retail examples use the same source in the editor and methodology', ()=>{
  const gas=purchaseForm('homeGas',2027);
  gas.fill('service-price',15);
  assert.ok(Math.abs(gas.result().quantity-(15-1.17)/1.29*0.0105*12)<1e-8);
  assert.equal(gas.result().excise,68);
  assert.match(gas.field('price-example-amount').textContent,/10,72 m³/);
  assert.match(gas.methods(),/1,29.*1,01.*0,97/);
  gas.fill('service-price',40);
  assert.ok(Math.abs(gas.result().quantity-(40-3.99)/1.01*0.0105*12)<1e-8);
  gas.choose('gas-plan','2');
  assert.ok(Math.abs(gas.result().quantity-(40-3.99)/0.97*0.0105*12)<1e-8);
  const c = purchaseForm('cigarettes',2027);
  c.fill('quantity',1);
  assert.equal(c.result().price,12*547);
  const beer=purchaseForm('beer',2027);
  beer.fill('quantity',1);
  assert.equal(beer.result().price,12*330);
  assert.equal(beer.result().excise,891);
});

test('every 2027 excise product has a working editable price, even when only the amount or quantity is supplied', () => {
  const fuels = ['petrol','diesel','gas'];
  for(const key of [...fuels,'beer','beerReduced','lightWine','wine','intermediate','spirits',
    'sweetLight','sweetHigh','cigarettes','heated','liquid','tobacco']) {
    const f = purchaseForm(key,2027);
    const unit = f.field('unit-price');
    assert.match(unit.placeholder,/^\d+(?:,\d+)?$/, key);
    assert.equal(f.entered().length,0,key);
    assert.equal(f.field('included'),undefined);
    assert.equal(f.field('taxes'),undefined);
    if (fuels.includes(key)) f.fill('price','100');
    else f.fill('quantity', key === 'heated' ? '85' : '9');
    const row = f.result();
    assert.ok(row.price>0 && row.vat>0 && row.excise>0 && row.netPrice>0,key);
    assert.equal(row.vat+row.excise+row.netPrice,row.price,key);
    if(key === 'heated') assert.deepEqual([unit.placeholder,row.price],['0,285',29070]);
    if(key === 'liquid') assert.deepEqual([unit.placeholder,row.price],['5,10',55080]);
    unit.dispatchEvent({type:'focus'});
    assert.equal(f.result().netPrice,row.netPrice,key);
    f.fill('unit-price',fuels.includes(key)?'3':'30');
    assert.notEqual(f.result().netPrice,row.netPrice,key);
    f.fill('unit-price','');
    assert.equal(f.result().netPrice,row.netPrice,key);
  }
});

test('development notice occurs once, inside the methodology rather than the result card', () => {
  const page = read('index.html');
  const notice = 'Preliminarus rezultatas. Skaičiuoklę dar tobuliname.';
  const method = page.indexOf('<details class="method" id="metodika">');
  assert.ok(method > 0);
  assert.equal(page.split(notice).length,2);
  assert.ok(page.indexOf(notice) > method && page.indexOf(notice) < page.indexOf('id="tavo-skaiciavimas"'));
});

test('one 10 ml bottle per month uses a single VAT-inclusive price and an excise per millilitre', () => {
  const f = purchaseForm('liquid',2027);
  const label = f.field('unit-price').parentElement.parentElement.children[0];
  assert.equal(label.textContent,'1 ml kaina (įvertis)');
  f.fill('quantity','10');
  const item = f.result();
  assert.equal(item.monthly.price,51);
  assert.equal(item.estimatedTax,'vat');
  assert.deepEqual([item.price,item.excise,item.vat,item.netPrice],[61200,46920,10621,3659]);
  const note = f.methods().replace(/\s/gu,' ');
  assert.match(note,/prognoze.*10 ml buteliukas.*51,00 € \(5,10 €\/ml\).*1,56 € iki 3,91 €.*39,10 € akcizo ir 8,85 € PVM.*3,05 €/);
  f.fill('unit-price','5,50');
  assert.equal(label.textContent,'1 ml kaina');
  assert.equal(f.result().monthly.price,55);
  assert.equal(f.result().excise,item.excise);
  f.fill('unit-price','');
  assert.equal(label.textContent,'1 ml kaina (įvertis)');
  assert.equal(f.result().price,item.price);
});

test('2026 liquid uses an estimated bottle price, with VAT and excise counted once', () => {
  const f = purchaseForm('', 2026, 'cigarettes');
  f.chooseKind('liquid');
  assert.equal(f.field('unit-price').placeholder, '2,40');
  f.fill('quantity', '10');
  const { price, vat, excise, netPrice } = f.result();
  assert.deepEqual([price, vat, excise, netPrice], [28800, 4998, 18720, 5082]);
  const method = f.methods().replace(/\s+/gu, ' ');
  assert.match(method, /10 ml buteliukas už maždaug 24,00 €.*1,56 €\/ml.*15,60 € akcizo ir 4,17 € PVM.*4,23 €/);
  assert.doesNotMatch(method, /2027 m\.|51,00 €|5,10 €\/ml/);
  f.fill('unit-price', '2,50');
  assert.equal(f.result().price, 30000);
  assert.equal(f.result().excise, excise);
});

test('quick alcohol choice uses suggested 2026 strength and price, with editable values', () => {
  const f = purchaseForm('', 2026, 'beer');
  f.fill('quantity', 1);
  assert.equal(f.result().price, 3816);
  assert.equal(f.result().excise, 764);
  f.fill('strength','6,5');
  f.fill('unit-price','4');
  assert.equal(f.result().price, 4800);
  assert.equal(f.result().excise, 994);
  f.chooseKind('spirits');
  assert.equal(f.field('strength').value,'40');
  assert.equal(f.result().price, 28080);
  assert.equal(f.result().excise, 15024);
  const detailed = purchaseForm('intermediate', 2026);
  detailed.fill('quantity', 1);
  assert.equal(detailed.field('strength').value, '14,5');
  assert.equal(detailed.result().excise, 4380);
});

test('the 2026 automotive LPG shortcut converts euros to litres and then kilograms', () => {
  const f = purchaseForm('', 2026, 'gas');
  assert.equal(f.field('unit-price').placeholder, '0,82');
  f.fill('price','82');
  const { price, quantity, excise, vat, netPrice } = f.result();
  assert.equal(quantity, 1200);
  assert.equal(excise, Math.round(1200 * .53 * .3709 * 100));
  assert.equal(vat, Math.round(98400 * 21 / 121));
  assert.equal(netPrice + excise + vat, price);
});
