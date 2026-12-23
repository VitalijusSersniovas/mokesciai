"use strict";

// First five affordable choices form a suggested basket. The other entries offer
// alternatives when the budget is small or the user requests a different mix.
const basketThemes = {
  all: {laptop: 1, iphone: 2, scooter: 2, tank: 40, cinema: 25, washer: 1, boots: 2, pool: 8, bread: 4, milk: 4},
  family: {turkey:1, foodYear:1, football:2, bike:3, hotel:14, wedding:1, egypt:1, dental:4, zoo:4, pizza:12, laptop:1, phone: 2, scooter: 2, dolphins: 8, cinema: 12, pool: 12, boots: 4,
    milk: 52, bread: 52, eggs: 26, butter: 12, potatoes: 40, pork: 15, dentist: 4, castle: 4, tank: 30},
  leisure: {gym:12, bike:2, pizza:24, dental:2, wedding:1, football:1, dentist:2, zoo: 4, haircut: 12, cinema: 20, pool: 12, hotel: 7, dolphins: 4, castle: 4},
  travel: {egypt:1, turkey:1, hotel:28, ferry: 4, tank: 24, dolphins: 4, scooter: 2, bus: 3, castle: 4, pool: 4, boots: 2, zoo: 4, bike: 2},
  home: {bathroom:1, heating:1, mortgage:12, foodYear:1, washer:1, robot:1, tv:1, power: 2800, broadband: 12, coffee: 12, milk: 52, bread: 52, eggs: 26, butter: 24, potatoes: 50, pork: 24},
  tech: {laptop: 1, iphone: 2, console: 1, tv: 1, robot: 1, scooter: 1, phone: 1, broadband: 12},
  car: {usedCar:1, driving:1, tank:48, tyres: 2, wash: 12, ferry: 4, diesel: 50, petrol: 50},
};

// Fuel prices can have four fractional euro digits. Round only the line total.
function basketLineCents(product, qty) {
  const scale = Math.round(product.cents * 100);
  if (!Number.isSafeInteger(qty) || qty < 0 || !Number.isSafeInteger(scale * qty) || scale < 1) return Infinity;
  return Math.round(scale * qty / 100);
}

function basketMaxQty(product, available) {
  if (available < 1 || basketLineCents(product, 1) < 1) return 0;
  // A line rounded to the nearest cent still fits up to the last 0.0049 euro.
  return Math.floor((available * 100 + 49) / Math.round(product.cents * 100));
}

function basketSummary(totals, catalog, amounts) {
  const items = [];
  let spent = 0;
  for (const [id, qty] of amounts) {
    const product = catalog.get(id);
    if (!product || !Number.isSafeInteger(qty) || qty <= 0) throw new RangeError("Netinkamas pirkinys arba kiekis.");
    const cents = basketLineCents(product, qty);
    if (!Number.isSafeInteger(cents) || cents < 1) throw new RangeError("Netinkama pirkinio kaina.");
    spent += cents;
    items.push({ product, qty, cents });
  }
  // The calculator's total already includes any applicable employer payment.
  const {total, employer = 0, includesEmployer = false} = totals;
  return {total, employer, own: total - employer, includesEmployer, items, spent, left: total - spent};
}

// Retain the visitor's order and only reduce items that no longer fit.
function fitBasket(catalog, budget, amounts) {
  const fitted = new Map();
  for (const [id, requested] of amounts) {
    const p = catalog.get(id);
    const qty = Math.min(requested, basketMaxQty(p, budget));
    if (qty) {
      fitted.set(id, qty);
      budget -= basketLineCents(p, qty);
    }
  }
  return fitted;
}

function basketProducts(catalog, theme) {
  if (theme === "all") return [...catalog.values()].filter(item => !item.custom);
  return Object.keys(basketThemes[theme]).map(id => catalog.get(id)).filter(Boolean);
}

function basketSuggestion(catalog, budget, theme, previous, random = null) {
  const plan = basketThemes[theme];
  const choices = basketProducts(catalog, theme).filter(p => basketMaxQty(p, budget) > 0);
  if (!choices.length) return new Map();
  if (random) {
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    // When possible, include a new product and a higher value purchase.
    const extra = choices.findIndex(p => !previous.has(p.id));
    if (extra > 0) choices.unshift(...choices.splice(extra, 1));
    const bigger = choices.findIndex((p, i) => i > 0 && p.cents >= budget * .035);
    if (bigger > 1) choices.splice(1, 0, ...choices.splice(bigger, 1));
  } else {
    const order = Object.keys(plan);
    const rank = item => order.includes(item.id) ? order.indexOf(item.id) : order.length;
    choices.sort((a,b) => rank(a) - rank(b));
  }
  const picked = new Map();
  let left = budget;
  const setQty = (p, target) => {
    const available = left + basketLineCents(p, picked.get(p.id) || 0);
    const qty = Math.min(target, basketMaxQty(p, available));
    if (!qty) return;
    picked.set(p.id, qty);
    left = available - basketLineCents(p, qty);
  };
  const unique = new Set(["usedCar","bathroom","wedding","driving","turkey","egypt","foodYear","heating"]);
  let fuel = false;
  for (const p of choices) {
    if (picked.size === 5 || !left) break;
    if (fuel && p.type === "Degalai") continue;
    setQty(p, 1);
    if (picked.has(p.id) && p.type === "Degalai") fuel = true;
  }
  const selected = [...picked.keys()].map(id => catalog.get(id));
  for (const p of selected) {
    const usual = unique.has(p.id) ? 1 : plan[p.id] || (p.whole ? 2 : 20);
    setQty(p, random ? 1 + Math.floor(random() * usual) : usual);
  }
  // Spend spare budget first on repeatable items like nights, fuel or electricity.
  // Leave the actual balance visible, even when it cannot buy another unit.
  const flex = {tank: 100, hotel: 90, power: 12000, cinema: 52, petrol: 5000, diesel: 5000,
    milk: 365, pool: 52, bus: 12, broadband: 12, laptop: 3, iphone: 4, tv: 2, scooter: 4};
  for (const p of selected) {
    if (flex[p.id] && flex[p.id] > picked.get(p.id)) setQty(p, flex[p.id]);
  }
  if (random && picked.size === previous.size && selected.every(p => picked.get(p.id) === previous.get(p.id))) {
    const change = selected.find(p => picked.get(p.id) > 1);
    if (change) picked.set(change.id, picked.get(change.id) - 1);
    else if (selected.length > 1) picked.delete(selected.at(-1).id);
    else if (choices.length > 1) return new Map([[choices[1].id, 1]]);
    else if (basketMaxQty(selected[0], budget) >= 2) picked.set(selected[0].id, 2);
  }
  return picked;
}

function basketCustom(name, price) {
  const label = name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim().replace(/\s+/gu, " ");
  if (!label || label.length > 60) return {error: "Įrašyk pirkinio pavadinimą iki 60 ženklų.", field:"name"};
  const value = parseInputNumber(price);
  if (!value || value > 10_000_000 || /[,.]\d{3}/.test(price)) {
    return {error:"Įrašyk kainą nuo 0,01 € iki 10 mln. € centų tikslumu.", field:"price"};
  }
  return {label, cents:toCents(value), unit:"vnt.", custom:true};
}

function basketUnitPrice(p) {
  return unitPriceFormat.format(p.cents / 100);
}

function basketQty(p, qty) {
  return p.tank ? tankCount(qty) : quantityFormat.format(qty) + " " + p.unit;
}

// The private purchase-only comparison never uses salary, employer data,
// shopping history or the visitor's own unit prices.
function purchaseBasket(items) {
  if (!items.length || items.some(item => item.price == null || item.netPrice == null)) return null;
  const total = items.reduce((sum,item) => sum + item.price - item.netPrice, 0);
  const catalog = new Map(referencePrices.map(p=>[p.id,p]));
  const amounts = new Map();
  let left = total;
  for (const id of ["egypt","laptop","driving","bike","phone","dentist","gym","cinema","bread","potatoes","power"]) {
    const p = catalog.get(id);
    const qty = Math.min(basketMaxQty(p,left), amounts.size >= 2 || id === "power" ? Infinity : 1);
    if (!qty) continue;
    amounts.set(id,qty);
    left -= basketLineCents(p,qty);
    if (amounts.size === 3 || !left) break;
  }
  return amounts.size ? basketSummary({total},catalog,amounts) : null;
}

// Only the selected virtual goods and the required totals leave the calculator view.
function basketSnapshot(summary) {
  if (!summary?.items.length || summary.left < 0) return null;
  return {
    total: money(summary.total),
    own: money(summary.own),
    employer: summary.includesEmployer ? money(summary.employer) : "",
    spent: money(summary.spent),
    left: money(summary.left),
    items: summary.items.map(({product, qty, cents}) => ({
      label: product.label, quantity: basketQty(product, qty), price: basketUnitPrice(product),
      amount: money(cents), photo: product.photo ?? null,
    })),
  };
}
