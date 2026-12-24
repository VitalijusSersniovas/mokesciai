"use strict";

const publicCalculatorUrl = document.querySelector('link[rel="canonical"]').href;

const authorFacebook = "https://www.facebook.com/pagalbautenoje/";
const invite = "O ką galėtum įsigyti tu?";
const shareSignature = "Vitalijus Šeršniovas · Lietuvos Respublikos Seimo narys\n" + authorFacebook;
const calculatorSocialPlatforms = [
  { name: "Facebook", endpoint: "https://www.facebook.com/sharer/sharer.php", parameter: "u" },
  { name: "WhatsApp", endpoint: "https://wa.me/", parameter: "text" },
  { name: "Telegram", endpoint: "https://t.me/share/url", parameter: "url" },
  { name: "X", endpoint: "https://twitter.com/intent/tweet", parameter: "url" },
];

function makeCalculatorSocialLink(url, { name, endpoint, parameter }) {
  const href = new URL(endpoint);
  href.searchParams.set(parameter, url);
  const link = document.createElement("a");
  link.className = "secondary-button";
  link.href = href.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `Dalytis „${name}“`;
  return link;
}

function resultShareLink(kind, data) {
  if (kind === "link") return publicCalculatorUrl + "?v=20261224e";
  const base = productCardOrigin + "/v2/2026/";
  if (kind === "summary") return base + data.scope + "/suvestine/" + [data.income,data.employer,data.buying].join("/") + (data.manual ? "/n" : "");
  return "";
}

function posterCaptions(prefix, scope, sum, intro, quantity) {
  const hasEmployer = "bd".includes(scope.at(-1)), example = scope.startsWith("x");
  const set = (key,text) => { document.getElementById(prefix + "-" + key).textContent = text; };
  set("scope", scope.endsWith("p") ? "Mokesčiai už pirkinius per metus:" : "Mano sumokėti mokesčiai per metus:");
  set("year",example ? (hasEmployer ? "Pavyzdys su darbdavio įmoka" : "Pavyzdinis skaičiavimas")
    : hasEmployer ? "Įskaičiuota darbdavio įmoka" : "Preliminarus skaičiavimas");
  set("total",sum);
  set("intro",intro);
  set("count",quantity);
  for (const key of ["total","count"]) {
    const node = document.getElementById(prefix+"-"+key);
    node.style.fontSize = Math.min(6.6, 82 / node.textContent.length) + "cqw";
  }
}

// Keep the preview in this document. Never request an individual image from the
// public renderer just because someone opened the sharing dialog.
function installPublicLinkSharing() {
  const get = id=>document.getElementById(id);
  const facebook = get("facebook-share"), input = get("site-link-value");
  const email = get("email-site-link"), native = get("native-preview");
  const field = get("site-link-field"), status = get("site-share-status");
  const list = get("preview-list"), open = get("open-preview"), save = get("save-preview");
  const links = [facebook, ...calculatorSocialPlatforms.slice(1).map(p=>makeCalculatorSocialLink(publicCalculatorUrl,p))];
  email.before(...links.slice(1));
  native.hidden = typeof navigator.share !== "function";
  let target = "", isSummary = false;
  for (const link of [...links,email]) link.addEventListener("click",()=>{
    if (isSummary && target) globalThis.taxStats?.ask(status);
  });
  function clear(){
    isSummary = false;
    globalThis.taxStats?.clearQuestion();
    status.textContent = "";
    target = input.value = "";
    field.hidden = true;
    list.replaceChildren();
    for (const link of [...links,email,open,save]) link.removeAttribute("href");
  }
  function selectLink(){
    field.hidden = false;
    input.focus();
    input.select();
    status.textContent = "Nuoroda pažymėta. Nukopijuok ją.";
  }
  get("copy-site-link").addEventListener("click", async () => {
    const current = target;
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current);
      if (current === target) {
        status.textContent = "Nuoroda nukopijuota.";
        if (isSummary) globalThis.taxStats?.ask(status);
      }
    } catch { if (current === target) selectLink(); }
  });
  native.addEventListener("click",async()=>{
    const sharingResult = isSummary;
    try {
      await navigator.share({url:target});
      if (sharingResult) globalThis.taxStats?.ask(isSummary ? status : null,true);
    }
    catch (e) { if(e.name !== "AbortError") selectLink(); }
  });
  function addRow(name,value){
    const row=document.createElement("div"), caption=document.createElement("span"), num=document.createElement("strong");
    caption.textContent=name;
    num.textContent=value;
    row.append(caption,num);
    list.append(row);
  }
  function render(kind,data){
    clear();
    const generic = kind === "link";
    target = resultShareLink(kind,data);
    isSummary = kind === "summary";
    if (!target) return;
    get("site-poster").hidden = !generic;
    get("preview-poster").hidden = generic;
    const message = get("public-share-heading");
    if (generic) message.textContent = "Nuoroda atvers skaičiuoklę be tavo duomenų.";
    else {
      const {scope,total} = data;
      posterCaptions("preview",scope,money(total),"Per dieną vidutiniškai",money(Math.round(total/365)));
      list.className = "shared-totals";
      const type = scope.at(-1), hasEmployer = "bd".includes(type);
      if (type !== "p") addRow(hasEmployer && !data.manual ? "Nuo atlyginimo" : "Nuo pajamų",money(data.income));
      if (hasEmployer) addRow("Darbdavio įmoka",money(data.employer));
      if ("dtp".includes(type)) addRow("Mokesčiai už pirkinius",money(data.buying));
      message.textContent = "Matysis šios sumos. Atlyginimas ir pirkinių sąrašas į nuorodą nepateks.";
    }
    input.value = open.href = target;
    save.href = generic ? get("site-poster").src : target+".png?download";
    if (generic) save.download="skaiciuokle.jpg";
    else save.removeAttribute("download");
    calculatorSocialPlatforms.forEach(({parameter,endpoint},i)=>{
      const url = new URL(endpoint);
      url.searchParams.set(parameter,target);
      links[i].href=url.href;
    });
    email.href="mailto:?subject="+encodeURIComponent("Kiek mokesčių sumoki per metus?")+"&body="+encodeURIComponent(target);
  }
  return {render,clear};
}

function projectionNotice(year) {
  return Number.isInteger(year) ? year + " m. skaičiavimas preliminarus." : "Skaičiavimas preliminarus.";
}

function shareCardText(data, phrase = "galėjau įsigyti") {
  const {comparison, caveats, url} = data;
  const intro = data.includesEmployer
    ? "Mano sumokėti mokesčiai per metus (su darbdavio įmoka)" : "Mano sumokėti mokesčiai per metus";
  const variants = comparison.items.map(item => item.shortLabel + " – " + item.quantity);
  return [
    intro + " – " + comparison.total + ".",
    "Už šią sumą " + phrase + "…",
    variants.join("\narba\n"),
    (variants.length > 1 ? "Kiekvienam variantui skirta visa suma. " : "") + projectionNotice(data.year),
    caveats,
    invite + "\n" + url,
    shareSignature,
  ].filter(Boolean).join("\n\n");
}

// A comparison uses all annual taxes for one item.
// Build the preview here so no salary, purchase list or result is sent on a card click.
function installProductSharing(canShare) {
  const get = id => document.getElementById(id);
  const grid = get("single-products"), pane = get("po-viena");
  const dialog = get("share-product"), link = get("product-link");
  const more = get("expand-products"), status = get("product-feedback");
  const actions = get("product-actions"), native = get("native-product");
  let items = [], expanded = false, first = "", sum = "", scope = "", active;
  const social = calculatorSocialPlatforms.map(platform => makeCalculatorSocialLink(publicCalculatorUrl, platform));
  social[0].textContent = "Dalytis „Facebook“";
  social[0].classList.add("fb-product");
  actions.prepend(social[0]);
  actions.append(...social.slice(1));
  native.hidden = typeof navigator.share !== "function";
  const email = document.createElement("a");
  email.className = "secondary-button";
  email.textContent = "El. paštas";
  actions.append(email);
  for (const button of [...social,email]) button.addEventListener("click",()=>{
    if (active) globalThis.taxStats?.ask(status);
  });

  function photo(tile,index) {
    tile.dataset.sheet = comparisonSheets[Math.floor(index / 4)];
    tile.dataset.tile = String(index % 4);
  }
  function show(id) {
    if (!canShare()) return;
    const item = items.find(row => row.id === id);
    if (!item?.url) return;
    active = item;
    link.value = item.url;
    status.textContent = "";
    get("product-link-field").hidden = true;
    posterCaptions("poster",scope,sum,/^(0 |< )/.test(item.quantity) ? "Už šią sumą išeitų" : "Už šią sumą galėjau įsigyti",item.quantity);
    get("poster-name").textContent = item.label;
    photo(get("poster-photo"),item.photo);
    get("product-disclosure").textContent = "Nuorodoje matysis ši suma, prekė, kiekis ir vieneto kaina (" + item.price + "). Atlyginimas ir pirkinių sąrašas liks privatūs.";
    get("open-product").href = item.url;
    get("save-product").href = item.url + ".png?download";
    calculatorSocialPlatforms.forEach(({endpoint,parameter},i) => {
      const href = new URL(endpoint);
      href.searchParams.set(parameter, item.url);
      social[i].href = href.href;
    });
    email.href = "mailto:?subject=" + encodeURIComponent("Ką galėjau įsigyti už savo mokesčius?") + "&body=" + encodeURIComponent(item.url);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  get("dismiss-product").addEventListener("click", () => dialog.close());
  function selectLink() {
    get("product-link-field").hidden = false;
    link.focus();
    link.select();
    status.textContent = "Nuoroda pažymėta. Nukopijuok ją.";
  }
  get("copy-product").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      globalThis.taxStats?.ask(status);
      status.textContent = "Nuoroda nukopijuota.";
    } catch { selectLink(); }
  });
  native.addEventListener("click", async () => {
    try {
      await navigator.share({title:active.label + " · " + active.quantity, url:active.url});
      globalThis.taxStats?.ask(status,true);
    } catch (error) {
      if (error.name !== "AbortError") selectLink();
    }
  });
  dialog.addEventListener("close", () => {
    active = null;
    link.value = "";
  });

  function render() {
    const rows = items.slice();
    const index = first ? rows.findIndex(row => row.id === first) : -1;
    if (index>0) rows.unshift(...rows.splice(index,1));
    const nodes = (expanded ? rows : rows.slice(0,6)).map((item, index) => {
      const li = document.createElement("li"), button = document.createElement("button");
      button.type = "button";
      button.dataset.item = item.id;
      button.disabled = !item.url;
      button.setAttribute("aria-haspopup","dialog");
      button.setAttribute("aria-label", "Dalytis · " + item.label + " · " + item.quantity + " · " + item.price);
      const tile = document.createElement("span");
      tile.className = "price-photo";
      photo(tile,item.photo);
      const qty = document.createElement("strong"), name = document.createElement("span");
      const price = document.createElement("small"), action = document.createElement("span");
      if (index && !item.quantity.startsWith("0 ")) {
        const alternative = document.createElement("span");
        alternative.className = "choice-or";
        alternative.textContent = "arba ";
        qty.append(alternative);
      }
      qty.append(item.quantity);
      name.textContent = item.label;
      price.textContent = item.price;
      action.className = "product-action";
      action.textContent = "Dalytis";
      button.append(tile, qty, name, price, action);
      button.addEventListener("click", () => show(item.id));
      li.append(button);
      return li;
    });
    grid.replaceChildren(...nodes);
    more.hidden = rows.length<=6;
    more.setAttribute("aria-expanded",String(expanded));
    more.textContent = expanded ? "Rodyti mažiau" : "Rodyti visus pirkinius (" + rows.length + ")";
  }
  more.addEventListener("click", () => {
    expanded = !expanded;
    render();
    if (expanded) grid.children[6]?.querySelector("button")?.focus({preventScroll:true});
    else pane.scrollIntoView({block:"start"});
  });
  return {
    show,
    update(comparison, total, kind){
      items = comparison.items;
      sum = money(total);
      get("choice-heading").textContent = "Ką galėjai nusipirkti už " + sum + "?";
      scope = kind;
      render();
    },
    incoming(id) {
      if (id === "tank-petrol") id = "petrol";
      if (id === "tank") id = "diesel";
      const chosen = items.find(item=>item.id===id);
      if (!chosen) return false;
      first = id;
      const hint = get("incoming-product");
      hint.textContent = "Įrašyk savo pajamas. Prekių sąraše pirmiausia pamatysi palyginimą su preke „" + chosen.label + "“.";
      hint.hidden = false;
      render();
      return true;
    },
    clear(){
      first = "";
      expanded = false;
      items = [];
      get("incoming-product").hidden = true;
      render();
    },
  };
}
