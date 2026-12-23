"use strict";

const employeeVsdSources = {
  2027: "https://lrv.lt/media/viesa/saugykla/2026/11/Gu9GkRKSZqM.pdf#page=1",
  2025: "https://sodra.lt/wp-content/uploads/2025/08/Imoku-tarifai-draudejams-turintiems-samdomu-darbuotoju2.pdf",
  2026: "https://sodra.lt/nuo-2026-m-sausio-1-d-taikomi-sodros-imoku-tarifai-turintiems-samdomu-darbuotoju",
};
const selfVsdSource = "https://sodra.lt/imoku-tarifai/imoku-tarifai-taikomi-savarankiskai-dirbantiems-asmenims";
const vsdfSource = "https://lrv.lt/media/viesa/saugykla/2026/5/mq0bPXzVC9c.pdf#page=4";
const historicalPsdfSource = "https://ligoniukasa.lrv.lt/public/canonical/1774349223/14064/2025%20m.%20PSDF%20biud%C5%BEeto%20vykdymo%20%20ataskaita.xlsx";

const pensionInsurance = "Pensijų draudimas";
const sicknessInsurance = "Ligos draudimas";
const parentalInsurance = "Motinystės, tėvystės ir vaiko priežiūros išmokos";

// 2025–2027 m. VSD tarifo dalys šimtosiomis procentinio punkto dalimis.
const personalVsdWeights = [
  [pensionInsurance, 872],
  [sicknessInsurance, 199],
  [parentalInsurance, 181],
];

// VSDF 2025 m. biudžeto vykdymo ataskaitos sąnaudos eurais (2.1–2.7).
const vsdfExpenseWeights = [
  [pensionInsurance, 6_137_762_801],
  [sicknessInsurance, 574_109_177],
  ["Nedarbo draudimas", 541_552_528],
  [parentalInsurance, 454_907_332],
  ["Administravimas ir kitos sąnaudos", 136_295_051],
  ["Nelaimingi atsitikimai darbe ir profesinės ligos", 44_229_210],
];

// PSDF 2025 m. biudžeto vykdymo ataskaita, faktinės išlaidos,
// III.1–III.5 straipsniai, euro centais. III.6 finansuojamas iš valstybės asignavimų.
const psdfExpenseWeights = [
  ["Gydymo paslaugos", 281_286_591_141, "Gydytojai, tyrimai, gydymas ligoninėje, slauga ir reabilitacija."],
  ["Vaistai ir medicinos priemonės", 70_231_254_757, "Kompensuojami vaistai, ortopedijos priemonės ir įrangos nuoma."],
  ["Sveikatos programos ir kitos išlaidos", 22_284_727_889, "Prevencijos programos, skiepai ir kitos apmokamos paslaugos."],
  ["Draudimo administravimas ir įmokų surinkimas", 3_724_101_952],
];

// 2026 m. valstybės socialinių fondų biudžetų įstatymo 1 priedas, 2.1–2.7 (tūkst. €).
const vsdfPlan2026 = [6_931_347, 642_727, 521_374, 488_000, 146_384 + 9_000, 50_069];
const vsdf2026Source = "https://www.e-tar.lt/rs/lasupplement/f1223df0d9b011f08918e1adc7c5b1ec/07890c32d9b711f08918e1adc7c5b1ec/#page=5";
// VLK, 2026 plan including allocated reserve, lines 01-05. Exclude state-funded line 06.
const psdfPlan2026 = [3085356, 836792, 235700, 44282 + 3928];
const psdf2026Source = "https://ligoniukasa.lrv.lt/public/canonical/1793188557/14677/Lentel%C4%97%20vie%C5%A1inimui%20apie%202026%20m.%20PSDF.pdf";
// Updated 2027 social funds explanatory note, section 1.2, € thousands.
// The last PSDF line 06 is financed by the State, not by personal PSD.
const vsdfPlan2027 = [7_801_729, 684_989, 612_058, 585_707, 157_974 + 9_000, 56_000];
const vsdf2027Source = "https://lrv.lt/media/viesa/saugykla/2026/11/Gu9GkRKSZqM.pdf#page=3";
const psdfPlan2027 = [3_406_022, 912_114, 186_270, 48_909 + 4_237];
const psdf2027Source = "https://ligoniukasa.lrv.lt/public/canonical/1794832148/14733/2026-10-13%20PSDT%20pos%C4%97d%C5%BEio%20nutarimo%20Nr.%20DT-7-1%20priedas%20Nr.%203.pdf#page=2";
const insurancePlans = {
  2026: { vsd: vsdfPlan2026, psd: psdfPlan2026, vsdUrl: vsdf2026Source, psdUrl: psdf2026Source },
  2027: { vsd: vsdfPlan2027, psd: psdfPlan2027, vsdUrl: vsdf2027Source, psdUrl: psdf2027Source },
};
function buildInsuranceBreakdown({ mode, vsd, psd, fixed = false, year = 2025, contributionYear = year }) {
  const reference = fixed || mode === "none";
  const byVsdRate = !reference && (mode === "wages" || mode === "self");
  const plan = insurancePlans[year];
  if (!plan && year !== 2025) throw new RangeError("Nėra šių metų draudimo duomenų.");
  const vsdPlan = plan ? vsdfExpenseWeights.map(([label], i) => [label, plan.vsd[i]]) : vsdfExpenseWeights;
  const psdPlan = plan ? psdfExpenseWeights.map(([label, , note], i) => [label, plan.psd[i], note]) : psdfExpenseWeights;
  const vsdTotal = reference ? 10_000 : vsd;
  const psdTotal = reference ? 10_000 : psd;
  // Personal VSD uses the contribution year. Spending uses the budget year.
  const vsdNote = byVsdRate
    ? `${contributionYear} m. VSD tarifą sudaro 8,72 % įmokų bazės pensijų draudimui, 1,99 % ligos draudimui ir 1,81 % motinystės draudimui.`
    : "Pavyzdys pagal „Sodros“ fondo " + (plan ? year + " m. planą." : "2025 m. sąnaudų proporcijas.") + " Fondas taip pat gauna darbdavių įmokas ir valstybės biudžeto lėšas.";
  const manualNote = !reference && !byVsdRate ? " Įvestos VSD įmokos sudėtis priklauso nuo draudimo rūšies." : "";
  const personalVsdSource = mode === "self" && contributionYear !== 2027 ? selfVsdSource : employeeVsdSources[contributionYear];

  return [
    {
      id: "vsd",
      name: "VSD · Socialinis draudimas",
      total: vsdTotal,
      reference,
      note: vsdNote + manualNote,
      rows: insuranceRows(vsdTotal, byVsdRate ? personalVsdWeights : vsdPlan),
      sourceName: byVsdRate ? `Socialinis draudimas · ${contributionYear} m. tarifai` : plan ? "„Sodra“ · " + year + " m. VSDF planas" : "„Sodra“ · 2025 m. fondo sąnaudos",
      sourceUrl: byVsdRate ? personalVsdSource : plan?.vsdUrl ?? vsdfSource,
    },
    {
      id: "psd",
      name: "PSD · Sveikatos draudimas",
      total: psdTotal,
      reference,
      rows: insuranceRows(psdTotal, psdPlan),
      sourceName: year === 2027 ? "Valstybinė ligonių kasa · 2027 m. PSDF projekto proporcijos" : year === 2026 ? "Valstybinė ligonių kasa · 2026 m. PSDF planas" : "Valstybinė ligonių kasa · 2025 m. išlaidų duomenys (XLSX)",
      sourceUrl: plan?.psdUrl ?? historicalPsdfSource,
    },
  ];
}

function insuranceRows(total, weights) {
  const amounts = apportion(total, weights.map(([, weight]) => weight));
  return weights.map(([label, , detail], index) => ({ label, cents: amounts[index], detail }));
}
