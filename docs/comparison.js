"use strict";

const comparisonPriceChecked = modelFuel.date;
const earlierRetailPriceCheck = "2026-11-19";

const monthlyRetailSource = {
  name: "Valstybės duomenų agentūra",
  kind: "Lietuvos vidutinė mažmeninė mėnesio kaina",
  date: "2026 m. spalis",
  url: "https://dataportal.gov.lt/lt/datasets/sd005283",
};

const fuelPriceSource = {
  name: "Lietuvos energetikos agentūra",
  kind: modelFuel.projected ? "2027 m. įvertis pagal LEA kainas ir akcizo pokytį su PVM" : "Lietuvos degalinių mažmeninių kainų vidurkis",
  date: modelFuel.period,
  url: modelFuel.url,
};

const electricityPriceSource = {
  name: "Valstybinė energetikos reguliavimo taryba",
  kind: "Visuomeninis tarifas nepažeidžiamiems vartotojams, su PVM",
  date: "2027 m. sausis–birželis",
  url: "https://vert.lt/Puslapiai/naujienos/2026-metai/2026-11-27/VERT-patvirtino-galutinius-visuomeninio-tiekimo-elektros-tarifus-isigaliosiancius-nuo-sausio-1-d.aspx",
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
  { photo: 4, id: "power", label: "Elektra", detail: "Visuomeninis tiekimas, vienos zonos planas „Standartinis“", type: "Energija", cents: 29.5, unit: "kWh", source: electricityPriceSource },
  { photo: 3, id: "diesel", label: "Dyzelinas", type: "Degalai", cents: Math.round(modelFuel.euroPerLitre.diesel * 1000) / 10, unit: "l", source: fuelPriceSource },
  { photo: 5, id: "dentist", label: "Danties plombavimas", detail: "Viena helio plomba", type: "Sveikata", cents: 8370, unit: "vnt.", whole: true, source: monthlyRetailSource },
  {
    photo: 7, id: "laptop", label: "Apple MacBook Air", detail: "13,6″, M5, 16 GB RAM, 512 GB SSD, sidabrinis (MDH74ZE/A)", type: "Technika", unit: "vnt.", whole: true,
    ...offerMean([
      ["iStore", 134900, "https://istore.lt/macbook-air-13-6-m5-10c-cpu-16gb-512gb-8c-gpu-mac-os-silver.html"],
      ["Elesen", 134900, "https://www.elesen.lt/it/nesiojami-kompiuteriai/nesiojami-kompiuteriai/mdh74zefsa/apple-macbook-air-13-2026-m5-10c-8c-16-gb-512-gb-eng-sidabro-spalvos-nesiojamasis-kompiuteris"],
      ["Bigbox", 129899, "https://bigbox.lt/product/5408777-nesiojamas-kompiuteris-apple-macbook-air-13-apple-m5-10-cpu-8c-gpu16gb512gb-ssdsilverint-mdh74zea"],
    ]),
  },
  { photo: 3, id: "petrol", label: "Benzinas", type: "Degalai", cents: Math.round(modelFuel.euroPerLitre.petrol * 1000) / 10, unit: "l", source: fuelPriceSource },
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
  const withCost = purchases.filter(p => p.unitCost > 0 && p.quantity > 0 && p.estimatedTax !== "vat" && p.estimatedTax !== "excise");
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
  const fuel = items.find(p => p.label === (primary?.key === "petrol" ? "Benzinas" : "Dyzelinas"));
  const tank = {...fuel, id: "tank", label: fuel.label + " · 50 l bakas", detail: formatUnitPrice(fuel),
    unit: "vnt.", whole: true, cents: Math.round(fuel.cents * 50), tank: true};
  const picks = ["iPhone 17","Apple MacBook Air","Skalbyklė","Pienas","Elektra"].map(label => items.find(i=>i.label === label));
  return [tank, ...picks, ...items.filter(item => !picks.includes(item))];
}
const comparisonSheets = ["food", "services", "everyday", "household", "groceries", "leisure", "tech", "travel", "extras", "family", "living", "life"];

const quantityFormat = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 1 });
const unitPriceFormat = new Intl.NumberFormat("lt-LT", { style: "currency", currency: "EUR", maximumFractionDigits: 4 });

function formatUnitPrice(price) {
  return unitPriceFormat.format(price.cents / 100) + " / " + price.unit;
}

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

function installPriceComparison(section, onSelectionChange) {
  const list = section.querySelector("#price-grid");
  const totalLabel = section.querySelector("#comparison-total");
  const caption = section.querySelector("#comparison-caption");
  const priceChecked = document.getElementById("comparison-checked");
  priceChecked.dateTime = comparisonPriceChecked;
  priceChecked.textContent = comparisonPriceChecked;
  const customPrice = section.querySelector("#custom-price");
  const customUnit = section.querySelector("#custom-unit");
  const customOutput = section.querySelector("#custom-equivalent");
  const customHelp = section.querySelector("#custom-price-help");
  let sum = { total: 0, example: true };

  const more = section.querySelector("#more-prices");
  const customName = section.querySelector("#custom-name");
  const progress = section.querySelector("#wish-progress");
  const featuredCount = 6;
  const selected = new Set();
  const limit = 4;
  const choices = section.querySelector("#share-choices");
  const count = section.querySelector("#choice-count");
  function syncSelection(notify = true) {
    choices.hidden = !selected.size;
    count.textContent = "Pažymėta " + selected.size + " iš " + limit;
    cards.forEach(({card, check}, index) => {
      check.checked = selected.has(index);
      check.disabled = check.hidden || (!check.checked && selected.size === limit);
      card.dataset.chosen = String(check.checked);
    });
    if (notify) onSelectionChange();
  }
  const cards = pricedComparisons().map((price, index) => {
    const card = document.createElement("li");
    card.className = "price-card";
    card.dataset.type = price.type;
    card.hidden = index >= featuredCount;
    const photo = document.createElement("div");
    photo.className = "price-photo";
    photo.dataset.sheet = comparisonSheets[Math.floor(price.photo / 4)];
    photo.dataset.tile = String(price.photo % 4);
    photo.setAttribute("aria-hidden", "true");
    const label = document.createElement("h3");
    label.textContent = price.label;
    const detail = document.createElement("p");
    detail.className = "price-detail";
    detail.textContent = price.detail ?? price.type;
    const quantity = document.createElement("p");
    quantity.className = "price-quantity";
    const source = document.createElement("p");
    source.className = "price-source";
    const kind = document.createElement("p");
    kind.className = "price-kind";
    kind.textContent = price.source.kind;
    const amountNote = document.createElement("p");
    amountNote.className = "price-amount-note";
    amountNote.hidden = true;
    const info = document.createElement("details");
    const trigger = document.createElement("summary");
    trigger.className = "unit-price";
    info.append(trigger, detail, amountNote, kind, source);
    const pick = document.createElement("label");
    pick.className = "price-pick";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.autocomplete = "off";
    check.addEventListener("change", () => {
      if (check.checked && selected.size < limit) selected.add(index);
      else selected.delete(index);
      syncSelection();
    });
    pick.append(photo, check);
    card.append(pick, quantity, label, info);
    list.append(card);
    return { check, photo, quantity, amountNote, card, kind, source, label, detail, trigger };
  });

  const moreLabel = "Visi palyginimai (" + cards.length + ")";
  more.textContent = moreLabel;

  function showCustomComparison(total) {
    progress.hidden = true;
    const raw = customPrice.value.trim();
    if (!raw) {
      customOutput.textContent = "—";
      customPrice.removeAttribute("aria-invalid");
      customHelp.textContent = "Įvesk dabartinę vieneto kainą su mokesčiais.";
      return;
    }
    const value = /^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d{1,2})?$/.test(raw)
      ? toCents(Number(raw.replace(/\s/g, "").replace(",", "."))) : NaN;
    const valid = Number.isSafeInteger(value) && value > 0 && value <= 1_000_000_000;
    if (valid) customPrice.removeAttribute("aria-invalid");
    else customPrice.setAttribute("aria-invalid", "true");
    const unit = customUnit.selectedOptions[0].textContent;
    customOutput.textContent = valid ? comparePrice(total, { cents: value, unit, whole: customUnit.value === "whole" }).value : "—";
    customHelp.textContent = valid ? "Palyginimas pagal tavo įvestą kainą su mokesčiais." : "Įvesk vieneto kainą nuo 0,01 € iki 10 mln. €.";
    if (valid && customUnit.value === "whole") {
      const percent = total / value * 100;
      const title = customName.value.trim() || "Tavo pirkinys";
      progress.value = Math.min(100, percent);
      progress.hidden = false;
      customHelp.textContent = title + " · " + (total < value
        ? "Užtektų maždaug " + Math.floor(percent) + " % kainos. Trūktų " + money(value - total) + "."
        : "Įsigijus vieną, liktų " + money(total - value) + ".");
    }
  }

  function render(animate) {
    const { total } = sum;
    totalLabel.textContent = roundedMoney(total);
    caption.textContent = "Per metus" + (sum.includesEmployer ? " · su darbdavio įmoka" : "");
    const prices = pricedComparisons(sum.purchases);
    cards.forEach(({ check, photo, quantity, amountNote, label, detail, source, kind, trigger }, index) => {
      const price = prices[index];
      // Only a changed unit price needs new labels and source links.
      if (cards[index].lastPrice !== price) {
        cards[index].lastPrice = price;
        label.textContent = price.label;
        check.setAttribute("aria-label", "Įtraukti į įrašą · " + price.label);
        detail.textContent = price.detail ?? price.type;
        photo.dataset.sheet = comparisonSheets[Math.floor(price.photo / 4)];
        photo.dataset.tile = String(price.photo % 4);
        trigger.textContent = price.whole ? compactMoney(price.cents) : formatUnitPrice(price);
        trigger.setAttribute("aria-label", price.label + " · " + trigger.textContent + " · kainos šaltinis");
        kind.textContent = price.source.kind;
        source.replaceChildren();
        for (const [name, , url] of price.source.offers ?? [[price.source.name, 0, price.source.url]]) {
          const link = document.createElement(url ? "a" : "span");
          if (url) { link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; }
          link.textContent = name;
          source.append(link," ");
        }
        source.append("· " + price.source.date);
      }
      const result = comparePrice(total, price);
      check.hidden = !total || (price.whole && !result.quantity);
      if (check.hidden) selected.delete(index);
      quantity.textContent = price.tank ? tankCount(result.quantity) : result.value;
      const showNote = price.whole && total > 0;
      amountNote.hidden = !showNote;
      if (showNote) {
        amountNote.textContent = result.quantity === 0
          ? "Iki 1 vnt. trūktų " + money(price.cents - total)
          : "Liktų " + money(result.remaining);
      }
    });
    syncSelection(false);
    showCustomComparison(total);
    if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const previous = list.getAnimations?.().find((animation) => animation.id === "price-reveal");
      previous?.cancel();
      const animation = list.animate?.([{ opacity: 0.72, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 240, easing: "ease-out" });
      if (animation) animation.id = "price-reveal";
    }
  }

  more.addEventListener("click", () => {
    const showAll = more.getAttribute("aria-expanded") === "false";
    cards.slice(featuredCount).forEach(({ card, check }) => { card.hidden = !showAll && !check.checked; });
    more.setAttribute("aria-expanded", String(showAll));
    more.textContent = showAll ? "Rodyti mažiau" : moreLabel;
  });

  customName.addEventListener("input", () => showCustomComparison(sum.total));
  customPrice.addEventListener("input", () => showCustomComparison(sum.total));
  customUnit.addEventListener("change", () => showCustomComparison(sum.total));

  return {
    update(next, animate) {
      sum = next;
      render(animate);
    },
    clearSelection() {
      selected.clear();
      syncSelection();
    },
    selectedRows(total) {
      const rows = this.reportRows(total);
      // Only public product names and computed quantities go into the post.
      const items = [...selected].map(index => {
        const {shortLabel, quantity, photo} = rows.items[index];
        return { label: shortLabel, shortLabel, quantity, photo };
      });
      return {total: rows.total, basis: rows.basis, items};
    },
    reportRows(total) {
      return {
        total: money(total),
        basis: sum.includesEmployer ? "Mokesčiai ir įmokos kartu su darbdavio įmoka" : "Bendra mokesčių ir įmokų suma",
        priceChecked: comparisonPriceChecked,
        items: pricedComparisons(sum.purchases).map((price) => ({
          shortLabel: price.label,
          label: [price.label, price.detail].filter(Boolean).join(" · "),
          photo: price.photo,
          quantity: price.tank ? tankCount(comparePrice(total, price).quantity) : comparePrice(total, price).value,
          price: formatUnitPrice(price),
          date: price.source.date,
          source: price.source.name,
          sourceKind: price.source.kind,
          url: price.source.url,
        })),
      };
    },
  };
}
