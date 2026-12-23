"use strict";

// Lithuania, LEA. Published daily averages in thousandths of €/l. Never fill gaps with invented prices.
const fuelWeek = [
  ["2026-12-14", 1655, 2071, 1041, "kdk-20261214"],
  ["2026-12-15", 1699, 2102, 1045, "kdk-20261215"],
  ["2026-12-16", 1661, 2060, 1030, "treciadienio-ryta-sumazejo-benzino-dyzelino-ir-snd-vidutines-kainos"],
  ["2026-12-17", 1692, 2079, 1041, "ketvirtadienio-ryta-padidejo-benzino-dyzelino-ir-snd-vidutines-kainos"],
  ["2026-12-18", 1680, 2071, 1035, "penktadienio-ryta-sumazejo-benzino-dyzelino-ir-snd-vidutines-kainos"],
];
function fuelSnapshot(rows) {
  const mean = col => Math.round(rows.reduce((sum, r) => sum + r[col], 0) / rows.length) / 1000;
  const [date, , , , slug] = rows.at(-1);
  const period = rows[0][0] + " – " + date;
  return { date, period, url: "https://www.ena.lt/Naujiena/" + slug + "/",
    description: "LEA · " + period + " (" + rows.length + " dienų vidurkis)",
    euroPerLitre: { petrol: mean(1), diesel: mean(2), gas: mean(3) } };
}
// Retail benchmark: adjust only observations that predate the change. A new
// LEA bulletin from 2027 already incorporates the new levy in its pump price.
const fuelExcise = {
  2026: { petrol: 0.562, diesel: 0.5536, gas: 0.3709 },
  2027: { petrol: (466 + 120) / 1000, diesel: (500 + 131) / 1000, gas: (304.1 + 153) / 1000 },
};
const lpgKgPerLitre = 0.53;
function fuelFor2027(rows) {
  const hasOlderDays = rows.some(([date]) => date < "2027-01-01");
  const adjusted = rows.map(([date, petrol, diesel, gas, slug]) => {
    const prices = [petrol, diesel, gas];
    if (date < "2027-01-01") {
      ["petrol", "diesel", "gas"].forEach((key, i) => {
        const unitsPerLitre = key === "gas" ? lpgKgPerLitre : 1;
        prices[i] += (fuelExcise[2027][key] - fuelExcise[2026][key]) * 1000 * unitsPerLitre * 1.21;
      });
    }
    return [date, ...prices, slug];
  });
  const result = fuelSnapshot(adjusted);
  return {...result, projected:hasOlderDays, description:hasOlderDays
    ? "2027 m. įvertis pagal LEA kainas (" + result.period + ") ir akcizo pokytį" : result.description};
}
const currentFuel = fuelSnapshot(fuelWeek);
const modelFuel = fuelFor2027(fuelWeek);

// Keep the completed purchase periods independent of the weekly feed and budget plan.
const calculationYear = 2026;
const annualFuel2026 = {
  euroPerLitre: { petrol: 1.72, diesel: 1.95, gas: 0.82 },
  date: "2026-11-30", period: "2026 m. sausis–lapkritis",
  description: "Lietuvos energetikos agentūra · 2026 m. sausis–lapkritis",
  url: "https://www.ena.lt/uploads/2026-EDAC/2026-12-LEA_METU_APZVALGA_20261207.pdf#page=21",
  gasSource: {
    name: "„Akcijos.lt“ · 2026 m. sausio–lapkričio mėnesinių kainų vidurkis",
    url: "https://akcijos.lt/kuro-kainos/statistika?kuras=dujos-snd",
  },
};

const currency = new Intl.NumberFormat("lt-LT", { style: "currency", currency: "EUR" });
const shortCurrency = new Intl.NumberFormat("lt-LT", { style: "currency", currency: "EUR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const money = (cents) => currency.format(cents / 100);
const compactMoney = (cents) => shortCurrency.format(cents / 100);

function parseInputNumber(input) {
  const raw = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d+)?$/.test(raw)) return null;
  return Number(raw.replace(/\s/g, "").replace(",", "."));
}
function toCents(euros) {
  const scaled = euros * 100;
  return Math.round(scaled + Number.EPSILON * Math.max(1, Math.abs(scaled)));
}

// Historical helpers preserve the inputs of existing saved calculations.
// The calculator provides its own tax year, independently of the spending plan.
const defaultIncomeTaxYear = 2025;
const vdu2027 = 2522.15;
const mma2027 = 1245;
const incomeRulesByYear = {
  2025: {
    firstIncomeTaxThreshold: 126_532.80,
    secondIncomeTaxThreshold: 126_532.80,
    wageContributionCeiling: 126_532.80,
    selfContributionCeiling: 90_681.84,
    minimumMonthlyPsdCents: 7_245,
    annualMinimumWage: 12_456,
    alternativeNpdThreshold: 28_647.48,
    selfFlatTaxRate: 0.15,
    selfCreditRate: 0.10,
  },
  // VMI: 2026 GPM and NPD (GPMĮ 6, 18² and 20); Sodra: 2026 employee and self-employment contribution rules.
  2026: {
    firstIncomeTaxThreshold: 83_237.40,
    secondIncomeTaxThreshold: 138_729,
    wageContributionCeiling: 138_729,
    selfContributionCeiling: 99_422.45,
    minimumMonthlyPsdCents: 8_048,
    annualMinimumWage: 13_836,
    selfCreditRate: 0.15,
  },
  2027: {
    firstIncomeTaxThreshold: toCents(36 * vdu2027) / 100,
    secondIncomeTaxThreshold: toCents(60 * vdu2027) / 100,
    wageContributionCeiling: toCents(60 * vdu2027) / 100,
    selfContributionCeiling: toCents(43 * vdu2027) / 100,
    minimumMonthlyPsdCents: toCents(mma2027 * 0.0698),
    annualMinimumWage: 12 * mma2027,
    selfCreditRate: 0.15,
    monthlyChildAllowance: 87,
    monthlyChildCredit: 17.40,
  },
};
const wageVsdRate = 0.1252;
const wagePsdRate = 0.0698;

function incomeTaxRules(year = defaultIncomeTaxYear) {
  if (!Object.hasOwn(incomeRulesByYear, year)) throw new RangeError("Unsupported income tax year: " + year);
  return incomeRulesByYear[year];
}

function progressiveIncomeTax(euros, rules) {
  const { firstIncomeTaxThreshold, secondIncomeTaxThreshold } = rules;
  return Math.min(euros, firstIncomeTaxThreshold) * 0.20
    + Math.max(0, Math.min(euros, secondIncomeTaxThreshold) - firstIncomeTaxThreshold) * 0.25
    + Math.max(0, euros - secondIncomeTaxThreshold) * 0.32;
}

function wageAmounts(gross, dividend, higherMonths, lowerMonths, accruedInsuranceGross, pensionRate, useNpd, rules, fromPayroll = false) {
  const totalIncome = gross + dividend;
  const ordinaryNpd = totalIncome > (rules.alternativeNpdThreshold ?? Infinity)
    ? Math.max(0, 4_800 - 0.18 * (totalIncome - 7_704))
    : Math.max(0, 8_964 - 0.49 * Math.max(0, totalIncome - rules.annualMinimumWage));
  const annualNpd = useNpd
    ? Math.min(gross, ordinaryNpd * (12 - higherMonths - lowerMonths) / 12 + 1127 * higherMonths + 1057 * lowerMonths)
    : 0;
  // Without a request to apply progressive withholding to cumulative income, rates apply to each payment (GPMĮ 23(7)).
  const incomeTaxBeforeNpd = fromPayroll ? 12 * progressiveIncomeTax(gross / 12, rules) : progressiveIncomeTax(gross, rules);
  // When different rates apply to wages, the annual NPD is allocated proportionally.
  const incomeTax = gross ? incomeTaxBeforeNpd * (1 - annualNpd / gross) : 0;
  const vsdBase = Math.min(accruedInsuranceGross, rules.wageContributionCeiling);
  return {
    annualNpd,
    vsdBase,
    incomeTax,
    vsd: vsdBase * wageVsdRate,
    psd: accruedInsuranceGross * wagePsdRate,
    pension: vsdBase * pensionRate,
  };
}

// A child entitlement is claimed on the annual return by one parent.
// The VMI examples round the income proportion to 0.01% and the monthly
// relief to cents before multiplying by the number of eligible child-months.
function childRelief(income, months, rules, self = false) {
  if (!months || !rules.monthlyChildAllowance) return 0;
  if (!Number.isSafeInteger(months) || months < 0) throw new RangeError("Netinkamas lengvatos mėnesių skaičius");
  const fraction = Math.min(1, Math.round(10000 * income / rules.annualMinimumWage) / 10000);
  return toCents((self ? rules.monthlyChildCredit : rules.monthlyChildAllowance) * fraction) * months;
}

function wageTaxes(gross, dividend = 0, higherMonths = 0, lowerMonths = 0, accruedInsuranceGross = gross, pensionRate = 0, useNpd = true, year = defaultIncomeTaxYear, childMonths = 0) {
  const rules = incomeTaxRules(year);
  const amounts = wageAmounts(gross, dividend, higherMonths, lowerMonths, accruedInsuranceGross, pensionRate, useNpd, rules);
  const childNpd = Math.min(childRelief(gross, childMonths, rules), Math.max(0, toCents(gross - amounts.annualNpd)));
  const childSaving = Math.min(toCents(amounts.incomeTax), Math.round(childNpd * 0.20));
  const tax = toCents(amounts.incomeTax) - childSaving;
  const vsd = toCents(amounts.vsd);
  const psd = toCents(amounts.psd);
  const pension = toCents(amounts.pension);
  return {
    tax,
    ...(childMonths ? {childSaving} : {}),
    dividend: toCents(dividend * 0.15),
    vsd,
    psd,
    pension,
    net: toCents(gross) - tax - vsd - psd - pension,
    bases: [
      ["Metinis darbo užmokestis prieš mokesčius", toCents(gross)],
      ["Metinis NPD", toCents(amounts.annualNpd)],
      ...(childMonths ? [["Papildomas metinis NPD už vaikus", childNpd], ["GPM sumažėjimas už vaikus", childSaving]] : []),
      ["Darbo užmokesčio dalis po NPD", toCents(gross - amounts.annualNpd) - childNpd],
      ["VSD bazė (iki " + money(toCents(rules.wageContributionCeiling)) + ")", toCents(amounts.vsdBase)],
      ["PSD bazė", toCents(accruedInsuranceGross)],
      ...(dividend ? [["Lietuvos įmonių dividendai prieš 15 % GPM", toCents(dividend)]] : []),
    ],
  };
}

function inferGrossWages(annualNet, higherMonths, lowerMonths, accruedInsuranceGross, pensionRate, useNpd, rules, fromPayroll) {
  const amountsAtGross = (gross) =>
    wageAmounts(gross, 0, higherMonths, lowerMonths, accruedInsuranceGross ?? gross, pensionRate, useNpd, rules, fromPayroll);
  const netCents = toCents(annualNet);
  let low = 0;
  let high = 2 * (netCents + toCents(accruedInsuranceGross ?? 0)) + 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const gross = middle / 100;
    const amounts = amountsAtGross(gross);
    const net = gross - amounts.incomeTax - amounts.vsd - amounts.psd - amounts.pension;
    if (net * 100 < netCents) low = middle + 1;
    else high = middle;
  }

  // Compare nearby cent amounts because the separate deductions can round in different directions.
  let closest = low;
  let difference = Infinity;
  for (let candidate = Math.max(0, low - 5); candidate <= low + 5; candidate += 1) {
    const { incomeTax, vsd, psd, pension } = amountsAtGross(candidate / 100);
    const net = candidate - toCents(incomeTax) - toCents(vsd) - toCents(psd) - toCents(pension);
    const nextDifference = Math.abs(net - netCents);
    if (nextDifference < difference) {
      closest = candidate;
      difference = nextDifference;
    }
  }
  return closest / 100;
}

function grossWagesFromNet(annualNet, higherMonths = 0, lowerMonths = 0, accruedInsuranceGross, pensionRate = 0, useNpd = true, year = defaultIncomeTaxYear) {
  return inferGrossWages(annualNet, higherMonths, lowerMonths, accruedInsuranceGross, pensionRate, useNpd, incomeTaxRules(year), false);
}

function grossWagesFromPayrollNet(annualNet, higherMonths = 0, lowerMonths = 0, accruedInsuranceGross, pensionRate = 0, useNpd = true, year = defaultIncomeTaxYear) {
  return inferGrossWages(annualNet, higherMonths, lowerMonths, accruedInsuranceGross, pensionRate, useNpd, incomeTaxRules(year), true);
}

// Both estimates assume the first occupational risk group and the ordinary unemployment rate.
function employerContribution2026(annualGross, profile, monthlyPaid) {
  return employerContribution(annualGross, profile, monthlyPaid, 2026);
}
function employerContribution(annualGross, profile, monthlyPaid, year) {
  if (monthlyPaid !== null) {
    return { cents: toCents(monthlyPaid) * 12, estimated: false, basis: "Pagal įvestą mėnesio įmoką iš algalapio." };
  }
  const rules = incomeTaxRules(year);
  if (annualGross > 0 && annualGross < rules.annualMinimumWage) {
    return { cents: null, basis: "Atlyginimas mažesnis už MMA, todėl suma priklauso ir nuo įmokų grindų taikymo. Ją gali patikslinti pagal algalapį." };
  }
  if (annualGross > rules.wageContributionCeiling) {
    return { cents: null, basis: "Metinis atlyginimas viršija VSD įmokų lubas. Šiai eilutei naudok faktinį mėnesio įmokų vidurkį." };
  }
  const budget = profile === "budget";
  const rate = budget ? 0.0145 : 0.0177;
  const monthlyCents = toCents(toCents(annualGross / 12) / 100 * rate);
  return {
    cents: monthlyCents * 12,
    estimated: true,
    basis: budget ? "Taikytas 1,45 % biudžetinės įstaigos tarifas." : "Taikytas 1,77 % įprastas neterminuotos sutarties tarifas.",
  };
}

function wageTaxMonths(annualTaxCents, annualGrossCents) {
  return annualGrossCents > 0 ? 12 * annualTaxCents / annualGrossCents : null;
}

function selfEmploymentTaxes(revenue, actualExpenses, minPsdMonths, exemptVsd, carriedLoss = 0, year = defaultIncomeTaxYear, childMonths = 0) {
  const rules = incomeTaxRules(year);
  const flatExpenses = actualExpenses === null;
  const expenses = flatExpenses ? toCents(revenue * 0.30) / 100 : actualExpenses;
  const operatingProfit = Math.max(0, toCents(revenue - expenses));
  const lossDeduction = Math.min(operatingProfit, toCents(carriedLoss));
  const profitAfterLoss = operatingProfit - lossDeduction;
  // The 2025 GPM311 rules, Annex 7 example 5, reduce the insurance base by carried losses.
  const insurableProfit = Math.min(profitAfterLoss * 0.90 / 100, rules.selfContributionCeiling);
  const vsd = exemptVsd ? 0 : toCents(insurableProfit * wageVsdRate);
  const psdMinimum = rules.minimumMonthlyPsdCents * minPsdMonths;
  const psd = Math.max(toCents(insurableProfit * wagePsdRate), psdMinimum);
  const taxableProfit = (flatExpenses ? profitAfterLoss : Math.max(0, profitAfterLoss - vsd - psd)) / 100;
  const creditRate = Math.max(0, rules.selfCreditRate - Math.max(0, taxableProfit - 20_000) / 150_000);
  const credit = toCents(taxableProfit * creditRate);
  const taxBeforeCredit = rules.selfFlatTaxRate === undefined
    ? progressiveIncomeTax(taxableProfit, rules)
    : taxableProfit * rules.selfFlatTaxRate;
  const beforeChildren = Math.max(0, toCents(taxBeforeCredit) - credit);
  const childCredit = Math.min(beforeChildren, childRelief(taxableProfit, childMonths, rules, true));
  const tax = beforeChildren - childCredit;
  return {
    tax, dividend: 0, vsd, psd,
    ...(childMonths ? {childSaving:childCredit} : {}),
    bases: [
      ["Metinės individualios veiklos pajamos", toCents(revenue)],
      ["Išlaidos prieš VSD ir PSD", toCents(expenses)],
      ["Pelnas prieš VSD ir PSD", operatingProfit],
      ...(lossDeduction ? [["Atskaityti ankstesnių metų mokestiniai nuostoliai", lossDeduction]] : []),
      ["Draudimo įmokų bazė (90 % pelno, iki " + money(toCents(rules.selfContributionCeiling)) + ")", toCents(insurableProfit)],
      ["PSD minimumas pagal įvestus mėnesius", psdMinimum],
      ["GPM apmokestinamasis pelnas", toCents(taxableProfit)],
      ...(credit ? [["GPM kreditas", credit]] : []),
      ...(childMonths ? [["GPM sumažėjimas už vaikus", childCredit]] : []),
    ],
  };
}

function vatInPrice(spendingEuros, rate) {
  return toCents(spendingEuros * rate / (100 + rate));
}

// Allocate whole cents and distribute the remaining cents to the largest remainders.
function apportion(total, weights) {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (!weightSum || !total) return weights.map(() => 0);
  const pieces = weights.map((weight, index) => {
    const exact = total * (weight / weightSum);
    return { index, floor: Math.floor(exact), remainder: exact % 1 };
  });
  const values = pieces.map((piece) => piece.floor);
  const centsLeft = total - values.reduce((sum, value) => sum + value, 0);
  pieces.sort((a, b) => b.remainder - a.remainder);
  for (const piece of pieces.slice(0, centsLeft)) values[piece.index] += 1;
  return values;
}

