"use strict";

// Amounts in € thousand. Institution comparisons do not increase the visitor's bill.
const budgetAdoption2027 = "https://finmin.lrv.lt/lt/naujienos/seimas-patvirtino-2027-2029-m-valstybes-biudzeta-JIvT/";
const nationalAnnex2027 = "https://lrv.lt/media/viesa/saugykla/2026/11/-KSHiWNDAzk.pdf";
const agencies2027 = "https://finmin.lrv.lt/public/canonical/1792679318/28176/2026-10-22_Dideja_mazeja.pdf";
const amendments2027 = { publicSafety: 35_100, culture: 8_500 };
const safetyBase2027 = 921_847;
const institutionBudgetYear = 2027;
const institutionBudgetPopulation = 2_892_346;
const institutionPopulationDate = "2026-12-01";
// Only a chapter-level increase is available. Preserve the agency ratios
// as estimates and the 112 share of the fire service, without adding them.
const safetyScale = (safetyBase2027 + amendments2027.publicSafety) / safetyBase2027;
const fireServiceEstimate = Math.round(212_571 * safetyScale);
const institutionPlans = [
  ["LRT", 79_642, 20],
  ["Bendrasis pagalbos centras (112)", Math.round(fireServiceEstimate * 10_557.3 / 198_019), 6,
    "https://bpc.lrv.lt/public/canonical/1779098528/2444/2026-1.pdf", "2027 m. įvertis pagal BPC dalį 2026 m."],
  ["Seimo kanceliarija", 59_403, 19], ["Prezidento kanceliarija", 9_886, 19],
  ["Vyriausybės kanceliarija", 22_876, 19],
  ["Policijos departamentas", Math.round(383_859 * safetyScale), null, agencies2027, "2027 m. įvertis pagal viešojo saugumo augimą"],
  ["Priešgaisrinės apsaugos ir gelbėjimo departamentas", fireServiceEstimate, null, agencies2027, "2027 m. įvertis pagal viešojo saugumo augimą"],
  ["Valstybės kontrolė", 11_168, 19], ["Vyriausioji rinkimų komisija", 30_381, 19],
  ["Lietuvos nacionalinis muziejus", 18_114, 21],
];

function institutionBudgetRows() {
  return institutionPlans.map(([name, thousands, page, url, estimate]) => ({
    name, used: compactMoney(thousands * 100000),
    annual: money(Math.round(thousands * 100000 / institutionBudgetPopulation)),
    estimated: Boolean(estimate),
    source: estimate || "2027 m. patobulinto projekto 4 priedas",
    url: (url || nationalAnnex2027) + (page ? "#page=" + page : ""),
  }));
}

// Valstybės gynybos fondo įstatymo 4 straipsnyje nustatytos dalys tūkstantosiomis.
const defenceFundRates = {
  2025: { gpmRate: null, exciseRate: 41 },
  2026: { gpmRate: 20, exciseRate: 80 },
  2027: { gpmRate: 20, exciseRate: 84 },
};

// Municipal shares of GPM after the statutory fund deduction, in millionths.
const municipalGpmRates = { 2025: 506_400, 2026: 504_400, 2027: 506_800 };
// Art. 3(2)(1) and (3), basis points. The local forecast uses the fixed
// component only. Annex 5 describes transfers from pooled national revenue.
const fixedMunicipalRates = {2026: 4353, 2027: 4303};
const municipalityRates = new Map([
  ["Vilniaus miesto", {2026: 6582, 2027: 7053}],
  ["Alytaus miesto", {2026: 10000, 2027: 10000}],
  ["Birštono", {2026: 10000, 2027: 10000}],
  ["Druskininkų", {2026: 10000, 2027: 10000}],
  ["Kauno miesto", {2026: 8480, 2027: 8862}],
  ["Klaipėdos miesto", {2026: 10000, 2027: 10000}],
  ["Marijampolės", {2026: 10000, 2027: 10000}],
  ["Neringos", {2026: 3074, 2027: 2655}],
  ["Palangos miesto", {2026: 9890, 2027: 8679}],
  ["Panevėžio miesto", {2026: 10000, 2027: 10000}],
  ["Šiaulių miesto", {2026: 10000, 2027: 10000}],
  ["Visagino", {2026: 10000, 2027: 10000}],
  ["Akmenės rajono", {2026: 10000, 2027: 10000}],
  ["Alytaus rajono", {2026: 10000, 2027: 10000}],
  ["Anykščių rajono", {2026: 10000, 2027: 10000}],
  ["Biržų rajono", {2026: 10000, 2027: 10000}],
  ["Ignalinos rajono", {2026: 10000, 2027: 10000}],
  ["Jonavos rajono", {2026: 10000, 2027: 10000}],
  ["Joniškio rajono", {2026: 10000, 2027: 10000}],
  ["Jurbarko rajono", {2026: 10000, 2027: 10000}],
  ["Kaišiadorių rajono", {2026: 10000, 2027: 10000}],
  ["Kauno rajono", {2026: 8596, 2027: 7796}],
  ["Kėdainių rajono", {2026: 10000, 2027: 10000}],
  ["Kelmės rajono", {2026: 10000, 2027: 10000}],
  ["Klaipėdos rajono", {2026: 9818, 2027: 9126}],
  ["Kretingos rajono", {2026: 10000, 2027: 10000}],
  ["Kupiškio rajono", {2026: 10000, 2027: 10000}],
  ["Lazdijų rajono", {2026: 10000, 2027: 10000}],
  ["Mažeikių rajono", {2026: 10000, 2027: 10000}],
  ["Molėtų rajono", {2026: 10000, 2027: 10000}],
  ["Pakruojo rajono", {2026: 10000, 2027: 10000}],
  ["Panevėžio rajono", {2026: 10000, 2027: 10000}],
  ["Pasvalio rajono", {2026: 10000, 2027: 10000}],
  ["Plungės rajono", {2026: 10000, 2027: 10000}],
  ["Prienų rajono", {2026: 10000, 2027: 10000}],
  ["Radviliškio rajono", {2026: 10000, 2027: 10000}],
  ["Raseinių rajono", {2026: 10000, 2027: 10000}],
  ["Rokiškio rajono", {2026: 10000, 2027: 10000}],
  ["Skuodo rajono", {2026: 10000, 2027: 10000}],
  ["Šakių rajono", {2026: 10000, 2027: 10000}],
  ["Šalčininkų rajono", {2026: 10000, 2027: 10000}],
  ["Šiaulių rajono", {2026: 10000, 2027: 10000}],
  ["Šilalės rajono", {2026: 10000, 2027: 10000}],
  ["Šilutės rajono", {2026: 10000, 2027: 10000}],
  ["Širvintų rajono", {2026: 10000, 2027: 10000}],
  ["Švenčionių rajono", {2026: 10000, 2027: 10000}],
  ["Tauragės rajono", {2026: 10000, 2027: 10000}],
  ["Telšių rajono", {2026: 10000, 2027: 10000}],
  ["Trakų rajono", {2026: 9494, 2027: 8580}],
  ["Ukmergės rajono", {2026: 10000, 2027: 10000}],
  ["Utenos rajono", {2026: 10000, 2027: 10000}],
  ["Varėnos rajono", {2026: 10000, 2027: 10000}],
  ["Vilkaviškio rajono", {2026: 10000, 2027: 10000}],
  ["Vilniaus rajono", {2026: 8291, 2027: 7276}],
  ["Zarasų rajono", {2026: 10000, 2027: 10000}],
  ["Elektrėnų", {2026: 10000, 2027: 10000}],
  ["Kalvarijos", {2026: 10000, 2027: 10000}],
  ["Kazlų Rūdos", {2026: 10000, 2027: 10000}],
  ["Pagėgių", {2026: 10000, 2027: 10000}],
  ["Rietavo", {2026: 10000, 2027: 10000}],
]);

// The Ministry's annual spending report includes grants. It does not attribute
// expenditure to a person's GPM. Use a single complete year for all 60 towns.
const municipalFunctions = [
  ["I", "Bendros valstybės paslaugos"],
  ["VI", "Gynyba"],
  ["VII", "Viešoji tvarka ir visuomenės apsauga"],
  ["V", "Ekonomika"],
  ["II", "Aplinkos apsauga"],
  ["Home", "Būstas ir komunalinis ūkis"],
  ["XI", "Sveikatos apsauga"],
  ["VIII", "Poilsis, kultūra ir religija"],
  ["XII", "Švietimas"],
  ["IX", "Socialinė apsauga"],
];

function municipalSpending(name, cents) {
  if (!municipalityRates.has(name) || !Number.isSafeInteger(cents) || cents < 0 ||
      typeof municipalOutturn === "undefined" || !Object.hasOwn(municipalOutturn, name)) return null;
  const weights = municipalOutturn[name];
  if (weights.length !== municipalFunctions.length || weights.some(n => !Number.isSafeInteger(n) || n < 0)) return null;
  const sum = weights.reduce((n, value) => n + value, 0);
  if (!sum) return null;
  const amounts = apportion(cents, weights);
  const basisPoints = apportion(10_000, weights);
  const areas = municipalFunctions.map(([id, label], index) => ({
    id, label, share:weights[index] / sum, basisPoints:basisPoints[index], cents:amounts[index],
  })).sort((a,b) => b.share - a.share);
  return {year:2025, total:sum, areas};
}

// Summing the hidden rows, instead of rounding a combined percentage,
// keeps the five rows plus the remainder equal to the full budget.
function remainingAreas(areas, visible) {
  const rest = areas.slice(visible);
  return {
    count: rest.length,
    cents: rest.reduce((sum, area) => sum + area.cents, 0),
    basisPoints: rest.reduce((sum, area) => sum + area.basisPoints, 0),
  };
}

function gpmShares(year) {
  if (!Object.hasOwn(municipalGpmRates, year) || !Object.hasOwn(defenceFundRates, year))
    throw new RangeError("Nėra patikrintų GPM dalybų taisyklių. Metai " + year);
  const defenceShare = (defenceFundRates[year].gpmRate ?? 0) * 1000;
  const municipalShare = Math.round((1_000_000 - defenceShare) * municipalGpmRates[year] / 1_000_000);
  return { municipalShare, defenceShare };
}

function municipalityEstimate(gpm, name, year) {
  const part = municipalityRates.get(name)?.[year];
  const fixed = fixedMunicipalRates[year];
  if (!part || !fixed || !Number.isSafeInteger(gpm) || gpm < 0) return null;
  const retained = 1000 - defenceFundRates[year].gpmRate;
  // Only round each displayed figure. Never use rounded intermediate amounts.
  const denominator = 1000 * 10000 * 10000;
  const value = factor => Number((BigInt(gpm) * BigInt(factor) + BigInt(denominator / 2)) / BigInt(denominator));
  const factor = retained * fixed * part;
  return { name, year, cents: value(factor), share: factor / denominator,
    fixed: fixed / 10000, coefficient: part / 10000,
    afterFund: value(retained * 10000 * 10000), fixedCents: value(retained * fixed * 10000) };
}

// Keep the €100 illustration balanced to the cent. The annual local estimate
// always uses the unrounded rates, never proportions from the illustration.
function hundredEuroGpm(name, year) {
  const local = municipalityEstimate(10_000, name, year);
  if (!local) return null;
  const [towns, state, defence] = buildGpmBreakdown(10_000, year).rows;
  return {
    local: local.cents,
    equalization: local.fixedCents - local.cents,
    variable: towns.cents - local.fixedCents,
    defence: defence.cents,
    state: state.cents,
    coefficient: local.coefficient,
  };
}

function buildGpmBreakdown(cents, year = 2025) {
  const { municipalShare, defenceShare } = gpmShares(year);
  const destinations = [
    ["Visų savivaldybių biudžetams", municipalShare],
    [defenceShare ? "Valstybės biudžetui, atskyrus Gynybos fondo dalį" : "Valstybės biudžetui", 1_000_000 - municipalShare - defenceShare],
  ];
  if (defenceShare) destinations.push(["Valstybės gynybos fondui", defenceShare]);
  const reference = cents === null;
  const total = cents ?? 10_000;
  // Round the two earmarked amounts once. The state keeps the cent remainder.
  const municipal = Math.round(total * municipalShare / 1_000_000);
  const fund = Math.round(total * defenceShare / 1_000_000);
  const amounts = [municipal, total - municipal - fund, fund];
  const note = defenceShare
    ? "Gynybos fondui skiriama 2 % GPM, o visoms savivaldybėms kartu tenka " + (municipalGpmRates[year] / 10000).toLocaleString("lt-LT") + " % likusios sumos."
    : "Pagal 2025 m. biudžeto tvarką GPM dalis apskaičiuojama visoms savivaldybėms kartu.";
  return {
    id: "gpm",
    name: "GPM · Gyventojų pajamų mokestis",
    total,
    reference,
    note: note + " Fiksuotam verslo liudijimo GPM taikoma atskira tvarka.",
    rows: destinations.map(([label, weight], index) => ({ label, cents: amounts[index], share: weight / 1_000_000 })),
    sourceName: year === 2027 ? "2027 m. patobulintas projektas · 3 straipsnis" : defenceShare ? "2026 m. biudžeto patvirtinimo įstatymas" : "VMI · 2025 m. GPM paskirstymas",
    sourceUrl: year === 2027 ? nationalAnnex2027 + "#page=2" : defenceShare
      ? "https://www.e-tar.lt/portal/lt/legalAct/dcff3500df1711f08918e1adc7c5b1ec"
      : "https://www.vmi.lt/evmi/documents/20142/753727/NB_apzvalga_2025m%2B%281%29.pdf/b9db3445-2e7d-de44-8163-e4dd2e467107?t=1777545236783",
  };
}

// Historical state budget by function (thousands of euros).
const budget2026 = {
  year: 2026, status: "approved", period: "2026 m. planas", total: 27515441,
  url: "https://finmin.lrv.lt/public/canonical/1772000387/26778/0_2026-02-25_2023-2028_pagal_FUNKC_po_SVP.pdf",
  municipalUrl: "https://www.vmi.lt/evmi/documents/20142/699840/GPM-paskirstymas-i-savivaldybiu-biudzetus.pdf/97d64b11-afd7-1947-4dd8-8a7d50f2bc87?t=1767168610801#page=7",
  areas: [
    ["GF01", "Bendros valstybės paslaugos", 2811646],
    ["GF02", "Gynyba", 4904225],
    ["GF03", "Viešoji tvarka ir saugumas", 1231052],
    ["GF04", "Ekonomika ir infrastruktūra", 4582365],
    ["GF05", "Aplinkos apsauga", 226195],
    ["GF06", "Būstas ir komunalinis ūkis", 360827],
    ["GF07", "Sveikatos apsauga", 1807615],
    ["GF08", "Poilsis, kultūra ir religija", 555921],
    ["GF09", "Švietimas", 3774023],
    ["GF10", "Socialinė apsauga", 7261572],
  ],
};
// State appropriations by chapter in Annex 4 of the revised bill (thousands
// of euros), including the two increases announced on adoption, once each.
// VI includes KAM, which already includes 896,890 for the Defence Fund.
const budget2027 = {
  year: 2027, status: "approved", allocation: "estimated", adopted: "2026-12-22",
  period: "2027 m. planas · preliminariai",
  total: 27_945_230 + amendments2027.publicSafety + amendments2027.culture,
  url: budgetAdoption2027, annex: nationalAnnex2027 + "#page=19",
  municipalUrl: "https://finmin.lrv.lt/public/canonical/1792577007/28153/SB_2027%20m.%20projektas.pdf#page=1",
  defenceMinistry: 4_826_660,
  areas: [
    ["I", "Valstybės valdymas ir regioninė politika", 373_657],
    ["II", "Aplinka, miškai, klimatas ir žemės tvarkymas", 695_999],
    ["III", "Energetika", 624_213],
    ["IV", "Viešieji finansai ir statistika", 2_801_576],
    ["V", "Ekonomikos konkurencingumas ir informaciniai ištekliai", 511_659],
    ["VI", "Valstybės saugumas ir gynyba", 4_952_393],
    ["VII", "Viešasis saugumas", safetyBase2027 + amendments2027.publicSafety],
    ["VIII", "Kultūra ir visuomenės informavimas", 491_610 + amendments2027.culture],
    ["IX", "Socialinė apsauga ir užimtumas", 7_613_124],
    ["X", "Transportas ir ryšiai", 1_271_947],
    ["XI", "Sveikata", 1_985_517],
    ["XII", "Švietimas, mokslas ir sportas", 4_005_912],
    ["XIII", "Teisingumas", 399_838],
    ["XIV", "Užsienio politika", 163_677],
    ["XV", "Žemės ir maisto ūkis, kaimo plėtra, žuvininkystė ir veterinarija", 1_132_261],
  ],
};

function validateBudget(plan) {
  const chapters = plan.year === 2027;
  const ids = chapters ? "I II III IV V VI VII VIII IX X XI XII XIII XIV XV".split(" ")
    : Array.from({length: 10}, (_, i) => "GF" + String(i + 1).padStart(2, "0"));
  if (![2026, 2027].includes(plan.year) || plan.status !== "approved" || !plan.period.startsWith(String(plan.year)) ||
      (chapters && (plan.adopted !== "2026-12-22" || plan.allocation !== "estimated" ||
        !/^https:\/\//.test(plan.annex) || plan.total !== 27_988_830 ||
        plan.defenceMinistry !== 4_826_660 || plan.areas[5]?.[2] !== 4_952_393)) ||
      !Object.hasOwn(municipalGpmRates, plan.year) || !Object.hasOwn(defenceFundRates, plan.year) ||
      ![plan.url, plan.municipalUrl].every(url => /^https:\/\//.test(url)) ||
      plan.areas.length !== ids.length ||
      plan.areas.some(([id, label, amount], index) => id !== ids[index] || !label ||
        !Number.isSafeInteger(amount) || amount <= 0) ||
      plan.areas.reduce((s, row) => s + row[2], 0) !== plan.total) {
    throw new RangeError("Biudžeto planas nepatvirtintas arba nesutampa duomenys.");
  }
  return plan;
}

const currentBudget = validateBudget(budget2027);
function personalBudget(totals, plan = currentBudget) {
  if (plan !== currentBudget) validateBudget(plan);
  const insurance = totals.vsd + totals.psd;
  const employer = totals.employer ?? 0;
  const taxes = totals.total - insurance - employer;
  // Old shared reports can contain one combined income tax line. Never
  // reinterpret it as all GPM or all central government revenue.
  const unknownGpm = totals.gpm == null && totals.manual && !totals.gpmOmitted;
  const split = buildGpmBreakdown(totals.gpm ?? 0, plan.year);
  const municipal = unknownGpm ? null : split.rows[0].cents;
  const state = unknownGpm ? null : taxes - municipal;
  const weights = plan.areas.map(a => a[2]);
  const amounts = apportion(state ?? 0, weights);
  const basisPoints = apportion(10_000, weights);
  const areas = plan.areas.map(([id, label, amount], i) => {
    const area = {id, label, share: amount / plan.total, basisPoints: basisPoints[i], cents: amounts[i]};
    if (id === "VI") {
      area.ministry = Math.round(state * (plan.defenceMinistry / plan.total));
    }
    return area;
  }).sort((a, b) => b.share - a.share);
  // A funding source within the state portion, not a second expenditure.
  const defence = unknownGpm ? null : (split.rows[2]?.cents ?? 0)
    + Math.round((totals.excise ?? 0) * defenceFundRates[plan.year].exciseRate / 1000);
  const method = unknownGpm
    ? "Šioje senoje ataskaitoje GPM sujungtas su kitais mokesčiais. Norėdamas pamatyti paskirstymą, įvesk GPM atskirai."
    : (plan.year === 2027 ? "2027 m. išlaidų dalis apskaičiavome pagal patobulintą projektą ir 2026 m. gruodžio 22 d. priimtas pataisas." : plan.period + ".")
      + " Valstybės biudžeto proporcijas taikome tik sumai, kuri lieka atskyrus savivaldybių dalį ir įmokas.";
  return { period: plan.period, url: plan.url, municipalUrl: plan.municipalUrl, taxes, state, municipal,
    gpmOmitted: !!totals.gpmOmitted, municipalShare: split.rows[0].share, insuranceCents: insurance, employerCents: employer, defence, areas,
    title: "Kaip pasiskirstytų tavo mokesčiai pagal " + plan.year + " m. planą?",
    basis: "Mokesčiai be draudimo ir darbdavio įmokų – " + money(taxes) + ".",
    insurance: [
      insurance ? "VSD ir PSD – " + money(insurance) + "." : "",
      employer ? "Darbdavio įmoka – " + money(employer) + "." : "",
    ].filter(Boolean).join(" "),
    method,
  };
}
