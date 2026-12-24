"use strict";

// The fragment is a public, portable snapshot. Only copy values printed on
// the card and the version flags used to render them. No original form fields.
function sharedBasketUrl(base, summary, year, example, caveats, voice, scope) {
  if (!summary?.items.length || summary.left < 0 || summary.items.length > 100) return "";
  const rows = summary.items.map(({product:p, qty}) => {
    const price = Math.round(p.cents * 100);
    return p.custom ? ["+", qty, price, p.label, p.photo ?? null] : [p.id, qty, price];
  });
  const data = [year, summary.total, summary.includesEmployer ? summary.employer : null,
    Number(example), caveats, voice, rows];
  // Current links only indicate whether the total includes the employer's
  // contribution. Its exact amount is not needed to reconstruct the basket.
  if (scope) data.push(scope);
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
    const [year,total,employer,example,warnings,voice,rows,scope] = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
    const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
    if (!integer(year,2026,2099) || !integer(total,1,Number.MAX_SAFE_INTEGER)
        || (employer !== null && !integer(employer,0,total))
        || !integer(example,0,1) || !integer(warnings,0,8) || !integer(voice,0,2)
        || (scope !== undefined && (!["a","b","d","p","t"].includes(scope) || employer !== null))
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
    return {basket, year, purchasesOnly:scope === "p" || warnings === 8, example:!!example,
      withEmployer:scope === "b" || scope === "d", phrase:["galėjau įsigyti","būčiau galėjusi įsigyti","būčiau galėjęs įsigyti"][voice],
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
