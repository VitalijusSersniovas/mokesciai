(() => {
  "use strict";

  const format = { width: 1080, height: 1350, margin: 54, gap: 20 };
  const caveatStyle = { top: 1178, inset: 22, size: 23, lineHeight: 30 };
  const colors = {
    background: "#f5f3e9",
    white: "#fffef9",
    ink: "#162e28",
    muted: "#476158",
    teal: "#075545",
    lightTeal: "#dcece2",
    border: "#d5e2d9",
    caveatBackground: "#fff0db",
    caveatInk: "#633b24",
  };
  const sheets = [
    "./media/palyginimai-maistas.webp",
    "./media/palyginimai-paslaugos.webp",
    "./media/palyginimai-kasdiena.webp",
    "./media/palyginimai-namai.webp",
    "./media/palyginimai-maisto-prekes.webp",
    "./media/palyginimai-laisvalaikis.webp",
    "./media/palyginimai-technika.webp",
    "./media/palyginimai-keliones.webp",
    "./media/palyginimai-papildomi.webp",
  ];

  function roundedRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function canvasFont(weight, size) {
    return `${weight} ${size}px Arial, "DejaVu Sans", sans-serif`;
  }

  function type(context, value, x, y, size, color, { weight = 600, maxWidth = Infinity, align = "left" } = {}) {
    context.textAlign = align;
    context.fillStyle = color;
    context.font = canvasFont(weight, size);
    const width = context.measureText(value).width;
    if (width > maxWidth) {
      context.font = canvasFont(weight, Math.max(1, Math.floor(size * maxWidth / width)));
    }
    context.fillText(value, x, y);
  }

  function layoutCaveat(context, value) {
    const words = typeof value === "string" ? value.match(/\S+/gu) : null;
    if (!words) return null;
    const maxWidth = format.width - 2 * (format.margin + caveatStyle.inset);
    context.font = canvasFont(600, caveatStyle.size);
    const lines = [];
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (current && context.measureText(next).width > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    lines.push(current);
    const height = 51 + lines.length * caveatStyle.lineHeight;
    return { lines, maxWidth, height, offset: height + 10 };
  }

  function loadSheet(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Nepavyko įkelti rezultato kortelės vaizdų."));
      image.src = url;
    });
  }

  function drawSheetTile(context, image, product, x, y, width, height) {
    const tileWidth = image.naturalWidth / 2;
    const tileHeight = image.naturalHeight / 2;
    const scale = Math.max(width / tileWidth, height / tileHeight);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const sourceX = (product.tile % 2) * tileWidth + (tileWidth - sourceWidth) / 2;
    const sourceY = Math.floor(product.tile / 2) * tileHeight + (tileHeight - sourceHeight) / 2;
    context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
  }

  function drawProduct(context, image, product, index, count) {
    // Give each product its entire 3:2 tile, including the edges of taller objects.
    const single = count === 1;
    const height = (648 - (count - 1) * format.gap) / count;
    const photoHeight = single ? 486 : height;
    const photoWidth = photoHeight * 1.5;
    const width = single ? photoWidth : format.width - 2 * format.margin;
    const x = (format.width - width) / 2;
    const y = 317 + index * (height + format.gap);
    context.save();
    roundedRect(context, x, y, width, height, 23);
    context.clip();
    context.fillStyle = colors.white;
    context.fillRect(x, y, width, height);
    drawSheetTile(context, image, product, x, y, photoWidth, photoHeight);
    context.restore();

    roundedRect(context, x, y, width, height, 23);
    context.lineWidth = 2;
    context.strokeStyle = colors.border;
    context.stroke();

    const inset = single ? format.width / 2 : x + photoWidth + 26;
    const center = y + (single ? photoHeight + (height - photoHeight) / 2 : height / 2);
    const maxWidth = single ? width - 44 : width - photoWidth - 52;
    const align = single ? "center" : "left";
    type(context, product.label, inset, center - 13, single ? 42 : 36,
      colors.ink, { weight: 700, maxWidth, align });
    type(context, product.quantity, inset, center + (count === 4 ? 51 : 58),
      single ? 72 : count === 4 ? 56 : 64, colors.teal, { weight: 800, maxWidth, align });
  }

  function drawHeading(context, example, phrase, count) {
    const x = format.margin;
    context.fillStyle = colors.lightTeal;
    context.beginPath();
    context.arc(1057, 12, 279, 0, Math.PI * 2);
    context.fill();

    roundedRect(context, x, 47, 45, 45, 11);
    context.fillStyle = colors.teal;
    context.fill();
    type(context, "€", x + 23, 79, 31, colors.white, { weight: 800, align: "center" });
    type(context, "Kur nukeliauja tavo mokesčiai?", x + 60, 78, 25, colors.ink, { weight: 700, maxWidth: 550 });
    type(context, example ? "PAVYZDYS" : "PRELIMINARUS REZULTATAS", format.width - x, 78, 17, colors.teal, { weight: 800, align: "right" });
    const maxWidth = format.width - 2 * x;
    type(context, "Už per metus sumokėtus mokesčius ir įmokas", x, 161, 52, colors.ink, { weight: 800, maxWidth });
    type(context, phrase + "…", x, 238, 70, colors.teal, { weight: 800, maxWidth });
    type(context, count > 1 ? "Tai atskiri pasirinkimai. Kiekvienam skirta visa suma." : "Palyginimui skirta visa metinė suma.",
      x, 285, 26, colors.muted, { weight: 500, maxWidth });
  }

  function publicHost(value) {
    if (!value) return "";
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.username || url.password) return "";
      const canonical = document.querySelector?.('link[rel="canonical"]')?.href;
      return url.hostname + (url.href === canonical ? url.pathname.replace(/\/$/, "") : "");
    } catch {
      return "";
    }
  }

  function drawCaveat(context, caveat) {
    const x = format.margin;
    const width = format.width - 2 * x;
    const { top, inset, size, lineHeight } = caveatStyle;
    roundedRect(context, x, top, width, caveat.height, 17);
    context.fillStyle = colors.caveatBackground;
    context.fill();
    type(context, "Skaičiavimo pastaba", x + inset, top + 28, 21, colors.caveatInk, { weight: 800 });
    caveat.lines.forEach((line, index) => {
      type(context, line, x + inset, top + 57 + index * lineHeight, size, colors.caveatInk, { maxWidth: caveat.maxWidth });
    });
  }

  function drawTotal(context, comparison, url, year, caveat) {
    const x = format.margin;
    const width = format.width - 2 * x;
    roundedRect(context, x, 990, width, 169, 25);
    context.fillStyle = colors.teal;
    context.fill();
    const period = comparison.period === "month" ? "Mėnesio vidurkis" : "Metinė suma";
    const title = Number.isInteger(year) ? `${period} · ${year} m.` : period;
    type(context, title, x + 28, 1037, 24, colors.lightTeal, { weight: 700 });
    type(context, comparison.basis, x + 28, 1070, 25, colors.lightTeal, { weight: 500, maxWidth: width - 56 });
    type(context, comparison.total, x + 28, 1130, 58, colors.white, { weight: 800, maxWidth: width - 56 });

    if (caveat) drawCaveat(context, caveat);
    const footerOffset = caveat?.offset ?? 0;
    const priceNote = comparison.note || "Skaičiavimas preliminarus. Skaičiuoklę dar tobuliname.";
    type(context, priceNote, x, 1201 + footerOffset, 22, colors.muted, { weight: 500, maxWidth: width });
    context.strokeStyle = colors.border;
    context.beginPath();
    context.moveTo(x, 1223 + footerOffset);
    context.lineTo(format.width - x, 1223 + footerOffset);
    context.stroke();
    const host = publicHost(url);
    if (host) type(context, host, x, 1265 + footerOffset, 26, colors.teal, { weight: 700, maxWidth: width });
    type(context, "Skaičiuoklės iniciatorius · Seimo narys Vitalijus Šeršniovas · Utenos apygarda Nr. 51", x, (host ? 1300 : 1265) + footerOffset, 20, colors.muted, { weight: 500, maxWidth: width });
  }

  async function makeTaxShareCard({ example = false, comparison, url, year, caveats, phrase = "galėčiau įsigyti" } = {}) {
    if (!comparison?.total || !comparison?.basis || !Array.isArray(comparison.items)) {
      throw new Error("Rezultato kortelei reikia apskaičiuotos sumos ir prekių palyginimų.");
    }
    if (!comparison.items.length) throw new Error("Įrašui trūksta bent vieno palyginimo.");
    if (comparison.items.length > 4) throw new Error("Vienam įrašui pasirink iki 4 palyginimų.");
    const items = comparison.items.map((item) => {
      if (!item?.label || !item.quantity || !Number.isInteger(item.photo) || item.photo < 0 || item.photo >= sheets.length * 4) {
        throw new Error("Rezultato kortelei trūksta palyginimo duomenų arba iliustracijos.");
      }
      return {
        label: item.shortLabel || item.label.split(" · ", 1)[0],
        quantity: item.quantity,
        sheet: Math.floor(item.photo / 4),
        tile: item.photo % 4,
      };
    });

    const canvas = document.createElement("canvas");
    canvas.width = format.width;
    canvas.height = format.height;
    const context = canvas.getContext("2d");
    if (!context || typeof canvas.toBlob !== "function") {
      throw new Error("Ši naršyklė nepalaiko PNG kortelės kūrimo.");
    }
    const shortNote = caveats && caveats.length <= 93 ? "Preliminaru. " + caveats : "";
    const caveat = shortNote ? null : layoutCaveat(context, caveats);
    if (caveat) canvas.height += caveat.offset;
    const neededSheets = [...new Set(items.map((item) => item.sheet))];
    const images = new Map(await Promise.all(neededSheets.map(async (sheet) => [sheet, await loadSheet(sheets[sheet])])));
    context.fillStyle = colors.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawHeading(context, example, phrase, items.length);
    items.forEach((item, index) => drawProduct(context, images.get(item.sheet), item, index, items.length));
    drawTotal(context, {...comparison, note: shortNote}, url, year, caveat);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Nepavyko išsaugoti PNG kortelės."));
      }, "image/png");
    });
  }

  function basketPostPage(ctx, data, products, images, page, pages, height) {
    const {basket, phrase, year, example, caveats, url} = data;
    const {width} = format;
    const x = 42, w = width - 2 * x, center = width / 2;
    const top = 432, bottom = height - 170, gap = 18;
    const mint = "#aaf5cd", dark = "#073f39";
    const box = (left, y, wide, high, radius, color) => {
      roundedRect(ctx, left, y, wide, high, radius);
      ctx.fillStyle = color;
      ctx.fill();
    };
    const label = (text, left, y, size, color, maxWidth, align = "left", weight = 700) =>
      type(ctx, text, left, y, size, color, {maxWidth, align, weight});
    const centered = (text, y, size, color, weight) => label(text, center, y, size, color, w, "center", weight);

    // Keep the annual taxes visually separate from the price of this basket.
    ctx.save();
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#15584d";
    ctx.lineWidth = 3;
    for (const radius of [171, 201, 231, 261]) {
      ctx.beginPath();
      ctx.arc(width + 75, 323, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 340, width, height - 340);
    box(x, 23, 48, 48, 13, mint);
    label("€", x + 24, 58, 32, dark, 40, "center");
    label("Kur nukeliauja tavo mokesčiai?", x + 62, 57, 28, colors.white, 520);
    const pageTag = pages > 1 ? "   ·   " + (page + 1) + " / " + pages : "";
    label(year + (example ? " M. PAVYZDYS" : " M. KREPŠELIS") + pageTag, width - x, 56, 26, mint, 390, "right");
    ctx.fillStyle = "#367067";
    ctx.fillRect(x, 89, w, 2);
    const shift = basket.employer ? 0 : 25;
    centered("Per metus sumokėti mokesčiai ir įmokos", 143 + shift, 37, colors.white);
    centered(basket.total, 258 + shift, 132, mint, 800);
    if (basket.employer) {
      const split = "Mano mokesčiai ir įmokos " + basket.own + "  +  darbdavio įmoka " + basket.employer;
      centered(split, 309, 30, colors.white, 500);
    }
    centered("Už šią sumą " + phrase + " visa tai!", 403, 47, colors.ink);

    function photo(product, left, y, wide) {
      // Preserve the full 3:2 tile, even for tall items like a scooter.
      const high = wide / 1.5;
      ctx.save();
      roundedRect(ctx, left, y, wide, high, 20);
      ctx.clip();
      const image = product.photo == null ? null : images.get(Math.floor(product.photo / 4));
      if (image) {
        drawSheetTile(ctx, image, {tile:product.photo % 4}, left, y, wide, high);
      } else {
        ctx.fillStyle = colors.lightTeal;
        ctx.fillRect(left, y, wide, high);
        drawBasketIcon(ctx, left + wide / 2, y + high / 2);
      }
      ctx.restore();
    }

    function caption(product, middle, base, available, size) {
      // Give long names two lines. Split at a space near the middle if possible.
      const title = product.label;
      ctx.font = canvasFont(700, size);
      if (ctx.measureText(title).width > available * 1.2) {
        const chars = Array.from(title);
        const mid = Math.floor(chars.length / 2);
        let cut = mid;
        for (let d = 0; d < mid / 2; d++) {
          if (chars[mid - d] === " ") { cut = mid - d; break; }
          if (chars[mid + d] === " ") { cut = mid + d; break; }
        }
        label(chars.slice(0, cut).join(""), middle, base - 16, 27, colors.ink, available, "center");
        label(chars.slice(cut).join("").trimStart(), middle, base + 13, 27, colors.ink, available, "center");
      } else {
        label(title, middle, base, size, colors.ink, available, "center");
      }
    }

    const cost = pages > 1 ? "Viso krepšelio vertė" : "Krepšelio vertė";
    const calculation = product => product.quantity + " × " + product.price;
    if (products.length >= 4) {
      const col = (w - 2 * gap) / 3;
      const row = 365;
      products.forEach((product, index) => {
        const left = x + index % 3 * (col + gap);
        const y = top + Math.floor(index / 3) * (row + gap);
        const mid = left + col / 2;
        box(left, y, col, row, 22, colors.white);
        photo(product, left, y, col);
        caption(product, mid, y + row - 108, col - 16, 32);
        label(calculation(product), mid, y + row - 65, 29, colors.muted, col - 18, "center", 500);
        label(product.amount, mid, y + row - 17, 41, colors.teal, col - 20, "center");
      });

      // The unoccupied part of the second row holds the two basket amounts.
      if (products.length % 3 === 0) {
        totalsStrip();
      } else {
        const left = x + (products.length % 3) * (col + gap);
        const y = bottom - row, wide = width - left - x, mid = left + wide / 2;
        box(left, y, wide, row, 22, "#d5eee0");
        drawBasketIcon(ctx, mid, y + 60);
        label(cost, mid, y + 143, 32, dark, wide - 28, "center");
        label(basket.spent, mid, y + 199, 48, dark, wide - 28, "center");
        ctx.fillStyle = "#9dcab6";
        ctx.fillRect(left + 30, y + 230, wide - 60, 2);
        label("Dar liktų", mid, y + 281, 31, colors.teal, wide - 28, "center", 500);
        label(basket.left, mid, y + 334, 44, colors.teal, wide - 28, "center");
      }
    } else {
      const row = (bottom - top - 102 - gap * products.length) / products.length;
      const single = products.length === 1;
      const photoW = (single ? row - 160 : row) * 1.5;
      products.forEach((product, index) => {
        const y = top + (row + gap) * index;
        const mid = single ? center : x + (w + photoW) / 2;
        const available = w - (single ? 0 : photoW) - 48;
        const base = y + (single ? row - 115 : row / 2 - 43);
        box(x, y, w, row, 22, colors.white);
        photo(product, single ? center - photoW / 2 : x, y, photoW);
        caption(product, mid, base, available, 42);
        label(calculation(product), mid, base + 49, 34, colors.muted, available, "center", 500);
        label(product.amount, mid, base + 102, 47, colors.teal, available, "center");
      });
      totalsStrip();
    }

    function totalsStrip() {
      box(x, bottom - 102, w, 102, 20, "#d5eee0");
      ctx.fillStyle = "#9dcab6";
      ctx.fillRect(center - 1, bottom - 84, 2, 66);
      for (const [index, title, amount] of [[0, cost, basket.spent], [1, "Dar liktų", basket.left]]) {
        const mid = x + w * (.25 + index / 2);
        label(title, mid, bottom - 65, 29, dark, w / 2 - 36, "center", 500);
        label(amount, mid, bottom - 17, 43, dark, w / 2 - 36, "center");
      }
    }

    centered("Skaičiavimas preliminarus." + (caveats ? " " + caveats : ""), bottom + 39, 25, colors.muted, 500);
    ctx.fillStyle = "#c5d5ca";
    ctx.fillRect(x, bottom + 61, w, 2);
    label("O ką įsigytum tu?", x, bottom + 110, 35, colors.teal, 364);
    const host = publicHost(url);
    if (host) label(host, width - x, bottom + 110, 29, colors.teal, w - 380, "right");
    centered("Skaičiuoklės iniciatorius · Seimo narys Vitalijus Šeršniovas · Utenos apygarda Nr. 51",
      bottom + 148, 24, colors.muted, 500);
  }

  function drawBasketIcon(ctx, x, y) {
    ctx.save();
    ctx.lineWidth = 6;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = colors.teal;
    ctx.beginPath();
    ctx.moveTo(x - 43, y - 9);
    ctx.lineTo(x + 43, y - 9);
    ctx.moveTo(x - 36, y - 9);
    ctx.lineTo(x - 26, y + 29);
    ctx.lineTo(x + 26, y + 29);
    ctx.lineTo(x + 36, y - 9);
    for (const side of [-1, 1]) {
      ctx.moveTo(x + side * 25, y - 9);
      ctx.lineTo(x + side * 9, y - 32);
      ctx.moveTo(x + side * 9, y + 4);
      ctx.lineTo(x + side * 9, y + 16);
    }
    ctx.stroke();
    ctx.restore();
  }

  async function makeBasketCards(data, stillCurrent = () => true) {
    const items = data.basket?.items;
    if (!items?.length || !data.basket.total) throw new Error("Pirmiausia pasirink prekę.");
    const sheetsUsed = new Set(items.filter(p => p.photo != null).map(p => Math.floor(p.photo / 4)));
    const images = new Map(await Promise.all([...sheetsUsed].map(async index =>
      [index, await loadSheet(sheets[index]).catch(() => null)])));
    // A scrollable PNG by default in the sharing panel. Keep 4:5 pages for
    // albums and bound each canvas even for a very long custom list.
    const pages = Math.ceil(items.length / (data.allItems ? 35 : 5));
    const pictures = [];
    // Balance the pages and reuse a single canvas when the basket has many rows.
    const canvas = document.createElement("canvas");
    canvas.width = format.width;
    canvas.height = format.height;
    const ctx = canvas.getContext("2d");
    for (let page = 0; page < pages; page++) {
      if (!stillCurrent()) return [];
      const products = items.slice(Math.floor(page*items.length/pages), Math.floor((page+1)*items.length/pages));
      const count = products.length;
      const extra = count < 6 ? 0 : (Math.ceil(count / 3) - 2) * 383 + (count % 3 === 0 ? 120 : 0);
      if (canvas.height !== format.height + extra) canvas.height = format.height + extra;
      basketPostPage(ctx,data,products,images,page,pages,canvas.height);
      pictures.push(await new Promise((resolve,reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Paveikslėlio paruošti nepavyko.")), "image/png");
      }));
    }
    return pictures;
  }

  window.makeBasketCards = makeBasketCards;
  window.makeTaxShareCard = makeTaxShareCard;
})();
