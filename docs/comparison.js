"use strict";

const comparisonPriceChecked = annualFuel2026.date;
const earlierRetailPriceCheck = "2026-11-19";

const monthlyRetailSource = {
  name: "Valstybės duomenų agentūra",
  kind: "Lietuvos vidutinė mažmeninė mėnesio kaina",
  date: "2026 m. spalis",
  url: "https://dataportal.gov.lt/lt/datasets/sd005283",
};

const fuelPriceSource = {
  name: "Lietuvos energetikos agentūra",
  kind: "Lietuvos degalinių mažmeninių kainų vidurkis",
  date: annualFuel2026.period,
  url: annualFuel2026.url,
};

const electricityPriceSource = {
  name: "Valstybinė energetikos reguliavimo taryba",
  kind: "Dviejų pusmečių visuomeninių tarifų vidurkis, su PVM",
  date: "2026 m. sausis–gruodis",
  url: "https://vert.lt/Puslapiai/naujienos/2026-metai/2026-05-27/patvirtinti-2026-m--antrojo-pusmecio-visuomeninio-elektros-tiekimo-tarifai.aspx",
};

// Single-SKU offers in cents. Link each retail sample to the product that was priced.
function offerMean(offers) {
  return {
    cents: Math.round(offers.reduce((total, [, cents]) => total + cents, 0) / offers.length),
    source: {name: "Pardavėjų kainos", date: "2026-12-21", url: offers[0][2], offers,
      kind: "Trijų pardavėjų kainų vidurkis · " + offers.map(([name, cents]) => name + " " + money(cents)).join(", ")},
  };
}
function comparisonOffer(id, photo, label, detail, type, cents, unit, name, url, kind = "Pardavėjo kaina su PVM", date = "2026-12-21") {
  return { id, photo, label, detail, type, cents, unit, whole: true, source: {name, url, kind, date} };
}

const referencePrices = [
  { photo: 2, id: "milk", label: "Pienas", detail: "2,5 % riebumo, 2 l pakuotės", type: "Maistas", cents: (259 + 239) / 4, unit: "l",
    source: {name:"„Rimi“", kind:"Dviejų pieno kainų vidurkis. „Dvaro“ 2,59 € ir „Rokiškio naminis“ 2,39 € už 2 l.", date:"2026-12-21",url:"https://www.rimi.lt/e-parduotuve/lt/produktai/pieno-produktai-ir-kiausiniai/pienas/c/SH-11-8"} },
  { photo: 4, id: "power", label: "Elektra", detail: "Visuomeninis tiekimas, vienos zonos planas „Standartinis“", type: "Energija", cents: 23, unit: "kWh", source: electricityPriceSource },
  { photo: 3, id: "diesel", label: "Dyzelinas", type: "Degalai", cents: Math.round(annualFuel2026.euroPerLitre.diesel * 1000) / 10, unit: "l", source: fuelPriceSource },
  { photo: 5, id: "dentist", label: "Danties plombavimas", detail: "Viena helio plomba", type: "Sveikata", cents: 8370, unit: "vnt.", whole: true, source: monthlyRetailSource },
  {
    photo: 7, id: "laptop", label: "Apple MacBook Air", detail: "13,6″, M5, 16 GB RAM, 512 GB SSD, sidabrinis (MDH74ZE/A)", type: "Technika", unit: "vnt.", whole: true,
    ...offerMean([
      ["iStore", 134900, "https://istore.lt/macbook-air-13-6-m5-10c-cpu-16gb-512gb-8c-gpu-mac-os-silver.html"],
      ["Elesen", 134900, "https://www.elesen.lt/it/nesiojami-kompiuteriai/nesiojami-kompiuteriai/mdh74zefsa/apple-macbook-air-13-2026-m5-10c-8c-16-gb-512-gb-eng-sidabro-spalvos-nesiojamasis-kompiuteris"],
      ["Bigbox", 129899, "https://bigbox.lt/product/5408777-nesiojamas-kompiuteris-apple-macbook-air-13-apple-m5-10-cpu-8c-gpu16gb512gb-ssdsilverint-mdh74zea"],
    ]),
  },
  { photo: 3, id: "petrol", label: "Benzinas", type: "Degalai", cents: Math.round(annualFuel2026.euroPerLitre.petrol * 1000) / 10, unit: "l", source: fuelPriceSource },
  { photo: 0, id: "potatoes", label: "Bulvės", type: "Maistas", cents: 64, unit: "kg", source: monthlyRetailSource },
  { photo: 1, id: "pork", label: "Kiaulienos nugarinė", detail: "Be kaulo", type: "Maistas", cents: 484, unit: "kg", source: monthlyRetailSource },
  {
    photo: 9, id: "washer", label: "Skalbyklė", detail: "„Beko BM3WFSU37213WPBB“, 7 kg", type: "Buitis", cents: 32900, unit: "vnt.", whole: true,
    source: { name: "„Senukai“", kind: "Pardavėjo internetinė kaina be lojalumo nuolaidos", date: earlierRetailPriceCheck, url: "https://www.senukai.lt/p/skalbimo-masina-beko-bm3wfsu37213wpbb-7-kg-balta-sp/xqtq" },
  },
  {
    photo: 12, id: "phone", label: "Išmanusis telefonas", detail: "„Samsung Galaxy A17 LTE“, 128 GB", type: "Technika", cents: 19999, unit: "vnt.", whole: true,
    source: { name: "„Elesen“", kind: "Pardavėjo internetinė kaina be lojalumo nuolaidos", date: earlierRetailPriceCheck, url: "https://www.elesen.lt/telefonai/mobilieji-telefonai/mobilieji-telefonai/sm-a175fzkbeue/samsung-galaxy-a17-lte-128gb-juodas-ismanusis-telefonas" },
  },
  {
    photo: 13, id: "broadband", label: "Namų internetas", detail: "INIT MIDI iki 100 Mb/s", type: "Ryšys", cents: 1270, unit: "mėn.",
    source: { name: "INIT", kind: "Neterminuotos sutarties mėnesio mokestis, vienkartiniai mokesčiai atskirai", date: earlierRetailPriceCheck, url: "https://init.lt/internetas/sviesolaidinis-internetas/" },
  },
  {
    photo: 10, id: "boots", label: "Žieminiai batai", detail: "Juodi „AM Shoe“ auliniai", type: "Avalynė", cents: 7499, unit: "poros", whole: true,
    source: { name: "„Deichmann“", kind: "Pardavėjo internetinė kaina su PVM", date: earlierRetailPriceCheck, url: "https://www.deichmann.com/lt-lt/p/am-shoe-zieminiai-auliniai-juoda-163401" },
  },
  {
    photo: 11, id: "castle", label: "Gedimino pilies bokšto bilietas", detail: "Bilietas suaugusiajam", type: "Kultūra", cents: 800, unit: "vnt.", whole: true,
    source: { name: "Lietuvos nacionalinis muziejus", kind: "Pilna bilieto kaina Vilniuje", date: earlierRetailPriceCheck, url: "https://lnm.lt/muziejai/gedimino-pilies-bokstas/" },
  },
  {
    photo: 6, id: "iphone", label: "iPhone 17", detail: "256 GB, juodas", type: "Technika", unit: "vnt.", whole: true,
    ...offerMean([
      ["iStore", 105900, "https://istore.lt/iphone-17-256gb-black.html"],
      ["Varle", 108900, "https://www.varle.lt/mobilieji-telefonai/apple-iphone-17-256gb-black-mg6j4hxa--48259485.html"],
      ["Novastar", 114900, "https://www.novastar.lt/telefonai/ismanieji-telefonai/iphone/mg6j4hxfsa/apple-iphone-17-256-gb-juodas-ismanusis-telefonas"],
    ]),
  },
  comparisonOffer("avocado", 48, "Avokadas", "Vienas avokadas", "Maistas", 79, "vnt.", "„Rimi“",
    "https://www.rimi.lt/e-parduotuve/lt/produktai/vaisiai-darzoves-ir-geles/vaisiai-ir-uogos/avokadai/avokadas-1-vnt/p/219034", "Parduotuvės kainos pavyzdys", "2026-12-23"),
  comparisonOffer("bread", 16, "Ruginė duona, 500 g", "Tamsi, su saulėgrąžomis", "Maistas", 195, "vnt.", "„Rimi“",
    "https://www.rimi.lt/e-parduotuve/lt/produktai/duonos-gaminiai-/duona/juoda-duona/tamsi-rugine-duona-su-saulegrazomis-500g/p/998785"),
  comparisonOffer("eggs", 17, "Kiaušiniai, 10 vnt.", "„Rimi“, M dydžio, ant kraiko laikomų vištų", "Maistas", 249, "pak.", "„Rimi“",
    "https://www.rimi.lt/e-parduotuve/lt/produktai/pieno-produktai-ir-kiausiniai/kiausiniai/2---ant-kraiko-laikomu-vistu-kiausiniai-/ant-kr-laik-vistu-kiaus-rimi-m-10-vnt-/p/803267"),
  comparisonOffer("butter", 18, "Sviestas, 200 g", "„Smetoniškas“, 82 % riebumo", "Maistas", 319, "pak.", "„Rimi“",
    "https://www.rimi.lt/e-parduotuve/lt/produktai/pieno-produktai-ir-kiausiniai/sviestas/sviestas/smetoniskas-sviestas-82-rieb-200-g/p/220769"),
  comparisonOffer("coffee", 19, "Kavos pupelės, 1 kg", "Skrudintos „Rimi“ kavos pupelės", "Maistas", 1999, "pak.", "„Rimi“",
    "https://www.rimi.lt/e-parduotuve/lt/produktai/bakaleja/kava-ir-kakava/kavos-pupeles/skrudintos-kavos-pupeles-rimi-1-kg/p/815693"),
  comparisonOffer("cinema", 20, "Kino bilietas", "Vilniaus Senamiesčio „Pasaka“", "Laisvalaikis", 875, "vnt.", "Kino teatras „Pasaka“",
    "https://pasaka.lt/puslapiai/kainos", "Įprastas bilietas nuo pirmadienio iki ketvirtadienio"),
  comparisonOffer("pool", 21, "Bilietas į baseiną, 2 val.", "Anykščių „Bangenis“, su pirtimis", "Laisvalaikis", 1400, "vnt.", "„Bangenis“",
    "https://bangenis.lt/paslaugu-kainos/vienkartiniu-bilietu-kainos/", "Bilietas suaugusiajam savaitgalį"),
  comparisonOffer("bus", 22, "30 d. bilietas Vilniuje", "Autobusai ir troleibusai", "Transportas", 3800, "vnt.", "JUDU",
    "https://judu.lt/viesojo-transporto-keleiviams/bilietu-rusys-ir-kainos/", "30 dienų bilietas be nuolaidos"),
  comparisonOffer("dolphins", 23, "Bilietas į delfinų pasirodymą", "Lietuvos jūrų muziejus, Klaipėda", "Laisvalaikis", 1200, "vnt.", "Lietuvos jūrų muziejus",
    "https://www.muziejus.lt/sites/default/files/documents/2026-07/Delfinariumas.pdf#page=1", "Bilietas suaugusiajam nuo spalio iki balandžio"),
  comparisonOffer("tv", 24, "55″ televizorius", "„Samsung U8092“, 4K", "Technika", 32999, "vnt.", "„Elesen“",
    "https://www.elesen.lt/tv/televizoriai/46-iki-57/ue55u8092huxxh/samsung-u8092-55-4k-uhd-led-lcd-juodas-televizorius"),
  comparisonOffer("console", 25, "PlayStation 5 Slim", "Digital Edition, 825 GB", "Technika", Math.round((94399 + 96685 + 104999) / 3), "vnt.", "Kaina24.lt",
    "https://www.kaina24.lt/p/sony-playstation-5-ps5-digital-edition-2023/",
    "Trijų kainų vidurkis · Baitukas.lt 943,99 €, Multo.eu 966,85 €, Pigu.lt 1 049,99 € be narystės"),
  comparisonOffer("robot", 26, "Siurblys robotas", "„Xiaomi S40C“", "Buitis", 14999, "vnt.", "„Elesen“",
    "https://www.elesen.lt/namu-prieziuros-technika/dulkiu-siurbliai/dulkiu-siurbliai-robotai/bhr9664eufss40c/xiaomi-vacuum-s40c-wet-dry-baltas-dulkiu-siurblys-robotas"),
  comparisonOffer("scooter", 27, "Elektrinis paspirtukas", "„Inokim Quick 4 Hero“", "Transportas", 39999, "vnt.", "„Elesen“",
    "https://www.elesen.lt/inokim"),
  comparisonOffer("hotel", 28, "Nakvynė dviem Palangoje", "Viešbutis „Palangos žuvėdra“, dvivietis kambarys su pusryčiais", "Kelionės", 6000, "nakt.",
    "„Palangos žuvėdra“", "https://www.palangoszuvedra.lt/lt/dvivietis/", "Vienos nakties kaina 2026 m. rugsėjo 27 d. – gruodžio 23 d."),
  comparisonOffer("ferry", 29, "Keltas į Smiltynę ir atgal", "Lengvasis automobilis su keleiviais", "Kelionės", 2320, "vnt.",
    "Keltu-bilietai.lt", "https://keltu-bilietai.lt/smiltynes-perkela", "Vienas bilietas į abi puses"),
  comparisonOffer("wash", 30, "Plovyklos abonementas", "„Circle K Standard“, iki 10 plovimų per 30 dienų", "Automobilis", 3999, "mėn.",
    "„Circle K“", "https://www.circlek.lt/plovyklosplanas", "Įprasta 30 dienų plano kaina be nuolaidos"),
  comparisonOffer("tyres", 31, "4 padangų montavimas", "Keturių R16 ratų montavimas ir balansavimas", "Automobilis", 1650 * 4, "kompl.",
    "„Melga“", "https://melga.lt/padangu-montavimo-paslaugos/153244-r16-rato-montavimas.html", "Internetinė paslaugos kaina, po 16,50 € už ratą"),
  comparisonOffer("bike", 32, "Dviratis", "Pilkas hibridinis „EXPL 50“ žemu rėmu", "Transportas", 25000, "vnt.",
    "„Decathlon“", "https://www.decathlon.lt/p/374041-391865-hibridinis-dviratis-zemu-remu-expl-50-pilkas.html", "Pardavėjo kaina", "2026-12-22"),
  comparisonOffer("pizza", 33, "Didelė pica", "„Margarita“, 42 cm", "Maistas", 1190, "vnt.",
    "„Valgom picą“", "https://picavalgom.lt/", "Kaina išsinešti", "2026-12-22"),
  comparisonOffer("zoo", 34, "Zoologijos sodo bilietas", "Suaugusiajam Kaune, nuo spalio iki balandžio", "Laisvalaikis", 1000, "vnt.",
    "Lietuvos zoologijos sodas", "https://www.zoosodas.lt/kainos/", "Ne vasaros sezono kaina", "2026-12-22"),
  comparisonOffer("haircut", 35, "Vyriškas kirpimas", "Kirpimas mašinėle Vilniuje", "Paslaugos", 2500, "vnt.",
    "„Punkt“", "https://punktvilnius.com/", "Kirpyklos kainoraštis", "2026-12-22"),
];

// These are reproducible scenarios and individual offers, not national averages.
const weeklyGroceries = {milk:2, bread:2, eggs:1, butter:1, potatoes:2, pork:1};
const foodYear = Math.round(52 * referencePrices.reduce((sum,p) => sum + p.cents * (weeklyGroceries[p.id] || 0), 0));
function scenario(id, photo, label, detail, type, cents, unit, name, url, kind = "Vienas kainos pavyzdys") {
  return comparisonOffer(id, photo, label, detail, type, cents, unit, name, url, kind, "2026-12-23");
}
referencePrices.push(
  scenario("foodYear",36,"6 produktų rinkinys metams","Kas savaitę 2 l pieno, 1 kg duonos, 10 kiaušinių, 200 g sviesto, 2 kg bulvių ir 1 kg kiaulienos","Maistas",foodYear,"rink.",
    "VDA ir „Rimi“","https://dataportal.gov.lt/lt/datasets/sd005283","52 savaitės pagal šiame sąraše pateiktas kainas. Tai tik dalis maisto išlaidų."),
  scenario("turkey",37,"Savaitė Turkijoje šeimai","2 suaugusieji ir vaikas, 7 naktys Alanijoje, iš Vilniaus","Kelionės",77200*3,"kel.",
    "„Baltic Tours“","https://www.baltictours.lt/lt/viesbuciai/turkija/alanija/seven-seas-palmeras-bay-9301826/?a1=7&d=2027-07-19&k=3&n=7&ou=VNO&r=moksleiviu-rudens-atostogos","2027-07-19 išvykimo pavyzdys po 772 € asmeniui"),
  scenario("egypt",38,"Savaitė Egipte šeimai","2 suaugusieji ir vaikas, 7 naktys Hurgadoje, iš Vilniaus","Kelionės",68700*3,"kel.",
    "„Baltic Tours“","https://www.baltictours.lt/lt/viesbuciai/egiptas/hurgada/albatros-makadi-resort-10208343/?a1=7&d=2027-02-03&k=3&n=7&ou=VNO&r=moksleiviu-rudens-atostogos","2027-02-03 išvykimo pavyzdys po 687 € asmeniui"),
  scenario("usedCar",39,"Naudotas „VW Golf“","2013 m., 1,6 l, dyzelinis, 274 tūkst. km","Automobilis",570000,"vnt.",
    "„Autoplius“","https://autoplius.lt/skelbimai/volkswagen-golf-1-6-l-hecbekas-2013-dyzelinas-28363344.html","Vieno skelbimo kaina be registracijos mokesčių"),
  scenario("mortgage",40,"Būsto paskolos įmoka","Mėnesio įmoka pagal 100 000 € paskolos 25 metams pavyzdį","Būstas",54791,"mėn.",
    "SEB","https://www.seb.lt/privatiems/kreditai/busto-kreditas/bustui-pirkti-arba-statyti","Banko skaičiavimo pavyzdys, sąlygos individualios"),
  scenario("bathroom",41,"Vonios remontas","4–6 m², kapitalinis remontas","Būstas",675000,"vnt.",
    "„Statybų rangovas“","https://statyburangovas.lt/en/virtuves-ir-vonios-remonto-kainos/","Rangovo nurodyto 4 500–9 000 € intervalo vidurys"),
  scenario("driving",42,"Vairavimo kursai","B kategorija, mokantis grupėje Vilniuje","Paslaugos",65000,"kurs.",
    "„Autoklasė“","https://autoklase.lt/vairavimo-kursu-kainos/","Mokyklos kursų kaina be valstybinių egzaminų"),
  scenario("football",43,"Vaiko futbolo būrelis metams","Metinis grupinių treniruočių planas „Bazinis“","Sportas",35000,"met.",
    "„Gintaras Football Academy“","https://gfa.lt/pristatymas"),
  scenario("heating",44,"Buto šildymo sezonas","60 m² neapšiltintas butas, 6 mėnesiai po 107 €","Būstas",6*10700,"sez.",
    "Lietuvos šilumos tiekėjų asociacija","https://lsta.lt/aktualijos/lsta-pranesimas-sildymas-lapkriti-kainuos-apie-40-proc-daugiau-nei-pernai/","Modelis pagal 2026 m. lapkričio sąskaitą. Faktinė suma priklauso nuo orų ir namo."),
  scenario("dental",45,"Danties kanalo valymas","1 kanalo valymas ir formavimas klinikos pacientui","Sveikata",4000,"vnt.",
    "„Armedika“","https://armedikaklinika.lt/paslauga/endodontinis-gydymas/","Vienas gydymo etapas"),
  scenario("wedding",46,"Vestuvių šventė","Šventės paketas su nakvyne","Šventės",590000,"šv.",
    "„Pirkpard“","https://pirkpard.com/en/product/vestuves-lietuvoje-viskas-iskaiciuota-vendor-1841","Vienas paslaugų paketas, kaina priklauso nuo svečių skaičiaus"),
  scenario("gym",47,"Sporto klubo narystė","Vienas mėnuo be automatinio pratęsimo","Sportas",2499,"mėn.",
    "„Lemon Gym“","https://www.lemongym.lt/pradek-be-isipareigojimu-partneriai2/","Specialaus pasiūlymo pavyzdys")
);

// A user's priced litres take precedence in all views, including print and share.
function pricedComparisons(purchases = []) {
  const withCost = purchases.filter(p => p.unitCost > 0 && p.quantity > 0 && p.estimatedTax !== "vat" && (p.estimatedTax !== "excise" || p.ownPrice));
  const items = referencePrices.map(base => {
    const key = base.label === "Benzinas" ? "petrol" : base.label === "Dyzelinas" ? "diesel" : null;
    const matches = key ? withCost.filter(item => item.key === key) : [];
    if (!matches.length) return base;
    const litres = matches.reduce((total, item) => total + item.quantity, 0);
    const cents = Math.round(matches.reduce((total, item) => total + item.unitCost * item.quantity, 0) * 10000 / litres) / 100;
    return {...base, cents, source: {date: "Tavo duomenys", name: "Tavo kaina",
      kind: matches.length > 1 ? "Pagal bendrą tavo įvestų išlaidų ir litrų santykį" : "Pagal tavo įvestą kainą", url: ""}};
  });
  const primary = withCost.find(item => ["diesel","petrol"].includes(item.key));
  const featured = [primary?.key ?? "diesel", "iphone", "laptop", "washer", "milk", "avocado"];
  return [...featured.map(id => items.find(item => item.id === id)), ...items.filter(item => !featured.includes(item.id))];
}
const comparisonSheets = ["food", "services", "everyday", "household", "groceries", "leisure", "tech", "travel", "extras", "family", "living", "life", "avocado"];

const quantityFormat = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 1 });
const unitPriceFormat = new Intl.NumberFormat("lt-LT", { style: "currency", currency: "EUR", maximumFractionDigits: 4 });

function formatUnitPrice(price) {
  return unitPriceFormat.format(price.cents / 100) + " / " + price.unit;
}

// Source notes stay in the methodology, away from the product controls.
function renderCatalogSources(container) {
  const groups = new Map();
  for (const price of referencePrices) {
    if (!groups.has(price.type)) {
      const group = document.createElement("details");
      group.className = "field-details";
      const title = document.createElement("summary");
      title.textContent = price.type;
      group.append(title);
      groups.set(price.type, group);
    }
    const row = document.createElement("p");
    const name = document.createElement("strong");
    name.textContent = price.label + " · " + (price.whole ? money(price.cents) : formatUnitPrice(price));
    const {source} = price;
    row.append(name, [price.detail, source.kind, source.date].filter(Boolean).join(" · "));
    for (const [label, , url] of source.offers || [[source.name, null, source.url]]) {
      const link = document.createElement("a");
      link.textContent = label;
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      row.append(" · ", link);
    }
    groups.get(price.type).append(row);
  }
  container.replaceChildren(...groups.values());
}

// Original shared baskets still describe fuel in 50-litre tanks.
function tankCount(count) {
  const teen = count % 100 >= 11 && count % 100 <= 19;
  const unit = teen || count % 10 === 0 ? "bakų" : count % 10 === 1 ? "bakas" : "bakai";
  return quantityFormat.format(count) + " " + unit;
}

function comparePrice(total, price) {
  // Use integer ten-thousandths of a euro so exact price boundaries are kept.
  const scale = price.whole ? 1 : 10;
  const priceUnits = Math.max(1, Math.round(price.cents * 100));
  const quantity = Math.floor(total * 100 * scale / priceUnits) / scale;
  return {
    quantity,
    value: (!price.whole && total > 0 && quantity === 0 ? "< 0,1" : quantityFormat.format(quantity)) + " " + price.unit,
    remaining: price.whole ? total - quantity * price.cents : 0,
  };
}

// Shared prices are a fixed 2026 catalogue. Only an entered fuel price may vary.
// The public service derives quantity independently from the total and unit cost.
const productCardOrigin = "https://mokesciu-kortele.artfulhippo5.chatgpt.site";
function productCardUrl(price, total, scope) {
  if (!Number.isSafeInteger(total) || total < 1 || !/^x?[atpbd]$/.test(scope)) return "";
  const override = ["diesel","petrol"].includes(price.id) ? "/" + Math.round(price.cents * 100) : "";
  return productCardOrigin + "/v2/2026/" + scope + "/" + price.id + "/" + total + override;
}

function priceReportRows(total, purchases, scope) {
  const items = pricedComparisons(purchases).map(price => ({
    id: price.id,
    url: productCardUrl(price, total, scope),
    label: price.label,
    shortLabel: price.label,
    photo: price.photo,
    quantity: comparePrice(total, price).value,
    price: formatUnitPrice(price),
  }));
  return {items};
}

// Keep amounts from reports downloaded before the product list became the only view.
function readReportComparison(hash, expectedYear) {
  if (!/^#mano-krepselis(?:\/\d{1,15}){12}$/.test(hash)) return null;
  const [year,index,flags,total,tax,vsd,psd,employer,vat,excise,diesel,petrol] = hash.split("/").slice(1).map(Number);
  const mode = ["wages","paid","self","dividends","none","pension"][index];
  if (year !== expectedYear || !mode || flags > 63 || (flags & 12) === 12 ||
      !total || total !== tax+vsd+psd+employer+vat+excise || !diesel || !petrol ||
      (employer && !(flags & 4)) || (!(flags & 2) && (vat || excise)) ||
      (["none","pension"].includes(mode) && (tax || vsd || psd || (flags & 12))) ||
      (mode === "dividends" && (vsd || psd))) return null;
  const comparisonFuel = [{key:"diesel",unitCost:diesel/10000,quantity:1},{key:"petrol",unitCost:petrol/10000,quantity:1}];
  if (flags & 16) comparisonFuel.reverse();
  return {year,mode,example:!!(flags & 1),hasExpenses:!!(flags & 2),partial:!!(flags & 32),
    tax,vsd,psd,vat,reportExcise:excise,purchases:[],comparisonFuel,fromReport:true,
    caption:"Metinės sumos iš ataskaitos",employer:flags & 4 ? {cents:employer} : flags & 8 ? {cents:null} : undefined};
}
