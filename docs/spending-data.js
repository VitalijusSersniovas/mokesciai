"use strict";

// Approved appropriations, in thousands of euros. Different institutions are comparisons only.
const institutionBudgetYear = 2026;
const institutionBudgetPopulation = 2_892_346;
const institutionPopulationDate = "2026-12-01";
const institutionBudgetSource = "https://finmin.lrv.lt/public/canonical/1768883452/26648/2026-01-20_Dideja_mazeja.pdf";
const institutionPlans = [
  ["LRT", 79642, 19], ["Bendrasis pagalbos centras (112)", 10557.3, 6, "https://bpc.lrv.lt/public/canonical/1779098528/2444/2026-1.pdf"], ["Seimo kanceliarija", 58842, 1],
  ["Prezidento kanceliarija", 10081, 1], ["Vyriausybės kanceliarija", 22801, 2],
  ["Policijos departamentas", 364184, 16], ["Priešgaisrinės apsaugos ir gelbėjimo departamentas", 198019, 16],
  ["Valstybės kontrolė", 10767, 2], ["Vyriausioji rinkimų komisija", 8973, 2],
  ["Lietuvos nacionalinis muziejus", 18130, 22],
];

function institutionBudgetRows() {
  return institutionPlans.map(([name, thousands, page, url]) => ({
    name, used: compactMoney(thousands * 100000),
    annual: money(Math.round(thousands * 100000 / institutionBudgetPopulation)),
    source: (url ? "BPC · I ketv. metinis planas · " : "Finansų ministerija · ") + institutionBudgetYear + " m. planas",
    url: (url || institutionBudgetSource) + "#page=" + page,
  }));
}

// Valstybės gynybos fondo įstatymo 4 straipsnyje nustatytos dalys tūkstantosiomis.
const defenceFundRates = {
  2025: { gpmRate: null, exciseRate: 41 },
  2026: { gpmRate: 20, exciseRate: 80 },
};

// Municipal shares of GPM after the statutory fund deduction, in millionths.
const municipalGpmRates = { 2025: 506_400, 2026: 504_400 };
function buildGpmBreakdown(cents, year = 2025) {
  if (!Object.hasOwn(municipalGpmRates, year) || !Object.hasOwn(defenceFundRates, year))
    throw new RangeError("Nėra patikrintų GPM dalybų taisyklių. Metai " + year);
  const defenceShare = (defenceFundRates[year].gpmRate ?? 0) * 1000;
  // 2026 m. 50,44 % savivaldybėms skaičiuojami nuo likučio, atskaičius 2 % Gynybos fondui.
  const municipalShare = Math.round((1_000_000 - defenceShare) * municipalGpmRates[year] / 1_000_000);
  const destinations = [
    ["Visų savivaldybių biudžetams", municipalShare],
    ["Valstybės biudžetui", 1_000_000 - municipalShare - defenceShare],
  ];
  if (defenceShare) destinations.push(["Valstybės gynybos fondui", defenceShare]);
  const reference = cents === null;
  const total = cents ?? 10_000;
  const amounts = apportion(total, destinations.map(([, weight]) => weight));
  const note = defenceShare
    ? "Gynybos fondui skiriama 2 % GPM, o visoms savivaldybėms kartu tenka 50,44 % likusios sumos."
    : "Pagal 2025 m. biudžeto tvarką GPM dalis apskaičiuojama visoms savivaldybėms kartu.";
  return {
    id: "gpm",
    name: "GPM · Gyventojų pajamų mokestis",
    total,
    reference,
    note: note + " Fiksuotam verslo liudijimo GPM taikoma atskira tvarka.",
    rows: destinations.map(([label, weight], index) => ({ label, cents: amounts[index], share: weight / 1_000_000 })),
    sourceName: defenceShare ? "2026 m. biudžeto patvirtinimo įstatymas" : "VMI · 2025 m. GPM paskirstymas",
    sourceUrl: defenceShare
      ? "https://www.e-tar.lt/portal/lt/legalAct/dcff3500df1711f08918e1adc7c5b1ec"
      : "https://www.vmi.lt/evmi/documents/20142/753727/NB_apzvalga_2025m%2B%281%29.pdf/b9db3445-2e7d-de44-8163-e4dd2e467107?t=1777545236783",
  };
}

// Use the SAME full-year planning period for both sets of functional weights.
// Do not add up the raw budgets. Each tax cent goes through one branch only.
const budget2026 = {
  year: 2026, status: "approved", period: "2026 m. planas", total: 27515441, municipalTotal: 7486764,
  url: "https://finmin.lrv.lt/public/canonical/1772000387/26778/0_2026-02-25_2023-2028_pagal_FUNKC_po_SVP.pdf",
  municipalUrl: "https://finmin.lrv.lt/public/canonical/1772005703/26781/0_2026-02-25_SB_su_2025_vykdymu.pdf",
  // Function, label, state / municipal appropriations in thousands of euros
  areas: [
    ["GF01", "Bendros valstybės paslaugos", 2811646, 551160],
    ["GF02", "Gynyba", 4904225, 10846],
    ["GF03", "Viešoji tvarka ir saugumas", 1231052, 72039],
    ["GF04", "Ekonomika ir infrastruktūra", 4582365, 912838],
    ["GF05", "Aplinkos apsauga", 226195, 317306],
    ["GF06", "Būstas ir komunalinis ūkis", 360827, 655968],
    ["GF07", "Sveikatos apsauga", 1807615, 168525],
    ["GF08", "Poilsis, kultūra ir religija", 555921, 479161],
    ["GF09", "Švietimas", 3774023, 3336772],
    ["GF10", "Socialinė apsauga", 7261572, 982149],
  ],
};
// Reject drafts, incomplete fiscal tables and mismatched totals before a plan can be selected.
function validateBudget(plan) {
  if (plan.status !== "approved" || !plan.period.startsWith(String(plan.year)) ||
      !Object.hasOwn(municipalGpmRates, plan.year) || !Object.hasOwn(defenceFundRates, plan.year) ||
      ![plan.url, plan.municipalUrl].every(url => /^https:\/\//.test(url)) ||
      plan.areas.length !== 10 || new Set(plan.areas.map(a => a[0])).size !== 10 ||
      plan.areas.some(([code, label, national, local]) => !/^GF(0[1-9]|10)$/.test(code) || !label ||
        ![national, local].every(value => Number.isSafeInteger(value) && value >= 0)) ||
      plan.total <= 0 || plan.municipalTotal <= 0 ||
      plan.areas.reduce((s, row) => s + row[2], 0) !== plan.total ||
      plan.areas.reduce((s, row) => s + row[3], 0) !== plan.municipalTotal) {
    throw new RangeError("Biudžeto planas nepatvirtintas arba nesutampa duomenys.");
  }
  return plan;
}
const currentBudget = validateBudget(budget2026);
function personalBudget(totals, plan = currentBudget) {
  if (plan !== currentBudget) validateBudget(plan);
  const insurance = totals.vsd + totals.psd;
  const employer = totals.employer ?? 0;
  const taxes = totals.total - insurance - employer;
  const gpm = totals.gpm ?? 0;
  const excise = totals.excise ?? 0;
  const split = buildGpmBreakdown(gpm, plan.year);
  const municipal = split.rows[0].cents;
  // Defence Fund shares are a memo within the state portion, never additional spending.
  const state = taxes - municipal;
  const stateByArea = apportion(state, plan.areas.map(a => a[2]));
  const municipalByArea = apportion(municipal, plan.areas.map(a => a[3]));
  const areas = plan.areas.map(([id, label], i) => ({
    id, label, cents: stateByArea[i] + municipalByArea[i],
    state: stateByArea[i], municipal: municipalByArea[i],
  })).sort((a, b) => b.cents - a.cents);
  const defence = (split.rows[2]?.cents ?? 0) + Math.round(excise * defenceFundRates[plan.year].exciseRate / 1000);
  const unknownGpm = totals.gpm === null && totals.manual;
  const method = plan.period + ". Savivaldybių GPM daliai taikome savivaldybių išlaidų proporcijas, likusiai sumai – valstybės biudžeto proporcijas. Tai iliustracija."
    + (unknownGpm ? " GPM įvestas kartu su kitais mokesčiais, todėl jų savivaldybių dalies išskirti negalime." : "");
  return { period: plan.period, url: plan.url, municipalUrl: plan.municipalUrl, taxes, state, municipal, insuranceCents: insurance, employerCents: employer, defence, areas,
    title: "Kur preliminariai nukeliauja tavo sumokėti mokesčiai?",
    basis: "Mokesčiai be draudimo įmokų – " + money(taxes) + ".",
    insurance: [
      insurance ? "VSD ir PSD – " + money(insurance) + "." : "",
      employer ? "Darbdavio įmoka – " + money(employer) + "." : "",
    ].filter(Boolean).join(" "),
    method,
  };
}
