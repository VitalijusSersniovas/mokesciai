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
  if (kind === "link") return publicCalculatorUrl + "?v=20261223j";
  const base = productCardOrigin + "/v2/2026/";
  if (kind === "summary") return base + data.scope + "/suvestine/" + [data.income,data.employer,data.buying].join("/") + (data.manual ? "/n" : "");
  const token = data.basketUrl?.split("#v1.")[1];
  return token && token.length <= 1800 ? base + "krepselis/" + token : "";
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
  let target = "";
  function clear(){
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
      if (current === target) status.textContent = "Nuoroda nukopijuota.";
    } catch { if (current === target) selectLink(); }
  });
  native.addEventListener("click",async()=>{
    try { await navigator.share({url:target}); }
    catch (e) { if(e.name !== "AbortError") selectLink(); }
  });
  function addRow(name,value,photo){
    const row=document.createElement("div"), caption=document.createElement("span"), num=document.createElement("strong");
    if (photo !== undefined){
      const tile=document.createElement("span");
      tile.className="price-photo";
      if (photo!==null){
        tile.dataset.sheet=comparisonSheets[Math.floor(photo/4)];
        tile.dataset.tile=String(photo%4);
      } else tile.textContent="€";
      row.append(tile);
    }
    caption.textContent=name;
    num.textContent=value;
    row.append(caption,num);
    list.append(row);
  }
  function render(kind,data){
    clear();
    const isBasket=kind==="basket", generic=kind==="link";
    target = resultShareLink(kind,data);
    const fullBasketOnly = isBasket && !target;
    get("site-poster").hidden = !generic;
    get("preview-poster").hidden = generic || fullBasketOnly;
    const message=get("public-share-heading");
    get("main-share-buttons").hidden = open.parentElement.hidden = get("other-share").hidden = fullBasketOnly;
    if (fullBasketOnly) {
      message.textContent = "Krepšelis per ilgas „Facebook“ nuorodai. Žemiau gali atsisiųsti visus pirkinius paveikslėliuose arba nukopijuoti jų sąrašą.";
      return true;
    }
    if (generic) message.textContent="Nuoroda atvers skaičiuoklę be tavo duomenų.";
    else {
      const {scope,total,basket}=data;
      posterCaptions("preview",scope,money(total),isBasket?"Dar liktų":"Per dieną vidutiniškai",
        isBasket?basket.left:money(Math.round(total/365)));
      get("preview-spent").hidden = !isBasket;
      get("preview-poster").classList.toggle("basket-poster",isBasket);
      list.className=isBasket?"shared-goods":"shared-totals";
      if (isBasket) {
        get("preview-spent").querySelector("strong").textContent=basket.spent;
        for(const row of basket.items.slice(0,3)) addRow(row.custom?"Kita prekė":row.label,row.quantity,row.photo);
        if (basket.items.length>3){
          const more=document.createElement("small");
          more.textContent="Visas sąrašas – nuorodoje";
          list.append(more);
        }
        message.textContent="Atvėrus nuorodą matysis visas krepšelis, kiekiai, kainos ir mokesčių suma."+
          (basket.items.some(r=>r.custom)?" Matysis ir tavo įrašyti pavadinimai.":"");
      } else {
        const type=scope.at(-1),hasEmployer="bd".includes(type);
        if (type!=="p") addRow(hasEmployer && !data.manual?"Nuo atlyginimo":"Nuo pajamų",money(data.income));
        if (hasEmployer) addRow("Darbdavio įmoka",money(data.employer));
        if ("dtp".includes(type)) addRow("Mokesčiai už pirkinius",money(data.buying));
        message.textContent="Matysis šios sumos. Atlyginimas ir pirkinių sąrašas į nuorodą nepateks.";
      }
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
    return false;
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

function basketShareText(data, phrase = "galėjau įsigyti", link = data.url + "#krepselis") {
  const {basket, caveats} = data;
  const lines = basket.items.map(item => "• " + item.label + " · " + item.quantity + " × " + item.price + " = " + item.amount);
  const split = basket.employer ? [
    "Mano mokesčiai ir įmokos – " + basket.own,
    "Darbdavio įmoka – " + basket.employer,
  ] : [];
  return [
    (data.purchasesOnly ? "Pirkinių PVM ir akcizai per metus – " : "Per metus sumokėti mokesčiai ir įmokos – ") + basket.total + ".",
    "Už šią sumą " + phrase + " visa tai!",
    lines.join("\n"),
    ["Krepšelio vertė – " + basket.spent, "Dar liktų " + basket.left].join("\n"),
    split.join("\n"),
    projectionNotice(data.year) + (caveats ? " " + caveats : ""),
    link ? invite + "\n" + link : invite,
    link ? shareSignature : "",
  ].filter(Boolean).join("\n\n");
}

function installResultCardSharing(readResult, chooseShare) {
  const get = id => document.getElementById(id);
  const basketButton = get("share-basket");
  const ready = get("share-card-ready");
  const download = get("share-card-download");
  const nativeShare = get("share-card-native");
  const status = get("share-card-status");
  const preview = get("share-card-preview");
  const caption = get("share-card-text");
  const copy = get("share-card-copy");
  const copyImage = get("share-copy-image");
  let objectUrl = "", revision = 0, page = 0;
  let pictures = [], files = [], filename = "";
  let pendingButton, prepared;
  const linkType = get("basket-link-type");
  const linkInput = get("basket-link-value");
  const layout = get("share-layout");
  const gallery = get("share-gallery");
  let extraUrls = [];

  function updateLink() {
    if (!prepared) return;
    const {data, phrase} = prepared;
    if (linkType.value === "basket" && !data.basketUrl) linkType.value = "calculator";
    const personal = linkType.value === "basket";
    const target = personal ? data.basketUrl : linkType.value === "none" ? "" : data.url + "#krepselis";
    caption.value = basketShareText(data, phrase, target);
    linkInput.value = target;
    linkInput.hidden = true;
    get("share-copy-status").textContent = "";
    get("basket-link-actions").hidden = !target;
    get("open-basket-link").href = target;
    get("basket-link-note").textContent = personal
      ? "Nuorodą turintys žmonės matys visą krepšelį ir mokesčių sumas."
      : !target ? "Įrašo tekstas bus be nuorodos." : data.basketUrl
      ? "Nuoroda atvers skaičiuoklę be tavo duomenų."
      : "Šis krepšelis per ilgas nuorodai. Visus pirkinius gali parodyti paveikslėliuose.";
  }

  linkType.addEventListener("change", updateLink);
  get("copy-basket-link").addEventListener("click", async () => {
    const link = linkInput.value;
    if (!link || !prepared) return;
    try {
      await navigator.clipboard.writeText(link);
      if (link === linkInput.value) get("share-copy-status").textContent = "Nuoroda nukopijuota.";
    } catch {
      if (link !== linkInput.value) return;
      linkInput.hidden = false;
      linkInput.focus();
      linkInput.select();
      get("share-copy-status").textContent = "Nuoroda pažymėta. Nukopijuok ją.";
    }
  });

  function reset(keepTools = false) {
    revision++;
    ready.hidden = !keepTools;
    nativeShare.hidden = true;
    copyImage.hidden = true;
    download.removeAttribute("href");
    if (!keepTools) preview.removeAttribute("src");
    copy.disabled = true;
    caption.value = "";
    prepared = null;
    linkInput.value = "";
    get("open-basket-link").removeAttribute("href");
    get("share-copy-status").textContent = "";
    for (const url of extraUrls) URL.revokeObjectURL(url);
    extraUrls = [];
    gallery.hidden = true;
    gallery.replaceChildren();
    if (pendingButton) pendingButton.disabled = false;
    pendingButton = null;
    status.textContent = "";
    files = [];
    pictures = [];
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = "";
    get("share-pager").hidden = true;
  }

  const pageName = index => filename + (pictures.length > 1 ? "-" + (index + 1) : "") + ".png";
  function showPage(index) {
    if (!pictures[index]) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    page = index;
    objectUrl = URL.createObjectURL(pictures[page]);
    preview.src = download.href = objectUrl;
    download.download = pageName(page);
    const many = pictures.length > 1;
    get("share-pager").hidden = !many;
    get("share-previous").disabled = page === 0;
    get("share-next").disabled = page === pictures.length - 1;
    get("share-page-number").textContent = (page + 1) + " iš " + pictures.length;
    download.textContent = many ? "Atsisiųsti " + (page + 1) + " paveikslėlį" : "Atsisiųsti paveikslėlį";
    status.textContent = "";
  }

  let kind;
  async function createPreview(scroll, selection = kind) {
    kind = selection;
    const data = readResult(kind);
    if (!data) return;
    if (!data.basket) return reset();
    reset(!scroll);
    const phrase = "galėjau įsigyti";
    const allItems = layout.value !== "album";
    get("basket-share-links").hidden = false;
    get("share-image-choices").hidden = data.basket.items.length <= 5;
    const currentRevision = revision;
    const current = () => revision === currentRevision;
    pendingButton = basketButton;
    pendingButton.disabled = true;
    status.textContent = "Ruošiamas įrašas…";
    try {
      const images = await window.makeBasketCards({...data, phrase, allItems}, current);
      if (!current()) return;
      pictures = images;
      filename = "mano-krepselis";
      prepared = {data,phrase};
      updateLink();
      copy.disabled = false;
      copyImage.hidden = typeof ClipboardItem !== "function" || !navigator.clipboard?.write;
      preview.alt = "Mano krepšelis su kiekiais, kainomis ir metine mokesčių suma";
      showPage(0);
      if (pictures.length > 1) {
        gallery.hidden = false;
        pictures.forEach((picture, i) => {
          const image = document.createElement("img");
          image.alt = "Krepšelio kortelė " + (i + 1);
          image.src = URL.createObjectURL(picture);
          extraUrls.push(image.src);
          const link = document.createElement("a");
          link.href = image.src;
          link.download = pageName(i);
          link.append(image, "Atsisiųsti " + (i + 1) + " kortelę");
          gallery.append(link);
        });
      }
      if (typeof File === "function" && navigator.canShare && navigator.share) {
        try {
          files = pictures.map((picture, index) => new File([picture], pageName(index), {type:"image/png"}));
          nativeShare.hidden = !navigator.canShare({files});
        } catch { nativeShare.hidden = true; }
      }
      get("share-card-how").textContent = pictures.length > 1
        ? "Pridėk visas korteles prie vieno įrašo." : "Prie įrašo pridėk paveikslėlį ir nukopijuotą tekstą.";
      get("share-privacy").textContent = "Viešinsi pirkinius ir mokesčių sumas. Atlyginimas nerodomas.";
      get("edit-basket").hidden = false;
      ready.hidden = false;
      if (scroll) {
        if (!chooseShare) {
          get("share-card-heading").focus({preventScroll:true});
          ready.scrollIntoView({block:"start"});
        }
      } else {
        layout.focus({preventScroll:true});
      }
    } catch {
      if (current()) {
        reset();
        status.textContent = "Įrašo paruošti nepavyko. Bandyk dar kartą.";
        status.scrollIntoView({block:"nearest"});
      }
    } finally {
      if (current()) {
        pendingButton.disabled = false;
        pendingButton = null;
      }
    }
  }

  basketButton.addEventListener("click", () => chooseShare ? chooseShare("basket") : createPreview(true));
  layout.addEventListener("change", () => createPreview(false));
  get("share-previous").addEventListener("click", () => showPage(page-1));
  get("share-next").addEventListener("click", () => showPage(page+1));
  copy.addEventListener("click", async () => {
    const currentRevision = revision;
    try {
      await navigator.clipboard.writeText(caption.value);
      if (revision === currentRevision) status.textContent = "Tekstas nukopijuotas. Įklijuok jį į savo įrašą.";
    } catch {
      if (revision !== currentRevision) return;
      caption.focus();
      caption.select();
      status.textContent = "Tekstas pažymėtas. Nukopijuok jį įrenginio kopijavimo komanda.";
    }
  });
  copyImage.addEventListener("click", async () => {
    if (!pictures.length) return;
    const currentRevision = revision;
    try {
      await navigator.clipboard.write([new ClipboardItem({"image/png":pictures[page]})]);
      if (revision === currentRevision) status.textContent = "Paveikslėlis nukopijuotas. Įklijuok jį į savo įrašą.";
    } catch {
      if (revision === currentRevision) status.textContent = "Atsisiųsk paveikslėlį ir pridėk jį prie įrašo.";
    }
  });
  nativeShare.addEventListener("click", async () => {
    if (!files.length) return;
    const currentRevision = revision;
    try {
      const post = {files, text:caption.value};
      await navigator.share(navigator.canShare(post) ? post : {files});
      if (revision === currentRevision) status.textContent = "Jei programėlė neperkėlė teksto, nukopijuok ir įklijuok jį.";
    } catch (error) {
      if (revision === currentRevision && error.name !== "AbortError") {
        status.textContent = "Atsisiųsk paveikslėlius ir pridėk juos prie įrašo.";
      }
    }
  });

  return {reset, preview:selection=>createPreview(true,selection)};
}

// A comparison uses all annual taxes for one item. The editable basket stays intact.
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
      status.textContent = "Nuoroda nukopijuota.";
    } catch { selectLink(); }
  });
  native.addEventListener("click", async () => {
    try {
      await navigator.share({title:active.label + " · " + active.quantity, url:active.url});
    } catch (error) {
      if (error.name !== "AbortError") selectLink();
    }
  });
  dialog.addEventListener("close", () => {
    active = null;
    link.value = "";
  });

  function render() {
    if (pane.hidden) return;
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
    more.textContent = expanded ? "Rodyti mažiau" : "Rodyti visas prekes (" + rows.length + ")";
  }
  more.addEventListener("click", () => {
    expanded = !expanded;
    render();
    if (expanded) grid.children[6]?.querySelector("button")?.focus({preventScroll:true});
    else pane.scrollIntoView({block:"start"});
  });
  function mode(single) {
    pane.hidden = !single;
    get("basket-panel").hidden = get("basket-intro").hidden = single;
    get("show-products").setAttribute("aria-pressed", String(single));
    get("show-basket").setAttribute("aria-pressed", String(!single));
    get("share-toggle").hidden = !get("panel-basket").hidden && !single && !get("share-basket").disabled;
    render();
  }
  for(const [id,single] of [["show-basket",false],["show-products",true]]) {
    get(id).addEventListener("click", () => {
      mode(single);
      history.replaceState(history.state,"",single ? "#po-viena" : "#krepselis");
    });
  }
  return {
    show, mode,
    update(comparison, total, kind){
      items = comparison.items;
      sum = money(total);
      get("choice-heading").textContent = "Ką galėjau nusipirkti už " + sum + "?";
      const example = get("choice-example");
      example.hidden = !comparison.example.length;
      example.firstElementChild.textContent = comparison.example[0] || "";
      example.lastElementChild.textContent = comparison.example[1] || "";
      scope = kind;
      render();
    },
    incoming(id) {
      if (id === "tank-petrol") id = "tank";
      const chosen = items.find(item=>item.id===id);
      if (!chosen) return false;
      first = id;
      const hint = get("incoming-product");
      hint.textContent = "Įrašyk savo pajamas. Skiltyje „Ką galėjau įsigyti?“ pirmiausia pamatysi palyginimą su preke „" + chosen.label + "“.";
      hint.hidden = false;
      mode(true);
      return true;
    },
    clear(){
      first = "";
      expanded = false;
      items = [];
      get("incoming-product").hidden = true;
      grid.replaceChildren();
      mode(false);
    },
  };
}
