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

  function basketPostPage(ctx, data, products, images, page, pages) {
    const {basket, phrase, year, example, caveats, url} = data;
    const {width, height, margin: x} = format;
    const w = width - 2 * x;
    const box = (left, top, wide, high, radius, color) => {
      roundedRect(ctx, left, top, wide, high, radius);
      ctx.fillStyle = color;
      ctx.fill();
    };
    const label = (text, left, top, size, color, maxWidth, align = "left", weight = 700) =>
      type(ctx, text, left, top, size, color, {maxWidth, align, weight});
    ctx.fillStyle = colors.background;
    ctx.fillRect(0,0,width,height);
    box(x,32,49,49,13,colors.teal);
    label("€",x+24,68,31,colors.white,43,"center");
    label("Kur nukeliauja tavo mokesčiai?",x+63,66,26,colors.ink,510);
    const pageTag = pages > 1 ? "   ·   " + (page + 1) + " / " + pages : "";
    label(year + (example ? " M. PAVYZDYS" : " M. KREPŠELIS") + pageTag,width-x,66,24,colors.teal,370,"right");
    label("Už per metus sumokėtus mokesčius ir įmokas",x,144,46,colors.ink,w);
    label(phrase + " visa tai!",x,214,65,colors.teal,w);
    const single = products.length === 1;
    const gap = 13;
    const itemHeight = (586 - (products.length - 1) * gap) / products.length;
    products.forEach((product, index) => {
      const top = 250 + (itemHeight + gap) * index;
      const photoH = single ? 386 : itemHeight;
      const photoW = photoH * 1.5;
      const photoX = single ? (width-photoW)/2 : x;
      box(x,top,w,itemHeight,19,colors.white);
      ctx.save();
      roundedRect(ctx,photoX,top,photoW,photoH,18);
      ctx.clip();
      const image = product.photo == null ? null : images.get(Math.floor(product.photo/4));
      if (image) {
        drawSheetTile(ctx, image, {tile:product.photo%4}, photoX,top,photoW,photoH);
      } else {
        ctx.fillStyle = colors.lightTeal;
        ctx.fillRect(photoX,top,photoW,photoH);
        label(Array.from(product.label)[0].toLocaleUpperCase("lt"),photoX+photoW/2,top+photoH*.67,
          Math.min(115,photoH*.58),colors.teal,photoW-16,"center");
      }
      ctx.restore();
      const start = x + (single ? 24 : photoW + 22);
      const end = width-x-22;
      const max = end - start;
      const middle = top + (single ? photoH + (itemHeight - photoH) / 2 : itemHeight / 2);
      const large = products.length <= 2;
      label(product.label,start,middle-(large ? 19 : 6),large ? 41 : 34,colors.ink,max);
      label(product.quantity + " × " + product.price,start,middle+(large ? 47 : 34),large ? 33 : 28,colors.muted,max*.57,"left",600);
      label(product.amount,end,middle+(large ? 47 : 34),large ? 42 : 36,colors.teal,max*.40,"right");
    });

    box(x,866,w,280,25,colors.teal);
    const start = x+28, end = width-x-28;
    const labelValue = (name, value, top, size, color, weight) => {
      label(name,start,top,size,color,485,"left",weight);
      label(value,end,top,size,color,396,"right",700);
    };
    labelValue(pages > 1 ? "Viso krepšelio vertė" : "Krepšelio vertė",basket.spent,914,34,colors.white,700);
    labelValue("Dar liktų",basket.left,955,30,"#a4f6cf",600);
    ctx.fillStyle = "#478576";
    ctx.fillRect(start,975,end-start,2);
    const split = basket.employer ? "Mano mokesčiai ir įmokos " + basket.own + "  +  darbdavio įmoka " + basket.employer
      : "Mano metiniai mokesčiai ir įmokos";
    label(split,start,1020,28,colors.lightTeal,end-start,"left",600);
    labelValue("Bendra metinė suma",basket.total,1100,47,colors.white,700);
    label("Skaičiavimas preliminarus." + (caveats ? " " + caveats : ""),x,1186,23,colors.muted,w,"left",500);
    label("O ką įsigytum tu?",x,1241,34,colors.teal,340);
    const host = publicHost(url);
    if (host) label(host,width-x,1241,26,colors.teal,w-353,"right");
    label("Skaičiuoklės iniciatorius · Seimo narys Vitalijus Šeršniovas · Utenos apygarda Nr. 51",
      x,1300,22,colors.muted,w,"left",500);
  }

  async function makeBasketCards(data, stillCurrent = () => true) {
    const items = data.basket?.items;
    if (!items?.length || !data.basket.total) throw new Error("Pirmiausia pasirink prekę.");
    const sheetsUsed = new Set(items.filter(p => p.photo != null).map(p => Math.floor(p.photo / 4)));
    const images = new Map(await Promise.all([...sheetsUsed].map(async index =>
      [index, await loadSheet(sheets[index]).catch(() => null)])));
    const pages = Math.ceil(items.length / 5);
    const pictures = [];
    // Balance the pages and reuse a single canvas when the basket has many rows.
    const canvas = document.createElement("canvas");
    canvas.width = format.width;
    canvas.height = format.height;
    const ctx = canvas.getContext("2d");
    for (let page = 0; page < pages; page++) {
      if (!stillCurrent()) return [];
      const products = items.slice(Math.floor(page*items.length/pages), Math.floor((page+1)*items.length/pages));
      basketPostPage(ctx,data,products,images,page,pages);
      pictures.push(await new Promise((resolve,reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Paveikslėlio paruošti nepavyko.")), "image/png");
      }));
    }
    return pictures;
  }

  window.makeBasketCards = makeBasketCards;
  window.makeTaxShareCard = makeTaxShareCard;
})();
