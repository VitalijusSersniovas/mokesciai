const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const scripts = ["tax-model", "comparison", "basket", "basket-link", "sharing", "share-card", "basket-share"];
const api = vm.runInNewContext([
  ...scripts.map(name => fs.readFileSync(path.join(__dirname, "..", "docs", name + ".js"), "utf8")),
  "({publicBasketShare, pricedComparisons, readSharedBasket, basketSummary, basketSnapshot})",
].join("\n"), {
  URL, btoa, atob, TextEncoder, TextDecoder, window:{},
  document:{querySelector(){return {href:"https://calc.example/mokesciai/?private#wages"}}},
});
const catalog = new Map(api.pricedComparisons([{key:"diesel", quantity:40, unitCost:1.8299}]).map(p=>[p.id,p]));
const totals = {total:1866035, employer:43793, includesEmployer:true};
const amounts = new Map([["console",3], ["avocado",13], ["diesel",34.5]]);
const summary = api.basketSummary(totals, catalog, amounts);

test("one link reproduces the chosen basket, quantities, fuel price and balance, excluding the employer amount and input form", () => {
  const snapshot = api.publicBasketShare({...summary, salary:999999, municipality:"Utena", expenses:["secret"]}, 2026, "xd");
  const link = new URL(snapshot.url);
  assert.equal(link.pathname, "/mokesciai/krepselis.html");
  assert.equal(link.search, "");
  const raw = Buffer.from(link.hash.slice(4), "base64url").toString();
  assert.doesNotMatch(raw, /43793|999999|Utena|secret|private|wages|salary/);
  const decoded = api.readSharedBasket(link.hash);
  assert.deepEqual(snapshot.data, decoded);
  assert.equal(decoded.basket.employer, "");
  assert.equal(decoded.withEmployer, true);
  assert.equal(decoded.example, true);
  assert.equal(decoded.basket.items[0].label, "PlayStation 5 Slim");
  assert.equal(decoded.basket.items[0].quantity, "3 vnt.");
  assert.equal(decoded.basket.items[2].quantity, "34,5 l");
  assert.match(decoded.basket.items[2].price, /1,8299/);
  const expected = api.basketSnapshot(api.basketSummary({total:totals.total}, catalog, amounts));
  assert.deepEqual(decoded.basket, expected);
});

test("sharing preserves purchase-only, incomplete and sample estimates across all scopes", () => {
  for (const kind of ["a","b","d","t","p"]) {
    for (const sample of ["", "x"]) for (const partial of [false, true]) {
      const {data} = api.publicBasketShare(summary, 2026, sample + kind, partial);
      assert.equal(data.purchasesOnly, kind === "p");
      assert.equal(data.example, !!sample);
      assert.equal(data.withEmployer, "bd".includes(kind));
      if ("ab".includes(kind)) assert.match(data.caveats, /Pirkinių mokesčiai neįtraukti/);
      else if (partial) assert.match(data.caveats, /dalis pirkinių mokesčių/);
      else assert.doesNotMatch(data.caveats, /pirkinių/i);
    }
  }
});

test("a full catalog can be shared and mismatched or empty baskets are rejected", () => {
  const all = api.basketSummary({total:100_000_000}, catalog, new Map([...catalog.keys()].map(id => [id, 1])));
  const {data} = api.publicBasketShare(all, 2026, "b");
  assert.deepEqual(data.basket, api.basketSnapshot(all));
  assert.equal(api.publicBasketShare({...summary, left:-1}, 2026, "b"), null);
  assert.equal(api.publicBasketShare({...summary, items:[]}, 2026, "b"), null);
  assert.equal(api.publicBasketShare(summary, 2026, "unexpected"), null);
});

test("the preview, all share controls and the PNG download describe the same basket and close cleanly", async () => {
  function node(tag) {
    return {
      tag, listeners:{}, children:[], selectors:new Map(),
      addEventListener(name, listener) { this.listeners[name] = listener; },
      append(...nodes) { this.children.push(...nodes); },
      prepend(...nodes) { this.children.unshift(...nodes); },
      replaceChildren() { this.children.length = 0; },
      querySelector(selector) {
        if (!this.selectors.has(selector)) this.selectors.set(selector, node(selector));
        return this.selectors.get(selector);
      },
      remove(){ this.removed = true; }, setAttribute(){}, focus(){}, select(){ this.selected = true; },
      showModal(){ this.open = true; }, close(){ this.open = false; this.listeners.close(); },
    };
  }
  const doc = {body:node("body"), createElement:node, querySelector(){return {href:"https://calc.example/"}}};
  let copied, preview;
  const shares = [];
  const navigator = {
    clipboard:{writeText(value){ copied = value; }},
    canShare({files}) { return files.length > 0; }, share(value){ shares.push(value); },
  };
  const window = {
    async makeBasketCards(data){ preview = data; return [new Blob(["test"], {type:"image/png"})]; }
  };
  const open = vm.runInNewContext([
    ...scripts.filter(name => name !== "share-card").map(name => fs.readFileSync(path.join(__dirname, "..", "docs", name + ".js"), "utf8")),
    "openBasketShare",
  ].join("\n"), {URL, btoa, atob, TextEncoder, TextDecoder, window, document:doc, navigator, File});
  open(summary, 2026, "d");
  await new Promise(resolve => setImmediate(resolve));
  const dialog = doc.body.children[0];
  const get = selector => dialog.querySelector(selector);
  assert.ok(dialog.open);
  const link = get(".poster-links a").href;
  assert.equal(get("input").value, link);
  assert.equal(preview.basket.items[0].quantity,"3 vnt.");
  assert.equal(preview.basket.left,api.readSharedBasket(new URL(link).hash).basket.left);
  const actions = get(".basket-share-actions").children;
  for (const action of actions.filter(a => a.tag === "a")) {
    assert.ok([...new URL(action.href).searchParams.values()].includes(link));
  }
  await get("#copy-basket").listeners.click();
  assert.equal(copied, link);
  delete navigator.clipboard;
  await get("#copy-basket").listeners.click();
  assert.equal(get("input").selected, true);
  await actions.find(button => button.textContent === "Dalytis įrenginyje").listeners.click();
  await actions.find(button => button.textContent === "Dalytis paveikslu").listeners.click();
  assert.equal(shares[0].url, link);
  const download = get(".poster-links").children[0];
  assert.equal(download.download, "Mano-krepselis.png");
  assert.equal(download.href, get(".basket-preview").children[0].src);
  assert.equal(shares[1].files[0].name, download.download);
  assert.equal(shares[1].files[0].type, "image/png");
  get(".text-btn").listeners.click();
  assert.ok(dialog.removed);
});
