// Run from the repository with Node 20+. Read only public LEA bulletins.
// Default is a dry run. --write updates a local working copy, never publishes it.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const agency = "https://www.ena.lt";
const feed = agency + "/naujienos/";
const modelPath = new URL("../docs/tax-model.js", import.meta.url);
const htmlPath = new URL("../docs/index.html", import.meta.url);
const section = /const fuelWeek = (\[[\s\S]*?\n\]);/;

export function fuelRows(source) {
  return JSON.parse(source.match(section)[1].replace(/,\s*\]$/, "]"));
}

function clean(input) {
  return input.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ").replace(/&(?:nbsp|#160|#8239);/gi, " ").replace(/\s+/g, " ");
}
function bulletin(link) {
  const url = new URL(link, feed);
  if (url.origin !== agency || !/^\/Naujiena\/[a-z0-9-]+\/?$/i.test(url.pathname) ||
      url.username || url.password || url.search || url.hash) throw Error("Neatpažinta LEA nuoroda.");
  return url;
}
export function articleLinks(html) {
  const links = new Set();
  for (const [, href, body] of html.matchAll(/<a\b[^>]*\shref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if (!/\/Naujiena\//i.test(href)) continue;
    const title = clean(body);
    if (!/benzino/i.test(title) || !/dyzelino/i.test(title) || !/SND/i.test(title)) continue;
    links.add(bulletin(href).href);
  }
  return [...links].slice(0, 10);
}
export function parseBulletin(html, link) {
  const url = bulletin(link);
  const text = clean(html);
  const date = text.match(/\b(20\d{2})[ .-](\d{2})[ .-](\d{2})\b(?=.{0,1600}?vidutinė dyzelino kaina)/u);
  if (!date) throw Error("Nepavyko nustatyti datos. " + url);
  const stamp = date.slice(1).join("-");
  const price = (name) => {
    const pattern = new RegExp("vidutinė " + name + " kaina (?:siekė|sudarė|buvo|–) ([0-9][,.][0-9]{1,3}) (?:Eur|€)\\s*/\\s*l", "giu");
    const values = Array.from(text.matchAll(pattern));
    if (values.length !== 1) throw Error("Trūksta vienareikšmės " + name + " kainos. " + url);
    return Math.round(Number(values[0][1].replace(",", ".")) * 1000);
  };
  return [stamp, price("benzino"), price("dyzelino"), price("SND"), url.pathname.split("/")[2]];
}

export function mergeRows(current, incoming, today) {
  const byDay = new Map();
  for (const row of [...current, ...incoming]) {
    const [day, ...values] = row;
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || day > today || new Date(day).toISOString().slice(0,10) !== day ||
        values.length !== 4 || !/^[a-z0-9-]+$/i.test(values[3]) ||
        values.slice(0,3).some(x => !Number.isInteger(x) || x < 300 || x > 5000))
      throw Error("Patikrink datą ir kainas. " + day);
    if (byDay.has(day) && String(byDay.get(day).slice(1,4)) !== String(values.slice(0,3)))
      throw Error("Skirtingos tos pačios dienos kainos. " + day);
    byDay.set(day, row);
  }
  const last = [...byDay.values()].sort(([a],[b]) => a.localeCompare(b)).slice(-5);
  if (last.length !== 5 || new Set(last.map(r => r[4])).size !== 5 ||
      Date.parse(last.at(-1)[0]) - Date.parse(last[0][0]) > 10 * 86400000)
    throw Error("Reikia penkių atskirų dienų LEA suvestinių per 11 kalendorinių dienų.");
  return last;
}
export function applyRows(source, rows) {
  return source.replace(section, "const fuelWeek = [\n" + rows.map(row => "  " + JSON.stringify(row).replaceAll(",", ", ")).join(",\n") + ",\n];");
}

async function download(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: "error" });
  if (!res.ok) throw Error("LEA HTTP " + res.status);
  return res.text();
}
async function run(args) {
  const specified = args.filter(arg => arg !== "--write").map(link => bulletin(link).href);
  const links = specified.length ? specified : articleLinks(await download(feed));
  if (!links.length) throw Error("LEA naujienų sąraše nerasta suvestinių. Galima nurodyti konkrečias publikacijų nuorodas.");
  const source = await readFile(modelPath, "utf8");
  const current = fuelRows(source);
  const today = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Vilnius"}).format(new Date());
  const incoming = [];
  for (const link of links) incoming.push(parseBulletin(await download(link), link));
  const rows = mergeRows(current, incoming, today);
  console.table(rows);
  if (rows.at(-1)[0] <= current.at(-1)[0]) return console.log("Naujesnių patikrintų dienų nerasta.");
  if (!args.includes("--write")) return console.log("Peržiūra. Su --write bus pakeisti tik vietiniai duomenys.");
  const html = await readFile(htmlPath, "utf8");
  const updated = html.replace(/tax-model\.js\?v=[\w-]+/, "tax-model.js?v=fuel-" + rows.at(-1)[0]);
  if (updated === html) throw Error("Patikrink tax-model.js versijos nuorodą.");
  await writeFile(modelPath, applyRows(source, rows));
  await writeFile(htmlPath, updated);
  console.log("Atnaujinta vietoje. Prieš paskelbdamas patikrink šaltinius ir paleisk node --test.");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).catch(err => { console.error(err.message); process.exitCode = 1; });
}
