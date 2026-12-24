"use strict";

// First five affordable choices form a suggested basket. The other entries offer
// alternatives when the budget is small or the user requests a different mix.
const basketThemes = {
  all: {laptop: 1, iphone: 2, scooter: 2, diesel: 2000, petrol: 2000, cinema: 25, washer: 1, boots: 2, pool: 8, bread: 4, milk: 4},
  family: {turkey:1, foodYear:1, football:2, bike:3, hotel:14, wedding:1, egypt:1, dental:4, zoo:4, pizza:12, laptop:1, phone: 2, scooter: 2, dolphins: 8, cinema: 12, pool: 12, boots: 4,
    milk: 52, bread: 52, eggs: 26, butter: 12, avocado: 12, potatoes: 40, pork: 15, dentist: 4, castle: 4, diesel: 1500, petrol: 1500},
  leisure: {gym:12, bike:2, pizza:24, dental:2, wedding:1, football:1, dentist:2, zoo: 4, haircut: 12, cinema: 20, pool: 12, hotel: 7, dolphins: 4, castle: 4},
  travel: {egypt:1, turkey:1, hotel:28, ferry: 4, diesel: 1200, petrol: 1200, dolphins: 4, scooter: 2, bus: 3, castle: 4, pool: 4, boots: 2, zoo: 4, bike: 2},
  home: {bathroom:1, heating:1, mortgage:12, foodYear:1, washer:1, robot:1, tv:1, power: 2800, broadband: 12, coffee: 12, milk: 52, bread: 52, eggs: 26, butter: 24, avocado: 12, potatoes: 50, pork: 24},
  tech: {laptop: 1, iphone: 2, console: 1, tv: 1, robot: 1, scooter: 1, phone: 1, broadband: 12},
  car: {usedCar:1, driving:1, diesel:2400, petrol:2400, tyres: 2, wash: 12, ferry: 4},
};

// Count fuel in tenths of a litre and money in 1/10000 euro until the line total.
const basketScale = p => (p.id === "diesel" || p.id === "petrol") && !p.tank ? 10 : 1;
function basketLineCents(product, qty) {
  const scale = basketScale(product), units = qty * scale;
  const price = Math.round(product.cents * 100);
  if (typeof qty !== "number" || !Number.isSafeInteger(units) || units < 0 || !Number.isSafeInteger(price * units) || price < 1) return Infinity;
  return Math.round(price * units / (100 * scale));
}

function basketMaxQty(product, available) {
  if (available < 1 || basketLineCents(product, 1) < 1) return 0;
  const scale = basketScale(product);
  return Math.floor(((available * 100 + 50) * scale - 1) / Math.round(product.cents * 100)) / scale;
}

function basketSummary(totals, catalog, amounts) {
  const items = [];
  let spent = 0;
  for (const [id, qty] of amounts) {
    const product = catalog.get(id);
    if (!product || !(qty > 0)) throw new RangeError("Netinkamas pirkinys arba kiekis.");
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
  // Keep suggestions in whole units. A visitor can enter tenths of a litre.
  const choices = basketProducts(catalog, theme).filter(p => basketMaxQty(p, budget) >= 1);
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
    // The first comparison is the visitor's preferred fuel. Only one fuel belongs in a suggestion.
    if (catalog.keys().next().value === "petrol" && order.includes("petrol") && order.includes("diesel")) {
      const diesel = order.indexOf("diesel"), petrol = order.indexOf("petrol");
      [order[diesel], order[petrol]] = ["petrol", "diesel"];
    }
    const rank = item => order.includes(item.id) ? order.indexOf(item.id) : order.length;
    choices.sort((a,b) => rank(a) - rank(b));
  }
  const picked = new Map();
  let left = budget;
  const setQty = (p, target) => {
    const available = left + basketLineCents(p, picked.get(p.id) || 0);
    const qty = Math.min(target, Math.floor(basketMaxQty(p, available)));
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
  const flex = {hotel: 90, power: 12000, cinema: 52, petrol: 5000, diesel: 5000,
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
      ...(product.custom ? {custom:true} : {}), label: product.label, quantity: basketQty(product, qty), price: basketUnitPrice(product),
      amount: money(cents), photo: product.photo ?? null,
    })),
  };
}

// Keep the original quantities while the visitor retypes a wage or a fuel
// price. Only a deliberate change in the basket commits an adjusted selection.
function createBasketEditor(host, onShare) {
  const panel = host.closest("details");
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const button = (text, label, action) => {
    const el = node("button", "", text);
    el.type = "button";
    el.setAttribute("aria-label", label);
    el.addEventListener("click", action);
    return el;
  };
  const totals = node("dl","basket-totals");
  totals.setAttribute("aria-live","polite");
  totals.setAttribute("aria-atomic","true");
  const values = ["Mokesčiai", "Krepšelis", "Liko"].map(label => {
    const cell = node("div"), value = node("dd");
    cell.append(node("dt","",label), value);
    totals.append(cell);
    return value;
  });
  const picker = button("Pasirink prekes", "Pasirink prekes", openPicker);
  picker.className = "secondary-button basket-picker";
  picker.setAttribute("aria-haspopup", "dialog");
  const message = node("p","basket-message");
  message.setAttribute("role","status");
  const list = node("ul","basket-items");
  const reset = button("Ištuštinti krepšelį", "Ištuštinti krepšelį", () => {
    requested.clear();
    render();
    picker.focus({preventScroll:true});
  });
  reset.className = "text-btn";
  const share = button("Dalytis krepšeliu", "Dalytis krepšeliu", () => {
    if (current.size && warning.hidden) onShare(basketSummary({total:budget},catalog,current));
  });
  share.className = "secondary-button basket-share-button";
  share.setAttribute("aria-haspopup","dialog");
  const body = node("div","basket-body");
  body.append(totals, picker, list, share, reset);
  const warning = node("p","stale-message","Pirmiausia pataisyk įvestus duomenis.");
  warning.hidden = true;
  host.append(warning, body, message);

  let budget = 0, balance = 0, catalog = new Map(), requested = new Map(), current = new Map();
  const rows = new Map(), tiles = new Map();
  let active;
  const dialog = node("dialog","basket-catalog");
  dialog.setAttribute("aria-labelledby","basket-catalog-title");
  const head = node("div","basket-catalog-head");
  const title = node("h2","","Pasirink prekes");
  title.id = "basket-catalog-title";
  const close = button("×","Uždaryti prekių langą", () => dialog.close());
  const search = node("input");
  search.type = "search";
  search.autocomplete = "off";
  search.placeholder = "Ieškok prekės";
  search.setAttribute("aria-label",search.placeholder);
  search.addEventListener("input", filterTiles);
  head.append(title,close,search);
  const grid = node("div","basket-catalog-grid");
  const empty = node("p","","Tokios prekės neradome.");
  empty.setAttribute("role","status");
  const foot = node("div","basket-catalog-foot");
  const selected = node("div","basket-selection");
  const hint = node("p","","Spausk prekės nuotrauką tiek kartų, kiek vienetų nori.");
  const feedback = node("p","basket-message");
  feedback.setAttribute("role","status");
  const remaining = node("div","basket-balance");
  remaining.setAttribute("aria-live","polite");
  const done = button("Rodyti krepšelį","Rodyti krepšelį", () => dialog.close());
  done.className = "secondary-button";
  foot.append(selected,feedback,remaining,done);
  dialog.append(head,grid,foot);
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    if (warning.hidden && current.size) globalThis.taxStats?.basket();
    active = null;
    tiles.clear();
    grid.replaceChildren();
    selected.replaceChildren();
    search.value = feedback.textContent = remaining.textContent = "";
  });
  host.append(dialog);

  // Only an explicit tap or keyboard activation should open the modal.
  // Expanding a deep link, preparing a report or recalculating must not do so.
  panel.querySelector("summary").addEventListener("click", event => {
    if (panel.open || current.size || !warning.hidden || picker.disabled) return;
    event.preventDefault();
    panel.open = true;
    openPicker();
  });
  function maximum(product) {
    const cents = basketLineCents(product, current.get(product.id) || 0);
    return basketMaxQty(product, balance + cents);
  }
  function setAmount(product, count, editing) {
    requested = new Map(current);
    if (count > 0) requested.set(product.id, count);
    else requested.delete(product.id);
    render(editing);
  }
  function increment(p) {
    const next = (Math.round((current.get(p.id) || 0) * 10) + 10) / 10;
    setAmount(p, Math.min(maximum(p),next));
  }
  function previous(n) {
    return Math.max(1, Math.round(n * 10) - 10) / 10;
  }
  // The main list and the last product tapped in the dialog use the same
  // quantity editor, including fractional litres and price/budget validation.
  function createStepper(id, status) {
    const p = catalog.get(id);
    const stepper = node("div","basket-stepper"), input = node("input");
    input.inputMode = basketScale(p) === 10 ? "decimal" : "numeric";
    input.autocomplete = "off";
    input.setAttribute("aria-label", p.label + " · kiekis (" + p.unit + ")");
    const minus = button("−","Mažinti kiekį · " + p.label, () => {
      const product = catalog.get(id), qty = current.get(id);
      const n = status === feedback && qty <= 1 ? 0 : previous(qty);
      setAmount(product, basketLineCents(product,n) >= 1 ? n : 0);
    });
    const plus = button("+","Didinti kiekį · " + p.label, () => increment(catalog.get(id)));
    input.addEventListener("focus", () => input.select());
    input.addEventListener("input", () => {
      const product = catalog.get(id), n = parseInputNumber(input.value), max = maximum(product);
      const cost = basketLineCents(product, n);
      if (!Number.isFinite(cost) || cost < 1 || n > max) {
        input.setAttribute("aria-invalid","true");
        status.textContent = n > max ? "Gali įsigyti iki " + basketQty(product,max) + "."
          : basketScale(product) === 10 ? "Įrašyk litrus, pvz., 5,5." : "Įrašyk sveiką kiekį nuo 1.";
        return;
      }
      setAmount(product,n,input);
    });
    input.addEventListener("blur", () => {
      if (current.has(id)) {
        input.value = quantityFormat.format(current.get(id));
        if (input.hasAttribute("aria-invalid")) status.textContent = "Paliktas paskutinis tinkamas kiekis.";
        input.removeAttribute("aria-invalid");
      }
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); input.blur(); }
    });
    stepper.append(minus,input,plus);
    return {stepper, minus, input, plus};
  }
  function updateStepper(ui,p,qty,editing) {
    if (ui.input !== editing) ui.input.value = quantityFormat.format(qty);
    ui.input.removeAttribute("aria-invalid");
    ui.minus.disabled = ui !== active && (qty <= 1 / basketScale(p) || basketLineCents(p, previous(qty)) < 1);
    ui.plus.disabled = qty >= maximum(p);
  }
  function createRow(id) {
    const product = catalog.get(id);
    const row = node("li"), name = node("b","",product.label), sum = node("strong");
    const price = node("small"), controls = createStepper(id,message);
    const remove = button("×","Pašalinti · " + product.label, () => {
      setAmount(catalog.get(id),0);
      picker.focus({preventScroll:true});
    });
    remove.className = "basket-remove";
    const item = node("div");
    item.append(name, price);
    row.append(item, sum, controls.stepper, remove);
    list.prepend(row);
    return {row, price, sum, ...controls};
  }

  const normalize = s => s.toLocaleLowerCase("lt").normalize("NFD").replace(/\p{M}/gu,"").trim();
  function filterTiles() {
    const query = normalize(search.value);
    let matches = 0;
    for (const {tile,keywords} of tiles.values()) {
      tile.hidden = !keywords.includes(query);
      if (!tile.hidden) matches++;
    }
    empty.hidden = !!matches;
    grid.scrollTop = 0;
  }
  function openPicker() {
    if (!catalog.size || picker.disabled || dialog.open || !warning.hidden) return;
    search.value = "";
    tiles.clear();
    grid.replaceChildren();
    // Build the image grid only on demand. Never replace a tile between taps.
    const products = [...catalog.values()];
    products.sort((a,b) => Number(b.id === "console") - Number(a.id === "console"));
    for (const p of products) {
      const tile = button("", "Pridėti · " + p.label, () => {
        if (active?.id !== p.id) {
          active = {id:p.id, ...createStepper(p.id,feedback)};
          selected.replaceChildren(node("b","",p.label),active.stepper);
        }
        increment(catalog.get(p.id));
      });
      const photo = node("span","price-photo"), badge = node("span","basket-badge");
      photo.dataset.sheet = comparisonSheets[Math.floor(p.photo / 4)];
      photo.dataset.tile = String(p.photo % 4);
      tile.dataset.item = p.id;
      const price = node("small");
      tile.append(photo,badge,node("span","basket-label",p.label),price);
      grid.append(tile);
      tiles.set(p.id,{tile,badge,price,keywords:normalize(p.label+" "+p.type+(p.id==="console"?" ps5":""))});
    }
    empty.hidden = true;
    grid.append(empty);
    active = null;
    dialog.showModal();
    renderPicker();
    grid.scrollTop = 0;
  }
  function renderPicker(editing) {
    if (!active || !current.has(active.id)) {
      active = null;
      selected.replaceChildren(hint);
    } else updateStepper(active,catalog.get(active.id),current.get(active.id),editing);
    for (const [id,{tile,badge,price}] of tiles) {
      const p = catalog.get(id), qty = current.get(id) || 0;
      const count = qty ? basketQty(p,qty) : "";
      tile.disabled = maximum(p) <= qty;
      tile.dataset.selected = String(!!qty);
      badge.textContent = count || "+";
      price.textContent = formatUnitPrice(p);
      tile.setAttribute("aria-description", price.textContent + (qty ? ". Krepšelyje " + count : ""));
    }
    remaining.textContent = "Liko " + money(balance);
    feedback.textContent = message.textContent;
  }
  function render(editing) {
    current = fitBasket(catalog,budget,requested);
    const {spent,left,items} = basketSummary({total:budget},catalog,current);
    balance = left;
    values[0].textContent = money(budget);
    values[1].textContent = money(spent);
    values[2].textContent = money(left);
    for (const [id,ui] of rows) {
      if (!current.has(id)) { ui.row.remove(); rows.delete(id); }
    }
    for (const {product:p,qty,cents} of items) {
      if (!rows.has(p.id)) rows.set(p.id,createRow(p.id));
      const ui = rows.get(p.id);
      ui.price.textContent = formatUnitPrice(p);
      ui.sum.textContent = money(cents);
      updateStepper(ui,p,qty,editing);
    }
    const available = [...catalog.values()].some(p => maximum(p) > (current.get(p.id) || 0));
    picker.disabled = !available;
    reset.hidden = !requested.size;
    share.hidden = !current.size || typeof onShare !== "function";
    const adjusted = [...requested].some(([id,n]) => current.get(id) !== n);
    message.textContent = adjusted ? "Pasikeitus sumai ar kainai, palikome tiek prekių, kiek gali įsigyti."
      : !available && !left && spent ? "Išnaudojai visą sumą."
      : !available ? "Likusios sumos kitam pirkiniui neužtenka." : "";
    if (dialog.open) renderPicker(editing);
  }
  return {
    update(total,purchases = []) {
      warning.hidden = true;
      body.hidden = message.hidden = false;
      budget = total;
      catalog = new Map(pricedComparisons(purchases).map(p=>[p.id,p]));
      render();
    },
    clear() {
      requested.clear();
      current.clear();
      if (dialog.open) dialog.close();
      panel.open = false;
      render();
    },
    invalidate() {
      warning.hidden = false;
      if (dialog.open) dialog.close();
      body.hidden = message.hidden = true;
    },
  };
}
