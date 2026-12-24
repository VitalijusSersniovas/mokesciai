import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { articleLinks, parseBulletin, mergeRows, fuelRows, applyRows } from '../scripts/update-fuel.mjs';

const read = file => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8');
const model = read('tax-model.js');
const prices = fuelRows(model);
const code = [model,read('comparison.js'),read('spending-data.js'),read('insurance-spending.js')].join('\n');
const api = runInNewContext(code + '\n({currentBudget,validateBudget,personalBudget,institutionBudgetRows,institutionPlans,buildInsuranceBreakdown,pricedComparisons,referencePrices,currentFuel,modelFuel,fuelFor2027})');

test('refreshing the weekly feed leaves retrospective 2026 cards and litre prices unchanged', () => {
  const last = prices.at(-1)[0];
  assert.deepEqual(mergeRows(prices,[],last), prices);
  assert.equal(applyRows(model,prices),model);
  assert.equal(api.currentFuel.date,last);
  const avg = i => Math.round(prices.reduce((s,d)=>s+d[i],0)/5);
  assert.equal(api.currentFuel.euroPerLitre.gas,avg(3)/1000);
  const adjusted=(column,difference)=>Math.round(prices.reduce((s,d)=>s+d[column]+
    (d[0]<'2027-01-01' ? difference * 1.21 : 0),0)/5);
  assert.equal(api.modelFuel.euroPerLitre.gas,adjusted(3,86.2*0.53)/1000);
  assert.equal(api.modelFuel.euroPerLitre.petrol,adjusted(1,24)/1000);
  assert.equal(api.modelFuel.euroPerLitre.diesel,adjusted(2,77.4)/1000);
  assert.equal(api.referencePrices.find(p=>p.label==='Benzinas').cents,172);
  assert.equal(api.referencePrices.find(p=>p.label==='Dyzelinas').cents,195);
  assert.equal(api.pricedComparisons()[0].cents,195);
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
test('personal petrol uses the weighted litre price in a single comparison', () => {
  const items=api.pricedComparisons([{key:'petrol',quantity:100,unitCost:1.55},{key:'petrol',quantity:300,unitCost:1.75}]);
  assert.equal(items[0].label,'Benzinas');
  assert.equal(items[0].cents,170);
  assert.equal(items.filter(i=>i.label.startsWith('Benzinas')).length,1);
  assert.equal(items[0].source.url,'');
});
test('estimated 2027 annual branch totals and personal allocation balance in cents', () => {
  const plan=api.currentBudget;
  assert.equal(plan.year,2027);
  assert.equal(plan.total,27988830);
  assert.equal(plan.areas.length,15);
  assert.equal(plan.adopted,'2026-12-22');
  assert.equal(plan.allocation,'estimated');
  assert.equal(api.validateBudget(plan),plan);
  const b=api.personalBudget({total:820673,vsd:248209,psd:138378,gpm:275912,excise:33216});
  assert.equal(b.state,297050);
  assert.equal(b.municipal,137036);
  assert.equal(b.taxes,434086);
  assert.equal(b.defence,8308);
  assert.equal(b.areas.reduce((s,a)=>s+a.cents,0)+b.municipal+b.insuranceCents,820673);
  assert.ok(b.areas.every((a,i)=>a.cents>=0 && (!i||a.share<=b.areas[i-1].share)));
  for(const overrides of [{status:'draft'},{year:2028},{allocation:'official'},{annex:''},{adopted:''},{total:1},{municipalUrl:''},{defenceMinistry:4952393},{areas:plan.areas.slice(1)}]) {
    assert.throws(()=>api.validateBudget({...plan,...overrides}));
  }
});
test('2026 funds retain historical plan proportions, 2027 institutions use a personal state amount and retain the original sources', () => {
  const [v,p]=api.buildInsuranceBreakdown({mode:'wages',fixed:true,year:2026});
  assert.deepEqual(Array.from(v.rows, r=>r.cents),[7887,731,593,555,177,57]);
  assert.deepEqual(Array.from(p.rows, r=>r.cents),[7336,1989,560,115]);
  const examples=api.institutionBudgetRows(138876);
  assert.equal(examples[0].name,'LRT');
  assert.match(examples[0].annual,/3,95/);
  assert.match(examples.find(r=>r.included).name,/112/);
  assert.equal(examples.length,api.institutionPlans.length);
  assert.ok(api.institutionPlans.every(r=>r.source.includes('2027') && /^https:/.test(r.url)));
});

test('2027 fuel observations never get a second excise adjustment, even across New Year', () => {
  const rows = [['2026-12-31', 1700, 2100, 1000, 'old'], ['2027-01-02', 1710, 2160, 1020, 'new']];
  const mixed = api.fuelFor2027(rows);
  assert.deepEqual({...mixed.euroPerLitre}, { petrol: 1.720, diesel: 2.177, gas: 1.038 });
  const current = api.fuelFor2027(rows.slice(1));
  assert.equal(current.projected, false);
  assert.deepEqual({...current.euroPerLitre}, { petrol: 1.71, diesel: 2.16, gas: 1.02 });
});

test('2027 social funds are distinct and the earmarked part only appears once', () => {
  const [v,p] = api.buildInsuranceBreakdown({mode:'wages',fixed:true,year:2027});
  assert.deepEqual(Array.from(v.rows, r=>r.cents),[7875,691,618,591,169,56]);
  assert.deepEqual(Array.from(p.rows, r=>r.cents),[7473,2001,409,117]);
  assert.match(p.sourceName,/2027.*projekto/);
  const [employee] = api.buildInsuranceBreakdown({mode:'self',vsd:1252,psd:698,year:2027});
  assert.deepEqual(Array.from(employee.rows, r=>r.cents), [872,199,181]);
  const b = api.personalBudget({total:838693,employer:34716,vsd:245537,psd:136889,gpm:258733,excise:37860});
  assert.equal(b.defence,8355);
  assert.equal(b.taxes,421551);
  assert.equal(b.areas.reduce((s,r)=>s+r.cents,0)+b.municipal+b.insuranceCents+b.employerCents,838693);
  assert.equal(b.areas.reduce((s,r)=>s+r.cents,0),b.state);
  assert.deepEqual(Array.from(b.areas.slice(0,5),r=>r.id),['IX','VI','XII','IV','XI']);
  assert.match(b.method,/2026 m. gruodžio 22/);
  const weights = new Map(api.currentBudget.areas.map(([id,,amount])=>[id,amount]));
  assert.equal(weights.get('II'),695999);
  assert.equal(weights.get('VI'),4952393);
  assert.equal(api.currentBudget.defenceMinistry,4826660);
  assert.equal(weights.get('VIII'),500110);
  assert.equal(weights.get('VII'),956947);
  assert.deepEqual(Array.from(api.institutionPlans.filter(x=>x.source.includes('įvertis')), x=>x.name),
    ['Policijos departamentas','Priešgaisrinės apsaugos ir gelbėjimo departamentas','Bendrasis pagalbos centras (112)']);
  assert.throws(()=>api.buildInsuranceBreakdown({year:2028}));
});
