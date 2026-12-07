"use strict";

(() => {
  const section = document.getElementById("simtas");
  const fields = [...section.querySelectorAll("select")];
  const params = new URLSearchParams(location.search);
  // Links shared before the December release had area codes but no dataset identifier.
  const legacy = params.get("budget") === "2024-cofog" ||
    (!params.has("budget") && params.has("area-a") && params.has("area-b"));
  const areas = legacy ? buildSpendingBreakdown(10000) : budgetPerHundred;
  const heading = section.querySelector("#hundred-heading");
  const sourceLabel = legacy ? "Eurostatas · COFOG · 2024 m." : "Finansų ministerija · " + budget2026.period;
  if (legacy) {
    heading.textContent = "Kur teko 100 € visų viešųjų išlaidų 2024 m.?";
    section.querySelector("#hundred-basis").textContent = "Šia nuoroda pasidalyta pagal 2024 m. Lietuvos valdžios sektoriaus išlaidų duomenis.";
    section.querySelector("#hundred-coverage").textContent = "Šis palyginimas apima konsoliduotas valstybės, savivaldybių ir socialinės apsaugos fondų išlaidas.";
    section.querySelector("#current-budget").hidden = false;
  }
  const selected = fields.map((field, i) => {
    field.replaceChildren(...areas.map(area => new Option(area.name, area.code)));
    return areas.find(area => area.code === params.get(field.id))?.code ?? ["GF07", "GF02"][i];
  });
  if (selected[0] === selected[1]) selected[1] = areas.find(area => area.code !== selected[0]).code;
  fields.forEach((field, i) => { field.value = selected[i]; });
  const source = section.querySelector("#hundred-source");
  source.href = legacy ? spendingSource.url : budget2026.url;
  source.textContent = sourceLabel;
  const list = section.querySelector("#budget-areas");
  for (const area of areas) {
    const row = document.createElement("div");
    const name = document.createElement("dt");
    const amount = document.createElement("dd");
    name.textContent = area.name;
    amount.textContent = money(area.subtotal);
    row.append(name, amount);
    list.append(row);
  }
  const status = section.querySelector("#hundred-status");
  const fallback = section.querySelector("#hundred-url");
  const pair = () => fields.map(field => areas.find(area => area.code === field.value));
  function shareUrl() {
    const url = new URL(publicCalculatorUrl);
    url.searchParams.set("budget", legacy ? "2024-cofog" : "2026-9men");
    fields.forEach(field => url.searchParams.set(field.id, field.value));
    url.hash = "simtas";
    return url.href;
  }
  function render() {
    fields.forEach((field, i) => {
      for (const option of field.options) option.disabled = option.value === fields[1 - i].value;
      const area = pair()[i];
      const row = field.parentElement;
      row.querySelector("output").textContent = money(area.subtotal);
      row.querySelector("i").style.width = area.subtotal / 100 + "%";
    });
    status.textContent = "";
    fallback.hidden = true;
  }
  fields.forEach(field => field.addEventListener("change", render));
  render();

  section.querySelector("#copy-hundred").addEventListener("click", async () => {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = "Palyginimo nuoroda nukopijuota.";
    } catch {
      fallback.value = url;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      status.textContent = "Nukopijuok pažymėtą nuorodą.";
    }
  });

  function cardBlob(rows) {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1060;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f5f5ef";
    ctx.fillRect(0, 0, 900, 1060);
    ctx.fillStyle = "#13283e";
    ctx.fillRect(0, 0, 900, 300);
    ctx.fillStyle = "#bcebd9";
    ctx.font = "600 28px system-ui";
    ctx.fillText("MANO MOKESČIŲ EURAS", 54, 70);
    ctx.fillStyle = "#fff";
    ctx.font = "750 72px system-ui";
    ctx.fillText("Kur teko 100 €", 54, 166);
    ctx.fillText(legacy ? "viešųjų išlaidų?" : "valstybės biudžeto?", 54, 250, 792);
    rows.forEach((row, i) => {
      const y = 375 + 225 * i;
      ctx.fillStyle = "#13283e";
      ctx.font = "600 37px system-ui";
      ctx.fillText(row.name, 54, y, 792);
      ctx.fillStyle = "#0b5b50";
      ctx.font = "750 74px system-ui";
      ctx.fillText(money(row.subtotal), 54, y + 94);
      ctx.fillStyle = "#d9e4de";
      ctx.fillRect(54, y + 126, 792, 17);
      ctx.fillStyle = "#0b5b50";
      ctx.fillRect(54, y + 126, 792 * row.subtotal / 10000, 17);
    });
    ctx.fillStyle = "#314757";
    ctx.font = "32px system-ui";
    ctx.fillText(legacy ? "Visos valdžios sektoriaus išlaidos." : "Valstybės biudžeto pervesti asignavimai.", 54, 850, 790);
    ctx.fillText(sourceLabel, 54, 908, 792);
    ctx.font = "600 30px system-ui";
    ctx.fillText(publicCalculatorUrl.replace(/^https?:\/\//, ""), 54, 1000, 790);
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG")), "image/png"));
  }
  const share = section.querySelector("#share-hundred");
  share.addEventListener("click", async () => {
    const rows = pair();
    const url = shareUrl();
    share.disabled = true;
    try {
      const file = new File([await cardBlob(rows)], "kaip-lietuva-isleidzia-100-euru.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: heading.textContent + " " + sourceLabel + " " + url });
          status.textContent = "Kortelė perduota dalijimuisi.";
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      status.textContent = "PNG kortelė paruošta atsisiųsti. Ją gali prisegti prie žinutės.";
    } catch {
      status.textContent = "Kortelės sukurti nepavyko. Gali nukopijuoti palyginimo nuorodą.";
    } finally {
      share.disabled = false;
    }
  });
})();
