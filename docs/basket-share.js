"use strict";

// Decode the exact same public data for the preview and the recipient. Never
// put income fields, employer amount, municipality or expense history in a URL.
function publicBasketShare(summary, year, scope, partial) {
  if (!summary?.items.length || !/^x?[abdtp]$/.test(scope)) return null;
  const kind = scope.at(-1);
  const purchases = "ab".includes(kind) ? 2 : partial ? 4 : kind === "p" ? 8 : 0;
  const flags = purchases | ("at".includes(kind) ? 1 : 0);
  const {items, total, left} = summary;
  const url = sharedBasketUrl(publicCalculatorUrl, {items, total, left}, year, scope.startsWith("x"), flags, 0, kind);
  if (!url) return null;
  const data = readSharedBasket(new URL(url).hash);
  return data && {url, data};
}

function openBasketShare(summary, year, scope, partial = false) {
  const snapshot = publicBasketShare(summary, year, scope, partial);
  const dialog = document.createElement("dialog");
  dialog.id = "share-basket";
  dialog.setAttribute("aria-labelledby","basket-share-title");
  dialog.innerHTML = `
    <div class="share-top">
      <h2 id="basket-share-title">Dalytis krepšeliu</h2>
      <button type="button" class="text-btn" autofocus>Uždaryti ×</button>
    </div>
    <div class="basket-share-body">
      <div class="basket-preview" tabindex="0" role="region" aria-label="Krepšelio peržiūra">Ruošiame paveikslą…</div>
      <div>
        <p class="field-help">Matysis metinė mokesčių suma, krepšelio prekės, jų kiekiai, kainos ir likutis. Atlyginimas, įvestos išlaidos ir savivaldybė liks privatūs.</p>
        <div class="basket-share-actions">
          <button type="button" class="secondary-button" id="copy-basket">Kopijuoti nuorodą</button>
        </div>
        <div class="site-link-field" hidden><label for="basket-link">Nuoroda į krepšelį</label><input id="basket-link" type="url" readonly></div>
        <p class="field-help share-feedback" role="status"></p>
        <div class="poster-links"><a target="_blank" rel="noopener noreferrer">Atidaryti nuorodą</a></div>
      </div>
    </div>`;
  const find = selector => dialog.querySelector(selector);
  const preview = find(".basket-preview"), actions = find(".basket-share-actions");
  const status = find(".share-feedback"), links = find(".poster-links");
  const imageUrls = [];
  find(".text-btn").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    imageUrls.forEach(url => URL.revokeObjectURL(url));
    dialog.remove();
  });
  document.body.append(dialog);
  if (!snapshot) {
    find(".basket-share-body").textContent = "Nepavyko paruošti krepšelio. Patikrink prekių kiekius ir bandyk dar kartą.";
    dialog.showModal();
    return;
  }
  const {url, data} = snapshot;
  const input = find("input");
  input.value = url;
  find(".poster-links a").href = url;
  function selectLink() {
    find(".site-link-field").hidden = false;
    input.focus();
    input.select();
    status.textContent = "Nuoroda pažymėta. Nukopijuok ją.";
  }
  find("#copy-basket").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(url);
      globalThis.taxStats?.ask(status);
      status.textContent = "Nuoroda nukopijuota.";
    } catch { selectLink(); }
  });
  const title = "Mano krepšelis už per metus sumokėtus mokesčius";
  function nativeButton(label, payload) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-button";
    button.textContent = label;
    button.addEventListener("click", async () => {
      try { await navigator.share(payload); globalThis.taxStats?.ask(status,true); }
      catch (error) {
        if (error.name === "AbortError") return;
        if (payload.files) status.textContent = "Paveikslo išsiųsti nepavyko. Gali jį atsisiųsti.";
        else selectLink();
      }
    });
    actions.append(button);
  }
  if (typeof navigator.share === "function") nativeButton("Dalytis įrenginyje", {title, url});
  const social = calculatorSocialPlatforms.map(platform => makeCalculatorSocialLink(url, platform));
  actions.prepend(social[0]);
  const email = document.createElement("a");
  email.className = "secondary-button";
  email.textContent = "El. paštas";
  email.href = "mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(url);
  actions.append(...social.slice(1), email);
  for (const button of [...social,email]) button.addEventListener("click",()=>globalThis.taxStats?.ask(status));
  dialog.showModal();

  // All pictures are made locally, and link actions also work if PNG encoding fails.
  async function renderPictures() {
    const cards = await window.makeBasketCards({...data, allItems:true}, () => dialog.open);
    if (!dialog.open) return;
    preview.replaceChildren();
    const files = [];
    cards.forEach((card, index) => {
      const src = URL.createObjectURL(card);
      imageUrls.push(src);
      const image = document.createElement("img");
      image.alt = "Mano krepšelis. " + data.basket.spent + ". Liko " + data.basket.left + ".";
      image.src = src;
      preview.append(image);
      const save = document.createElement("a");
      save.href = src;
      save.download = "Mano-krepselis" + (cards.length > 1 ? "-" + (index + 1) : "") + ".png";
      save.textContent = "Atsisiųsti paveikslą" + (cards.length > 1 ? " (" + (index + 1) + "/" + cards.length + ")" : "");
      links.append(save);
      if (typeof navigator.canShare === "function" && typeof File === "function") {
        files.push(new File([card], save.download, {type:"image/png"}));
      }
    });
    if (files.length && navigator.canShare({files})) nativeButton("Dalytis paveikslu", {files});
  }
  renderPictures().catch(() => {
    if (!dialog.open || imageUrls.length) return;
    preview.textContent = "Paveikslo paruošti nepavyko. Vis tiek gali dalytis nuoroda.";
  });
}
