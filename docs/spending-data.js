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
    source: estimate || "2027 m. patobulinto projekto 3 priedas",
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
function buildGpmBreakdown(cents, year = 2025) {
  if (!Object.hasOwn(municipalGpmRates, year) || !Object.hasOwn(defenceFundRates, year))
    throw new RangeError("Nėra patikrintų GPM dalybų taisyklių. Metai " + year);
  const defenceShare = (defenceFundRates[year].gpmRate ?? 0) * 1000;
  // Savivaldybių dalis apskaičiuojama po atskaitymo Gynybos fondui.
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
    ? "Gynybos fondui skiriama 2 % GPM, o visoms savivaldybėms kartu tenka " + (municipalGpmRates[year] / 10000).toLocaleString("lt-LT") + " % likusios sumos."
    : "Pagal 2025 m. biudžeto tvarką GPM dalis apskaičiuojama visoms savivaldybėms kartu.";
  return {
    id: "gpm",
    name: "GPM · Gyventojų pajamų mokestis",
    total,
    reference,
    note: note + " Fiksuotam verslo liudijimo GPM taikoma atskira tvarka.",
    rows: destinations.map(([label, weight], index) => ({ label, cents: amounts[index], share: weight / 1_000_000 })),
    sourceName: year === 2027 ? "2027 m. GPM paskirstymo pagrindas · 3 straipsnis" : defenceShare ? "2026 m. biudžeto patvirtinimo įstatymas" : "VMI · 2025 m. GPM paskirstymas",
    sourceUrl: year === 2027 ? nationalAnnex2027 + "#page=2" : defenceShare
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
// 2027: analyst mapping of the 15 activity chapters in Annex 3 to ten public
// categories, not an official COFOG table. Apply the two reported amendments
// once. Source chapters with a different scope are grouped in the methodology.
const [environment2027, housing2027] = apportion(695_999, [414_422, 230_986]);
const defenceMinistry2027 = 4_826_660; // includes 896,890 for the Defence Fund
const budget2027 = {
  year: 2027, status: "approved", allocation: "estimated", adopted: "2026-12-22",
  period: "2027 m. planas · preliminariai",
  total: 27_945_230 + amendments2027.publicSafety + amendments2027.culture,
  municipalTotal: 7_816_993,
  url: budgetAdoption2027, annex: nationalAnnex2027 + "#page=19",
  municipalUrl: "https://finmin.lrv.lt/public/canonical/1797848500/28463/2026-12-21_%2Bsaviv_pagal_funkcijas.pdf",
  areas: [
    ["GF01", "Bendros valstybės paslaugos", 373_657 + 2_801_576 + 163_677, 576_245], // I, IV, XIV
    ["GF02", "Gynyba", defenceMinistry2027, 10_850], // VI, KAM
    ["GF03", "Viešoji tvarka ir saugumas", 4_952_393 - defenceMinistry2027 + safetyBase2027 + amendments2027.publicSafety + 399_838, 75_175], // rest of VI, VII, XIII
    ["GF04", "Ekonomika ir infrastruktūra", 624_213 + 511_659 + 1_271_947 + 1_132_261, 978_256], // III, V, X, XV
    ["GF05", "Aplinkos apsauga", environment2027, 341_777], // II, split using the prior 2027 functional plan
    ["GF06", "Būstas ir komunalinis ūkis", housing2027, 724_951],
    ["GF07", "Sveikatos apsauga", 1_985_517, 184_466], // XI
    ["GF08", "Poilsis, kultūra ir religija", 491_610 + amendments2027.culture, 512_531], // VIII
    ["GF09", "Švietimas, mokslas ir sportas", 4_005_912, 3_382_399], // XII
    ["GF10", "Socialinė apsauga", 7_613_124, 1_030_343], // IX
  ],
};
// Reject drafts, incomplete fiscal tables and mismatched totals before a plan can be selected.
function validateBudget(plan) {
  if ((plan.year === 2027 && (plan.adopted !== "2026-12-22" || plan.allocation !== "estimated" ||
      !/^https:\/\//.test(plan.annex) || plan.total !== 27_988_830)) ||
      plan.status !== "approved" || !plan.period.startsWith(String(plan.year)) ||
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
const currentBudget = validateBudget(budget2027);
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
  const method = (plan.allocation === "estimated"
    ? "2027 m. įvertis pagal 2026 m. gruodžio 22 d. Seimo priimtą biudžetą. 15 veiklos sričių sugrupavome į 10. Savivaldybių GPM dalį paskirstėme pagal jų 2027 m. plano proporcijas. Tai apytikslis palyginimas."
    : plan.period + ". Savivaldybių GPM daliai taikome savivaldybių išlaidų proporcijas, likusiai sumai – valstybės biudžeto proporcijas. Tai iliustracija.")
    + (unknownGpm ? " GPM įvestas kartu su kitais mokesčiais, todėl jų savivaldybių dalies išskirti negalime." : "");
  return { period: plan.period, url: plan.url, municipalUrl: plan.municipalUrl, taxes, state, municipal, insuranceCents: insurance, employerCents: employer, defence, areas,
    title: "Kaip pasiskirstytų tavo mokesčiai pagal " + plan.year + " m. planą?",
    basis: "Mokesčiai be draudimo įmokų – " + money(taxes) + ".",
    insurance: [
      insurance ? "VSD ir PSD – " + money(insurance) + "." : "",
      employer ? "Darbdavio įmoka – " + money(employer) + "." : "",
    ].filter(Boolean).join(" "),
    method,
  };
}
