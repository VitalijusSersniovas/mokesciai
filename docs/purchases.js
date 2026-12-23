"use strict";

const purchaseMonthsPerYear = 12;

// Shared by the calculator, report preview, print, HTML and plain text.
function purchaseAmount(cents, estimated, missing = "Neapskaičiuota") {
  return cents == null ? missing : (estimated ? "≈ " : "") + money(cents);
}

const estimatedPrice = item => item.estimatedTax === "vat";
const estimatedNetPrice = item => item.estimatedTax || item.estimatedCigarette;

function purchaseResultRow(item) {
  const gross = purchaseAmount(item.price, estimatedPrice(item), "Kaina neįvesta");
  const net = purchaseAmount(item.netPrice, estimatedNetPrice(item));
  let note = "";
  if (item.netPrice === null) {
    if (item.price === null) note = "Pirkimo kaina nenurodyta. Į sumą įtrauktas apskaičiuotas akcizas.";
    else if (item.missingExcise) note = "Akcizo dalis nežinoma.";
    else note = "Apskaičiuoti mokesčiai viršija kainą.";
  }
  return {
    name: item.key === "sweetHigh" || item.key === "sweetLight" ? "Saldinti gėrimai · " + item.name : item.name,
    amounts: [["Pilna kaina", gross], ["Kaina be mokesčių", net]],
    note,
  };
}

function purchaseTotalRow(items) {
  if (!items.length) return null;
  // Sum the final annual cents after shared receipts have been split. Never treat a missing price as zero.
  const sum = key => items.some(item => item[key] == null) ? null : items.reduce((total, item) => total + item[key], 0);
  const paid = sum("price");
  const net = sum("netPrice");
  return {
    name: "Iš viso per metus",
    amounts: [
      ["Sumokėta", purchaseAmount(paid, items.some(estimatedPrice))],
      ["Kaina be mokesčių", purchaseAmount(net, items.some(estimatedNetPrice))],
    ],
    taxes: paid === null || net === null ? null : purchaseAmount(paid - net, items.some(estimatedNetPrice)),
    note: paid === null ? "Bendrai sumai apskaičiuoti trūksta bent vieno pirkinio kainos."
      : net === null ? "Kai kurių pirkinių mokesčiai nežinomi." : "",
  };
}

(() => {
  const groups = {
    fuel: "Degalai",
    alcohol: "Alkoholis",
    softDrinks: "Saldinti nealkoholiniai gėrimai",
    tobacco: "Tabakas ir elektroninės cigaretės",
    services: "Namų ūkio ir kitos paslaugos",
  };

  const purchaseRules = {
    2025: {
      fuelPrices: { petrol: 1.423, diesel: 1.507 },
      fuelReference: "2025 m. LEA ir EK metinis vidurkis",
      fuelSource: "https://www.ena.lt/uploads/2025-men-data/2025-xii-energetikos-duomenu-apzvalga-20260115.pdf#page=25",
      reducedVat: 9,
      heatingVat: 9,
      excise: {
        petrol: 0.513, diesel: 0.5196, gas: 0.3709,
        beer: 0.1097, beerReduced: 0.05485, lightWine: 1.27, wine: 2.54,
        intermediate: 2.92, intermediateAbove15: 3.70, spirits: 0.2778,
        heated: 0.0894, liquid: 0.63, tobacco: 0.1235,
      },
      cigarettes: { specificPerPack: 1.852, minimumPerPack: 2.994 },
    },
    2026: {
      fuelPrices: currentFuel.euroPerLitre,
      fuelReference: currentFuel.description,
      fuelSource: currentFuel.url,
      reducedVat: 12,
      heatingVat: 21,
      // VMI 2026 m. tarifai. Dyzelinui nuo birželio 16 d. vėl taikoma 500 €/1 000 l pastovioji dalis.
      excise: {
        ...fuelExcise[2026],
        homeGas: 0.50, sweetLight: 0.074, sweetHigh: 0.21,
        beer: 0.1274, beerReduced: 0.0637, lightWine: 1.48, wine: 2.96,
        intermediate: 3.65, intermediateAbove15: 4.11, spirits: 0.313,
        heated: 0.1006, liquid: 1.56, tobacco: 0.1352,
      },
      cigarettes: { specificPerPack: 2.01, minimumPerPack: 3.248 },
    },
    2027: {
      fuelPrices: modelFuel.euroPerLitre, fuelReference: modelFuel.description, fuelSource: modelFuel.url,
      reducedVat: 12, heatingVat: 21,
      excise: {
        ...fuelExcise[2027],
        homeGas: 0.50,
        // The visitor supplies one typical month. Six months at each statutory rate.
        sweetLight: (6 * 0.074 + 6 * 0.14) / 12, sweetHigh: (6 * 0.21 + 6 * 0.40) / 12,
        beer: 0.1485, beerReduced: 0.07425, lightWine: 1.73, wine: 3.46,
        intermediate: 4.57, spirits: 0.353,
        heated: 0.1132, liquid: 3.91, tobacco: 0.148,
      },
      cigarettes: { specificPerPack: 2.18, minimumPerPack: 3.524 },
    },
  };
  const sodaReference = {
    price: 2.55, size: 1.5, unit: "l", description: "1,5 l gaiviojo gėrimo pavyzdys be užstato",
    source: {name: "„Rimi“ · įprasta kaina, 2026-12-21", url: "https://www.rimi.lt/e-parduotuve/lt/paieska?query=G%C4%97rimas+COCA+COLA%2C+FANTA+ar+SPRITE%2C+1%2C5+l+%286+r%C5%AB%C5%A1ys%29"},
  };
  const historicalRetailSource = {
    name: "Valstybės duomenų agentūra · 2025 m. vidurkis",
    url: "https://osp-rs.stat.gov.lt/rest_json/data/S7R244_M2021136/?startPeriod=2025&endPeriod=2025",
  };
  const numbeoRetailSource = {
    name: "„Numbeo“ Lietuvos kainų įverčiai · atnaujinta 2026-11-19",
    url: "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Lithuania",
  };
  const examplePrices = {
    2025: {
      beer: { price: 1.52, size: 0.5, unit: "l", description: "Lietuvoje pagamintas 5,2 % alus be taros užstato", source: historicalRetailSource },
      wine: { price: 7.11, size: 0.75, unit: "l", description: "Importinis stalo vynas", source: historicalRetailSource },
      spirits: { price: 10.63, size: 0.5, unit: "l", description: "Lietuvoje pagaminta 40 % degtinė", source: historicalRetailSource },
      cigarettes: { price: 5.12, size: 1, unit: "pak.", description: "Cigarečių su filtru pakelis (20 vnt.)", source: historicalRetailSource },
      heated: { price: 4.66, size: 20, unit: "vnt.", description: "Kaitinamasis tabakas", source: historicalRetailSource },
    },
    2026: {
      sweetLight: sodaReference, sweetHigh: sodaReference,
      beer: { price: 1.59, size: 0.5, unit: "l", description: "Vietinės gamybos alus parduotuvėje", source: numbeoRetailSource },
      wine: { price: 8, size: 0.75, unit: "l", description: "Vidutinės kainos vynas. Pavyzdyje laikome, kad butelyje yra 0,75 l", source: numbeoRetailSource },
      cigarettes: {
        price: 5.18, size: 1, unit: "pak.", description: "Oficialus svertinės cigarečių kainos orientyras (20 vnt.)",
        source: {
          name: "Finansų ministerija · taikoma nuo 2026-03-01",
          url: "https://www.e-tar.lt/portal/lt/legalActPrint?documentId=aa4d6c8612d911f1a552c76556910e9c",
        },
      },
    },
  };

  // Estimate the cost at unchanged pre-tax prices, never apply the delta to a
  // visitor's actual price. Round retail packages before converting to units.
  function projectedExample(key, factor = 1) {
    const sample = examplePrices[2026][key];
    const current = purchaseRules[2026], next = purchaseRules[2027];
    let price;
    if (key === "cigarettes") {
      const excise = Math.max(current.cigarettes.minimumPerPack,
        current.cigarettes.specificPerPack + 0.25 * sample.price);
      const base = sample.price / 1.21 - excise;
      // The 25% price component itself depends on the new retail price.
      price = Math.max((base + next.cigarettes.minimumPerPack) * 1.21,
        (base + next.cigarettes.specificPerPack) * 1.21 / (1 - 0.25 * 1.21));
    } else {
      price = sample.price + (next.excise[key] - current.excise[key]) * factor * sample.size * 1.21;
    }
    return {...sample, price: toCents(price) / 100,
      description: key === "cigarettes" ? "20 cigarečių pakelio įvertis" : sample.description,
      source: {...sample.source, name: "2027 m. įvertis pagal ankstesnę kainą · " + sample.source.name}};
  }
  examplePrices[2027] = {
    beer: projectedExample("beer", 5), wine: projectedExample("wine"),
    sweetLight: projectedExample("sweetLight"), sweetHigh: projectedExample("sweetHigh"),
    cigarettes: projectedExample("cigarettes"),
  };

  function getPriceExample(key, year) {
    const { fuelPrices, fuelReference, fuelSource } = purchaseRules[year];
    const source = { name: fuelReference, url: fuelSource };
    if (fuelPrices[key]) {
      return { price: fuelPrices[key], size: 1, unit: "l", source };
    }
    return examplePrices[year]?.[key];
  }

  const fuelPriceFormat = new Intl.NumberFormat("lt-LT", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const quantityFormat = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 1 });
  const amountFormat = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 2 });
  const exampleNumber = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 6 });
  const formatFuelQuantity = (quantity) => (quantity < 0.1 ? amountFormat : quantityFormat).format(quantity);

  // VERT, Ignitis, 2026-07-01 – 2026-12-31. Both components include VAT.
  // A bill alone does not determine the contract. In overlapping ranges,
  // prefer the lower consumption band unless the visitor selects another.
  const gasPlans = [
    {max:300, fixed:1.17, rate:0.93, label:"I · iki 300 m³ per metus"},
    {max:20000, fixed:3.99, rate:0.69, label:"II · 301–20 000 m³ per metus"},
    {max:Infinity, fixed:3.99, rate:0.66, label:"III · virš 20 000 m³ per metus"},
  ];
  // VERT, 2027 H1 (the latest published regulated tariff on 2026-12-23).
  const gasPlans2027 = gasPlans.map((plan, i) => ({...plan, rate: [1.29, 1.01, 0.97][i]}));
  const householdTariffs = year => year === 2027 ? gasPlans2027 : gasPlans;
  const mwhPerCube = 0.0105;
  function householdGas(plan, unit, bill, quantity, rate, fixed, year) {
    const plans = householdTariffs(year);
    const inMwh = unit === "MWh";
    const cubes = quantity === null ? null : inMwh ? quantity / mwhPerCube : quantity;
    const tariff = plans[plan] ?? plans.find(p => cubes === null
      ? bill <= p.fixed + p.rate * (p.max / 12)
      : cubes * 12 <= p.max + 1e-8);
    const benchmark = inMwh ? tariff.rate / mwhPerCube : tariff.rate;
    const unitPrice = rate ?? benchmark;
    const fee = fixed ?? tariff.fixed;
    const used = quantity ?? (bill === null ? null : Math.max(0, bill - fee) / unitPrice);
    const mwh = used === null ? null : inMwh ? used : used * mwhPerCube;
    const cost = used === null ? null : fee + used * unitPrice;
    return {mwh, used, fee, unitPrice, benchmark, cost, tariff, bill:bill ?? cost};
  }

  const products = {
    petrol: { group: "fuel", label: "Bešvinis benzinas", unit: "Litrai" },
    diesel: { group: "fuel", label: "Kelių dyzelinas", unit: "Litrai" },
    gas: { group: "fuel", label: "Suskystintos automobilių dujos", unit: "Kilogramai" },
    beer: { group: "alcohol", label: "Alus (standartinis tarifas)", unit: "Litrai", aboveStrength: 0.5 },
    beerReduced: { group: "alcohol", label: "Alus (patvirtintas sumažintas tarifas)", unit: "Litrai", aboveStrength: 0.5 },
    lightWine: { group: "alcohol", label: "Vynas ir fermentuoti gėrimai (iki 8,5 %)", unit: "Litrai" },
    wine: { group: "alcohol", label: "Vynas ir fermentuoti gėrimai virš 8,5 %", unit: "Litrai" },
    intermediate: { group: "alcohol", label: "Vermutas, portveinas ir panašūs gėrimai", unit: "Litrai", aboveStrength: 1.2, maxStrength: 22 },
    spirits: { group: "alcohol", label: "Stiprieji gėrimai (degtinė, viskis, likeris)", unit: "Litrai", aboveStrength: 1.2 },
    sweetLight: { group: "softDrinks", label: "Mažiau kaip 8 g pridėtinio cukraus / 100 ml (su saldikliais arba cukraus daugiau kaip 2,5 g)", unit: "Litrai" },
    sweetHigh: { group: "softDrinks", label: "Su 8 g ar daugiau pridėtinio cukraus / 100 ml", unit: "Litrai" },
    cigarettes: { group: "tobacco", label: "Cigaretės", unit: "Cigarečių pakeliai" },
    heated: { group: "tobacco", label: "Kaitinamasis tabakas", unit: "Tabako lazdelės" },
    liquid: { group: "tobacco", label: "Elektroninių cigarečių skystis", unit: "Mililitrai" },
    tobacco: { group: "tobacco", label: "Rūkomasis tabakas", unit: "Gramai" },
    other: { group: "other", label: "Kita prekė", unit: "Kiekis" },
  };
  const services = {
    electricity: { label: "Buitinė elektra", vat: 21, monthlyExample: 45 },
    homeGas: { label: "Buitinės gamtinės dujos", vat: 21, monthlyExample: 30 },
    coldWater: { label: "Šaltas vanduo ir nuotekos", vat: 21, monthlyExample: 20 },
    heating: { label: "Centralizuotas būsto šildymas", vatRule: "heatingVat", monthlyExample: 60 },
    hotWater: { label: "Karštas vanduo", vatRule: "heatingVat", monthlyExample: 20 },
    heatAndWater: { label: "Šildymas ir karštas vanduo (viena bendra suma)", vatRule: "heatingVat", monthlyExample: 80 },
    telecom: { label: "Internetas ir mobilusis ryšys", vat: 21, monthlyExample: 25 },
    publicTransport: { label: "Viešasis transportas reguliariais maršrutais", vatRule: "reducedVat", monthlyExample: 15 },
    otherService: { label: "Kita paslauga pagal sąskaitą", monthlyExample: 30 },
  };

  // Keep the full label in the editor and in the accessible name of the one-line summary.
  const shortNames = {
    petrol: "Benzinas", diesel: "Dyzelinas", gas: "Automobilių dujos",
    beer: "Alus", beerReduced: "Alus (lengvata)", lightWine: "Vynas iki 8,5 %", wine: "Vynas > 8,5 %",
    intermediate: "Vermutas ir kt.", spirits: "Stiprieji gėrimai",
    sweetLight: "Gėrimas < 8 g", sweetHigh: "Gėrimas ≥ 8 g",
    liquid: "El. cigarečių skystis", homeGas: "Gamtinės dujos", publicTransport: "Viešasis transportas",
    heating: "Šildymas", heatAndWater: "Šildymas ir vanduo", otherService: "Kita paslauga",
  };

  const purchaseExamples = {
    sweetLight: { quantity: "5", spending: "8" },
    sweetHigh: { quantity: "5", spending: "8" },
    petrol: { quantity: "130", spending: "200" },
    diesel: { quantity: "130", spending: "200" },
    gas: { quantity: "65", spending: "90" },
    beer: { quantity: "9", spending: "26", strength: "5" },
    beerReduced: { quantity: "9", spending: "26", strength: "5" },
    lightWine: { quantity: "4", spending: "35" },
    wine: { quantity: "3", spending: "35" },
    intermediate: { quantity: "2", spending: "35", strength: "18" },
    spirits: { quantity: "2", spending: "52", strength: "40" },
    cigarettes: { quantity: "2", spending: "13" },
    heated: { quantity: "85", spending: "22" },
    liquid: { quantity: "9", spending: "13" },
    tobacco: { quantity: "43", spending: "22" },
    other: { quantity: "9", spending: "45" },
  };

  const productHelp = {
    diesel: "Šis tarifas skirtas įprastam kelių dyzelinui.",
    gas: "Suskystintų dujų akcizas nustatomas pagal svorį. Įvesk kiekį kilogramais.",
    beer: "Stiprumą rasi ant etiketės. Mažosios daryklos lengvatai rinkis atskirą alaus rūšį.",
    beerReduced: "Rinkis, jei žinai, kad šiai partijai taikomas sumažintas akcizas.",
    lightWine: "Natūralios fermentacijos gėrimai nuo daugiau kaip 1,2 % iki 8,5 % imtinai, pavyzdžiui, sidras.",
    wine: "Įprastas nefortifikuotas vynas arba kitas natūralios fermentacijos gėrimas.",
    intermediate: "Šiai grupei priskiriami vermutai ir kai kurie spirituoti vynai, pvz., portveinas. Įrašyk etiketėje nurodytą stiprumą iki 22 %. Tarifą pagal 15 % ribą parinksime automatiškai.",
    spirits: "Rinkis pagal gėrimo rūšį. Šiai grupei priklauso ir likeriai, kurių stiprumas gali būti mažesnis nei 22 %. Akcizui įrašyk etiketėje nurodytą stiprumą.",
    cigarettes: "1 pakelis = 20 cigarečių. Pavyzdžiui, 10 cigarečių = 0,5 pakelio.",
    other: "PVM tarifą rasi pirkimo dokumente.",
  };

  const unitLabels = {
    Litrai: ["l", "litrą"], Kilogramai: ["kg", "kilogramą"], "Cigarečių pakeliai": ["pak.", "pakelį (20 cigarečių)"],
    "Tabako lazdelės": ["vnt.", "lazdelę"], Mililitrai: ["ml", "mililitrą"], Gramai: ["g", "gramą"],
    Kiekis: ["vnt.", "vienetą"],
  };

  function needsStrength(key, rules) {
    return products[key]?.aboveStrength !== undefined &&
      (key !== "intermediate" || rules.excise.intermediateAbove15 != null);
  }

  function productUnit(key, rules) {
    return unitLabels[key === "gas" && rules.fuelPrices.gas ? "Litrai" : products[key].unit];
  }

  function taxForPurchase(key, monthlyQuantity, monthlyPrice, extra, vatRate, rules, pricing) {
    const product = products[key] ?? services[key];
    const derivedQuantity = monthlyQuantity === null && !!pricing;
    let estimate = "";
    let estimatedTax = null;
    if (pricing && (monthlyQuantity === null || monthlyPrice === null)) {
      if (monthlyQuantity === null) {
        monthlyQuantity = monthlyPrice / pricing.perUnit;
        estimatedTax = pricing.own ? null : "excise";
        estimate = "Apskaičiuotas kiekis – " + (pricing.own ? "" : "apie ") + formatFuelQuantity(monthlyQuantity) + " " + pricing.unit + " per mėnesį.";
      } else {
        monthlyPrice = monthlyQuantity * pricing.perUnit;
        estimatedTax = pricing.own ? null : "vat";
        estimate = "Mėnesio išlaidos apskaičiuotos pagal įvestą kiekį.";
      }
      estimate += " " + pricing.label + " · " + exampleNumber.format(pricing.perUnit) + " €/" + pricing.unit + ".";
    }
    // Keep the original monthly figures so the editor never has to undo annual rounding.
    const monthly = { quantity: monthlyQuantity, price: monthlyPrice, derivedQuantity, estimatedQuantity: estimatedTax === "excise" };
    const quantity = monthlyQuantity === null ? null : monthlyQuantity * purchaseMonthsPerYear;
    const price = monthlyPrice === null ? null : monthlyPrice * purchaseMonthsPerYear;
    const vatOnly = key === "other" || (Object.hasOwn(services, key) && rules.excise[key] === undefined)
      || (product.group === "softDrinks" && rules.excise[key] === undefined);
    const missingExcise = !vatOnly && quantity === null;
    let excise = 0;
    if (!missingExcise && key === "cigarettes") {
      const { minimumPerPack, specificPerPack } = rules.cigarettes;
      excise = Math.max(minimumPerPack * quantity, specificPerPack * quantity + 0.25 * (price ?? 0));
    } else if (!missingExcise && !vatOnly) {
      let exciseRate = rules.excise[key];
      if (key === "intermediate") {
        if (extra > 15 && rules.excise.intermediateAbove15 != null) exciseRate = rules.excise.intermediateAbove15;
      } else if (product.aboveStrength !== undefined) {
        exciseRate *= extra;
      }
      const kilogramsPerLitre = lpgKgPerLitre;
      const exciseQuantity = key === "gas" && rules.fuelPrices.gas ? quantity * kilogramsPerLitre : quantity;
      excise = exciseRate * exciseQuantity;
    }
    const exciseCents = toCents(excise);
    const vatCents = price === null ? 0 : vatInPrice(price, vatRate);
    const priceCents = price === null ? null : toCents(price);
    const taxExceedsPrice = priceCents !== null && exciseCents + vatCents > priceCents;
    const hasCigaretteQuantity = key === "cigarettes" && !missingExcise;
    if (key === "gas" && rules.fuelPrices.gas && quantity !== null) {
      estimate += (estimate ? " " : "") + "Dujų svoriui taikytas apytikslis 0,53 kg/l tankis.";
      if (!estimatedTax) estimatedTax = "excise";
    }
    return {
      key, vatRate, monthly, quantity, unit: products[key] ? productUnit(key, rules)[0] : "MWh",
      unitCost: quantity > 0 && price !== null ? price / quantity : null,
      name: key === "intermediate" && extra !== null
        ? product.label + " · " + extra.toLocaleString("lt-LT", { maximumFractionDigits: 15 }) + " %"
        : product.label,
      excise: exciseCents,
      vat: vatCents,
      price: priceCents,
      netPrice: priceCents === null || missingExcise || taxExceedsPrice
        ? null : priceCents - exciseCents - vatCents,
      vatOnly,
      missingPrice: price === null && vatRate > 0,
      missingExcise,
      estimate,
      estimatedTax,
      taxExceedsPrice,
      minCigarette: hasCigaretteQuantity && price === null,
      estimatedCigarette: hasCigaretteQuantity && price !== null,
    };
  }

  function create(tag, options = {}) {
    const element = document.createElement(tag);
    Object.assign(element, options);
    return element;
  }

  function makeSelect(id, text, options) {
    const wrapper = create("div", { className: "field" });
    const label = create("label", { htmlFor: id, textContent: text });
    const select = create("select", { id });
    for (const option of options) {
      select.append(create("option", { value: option.value, textContent: option.text }));
    }
    wrapper.append(label, select);
    return { wrapper, label, input: select };
  }

  function makeInput(id, text, { currency = false, example } = {}) {
    const wrapper = create("div", { className: "field" });
    const label = create("label", { htmlFor: id, textContent: text });
    const input = create("input", {
      id,
      type: "text",
      inputMode: "decimal",
      autocomplete: "off",
    });
    if (example) input.placeholder = "Pvz., " + example;
    const frame = create("div", { className: "money-field" });
    frame.append(input);
    if (currency) {
      input.setAttribute("data-purchase-currency", "");
      const symbol = create("span", { textContent: "€" });
      symbol.setAttribute("aria-hidden", "true");
      frame.append(symbol);
    }
    wrapper.append(label, frame);
    return { wrapper, label, input };
  }

  function makeProductSelect(id, preset) {
    const category = products[preset]?.group;
    const grouped = category === "alcohol" || category === "tobacco";
    const fixed = preset && !grouped && (services[preset] || products[preset]);
    const field = makeSelect(id, grouped ? groups[category] : "Prekė ar paslauga",
      preset ? [] : [{ value: "", text: "Pasirinkti prekę ar paslaugą" }]);
    if (fixed) {
      field.input.append(create("option", {value: preset, textContent: fixed.label}));
      field.wrapper.hidden = true;
      return field;
    }
    for (const [groupKey, name] of Object.entries(groups)) {
      if (grouped && groupKey !== category) continue;
      const group = create("optgroup", { label: name });
      const options = groupKey === "services" ? Object.entries(services) : Object.entries(products).filter(([, item]) => item.group === groupKey);
      for (const [productKey, product] of options) {
        if (preset === "" && !["gas", "sweetLight", "sweetHigh", "publicTransport"].includes(productKey)) continue;
        group.append(create("option", { value: productKey, textContent: product.label }));
      }
      if (group.children.length) field.input.append(group);
    }
    field.input.value = "";
    return field;
  }

  function createPurchaseEditor(listElement, addButton, readField, showError, otherOnly = false, getYear = () => 2025) {
    const rows = [];
    let nextId = 1;
    const notify = () => listElement.dispatchEvent(new Event("change", { bubbles: true }));
    const getRules = () => purchaseRules[getYear()];
    const choices = listElement.parentElement?.querySelector(".category-grid");

    // The 21% group has one input, shared with the home-bill split in the calculator.
    // It folds like a product, but the calculator accounts for its VAT only once.
    const food = listElement.querySelector?.("#food-entry");
    const standard = food?.querySelector("#vat-standard");
    const foodCost = food?.querySelector("#food-cost");
    const foodLine = food?.querySelector("summary");

    function showRow(row) {
      // Keep as many complete previous lines as fit above the editor and the next choices.
      if (choices) {
        const top = row.getBoundingClientRect().top;
        const room = window.innerHeight - (choices.getBoundingClientRect().bottom - top) - 30;
        let margin = 0;
        for (let prev = row.previousElementSibling; prev; prev = prev.previousElementSibling) {
          if (prev.hidden) continue;
          const distance = top - prev.getBoundingClientRect().top;
          if (distance > room) break;
          margin = distance;
        }
        row.style.scrollMarginTop = margin + "px";
      }
      row.scrollIntoView({
        block: "start", inline: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }

    function foldOthers(active) {
      for (const item of rows) if (item !== active) item.fold();
      if (food && food !== active) food.open = false;
    }

    function editFood(focus = false) {
      foldOthers(food);
      if (food.hidden) listElement.append(food);
      food.hidden = false;
      food.open = true;
      if (focus) {
        standard.focus({preventScroll:true});
        showRow(food);
      }
    }

    foodLine?.addEventListener("click", event => {
      event.preventDefault();
      if (food.open) food.open = false;
      else editFood(true);
    });
    food?.querySelector("#remove-food").addEventListener("click", () => {
      food.open = false;
      food.hidden = true;
      standard.value = "";
      notify();
      choices.querySelector('[data-add="food"]').focus();
    });

    function addPurchase(event, preset, source = addButton) {
      if (preset === "food") return editFood(true);
      event?.preventDefault();
      const id = (otherOnly ? "other-purchase-" : "purchase-") + nextId;
      const row = create("details", { className: "purchase-row" });
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", "Pirkinys Nr. " + nextId);
      const product = makeProductSelect(id + "-product", preset);
      const included = create("input", { type: "checkbox", id: id + "-included" });
      const includedLabel = create("label", { className: "check-field" });
      includedLabel.append(included, create("span", { textContent: "Jau įtraukiau į maisto ir buitinių prekių sumą" }));
      const gasQuantity = makeInput(id + "-gas-quantity", "Faktinis kiekis per mėnesį");
      const gasFixed = makeInput(id + "-gas-fixed", "Pastovus mokestis per mėnesį", {currency:true});
      gasFixed.input.setAttribute("data-gas-fee", "");
      const gasPlan = makeSelect(id + "-gas-plan", "Dujų tarifas", [
        {value:"auto", text:"Parinkti automatiškai"},
        ...householdTariffs(getYear()).map((plan,index)=>({value:String(index), text:plan.label})),
      ]);
      const gasUnit = makeSelect(id + "-gas-unit", "Mato vienetas", [
        {value:"m³", text:"Kubinis metras (m³)"}, {value:"MWh", text:"Megavatvalandė (MWh)"},
      ]);
      if (otherOnly) {
        product.input.replaceChildren(create("option", { value: "other", textContent: "Kita prekė" }));
        product.input.value = "other";
        product.wrapper.hidden = true;
      }
      const remove = create("button", {
        id: id + "-remove",
        className: "remove-purchase",
        textContent: "Pašalinti",
        type: "button",
      });
      remove.setAttribute("aria-label", "Pašalinti pirkinį Nr. " + nextId);
      nextId += 1;

      const line = create("summary", { className: "purchase-line", id: id + "-line" });
      const heading = product.wrapper.hidden ? (otherOnly ? "Kita prekė" : (products[preset] || services[preset]).label)
        : product.label.textContent;
      const lineName = create("span", { className: "purchase-name", textContent: heading });
      const lineQuantity = create("span", { className: "purchase-quantity" });
      const lineCost = create("strong", { className: "purchase-cost" });
      line.append(lineName, lineQuantity, lineCost);
      const header = create("div", { className: "purchase-head" });
      product.label.className = "sr-only";
      header.append(product.wrapper, remove);
      const fields = create("div", { className: "purchase-fields" });
      const units = create("div", {className:"purchase-basis"});
      units.setAttribute("role", "group");
      units.setAttribute("aria-label", "Įvedimo būdas");
      const spend = create("button", {id:id+"-by-amount", type:"button", textContent:"Išleidžiu €"});
      const count = create("button", {id:id+"-by-quantity", type:"button"});
      units.append(spend, count);
      let basis;
      const monthlyTaxes = create("p", {className:"monthly-taxes", hidden:true, id:id+"-taxes"});
      monthlyTaxes.setAttribute("aria-live","polite");
      const quantity = makeInput(id + "-quantity", "");
      const price = makeInput(id + "-price", "Išlaidos per mėnesį", { currency: true });
      const quantityRefinement = makeInput(id + "-known-quantity", "");
      const priceRefinement = makeInput(id + "-known-price", "Išlaidos per mėnesį (su PVM)", { currency: true });
      const unitPrice = makeInput(id + "-unit-price", "Kaina už vienetą su PVM", { currency: true, example: "5" });
      unitPrice.input.setAttribute("data-unit-price", "");
      let usingSuggestedPrice = false;
      const servicePrice = makeInput(id + "-service-price", "Vidutinės mėnesio išlaidos", { currency: true });
      servicePrice.wrapper.className += " purchase-service-price";
      const vatRate = makeSelect(id + "-vat-rate", "PVM tarifas", []);
      const priceExample = create("p", { className: "purchase-price-example", id: id + "-price-example", hidden: true });
      const priceExampleAmount = create("strong", { id: id + "-price-example-amount" });
      priceExampleAmount.setAttribute("aria-live", "polite");
      const priceExampleBasis = create("span", { id: id + "-price-example-basis" });
      const editPrice = create("button", {type:"button", textContent:"Keisti", className:"edit-price"});
      editPrice.setAttribute("aria-label","Keisti vieneto kainą");
      editPrice.addEventListener("click", () => {
        refine.open = true;
        unitPrice.input.focus();
        unitPrice.input.select();
      });
      priceExample.append(priceExampleAmount, priceExampleBasis, editPrice);
      const strength = makeInput(id + "-strength", "Stiprumas (%)");
      const refine = create("details", { className: "field-details purchase-refine" });
      const refineTitle = create("summary");
      const refineIcon = create("span", { className: "details-icon", textContent: "+" });
      refineIcon.setAttribute("aria-hidden", "true");
      const refineText = create("span");
      refineTitle.append(refineIcon, refineText);
      const refineFields = create("div", { className: "purchase-fields" });
      refine.append(refineTitle, refineFields);
      for (const field of [quantity,price,servicePrice]) field.input.setAttribute("aria-describedby", priceExample.id);

      let conversion = null;
      function resetBasis() {
        conversion = null;
        basis = ["alcohol", "tobacco"].includes(products[product.input.value]?.group) ? "quantity" : "amount";
      }

      function updateVatOptions() {
        const selected = vatRate.input.value;
        const options = [
          { value: "", textContent: "Pasirinkti PVM tarifą" },
          ...[21, getRules().reducedVat, 5].map((rate) => ({ value: String(rate), textContent: rate + " %" })),
          { value: "0", textContent: "0 % arba PVM netaikomas" },
        ];
        vatRate.input.replaceChildren(...options.map((option) => create("option", option)));
        vatRate.input.value = options.some(({ value }) => selected === value) ? selected : "";
      }

      function pricingFor(key, own) {
        const unit = productUnit(key, getRules())[0];
        if (own > 0 && !usingSuggestedPrice) return { perUnit: own, unit, own: true, label: "Tavo kaina" };
        const benchmark = getPriceExample(key, getYear());
        if (!benchmark) return null;
        return { perUnit: benchmark.price / benchmark.size, unit, own: false, label: benchmark.source.name, benchmark };
      }

      function gasPreview() {
        const unit = gasUnit.input.value;
        const positive = field => {
          const value = parseInputNumber(field.input.value);
          return value > 0 ? value : null;
        };
        const bill = positive(servicePrice), qty = positive(gasQuantity);
        const fixed = gasFixed.input.value.trim() ? parseInputNumber(gasFixed.input.value) : null;
        const rate = usingSuggestedPrice ? null : positive(unitPrice);
        const result = householdGas(gasPlan.input.value, unit, bill, qty, rate, fixed, getYear());
        const suggested = exampleNumber.format(result.benchmark);
        if (usingSuggestedPrice) unitPrice.input.value = suggested;
        unitPrice.input.placeholder = suggested;
        gasFixed.input.placeholder = amountFormat.format(result.tariff.fixed);
        gasQuantity.input.placeholder = qty || !bill ? "Jei žinai" : "≈ " + exampleNumber.format(+result.used.toFixed(4));
        gasQuantity.label.textContent = "Faktinis kiekis per mėnesį (" + unit + ")";
        unitPrice.label.textContent = "Kaina už " + unit + " su PVM";
        priceExampleAmount.textContent = qty && !bill
          ? "≈ " + money(toCents(result.bill)) + " per mėnesį"
          : bill ? (qty ? "" : "≈ ") + exampleNumber.format(+result.used.toFixed(unit === "m³" ? 2 : 4)) + " " + unit + " per mėnesį"
          : "Orientacinė dujų kaina";
        priceExampleBasis.textContent = amountFormat.format(result.unitPrice) + " €/" + unit + " + " + money(toCents(result.fee)) + " per mėnesį";
        priceExample.hidden = !!(qty && bill);
      }

      function readGas(rules) {
        const bill = readField(servicePrice.input, {min:0.01, decimals:2});
        const qty = readField(gasQuantity.input, {min:0.000001});
        const unit = gasUnit.input.value;
        if (bill === null && qty === null) showError(servicePrice.input, "Įrašyk dujų sąskaitos sumą arba suvartotą kiekį.");
        const fixed = readField(gasFixed.input, {min:0, decimals:2});
        const rate = usingSuggestedPrice ? null : readField(unitPrice.input, {min:0.000001, decimals:6});
        const data = householdGas(gasPlan.input.value, unit, bill, qty, rate, fixed, getYear());
        if (bill !== null && qty === null && bill < data.fee) {
          showError(servicePrice.input, "Sąskaita mažesnė už pastovų mokestį. Patikslink mokestį arba įrašyk faktinį kiekį.");
        }
        if (bill !== null && qty !== null && rate !== null && Math.abs(data.cost - bill) > 0.011) {
          showError(unitPrice.input, "Kiekis, kaina ir pastovus mokestis neatitinka sąskaitos. Patikslink arba ištrink vieneto kainą.");
        }
        if (data.bill > 100_000_000) showError(gasQuantity.input, "Patikrink dujų kiekį ir kainą.");
        const tax = taxForPurchase("homeGas", data.mwh, data.bill, null, services.homeGas.vat, rules, null);
        tax.monthly = {quantity: data.used, unit, price: data.bill, derivedQuantity: qty === null, estimatedQuantity: qty === null};
        if (tax.taxExceedsPrice) showError(qty === null ? unitPrice.input : gasQuantity.input, "Patikrink kiekį, mato vienetą ir dujų kainą.");
        tax.estimatedTax = bill === null ? "vat" : qty === null || unit === "m³" ? "excise" : null;
        tax.estimate = (qty === null ? "≈ " : "") + exampleNumber.format(data.used) + " " + unit + " per mėnesį.";
        return tax;
      }

      function updatePurchaseExamples() {
        const key = product.input.value;
        if (key === "homeGas" && getRules().excise.homeGas) return gasPreview();
        const examples = purchaseExamples[key];
        if (!examples) return;
        const typed = parseInputNumber(unitPrice.input.value);
        const pricing = pricingFor(key, typed);
        const byAmount = basis === "amount";
        quantity.input.placeholder = "Pvz., " + examples.quantity;
        price.input.placeholder = "Pvz., " + examples.spending;
        priceRefinement.input.placeholder = price.input.placeholder;
        quantityRefinement.input.placeholder = quantity.input.placeholder;
        unitPrice.input.placeholder = pricing?.benchmark ? "Pvz., " + exampleNumber.format(pricing.perUnit) : "Įrašyk kainą";
        priceExample.hidden = !pricing;
        if (!pricing) return;
        const input = byAmount ? price.input : quantity.input;
        const value = parseInputNumber(input.value);
        const entered = value > 0 && value <= 100_000_000;
        priceExampleAmount.hidden = !entered;
        const effective = entered ? value : Number(byAmount ? examples.spending : examples.quantity);
        const units = byAmount ? effective / pricing.perUnit : effective;
        const cost = byAmount ? effective : effective * pricing.perUnit;
        const formattedCost = money(toCents(cost));
        if (byAmount) quantityRefinement.input.placeholder = "Pvz., " + formatFuelQuantity(units);
        else priceRefinement.input.placeholder = "Pvz., " + amountFormat.format(toCents(cost) / 100);
        priceExampleAmount.textContent = byAmount
          ? (entered ? "Kiekio įvertis" : "Kiekio pavyzdys") + " · " + exampleNumber.format(Math.round(units * 100) / 100) + " " + pricing.unit + " per mėnesį"
          : (entered ? "Apytikslė kaina" : "Pavyzdinė kaina") + " už " + exampleNumber.format(units) + " " + pricing.unit + " · " + formattedCost + " per mėnesį";
        priceExampleBasis.textContent = (pricing.own ? "Tavo kaina" : "Orientacinė kaina") + " · "
          + exampleNumber.format(pricing.perUnit) + " €/" + pricing.unit;
        const exact = parseInputNumber((byAmount ? quantityRefinement : priceRefinement).input.value);
        if (exact > 0 && !pricing.own) {
          priceExample.hidden = true;
        }
      }

      function updateFields() {
        const key = product.input.value;
        const service = services[key];
        const rules = getRules();
        entry.updateIncluded(!food || !!standard.value.trim());
        fields.hidden = !key;
        priceExampleAmount.hidden = false;
        editPrice.hidden = key !== "homeGas" && !getPriceExample(key, getYear());
        monthlyTaxes.hidden = true;
        refineText.textContent = "Patikslinti";
        refineFields.replaceChildren();
        if (!key || service) {
          fields.replaceChildren();
          priceExample.hidden = refine.hidden = true;
          if (service) {
            servicePrice.input.placeholder = "Pvz., " + service.monthlyExample;
            servicePrice.input.required = true;
            fields.append(servicePrice.wrapper);
            const serviceVat = service.vat ?? rules[service.vatRule];
            if (serviceVat === undefined) fields.append(vatRate.wrapper);
            if (key === "homeGas" && rules.excise.homeGas) {
              servicePrice.input.required = false;
              servicePrice.label.textContent = "Mėnesio sąskaita su PVM";
              servicePrice.input.placeholder = "Pvz., 15";
              refine.hidden = false;
              refineText.textContent = "Patikslinti tarifą ar kiekį";
              refineFields.append(gasPlan.wrapper, gasUnit.wrapper, unitPrice.wrapper, gasFixed.wrapper, gasQuantity.wrapper);
              gasPreview();
            }
          }
          return;
        }
        const selected = products[key];
        const examples = purchaseExamples[key];
        const byAmount = basis === "amount";
        quantity.label.textContent = (key === "gas" && rules.fuelPrices.gas ? "Litrai" : selected.unit) + " per mėnesį";
        quantityRefinement.label.textContent = quantity.label.textContent;
        unitPrice.label.textContent = "Kaina už " + productUnit(key, rules)[1] + " su PVM";
        updatePurchaseExamples();
        quantity.input.required = true;
        price.input.required = true;
        const vatOnly = key === "other";
        const hasStrength = needsStrength(key, rules);
        if (hasStrength) strength.input.placeholder = "Pvz., " + examples.strength;
        strength.input.required = hasStrength;

        count.textContent = productUnit(key, rules)[0] === "l" ? "Perku litrais" : "Perku pagal kiekį";
        spend.setAttribute("aria-pressed", String(byAmount));
        count.setAttribute("aria-pressed", String(!byAmount));
        fields.replaceChildren(units, byAmount ? price.wrapper : quantity.wrapper);
        const hasPrice = !vatOnly && !!getPriceExample(key, getYear());
        if (!vatOnly && !hasPrice) fields.append(unitPrice.wrapper);
        if (vatOnly) fields.append(vatRate.wrapper);
        if (hasStrength) fields.append(strength.wrapper);

        refine.hidden = vatOnly && byAmount;
        refineFields.replaceChildren();
        if (!refine.hidden) {
          if (hasPrice) refineFields.append(unitPrice.wrapper);
          refineFields.append(byAmount ? quantityRefinement.wrapper : vatOnly ? unitPrice.wrapper : priceRefinement.wrapper);
        }
      }

      function renderLine() {
        const key = product.input.value;
        const name = (products[key] || services[key])?.label || heading;
        lineName.textContent = shortNames[key] || name;
        lineQuantity.textContent = "";
        lineCost.textContent = "Neįvesta";
        line.className = "purchase-line";
        if (entry.hasEntry()) {
          try {
            const item = entry.read();
            const { quantity: count, unit = item.unit, price: cost, derivedQuantity, estimatedQuantity } = item.monthly;
            if (count === null) lineQuantity.textContent = "—";
            else {
              const rounded = derivedQuantity ? Number(count.toFixed(unit === "MWh" ? 4 : 2)) || count : count;
              const estimated = estimatedQuantity || Math.abs(count - rounded) > 1e-8;
              lineQuantity.textContent = (estimated ? "≈ " : "") + exampleNumber.format(rounded) + " " + unit;
            }
            lineCost.textContent = cost === null ? "—" : purchaseAmount(toCents(cost), estimatedPrice(item));
          } catch (error) {
            if (!error.field) throw error;
            line.className = "purchase-line needs-fix";
            lineCost.textContent = "Pataisyti";
          }
        }
        line.title = "Keisti · " + name;
        const values = [lineQuantity.textContent, lineCost.textContent].filter(value => value && value !== "—");
        line.setAttribute("aria-label", [line.title, ...values].join(" · ") + (lineQuantity.textContent ? " per mėnesį" : ""));
      }

      function editHeading() {
        line.className = "purchase-line";
        lineName.textContent = heading;
        lineQuantity.textContent = lineCost.textContent = "";
        line.title = "Suskleisti · " + heading;
        line.setAttribute("aria-label", line.title);
      }

      let previousYear = getYear();
      const entry = {
        row,
        expand() {
          foldOthers(entry);
          row.open = true;
          editHeading();
          if (entry.hasEntry()) {
            try { entry.preview(entry.read()); }
            catch (err) { if (!err.field) throw err; entry.preview(null); }
          }
        },
        fold() {
          if (!row.open) return;
          renderLine();
          row.open = false;
        },
        get focus() {
          if (!row.open) return line;
          if (!product.wrapper.hidden) return product.input;
          if (services[preset]) return servicePrice.input;
          return basis === "quantity" ? quantity.input : price.input;
        },
        preview(item) {
          monthlyTaxes.hidden = !item || item.price == null || item.netPrice == null || !row.open;
          if (monthlyTaxes.hidden) return;
          const part = cents => money(Math.round(cents / purchaseMonthsPerYear));
          monthlyTaxes.textContent = "Iš " + part(item.price) + " mokesčiams tenka ≈ " + part(item.price - item.netPrice);
        },
        updateIncluded(hasGroup) {
          const key = product.input.value;
          if (food?.hidden) included.checked = false;
          includedLabel.hidden = (!hasGroup && !included.checked) || !key || !!services[key] || key === "other";
        },
        // A category click or auto-filled unit price is not a purchase yet.
        hasEntry() {
          return [price, quantity, quantityRefinement, priceRefinement, servicePrice, gasQuantity]
            .some(field => field.input.value.trim()) || included.checked ||
            (!usingSuggestedPrice && !!unitPrice.input.value.trim());
        },
        refresh() {
          if (previousYear !== getYear() && usingSuggestedPrice) {
            unitPrice.input.value = "";
            usingSuggestedPrice = false;
          }
          if ((previousYear === 2025) !== (getYear() === 2025) && product.input.value === "gas") {
            const factor = getYear() === 2025 ? lpgKgPerLitre : 1 / lpgKgPerLitre;
            for (const field of [quantity.input, quantityRefinement.input]) {
              const value = parseInputNumber(field.value);
              if (value !== null && field.value.trim()) field.value = exampleNumber.format(value * factor);
            }
          }
          previousYear = getYear();
          for (const group of product.input.children) {
            for (const option of group.children) {
              const key = option.value;
              const service = services[key];
              const grouped = service && !["homeGas","publicTransport"].includes(key);
              const legacyHeat = service?.vatRule === "heatingVat" && getYear() === 2025;
              const historicalDrink = products[key]?.group === "softDrinks" && getYear() === 2025;
              option.hidden = key !== product.input.value && ((grouped && !legacyHeat) || historicalDrink);
            }
            if (group.label === groups.softDrinks) group.hidden = getYear() === 2025 && products[product.input.value]?.group !== "softDrinks";
          }
          updateVatOptions();
          updateFields();
          if (!row.open) renderLine();
        },
        read() {
          const key = product.input.value;
          if (!key) showError(product.input, "Pasirink prekę ar paslaugą arba pašalink tuščią eilutę.");
          const rules = getRules();
          const service = services[key];
          if (service) {
            if (key === "homeGas" && rules.excise.homeGas) return readGas(rules);
            const price = readField(servicePrice.input, { required: true, min: 0.01, decimals: 2 });
            const serviceVat = service.vat ?? rules[service.vatRule];
            if (serviceVat === undefined && !vatRate.input.value) showError(vatRate.input, "Pasirink sąskaitoje nurodytą PVM tarifą.");
            return taxForPurchase(key, null, price, null, serviceVat ?? Number(vatRate.input.value), rules, null);
          }
          const definition = products[key];
          const byAmount = basis === "amount";
          const quantityInput = byAmount ? quantityRefinement.input : quantity.input;
          const priceInput = byAmount ? price.input : priceRefinement.input;
          const isOther = key === "other";
          const monthlyQuantity = isOther && byAmount ? null : readField(quantityInput, { required: !byAmount, min: 0.000001 });
          let monthlyPrice = isOther && !byAmount ? null : readField(priceInput, { required: byAmount, min: 0.01, decimals: 2 });
          if (isOther && !vatRate.input.value) showError(vatRate.input, "Pasirink pirkimo dokumente nurodytą PVM tarifą.");
          const rate = isOther ? Number(vatRate.input.value) : 21;
          if (isOther && !byAmount) {
            const cost = readField(unitPrice.input, { min: 0.01, decimals: 2 });
            monthlyPrice = cost === null ? null : monthlyQuantity * cost;
            if (monthlyPrice > 100_000_000) showError(unitPrice.input, "Bendra mėnesio kaina gali būti iki 100 mln. €.");
          }
          let extraValue = null;
          const own = isOther ? null : readField(unitPrice.input, { min: 0.000001, decimals: 6 });
          const pricing = isOther ? null : pricingFor(key, own);
          if (!isOther && byAmount && monthlyQuantity === null && !pricing && rules.excise[key] !== undefined) {
            showError(unitPrice.input, "Akcizui apskaičiuoti įrašyk kainą už " + productUnit(key, rules)[1] + " arba patikslink faktinį mėnesio kiekį.");
          }
          if (pricing?.own && monthlyPrice !== null && monthlyQuantity !== null && Math.abs(monthlyPrice - monthlyQuantity * own) > 0.011) {
            showError(unitPrice.input, "Vieneto kaina nesutampa su įvestu kiekiu ir išlaidomis. Patikslink reikšmes arba išvalyk vieneto kainą.");
          }
          if (pricing && monthlyQuantity !== null && monthlyPrice === null && monthlyQuantity * pricing.perUnit > 100_000_000) {
            showError(unitPrice.input, "Bendra mėnesio kaina gali būti iki 100 mln. €.");
          }
          if (needsStrength(key, rules)) {
            extraValue = readField(strength.input, { required: true, max: 100 });
            if (extraValue <= definition.aboveStrength) {
              const lowerBound = definition.aboveStrength.toLocaleString("lt-LT");
              showError(strength.input, "Šios prekės stiprumas turi viršyti " + lowerBound + " %.");
            }
            if (definition.maxStrength !== undefined && extraValue > definition.maxStrength) {
              showError(strength.input, "Šios grupės gėrimo stiprumas negali viršyti " + definition.maxStrength + " %. Patikrink gėrimo rūšį etiketėje.");
            }
          }
          const tax = taxForPurchase(key, monthlyQuantity, monthlyPrice, extraValue, rate, rules, pricing);
          if (tax.taxExceedsPrice) {
            showError(own !== null || !priceInput.value.trim() ? unitPrice.input : priceInput,
              "Apskaičiuoti mokesčiai viršija kainą. Patikrink vieneto kainą, kiekį ir mėnesio sumą už visą kiekį.");
          }
          if (included.checked && !includedLabel.hidden) {
            if (monthlyPrice === null && own === null) showError(unitPrice.input, "Įrašyk tikrąją vieneto kainą arba į kasdienių pirkinių sumą įtrauktas mėnesio išlaidas.");
            tax.includedInDaily = true;
          }
          return tax;
        },
      };
      entry.expand();
      resetBasis();
      entry.refresh();
      if (otherOnly) vatRate.input.value = "21";
      product.input.addEventListener("change", () => {
        gasFixed.input.value = "";
        gasPlan.input.value = "auto";
        gasUnit.input.value = "m³";
        servicePrice.label.textContent = "Vidutinės mėnesio išlaidos";
        for (const field of [quantity, price, quantityRefinement, priceRefinement, unitPrice, strength, servicePrice, gasQuantity]) field.input.value = "";
        usingSuggestedPrice = false;
        included.checked = false;
        vatRate.input.value = product.input.value === "otherService" ? "" : "21";
        refine.open = false;
        resetBasis();
        if (getYear() >= 2026 && ["beer", "beerReduced"].includes(product.input.value)) {
          strength.input.value = "5";
        }
        updateFields();
      });
      strength.input.addEventListener("focus", () => strength.input.select());
      function refreshEditedPrice() { conversion = null; updatePurchaseExamples(); }
      for (const field of [servicePrice,gasFixed,gasQuantity]) field.input.addEventListener("input", refreshEditedPrice);
      gasPlan.input.addEventListener("change", () => {
        unitPrice.input.value = gasFixed.input.value = "";
        usingSuggestedPrice = false;
        gasPreview();
      });
      gasUnit.input.addEventListener("change", () => {
        const toMwh = gasUnit.input.value === "MWh";
        for (const field of [gasQuantity,unitPrice]) {
          const value = parseInputNumber(field.input.value);
          if (value > 0) field.input.value = exampleNumber.format((field === gasQuantity) === toMwh ? value * mwhPerCube : value / mwhPerCube);
        }
        gasPreview();
      });
      price.input.addEventListener("input", refreshEditedPrice);
      quantity.input.addEventListener("input", refreshEditedPrice);
      unitPrice.input.addEventListener("focus", () => {
        if (unitPrice.input.value.trim()) return;
        if (product.input.value === "homeGas") {
          usingSuggestedPrice = true;
          gasPreview();
          unitPrice.input.select();
          return;
        }
        const benchmark = getPriceExample(product.input.value, getYear());
        if (!benchmark) return;
        unitPrice.input.value = exampleNumber.format(benchmark.price / benchmark.size);
        usingSuggestedPrice = true;
        unitPrice.input.select();
      });
      unitPrice.input.addEventListener("input", () => {
        usingSuggestedPrice = false;
        refreshEditedPrice();
      });
      quantityRefinement.input.addEventListener("input", refreshEditedPrice);
      priceRefinement.input.addEventListener("input", refreshEditedPrice);
      function switchBasis(next) {
        if (basis === next) return;
        basis = next;
        const byAmount = basis === "amount";
        const key = product.input.value;
        // Switching units must not resurrect stale input. Preserve an explicit pair
        // and remember the original precision across repeated switches.
        if (key !== "other" && getYear() >= 2026) {
          const pricing = pricingFor(key, parseInputNumber(unitPrice.input.value));
          const oldAmount = (byAmount ? priceRefinement : price).input.value.trim();
          const oldQty = (byAmount ? quantity : quantityRefinement).input.value.trim();
          if (!conversion) {
            const amount = parseInputNumber(oldAmount);
            const qty = parseInputNumber(oldQty);
            conversion = {
              amount: oldAmount || (qty > 0 && pricing ? amountFormat.format(toCents(qty * pricing.perUnit) / 100) : ""),
              qty: oldQty || (amount > 0 && pricing ? exampleNumber.format(amount / pricing.perUnit) : ""),
              both: !!(oldAmount && oldQty) || !pricing,
            };
          }
          price.input.value = byAmount ? conversion.amount : "";
          quantity.input.value = byAmount ? "" : conversion.qty;
          priceRefinement.input.value = !byAmount && conversion.both ? conversion.amount : "";
          quantityRefinement.input.value = byAmount && conversion.both ? conversion.qty : "";
        }
        const secondary = byAmount ? quantityRefinement : product.input.value === "other" ? unitPrice : priceRefinement;
        refine.open = !!secondary.input.value.trim();
        updateFields();
        notify();
        (byAmount ? price : quantity).input.focus({preventScroll:true});
      }
      spend.addEventListener("click", () => switchBasis("amount"));
      count.addEventListener("click", () => switchBasis("quantity"));
      remove.addEventListener("click", () => {
        const index = rows.indexOf(entry);
        rows.splice(index, 1);
        row.remove();
        notify();
        const fallback = source.hidden || source.closest?.("details:not([open])") ? choices.querySelector("[data-add]") : source;
        (rows[index]?.focus ?? fallback).focus();
      });
      line.addEventListener("click", event => {
        event.preventDefault();
        if (row.open) {
          entry.fold();
          return;
        }
        entry.expand();
        if (refine.querySelector?.('[aria-invalid="true"]')) refine.open = true;
        showRow(row);
      });
      row.append(line, header, fields, priceExample, monthlyTaxes, refine, includedLabel);
      rows.push(entry);
      listElement.append(row);
      if (preset && (products[preset] || services[preset])) {
        product.input.value = preset;
        product.input.dispatchEvent(new Event("change"));
      }
      notify();
      entry.focus.focus({preventScroll: true});
      showRow(row);
    }

    addButton.addEventListener("click", addPurchase);
    return {
      add: (key, source) => addPurchase(null, key, source),
      expand: row => row === food ? editFood() : rows.find(entry => entry.row === row)?.expand(),
      clear() {
        rows.length = 0;
        listElement.replaceChildren();
        if (food) {
          standard.value = "";
          foodCost.textContent = "";
          food.hidden = true;
          food.open = false;
          listElement.append(food);
        }
      },
      read({skipUnused = false, daily} = {}) {
        const items = [];
        if (food) {
          const entered = !!standard.value.trim();
          if (entered) food.hidden = false;
          foodCost.textContent = entered ? money(daily / purchaseMonthsPerYear) : "Neįvesta";
          for (const entry of rows) entry.updateIncluded(entered);
        }
        for (const entry of rows) if (entry.row.open) entry.preview(null);
        for (const entry of rows) {
          if (skipUnused && !entry.hasEntry()) continue;
          const item = entry.read();
          entry.preview(item);
          items.push(item);
        }
        return items;
      },
      refresh: () => rows.forEach((row) => row.refresh()),
    };
  }

  // Keep the source and explanation for each price in one place, using
  // the same rates as the editor. Do not repeat them in each new row.
  window.renderPurchaseMethods = (year, productList, gasList) => {
    for (const plan of householdTariffs(year)) {
      const row = create("p");
      row.append(create("strong", {textContent:plan.label}), " · ",
        money(toCents(plan.rate)) + "/m³ + " + money(toCents(plan.fixed)) + " per mėnesį");
      gasList.append(row);
    }
    const seen = new Set();
    for (const [key, product] of Object.entries(products)) {
      const sample = getPriceExample(key, year);
      if ((!sample && !productHelp[key]) || (sample && seen.has(sample))) continue;
      const row = create("p");
      const label = product.group === "softDrinks" ? (year === 2027 ? shortNames[key] : "Saldinti gėrimai") : product.label;
      row.append(create("strong", {textContent:label + ". "}));
      if (sample) {
        seen.add(sample);
        if (sample.description) row.append(sample.description + ". ");
        row.append(exampleNumber.format(sample.price) + " € už " + exampleNumber.format(sample.size) + " " + sample.unit + " · ",
          create("a", {textContent:sample.source.name, href:sample.source.url}));
      }
      if (key === "intermediate" && year === 2027) row.append("Visai grupei taikome vieną 4,57 €/l akcizo tarifą.");
      else if (productHelp[key] && !(key === "gas" && purchaseRules[year].fuelPrices.gas)) row.append(" " + productHelp[key]);
      productList.append(row);
    }
  };
  window.createPurchaseEditor = createPurchaseEditor;
})();
