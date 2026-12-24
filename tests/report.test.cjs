const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const pdfSource = fs.readFileSync(path.join(__dirname, '..', 'docs', 'report-pdf.js'), 'utf8');
const source = fs.readFileSync(path.join(__dirname, '..', 'docs', 'report.js'), 'utf8');
const sharingSource = fs.readFileSync(path.join(__dirname, '..', 'docs', 'sharing.js'), 'utf8');

class Element {
  constructor(tag, document) {
    this.tag = tag;
    this.document = document;
    this.children = [];
    this.events = new Map();
    this.attributes = new Map();
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
    };
  }
  append(...nodes) {
    nodes.forEach((node) => { node.parent = this; });
    this.children.push(...nodes);
  }
  remove() {
    this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  setAttribute(name, value) {
    this.attributes.set(name, value);
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  addEventListener(name, handler) {
    const handlers = this.events.get(name) ?? [];
    this.events.set(name, [...handlers, handler]);
  }
  dispatchEvent(event) {
    return Promise.all((this.events.get(event.type) ?? []).map((handler) => handler(event)));
  }
  click() {
    return this.dispatchEvent({ type: 'click' });
  }
  showModal() {
    this.setAttribute('open', '');
  }
  close() {
    return this.dispatchEvent({ type: 'close' });
  }
  focus() {
    this.document.activeElement = this;
  }
  select() {
    this.selected = true;
  }
  cloneNode() {
    const copy = new Element(this.tag, this.document);
    copy.className = this.className;
    copy.innerHTML = this.innerHTML;
    return copy;
  }
  find(predicate) {
    if (predicate(this)) return this;
    for (const child of this.children) {
      const found = child.find(predicate);
      if (found) return found;
    }
  }
}

function setup(navigator = {}) {
  const images = [];
  const document = {
    createElement(tag) {
      const element = new Element(tag, document);
      if (tag === 'canvas') {
        let crop;
        element.getContext = () => ({
          clearRect() {},
          fillText() {},
          measureText(char) { return { width: char === ' ' ? 19 : 32 }; },
          getImageData() { return { data: new Uint8ClampedArray(96 * 96 * 4).fill(255) }; },
          drawImage(image, x, y) { crop = Buffer.from(image.src + ' ' + x + ',' + y).toString('base64'); },
        });
        element.toDataURL = () => 'data:image/jpeg;base64,' + crop;
      }
      return element;
    },
    getElementById(id) { return document.head.find((element) => element.id === id); },
    querySelector() { return { href: 'https://example.org/' }; },
    execCommand() { return false; },
  };
  document.head = document.createElement('head');
  document.body = document.createElement('body');
  let printCalls = 0;
  const window = {
    setTimeout() {},
    clearTimeout() {},
    print() { printCalls += 1; },
    Image: class {
      constructor() {
        this.naturalWidth = 1536;
        this.naturalHeight = 1024;
        images.push(this);
      }
    },
  };
  const files = [];
  class FileUrl extends URL {
    static createObjectURL(file) {
      files.push(file);
      return file.type === 'application/pdf' ? 'blob:test/pdf' : 'blob:test/report';
    }
  }
  vm.runInNewContext(sharingSource + '\n' + pdfSource + '\n' + source, { document, window, navigator, URL: FileUrl, Blob, Event, atob, btoa });
  return { document, window, report: window.taxReport, files, images, printCalls: () => printCalls };
}

const data = {
  year: 2025,
  example: true,
  mode: 'Privati informacija <script>alert(1)</script>',
  total: '100,00 €',
  rows: [['GPM', '67,50 €'], ['VSD', '32,40 €'], ['PSD', '0,10 €']],
  budget: {
    title: 'Kaip pasiskirstys tavo mokesčiai 2027 metais?', basis: 'Paskirstoma mokesčių suma – 67,50 €.',
    insurance: 'Draudimo įmokos – 32,50 €.', method: 'Valstybės biudžeto proporcijos, 2026 m. sausis–rugsėjis.', url: 'https://example.org/biudzetas',
    rows: [['Gynyba', '8,23 €']],
  },
  comparison: {
    basis: 'Metinė suma',
    total: '100,00 €',
    items: [
      { label: 'Pienas', price: '1,22 €', source: 'Duomenys', url: 'https://example.com/?a=1&b=2', date: '2025 m.', quantity: '82 l' },
      { label: 'iPhone 17', price: '989,00 €', source: 'Duomenys', url: 'https://example.com/phone', date: '2025-09-13', quantity: '0 vnt.' },
      { label: 'Kita prekė', price: '2,00 €', source: 'Kitas šaltinis', url: 'javascript:alert(99)', date: '2025 m.', quantity: '50 vnt.' },
    ],
  },
  notes: ['Nepublikuojama pirkinių informacija.'],
  url: 'https://example.org/path?value=secret#private',
};

test('report dialog provides direct PDF and HTML downloads separately from print', async () => {
  const { document, report, files, images, printCalls } = setup();
  report.open({ ...data, comparison: { ...data.comparison, priceChecked: '2026-11-19' } });
  const dialog = document.body.find((element) => element.tag === 'dialog');
  assert.equal(dialog.attributes.get('open'), '');
  assert.equal(dialog.attributes.get('aria-label'), 'Išsami mokesčių ataskaita');
  assert.equal(dialog.find(element => element.textContent === 'Ataskaitos peržiūra'), undefined);
  assert.equal(dialog.find(element => element.id === 'full-report').checked, true);
  assert.ok(dialog.find(element => element.textContent === 'Įtraukti pirkinių palyginimus'));
  const download = dialog.find((element) => element.textContent === 'Atsisiųsti HTML');
  const pdfDownload = dialog.find(element => element.textContent === 'Atsisiųsti PDF');
  const pdfView = dialog.find(element => element.textContent === 'Atverti PDF');
  assert.equal(pdfDownload.attributes.get('aria-disabled'), 'true');
  assert.equal(pdfView.attributes.get('aria-disabled'), 'true');
  assert.equal(download.attributes.get('aria-disabled'), 'true');
  assert.equal(download.href, undefined);
  assert.equal(images.length, 2);
  const preview = dialog.find((element) => element.tag === 'article');
  assert.match(preview.innerHTML, /src="\.\/media\/palyginimai-maistas\.webp"/u);
  const comparisonDates = /Degalų duomenys|2026-11-19|2025-09-13|Kitas šaltinis|Duomenys|example\.com|Nepublikuojama pirkinių informacija|Apie skaičiavimą|secret/u;
  assert.doesNotMatch(preview.innerHTML, comparisonDates);
  assert.doesNotMatch(dialog.find((element) => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value, comparisonDates);
  images.forEach((image) => image.onload());
  await new Promise(setImmediate);
  assert.equal(download.href, 'blob:test/report');
  assert.equal(download.download, 'mano-mokesciu-ataskaita-2025.html');
  const html = await files[0].text();
  assert.equal(pdfDownload.href, 'blob:test/pdf');
  assert.equal(pdfDownload.download, 'mano-mokesciu-ataskaita-2025.pdf');
  assert.equal(pdfDownload.hidden, false);
  assert.equal(pdfView.href, pdfDownload.href);
  assert.equal(pdfView.target, '_blank');
  await pdfDownload.click();
  assert.match(dialog.find(el=>el.attributes.get('role')==='status').textContent,/Atverti PDF/);
  await pdfView.click();
  assert.match(dialog.find(el=>el.attributes.get('role')==='status').textContent,/Atsisiųsti PDF/);
  assert.equal(printCalls(), 0);
  assert.equal(files[1].type, 'application/pdf');
  const pdf = Buffer.from(await files[1].arrayBuffer());
  const embedded = html.match(/href="data:application\/pdf;base64,([^"]+)"/)[1];
  assert.ok(pdf.equals(Buffer.from(embedded, 'base64')));
  assert.match(html, /id="print">Spausdinti</);
  assert.doesNotMatch(html, /Spausdinti arba išsaugoti PDF|<script\s+src=/);
  assert.equal(pdf.toString('latin1').match(/\/Filter \/DCTDecode/g).length, 2);
  assert.ok(pdf.includes('https://example.org/#metodika'));
  assert.ok(!pdf.includes('value=secret') && !pdf.includes('javascript:alert'));
  assert.doesNotMatch(html, comparisonDates);
  assert.match(html, /Mokesčių ataskaita|mokesčių ataskaita/u);
  assert.match(html, /Kaip pasiskirstys tavo mokesčiai 2027 metais/u);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/u);
  assert.match(html, /href="https:\/\/example.org\/#metodika"/u);
  assert.doesNotMatch(html, /href="javascript:/u);
  assert.match(html, /img-src data:/u);
  const photoSources = Array.from(html.matchAll(/src="data:image\/jpeg;base64,([^"]+)"/gu), (match) => Buffer.from(match[1], 'base64').toString());
  assert.deepEqual(photoSources, [
    './media/palyginimai-maistas.webp 0,512',
    './media/palyginimai-paslaugos.webp 0,512',
  ]);
  assert.doesNotMatch(html, /src="\.\/media\//u);
  const comparisonAt = html.indexOf('Ką galėjai nusipirkti už 100,00 €?');
  assert.ok(comparisonAt > html.indexOf('tax-report-annual-tax-heading'));
  assert.ok(comparisonAt < html.indexOf(data.budget.title));
  const footer = dialog.find((element) => element.className === 'tax-export-footer');
  assert.ok(dialog.children.indexOf(preview) < dialog.children.indexOf(footer));
  const controls = dialog.find(el => el.classes.has("tax-print-options"));
  assert.ok(dialog.children.indexOf(controls) < dialog.children.indexOf(preview));
  assert.equal(controls.find(el => el.textContent === "Atsisiųsti PDF"), pdfDownload);
  assert.ok(controls.find(el => el.textContent === "Spausdinti"));
  assert.equal(footer.find((element) => element.textContent === 'Atsisiųsti HTML'), download);
  assert.ok(footer.find((element) => element.textContent === 'Pasidalyti su draugu'));
  assert.ok(footer.find((element) => element.textContent === 'Ataskaitos tekstas kopijavimui'));
  assert.match(html, /Visi su tavimi susiję mokesčiai/u);
  assert.ok(html.indexOf('Visi su tavimi susiję mokesčiai') < html.indexOf('class="print-actions"'));

  await dialog.find((element) => element.textContent === 'Spausdinti').click();
  assert.equal(printCalls(), 1);
  assert.equal(document.body.classes.has('tax-export-printing'), true);
  const printCopy = document.body.find((element) => element.classes.has('tax-report-print-copy'));
  assert.match(printCopy.innerHTML, /src="data:image\/jpeg;base64,/u);
  assert.doesNotMatch(printCopy.innerHTML, comparisonDates);
  const text = dialog.find(element => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  assert.ok(text.includes('arba Kita prekė'));
  for (const output of [text, preview.innerHTML, printCopy.innerHTML, html]) {
    assert.doesNotMatch(output, /krepš|krepselis|tax-report-basket|Kiekių nesudėk/iu);
    const order = [...data.comparison.items.map(item => item.label), data.budget.title];
    const positions = order.map(label => output.indexOf(label));
    assert.ok(positions.every((p, i) => p > (i ? positions[i - 1] : -1)));
  }
  for (const markup of [preview.innerHTML, printCopy.innerHTML, html]) {
    assert.doesNotMatch(markup,/tax-report-example|tax-report-choice-note/u);
    assert.ok(markup.includes('<span class="choice-or">arba </span>50 vnt.'));
    assert.ok(!markup.includes('<span class="choice-or">arba </span>0 vnt.'));
  }
  await dialog.close();
  assert.equal(document.body.classes.has('tax-export-printing'), false);
  assert.equal(document.body.children.length, 0);
});

test('individual comparisons retain their share links and open sharing from the preview', async () => {
  const { document, report, files } = setup();
  const url = 'https://mokesciu-kortele.artfulhippo5.chatgpt.site/v2/2026/a/milk/10000';
  const item = { ...data.comparison.items[0], id: 'milk', url, photo: null };
  const shared = [];
  report.open({ ...data, comparison: { ...data.comparison, items: [item] } }, null, id => shared.push(id));
  const dialog = document.body.find(element => element.tag === 'dialog');
  const preview = dialog.find(element => element.tag === 'article');
  assert.ok(Buffer.from(await files[1].arrayBuffer()).includes(url));
  for (const markup of [preview.innerHTML, await files[0].text()]) {
    assert.ok(markup.includes('href="' + url + '"'));
    assert.match(markup, /class="report-product-link" data-product="milk"[^>]*>Dalytis/);
  }
  await preview.dispatchEvent({
    type: 'click', preventDefault() {},
    target: { closest: selector => selector === '.report-product-link' ? { dataset: { product: item.id } } : null },
  });
  assert.deepEqual(shared, ['milk']);
});

test('printing may be blocked without preventing PDF downloads, including in the offline HTML', async () => {
  const { document, window, report, files } = setup();
  window.print = () => { throw Error('Blocked'); };
  report.open({ ...data, comparison: null });
  const dialog = document.body.find(el => el.tag === 'dialog');
  await dialog.find(el => el.textContent === 'Spausdinti').click();
  const status = dialog.find(el => el.attributes.get('role') === 'status');
  assert.match(status.textContent, /Atverk PDF/);
  assert.equal(dialog.find(el => el.textContent === 'Atsisiųsti PDF').href, 'blob:test/pdf');
  const html = await files[0].text();
  const nodes = {
    print: {}, status: {}, download: {
      getAttribute: () => html.match(/href="(data:application\/pdf;base64,[^"]+)"/)[1],
      after(view) { nodes.view = view; },
    },
  };
  const offline = { getElementById: id => nodes[id], createElement: () => ({}) };
  const urls = { createObjectURL(blob) { assert.equal(blob.size, files[1].size); return 'blob:offline'; } };
  vm.runInNewContext(html.match(/<script>([\s\S]+?)<\/script>/)[1], {
    window, document: offline, URL: urls, Blob, atob,
  });
  assert.equal(nodes.download.href, 'blob:offline');
  assert.equal(nodes.view.href, 'blob:offline');
  nodes.print.onclick();
  assert.match(nodes.status.textContent, /Atverk PDF/);
});

test('a PDF preparation error keeps print and HTML available', async () => {
  const { document, window, report, files, printCalls } = setup();
  window.taxReportPdf = () => { throw Error('Canvas blocked'); };
  report.open({ ...data, comparison: null });
  const dialog = document.body.find(el => el.tag === 'dialog');
  assert.equal(dialog.find(el => el.textContent === 'Atsisiųsti PDF').hidden, true);
  assert.equal(dialog.find(el => el.textContent === 'Atverti PDF').hidden, true);
  assert.match(dialog.find(el => el.attributes.get('role') === 'status').textContent, /PDF paruošti nepavyko/);
  assert.equal(files.length, 1);
  assert.match(await files[0].text(), /id="print">Spausdinti</);
  await dialog.find(el => el.textContent === 'Spausdinti').click();
  assert.equal(printCalls(), 1);
});

function pdfPageLines(pdf) {
  const maps = [...pdf.matchAll(/begincmap\n([\s\S]*?)endcmap/g)].map(([, body]) =>
    new Map([...body.matchAll(/<(\w{2})> <(\w{4})>/g)].map(([, code, value]) => [code, String.fromCharCode(parseInt(value, 16))])));
  return [...pdf.matchAll(/\nstream\n(BT [\s\S]*?)\nendstream/g)].map(([, page]) =>
    [...page.matchAll(/\/([RB]) [^\n]+ Td <([0-9a-f]+)> Tj ET/g)].map(([, font, encoded]) =>
      encoded.replace(/../g, code => maps[font === 'B' ? 1 : 0].get(code))));
}

test('a multipage PDF keeps Lithuanian text and every section, with the current comparison setting', async () => {
  const { document, report, files } = setup();
  const items = Array.from({length: 47}, (_, i) => ({...data.comparison.items[0], label: 'Prekė ' + (i + 1), photo: null}));
  const mode = 'ĄČĘĖĮŠŲŪŽ ąčęėįšųūž €';
  report.open({ ...data, mode, comparison: {items},
    purchases: [{name: 'Sąskaitos', amounts: [['Kaina su mokesčiais', '121 €']]}],
    institutions: {year:2027, rows:[{name:'LRT', annual:'20,59 €'}]},
  });
  const include = document.body.find(el => el.id === 'full-report');
  assert.ok(document.body.find(el => el.textContent === 'Įtraukti pirkinių palyginimus ir įstaigoms tenkančias sumas'));
  include.checked = false;
  await include.dispatchEvent({type:'change'});
  const pdfs = files.filter(file => file.type === 'application/pdf');
  assert.equal(pdfs.length, 2);
  for (const [i, file] of pdfs.entries()) {
    const pdf = Buffer.from(await file.arrayBuffer()).toString('latin1');
    assert.ok(pdf.startsWith('%PDF-1.4'));
    const xref = Number(pdf.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
    assert.equal(pdf.slice(xref, xref + 4), 'xref');
    const offsets = [...pdf.slice(xref).matchAll(/^(\d+) 00000 n /gm)];
    offsets.forEach(([_, offset], index) => assert.ok(pdf.startsWith((index + 1) + ' 0 obj\n', Number(offset))));
    const pages = Number(pdf.match(/\/Type \/Pages \/Count (\d+)/)[1]);
    assert.ok(i === 0 ? pages >= 4 : pages === 1);
    const lines = pdfPageLines(pdf).flat();
    for (const value of [mode, data.total, 'Sąskaitos', '121 €', data.budget.title, 'Gynyba', '8,23 €']) {
      assert.ok(lines.includes(value), value);
    }
    assert.equal(lines.includes('LRT'), i === 0);
    assert.equal(lines.includes('≈ 20,59 €'), i === 0);
    assert.equal(lines.some(line => line.includes('apytikslės metinės sumos')), i === 0);
    assert.deepEqual(lines.filter(line => line.startsWith('Prekė ')), i === 0 ? items.map(item => item.label) : []);
  }
});

test('all private reports show a single municipal amount and only break down the state amount', async () => {
  const {document, report, files} = setup();
  const groups = [
    { title: 'Utenos rajono savivaldybei per metus', amount: '≈ 10,00 €', basis: '', rows: [] },
    { title: 'Valstybės biudžetui per metus', amount: '≈ 45,00 €',
      basis: 'Pagal 2027 m. valstybės biudžeto planą',
      rows: Array.from({length:15}, (_, i) => ['Valstybės sritis ' + (i+1), '3,00 €', i === 1 ? 'Iš jų krašto apsaugai – 2,00 €' : '']) },
  ];
  const example = {...data, comparison:null, budget:{...data.budget, groups}};
  report.open(example);
  const dialog = document.body.find(el => el.tag === 'dialog');
  const preview = dialog.find(el => el.tag === 'article').innerHTML;
  const print = document.body.find(el => el.classes.has('tax-report-print-copy')).innerHTML;
  const text = dialog.find(el => el.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  const html = await files[0].text();
  for (const markup of [preview,print,html]) {
    const tables = [...markup.matchAll(/<table class="tax-report-allocation"[^>]*>([\s\S]+?)<\/table>/g)];
    assert.equal(tables.length,2);
    const [,local] = tables[0], [,state] = tables[1];
    assert.equal(local.match(/<tr>/g).length, 1);
    assert.ok(local.includes(groups[0].title) && local.includes(groups[0].amount));
    assert.doesNotMatch(local, /<small|<tbody|Šios sumos paskirstymas|Valstybės sritis/);
    assert.ok(state.includes(groups[1].basis));
    assert.ok(state.includes(groups[1].rows.at(-1)[0]));
  }
  const pages = pdfPageLines(Buffer.from(await files[1].arrayBuffer()).toString('latin1'));
  for (const group of groups) {
    const page = pages.find(lines => lines.includes(group.title));
    for (const phrase of [group.title,group.amount,group.basis,...group.rows.flat()].filter(Boolean)) {
      assert.ok(page.includes(phrase), phrase);
      assert.ok(text.includes(phrase), phrase);
    }
  }
  for (const output of [preview,print,html,text,pages.flat().join('\n')]) {
    assert.doesNotMatch(output,/8,23 €|2025 m. savivaldybės išlaidas/);
    assert.equal(output.split(groups[0].amount).length, 2);
    assert.equal(output.split('Šios sumos paskirstymas').length, 2);
    assert.ok(output.indexOf(groups[1].amount) < output.indexOf('Šios sumos paskirstymas'));
  }
  await dialog.close();
  report.openShare(example);
  const summary = document.body.find(el => el.tag === 'textarea').value;
  assert.doesNotMatch(summary,/Utenos|Šios sumos paskirstymas|Savivaldybės sritis/);
});

test('report remains downloadable when a sheet fails to load', async () => {
  const { document, report, files, images } = setup();
  report.open(data);
  images[0].onerror();
  images[1].onload();
  await new Promise(setImmediate);
  const html = await files[0].text();
  assert.match(html, /Dalies iliustracijų nepavyko įkelti/u);
  assert.match(html, /Pienas/u);
  assert.match(html, /iPhone 17/u);
  assert.equal(Array.from(html.matchAll(/src="data:image\/jpeg;base64,/gu)).length, 1);
  const status = document.body.find((element) => element.attributes.get('role') === 'status');
  assert.match(status.textContent, /bus visi palyginimų skaičiai/u);
});

test('additional comparison illustration sheets are available in the full report', async () => {
  const { report, files, images } = setup();
  const comparison = {
    ...data.comparison,
    items: [
      { ...data.comparison.items[0], label: 'Skalbyklė', photo: 9 },
      { ...data.comparison.items[0], label: 'Internetas', photo: 13 },
      { ...data.comparison.items[1], photo: 16 },
      { ...data.comparison.items[1], photo: 22 },
      { ...data.comparison.items[1], photo: 27 },
      { ...data.comparison.items[1], photo: 31 },
      { ...data.comparison.items[1], photo: 35 },
      { ...data.comparison.items[1], photo: 36 },
      { ...data.comparison.items[1], photo: 42 },
      { ...data.comparison.items[1], photo: 47 },
      { ...data.comparison.items[1], label: 'Avokadas', photo: 48 },
      { ...data.comparison.items[1], photo: 49 },
    ],
  };
  report.open({ ...data, comparison });
  assert.deepEqual(images.map((image) => image.src), [
    './media/palyginimai-kasdiena.webp', './media/palyginimai-namai.webp',
    './media/palyginimai-maisto-prekes.webp', './media/palyginimai-laisvalaikis.webp', './media/palyginimai-technika.webp', './media/palyginimai-keliones.webp', './media/palyginimai-papildomi.webp',
    './media/palyginimai-seima.webp', './media/palyginimai-buitis.webp', './media/palyginimai-gyvenimas.webp', './media/palyginimai-avokadas.webp',
  ]);
  images.forEach((image) => image.onload());
  await new Promise(setImmediate);
  const html = await files[0].text();
  assert.match(html, /Skalbyklė/u);
  assert.match(html, /Internetas/u);
  assert.equal(Array.from(html.matchAll(/src="data:image\/jpeg;base64,/gu)).length, 11);
});

test('the same two annual prices appear in preview, download, print and text', async () => {
  const { document, report, files } = setup();
  const purchases = fs.readFileSync(path.join(__dirname, '..', 'docs', 'purchases.js'), 'utf8');
  const row = vm.runInNewContext(require('./fixtures/fuel-week.cjs')() + '\n' + purchases + '\npurchaseResultRow', { window: {} });
  report.open({
    ...data,
    comparison: null,
    purchases: [
      row({ name: 'Bešvinis benzinas', price: 420000, netPrice: 206356, estimatedTax: 'excise' }),
      row({ name: 'Vynas', price: null, netPrice: null }),
      row({ name: 'Buitinė elektra', price: 48000, netPrice: 39669, vatOnly: true }),
    ],
  });
  const dialog = document.body.find((element) => element.tag === 'dialog');
  await dialog.find((element) => element.textContent === 'Spausdinti').click();
  const preview = dialog.find((element) => element.tag === 'article');
  const printCopy = document.body.find((element) => element.classes.has('tax-report-print-copy'));
  for (const html of [preview.innerHTML, await files[0].text(), printCopy.innerHTML]) {
    const groups = Array.from(html.matchAll(/<dl class="tax-report-purchase-amounts">([\s\S]*?)<\/dl>/gu), m => m[1]);
    assert.equal(groups.length, 3);
    for (const group of groups) {
      assert.deepEqual(Array.from(group.matchAll(/<dt>(.*?)<\/dt>/gu), m => m[1]), ['Kaina su mokesčiais', 'Kaina be mokesčių']);
    }
    assert.match(groups[0], /<dd>4\s200,00\s€<\/dd>.*<dd>≈ 2\s063,56\s€<\/dd>/u);
    assert.match(groups[1], /<dd>Kaina neįvesta<\/dd>.*<dd>Neapskaičiuota<\/dd>/u);
    assert.match(html, /Pirkimo kaina nenurodyta\./u);
    assert.match(groups[2], /<dd>480,00\s€<\/dd>.*<dd>396,69\s€<\/dd>/u);
    assert.doesNotMatch(html, /be akcizo|be PVM|sutaupytum|<p>undefined<\/p>/iu);
  }
  const text = dialog.find((element) => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  assert.match(text, /Bešvinis benzinas\nKaina su mokesčiais · 4\s200,00\s€\nKaina be mokesčių · ≈ 2\s063,56\s€\nVynas/u);
  assert.doesNotMatch(text, /be akcizo|be PVM|sutaupytum/iu);
});

test('one annual total follows all purchases in preview, download, print and copied text', async () => {
  const { document, report, files } = setup();
  const source = fs.readFileSync(path.join(__dirname, '..', 'docs', 'purchases.js'), 'utf8');
  const {purchaseResultRow, purchaseTotalRow} = vm.runInNewContext(require('./fixtures/fuel-week.cjs')() + '\n' + source +
    '\n({purchaseResultRow, purchaseTotalRow})', {window: {}});
  const items = [
    {name: 'Bešvinis benzinas', price: 420000, netPrice: 206356, estimatedTax: 'excise'},
    {name: 'Pirkiniai ir namų sąskaitos', price: 600000, netPrice: 495868},
  ];
  report.open({...data, comparison: null, purchases: items.map(purchaseResultRow), purchaseTotal: purchaseTotalRow(items)});
  const dialog = document.body.find(el => el.tag === 'dialog');
  await dialog.find(el => el.textContent === 'Spausdinti').click();
  const preview = dialog.find(el => el.tag === 'article');
  const printCopy = document.body.find(el => el.classes.has('tax-report-print-copy'));
  const text = dialog.find(el => el.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  for (const output of [preview.innerHTML, await files[0].text(), printCopy.innerHTML, text]) {
    assert.equal(output.split('Iš viso per metus').length, 2);
    const visible = output.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ');
    assert.match(visible, /Bešvinis benzinas.*Pirkiniai ir namų sąskaitos.*Iš viso per metus Pilna pirkinių kaina (?:· )?10 200,00 € Kaina be mokesčių (?:· )?≈ 7 022,24 € Mokesčiai už pirkinius per metus (?:· )?≈ 3 177,76 €/u);
    assert.equal(visible.split("Mokesčiai už pirkinius per metus").length, 2);
  }
});

test('preview, print, HTML and copy show the current budget without rendering obsolete data', async () => {
  const { document, report, files } = setup();
  report.open({ ...data, comparison: null, spendingYear: 2024, yearContext: 'Biudžeto priėmimas',
    annualIncome: [['Atlyginimas į rankas per metus','13 200 €']],
    spendingGroups: [{ name: 'Sena sritis', amount: '20,00 €', rows: [['Senas papunktis', '20,00 €']] }] });
  const dialog = document.body.find(element => element.tag === 'dialog');
  const preview = dialog.find(element => element.tag === 'article');
  const printCopy = document.body.find(element => element.classes.has('tax-report-print-copy'));
  const text = dialog.find(element => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  for (const output of [preview.innerHTML, printCopy.innerHTML, text, await files[0].text()]) {
    assert.doesNotMatch(output, /2026 m. sausis–rugsėjis|Biudžeto priėmimas|Atlyginimas į rankas per metus|13 200 €|Paskirstoma mokesčių suma|Draudimo įmokos|Apie skaičiavimą/u);
    assert.match(output, /Kaip skaičiuojame\?/u);
    assert.match(output, /8,23 €/u);
    assert.doesNotMatch(output, /Senas papunktis|2024 m\.|Išlaidų papunkčiai/u);
  }
});

test('all reports show estimated personal amounts within the state share and keep LRT first', async () => {
  const { document, report, files } = setup();
  report.open({
    ...data, comparison: null,
    institutions: {
      year: 2027,
      rows: [
        { name: 'LRT', used: '79 642 000 €', annual: '20,59 €', source: 'Projekto priedas', url: 'https://example.org/lrt' },
        { name: 'Bendrasis pagalbos centras (112)', annual: '3,04 €' },
      ],
    },
  });
  const dialog = document.body.find((element) => element.tag === 'dialog');
  const preview = dialog.find((element) => element.tag === 'article');
  const printCopy = document.body.find((element) => element.classes.has('tax-report-print-copy'));
  const text = dialog.find((element) => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  const pdf = pdfPageLines(Buffer.from(await files[1].arrayBuffer()).toString('latin1')).flat().join('\n');
  assert.ok(dialog.find(el => el.textContent === 'Įtraukti įstaigoms tenkančias sumas'));
  for (const output of [preview.innerHTML, printCopy.innerHTML, await files[0].text(), text, pdf]) {
    assert.match(output, /Preliminarus skaičiavimas pagal įvestus duomenis/u);
    assert.match(output, /LRT ir kitų įstaigų išlaikymui skiriama tavo dalis/u);
    assert.equal(output.split('Šios apytikslės metinės sumos jau įskaičiuotos į valstybės biudžetui tenkančią dalį.').length, 2);
    assert.match(output, /LRT[\s\S]+≈ 20,59 €[\s\S]+Bendrasis pagalbos centras \(112\)[\s\S]+≈ 3,04 €/u);
    assert.ok(output.indexOf(data.budget.title) < output.indexOf('≈ 20,59 €'));
    assert.doesNotMatch(output, /vienam gyventojui|per mėnesį|79 642 000 €|example.org\/lrt|Projekto priedas/u);
  }
  assert.match(text, /LRT · ≈ 20,59 €/u);
});

test('full reports keep tax totals and omit the PSD purpose section', async () => {
  const { document, report, files } = setup();
  report.open({ ...data, comparison: null });
  const dialog = document.body.find((element) => element.tag === 'dialog');
  const preview = dialog.find((element) => element.tag === 'article');
  const printCopy = document.body.find((element) => element.classes.has('tax-report-print-copy'));
  for (const html of [preview.innerHTML, printCopy.innerHTML, await files[0].text()]) {
    assert.match(html, /<th scope="row">GPM<\/th><td>67,50 €<\/td>/u);
    assert.match(html, /<th scope="row">VSD<\/th><td>32,40 €<\/td>/u);
    assert.match(html, /<th scope="row">PSD<\/th><td>0,10 €<\/td>/u);
    assert.doesNotMatch(html, /PSD įmokos paskirtis|Į bendrą sumą įskaičiuota PSD įmoka|Draudimo paskirtis/u);
  }
  const text = dialog.find((element) => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  assert.match(text, /PSD · 0,10 €/u);
  assert.doesNotMatch(text, /PSD įmokos paskirtis|Į bendrą sumą įskaičiuota PSD įmoka/u);
});

test('summary stays manually selectable if clipboard and device sharing fail', async () => {
  const { document, report } = setup({
    clipboard: { async writeText() { throw Error('Clipboard blocked'); } },
    async share() { throw Error('Sharing blocked'); },
  });
  report.openShare({ ...data, wageEquivalent: '5,8 mėn.' });
  const dialog = document.body.find((element) => element.tag === 'dialog');
  const field = dialog.find((element) => element.tag === 'textarea');
  assert.equal(field.readOnly, true);
  assert.doesNotMatch(field.value, /Pavyzdys pagal numatytąjį atlyginimą/u);
  assert.doesNotMatch(field.value, /prilygsta|5,8 mėn/u);
  assert.match(field.value, /GPM · 67,50 €\nVSD · 32,40 €\nPSD · 0,10 €/u);
  assert.match(field.value, /Preliminarus skaičiavimas pagal įvestus duomenis\./u);
  assert.doesNotMatch(field.value, /https?:\/\//u);
  assert.doesNotMatch(field.value, /Privati informacija|pirkinių informacija|secret|Pienas|Aukštasis mokslas|Pensijos|PSDF ataskaita|išklotinė|biudžetams|VSD ir PSD dalis bendroje sumoje/u);

  await dialog.find((element) => element.textContent === 'Dalytis per įrenginį').click();
  const status = dialog.find((element) => element.attributes.get('role') === 'status');
  assert.match(status.textContent, /nukopijuoti suvestinę/u);
  await dialog.find((element) => element.textContent === 'Kopijuoti suvestinę').click();
  assert.equal(field.selected, true);
  assert.match(status.textContent, /Tekstas pažymėtas/u);
});

test('the report shares a clean calculator link separately from the tax summary', async () => {
  const copied = [];
  const shared = [];
  const { document, report } = setup({
    clipboard: { async writeText(text) { copied.push(text); } },
    async share(payload) { shared.push(payload); },
  });
  const url = 'https://example.org/mokesciai/';
  document.querySelector = () => ({ href: url });
  report.open({ ...data, url: url + '?value=secret#private', comparison: null,
    wageEquivalent: '6,5 mėn.', employer: ['Darbdavys', '1 200,00 €'] });
  const dialog = document.body.find((element) => element.tag === 'dialog');
  const section = dialog.find((element) => element.className === 'tax-export-share');
  assert.equal(section.find((element) => element.tag === 'h3').textContent, 'Pasidalyti su draugu');
  for (const [name, host, key] of [
    ['Facebook', 'www.facebook.com', 'u'], ['WhatsApp', 'wa.me', 'text'],
    ['Telegram', 't.me', 'url'], ['X', 'twitter.com', 'url'],
  ]) {
    const link = section.find((element) => element.textContent === `Dalytis „${name}“`);
    const href = new URL(link.href);
    assert.equal(href.hostname, host);
    assert.equal(href.searchParams.get(key), url);
    assert.equal(link.rel, 'noopener noreferrer');
  }
  await section.find((element) => element.textContent === 'Kopijuoti skaičiuoklės nuorodą').click();
  await section.find((element) => element.textContent === 'Kopijuoti mokesčių suvestinę').click();
  await section.find((element) => element.textContent === 'Dalytis suvestine per įrenginį').click();
  assert.equal(copied[0], url);
  assert.match(copied[1], /GPM · 67,50 €/u);
  assert.doesNotMatch(copied[1], /https?:\/\/|Privati informacija|secret|Pienas|Aukštasis mokslas|Darbdavys|6,5 mėn/u);
  assert.equal(shared[0].text, copied[1]);
  assert.equal(shared[0].url, undefined);
});

test('calculation caveat accompanies the result in the preview, PDF, HTML and sharing text', async () => {
  const { document, report, files } = setup();
  const caveat = 'Daliai pirkinių PVM neapskaičiuotas. Cigarečių akcizas rodomas kaip apatinė riba. <Pastaba>';
  const scoped = { ...data, comparison: null, caveats: `  ${caveat}  ` };
  report.open(scoped);
  const dialog = document.body.find((element) => element.tag === 'dialog');
  const preview = dialog.find((element) => element.tag === 'article');
  const printCopy = document.body.find((element) => element.classes.has('tax-report-print-copy'));
  for (const markup of [preview.innerHTML, printCopy.innerHTML, await files[0].text()]) {
    assert.match(markup, /<p class="tax-report-caveat"><strong>Skaičiavimo pastaba\.<\/strong> Daliai pirkinių PVM neapskaičiuotas\. Cigarečių akcizas rodomas kaip apatinė riba\. &lt;Pastaba&gt;<\/p>/u);
    assert.doesNotMatch(markup, /<Pastaba>/u);
    assert.ok(markup.indexOf('apatinė riba') < markup.indexOf('Visi su tavimi susiję mokesčiai'));
  }
  const fullText = dialog.find((element) => element.attributes.get('aria-label') === 'Ataskaitos tekstas').value;
  assert.ok(fullText.includes('Skaičiavimo pastaba. ' + caveat));
  await dialog.close();

  report.openShare(scoped);
  const summaryText = document.body.find((element) => element.tag === 'textarea').value;
  assert.ok(summaryText.includes(`Metiniai mokesčiai ir įmokos · 100,00 €\n${caveat}\nGPM · 67,50 €`));
});
