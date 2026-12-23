"use strict";

const element = (id) => document.getElementById(id);
const form = element("tax-form");
const errorMessage = element("form-error");
const incomeMode = element("income-mode");
const wageBasis = element("wage-basis");
const wageInput = element("wages");
const wageNpd = element("wage-npd");
const wageMonthsFormat = new Intl.NumberFormat("lt-LT", { maximumFractionDigits: 1 });
const reportHelp = element("report-help");
const reportError = element("report-error");
const staleResult = element("stale-result");
const priceComparison = installPriceComparison(element("palyginimas"), () => resultCardSharing.reset());
const shoppingBasket = installBasket(() => resultCardSharing.reset());
const taxYear = currentBudget.year;
const euroWhole = new Intl.NumberFormat("lt-LT", {style: "currency", currency: "EUR", maximumFractionDigits: 0});
const roundedMoney = cents => (cents > 0 && cents < 100) ? money(cents) : euroWhole.format(cents / 100);
const calculatedParts = {
  GPM: ["Pajamų mokestis", "#1766ab"],
  "Dividendų GPM": ["Pajamų mokestis", "#1766ab"],
  "GPM ir kiti mokesčiai": ["Pagal įvestą sumą", "#1766ab"],
  PVM: ["Pirkinių kainose", "#d48713"],
  Akcizai: ["Degalams ir kitoms prekėms", "#d35245"],
  VSD: ["Socialinis draudimas", "#0c866c"],
  PSD: ["Sveikatos draudimas", "#7351ab"],
  "Darbdavio įmoka": ["Už tave moka darbdavys", "#a23b76"],
};
let exampleIncome = true;


let showFundShares = false;
let wageEntryBasis = wageBasis.value;
const wageInputs = { gross: "", net: "" };
wageInputs[wageEntryBasis] = wageInput.value;

class InvalidField extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

const fieldErrors = new Map();
let reportErrorField;

function showError(field, message) {
  throw new InvalidField(field, message);
}

function expandFieldDetails(field) {
  for (let details = field.closest("details"); details; details = details.parentElement.closest("details")) {
    // Close the other purchase before positioning the invalid input on screen.
    if (details.classList.contains("purchase-row")) purchaseEditor.expand(details);
    else details.open = true;
  }
}

function revealField(field) {
  expandFieldDetails(field);
  field.focus({ preventScroll: true });
  field.scrollIntoView({ block: "center", inline: "nearest" });
}

function markFieldError(field, message) {
  let inlineError = fieldErrors.get(field);
  if (!inlineError) {
    inlineError = document.createElement("p");
    inlineError.className = "field-error";
    inlineError.id = field.id + "-error";
    (field.closest(".field") ?? field.parentElement).append(inlineError);
    const describedBy = field.getAttribute("aria-describedby") ?? "";
    field.setAttribute("aria-describedby", (describedBy + " " + inlineError.id).trim());
    field.setAttribute("aria-invalid", "true");
    fieldErrors.set(field, inlineError);
  }
  inlineError.textContent = message;
}

function clearFieldError(field) {
  const inlineError = fieldErrors.get(field);
  if (!inlineError) return;
  inlineError.remove();
  const descriptions = (field.getAttribute("aria-describedby") ?? "").split(/\s+/)
    .filter((id) => id && id !== inlineError.id);
  if (descriptions.length) field.setAttribute("aria-describedby", descriptions.join(" "));
  else field.removeAttribute("aria-describedby");
  field.removeAttribute("aria-invalid");
  fieldErrors.delete(field);
}

function validatePurchaseInput({ target }) {
  if (!target.matches("#pirkiniai input[inputmode=decimal]") || !target.value.trim() || fieldErrors.has(target)) return;
  const shopExpenses = target.id.startsWith("vat-");
  try {
    readField(target, {
      min: shopExpenses || target.hasAttribute("data-gas-fee") ? 0 : target.hasAttribute("data-purchase-currency") && !target.hasAttribute("data-unit-price") ? 0.01 : 0.000001,
      decimals: target.hasAttribute("data-unit-price") ? 6 : shopExpenses || target.hasAttribute("data-purchase-currency") ? 2 : undefined,
    });
  } catch (error) {
    if (!(error instanceof InvalidField)) throw error;
    markFieldError(target, error.message);
  }
}

function readField(field, { required = false, integer = false, min = 0, max = 100_000_000, decimals } = {}) {
  const raw = field.value.trim();
  const label = field.labels?.[0]?.textContent.trim();
  if (!raw && !required) return null;
  if (!raw) showError(field, label ? "Užpildyk lauką „" + label + "“." : "Užpildyk pažymėtą lauką.");
  const value = parseInputNumber(raw);
  if (value === null) {
    showError(field, "Įvesk skaičių naudodamas kablelį arba tašką dešimtainėms dalims.");
  }
  const decimalPart = raw.split(/[,.]/)[1];
  if (decimals !== undefined && decimalPart?.length > decimals) {
    showError(field, "Po kablelio galima įrašyti iki " + decimals + " skaitmenų.");
  }
  if (value < min || value > max || (integer && !Number.isInteger(value))) {
    const type = integer ? "sveiką skaičių" : "skaičių";
    const boundary = (number) => number.toLocaleString("lt-LT");
    showError(field, "Įvesk " + type + " nuo " + boundary(min) + " iki " + boundary(max) + ".");
  }
  return value;
}

function readMoney(id, required = false) {
  return toCents(readField(element(id), { required, decimals: 2 }) ?? 0) / 100;
}

function readMonths(id, required = false) {
  return readField(element(id), { required, integer: true, max: 12 }) ?? 0;
}

const purchaseEditor = window.createPurchaseEditor(element("purchase-list"), element("add-purchase"), readField, showError, false, () => taxYear);
const personalResult = element("personal-result");

function renderIncomeMode() {
  element("child-relief").hidden = !["wages", "self"].includes(incomeMode.value);
  ["wages", "pension", "dividends", "self", "paid"].forEach((mode) => {
    element(mode + "-panel").hidden = incomeMode.value !== mode;
  });
  element("income-type-label").textContent = incomeMode.value === "wages" ? "Keisti pajamų rūšį" : incomeMode.selectedOptions[0].textContent + " · keisti";
  element("self-actual-panel").hidden = element("self-expense-mode").value !== "actual";
}

function changeWageBasis() {
  wageInputs[wageEntryBasis] = wageInput.value;
  wageEntryBasis = wageBasis.value;
  wageInput.value = wageInputs[wageEntryBasis];
  const net = wageEntryBasis === "net";
  element("wages-label").textContent = net ? "Atlyginimas į rankas per mėnesį" : "Atlyginimas ant popieriaus per mėnesį";
  element("wage-npd-field").hidden = !net;
  element("wage-help").textContent = net
    ? "Įvesk įprasto mėnesio sumą po mokesčių."
    : "Įvesk vidutinį mėnesio atlyginimą su premijomis.";
}

function clearReportError() {
  reportErrorField = undefined;
  if (!reportError) return;
  reportError.hidden = true;
  reportError.replaceChildren();
}

function clearErrors() {
  for (const field of fieldErrors.keys()) clearFieldError(field);
  errorMessage.hidden = true;
  errorMessage.textContent = "";
  clearReportError();
}

function showBlockedAction(field, message, action) {
  const link = document.createElement("a");
  link.href = "#" + field.id;
  link.textContent = "Pereiti prie pažymėto lauko";
  link.addEventListener("click", (event) => {
    event.preventDefault();
    revealField(field);
  });
  reportHelp.textContent = "";
  reportErrorField = field;
  reportError.replaceChildren(action + " Rasta įvesties klaida. " + message + " ", link);
  reportError.hidden = false;
  reportError.tabIndex = -1;
  reportError.focus();
}

function showInvalidCalculation({field, message}) {
  resultCardSharing.reset();
  const product = field.closest(".purchase-row")?.querySelector(".purchase-head select")?.selectedOptions[0]?.textContent;
  const label = field.labels?.[0]?.textContent.trim();
  const name = [product, message.includes("„" + label + "“") ? "" : label].filter(Boolean).join(" · ");
  const link = document.createElement("a");
  link.href = "#" + field.id;
  link.textContent = "Pataisyti";
  link.addEventListener("click", event => { event.preventDefault(); revealField(field); });
  staleResult.replaceChildren((name ? name + ". " : "") + message + " Rodoma ankstesnė suma. ", link);
  staleResult.hidden = false;
  updateLiveTotal();
  reportHelp.textContent = "Prieš peržiūrą pataisyk pažymėtą lauką.";
}

// Recalculate on the event that carries the final value. A second change on
// text-field blur would recreate the button a visitor is about to press.
const lastText = new WeakMap();
function updateFromForm({target, type}) {
  const text = target.tagName === "INPUT" && target.type !== "checkbox";
  if (!text && type === "input") return;
  if (text && type === "change" && lastText.get(target) === target.value) return;
  if (text) lastText.set(target, target.value);
  exampleIncome = false;
  element("add-purchase").hidden = !element("purchase-list").children.length;
  calculateResult({ silent: true });
}

function readChildMonths() {
  const children = readField(element("children-count"), { integer: true, max: 100 }) ?? 0;
  const partial = readField(element("children-months"), { integer: true, max: 1200 }) ?? 0;
  return children * 12 + partial;
}

function readIncome(year, mode = incomeMode.value) {
  switch (mode) {
    case "wages": {
      const annual = readMoney("wages", true) * 12;
      const higher = readMonths("disability-higher");
      const lower = readMonths("disability-lower");
      if (higher + lower > 12) {
        showError(element("disability-lower"), "Abiejų negalios kategorijų mėnesių suma negali viršyti 12.");
      }
      const isNet = wageBasis.value === "net";
      const pensionRate = element("wage-pension").checked ? 0.03 : 0;
      const npd = isNet ? wageNpd.value : null;
      const inferGross = year === 2025 ? grossWagesFromNet : grossWagesFromPayrollNet;
      const gross = isNet ? inferGross(annual, higher, lower, undefined, pensionRate, npd !== "no", year) : annual;
      const threshold = incomeTaxRules(year).firstIncomeTaxThreshold;
      if (gross > threshold && higher + lower > 0) {
        showError(higher ? element("disability-higher") : element("disability-lower"),
          "Kai taikomas didesnis NPD dėl negalios ir pajamos viršija " + money(toCents(threshold))
            + ", įvesk faktines sumas režime „Jau sumokėti mokesčiai“.");
      }
      const amounts = wageTaxes(gross, 0, higher, lower, gross, pensionRate, true, year, readChildMonths());
      const monthlyEmployer = readField(element("employer-monthly"), { decimals: 2 });
      return {
        ...amounts,
        employer: employerContribution(gross, element("employer-profile").value, monthlyEmployer, year),
        fromNet: isNet,
        enteredNet: isNet ? toCents(annual) : null,
        npd,
        gross: toCents(gross),
        caption: isNet ? "Atlyginimas · įvertis iš sumos į rankas" : "Atlyginimas · metinė prievolė",
      };
    }
    case "dividends": {
      const gross = readMoney("dividend", true);
      const amounts = wageTaxes(0, gross, 0, 0, undefined, 0, true, year);
      return { tax: amounts.dividend, vsd: 0, psd: 0, gross: toCents(gross), caption: "Dividendai · metinė GPM prievolė" };
    }
    case "pension": {
      const amount = readField(element("pension-income"), { decimals: 2 });
      const periods = element("pension-period").value === "month" ? 12 : 1;
      const pensionIncome = amount === null ? null : toCents(amount * periods);
      return { tax: 0, vsd: 0, psd: 0, pensionIncome, caption: "Pensija („Sodros“ arba valstybinė)" };
    }
    case "self": {
      const income = readMoney("self-income", true);
      const expenses = element("self-expense-mode").value === "actual" ? readMoney("self-expense", true) : null;
      const months = readMonths("self-psd-months", true);
      const carriedLoss = readMoney("self-loss");
      return {
        ...selfEmploymentTaxes(income, expenses, months, element("self-vsd-exempt").checked, carriedLoss, year, readChildMonths()),
        gross: toCents(income),
        caption: "Individuali veikla pagal pažymą · metinė prievolė",
      };
    }
    case "paid": {
      const paidByEmployer = readField(element("paid-employer"), {decimals: 2});
      return {
        employer: paidByEmployer === null ? undefined : {
          cents: toCents(paidByEmployer), estimated: false, basis: "Pagal įvestą metinę darbdavio įmokų sumą.",
        },
        tax: toCents(readMoney("paid-tax")),
        vsd: toCents(readMoney("paid-vsd")),
        psd: toCents(readMoney("paid-psd")),
        caption: "Faktinės pajamų mokesčių ir įmokų sumos",
      };
    }
    default:
      return { tax: 0, vsd: 0, psd: 0, caption: "Tik pirkinių mokesčiai" };
  }
}

let result = {
  ...readIncome(taxYear, "none"), year: taxYear,
  mode: "none", example: false, vat: 0, purchases: [], purchaseTotal: null,
};

function annualLines() {
  const lines = [];
  if (result.mode !== "none") {
    lines.push(
      {
        label: result.mode === "paid" ? "GPM ir kiti mokesčiai" : result.mode === "dividends" ? "Dividendų GPM" : "GPM",
        detail: result.mode === "paid" ? "Pagal įvestas sumas" : "Gyventojų pajamų mokestis",
        cents: result.tax,
        group: "income",
        gpm: result.mode !== "paid",
      },
    );
    if (result.mode !== "dividends") {
      lines.push(
        { label: "VSD", detail: "Valstybinis socialinis draudimas", cents: result.vsd, group: "income" },
        { label: "PSD", detail: "Privalomasis sveikatos draudimas", cents: result.psd, group: "income" },
      );
    }
  }
  if (result.hasExpenses && (!result.purchases.length || result.purchases.some(item => !item.missingPrice))) lines.push(
    { label: "PVM", detail: "Pagal įvestas prekių ir paslaugų kainas", cents: result.vat, group: "buying" },
  );
  if (result.purchases.some(item => !item.vatOnly && !item.missingExcise)) lines.push(
    {
      label: "Akcizai",
      detail: "Pagal įvestus akcizinių prekių kiekius",
      cents: result.purchases.reduce((sum, item) => sum + item.excise, 0),
      group: "buying",
    },
  );
  if (result.employer?.cents != null) {
    lines.push({ label: "Darbdavio įmoka", cents: result.employer.cents, group: "employer" });
  }
  const rank = {PVM: 1, Akcizai: 2, VSD: 3, PSD: 4, "Darbdavio įmoka": 5};
  return lines.sort((a,b) => (rank[a.label] || 0) - (rank[b.label] || 0));
}

function renderRows(container, rows, formatAmount = money) {
  container.replaceChildren(...rows.map((row) => {
    const line = document.createElement("div");
    const name = document.createElement("dt");
    const label = document.createElement("strong");
    label.textContent = row.label;
    name.append(label);
    if (row.detail) {
      const detail = document.createElement("small");
      detail.textContent = row.detail;
      name.append(detail);
    }
    const amount = document.createElement("dd");
    amount.textContent = formatAmount(row.cents);
    line.append(name, amount);
    return line;
  }));
}

function purchaseCaveats() {
  const warnings = [];
  if (!result.hasExpenses) return "Pirkinių neįvedei. PVM ir akcizai neįskaičiuoti.";
  if (result.purchases.some((item) => item.missingPrice)) warnings.push("Pirkiniams be kainos PVM neapskaičiuotas.");
  if (result.purchases.some((item) => item.missingExcise)) warnings.push("Kai kuriems pirkiniams be kiekio akcizas neapskaičiuotas.");
  if (result.purchases.some((item) => item.minCigarette)) warnings.push("Cigaretėms be kainos rodoma mažiausia akcizo suma.");
  return warnings.join(" ");
}

function renderPurchaseRow(row, data) {
  row.replaceChildren();
  if (!data) return row;
  const name = document.createElement("h3");
  name.textContent = data.name;
  const amounts = document.createElement("dl");
  amounts.className = "annual-prices";
  for (const [label, amount] of data.amounts) {
    const pair = document.createElement("div");
    const key = document.createElement("dt");
    key.textContent = label;
    const val = document.createElement("dd");
    val.textContent = amount;
    pair.append(key, val);
    amounts.append(pair);
  }
  row.append(name, amounts);
  if (data.taxes != null) {
    const difference = document.createElement("div");
    difference.className = "purchase-tax-difference";
    const total = document.createElement("strong");
    total.textContent = data.taxes;
    difference.append("Per metus už prekes ir paslaugas sumokėta mokesčių", total);
    row.append(difference);
  }
  if (data.note) {
    const explain = document.createElement("p");
    explain.className = "field-help";
    explain.textContent = data.note;
    row.append(explain);
  }
  return row;
}

let purchaseSuggestion;
function renderPurchaseSummary(caveats) {
  purchaseSuggestion = purchaseBasket(result.purchases);
  element("purchase-goods").hidden = !purchaseSuggestion;
  const ideas = element("purchase-ideas");
  ideas.replaceChildren();
  for (const {product,qty} of purchaseSuggestion?.items || []) {
    const item = document.createElement("li");
    const tile = document.createElement("div");
    tile.className = "price-photo";
    tile.dataset.sheet = comparisonSheets[Math.floor(product.photo/4)];
    tile.dataset.tile = product.photo%4;
    const label = document.createElement("strong");
    label.textContent = product.label;
    const units = document.createElement("small");
    units.textContent = basketQty(product,qty) + " × " + basketUnitPrice(product);
    item.append(tile,label,units);
    ideas.append(item);
  }
  element("purchase-summary").hidden = !result.purchases.length;
  element("purchase-results").replaceChildren(...result.purchases.map(item =>
    renderPurchaseRow(document.createElement("li"), purchaseResultRow(item))));
  renderPurchaseRow(element("purchase-total"), result.purchaseTotal);
  const warning = element("result-warning");
  warning.hidden = !result.hasExpenses || !caveats;
  warning.textContent = caveats;
}

const tabs = Array.from(document.querySelectorAll(".result-switch [role=tab]"));
const switcher = document.querySelector(".result-switch");
function selectResult(tab, focus = false) {
  for (const button of tabs) {
    const active = tab === button;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    element(button.getAttribute("aria-controls")).hidden = !active;
  }
  element("share-toggle").hidden = tab.id === "tab-basket" && shoppingBasket.active() && !element("share-basket").disabled;
  if (focus) tab.focus({preventScroll:true});
}
function chooseTab(tab) {
  selectResult(tab, true);
  const hash = {"tab-sum":"#personal-result", "tab-areas":"#asmeninis-biudzetas", "tab-basket":"#krepselis"}[tab.id];
  history.replaceState(history.state, "", hash);
  const bounds = switcher.getBoundingClientRect();
  if (bounds.top < 0 || bounds.bottom > innerHeight - 160) switcher.scrollIntoView({block:"start"});
}
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => chooseTab(tab));
  tab.addEventListener("keydown", event => {
    const to = {ArrowRight:(index+1)%tabs.length, ArrowLeft:(index+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1};
    if (!Object.hasOwn(to,event.key)) return;
    event.preventDefault();
    chooseTab(tabs[to[event.key]]);
  });
});

// A single sticky submit button stays within the form on small screens.
const live = element("live-total");
function updateLiveTotal() {
  const valid = staleResult.hidden;
  live.classList.toggle("invalid", !valid);
  element("live-preview").hidden = personalResult.hidden && valid;
  element("live-heading").textContent = valid
    ? (result.employer?.cents != null ? "Tavo ir darbdavio mokesčiai bei įmokos" : "Mokesčiai ir įmokos")
    : "Patikrink įvestus duomenis";
  element("live-value").textContent = valid ? element("total-amount").textContent + " per metus" : "Įvesties klaida";
  element("live-action").textContent = valid ? "Rodyti rezultatus" : "Pataisyti";
}

function openLinkedSection() {
  const anchors = {
    "#simtas": "skaiciuokle", "#islaidos": "skaiciuokle", "#spending-overview": "skaiciuokle", "#spending-heading": "skaiciuokle",
    "#spending-list": "skaiciuokle", "#spending-overview-tab": "skaiciuokle", "#spending-insurance-tab": "contributions",
  };
  const id = anchors[location.hash];
  const target = element(id || location.hash.slice(1));
  if (!target) return;
  if (target === personalResult) selectResult(element("tab-sum"));
  const panel = target.closest('[role="tabpanel"]');
  if (panel && !personalResult.hidden) {
    selectResult(element(panel.getAttribute("aria-labelledby")));
    if (location.hash === "#krepselis") shoppingBasket.show();
    if (["#asmeninis-biudzetas","#krepselis","#palyginimas"].includes(location.hash)) {
      switcher.scrollIntoView({block:"start"});
      return;
    }
    target.scrollIntoView({block:"start"});
  }
  if (target.matches("details")) target.open = true;
  expandFieldDetails(target);
  if (target.closest("#metodika")) target.scrollIntoView({block:"start"});
  if (id) {
    const url = new URL(location.href);
    for (const key of ["area-a", "area-b", "budget"]) url.searchParams.delete(key);
    url.hash = id;
    history.replaceState(history.state, "", url);
    target.scrollIntoView({ block: "start" });
  }
}

function annualTotals() {
  const lines = annualLines();
  const total = lines.reduce((sum, line) => sum + line.cents, 0);
  const gpmLines = lines.filter((line) => line.gpm);
  const gpm = gpmLines.length ? gpmLines.reduce((sum, line) => sum + line.cents, 0) : null;
  const vsd = lines.find((line) => line.label === "VSD")?.cents ?? 0;
  const psd = lines.find((line) => line.label === "PSD")?.cents ?? 0;
  const excise = lines.find(line => line.label === "Akcizai")?.cents ?? 0;
  const employer = lines.find(line => line.group === "employer")?.cents ?? 0;
  return { lines, total, gpm, vsd, psd, excise, employer, manual: result.mode === "paid" };
}

const breakdownPercentage = new Intl.NumberFormat("lt-LT", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

function breakdownRowDetail(row) {
  return row.share === undefined ? row.detail : breakdownPercentage.format(row.share) + " GPM";
}

function renderIncomeBreakdown({ total, gpm, vsd, psd }) {
  const funds = buildInsuranceBreakdown({ mode: result.mode, vsd, psd, fixed: showFundShares, year: result.year });
  const reference = funds[0].reference;
  const incomeTax = buildGpmBreakdown(reference ? null : gpm, result.year);
  if (!reference && gpm === null) {
    incomeTax.note = "GPM įvestas kartu su kitais mokesčiais. Čia pateikiamos bendros GPM proporcijos. " + incomeTax.note;
  }
  const intro = element("contrib-intro");
  const basisButton = element("insurance-basis");
  basisButton.hidden = result.mode === "none";
  basisButton.textContent = reference ? "Rodyti mano sumas" : "Rodyti bendras proporcijas";
  element("contrib-heading").textContent = reference ? "Bendros GPM, VSD ir PSD proporcijos" : "GPM, VSD ir PSD dalis bendroje sumoje";
  if (reference) {
    intro.textContent = "GPM paskirstymą vertiname pagal " + result.year + " m. biudžeto tvarką. VSD ir PSD skaičiavimo šaltiniai pateikti prie kiekvienos įmokos.";
  } else {
    const amount = document.createElement("strong");
    amount.textContent = money(total);
    intro.replaceChildren("Į bendrą metinę sumą (", amount, ") įtrauktos ir čia parodytos įmokos.");
  }
  for (const item of [incomeTax, ...funds]) {
    const id = item.id + "-purpose";
    element(id).hidden = result.mode === "dividends" && item.id !== "gpm" && !reference;
    element(id + "-amount").textContent = item.reference ? "" : money(item.total);
    const formatAmount = item.reference ? (part) => breakdownPercentage.format(part / item.total) : money;
    const rows = item.reference ? item.rows : item.rows.map((row) => ({ ...row, detail: breakdownRowDetail(row) }));
    renderRows(element(id + "-rows"), rows, formatAmount);
    if (item.note) element(id + "-note").textContent = item.note;
    const source = element(id + "-source");
    source.textContent = item.sourceName;
    source.href = item.sourceUrl;
  }
}

function isEstimatedIncome() {
  return ["wages", "dividends", "self"].includes(result.mode);
}

const pensionTaxNote = "Nuo šios pensijos GPM, VSD ir PSD neskaičiuojami. Pirkinių ir paslaugų mokesčiai skaičiuojami pagal įvestas išlaidas.";

function pensionNote() {
  return (result.pensionIncome === null ? "" : "Metinė pensijos suma – " + money(result.pensionIncome) + ". ") + pensionTaxNote;
}

function wageEstimate() {
  if (!result.fromNet) return "";
  const basis = {
    no: "Perskaičiuojant laikoma, kad darbdavys NPD netaikė. Metinei prievolei vertinamas priklausantis NPD.",
    yes: "Perskaičiavimui naudojamas metinis NPD.",
    unknown: "Perskaičiuojant daroma prielaida, kad taikytas metinis NPD.",
  };
  return "Įvertintas metinis atlyginimas ant popieriaus – " + money(result.gross) + ". " + basis[result.npd]
    + (result.pension ? " II pakopos įmoka (" + money(result.pension) + ") panaudota perskaičiavimui." : "")
    + (result.year >= 2026 && result.gross > toCents(incomeTaxRules(result.year).firstIncomeTaxThreshold)
      ? " Įvertis remiasi tolygiu atlyginimu. Jei prašei darbdavio GPM tarifą taikyti pagal sukauptas pajamas, naudok sumą ant popieriaus." : "");
}

function wageEquivalent(total) {
  const months = result.mode === "wages" ? wageTaxMonths(total, result.enteredNet ?? result.net) : null;
  if (months === null) return null;
  const value = months > 0 && months < 0.05 ? "Mažiau nei 0,1" : wageMonthsFormat.format(months);
  return { months, label: value + " mėn." };
}

function employerContext() {
  if (!result.employer) return "";
  return result.employer.cents == null ? "Darbdavio įmoka neįskaičiuota." : "Darbdavio įmoka įskaičiuota į bendrą sumą.";
}

function renderAnnualIncome() {
  const childResult = element("child-result");
  childResult.hidden = result.childSaving == null;
  childResult.textContent = result.childSaving == null ? "" : result.childSaving
    ? "Metinis GPM sumažėja " + money(result.childSaving) + "."
    : "Apskaičiuotas GPM jau lygus nuliui.";
  const before = result.pensionIncome ?? result.gross ?? null;
  const wages = result.mode === "wages";
  element("salary-card").hidden = !wages;
  element("employer-detail").hidden = !wages;

  if (wages) {
    element("salary-net").textContent = roundedMoney(result.net);
    element("salary-employer-basis").textContent = result.employer.cents == null
      ? employerContext() + " " + result.employer.basis
      : result.employer.basis + " Iš atlyginimo į rankas šios įmokos neatimame.";
    element("salary-saving").hidden = !result.pension;
    element("salary-saving").querySelector("strong").textContent = money(result.pension);
    const entered = element("salary-entered");
    entered.hidden = !result.fromNet || result.enteredNet === result.net;
    if (!entered.hidden) entered.textContent = "Pagal mėnesio algą į rankas per metus gauni " + money(result.enteredNet) +
      (result.childSaving ? ". Į metinę sumą po perskaičiavimo įtraukta " + money(result.childSaving) + " GPM lengvata už vaikus." : ". Po metinio GPM perskaičiavimo suma gali skirtis.");
  }
  element("salary-employer-basis").hidden = !wages;
  element("annual-income").hidden = before === null || wages;
  if (before === null || wages) return;

  const after = before - result.tax - result.vsd - result.psd;
  let note = "";
  if (result.mode === "self") {
    note = "Abi sumos pateiktos prieš veiklos išlaidas. Skirtumą sudaro GPM, VSD ir PSD.";
  } else if (result.mode === "dividends") {
    note = "Atskaičiuotas dividendų GPM.";
  }

  element("annual-income-before").textContent = money(before);
  element("annual-income-after").textContent = money(after);
  const incomeNote = element("annual-income-note");
  incomeNote.textContent = note;
  incomeNote.hidden = !note;
}

function resultYearContext() {
  const scope = result.mode === "none" ? "Tik įvesti pirkiniai." : !result.hasExpenses ? "Tik pajamos." : "Pagal įvestas pajamas ir pirkinius.";
  return [scope, employerContext(),
    "Preliminarus " + result.year + " m. skaičiavimas. Mėnesio sumas dauginame iš 12. Paskirstymas pagal 2026 m. gruodžio 22 d. Seimo priimtą 2027–2029 m. biudžetą ir 2027 m. planų įverčius."].filter(Boolean).join(" ");
}

function renderChart(lines, total) {
  let start = 0;
  const slices = [];
  const rows = lines.map(line => {
    const [explanation, color] = calculatedParts[line.label];
    const end = start + (total ? 100 * line.cents / total : 0);
    if (end > start) slices.push(color + " " + start + "% " + end + "%");
    start = end;
    const row = document.createElement("div");
    row.style.setProperty("--key", color);
    const label = document.createElement("dt");
    const code = document.createElement("strong");
    code.textContent = line.label;
    const note = document.createElement("small");
    note.textContent = explanation;
    label.append(code, note);
    const value = document.createElement("dd");
    value.textContent = roundedMoney(line.cents);
    value.title = money(line.cents);
    value.setAttribute("aria-label", value.title);
    row.append(label, value);
    return row;
  });
  element("tax-list").replaceChildren(...rows);
  element("tax-ring").setAttribute("aria-hidden", "true");
  element("tax-ring").style.setProperty("--stack", slices.length ? "linear-gradient(to right, " + slices.join(", ") + ")" : "#dce6e3");
  element("tax-ring").style.background = slices.length ? "conic-gradient(" + slices.join(", ") + ")" : "#dce6e3";
}
function lineIcon(path) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class","line-icon");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  const shape = document.createElementNS(ns,"path");
  shape.setAttribute("d",path);
  svg.append(shape);
  return svg;
}

const areaIcons = {
  GF01:["M2 9l10-6 10 6zM5 12v5m5-5v5m4-5v5m5-5v5M3 21h18","#476381"],
  GF02:["M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-6","#91563a"],
  GF03:["M12 3v18m-5 0h10M4 7l16-2M5 7l-3 8a4 4 0 0 0 6 0zm14-2-3 8a4 4 0 0 0 6 0zM2 15h6m8-2h6","#585d91"],
  GF04:["M4 20v-6h4v6zM10 20V9h4v11zM16 20V4h4v16z","#ac6917"],
  GF05:["M4 21l12-12M6 17c-4-6 0-11 5-12l10-2-2 10c-1 6-7 9-13 4z","#43814b"],
  GF06:["M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7","#846245"],
  GF07:["M3 12V6q0-3 3-3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3zM12 7v10M7 12h10","#b44260"],
  GF08:["M8 16V5l12-2v12M8 9l12-2M8 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0","#8c5490"],
  GF09:["M1 9l11-5 11 5-11 5zM6 12v5q6 5 12 0v-5M22 10v6","#087364"],
  GF10:["M12 21 3.8 12.5C-2 5 7 0 12 7c5-7 14-2 8.2 5.5z","#3666ae"],
};
element("show-areas").addEventListener("click", event => {
  const button = event.currentTarget;
  const expanded = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(expanded));
  button.textContent = expanded ? "Rodyti 5 didžiausias sritis" : "Rodyti visas sritis";
  Array.from(element("allocation-rows").children).slice(5).forEach(row => row.hidden = !expanded);
  if (!expanded) element("tab-areas").scrollIntoView({block:"start"});
});

function renderAllocation(totals) {
  const data = personalBudget(totals);
  element("budget-period").textContent = data.period;
  const funds = data.insuranceCents + data.employerCents;
  element("budget-taxes").textContent = money(data.taxes);
  element("budget-contributions").textContent = money(funds);
  element("fund-label").textContent = data.employerCents ? "Draudimo ir darbdavio įmokos" : "Draudimo įmokos";
  element("allocation-basis").textContent = data.taxes
    ? "Kaip pagal biudžetų planus pasiskirsto " + money(data.taxes) + "?"
    : "Paskirstomų mokesčių pagal pateiktus duomenis nėra.";
  element("allocation-insurance").textContent = data.insurance || "";
  element("allocation-insurance").hidden = !(data.employerCents && data.insuranceCents);
  element("allocation-method").textContent = data.method;
  element("allocation-source").href = data.url;
  element("municipal-source").href = data.municipalUrl;
  element("budget-branches").textContent = "Valstybės dalis – " + money(data.state) + ", savivaldybių – " + money(data.municipal) + ".";
  const rates = defenceFundRates[currentBudget.year];
  const fundSources = [];
  if (totals.gpm) fundSources.push(rates.gpmRate / 10 + " % GPM");
  if (totals.excise) fundSources.push((rates.exciseRate / 10).toLocaleString("lt-LT") + " % akcizų");
  element("defence-amount").textContent = "Gynybos fondo dalis (" + fundSources.join(" ir ") + ") sudarytų apie " + money(data.defence) + ". Ši suma jau įskaičiuota. Fondo pajamos ir visos gynybos išlaidos skiriasi.";
  element("defence-amount").hidden = !(totals.gpm || totals.excise);
  const max = data.areas[0].cents;
  const list = element("allocation-rows");
  list.hidden = !max;
  element("show-areas").hidden = !max || data.areas.length <= 5;
  list.replaceChildren(...data.areas.map((area, index) => {
    const row = document.createElement("div");
    const label = document.createElement("dt");
    const [icon,color] = areaIcons[area.id];
    row.style.setProperty("--area", color);
    row.hidden = index >= 5 && element("show-areas").getAttribute("aria-expanded") !== "true";
    label.append(lineIcon(icon), area.label);
    const value = document.createElement("dd");
    value.textContent = roundedMoney(area.cents);
    value.title = money(area.cents);
    value.setAttribute("aria-label", value.title);
    const rail = document.createElement("span");
    rail.setAttribute("aria-hidden", "true");
    rail.style.setProperty("--size", (max ? 100 * area.cents / max : 0) + "%");
    row.append(label, value, rail);
    return row;
  }));
}

function renderResult(announce = false) {
  const totals = annualTotals();
  const { lines, total, gpm, vsd, psd } = totals;
  const caveats = purchaseCaveats();
  const automatic = isEstimatedIncome();
  element("result-heading").textContent = result.mode === "none" ? "Pirkinių mokesčiai per metus"
    : result.employer?.cents != null ? "Tavo ir darbdavio mokesčiai bei įmokos per metus"
    : !result.hasExpenses ? "Pajamų mokesčiai ir įmokos per metus" : "Mokesčiai ir įmokos per metus";
  element("total-amount").textContent = "≈ " + roundedMoney(total);
  element("total-amount").title = money(total);
  element("purchase-nudge").hidden = result.hasExpenses;
  renderChart(lines, total);
  renderAnnualIncome();
  renderAllocation(totals);
  const equivalent = wageEquivalent(total);
  element("wage-equivalent").hidden = equivalent === null;
  if (equivalent) element("wage-equivalent-value").textContent = equivalent.label;
  const ringLabel = element("ring-label");
  ringLabel.textContent = equivalent?.label ?? "€";
  ringLabel.hidden = !!equivalent && equivalent.label.length > 10;
  updateLiveTotal();
  const baseDetails = element("tax-bases");
  baseDetails.hidden = !result.bases?.length;
  renderRows(element("tax-base-rows"), (result.bases ?? []).map(([label, cents]) => ({ label, cents })));
  element("tax-bases-note").textContent = result.mode === "self"
    ? "Kai taikomas GPM kreditas, jis suapvalinamas atskirai iki centų."
    : "Kai taikomi keli GPM tarifai, šiame modelyje metinis NPD priskiriamas proporcingai.";
  element("wage-estimate").textContent = wageEstimate();
  element("wage-estimate").hidden = !result.fromNet;
  element("amount-kind").textContent = result.mode === "pension" ? pensionTaxNote : automatic
    ? "Tai visų metų įvertis, o ne papildoma mokėtina suma. Tikroji suma gali skirtis."
    : "Suvestinė pagal įvestas sumas ir apskaičiuotus pirkinių mokesčius.";
  if (element("result-period-label")) element("result-period-label").textContent = result.year + " m.";
  if (element("result-year-context")) element("result-year-context").textContent = resultYearContext();
  element("daily-label").textContent = result.mode === "none" ? "Pirkinių mokesčiai per dieną" : "Mokesčiai ir įmokos per dieną";
  element("daily-amount").textContent = "≈ " + money(Math.round(total / 365));
  renderPurchaseSummary(caveats);
  const comparisonCaveats = element("comparison-caveats");
  comparisonCaveats.textContent = caveats;
  comparisonCaveats.hidden = !caveats || !result.hasExpenses;

  const comparison = {total, employer: totals.employer, includesEmployer: result.employer?.cents != null,
    employerMissing: result.employer?.cents === null, example: !!result.example, purchases: result.purchases};
  priceComparison.update(comparison, announce);
  shoppingBasket.update(comparison);
  renderIncomeBreakdown({ total, gpm, vsd, psd });
  if (announce) {
    element("result-announcement").textContent = "Apskaičiuota suma " + money(total) + " per metus.";
  }
}

function renderInstitutions() {
  const list = element("institution-budgets");
  if (!list) return;
  element("institution-method").textContent = institutionBudgetYear + " m. įverčius dalijame iš " + institutionBudgetPopulation.toLocaleString("lt-LT") + " Lietuvos gyventojų (" + institutionPopulationDate + ", išankstiniai duomenys). Tai šalies vidurkiai. Jų prie tavo mokesčių nepridedame.";
  for (const item of institutionBudgetRows()) {
    const row = document.createElement("li");
    row.className = "institution-budget";
    const heading = document.createElement("h3");
    heading.textContent = item.name;
    const annual = document.createElement("p");
    annual.className = "institution-budget-annual";
    const value = document.createElement("strong");
    value.textContent = "≈ " + item.annual;
    annual.append(value, " per metus vienam gyventojui");
    const used = document.createElement("p");
    used.className = "institution-budget-total";
    used.textContent = "Įvertis – " + item.used;
    const source = document.createElement("a");
    source.href = item.url;
    source.textContent = item.source;
    row.append(heading, annual);
    const ref = document.createElement("p");
    ref.append(item.name + " · ", used.textContent + " · ", source);
    element("institution-references").append(ref);
    list.append(row);
  }
}

function reportData(includePurchases) {
  const totals = annualTotals();
  const { lines, total } = totals;
  const budget = includePurchases ? personalBudget(totals) : null;
  const extended = includePurchases;
  const notes = [
    isEstimatedIncome() ? "Tai metinis įvertis, o ne papildoma mokėtina suma." : "Suvestinė pagal įvestas sumas ir pirkinius.",
  ];
  if (includePurchases && result.fromNet) notes.push(wageEstimate());
  if (includePurchases && result.employer) notes.push(result.employer.basis);
  if (result.mode === "pension") notes.push(includePurchases ? pensionNote() : pensionTaxNote);
  return {
    year: result.year,
    yearContext: resultYearContext(),
    wageEquivalent: includePurchases ? wageEquivalent(total)?.label : undefined,
    wageBasis: "į rankas",
    example: !!result.example,
    mode: result.caption,
    total: money(total),
    includesEmployer: result.employer?.cents != null,
    annualIncome: includePurchases && result.mode === "wages" ? [
      ["Atlyginimas ant popieriaus", money(result.gross)],
      ["Atlyginimas į rankas po metinio perskaičiavimo", money(result.net)],
    ] : [],
    budget: budget ? { ...budget, rows: budget.areas.map(area => [area.label, money(area.cents)]) } : null,
    comparison: extended ? priceComparison.reportRows(total) : null,
    purchases: includePurchases ? result.purchases.map(purchaseResultRow) : [],
    purchaseTotal: includePurchases ? result.purchaseTotal : null,
    rows: lines.map((line) => [line.label, money(line.cents)]),
    institutions: extended ? {
      year: institutionBudgetYear, planned: true, populationDate: institutionPopulationDate,
      population: institutionBudgetPopulation.toLocaleString("lt-LT"),
      rows: institutionBudgetRows(),
    } : null,
    notes,
    caveats: purchaseCaveats(),
    url: publicCalculatorUrl,
  };
}

element("edit-employer").addEventListener("click", (event) => {
  event.preventDefault();
  revealField(element("employer-profile"));
});
element("edit-purchases").addEventListener("click", () => element("vat-standard").focus());
document.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", () => {
  purchaseEditor.add(button.dataset.add, button);
}));
const splitHome = element("split-home");
function applyHomeMode() {
  element("home-field").hidden = !splitHome.checked;
  element("standard-label").textContent = splitHome.checked ? "Kasdieniai pirkiniai per mėnesį" : "Pirkiniai ir namų sąskaitos per mėnesį";
}
splitHome.addEventListener("change", () => {
  const home = element("vat-home"), daily = element("vat-standard");
  if (!splitHome.checked && home.value.trim()) {
    const a = parseInputNumber(daily.value || "0"), b = parseInputNumber(home.value);
    if (a === null || b === null || fieldErrors.has(home) || fieldErrors.has(daily)) {
      splitHome.checked = true;
      return;
    }
    daily.value = ((toCents(a) + toCents(b)) / 100).toFixed(2).replace(".", ",");
    home.value = "";
  }
  applyHomeMode();
});
element("clear-values").addEventListener("click", () => {
  clearErrors();
  form.reset();
  element("child-result").hidden = true;
  staleResult.hidden = true;
  for (const input of form.querySelectorAll("input:not([type=checkbox])")) input.value = input.defaultValue && input.id !== "wages" ? input.defaultValue : "";
  purchaseEditor.clear();
  priceComparison.clearSelection();
  shoppingBasket.clear();
  wageInputs.net = wageInputs.gross = "";
  wageEntryBasis = "net";
  exampleIncome = false;
  changeWageBasis();
  applyHomeMode();
  renderIncomeMode();
  resultCardSharing.reset();
  element("add-purchase").hidden = true;
  element("results-more").hidden = personalResult.hidden = true;
  for (const section of document.querySelectorAll(".current-calculation")) section.hidden = true;
  element("custom-name").value = element("custom-price").value = "";
  element("custom-unit").selectedIndex = 0;
  selectResult(element("tab-sum"));
  updateLiveTotal();
  if (element("more-prices").getAttribute("aria-expanded") === "true") element("more-prices").click();
  result = { mode: "none", purchases: [], purchaseTotal: null, year: taxYear, hasExpenses: false, example: false, vat: 0 };
  renderPurchaseSummary("");
  element("purchase-detail").open = false;
  if (element("show-areas").getAttribute("aria-expanded") === "true") element("show-areas").click();
  form.querySelectorAll("details").forEach(control => { control.open = false; });
  wageInput.focus();
});
incomeMode.addEventListener("change", renderIncomeMode);
wageBasis.addEventListener("change", changeWageBasis);
element("self-expense-mode").addEventListener("change", renderIncomeMode);
form.addEventListener("input", updateFromForm);
form.addEventListener("change", updateFromForm);
form.addEventListener("focusout", validatePurchaseInput);

element("insurance-basis").addEventListener("click", () => {
  showFundShares = !showFundShares;
  renderIncomeBreakdown(annualTotals());
});

function calculateResult({ scroll = false, blockedAction = "", silent = false } = {}) {
  clearErrors();
  try {
    const year = taxYear;
    const purchases = purchaseEditor.read({skipUnused:true});
    const daily = toCents(readMoney("vat-standard") * purchaseMonthsPerYear);
    const included = purchases.filter(item => item.includedInDaily);
    const remainder = daily - included.reduce((sum, item) => sum + item.price, 0);
    if (remainder < 0) showError(element("vat-standard"), "Atskirų prekių, pažymėtų kaip jau įtrauktos, kaina viršija kasdienių pirkinių sumą.");
    // Allocate cents within a shared receipt so separately rounded rows still reproduce its VAT.
    let dailyBalance = daily;
    for (const item of included) {
      const remaining = dailyBalance - item.price;
      item.vat = vatInPrice(dailyBalance / 100, 21) - vatInPrice(remaining / 100, 21);
      if (item.netPrice !== null) item.netPrice = item.price - item.vat - item.excise;
      dailyBalance = remaining;
    }
    const groups = [
      [splitHome.checked ? "Kasdieniai pirkiniai" : "Pirkiniai ir namų sąskaitos", remainder, 21],
      ["Namų sąskaitos", splitHome.checked ? toCents(readMoney("vat-home") * purchaseMonthsPerYear) : 0, 21],
      ...[12, 5].map(rate => ["Pirkiniai su " + rate + " % PVM", toCents(readMoney("vat-" + rate) * purchaseMonthsPerYear), rate]),
    ];
    for (const [name, price, rate] of groups) {
      if (!price) continue;
      const vat = vatInPrice(price / 100, rate);
      purchases.push({ name, price, vat, excise: 0, vatOnly: true, netPrice: price - vat });
    }
    const mode = incomeMode.value === "wages" && !wageInput.value.trim() && purchases.length ? "none" : incomeMode.value;
    if (mode === "paid" && !["paid-tax", "paid-vsd", "paid-psd", "paid-employer"].some(id => element(id).value.trim())) {
      showError(element("paid-tax"), "Įrašyk bent vieną faktiškai sumokėtą sumą.");
    }
    if (mode === "pension" && !element("pension-income").value.trim() && !purchases.length) {
      showError(element("pension-income"), "Įrašyk pensiją arba mėnesio išlaidas.");
    }
    const income = readIncome(year, mode);
    const vat = purchases.reduce((sum, item) => sum + item.vat, 0);
    const hasExpenses = purchases.length > 0 || ["vat-standard","vat-home","vat-12","vat-5"].some(id => element(id).value.trim());
    result = { ...income, year, mode, purchases, purchaseTotal: purchaseTotalRow(purchases), hasExpenses, vat,
      example: mode === "wages" && exampleIncome && wageInput.value === "1100" };
    element("results-more").hidden = false;
    for (const section of document.querySelectorAll(".current-calculation")) section.hidden = false;
    personalResult.hidden = false;
    element("palyginimas").hidden = false;
    resultCardSharing.reset();
    staleResult.hidden = true;
    showFundShares = false;
    renderResult(!silent);
    reportHelp.textContent = "";
    if (scroll) {
      chooseTab(element("tab-sum"));
      const heading = element("result-heading");
      heading.focus({ preventScroll: true });
      heading.closest(".result-card").scrollIntoView({ block: "start" });
    }
    return true;
  } catch (error) {
    if (!(error instanceof InvalidField)) throw error;
    element("child-result").hidden = true;
    markFieldError(error.field, error.message);
    showInvalidCalculation(error);
    if (silent) return false;
    errorMessage.textContent = "Nepavyko apskaičiuoti. " + error.message;
    errorMessage.hidden = false;
    if (blockedAction && reportError) {
      expandFieldDetails(error.field);
      showBlockedAction(error.field, error.message, blockedAction);
    } else {
      revealField(error.field);
    }
    return false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  calculateResult({ scroll: true });
});

const shareDialog = element("sharing-options");
const shareKind = element("share-kind");
function showShareView() {
  resultCardSharing.reset();
  const kind = shareKind.value;
  element("dalintis").hidden = kind !== "link";
  const summary = element("share-summary");
  summary.replaceChildren();
  summary.hidden = kind !== "summary";
  element("site-share-status").textContent = "";
  element("site-link-field").hidden = true;
  if (kind === "summary") window.taxReport.openShare(reportData(false), summary);
  else if (kind !== "link") resultCardSharing.preview(kind);
  shareDialog.scrollTop = 0;
}
function chooseShare(kind) {
  if (!staleResult.hidden && !calculateResult({blockedAction:"Prieš dalydamasis pataisyk duomenis."})) return;
  const enabled = {
    link:true, summary:true, purchases:!!purchaseSuggestion, basket:!!shoppingBasket.snapshot(),
    individual:!element("share-choices").hidden,
  };
  for (const option of shareKind.options) option.hidden = option.disabled = !enabled[option.value];
  shareKind.value = enabled[kind] ? kind : "link";
  shareDialog.showModal();
  showShareView();
}
shareKind.addEventListener("change", showShareView);
shareDialog.addEventListener("close", () => {
  resultCardSharing.reset();
  element("share-summary").replaceChildren();
});
element("close-sharing").addEventListener("click", () => shareDialog.close());
element("edit-basket").addEventListener("click", () => {
  shareDialog.close();
  chooseTab(element("tab-basket"));
  shoppingBasket.edit();
});
shareDialog.querySelector(".try-calculator").addEventListener("click", () => shareDialog.close());
element("share-toggle").addEventListener("click", () => chooseShare("link"));
element("share-purchases").addEventListener("click", () => chooseShare("purchases"));
element("view-report").addEventListener("click", () => {
  if (staleResult.hidden || calculateResult({blockedAction:"Ataskaita neatidaryta."})) {
    window.taxReport.open(reportData(true), () => chooseShare("summary"));
  }
});

const resultCardSharing = installResultCardSharing(kind => {
  if (!staleResult.hidden) return null;
  if (kind === "purchases") {
    if (!purchaseSuggestion) return null;
    return {
      year:result.year, purchasesOnly:true, url:publicCalculatorUrl, basket:basketSnapshot(purchaseSuggestion),
      basketUrl:sharedBasketUrl(publicCalculatorUrl,purchaseSuggestion,result.year,false,8,0),
    };
  }
  const { total } = annualTotals();
  const warnings = (result.employer?.cents === null ? 1 : 0) |
    (!result.hasExpenses ? 2 : result.purchases.some(item => item.missingPrice || item.missingExcise) ? 4 : 0);
  return {
    year:result.year, example:!!result.example, includesEmployer:result.employer?.cents != null,
    comparison:kind === "individual" ? priceComparison.selectedRows(total) : null,
    basket:kind === "basket" ? shoppingBasket.snapshot() : null,
    caveats:basketWarnings(warnings), url:publicCalculatorUrl,
    basketUrl:kind === "basket" ? shoppingBasket.link(publicCalculatorUrl,result.year,result.example,warnings,0) : "",
  };
}, chooseShare);

for (const link of document.querySelectorAll('a[href="#krepselis"], a[href="#asmeninis-biudzetas"]')) {
  link.addEventListener("click", event => {
    event.preventDefault();
    if (personalResult.hidden && !calculateResult()) return;
    history.pushState(history.state, "", link.hash);
    openLinkedSection();
  });
}
installPublicLinkSharing();
renderIncomeMode();
renderInstitutions();
window.renderPurchaseMethods(taxYear, element("product-method-list"), element("gas-method-rates"));
for (const link of document.querySelectorAll('a[href="#metodika"], a[href="#tavo-skaiciavimas"]')) {
  link.addEventListener("click", () => expandFieldDetails(element(link.hash.slice(1))));
}
for (const [date, , , , slug] of fuelWeek) {
  const link = document.createElement("a");
  link.href = "https://www.ena.lt/Naujiena/" + slug + "/";
  link.textContent = "LEA · " + date;
  element("fuel-sources").append(link);
}
calculateResult();
openLinkedSection();
window.addEventListener("hashchange", openLinkedSection);
