"use strict";

const publicCalculatorUrl = document.querySelector('link[rel="canonical"]').href;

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

function installPublicLinkSharing() {
  const facebook = document.getElementById("facebook-share");
  const button = document.getElementById("copy-site-link");
  const field = document.getElementById("site-link-field");
  const input = document.getElementById("site-link-value");
  const status = document.getElementById("site-share-status");

  const otherPlatforms = calculatorSocialPlatforms.filter((platform) => platform.name !== "Facebook");
  facebook.after(...otherPlatforms.map((platform) => makeCalculatorSocialLink(publicCalculatorUrl, platform)));

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(publicCalculatorUrl);
      status.textContent = "Skaičiuoklės nuoroda nukopijuota.";
      return;
    } catch {
      field.hidden = false;
      input.focus();
      input.select();
    }
    status.textContent = "Nuoroda pažymėta. Gali ją nukopijuoti ir nusiųsti draugui.";
  });
}

function shareCardText(data, phrase) {
  const { comparison, year, example, caveats, url } = data;
  const intro = example ? "Pavyzdinis skaičiavimas" : data.includesEmployer
    ? "Mano ir darbdavio mokesčiai bei įmokos" : "Mano mokesčiai ir įmokos";
  const variants = comparison.items.map(item => item.shortLabel + " – " + item.quantity);
  return [
    intro + " · " + year + " m. · " + comparison.total + (example ? " (" + comparison.basis.toLocaleLowerCase("lt") + ")" : "") + ".",
    "Už šią sumą " + phrase + "…",
    variants.join("\narba\n"),
    (variants.length > 1 ? "Kiekvienam variantui skirta visa suma. " : "") + "Skaičiavimas preliminarus.",
    caveats,
    "Pasitikrink ir tu " + url,
  ].filter(Boolean).join("\n\n");
}

function basketShareText(data, phrase) {
  const {basket, year, example, caveats, url} = data;
  const lines = basket.items.map(item => "• " + item.label + " · " + item.quantity + " × " + item.price + " = " + item.amount);
  const split = basket.employer ? [
    "Mano mokesčiai ir įmokos – " + basket.own,
    "Darbdavio įmoka – " + basket.employer,
  ] : [];
  return [
    (example ? "Pavyzdinis skaičiavimas · " : "") + year + " m.",
    "Už per metus sumokėtus mokesčius ir įmokas " + phrase + " visa tai!",
    lines.join("\n"),
    ["Krepšelio vertė – " + basket.spent, "Dar liktų " + basket.left].join("\n"),
    [...split, "Bendra metinė mokesčių ir įmokų suma – " + basket.total].join("\n"),
    "Skaičiavimas preliminarus." + (caveats ? " " + caveats : ""),
    "O ką už savo mokesčius įsigytum tu?\n" + url + "#krepselis",
  ].join("\n\n");
}

function installResultCardSharing(readResult) {
  const get = id => document.getElementById(id);
  const prepare = get("prepare-share-card");
  const basketButton = get("share-basket");
  const ready = get("share-card-ready");
  const download = get("share-card-download");
  const nativeShare = get("share-card-native");
  const status = get("share-card-status");
  const preview = get("share-card-preview");
  const voice = get("share-card-voice");
  const caption = get("share-card-text");
  const copy = get("share-card-copy");
  const copyImage = get("share-copy-image");
  let objectUrl = "", revision = 0, page = 0;
  let pictures = [], files = [], filename = "";
  let pendingButton;

  function reset(keepTools = false) {
    revision++;
    ready.hidden = !keepTools;
    nativeShare.hidden = true;
    copyImage.hidden = true;
    download.removeAttribute("href");
    if (!keepTools) preview.removeAttribute("src");
    copy.disabled = true;
    caption.value = "";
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

  async function createPreview(scroll) {
    const data = readResult();
    if (!data) return;
    const basket = !!data.basket;
    if (!basket && !data.comparison?.items.length) return reset();
    reset(!scroll);
    const phrase = voice.selectedOptions[0].textContent.toLocaleLowerCase("lt");
    const currentRevision = revision;
    const current = () => revision === currentRevision;
    pendingButton = basket ? basketButton : prepare;
    pendingButton.disabled = true;
    status.textContent = "Ruošiamas įrašas…";
    try {
      const images = basket ? await window.makeBasketCards({...data, phrase}, current)
        : [await window.makeTaxShareCard({...data, phrase})];
      if (!current()) return;
      pictures = images;
      filename = basket ? "mano-krepselis" : "mano-mokesciu-rezultatas";
      if (data.example) filename += "-pavyzdys";
      caption.value = basket ? basketShareText(data, phrase) : shareCardText(data, phrase);
      copy.disabled = false;
      copyImage.hidden = typeof ClipboardItem !== "function" || !navigator.clipboard?.write;
      preview.alt = basket ? "Mano krepšelis su kiekiais, kainomis ir metine mokesčių suma" :
        "Įrašo paveikslėlis su metine suma ir pasirinktais palyginimais";
      showPage(0);
      if (typeof File === "function" && navigator.canShare && navigator.share) {
        try {
          files = pictures.map((picture, index) => new File([picture], pageName(index), {type:"image/png"}));
          nativeShare.hidden = !navigator.canShare({files});
        } catch { nativeShare.hidden = true; }
      }
      get("share-card-how").textContent = [
        nativeShare.hidden ? "" : "Dalijimosi lange pasirink „Facebook“, jei matai šią programėlę.",
        pictures.length > 1 ? "Paveikslėlių skaičius – " + pictures.length + ". Gali atsisiųsti kiekvieną ir visus pridėti prie vieno įrašo."
          : "Gali nukopijuoti tekstą ir pridėti atsisiųstą paveikslėlį prie „Facebook“ įrašo.",
      ].filter(Boolean).join(" ");
      get("share-privacy").textContent = (basket ? "Įraše matysis visas virtualus krepšelis, tavo įrašytų prekių pavadinimai bei kainos ir mokesčių sumos. "
        : "Įraše matysis bendra suma ir pažymėti palyginimai. ")
        + "Atlyginimas nerodomas. Įrašą skelbi tik tu.";
      get("edit-basket").hidden = !basket;
      ready.hidden = false;
      if (scroll) {
        get("share-card-heading").focus({preventScroll:true});
        ready.scrollIntoView({block:"start"});
      } else {
        voice.focus({preventScroll:true});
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

  prepare.addEventListener("click", () => createPreview(true));
  basketButton.addEventListener("click", () => createPreview(true));
  voice.addEventListener("change", () => createPreview(false));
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

  return {reset};
}
