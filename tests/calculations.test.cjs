const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'docs');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const model = vm.runInNewContext(
  require('./fixtures/fuel-week.cjs')() + read('comparison.js') + read('spending-data.js') + read('insurance-spending.js') +
  '\n({ toCents, employerContribution2026, wageTaxes, grossWagesFromNet, grossWagesFromPayrollNet, wageTaxMonths, selfEmploymentTaxes, vatInPrice, budget2026, personalBudget, comparePrice, referencePrices, buildGpmBreakdown, buildInsuranceBreakdown, vsdfExpenseWeights, psdfExpenseWeights })'
);
const { toCents, employerContribution2026, wageTaxes, grossWagesFromNet, grossWagesFromPayrollNet, wageTaxMonths, selfEmploymentTaxes, vatInPrice, budget2026, personalBudget, comparePrice, referencePrices, buildGpmBreakdown, buildInsuranceBreakdown, vsdfExpenseWeights, psdfExpenseWeights } = model;

test('the allocation heading is the same in the calculator and exported reports', () => {
  const budget = personalBudget({total: 30000, vsd: 10000, psd: 2000});
  assert.equal(budget.title, 'Kaip pasiskirstytų tavo mokesčiai pagal 2027 m. planą?');
  assert.ok(read('index.html').includes('<h2>' + budget.title + '</h2>'));
  assert.ok(read('calculator.js').includes('title: budget.title'));
});

test('the 2026 personal calculation and the 2027 spending scenario have independent years', () => {
  const script = read('calculator.js');
  const { taxYear, planYear } = vm.runInNewContext(read('tax-model.js') + read('spending-data.js')
    + script.match(/const taxYear = [^;]+;/)[0] + '({ taxYear, planYear: currentBudget.year })');
  assert.equal(taxYear, 2026);
  assert.equal(planYear, 2027);
  const [vsd, psd] = buildInsuranceBreakdown({ mode: "wages", vsd: 12520, psd: 6980, year: planYear, contributionYear: taxYear });
  assert.match(vsd.sourceName, /2026/);
  assert.match(psd.sourceName, /2027/);
  assert.equal(vsd.rows.reduce((sum, item) => sum + item.cents, 0), 12520);
  assert.equal(psd.rows.reduce((sum, item) => sum + item.cents, 0), 6980);
  assert.match(script, /buildInsuranceBreakdown\(\{[^}]*year: currentBudget.year/);
  assert.match(script, /buildGpmBreakdown\(reference \? null : gpm, currentBudget.year\)/);
  assert.match(script, /!incomeTaxRules\(taxYear\).monthlyChildAllowance/);
  assert.match(read('index.html'), /id="result-period-label">2026 m\./);
  assert.doesNotMatch(read('index.html') + read('basket-ui.js'), /Dar gali išleisti|Metinės kainos pagal kiekvieną pirkinį/);
  assert.match(read('basket-ui.js'), /over \? "Trūksta" : "Dar liktų"/);
});

test('money rounds decimal half-cents upward', () => {
  assert.equal(toCents(1.005), 101);
  assert.equal(toCents(10.075), 1008);
});

test('employer contributions annualise rounded monthly amounts and accept payslip overrides', () => {
  const annualGross = 3123.47 * 12;
  assert.equal(employerContribution2026(annualGross, 'budget', null).cents, 4529 * 12);
  assert.equal(employerContribution2026(annualGross, 'standard', null).cents, 5529 * 12);
  for (const gross of [6000, annualGross, 200000]) {
    const actual = employerContribution2026(gross, 'standard', 38.12);
    assert.equal(actual.cents, 3812 * 12);
    assert.equal(actual.estimated, false);
    assert.equal(employerContribution2026(gross, 'budget', 0).cents, 0);
  }
  for (const gross of [6000, 200000]) {
    assert.equal(employerContribution2026(gross, 'standard', null).cents, null);
  }
  assert.equal(employerContribution2026(0, 'standard', null).cents, 0);
});

test('2025 employment and special NPD use annual amounts', () => {
  const regular = wageTaxes(24000);
  assert.equal(regular.tax, 413851);
  assert.equal(regular.vsd, 300480);
  assert.equal(regular.psd, 167520);
  assert.equal(regular.net, 1518149);
  assert.equal(wageTaxes(24000, 1000).tax, 423651);
  assert.equal(wageTaxes(24000, 1000).dividend, 15000);
  const onlyDividends = wageTaxes(0, 1000);
  assert.equal(onlyDividends.dividend, 15000);
  assert.equal(onlyDividends.tax + onlyDividends.vsd + onlyDividends.psd, 0);
  assert.equal(wageTaxes(14000, 5000, 0, 9).tax, 60953);
  assert.equal(wageTaxes(90000, 0, 12).tax, 1529520);
  assert.equal(wageTaxes(150000).tax, 3281606);
  assert.equal(wageTaxes(150000).vsd, 1584191);
  assert.equal(wageTaxes(12456).tax, 69840);
  assert.equal(wageTaxes(28647.48).tax, 552346);
  assert.equal(wageTaxes(29000).tax, 560666);
  assert.equal(wageTaxes(34370.67).tax, 687413);
});

test('2025 payroll uses the received amount for GPM and accrued wages for insurance when they differ', () => {
  const decReceivedNextYear = wageTaxes(24400, 0, 0, 0, 26800);
  assert.equal(decReceivedNextYear.tax, 425771);
  assert.equal(decReceivedNextYear.vsd, 335536);
  assert.equal(decReceivedNextYear.psd, 187064);

  const noAccruedWages = wageTaxes(24000, 0, 0, 0, 0);
  assert.equal(noAccruedWages.tax, 413851);
  assert.equal(noAccruedWages.vsd, 0);
  assert.equal(noAccruedWages.psd, 0);

  const overInsuranceCeiling = wageTaxes(24000, 0, 0, 0, 140000);
  assert.equal(overInsuranceCeiling.tax, 413851);
  assert.equal(overInsuranceCeiling.vsd, 1584191);
  assert.equal(overInsuranceCeiling.psd, 977200);
});

test('net wages invert the 2025 model with disability months, alternate insurance and pension contributions', () => {
  assert.equal(grossWagesFromNet(15181.49), 24000);
  const withPension = wageTaxes(24000, 0, 0, 0, undefined, 0.03);
  assert.equal(withPension.pension, 72000);
  assert.equal(withPension.net, 1446149);
  assert.equal(withPension.tax + withPension.vsd + withPension.psd, 881851);
  assert.equal(grossWagesFromNet(14461.49, 0, 0, undefined, 0.03), 24000);
  assert.equal(grossWagesFromNet(14916.29, 0, 0, 26800), 24400);
  assert.equal(grossWagesFromNet(19861.49, 0, 0, 0), 24000);

  for (const gross of [0, 0.01, 12_456, 24_000.01, 28_647.48, 28_647.49, 34_370.67, 126_532.80, 150_000]) {
    const options = [gross > 126_532.80 ? 0 : 4, 0, undefined, 0.03];
    const { net } = wageTaxes(gross, 0, ...options);
    const inferred = grossWagesFromNet(net / 100, ...options);
    assert.ok(Math.abs(toCents(inferred) - toCents(gross)) <= 4);
    assert.equal(wageTaxes(inferred, 0, ...options).net, net);
  }
});

const wages2026 = (gross, { dividend = 0, higherMonths = 0, lowerMonths = 0, pensionRate = 0, useNpd = true } = {}) =>
  wageTaxes(gross, dividend, higherMonths, lowerMonths, undefined, pensionRate, useNpd, 2026);

test('2026 annual NPD follows the new MMA, a single taper and unchanged disability amounts', () => {
  assert.equal(wages2026(13_836).bases[1][1], 896400);
  assert.equal(wages2026(24_000).bases[1][1], 398364);
  assert.equal(wages2026(24_000).tax, 400327);
  assert.equal(wages2026(32_129.88).bases[1][1], 0);
  assert.equal(wages2026(24_000, { higherMonths: 5, lowerMonths: 7 }).bases[1][1], 1303400);
  assert.equal(wages2026(24_000, { dividend: 1_000 }).tax, 410127);
  assert.equal(wages2026(24_000, { dividend: 1_000 }).dividend, 15000);
  assert.equal(wages2026(0, { dividend: 150_000 }).dividend, 2250000);
});

test('2026 wages use 20, 25 and 32 percent GPM, with separate VSD and PSD bases', () => {
  assert.equal(wages2026(83_237.40).tax, 1664748);
  assert.equal(wages2026(100_000).tax, 2083813);
  assert.equal(wages2026(138_729).tax, 3052038);
  const higherWages = wages2026(150_000, { pensionRate: 0.03 });
  assert.equal(higherWages.tax, 3412710);
  assert.equal(higherWages.vsd, 1736887);
  assert.equal(higherWages.psd, 1047000);
  assert.equal(higherWages.pension, 416187);
});

test('2026 net-to-gross estimates reproduce the monthly input, including the initial 1100 euro example', () => {
  const annualNet = 1_100 * 12;
  assert.equal(grossWagesFromNet(annualNet, 0, 0, undefined, 0, true, 2026), 19_824.99);
  assert.equal(grossWagesFromNet(annualNet, 0, 0, undefined, 0.03, true, 2026), 21_071.82);
  assert.equal(grossWagesFromNet(annualNet, 0, 0, undefined, 0, false, 2026), 21_818.17);
  for (const gross of [13_836, 32_129.88, 83_237.40, 138_729, 150_000]) {
    const { net } = wages2026(gross, { pensionRate: 0.03 });
    const inferred = grossWagesFromNet(net / 100, 0, 0, undefined, 0.03, true, 2026);
    // Separate cent rounding can give neighboring gross amounts the same net.
    assert.ok(Math.abs(toCents(inferred) - toCents(gross)) <= 5);
    assert.equal(wages2026(inferred, { pensionRate: 0.03 }).net, net);
  }
});

test('2026 regular payroll can withhold 20 percent while the annual return applies progressive GPM', () => {
  // At 100000 gross, twelve equal payroll payments have 20000 in withheld GPM and 19500 in contributions.
  const gross = grossWagesFromPayrollNet(60_500, 0, 0, undefined, 0, true, 2026);
  assert.equal(gross, 100_000);
  assert.equal(wages2026(gross).net, 5966187);
  assert.equal(grossWagesFromPayrollNet(1_100 * 12, 0, 0, undefined, 0, true, 2026), 19_824.99);
});

test('individual activity tax credit rounds separately', () => {
  const exact = selfEmploymentTaxes(24541.84, 0, 0, true);
  assert.equal(exact.psd, 154172);
  assert.equal(exact.tax, 161003);
  const withMinimum = selfEmploymentTaxes(10000, 2000, 12, false);
  assert.equal(withMinimum.tax, 31145);
  assert.equal(withMinimum.vsd, 90144);
  assert.equal(withMinimum.psd, 86940);
  assert.equal(selfEmploymentTaxes(50000, null, 0, false).tax, 525000);
  assert.equal(selfEmploymentTaxes(50000.08, null, 0, false).tax, 525001);
  const overCeiling = selfEmploymentTaxes(200000, null, 12, false);
  assert.equal(overCeiling.vsd, 1135337);
  assert.equal(overCeiling.psd, 632959);
});

test('2026 individual activity credit phases out at 42500 and higher profit uses the progressive bands', () => {
  // The 30 percent expense allowance leaves exactly 20000, 30000 and 42500 euros of taxable profit.
  const withFlatExpenses = (revenue) => selfEmploymentTaxes(revenue, null, 0, false, 0, 2026);
  assert.equal(withFlatExpenses(28_571.43).tax, 100000);
  assert.equal(withFlatExpenses(42_857.14).tax, 350000);
  assert.equal(withFlatExpenses(60_714.29).tax, 850000);
  assert.equal(withFlatExpenses(70_000).tax, 980000);
  assert.equal(withFlatExpenses(150_000).tax, 2208813);
  const higherProfit = withFlatExpenses(200_000);
  assert.equal(higherProfit.tax, 3092710);
  assert.equal(higherProfit.vsd, 1244769);
  assert.equal(higherProfit.psd, 693969);
});

test('2026 individual activity keeps the PSD floor and accepts eligible prior losses', () => {
  const withMinimum = selfEmploymentTaxes(10_000, 2_000, 12, false, 0, 2026);
  assert.equal(withMinimum.tax, 30664);
  assert.equal(withMinimum.vsd, 90144);
  assert.equal(withMinimum.psd, 96576);
  const taxableProfitExhausted = selfEmploymentTaxes(10_000, 2_000, 4, false, 12_000, 2026);
  assert.equal(taxableProfitExhausted.tax, 0);
  assert.equal(taxableProfitExhausted.vsd, 0);
  assert.equal(taxableProfitExhausted.psd, 32192);
});

test('2025 GPM311 Annex 7 example 5 deducts carried losses before GPM, VSD and PSD', () => {
  const declared = selfEmploymentTaxes(38000, null, 9, false, 1600);
  assert.equal(declared.tax, 208333);
  assert.equal(declared.vsd, 281700);
  assert.equal(declared.psd, 157050);
  const noLoss = selfEmploymentTaxes(38000, null, 9, false);
  assert.equal(noLoss.tax + noLoss.vsd + noLoss.psd, 716870);
});

test('carried losses reduce the insurance base and preserve the PSD minimum with actual expenses', () => {
  const reducedProfit = selfEmploymentTaxes(10000, 2000, 12, false, 1000);
  assert.equal(reducedProfit.tax, 26710);
  assert.equal(reducedProfit.vsd, 78876);
  assert.equal(reducedProfit.psd, 86940);

  const exhaustedProfit = selfEmploymentTaxes(10000, 2000, 4, false, 12000);
  assert.equal(exhaustedProfit.tax, 0);
  assert.equal(exhaustedProfit.vsd, 0);
  assert.equal(exhaustedProfit.psd, 28980);
});

test('included VAT separates standard and 2025 reduced rates', () => {
  assert.equal(vatInPrice(75, 21), 1302);
  assert.equal(vatInPrice(109, 9), 900);
  assert.equal(vatInPrice(105, 5), 500);
});

test('2025 income tax destination shares preserve the known GPM total', () => {
  const regular = buildGpmBreakdown(wageTaxes(24000).tax);
  assert.equal(regular.reference, false);
  assert.deepEqual(Array.from(regular.rows, (row) => row.cents), [209574, 204277]);
  assert.deepEqual(Array.from(regular.rows, (row) => row.share), [0.5064, 0.4936]);
  const reference = buildGpmBreakdown(null);
  assert.equal(reference.reference, true);
  assert.deepEqual(Array.from(reference.rows, (row) => row.cents), [5064, 4936]);
  for (const total of [0, 1, 577, 413851, 100000000]) {
    const { rows } = buildGpmBreakdown(total);
    assert.equal(rows.reduce((sum, row) => sum + row.cents, 0), total);
  }
});

test('personal allocations reconcile to the resident’s taxes, separating insurance to the cent', () => {
  for (const [taxes, insurance] of [[0, 0], [1, 0], [15739, 804], [535010, 124333]]) {
    const budget = personalBudget({ total: taxes + insurance, vsd: insurance, psd: 0 }, budget2026);
    assert.equal(budget.period, '2026 m. planas');
    assert.equal(budget.areas.length, 10);
    assert.equal(budget.areas.reduce((sum, area) => sum + area.cents, 0), taxes);
    assert.ok(Math.abs(budget.areas.find(area => area.label === 'Gynyba').cents - taxes * 4904225 / budget2026.total) < 1);
  }
});

test('purchasing benchmarks apply the full amount separately to each price', () => {
  const phone = referencePrices.find((price) => price.label === 'iPhone 17');
  assert.equal(comparePrice(868327, phone).quantity, 7);
  assert.equal(comparePrice(868327, referencePrices.find((price) => price.label === 'Skalbyklė')).quantity, 26);
  const diesel = referencePrices.find((price) => price.label === 'Dyzelinas');
  assert.equal(diesel.cents, 195);
  assert.equal(comparePrice(868327, diesel).quantity, 4452.9);
  assert.equal(comparePrice(109899, phone).remaining, 109899);
  assert.equal(comparePrice(483, referencePrices.find((price) => price.label === 'Elektra')).quantity, 21);
  assert.ok(referencePrices.every((price) => price.source.date.startsWith('2026')));
});

test('VSD and PSD use their own sources and allocated rows reconcile to the cent', () => {
  assert.equal(vsdfExpenseWeights.reduce((total, [, weight]) => total + weight, 0), 7_888_856_099);
  assert.equal(psdfExpenseWeights.reduce((total, [, weight]) => total + weight, 0), 377_526_675_739);
  const [vsd, psd] = buildInsuranceBreakdown({ mode: 'wages', vsd: 300480, psd: 167520 });
  assert.deepEqual(Array.from(vsd.rows, ({ cents }) => cents), [209280, 47760, 43440]);
  assert.deepEqual(Array.from(psd.rows, ({ cents }) => cents), [124815, 31164, 9888, 1653]);
  const [vsdf, psdf] = buildInsuranceBreakdown({ mode: 'wages', fixed: true });
  assert.deepEqual(Array.from(vsdf.rows, ({ cents }) => cents), [7780, 728, 686, 577, 173, 56]);
  assert.deepEqual(Array.from(psdf.rows, ({ cents }) => cents), [7451, 1860, 590, 99]);
  for (const mode of ['wages', 'self', 'paid', 'none']) {
    for (const amount of [0, 1, 97, 10000, 10000000000]) {
      const funds = buildInsuranceBreakdown({ mode, vsd: amount, psd: amount });
      for (const fund of funds) {
        assert.equal(fund.rows.reduce((total, row) => total + row.cents, 0), fund.total);
        assert.equal(fund.total, mode === 'none' ? 10000 : amount);
      }
      assert.equal(funds[0].rows.length, ['wages', 'self'].includes(mode) ? 3 : 6);
    }
  }
});

test('net-to-gross can use no payroll NPD without changing the annual entitlement', () => {
  const net = 14400;
  const gross = grossWagesFromNet(net, 0, 0, undefined, 0, false);
  const withheld = wageTaxes(gross, 0, 0, 0, undefined, 0, false);
  assert.equal(withheld.net, 1440000);
  assert.equal(withheld.bases[1][1], 0);
  assert.ok(gross > grossWagesFromNet(net));
  assert.ok(wageTaxes(gross).tax < withheld.tax);
});

test('wage comparison uses the same total as the summary, including purchase taxes', () => {
  assert.equal(wageTaxMonths(881851, 2400000), 4.409255);
  const wageTaxesAndContributions = 348833 + 273163 + 152291;
  const purchaseTaxes = 214116 + 72431;
  assert.equal(wageTaxMonths(wageTaxesAndContributions + purchaseTaxes, 2181817).toFixed(1), '5.8');
  assert.equal(wageTaxMonths(1060834, 0), null);
});

test('employer payments count once and stay outside distribution by government functions', () => {
  const employer = employerContribution2026(6472.80 * 12, 'budget', null).cents;
  assert.equal(employer, 9386 * 12);
  const base = { total: 820673, vsd: 248209, psd: 138378, gpm: 275912, excise: 33216 };
  for (const contribution of [0, 35088, employer]) {
    const total = base.total + contribution;
    const plan = personalBudget({...base, total, employer: contribution});
    assert.equal(plan.taxes, 434086);
    assert.equal(plan.insuranceCents, 386587);
    assert.equal(plan.employerCents, contribution);
    assert.equal(plan.areas.reduce((sum, item) => sum + item.cents, 0) + plan.insuranceCents + contribution, total);
  }
});

const nextYear = vm.runInNewContext(read('tax-model.js') + '\n({employerContribution,incomeTaxRules,childRelief})');
const wage2027 = (gross, months=0) => wageTaxes(gross,0,0,0,gross,0,true,2027,months);

test('the 2027 salary and liability agree for the 1100 net starting case', () => {
  const inferred = grossWagesFromPayrollNet(13200,0,0,undefined,0,true,2027);
  assert.equal(inferred,19611.59);
  const {tax,vsd,psd,net} = wage2027(inferred);
  assert.deepEqual([tax,vsd,psd,net],[258733,245537,136889,1320000]);
  const employer = nextYear.employerContribution(inferred,'standard',null,2027);
  assert.equal(employer.cents,34716);
  assert.equal(tax+vsd+psd+employer.cents,675875);
  assert.equal(nextYear.employerContribution(6472.80*12,'budget',null,2027).cents,9386*12);
  assert.equal(nextYear.employerContribution(14000,'standard',null,2027).cents,null);
  assert.equal(nextYear.employerContribution(14000,'standard',25,2027).cents,30000);
  const paid = buildGpmBreakdown(1000000,2027);
  assert.deepEqual(Array.from(paid.rows,r=>r.cents),[496664,483336,20000]);
  assert.match(paid.note,/50,68/);
});

test('2027 NPD, GPM brackets, minima and VSD caps follow 1245 MMA and 2522.15 VDU', () => {
  const rules = nextYear.incomeTaxRules(2027);
  assert.equal(rules.selfContributionCeiling,108452.45);
  assert.equal(rules.wageContributionCeiling,151329);
  assert.equal(wage2027(14940).tax,119520);
  assert.equal(wage2027(15940).tax,149320);
  assert.equal(wage2027(90797.40).tax,1815948);
  assert.equal(wage2027(151329).tax,3329238);
  assert.equal(wage2027(152329).tax,3361238);
  assert.equal(wage2027(152329).vsd,wage2027(151329).vsd);
  assert.equal(wage2027(152329).psd-wage2027(151329).psd,6980);
  assert.equal(selfEmploymentTaxes(0,null,12,false,0,2027).psd,8690*12);
  assert.equal(selfEmploymentTaxes(200000,null,0,false,0,2027).vsd,toCents(108452.45*0.1252));
});

test('2027 child relief follows the VMI 18 month examples and never creates a negative tax', () => {
  const rules = nextYear.incomeTaxRules(2027);
  assert.equal(nextYear.childRelief(12650,18,rules),132588);
  assert.equal(nextYear.childRelief(11275,18,rules,true),23634);
  assert.equal(wage2027(12650,18).childSaving,26518);
  const base = wage2027(19611.59);
  const one = wage2027(19611.59,12);
  assert.equal(one.tax,base.tax-20880);
  assert.equal(one.net,base.net+20880);
  assert.equal(one.vsd+one.psd,base.vsd+base.psd);
  assert.equal(wage2027(170000,12).childSaving,20880);
  assert.equal(wage2027(14940,84).tax,0);
  assert.equal(wage2027(3300,12).tax,0);
  const self = months => selfEmploymentTaxes(30000,null,0,false,0,2027,months);
  assert.equal(self(0).tax-self(6).tax,10440);
  assert.equal(self(120).tax,0);
  assert.equal(selfEmploymentTaxes(0,null,0,false,0,2027,24).tax,0);
  assert.equal(nextYear.childRelief(20000,12,nextYear.incomeTaxRules(2026)),0);
});
