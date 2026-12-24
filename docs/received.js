"use strict";

(() => {
  const get = id => document.getElementById(id);
  let generation = 0, urls = [];
  async function show() {
    const current = ++generation;
    for (const url of urls) URL.revokeObjectURL(url);
    urls = [];
    const images = get("received-pictures"), status = get("received-status");
    const list = get("received-lines"), details = get("received-details");
    images.replaceChildren();
    get("received-fallback").hidden = false;
    list.replaceChildren();
    details.hidden = true;
    const data = readSharedBasket(location.hash);
    if (!data) {
      status.textContent = "Krepšelio nuoroda nepilna arba sugadinta. Paprašyk visos nuorodos arba atverk skaičiuoklę.";
      return;
    }
    const {basket} = data;
    document.querySelector("h1").textContent = data.purchasesOnly ? "Vien už pirkinių mokesčius" : "Pasidalytas krepšelis";
    status.textContent = "Ruošiame krepšelį…";
    for (const item of basket.items) {
      const row = document.createElement("li");
      row.textContent = item.label + " · " + item.quantity + " × " + item.price + " = " + item.amount;
      list.append(row);
    }
    get("received-totals").textContent = [
      (data.example ? "Pavyzdys. " : "") + data.year + " m. skaičiavimas preliminarus.",
      (data.purchasesOnly ? "Pirkinių PVM ir akcizai per metus – " : "Mokesčiai ir įmokos per metus – ") + basket.total + ".",
      data.withEmployer ? "Įskaičiuota darbdavio įmoka." : basket.employer ? "Iš jų darbdavio įmoka – " + basket.employer + "." : "",
      "Krepšelio vertė – " + basket.spent + ". Dar liktų " + basket.left + ".", data.caveats,
    ].filter(Boolean).join(" ");
    details.hidden = false;
    details.open = false;
    try {
      const cards = await window.makeBasketCards({...data, allItems:true}, () => generation === current);
      if (current !== generation) return;
      for (const card of cards) {
        const view = get("received-card").content.cloneNode(true);
        const image = view.querySelector("img");
        image.src = URL.createObjectURL(card);
        urls.push(image.src);
        images.append(view);
      }
      get("received-fallback").hidden = true;
      status.textContent = "";
    } catch {
      if (current !== generation) return;
      status.textContent = "Nepavyko parodyti nuotraukų. Visi pirkiniai pateikti sąraše.";
      details.open = true;
    }
  }
  window.addEventListener("hashchange", show);
  show();
})();
