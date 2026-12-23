"use strict";

function installBasket(invalidate, shareItem) {
  const get = id => document.getElementById(id);
  const el = (tag, cls, label) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label != null) node.textContent = label;
    return node;
  };
  const button = (label, name, onClick) => {
    const b = el("button", "", label);
    b.type = "button";
    b.setAttribute("aria-label", name);
    b.addEventListener("click", onClick);
    return b;
  };
  const themes = [
    ["home","M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7","Namams"],
    ["family","M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 3a4 4 0 0 1 0 8m5 10v-2a5 5 0 0 0-4-5","Šeimai"],
    ["travel","M3 18l4-1 4-6-8-4 2-2 10 2 4-4q4-2 2 2l-4 4 2 10-2 2-4-8-6 4-1 4z","Kelionėms"],
    ["car","M3 10l3-6h12l3 6M2 11h20v7H2zM5 14h2m10 0h2M4 18v2m16-2v2","Automobiliui"],
    ["tech","M4 16V4h16v12M4 16l-3 4h22l-3-4zM10 16h4","Technikai"],
    ["leisure","M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM15 5v2m0 4v2m0 4v2","Laisvalaikiui"],
  ];
  let theme = "all", editing = false;
  const themeButtons = themes.map(([key,icon,label]) => {
    const control = button("",label,() => {
      theme = theme === key ? "all" : key;
      expanded = false;
      buildCatalog();
      if (editing) {
        lastTheme = theme;
        render();
        openStore();
      } else {
        replace(basketSuggestion(catalog, totals.total, theme, amounts), true);
      }
    });
    control.append(lineIcon(icon),label);
    get("basket-themes").append(control);
    return control;
  });
  const more = get("basket-more");
  const catalogList = get("basket-catalog");
  const receipt = get("basket-lines");
  const customName = get("basket-name");
  const customPrice = get("basket-price");
  const error = get("basket-custom-error");
  const store = get("basket-store");
  const art = get("basket-art");
  for (const product of referencePrices) {
    const option = el("option", "", product.label);
    option.value = String(product.photo);
    art.append(option);
  }
  let amounts = new Map(), previous = null, automatic = false;
  const intro = () => editing ? "Rinkis prekes, kol užteks pinigų." : "Čia sudedame visų pasirinktų prekių kainas.";
  let catalog = new Map(), totals = {total:0};
  let summary, customIndex = 0, expanded = false;
  const cards = new Map(), lines = new Map();

  function showReceipt() {
    get("basket-title").focus({preventScroll:true});
    get("basket-receipt").scrollIntoView({block:"start"});
  }
  get("basket-jump").addEventListener("click", showReceipt);
  function setEditing(show) {
    editing = show;
    store.open = show;
    if (show) buildCatalog();
    render();
  }
  function openStore() {
    store.open = true;
    get("basket-shop-summary").focus({preventScroll:true});
    store.scrollIntoView({block:"start"});
  }
  get("basket-manual").addEventListener("click", () => {
    setEditing(!editing);
    showReceipt();
  });

  function updateShareAction() {
    get("share-toggle").hidden = !get("panel-basket").hidden && !get("basket-panel").hidden && !get("share-basket").disabled;
  }

  function thumbnail(p) {
    const offer = !p.custom && shareItem && p.photo != null;
    const tile = el(offer ? "button" : "div", "price-photo");
    if (p.photo == null) {
      tile.className += " basket-icon";
      tile.append(get("basket-jump").querySelector("svg").cloneNode(true));
    } else {
      tile.dataset.sheet = comparisonSheets[Math.floor(p.photo / 4)];
      tile.dataset.tile = String(p.photo % 4);
    }
    if (offer) {
      tile.type = "button";
      tile.setAttribute("aria-haspopup","dialog");
      tile.setAttribute("aria-label", "Dalytis palyginimu už visą sumą · " + p.label);
      tile.title = "Kiek galėjau įsigyti už visą sumą?";
      tile.append(lineIcon("M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0"));
      tile.addEventListener("click", () => shareItem(p.id));
    } else tile.setAttribute("aria-hidden", "true");
    return tile;
  }

  function addToSuggestion(p, qty) {
    const others = new Map(amounts);
    others.delete(p.id);
    const rest = fitBasket(catalog, totals.total - basketLineCents(p, qty), others);
    replace(new Map([[p.id, qty], ...rest]), false);
  }

  function maximum(p) {
    const available = automatic && !amounts.has(p.id) ? totals.total : summary.left + basketLineCents(p, amounts.get(p.id) || 0);
    return basketMaxQty(p, available);
  }

  function change(p, qty) {
    if (qty === (amounts.get(p.id) || 0)) return;
    if (automatic && qty > 0 && !amounts.has(p.id)) return addToSuggestion(p, qty);
    automatic = false;
    if (qty > 0) amounts.set(p.id, qty);
    else amounts.delete(p.id);
    previous = null;
    invalidate();
    render();
  }

  function stepper(p, inCart) {
    const box = el("div", "basket-step");
    const context = (inCart ? " krepšelyje" : "") + " · " + p.label;
    const fuel = basketScale(p) === 10;
    const showQty = value => String(value).replace(".", ",");
    const minus = button("−", "Mažinti kiekį" + context, () => change(p, Math.max(0, Math.round(amounts.get(p.id)*10 - 10)/10)));
    const input = el("input");
    input.inputMode = fuel ? "decimal" : "numeric";
    input.autocomplete = "off";
    input.setAttribute("aria-label", "Kiekis" + context + " (" + p.unit + ")");
    const plus = button("+", "Didinti kiekį" + context, () => {
      const current = amounts.get(p.id) || 0;
      const next = Math.min(maximum(p), Math.round(current*10 + 10)/10);
      if (next > current) change(p, next);
    });
    const hint = el("span", "basket-step-error");
    hint.setAttribute("role", "alert");
    hint.hidden = true;
    function help(message) {
      hint.hidden = !message;
      hint.textContent = message;
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    input.addEventListener("focus", () => input.select());
    input.addEventListener("input", () => {
      const raw = input.value.trim().replace(/[\s\u00a0\u202f]/gu,"");
      const qty = Number(raw.replace(",", "."));
      const max = maximum(p);
      if (!raw) return help("");
      if (fuel && !/^\d+(?:[,.]\d?)?$/.test(raw)) return help("Įrašyk litrus, pvz., 5,5.");
      if (!fuel && (!/^\d+$/.test(raw) || !Number.isSafeInteger(qty))) return help("Įrašyk sveiką kiekį.");
      if (qty && basketLineCents(p, qty) === 0) return help("Įrašyk kiekį už bent 0,01 €.");
      if (qty > max && qty >= (amounts.get(p.id) || 0)) return help("Užtenka iki " + basketQty(p, max) + ".");
      help("");
      change(p, qty);
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); input.blur(); }
    });
    input.addEventListener("blur", () => {
      input.value = showQty(amounts.get(p.id) || 0);
      help("");
    });
    box.append(minus, input, plus, hint);
    return {box, update() {
      const qty = amounts.get(p.id) || 0;
      if (document.activeElement !== input) input.value = showQty(qty);
      minus.disabled = !qty;
      plus.disabled = qty >= maximum(p);
      plus.title = plus.disabled ? "Kitam vienetui neužtenka pinigų." : "";
    }};
  }

  function catalogCard(p) {
    const item = el("li", "basket-product");
    const name = el("h4", "", p.label);
    const price = el("p", "basket-unit", p.whole ? money(p.cents) : formatUnitPrice(p));
    const controls = stepper(p, false);
    item.append(thumbnail(p), name, price, controls.box);
    return {item, controls};
  }

  function buildCatalog() {
    if (!editing) return;
    const products = basketProducts(catalog, theme);
    const visible = expanded ? products : products.slice(0, 6);
    cards.clear();
    catalogList.replaceChildren();
    for (const p of visible) {
      const card = catalogCard(p);
      cards.set(p.id, card);
      catalogList.append(card.item);
    }
    more.hidden = products.length <= 6;
    more.textContent = expanded ? "Rodyti mažiau" : "Visos prekės ir paslaugos (" + products.length + ")";
    more.setAttribute("aria-expanded", String(expanded));
  }
  more.addEventListener("click", () => {
    expanded = !expanded;
    buildCatalog();
    render();
    if (!expanded) store.scrollIntoView({block:"start"});
  });
  function receiptLine(p) {
    const item = el("li", "basket-line");
    const desc = el("div", "basket-description");
    const formula = el("small");
    desc.append(el("strong", "", p.label), formula);
    const total = el("strong", "basket-price");
    const controls = stepper(p, true);
    const remove = button("×", "Pašalinti iš krepšelio · " + p.label, () => change(p, 0));
    remove.className = "basket-remove";
    item.append(thumbnail(p), desc, remove, controls.box, total);
    receipt.append(item);
    return {item, update(qty,cents) {
      controls.update();
      formula.textContent = basketQty(p, qty) + (qty !== 1 ? " × " + basketUnitPrice(p) : "");
      total.textContent = money(cents);
    }};
  }

  function render() {
    summary = basketSummary(totals, catalog, amounts);
    const {spent, total, left, items} = summary;
    get("basket-intro").textContent = intro();
    const create = get("create-basket");
    create.hidden = !total;
    create.textContent = (!automatic && items.length ? "Pildyti savo krepšelį" : "Susikurti savo krepšelį") + " už " + money(total);
    get("basket-title").textContent = automatic ? "Siūlomas krepšelis" : "Mano krepšelis";
    get("basket-panel").classList.toggle("editing", editing);
    get("basket-manual").textContent = editing ? "Baigti keisti" : "Keisti krepšelį";
    get("basket-manual").setAttribute("aria-expanded", String(editing));
    get("basket-auto").hidden = automatic;
    get("basket-bar").hidden = store.hidden = !editing;
    themeButtons.forEach((b,i) => b.setAttribute("aria-pressed", String(themes[i][0] === theme)));
    get("basket-store-hint").textContent = automatic ? "Pridėjus prekę, perskaičiuosime likusį krepšelį." : "";
    if (editing) for (const [id,card] of cards) {
      card.controls.update();
      card.item.dataset.added = String(amounts.has(id));
    }
    for (const [id,line] of lines) {
      if (!amounts.has(id)) {line.item.remove(); lines.delete(id);}
    }
    for (const {product, qty, cents} of items) {
      if (!lines.has(product.id)) lines.set(product.id, receiptLine(product));
      lines.get(product.id).update(qty, cents);
    }
    const over = left < 0;
    const balance = money(Math.abs(left));
    get("basket-left-label").textContent = get("basket-end-label").textContent = over ? "Trūksta" : "Dar liktų";
    get("basket-left").textContent = get("basket-end").textContent = balance;
    get("basket-bar").dataset.over = get("basket-remaining").dataset.over = String(over);
    get("basket-meter-total").textContent = get("basket-spent").textContent = money(spent);
    get("basket-count").textContent = String(items.length);
    get("basket-progress").value = total ? Math.min(100, 100 * spent / total) : 0;
    get("basket-empty").hidden = !!items.length || automatic;
    get("basket-clear").hidden = !editing || !items.length;
    get("basket-undo").hidden = !previous;
    get("basket-limit").hidden = get("basket-fit").hidden = !over;
    get("basket-limit").textContent = over ? "Krepšelis viršija naują mokesčių sumą. Trūksta " + balance + ". Sumažink kiekį arba pritaikyk jį automatiškai." : "";
    get("basket-note").textContent = totals.employerMissing ? "Darbdavio įmoka neįskaičiuota." : "";
    get("share-basket").disabled = !spent || over;
    updateShareAction();
    const available = basketProducts(catalog, theme);
    const canPick = available.some(p => basketMaxQty(p, total) > 0);
    get("basket-auto").disabled = !available.some(p => basketMaxQty(p, total) >= 1);
    get("basket-advice").textContent = !total ? "Pirmiausia įvesk pajamas arba išlaidas."
      : !canPick ? "Šios grupės prekėms sumos neužtenka. Pasirink kitą grupę arba pridėk savo pirkinį." : "";
  }

  function replace(next, auto, remember = true) {
    if (remember && amounts.size && (!automatic || !previous || previous.automatic)) {
      previous = {amounts, automatic, theme:lastTheme};
    } else if (!remember) previous = null;
    amounts = next;
    automatic = auto;
    lastTheme = theme;
    lines.clear();
    receipt.replaceChildren();
    invalidate();
    render();
  }
  let lastTheme = theme;

  function suggest() {
    const next = basketSuggestion(catalog, totals.total, theme, amounts);
    if (!next.size) return;
    if (automatic && amounts.size === next.size && [...next].every(([id,qty]) => amounts.get(id) === qty)) {
      get("basket-advice").textContent = "Kitam deriniui sumos neužtenka. Pasirink kitą grupę.";
      return;
    }
    replace(next, true);
    if (editing) setEditing(false);
    showReceipt();
  }
  get("basket-auto").addEventListener("click", suggest);
  get("basket-fit").addEventListener("click", () => {
    replace(fitBasket(catalog, totals.total, amounts), false);
    if (amounts.size) showReceipt();
    else { setEditing(true); openStore(); }
  });
  get("basket-clear").addEventListener("click", () => {
    replace(new Map(), false);
    openStore();
  });
  get("basket-undo").addEventListener("click", () => {
    if (!previous) return;
    const restored = previous;
    theme = restored.theme;
    buildCatalog();
    replace(restored.amounts, restored.automatic, false);
    setEditing(!automatic);
    showReceipt();
  });

  function customError(message, field) {
    error.hidden = !message;
    error.textContent = message;
    for (const input of [customName, customPrice]) input.removeAttribute("aria-invalid");
    if (field) {
      field.setAttribute("aria-invalid","true");
      field.focus();
    }
  }
  function addCustom() {
    const p = basketCustom(customName.value, customPrice.value);
    if (p.error) return customError(p.error, p.field === "name" ? customName : customPrice);
    p.photo = art.value ? Number(art.value) : null;
    const available = automatic ? totals.total : summary.left;
    if (p.cents > available) return customError("Šiam pirkiniui trūksta " + money(p.cents - available) + ".", customPrice);
    const existing = summary.items.find(i => i.product.custom && i.product.label === p.label && i.product.cents === p.cents && i.product.photo === p.photo);
    if (existing) change(existing.product, existing.qty + 1);
    else {
      p.id = "custom-" + (++customIndex);
      catalog.set(p.id, p);
      if (automatic) addToSuggestion(p, 1);
      else change(p, 1);
    }
    customError("");
    art.value = "";
    customName.value = customPrice.value = "";
    get("basket-custom").open = false;
    showReceipt();
  }
  get("basket-add").addEventListener("click", addCustom);
  for (const input of [customName,customPrice]) {
    input.addEventListener("input", () => customError(""));
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") {event.preventDefault(); addCustom();}
    });
  }

  return {
    visit() {
      if (!editing && !amounts.size) setEditing(true);
    },
    start() {
      // Start with the full amount. Only discard an automatic suggestion, never a visitor’s selection.
      if (automatic) {
        theme = "all";
        expanded = false;
        replace(new Map(), false, false);
      }
      setEditing(true);
      openStore();
    },
    edit: () => { setEditing(true); showReceipt(); },
    snapshot: () => basketSnapshot(summary),
    link: (url, year, example, warnings, voice) => sharedBasketUrl(url, summary, year, example, warnings, voice),
    clear() {
      summary = null;
      editing = false;
      automatic = false;
      art.value = "";
      store.open = false;
      lastTheme = "all";
      totals = {total:0};
      amounts.clear();
      previous = null;
      catalog.clear();
      cards.clear();
      catalogList.replaceChildren();
      lines.clear();
      receipt.replaceChildren();
      customError("");
      customIndex = 0;
      theme = "all";
      expanded = false;
      customName.value = customPrice.value = "";
      get("basket-custom").open = false;
    },
    update(next) {
      const lastBudget = totals.total;
      const lastCatalog = catalog;
      totals = next;
      const custom = [...catalog].filter(([id,p]) => p.custom && (amounts.has(id) || previous?.amounts.has(id)));
      catalog = new Map([...pricedComparisons(next.purchases).map(p => [p.id, p]), ...custom]);
      const fuelChanged = lastCatalog.keys().next().value !== catalog.keys().next().value ||
        ["diesel", "petrol"].some(id => lastCatalog.get(id)?.cents !== catalog.get(id).cents);
      if (automatic && (next.total !== lastBudget || fuelChanged || basketSummary(totals, catalog, amounts).left < 0)) {
        amounts = basketSuggestion(catalog, totals.total, theme, amounts);
      }
      if (previous?.automatic && basketSummary(totals, catalog, previous.amounts).left < 0) previous = null;
      lines.clear();
      receipt.replaceChildren();
      buildCatalog();
      render();
    },
  };
}
