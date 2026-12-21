"use strict";

const comparisonPriceChecked = currentFuel.date;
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
  date: currentFuel.period,
  url: currentFuel.url,
};

const electricityPriceSource = {
  name: "Valstybinė energetikos reguliavimo taryba",
  kind: "Visuomeninis tarifas nepažeidžiamiems vartotojams, su PVM",
  date: "2026 m. liepa–gruodis",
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
const referencePrices = [
  { photo: 2, label: "Pienas", detail: "2,5 % riebumo, 2 l pakuotės", type: "Maistas", cents: (259 + 239) / 4, unit: "l",
    source: {name:"„Rimi“", kind:"Dviejų pieno kainų vidurkis. „Dvaro“ 2,59 € ir „Rokiškio naminis“ 2,39 € už 2 l.", date:"2026-12-21",url:"https://www.rimi.lt/e-parduotuve/lt/produktai/pieno-produktai-ir-kiausiniai/pienas/c/SH-11-8"} },
  { photo: 4, label: "Elektra", detail: "Visuomeninis tiekimas, vienos zonos planas „Standartinis“", type: "Energija", cents: 24, unit: "kWh", source: electricityPriceSource },
  { photo: 3, label: "Dyzelinas", type: "Degalai", cents: Math.round(currentFuel.euroPerLitre.diesel * 1000) / 10, unit: "l", source: fuelPriceSource },
  { photo: 5, label: "Danties plombavimas", detail: "Viena helio plomba", type: "Sveikata", cents: 8370, unit: "vnt.", whole: true, source: monthlyRetailSource },
  {
    photo: 7, label: "Apple MacBook Air", detail: "13,6″, M5, 16 GB RAM, 512 GB SSD, sidabrinis (MDH74ZE/A)", type: "Technika", unit: "vnt.", whole: true,
    ...offerMean([
      ["iStore", 134900, "https://istore.lt/macbook-air-13-6-m5-10c-cpu-16gb-512gb-8c-gpu-mac-os-silver.html"],
      ["Elesen", 134900, "https://www.elesen.lt/it/nesiojami-kompiuteriai/nesiojami-kompiuteriai/mdh74zefsa/apple-macbook-air-13-2026-m5-10c-8c-16-gb-512-gb-eng-sidabro-spalvos-nesiojamasis-kompiuteris"],
      ["Bigbox", 129899, "https://bigbox.lt/product/5408777-nesiojamas-kompiuteris-apple-macbook-air-13-apple-m5-10-cpu-8c-gpu16gb512gb-ssdsilverint-mdh74zea"],
    ]),
  },
  { photo: 3, label: "Benzinas", type: "Degalai", cents: Math.round(currentFuel.euroPerLitre.petrol * 1000) / 10, unit: "l", source: fuelPriceSource },
  { photo: 0, label: "Bulvės", type: "Maistas", cents: 64, unit: "kg", source: monthlyRetailSource },
  { photo: 1, label: "Kiaulienos nugarinė", detail: "Be kaulo", type: "Maistas", cents: 484, unit: "kg", source: monthlyRetailSource },
  {
    photo: 9, label: "Skalbyklė", detail: "„Beko BM3WFSU37213WPBB“, 7 kg", type: "Buitis", cents: 32900, unit: "vnt.", whole: true,
    source: { name: "„Senukai“", kind: "Pardavėjo internetinė kaina be lojalumo nuolaidos", date: earlierRetailPriceCheck, url: "https://www.senukai.lt/p/skalbimo-masina-beko-bm3wfsu37213wpbb-7-kg-balta-sp/xqtq" },
  },
  {
    photo: 12, label: "Išmanusis telefonas", detail: "„Samsung Galaxy A17 LTE“, 128 GB", type: "Technika", cents: 19999, unit: "vnt.", whole: true,
    source: { name: "„Elesen“", kind: "Pardavėjo internetinė kaina be lojalumo nuolaidos", date: earlierRetailPriceCheck, url: "https://www.elesen.lt/telefonai/mobilieji-telefonai/mobilieji-telefonai/sm-a175fzkbeue/samsung-galaxy-a17-lte-128gb-juodas-ismanusis-telefonas" },
  },
  {
    photo: 13, label: "Namų internetas", detail: "INIT MIDI iki 100 Mb/s", type: "Ryšys", cents: 1270, unit: "mėn.",
    source: { name: "INIT", kind: "Neterminuotos sutarties mėnesio mokestis, vienkartiniai mokesčiai atskirai", date: earlierRetailPriceCheck, url: "https://init.lt/internetas/sviesolaidinis-internetas/" },
  },
  {
    photo: 10, label: "Žieminiai batai", detail: "Juodi „AM Shoe“ auliniai", type: "Avalynė", cents: 7499, unit: "poros", whole: true,
    source: { name: "„Deichmann“", kind: "Pardavėjo internetinė kaina su PVM", date: earlierRetailPriceCheck, url: "https://www.deichmann.com/lt-lt/p/am-shoe-zieminiai-auliniai-juoda-163401" },
  },
  {
    photo: 11, label: "Gedimino pilies bokšto bilietas", detail: "Bilietas suaugusiajam", type: "Kultūra", cents: 800, unit: "vnt.", whole: true,
    source: { name: "Lietuvos nacionalinis muziejus", kind: "Pilna bilieto kaina Vilniuje", date: earlierRetailPriceCheck, url: "https://lnm.lt/muziejai/gedimino-pilies-bokstas/" },
  },
  {
    photo: 6, label: "iPhone 17", detail: "256 GB, juodas", type: "Technika", unit: "vnt.", whole: true,
    ...offerMean([
      ["iStore", 105900, "https://istore.lt/iphone-17-256gb-black.html"],
      ["Varle", 108900, "https://www.varle.lt/mobilieji-telefonai/apple-iphone-17-256gb-black-mg6j4hxa--48259485.html"],
      ["Novastar", 114900, "https://www.novastar.lt/telefonai/ismanieji-telefonai/iphone/mg6j4hxfsa/apple-iphone-17-256-gb-juodas-ismanusis-telefonas"],
    ]),
  },
];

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
  const tank = {...fuel, label: fuel.label + " · 50 l bakas", detail: formatUnitPrice(fuel),
    unit: "vnt.", whole: true, cents: Math.round(fuel.cents * 50), tank: true};
  const picks = ["iPhone 17","Apple MacBook Air","Skalbyklė","Pienas","Elektra"].map(label => items.find(i=>i.label === label));
  return [tank, ...picks, ...items.filter(item => !picks.includes(item))];
}
const comparisonSheets = ["food", "services", "everyday", "household"];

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

function installPriceComparison(section) {
  const list = section.querySelector(".price-grid");
  const totalLabel = section.querySelector("#comparison-total");
  const caption = section.querySelector("#comparison-caption");
  const priceChecked = section.querySelector("#comparison-checked");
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
    card.append(photo, quantity, label, info);
    list.append(card);
    return { photo, quantity, amountNote, card, kind, source, label, detail, trigger };
  });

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
    caption.textContent = sum.example ? "Pavyzdys" : "Per metus";
    const prices = pricedComparisons(sum.purchases);
    cards.forEach(({ photo, quantity, amountNote, label, detail, source, kind, trigger }, index) => {
      const price = prices[index];
      label.textContent = price.label;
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
      const result = comparePrice(total, price);
      quantity.textContent = price.tank ? tankCount(result.quantity) : result.value;
      const showNote = price.whole && total > 0;
      amountNote.hidden = !showNote;
      if (showNote) {
        amountNote.textContent = result.quantity === 0
          ? "Iki 1 vnt. trūktų " + money(price.cents - total)
          : "Liktų " + money(result.remaining);
      }
    });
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
    cards.slice(featuredCount).forEach(({ card }) => { card.hidden = !showAll; });
    more.setAttribute("aria-expanded", String(showAll));
    more.textContent = showAll ? "Rodyti mažiau" : "Daugiau palyginimų";
  });

  customName.addEventListener("input", () => showCustomComparison(sum.total));
  customPrice.addEventListener("input", () => showCustomComparison(sum.total));
  customUnit.addEventListener("change", () => showCustomComparison(sum.total));

  return {
    update(next, animate) {
      sum = next;
      render(animate);
    },
    reportRows(total) {
      return {
        total: money(total),
        basis: "Bendra mokesčių ir įmokų suma",
        priceChecked: comparisonPriceChecked,
        items: pricedComparisons(sum.purchases).map((price) => ({
          shortLabel: price.tank ? price.label : undefined,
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
