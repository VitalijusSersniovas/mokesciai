const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'docs', 'share-card.js'), 'utf8');

function setup() {
  const drawnText = [];
  const drawnPositions = [];
  const drawnImages = [];
  const imageUrls = [];
  const context = {
    beginPath() {}, moveTo() {}, arcTo() {}, closePath() {}, save() {}, clip() {},
    fillRect() {}, restore() {}, stroke() {}, arc() {}, fill() {}, lineTo() {},
    measureText(value) { return { width: value.length * 10 }; },
    fillText(value, x, y) { drawnText.push(value); drawnPositions.push({ value, x, y, font: this.font }); },
    drawImage(...parameters) { drawnImages.push(parameters); },
  };
  const canvas = {
    getContext() { return context; },
    toBlob(callback, mimeType) { callback(new Blob(['test'], { type: mimeType })); },
  };
  class Image {
    constructor() {
      this.naturalWidth = 1536;
      this.naturalHeight = 1024;
    }
    set src(url) {
      this.url = url;
      imageUrls.push(url);
      this.onload();
    }
  }
  const document = { createElement() { return canvas; } };
  const window = {};
  vm.runInNewContext(source, { document, window, URL, Image });
  return { canvas, makeBasketCards: window.makeBasketCards, makeCard: window.makeTaxShareCard, drawnText, drawnPositions, drawnImages, imageUrls };
}

const comparison = {
  total: '100,00 €',
  basis: 'Mokesčiai ir įmokos',
  personal: [{ label: 'Never share this bill', price: '9 999,00 €' }],
  items: [
    { label: 'Pienas · 2,5 % riebumo', quantity: '63,6 l', price: '1,57 € / l', date: '2025 m.', photo: 2 },
    { label: 'Elektra · Namų ūkiams', quantity: '501,5 kWh', price: '0,1994 € / kWh', date: '2025 m.', photo: 4 },
    { label: 'Dyzelinas', quantity: '66,3 l', price: '1,507 € / l', date: '2025 m.', photo: 3 },
    { label: 'Danties plombavimas · Helio plomba', quantity: '1 vnt.', price: '60,00 € / vnt.', date: '2025 m.', photo: 5 },
  ],
};

test('PNG card maps product photos and only shows public comparison data', async () => {
  const { canvas, makeCard, drawnText, drawnImages, imageUrls } = setup();
  const blob = await makeCard({
    comparison: { ...comparison, priceChecked: '2026-11-19' },
    example: true,
    year: 2025,
    url: 'https://example.org/private?salary=secret#fragment',
    salary: 'Never share this amount',
  });

  assert.equal(blob.type, 'image/png');
  assert.equal(canvas.width, 1080);
  assert.equal(canvas.height, 1350);
  assert.deepEqual(imageUrls, ['./media/palyginimai-maistas.webp', './media/palyginimai-paslaugos.webp']);
  assert.equal(drawnImages.length, 4);
  assert.deepEqual(drawnImages.map(([image, x]) => [image.url, x]), [
    [imageUrls[0], 0], [imageUrls[1], 0], [imageUrls[0], 768], [imageUrls[1], 768],
  ]);
  const productLabels = ['Pienas', 'Elektra', 'Dyzelinas', 'Danties plombavimas'];
  assert.deepEqual(drawnText.filter((value) => productLabels.includes(value)), productLabels);
  for (const value of ['galėjau įsigyti…', '100,00 €', 'Metinė suma · 2025 m.', 'facebook.com/pagalbautenoje', '63,6 l', 'Vitalijus Šeršniovas · Lietuvos Respublikos Seimo narys', 'O ką galėtum įsigyti tu?']) {
    assert.ok(drawnText.includes(value));
  }
  assert.ok(drawnText.includes('Skaičiavimas preliminarus. Skaičiuoklę dar tobuliname.'));
  assert.doesNotMatch(drawnText.join('\n'), /private|salary|secret|Never share|Internetas|PAVYZDYS|example\.org|apygarda|galėčiau/);
});

test('PNG card rejects incomplete comparison before requesting media', async () => {
  const { makeCard, imageUrls } = setup();
  await assert.rejects(makeCard({ comparison: { ...comparison, items: [] } }), /trūksta/);
  await assert.rejects(makeCard({comparison: {...comparison, items: [...comparison.items, comparison.items[0]]}}), /iki 4/);
  for (const photo of [undefined, -1, 49, '8']) {
    const items = comparison.items.map((item, index) => index === 2 ? { ...item, photo } : item);
    await assert.rejects(makeCard({ comparison: { ...comparison, items } }), /iliustracijos/);
  }
  assert.equal(imageUrls.length, 0);
});

test('PNG card wraps calculation caveats and keeps the month, year and attribution visible', async () => {
  const { canvas, makeCard, drawnText, drawnPositions } = setup();
  const caveats = 'Daliai pirkinių PVM neapskaičiuotas, nes trūksta galutinių kainų. Cigarečių akcizas rodomas kaip apatinė riba, kai nepateikta didžiausia mažmeninė kaina. Šių pirkinių mokesčių sumos yra dalinės.';
  await makeCard({ caveats, comparison: { ...comparison, period: 'month' }, year: 2025, url: 'https://example.org/' });
  const label = drawnText.indexOf('Skaičiavimo pastaba');
  const footer = drawnText.indexOf('Skaičiavimas preliminarus. Skaičiuoklę dar tobuliname.');
  assert.ok(label > drawnText.indexOf('100,00 €'));
  assert.ok(footer - label >= 4);
  assert.equal(drawnText.slice(label + 1, footer).join(' '), caveats);
  assert.ok(drawnText.includes('Mėnesio vidurkis · 2025 m.'));
  assert.ok(canvas.height > 1350);
  assert.ok(drawnPositions.slice(label + 1, footer).every(({ font }) => font.includes('23px')));
  assert.ok(drawnPositions.every(({ x, y }) => x >= 0 && x < canvas.width && y < canvas.height));
});

test('one to four chosen comparisons fit the post and preserve their order and wording', async () => {
  for (const count of [1,2,3,4]) {
    const {makeCard, canvas, drawnText, drawnImages} = setup();
    const items = [27,18,23,13].slice(0, count).map((photo, i) => ({
      photo, label: 'Pasirinkimas ' + i, quantity: (i + 1) + ' vnt.', price: 'private price', date: 'private date',
    }));
    await makeCard({comparison: {...comparison, items}, phrase: 'būčiau galėjusi įsigyti', caveats: 'Pirkinių mokesčiai neįtraukti.'});
    assert.ok(drawnText.includes('būčiau galėjusi įsigyti…'));
    assert.equal(canvas.height, 1350);
    assert.equal(drawnImages.length, count);
    assert.deepEqual(drawnText.filter(t => t.startsWith('Pasirinkimas')), items.map(i => i.label));
    assert.doesNotMatch(drawnText.join(' '), /private/);
    for (const [, , , sw, sh, x, y, w, h] of drawnImages) {
      assert.ok(Math.abs(sw - 768) < 0.01 && Math.abs(sh - 512) < 0.01);
      assert.equal(w / h, 1.5);
      assert.ok(x >= 0 && x + w <= canvas.width && y > 285 && y + h < 990);
    }
  }
});

test('share text lists exactly the selected alternatives, includes basis, and omits private inputs', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'docs', 'sharing.js'), 'utf8');
  const share = vm.runInNewContext(script + '\nshareCardText', { document: {querySelector() {return {href:'https://example.org/'}}} });
  const post = share({comparison: {total:'7 000 €', basis:'Su darbdavio įmoka', items: [
    {shortLabel:'Duona', quantity:'90 vnt.', price:'private'},
    {shortLabel:'Elektra', quantity:'42 kWh', source:'secret'},
  ]}, year:2026, url:'https://example.org/', salary:'private', example:true,includesEmployer:true});
  assert.match(post, /Mano sumokėti mokesčiai per metus.*su darbdavio įmoka.*7 000 €.*galėjau įsigyti.*Duona – 90 vnt.\narba\nElektra – 42 kWh.*preliminarus/s);
  assert.ok(post.includes('https://www.facebook.com/pagalbautenoje/'));
  assert.doesNotMatch(post, /private|secret/);
});

test('basket PNG pages show every item, the full balance and the split without personal details', async () => {
  for (const n of [1,2,3,4,5,6,9,10,11,31]) {
    const {makeBasketCards,canvas,drawnText,drawnPositions,drawnImages} = setup();
    const items = Array.from({length:n}, (_,i)=>({label:'Prekė '+(i+1), photo:i ? i : null, price:'3,25 €',amount:'6,50 €',quantity:'2 vnt.'}));
    const basket={total:'154,00 €',own:'104,00 €',employer:'50,00 €',left:'4,00 €',spent:'150,00 €',items};
    const pictures=await makeBasketCards({basket,year:2026,example:true,phrase:'būčiau galėjęs įsigyti',
      url:'https://example.org/private?salary=secret',name:'private customer',caveats:'Pirkinių mokesčiai neįtraukti.'});
    assert.equal(pictures.length,Math.ceil(n/5));
    assert.ok(pictures.every(p=>p.type==='image/png'));
    assert.equal(canvas.height,1350);
    assert.deepEqual(drawnText.filter(t=>t.startsWith('Prekė ')),items.map(i=>i.label));
    assert.equal(drawnImages.length,n-1);
    assert.ok(drawnText.includes('Už šią sumą būčiau galėjęs įsigyti visa tai!'));
    assert.equal(drawnText.filter(t=>t==='2 vnt. × 3,25 €').length,n);
    for (const value of ['154,00 €','150,00 €','4,00 €']) {
      assert.equal(drawnText.filter(t=>t===value).length,pictures.length);
    }
    assert.doesNotMatch(drawnText.join(' '),/PAVYZDYS|2026 M\.|example\.org|github\.io|Nr\. 51/);
    for(const text of ['O ką galėtum įsigyti tu?', 'facebook.com/pagalbautenoje', 'Vitalijus Šeršniovas · Lietuvos Respublikos Seimo narys','104,00 €  +  darbdavio įmoka 50,00 €','preliminarus']) {
      assert.equal(drawnText.filter(t=>t.includes(text)).length,pictures.length);
    }
    assert.ok(drawnPositions.every(({x,y})=>x>=0 && x<=1080 && y>0 && y<1350));
    assert.doesNotMatch(drawnText.join(' '),/private|secret|arba/);
  }
});

test('annual taxes lead the basket card, with full-size uncropped photos and separate shopping amounts', async () => {
  for (const n of [1, 2, 3, 4, 5]) {
    const {makeBasketCards, drawnText, drawnPositions, drawnImages, canvas} = setup();
    const items = [7, 6, 27, 3, 20].slice(0, n).map((photo, i) => ({
      label:'Prekė ' + i, photo, quantity:'1 vnt.', price:'10,00 €', amount:'10,00 €',
    }));
    const basket = {total:'100,00 €', spent:n*10 + ',00 €', left:(100-n*10) + ',00 €', items};
    await makeBasketCards({basket, year:2026, phrase:'galėjau įsigyti'});
    const size = line => Number(line.font.match(/(\d+)px/)[1]);
    const total = drawnPositions.find(line => line.value === basket.total);
    assert.equal(canvas.width, 1080);
    assert.equal(canvas.height, 1350);
    assert.ok(drawnText.includes('Mano sumokėti mokesčiai per metus:'));
    assert.ok(!drawnText.join(' ').includes('darbdavio įmoka'));
    assert.equal(total.x, canvas.width / 2);
    assert.ok(total.y < canvas.height / 4 && size(total) >= 110);
    assert.ok(drawnPositions.every(line => line === total || size(line) < size(total) / 2));
    assert.equal(drawnImages.length, n);
    for (const [, , , sw, sh, x, y, w, h] of drawnImages) {
      assert.ok(Math.abs(sw - 768) < .01 && Math.abs(sh - 512) < .01);
      assert.ok(Math.abs(w / h - 1.5) < .01);
      assert.ok(x >= 0 && x + w <= canvas.width && y > total.y && y + h < canvas.height);
      assert.ok(w >= [0, 680, 450, 295, 320, 320][n]);
    }
    if (n >= 4) {
      assert.equal(new Set(drawnImages.map(image => image[6])).size, 2);
      assert.equal(new Set(drawnImages.map(image => image[5])).size, 3);
      assert.equal(new Set(drawnImages.map(image => image[5] + '/' + image[6])).size, n);
      const last = drawnImages.at(-1);
      assert.ok(drawnPositions.find(line => line.value === basket.spent).x > last[5] + last[7]);
    }
  }
});

test('long personal product names use two lines and stay between image and calculation', async () => {
  const {makeBasketCards, drawnPositions} = setup();
  const label = 'Mano pasirinktas dviratis su amortizatoriais';
  const items = Array.from({length:5}, (_, i) => ({
    label:i ? 'Prekė ' + i : label, photo:i || null, quantity:'1 vnt.', price:'12,00 €', amount:'12,00 €',
  }));
  await makeBasketCards({basket:{total:'70,00 €', spent:'60,00 €', left:'10,00 €', items}, year:2026, phrase:'galėjau įsigyti'});
  const start = drawnPositions.findIndex(line => line.value.includes('visa tai!'));
  assert.ok(start > 0);
  const [a, b, calculation] = drawnPositions.slice(start + 1, start + 4);
  assert.equal(a.value + ' ' + b.value, label);
  assert.ok(a.y < b.y && b.y < calculation.y);
  assert.equal(calculation.value, '1 vnt. × 12,00 €');
});

test('obsolete basket images stop rendering when the user changes a quantity',async()=>{
  const {makeBasketCards,drawnText}=setup();
  const pics=await makeBasketCards({basket:{items:[{photo:null,label:'A'}],total:'1 €'}},()=>false);
  assert.equal(pics.length,0);
  assert.equal(drawnText.length,0);
});

test('continuous sharing view draws every picture, quantity and amount, including the last row',async()=>{
  for(const n of [6,7,8,9,10,18,34,35,36]){
    const {makeBasketCards,canvas,drawnText,drawnImages,drawnPositions}=setup();
    const items=Array.from({length:n},(_,i)=>({label:'Prekė '+(i+1),photo:i,quantity:'2 vnt.',price:'2,00 €',amount:'4,00 €'}));
    const basket={total:'144,00 €',own:'144,00 €',employer:'',left:'0,00 €',spent:'144,00 €',items};
    const cards=await makeBasketCards({basket,year:2026,allItems:true,url:'https://example.org/'});
    assert.equal(cards.length,Math.ceil(n/35));
    assert.equal(drawnImages.length,n);
    assert.deepEqual(drawnText.filter(t=>t.startsWith('Prekė ')),items.map(i=>i.label));
    assert.equal(drawnText.filter(t=>t==='2 vnt. × 2,00 €').length,n);
    assert.equal(drawnText.filter(t=>t==='4,00 €').length,n);
    assert.equal(drawnText.filter(t=>t==='0,00 €').length,cards.length);
    assert.ok(drawnPositions.every(({x,y})=>x>=0 && x<=1080 && y>0 && y<canvas.height));
    const productBottom=Math.max(...drawnPositions.filter(v=>v.value==='4,00 €').map(v=>v.y));
    assert.ok(productBottom < canvas.height-170);
  }
});

const sharing = fs.readFileSync(path.join(__dirname, '..', 'docs', 'sharing.js'), 'utf8');
const model = {scope:'d', total:855260, income:662499, employer:35088, buying:157673, salary:'private'};

test('only calculator and summary addresses can be created, with no private fields', () => {
  const get=vm.runInNewContext(sharing+'\nresultShareLink',{productCardOrigin:'https://kortele.test',
    document:{querySelector(){return {href:'https://calc.test/'}}}});
  assert.equal(get('link',model),'https://calc.test/?v=20261224a');
  const summary='https://kortele.test/v2/2026/d/suvestine/662499/35088/157673';
  assert.equal(get('summary',model),summary);
  assert.equal(get('summary',{...model,manual:true}),summary+'/n');
  assert.equal(get('basket',{...model,basketUrl:'https://calc.test/krepselis.html#v1.TEST'}),'');
});

test('share previews and individual cards use only controls in the current calculator', () => {
  const html = fs.readFileSync(path.join(__dirname,'..','docs','index.html'),'utf8');
  function node() {
    return {
      children:[], dataset:{}, style:{}, classList:{add(){}}, listeners:{},
      addEventListener(name,fn){this.listeners[name]=fn;},
      append(...children){this.children.push(...children);},
      prepend(...children){this.children.unshift(...children);},
      replaceChildren(...children){this.children=children;},
      setAttribute(key,value){this[key]=value;}, removeAttribute(key){delete this[key];},
      before(){}, showModal(){this.open=true;}, close(){this.open=false;this.listeners.close?.();},
      querySelector(){return this.children[0];}, focus(){}, scrollIntoView(){},
    };
  }
  const elements = new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g), ([,id])=>[id,node()]));
  const get = id => {
    assert.doesNotMatch(id,/basket|show-products|preview-(spent|left|items)/);
    assert.ok(elements.has(id),'Missing share control '+id);
    return elements.get(id);
  };
  const doc = {getElementById:get, createElement:node, querySelector(){return {href:'https://calc.test/'}}};
  const source = require('./fixtures/fuel-week.cjs')() + '\n' +
    fs.readFileSync(path.join(__dirname,'..','docs','comparison.js'),'utf8') + '\n' + sharing;
  const api = vm.runInNewContext(source+'\n({installPublicLinkSharing,installProductSharing,priceReportRows})',
    {URL, navigator:{}, document:doc});
  const links=api.installPublicLinkSharing();
  links.render('summary',model);
  const rows=()=>get('preview-list').children.map(row=>row.children[0].textContent);
  assert.deepEqual(rows(),['Nuo atlyginimo','Darbdavio įmoka','Mokesčiai už pirkinius']);
  assert.match(get('save-preview').href,/suvestine\/662499\/35088\/157673\.png\?download$/);
  links.render('summary',{scope:'p',income:0,employer:0,buying:157673,total:157673});
  assert.deepEqual(rows(),['Mokesčiai už pirkinius']);
  links.render('link',model);
  assert.equal(get('preview-poster').hidden,true);
  assert.equal(get('site-poster').hidden,false);
  assert.deepEqual(rows(),[]);
  assert.equal(get('site-link-value').value,'https://calc.test/?v=20261224a');
  links.clear();
  assert.equal(get('site-link-value').value,'');
  const products=api.installProductSharing(()=>true);
  const list=()=>get('single-products').children.map(li=>li.children[0]);
  const comparison=api.priceReportRows(model.total,[],model.scope);
  products.update(comparison,model.total,model.scope);
  assert.equal(list().length,6);
  assert.equal(products.incoming('avocado'),true);
  assert.equal(list()[0].dataset.item,'avocado');
  assert.equal(list()[1].children[1].children[0].textContent,'arba ');
  list()[0].listeners.click();
  assert.match(get('product-link').value,/\/d\/avocado\/855260$/);
  get('dismiss-product').listeners.click();
  assert.equal(get('product-link').value,'');
  assert.equal(products.incoming('tank'),true);
  assert.equal(list()[0].dataset.item,'diesel');
  get('expand-products').listeners.click();
  assert.equal(list().length,comparison.items.length);
  products.clear();
  assert.equal(list().length,0);
  assert.equal(get('expand-products').hidden,true);
});
