"use strict";

const institutionBudgetYear = 2025;
const institutionBudgetPopulation = 2_889_128;
const institutionBudgetUsed = [
  {
    name: "LRT išlaikymas", used: 7_964_198_257,
    source: "LRT biudžeto vykdymo ataskaita",
    url: "https://apie.lrt.lt/api/uploads/BVA_su_audito_isvada_2025_500f22d407.pdf#page=4",
  },
  {
    name: "Bendrasis pagalbos centras (112)", used: 1_488_784_447,
    source: "PAGD biudžeto vykdymo ataskaita",
    url: "https://pagd.lrv.lt/public/canonical/1773840046/8172/PAGD%20MBVAR%2020251231.pdf#page=41",
  },
  {
    name: "Seimo kanceliarija", used: 5_429_300_000,
    source: "Valstybės biudžeto vykdymas · 8 priedas",
    url: "https://finmin.lrv.lt/public/canonical/1773984051/26904/Priedas_Nr._8_VBV_2025%20m.pdf",
  },
  {
    name: "Lietuvos nacionalinis muziejus", used: 1_698_340_000,
    source: "Valstybės biudžeto vykdymas · 8 priedas",
    url: "https://finmin.lrv.lt/public/canonical/1773984051/26904/Priedas_Nr._8_VBV_2025%20m.pdf",
  },
];

function institutionBudgetRows() {
  return institutionBudgetUsed.map((item) => {
    const annualCents = item.used / institutionBudgetPopulation;
    return {
      ...item,
      used: compactMoney(item.used),
      annual: money(Math.round(annualCents)),
    };
  });
}

function buildGpmBreakdown(cents, year = 2025) {
  const defenceShare = Number(year) === 2026 ? 20_000 : 0;
  // 2026 m. 50,44 % savivaldybėms skaičiuojami nuo likučio, atskaičius 2 % Gynybos fondui.
  const municipalShare = defenceShare ? 494_312 : 506_400;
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

// Finansų ministerija, funkcinė klasifikacija su ES ir kita tarptautine parama.
// Šaltinio vienetas – tūkst. eurų. Skaičiuojama iš stulpelio „Pervesta asignavimų“.
const budget2026 = {
  period: "2026 m. sausis–rugsėjis",
  total: 17958083.9,
  url: "https://finmin.lrv.lt/public/canonical/1792732625/28179/LR%202026%20M.%20%209%20M%C4%96N.%20VALSTYB%C4%96S%20BIUD%C5%BDETO%20%20I%C5%A0LAID%C5%B2%20PLANINI%C5%B2%20IR%20FAKTINI%C5%B2%20DUOMEN%C5%B2%20ATASKAITA%20internetui2.pdf",
  areas: [
    ["GF10", "Socialinė apsauga", 5441123.2], ["GF04", "Ekonomika", 2781531.4],
    ["GF09", "Švietimas", 2662999.4], ["GF02", "Gynyba", 2188404.8],
    ["GF01", "Bendros valstybės paslaugos", 2075598.3], ["GF07", "Sveikatos apsauga", 1361797.6],
    ["GF03", "Viešoji tvarka ir visuomenės apsauga", 791546.1],
    ["GF08", "Poilsis, kultūra ir religija", 363475.0],
    ["GF06", "Būstas ir komunalinis ūkis", 181654.2], ["GF05", "Aplinkos apsauga", 109953.8],
  ],
};
function personalBudget(totals) {
  const insurance = totals.vsd + totals.psd;
  const taxes = totals.total - insurance;
  const amounts = apportion(taxes, budget2026.areas.map(([, , weight]) => weight));
  return {
    period: budget2026.period,
    url: budget2026.url,
    title: "Kaip pasiskirstytų tavo metiniai mokesčiai?",
    basis: "Paskirstoma mokesčių suma – " + money(taxes) + ".",
    insurance: insurance ? "Atskirai apskaičiuotos socialinio ir sveikatos draudimo įmokos – " + money(insurance) + "." : "",
    method: "Sumą paskirstome pagal valstybės biudžeto išlaidų proporcijas (" + budget2026.period
      + ", su ES ir kita tarptautine parama). Tai iliustracija. Konkrečių tavo mokėjimų gavėjai gali skirtis.",
    areas: budget2026.areas.map(([, label], i) => ({ label, cents: amounts[i] })),
  };
}
