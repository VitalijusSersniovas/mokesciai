"use strict";

// An exported report opens in a new tab. Keep the amounts needed for the
// budget split and the two displayed fuel prices, never the salary or receipts.
const reportModes = ["wages","paid","self","dividends","none","pension"];
function reportBasketFragment(result, totals) {
  const prices = pricedComparisons(result.comparisonFuel ?? result.purchases);
  const fuel = id => Math.round(prices.find(p => p.id === id).cents * 100);
  const flags = Number(result.example) | Number(result.hasExpenses) * 2 |
    (result.employer?.cents != null ? 4 : result.employer?.cents === null ? 8 : 0) |
    (prices[0].id === "petrol" ? 16 : 0) |
    (result.partial || result.purchases.some(item => item.missingPrice || item.missingExcise) ? 32 : 0);
  return "#mano-krepselis/" + [result.year,reportModes.indexOf(result.mode),flags,totals.total,
    result.tax,totals.vsd,totals.psd,totals.employer,result.vat,totals.excise,fuel("diesel"),fuel("petrol")].join("/");
}

function readReportBasket(hash, expectedYear) {
  if (!/^#mano-krepselis(?:\/\d{1,15}){12}$/.test(hash)) return null;
  const [year,index,flags,total,tax,vsd,psd,employer,vat,excise,diesel,petrol] = hash.split("/").slice(1).map(Number);
  const mode = reportModes[index];
  if (year !== expectedYear || !mode || flags > 63 || (flags & 12) === 12 ||
      !total || total !== tax+vsd+psd+employer+vat+excise || !diesel || !petrol ||
      (employer && !(flags & 4)) || (!(flags & 2) && (vat || excise)) ||
      (["none","pension"].includes(mode) && (tax || vsd || psd || (flags & 12))) ||
      (mode === "dividends" && (vsd || psd))) return null;
  const comparisonFuel = [{key:"diesel",unitCost:diesel/10000,quantity:1},{key:"petrol",unitCost:petrol/10000,quantity:1}];
  if (flags & 16) comparisonFuel.reverse();
  return {year,mode,example:!!(flags & 1),hasExpenses:!!(flags & 2),partial:!!(flags & 32),
    tax,vsd,psd,vat,reportExcise:excise,purchases:[],comparisonFuel,fromReport:true,
    caption:"Metinės sumos iš ataskaitos",employer:flags & 4 ? {cents:employer} : flags & 8 ? {cents:null} : undefined};
}

// The fragment is a public, portable snapshot. Only copy values printed on
// the card and the version flags used to render them. No original form fields.
function sharedBasketUrl(base, summary, year, example, caveats, voice) {
  if (!summary?.items.length || summary.left < 0 || summary.items.length > 100) return "";
  const rows = summary.items.map(({product:p, qty}) => {
    const price = Math.round(p.cents * 100);
    return p.custom ? ["+", qty, price, p.label, p.photo ?? null] : [p.id, qty, price];
  });
  const data = [year, summary.total, summary.includesEmployer ? summary.employer : null,
    Number(example), caveats, voice, rows];
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  if (bytes.length > 10500) return "";
  const token = btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, "");
  return new URL("krepselis.html#v1." + token, base).href;
}

function readSharedBasket(hash) {
  if (hash.length > 14004 || !/^#v1\.[a-zA-Z0-9_-]+$/.test(hash)) return null;
  try {
    const binary = atob(hash.slice(4).replaceAll("-","+").replaceAll("_","/"));
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    const [year,total,employer,example,warnings,voice,rows] = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
    const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
    if (!integer(year,2026,2099) || !integer(total,1,Number.MAX_SAFE_INTEGER)
        || (employer !== null && !integer(employer,0,total))
        || !integer(example,0,1) || !integer(warnings,0,8) || !integer(voice,0,2)
        || (warnings === 8 && employer !== null) || !Array.isArray(rows) || !rows.length || rows.length > 100) return null;
    const known = new Map(referencePrices.map(p=>[p.id,p]));
    const catalog = new Map(), quantities = new Map();
    for (const row of rows) {
      if (!Array.isArray(row)) return null;
      const [id, qty, price, name, photo] = row;
      if (typeof qty !== "number" || !integer(qty * basketScale({id}),1,Number.MAX_SAFE_INTEGER) || !integer(price,1,Number.MAX_SAFE_INTEGER)) return null;
      let p;
      if (id === "+") {
        if (row.length !== 5 || typeof name !== "string" || !name.trim() || name.length > 60 ||
            /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name) ||
            price % 100 || price > 100_000_000_000 ||
            (photo !== null && !referencePrices.some(p=>p.photo===photo))) return null;
        p = {label:name, photo, custom:true, unit:"vnt."};
      } else {
        if (row.length !== 3) return null;
        if (id === "tankP" || id === "tankD") {
          const fuel = known.get(id === "tankP" ? "petrol" : "diesel");
          p = {...fuel, tank:true, label:fuel.label + " · 50 l bakas"};
        } else p = known.get(id);
        if (!p) return null;
      }
      const key = catalog.size;
      catalog.set(key, {...p,cents:price/100});
      quantities.set(key,qty);
    }
    const summary = basketSummary({total,employer:employer ?? 0,includesEmployer:employer !== null},catalog,quantities);
    const basket = basketSnapshot(summary);
    if (!basket) return null;
    return {basket,year,purchasesOnly:warnings === 8,example:!!example,phrase:["galėjau įsigyti","būčiau galėjusi įsigyti","būčiau galėjęs įsigyti"][voice],
      caveats: basketWarnings(warnings)};
  } catch {
    return null;
  }
}

// Value 8 identifies a public purchase-tax comparison with no income data.
function basketWarnings(flags) {
  return [
    flags & 1 ? "Darbdavio įmoka neįskaičiuota." : "",
    flags & 2 ? "Pirkinių mokesčiai neįtraukti." : flags & 4 ? "Įtraukta tik dalis pirkinių mokesčių." : "",
  ].filter(Boolean).join(" ");
}
