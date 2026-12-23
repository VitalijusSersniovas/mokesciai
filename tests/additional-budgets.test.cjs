const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', 'docs', file), 'utf8');
const { defenceFundParts, parseDefenceAmount, wageTaxes, buildGpmBreakdown, buildInsuranceBreakdown } = vm.runInNewContext([
  'tax-model.js', 'spending-data.js', 'defence-fund.js', 'insurance-spending.js',
].map(read).join('\n') + '\n({ defenceFundParts, parseDefenceAmount, wageTaxes, buildGpmBreakdown, buildInsuranceBreakdown })');

test('defence examples use the rates for the selected year', () => {
  assert.deepEqual({ ...defenceFundParts(2025, 1000, 100) }, { gpm: null, excise: 410 });
  assert.deepEqual({ ...defenceFundParts(2026, 1000, 100) }, { gpm: 2000, excise: 800 });
  assert.deepEqual({ ...defenceFundParts(2026, 0, null) }, { gpm: 0, excise: null });
  const defence = defenceFundParts(2026, 0.24, 0.06);
  assert.equal(defence.gpm + defence.excise, 1);
  assert.equal(parseDefenceAmount('1\u202f000,50'), 1000.5);
  assert.equal(parseDefenceAmount(''), null);
  for (const invalid of ['-1', '2,001', '10 00', '1e3', '100000001']) {
    assert.ok(Number.isNaN(parseDefenceAmount(invalid)), invalid);
  }
});

test('the payroll example applies the all-municipality rate only to GPM', () => {
  const payroll = wageTaxes(24_000);
  const breakdown = buildGpmBreakdown(payroll.tax);
  assert.equal(breakdown.total, 413_851);
  assert.equal(breakdown.rows[0].label, 'Visų savivaldybių biudžetams');
  assert.equal(breakdown.rows[0].cents, 209_574);
  assert.equal(breakdown.rows[1].cents, 204_277);
});

test('2026 GPM assigns 2% to defence before applying the 50.44% municipality rate', () => {
  const breakdown = buildGpmBreakdown(1_000_000, 2026);
  assert.deepEqual(Array.from(breakdown.rows, ({ cents }) => cents), [494_312, 485_688, 20_000]);
  assert.deepEqual(Array.from(breakdown.rows, ({ share }) => share), [0.494312, 0.485688, 0.02]);
  assert.equal(breakdown.rows[2].label, 'Valstybės gynybos fondui');
  const reference = buildGpmBreakdown(null, 2026);
  assert.equal(reference.reference, true);
  assert.deepEqual(Array.from(reference.rows, ({ cents }) => cents), [4943, 4857, 200]);
});

test('2026 VSD uses contribution rates and estimated PSD allocation uses the published 2026 plan', () => {
  const [vsd, psd] = buildInsuranceBreakdown({ mode: 'wages', vsd: 1252, psd: 698, year: 2026 });
  assert.match(vsd.note, /2026 m\./);
  assert.match(vsd.sourceUrl, /2026-m-sausio/);
  assert.deepEqual(Array.from(vsd.rows, ({ cents }) => cents), [872, 199, 181]);
  assert.match(psd.sourceName, /2026 m\. PSDF planas/);
  assert.equal(psd.rows.reduce((amount, row) => amount + row.cents, 0), 698);

  const [reference] = buildInsuranceBreakdown({ mode: 'wages', fixed: true, year: 2026 });
  assert.equal(reference.reference, true);
  assert.match(reference.sourceName, /2026 m\. VSDF planas/);
});

const script = read('calculator.js');
const slice = (from, to) => script.slice(script.indexOf(from),script.indexOf(to,script.indexOf(from)));
const transfers = vm.runInNewContext([
  read('tax-model.js'), read('spending-data.js'),
  slice('function annualLines()', 'function renderRows'),
  slice('function annualTotals()', 'function breakdownRowDetail'),
  slice('function allocationReport(', 'function renderAllocation('),
  'let result; ({ personalBudget, allocationReport, currentBudget, manual: x=>{result=x; return annualTotals();} })',
].join('\n'));

test('2027 state chapters follow the revised annex plus the two voted increases', () => {
  const values = [373657,695999,624213,2801576,511659,4952393,921847+35100,491610+8500,7613124,1271947,1985517,4005912,399838,163677,1132261];
  assert.deepEqual(Array.from(transfers.currentBudget.areas, row=>row[2]),values);
  assert.equal(values.reduce((a,b)=>a+b),27945230+35100+8500);
  assert.equal(transfers.currentBudget.defenceMinistry+69983+23125+32030+595,values[5]);
  assert.match(read('index.html'),/4 priedas · valstybės išlaidos/);
  assert.doesNotMatch(read('index.html'),/fund-split|budget-taxes|budget-contributions|projekto 3 priedas|visas dešimt/);
  assert.ok(read('index.html').includes('id="municipal-amount"'));
  for(const [url] of read('index.html').matchAll(/mailto:[^"]+/g)) {
    assert.equal(new URL(url).pathname,'vitalijus.sersniovas@lrs.lt');
    assert.deepEqual([...new URL(url).searchParams.keys()],['subject']);
  }
  assert.match(read('index.html'),/mailto:vitalijus\.sersniovas@lrs\.lt/);
});

test('the 1100 euro example separates municipal GPM, state chapters and contributions, also in export', () => {
  const b = transfers.personalBudget({total:697587,employer:35088,vsd:248209,psd:138378,gpm:275912});
  assert.equal(b.municipal,137036);
  assert.equal(b.state,138876);
  assert.equal(b.municipalShare,0.496664);
  assert.deepEqual(Array.from(b.areas.slice(0,5), a=>[a.id,a.cents]),[['IX',37775],['VI',24573],['XII',19877],['IV',13901],['XI',9852]]);
  assert.equal(b.areas[1].ministry,23949);
  const {rows}=transfers.allocationReport(b);
  assert.equal(rows.length,17);
  assert.match(rows[0][1],/1\s370,36/);
  assert.match(rows[1][1],/1\s388,76/);
  assert.match(rows[2][0],/Socialinė apsauga.*27,20/);
  assert.match(rows[3][0],/Valstybės saugumas ir gynyba.*17,69.*239,49/);
  assert.match(rows[4][0],/Švietimas.*14,31/);
});

test('all supported income scenarios balance, including zero, cents, large amounts and consumption only', () => {
  for (const gpm of [0,1,2,25,100,10000,415795,10_000_000_000]) {
    for(const consumption of [0,1,27493,1550000]) {
      const total = gpm+consumption+11111;
      const b=transfers.personalBudget({total,vsd:6000,psd:4000,employer:1111,gpm,excise:Math.floor(consumption/2)});
      assert.equal(b.municipal,Math.round(gpm*496664/1e6));
      const split=buildGpmBreakdown(gpm,2027);
      assert.equal(split.rows.reduce((sum,row)=>sum+row.cents,0),gpm);
      assert.equal(split.rows[0].cents,b.municipal);
      assert.equal(b.areas.reduce((s,a)=>s+a.cents,0)+b.municipal+11111,total);
      assert.ok(b.areas[1].ministry<=b.areas[1].cents);
      assert.ok(b.areas.every(a=>Math.abs(a.cents-b.state*a.share)<1));
    }
  }
});

test('manual other taxes never increase municipal GPM, old combined amounts stay unknown', () => {
  const base={mode:'paid',tax:10000,vsd:2000,psd:500,purchases:[]};
  const totals=transfers.manual({...base,otherStateTax:8000});
  assert.equal(totals.gpm,10000);
  assert.equal(totals.total,20500);
  const b=transfers.personalBudget(totals);
  assert.equal(b.municipal,4967);
  assert.equal(b.state,13033);
  const old=transfers.personalBudget(transfers.manual({...base,fromReport:true}));
  assert.equal(old.municipal,null);
  assert.equal(old.state,null);
  assert.match(transfers.allocationReport(old).rows[0][0],/atskiros GPM/);
  assert.equal(transfers.personalBudget(transfers.manual({mode:'none',purchases:[],vat:3000,hasExpenses:true})).municipal,0);
});

const towns = vm.runInNewContext([
  read('tax-model.js'), read('spending-data.js'), 'const taxYear = calculationYear;',
  slice('const municipalPercent', 'for (const name of'),
  slice('function localComparison(', 'function renderMunicipality('),
  '({ municipalityRates, municipalityEstimate, localComparison })',
].join('\n'));

test('all 60 municipalities divide the whole municipal GPM pool each year', () => {
  const {municipalityRates, municipalityEstimate} = towns;
  assert.equal(municipalityRates.size, 60);
  for (const year of [2026, 2027]) {
    const parts = Array.from(municipalityRates.values(), item => item[year]);
    assert.ok(parts.every(item => Number.isInteger(item) && item > 0));
    assert.equal(parts.reduce((a,b) => a+b, 0), 1_000_000);
    const amounts = Array.from(municipalityRates.keys(), name => municipalityEstimate(1_000_000_000_000, name, year).cents);
    assert.equal(amounts.reduce((a,b) => a+b, 0), year === 2026 ? 494312000000 : 496664000000);
  }
  assert.equal(municipalityEstimate(100000,'Vilniaus miesto',2027).share, 0.211002);
  assert.equal(municipalityEstimate(100000,'Vilniaus rajono',2027).share, 0.040510);
});

test('Utena receives a share of the collective pool, rounding only the final estimate', () => {
  const {municipalityEstimate: estimate} = towns;
  const name = 'Utenos rajono';
  assert.equal(estimate(275912,name,2026).cents, 1748);
  assert.equal(estimate(275912,name,2027).cents, 1718);
  assert.equal(estimate(100000,name,2027).cents, 623);
  assert.equal(estimate(80,name,2027).cents, 0);
  assert.equal(estimate(0,name,2027).cents, 0);
  assert.equal(estimate(5000,name,2025), null);
  assert.equal(estimate(5000,'',2027), null);
  for (const bad of [null, -1, 0.5, NaN, Infinity]) assert.equal(estimate(bad,name,2027), null);
});

test('a municipality selection is an optional personal report note, never added to the total', () => {
  const totals = Object.freeze({total:697587,employer:35088,vsd:248209,psd:138378,gpm:275912});
  const name = 'Utenos rajono';
  assert.equal(towns.localComparison(totals,''), null);
  assert.equal(towns.localComparison({manual:true,gpm:null},name), null);
  const local = towns.localComparison(totals,name);
  assert.match(local.amount,/17,18/);
  assert.match(local.context,/1,2539/);
  assert.match(local.comparison,/2026.*17,48/);
  const budget = transfers.personalBudget(totals);
  const original = transfers.allocationReport(budget);
  const selected = transfers.allocationReport(budget,local);
  assert.match(selected.rows[0][2], /Utenos rajono savivaldybei.*17,18.*17,48/);
  selected.rows[0].pop();
  assert.deepEqual(selected,original);
  assert.equal(towns.localComparison({...totals,gpm:0},name),null);
  assert.match(local.label, /Utenos rajono savivaldybei per metus/);
  assert.match(local.context, /1\s370,36/);
  assert.deepEqual(Array.from(local.steps, ([label, value]) => value.replace(/\s/g,'')),
    ['2759,12€','2703,94€','1370,36€','17,18€']);
  assert.match(local.steps[1][0],/2 %/);
  assert.match(local.steps[2][0],/50,68 %/);
  assert.match(local.steps[3][0],/1,2539/);
});

test('GPM left blank, explicitly zero and combined in an old report stay distinct', () => {
  const name = 'Utenos rajono';
  const base = {mode:'paid', tax:0, vsd:0, psd:25_000, otherStateTax:20_000, purchases:[]};
  const empty = transfers.manual({...base,gpmOmitted:true});
  const zero = transfers.manual(base);
  const old = transfers.manual({...base,fromReport:true});
  assert.equal(empty.gpm,null);
  assert.equal(zero.gpm,0);
  assert.equal(old.gpm,null);
  for (const data of [empty,zero,old]) assert.equal(towns.localComparison(data,name),null);
  const budget = transfers.personalBudget(empty);
  assert.equal(budget.state,20_000);
  assert.match(transfers.allocationReport(budget).rows[0][2], /GPM suma neįvesta/);
  assert.match(transfers.allocationReport(transfers.personalBudget(zero)).rows[0][1],/0,00/);
  assert.equal(transfers.personalBudget(old).municipal,null);
});

test('each local calculation ends at the correct amount and uses only GPM', () => {
  for (const name of towns.municipalityRates.keys()) {
    const totals = {gpm:275912,vsd:1200,psd:500,employer:750,excise:32100,total:315462};
    const local = towns.localComparison(totals, name);
    assert.ok(local.label.startsWith(name));
    assert.equal(local.amount, '≈ ' + local.steps.at(-1)[1]);
    assert.deepEqual(local, towns.localComparison({gpm:totals.gpm},name));
    assert.equal(towns.localComparison({gpm:null},name),null);
  }
});
