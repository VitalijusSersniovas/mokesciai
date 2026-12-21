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

function installResultCardSharing(readResult) {
  const prepare = document.getElementById("prepare-share-card");
  const ready = document.getElementById("share-card-ready");
  const download = document.getElementById("share-card-download");
  const nativeShare = document.getElementById("share-card-native");
  const status = document.getElementById("share-card-status");
  const preview = document.getElementById("share-card-preview");
  const voice = document.getElementById("share-card-voice");
  const caption = document.getElementById("share-card-text");
  const copy = document.getElementById("share-card-copy");
  let objectUrl = "";
  let file;
  let revision = 0;

  function reset(keepTools = false) {
    revision++;
    ready.hidden = !keepTools;
    nativeShare.hidden = true;
    download.removeAttribute("href");
    if (!keepTools) preview.removeAttribute("src");
    copy.disabled = true;
    caption.value = "";
    prepare.disabled = false;
    status.textContent = "";
    file = undefined;
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = "";
    }
  }

  async function createPreview(scroll) {
    const data = readResult();
    if (!data) return;
    if (!data.comparison.items.length) return reset();
    reset(!scroll);
    const phrase = voice.selectedOptions[0].textContent.toLocaleLowerCase("lt");
    const currentRevision = revision;
    prepare.disabled = true;
    status.textContent = "Ruošiamas įrašas…";
    try {
      const picture = await window.makeTaxShareCard({...data, phrase});
      if (revision !== currentRevision) return;
      const filename = data.example ? "mano-mokesciu-pavyzdys.png" : "mano-mokesciu-rezultatas.png";
      objectUrl = URL.createObjectURL(picture);
      download.href = objectUrl;
      download.download = filename;
      caption.value = shareCardText(data, phrase);
      copy.disabled = false;
      preview.src = objectUrl;
      ready.hidden = false;
      status.textContent = "";
      if (typeof File === "function" && typeof navigator.canShare === "function" && typeof navigator.share === "function") {
        file = new File([picture], filename, { type: "image/png" });
        nativeShare.hidden = !navigator.canShare({ files: [file] });
      }
      if (scroll) {
        document.getElementById("share-card-heading").focus({preventScroll: true});
        ready.scrollIntoView({block: "start"});
      } else {
        voice.focus({preventScroll: true});
      }
    } catch {
      if (revision === currentRevision) {
        reset();
        status.textContent = "Įrašo paruošti nepavyko. Bandyk dar kartą.";
      }
    } finally {
      if (revision === currentRevision) prepare.disabled = false;
    }
  }

  prepare.addEventListener("click", () => createPreview(true));
  voice.addEventListener("change", () => createPreview(false));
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
  nativeShare.addEventListener("click", async () => {
    if (!file) return;
    const currentRevision = revision;
    try {
      const post = { files: [file], text: caption.value };
      await navigator.share(navigator.canShare(post) ? post : {files: [file]});
      if (revision === currentRevision) status.textContent = "Jei programėlė perkėlė tik paveikslėlį, nukopijuok ir įklijuok tekstą.";
    } catch (error) {
      if (revision === currentRevision && error.name !== "AbortError") {
        status.textContent = "Gali atsisiųsti paveikslėlį ir pridėti jį prie įrašo.";
      }
    }
  });

  return { reset };
}
