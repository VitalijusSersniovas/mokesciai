"use strict";

(() => {
  const section = document.getElementById("simtas");
  const fields = [...section.querySelectorAll("select")];
  const areas = buildSpendingBreakdown(10000);
  const params = new URLSearchParams(location.search);
  const selected = fields.map((field, i) => {
    field.replaceChildren(...areas.map(area => new Option(area.name, area.code)));
    return areas.find(area => area.code === params.get(field.id))?.code ?? ["GF07", "GF02"][i];
  });
  if (selected[0] === selected[1]) selected[1] = areas.find(area => area.code !== selected[0]).code;
  fields.forEach((field, i) => { field.value = selected[i]; });
  const source = section.querySelector("#hundred-source");
  source.href = spendingSource.url;
  source.textContent = spendingSource.source;
  const status = section.querySelector("#hundred-status");
  const fallback = section.querySelector("#hundred-url");
  const pair = () => fields.map(field => areas.find(area => area.code === field.value));
  function shareUrl() {
    const url = new URL(publicCalculatorUrl);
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
    ctx.fillText("Kaip Lietuva", 54, 166);
    ctx.fillText("išleidžia 100 €?", 54, 250);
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
    ctx.fillText("Iš kiekvieno 100 € visų šalies viešųjų išlaidų.", 54, 850, 790);
    ctx.fillText("Šaltinis – Eurostatas · COFOG · " + spendingYear + " m.", 54, 908);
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
          await navigator.share({ files: [file], text: "Kaip Lietuva išleidžia 100 €? " + url });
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
