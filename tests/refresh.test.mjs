import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { articleLinks, parseBulletin, mergeRows, fuelRows, applyRows } from '../scripts/update-fuel.mjs';

const read = file => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8');
const model = read('tax-model.js');
const prices = fuelRows(model);
const code = [model,read('comparison.js'),read('spending-data.js'),read('insurance-spending.js')].join('\n');
const api = runInNewContext(code + '\n({currentBudget,validateBudget,personalBudget,institutionBudgetRows,buildInsuranceBreakdown,pricedComparisons,referencePrices,currentFuel,withoutExcise})');

test('published five-day prices are chronological and used for fuel cards and tanks', () => {
  const last = prices.at(-1)[0];
  assert.deepEqual(mergeRows(prices,[],last), prices);
  assert.equal(applyRows(model,prices),model);
  assert.equal(api.currentFuel.date,last);
  const avg = i => Math.round(prices.reduce((s,d)=>s+d[i],0)/5);
  assert.equal(api.currentFuel.euroPerLitre.gas,avg(3)/1000);
  assert.equal(api.referencePrices.find(p=>p.label==='Benzinas').cents,avg(1)/10);
  assert.equal(api.referencePrices.find(p=>p.label==='Dyzelinas').cents,avg(2)/10);
  assert.equal(api.pricedComparisons()[0].cents,avg(2)*5);
});
test('refresh reads the average for each fuel, rejects missing prices and foreign links', () => {
  const link='https://www.ena.lt/Naujiena/kdk-20261215/';
  const listing='<a href="'+link+'">Benzino, dyzelino ir SND kainos</a>';
  assert.deepEqual(articleLinks(listing+listing),[link]);
  const article='2026&nbsp;12&nbsp;15 <b>vidutinė dyzelino kaina</b> siekė 2,102 Eur/l, vakar 2,071 Eur/l. Vidutinė benzino kaina sudarė 1,699 Eur/l. Vidutinė SND kaina siekė 1,045 Eur/l.';
  assert.deepEqual(parseBulletin(article,link),['2026-12-15',1699,2102,1045,'kdk-20261215']);
  assert.throws(()=>parseBulletin(article.replace('SND',''),'https://www.ena.lt/Naujiena/a/'));
  assert.throws(()=>parseBulletin(article, 'https://other.example/Naujiena/abc/'));
});
test('weekly update rolls forward with no duplicates, conflicts, future or outlier values', () => {
  const day = new Date(Date.parse(prices.at(-1)[0])+86400000).toISOString().slice(0,10);
  const fresh = [day,1699,2000,1100,'new-day'];
  const changed=mergeRows(prices,[fresh,fresh],day);
  assert.deepEqual(changed,[...prices.slice(1),fresh]);
  assert.deepEqual(fuelRows(applyRows(model,changed)),changed);
  assert.throws(()=>mergeRows(prices,[fresh],prices.at(-1)[0]));
  assert.throws(()=>mergeRows(prices,[fresh,[day,1698,2000,1100,'new-day']],day));
  assert.throws(()=>mergeRows(prices,[[day,0,2000,1100,'new-day']],day));
});
test('personal petrol tank uses a weighted price and the same 50 litres in the comparison', () => {
  const items=api.pricedComparisons([{key:'petrol',quantity:100,unitCost:1.55},{key:'petrol',quantity:300,unitCost:1.75}]);
  assert.equal(items[0].label,'Benzinas · 50 l bakas');
  assert.equal(items[0].cents,8500);
  assert.equal(items.find(i=>i.label==='Benzinas').cents,170);
  assert.equal(items[0].source.url,'');
  assert.equal(api.withoutExcise(null,340,21),null);
  assert.equal(api.withoutExcise(100,99,21),null);
});
test('official annual branch totals and personal allocation balance in cents', () => {
  const plan=api.currentBudget;
  assert.equal(plan.year,2026);
  assert.equal(api.validateBudget(plan),plan);
  const b=api.personalBudget({total:820673,vsd:248209,psd:138378,gpm:275912,excise:33216});
  assert.equal(b.state,297699);
  assert.equal(b.municipal,136387);
  assert.equal(b.taxes,434086);
  assert.equal(b.defence,8175);
  assert.equal(b.areas.reduce((s,a)=>s+a.cents,0)+b.insuranceCents,820673);
  assert.ok(b.areas.every((a,i)=>a.cents===a.state+a.municipal && (!i||a.cents<=b.areas[i-1].cents)));
  for(const overrides of [{status:'draft'},{year:2027},{total:1},{municipalTotal:1},{areas:plan.areas.slice(1)}]) {
    assert.throws(()=>api.validateBudget({...plan,...overrides}));
  }
});
test('2026 funds have separate plan proportions, while institutions are per-resident comparisons', () => {
  const [v,p]=api.buildInsuranceBreakdown({mode:'wages',fixed:true,year:2026});
  assert.deepEqual(Array.from(v.rows, r=>r.cents),[7887,731,593,555,177,57]);
  assert.deepEqual(Array.from(p.rows, r=>r.cents),[7336,1989,560,115]);
  const examples=api.institutionBudgetRows();
  assert.equal(examples[0].name,'LRT');
  assert.match(examples[0].annual,/27,54/);
  assert.match(examples[1].name,/112/);
  assert.ok(examples.every(r=>r.source.includes('2026') && /^https:/.test(r.url)));
});
