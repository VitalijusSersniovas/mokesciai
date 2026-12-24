(() => {
  "use strict";

  const brand = "KIEK MOKESČIŲ SUMOKI PER METUS?";
  const preliminaryNotice = "Preliminarus skaičiavimas pagal įvestus duomenis.";
  const annualTaxHeading = data => data.annualHeading || "Visi su tavimi susiję mokesčiai";
  const choicesHeading = data => "Ką galėjai nusipirkti už " + data.total + "?";
  const institutionHeading = "LRT ir kitų įstaigų išlaikymui skiriama tavo dalis";
  const institutionNotice = "Šios apytikslės metinės sumos jau įskaičiuotos į valstybės biudžetui tenkančią dalį.";
  const institutionRows = institutions => (institutions?.rows ?? []).map(item => [item.name, "≈ " + item.annual]);
  const htmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const photoSheets = [
    "./media/palyginimai-maistas.webp",
    "./media/palyginimai-paslaugos.webp",
    "./media/palyginimai-kasdiena.webp",
    "./media/palyginimai-namai.webp",
    "./media/palyginimai-maisto-prekes.webp",
    "./media/palyginimai-laisvalaikis.webp",
    "./media/palyginimai-technika.webp",
    "./media/palyginimai-keliones.webp",
    "./media/palyginimai-papildomi.webp",
    "./media/palyginimai-seima.webp",
    "./media/palyginimai-buitis.webp",
    "./media/palyginimai-gyvenimas.webp",
    "./media/palyginimai-avokadas.webp",
  ];
  const photoIndices = new Map([
    ["Bulvės", 0],
    ["Kiaulienos nugarinė", 1],
    ["Pienas", 2],
    ["Dyzelinas", 3],
    ["Elektra", 4],
    ["Danties plombavimas", 5],
    ["iPhone 17", 6],
    ["MacBook Air", 7],
  ]);
  const photoCache = new Map();

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => htmlEntities[character]);
  }

  function resultCaveat(data) {
    return typeof data.caveats === "string" ? data.caveats.trim() : "";
  }

  function reportRows(rows) {
    return rows.map(([label, amount, description]) => {
      const detail = description ? `<small class="tax-report-row-description">${escapeHtml(description)}</small>` : "";
      return `<tr><th scope="row">${escapeHtml(label)}${detail}</th><td>${escapeHtml(amount)}</td></tr>`;
    }).join("");
  }

  function safeHttpsUrl(raw) {
    if (!raw) return null;
    try {
      const url = new URL(raw);
      return url.protocol === "https:" && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  function productName(item) {
    return item.shortLabel || item.label.split(" · ", 1)[0];
  }

  function comparisonPhotoIndex(item) {
    const index = item.photo === undefined ? photoIndices.get(productName(item)) : item.photo;
    return Number.isInteger(index) && index >= 0 && index <= 48 ? index : undefined;
  }

  function comparisonPhoto(item, photos) {
    const index = comparisonPhotoIndex(item);
    if (index === undefined) return "";
    const embedded = photos?.get(index);
    if (photos && !embedded) return "";
    const src = embedded ?? photoSheets[Math.floor(index / 4)];
    const css = embedded ? "" : ` class="tax-report-photo-sheet tax-report-tile-${index % 4}"`;
    return `<span class="tax-report-photo"><img${css} src="${escapeHtml(src)}" alt=""></span>`;
  }

  function productUrl(item) {
    return /^https:\/\/mokesciu-kortele\.artfulhippo5\.chatgpt\.site\/(?:v2\/)?2026\/x?[atpbd]\/[a-zA-Z0-9-]+\/\d+(?:\/\d+)?$/.test(item.url) ? item.url : "";
  }

  function comparisonCard(item, photos, index) {
    const label = productName(item);
    const alternative = index && !item.quantity.startsWith("0 ") ? '<span class="choice-or">arba </span>' : "";
    const url = productUrl(item);
    const action = url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="report-product-link" data-product="${escapeHtml(item.id)}" aria-label="Dalytis · ${escapeHtml(label)} · ${escapeHtml(item.quantity)}">Dalytis</a>` : "";
    return `<li>
      ${comparisonPhoto(item, photos)}
      <div class="tax-report-product">
        <strong>${alternative}${escapeHtml(item.quantity)}</strong>
        <h3>${escapeHtml(label)}</h3>
        <p class="tax-report-unit-price">${escapeHtml(item.price)}</p>
      </div>
      ${action}
    </li>`;
  }

  function requestedPhotoIndices(data) {
    return [...new Set((data.comparison?.items ?? []).map(comparisonPhotoIndex))]
      .filter((index) => index !== undefined);
  }

  function loadPhotoSheet(sheet) {
    if (photoCache.has(sheet)) return photoCache.get(sheet);
    const pending = new Promise((resolve) => {
      if (typeof window.Image !== "function") return resolve([]);
      const image = new window.Image();
      const finish = (photos) => {
        window.clearTimeout(timeout);
        image.onload = null;
        image.onerror = null;
        resolve(photos);
      };
      const timeout = window.setTimeout(() => finish([]), 5000);
      image.onerror = () => finish([]);
      image.onload = () => {
        try {
          const sourceWidth = image.naturalWidth / 2;
          const sourceHeight = image.naturalHeight / 2;
          const canvas = document.createElement("canvas");
          canvas.width = 420;
          canvas.height = 280;
          const context = canvas.getContext("2d");
          const photos = Array.from({ length: 4 }, (_, tile) => {
            context.drawImage(
              image, sourceWidth * (tile % 2), sourceHeight * Math.floor(tile / 2), sourceWidth, sourceHeight,
              0, 0, canvas.width, canvas.height,
            );
            return canvas.toDataURL("image/jpeg", 0.87);
          });
          finish(photos);
        } catch {
          finish([]);
        }
      };
      image.src = photoSheets[sheet];
    }).then((photos) => {
      if (!photos.length) photoCache.delete(sheet);
      return photos;
    });
    photoCache.set(sheet, pending);
    return pending;
  }

  async function preparePhotos(indices) {
    const sheets = [...new Set(indices.map((index) => Math.floor(index / 4)))];
    const entries = await Promise.all(sheets.map(async (sheet) => [sheet, await loadPhotoSheet(sheet)]));
    const images = new Map(entries);
    return new Map(indices.flatMap((index) => {
      const src = images.get(Math.floor(index / 4))?.[index % 4];
      return src ? [[index, src]] : [];
    }));
  }

  function reportInstitutionBudgets(institutions) {
    const rows = institutionRows(institutions);
    if (!rows.length) return "";
    return `<section aria-labelledby="tax-report-institutions-heading">
      <h2 id="tax-report-institutions-heading">${escapeHtml(institutionHeading)}</h2>
      <p>${escapeHtml(institutionNotice)}</p>
      <ul class="tax-report-institutions" role="list">
        ${rows.map(([name, annual]) => `<li>
          <h3>${escapeHtml(name)}</h3>
          <p class="tax-report-institution-annual"><strong>${escapeHtml(annual)}</strong></p>
        </li>`).join("")}
      </ul>
    </section>`;
  }

  function reportPurchaseRow(item) {
    return `<h3>${escapeHtml(item.name)}</h3>
      <dl class="tax-report-purchase-amounts">
        ${item.amounts.map(([label, amount]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(amount)}</dd></div>`).join("")}
      </dl>
      ${item.taxes != null ? `<div class="tax-report-purchase-difference">Mokesčiai už pirkinius per metus <strong>${escapeHtml(item.taxes)}</strong></div>` : ""}
      ${item.note ? `<p>${escapeHtml(item.note)}</p>` : ""}`;
  }

  function reportPurchaseDetails(purchases, total) {
    if (!purchases?.length) return "";
    return `<section aria-labelledby="tax-report-purchases-heading">
      <h2 id="tax-report-purchases-heading">Kam ir kiek išleidau per metus?</h2>
      <ul class="tax-report-purchases" role="list">
        ${purchases.map((item) => `<li>${reportPurchaseRow(item)}</li>`).join("")}
      </ul>
      ${total ? `<div class="tax-report-purchase-total">${reportPurchaseRow(total)}</div>` : ""}
    </section>`;
  }

  function methodUrl(data) {
    const base = safeShareUrl(data.url);
    return base ? base + "#metodika" : "";
  }

  function reportBudget(budget) {
    if (!budget) return "";
    const heading = `<h2>${escapeHtml(budget.title)}</h2>`;
    if (!budget.groups?.length) {
      const style = budget.stateSplit ? (budget.headerRows === 1 ? "tax-report-budget tax-report-single" : "tax-report-budget") : "";
      return `<section>${heading}<table class="${style}"><tbody>${reportRows(budget.rows)}</tbody></table></section>`;
    }
    return `<section>${heading}${budget.groups.map(group => `
      <table class="tax-report-allocation" aria-label="${escapeHtml(group.title)}">
        <thead>
          ${reportRows([[group.title, group.amount, group.basis]])}
          ${group.rows.length ? '<tr><th scope="col">Šios sumos paskirstymas</th><th scope="col">Suma</th></tr>' : ""}
        </thead>
        ${group.rows.length ? `<tbody>${reportRows(group.rows)}</tbody>` : ""}
      </table>`).join("")}</section>`;
  }

  function reportContent(data, photos) {
    const caveat = resultCaveat(data);
    const comparisonSection = data.comparison?.items?.length
      ? `<section aria-label="${escapeHtml(choicesHeading(data))}">
           <h2>${escapeHtml(choicesHeading(data))}</h2>
           <ul class="tax-report-products" role="list">${data.comparison.items.map((item,index) => comparisonCard(item, photos, index)).join("")}</ul>
           ${photos && photos.size < requestedPhotoIndices(data).length ? '<p class="tax-report-picture-credit">Dalies iliustracijų nepavyko įkelti.</p>' : ""}
         </section>`
      : "";
    const methodology = methodUrl(data);
    return `
      <header>
        <h1>${escapeHtml(data.year)} m. mokesčių ataskaita</h1>
        <p class="tax-report-preliminary">${preliminaryNotice}</p>
        <p>${escapeHtml(data.mode)}</p>
        ${caveat ? `<p class="tax-report-caveat"><strong>Skaičiavimo pastaba.</strong> ${escapeHtml(caveat)}</p>` : ""}
      </header>
      <section aria-labelledby="tax-report-annual-tax-heading">
        <h2 id="tax-report-annual-tax-heading">${escapeHtml(annualTaxHeading(data))}</h2>
        <div class="tax-report-amount"><span>Bendra suma</span><strong>${escapeHtml(data.total)}</strong></div>
        <table>
          <thead><tr><th scope="col">Mokestis arba įmoka</th><th scope="col">Suma</th></tr></thead>
          <tbody>${reportRows(data.rows)}</tbody>
        </table>
      </section>
      ${reportPurchaseDetails(data.purchases, data.purchaseTotal)}
      ${comparisonSection}
      ${reportBudget(data.budget)}
      ${reportInstitutionBudgets(data.institutions)}
      ${methodology ? `<p><a class="tax-report-method" href="${escapeHtml(methodology)}" target="_blank" rel="noopener noreferrer">Kaip skaičiuojame?</a></p>` : ""}`;
  }

  const contentStyles = `
    .tax-report-document { color: #18283c; background: #fff; line-height: 1.45; }
    .tax-report-document header { padding-bottom: 16px; border-bottom: 1px solid #dce2ea; }
    .tax-report-document h1, .tax-report-document h2, .tax-report-document p { margin: 0; }
    .tax-report-document h1 { font-size: clamp(1.62rem, 5vw, 2.45rem); letter-spacing: -.045em; margin-top: 10px; line-height: 1.12; }
    .tax-report-document h2 { font-size: 1.13rem; line-height: 1.3; letter-spacing: -.015em; }
    .tax-report-document p { color: #435467; }
    .tax-report-document h1 + p, .tax-report-document h2 + p { margin-top: 6px; }
    .tax-report-document .tax-report-preliminary { margin-block: 8px 4px; color: #46596f; font-size: .9rem; }
    .tax-report-document .tax-report-caveat { margin-top: 12px; padding: 10px 12px; border-left: 3px solid #9b592f; background: #fff0db; color: #633b24; overflow-wrap: anywhere; }
    .tax-report-amount { margin-top: 16px; padding: 12px 15px; border: 1px solid #cedbeb; border-radius: 10px; background: #f1f5fb; color: #1d3148; }
    .tax-report-amount span { display: block; font-size: .8rem; font-weight: 700; }
    .tax-report-amount strong { display: block; font-size: 2rem; letter-spacing: -.04em; line-height: 1.15; }
    .tax-report-document section { margin-top: 19px; }
    .tax-report-document table { width: 100%; margin-top: 7px; border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: .89rem; }
    .tax-report-document th, .tax-report-document td { padding: 7px 6px 7px 0; border-bottom: 1px solid #dce2ea; text-align: left; vertical-align: top; }
    .tax-report-document th { font-weight: 650; }
    .tax-report-document thead th { color: #435467; font-size: .77rem; }
    .tax-report-document th:last-child, .tax-report-document td:last-child { text-align: right; }
    .tax-report-document td:last-child { white-space: nowrap; }
    .tax-report-document ul { padding-left: 20px; margin: 7px 0 0; color: #435467; }
    .tax-report-document li { margin: 3px 0; }
    .tax-report-document .tax-report-purchases { list-style: none; padding: 0; }
    .tax-report-purchases li { margin: 0; padding-block: 9px; border-bottom: 1px solid #dce2ea; break-inside: avoid; }
    .tax-report-purchases h3 { margin: 0 0 4px; font-size: .95rem; }
    .tax-report-purchases p { font-size: .85rem; }
    .tax-report-purchase-amounts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 5px 0; }
    .tax-report-purchase-amounts > div { display: grid; align-content: space-between; gap: 3px; min-width: 0; padding: 6px 9px; border: 1px solid #dce2ea; border-radius: 7px; background: #f8f9fb; }
    .tax-report-purchase-amounts dt { color: #435467; font-size: .78rem; }
    .tax-report-purchase-amounts dd { margin: 0; font-size: 1.05rem; font-weight: 750; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .tax-report-purchase-total { border-top: 2px solid #27496c; padding-top: 10px; break-inside: avoid; }
    .tax-report-purchase-difference { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:5px 12px; padding:9px 12px; border:1px solid #cedbeb; background:#edf3fb; color:#223b5b; font-weight:650; border-radius:7px; }
    .tax-report-purchase-difference strong { font-size:1.28rem; font-variant-numeric:tabular-nums; }
    .tax-report-purchase-total h3 { margin: 0 0 6px; font-size: 1.1rem; }
    .tax-report-purchase-total dt { font-weight: 650; }
    .tax-report-purchase-total dd { font-size: 1.15rem; }
    .tax-report-purchase-total .tax-report-purchase-amounts > div { background: #f2f5f9; border-color: #d7dfe8; }
    .tax-report-purchase-total .tax-report-purchase-amounts :is(dt,dd) { color: #1d3148; }
    .tax-report-product .choice-or { font-size:.79rem; letter-spacing:0; color:#4a6078; font-weight:600; }
    .tax-report-document .tax-report-products {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 9px;
      list-style: none;
      margin-top: 11px;
      padding: 0;
    }
    .tax-report-products li {
      position:relative; display:flex; flex-direction:column;
      margin: 0;
      min-width: 0;
      overflow: hidden;
      background: #f9fafc;
      border: 1px solid #d6deea;
      border-radius: 9px;
      break-inside: avoid;
    }
    .report-product-link { margin-top:auto; padding:2px 8px 10px; font-size:.86rem; font-weight:700; color:#204e81; text-underline-offset:3px }
    .report-product-link::after { position:absolute; inset:0; content:""; border-radius:9px }
    .report-product-link:is(:hover,:focus-visible)::after { box-shadow:inset 0 0 0 3px #275885 }
    @media print { .report-product-link { display:none } }
    .tax-report-photo { display: block; position: relative; overflow: hidden; aspect-ratio: 3 / 2; }
    .tax-report-photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .tax-report-photo img.tax-report-photo-sheet { position: absolute; inset: 0 auto auto 0; width: 200%; height: 200%; max-width: none; }
    .tax-report-tile-1 { transform: translateX(-50%); }
    .tax-report-tile-2 { transform: translateY(-50%); }
    .tax-report-tile-3 { transform: translate(-50%, -50%); }
    .tax-report-product { padding: 8px; overflow-wrap: anywhere; }
    .tax-report-product strong { display: block; margin-bottom: 4px; color: #27496c; font-size: 1.14rem; letter-spacing: -.025em; line-height: 1.15; }
    .tax-report-product h3 { color: #18283c; margin: 0; font-size: .85rem; line-height: 1.18; }
    .tax-report-product p { margin-top: 3px; font-size: .72rem; line-height: 1.25; }
    .tax-report-product .tax-report-unit-price { color: #36465c; font-weight: 700; }
    .tax-report-document .tax-report-picture-credit { color: #435467; font-size: .68rem; }
    .tax-report-document .tax-report-picture-credit { margin-top: 5px; }








    .tax-report-document .tax-report-allocation { margin-top: 15px; break-inside: avoid; }
    .tax-report-allocation thead tr:first-child > * { background: #eef4fb; padding: 10px 8px; color: #1b3c64; font-size: .96rem; font-weight: 700; }
    .tax-report-allocation thead tr:first-child td { font-size: 1.05rem; vertical-align: middle; }
    .tax-report-allocation th { overflow-wrap: anywhere; }
    .tax-report-budget tr:first-child, .tax-report-budget:not(.tax-report-single) tr:nth-child(2) { background: #eef4fb; }
    .tax-report-row-description { display: block; margin-top: 2px; color: #435467; font-size: .78rem; font-weight: 400; }
    .tax-report-document .tax-report-institutions { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 182px), 1fr)); gap: 8px; list-style: none; padding: 0; margin-top: 10px; font-size: .85rem; }
    .tax-report-institutions li { display: grid; align-content: start; gap: 4px; margin: 0; padding: 10px 12px; border: 1px solid #dce2ea; border-radius: 8px; break-inside: avoid; }
    .tax-report-institutions li:first-child { grid-column: 1 / -1; border-color: #d7dfe8; background: #f1f5f9; }
    .tax-report-institutions h3 { margin: 0 0 3px; font-size: .94rem; }
    .tax-report-institution-annual strong { color: #27496c; font-size: 1.3rem; font-variant-numeric: tabular-nums; }
    .tax-report-institutions li:first-child .tax-report-institution-annual strong { font-size: 1.8rem; }
    .tax-report-method { display: inline-block; color: #27496c; margin-top: 16px; padding: 8px 0; font-weight: 650; }
    @media screen and (max-width: 560px) {
      .tax-report-document .tax-report-allocation td { white-space: normal; min-width: 6rem; overflow-wrap: anywhere; }
      .tax-report-document .tax-report-products { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .tax-report-purchase-amounts { grid-template-columns: 1fr; }
      .tax-report-purchase-amounts > div { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; }
      .tax-report-purchase-amounts dd { margin-left: auto; max-width: 100%; }
    }
    @media print {
      @page { margin: 15mm; }
      .tax-report-document, .tax-report-amount { background: #fff; }
      .tax-report-document h1, .tax-report-document h2, .tax-report-document p { break-after: avoid; }
      .tax-report-document header, .tax-report-document tr, .tax-report-amount { break-inside: avoid; }
      .tax-report-products li { background: #fff; }
      .tax-report-document .tax-report-institutions { display: block; }
      .tax-report-institutions li + li { margin-top: 6px; }
    }
  `;

  function reportPdf(data, photos) {
    const products = (data.comparison?.items ?? []).map((item, index) => ({
      name: productName(item),
      photo: photos.get(comparisonPhotoIndex(item)),
      quantity: (index && !item.quantity.startsWith("0 ") ? "arba " : "") + item.quantity,
      price: item.price,
      url: productUrl(item),
    }));
    return window.taxReportPdf({
      title: data.year + " m. mokesčių ataskaita",
      notice: preliminaryNotice,
      mode: data.mode,
      caveat: resultCaveat(data),
      annualTitle: annualTaxHeading(data),
      total: data.total,
      rows: data.rows,
      purchases: (data.purchases ?? []).concat(data.purchaseTotal ?? []),
      productTitle: choicesHeading(data), products,
      budget: data.budget,
      institutionTitle: institutionHeading,
      institutionNotice,
      institutions: institutionRows(data.institutions),
      method: methodUrl(data),
    });
  }

  // This handler is also embedded in the saved, standalone HTML report.
  function printReport(status, hasPdf) {
    status.textContent = hasPdf
      ? "Jei spausdinimo langas neatsivėrė, atverk PDF ir spausdink iš jo."
      : "Jei langas neatsivėrė, naršyklės meniu pasirink „Spausdinti“.";
    try {
      window.print();
    } catch {
      status.textContent = hasPdf
        ? "Naršyklė neleidžia spausdinti. Atverk PDF ir spausdink iš jo."
        : "Ataskaitą atverk kitoje naršyklėje ir jos meniu pasirink „Spausdinti“.";
    }
  }

  function reportHtml(data, photos, pdf, filename) {
    return `<!doctype html>
<html lang="lt">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>${escapeHtml(data.year)} m. mokesčių ataskaita</title>
  <style>
    * { box-sizing: border-box; }
    html { color-scheme: light; background: #f5f6f8; }
    body { margin: 0; font: 16px/1.5 system-ui, sans-serif; }
    main { max-width: 760px; padding: clamp(18px, 5vw, 42px); border: 1px solid #dce2ea; border-radius: 16px; margin: 18px auto; }
    .print-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 18px; }
    .print-actions p { width: 100%; font-size: .9rem; }
    .print-actions a, button { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; background: #27496c; border: 0; border-radius: 8px; color: #fff; cursor: pointer; padding: 9px 12px; font: 700 .82rem system-ui, sans-serif; }
    button:focus-visible { outline: 3px solid #295984; outline-offset: 3px; }
    ${contentStyles}
    @media (max-width: 800px) { main { margin: 10px; } }
    @media print { html { background: #fff; } main { margin: 0; padding: 0; max-width: none; border: 0; } .print-actions { display: none; } }
  </style>
</head>
<body>
  <main class="tax-report-document">
    ${reportContent(data, photos)}
    <div class="print-actions">
      ${pdf ? `<a id="download" href="data:application/pdf;base64,${pdf}" download="${filename}.pdf">Atsisiųsti PDF</a>` : ""}
      <button type="button" id="print">Spausdinti</button>
      <p id="status" role="status"></p>
    </div>
    <script>
      ${printReport.toString()}
      const download = document.getElementById("download");
      document.getElementById("print").onclick = () => printReport(document.getElementById("status"), !!download);
      if (download && URL.createObjectURL) {
        const bytes = atob(download.getAttribute("href").split(",")[1]);
        const data = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
        download.href = URL.createObjectURL(new Blob([data], {type:"application/pdf"}));
        const view = document.createElement("a");
        view.textContent = "Atverti PDF";
        view.href = download.href;
        view.target = "_blank";
        view.rel = "noopener noreferrer";
        download.after(view);
      }
    </script>
  </main>
</body>
</html>`;
  }

  function safeShareUrl(raw) {
    const canonical = safeHttpsUrl(document.querySelector?.('link[rel="canonical"]')?.href);
    if (canonical) return canonical.origin + canonical.pathname;
    const url = safeHttpsUrl(raw);
    return url ? url.origin + "/" : "";
  }

  function summaryText(data) {
    return [
      `${brand} · ${data.year} m.`,
      preliminaryNotice,
      `Metiniai mokesčiai ir įmokos · ${data.total}`,
      resultCaveat(data),
      ...data.rows.map(([label, amount]) => `${label} · ${amount}`),
    ].filter(Boolean).join("\n");
  }

  function fullReportText(data) {
    const paragraph = (name, lines) => lines.length ? [name, ...lines].join("\n") : "";
    const rowText = ([name, value, note]) => name + " · " + value + (note ? "\n" + note : "");
    const budget = data.budget;
    const spending = budget?.groups?.length
      ? [budget.title, ...budget.groups.map(group => [
          group.title + " · " + group.amount, group.basis,
          paragraph("Šios sumos paskirstymas", group.rows.map(rowText)),
        ].filter(Boolean).join("\n"))].join("\n\n")
      : budget ? paragraph(budget.title, budget.rows.map(rowText)) : "";
    const caveat = resultCaveat(data);
    const methodology = methodUrl(data);
    const comparisons = (data.comparison?.items ?? []).map((item, index) =>
      (index && !item.quantity.startsWith("0 ") ? "arba " : "") + [productName(item), item.quantity, item.price].join(" · "));
    return [
      [data.year + " m. mokesčių ataskaita", preliminaryNotice, data.mode].filter(Boolean).join("\n"),
      caveat ? "Skaičiavimo pastaba. " + caveat : "",
      paragraph(annualTaxHeading(data), [`Bendra suma · ${data.total}`, ...data.rows.map(([label, amount]) => `${label} · ${amount}`)]),
      paragraph("Kam ir kiek išleidau per metus?", (data.purchases ?? []).concat(data.purchaseTotal ?? []).map((item) => [
        item.name, ...item.amounts.map(([label, amount]) => label + " · " + amount),
        item.taxes != null ? "Mokesčiai už pirkinius per metus · " + item.taxes : "", item.note,
      ].filter(Boolean).join("\n"))),
      paragraph(choicesHeading(data), comparisons),
      spending,
      paragraph(institutionHeading + "\n" + institutionNotice, institutionRows(data.institutions).map(rowText)),
      methodology ? "Kaip skaičiuojame? · " + methodology : "",
    ].filter(Boolean).join("\n\n");
  }

  function createReportFile(data, photos) {
    const filename = `mano-mokesciu-ataskaita-${Number.isInteger(data.year) ? data.year : "metine"}`;
    let pdf = "", pdfBlob;
    try {
      const binary = reportPdf(data, photos);
      pdf = btoa(binary);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
      pdfBlob = new Blob([bytes], { type: "application/pdf" });
    } catch {
      // Restricted canvas access must not prevent printing or saving HTML.
    }
    const html = reportHtml(data, photos, pdf, filename);
    const file = new Blob([html], { type: "text/html;charset=utf-8" });
    const objectUrl = URL.createObjectURL?.(file);
    const pdfUrl = pdfBlob && URL.createObjectURL?.(pdfBlob);
    return {
      url: objectUrl ?? "data:text/html;charset=utf-8," + encodeURIComponent(html),
      pdfUrl: pdfUrl ?? (pdf ? "data:application/pdf;base64," + pdf : ""),
      filename,
      release() {
        for (const url of [objectUrl, pdfUrl]) {
          if (url) window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        }
      },
    };
  }

  function installDialogStyles() {
    if (document.getElementById("tax-export-styles")) return;
    const style = document.createElement("style");
    style.id = "tax-export-styles";
    style.textContent = contentStyles + `
      .tax-export-dialog { width: min(680px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow: auto; padding: clamp(13px, 3vw, 23px); border: 1px solid #cad4e0; border-radius: 14px; background: #fff; color: #18283c; box-shadow: 0 20px 70px #17293d44; }
      .tax-export-dialog:not([open]) { display: none; }
      .tax-export-dialog::backdrop { background: #18283c77; }
      .tax-export-dialog h2.tax-export-title { font-size: 1.24rem; margin: 0; }
      .tax-export-header, .tax-export-actions { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
      .tax-export-header { justify-content: space-between; margin-bottom: 9px; }
      .tax-export-header .check-field { flex:1 1 152px; min-width:0; margin:0; gap:9px; font-size:.94rem; line-height:1.28; }
      .tax-export-header .check-field p { margin:0 }
      .tax-export-header button { margin-left:auto; }
      .tax-export-actions { margin-block: 12px; }
      .tax-export-actions .secondary-button, .tax-export-header .secondary-button { text-decoration: none; display: inline-grid; align-items: center; min-height: 40px; }
      .tax-export-actions a[hidden] { display: none; }
      .tax-export-actions.tax-print-options > .secondary-button { min-height: 44px; padding: 8px 10px; font-size: .91rem; }
      .tax-export-actions.tax-print-options > .pdf-alternative { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; padding: 3px 6px; font-size: .89rem; font-weight: 600; }
      .tax-export-actions.tax-print-options > .pdf-alternative[hidden] { display: none; }
      @media (max-width: 470px) {
        .tax-print-options > .secondary-button { flex: 1 1 auto; }
        .tax-export-actions.tax-print-options { gap: 2px 6px; }
      }
      .tax-export-actions a[aria-disabled="true"], .tax-export-actions button:disabled { opacity: .6; cursor: wait; }
      .tax-export-primary { background: #27496c !important; border-color: #27496c !important; color: #fff !important; }
      .tax-export-primary:hover { background: #1d395a !important; }
      .tax-export-help, .tax-export-status { font-size: .84rem; color: #435467; margin: 5px 0; }
      .tax-export-status { color: #27496c; font-weight: 650; }
      .tax-export-status:empty { display: none; }
      .tax-export-text { display: block; width: 100%; min-height: 126px; margin-block: 8px; resize: vertical; padding: 8px; font: inherit; font-size: .88rem; color: #18283c; background: #f8f9fb; border: 1px solid #cad4e0; border-radius: 6px; }
      .tax-export-text:focus { outline-color: #295984; }
      .tax-export-copy { border-top: 1px solid #dce2ea; padding-block: 6px; }
      .tax-export-share { margin-block: 12px; padding: 12px; border: 1px solid #cedbeb; border-radius: 10px; background: #f5f7fa; }
      .tax-export-share h3 { margin: 0; font-size: .97rem; }
      .tax-export-share .tax-export-actions { margin-block: 9px 0; }
      .tax-export-share .tax-export-help ~ .tax-export-help { margin-top: 12px; }
      .tax-export-share .tax-export-text[hidden] { display: none; }
      .tax-export-share input.tax-export-text { min-height: 0; }
      .tax-export-dialog .tax-report-document { margin-top: 10px; }
      .tax-export-footer { border-top: 1px solid #dce2ea; padding-top: 12px; margin-top: 18px; }
      .tax-report-print-copy { display: none; }
      @media print {
        body.tax-export-printing > :not(.tax-report-print-copy) { display: none !important; }
        body.tax-export-printing > .tax-report-print-copy { display: block !important; overflow: visible; margin: 0; padding: 0; }
        body.tax-export-printing { margin: 0; background: #fff; }
      }
    `;
    document.head.append(style);
  }

  function makeButton(label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-button";
    button.textContent = label;
    return button;
  }

  function makeParagraph(text, className = "tax-export-help") {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    paragraph.className = className;
    return paragraph;
  }

  function makeDialog(title, control) {
    installDialogStyles();
    const active = document.activeElement;
    const dialog = document.createElement("dialog");
    dialog.className = "tax-export-dialog";
    dialog.setAttribute("aria-label", title);
    const header = document.createElement("div");
    header.className = "tax-export-header";
    if (control) header.append(control);
    else if (control === undefined) {
      const heading = document.createElement("h2");
      heading.className = "tax-export-title";
      heading.textContent = title;
      header.append(heading);
    }
    const closeButton = makeButton("Uždaryti");
    header.append(closeButton);
    dialog.append(header);

    function close() {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.dispatchEvent(new Event("close"));
    }

    closeButton.addEventListener("click", close);
    dialog.addEventListener("close", () => {
      dialog.remove();
      if (active?.isConnected) active.focus();
    });
    return {
      dialog,
      show() {
        document.body.append(dialog);
        if (typeof dialog.showModal === "function") dialog.showModal();
        else {
          dialog.setAttribute("role", "dialog");
          dialog.setAttribute("open", "");
          dialog.addEventListener("keydown", (event) => {
            if (event.key === "Escape") close();
          });
          closeButton.focus();
        }
      },
    };
  }

  function selectableText(text, label) {
    const field = document.createElement("textarea");
    field.className = "tax-export-text";
    field.readOnly = true;
    field.value = text;
    field.setAttribute("aria-label", label);
    return field;
  }

  async function copyText(field, status, copied = "Tekstas nukopijuotas.", result = true) {
    try {
      if (typeof navigator.clipboard?.writeText === "function") {
        await navigator.clipboard.writeText(field.value);
        status.textContent = copied;
        if (result) globalThis.taxStats?.ask(status);
        return;
      }
    } catch {
      // The browser may restrict clipboard access inside a preview.
    }
    field.hidden = false;
    field.focus();
    field.select();
    try {
      if (typeof document.execCommand === "function" && document.execCommand("copy")) {
        status.textContent = copied;
        if (result) globalThis.taxStats?.ask(status);
        return;
      }
    } catch {
      // The selected text is still available for the browser's manual Copy command.
    }
    status.textContent = "Tekstas pažymėtas. Nukopijuok jį klavišais „Ctrl+C“ arba „⌘C“. Telefone naudok teksto meniu.";
  }

  function makeActions() {
    const actions = document.createElement("div");
    actions.className = "tax-export-actions";
    const status = makeParagraph("", "tax-export-status");
    status.setAttribute("role", "status");
    return { actions, status };
  }

  function makeSummaryShare(field, status, label) {
    if (typeof navigator.share !== "function") return null;
    const share = makeButton(label);
    share.addEventListener("click", async () => {
      try {
        await navigator.share({ title: brand, text: field.value });
        globalThis.taxStats?.ask(status,true);
        status.textContent = "Suvestinė perduota įrenginio dalijimosi funkcijai.";
      } catch (error) {
        if (error?.name === "AbortError") {
          status.textContent = "Dalijimasis atšauktas. Gali nukopijuoti suvestinę.";
          return;
        }
        field.hidden = false;
        status.textContent = "Gali nukopijuoti suvestinę iš teksto lauko.";
      }
    });
    return share;
  }

  function reportSharing(data) {
    const url = safeShareUrl(data.url);
    const section = document.createElement("section");
    section.className = "tax-export-share";
    section.setAttribute("aria-labelledby", "tax-export-share-heading");
    const heading = document.createElement("h3");
    heading.id = "tax-export-share-heading";
    heading.textContent = "Pasidalyti su draugu";
    const { actions, status } = makeActions();
    section.append(heading);
    if (url) {
      const linkField = document.createElement("input");
      linkField.className = "tax-export-text";
      linkField.type = "url";
      linkField.readOnly = true;
      linkField.hidden = true;
      linkField.value = url;
      linkField.setAttribute("aria-label", "Skaičiuoklės nuoroda");
      const copyLink = makeButton("Kopijuoti skaičiuoklės nuorodą");
      copyLink.addEventListener("click", () => copyText(linkField, status, "Skaičiuoklės nuoroda nukopijuota.", false));
      const linkActions = document.createElement("div");
      linkActions.className = "tax-export-actions";
      linkActions.append(copyLink, ...calculatorSocialPlatforms.map((platform) => makeCalculatorSocialLink(url, platform)));
      section.append(makeParagraph("Nuoroda atveria skaičiuoklę."), linkActions, linkField);
    }
    const summary = selectableText(summaryText(data), "Mokesčių suvestinė dalijimuisi");
    summary.hidden = true;
    const copySummary = makeButton("Kopijuoti mokesčių suvestinę");
    copySummary.addEventListener("click", () => copyText(summary, status, "Mokesčių suvestinė nukopijuota."));
    actions.append(copySummary);
    const share = makeSummaryShare(summary, status, "Dalytis suvestine per įrenginį");
    if (share) actions.append(share);
    section.append(makeParagraph("Suvestinė yra tekstas su tavo metinėmis mokesčių sumomis."), actions, summary, status);
    return section;
  }

  function open(fullData, shareFromReport, shareProduct) {
    const option = document.createElement("label");
    option.className = "check-field";
    const include = document.createElement("input");
    include.type = "checkbox";
    include.id = "full-report";
    include.checked = true;
    const extras = [
      fullData.comparison?.items?.length && "pirkinių palyginimus",
      fullData.institutions?.rows?.length && "įstaigoms tenkančias sumas",
    ].filter(Boolean);
    option.append(include, makeParagraph("Įtraukti " + extras.join(" ir ")));
    const { dialog, show } = makeDialog("Išsami mokesčių ataskaita", extras.length ? option : null);
    const { actions, status } = makeActions();
    const pdfDownload = document.createElement("a");
    pdfDownload.className = "secondary-button tax-export-primary";
    pdfDownload.textContent = "Atsisiųsti PDF";
    const pdfView = document.createElement("a");
    pdfView.className = "pdf-alternative";
    pdfView.textContent = "Atverti PDF";
    pdfView.target = "_blank";
    pdfView.rel = "noopener noreferrer";
    const print = makeButton("Spausdinti");
    const download = document.createElement("a");
    download.className = "secondary-button";
    download.textContent = "Atsisiųsti HTML";
    const newTab = document.createElement("a");
    newTab.className = "secondary-button";
    newTab.target = "_blank";
    newTab.rel = "noopener noreferrer";
    newTab.textContent = "Atverti HTML";
    actions.classList.add("tax-print-options");
    actions.append(pdfDownload, print, pdfView);
    const htmlActions = document.createElement("div");
    htmlActions.className = "tax-export-actions";
    htmlActions.append(download, newTab);
    const copyStatus = makeParagraph("", "tax-export-status");
    copyStatus.setAttribute("role", "status");

    const copy = document.createElement("details");
    copy.className = "tax-export-copy";
    const copyTitle = document.createElement("summary");
    copyTitle.textContent = "Ataskaitos tekstas kopijavimui";
    const textField = selectableText(fullReportText(fullData), "Ataskaitos tekstas");
    const copyButton = makeButton("Kopijuoti ataskaitos tekstą");
    copyButton.addEventListener("click", () => copyText(textField, copyStatus));
    copy.append(copyTitle, textField, copyButton, copyStatus);

    const preview = document.createElement("article");
    preview.className = "tax-report-document";

    preview.addEventListener("click", event => {
      const product = event.target.closest(".report-product-link");
      if (product && shareProduct && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        event.preventDefault();
        shareProduct(product.dataset.product);
        return;
      }
      if (!event.target.closest(".tax-report-method") || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const methods = document.getElementById("metodika");
      if (!methods) return;
      event.preventDefault();
      dialog.close();
      methods.open = true;
      methods.querySelector("summary").focus({preventScroll:true});
      methods.scrollIntoView({block:"start"});
    });

    const printCopy = preview.cloneNode(false);
    printCopy.classList.add("tax-report-print-copy");

    let file;
    let closed = false;
    pdfDownload.addEventListener("click", () => {
      if (file?.pdfUrl) status.textContent = "Jei failas neatsisiuntė, pasirink „Atverti PDF“ ir išsaugok jį naršyklės meniu.";
    });
    pdfView.addEventListener("click", () => {
      if (file?.pdfUrl) status.textContent = "Jei PDF neatsivėrė, pasirink „Atsisiųsti PDF“.";
    });
    print.addEventListener("click", () => printReport(status, !!file?.pdfUrl));
    dialog.addEventListener("close", () => {
      closed = true;
      printCopy.remove();
      document.body.classList.remove("tax-export-printing");
      file?.release();
    });
    const sharing = shareFromReport ? makeButton("Dalytis") : reportSharing(fullData);
    if (shareFromReport) sharing.addEventListener("click", () => {
      dialog.addEventListener("close", shareFromReport, {once:true});
      dialog.close();
    });
    const footer = document.createElement("footer");
    footer.className = "tax-export-footer";
    footer.append(htmlActions, sharing, copy);
    dialog.append(actions, status, preview, footer);
    document.body.append(printCopy);
    show();
    document.body.classList.add("tax-export-printing");

    let revision = 0;
    async function refresh() {
      const current = ++revision;
      const data = include.checked ? fullData : {...fullData,comparison:null,institutions:null};
      const content = reportContent(data);
      preview.innerHTML = content;
      printCopy.innerHTML = content;
      textField.value = fullReportText(data);
      file?.release();
      file = undefined;
      const indices = requestedPhotoIndices(data);
      if (indices.length) {
        for (const link of [pdfDownload, pdfView, download, newTab]) {
          link.removeAttribute("href");
          link.setAttribute("aria-disabled","true");
        }
        print.disabled = true;
        status.textContent = "Ruošiami ataskaitos vaizdai…";
      }
      const photos = indices.length ? await preparePhotos(indices) : new Map();
      if (closed || current !== revision) return;
      printCopy.innerHTML = reportContent(data, photos);
      file = createReportFile(data, photos);
      download.href = file.url;
      download.download = file.filename + ".html";
      pdfDownload.download = file.filename + ".pdf";
      for (const link of [pdfDownload, pdfView]) {
        link.hidden = !file.pdfUrl;
        if (file.pdfUrl) link.href = file.pdfUrl;
        else link.removeAttribute("href");
        link.removeAttribute("aria-disabled");
      }
      newTab.href = file.url;
      download.removeAttribute("aria-disabled");
      newTab.removeAttribute("aria-disabled");
      print.disabled = false;
      status.textContent = [
        !file.pdfUrl && "PDF paruošti nepavyko. Pasirink „Spausdinti“ arba atsisiųsk HTML ataskaitą.",
        photos.size < indices.length && "Dalies iliustracijų nepavyko įkelti. Išsaugomoje ataskaitoje bus visi palyginimų skaičiai.",
      ].filter(Boolean).join(" ");
    }
    include.addEventListener("change",refresh);
    refresh();
  }

  function openShare(data, container) {
    installDialogStyles();
    const {dialog, show} = container ? {dialog:container,show:()=>{}} : makeDialog("Dalytis suvestine");
    const field = selectableText(summaryText(data), "Mokesčių suvestinės tekstas");
    const { actions, status } = makeActions();
    const copy = makeButton("Kopijuoti suvestinę");
    copy.classList.add("tax-export-primary");
    copy.addEventListener("click", () => copyText(field, status));
    actions.append(copy);
    const share = makeSummaryShare(field, status, "Dalytis per įrenginį");
    if (share) actions.append(share);
    dialog.append(
      makeParagraph("Suvestinėje pateikiamos metinės mokesčių sumos pagal jų rūšį. Tekstą gali pažymėti ir nukopijuoti."),
      field, actions, status,
    );
    show();
  }

  window.taxReport = { open, openShare };
})();
