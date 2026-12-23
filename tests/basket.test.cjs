const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '..', 'docs', name + '.js'), 'utf8');
const api = vm.runInNewContext([
  require('./fixtures/fuel-week.cjs')(), source('comparison'), source('basket'), source('sharing'), source('basket-link'),
  '({pricedComparisons, purchaseBasket, basketThemes, basketProducts, basketSummary, basketLineCents, basketMaxQty, basketSuggestion, basketCustom, basketSnapshot, basketShareText, fitBasket, sharedBasketUrl, readSharedBasket})',
].join('\n'), {URL, btoa, atob, TextEncoder, TextDecoder, document:{querySelector(){return {href:'https://example.org/'}}}});
const catalog = purchases => new Map(api.pricedComparisons(purchases).map(p=>[p.id,p]));
const prices = catalog([{key:'diesel',quantity:50,unitCost:2}]);
const budget = {total:855761,employer:35088,includesEmployer:true};
const original = api.basketSuggestion(prices, budget.total, 'all', new Map());
const clean = value => value.replace(/\s/gu,' ');

test('all entries have stable ids and each lifestyle group points to a source-backed item', () => {
  assert.equal(prices.size,47);
  assert.deepEqual([...prices.keys()], [...catalog([{key:'petrol',quantity:30,unitCost:1.75}]).keys()]);
  assert.equal(prices.get('tank').cents,10000);
  for (const [theme, plan] of Object.entries(api.basketThemes)) {
    assert.ok(Object.keys(plan).every(id=>prices.has(id)));
    assert.ok(api.basketProducts(prices,theme).length >= 5);
  }
  for(const p of catalog().values()){
    assert.ok(p.source.url.startsWith('https://') && p.source.date);
    assert.ok(p.photo >= 0 && p.photo < 48);
  }
});

test('the approved five-line example charges each item once against one shared budget', () => {
  const summary = api.basketSummary(budget,prices,original);
  assert.deepEqual(Array.from(original, entry=>[...entry]), [['laptop',1],['iphone',2],['scooter',2],['tank',40],['cinema',25]]);
  assert.equal(summary.spent,854906);
  assert.equal(summary.left,855);
  assert.equal(summary.own,820673);
  assert.equal(summary.own+summary.employer,summary.total);
  assert.equal(summary.spent+summary.left,summary.total);
});

test('budget changes keep every chosen quantity and stop sharing until the basket fits', () => {
  const reduced = api.basketSummary({total:50000}, prices,original);
  assert.equal(reduced.items.length,5);
  assert.equal(reduced.left,50000-854906);
  assert.equal(api.basketSnapshot(reduced),null);
  assert.equal(api.basketSnapshot(api.basketSummary(budget,prices,new Map())),null);
  const exact = api.basketSnapshot(api.basketSummary({total:854906},prices,original));
  assert.equal(clean(exact.left),'0,00 €');
  assert.equal(exact.employer,'');
  const repriced = api.basketSummary(budget,catalog([{key:'diesel',quantity:50,unitCost:2.1}]),original);
  assert.equal(repriced.spent,854906 + 40*500);
});

test('sub-cent unit prices are rounded once, and maximum affordable quantities agree with line amounts', () => {
  assert.equal(api.basketLineCents(prices.get('milk'),2),249);
  assert.equal(api.basketLineCents({cents:167.7},10),1677);
  for(const item of [...prices.values(), {cents:207.71}, {cents:0.99}]) {
    for(const allowance of [0,1,50,124,125,249,250,81056,80000000]) {
      const q=api.basketMaxQty(item,allowance);
      assert.ok(api.basketLineCents(item,q) <= allowance);
      assert.ok(api.basketLineCents(item,q+1) > allowance);
    }
  }
});

test('all themes, including surprise mode, stay within the budget even on very small amounts', () => {
  let seed = 41;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const theme of Object.keys(api.basketThemes)) {
    const group=api.basketProducts(prices,theme);
    for(const total of [0,1,23,24,64,1000,2500,10000,50001,119999,855761,1084523,120000000]) {
      let previous=new Map();
      for (let n=0;n<40;n++) {
        const picks=api.basketSuggestion(prices,total,theme,previous,n ? random : null);
        const summary=api.basketSummary({total},prices,picks);
        assert.ok(summary.left >= 0 && summary.spent <= total);
        assert.equal(!!picks.size,group.some(p=>api.basketLineCents(p,1) <= total));
        assert.ok(picks.size <= 5 && summary.items.every(i=>i.qty>0 && group.includes(i.product)));
        if (n && group.filter(p=>p.cents<=total).length > 1)
          assert.notDeepEqual([...picks].sort(),[...previous].sort());
        previous=picks;
      }
    }
  }
});

test('custom purchases accept local prices, reject invalid fields and cannot inject extra caption lines', () => {
  for(const raw of ['-2','0','4,001','3.0.1','1e3','1 00','10000001','abc','']) {
    assert.equal(api.basketCustom('Dviratis',raw).field,'price');
  }
  assert.equal(api.basketCustom('   ','5').field,'name');
  assert.equal(api.basketCustom('a'.repeat(61),'2').field,'name');
  const item=api.basketCustom('  Mano\n dviratis ','1 100,49');
  assert.equal(item.label,'Mano dviratis');
  assert.equal(item.cents,110049);
  const custom=new Map([['custom',item]]);
  assert.equal(api.basketSummary(budget,custom,new Map([['custom',2]])).spent,220098);
  assert.throws(()=>api.basketSummary(budget,custom,new Map([['custom',-1]])));
  assert.throws(()=>api.basketSummary(budget,custom,new Map([['custom',.5]])));
});

test('the share caption covers the complete basket and excludes salary and purchase inputs', () => {
  const basket=api.basketSnapshot(api.basketSummary(budget,prices,original));
  const result=api.basketShareText({basket,year:2026,example:true,url:'https://example.org/',
    salary:'private',purchases:['private bill'],caveats:''});
  assert.match(result,/Už šią sumą galėjau įsigyti visa tai!/);
  assert.match(result,/O ką galėtum įsigyti tu\?/);
  assert.ok(result.includes("https://www.facebook.com/pagalbautenoje/"));
  assert.doesNotMatch(result,/Pavyzd|galėčiau|apygarda/);
  assert.equal(result.split('• ').length,6);
  for(const s of ['2 vnt. × 1 099,00 € = 2 198,00 €','40 bakų × 100,00 € = 4 000,00 €',
    '8 549,06 €','8,55 €','8 206,73 €','350,88 €','8 557,61 €','https://example.org/#krepselis']) {
    assert.ok(clean(result).includes(s),s);
  }
  assert.doesNotMatch(result,/arba|private|Tavo duomenys/);
});

function mockSharing() {
  const elements = new Map(), messages = [], revoked = [];
  function get(id) {
    if (!elements.has(id)) elements.set(id,{
      hidden:true, selectedOptions:[{textContent:'Būčiau galėjusi įsigyti'}],
      addEventListener(type, fn) { this[type]=fn; },
      removeAttribute(attr) {delete this[attr];},
      focus(){},scrollIntoView(){},replaceChildren(){this.children=[];},append(item){this.children.push(item);},
    });
    return elements.get(id);
  }
  let seq=0;
  const window={makeBasketCards:async()=>[new Blob(['abc']),new Blob(['def'])]};
  const install = vm.runInNewContext(source('sharing')+'\ninstallResultCardSharing',{
    window,File:require('node:buffer').File,document:{createElement(){return {append(){}}},querySelector(){return {href:'https://example.org/'}},getElementById:get},
    URL:{createObjectURL(){return 'blob:'+(++seq);},revokeObjectURL(url){revoked.push(url);}},
    navigator:{canShare:({files})=>!!files?.length,share:async value=>messages.push(value)},
  });
  const basket=api.basketSnapshot(api.basketSummary(budget,prices,original));
  get('basket-link-type').value='basket';
  const controls=install(()=>({basket,year:2026,url:'https://example.org/',basketUrl:'https://example.org/krepselis.html#v1.TEST'}));
  return {get,window,controls,messages,revoked};
}

test('sharing requires a user action, submits all generated images and clears obsolete URLs',async()=>{
  const {get,controls,messages,revoked}=mockSharing();
  await get('share-basket').click();
  assert.equal(messages.length,0);
  assert.equal(get('share-card-ready').hidden,false);
  assert.equal(get('share-card-download').download,'mano-krepselis-1.png');
  get('share-next').click();
  assert.equal(get('share-card-download').download,'mano-krepselis-2.png');
  assert.equal(get('share-card-native').hidden,false);
  await get('share-card-native').click();
  assert.equal(messages.length,1);
  assert.equal(messages[0].files.length,2);
  assert.match(messages[0].text,/galėjau įsigyti/);
  controls.reset();
  assert.equal(get('share-card-ready').hidden,true);
  assert.equal(get('share-card-text').value,'');
  assert.equal(get('share-card-download').href,undefined);
  assert.deepEqual(revoked.sort(),['blob:1','blob:2','blob:3','blob:4']);
  await get('share-card-native').click();
  assert.equal(messages.length,1);
});

test('a late image generation cannot restore a previous basket',async()=>{
  const {window,controls,get}=mockSharing();
  let resolve;
  window.makeBasketCards=()=>new Promise(done=>{resolve=done;});
  const pending=get('share-basket').click();
  controls.reset();
  resolve([new Blob(['old'])]);
  await pending;
  assert.equal(get('share-card-ready').hidden,true);
  assert.equal(get('share-card-download').href,undefined);
});

test('fit prioritises the chosen items in order, never adds or increases purchases and leaves original intact', () => {
  for (const total of [0,1,1000,250000,500000,855761]) {
    const fitted=api.fitBasket(prices,total,original);
    assert.ok(api.basketSummary({total},prices,fitted).left>=0);
    for(const [id,n] of fitted) assert.ok(n>0 && n<=original.get(id));
    if(total>=prices.get('laptop').cents) assert.equal(fitted.get('laptop'),1);
  }
  assert.equal(original.get('tank'),40);
});

test('share link restores amounts and names, keeps updated fuel prices and has no salary, bills or query',()=>{
  for (const key of ['petrol','diesel']) {
    const products=catalog([{key,quantity:55,unitCost:1.5242}]);
    const chosen=new Map(original);
    chosen.set('pizza',1);
    products.set('personal',{...api.basketCustom('Mano šeimos pietūs','24,65'),photo:33});
    chosen.set('personal',2);
    products.set('own',api.basketCustom('Skaityklė','25'));
    chosen.set('own',1);
    const summary=api.basketSummary(budget,products,chosen);
    const link=new URL(api.sharedBasketUrl('https://example.org/calc/?a=secret',{...summary,salary:'private'},2026,true,4,2));
    assert.equal(link.pathname,'/calc/krepselis.html');
    assert.equal(link.search,'');
    assert.doesNotMatch(atob(link.hash.slice(4).replaceAll('-','+').replaceAll('_','/')),/secret|salary|private|unitCost|quantity/);
    const stored=api.readSharedBasket(link.hash);
    assert.ok(stored);
    assert.equal(stored.phrase,'būčiau galėjęs įsigyti');
    assert.match(stored.caveats,/dalis/);
    assert.equal(stored.example,true);
    assert.deepEqual(stored.basket,api.basketSnapshot(summary));
  }
});

test('invalid, oversized, empty and over-budget basket links fail safely',()=>{
  for (const bad of ['','#v1.','#v2.AB','#v1.'+'a'.repeat(14001),'#v1.<>']) assert.equal(api.readSharedBasket(bad),null);
  for (const rows of [[],[['+',-1,300,'Bike',33]],[['milk',1,0]],[['milk',1,20000000]],[['unknown',1,1]],
    [['+',1,100,'test',440]],[['+',1,100,'test\nbad',null]]]) {
    const data=Buffer.from(JSON.stringify([2026,6000,0,0,0,0,rows])).toString('base64url');
    assert.equal(api.readSharedBasket('#v1.'+data),null);
  }
  assert.equal(api.sharedBasketUrl('https://example.org/',api.basketSummary({total:1200},prices,original),2026,false,0,0),'');
});

test('choosing a link changes the post and the link target without losing any pictures',async()=>{
  const {get,controls}=mockSharing();
  await get('share-basket').click();
  assert.equal(get('share-gallery').children.length,2);
  assert.match(get('share-card-text').value,/krepselis\.html#v1\.TEST/);
  const type=get('basket-link-type');
  type.value='calculator';type.change();
  assert.equal(get('open-basket-link').href,'https://example.org/#krepselis');
  assert.doesNotMatch(get('share-card-text').value,/v1\.TEST/);
  type.value='none';type.change();
  assert.equal(get('basket-link-actions').hidden,true);
  assert.doesNotMatch(get('share-card-text').value,/https/);
  controls.reset();
  assert.equal(get('open-basket-link').href,undefined);
  assert.equal(get('share-gallery').children.length,0);
});

test('shared baskets made before the wording change and new ones have the same default invitation',()=>{
  const link=api.sharedBasketUrl('https://example.org/',api.basketSummary(budget,prices,original),2026,true,0,0);
  assert.equal(api.readSharedBasket(new URL(link).hash).phrase,'galėjau įsigyti');
  for(const name of ['index','krepselis']){
    const html=fs.readFileSync(path.join(__dirname,'..','docs',name+'.html'),'utf8');
    assert.match(html,/<a class="try-calculator" href="(?:\.\/)?#skaiciuokle">O ką galėtum įsigyti tu\?<\/a>/);
    assert.ok(html.includes('class="card-author" href="https://www.facebook.com/pagalbautenoje/"'));
    assert.doesNotMatch(html,/Galėčiau įsigyti|share-card-voice/);
  }
  const main=fs.readFileSync(path.join(__dirname,'..','docs/index.html'),'utf8');
  assert.match(main,/<[^>]*id="skaiciuokle"/);
  for(const id of ['gas-method-rates','product-method-list','comparison-checked','tavo-skaiciavimas','biudzeto-metodika','apie-projekta']){
    assert.ok(main.indexOf('id="'+id+'"')>main.indexOf('id="metodika"'),id);
  }
});

test('a purchase-only basket uses the annual tax difference and shares no income or original purchases', () => {
  const personal = [
    {price:600000,netPrice:495868}, {price:120000,netPrice:65958, key:'diesel',unitCost:2},
  ];
  const comparison = api.purchaseBasket(personal);
  assert.equal(comparison.total,158174);
  assert.equal(comparison.spent + comparison.left, comparison.total);
  assert.equal(comparison.items.length,3);
  assert.ok(comparison.left >= 0);
  assert.ok(!comparison.includesEmployer);
  const url = api.sharedBasketUrl('https://example.org/',comparison,2026,false,8,0);
  const received = api.readSharedBasket(new URL(url).hash);
  assert.equal(received.purchasesOnly,true);
  assert.equal(received.basket.employer,'');
  assert.deepEqual(received.basket,api.basketSnapshot(comparison));
  const message = clean(api.basketShareText({...received,url}));
  assert.match(message,/Pirkinių PVM ir akcizai per metus – 1 581,74 €/u);
  assert.doesNotMatch(message,/darbdav|atlygin|dyzelin|GPM|VSD|PSD/iu);
  assert.equal(api.sharedBasketUrl('https://example.org/',api.purchaseBasket(personal.map(({price,netPrice}) => ({price,netPrice}))),2026,false,8,0),url);
  const withEmployer = api.basketSummary(budget,prices,original);
  assert.equal(api.readSharedBasket(new URL(api.sharedBasketUrl('https://example.org/',withEmployer,2026,false,8,0)).hash), null);
});

test('missing and very small purchase amounts cannot produce a misleading comparison', () => {
  for (const partial of [[],[{price:null,netPrice:null}],[{price:12100,netPrice:10000},{price:1200,netPrice:null}],[{price:1,netPrice:0}]]) {
    assert.equal(api.purchaseBasket(partial),null);
  }
  for(const cents of [25,100,1000,12345,100000,1000000,5000000]) {
    const b = api.purchaseBasket([{price:cents*2,netPrice:cents}]);
    if (b) {
      assert.ok(b.items.length > 0 && b.items.length <= 3);
      assert.ok(b.left >= 0 && b.total === cents && b.left + b.spent === cents);
    }
  }
});
