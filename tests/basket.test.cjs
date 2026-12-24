const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '..', 'docs', name + '.js'), 'utf8');
const api = vm.runInNewContext([
  require('./fixtures/fuel-week.cjs')(), source('comparison'), source('basket'), source('basket-link'),
  '({pricedComparisons, basketThemes, basketProducts, basketSummary, basketLineCents, basketMaxQty, basketSuggestion, basketCustom, basketSnapshot, fitBasket, sharedBasketUrl, readSharedBasket, readReportComparison})',
].join('\n'), {URL, btoa, atob, TextEncoder, TextDecoder, document:{querySelector(){return {href:'https://example.org/'}}}});
const catalog = purchases => new Map(api.pricedComparisons(purchases).map(p=>[p.id,p]));
const prices = catalog([{key:'diesel',quantity:50,unitCost:2}]);
const budget = {total:855761,employer:35088,includesEmployer:true};
const original = api.basketSuggestion(prices, budget.total, 'all', new Map());
const clean = value => value.replace(/\s/gu,' ');

test('a previously saved report still opens a comparison with the same annual taxes and fuel prices', () => {
  const hash='#mano-krepselis/2026/0/22/855260/275912/248209/138378/35088/124457/33216/20000/17500';
  const restored=api.readReportComparison(hash,2026);
  assert.equal(restored.tax+restored.vsd+restored.psd+restored.vat+restored.reportExcise+restored.employer.cents,855260);
  assert.equal(restored.employer.cents,35088);
  assert.equal(restored.comparisonFuel[0].key,'petrol');
  assert.equal(catalog(restored.comparisonFuel).get('diesel').cents,200);
  assert.equal(restored.fromReport,true);
  assert.equal(api.readReportComparison(hash,2027),null);
  assert.equal(api.readReportComparison(hash.replace('/855260/','/12345/'),2026),null);
  assert.equal(api.readReportComparison(hash + '/1',2026),null);
  assert.equal(api.readReportComparison('#mano-krepselis/2026/1/0/985080/985080/0/0/0/0/0/19500/17200',2026).tax,985080);
});

test('tenths of a litre fit the budget exactly and survive sharing, while avocados stay whole', () => {
  const options=catalog(), diesel=options.get('diesel');
  assert.equal(api.basketMaxQty(diesel,985080),5051.6);
  assert.equal(api.basketLineCents(diesel,5051.6),985062);
  assert.equal(api.basketLineCents(diesel,5051.7),985082);
  assert.equal(api.basketLineCents(diesel,5.5),1073);
  assert.equal(api.basketLineCents(diesel,5.51),Infinity);
  assert.equal(api.basketLineCents(options.get('avocado'),1.5),Infinity);
  const sale=api.basketSummary({total:985080},options,new Map([['diesel',5051.6]]));
  const link=api.sharedBasketUrl('https://example.org/', sale, 2026,false,0,0);
  const snapshot=api.readSharedBasket(new URL(link).hash).basket;
  assert.equal(clean(snapshot.items[0].quantity),'5 051,6 l');
  assert.equal(clean(snapshot.left),'0,18 €');
});

test('all entries have stable ids and each lifestyle group points to a source-backed item', () => {
  assert.equal(prices.size,47);
  assert.deepEqual([...prices.keys()].sort(), [...catalog([{key:'petrol',quantity:30,unitCost:1.75}]).keys()].sort());
  assert.equal(prices.has('tank'),false);
  assert.equal(prices.get('diesel').cents,200);
  assert.equal(prices.get('avocado').cents,79);
  for (const [theme, plan] of Object.entries(api.basketThemes)) {
    assert.ok(Object.keys(plan).every(id=>prices.has(id)));
    assert.ok(api.basketProducts(prices,theme).length >= 5);
  }
  for(const p of catalog().values()){
    assert.ok(p.source.url.startsWith('https://') && p.source.date);
    assert.ok(p.photo >= 0 && p.photo <= 48);
  }
});

test('the approved five-line example charges each item once against one shared budget', () => {
  const summary = api.basketSummary(budget,prices,original);
  assert.deepEqual(Array.from(original, entry=>[...entry]), [['laptop',1],['iphone',2],['scooter',2],['diesel',2004],['cinema',25]]);
  assert.equal(summary.spent,855706);
  assert.equal(summary.left,55);
  assert.equal(summary.own,820673);
  assert.equal(summary.own+summary.employer,summary.total);
  assert.equal(summary.spent+summary.left,summary.total);
});

test('budget changes keep every chosen quantity and stop sharing until the basket fits', () => {
  const reduced = api.basketSummary({total:50000}, prices,original);
  assert.equal(reduced.items.length,5);
  assert.equal(reduced.left,50000-855706);
  assert.equal(api.basketSnapshot(reduced),null);
  assert.equal(api.basketSnapshot(api.basketSummary(budget,prices,new Map())),null);
  const exact = api.basketSnapshot(api.basketSummary({total:855706},prices,original));
  assert.equal(clean(exact.left),'0,00 €');
  assert.equal(exact.employer,'');
  const repriced = api.basketSummary(budget,catalog([{key:'diesel',quantity:50,unitCost:2.1}]),original);
  assert.equal(repriced.spent,855706 + 2004*10);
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

test('fit prioritises the chosen items in order, never adds or increases purchases and leaves original intact', () => {
  for (const total of [0,1,1000,250000,500000,855761]) {
    const fitted=api.fitBasket(prices,total,original);
    assert.ok(api.basketSummary({total},prices,fitted).left>=0);
    for(const [id,n] of fitted) assert.ok(n>0 && n<=original.get(id));
    if(total>=prices.get('laptop').cents) assert.equal(fitted.get('laptop'),1);
  }
  assert.equal(original.get('diesel'),2004);
});

test('share link restores amounts and names, keeps updated fuel prices and has no salary, bills or query',()=>{
  for (const key of ['petrol','diesel']) {
    const products=catalog([{key,quantity:55,unitCost:1.5242}]);
    const chosen=api.basketSuggestion(products, budget.total, 'all', new Map());
    assert.ok(chosen.has(key));
    chosen.set(key, 500);
    chosen.set('avocado', 4);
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

test('the read-only page keeps previously shared links and the return to calculator',()=>{
  const link=api.sharedBasketUrl('https://example.org/',api.basketSummary(budget,prices,original),2026,true,0,0);
  assert.equal(api.readSharedBasket(new URL(link).hash).phrase,'galėjau įsigyti');
  {
    const html=fs.readFileSync(path.join(__dirname,'..','docs','krepselis.html'),'utf8');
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

test('already shared purchase-only links remain readable after removing the extra mode', () => {
  const url = 'https://example.org/krepselis.html#v1.WzIwMjYsMTU4MTc0LG51bGwsMCw4LDAsW1sibGFwdG9wIiwxLDEzMzIzMzAwXSxbInBob25lIiwxLDE5OTk5MDBdLFsiZ3ltIiwxLDI0OTkwMF1dXQ';
  const received = api.readSharedBasket(new URL(url).hash);
  assert.equal(received.purchasesOnly,true);
  assert.equal(received.basket.employer,'');
  assert.equal(received.basket.items.length,3);
  assert.equal(clean(received.basket.total),'1 581,74 €');
  const withEmployer = api.basketSummary(budget,prices,original);
  assert.equal(api.readSharedBasket(new URL(api.sharedBasketUrl('https://example.org/',withEmployer,2026,false,8,0)).hash), null);
});

test('current links use litres and avocados, previous links still return the old basket', () => {
  const old = [2026, 855260, 35088, 0, 0, 0, [['tankD', 40, 1000000]]];
  const receipt = api.readSharedBasket('#v1.' + Buffer.from(JSON.stringify(old)).toString('base64url'));
  assert.equal(receipt.basket.items[0].quantity, '40 bakų');
  assert.equal(clean(receipt.basket.spent), '4 000,00 €');
  const fresh = new Map([['avocado',3], ['diesel',5]]);
  const now = api.basketSummary(budget, prices, fresh);
  const link = api.sharedBasketUrl('https://example.org/', now, 2026, false, 0, 0);
  const snapshot = api.readSharedBasket(new URL(link).hash).basket;
  assert.equal(snapshot.items[0].label, 'Avokadas');
  assert.equal(snapshot.items[0].quantity,'3 vnt.');
  assert.equal(snapshot.items[1].quantity,'5 l');
  assert.equal(clean(snapshot.spent),'12,37 €');
});

test('old calculator links reach the basket or the product list as appropriate', () => {
  const script=source('calculator');
  const route=script.slice(script.indexOf('function openLinkedSection()'),script.indexOf('function annualTotals()'));
  for (const hash of ['#krepselis','#mano-krepselis','#palyginimas','#po-viena']) {
    const location=new URL('https://example.org/calc/'+hash);
    const visited=[];
    const history={replaceState(_,title,url){location.href=url;}};
    const element=id=>({id,closest:()=>false,scrollIntoView:()=>visited.push(id)});
    vm.runInNewContext(route+'\nopenLinkedSection();',{
      URL,location,history,element,expandFieldDetails(){},personalResult:{hidden:false,contains:()=>true},
    });
    const id = hash.endsWith('krepselis') ? 'mano-krepselis' : 'po-viena';
    assert.equal(location.hash,'#'+id);
    assert.deepEqual(visited,[id]);
  }
});

test('the calculator and recipient share card libraries and all menu links have a destination', () => {
  for (const page of ['index.html','krepselis.html']) {
    const html=fs.readFileSync(path.join(__dirname,'..','docs',page),'utf8');
    const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
    assert.equal(ids.length,new Set(ids).size);
    if (page === 'index.html') {
      assert.ok(ids.includes('basket-editor'));
      assert.ok(ids.indexOf('mano-krepselis') > ids.indexOf('expand-products'));
      assert.ok(ids.indexOf('mano-krepselis') < ids.indexOf('asmeninis-biudzetas'));
      assert.match(html,/basket\.css\?/);
      assert.match(html,/basket\.js\?/);
    }
    for(const [,file] of html.matchAll(/(?:src|href)="\.\/([\w-]+\.(?:js|css))\?/g)) {
      assert.ok(fs.existsSync(path.join(__dirname,'..','docs',file)),file);
    }
    assert.match(html,/basket-link\.js\?/);
    assert.match(html,/share-card\.js\?/);
    if(page==="index.html") {
      assert.match(html,/basket-share\.js\?/);
      assert.doesNotMatch(html,/received\.js/);
    } else assert.doesNotMatch(html,/basket-share\.js|calculator\.js/);
    for(const [,anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(anchor),anchor);
  }
});

function testEditor(onShare,taxStats) {
  const panel = {open:true};
  const node = tag => ({
    tag, children:[], events:{}, attrs:{}, dataset:{},
    append(...nodes) {this.children.push(...nodes);},
    prepend(...nodes) {this.children.unshift(...nodes);},
    remove(){this.removed=true;},
    replaceChildren(...nodes) {this.children=nodes;},
    closest() {return panel;},
    setAttribute(k,v) {this.attrs[k]=v;},
    hasAttribute(k) {return k in this.attrs;},
    removeAttribute(k) {delete this.attrs[k];},
    addEventListener(k,f) {this.events[k]=f;},
    fire(k) {if(!this.disabled) this.events[k]({preventDefault(){}});},
    showModal(){this.open=true;}, close(){this.open=false; this.fire("close");},
    focus(){}, select(){},
  });
  const summary=node("summary");
  panel.querySelector=selector=>selector==="summary" && summary;
  const doc = {createElement:node};
  const {createBasketEditor}=vm.runInNewContext([
    require('./fixtures/fuel-week.cjs')(),source('comparison'),source('basket'), '({createBasketEditor})',
  ].join('\n'),{document:doc,taxStats});
  const host=node('div'), editor=createBasketEditor(host,onShare);
  editor.update(1000);
  const all = (root=host) => [root,...root.children.filter(n=>!n.removed).flatMap(all)];
  const dialog = all().find(n=>n.tag==='dialog');
  const get = (label,root=host) => all(root).find(n=>n.attrs['aria-label']===label);
  const open = ()=>get('Pasirink prekes').fire('click');
  const tile = id => all(dialog).find(n=>n.dataset.item===id);
  const add = id => {
    open();
    tile(id).fire('click');
    get('Rodyti krepšelį').fire('click');
  };
  const amounts = ()=>all().filter(n=>n.tag==='dd').map(n=>clean(n.textContent));
  return {editor,host,panel,get,add,amounts,summary,dialog,all,open,tile};
}

test('the basket editor combines goods, accepts litres, limits overspending, removes and clears', () => {
  const {editor,panel,get,add,amounts}=testEditor();
  assert.equal(get('Pasirink prekes').disabled,false);
  add('iphone');
  assert.deepEqual(amounts(),['10,00 €','0,00 €','10,00 €']);
  add('avocado');
  get('Didinti kiekį · Avokadas').fire('click');
  add('diesel');
  const input=get('Dyzelinas · kiekis (l)');
  input.value='3,5'; input.fire('input');
  assert.deepEqual(amounts(),['10,00 €','8,41 €','1,59 €']);
  input.value='100'; input.fire('input');
  assert.equal(input.hasAttribute('aria-invalid'),true);
  input.fire('blur');
  assert.equal(input.value,'3,5');
  assert.deepEqual(amounts(),['10,00 €','8,41 €','1,59 €']);
  get('Mažinti kiekį · Avokadas').fire('click');
  get('Pašalinti · Dyzelinas').fire('click');
  assert.deepEqual(amounts(),['10,00 €','0,79 €','9,21 €']);
  get('Ištuštinti krepšelį').fire('click');
  assert.deepEqual(amounts(),['10,00 €','0,00 €','10,00 €']);
  add('milk');
  editor.clear();
  assert.equal(panel.open,false);
  assert.deepEqual(amounts(),['10,00 €','0,00 €','10,00 €']);
});

test('the editor refits after transient changes to salary or fuel price and hides stale totals',()=>{
  const {editor,host,add,amounts,get}=testEditor();
  add('diesel');
  const input=get('Dyzelinas · kiekis (l)');
  input.value='5'; input.fire('input');
  assert.deepEqual(amounts(),['10,00 €','9,75 €','0,25 €']);
  editor.update(0);
  assert.deepEqual(amounts(),['0,00 €','0,00 €','0,00 €']);
  editor.update(1000,[{key:'diesel',quantity:1,unitCost:2}]);
  assert.deepEqual(amounts(),['10,00 €','10,00 €','0,00 €']);
  assert.ok(get('Pasirink prekes').disabled);
  editor.invalidate();
  assert.ok(host.children[1].hidden);
  editor.update(500);
  assert.ok(!host.children[1].hidden);
  assert.deepEqual(amounts(),['5,00 €','4,88 €','0,12 €']);
  editor.update(1000);
  assert.deepEqual(amounts(),['10,00 €','9,75 €','0,25 €']);
});

test('the picker merges repeated items, uses one rounded line price and never overspends',()=>{
  const {editor,get,add,amounts}=testEditor();
  editor.update(249);
  add('milk'); add('milk');
  assert.equal(get('Pienas · kiekis (l)').value,'2');
  assert.deepEqual(amounts(),['2,49 €','2,49 €','0,00 €']);
  assert.ok(get('Didinti kiekį · Pienas').disabled);
  editor.clear();
  editor.update(79);
  add('avocado');
  const input=get('Avokadas · kiekis (vnt.)');
  for(const raw of ['0','1,5','-1','1e3','']) {
    input.value=raw; input.fire('input');
    assert.equal(input.hasAttribute('aria-invalid'),true);
    input.fire('blur');
    assert.equal(input.value,'1');
  }
  assert.deepEqual(amounts(),['0,79 €','0,79 €','0,00 €']);
  editor.clear();
  editor.update(20);
  add('diesel');
  assert.equal(get('Dyzelinas · kiekis (l)').value,'0,1');
  assert.deepEqual(amounts(),['0,20 €','0,20 €','0,00 €']);
});

test('opening an empty basket by hand shows 47 product photos with search, but links and updates do not open it',()=>{
  const {editor,panel,summary,dialog,get,tile,all}=testEditor();
  assert.ok(!dialog.open);
  panel.open=false;
  editor.update(400000);
  assert.ok(!dialog.open);
  summary.fire("click");
  assert.ok(panel.open && dialog.open);
  assert.equal(all(dialog).filter(n=>n.className==='price-photo' && n.dataset.sheet && n.dataset.tile).length,47);
  assert.ok(tile("console").children[0].dataset.sheet==="tech");
  const search=get("Ieškok prekės");
  search.value="PS5"; search.fire("input");
  assert.ok(!tile("console").hidden && tile("avocado").hidden);
  search.value="bulves"; search.fire("input");
  assert.ok(!tile("potatoes").hidden && tile("console").hidden);
  search.value=""; search.fire("input");
  assert.ok(!tile("console").hidden && !tile("potatoes").hidden);
  get("Uždaryti prekių langą").fire("click");
  assert.ok(!dialog.open);
});

test('three taps on one photo add three units, both editors allow numeric changes and only a valid selection can be shared',()=>{
  let shared;
  const {editor,dialog,get,open,tile,panel,summary}=testEditor(data=>{shared=data;});
  const share = get("Dalytis krepšeliu");
  assert.ok(share.hidden);
  editor.update(400000);
  open();
  const ps = tile("console"), unitPrice=prices.get("console").cents;
  for(let i=1;i<=3;i++) {
    ps.fire("click");
    assert.equal(tile("console"),ps);
    assert.equal(clean(ps.children[1].textContent), i+" vnt.");
    assert.ok(dialog.open);
  }
  const label="PlayStation 5 Slim · kiekis (vnt.)";
  const modal=get(label,dialog);
  assert.equal(modal.value,"3");
  modal.value="4"; modal.fire("input");
  assert.equal(get(label).value,"4");
  assert.ok(ps.disabled);
  modal.value="8"; modal.fire("input");
  assert.ok(modal.hasAttribute("aria-invalid"));
  modal.fire("blur");
  assert.equal(modal.value,"4");
  get("Rodyti krepšelį").fire("click");
  assert.ok(!dialog.open);
  panel.open=false;
  summary.fire("click");
  assert.ok(!dialog.open);
  const main=get(label);
  main.value="3"; main.fire("input");
  assert.ok(!share.hidden);
  share.fire("click");
  assert.equal(shared.items.length,1);
  assert.equal(shared.items[0].qty,3);
  assert.equal(shared.spent,unitPrice*3);
  assert.equal(shared.left,400000-unitPrice*3);
  open();
  assert.equal(tile("console").children[1].textContent,"3 vnt.");
  editor.invalidate();
  assert.ok(!dialog.open);
  editor.update(400000);
  get("Ištuštinti krepšelį").fire("click");
  assert.ok(share.hidden);
});

test('a tap on the minus in the catalog can undo an addition and frees up the remaining budget',()=>{
  const {editor,dialog,get,open,tile,amounts}=testEditor();
  editor.update(79);
  open();
  const fruit=tile('avocado');
  fruit.fire('click');
  assert.equal(fruit.disabled,true);
  get("Mažinti kiekį · Avokadas",dialog).fire('click');
  assert.equal(fruit.disabled,false);
  assert.deepEqual(amounts(),['0,79 €','0,00 €','0,79 €']);
  editor.update(195);
  tile('diesel').fire('click');
  get("Mažinti kiekį · Dyzelinas",dialog).fire('click');
  assert.deepEqual(amounts(),['1,95 €','0,00 €','1,95 €']);
});

test('only closing a valid non-empty selection signals a finished basket',()=>{
  let n=0;
  const {editor,open,tile,get,dialog}=testEditor(null,{basket(){n++;}});
  open(); dialog.close();
  assert.equal(n,0);
  open();tile('avocado').fire('click');
  get('Mažinti kiekį · Avokadas',dialog).fire('click');
  dialog.close();
  assert.equal(n,0);
  open();tile('avocado').fire('click');editor.invalidate();
  assert.equal(n,0);
  editor.update(1000);
  open();editor.clear();
  assert.equal(n,0);
  open();tile('avocado').fire('click');tile('avocado').fire('click');
  assert.equal(n,0);
  get('Rodyti krepšelį').fire('click');
  assert.equal(n,1);
});
