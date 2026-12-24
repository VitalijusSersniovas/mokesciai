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
  slice('function allocationReport(', 'function renderAreaRows('),
  'let result; ({ personalBudget, institutionBudgetRows, allocationReport, currentBudget, manual: x=>{result=x; return annualTotals();} })',
].join('\n'));

test('2027 state chapters follow the revised annex plus the two voted increases', () => {
  const values = [373657,695999,624213,2801576,511659,4952393,921847+35100,491610+8500,7613124,1271947,1985517,4005912,399838,163677,1132261];
  assert.deepEqual(Array.from(transfers.currentBudget.areas, row=>row[2]),values);
  assert.equal(values.reduce((a,b)=>a+b),27945230+35100+8500);
  assert.equal(transfers.currentBudget.defenceMinistry+69983+23125+32030+595,values[5]);
  assert.match(read('index.html'),/4 priedas · valstybės išlaidos/);
  assert.doesNotMatch(read('index.html'),/fund-split|budget-taxes|budget-contributions|projekto 3 priedas|visas dešimt/);
  assert.ok(read('index.html').includes('id="local-amount"'));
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
  assert.equal(rows.length,16);
  assert.ok(!JSON.stringify(rows).includes('savivaldyb'));
  assert.match(rows[0][1],/1\s388,76/);
  assert.match(rows[1][0],/Socialinė apsauga.*27,20/);
  assert.match(rows[2][0],/Valstybės saugumas ir gynyba.*17,69.*239,49/);
  assert.match(rows[3][0],/Švietimas.*14,31/);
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
  slice('function localComparison(', 'function renderMethodSteps('),
  '({ municipalityRates, municipalityEstimate, localComparison, municipalityNames, hundredEuroGpm, remainingAreas })',
].join('\n'));

test('all 60 residence coefficients match the fixed component of the annual plan', () => {
  const {municipalityRates, municipalityEstimate} = towns;
  const reduced = new Map([
    ['Vilniaus miesto',[6582,7053]], ['Kauno miesto',[8480,8862]], ['Neringos',[3074,2655]],
    ['Palangos miesto',[9890,8679]], ['Kauno rajono',[8596,7796]], ['Klaipėdos rajono',[9818,9126]],
    ['Trakų rajono',[9494,8580]], ['Vilniaus rajono',[8291,7276]],
  ]);
  assert.equal(municipalityRates.size,60);
  for(const name of reduced.keys()) assert.ok(municipalityRates.has(name));
  for (const year of [2026,2027]) {
    const fixed = year===2027 ? 4303 : 4353;
    for(const name of municipalityRates.keys()) {
      const rate = reduced.get(name)?.[year-2026] ?? 10000;
      const estimate = municipalityEstimate(100_000_000_000,name,year);
      assert.equal(estimate.coefficient,rate/10000);
      assert.equal(estimate.cents,980*fixed*rate);
      assert.ok(estimate.cents <= buildGpmBreakdown(100_000_000_000,year).rows[0].cents);
    }
  }
});

test('the local forecast is separate from the national pool and rounds only at the end', () => {
  const {municipalityEstimate: estimate} = towns;
  const name = 'Utenos rajono';
  assert.equal(estimate(275912,name,2026).cents,117702);
  assert.equal(estimate(275912,name,2027).cents,116350);
  assert.equal(estimate(275912,name,2027).share,0.421694);
  assert.equal(estimate(100000,name,2027).cents,42169);
  assert.equal(estimate(275912,'Vilniaus miesto',2027).cents,82062);
  assert.equal(estimate(275912,'Neringos',2027).cents,30891);
  assert.equal(estimate(11,'Vilniaus miesto',2027).cents,3);
  assert.equal(estimate(0,name,2027).cents,0);
  assert.equal(estimate(5000,name,2025),null);
  assert.equal(estimate(5000,'',2027),null);
  for (const bad of [null,-1,0.5,NaN,Infinity]) assert.equal(estimate(bad,name,2027),null);
});

test('one personal estimate in the report, no aggregate or explanatory paragraphs', () => {
  const totals=Object.freeze({total:697587,employer:35088,vsd:248209,psd:138378,gpm:275912});
  const name='Utenos rajono';
  assert.equal(towns.localComparison(totals,''),null);
  assert.equal(towns.localComparison({manual:true,gpm:null},name),null);
  assert.equal(towns.localComparison({...totals,gpm:0},name),null);
  const local=towns.localComparison(totals,name);
  const budget=transfers.personalBudget(totals);
  const original=transfers.allocationReport(budget);
  const selected=transfers.allocationReport(budget,local);
  assert.equal(selected.headerRows,2);
  assert.equal(original.headerRows,1);
  assert.equal(selected.rows[0].length,2);
  assert.equal(selected.rows[0][0],'Utenos rajono savivaldybei per metus');
  assert.match(selected.rows[0][1],/≈ 1\s163,50/);
  assert.doesNotMatch(JSON.stringify(selected.rows),/1\s370,36|Visų savivaldybių|VMI|17,18|2026 m\./);
  assert.deepEqual(selected.rows.slice(1),original.rows);
  assert.match(local.comparison,/2026.*1\s177,02/);
  assert.deepEqual(Array.from(local.steps, ([label,value])=>value.replace(/\s/g,'')),
    ['2759,12€','2703,94€','1163,50€','1163,50€']);
  assert.match(local.steps[2][0],/43,03/);
  assert.match(local.steps[3][0],/100\s%/);
  const html=read('index.html');
  const main=html.slice(html.indexOf('id="panel-areas"'),html.indexOf('class="report-actions"'));
  assert.doesNotMatch(main,/visoms savivaldybėms|VMI|local-steps|Kaip gavome|local-comparison/i);
  assert.ok(html.indexOf('id="local-steps"')>html.indexOf('id="metodika"'));
  assert.match(html,/Politinio komiteto „STIPRI UTENA“ pirmininkas/);
  assert.match(read('styles.css'),/\.initiative-credit img \{[^}]*object-fit:contain/);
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
  for(const data of [empty,zero]) {
    const report=transfers.allocationReport(transfers.personalBudget(data));
    assert.ok(!JSON.stringify(report.rows).includes('savivaldyb'));
    assert.match(report.rows[0][1],/200,00/);
  }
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

test('every municipality has a balanced 100 euro example and Utena is listed first', () => {
  const names = towns.municipalityNames();
  assert.equal(names[0], 'Utenos rajono');
  assert.equal(new Set(names).size, 60);
  assert.deepEqual(names.slice(1), names.slice(1).sort(new Intl.Collator('lt-LT').compare));
  assert.equal(towns.hundredEuroGpm('',2027),null);
  for (const name of names) {
    const {local, equalization, variable, defence, state, coefficient} = towns.hundredEuroGpm(name,2027);
    assert.equal(local,Math.round(9800 * 0.4303 * coefficient));
    assert.equal(defence,200);
    assert.equal(state,4833);
    assert.equal(variable,750);
    assert.equal(local + equalization,4217);
    assert.equal(local + equalization + variable + defence + state,10000);
    assert.equal(equalization === 0, coefficient === 1);
  }
  assert.equal(towns.hundredEuroGpm('Utenos rajono',2027).local,4217);
  assert.equal(towns.hundredEuroGpm('Vilniaus miesto',2027).local,2974);
  assert.equal(towns.hundredEuroGpm('Vilniaus miesto',2027).equalization,1243);
  const html = read('index.html');
  assert.ok(html.indexOf('id="hundred-steps"') > html.indexOf('id="savivaldybiu-metodika"'));
  const line = html.match(/<p id="municipality-result"[^>]*>([\s\S]*?)<\/p>/)[1];
  assert.match(line,/Tavo savivaldybei per metus/);
  assert.doesNotMatch(line,/local-share|%/);
});

test('yearly income, purchases and employer are disjoint and match the total', () => {
  const item = {vatOnly:false,excise:341};
  const base = {mode:'wages',tax:275912,vsd:248209,psd:138378,employer:{cents:35088},
    vat:1200, purchases:[item], hasExpenses:true};
  const parts = transfers.manual(base);
  assert.equal(parts.income,662499);
  assert.equal(parts.buying,1541);
  assert.equal(parts.employer,35088);
  for (const entry of [base, {...base, mode:'paid',otherStateTax:3900},
    {...base,mode:'none',employer:null}, {...base,mode:'dividends',employer:null},
    {...base,mode:'pension',employer:null,tax:0,psd:0,vsd:0},
    {...base,mode:'self',employer:null,purchases:[],vat:0,hasExpenses:false}]) {
    const {total,employer,income,buying} = transfers.manual(entry);
    assert.equal(income + buying + employer,total);
    if(entry.mode==='none') assert.equal(income,0);
    if(entry.mode==='paid') assert.equal(income,666399);
    if(entry.mode==='dividends') assert.equal(income,entry.tax);
    if(entry.mode==='self') assert.equal(buying,0);
  }
});

test('all 60 municipal reports stop at the personal GPM amount and preserve the state breakdown', () => {
  const totals={total:1117633, gpm:793388, employer:0, vsd:0, psd:0};
  const b=transfers.personalBudget(totals);
  const local=towns.localComparison(totals,'Utenos rajono');
  assert.equal(local.cents,334567);
  assert.equal(b.state,723586);
  const rest=towns.remainingAreas(b.areas,5);
  assert.deepEqual({...rest},{count:10,cents:171411,basisPoints:2370});
  assert.equal(b.areas.slice(0,5).reduce((s,a)=>s+a.cents,rest.cents),723586);
  assert.equal(b.areas.reduce((s,a)=>s+a.basisPoints,0),10000);
  const report=transfers.allocationReport(b);
  assert.equal(report.groups.length,1);
  const state=report.groups[0];
  assert.match(state.basis,/2027/);
  assert.equal(state.rows.length,15);
  const cents = str=>Number(str.replace(/[^0-9]/g,''));
  assert.equal(state.rows.reduce((s,a)=>s+cents(a[1]),0),cents(state.amount));
  for (const name of towns.municipalityNames()) {
    const estimate=towns.localComparison(totals,name);
    assert.ok(!('spending' in estimate));
    const {groups}=transfers.allocationReport(b,estimate);
    assert.equal(groups.length,2);
    assert.equal(groups[0].basis,'');
    assert.equal(groups[0].rows.length,0);
    assert.equal(groups[0].amount,estimate.amount);
    assert.deepEqual(groups[1],state);
  }
});

test('the 2025 municipal breakdown is retired and only the state has spending rows',()=>{
  const html=read('index.html');
  assert.match(html,/id="local-budget"[^>]*hidden>[\s\S]*?id="municipality-result"[\s\S]*?id="local-amount"/);
  assert.match(html,/id="state-budget"[\s\S]*?id="state-amount"[\s\S]*?Šios sumos paskirstymas pagal sritis[\s\S]*?id="allocation-rows"[\s\S]*?id="other-amount"[\s\S]*?id="state-total"/);
  assert.equal(html.match(/Iš viso · 100 %/g).length,1);
  assert.doesNotMatch(html+script+read('styles.css'),/municipal-2025|local-breakdown|local-rows|local-spending-example|savivaldybiu-islaidos|dataset\/mun-exp/);
  assert.ok(html.indexOf('id="ministry-part"')>html.indexOf('id="metodika"'));
});

const institutionCents = state => Array.from(transfers.institutionBudgetRows(state),
  item=>Number(item.annual.replace(/\D/g,'')));

test('institutions scale with the personal state amount and never consume the entire state budget',()=>{
  const rows=transfers.institutionBudgetRows(723586);
  assert.equal(rows[0].name,'LRT');
  assert.equal(rows[1].name,'Seimo kanceliarija');
  assert.deepEqual(institutionCents(723586),[2059,1536,256,591,10302,5705,304,289,785,468]);
  assert.match(rows[5].name,/Priešgaisrinės/);
  assert.match(rows[6].name,/Iš jų.*112/);
  assert.equal(rows[6].included,true);
  assert.equal(institutionCents(100000)[0],285);
  assert.equal(institutionCents(200000)[0],569);
  assert.deepEqual(institutionCents(0),Array(10).fill(0));
  for(const value of [null,undefined,-5,NaN,Infinity,1.5]) assert.deepEqual(institutionCents(value),[]);
  assert.equal(institutionCents(27_988_830*100_000)[0],7_964_200_000);
});

test('institution amounts exclude contributions and municipal GPM, but include taxes on purchases',()=>{
  const payroll={total:697587,employer:35088,vsd:248209,psd:138378,gpm:275912};
  const from = totals => institutionCents(transfers.personalBudget(totals).state);
  assert.equal(from(payroll)[0],395);
  assert.deepEqual(from(payroll),from({total:275912,gpm:275912,vsd:0,psd:0}));
  assert.deepEqual(from({...payroll,total:797587}),institutionCents(238876));
  assert.deepEqual(from({total:100000,gpm:null,gpmOmitted:true,vsd:0,psd:0}),institutionCents(100000));
  assert.deepEqual(from({total:100000,gpm:null,manual:true,vsd:0,psd:0}),[]);
  assert.equal(from({total:100000,gpm:0,vsd:90000,psd:10000})[0],0);
});

test('the screen and private report update together, clear unavailable values and keep sources unique',()=>{
  const el=()=>({children:[], append(...values){this.children.push(...values);},
    replaceChildren(...values){this.children=values;},textContent:''});
  const nodes=Object.fromEntries(['institution-budgets','institution-base','institution-example',
    'institution-references','lrt-finansavimas'].map(key=>[key,el()]));
  const api=vm.runInNewContext([
    read('tax-model.js'),read('spending-data.js'),
    slice('function annualLines()', 'function renderRows'),
    slice('function annualTotals()', 'function breakdownRowDetail'),
    slice('function allocationReport(', 'function renderAreaRows('),
    slice('function renderInstitutionSources()', 'element("edit-employer").addEventListener'),
    'const priceReportRows=()=>null, localComparison=()=>null, purchaseResultRow=()=>{},',
    'municipalitySelect={}, publicCalculatorUrl="", cardScope=()=>"",annualHeading=()=>"",purchaseCaveats=()=>"";',
    'let result; renderInstitutionSources();',
    '(x,full=true)=>{result=x; renderInstitutions(personalBudget(annualTotals()).state); return reportData(full);}',
  ].join('\n'),{element:id=>nodes[id],document:{createElement:el}});
  const base={mode:'paid',tax:793388,otherStateTax:324245,vsd:0,psd:0,purchases:[]};
  const list=nodes['institution-budgets'];
  for(const extra of [0,100000,324245]) {
    const {institutions,budget}=api({...base,otherStateTax:extra});
    assert.equal(institutions.year,2027);
    assert.equal(list.children.length,10);
    assert.equal(nodes['institution-references'].children.length,10);
    assert.equal(nodes['lrt-finansavimas'].hidden,false);
    assert.ok(nodes['institution-base'].textContent.includes(budget.groups[0].amount.slice(2)));
    for (const [i,row] of institutions.rows.entries()) {
      assert.equal(list.children[i].children[1].textContent,'≈ '+row.annual);
    }
    assert.ok(nodes['institution-example'].textContent.includes(institutions.rows[0].annual));
  }
  assert.match(nodes['institution-example'].textContent,/7\s235,86.*79\s642\s000.*27\s988\s830\s000.*20,59/);
  assert.equal(api(base,false).institutions,null);
  assert.equal(api({...base,fromReport:true}).institutions,null);
  assert.equal(nodes['lrt-finansavimas'].hidden,true);
  assert.equal(nodes['institution-example'].textContent,'');
  assert.equal(list.children.length,0);
  assert.doesNotMatch(script+read('spending-data.js')+read('index.html')+read('report.js')+read('report-pdf.js'),
    /per metus vienam gyventojui|institutionBudgetPopulation|institutionPopulationDate|šalies vidurkiai/i);
});
